import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, regionalOverview } from "../src/model.ts";
import { loadAtlas } from "../src/atlas.ts";
import { evidence, example } from "./example.ts";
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
  const open = new Map([
    ["sparkasse-lemgo", "zv-sparkasse-lemgo"],
    [
      "sparkasse-bad-oeynhausen-porta-westfalica",
      "zv-sparkasse-bad-oeynhausen-porta-westfalica",
    ],
    ["stadtsparkasse-rheine", "stadt-rheine"],
    ["stadtsparkasse-lengerich", "stadt-lengerich"],
  ]);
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
      let holderProofs;
      if (open.has(profile.id)) {
        assert.equal(profile.holders.length, 0, entry.name);
        const pending = profile.pending.find(
          (r) => r.target === profile.id && r.source === open.get(profile.id),
        );
        assert.ok(pending?.open, entry.name);
        assert.equal(pending.role?.declared, "Trägerschaft", entry.name);
        assert.equal(pending.role.value, null, entry.name);
        assert.deepEqual(pending.role.evidence, [], entry.name);
        holderProofs = pending.context;
        assert.ok(
          holderProofs.some((item) => item.asOf),
          entry.name,
        );
        open.delete(profile.id);
      } else {
        assert.equal(profile.holders.length, 1, entry.name);
        holderProofs = profile.holders[0].roles.find(
          (role) => role.value === "Trägerschaft",
        )!.evidence;
        confirmed++;
      }
      assert.ok(memberProofs.length && holderProofs.length, entry.name);
      for (const item of [...memberProofs, ...holderProofs]) {
        assert.ok(item.location && item.extract, entry.name);
        assert.ok(atlas.sources.some((s) => s.id === item.source && s.url));
      }
    }
  }
  assert.equal(ranks.size, 70);
  assert.equal(ids.size, 70);
  assert.equal(confirmed, 66);
  assert.equal(open.size, 0);
});

test("Eine offene Mitgliedschaft und undatierte Hinweise ersetzen keinen Trägerbeleg", () => {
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
  assert.equal(check("Trägerschaft", "2024-12-31").found, 1);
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
