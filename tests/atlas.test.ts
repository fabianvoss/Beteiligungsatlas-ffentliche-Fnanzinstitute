import { test } from "node:test";
import assert from "node:assert/strict";
import { composeSnapshot, loadAtlas, loadAtlasVersions } from "../src/atlas.ts";
import { example, partialExample } from "./example.ts";
import { atlas, reference } from "../src/model.ts";
import snapshot from "../data/atlas-2025-12-31.json" with { type: "json" };

test("Acht unmittelbare Träger gemäß Satzung vom 20.06.2025, §§ 2 und 3", () => {
  const view = loadAtlas(snapshot).profile("nordlb").structure;
  assert.equal(view.total, 318216497531n);
  assert.deepEqual(
    Object.fromEntries(view.rows.map((r) => [r.source, r.cents])),
    {
      ni: 29010710731n,
      st: 19800000006n,
      svn: 28253943226n,
      sbv: 5654985405n,
      szv: 3924404704n,
      hanbg: 155905786859n,
      gamma: 37833333300n,
      delta: 37833333300n,
    },
  );
});

test("Niedersachsen ergänzt Land und HanBG ohne Doppelzählung", () => {
  const atlas = loadAtlas(snapshot);
  const { rows } = atlas.profile("nordlb").structure;
  assert.equal(rows.find((r) => r.source === "ni")?.bp, 912);
  assert.equal(rows.find((r) => r.source === "hanbg")?.bp, 4899);
  const { groups, total } = atlas.profile("nordlb").structure;
  assert.equal(rows.length, 8);
  assert.equal(groups[0].bp, 5811);
  assert.equal(groups[0].cents, 184916497590n);
  assert.equal(total, 318216497531n);
});

test("Fehlende Belege lassen nur die betroffenen Aussagen und Folgerechnungen offen", () => {
  const data = structuredClone(snapshot);
  data.relationships[0].capital.evidence = [];
  data.institutions[0].seats!.evidence = [];
  const atlas = loadAtlas(data);
  assert.equal(atlas.profile("nordlb").seats!.value, null);
  assert.equal(atlas.profile("nordlb").structure.rows[0].cents, null);
  assert.equal(atlas.profile("nordlb").structure.groups[0].bp, null);
  assert.equal(atlas.profile("nordlb").structure.total, null);
  assert.equal(atlas.profile("nordlb").structure.rows[1].bp, 1189);
});

for (const [reason, change] of Object.entries<(data: typeof snapshot) => void>({
  "unbekannte Quelle": (d) => {
    d.relationships[1].role.evidence[0].source = "fehlt";
  },
  "unbekanntes Ziel": (d) => {
    d.relationships[0].target = "andere-bank";
  },
  "unbekanntes Gruppenmitglied": (d) => {
    d.groups[0].members[0] = "falsch";
  },
  "doppeltes Gruppenmitglied": (d) => {
    d.groups[0].members.push("ni");
  },
  "doppelte Kennung": (d) => {
    d.relationships[1].id = d.relationships[0].id;
  },
  "doppelte Quelle": (d) => {
    d.sources.push(d.sources[0]);
  },
  "umgekehrter Zeitraum": (d) => {
    d.sources[3].from = "2026-01-01";
  },
  "Beleg außerhalb des Stichtags": (d) => {
    d.sources[3].to = "2025-11-30";
    d.sources[3].from = "2025-10-01";
  },
  "Differenz von einem Cent": (d) => {
    d.relationships[0].capital.value = "155905786858";
  },
  "abweichende veröffentlichte Zusammenfassung": (d) => {
    d.groups[0].published.value = 5900;
  },
  "ungültiges Datumsformat": (d) => {
    d.asOf = "31.12.2025";
  },
  "gebrochene Cent": (d) => {
    d.relationships[0].capital.value = "0.5";
  },
})) {
  test("Import verwirft Fehler – " + reason, () => {
    const data = structuredClone(snapshot);
    change(data);
    assert.throws(() => loadAtlas(data));
  });
}

