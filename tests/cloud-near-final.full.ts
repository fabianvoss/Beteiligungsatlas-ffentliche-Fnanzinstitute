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
type FinalWitness = {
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
    finalWitness?: () => FinalWitness;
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
    const frames: FinalWitness = { stars: [], headings: [], lines: [] };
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
    window.finalWitness = () => frames;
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
  page.evaluate(() => window.finalWitness!().headings.map((h) => h.text));

const own = ownLines("svbw");
const ownIds = [
  ...new Set(["svbw", ...own.flatMap((l) => [l.source, l.target])]),
];

for (const id of [
  "gemeinde-weisweil",
  "gemeinde-ittlingen",
  "kreissparkasse-esslingen-nuertingen",
  "stadt-radolfzell-am-bodensee",
  "zv-sparkasse-pforzheim-calw",
  "zv-sparkasse-ulm",
  "stadt-mannheim",
  "lbbw",
  "stadt-st-blasien",
  "stadt-schopfheim",
  "stadt-staufen-im-breisgau",
])
  test("Sternwolken tatsächlicher Nah-Griff: " + id, async ({ page }) => {
    await start(page);
    await choose(page, "SVBW");
    const relation = own.find((l) => l.source === id || l.target === id)!;
    const geometry = await page.evaluate((id) => {
      const observer = window.atlasPicture!,
        f = observer.frame()!,
        p = observer.look(id)!,
        q = observer.look("svbw")!;
      const dx = p.x - q.x,
        dy = p.y - q.y,
        d = Math.hypot(dx, dy),
        delta = Math.min(f.screen.width, f.screen.height - f.screen.foot) * 0.2;
      const c = {
        x: f.screen.width / 2,
        y: (f.screen.height - f.screen.foot) / 2,
      };
      const far = { x: c.x + (dx / d) * delta, y: c.y + (dy / d) * delta },
        a = { x: c.x - (dy / d) * delta, y: c.y + (dx / d) * delta },
        b = { x: c.x + (dy / d) * delta, y: c.y - (dx / d) * delta };
      const threshold = f.selection!.clouds!.opens.get(id)!.name * 1.05;
      return {
        p,
        q,
        zoom: observer.zoom()!,
        phases: [
          { phase: "center-max", factor: 1e6, to: c },
          { phase: "farther-ray-max", factor: 1e6, to: far },
          { phase: "side-a-max", factor: 1e6, to: a },
          { phase: "side-b-max", factor: 1e6, to: b },
          { phase: "threshold-ray", factor: threshold, to: far },
          { phase: "threshold-side-a", factor: threshold, to: a },
          { phase: "threshold-side-b", factor: threshold, to: b },
        ],
      };
    }, id);
    let accepted: { x: number; y: number; phase: string } | undefined;
    for (const [index, phase] of geometry.phases.entries()) {
      if (index)
        await page.evaluate(
          async ({ id, geometry }) => {
            const p = window.atlasPicture!;
            p.hold(true);
            p.move(geometry.zoom / p.zoom()!, p.look(id)!, geometry.p);
            await new Promise(requestAnimationFrame);
            await new Promise(requestAnimationFrame);
            const a = p.look(id)!,
              b = p.look("svbw")!;
            if (
              Math.hypot(a.x - geometry.p.x, a.y - geometry.p.y) > 1e-5 ||
              Math.hypot(b.x - geometry.q.x, b.y - geometry.q.y) > 1e-5
            ) {
              p.opening();
              await new Promise(requestAnimationFrame);
              await new Promise(requestAnimationFrame);
            }
          },
          { id, geometry },
        );
      await page.evaluate(
        ({ id, phase }) => {
          const p = window.atlasPicture!;
          p.move(phase.factor, p.look(id)!, phase.to);
          p.hold(false);
        },
        { id, phase },
      );
      await settled(page);
      const quote = net(page).getByRole("button", {
        name: relation.name,
        exact: true,
      });
      const count = await quote.count();
      if (count !== 1) {
        console.log(
          "ATLAS_NEAR_FINAL " +
            JSON.stringify({
              project: test.info().project.name,
              id,
              phase: phase.phase,
              count,
              accepted: false,
            }),
        );
        continue;
      }
      const where = (await net(page).boundingBox())!,
        box = (await quote.boundingBox())!;
      const x = Math.round(box.x + box.width / 2),
        y = Math.round(box.y + box.height / 2);
      const proof = await page.evaluate(
        ({ id, relationId, x, y, where }) => {
          const observer = window.atlasPicture!,
            f = observer.frame()!,
            target = observer
              .scene()!
              .lines.find((l) => l.line.id === relationId)!;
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
            centerHit = at && observer.hit(at);
          const marker = target.marker;
          const markerPaint =
            !marker ||
            window.finalWitness!().headings.some(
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
            symbol: !!observer.scene()!.institutions.find((i) => i.id === id)
              ?.symbol,
            name: !!at?.name,
            audit: observer.markerAudit(),
            centerHit:
              !!centerHit &&
              "institution" in centerHit &&
              centerHit.institution === id,
            box: target.box,
            zoom: observer.zoom(),
          };
        },
        { id, relationId: relation.id, x, y, where },
      );
      const ok =
        (!proof.audit ||
          (!proof.audit.missing.length &&
            !proof.audit.degraded.length &&
            !proof.audit.newlyWholeHidden.length)) &&
        proof.symbol &&
        proof.robust &&
        proof.along &&
        proof.markerPaint &&
        proof.name &&
        proof.centerHit;
      console.log(
        "ATLAS_NEAR_FINAL " +
          JSON.stringify({
            project: test.info().project.name,
            phase: phase.phase,
            accepted: ok,
            ...proof,
          }),
      );
      if (ok) {
        accepted = { x, y, phase: phase.phase };
        break;
      }
    }
    expect(accepted).toBeTruthy();
    if (test.info().project.name === "Desktop")
      await page.mouse.click(accepted!.x, accepted!.y);
    else await page.touchscreen.tap(accepted!.x, accepted!.y);
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText(relation.kind);
    await expect(dialog).toContainText(
      atlas.graph.institutions.find((i) => i.id === id)!.short,
    );
    console.log(
      "ATLAS_NEAR_FINAL_DIALOG " +
        JSON.stringify({
          project: test.info().project.name,
          id,
          phase: accepted!.phase,
        }),
    );
  });
