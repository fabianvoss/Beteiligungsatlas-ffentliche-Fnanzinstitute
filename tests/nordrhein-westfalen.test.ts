import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, regionalOverview } from "../src/model.ts";
import { loadAtlas } from "../src/atlas.ts";
import { evidence, example } from "./example.ts";
import nrwData from "../data/nordrhein-westfalen-2025-12-31.json" with { type: "json" };
import { loadSparkassenUniverse } from "../src/sparkassen.ts";
import rheinland from "../data/universe/sparkassen-nordrhein-westfalen-rsgv-2025-12-31.json" with { type: "json" };
import westfalen from "../data/universe/sparkassen-nordrhein-westfalen-svwl-2025-12-31.json" with { type: "json" };

const areas = [
  {
    association: "rsgv",
    region: "Nordrhein-Westfalen (Rheinland)",
    universe: rheinland,
    count: 27,
  },
  {
    association: "svwl",
    region: "Nordrhein-Westfalen (Westfalen-Lippe)",
    universe: westfalen,
    count: 43,
  },
];

test("Die beiden Verbandsgebiete decken 70 verschiedene Sparkassen in NRW ab", () => {
  const ranks = new Set<number>();
  const ids = new Set<string>();
  let confirmed = 0;
  const nrw = regionalOverview!.regions.find((r) => r.id === "nw")!;
  for (const { association, region, universe, count } of areas) {
    const result = loadSparkassenUniverse(atlas, universe, {
      association,
      region,
    });
    assert.equal(result.expected, count);
    assert.deepEqual(result.missing, []);
    assert.ok(nrw.coverage.some((row) => row.region === region));
    for (const entry of result.entries) {
      ranks.add(entry.rank);
      ids.add(entry.id!);
      const profile = atlas.profile(entry.id!);
      assert.ok(profile.seats?.value, entry.name);
      assert.deepEqual(
        profile.lands,
        profile.seats.value.split(/, | und /).map(() => "nw"),
        entry.name,
      );
      const membership = profile.institutionalConnections.find(
        (r) => r.target === association && r.kinds.includes("Mitgliedschaft"),
      );
      assert.ok(membership, entry.name);
      const memberProofs = membership.roles.find(
        (role) => role.value === "Mitgliedschaft",
      )!.evidence;
      assert.equal(profile.holders.length, 1, entry.name);
      const holderProofs = profile.holders[0].roles.find(
        (role) => role.value === "Trägerschaft",
      )!.evidence;
      confirmed++;
      assert.ok(memberProofs.length && holderProofs.length, entry.name);
      for (const item of [...memberProofs, ...holderProofs]) {
        assert.ok(item.location && item.extract, entry.name);
        assert.ok(atlas.sources.some((s) => s.id === item.source && s.url));
      }
    }
  }
  assert.equal(ranks.size, 70);
  assert.equal(ids.size, 70);
  assert.equal(confirmed, 70);
});

test("Auch datierte offene Trägerschaften ersetzen keinen belegten Träger im Grundgesamtheitsabgleich", () => {
  const universe = {
    asOf: example.asOf,
    checked: example.updated,
    basis: "Rangliste",
    sources: ["register"],
    entries: [
      { rank: 1, name: "Bank A", seat: "Ort", id: "Bank A", status: "erfasst" },
    ],
    deviations: [],
  };
  const area = { association: "Verband", region: "Test" };
  const check = (role: string, asOf?: string) =>
    loadSparkassenUniverse(
      loadAtlas({
        ...example,
        institutions: example.institutions.map((i) => ({
          ...i,
          structure: "nicht erfasst",
          capital: undefined,
        })),
        relationships: [
          {
            id: "mitglied",
            source: "Bank A",
            target: "Verband",
            role: { value: "Mitgliedschaft", evidence },
          },
          {
            id: "offen",
            source: "Land",
            target: "Bank A",
            role: { value: role, evidence: [] },
            open: "Zuordnung am Stichtag offen",
            context: [{ ...evidence[0], asOf }],
          },
        ],
        coverage: [
          {
            region: area.region,
            group: "Sparkassen und kommunale Träger",
            relationship: "Trägerschaft",
            status: "teilweise erfasst",
            checked: universe.checked,
            reason: "1 von 1 Sparkassen erfasst",
          },
        ],
      }),
      universe,
      area,
    );
  assert.throws(() => check("Trägerschaft", "2024-12-31"), /Bank A/);
  assert.throws(() => check("Mitgliedschaft", "2024-12-31"), /Bank A/);
  assert.throws(() => check("Trägerschaft"), /Bank A/);
});

test("Einzelanteile sind vom jeweiligen Stammkapital und vom Verbandsanteil getrennt", () => {
  const capital = (bank: string, association: string) =>
    atlas.relationship(bank + "-" + association);
  assert.equal(capital("kreissparkasse-koeln", "rsgv").bp, 1568);
  assert.equal(capital("sparkasse-koelnbonn", "rsgv").bp, 1553);
  assert.equal(capital("sparkasse-essen", "rsgv").bp, 540);
  assert.equal(capital("sparkasse-muensterland-ost", "svwl").bp, 805);
  assert.equal(capital("sparkasse-dortmund", "svwl").bp, 668);
  assert.equal(capital("kreissparkasse-steinfurt", "svwl").bp, 342);
  const city = atlas.relationship("stadt-dortmund-zv-sparkasse-dortmund");
  assert.equal(city.bp, null);
  assert.equal(city.associationShare?.value?.numerator, 189n);
  assert.equal(city.associationShare?.value?.denominator, 200n);
});

