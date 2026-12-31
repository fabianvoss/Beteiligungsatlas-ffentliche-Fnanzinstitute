import { defineConfig } from "@playwright/test";
import base from "../../../playwright.config.ts";

// Run from repository root with a fresh dist/index.html. Selection and touch
// use the distribution. Only the caption probes need the observed build.
import "./stock.ts";
process.env.ATLAS_TEMPO_VARIANT = "current";
export default defineConfig({
  ...base,
  workers: 1,
  testDir: "../../../tests",
  testMatch: /cloud-(polish|tempo)\.full\.ts$/,
  projects: base
    .projects!.filter((p) => p.name === "Mobil" || p.name === "Desktop")
    .map((p) => ({
      ...p,
      grep:
        p.name === "Mobil"
          ? /Actual captions SVWL$|Benchmark: echtes Öffnen|Benchmark: reale Finger .* zurück 0$/
          : /Actual captions SVB$/,
    })),
});
