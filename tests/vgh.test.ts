import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas } from "../src/model.ts";
import { loadAtlas } from "../src/atlas.ts";
import { snapshotOf, evidence } from "./example.ts";

const vgh = [
  "landschaftliche-brandkasse-hannover",
  "provinzial-leben-hannover",
  "provinzial-kranken-hannover",
  "provinzial-pensionskasse-hannover",
];
const lbk = vgh[0];
const landschaften = [
  "calenberg-grubenhagensche-landschaft",
  "emslaendische-landschaft",
  "hildesheimsche-landschaft",
  "hoya-diepholzsche-landschaft",
  "landschaft-bremen-verden",
  "lueneburgische-landschaft",
  "osnabrueckische-landschaft",
];

test("Die Marke VGH führt zu vier getrennten Rechtsträgern", () => {
  for (const term of ["VGH", "VGH Versicherungen"]) {
    const found = atlas.search(term).slice(0, 4);
    assert.deepEqual(found.map((i) => i.id).sort(), [...vgh].sort(), term);
  }
  assert.equal(atlas.search("ÖVB")[0]?.id, lbk);
});

test("Träger der Brandkasse sind sieben Landschaften ohne Quote", () => {
  const { holders, structure } = atlas.profile(lbk);
  assert.deepEqual(holders.map((r) => r.source).sort(), landschaften);
  assert.ok(holders.every((r) => r.bp === null && !r.soleHolder));
  assert.equal(structure.rows.length, 0);
});

test("Ein Verbindungspfad führt bis zur Quelle", () => {
  // Brandkasse 60 % an der Holding, die die Provinzial Kranken ganz hält.
  const share = atlas.capitalShare(lbk, "provinzial-kranken-hannover");
  assert.equal(share.direct.state, "nicht erfasst");
  assert.equal(share.total.bp, 6000);
  const [path] = share.paths;
  assert.deepEqual(
    path.steps.map((s) => [s.source, s.target, s.share.bp]),
    [
      [lbk, "ao-beteiligungsgesellschaft", 6000],
      ["ao-beteiligungsgesellschaft", "provinzial-kranken-hannover", 10000],
    ],
  );
  const proof = atlas.relationship(path.steps[1].id).quote!.evidence[0];
  assert.match(proof.extract, /hundertprozentige Töchter/);
  const source = atlas.sources.find((s) => s.id === proof.source);
  assert.match(source!.url, /^https:\/\/www\.vgh\.de\/.*VGH-PK-GB-2025/);
});

test("Die Trägerkapitalanteile der öffentlich-rechtlichen Versicherer sind Kapitalquoten", () => {
  const rows = (id: string) =>
    atlas
      .profile(id)
      .structure.rows.map((r) => [r.source, r.bp])
      .sort();
  assert.deepEqual(rows("provinzial-leben-hannover"), [
    [lbk, 9000],
    ["svn", 1000],
  ]);
  assert.deepEqual(rows("oldenburgische-landesbrandkasse"), [
    [lbk, 8000],
    ["ni", 1000],
    ["svn", 1000],
  ]);
  assert.deepEqual(rows("oeffentliche-leben-oldenburg"), [
    ["ni", 1000],
    ["oldenburgische-landesbrandkasse", 9000],
  ]);
  assert.deepEqual(rows("ostfriesische-brandkasse"), [
    [lbk, 2500],
    ["ostfriesische-landschaft", 5000],
    ["svn", 2500],
  ]);
});

test("Durchgerechnete Konzernquoten stehen nicht als unmittelbare Anteile im Bestand", () => {
  const direct = (target: string) =>
    atlas.graph.relationships.some(
      (r) => r.source === lbk && r.target === target,
    );
  for (const target of [
    "provinzial-kranken-hannover",
    "alte-oldenburger-kranken",
    "oeffentliche-leben-oldenburg",
    "deutsche-rueck",
  ])
    assert.equal(direct(target), false, target);
  assert.equal(
    atlas.capitalShare(lbk, "oeffentliche-leben-oldenburg").total.bp,
    7200,
  );
});

// Use the recorded relationship and its source amount/quote, not the profile
// rows that are being tested. New evidenced holders then extend the expectation.
function recordedCapital(target: string, base?: bigint) {
  return atlas.graph.relationships
    .filter((r) => r.target === target)
    .map((r) => atlas.relationship(r.id))
    .filter((r) => r.capitalParticipation?.value || r.quote || r.capital)
    .map((r) => {
      if (r.capital?.value != null && !r.quote)
        assert.ok(base, "Bezugsgröße für " + target);
      return [
        r.source,
        r.quote?.value ??
          (r.capital?.value != null && base
            ? Number((r.capital.value * 10000n + base / 2n) / base)
            : null),
      ] as const;
    })
    .sort();
}
function profileCapital(target: string) {
  return atlas
    .profile(target)
    .structure.rows.map((r) => [r.source, r.bp] as const)
    .sort();
}