test("Für Paderborn und Höxter gelten die festen Brüche, die Verteilung in Lippe bleibt offen", () => {
  const share = (member: string) =>
    atlas.relationship(member + "-zv-sparkasse-paderborn-detmold-hoexter");
  assert.equal(
    share("kreis-paderborn").associationShare?.value?.fraction,
    "3629/17500",
  );
  assert.equal(
    share("stadt-hoexter").associationShare?.value?.fraction,
    "17/600",
  );
  assert.equal(share("kreis-lippe").associationShare?.value, undefined);
  assert.ok(share("kreis-lippe").open);
  assert.equal(
    atlas.profile("sparkasse-paderborn-detmold-hoexter").seats?.value,
    "Detmold und Paderborn",
  );
});

test("Die belegte Stimmenverteilung verhindert nur bei Einfluss die Zurechnung der Zweckverbandsanteile", () => {
  for (const [member, association, bank, bp] of [
    [
      "stadt-gummersbach",
      "zv-sparkasse-gummersbach",
      "sparkasse-gummersbach",
      5090,
    ],
    [
      "stadt-luenen",
      "zv-sparkasse-an-der-lippe",
      "sparkasse-an-der-lippe",
      5504,
    ],
  ] as const) {
    const relation = atlas.relationship(member + "-" + association);
    assert.equal(relation.noVotingMajority?.value, true);
    assert.ok(relation.noVotingMajority.evidence.length >= 2);
    const influence = atlas.influenceNet(bank);
    assert.ok(
      influence.stakes.some(
        (s) =>
          s.source === association && s.target === bank && s.total.bp === 10000,
      ),
    );
    assert.ok(
      !influence.stakes.some((s) => s.source === member && s.target === bank),
    );
    const outgoing = atlas.influenceNet(member);
    assert.ok(
      outgoing.stakes.some(
        (s) =>
          s.target === association && s.source === member && s.total.bp === bp,
      ),
    );
    assert.ok(
      !outgoing.stakes.some((s) => s.target === bank && s.source === member),
    );
    assert.equal(atlas.capitalShare(member, bank).total.bp, bp);
  }
});

test("Alle 352 NRW-Institutionen haben je einen belegten Sitz und eine Länderzuordnung", () => {
  const counts = { Bank: 70, Verband: 42, Kommune: 240 };
  for (const [kind, count] of Object.entries(counts)) {
    const institutions = nrwData.institutions.filter((i) => i.kind === kind);
    assert.equal(institutions.length, count);
    for (const i of institutions) {
      const profile = atlas.profile(i.id);
      assert.ok(profile.seats?.value && profile.seats.evidence.length, i.id);
      assert.ok(
        profile.lands.length && profile.lands.every((l) => l === "nw"),
        i.id,
      );
    }
  }
});

test("Die ergänzende Belegprüfung schließt die vier Trägerschaftslücken und belegt weitere feste Anteile", () => {
  for (const [holder, bank] of [
    ["zv-sparkasse-lemgo", "sparkasse-lemgo"],
    [
      "zv-sparkasse-bad-oeynhausen-porta-westfalica",
      "sparkasse-bad-oeynhausen-porta-westfalica",
    ],
    ["stadt-rheine", "stadtsparkasse-rheine"],
    ["stadt-lengerich", "stadtsparkasse-lengerich"],
  ]) {
    const relation = atlas.relationship(holder + "-" + bank);
    assert.ok(
      relation.soleHolder &&
        relation.roles.some(
          (r) => r.value === "Trägerschaft" && r.evidence.length,
        ),
    );
  }
  for (const [member, target, bp] of [
    ["sparkasse-krefeld", "rsgv", 521],
    ["sparkasse-muelheim-an-der-ruhr", "rsgv", 164],
    ["stadtsparkasse-haan-rheinl", "rsgv", 33],
    ["stadtsparkasse-langenfeld-rhld", "rsgv", 90],
    ["stadtsparkasse-rheine", "svwl", 76],
  ] as const)
    assert.equal(atlas.relationship(member + "-" + target).bp, bp);
  for (const [member, target, bp] of [
    ["stadt-aachen", "zv-sparkasse-aachen", 5000],
    ["staedteregion-aachen", "zv-sparkasse-aachen", 5000],
    [
      "stadt-bad-oeynhausen",
      "zv-sparkasse-bad-oeynhausen-porta-westfalica",
      6300,
    ],
    [
      "stadt-porta-westfalica",
      "zv-sparkasse-bad-oeynhausen-porta-westfalica",
      3700,
    ],
    ["kreis-minden-luebbecke", "zv-sparkasse-minden-luebbecke", 4900],
    ["stadt-minden", "zv-sparkasse-minden-luebbecke", 4200],
    ["stadt-petershagen", "zv-sparkasse-minden-luebbecke", 900],
  ] as const)
    assert.equal(atlas.relationship(member + "-" + target).associationBp, bp);
  for (const member of [
    "stadt-bad-berleburg",
    "stadt-bad-laasphe",
    "gemeinde-erndtebrueck",
  ]) {
    const relation = atlas.relationship(member + "-zv-sparkasse-wittgenstein");
    assert.ok(relation.kinds.includes("Mitgliedschaft"));
    assert.equal(relation.associationBp, null);
  }
});
