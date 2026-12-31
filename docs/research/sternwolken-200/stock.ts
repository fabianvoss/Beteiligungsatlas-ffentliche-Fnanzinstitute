import { atlas } from "../../../src/model.ts";
import { createHash } from "node:crypto";

// The return regression and all counts refer to the unactivated PR #164 stock.
const digest = createHash("sha256")
  .update(
    JSON.stringify(atlas.graph, (_, v) =>
      typeof v === "bigint" ? v + "n" : v,
    ),
  )
  .digest("hex");
if (
  process.env.ATLAS_URL ||
  digest !== "0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe"
)
  throw Error("Use the isolated ec99cf9f diagnostic build");
