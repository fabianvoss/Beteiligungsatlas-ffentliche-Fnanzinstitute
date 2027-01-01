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
