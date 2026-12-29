import { test } from "node:test";
import assert from "node:assert/strict";
import { nearestOther } from "./other-probes.ts";

test("Für das Ziehen zählt das nächste andere Zeichen jenseits von 40 Pixeln, bei Gleichstand das erste", () => {
  const ids = ["focus", "too-close", "edge", "first", "tie", "far"];
  const positions = new Map([
    ["focus", { x: 0, y: 0 }],
    ["too-close", { x: 20, y: 0 }],
    ["edge", { x: 40, y: 0 }],
    ["first", { x: 0, y: 41 }],
    ["tie", { x: -41, y: 0 }],
    ["far", { x: 100, y: 0 }],
  ]);
  let reads = 0;
  const at = (id: string) => {
    reads++;
    return positions.get(id)!;
  };
  assert.equal(nearestOther(ids, "focus", at), "first");
  assert.ok(reads <= ids.length + 1);
  // A new picture counts afresh, not the position from before the drag.
  positions.set("first", { x: 0, y: 10 });
  assert.equal(nearestOther(ids, "focus", at), "tie");
});
