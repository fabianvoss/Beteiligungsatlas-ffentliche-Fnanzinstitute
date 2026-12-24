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

test("Der DSGV ö. K. ist Kommanditist mit offener Quote", () => {
  const kommandit = link("dsgv-oek", "seg");
  assert.deepEqual(kommandit.kinds, ["Kapitalbeteiligung"]);
  assert.equal(kommandit.bp, null);
});

test("Unterbeteiligte stehen nicht als unmittelbare Beteiligung im Netz", () => {
  assert.deepEqual(
    atlas.graph.relationships
      .filter((r) => r.target === "seg" && r.kind.includes("Kapital"))
      .map((r) => r.source),
    ["dsgv-oek"],
  );
});

test("Von der Berliner Sparkasse führt der Weg bis zum DSGV ö. K.", () => {
  assert.ok(link("bsk1818", "berliner-sparkasse"));
  assert.ok(link("bsk1818-holding", "bsk1818"));
  assert.ok(link("seg", "bsk1818-holding"));
  assert.ok(link("dsgv-oek", "seg"));
});
