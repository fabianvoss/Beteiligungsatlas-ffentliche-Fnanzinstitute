import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas } from "../src/atlas.ts";
import { room, split } from "../src/circle.ts";
import { membersOf, recordedLines } from "../src/surroundings.ts";
import { categories } from "../src/symbols.ts";
import { example, evidence } from "./example.ts";

test("Der Bund hat ein eigenes Zeichen und steht vor den Ländern im Kreis", () => {
  const data = structuredClone(example);
  data.institutions.push({
    ...data.institutions[0],
    id: "bund",
    short: "Bund",
    name: "Bundesrepublik Deutschland",
    kind: "Bund",
  });
  const stake = data.relationships.find((r) => r.id === "Holding-Bank A")!;
  stake.source = "bund";
  stake.id = "bund-Bank A";

  const atlas = loadAtlas(data);
  assert.equal(atlas.profile("bund").kind, "Bund");
  assert.deepEqual(atlas.profile("bund").lands, []);
  assert.deepEqual(atlas.profile("Land").lands, ["Land"]);
  assert.throws(
    () =>
      loadAtlas({
        ...data,
        places: [{ id: "Musterstadt", land: "bund", evidence }],
      }),
    /Unbekanntes Land: Musterstadt/,
  );
  const neighbors = membersOf(
    atlas.graph,
    "Bank A",
    recordedLines(atlas.graph),
  );
  assert.deepEqual(
    neighbors.map((n) => n.sort),
    ["Länder", "Bund"],
  );
  assert.deepEqual(
    [...split(neighbors, room(390, 600, 2)).keys()],
    ["bund", "Land"],
  );
  assert.equal(categories.Bund.label, "Bund");
  assert.notEqual(categories.Bund.Icon, categories.Land.Icon);
  assert.notEqual(categories.Bund.color, categories.Land.color);
});
