import { createHash } from "node:crypto";
import type { atlas } from "../src/model.ts";

type Graph = typeof atlas.graph;

export function graphDigest(graph: Graph) {
  return createHash("sha256")
    .update(
      JSON.stringify(graph, (_, value) =>
        typeof value === "bigint" ? value + "n" : value,
      ),
    )
    .digest("hex");
}

// Dated release exception for the measured #43 graph. Review in #236.
export const isBundReleaseStock = (digest: string) =>
  digest === "b2b6dea8b96725172ae51b7852c150612810add3126ef390a79de87f7fde71d8";

export const bundReleaseClosestLimit = 106;
