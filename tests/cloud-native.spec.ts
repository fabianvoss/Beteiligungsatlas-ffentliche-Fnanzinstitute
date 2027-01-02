import { build } from "esbuild";
import { expect, test, type Page } from "@playwright/test";
import { back, choose, fingers, settled, zoom } from "./controls.ts";
import { atlas } from "../src/model.ts";
import { recordedLines } from "../src/surroundings.ts";
import type {} from "./cloud-native-entry.ts";

async function openMap(page: Page, desktop: boolean) {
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
}

test("Ein kurzer Zoom zeichnet am gehaltenen Stern zuerst ein wachsendes Zeichen", async ({
  page,
}, info) => {
  const desktop = info.project.name === "Desktop";
  await openMap(page, desktop);
  await choose(page, "VBG");
  // The measured Chromium touch opening leaves an early gap at Rhein-Haardt.
  const id =
    info.project.name === "Mobil"
      ? "sparkasse-rhein-haardt"
      : "sparkasse-suedwestpfalz";
  const sample = () => page.evaluate((id) => window.cloudTarget(id), id);
  const before = await sample();
  expect(before.target.symbol).toBe(false);
  expect(before.target.diameter).toBe(0);
  const net = page.locator(".viewport");
  const box = (await net.boundingBox())!;
  const x = box.x + before.target.x;
  const y = box.y + before.target.y;
  const touch = desktop ? undefined : await fingers(page, net, y);
  const move = async (from: number, to: number) => {
    if (touch) await touch("touchMove", x - 60 * to, x + 60 * to);
    else {
      await page.mouse.move(x, y);
      await page.mouse.wheel(0, -Math.log(to / from) / 0.002);
    }
    await expect
      .poll(async () => (await sample()).camera.k / before.camera.k)
      .toBeGreaterThan(to - 0.01);
    return sample();
  };
  if (touch) await touch("touchStart", x - 60, x + 60);
  const halfway = await move(1, 1.14);
  const after = await move(1.14, 1.26);
  if (touch) await touch("touchEnd");
  expect(halfway.target.diameter).toBeGreaterThan(0);
  expect(after.target.diameter).toBeGreaterThan(halfway.target.diameter);
  for (const { target } of [halfway, after]) {
    expect(Math.abs(target.x - before.target.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(target.y - before.target.y)).toBeLessThanOrEqual(1);
  }
  expect(halfway.target.name).toBeUndefined();
});

test("Beim Herauszoomen behalten auch unbeschriftete Wolkenzeichen ihren Platz", async ({
  page,
}, info) => {
  const desktop = info.project.name === "Desktop";
  if (!desktop) test.setTimeout(60_000);
  await openMap(page, desktop);
  await choose(page, "VBG");
  const id = desktop
    ? "sparkasse-aschaffenburg-miltenberg"
    : "sparkasse-eschenbach-neustadt-vohenstrauss";
  const snapshot = () => page.evaluate(() => window.cloudSnapshot());
  const sample = async () => {
    const { camera, focus, points } = await snapshot();
    return {
      k: camera.k,
      focus,
      target: points.find((point) => point.id === id),
    };
  };
  const paintedTarget = ({
    focus,
    target,
  }: Awaited<ReturnType<typeof sample>>) => {
    expect(focus).toBe("vbg");
    expect(target?.painted).toBe(true);
    expect(target?.exact).toEqual({ institution: id });
    expect(target?.hit).toEqual({ institution: id });
    return target!;
  };
  const before = await sample();
  const opening = paintedTarget(before);
  expect(opening.diameter).toBeCloseTo(desktop ? 34 : 28);
  expect(opening.name).toBeDefined();
  const net = (await page.locator(".viewport").boundingBox())!;
  const center = { x: net.x + net.width / 2, y: net.y + net.height / 2 };
  const samples = [before];
  const move = async (factor: number) => {
    await zoom(page, "out", center, factor);
    await settled(page);
    const current = await sample();
    const previous = samples.at(-1)!;
    samples.push(current);
    expect(current.k).toBeLessThan(previous.k);
    return paintedTarget(current);
  };
  try {
    const first = await move(0.98);
    expect(first.diameter).toBeCloseTo(opening.diameter);
    await move(0.93);
    await move(0.88);
    const further = await move(0.8);
    const unlabelled = desktop ? further : first;
    expect(unlabelled.name).toBeUndefined();
    expect(unlabelled.symbol).toBe(true);
    if (desktop) {
      const shrunk = await move(0.8);
      expect(shrunk.symbol).toBe(true);
      expect(shrunk.diameter).toBeGreaterThan(0);
      expect(shrunk.diameter).toBeLessThan(opening.diameter);
    } else {
      // One full pinch already reaches the star. Sample its preceding symbols.
      const count = 8;
      const factor = Math.pow(0.8, 1 / count);
      let previous = further;
      let shrinking = false;
      let star = false;
      for (let step = 0; step < count; step++) {
        const current = await move(factor);
        if (!current.symbol) {
          expect(current.diameter).toBe(0);
          star = true;
          break;
        }
        expect(current.diameter).toBeGreaterThan(0);
        shrinking ||=
          previous.symbol &&
          previous.diameter < opening.diameter &&
          current.diameter < previous.diameter;
        previous = current;
      }
      expect(
        shrinking,
        "Consecutive smaller painted symbols before the star",
      ).toBe(true);
      expect(star, "The same institution later paints as a hittable star").toBe(
        true,
      );
    }
  } finally {
    await info.attach("cloud-zoom-symbols", {
      body: JSON.stringify({ id, samples }),
      contentType: "application/json",
    });
  }

  for (let notch = 0; notch < 5; notch++) await zoom(page, "out", center);
  await settled(page);
  await expect(page.getByRole("region", { name: "Kurzvorschau" })).toHaveCount(
    0,
  );
});

test("Sternwolken öffnen in der Karte und ein gewöhnlicher Kreis bleibt lesbar", async ({
  page,
}, info) => {
  const desktop = info.project.name === "Desktop";
  const focus = desktop ? "SVB" : "SVWL";
  const focusId = focus.toLowerCase();
  const point = (x: number, y: number) =>
    desktop ? page.mouse.click(x, y) : page.touchscreen.tap(x, y);
  test.setTimeout(60_000);
  await openMap(page, desktop);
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
  expect(near?.diameter).toBeCloseTo(desktop ? 34 : 28);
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
