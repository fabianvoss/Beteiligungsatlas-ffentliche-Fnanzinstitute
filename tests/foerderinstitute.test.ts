import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, reference, regionalOverview } from "../src/model.ts";

const byLand = {
  bb: ["ilb"],
  be: ["ibb"],
  bw: ["lbank"],
  by: ["bayernlabo", "lfa-foerderbank-bayern"],
  hb: ["bremer-aufbau-bank"],
  he: ["wibank"],
  hh: ["ifb-hamburg"],
  mv: ["lfi-mv"],
  ni: ["nbank"],
  nw: ["nrw-bank"],
  rp: ["isb-rheinland-pfalz"],
  sh: ["ibsh"],
  sl: ["sikb"],
  sn: ["sab"],
  st: ["ib-sachsen-anhalt"],
  th: ["thueringer-aufbaubank"],
};

test("Der VÖB-Abgleich erfasst 19 Institute in 16 Ländern und beim Bund", () => {
  const rows = atlas.coverage
    .filter((row) => row.group === "Förderbanken (VÖB-Abgleich)")
    .map(({ region, regions = [], institutions = [], status }) => ({
      region,
      regions,
      institutions,
      status,
    }));
  const landRows = rows.filter((row) => row.regions.length > 0);
  const bundRows = rows.filter((row) => row.regions.length === 0);
  assert.equal(landRows.length, 16);
  assert.ok(landRows.every((row) => row.regions.length === 1));
  assert.deepEqual(
    Object.fromEntries(
      landRows.map((row) => [row.regions[0], row.institutions.toSorted()]),
    ),
    byLand,
  );
  assert.deepEqual(
    bundRows.map((row) => [row.region, row.institutions]),
    [["Bund", ["kfw", "rentenbank"]]],
  );
  assert.ok(rows.every((row) => row.status === "geprüft"));
  const ids = rows.flatMap((row) => row.institutions);
  assert.equal(ids.length, 19);
  assert.equal(new Set(ids).size, 19);
  for (const id of ids) assert.equal(atlas.profile(id).id, id);
  assert.deepEqual(
    regionalOverview?.regions.map((region) => region.id).toSorted(),
    Object.keys(byLand),
  );
  assert.equal(atlas.profile("bund").kind, "Bund");
  assert.deepEqual(atlas.profile("bund").lands, []);
  for (const id of ["bund", "kfw", "rentenbank"])
    assert.ok(!reference.graph.institutions.some((item) => item.id === id));
});

test("LFI, WIBank und BayernLabo sind Einheiten ihrer jeweiligen Bank", () => {
  for (const [id, parent] of [
    ["lfi-mv", "nordlb"],
    ["wibank", "helaba"],
    ["bayernlabo", "bayernlb"],
  ]) {
    const profile = atlas.profile(id);
    assert.equal(profile.kind, "Unselbstständige Einheit", id);
    assert.match(profile.form?.value ?? "", /rechtlich unselbstständig/i, id);
    assert.equal(profile.structure.status, "entfällt", id);
    assert.deepEqual(profile.structure.rows, [], id);
    assert.ok(
      profile.institutionalConnections.some(
        (relation) =>
          relation.source === parent &&
          relation.target === id &&
          relation.kinds.includes("Organisatorische Zuordnung"),
      ),
      id,
    );
  }
});

test("Berlin und Bremen führen die unmittelbaren Beziehungen über IBB UV und WFB", () => {
  assert.deepEqual(
    atlas.profile("ibb").holders.map((relation) => relation.source),
    ["ibb-uv"],
  );
  assert.deepEqual(
    atlas
      .profile("bremer-aufbau-bank")
      .structure.rows.map((relation) => [relation.source, relation.bp]),
    [["wfb-bremen", 10_000]],
  );
});

