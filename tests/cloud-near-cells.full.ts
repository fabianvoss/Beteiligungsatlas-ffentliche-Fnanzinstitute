import {
  test,
  expect,
  devices,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import { observedUrl } from "./observed-url.ts";
import { choose, show } from "./controls.ts";
import { atlas } from "../src/model.ts";
import { recordedLines, calculatedLines } from "../src/surroundings.ts";
import { sightNets } from "../src/holdings.tsx";
import type { Screen } from "../src/open-sky.ts";
import type {} from "./picture-observer.ts";
declare global {
  interface Window {
    cellOpeningStrokes?: () => {
      from: { x: number; y: number };
      to: { x: number; y: number };
      alpha: number;
    }[];
  }
}

const cell = JSON.parse(process.env.ATLAS_NEAR_CELL ?? "null") as {
  focus: string;
  view: "direct" | "influence" | "assets";
  screen: Screen;
  viewport: { width: number; height: number };
  total: number;
  part: number;
  from: number;
  until: number;
};
if (
  !cell ||
  !Number.isInteger(cell.from) ||
  !Number.isInteger(cell.until) ||
  cell.from < 0 ||
  cell.until <= cell.from ||
  cell.until > cell.total
)
  throw Error("Exact measured cell and bounded partition required");
const { focus, view, part, from, until } = cell;
const sight = view === "direct" ? undefined : sightNets(focus, [])?.[view];
if (view !== "direct" && !sight)
  throw Error("Unexpected missing actual calculated net");
const own = (
  sight ? calculatedLines(sight.net) : recordedLines(atlas.graph)
).filter((l) => l.source === focus || l.target === focus);
if (own.length !== cell.total)
  throw Error("Actual immutable own line count differs");
const partition = own.slice(from, until);
const institution = atlas.graph.institutions.find((i) => i.id === focus)!;
let ctx: BrowserContext, page: Page;
// One actual native page per partition, independent original 30s test for
// each small batch. Default (not serial skip-on-failure) behavior retains
// later batches if an earlier actual target is red.
test.beforeAll(async ({ browser }) => {
  const project = test.info().project.name;
  const mobile = project !== "Desktop",
    options =
      project === "iPhone" ? devices["iPhone 15"] : { hasTouch: mobile };
  ctx = await browser.newContext({
    ...options,
    locale: "de-DE",
    offline: !process.env.ATLAS_URL,
    viewport: cell.viewport,
    reducedMotion: "reduce",
  });
  page = await ctx.newPage();
  await page.addInitScript(() => {
    const p = CanvasRenderingContext2D.prototype,
      { clearRect, beginPath, moveTo, lineTo, stroke } = p;
    let active = true,
      path: { x: number; y: number }[] = [],
      lines: {
        from: { x: number; y: number };
        to: { x: number; y: number };
        alpha: number;
      }[] = [];
    const below = (ctx: CanvasRenderingContext2D) =>
      active &&
      ctx.canvas === document.querySelector(".viewport canvas:first-of-type");
    p.clearRect = function (...args) {
      Reflect.apply(clearRect, this, args);
      if (below(this)) lines = [];
    };
    p.beginPath = function () {
      Reflect.apply(beginPath, this, []);
      if (below(this)) path = [];
    };
    p.moveTo = function (x, y) {
      Reflect.apply(moveTo, this, [x, y]);
      if (below(this)) path.push({ x, y });
    };
    p.lineTo = function (x, y) {
      Reflect.apply(lineTo, this, [x, y]);
      if (below(this)) path.push({ x, y });
    };
    p.stroke = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
      Reflect.apply(stroke, this, args);
      if (
        below(this) &&
        args.length === 0 &&
        path.length === 2 &&
        this.globalAlpha > 0
      )
        lines.push({ from: path[0], to: path[1], alpha: this.globalAlpha });
    } as typeof p.stroke;
    window.cellOpeningStrokes = () => {
      active = false;
      return lines;
    };
  });

  page.on("console", (m) => {
    if (m.text().startsWith("ATLAS_CELL_NEAR_")) console.log(m.text());
  });
  await page.goto(await observedUrl());
  await page.evaluate(() => document.fonts.ready);
  await choose(page, institution.short);
  if (view !== "direct")
    await show(page, view === "assets" ? "Vermögen" : "Einfluss");
  const opening = await page.evaluate(
    ({ focus, ids, lines }) => {
      const p = window.atlasPicture!,
        f = p.frame()!;
      const bad = ids.filter((id) => {
        const a = p.look(id),
          h = a && p.hit(a),
          r = a && p.referenceHit(a);
        return (
          !a ||
          a.x < 0 ||
          a.x > f.screen.width ||
          a.y < 0 ||
          a.y > f.screen.height - f.screen.foot ||
          !h ||
          !("institution" in h) ||
          h.institution !== id ||
          !r ||
          !("institution" in r) ||
          r.institution !== id
        );
      });
      const strokeProof = p.openingVisibility(window.cellOpeningStrokes!())!;
      const hidden = strokeProof.filter((x) => !x.painted || x.visible <= 1e-6);
      const visible = f.open.filter((o) => o.own).map((o) => o.line.id),
        missing = lines.filter((id) => !visible.includes(id));
      return {
        screen: f.screen,
        strokeCount: strokeProof.length,
        hidden,
        selected: f.selection?.id,
        cloud: !!f.selection?.clouds,
        bad,
        missing,
        count: visible.length,
        focus: p.look(focus),
        zoom: p.zoom(),
      };
    },
    {
      focus,
      ids: [...new Set([focus, ...own.flatMap((l) => [l.source, l.target])])],
      lines: own.map((l) => l.id),
    },
  );
  console.log(
    "ATLAS_CELL_NEAR_PARTITION " +
      JSON.stringify({
        project,
        cell,
        part,
        from,
        until,
        ids: partition.map((l) => l.id),
        opening,
      }),
  );
  expect(opening.selected).toBe(focus);
  expect(opening.cloud).toBe(true);
  expect(opening.screen).toEqual(cell.screen);
  expect(opening.bad).toEqual([]);
  expect(opening.missing).toEqual([]);
  expect(opening.count).toBe(cell.total);
  expect(opening.strokeCount).toBe(cell.total);
  expect(opening.hidden).toEqual([]);
  if (part === 0)
    await page.screenshot({ path: test.info().outputPath("opening.png") });
});
test.afterAll(async () => {
  await ctx?.close();
});

