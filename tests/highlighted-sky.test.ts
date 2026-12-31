import { test } from "node:test";
import assert from "node:assert/strict";
import {
  placeTexts,
  highlightedSkyTexts,
  type Want,
  type Ground,
} from "../src/texts.ts";
import { graph } from "./graphs.ts";
import { letters } from "./letters.ts";
const ids = [
  "Gewählte lange Institution",
  "Verbundene lange Institution",
  "Verblassende Institution",
];
const { measure } = letters(graph(ids, []));
const wants: Want[] = ids.map((id, i) => ({
  id,
  x: [125, 170, 350][i],
  y: 80,
  size: 24,
  alpha: 1,
  name: true,
  degree: [2, 40, 9][i],
  rows: [],
  sides: [2],
  promised: 2,
}));
const screen = { width: 500, height: 300, foot: 0, narrow: false };
const ground: Ground = { screen, zoom: 2, sparse: true, open: [] };
test("Die Hervorhebung vergibt nur Namen, ohne das gewöhnliche Symbolmaß zu ändern", () => {
  // The connected hub would ordinarily have first choice because of its degree.
  const baseline = placeTexts(
    [wants[1], wants[0], wants[2]],
    ground,
    { sides: new Map(), slots: new Map() },
    measure,
  );
  const filtered = highlightedSkyTexts(
    [wants[1], wants[0], wants[2]],
    ground,
    baseline,
    { chosen: new Set([ids[0]]), near: new Set([ids[1]]) },
    measure,
  );
  assert.equal(filtered.symbols, baseline.symbols);
  assert.equal(filtered.shrunk, baseline.shrunk);
  assert.equal(filtered.memory, baseline.memory);
  assert.deepEqual([...filtered.labels.keys()], [ids[0]]);
  assert.ok(!filtered.labels.has(ids[2]));
});
