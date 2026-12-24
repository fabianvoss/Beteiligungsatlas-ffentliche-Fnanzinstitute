import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, reference } from "../src/model.ts";

const source = (id: string) => atlas.sources.find((s) => s.id === id)!;
const holding = (target: string, holder: string) =>
  atlas.relationship(`${holder}-${target}`)!;

test("Vom Land Niedersachsen führt eine belegte Kette über die HanBG zur Galintis", () => {
  const first = holding("hanbg", "ni");
  assert.equal(first.bp, 10000);
  const second = holding("galintis", "hanbg");
  assert.equal(second.bp, 2273);
  assert.equal(second.cents, 305_562_800n);
  const proof = second.quote!.evidence[0];
  assert.equal(proof.location, "4.7 Beteiligung an der Galintis · S. 10");
  assert.match(proof.extract, /3\.055\.628,00 bzw\. 22,73 %/);
  assert.equal(source(proof.source).to, null);
  assert.match(
    source(proof.source).url,
    /^https:\/\/www\.mf\.niedersachsen\.de\//,
  );
});

test("Vom Land führt eine Kette über die NORD/LB zur Öffentlichen Sachversicherung", () => {
  assert.ok(holding("nordlb", "ni"));
  const second = holding("oevb-sach", "nordlb");
  assert.equal(second.bp, 7500);
  const [list, statutes] = second.quote!.evidence;
  assert.match(list.location, /Nr\. 21 · S\. 63$/);
  assert.match(statutes.extract, /75,0 v\. H\. am Trägerkapital/);
  assert.match(source(statutes.source).url, /Nds\._MBl\._Nr\._1_2022/);
});

test("Die LBS NordWest hat fünf Träger, zusammen 100 %", () => {
  const holders = atlas.profile("lbs-nordwest").holders;
  assert.equal(holders.length, 5);
  assert.deepEqual(holders.map((r) => [r.source, r.bp]).sort(), [
    ["bsk1818", 394],
    ["nordlb", 1443],
    ["rsgv", 3360],
    ["svn", 1443],
    ["svwl", 3360],
  ]);
});

test("FIDES Delta ist Treuhänderin für die Sicherungsreserve beim DSGV e.V., die Quote bleibt offen", () => {
  const delta = atlas.relationship("sicherungsreserve-delta-treuhand");
  assert.ok(delta.kinds.includes("Treuhand"));
  assert.equal(delta.bp, null);
  // Der Anteilsbesitz steht im Profil, eine Kapitalkette entsteht daraus nicht.
  assert.equal(atlas.capitalNet("dsgv-ev").stakes.length, 0);
  assert.match(atlas.profile("gamma").function!.value!, /gehalten vom DSGV/);
});

test("Die NORD/LB-Abdeckung der weiteren Ebenen ist teilweise erfasst", () => {
  const rows = atlas.coverage.filter(
    (c) =>
      c.relationship === "Weitere Beteiligungsebenen" &&
      c.institutions?.includes("nordlb"),
  );
  assert.deepEqual(
    rows.map((c) => c.status),
    ["teilweise erfasst"],
  );
  assert.throws(() => reference.profile("galintis"));
});

test("Gemeinsame Beteiligungen der Landesbanken sind von beiden Seiten belegt", () => {
  for (const [target, holders] of [
    ["glb-ohg", ["nordlb", "lbbw", "helaba", "bayernlb", "saarlb"]],
    ["nbv", ["nordlb", "saarlb"]],
    ["fl-finanz-leasing", ["nordlb", "lbbw"]],
    ["voeb-immobilienanalyse", ["nordlb", "lbbw", "bayernlb"]],
    ["galintis", ["hanbg", "bayernlb"]],
  ] as const)
    for (const holder of holders)
      assert.ok(holding(target, holder), holder + " → " + target);
  assert.equal(
    holding("voeb-immobilienanalyse", "bayernlb").combined?.value,
    "zugerechnete Anteile",
  );
  for (const gone of ["nlg", "gsg-oldenburg", "gewobau-vechta"])
    assert.throws(() => atlas.profile(gone), gone);
});
