import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, reference } from "../src/model.ts";
import { loadSparkassenUniverse } from "../src/sparkassen.ts";
import data from "../data/bayern-2025-12-31.json" with { type: "json" };
import universe from "../data/universe/sparkassen-bayern-2025-12-31.json" with { type: "json" };
const link = (source: string, target: string) => {
  const r = atlas.graph.relationships.find(
    (r) => r.source === source && r.target === target,
  );
  assert.ok(r, source + " → " + target);
  return atlas.relationship(r.id);
};
test("Die 55 bayerischen Sparkassen sind zum Stichtag eindeutig belegt", () => {
  const weightedMembers = new Map([
    ["kreissparkasse-traunstein-trostberg", 74],
    ["sparkasse-ansbach", 253],
    ["sparkasse-aschaffenburg-miltenberg", 299],
    ["sparkasse-bamberg", 144],
    ["sparkasse-forchheim", 48],
    ["sparkasse-fuerstenfeldbruck", 148],
    ["sparkasse-kulmbach-kronach", 144],
    ["sparkasse-mittelfranken-sued", 300],
    ["sparkasse-neu-ulm-illertissen", 171],
    ["sparkasse-regensburg", 163],
  ]);
  const result = loadSparkassenUniverse(atlas, universe, {
    association: "svb",
    region: "Bayern",
  });
  assert.equal(result.found, 55);
  assert.deepEqual(result.missing, []);
  for (const { id } of universe.entries) {
    const p = atlas.profile(id);
    assert.ok(p.holders.length, id);
    for (const holder of p.holders)
      assert.ok(
        atlas.relationship(holder.id).roles.some((r) => r.evidence.length),
        holder.id,
      );
    const membership = link(id, "svb");
    const weighted = weightedMembers.get(id);
    assert.ok(membership.kinds.includes("Mitgliedschaft"));
    assert.equal(membership.bp, weighted ?? null, id);
    if (weighted === undefined)
      assert.equal(membership.classStake, undefined, id);
    else {
      assert.deepEqual(
        membership.classStake?.components.map((row) => row.id),
        ["I", "II"],
        id,
      );
      assert.ok(
        membership.classShares?.every(
          (row) =>
            row.share.evidence.length > 0 &&
            row.share.evidence.every((e) => e.asOf === atlas.asOf),
        ),
        id,
      );
    }
  }
  assert.ok(
    link("stadtsparkasse-muenchen", "svb").context.some(
      (e) => e.asOf === "2026-06-30" && e.extract.includes("8,66 %"),
    ),
  );
  assert.ok(universe.entries.some((e) => e.id === "sparkasse-oberpfalz-nord"));
  assert.ok(
    universe.entries.some(
      (e) => e.id === "sparkasse-eschenbach-neustadt-vohenstrauss",
    ),
  );
  assert.equal(
    reference.graph.institutions.some(
      (i) => i.id === "stadtsparkasse-muenchen",
    ),
    false,
  );
});
test("Ansbachs Wege am SVB, zur VKB, zur DekaBank und zur Holding beachten die Kapitalklassen", () => {
  const ansbach = "sparkasse-ansbach";
  const membership = "sparkasse-ansbach-mitglied-svb";
  const capital = (to: string) => atlas.capitalShare(ansbach, to);
  const exactPath = (to: string, ids: string[]) => {
    const match = capital(to).paths.find(
      (path) =>
        path.steps.length === ids.length &&
        path.steps.every((step, index) => step.id === ids[index]),
    );
    assert.ok(match, ids.join(" → "));
    return match;
  };
  assert.deepEqual(capital("svb").total.value, {
    numerator: 2125360363197n,
    denominator: 83849873671000n,
  });
  assert.deepEqual(exactPath("vkb", [membership, "svb-vkb"]).share.value, {
    numerator: 14931n,
    denominator: 5000000n,
  });
  assert.deepEqual(
    exactPath("vkb", ["sparkasse-ansbach-vbg", "vbg-vkb"]).share.value,
    {
      numerator: 9441n,
      denominator: 625000n,
    },
  );
  assert.deepEqual(
    exactPath("dekabank", [membership, "svb-dsgv-oek", "dsgv-oek-dekabank"])
      .share.value,
    {
      numerator: 26523n,
      denominator: 20000000n,
    },
  );
  assert.equal(
    exactPath("dekabank", [
      membership,
      "svb-deka-erwerbsgesellschaft",
      "deka-erwerbsgesellschaft-dekabank",
    ]).share.state,
    "offen",
  );
  assert.equal(capital("dsgv-oek").total.state, "offen");
  assert.equal(capital("sondervermoegen-berlin").known.state, "nicht erfasst");
  assert.equal(capital("bayernlb-holding").total.state, "offen");
  assert.equal(link("svb", "bayernlb-holding").bp, 1983);
});

