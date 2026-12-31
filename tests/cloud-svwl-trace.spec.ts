import { build } from "esbuild";
import { expect, test } from "@playwright/test";
import { back, choose, settled, fingers, net } from "./controls.ts";
import { atlas } from "../src/model.ts";
import { recordedLines } from "../src/surroundings.ts";
import type {} from "./cloud-integrated-entry.ts";

test("SVWL actual saved zoom trace", async ({ page }, info) => {
  test.setTimeout(60_000);
  const { outputFiles } = await build({
    entryPoints: ["tests/cloud-integrated-entry.ts", "src/style.css"],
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
  await page.setViewportSize({ width: 393, height: 665 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(url);
  await page.evaluate(async () => {
    await document.fonts.load("500 12px Plex");
    await document.fonts.load("400 11px Plex");
  });
  await choose(page, "SVWL");
  const snapshot = () => page.evaluate(() => window.cloudIntegratedSnapshot());
  const opening = await snapshot();
  expect(opening.focus).toBe("svwl");
  expect(opening.cloud).toBe(true);
  expect(opening.headings.length).toBeGreaterThan(0);
  const own = recordedLines(atlas.graph).filter(
    (line) => line.source === "svwl" || line.target === "svwl",
  );
  const members = [
    ...new Set(["svwl", ...own.flatMap((line) => [line.source, line.target])]),
  ].sort();
  expect(opening.points.map((point) => point.id).sort()).toEqual(members);
  expect(opening.own).toBe(own.length);
  expect(opening.strokes).toBe(opening.own);
  for (const point of opening.points) {
    expect(point.painted, point.id).toBe(true);
    expect(point.hit, point.id).toEqual({ institution: point.id });
  }
  const star = opening.points.find((p) => !p.symbol)!;
  expect(star).toBeDefined();
  const viewport = (await page.locator(".viewport").boundingBox())!;
  await page.touchscreen.tap(viewport.x + star.x, viewport.y + star.y);
  await settled(page);
  expect((await snapshot()).focus).toBe(star.id);
  await back(page).click();
  await settled(page);
  expect((await snapshot()).camera).toEqual(opening.camera);
  if (info.project.name === "iPhone") {
    const x = viewport.x + star.x,
      y = viewport.y + star.y;
    const touch = await fingers(page, net(page), y);
    const spread = Math.min(100, x - 2, page.viewportSize()!.width - x - 2);
    await touch("touchStart", x - 2, x + 2);
    await touch("touchMove", x - spread, x + spread);
    await touch("touchEnd");
  } else {
    await page.mouse.move(viewport.x + star.x, viewport.y + star.y);
    for (let notch = 0; notch < 15; notch++) await page.mouse.wheel(0, -100);
  }
  await settled(page);
  const closeup = await snapshot();
  await info.attach("closeup-trace", {
    contentType: "application/json",
    body: JSON.stringify(closeup),
  });
  const near = closeup.points.find((p) => p.id === star.id);
  expect(near?.symbol).toBe(true);
  expect(near?.name?.length).toBeGreaterThan(0);
  const relation = closeup.nearLines.find(
    (line) => line.neighbor === star.id && line.hit === line.id,
  );
  expect(relation).toBeDefined();
  await page.touchscreen.tap(viewport.x + near!.x, viewport.y + near!.y);
  await settled(page);
  expect((await snapshot()).focus).toBe(star.id);
  await back(page).click();
  await settled(page);
  const returned = await snapshot();
  await info.attach("returned-trace", {
    contentType: "application/json",
    body: JSON.stringify(returned),
  });
  expect(returned.focus).toBe("svwl");
  expect(returned.camera).toEqual(closeup.camera);
  expect(returned.points.map((p) => p.id)).toEqual(
    closeup.points.map((p) => p.id),
  );
  for (const [i, a] of returned.points.entries()) {
    const { realX: x, realY: y, ...shown } = a;
    const { realX: bx, realY: by, ...other } = closeup.points[i];
    expect(shown).toEqual(other);
    expect(Math.hypot(x - bx, y - by)).toBeLessThanOrEqual(1e-6);
  }
  expect(returned.nearLines).toEqual(closeup.nearLines);
  expect(returned.headings).toEqual(closeup.headings);
  expect(returned.state?.place.zoom).toBe(closeup.state?.place.zoom);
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