test("Suche trennt die FIDES-Gesellschaften und erkennt Langnamen und Kürzel", () => {
  const { search } = loadAtlas(snapshot);
  assert.equal(search("NORD/LB")[0].id, "nordlb");
  assert.equal(
    search("Norddeutsche Landesbank – Girozentrale –")[0].id,
    "nordlb",
  );
  assert.equal(search("Sparkassenverband Niedersachsen")[0].id, "svn");
  assert.deepEqual(
    search("fides").map((h) => h.id),
    ["delta", "gamma"],
  );
  assert.deepEqual(search("Deka"), []);
});

test("Die Suche bevorzugt passende Namen unabhängig von der Institution", () => {
  const { search } = loadAtlas(snapshot);
  assert.deepEqual(search(""), []);
  assert.deepEqual(search(" / "), []);
  assert.equal(search("Land")[0].short, "Land Niedersachsen");
  assert.equal(search("Landesbank")[0].short, "NORD/LB");
  assert.equal(search("de")[0].short, "FIDES Delta");
});

test("Auch die belegte Teilsumme darf das Stammkapital nicht überschreiten", () => {
  const data = structuredClone(snapshot);
  data.relationships[1].capital.evidence = [];
  data.relationships[2].capital.value = data.institutions[0].capital!.value;
  assert.throws(() => loadAtlas(data), /Stammkapital/);
});

test("Ein Dokumentstand nach dem Abruf ist widersprüchlich", () => {
  const data = structuredClone(snapshot);
  data.sources[0].version = "2028-01-01";
  assert.throws(() => loadAtlas(data), /Zeitangaben/);
});

test("Ohne Identitätsnachweis erscheint der Langname auch in der Suche nicht", () => {
  const data = structuredClone(snapshot);
  data.institutions[0].identity = [];
  const atlas = loadAtlas(data);
  assert.equal(atlas.profile("nordlb").name, null);
  assert.deepEqual(atlas.search("Norddeutsche Landesbank"), []);
  assert.equal(atlas.search("NORD/LB")[0].name, null);
});

test("Die Aufschlüsselung belegt für sich keine veröffentlichte Gruppenquote", () => {
  const data = structuredClone(snapshot);
  data.groups[0].published.evidence = data.groups[0].published.evidence.filter(
    (e) => e.source !== "bericht",
  );
  const atlas = loadAtlas(data);
  assert.equal(
    atlas.profile("nordlb").structure.groups[0].published.value,
    null,
  );
  assert.equal(atlas.profile("nordlb").structure.groups[0].bp, 5811);
});

test("Der Staatsvertrag allein belegt nicht den Bereich der einzelnen FIDES-Gesellschaft", () => {
  const data = structuredClone(snapshot);
  data.relationships[1].note.evidence =
    data.relationships[1].note.evidence.filter((e) => e.source !== "bank");
  assert.equal(
    loadAtlas(data).relationship(data.relationships[1].id).note!.value,
    null,
  );
});

test("Das Beziehungsnetz behält Institutionen ohne belegte Trägerschaft oder Kapitalbeteiligung einzeln bei", () => {
  const data = structuredClone(snapshot);
  const [unconnected, onlyRole, onlyCapital] = data.relationships;
  unconnected.role.evidence = [];
  unconnected.capital.evidence = [];
  onlyRole.capital.evidence = [];
  onlyCapital.role.evidence = [];
  const atlas = loadAtlas(data);
  const { graph } = atlas;
  assert.equal(atlas.profile("nordlb").holders.length, 6);
  assert.ok(graph.institutions.some((h) => h.id === unconnected.source));
  assert.ok(!graph.relationships.some((r) => r.source === unconnected.source));
  assert.equal(
    graph.relationships.find((r) => r.source === onlyRole.source)?.kind,
    "Trägerschaft",
  );
  assert.equal(
    graph.relationships.find((r) => r.source === onlyCapital.source)?.kind,
    "Kapitalbeteiligung",
  );
  assert.equal(
    graph.relationships.find((r) => r.source === "ni")?.kind,
    "Trägerschaft und Kapitalbeteiligung",
  );
});

