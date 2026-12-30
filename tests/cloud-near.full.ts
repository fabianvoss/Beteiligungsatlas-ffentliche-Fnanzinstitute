import { test, expect, type Page } from "@playwright/test";
import { observedUrl } from "./observed-url.ts";
import {
  back,
  choose,
  fingers,
  net,
  openWay,
  settled,
  show,
} from "./controls.ts";
import { atlas } from "../src/model.ts";
import { recordedLines } from "../src/surroundings.ts";
import type {} from "./picture-observer.ts";
type NearWitness = {
  stars: { x: number; y: number; radius: number; alpha: number }[];
  headings: { text: string; x: number; y: number; alpha: number }[];
  lines: {
    from: { x: number; y: number };
    to: { x: number; y: number };
    alpha: number;
  }[];
};
declare global {
  interface Window {
    nearWitness?: () => NearWitness;
  }
}
/** Witness native canvas commands for the actual app, not transparent buttons. */
async function witness(page: Page) {
  await page.addInitScript(() => {
    const p = CanvasRenderingContext2D.prototype;
    const methods = {
      clear: p.clearRect,
      draw: p.drawImage,
      fill: p.fillText,
      begin: p.beginPath,
      move: p.moveTo,
      line: p.lineTo,
      stroke: p.stroke,
    };
    const frames: NearWitness = { stars: [], headings: [], lines: [] };
    const paths = new WeakMap<
      CanvasRenderingContext2D,
      { x: number; y: number }[]
    >();
    const canvas = (ctx: CanvasRenderingContext2D, layer: "first" | "last") =>
      ctx.canvas ===
      document.querySelector(".viewport canvas:" + layer + "-of-type");
    p.clearRect = function (...args) {
      Reflect.apply(methods.clear, this, args);
      if (canvas(this, "last")) {
        frames.stars = [];
        frames.headings = [];
      } else if (canvas(this, "first")) frames.lines = [];
    };
    p.drawImage = function (
      this: CanvasRenderingContext2D,
      ...args: unknown[]
    ) {
      Reflect.apply(methods.draw, this, args);
      if (canvas(this, "last") && args.length === 5 && this.globalAlpha > 0) {
        const [, x, y, w, h] = args as number[];
        frames.stars.push({
          x: x + w / 2,
          y: y + h / 2,
          radius: Math.min(w, h) / 2,
          alpha: this.globalAlpha,
        });
      }
    } as typeof p.drawImage;
    p.fillText = function (...args) {
      Reflect.apply(methods.fill, this, args);
      if (canvas(this, "last") && this.globalAlpha > 0) {
        const [text, x, y] = args;
        frames.headings.push({ text, x, y, alpha: this.globalAlpha });
      }
    };
    p.beginPath = function () {
      Reflect.apply(methods.begin, this, []);
      if (canvas(this, "first")) paths.set(this, []);
    };
    p.moveTo = function (x, y) {
      Reflect.apply(methods.move, this, [x, y]);
      if (canvas(this, "first")) paths.get(this)?.push({ x, y });
    };
    p.lineTo = function (x, y) {
      Reflect.apply(methods.line, this, [x, y]);
      if (canvas(this, "first")) paths.get(this)?.push({ x, y });
    };
    p.stroke = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
      Reflect.apply(methods.stroke, this, args);
      const points = paths.get(this);
      if (
        canvas(this, "first") &&
        args.length === 0 &&
        points?.length === 2 &&
        this.globalAlpha > 0
      )
        frames.lines.push({
          from: points[0],
          to: points[1],
          alpha: this.globalAlpha,
        });
    } as typeof p.stroke;
    window.nearWitness = () => frames;
  });
}
async function start(page: Page) {
  await page.setViewportSize(
    test.info().project.name === "Desktop"
      ? { width: 1264, height: 585 }
      : { width: 393, height: 663 },
  );
  await witness(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(await observedUrl());
  await page.evaluate(() => document.fonts.ready);
}
const ownLines = (id: string) =>
  recordedLines(atlas.graph).filter((l) => l.source === id || l.target === id);
const headings = (page: Page) =>
  page.evaluate(() => window.nearWitness!().headings.map((h) => h.text));

const own = ownLines("svbw");
const ownIds = [
  ...new Set(["svbw", ...own.flatMap((l) => [l.source, l.target])]),
];

test("Sternwolken alle einzelnen Öffnungsstriche und Sternziele, nur echte robuste Linienziele", async ({
  page,
}) => {
  await start(page);
  await choose(page, "SVBW");
  const proof = await page.evaluate(
    ({ ownIds, lineIds }) => {
      const observer = window.atlasPicture!,
        frame = observer.frame()!,
        scene = observer.scene()!,
        paint = window.nearWitness!();
      const distance = (
        a: { x: number; y: number },
        b: { x: number; y: number },
      ) => Math.hypot(a.x - b.x, a.y - b.y);
      const bad = ownIds.filter((id) => {
        const p = observer.look(id),
          h = p && observer.hit(p);
        return (
          !p ||
          p.x < 0 ||
          p.x > frame.screen.width ||
          p.y < 0 ||
          p.y > frame.screen.height - frame.screen.foot ||
          !h ||
          !("institution" in h) ||
          h.institution !== id ||
          !paint.stars.some((s) => distance(p, s) < 0.2)
        );
      });
      const actual = frame.open.filter((o) => o.own);
      const strokes = actual
        .filter((o) =>
          paint.lines.some(
            (l) => distance(l.from, o.from) < 0.2 && distance(l.to, o.to) < 0.2,
          ),
        )
        .map((o) => o.line.id);
      const missing = lineIds.filter((id) => !strokes.includes(id));
      const where = document
        .querySelector(".viewport")!
        .getBoundingClientRect();
      const scale = where.width / frame.screen.width;
      const targets = scene.lines
        .filter((l) => l.own)
        .map((l) => {
          const el = [
            ...document.querySelectorAll<HTMLButtonElement>(
              ".viewport button.quote:not(.beyond)",
            ),
          ].find((b) => b.getAttribute("aria-label") === l.line.name);
          if (!el) return { id: l.line.id, robust: false, along: false };
          const b = el.getBoundingClientRect(),
            x = Math.round(b.x + b.width / 2),
            y = Math.round(b.y + b.height / 2);
          const exact = (px: number, py: number) => {
            const h = observer.hit({
              x: (px - where.x) / scale,
              y: (py - where.y) / scale,
            });
            return !!h && "line" in h && h.line.id === l.line.id;
          };
          let robust = true,
            along = l.figure;
          for (let dx = -1; dx <= 1; dx++)
            for (let dy = -1; dy <= 1; dy++) robust &&= exact(x + dx, y + dy);
          if (!l.figure) {
            along = true;
            const dx = l.to.x - l.from.x,
              dy = l.to.y - l.from.y,
              d = Math.hypot(dx, dy);
            for (let i = -7; i <= 7; i++)
              along &&= exact(
                Math.round(x + (dx / d) * i),
                Math.round(y + (dy / d) * i),
              );
          }
          return { id: l.line.id, robust, along, marker: l.marker };
        });
      return {
        bad,
        missing,
        actual: actual.length,
        strokes: strokes.length,
        targets,
        quotes: document.querySelectorAll(".viewport button.quote:not(.beyond)")
          .length,
        starCount: paint.stars.filter((s) => s.radius === 3).length,
      };
    },
    { ownIds, lineIds: own.map((l) => l.id) },
  );
  console.log(
    "ATLAS_NEAR_OPEN " +
      JSON.stringify({ project: test.info().project.name, ...proof }),
  );
  expect(ownIds).toHaveLength(514);
  expect(proof.bad).toEqual([]);
  expect(proof.actual).toBe(513);
  expect(proof.strokes).toBe(513);
  expect(proof.missing).toEqual([]);
  expect(proof.starCount).toBeGreaterThan(100);
  expect(proof.quotes).toBe(proof.targets.length);
  expect(proof.targets.length).toBeLessThan(513);
  expect(proof.targets.filter((t) => !t.robust || !t.along)).toEqual([]);
  await page.screenshot({
    path: test.info().outputPath("svbw-near-opening.png"),
  });
});

const representatives = [
  ["gemeinde-weisweil", "gemeinde-ittlingen"],
  ["kreissparkasse-esslingen-nuertingen", "stadt-radolfzell-am-bodensee"],
  ["zv-sparkasse-pforzheim-calw", "zv-sparkasse-ulm"],
  ["stadt-mannheim", "lbbw"],
];
for (const group of representatives)
  test("Sternwolken echte Nah-Tipps: " + group.join(", "), async ({ page }) => {
    await start(page);
    await choose(page, "SVBW");
    for (const id of group) {
      const relation = own.find((l) => l.source === id || l.target === id)!;
      expect(relation).toBeTruthy();
      await page.evaluate((id) => {
        const observer = window.atlasPicture!,
          p = observer.look(id)!,
          f = observer.frame()!;
        observer.move(1e6, p, {
          x: f.screen.width / 2,
          y: (f.screen.height - f.screen.foot) / 2,
        });
      }, id);
      await settled(page);
      const quote = net(page).getByRole("button", {
        name: relation.name,
        exact: true,
      });
      await expect(quote).toHaveCount(1);
      const where = (await net(page).boundingBox())!,
        box = (await quote.boundingBox())!;
      const x = Math.round(box.x + box.width / 2),
        y = Math.round(box.y + box.height / 2);
      const proof = await page.evaluate(
        ({ id, relationId, x, y, where }) => {
          const observer = window.atlasPicture!,
            f = observer.frame()!,
            scene = observer.scene()!,
            target = scene.lines.find((l) => l.line.id === relationId)!;
          const scale = where.width / f.screen.width;
          const exact = (px: number, py: number) => {
            const h = observer.hit({
              x: (px - where.x) / scale,
              y: (py - where.y) / scale,
            });
            return !!h && "line" in h && h.line.id === relationId;
          };
          let robust = true,
            along = target.figure;
          for (let dx = -1; dx <= 1; dx++)
            for (let dy = -1; dy <= 1; dy++) robust &&= exact(x + dx, y + dy);
          if (!target.figure) {
            along = true;
            const dx = target.to.x - target.from.x,
              dy = target.to.y - target.from.y,
              d = Math.hypot(dx, dy);
            for (let i = -7; i <= 7; i++)
              along &&= exact(
                Math.round(x + (dx / d) * i),
                Math.round(y + (dy / d) * i),
              );
          }
          const at = observer.look(id),
            hit = at && observer.hit(at);
          const marker = target.marker;
          const markerPaint =
            !marker ||
            window.nearWitness!().headings.some(
              (h) =>
                h.text === marker &&
                Math.hypot(
                  h.x - (target.box.left + target.box.right) / 2,
                  h.y - (target.box.top + target.box.bottom) / 2,
                ) < 0.3,
            );
          return {
            id,
            relationId,
            robust,
            along,
            marker,
            markerPaint,
            centerHit: !!hit && "institution" in hit && hit.institution === id,
            name: !!at?.name,
            box: target.box,
            zoom: observer.zoom(),
          };
        },
        { id, relationId: relation.id, x, y, where },
      );
      console.log(
        "ATLAS_NEAR_TAP " +
          JSON.stringify({ project: test.info().project.name, ...proof }),
      );
      expect(proof.name).toBeTruthy();
      expect(proof.centerHit).toBeTruthy();
      expect(proof.robust).toBeTruthy();
      expect(proof.along).toBeTruthy();
      expect(proof.markerPaint).toBeTruthy();
      if (test.info().project.name === "Desktop") await page.mouse.click(x, y);
      else await page.touchscreen.tap(x, y);
      const dialog = page.getByRole("dialog");
      await expect(dialog).toContainText(relation.kind);
      await expect(dialog).toContainText(
        atlas.graph.institutions.find((i) => i.id === id)!.short,
      );
      await dialog.getByRole("button", { name: "Schließen" }).click();
      await page.evaluate(() => window.atlasPicture!.opening());
      await settled(page);
    }
  });
