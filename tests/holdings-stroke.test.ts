import { test } from "node:test";
import assert from "node:assert/strict";
import { exactComputedStroke } from "./holdings-stroke.ts";
test("Nur tatsächlich gemalte und treffbare berechnete Linie mit exaktem Strichmuster", () => {
  const line = { style: "computed", strokes: [{ dash: [6, 4] }] };
  const evidence = { painted: true, hit: true };
  assert.equal(exactComputedStroke(line, evidence), true);
  assert.equal(
    exactComputedStroke({ ...line, style: "unproven" }, evidence),
    false,
  );
  assert.equal(
    exactComputedStroke({ ...line, strokes: [{ dash: [1, 4] }] }, evidence),
    false,
  );
  assert.equal(exactComputedStroke({ ...line, strokes: [] }, evidence), false);
  assert.equal(
    exactComputedStroke(
      { ...line, strokes: [...line.strokes, ...line.strokes] },
      evidence,
    ),
    false,
  );
  assert.equal(exactComputedStroke(line, { painted: false, hit: true }), false);
  assert.equal(exactComputedStroke(line, { painted: true, hit: false }), false);
  assert.equal(exactComputedStroke(undefined, evidence), false);
});