test("Jedes Profil trennt seine Kapitalstruktur von den eigenen Beteiligungen auch über mehrere Ebenen", () => {
  const atlas = loadAtlas(example);
  const holding = atlas.profile("Holding");
  assert.deepEqual(
    holding.structure.rows.map((r) => [r.source, r.bp]),
    [["Land", 10000]],
  );
  assert.deepEqual(
    holding.investments.map((r) => [r.target, r.bp]),
    [
      ["Bank A", 7500],
      ["Bank B", 10000],
    ],
  );
  assert.equal(atlas.profile("Bank A").structure.total, 40000n);
  assert.equal(atlas.profile("Bank B").structure.total, 20000n);
  assert.equal(atlas.profile("Verband").connections, 0);
  assert.equal(atlas.profile("Verband").structure.total, null);
});

test("Eine Teilerhebung gibt belegte Beträge ohne fiktive Gesamtsumme aus", () => {
  const data = partialExample();
  const { structure } = loadAtlas(data).profile("Bank A");
  assert.equal(structure.known, 30000n);
  assert.equal(structure.total, null);
  assert.equal(structure.complete, false);
  assert.equal(structure.rows[0].bp, 7500);
});

test("Zusammenfassungen dürfen keine Anteile anderer Ziele einbeziehen", () => {
  const group = {
    ...snapshot.groups[0],
    target: "Bank B",
    members: ["Holding", "Land"],
  };
  assert.throws(
    () =>
      loadAtlas({
        ...example,
        groups: [
          { ...group, published: { value: 0, evidence: [] }, breakdown: [] },
        ],
      }),
    /Gruppenmitglied/,
  );
});
test("Eine reine Trägerschaft hat weder Kapitalquote noch Kapitalzeile", () => {
  const role = {
    id: "traeger",
    source: "Land",
    target: "Verband",
    role: { value: "Trägerschaft", evidence: example.institutions[0].identity },
  };
  const atlas = loadAtlas({
    ...example,
    relationships: [...example.relationships, role],
  });
  assert.equal(atlas.profile("Verband").structure.rows.length, 0);
  assert.equal(atlas.relationship("traeger").bp, null);
  assert.equal(atlas.profile("Verband").holders[0].kind, "Trägerschaft");
});

test("Offene Prüfungen bleiben in beiden Profilen sichtbar, ohne eine Verbindung zu behaupten", () => {
  const pending = {
    id: "frage",
    source: "Land",
    target: "Verband",
    role: { value: "Trägerschaft", evidence: [] },
    open: "Wer ist der Träger?",
  };
  const atlas = loadAtlas({
    ...example,
    relationships: [...example.relationships, pending],
  });
  for (const id of ["Land", "Verband"])
    assert.equal(atlas.profile(id).pending[0].open, pending.open);
  assert.equal(atlas.profile("Verband").connections, 0);
  assert.ok(!atlas.graph.relationships.some((r) => r.id === pending.id));
});

test("Verband und Zentralbank führen unabhängig zur selben Sparkasse ohne Kapitalquote", () => {
  const evidence = example.institutions[0].identity;
  const atlas = loadAtlas({
    ...example,
    relationships: [
      ...example.relationships,
      {
        id: "mitglied",
        source: "Bank A",
        target: "Verband",
        role: { value: "Mitgliedschaft", evidence },
      },
      {
        id: "zentralbank",
        source: "Bank B",
        target: "Bank A",
        role: { value: "Zentralbankfunktion", evidence },
      },
    ],
  });
  assert.deepEqual(
    atlas
      .profile("Bank A")
      .institutionalConnections.map((r) => r.kind)
      .sort(),
    ["Mitgliedschaft", "Zentralbankfunktion"],
  );
  assert.equal(atlas.profile("Bank A").structure.rows.length, 2);
  assert.equal(atlas.profile("Bank A").investments.length, 0);
  for (const id of ["mitglied", "zentralbank"]) {
    assert.equal(atlas.relationship(id).bp, null);
    assert.equal(atlas.relationship(id).cents, null);
    assert.ok(atlas.graph.relationships.some((r) => r.id === id));
  }
});

