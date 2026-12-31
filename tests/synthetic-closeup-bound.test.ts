import { test } from "node:test";
import assert from "node:assert/strict";
import {
  justifiedSyntheticClosest,
  physicalBinding,
  type PhysicalBody,
} from "./synthetic-closeup-bound.ts";

test("synthetic depth needs an actual independently measured binding pair", () => {
  const first: PhysicalBody = {
    id: "a",
    center: { x: 0, y: 0 },
    radius: 5,
    name: { left: -5, right: 5, top: -20, bottom: -10 },
  };
  // At zoom 90 the foreign label still hits the first symbol; right edge
  // passes its one-pixel clearance exactly at zoom 92.
  const second: PhysicalBody = {
    id: "b",
    center: { x: 1, y: 0 },
    radius: 5,
    name: { left: -86, right: -9, top: -5, bottom: 5 },
  };
  const binding = physicalBinding(first, second, 89, 115)!;
  assert.equal(binding.constraint, "second-name");
  assert.ok(Math.abs(binding.required - 92) < 1e-8);
  const proof = {
    count: 2624,
    actualStock: 2099,
    physicalIds: 2624,
    binding,
    witnessed: true,
  };
  assert.ok(justifiedSyntheticClosest(115, proof));
  assert.ok(!justifiedSyntheticClosest(115.01, proof));
  assert.ok(!justifiedSyntheticClosest(115, { ...proof, witnessed: false }));
  assert.ok(!justifiedSyntheticClosest(115, { ...proof, physicalIds: 2623 }));
  assert.ok(!justifiedSyntheticClosest(115, { ...proof, actualStock: 2624 }));
  assert.ok(
    !justifiedSyntheticClosest(114, {
      count: 2747,
      actualStock: 2197,
      physicalIds: 2747,
      witnessed: false,
    }),
  );
  const separated = { ...second, center: { x: 2, y: 0 } };
  assert.equal(physicalBinding(first, separated, 89, 115), undefined);
  assert.ok(
    !justifiedSyntheticClosest(115, {
      ...proof,
      binding: { ...binding, second: separated },
    }),
  );
});
