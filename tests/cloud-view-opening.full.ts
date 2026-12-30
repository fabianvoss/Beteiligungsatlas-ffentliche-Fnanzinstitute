// Actual native regression for the untouched calculated-view opening camera.
// Every VBG assets center must be immediately visible, exact and selectable.
import { test, expect } from "@playwright/test";
import { observedUrl } from "./observed-url.ts";
import { choose, show, settled } from "./controls.ts";
import { atlas } from "../src/model.ts";
import { calculatedLines } from "../src/surroundings.ts";
import { sightNets } from "../src/holdings.tsx";
import type {} from "./picture-observer.ts";
const wanted = [
  "vkb-pensionskasse",
  "sparkassen-pensionskasse",
  "sv-sachsen-leben",
  "sv-pojistovna",
];
const own = calculatedLines(sightNets("vbg", [])!.assets.net).filter(
  (l) => l.source === "vbg" || l.target === "vbg",
);
test("Actual rotated VBG opening after two view switches, exact centers", async ({
  page,
}) => {
  await page.setViewportSize({ width: 585, height: 1264 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(await observedUrl());
  await page.evaluate(() => document.fonts.ready);
  await choose(page, "VBG");
  const inspect = async (phase: string) => {
    const record = await page.evaluate(
      ({ own, wanted }) => {
        const p = window.atlasPicture!,
          f = p.frame()!,
          s = p.scene()!,
          net = document.querySelector<HTMLElement>(".viewport")!,
          rect = net.getBoundingClientRect();
        const bounds = (
          box: { left: number; right: number; top: number; bottom: number },
          a: { x: number; y: number },
        ) =>
          a.x >= box.left &&
          a.x <= box.right &&
          a.y >= box.top &&
          a.y <= box.bottom;
        const brief = (r: ReturnType<typeof p.hit>) =>
          r &&
          ("institution" in r
            ? { institution: r.institution }
            : { line: r.line.id });
        const ids = [
          ...new Set(["vbg", ...own.flatMap((l) => [l.source, l.target])]),
        ];
        const details = ids.map((id) => {
          const a = p.look(id),
            item = f.items.find((i) => i.id === id),
            at = f.selection?.clouds?.at.get(id),
            open = f.selection?.clouds?.opens.get(id);
          const inbounds =
            !!a &&
            a.x >= 0 &&
            a.x <= f.screen.width &&
            a.y >= 0 &&
            a.y <= f.screen.height - f.screen.foot;
          const h = a && brief(p.hit(a)),
            r = a && brief(p.referenceHit(a));
          const bad =
            !inbounds ||
            !h ||
            !("institution" in h) ||
            h.institution !== id ||
            !r ||
            !("institution" in r) ||
            r.institution !== id;
          return {
            id,
            a,
            item,
            at,
            open,
            inbounds,
            h,
            r,
            bad,
            hitFigure:
              a &&
              f.figures
                .filter((g) => bounds(g, a))
                .map((g) => ({ id: g.line.id, box: g, text: g.text })),
            hitLabel:
              a &&
              [...f.labels]
                .filter(([i, b]) => bounds(b, a))
                .map(([i, b]) => ({ id: i.id, box: b })),
            nearest:
              a &&
              f.items
                .map((i) => ({
                  id: i.id,
                  alpha: i.alpha,
                  d: Math.hypot(i.x - a.x, i.y - a.y),
                }))
                .filter((i) => i.d < 30)
                .sort((a, b) => a.d - b.d)
                .slice(0, 6),
          };
        });
        return {
          camera: f.camera,
          morph: f.morph,
          opens: f.selection?.opens,
          k0: f.selection?.k0,
          skyFocus: f.sky.places.get("vbg"),
          screen: f.screen,
          rect: {
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: rect.height,
          },
          viewport: { width: innerWidth, height: innerHeight },
          focus: f.selection?.id,
          cloud: !!f.selection?.clouds,
          center: p.look("vbg"),
          middle: f.selection?.clouds?.middle,
          zoom: p.zoom(),
          bad: details.filter((x) => x.bad).map((x) => x.id),
          details: details.filter((x) => x.bad || wanted.includes(x.id)),
          headings: f.headings,
          sceneLines: s.lines.length,
        };
      },
      { own, wanted },
    );
    console.log(
      "ATLAS_ROTATED_VBG_CENTER " + JSON.stringify({ phase, ...record }),
    );
    return record;
  };
  const first = await inspect("actual direct opening");
  await show(page, "Einfluss");
  const intermediate = await inspect("actual influence intermediate");
  expect(first.cloud).toBe(false);
  expect(intermediate.cloud).toBe(false);
  expect(intermediate.center!.y).toBeCloseTo(first.center!.y, 8);
  await show(page, "Vermögen");
  const initial = await inspect("actual rotated fresh");
  await page.screenshot({
    path: test.info().outputPath("rotated-vbg-opening.png"),
  });
  expect(initial.screen).toEqual({
    width: 585,
    height: 1146,
    foot: 28,
    narrow: true,
  });
  expect(initial.bad).toEqual([]);
  expect(initial.cloud).toBe(true);
  expect(initial.center!.y).toBeCloseTo(
    (initial.screen.height - initial.screen.foot) / 2 - initial.middle!.y,
    8,
  );
  await page.setViewportSize({ width: 1264, height: 585 });
  await settled(page);
  const primary = await inspect("actual primary resized");
  expect(primary.bad).toEqual([]);
  await page.setViewportSize({ width: 585, height: 1264 });
  await settled(page);
  const restored = await inspect("actual rotated restored");
  expect(restored.bad).toEqual([]);
  expect(restored.center!.y).toBeCloseTo(initial.center!.y, 8);
  await show(page, "Unmittelbar");
  const direct = await inspect("actual direct return");
  expect(direct.cloud).toBe(false);
  await show(page, "Einfluss");
  const influence = await inspect("actual influence return");
  expect(influence.center!.y).toBeCloseTo(direct.center!.y, 8);
  await show(page, "Vermögen");
  const returned = await inspect("actual assets return");
  expect(returned.bad).toEqual([]);
  expect(returned.center!.y).toBeCloseTo(initial.center!.y, 8);
});

test("A real small pan or near zoom must not inherit another untouched opening", async ({
  page,
}) => {
  await page.setViewportSize({ width: 585, height: 1264 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const prepare = async () => {
    await page.goto(await observedUrl());
    await page.evaluate(() => document.fonts.ready);
    await choose(page, "VBG");
    await show(page, "Einfluss");
  };
  const camera = () =>
    page.evaluate(() => {
      const p = window.atlasPicture!,
        f = p.frame()!;
      return {
        camera: f.camera,
        point: p.look("vbg"),
        cloud: !!f.selection?.clouds,
        screen: f.screen,
      };
    });
  await prepare();
  const prior = await camera();
  const box = await page.locator(".viewport").boundingBox();
  await page.mouse.move(box!.x + prior.point!.x, box!.y + prior.point!.y);
  await page.mouse.down();
  await page.mouse.move(box!.x + prior.point!.x, box!.y + prior.point!.y + 14, {
    steps: 2,
  });
  await page.mouse.up();
  await settled(page);
  const moved = await camera();
  expect(Math.abs(moved.point!.y - prior.point!.y)).toBeGreaterThan(4);
  await show(page, "Vermögen");
  const after = await camera();
  expect(after.cloud).toBe(true);
  expect(after.camera).toEqual(moved.camera);
  console.log(
    "ATLAS_ROTATED_VBG_ANCHOR " +
      JSON.stringify({ phase: "actual mouse pan", prior, moved, after }),
  );
  await prepare();
  await page.evaluate(() => {
    const p = window.atlasPicture!,
      a = p.look("vbg")!;
    p.move(1.25, a);
    p.hold(false);
  });
  await settled(page);
  const zoomed = await camera();
  await show(page, "Vermögen");
  const stillZoomed = await camera();
  expect(stillZoomed.camera).toEqual(zoomed.camera);
  console.log(
    "ATLAS_ROTATED_VBG_ANCHOR " +
      JSON.stringify({
        phase: "actual Picture near grip",
        zoomed,
        stillZoomed,
      }),
  );
});