test("Veröffentlichte Kapitalquoten bleiben bei fehlenden Centbeträgen nutzbar", () => {
  const evidence = example.institutions[0].identity;
  const atlas = loadAtlas({
    ...example,
    relationships: [
      ...example.relationships.filter((r) => r.target !== "Bank A"),
      {
        id: "holding-quote",
        source: "Holding",
        target: "Bank A",
        quote: { value: 7500, evidence },
      },
      {
        id: "land-quote",
        source: "Land",
        target: "Bank A",
        quote: { value: 2500, evidence },
      },
    ],
  });
  const structure = atlas.profile("Bank A").structure;
  assert.deepEqual(
    structure.rows.map((r) => [r.cents, r.bp]),
    [
      [null, 7500],
      [null, 2500],
    ],
  );
  assert.equal(structure.total, null);
  assert.equal(structure.complete, false);
  assert.equal(
    atlas.profile("Holding").investments.find((r) => r.target === "Bank A")?.bp,
    7500,
  );
  assert.equal(atlas.relationship("holding-quote").kind, "Kapitalbeteiligung");
});

test("Eine neue Dokumentfassung lässt den datierten Referenzfall unverändert nachvollziehen", () => {
  const revised = structuredClone(snapshot);
  revised.updated = "2026-12-22";
  revised.sources[0].id = "satzung-neu";
  revised.sources[0].version = "2025-12-20";
  revised.sources[0].retrieved = revised.updated;
  const replaceSource = (key: string, value: unknown) =>
    key === "source" && value === "satzung" ? "satzung-neu" : value;
  const current = JSON.parse(JSON.stringify(revised, replaceSource));
  const versions = loadAtlasVersions([
    { id: "referenz", snapshot },
    { id: "revision", snapshot: current },
  ]);
  const latest = versions.current;
  const historical = versions.at("referenz");
  assert.equal(latest.updated, "2026-12-22");
  assert.equal(
    latest.profile("nordlb").capital!.evidence[0].source,
    "satzung-neu",
  );
  assert.equal(historical.profile("nordlb").structure.total, 318216497531n);
  assert.equal(
    historical.profile("nordlb").capital!.evidence[0].source,
    "satzung",
  );
  assert.equal(
    historical.sources.find((s) => s.id === "satzung")!.version,
    "2025-06-20",
  );
  assert.ok(
    historical
      .profile("nordlb")
      .capital!.evidence[0].extract.includes("3.182.164.975,31"),
  );
});

test("Ein ungeklärter Quellenkonflikt hält die betroffene Aussage und Folgerechnungen offen", () => {
  const data = structuredClone(snapshot);
  const original = data.relationships[0].capital;
  const alternative = {
    source: "bericht",
    location: "S. 1 · Testkonflikt",
    extract: "Alternativer Betrag im synthetischen Test",
  };
  const question = "Welcher Betrag ist nach Prüfung maßgeblich?";
  Object.assign(original, {
    evidence: [...original.evidence, alternative],
    conflict: {
      question,
      checks: {
        entity: "Derselbe Rechtsträger",
        asOf: "Derselbe Stichtag",
        basis: "Dasselbe Stammkapital",
        rounding: "Keine Rundungsdifferenz",
      },
    },
  });
  const atlas = loadAtlas(data);
  const r = atlas.relationship(data.relationships[0].id);
  assert.equal(r.capital!.conflict?.question, question);
  assert.equal(r.capital!.evidence.length, original.evidence.length);
  assert.equal(r.capital!.value, null);
  assert.equal(r.bp, null);
  assert.equal(atlas.profile("nordlb").structure.total, null);
  assert.equal(atlas.profile("nordlb").structure.groups[0].bp, null);
  assert.equal(atlas.profile("nordlb").structure.rows[1].bp, 1189);
});

