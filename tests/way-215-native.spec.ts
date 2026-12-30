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

test("Exact native opening: prior defective Board and accepted alternative", async ({
  page,
}) => {
  const result = await page.evaluate(
    async (screen) =>
      (await window.openMap(screen)).vorderpfalzProbe("deutsche-rueck"),
    screen(page),
  );
  console.log("WAY215_NATIVE " + JSON.stringify(result));
  expect(result.memberCount).toBe(15);
  expect(result.ordered).toHaveLength(19);
  expect(result.baseline.members.filter((m) => m.symbol)).toHaveLength(14);
  expect(
    result.baseline.members.find((m) => m.id === "sv-sachsen-allgemeine")
      ?.symbol,
  ).toBe(false);
  expect(
    result.opening.members.filter((m) => m.symbol && !m.pale),
  ).toHaveLength(15);
  expect(result.opening.lineAudit).toHaveLength(19);
  expect(
    result.opening.lineAudit.every((l) => l.figure && l.hit === "line:" + l.id),
  ).toBe(true);
  expect(
    result.opening.members.every((m) => m.hit === "institution:" + m.id),
  ).toBe(true);
  expect(
    result.opening.members.find((m) => m.id === result.id)?.name,
  ).toBeTruthy();
  expect(
    result.opening.members.find((m) => m.id === result.target)?.name,
  ).toBeTruthy();
  expect(result.opening.camera).toEqual(result.baseline.camera);
  expect(result.opening.layout).toEqual(result.baseline.layout);
  expect(result.opening.lineAudit).toEqual(result.baseline.lineAudit);
  expect(result.opening.flaws).toEqual(result.baseline.flaws);
  expect(result.opening.flaws).toEqual([]);
  expect(result.nearNames).toHaveLength(15);
  expect(result.nearFigures).toHaveLength(19);
  expect(result.reopened.camera).toEqual(result.opening.camera);
  expect(result.reopened.members).toEqual(result.opening.members);
  expect(result.reopened.lineAudit).toEqual(result.opening.lineAudit);
});
test("All-green route does not change", async ({ page }) => {
  const result = await page.evaluate(
    async (screen) =>
      (await window.openMap(screen)).vorderpfalzProbe("s-markt-mehrwert"),
    screen(page),
  );
  console.log(
    "WAY215_CONTROL " +
      JSON.stringify({ baseline: result.baseline, opening: result.opening }),
  );
  expect(result.baseline.members.filter((m) => m.symbol)).toHaveLength(18);
  expect(result.opening).toEqual(result.baseline);
});
