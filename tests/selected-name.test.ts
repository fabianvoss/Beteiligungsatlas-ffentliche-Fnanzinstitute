import assert from "node:assert/strict";
import { test } from "node:test";
import {
  completeMapName,
  historicalSelectedName,
  qualifiedSelectedName,
} from "./selected-name.ts";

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
test("selected map name is deferred only for actual blocked slots and exact complete near identity", () => {
  const station = { id: "a", painted: true, symbol: true, hit: true };
  const shown = { ...station, name: ["Alpha"] };
  const proof = {
    space: [
      {
        id: "a",
        kind: "name-only",
        blocked: [{ by: ["edge"] }, { by: ["protected:b"] }],
      },
    ],
    observations: [{ members: [station] }, { members: [shown] }],
    openingErrors: [] as string[],
  };
  assert.equal(qualifiedSelectedName("a", "Alpha", proof), true);
  assert.equal(
    qualifiedSelectedName("a", "Alpha", { ...proof, space: [] }),
    false,
  );
  assert.equal(
    qualifiedSelectedName("a", "Alpha", {
      ...proof,
      space: [{ id: "a", kind: "name-only", blocked: [{ by: [] }] }],
    }),
    false,
  );
  assert.equal(
    qualifiedSelectedName("a", "Alpha", {
      ...proof,
      observations: [
        { members: [station] },
        { members: [{ ...shown, id: "b" }] },
      ],
    }),
    false,
  );
  assert.equal(
    qualifiedSelectedName("a", "Alpha", {
      ...proof,
      observations: [
        { members: [station] },
        { members: [{ ...shown, name: ["Alph"] }] },
      ],
    }),
    false,
  );
  assert.equal(
    qualifiedSelectedName("a", "Alpha", {
      ...proof,
      openingErrors: ["opening symbol has unobstructed space:a"],
    }),
    false,
  );
});
