import { build } from "esbuild";
import { fileURLToPath } from "node:url";
import type { atlas } from "../src/model.ts";
import { legacyAssociationRules } from "./association-way-risks.ts";

/** The same researched stock under ADR-0007/0009, as in the historical map tests. */
async function loadLegacyAtlas(): Promise<typeof atlas> {
  const { outputFiles } = await build({
    entryPoints: [fileURLToPath(new URL("../src/model.ts", import.meta.url))],
    bundle: true,
    platform: "node",
    format: "esm",
    write: false,
    plugins: [legacyAssociationRules],
  });
  const url =
    "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].contents).toString("base64");
  return (await import(url)).atlas;
}

let model: Promise<typeof atlas> | undefined;
export const legacyAtlas = () => (model ??= loadLegacyAtlas());