const size = 6;
for (let start = 0; start < partition.length; start += size) {
  const batch = partition.slice(start, start + size).map((l) => ({
    id: l.id,
    other: l.source === focus ? l.target : l.source,
    name: l.name,
  }));
  test(
    "Alle echten Nahziele " +
      focus +
      " " +
      view +
      " " +
      (from + start) +
      "–" +
      (from + start + batch.length - 1),
    async () => {
      const results = await page.evaluate(
        async ({ batch, project, part, focusId, cell }) => {
          const observer = window.atlasPicture!,
            net = document.querySelector<HTMLElement>(".viewport")!;
          const raf = () => new Promise(requestAnimationFrame);
          const rest = async () => {
            for (let still = 0; still < 3; still++) {
              await raf();
              if (net.getAttribute("aria-busy") === "true") still = -1;
            }
          };
          const openingFrame = observer.frame()!,
            screen = openingFrame.screen,
            openingZoom = observer.zoom()!,
            focus = observer.look(focusId)!;
          const results = [];
          for (const target of batch) {
            const opening = observer.look(target.other)!;
            const dx = opening.x - focus.x,
              dy = opening.y - focus.y,
              d = Math.hypot(dx, dy),
              delta = Math.min(screen.width, screen.height - screen.foot) * 0.2;
            const c = {
              x: screen.width / 2,
              y: (screen.height - screen.foot) / 2,
            };
            const far = {
                x: c.x + (dx / d) * delta,
                y: c.y + (dy / d) * delta,
              },
              a = { x: c.x - (dy / d) * delta, y: c.y + (dx / d) * delta },
              b = { x: c.x + (dy / d) * delta, y: c.y - (dx / d) * delta };
            const threshold = observer
              .frame()!
              .selection!.clouds!.opens.get(target.other)!.name;
            const phases = [
              { phase: "max-center", factor: 1e6, to: c },
              {
                phase: "threshold-center",
                factor: Math.max(1.05, threshold * 1.05),
                to: c,
              },
              {
                phase: "threshold-close",
                factor: Math.max(1.1, threshold * 1.6),
                to: c,
              },
              { phase: "farther-ray-max", factor: 1e6, to: far },
              { phase: "side-a-max", factor: 1e6, to: a },
              { phase: "side-b-max", factor: 1e6, to: b },
              {
                phase: "threshold-ray",
                factor: Math.max(1.05, threshold * 1.05),
                to: far,
              },
              {
                phase: "threshold-side-a",
                factor: Math.max(1.05, threshold * 1.05),
                to: a,
              },
              {
                phase: "threshold-side-b",
                factor: Math.max(1.05, threshold * 1.05),
                to: b,
              },
            ];
            const reset = async () => {
              const at = observer.look(target.other)!;
              observer.hold(true);
              observer.move(openingZoom / observer.zoom()!, at, opening);
              await raf();
              await raf();
              const q = observer.look(target.other)!,
                f = observer.look(focusId)!;
              const exact =
                Math.hypot(q.x - opening.x, q.y - opening.y) < 1e-5 &&
                Math.hypot(f.x - focus.x, f.y - focus.y) < 1e-5 &&
                Math.abs(observer.zoom()! / openingZoom - 1) < 1e-9;
              if (!exact) {
                observer.opening();
                await raf();
                await raf();
              }
              return exact;
            };
            const attempts = [];
            let passed = false,
              restored = 0,
              resets = 0;
            for (const phase of phases) {
              observer.move(
                phase.factor,
                observer.look(target.other)!,
                phase.to,
              );
              observer.hold(false);
              await rest();
              const f = observer.frame()!,
                scene = observer.scene()!,
                drawn = scene.lines.find((l) => l.line.id === target.id);
              const candidates = [
                ...net.querySelectorAll<HTMLButtonElement>(
                  "button.quote:not(.beyond)",
                ),
              ].filter((b) => b.getAttribute("aria-label") === target.name);
              const at = observer.look(target.other),
                found = at && observer.hit(at),
                reference = at && observer.referenceHit(at),
                symbol = scene.institutions.find(
                  (i) => i.id === target.other,
                )?.symbol;
              const centerHit =
                !!at &&
                !!found &&
                "institution" in found &&
                found.institution === target.other &&
                !!reference &&
                "institution" in reference &&
                reference.institution === target.other &&
                at.x >= 0 &&
                at.x <= f.screen.width &&
                at.y >= 0 &&
                at.y <= f.screen.height - f.screen.foot;
              let robust = false,
                along = false;
              if (drawn && candidates.length === 1) {
                const box = candidates[0].getBoundingClientRect(),
                  where = net.getBoundingClientRect(),
                  scale = where.width / f.screen.width;
                const x = Math.round(box.x + box.width / 2),
                  y = Math.round(box.y + box.height / 2);
                const exact = (px: number, py: number) => {
                  const a = {
                      x: (px - where.x) / scale,
                      y: (py - where.y) / scale,
                    },
                    h = observer.hit(a),
                    ref = observer.referenceHit(a);
                  return (
                    a.x >= 0 &&
                    a.x <= f.screen.width &&
                    a.y >= 0 &&
                    a.y <= f.screen.height - f.screen.foot &&
                    !!h &&
                    "line" in h &&
                    h.line.id === target.id &&
                    !!ref &&
                    "line" in ref &&
                    ref.line.id === target.id
                  );
                };
                robust = true;
                for (let dx = -1; dx <= 1; dx++)
                  for (let dy = -1; dy <= 1; dy++)
                    robust &&= exact(x + dx, y + dy);
                along = drawn.figure;
                if (!along) {
                  along = true;
                  const dx = drawn.to.x - drawn.from.x,
                    dy = drawn.to.y - drawn.from.y,
                    d = Math.hypot(dx, dy);
                  for (let n = -7; n <= 7; n++)
                    along &&= exact(
                      Math.round(x + (dx / d) * n),
                      Math.round(y + (dy / d) * n),
                    );
                }
              }
              const audit = drawn?.marker ? observer.markerAudit() : undefined;
              const goodAudit =
                !audit ||
                (!audit.missing.length &&
                  !audit.degraded.length &&
                  !audit.newlyWholeHidden.length);
              const result = {
                phase: phase.phase,
                symbol: !!symbol,
                name: !!at?.name,
                centerHit,
                robust,
                along,
                count: candidates.length,
                marker: drawn?.marker,
                figure: drawn?.figure,
                audit,
                zoom: observer.zoom(),
              };
              attempts.push(result);
              passed =
                !!symbol &&
                !!at?.name &&
                centerHit &&
                robust &&
                along &&
                goodAudit;
              const exactReset = await reset();
              if (exactReset) restored++;
              else resets++;
              if (passed) break;
            }
            const result = {
              id: target.id,
              other: target.other,
              passed,
              restored,
              resets,
              attempts,
            };
            results.push(result);
            console.log(
              "ATLAS_CELL_NEAR_SINGLE " +
                JSON.stringify({ project, cell, part, ...result }),
            );
          }
          observer.hold(false);
          await rest();
          return results;
        },
        {
          batch,
          project: test.info().project.name,
          part,
          focusId: focus,
          cell,
        },
      );
      console.log(
        "ATLAS_CELL_NEAR_BATCH " +
          JSON.stringify({
            project: test.info().project.name,
            cell,
            part,
            count: results.length,
            passed: results.filter((x) => x.passed).length,
            missing: results.filter((x) => !x.passed).map((x) => x.id),
          }),
      );
      expect(results).toHaveLength(batch.length);
      expect(results.filter((x) => !x.passed)).toEqual([]);
    },
  );
}