test("An der KfW halten allein Bund und Länder zusammen exakt 3,75 Milliarden Euro", () => {
  const kfw = atlas.profile("kfw");
  assert.equal(kfw.form?.value, "Anstalt des öffentlichen Rechts");
  assert.equal(kfw.seats?.value, "Frankfurt am Main");
  assert.ok(kfw.function?.value);
  assert.equal(kfw.capital?.value, 375_000_000_000n);
  assert.equal(kfw.structure.status, "vollständig");
  assert.equal(kfw.structure.rows.length, 17);
  assert.equal(kfw.holders.length, 17);
  assert.deepEqual(
    Object.fromEntries(
      kfw.structure.rows.map((relation) => [relation.source, relation.cents]),
    ),
    {
      bb: 2_114_075_326n,
      be: 2_949_898_083n,
      bund: 300_000_000_000n,
      bw: 9_131_194_863n,
      by: 10_578_763_641n,
      hb: 1_244_697_834n,
      he: 6_017_785_742n,
      hh: 3_020_476_944n,
      mv: 1_537_677_735n,
      ni: 7_280_175_475n,
      nw: 15_627_277_968n,
      rp: 3_616_585_970n,
      sh: 2_386_986_050n,
      sl: 1_208_423_799n,
      sn: 4_019_289_948n,
      st: 2_249_744_886n,
      th: 2_016_945_736n,
    },
  );
  assert.deepEqual(
    kfw.holders.map((relation) => relation.source).toSorted(),
    ["bund", ...Object.keys(byLand)].toSorted(),
  );
  const landCents = kfw.structure.rows
    .filter((relation) => relation.source !== "bund")
    .reduce((sum, relation) => sum + (relation.cents ?? 0n), 0n);
  assert.equal(landCents, 75_000_000_000n);
  assert.equal(landCents + 300_000_000_000n, kfw.capital.value);
  assert.equal(atlas.relationship("bund-kfw").bp, 8_000);
  assert.equal(atlas.relationship("bw-kfw").bp, 243);
});

test("Beteiligungswege der KfW erhalten die unmittelbaren Rechtsträger", () => {
  for (const target of [
    "kfw",
    "kfw-beteiligungsholding",
    "kfw-ipex-bank",
    "kfw-ipex-bank-asia",
    "deg",
    "kfw-capital",
    "kfw-capital-verwaltung",
    "tbg-technologie-beteiligung",
  ])
    assert.equal(atlas.capitalShare("bund", target).total.bp, 8_000, target);
  const ipex = atlas.profile("kfw-ipex-bank");
  assert.deepEqual(
    ipex.structure.rows.map((relation) => relation.source),
    ["kfw-beteiligungsholding"],
  );
  assert.deepEqual(
    atlas.relationship("kfw-capital-verwaltung-kfw-capital").kinds,
    ["Komplementärstellung"],
  );
  assert.equal(
    atlas.profile("tbg-technologie-beteiligung").structure.status,
    "vollständig",
  );
  assert.equal(atlas.relationship("kfw-true-sale-international").bp, 770);
  assert.equal(atlas.relationship("kfw-ipex-bank-aka").kind, null);
});

test("Die Rentenbank hat zwei institutionelle Wege vom Bund und keinen Kapitalpfad", () => {
  const rentenbank = atlas.profile("rentenbank");
  assert.equal(
    rentenbank.form?.value,
    "Bundesunmittelbare Anstalt des öffentlichen Rechts",
  );
  assert.equal(rentenbank.seats?.value, "Frankfurt am Main");
  assert.match(
    rentenbank.function?.value ?? "",
    /Landwirtschaft und ländlichen Raum/,
  );
  assert.match(
    rentenbank.basis?.value ?? "",
    /135 Mio. EUR ohne Anteilseigner/,
  );
  assert.equal(rentenbank.capital, undefined);
  assert.equal(rentenbank.structure.status, "entfällt");
  assert.equal(rentenbank.holders.length, 1);
  const [bund] = rentenbank.holders;
  assert.equal(bund.source, "bund");
  assert.deepEqual(bund.kinds, ["Trägerschaft"]);
  assert.equal(bund.soleHolder, undefined);
  const share = atlas.capitalShare("bund", "rentenbank");
  assert.equal(share.total.state, "nicht erfasst");
  assert.equal(share.total.bp, null);
  assert.deepEqual(share.paths, []);
  assert.deepEqual(
    share.institutional.paths.map((path) =>
      path.map((relation) => relation.kind),
    ),
    [["Trägerschaft"], ["Organisatorische Zuordnung", "Treuhand"]],
  );
  assert.equal(
    atlas.relationship("rentenbank-nlg-niedersaechsische-landgesellschaft")
      .kind,
    null,
  );
  assert.equal(
    atlas.relationship("nordlb-nlg-niedersaechsische-landgesellschaft").bp,
    null,
  );
});

test("Die neun belegten EIF-Halter halten 6,826 von 7,37 Milliarden Euro", () => {
  const eif = atlas.profile("eif");
  assert.equal(eif.structure.status, "teilweise");
  assert.equal(eif.capital?.value, 737_000_000_000n);
  assert.equal(eif.structure.rows.length, 9);
  assert.deepEqual(
    Object.fromEntries(
      eif.structure.rows.map((relation) => [relation.source, relation.cents]),
    ),
    {
      eib: 439_800_000_000n,
      eu: 219_000_000_000n,
      kfw: 16_700_000_000n,
      "nrw-bank": 2_000_000_000n,
      "lfa-foerderbank-bayern": 1_800_000_000n,
      lbank: 1_300_000_000n,
      sab: 1_000_000_000n,
      "procredit-holding": 500_000_000n,
      "buergschaftsbank-baden-wuerttemberg": 500_000_000n,
    },
  );
  assert.equal(eif.structure.known, 682_600_000_000n);
  assert.equal(atlas.capitalShare("kfw", "eif").total.bp, 227);
  assert.equal(atlas.capitalShare("bund", "eif").total.bp, 181);
});