test("Ein Beleg zum abweichenden Stichtag darf nicht in die Kapitalrechnung eingehen", () => {
  const data = structuredClone(snapshot);
  Object.assign(data.relationships[0].capital.evidence[0], {
    asOf: "2025-12-30",
  });
  assert.throws(() => loadAtlas(data), /Zeitangaben/);
});

test("Ergänzende Recherche wird im aktuellen Datenstand mit den Abdeckungslücken ausgewiesen", () => {
  const extraInstitution = {
    id: "offene-region",
    short: "Offen",
    name: "Offen",
    kind: "Land",
    structure: "entfällt",
  };
  const coverage = [
    {
      region: "Niedersachsen",
      group: "Landesbanken",
      relationship: "Organrechte",
      status: "offen",
      checked: "2026-12-22",
      reason: "Rechtsgrundlagen noch nicht ausgewertet.",
    },
  ];
  const updated = composeSnapshot(snapshot, {
    updated: "2026-12-22",
    institutions: [extraInstitution],
    coverage,
  });
  const atlas = loadAtlas(updated);
  assert.equal(atlas.updated, "2026-12-22");
  assert.equal(atlas.profile("offene-region").name, null);
  assert.deepEqual(
    atlas.coverage.find((row) => row.relationship === "Organrechte"),
    { ...coverage[0], evidence: [] },
  );
  assert.throws(
    () => composeSnapshot(snapshot, { asOf: "2025-12-30" }),
    /Stichtag/,
  );
  assert.throws(
    () =>
      loadAtlas({
        ...snapshot,
        coverage: [
          { ...coverage[0], checked: snapshot.updated, status: "geprüft" },
        ],
      }),
    /Grundgesamtheit/,
  );
});

test("Eine offene Bezugsgröße hält abhängige Einzel- und Gruppenquoten offen", () => {
  const data = structuredClone(snapshot);
  const target = data.institutions[0];
  Object.assign(target, {
    capitalBasis: { value: "Stammkapital", evidence: [] },
  });
  Object.assign(data.relationships[0], {
    quote: { value: 4899, evidence: data.relationships[0].capital.evidence },
  });
  const s = loadAtlas(data).profile("nordlb").structure;
  assert.equal(s.complete, false);
  assert.equal(s.total, null);
  assert.ok(s.rows.every((r) => r.bp === null));
  assert.equal(s.rows.find((r) => r.source === "hanbg")?.quote?.value, null);
  assert.equal(s.groups[0].bp, null);
  assert.equal(s.groups[0].published.value, null);
  Object.assign(target, {
    capitalBasis: {
      value: "Stammkapital",
      evidence: [
        ...target.capital!.evidence,
        {
          source: "bericht",
          location: "S. 1 · synthetischer Konflikt",
          extract: "Andere Bezugsgröße",
        },
      ],
      conflict: {
        question: "Welche Bezugsgröße ist maßgeblich?",
        checks: {
          entity: "Derselbe Rechtsträger",
          asOf: "Derselbe Stichtag",
          basis: "Abweichende Bezugsgröße",
          rounding: "Keine Rundungsfrage",
        },
      },
    },
  });
  const conflicted = loadAtlas(data).profile("nordlb").structure;
  assert.equal(conflicted.complete, false);
  assert.equal(conflicted.conflicted, true);
  assert.equal(conflicted.quoteTotal, null);
  assert.equal(conflicted.groups[0].published.value, null);
  assert.ok(conflicted.rows.every((r) => r.bp === null));
});

