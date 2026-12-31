import assert from "node:assert/strict";
import { test } from "node:test";
import { loadAtlas } from "../src/atlas.ts";
import { counts, highlight } from "../src/institution-filter.ts";
import { bundExample, evidence } from "./example.ts";

const base = bundExample();
const { graph, landsOf } = loadAtlas({
  ...base,
  places: [
    { id: "Musterstadt", land: "Land", evidence },
    { id: "Zweitstadt", land: "Land", evidence },
    { id: "Oststadt", land: "Ost", evidence },
  ],
  institutions: [
    ...base.institutions.map((institution) => {
      if (institution.id === "Bank A")
        return {
          ...institution,
          seats: { value: "Musterstadt und Oststadt", evidence },
        };
      if (institution.id === "Bank B")
        return {
          ...institution,
          short: "Sparkasse B",
          seats: { value: "Musterstadt, Zweitstadt", evidence },
        };
      if (institution.id === "Holding")
        return { ...institution, seats: { value: "Auslandsort", evidence } };
      return institution;
    }),
    ...[
      { id: "Ost", kind: "Land" },
      {
        id: "Kommune",
        kind: "Kommune",
        seats: { value: "Musterstadt", evidence },
      },
      { id: "Zweckverband", kind: "Verband", type: "Sparkassenzweckverband" },
      { id: "Versicherer", kind: "Versicherer" },
      { id: "Stiftung", kind: "Stiftung" },
      { id: "Einheit", kind: "Unselbstständige Einheit" },
    ].map(({ id, ...institution }) => ({
      id,
      short: id,
      name: id,
      identity: evidence,
      structure: "entfällt",
      ...institution,
    })),
  ],
});

test("Ohne Wahl bleibt die Hervorhebung aus", () => {
  const { graph, landsOf } = loadAtlas(bundExample());
  assert.equal(highlight(graph, landsOf, { groups: new Set() }), undefined);
});

test("Bund und Länder bilden eine Gruppe mit nur unmittelbar Verbundenen", () => {
  const { graph, landsOf } = loadAtlas(bundExample());
  assert.deepEqual(
    highlight(graph, landsOf, { groups: new Set(["Bund und Länder"]) }),
    {
      chosen: new Set(["bund", "Land"]),
      near: new Set(["Holding", "Bank A"]),
    },
  );
});

test("Arten ergänzen sich, ein Land grenzt nach dem Sitz ein", () => {
  const land = "Land";
  assert.deepEqual(
    highlight(graph, landsOf, {
      groups: new Set(["Bund und Länder", "Banken"]),
      land,
    }),
    {
      chosen: new Set(["Land", "Bank A", "Bank B"]),
      near: new Set(["Holding", "bund"]),
    },
  );
  assert.deepEqual(highlight(graph, landsOf, { groups: new Set(), land }), {
    chosen: new Set(["Land", "Bank A", "Bank B", "Kommune"]),
    near: new Set(["Holding", "bund"]),
  });
  assert.deepEqual(
    highlight(graph, landsOf, { groups: new Set(["Banken"]), land: "Ost" }),
    {
      chosen: new Set(["Bank A"]),
      near: new Set(["Land", "bund"]),
    },
  );
  assert.deepEqual(
    highlight(graph, landsOf, {
      groups: new Set(["Versicherer"]),
      land: "Ost",
    }),
    { chosen: new Set(), near: new Set() },
  );
});

test("Die Anzahl zählt jede Institution je Sitzland einmal", () => {
  assert.deepEqual(landsOf("Bank A"), ["Land", "Ost"]);
  assert.deepEqual(landsOf("Bank B"), ["Land", "Land"]);
  assert.deepEqual(counts(graph, landsOf), {
    "Bund und Länder": 3,
    Kommunen: 1,
    Verbände: 2,
    Banken: 2,
    Versicherer: 1,
    Gesellschaften: 3,
  });
  assert.deepEqual(counts(graph, landsOf, "Land"), {
    "Bund und Länder": 1,
    Kommunen: 1,
    Verbände: 0,
    Banken: 2,
    Versicherer: 0,
    Gesellschaften: 0,
  });
  assert.deepEqual(counts(graph, landsOf, "Ost"), {
    "Bund und Länder": 1,
    Kommunen: 0,
    Verbände: 0,
    Banken: 1,
    Versicherer: 0,
    Gesellschaften: 0,
  });
});