test("Die FöServ führt drei unmittelbare Anteile zu je 20 Prozent", () => {
  const id = "servicegesellschaft-foerderbanken";
  const foServ = atlas.profile(id);
  assert.equal(foServ.name, "FöServ Servicegesellschaft für Förderbanken mbH");
  assert.deepEqual(foServ.aliases, [
    "Servicegesellschaft für Förderbanken mbH",
  ]);
  assert.equal(foServ.form?.value, "Gesellschaft mit beschränkter Haftung");
  assert.match(
    foServ.function?.value ?? "",
    /Beschaffung von Dienstleistungen und Wirtschaftsgütern/,
  );
  assert.equal(foServ.structure.status, "teilweise");
  assert.equal(foServ.capital, undefined);
  assert.deepEqual(
    foServ.structure.rows.map(({ source, bp }) => [source, bp]).toSorted(),
    [
      ["ifb-hamburg", 2_000],
      ["isb-rheinland-pfalz", 2_000],
      ["nbank", 2_000],
    ],
  );
  const ifb = atlas.relationship(
    "ifb-hamburg-servicegesellschaft-foerderbanken",
  );
  assert.equal(ifb.cents, null);
  assert.ok(ifb.context.some((proof) => proof.extract.includes("5 T€")));
  const coverage = atlas.coverage.find((row) => row.group === "FöServ");
  assert.equal(coverage?.status, "teilweise erfasst");
  assert.match(coverage.reason, /TAB und BAB sind Recherchehinweise/);
});

test("Sachsen-Anhalt hält das amtlich belegte Trägerkapital seiner eigenständigen Investitionsbank", () => {
  const ib = atlas.profile("ib-sachsen-anhalt");
  assert.equal(ib.form?.value, "Anstalt des öffentlichen Rechts");
  assert.equal(ib.seats?.value, "Magdeburg");
  assert.equal(ib.basis?.evidence[0].source, "foerder-ib-st-errg-gvbl-2021");
  assert.equal(ib.capitalBasis?.value, "Trägerkapital");
  assert.equal(ib.capital?.value, 10_000_000_000n);
  assert.equal(ib.capital.evidence[0].source, "foerder-ib-st-gb-2025");
  assert.equal(ib.structure.status, "vollständig");
  assert.equal(ib.holders.length, 1);
  const [land] = ib.holders;
  assert.equal(land.source, "st");
  assert.equal(land.soleHolder, true);
  assert.equal(land.cents, 10_000_000_000n);
  assert.equal(land.bp, 10_000);
  assert.ok(
    !atlas.graph.relationships.some(
      ({ source, target }) => source === "nordlb" && target === ib.id,
    ),
  );
});

test("SIKB und gemeinsame Fördergesellschaften führen nur belegte unmittelbare Kapitalquoten", () => {
  const sikb = atlas.profile("sikb");
  assert.equal(sikb.form?.value, "Aktiengesellschaft");
  assert.equal(sikb.structure.status, "teilweise");
  const deutscheBank = atlas.relationship("deutsche-bank-ag-sikb");
  assert.equal(deutscheBank.kind, null);
  assert.equal(deutscheBank.bp, null);
  assert.ok(
    deutscheBank.context.some((proof) => proof.extract.endsWith("· 8,0")),
  );
  assert.ok(sikb.pending.some((relation) => relation.id === deutscheBank.id));
  assert.ok(
    !atlas.graph.relationships.some(
      (relation) => relation.id === deutscheBank.id,
    ),
  );
  for (const [id, bp] of [
    ["unicredit-bank-gmbh-sikb", 220],
    ["unicredit-bank-gmbh-mbg-niedersachsen", 820],
    ["olb-buergschaftsbank-bremen", 575],
    ["olb-buergschaftsbank-niedersachsen", 308],
    ["olb-mbg-niedersachsen", 550],
    ["nordlb-mbg-niedersachsen", 3_982],
  ] as const) {
    const relation = atlas.relationship(id);
    assert.equal(relation.kind, "Kapitalbeteiligung", id);
    assert.equal(relation.bp, bp, id);
    assert.equal(relation.cents, null, id);
  }
});