test("Veröffentlichte und gemischte Kapitalquoten werden mit Rundung abgestimmt", () => {
  const evidence = example.institutions[0].identity;
  const data = (first: number | null, second: number, precision = 1) => ({
    ...example,
    relationships: [
      ...example.relationships.filter(
        (r) =>
          r.target !== "Bank A" || (first === null && r.source === "Holding"),
      ),
      ...(first === null
        ? []
        : [
            {
              id: "holding-quote",
              source: "Holding",
              target: "Bank A",
              quote: { value: first, evidence },
            },
          ]),
      {
        id: "land-quote",
        source: "Land",
        target: "Bank A",
        quote: { value: second, evidence },
        quotePrecision: precision,
      },
    ],
  });
  assert.throws(() => loadAtlas(data(7500, 7500)), /Kapitalquoten/);
  assert.throws(() => loadAtlas(data(null, 3000)), /Kapitalquoten/);
  assert.throws(() => loadAtlas(data(7500, 2400)), /Kapitalquoten/);
  const structure = loadAtlas(data(7500, 2500)).profile("Bank A").structure;
  assert.equal(structure.quoteTotal, 10000);
  assert.equal(structure.total, null);
  assert.equal(structure.complete, false);
  assert.equal(
    loadAtlas(data(7501, 2500, 10)).profile("Bank A").structure.quoteTotal,
    10001,
  );
});

test("Eine Kapitalbeteiligung mit offener Quote kann unabhängig von anderen Rollen belegt sein", () => {
  const evidence = example.institutions[0].identity;
  const atlas = loadAtlas({
    ...example,
    institutions: example.institutions.map((i) =>
      i.id === "Verband" ? { ...i, structure: "teilweise" } : i,
    ),
    relationships: [
      ...example.relationships,
      {
        id: "offene-quote",
        source: "Land",
        target: "Verband",
        capitalParticipation: { value: true, evidence },
        roles: [
          { value: "Trägerschaft", evidence },
          { value: "Mitgliedschaft", evidence },
        ],
      },
    ],
  });
  assert.deepEqual(
    atlas.graph.relationships.find((r) => r.id === "offene-quote")?.kinds,
    ["Trägerschaft", "Mitgliedschaft", "Kapitalbeteiligung"],
  );
  assert.equal(atlas.profile("Verband").structure.rows[0].bp, null);
  assert.equal(
    atlas.profile("Land").investments.find((r) => r.id === "offene-quote")?.bp,
    null,
  );
  assert.equal(atlas.profile("Verband").holders[0].id, "offene-quote");
  assert.equal(
    atlas.profile("Verband").institutionalConnections[0].id,
    "offene-quote",
  );
});

test("Unselbstständige Einheiten können keine eigene Kapitalstruktur oder Kapitalbeteiligung haben", () => {
  const data = structuredClone(example);
  data.institutions.find((i) => i.id === "Bank A")!.kind =
    "Unselbstständige Einheit";
  assert.throws(() => loadAtlas(data), /Unselbstständige Einheit/);
  const outgoing = structuredClone(example);
  Object.assign(
    outgoing.institutions.find((i) => i.id === "Holding")!,
    {
      kind: "Unselbstständige Einheit",
      structure: "entfällt",
      capital: undefined,
    },
  );
  outgoing.relationships = outgoing.relationships.filter(
    (r) => r.target !== "Holding",
  );
  assert.throws(() => loadAtlas(outgoing), /Unselbstständige Einheit/);
});

