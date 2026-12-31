import assert from "node:assert/strict";
import { test } from "node:test";
import { openingNameFloor } from "./net-opening-space.ts";

test("opening label cannot enter the actual 20px unfinished-name hint", () => {
  const floor = openingNameFloor(418, 0, true);
  assert.equal(floor, 398);
  assert.ok(398.99866580307537 > floor);
  assert.equal(openingNameFloor(418, 0, false), 416);
  assert.equal(openingNameFloor(566, 28, true), 518);
});
