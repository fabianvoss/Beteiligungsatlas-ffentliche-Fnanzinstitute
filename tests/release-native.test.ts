import { test } from "node:test";
import assert from "node:assert/strict";
import { actuallyEnlarged } from "./release-native.ts";

const before = {
  k: 1,
  points: [
    { id: "a", name: "Anker", x: 50, y: 50 },
    { id: "b", name: "Nachbar", x: 100, y: 80 },
  ],
};
const farther = before.points.map((p) =>
  p.id === "a" ? p : { ...p, x: 112, y: 88 },
);
test("Vergrößerung zählt nur mit größerem Maßstab und einem anderen gemalten Stern", () => {
  assert.ok(actuallyEnlarged(before, { k: 1.25, points: farther }, "Anker"));
  assert.ok(!actuallyEnlarged(before, { k: 1, points: farther }, "Anker"));
  assert.ok(
    !actuallyEnlarged(before, { k: 1.25, points: before.points }, "Anker"),
  );
  assert.ok(
    !actuallyEnlarged(
      before,
      { k: 1.25, points: [{ ...before.points[0], x: 65 }] },
      "Anker",
    ),
  );
});