test("Eine zugeordnete unselbstständige Einheit hält Kapital nur mit Vermerk zum rechtlichen Inhaber", () => {
  const evidence = example.relationships[0].capital.evidence;
  const unit = {
    id: "Vermögen",
    short: "Vermögen",
    name: "Vermögen",
    kind: "Unselbstständige Einheit",
    identity: evidence,
    structure: "entfällt",
  };
  const assignment = {
    id: "zuordnung",
    source: "Land",
    target: "Vermögen",
    role: { value: "Organisatorische Zuordnung", evidence },
  };
  const stake = {
    id: "anteil",
    source: "Vermögen",
    target: "Bank A",
    capitalParticipation: { value: true, evidence },
    note: { value: "Rechtlich beim Land", evidence },
  };
  const build = (relationships: object[]) => {
    const data = structuredClone(example) as any;
    data.institutions.find((i: any) => i.id === "Bank A").structure =
      "teilweise";
    data.institutions.push(unit);
    data.relationships.push(...relationships);
    return () => loadAtlas(data);
  };
  const atlas = build([assignment, stake])();
  assert.deepEqual(
    atlas.profile("Vermögen").investments.map((r) => r.id),
    ["anteil"],
  );
  // The assignment passes nothing on: the Land has no share through the unit.
  assert.ok(
    atlas
      .capitalShare("Land", "Bank A")
      .paths.every((p) => p.steps.every((s) => s.id !== "anteil")),
  );
  const rejected = /Unselbstständige Einheit/;
  assert.throws(build([stake]), rejected);
  assert.throws(build([assignment, { ...stake, note: undefined }]), rejected);
  assert.throws(
    build([assignment, { ...stake, note: { value: "x", evidence: [] } }]),
    rejected,
  );
  assert.throws(
    build([assignment, { ...stake, source: "Holding", target: "Vermögen" }]),
    rejected,
  );
});

test("Historische Fundstellen bleiben als Kontext mit tatsächlichem Datum verfügbar", () => {
  const data = structuredClone(snapshot);
  const historic = {
    source: "bank",
    location: "Vorjahr",
    extract: "Beispielstand",
    asOf: "2024-12-31",
  };
  Object.assign(data.relationships[0], { context: [historic] });
  const atlas = loadAtlas(data);
  assert.equal(
    atlas.relationship(data.relationships[0].id).context[0].asOf,
    "2024-12-31",
  );
  assert.equal(atlas.profile("nordlb").structure.complete, true);
  data.relationships[0].capital.evidence.push(historic);
  assert.throws(() => loadAtlas(data), /Zeitangaben/);
});

test("HanBG: Alleingesellschafter und Stammkapital im aktuellen Datenstand; historischer Referenzfall erhalten", () => {
  const profile = atlas.profile("hanbg");
  assert.equal(profile.structure.complete, true);
  assert.equal(profile.structure.base, 31597800000n);
  assert.deepEqual(
    profile.structure.rows.map((r) => [r.id, r.source, r.cents, r.bp]),
    [["ni-hanbg", "ni", 31597800000n, 10000]],
  );
  assert.ok(
    profile.structure.rows[0].capital?.evidence.some((e) =>
      e.location.includes("S. 15"),
    ),
  );
  assert.ok(
    profile.structure.rows[0].quote?.evidence.some((e) =>
      e.location.includes("S. 21"),
    ),
  );
  assert.equal(
    profile.investments.find((r) => r.target === "nordlb")?.bp,
    4899,
  );
  assert.equal(reference.profile("hanbg").structure.status, "nicht erfasst");
  assert.ok(!reference.graph.relationships.some((r) => r.id === "ni-hanbg"));
});

test("Gemeinsame Einträge gelten unabhängig von der Reihenfolge ihrer Felder als gleich", () => {
  const reversed = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.map(reversed)
      : value && typeof value === "object"
        ? Object.fromEntries(
            Object.entries(value)
              .reverse()
              .map(([key, inner]) => [key, reversed(inner)]),
          )
        : value;
  const relationship = snapshot.relationships[0];
  const merged = composeSnapshot(snapshot, {
    relationships: [reversed(relationship)],
  });
  assert.equal(merged.relationships.length, snapshot.relationships.length);
  const deviating = structuredClone(relationship);
  deviating.capital.evidence[0].source += "-anders";
  assert.throws(
    () => composeSnapshot(snapshot, { relationships: [reversed(deviating)] }),
    /Widersprüchliche Einträge/,
  );
});
