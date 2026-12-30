import { test, expect, type Page } from "@playwright/test";
import { observedUrl } from "./observed-url.ts";
import { choose, settled } from "./controls.ts";
import { atlas } from "../src/model.ts";
import { recordedLines } from "../src/surroundings.ts";
import type {} from "./picture-observer.ts";

const wanted: string[] = JSON.parse(process.env.ATLAS_WEAK_IDS ?? "[]");
const viewport = JSON.parse(process.env.ATLAS_WEAK_VIEWPORT ?? "null") as { width: number; height: number } | null;
if (!viewport || viewport.width !== 393 || viewport.height !== 684) throw Error("Exact canonical portrait viewport required");
const lines = recordedLines(atlas.graph),
  byId = new Map(lines.map((l) => [l.id, l]));
const institutions = new Map(atlas.graph.institutions.map((i) => [i.id, i]));
if (
  new Set(wanted).size !== wanted.length ||
  wanted.some((id) => !byId.has(id))
)
  throw Error("Exact unique actual displaced IDs required");
test("Actual displaced IDs manifest", () => {
  console.log(
    "ATLAS_WEAK_PARTITION " +
      JSON.stringify({ project: test.info().project.name, ids: wanted, viewport }),
  );
});
for (const id of wanted) {
  const line = byId.get(id)!;
  test("Echtes eigenes Nahziel " + id, async ({ page }) => {
    await page.setViewportSize(
      viewport,
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(await observedUrl());
    await page.evaluate(() => document.fonts.ready);
    const degree = (id: string) =>
      lines.filter((l) => l.source === id || l.target === id).length;
    const ends = [line.source, line.target].sort(
      (a, b) => degree(a) - degree(b),
    );
    const attempts = [];
    let passed = false;
    for (const endpoint of ends) {
      await choose(page, institutions.get(endpoint)!.short);
      const actual = await page.evaluate(
        () => window.atlasPicture!.frame()!.selection?.id,
      );
      if (actual !== endpoint) {
        attempts.push({ endpoint, actual, reason: "search mismatch" });
        continue;
      }
      const other = endpoint === line.source ? line.target : line.source;
      const result = await page.evaluate(
        ({ id, name, endpoint, other }) => {
          const p = window.atlasPicture!,
            f = p.frame()!,
            scene = p.scene()!,
            net = document.querySelector<HTMLElement>(".viewport")!;
          const drawn = scene.lines.find((l) => l.line.id === id);
          const candidates = [
            ...net.querySelectorAll<HTMLButtonElement>(
              "button.quote:not(.beyond)",
            ),
          ].filter((b) => b.getAttribute("aria-label") === name);
          const selected = p.look(endpoint),
            near = p.look(other);
          let robust = false,
            along = false,
            point;
          if (drawn && candidates.length === 1) {
            const box = candidates[0].getBoundingClientRect(),
              where = net.getBoundingClientRect(),
              scale = where.width / f.screen.width;
            const x = Math.round(box.x + box.width / 2),
              y = Math.round(box.y + box.height / 2);
            point = { x, y };
            const exact = (px: number, py: number) => {
              const a = {
                  x: (px - where.x) / scale,
                  y: (py - where.y) / scale,
                },
                h = p.hit(a), r = p.referenceHit(a);
              return (
                a.x >= 0 &&
                a.x <= f.screen.width &&
                a.y >= 0 &&
                a.y <= f.screen.height - f.screen.foot &&
                !!h &&
                "line" in h &&
                h.line.id === id && !!r && "line" in r && r.line.id === id
              );
            };
            robust = true;
            for (let dx = -1; dx <= 1; dx++)
              for (let dy = -1; dy <= 1; dy++) robust &&= exact(x + dx, y + dy);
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
          return {
            phase: "opening",
            viewport: {width: innerWidth, height: innerHeight},
            screen: f.screen,
            endpoint,
            other,
            selected: !!selected,
            near: !!near,
            actual: f.selection?.id,
            own: f.open.some((l) => l.own && l.line.id === id),
            cloud: !!f.selection?.clouds,
            count: candidates.length,
            robust,
            along,
            point,
            zoom: p.zoom(),
          };
        },
        { id, name: line.name, endpoint, other },
      );
      attempts.push(result);
      if (result.own && result.robust && result.along) {
        passed = true;
        break;
      }
      // Actual public grip to the other endpoint, not a surrogate hit.
      for (const factor of [3, 8, 1e6]) {
        await page.evaluate(
          ({ other, factor }) => {
            const p = window.atlasPicture!,
              f = p.frame()!,
              a = p.look(other);
            if (a) {
              p.move(factor, a, {
                x: f.screen.width / 2,
                y: (f.screen.height - f.screen.foot) / 2,
              });
              p.hold(false);
            }
          },
          { other, factor },
        );
        await settled(page);
        const q = await page.evaluate(
          ({ id, name }) => {
            const p = window.atlasPicture!,
              f = p.frame()!,
              scene = p.scene()!,
              net = document.querySelector<HTMLElement>(".viewport")!;
            const drawn = scene.lines.find((l) => l.line.id === id),
              candidates = [
                ...net.querySelectorAll<HTMLButtonElement>(
                  "button.quote:not(.beyond)",
                ),
              ].filter((b) => b.getAttribute("aria-label") === name);
            let robust = false,
              along = false;
            if (drawn && candidates.length === 1) {
              const box = candidates[0].getBoundingClientRect(),
                where = net.getBoundingClientRect(),
                scale = where.width / f.screen.width,
                x = Math.round(box.x + box.width / 2),
                y = Math.round(box.y + box.height / 2);
              const exact = (px: number, py: number) => {
                const a = {
                    x: (px - where.x) / scale,
                    y: (py - where.y) / scale,
                  },
                  h = p.hit(a), r = p.referenceHit(a);
                return (
                  a.x >= 0 &&
                  a.x <= f.screen.width &&
                  a.y >= 0 &&
                  a.y <= f.screen.height - f.screen.foot &&
                  !!h &&
                  "line" in h &&
                  h.line.id === id && !!r && "line" in r && r.line.id === id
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
            return {
              viewport: {width: innerWidth, height: innerHeight},
              screen: f.screen,
              actual: f.selection?.id,
              own: f.open.some((l) => l.own && l.line.id === id),
              count: candidates.length,
              robust,
              along,
              zoom: p.zoom(),
            };
          },
          { id, name: line.name },
        );
        attempts.push({ phase: "near", endpoint, other, factor, ...q });
        if (q.actual === endpoint && q.own && q.robust && q.along) {
          passed = true;
          break;
        }
      }
      if (passed) break;
    }
    console.log(
      "ATLAS_WEAK_ENDPOINT " +
        JSON.stringify({
          project: test.info().project.name,
          id,
          passed,
          attempts,
        }),
    );
    expect(passed).toBe(true);
  });
}
