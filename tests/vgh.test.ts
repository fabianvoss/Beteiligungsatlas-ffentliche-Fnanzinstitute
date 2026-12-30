import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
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
  // The insurer research package (PR #163) supersedes the older recording.
  // Presence of that source package, not the relationship under test, selects
  // the evidence regime. Its SFCR 2025 pp. 12–13, 40 and GB p. 50 distinguish
  // uncalled nominal capital from an actual economic participation.
  const insurerResearch = existsSync(
    new URL("../data/versicherer-lbs-2025-12-31.json", import.meta.url),
  );
  // Before PR #163: VGH GB 2025 and Brandenburg-Berlin sources, as recorded
  // in the original data. Amounts in cents; published quotes in basis points.
  const amounts = {
    [lbk]: 33700000n,
    "provinzial-leben-hannover": 8800000n,
    "oldenburgische-landesbrandkasse": 33176000n,
    "oeffentliche-leben-oldenburg": 10296000n,
    "ostfriesische-brandkasse": 1976000n,
    "oesa-feuer": 11100000n,
    "oesa-leben": 9100000n,
  };
  const oldQuotes = { "feuersozietaet-bb": 192, vkb: 1782 };
  const historicalCapital = [
    ...Object.entries(amounts).map(
      ([id, cents]) =>
        [id, Number((cents * 10000n + 650000000n) / 1300000000n)] as const,
    ),
    ...Object.entries(oldQuotes),
  ].sort();
  const nominal = {
    [lbk]: "337 Tsd. EUR (gerundet)",
    "provinzial-leben-hannover": "88 Tsd. EUR (gerundet)",
    "oldenburgische-landesbrandkasse": "331.760 EUR",
    "oeffentliche-leben-oldenburg": "102.960 EUR",
    "ostfriesische-brandkasse": "19.760 EUR",
    "oesa-feuer": "111 Tsd. EUR (gerundet)",
    "oesa-leben": "91 Tsd. EUR (gerundet)",
    "feuersozietaet-bb": "1,92 %",
    vkb: "0,25 % unmittelbar; 17,82 % für die Gruppe",
    "provinzial-holding": "0,50 %",
    "provinzial-versicherung": "17,89 %",
    "provinzial-lebensversicherung": "12,92 %",
    "provinzial-nord-brandkasse": "7,00 %",
    "lippische-landesbrandversicherung": "1,42 %",
    "protect-versicherung": "0,10 %",
    "sparkassen-direktversicherung": "0,10 %",
    "sv-holding-stuttgart": "3,39 %",
    "sv-gebaeude": "10,08 %",
    "sv-leben": "10,06 %",
    "bayerischer-versicherungsverband": "1,69 %",
    "bayerische-landesbrandversicherung": "1,39 %",
    "bayern-versicherung-leben": "10,07 %",
    "saarland-feuerversicherung": "2,09 %",
    consal: "0,01 %",
    "union-krankenversicherung": "0,40 %",
    "deutsche-rueck": "184 Tsd. EUR (gerundet)",
  };
  // BGV GB p. 43 and BGV AG GB p. 49 describe liability rather
  // than a recognised participation; these use an open field, not a note.
  const liability = { bgv: "39.130 EUR", "bgv-versicherung": "0,2 Mio. EUR" };
  const expectedMembers = insurerResearch
    ? [...Object.keys(nominal), ...Object.keys(liability)].sort()
    : [];
  const expectedCapital = insurerResearch ? [] : historicalCapital;
  const incoming = atlas.graph.relationships.filter((r) => r.target === target);
  assert.deepEqual(
    incoming.map((r) => r.source).sort(),
    [...expectedMembers, ...expectedCapital.map(([id]) => id)].sort(),
  );
  assert.equal(
    atlas.profile(target).structure.rows.length,
    insurerResearch ? 0 : 9,
  );
  assert.deepEqual(profileCapital(target), expectedCapital);
  assert.deepEqual(
    atlas
      .profile(target)
      .institutionalConnections.filter((r) => r.target === target)
      .map((r) => r.source)
      .sort(),
    expectedMembers,
  );
  if (insurerResearch) {
    for (const id of expectedMembers) {
      const r = atlas.relationship(id + "-" + target);
      assert.deepEqual(r.kinds, ["Mitgliedschaft"], id);
      assert.equal(r.bp, null, id);
      assert.equal(r.capital, undefined, id);
      assert.equal(r.quote, undefined, id);
      assert.ok(
        atlas.profile(id).institutionalConnections.some((c) => c.id === r.id),
        id,
      );
      assert.ok(!atlas.profile(id).investments.some((c) => c.id === r.id), id);
      assert.equal(
        atlas.capitalShare(id, target).direct.state,
        "nicht erfasst",
        id,
      );
      if (id in nominal) {
        assert.ok(
          r.note?.value?.includes(nominal[id as keyof typeof nominal]),
          id,
        );
        assert.match(
          r.note?.value ?? "",
          /nominales, nicht eingefordertes Stammkapital/,
          id,
        );
        assert.match(r.note?.value ?? "", /keine Vermögensquote/, id);
        assert.ok(r.note?.evidence.length, id);
      } else {
        assert.ok(
          r.open?.includes(liability[id as keyof typeof liability]),
          id,
        );
        assert.match(r.open ?? "", /keine wirtschaftliche Beteiligung/, id);
      }
    }
  } else {
    assert.equal(atlas.profile(target).capital?.value, 1300000000n);
    for (const [id, bp] of historicalCapital) {
      const r = atlas.relationship(id + "-" + target);
      assert.deepEqual(r.kinds, ["Kapitalbeteiligung"], String(id));
      assert.equal(
        r.capital?.value,
        amounts[id as keyof typeof amounts],
        String(id),
      );
      assert.equal(
        r.quote?.value,
        oldQuotes[id as keyof typeof oldQuotes],
        String(id),
      );
      assert.equal(
        atlas.capitalShare(String(id), target).direct.bp,
        id === "vkb" ? null : bp,
        String(id),
      );
    }
    // The historic 17.82% is explicitly attributed at group level.
    assert.equal(
      atlas.relationship("vkb-voev-rueck").combined?.value,
      "zugerechnete Anteile",
    );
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
