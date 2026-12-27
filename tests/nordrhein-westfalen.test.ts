import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, regionalOverview } from "../src/model.ts";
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
      assert.ok(profile.holders.length, entry.name);
      for (const holder of profile.holders) {
        const relationship = atlas.relationship(holder.id);
        const proofs = relationship.roles[0].evidence;
        assert.ok(proofs.length, holder.id);
        for (const item of proofs) {
          assert.ok(item.location && item.extract, holder.id);
          assert.ok(atlas.sources.some((s) => s.id === item.source && s.url));
        }
      }
    }
  }
  assert.equal(ranks.size, 70);
  assert.equal(ids.size, 70);
});

test("Einzelanteile sind vom jeweiligen Stammkapital und vom Verbandsanteil getrennt", () => {
  const capital = (bank: string, association: string) =>
    atlas.relationship(bank + "-" + association);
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
