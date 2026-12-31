import { defineConfig } from "@playwright/test";
import base from "../../../playwright.config.ts";
import "./stock.ts";
export default defineConfig({
  ...base,
  workers: 1,
  testDir: "../../../tests",
  testMatch: /cloud-(return|near|polish|view-opening)\.full\.ts$/,
  projects: base.projects!.map((p) => ({
    ...p,
    grep:
      p.name === "Desktop"
        ? /Actual rotated VBG|A real small pan/
        : /Zurück: direct|Sternwolken alle einzelnen Öffnungsstriche|Sternwolken echte Nah-Tipps: gemeinde-weisweil|Actual captions SVBW$/,
  })),
});
