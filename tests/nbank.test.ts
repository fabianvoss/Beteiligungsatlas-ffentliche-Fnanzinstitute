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
  assert.match(source!.url, /^https:\/\/voris\..*46a1f345/);
});

test("Als eigene Beteiligung steht nur die gemeinsame Servicegesellschaft im Netz", () => {
  assert.deepEqual(
    atlas.profile("nbank").investments.map((r) => [r.target, r.bp]),
    [["servicegesellschaft-foerderbanken", 2000]],
  );
  assert.equal(
    atlas.search("FöServ")[0]?.id,
    "servicegesellschaft-foerderbanken",
  );
});

test("Die NBank-Capital-Gesellschaften sind begründete Auslassungen", () => {
  assert.deepEqual(atlas.search("NBank Capital"), []);
  const row = atlas.coverage.find(
    (c) =>
      c.group === "NBank" && c.relationship === "Eigene Kapitalbeteiligungen",
  )!;
  assert.match(
    row.reason,
    /NBank Capital Beteiligungsgesellschaft mbH \(100 %, S\. 50\)/,
  );
  assert.match(
    row.reason,
    /NBank Capital Verwaltungsgesellschaft mbH \(100 %, S\. 50\)/,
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
