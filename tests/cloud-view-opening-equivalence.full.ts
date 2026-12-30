import { test, expect, devices } from "@playwright/test";
import { observedUrl } from "./observed-url.ts";
import { choose, show } from "./controls.ts";
import { atlas } from "../src/model.ts";
import { recordedLines, calculatedLines } from "../src/surroundings.ts";
import { sightNets } from "../src/holdings.tsx";
import type { Screen } from "../src/open-sky.ts";
import { createHash } from "node:crypto";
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

type Cell = {
  focus: string;
  view: "direct" | "influence" | "assets";
  screen: Screen;
  viewport: { width: number; height: number };
  total: number;
};
const cells = JSON.parse(process.env.ATLAS_OPENING_CELLS ?? "null") as
  Cell[] | null;
const variant = process.env.ATLAS_OPENING_VARIANT;
if (!cells?.length || !(variant === "baseline" || variant === "candidate"))
  throw Error("Exact measured cell partition and source variant required");
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
for (const cell of cells)
  test(
    "Exact native opening " +
      cell.focus +
      "/" +
      cell.view +
      "/" +
      cell.screen.width +
      "x" +
      cell.screen.height,
    async ({ browser }) => {
      const project = test.info().project.name;
      const mobile = project !== "Desktop",
        options =
          project === "iPhone" ? devices["iPhone 15"] : { hasTouch: mobile };
      const ctx = await browser.newContext({
        ...options,
        locale: "de-DE",
        offline: !process.env.ATLAS_URL,
        viewport: cell.viewport,
        reducedMotion: "reduce",
      });
      try {
        const page = await ctx.newPage();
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
            ctx.canvas ===
              document.querySelector(".viewport canvas:first-of-type");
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
          p.stroke = function (
            this: CanvasRenderingContext2D,
            ...args: unknown[]
          ) {
            Reflect.apply(stroke, this, args);
            if (
              below(this) &&
              args.length === 0 &&
              path.length === 2 &&
              this.globalAlpha > 0
            )
              lines.push({
                from: path[0],
                to: path[1],
                alpha: this.globalAlpha,
              });
          } as typeof p.stroke;
          window.cellOpeningStrokes = () => {
            active = false;
            return lines;
          };
        });

        await page.goto(await observedUrl());
        await page.evaluate(() => document.fonts.ready);
        const own = (
          cell.view === "direct"
            ? recordedLines(atlas.graph)
            : calculatedLines(sightNets(cell.focus, [])![cell.view].net)
        ).filter((l) => l.source === cell.focus || l.target === cell.focus);
        expect(own.length).toBe(cell.total);
        const institution = atlas.graph.institutions.find(
          (i) => i.id === cell.focus,
        )!;
        await choose(page, institution.short);
        if (cell.view !== "direct")
          await show(page, cell.view === "assets" ? "Vermögen" : "Einfluss");
        const actual = await page.evaluate(
          ({ focus, ids, lines }) => {
            const p = window.atlasPicture!,
              f = p.frame()!,
              scene = p.scene()!;
            const brief = (r: ReturnType<typeof p.hit>) =>
              r &&
              ("institution" in r
                ? { institution: r.institution }
                : { line: r.line.id });
            const centers = ids.map((id) => {
              const a = p.look(id),
                h = a && brief(p.hit(a)),
                r = a && brief(p.referenceHit(a));
              const inbounds =
                !!a &&
                a.x >= 0 &&
                a.x <= f.screen.width &&
                a.y >= 0 &&
                a.y <= f.screen.height - f.screen.foot;
              return {
                id,
                a,
                h,
                r,
                inbounds,
                bad:
                  !inbounds ||
                  !h ||
                  !("institution" in h) ||
                  h.institution !== id ||
                  !r ||
                  !("institution" in r) ||
                  r.institution !== id,
              };
            });
            const strokeProof = p.openingVisibility(
              window.cellOpeningStrokes!(),
            )!;
            const hidden = strokeProof.filter(
              (x) => !x.painted || x.visible <= 1e-6,
            );
            const visible = f.open.filter((o) => o.own).map((o) => o.line.id),
              missing = lines.filter((id) => !visible.includes(id));
            const replacer = (_k: string, v: unknown) =>
              v instanceof Map
                ? ["Map", [...v]]
                : v instanceof Set
                  ? ["Set", [...v]]
                  : typeof v === "bigint"
                    ? v + "n"
                    : v;
            return {
              screen: f.screen,
              viewport: { width: innerWidth, height: innerHeight },
              focus: p.look(focus),
              camera: f.camera,
              selected: f.selection?.id,
              cloud: !!f.selection?.clouds,
              count: visible.length,
              strokeCount: strokeProof.length,
              hidden,
              missing,
              bad: centers.filter((x) => x.bad),
              ownOrdered: visible,
              framePayload: JSON.stringify(f, replacer),
              scenePayload: JSON.stringify(scene, replacer),
              statePayload: JSON.stringify(p.openingState(), replacer),
              centersPayload: JSON.stringify(centers, replacer),
              strokesPayload: JSON.stringify(strokeProof, replacer),
            };
          },
          {
            focus: cell.focus,
            ids: [
              ...new Set([
                cell.focus,
                ...own.flatMap((l) => [l.source, l.target]),
              ]),
            ],
            lines: own.map((l) => l.id),
          },
        );
        const {
          framePayload,
          scenePayload,
          statePayload,
          centersPayload,
          strokesPayload,
          ...evidence
        } = actual;
        console.log(
          "ATLAS_OPENING_EQ " +
            JSON.stringify({
              variant,
              project,
              cell,
              ...evidence,
              hashes: {
                frame: hash(framePayload),
                scene: hash(scenePayload),
                state: hash(statePayload),
                centers: hash(centersPayload),
                strokes: hash(strokesPayload),
              },
            }),
        );
        // The baseline run is a diagnostic: retain pre-existing geometry/hit reds
        // without preventing measurement of the other actual cells.
        expect(actual.viewport).toEqual(cell.viewport);
        expect(actual.screen).toEqual(cell.screen);
        expect(actual.selected).toBe(cell.focus);
        expect(actual.cloud).toBe(true);
        expect(actual.count).toBe(cell.total);
        expect(actual.strokeCount).toBe(cell.total);
        expect(actual.missing).toEqual([]);
        if (variant === "candidate") {
          expect(actual.bad).toEqual([]);
          expect(actual.hidden).toEqual([]);
        }
      } finally {
        await ctx.close();
      }
    },
  );
