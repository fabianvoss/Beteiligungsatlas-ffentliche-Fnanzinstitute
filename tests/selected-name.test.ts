import assert from "node:assert/strict";
import { test } from "node:test";
import { completeMapName, historicalSelectedName } from "./selected-name.ts";

test("Die drei historischen Zweckverband-Netze bleiben eigene Prüfungen", () => {
  assert.ok(historicalSelectedName("zv-sparkasse-kulmbach-kronach", "assets"));
  assert.ok(!historicalSelectedName("zv-sparkasse-kulmbach-kronach", "direct"));
  assert.ok(!historicalSelectedName("other", "assets"));
});

test("Nur zusätzliche Umbruchstriche dürfen vom vollständigen Kartennamen abweichen", () => {
  const name = "Zweckverband Kulmbach-Kronach";
  assert.ok(
    completeMapName(["Zweck-", "verband", "Kulmbach-", "Kronach"], name),
  );
  assert.ok(!completeMapName(["Zweckverband", "Kulmbach", "Kronach"], name));
  assert.ok(!completeMapName(["Zweckverband Kulmbach"], name));
  assert.ok(!completeMapName([], name));
});
