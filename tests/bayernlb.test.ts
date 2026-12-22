import assert from "node:assert/strict";
import { test } from "node:test";
import { atlas } from "../src/model.ts";

test("BayernLB zum 31.12.2025: beliehener Träger und Grundkapital", () => {
  assert.equal(atlas.asOf, "2025-12-31");
  const bank = atlas.profile("bayernlb");
  assert.deepEqual(
    bank.holders.map((r) => r.source),
    ["bayernlb-holding"],
  );
  assert.deepEqual(
    bank.structure.rows.map((r) => [r.source, r.cents, r.bp]),
    [["bayernlb-holding", 280000000000n, 10000]],
  );
  assert.equal(bank.structure.total, 280000000000n);
  assert.equal(bank.structure.base, 280000000000n);
  assert.equal(bank.structure.complete, true);
  const holding = bank.holders[0];
  assert.ok(
    holding.role?.evidence.some(
      (e) => e.source === "bayernlb-satzung" && e.location.includes("§ 2"),
    ),
  );
  assert.ok(
    holding.capital?.evidence.some(
      (e) => e.source === "bayernlb-bericht" && e.asOf === atlas.asOf,
    ),
  );
});

test("BayernLB Holding AG zum 31.12.2025: mittelbare Träger und veröffentlichte Quoten", () => {
  const holding = atlas.profile("bayernlb-holding");
  assert.deepEqual(
    holding.structure.rows.map((r) => [r.source, r.cents, r.bp]),
    [
      ["by", null, 8017],
      ["svb", null, 1983],
    ],
  );
  assert.equal(
    holding.structure.rows.reduce((total, row) => total + row.bp!, 0),
    10000,
  );
  assert.equal(holding.structure.total, null);
  assert.equal(holding.structure.quoteTotal, 10000);
  assert.equal(holding.structure.conflicted, false);
  assert.ok(
    holding.structure.rows.every((row) =>
      row.quote?.evidence.some(
        (e) => e.source === "bayernlb-nachhaltigkeit" && e.asOf === atlas.asOf,
      ),
    ),
  );
  assert.equal(atlas.search("BayernLB Holding AG")[0].id, holding.id);
});
