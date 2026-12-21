import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas } from "../src/atlas.ts";
import snapshot from "../data/nordlb-2025-12-31.json" with { type: "json" };

test("Acht unmittelbare Träger gemäß Satzung vom 20.06.2025, §§ 2 und 3", () => {
  const view = loadAtlas(snapshot).capital(false);
  assert.equal(view.total, 318216497531n);
  assert.deepEqual(Object.fromEntries(view.rows.map((r) => [r.id, r.cents])), {
    ni: 29010710731n,
    st: 19800000006n,
    svn: 28253943226n,
    sbv: 5654985405n,
    szv: 3924404704n,
    hanbg: 155905786859n,
    gamma: 37833333300n,
    delta: 37833333300n,
  });
});

test("Niedersachsen ersetzt Land und HanBG ohne Doppelzählung", () => {
  const atlas = loadAtlas(snapshot);
  const { rows } = atlas.capital(false);
  assert.equal(rows.find((r) => r.id === "ni")?.bp, 912);
  assert.equal(rows.find((r) => r.id === "hanbg")?.bp, 4899);
  const grouped = atlas.capital(true);
  assert.equal(grouped.rows.length, 7);
  assert.equal(grouped.rows[0].bp, 5811);
  assert.equal(grouped.rows[0].cents, 184916497590n);
  assert.equal(grouped.total, 318216497531n);
  assert.ok(!grouped.rows.some((r) => r.id === "ni" || r.id === "hanbg"));
});

test("Fehlende Belege lassen nur die betroffenen Aussagen und Folgerechnungen offen", () => {
  const data = structuredClone(snapshot);
  data.holders[0].capital.evidence = [];
  data.bank.seats.evidence = [];
  const atlas = loadAtlas(data);
  assert.equal(atlas.profile.seats.value, null);
  assert.equal(atlas.capital(false).rows[0].cents, null);
  assert.equal(atlas.capital(true).rows[0].bp, null);
  assert.equal(atlas.capital(true).total, null);
  assert.equal(atlas.capital(false).rows[1].bp, 1189);
});

for (const [reason, change] of Object.entries<(data: typeof snapshot) => void>({
  "unbekannte Quelle": (d) => {
    d.holders[1].role.evidence[0].source = "fehlt";
  },
  "unbekanntes Ziel": (d) => {
    d.holders[0].target = "andere-bank";
  },
  "unbekanntes Gruppenmitglied": (d) => {
    d.group.members[0] = "falsch";
  },
  "doppeltes Gruppenmitglied": (d) => {
    d.group.members.push("ni");
  },
  "doppelte Kennung": (d) => {
    d.holders[1].id = d.holders[0].id;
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
    d.holders[0].capital.value = "155905786858";
  },
  "abweichende veröffentlichte Zusammenfassung": (d) => {
    d.group.published.value = 5900;
  },
  "ungültiges Datumsformat": (d) => {
    d.asOf = "31.12.2025";
  },
  "gebrochene Cent": (d) => {
    d.holders[0].capital.value = "0.5";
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
  data.holders[1].capital.evidence = [];
  data.holders[2].capital.value = data.bank.capital.value;
  assert.throws(() => loadAtlas(data), /Stammkapital/);
});

test("Ein Dokumentstand nach dem Abruf ist widersprüchlich", () => {
  const data = structuredClone(snapshot);
  data.sources[0].version = "2028-01-01";
  assert.throws(() => loadAtlas(data), /Zeitangaben/);
});

test("Ohne Identitätsnachweis erscheint der Langname auch in der Suche nicht", () => {
  const data = structuredClone(snapshot);
  data.bank.identity = [];
  const atlas = loadAtlas(data);
  assert.equal(atlas.profile.name, null);
  assert.deepEqual(atlas.search("Norddeutsche Landesbank"), []);
  assert.equal(atlas.search("NORD/LB")[0].name, null);
});

test("Die Aufschlüsselung belegt für sich keine veröffentlichte Gruppenquote", () => {
  const data = structuredClone(snapshot);
  data.group.published.evidence = data.group.published.evidence.filter(
    (e) => e.source !== "bericht",
  );
  const atlas = loadAtlas(data);
  assert.equal(atlas.group.published.value, null);
  assert.equal(atlas.combined.bp, 5811);
});

test("Der Staatsvertrag allein belegt nicht den Bereich der einzelnen FIDES-Gesellschaft", () => {
  const data = structuredClone(snapshot);
  data.holders[1].note.evidence = data.holders[1].note.evidence.filter(
    (e) => e.source !== "bank",
  );
  assert.equal(loadAtlas(data).holders[1].note.value, null);
});

test("Das Beziehungsnetz behält Institutionen ohne belegte Trägerschaft oder Kapitalbeteiligung einzeln bei", () => {
  const data = structuredClone(snapshot);
  const [unconnected, onlyRole, onlyCapital] = data.holders;
  unconnected.role.evidence = [];
  unconnected.capital.evidence = [];
  onlyRole.capital.evidence = [];
  onlyCapital.role.evidence = [];
  const { graph, holderCount } = loadAtlas(data);
  assert.equal(holderCount, 6);
  assert.ok(graph.institutions.some((h) => h.id === unconnected.id));
  assert.ok(!graph.relationships.some((r) => r.source === unconnected.id));
  assert.equal(
    graph.relationships.find((r) => r.source === onlyRole.id)?.kind,
    "Trägerschaft",
  );
  assert.equal(
    graph.relationships.find((r) => r.source === onlyCapital.id)?.kind,
    "Kapitalbeteiligung",
  );
  assert.equal(
    graph.relationships.find((r) => r.source === "ni")?.kind,
    "Trägerschaft und Kapitalbeteiligung",
  );
});
