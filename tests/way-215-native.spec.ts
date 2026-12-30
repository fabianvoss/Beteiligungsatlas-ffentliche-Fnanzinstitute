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

test("Saved corrected opening returns exactly after visiting a real station", async ({
  page,
}) => {
  const result = await page.evaluate(
    async (screen) =>
      (await window.openMap(screen)).vorderpfalzProbe("deutsche-rueck", true),
    screen(page),
  );
  console.log(
    "WAY215_HISTORY " +
      JSON.stringify({ opening: result.opening, restored: result.restored }),
  );
  expect(
    result.opening.members.filter((m) => m.symbol && !m.pale),
  ).toHaveLength(15);
  expect(result.restored.camera).toEqual(result.opening.camera);
  expect(result.restored.layout).toEqual(result.opening.layout);
  expect(result.restored.members).toEqual(result.opening.members);
  expect(result.restored.lineAudit).toEqual(result.opening.lineAudit);
});
