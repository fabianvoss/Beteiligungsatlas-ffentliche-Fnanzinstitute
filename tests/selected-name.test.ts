import assert from "node:assert/strict";
import { test } from "node:test";
import {
  completeMapName,
  selectedNameCase,
  selectedNameIssues,
} from "./selected-name.ts";

test("Nur der nachgewiesene Name in den drei beschlossenen Netzen darf beim Heranzoomen erscheinen", () => {
  const size = { width: 393, height: 566 };
  const id = "zv-sparkasse-kulmbach-kronach";
  const digest =
    "0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe";
  assert.ok(selectedNameCase(digest, id, "assets", size));
  assert.ok(!selectedNameCase(digest, id, "influence", size));
  assert.ok(!selectedNameCase("wrong", id, "assets", size));
  assert.ok(!selectedNameCase(digest, "other", "assets", size));
  assert.ok(!selectedNameCase(digest, id, "assets", { ...size, height: 500 }));
  const missing = "Kulmbach, assets: ohne eigenen Namen";
  const line = "Kulmbach, assets: Trägerschaft fehlt";
  const raw = [missing, line];
  assert.deepEqual(selectedNameIssues(raw, missing, false, true), raw);
  assert.deepEqual(selectedNameIssues(raw, missing, true, false), raw);
  assert.deepEqual(selectedNameIssues(raw, missing, true, true), [line]);
  assert.deepEqual(
    selectedNameIssues(
      [...raw, "Andere, assets: ohne eigenen Namen"],
      missing,
      true,
      true,
    ),
    [line, "Andere, assets: ohne eigenen Namen"],
  );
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
