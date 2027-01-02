import { test } from "node:test";
import assert from "node:assert/strict";
import type { Graph, Institution } from "../src/atlas.ts";
import { counts, highlight } from "../src/highlight.ts";

const graph: Graph = {
  institutions: [
    ["bund", "Bund"],
    ["land", "Land"],
    ["stadt", "Kommune"],
    ["zweck", "Verband"],
    ["sparkasse", "Bank"],
    ["schutz", "Versicherer"],
    ["holding", "Gesellschaft"],
    ["stiftung", "Stiftung"],
    ["einheit", "Unselbstständige Einheit"],
  ].map(([id, kind]) => ({ id, short: id, kind: kind as Institution["kind"] })),
  relationships: [
    ["stadt", "zweck"],
    ["zweck", "sparkasse"],
    ["schutz", "sparkasse"],
    ["holding", "schutz"],
    ["stiftung", "einheit"],
  ].map(([source, target]) => ({
    id: source + "-" + target,
    source,
    target,
    kind: "Trägerschaft",
    kinds: ["Trägerschaft"],
    bp: null,
  })),
};

test("Arten ergänzen sich und zeigen direkte Nachbarn in beiden Richtungen", () => {
  const groups = new Set(["Land", "Bank"] as const);
  assert.deepEqual(
    highlight(graph, () => [], { groups }),
    {
      chosen: new Set(["bund", "land", "sparkasse"]),
      near: new Set(["zweck", "schutz"]),
    },
  );
});

test("Sitze grenzen Arten ein und lassen Nachbarn jenseits der Landesgrenze stehen", () => {
  const groups = new Set(["Gesellschaft"] as const);
  const lands = new Map([
    ["holding", ["hessen", "ni"]],
    ["stiftung", ["ni", "ni"]],
    ["schutz", ["bayern"]],
  ]);
  assert.deepEqual(
    highlight(graph, (id) => lands.get(id) ?? [], { groups, land: "ni" }),
    {
      chosen: new Set(["holding", "stiftung"]),
      near: new Set(["schutz", "einheit"]),
    },
  );
});

test("ohne Wahl bleibt der offene Himmel unverändert", () => {
  assert.equal(
    highlight(graph, () => [], { groups: new Set() }),
    undefined,
  );
});

test("Anzahlen bündeln die Arten und zählen mehrere Sitze im selben Land einmal", () => {
  const lands = new Map([
    ["holding", ["hessen", "ni"]],
    ["stiftung", ["ni", "ni"]],
    ["schutz", ["bayern"]],
  ]);
  const landsOf = (id: string) => lands.get(id) ?? [];
  assert.deepEqual(counts(graph, landsOf), {
    Land: 2,
    Kommune: 1,
    Verband: 1,
    Bank: 1,
    Versicherer: 1,
    Gesellschaft: 3,
  });
  assert.deepEqual(counts(graph, landsOf, "ni"), {
    Land: 0,
    Kommune: 0,
    Verband: 0,
    Bank: 0,
    Versicherer: 0,
    Gesellschaft: 2,
  });
  assert.equal(counts(graph, landsOf, "hessen").Gesellschaft, 1);
});

test("Ein Land allein wählt alle dort sitzenden Arten und berücksichtigt beide Sitze", () => {
  const lands = new Map([
    ["holding", ["he", "ni"]],
    ["sparkasse", ["ni", "ni"]],
    ["schutz", ["he"]],
  ]);
  const landsOf = (id: string) => lands.get(id) ?? [];
  const groups = new Set<never>();
  assert.deepEqual(highlight(graph, landsOf, { groups, land: "he" }), {
    chosen: new Set(["schutz", "holding"]),
    near: new Set(["sparkasse"]),
  });
  assert.deepEqual(highlight(graph, landsOf, { groups, land: "ni" }), {
    chosen: new Set(["sparkasse", "holding"]),
    near: new Set(["zweck", "schutz"]),
  });
});
