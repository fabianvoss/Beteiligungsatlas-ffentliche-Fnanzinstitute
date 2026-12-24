import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas } from "../src/model.ts";

const link = (source: string, target: string) => {
  const found = atlas.graph.relationships.find(
    (r) => r.source === source && r.target === target,
  );
  assert.ok(found, source + " → " + target);
  return atlas.relationship(found.id);
};
const holdersOfCapital = (id: string) =>
  atlas.profile(id).structure.rows.map((r) => r.source);
const members = ["dsgv-oek", "svb", "sgvsh", "bsk1818", "hsgv", "svbw"];

test("Der DSGV ö. K. ist neben dem DSGV e.V. eine eigene Institution", () => {
  const oek = atlas.profile("dsgv-oek");
  assert.equal(oek.form?.value, "Körperschaft des öffentlichen Rechts");
  assert.equal(atlas.profile("dsgv-ev").form?.value, "Rechtsfähiger Verein");
  assert.equal(
    atlas.graph.relationships.some(
      (r) => r.source === "dsgv-ev" && r.target === "seg",
    ),
    false,
  );
});

test("Das Sondervermögen Berlin gehört zum DSGV ö. K. und hält den Kommanditanteil", () => {
  const unit = atlas.profile("sondervermoegen-berlin");
  assert.equal(unit.kind, "Unselbstständige Einheit");
  assert.deepEqual(link("dsgv-oek", "sondervermoegen-berlin").kinds, [
    "Organisatorische Zuordnung",
  ]);
  const kommandit = link("sondervermoegen-berlin", "seg");
  assert.deepEqual(kommandit.kinds, ["Kapitalbeteiligung"]);
  assert.equal(kommandit.bp, null);
  assert.match(kommandit.note!.value!, /Kommanditist ist der DSGV ö\. K\./);
  assert.match(kommandit.note!.value!, /Unterbeteiligung/);
});

test("Unterbeteiligte stehen nur im Profil des Sondervermögens", () => {
  assert.deepEqual(holdersOfCapital("seg"), ["sondervermoegen-berlin"]);
  const sources = atlas
    .profile("sondervermoegen-berlin")
    .context.map((e) => e.source);
  for (const source of [
    "vkb-aoer-gb-2025",
    "ffm-gb-2025",
    "spk-holstein-gb-2025",
    "lzo-nachhaltigkeitsbericht-2023",
    "regionalverband-saarbruecken-bericht-2023",
  ])
    assert.ok(sources.includes(source), source);
});

test("Am DSGV ö. K. stehen Kapitalquoten", () => {
  assert.equal(link("svb", "dsgv-oek").bp, 1263);
  assert.equal(link("bsk1818", "dsgv-oek").bp, 379);
  const sgvsh = link("sgvsh", "dsgv-oek");
  assert.deepEqual(sgvsh.kinds, ["Kapitalbeteiligung"]);
  assert.equal(sgvsh.bp, null);
});

test("Über den DSGV ö. K. erhält niemand einen Anteil an der Berliner Sparkasse", () => {
  for (const target of ["seg", "bsk1818-holding", "bsk1818"])
    for (const source of members.filter((id) => id !== target)) {
      const share = atlas.capitalShare(source, target);
      assert.equal(share.total.state, "nicht erfasst", source + " → " + target);
      assert.deepEqual(share.open, [], source + " → " + target);
    }
  // The holders of the SEG are only partly recorded, so the reduced net ends there.
  const net = atlas.capitalNet("bsk1818");
  assert.deepEqual(
    net.stakes.filter((s) => s.target === "bsk1818").map((s) => s.source),
    ["seg"],
  );
  // The Sparkasse itself is a unit of the BSK 1818 AG, nobody holds a share in it.
  assert.equal(atlas.profile("berliner-sparkasse").stakes.rows.length, 0);
});

test("Die Kette von der Berliner Sparkasse endet beim Sondervermögen ohne Kreis", () => {
  assert.ok(link("bsk1818", "berliner-sparkasse"));
  assert.ok(link("bsk1818-holding", "bsk1818"));
  assert.ok(link("seg", "bsk1818-holding"));
  const up = atlas.capitalChains("bsk1818").holders.map((h) => h.id);
  assert.deepEqual(up.sort(), [
    "bsk1818-holding",
    "seg",
    "sondervermoegen-berlin",
  ]);
});
