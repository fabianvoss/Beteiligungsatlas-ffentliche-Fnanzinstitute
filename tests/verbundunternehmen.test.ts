import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, reference } from "../src/model.ts";
import data from "../data/verbundunternehmen-2025-12-31.json" with { type: "json" };

const share = (source: string, target: string) =>
  atlas.capitalShare(source, target);
const r = (source: string, target: string) => {
  const edges = atlas.graph.relationships.filter(
    (e) => e.source === source && e.target === target,
  );
  assert.equal(edges.length, 1, source + " → " + target);
  return atlas.relationship(edges[0].id);
};
const incomingCapital = (target: string) =>
  Object.fromEntries(
    atlas.profile(target).structure.rows.map((e) => [e.source, e.bp]),
  );

test("Verbundunternehmen: neue Identitäten sind eindeutig und nur im aktuellen Stand", () => {
  assert.equal(data.institutions.length, 68);
  assert.equal(data.relationships.length, 163);
  for (const i of data.institutions) {
    assert.equal(
      atlas.graph.institutions.filter((e) => e.id === i.id).length,
      1,
      i.id,
    );
    assert.ok(!reference.graph.institutions.some((e) => e.id === i.id), i.id);
  }
  assert.equal(
    new Set(atlas.graph.relationships.map((e) => e.source + " → " + e.target))
      .size,
    atlas.graph.relationships.length,
  );
  for (const id of [
    "deutsche-leasing-kg-deutsche-leasing-ag",
    "s-kreditpartner-skp-re",
    "dsv-s-payment",
  ]) {
    assert.ok(
      data.relationships.some((e) => e.id === id),
      id,
    );
    assert.ok(!atlas.graph.relationships.some((e) => e.id === id), id);
  }
});

test("DekaBank: wirksame Kapitalbasis, zwei Hälften, nomineller Eigenanteil ohne wirksamen Rückweg", () => {
  assert.equal(atlas.profile("dekabank").capital?.value, 19174000000n);
  assert.equal(atlas.profile("dsgv-oek").capital?.value, 16460115288n);
  assert.deepEqual(incomingCapital("dekabank"), {
    "dsgv-oek": 5000,
    "deka-erwerbsgesellschaft": 5000,
  });
  assert.equal(r("dsgv-oek", "dekabank").cents, 9587000000n);
  assert.ok(r("dsgv-oek", "dekabank").kinds.includes("Trägerschaft"));
  assert.equal(r("deka-erwerbsgesellschaft", "dekabank").cents, 9587000000n);
  assert.equal(r("dekabank", "deka-treuhand-erwerbsgesellschaft").bp, 10000);
  assert.ok(
    !atlas.graph.relationships.some(
      (e) =>
        e.source === "deka-treuhand-erwerbsgesellschaft" &&
        e.target === "dekabank",
    ),
  );
});

test("Vom Träger BSK Holding zu DekaBank, Finanz Informatik und Deutscher Leasing", () => {
  for (const [target, bp, paths] of [
    ["dekabank", 346, 2],
    ["finanz-informatik", 785, 1],
    ["deutsche-leasing-kg", 386, 1],
  ] as const) {
    const result = share("bsk1818-holding", target);
    assert.equal(result.direct.state, "nicht erfasst", target);
    assert.equal(result.total.bp, bp, target);
    assert.equal(result.paths.filter((p) => p.counted).length, paths, target);
  }
  assert.equal(share("svb", "dekabank").total.bp, 1472);
  assert.equal(share("svb", "dekabank").attributed, true);
  assert.equal(share("svb", "deutsche-leasing-kg").total.bp, 1256);
  assert.equal(share("svb", "deutsche-leasing-kg").attributed, true);
  for (const target of [
    "dekabank",
    "finanz-informatik",
    "deutsche-leasing-kg",
  ]) {
    const result = share("hsgv", target);
    assert.equal(result.total.state, "offen", target);
    assert.ok(
      result.open.some((e) => e.reason === "offene Quote"),
      target,
    );
  }
});

test("Factoring: KG und GmbH getrennt, dieselben drei Halter, Komplementärrolle ohne Kapital", () => {
  for (const target of ["deutsche-factoring-bank", "deutsche-factoring-gmbh"]) {
    assert.deepEqual(incomingCapital(target), {
      "deutsche-leasing-kg": 5300,
      "freie-sparkassen-beteiligungsgesellschaft": 3500,
      bsk1818: 1200,
    });
  }
  assert.deepEqual(
    r("deutsche-factoring-gmbh", "deutsche-factoring-bank").kinds,
    ["Komplementärstellung"],
  );
  assert.equal(
    r("deutsche-factoring-gmbh", "deutsche-factoring-bank").bp,
    null,
  );
  assert.equal(
    atlas.profile("regionalverbandsgesellschaft").capital?.value,
    2500000n,
  );
});

test("Gemeinsame Gesellschaften: unmittelbare Quoten und getrennte kumulierte Pfade", () => {
  for (const [s, t, bp] of [
    ["bsk1818", "s-kreditpartner", 4154],
    ["hcob", "rsu", 1360],
    ["lbs-nordwest", "siz", 127],
    ["helaba", "s-countrydesk", 553],
    ["voev-rueck", "oebav-service", 10000],
    ["sv-informatik", "s-vm", 2000],
    ["sv-sachsen-leben", "s-vm", 500],
  ] as const)
    assert.equal(share(s, t).total.bp, bp, s + " → " + t);
  assert.equal(r("helaba", "s-countrydesk").bp, 303);
  const oev = incomingCapital("oev-online-dienste");
  assert.deepEqual(
    Object.values(oev).sort((a, b) => (a ?? 0) - (b ?? 0)),
    [null, null, null, 193, 419, 700, 966, 981, 1554],
  );
});

test("Schlussnachtrag: direkte Quoten, zeitlich offene und gruppenbezogene Angaben getrennt", () => {
  for (const [s, t, bp] of [
    ["dekabank", "s-broker", 10000],
    ["dekabank", "swiat", 3050],
    ["lbbw", "swiat", 3050],
    ["bsk1818", "s-servicepartner-deutschland", 4500],
    ["bsk1818", "s-servicepartner-berlin", 7000],
    ["s-servicepartner-deutschland", "s-servicepartner-berlin", 3000],
    ["svb", "s-schufa-pooling", 418],
    ["svb", "schufa-holding", 3],
    ["bsk1818", "schufa-holding", 539],
  ] as const)
    assert.equal(r(s, t).bp, bp, s + " → " + t);
  assert.equal(share("bsk1818", "s-servicepartner-berlin").total.bp, 8350);
  assert.equal(
    share("bsk1818", "s-servicepartner-berlin").paths.filter((p) => p.counted)
      .length,
    2,
  );
  assert.equal(atlas.profile("s-schufa-pooling").capital?.value, 66091700n);
  assert.equal(atlas.profile("schufa-holding").capital?.value, 541087600n);
  for (const [s, t] of [
    ["finanz-informatik", "finmas"],
    ["hypoport", "finmas"],
    ["sparkasse-dortmund", "s-schufa-pooling"],
  ] as const)
    assert.equal(share(s, t).direct.state, "offen", s + " → " + t);
  assert.ok(
    !atlas.graph.relationships.some(
      (e) =>
        e.id === "dekabank-s-broker-management" ||
        e.id === "s-broker-management-s-broker" ||
        e.id === "s-schufa-pooling-schufa-holding",
    ),
  );
  assert.ok(
    data.relationships.some((e) => e.id === "s-broker-management-s-broker"),
  );
});
