import assert from "node:assert/strict";
import { test } from "node:test";
import { atlas } from "../src/model.ts";

test("SaarLB zum 31.12.2025: Trägerschaft, Anteilsinhaber und offene Kapitalabstimmung", () => {
  assert.equal(atlas.asOf, "2025-12-31");
  const bank = atlas.profile("saarlb");
  assert.deepEqual(
    bank.holders.map((r) => [r.source, r.kind, r.bp]),
    [
      ["sl", "Trägerschaft", null],
      ["svsaar", "Trägerschaft", null],
    ],
  );
  assert.deepEqual(
    bank.structure.rows.map((r) => [r.source, r.cents, r.bp]),
    [
      ["sl", null, null],
      ["svsaar", null, null],
      ["srv-kg", null, null],
    ],
  );
  assert.equal(bank.structure.total, null);
  assert.equal(bank.structure.base, null);
  assert.equal(bank.structure.complete, false);
  assert.ok(
    bank.holders.every((r) =>
      r.role?.evidence.some(
        (e) => e.source === "saarlb-bericht" && e.asOf === atlas.asOf,
      ),
    ),
  );
  assert.ok(
    bank.structure.rows[2].context.some(
      (e) =>
        e.source === "rlp-beteiligungsbericht-2026" && e.asOf === "2026-09-30",
    ),
  );
  assert.ok(
    bank.context.some(
      (e) => e.source === "saarlb-bericht" && e.extract.includes("254,6"),
    ),
  );
  assert.ok(bank.holders.every((r) => r.open?.includes("2025")));
});

test("SRV GmbH & Co. KG zum 31.12.2025: Haftkapital und Komplementärstellung", () => {
  const kg = atlas.profile("srv-kg");
  assert.equal(kg.structure.basisLabel, "Kapital (Bezugsgröße offen)");
  assert.equal(kg.structure.base, null);
  assert.deepEqual(
    kg.structure.rows.map((r) => [r.source, r.cents, r.bp]),
    [
      ["srv-beteiligungs-gmbh", null, null],
      ["rp", null, null],
    ],
  );
  assert.equal(kg.structure.total, null);
  assert.equal(kg.structure.complete, false);
  assert.ok(
    kg.context.some(
      (e) =>
        e.source === "rlp-beteiligungsbericht-2026" && e.asOf === "2026-09-30",
    ),
  );
  assert.ok(
    kg.structure.rows.every((row) =>
      row.context.some(
        (e) =>
          e.source === "rlp-beteiligungsbericht-2026" &&
          e.asOf === "2026-09-30",
      ),
    ),
  );
  const komplementaerin = atlas.relationship("srv-komplementaer-srv-kg");
  assert.equal(komplementaerin.kind, null);
  assert.equal(komplementaerin.bp, null);
  assert.ok(
    komplementaerin.context.some(
      (e) =>
        e.source === "rlp-beteiligungsbericht-2026" && e.asOf === "2026-09-30",
    ),
  );
  assert.equal(
    atlas.search("SRV Beteiligungskomplementärgesellschaft mbH")[0].id,
    "srv-komplementaer",
  );
  assert.equal(
    atlas.search("SRV Beteiligungs-GmbH")[0].id,
    "srv-beteiligungs-gmbh",
  );
  assert.equal(
    atlas.search("Sparkassen SRV Beteiligungsgesellschaft mbH")[0].id,
    "sparkassen-srv",
  );
});
