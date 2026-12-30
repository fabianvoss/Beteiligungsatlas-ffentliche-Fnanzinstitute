import { test, expect, type Page } from "@playwright/test";
import { observedUrl } from "./observed-url.ts";
import { choose, settled, show, sightButton, back } from "./controls.ts";
import type {} from "./picture-observer.ts";
type RasterCaption = { text: string; x: number; y: number; alpha: number };
declare global {
  interface Window {
    tempoCaptions?: () => RasterCaption[];
  }
}
async function open(page: Page) {
  await page.setViewportSize(
    test.info().project.name === "Desktop"
      ? { width: 1264, height: 585 }
      : { width: 393, height: 663 },
  );
  await page.addInitScript(() => {
    const p = CanvasRenderingContext2D.prototype,
      { clearRect, fillText } = p;
    const captions: RasterCaption[] = [];
    const upper = (ctx: CanvasRenderingContext2D) =>
      ctx.canvas === document.querySelector(".viewport canvas:last-of-type");
    p.clearRect = function (...args) {
      Reflect.apply(clearRect, this, args);
      if (upper(this)) captions.length = 0;
    };
    p.fillText = function (...args) {
      Reflect.apply(fillText, this, args);
      if (upper(this) && this.globalAlpha > 0)
        captions.push({
          text: args[0],
          x: args[1],
          y: args[2],
          alpha: this.globalAlpha,
        });
    };
    window.tempoCaptions = () => captions;
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(await observedUrl());
  await page.evaluate(() => document.fonts.ready);
}
async function proof(page: Page, phase: string) {
  await settled(page);
  const r = await page.evaluate(() => {
    const p = window.atlasPicture!,
      f = p.frame()!,
      net = document.querySelector<HTMLElement>(".viewport")!,
      b = net.getBoundingClientRect(),
      h = document.querySelector("header")!.getBoundingClientRect();
    const scale = b.width / f.screen.width;
    const heads = (f.headings ?? []).filter((x) => x.alpha > 0.01);
    const labels = [...f.labels].map(([id, rect]) => ({ id, ...rect }));
    const overlap = (
      a: { left: number; right: number; top: number; bottom: number },
      b: { left: number; right: number; top: number; bottom: number },
    ) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
    const outside = heads.filter(
      (x) =>
        x.left < 0 ||
        x.right > f.screen.width ||
        x.top < 0 ||
        x.bottom > f.screen.height - f.screen.foot ||
        b.top + x.top * scale < h.bottom - 0.5,
    );
    const conflicts = heads.flatMap((x, i) => [
      ...heads
        .slice(i + 1)
        .filter((y) => overlap(x, y))
        .map((y) => ({ head: x.text, head2: y.text })),
      ...labels
        .filter((y) => overlap(x, y))
        .map((y) => ({ head: x.text, name: y.id })),
    ]);
    const drawn = window.tempoCaptions!();
    const rasterMissing = heads
      .filter((x) => !drawn.some((y) => y.text === x.text && y.alpha > 0))
      .map((x) => x.text);
    const selection = f.selection?.id;
    const own = f.open.filter((o) => o.own).length;
    const focus = selection && p.look(selection);
    return {
      selection,
      own,
      screen: f.screen,
      header: { top: h.top, bottom: h.bottom },
      net: { top: b.top, bottom: b.bottom, scale },
      heading: heads,
      cloud: !!f.selection?.clouds,
      labels: labels.map((x) => ({
        id: x.id,
        left: x.left,
        right: x.right,
        top: x.top,
        bottom: x.bottom,
      })),
      outside,
      conflicts,
      rasterMissing,
      focus,
      drawn: drawn.filter((x) => heads.some((y) => y.text === x.text)),
    };
  });
  console.log(
    "ATLAS_TEMPO_VISUAL " +
      JSON.stringify({ project: test.info().project.name, phase, ...r }),
  );
  expect(r.outside).toEqual([]);
  expect(r.conflicts).toEqual([]);
  expect(r.rasterMissing).toEqual([]);
  expect(r.focus && r.focus.name).toBeTruthy();
  return r;
}
for (const name of ["SVB", "SVWL", "SVBW", "SGVHT", "Helaba"])
  test("Actual captions " + name, async ({ page }) => {
    await open(page);
    await choose(page, name);
    const r = await proof(page, name + "-Unmittelbar");
    if (name === "SVWL" && test.info().project.name !== "Desktop") {
      expect(r.heading.map((x) => x.text)).toContain("28 Zweckverbände");
      expect(r.heading.map((x) => x.text)).toContain("15 Städte");
    }
    if (name === "SVBW") {
      const rim = await page.evaluate(() => {
        const p = window.atlasPicture!,
          f = p.frame()!,
          id = f.selection!.id;
        const ids = [
          ...new Set([
            id,
            ...f.open
              .filter((o) => o.own)
              .flatMap((o) => [o.line.source, o.line.target]),
          ]),
        ];
        const positions = ids.map((id) => ({ id, at: p.look(id)! }));
        const bad = positions.filter(
          ({ at }) =>
            at.x < 12 ||
            at.y < 12 ||
            at.x > f.screen.width - 12 ||
            at.y > f.screen.height - f.screen.foot - 12,
        );
        const exact = positions.filter(({ id, at }) => {
          const h = p.hit(at),
            ref = p.referenceHit(at);
          return (
            !h ||
            !("institution" in h) ||
            h.institution !== id ||
            !ref ||
            !("institution" in ref) ||
            ref.institution !== id
          );
        });
        return {
          screen: f.screen,
          count: ids.length,
          bad,
          exact,
          range: {
            top: Math.min(...positions.map((x) => x.at.y)),
            bottom: Math.max(...positions.map((x) => x.at.y)),
          },
        };
      });
      console.log(
        "ATLAS_TEMPO_RIM " +
          JSON.stringify({ project: test.info().project.name, ...rim }),
      );
      expect(rim.count).toBe(514);
      expect(rim.bad).toEqual([]);
      expect(rim.exact).toEqual([]);
      expect(r.heading.map((x) => x.text)).toContain("9 Gesellschaften");
      const actual = await page.evaluate(() =>
        ["zv-sparkasse-pforzheim-calw", "zv-sparkasse-ulm"].map((id) => ({
          id,
          at: window.atlasPicture!.look(id),
        })),
      );
      expect(actual.every((x) => !!x.at?.name)).toBe(true);
      console.log(
        "ATLAS_TEMPO_PURPOSE " +
          JSON.stringify({ project: test.info().project.name, actual }),
      );
    }
    await page.screenshot({
      path: test.info().outputPath(name + "-opening.png"),
    });
    if (await sightButton(page).count()) {
      for (const mode of ["Einfluss", "Vermögen"] as const) {
        await show(page, mode);
        await proof(page, name + "-" + mode);
        await page.screenshot({
          path: test.info().outputPath(name + "-" + mode + ".png"),
        });
      }
    }
  });
test("Actual mobile caption rotate and restore, also physical return", async ({
  page,
}) => {
  await open(page);
  await choose(page, "SVWL");
  const opening = await proof(page, "SVWL-opening");
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: size.height, height: size.width });
  await settled(page);
  await proof(page, "SVWL-rotate");
  await page.setViewportSize(size);
  await settled(page);
  const returned = await proof(page, "SVWL-rotate-return");
  expect(returned.heading.map((x) => x.text)).toEqual(
    opening.heading.map((x) => x.text),
  );
  await choose(page, "SVBW");
  await proof(page, "SVBW-rotate-before");
  await page.setViewportSize({ width: size.height, height: size.width });
  await settled(page);
  await proof(page, "SVBW-rotate");
  await page.setViewportSize(size);
  await settled(page);
  await proof(page, "SVBW-rotate-return");
  await choose(page, "SVN");
  await back(page).click();
  await proof(page, "SVBW-after-back");
});
