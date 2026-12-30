import { build } from "esbuild";
import { createHash } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { atlas } from "../src/model.ts";
import type { Part, View } from "./all-nets.tsx";
import {
  phone,
  choose,
  show,
  link,
  settled,
  title,
  back,
  onWay,
  wayResult,
} from "./controls.ts";
import { pathToFileURL } from "node:url";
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
    result.opening.members.every(
      (m) =>
        m.hitAudit.every((h) => h === "institution:" + m.id) &&
        (!m.nameHitAudit ||
          m.nameHitAudit.every((h) => h === "institution:" + m.id)),
    ),
  ).toBe(true);
  expect(
    result.opening.lineAudit.every((l) =>
      l.hitAudit.every((h) => h === "line:" + l.id),
    ),
  ).toBe(true);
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
  expect(result.restored).toEqual(result.opening);
  expect(result.copied.members.filter((m) => m.symbol)).toHaveLength(14);
  expect(result.copied.camera).toEqual(result.opening.camera);
  expect(result.copied.layout).toEqual(result.opening.layout);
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

test("The actual page Back returns the same accepted opening", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1264, height: 585 });
  await page.goto(pathToFileURL("dist/index.html").href);
  const from = "Zweckverband Sparkasse Vorderpfalz",
    to = "Deutsche Rück";
  await choose(page, from);
  await show(page, "Vermögen");
  await settled(page);
  const viewport = page.locator(".viewport");
  const height = await viewport.evaluate((el) => el.clientHeight);
  if (height !== 418) {
    await page.setViewportSize({ width: 1264, height: 585 + 418 - height });
    await settled(page);
  }
  await link(page, from, to).dispatchEvent("click");
  await expect(wayResult(page)).toBeVisible();
  await expect(title(page)).toHaveText(from);
  await settled(page);
  const snapshot = async () => {
    return await viewport.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return {
        width: el.clientWidth,
        height: el.clientHeight,
        foot:
          rect.bottom -
          document.querySelector(".way")!.getBoundingClientRect().top,
        members: [
          ...el.querySelectorAll<HTMLButtonElement>("button.planet:not(.fade)"),
        ].map((b) => ({
          label: b.getAttribute("aria-label"),
          classes: b.className,
          x: b.style.left,
          y: b.style.top,
          w: b.style.width,
          h: b.style.height,
          name: b.textContent,
        })),
        lines: [
          ...el.querySelectorAll<HTMLButtonElement>(
            "button.quote:not(.beyond)",
          ),
        ].map((b) => ({
          label: b.getAttribute("aria-label"),
          classes: b.className,
          x: b.style.left,
          y: b.style.top,
          w: b.style.width,
          h: b.style.height,
          text: b.textContent,
        })),
      };
    });
  };
  const initial = await snapshot();
  console.log("WAY215_DOM_OPEN " + JSON.stringify(initial));
  expect(initial.width).toBe(1264);
  expect(initial.height).toBe(418);
  expect(initial.members).toHaveLength(15);
  expect(
    initial.members.filter((m) => !m.classes.includes("point")),
  ).toHaveLength(15);
  expect(initial.lines).toHaveLength(19);
  await viewport
    .getByRole("button", { name: "SV Gebäudeversicherung", exact: true })
    .press("Enter");
  await expect(wayResult(page)).toHaveCount(0);
  await back(page).click();
  await expect(wayResult(page)).toBeVisible();
  await settled(page);
  const restored = await snapshot();
  console.log("WAY215_DOM_BACK " + JSON.stringify(restored));
  expect(restored).toEqual(initial);
});
