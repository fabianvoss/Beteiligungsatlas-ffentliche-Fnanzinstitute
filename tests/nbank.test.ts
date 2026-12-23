import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, regionalOverview } from "../src/model.ts";

test("Die NBank ist über Langname und Kürzel zu finden", () => {
  for (const term of ["NBank", "Investitions- und Förderbank Niedersachsen"])
    assert.equal(atlas.search(term)[0]?.id, "nbank", term);
});

test("Die Trägerschaft des Landes führt zur Fundstelle im NBankG", () => {
  const [holder, ...others] = atlas.profile("nbank").holders;
  assert.equal(others.length, 0);
  assert.equal(holder.source, "ni");
  assert.equal(holder.cents, 15_000_000_000n);
  assert.equal(holder.bp, 10000);
  assert.equal(holder.combined, undefined);
  const proof = holder.roles[0].evidence[0];
  assert.equal(proof.location, "§ 1 Abs. 1 Satz 3");
  assert.equal(proof.extract, "Träger der NBank ist das Land.");
  const source = atlas.sources.find((s) => s.id === proof.source);
  assert.match(source!.url, /^https:\/\/voris\./);
});

test("Die eigenen Beteiligungen decken sich mit dem Jahresabschluss 2025", () => {
  assert.deepEqual(
    atlas
      .profile("nbank")
      .investments.map((r) => [r.target, r.bp])
      .sort(),
    [
      ["nbank-capital-beteiligung", 10000],
      ["nbank-capital-verwaltung", 10000],
      ["servicegesellschaft-foerderbanken", 2000],
    ],
  );
});

test("Die frühere Beteiligung der NORD/LB ist datiert vermerkt", () => {
  const [holder] = atlas.profile("nbank").holders;
  assert.match(holder.note!.value!, /2004.*NORD\/LB.*31\.12\.2007/);
  assert.equal(
    atlas.graph.relationships.some(
      (r) => r.source === "nordlb" && r.target === "nbank",
    ),
    false,
  );
});

test("Niedersachsen führt die NBank als Förderinstitut", () => {
  const ni = regionalOverview!.regions.find((r) => r.id === "ni")!;
  assert.ok(ni.associations.some((a) => a.id === "nbank"));
});
