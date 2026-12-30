import { build } from "esbuild";
import { createHash } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { atlas } from "../src/model.ts";
import type { Part, View } from "./all-nets.tsx";
import { phone } from "./controls.ts";
import { closeUpZoomLimit, stressCount } from "./graphs.ts";
import { sampleWayIds, waySurvey } from "./stock.ts";

test.describe.configure({ mode: "parallel" });

const bundle = build({
  entryPoints: ["tests/all-nets.tsx", "src/style.css"],
  bundle: true,
  write: false,
  outdir: "unused",
  loader: { ".woff2": "dataurl" },
  define: { "process.env.NODE_ENV": '"production"' },
});

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setContent("<!doctype html><div id=root></div>");
  for (const { path, text } of (await bundle).outputFiles)
    await (path.endsWith(".css")
      ? page.addStyleTag({ content: text })
      : page.addScriptTag({ content: text }));
});

/** The room the map has in the browser on the owner's phone and laptop. */
const graphDigest = createHash("sha256")
  .update(
    JSON.stringify(atlas.graph, (_, v) =>
      typeof v === "bigint" ? v + "n" : v,
    ),
  )
  .digest("hex");
const screen = (page: Page) => ({
  ...(phone(page) ? { width: 393, height: 566 } : { width: 1264, height: 418 }),
  graphDigest,
});

for (const [target, positive] of [
  ["deutsche-rueck", true],
  ["oev-online-dienste", false],
] as const) {
  test("Canonical dense route acceptance " + target, async ({ page }) => {
    const id = "zv-sparkasse-vorderpfalz";
    const args = { id, target, screen: screen(page) };
    const baseline = await page.evaluate(
      async ({ id, target, screen }) =>
        (await window.openMap(screen)).ways(
          [id],
          "assets",
          { foot: 79, sentence: 19 },
          { source: id, target, prove: false },
        ),
      args,
    );
    const actual = await page.evaluate(
      async ({ id, target, screen }) =>
        (await window.openMap(screen)).ways(
          [id],
          "assets",
          { foot: 79, sentence: 19 },
          { source: id, target },
        ),
      args,
    );
    console.log(
      "DENSE_WAY_CANONICAL " + JSON.stringify({ target, baseline, actual }),
    );
    expect(baseline.count).toBe(1);
    expect(actual.count).toBe(1);
    if (positive) {
      expect(baseline.found).toHaveLength(1);
      expect(baseline.found[0]).toContain(
        "Sparkassen-Versicherung Sachsen Allgemeine ist nicht hervorgehoben",
      );
      expect(actual.found).toEqual([]);
      expect(actual.starProofs).toHaveLength(1);
      expect(actual.starProofs[0]).toMatchObject({ accepted: true });
    } else {
      expect(baseline.found).toEqual([
        "Zweckverband Sparkasse Vorderpfalz, assets, Zweckverband Sparkasse Vorderpfalz → OEV: BSÖ Beteiligungsgesellschaft ist nicht hervorgehoben",
        "Zweckverband Sparkasse Vorderpfalz, assets, Zweckverband Sparkasse Vorderpfalz → OEV: Bayern-Versicherung Leben ist nicht hervorgehoben",
      ]);
      expect(actual.found).toEqual(baseline.found);
      expect(actual.starProofs).toEqual([]);
    }
  });
}
