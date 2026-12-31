import { build } from "esbuild";
import { expect, test } from "@playwright/test";
import { back, choose, settled, zoom } from "./controls.ts";
import { atlas } from "../src/model.ts";
import { recordedLines } from "../src/surroundings.ts";
import type {} from "./cloud-native-entry.ts";

test("Sternwolken öffnen in der Karte und ein gewöhnlicher Kreis bleibt lesbar", async ({
  page,
}, info) => {
  const desktop = info.project.name === "Desktop";
  const focus = desktop ? "SVB" : "SVWL";
  const focusId = focus.toLowerCase();
  const point = (x: number, y: number) =>
    desktop ? page.mouse.click(x, y) : page.touchscreen.tap(x, y);
  test.setTimeout(60_000);
  const { outputFiles } = await build({
    entryPoints: ["tests/cloud-native-entry.ts", "src/style.css"],
    outdir: "dist",
    bundle: true,
    write: false,
    format: "iife",
    target: "es2022",
    loader: { ".woff2": "dataurl" },
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const content = (suffix: string) =>
    outputFiles.find((f) => f.path.endsWith(suffix))!.text;
  const url = "http://localhost:3000/";
  await page.route(url, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${content(".css")}</style><div id="root"></div><script>${content(".js")}</script></html>`,
    }),
  );
  await page.setViewportSize(
    desktop ? { width: 1264, height: 685 } : { width: 393, height: 665 },
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(url);
  await page.evaluate(async () => {
    await document.fonts.load("500 12px Plex");
    await document.fonts.load("400 11px Plex");
  });
  await choose(page, focus);
  const snapshot = () => page.evaluate(() => window.cloudSnapshot());
  const opening = await snapshot();
  expect(opening.focus).toBe(focusId);
  expect(opening.cloud).toBe(true);
  expect(opening.points.find((p) => p.id === focusId)?.symbol).toBe(true);
  expect(opening.headings.length).toBeGreaterThan(0);
  const own = recordedLines(atlas.graph).filter(
    (line) => line.source === focusId || line.target === focusId,
  );
  const members = [
    ...new Set([focusId, ...own.flatMap((line) => [line.source, line.target])]),
  ].sort();
  expect(opening.points.map((point) => point.id).sort()).toEqual(members);
  expect(opening.own).toBe(own.length);
  expect(opening.strokes).toBe(opening.own);
  for (const point of opening.points) {
    expect(point.painted, point.id).toBe(true);
    if (point.symbol) {
      expect(point.exact, point.id).toEqual({ institution: point.id });
      expect(point.hit, point.id).toEqual({ institution: point.id });
    }
  }
  const openingStars = opening.points.filter((p) => !p.symbol);
  const hittable = (p: (typeof openingStars)[number]) =>
    "institution" in (p.hit ?? {}) &&
    (p.hit as { institution: string }).institution === p.id;
  const immediate = openingStars.find(hittable);
  // The former opening hit remains a diagnostic/interactivity sample where
  // there is actual room. An ambiguous star MUST still open from the near.
  const star = openingStars.find((p) => !hittable(p)) ?? immediate!;
  expect(star).toBeDefined();
  const viewport = (await page.locator(".viewport").boundingBox())!;
  if (immediate) {
    await point(viewport.x + immediate.x, viewport.y + immediate.y);
    await settled(page);
    expect((await snapshot()).focus).toBe(immediate.id);
    await back(page).click();
    await settled(page);
    expect((await snapshot()).camera).toEqual(opening.camera);
  }
  for (let notch = 0; notch < 15; notch++)
    await zoom(page, "in", { x: viewport.x + star.x, y: viewport.y + star.y });
  await settled(page);
  const closeup = await snapshot();
  const near = closeup.points.find((p) => p.id === star.id);
  expect(near?.symbol).toBe(true);
  expect(near?.name?.length).toBeGreaterThan(0);
  expect(near?.painted).toBe(true);
  expect(near?.exact).toEqual({ institution: star.id });
  expect(near?.hit).toEqual({ institution: star.id });
  const relation = closeup.nearLines.find(
    (line) => line.neighbor === star.id && line.hit === line.id,
  );
  expect(relation).toBeDefined();
  await point(viewport.x + near!.x, viewport.y + near!.y);
  await settled(page);
  expect((await snapshot()).focus).toBe(star.id);
  await back(page).click();
  await settled(page);
  const returned = await snapshot();
  expect(returned.focus).toBe(focusId);
  expect(returned.camera).toEqual(closeup.camera);
  expect(returned.points.find((p) => p.id === star.id)).toEqual(near);
  // The larger desktop board used to open VBG as a crowded ordinary ring.
  await choose(page, "VBG");
  const vbg = await snapshot();
  const vbgLines = recordedLines(atlas.graph).filter(
    (line) => line.source === "vbg" || line.target === "vbg",
  );
  expect(vbg.focus).toBe("vbg");
  expect(vbg.cloud).toBe(true);
  expect(vbg.points.find((p) => p.id === "vbg")?.symbol).toBe(true);
  expect(vbg.points.some((p) => !p.symbol)).toBe(true);
  expect(vbg.strokes).toBe(vbgLines.length);
  expect(vbg.points.map((p) => p.id).sort()).toEqual(
    [...new Set(vbgLines.flatMap((line) => [line.source, line.target]))].sort(),
  );
  for (const p of vbg.points) {
    expect(p.painted, p.id).toBe(true);
    if (p.symbol) {
      expect(p.exact, p.id).toEqual({ institution: p.id });
      expect(p.hit, p.id).toEqual({ institution: p.id });
    }
  }
  await choose(page, "Sparkasse Saarbrücken");
  const ordinary = await snapshot();
  expect(ordinary.focus).toBe("sparkasse-saarbruecken");
  expect(ordinary.cloud).toBe(false);
  expect(ordinary.points.every((p) => p.symbol && p.name?.length)).toBe(true);
  expect(ordinary.strokes).toBe(ordinary.own);
  await info.attach("Stichprobe", {
    contentType: "application/json",
    body: JSON.stringify({
      opening: {
        focus: opening.focus,
        points: opening.points.length,
        rawOpeningHits: opening.points.map(({ id, symbol, exact, hit }) => ({
          id,
          symbol,
          exact,
          hit,
        })),
        strokes: opening.strokes,
        headings: opening.headings,
      },
      near,
      relation,
      ordinary: {
        focus: ordinary.focus,
        points: ordinary.points.length,
        strokes: ordinary.strokes,
      },
    }),
  });
});
