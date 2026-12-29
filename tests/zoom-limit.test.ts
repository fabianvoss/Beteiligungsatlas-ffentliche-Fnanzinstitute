import { test } from "node:test";
import assert from "node:assert/strict";
import { closeUpZoomLimit } from "./graphs.ts";

test("Die Grenze für die größte Nähe wächst mit der Wurzel des Bestands", () => {
  assert.equal(closeUpZoomLimit(100), 16.5);
  assert.equal(closeUpZoomLimit(1600), 66);
  assert.equal(closeUpZoomLimit(2500), 82.5);
});