test("Die Deutsche Rück verbindet Brandkasse und Ostfriesische Brandkasse", () => {
  const expected = recordedCapital("deutsche-rueck");
  const old = [
    ["norddeutsche-gesellschaft-vermoegensanlagen", 2000],
    ["ostfriesische-brandkasse", 115],
    // Geschäftsbericht 2025 der SV Holding: Anteile der Tochtergesellschaft.
    ["sv-gebaeude", 2000],
  ] as const;
  for (const [id, bp] of old) assert.equal(new Map(expected).get(id), bp, id);
  assert.deepEqual(profileCapital("deutsche-rueck"), expected);
});

test("Die ÖRAG verbindet ÖSA Feuer und Ostfriesische Brandkasse", () => {
  const expected = recordedCapital("oerag");
  const old = [
    ["oesa-feuer", 50],
    ["ostfriesische-brandkasse", 50],
    ["sv-leben", 1700],
  ] as const;
  for (const [id, bp] of old) assert.equal(new Map(expected).get(id), bp, id);
  assert.deepEqual(profileCapital("oerag"), expected);
});

test("VöV Rück: belegte Kapitalanteile und bloße nominale Mitgliedschaft bleiben getrennt", () => {
  const target = "voev-rueck";
  const expected = recordedCapital(target, 1300000000n);
  assert.deepEqual(profileCapital(target), expected);
  const oldenburg = atlas.relationship(
    atlas.graph.relationships.find(
      (r) =>
        r.source === "oldenburgische-landesbrandkasse" && r.target === target,
    )!.id,
  );
  assert.ok(oldenburg);
  const direct = atlas.capitalShare(oldenburg.source, target).direct;
  if (oldenburg.note?.value?.includes("keine Vermögensquote")) {
    assert.match(
      oldenburg.note?.value ?? "",
      /331\.760 EUR nominales, nicht eingefordertes Stammkapital/,
    );
    assert.match(oldenburg.note?.value ?? "", /keine Vermögensquote/);
    const nominalMembers = atlas.graph.relationships
      .filter((r) => r.target === target)
      .map((r) => atlas.relationship(r.id))
      .filter((r) => r.note?.value?.includes("keine Vermögensquote"));
    const svLeben = nominalMembers.find((r) => r.source === "sv-leben");
    assert.match(
      svLeben?.note?.value ?? "",
      /10,06 % nominales, nicht eingefordertes Stammkapital/,
    );
    assert.ok(nominalMembers.length > 0);
    for (const r of nominalMembers) {
      assert.deepEqual(r.kinds, ["Mitgliedschaft"], r.source);
      assert.equal(r.bp, null, r.source);
      assert.ok(
        atlas
          .profile(target)
          .institutionalConnections.some((c) => c.id === r.id),
        r.source,
      );
      assert.equal(
        atlas.capitalShare(r.source, target).direct.state,
        "nicht erfasst",
        r.source,
      );
    }
    assert.equal(direct.bp, null);
  } else {
    // Historical data records a capital base of EUR 13m and EUR 331,760.
    assert.equal(oldenburg.capital?.value, 33176000n);
    assert.equal(atlas.profile(target).capital?.value, 1300000000n);
    assert.equal(direct.bp, 255);
  }
  // The arithmetic of a genuine capital amount must still work when the
  // historical recording has been superseded by evidence of membership only.
  const fixture = loadAtlas(
    snapshotOf([["Eigner", "Verband", "33176000/1300000000"]], {
      relationships: [
        {
          id: "Mitglied-Verband",
          source: "Mitglied",
          target: "Verband",
          role: { value: "Mitgliedschaft", evidence },
        },
      ],
    }),
  );
  assert.deepEqual(
    fixture.profile("Verband").structure.rows.map((r) => [r.source, r.bp]),
    [["Eigner", 255]],
  );
  assert.equal(fixture.capitalShare("Eigner", "Verband").direct.bp, 255);
  assert.equal(
    fixture.capitalShare("Mitglied", "Verband").direct.state,
    "nicht erfasst",
  );
});

test("Die Oldenburger Anteile stützen sich auf die am Stichtag geltende Satzung", () => {
  assert.ok(!atlas.sources.some((s) => s.id === "oevo-satzungen-2022"));
  const [, proof] = atlas.relationship(
    "oldenburgische-landesbrandkasse-oeffentliche-leben-oldenburg",
  ).quote!.evidence;
  assert.equal(proof.source, "oevo-satzungen-2022-05");
});