test("Der unbekannte SVB-Klassenrest an der VKB wird getrennt gerechnet", () => {
  const svb = atlas.assetsNet("svb");
  assert.deepEqual(
    svb.unknownOwnerClasses?.map(({ name, share }) => [name, share.value]),
    [
      ["Stammkapital I", { numerator: 82653n, denominator: 100000n }],
      ["Stammkapital II", { numerator: 82509n, denominator: 100000n }],
    ],
  );
  const rest = atlas
    .assetsNet("vkb")
    .stakes.find((s) => s.source === "svb" && s.target === "vkb");
  assert.deepEqual(rest?.unknownHolders?.value, {
    numerator: 58766283n,
    denominator: 500000000n,
  });
  const holding = atlas
    .assetsNet("bayernlb-holding")
    .stakes.find((s) => s.source === "svb" && s.target === "bayernlb-holding");
  assert.equal(holding?.total.state, "offen");
  assert.equal(holding?.unknownHolders, undefined);
  assert.equal(holding?.openClassAllocation, true);
});
test("Gewinnschlüssel sind exakt und offene Anteile bleiben offen", () => {
  const shares = data.relationships.filter(
    (r) => "associationShare" in r && r.associationShare?.value != null,
  );
  assert.equal(shares.length, 203);
  const fuerth = link("markt-ammerndorf", "zv-sparkasse-fuerth");
  assert.equal(fuerth.associationShare?.value?.fraction, "851/100000");
  assert.equal(
    link("stadt-pfaffenhofen-a-d-ilm", "zv-sparkasse-pfaffenhofen")
      .associationShare?.value?.numerator,
    2n,
  );
  assert.equal(
    link("landkreis-erding", "zv-sparkasse-erding-dorfen").associationShare
      ?.value ?? null,
    null,
  );
});
test("Förderinstitute und BayernLB: belegte direkte Wege", () => {
  assert.deepEqual(
    atlas.profile("lfa-foerderbank-bayern").holders.map((r) => r.source),
    ["by"],
  );
  assert.ok(
    link("bayernlb", "bayernlabo").kinds.includes("Organisatorische Zuordnung"),
  );
  assert.equal(link("bayernlb", "dkb").bp, 10000);
  assert.equal(link("dkb", "qards").bp, 2610);
  assert.equal(link("svb", "kgg-handwerk-bayern").bp, 1000);
});
test("VKB: unmittelbare und zugerechnete Beziehungen bleiben getrennt", () => {
  assert.equal(atlas.profile("vkb").capital?.value, 145489815900n);
  assert.equal(link("vkb", "consal").bp, 7140);
  assert.equal(link("vkb", "consal").combined?.value, "ungeklärt");
  assert.equal(link("stadtsparkasse-muenchen", "vbg").bp, null);
  assert.equal(link("consal", "union-krankenversicherung").bp, 9000);
  assert.equal(
    link("bayerische-beamtenkrankenkasse", "union-krankenversicherung").bp,
    1000,
  );
  assert.equal(link("bayern-versicherung-leben", "baybg").bp, 680);
  assert.equal(link("vkb-rechtsschutz-service", "oerag").bp, 2510);
  assert.equal(link("sparkasse-kulmbach-kronach", "vbg").bp, 119);
  assert.equal(link("sparkasse-koblenz", "vbg").bp, 70);
  assert.equal(link("sparkasse-regensburg", "vbg").bp, null);
  assert.equal(
    atlas.graph.relationships.filter((r) => r.target === "vbg").length,
    81,
  );
});
