import { test } from "node:test";
import { deepStrictEqual } from "node:assert/strict";
import { gestureCoverageErrors } from "./representative-gestures.ts";

test("an aggregate surplus cannot hide a mandatory focus with an unexercised gesture", () => {
  deepStrictEqual(
    gestureCoverageErrors(
      ["a", "b"],
      ["back", "away"],
      [
        { id: "a", gesture: "back", status: "exercised" },
        { id: "a", gesture: "away", status: "exercised" },
        {
          id: "b",
          gesture: "back",
          status: "skipped",
          reason: "centre hits c",
        },
        { id: "b", gesture: "away", status: "exercised" },
      ],
    ),
    ["b/back: skipped: centre hits c"],
  );
});

test("missing, duplicate and unexpected observations do not count as coverage", () => {
  deepStrictEqual(
    gestureCoverageErrors(
      ["a", "b"],
      ["regained"],
      [
        { id: "a", gesture: "regained", status: "exercised" },
        { id: "a", gesture: "regained", status: "exercised" },
        { id: "c", gesture: "regained", status: "exercised" },
      ],
    ),
    [
      "a/regained: duplicate or unexpected observation",
      "c/regained: duplicate or unexpected observation",
      "b/regained: no observation",
    ],
  );
  deepStrictEqual(
    gestureCoverageErrors(
      ["a", "b"],
      ["regained"],
      [
        { id: "b", gesture: "regained", status: "exercised" },
        { id: "a", gesture: "regained", status: "exercised" },
      ],
    ),
    [],
  );
});
