import { test } from "node:test";
import assert from "node:assert/strict";
import {
  protectedNameSlots,
  releasedNameQualification,
} from "./released-name-space.ts";
test("release name shortage requires each actual slot blocked and complete actual near evidence", () => {
  const a = { left: 0, top: 0, right: 10, bottom: 10 };
  const b = { left: 10, top: 0, right: 20, bottom: 10 };
  const hubs = [{ id: "firm", box: { left: 2, top: 2, right: 3, bottom: 3 } }];
  assert.deepEqual(protectedNameSlots([a, b], hubs), [hubs, []]);
  const facts = {
    painted: true,
    hit: true,
    visible: true,
    inside: true,
    blocked: Array.from({ length: 8 }, () => hubs),
    reached: true,
  };
  assert.equal(releasedNameQualification(facts), true);
  assert.equal(releasedNameQualification({ ...facts, hit: false }, true), true);
  assert.equal(
    releasedNameQualification({ ...facts, hit: false, reached: false }, true),
    false,
  );
  for (const field of [
    "painted",
    "hit",
    "visible",
    "inside",
    "reached",
  ] as const)
    assert.equal(
      releasedNameQualification({ ...facts, [field]: false }),
      false,
    );
  assert.equal(
    releasedNameQualification({
      ...facts,
      blocked: [...facts.blocked.slice(0, 7), []],
    }),
    false,
  );
  assert.equal(
    releasedNameQualification({ ...facts, blocked: facts.blocked.slice(0, 7) }),
    false,
  );
});
