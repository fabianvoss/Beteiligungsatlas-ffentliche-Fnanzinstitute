import { test } from "node:test";
import assert from "node:assert/strict";
import { lanesOf, wayDestination, type Line } from "../src/lines.ts";

const line = (source: string, target: string): Line => ({
  id: source + ">" + target,
  source,
  target,
  kind: "Trägerschaft",
  style: "recorded",
  name: `${source} → ${target}`,
  share: null,
});

test("Linien zwischen denselben beiden laufen nebeneinander, auch gegenläufige", () => {
  const there = line("a", "b"),
    back = line("b", "a"),
    third = line("a", "b"),
    alone = line("a", "c");
  const lanes = lanesOf([there, alone, back, third]);
  // Beside the middle as seen in its own direction, so the way back turns it.
  assert.deepEqual(
    [there, back, third].map((l) => lanes.get(l)),
    [-7, -0, 7],
  );
  assert.equal(lanes.get(alone), undefined);
  const two = lanesOf([there, back]);
  assert.equal(two.get(there), two.get(back));
});

test("Die Linien der Auswahl teilen sich den Platz nur untereinander", () => {
  const [first, second, chosen] = [1, 2, 3].map(() => line("a", "b"));
  const lanes = lanesOf([first, second], [chosen]);
  assert.deepEqual([lanes.get(first), lanes.get(second)], [-3.5, 3.5]);
  assert.equal(lanes.get(chosen), undefined);
  // Lines that are recorded and chosen at once go by the selection.
  const again = lanesOf([first, second, chosen], [first, second]);
  assert.deepEqual([again.get(first), again.get(second)], [-3.5, 3.5]);
});

// The destination is what the open way leads to from the current selection,
// regardless of its direction (owners or holdings).
test("Das Ziel eines Wegs ist das andere Ende der geöffneten Beziehung", () => {
  const relationship = line("a", "b");
  assert.equal(wayDestination(relationship, "a"), "b");
  assert.equal(wayDestination(relationship, "b"), "a");
  assert.equal(wayDestination(relationship, "c"), undefined);
  assert.equal(wayDestination(relationship, undefined), undefined);
  assert.equal(wayDestination(line("a", "a"), "a"), undefined);
});
