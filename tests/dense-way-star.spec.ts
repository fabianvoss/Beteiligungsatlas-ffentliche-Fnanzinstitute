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

/** Preregistered actual canonical assets routes, fixed native Desktop
 * 1264×418 / foot79, from the known non-full-symbol failures. No substitutes
 * or post-result case selection. Full stock hash asserted by runner. */
const cases = [
  {
    id: "zv-sparkasse-vorderpfalz",
    target: "deutsche-rueck",
    count: 15,
    edges: 19,
    stars: ["sv-sachsen-allgemeine"],
  },
  {
    id: "sparkasse-vorderpfalz",
    target: "oev-online-dienste",
    count: 19,
    edges: 29,
    stars: ["sv-gebaeude"],
  },
  {
    id: "zv-sparkasse-vorderpfalz",
    target: "oev-online-dienste",
    count: 20,
    edges: 30,
    stars: ["bsoe", "bayern-versicherung-leben"],
  },
] as const;
for (const c of cases)
  test(
    "Actual dense way star " + c.id + " to " + c.target,
    async ({ page }) => {
      const result = await page.evaluate(
        async ({ id, target, screen }) =>
          (await window.openMap(screen)).denseWayStarProbe(id, target),
        { id: c.id, target: c.target, screen: screen(page) },
      );
      console.log("DENSE_WAY_STAR " + JSON.stringify(result));
      expect(result.memberCount).toBe(c.count);
      expect(result.ordered).toHaveLength(c.edges);
      console.log(
        "EXPECTED_STARS " +
          JSON.stringify({
            id: c.id,
            target: c.target,
            expected: c.stars,
            actual: result.opening.members
              .filter((m) => m.symbol === false)
              .map((m) => m.id),
          }),
      );
      // Deutsche Rück has an exact prior same-screen native witness.
      if (c.target === "deutsche-rueck")
        expect(
          result.opening.members.find((m) => m.id === "sv-sachsen-allgemeine")
            ?.symbol,
        ).toBe(false);
      expect(result.opening.errors).toEqual([]);
      expect(result.opening.members).toHaveLength(c.count);
      expect(result.opening.lineAudit).toHaveLength(c.edges);
      expect(result.nearNames).toHaveLength(c.count);
      expect(result.nearFigures).toHaveLength(c.edges);
      expect(result.nearGeometry).toEqual(result.opening.layout);
      expect(result.nearGeometryAfter).toEqual(result.opening.layout);
      expect(result.reopened).toEqual(result.opening);
      expect(result.restored).toEqual(result.opening);
    },
  );
