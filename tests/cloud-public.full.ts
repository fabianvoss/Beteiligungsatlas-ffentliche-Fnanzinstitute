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
type Witness = {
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
    cloudWitness?: () => Witness;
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
    const frames: Witness = { stars: [], headings: [], lines: [] };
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
    window.cloudWitness = () => frames;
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
  page.evaluate(() => window.cloudWitness!().headings.map((h) => h.text));

test("Sternwolken: wirkliche Punkte, Aufschriften und einzelne Linien", async ({
  page,
}) => {
  await start(page);
  await choose(page, "SVBW");
  const lines = ownLines("svbw"),
    ids = [...new Set(["svbw", ...lines.flatMap((l) => [l.source, l.target])])];
  const proof = await page.evaluate(
    ({ ids, lines }) => {
      const observer = window.atlasPicture!,
        paint = window.cloudWitness!();
      const distance = (
        a: { x: number; y: number },
        b: { x: number; y: number },
      ) => Math.hypot(a.x - b.x, a.y - b.y);
      const bad = ids.filter((id) => {
        const at = observer.look(id);
        const hit = at && observer.hit(at);
        return (
          !at ||
          !paint.stars.some((s) => distance(at, s) < 0.2) ||
          !hit ||
          !("institution" in hit) ||
          hit.institution !== id
        );
      });
      const actual = lines.map((l) => {
        const a = observer.look(l.source)!,
          b = observer.look(l.target)!;
        return {
          id: l.id,
          found: paint.lines.some(
            (s) => distance(s.from, a) < 2.6 && distance(s.to, b) < 2.6,
          ),
        };
      });
      return {
        bad,
        actual,
        cloudStars: paint.stars.filter((s) => s.radius === 3).length,
        headings: paint.headings,
        selected: observer.look("svbw")?.name,
        pale: paint.lines.filter((l) => l.alpha > 0 && l.alpha < 0.5).length,
      };
    },
    { ids, lines },
  );
  console.log(
    "ATLAS_CLOUD_OPEN " +
      JSON.stringify({ project: test.info().project.name, proof }),
  );
  expect(ids).toHaveLength(514);
  expect(proof.bad).toEqual([]);
  expect(proof.actual.filter((l) => !l.found)).toEqual([]);
  expect(proof.selected).toBeTruthy();
  expect(proof.cloudStars).toBeGreaterThan(100);
  expect(proof.pale).toBeGreaterThan(100);
  expect(
    proof.headings.some((h) => h.text.includes("Weitere Kommunen")),
  ).toBeTruthy();
  const quotes = await net(page)
    .locator("button.quote:not(.beyond)")
    .evaluateAll((all) =>
      all.map((el) => ({
        name: el.getAttribute("aria-label"),
        box: el.getBoundingClientRect().toJSON(),
      })),
    );
  const where = (await net(page).boundingBox())!;
  const hits = await page.evaluate(
    ({ quotes, where, lines }) =>
      quotes.map((q) => {
        const line = lines.find((l) => l.name === q.name);
        const hit = window.atlasPicture!.hit({
          x: q.box.x + q.box.width / 2 - where.x,
          y: q.box.y + q.box.height / 2 - where.y,
        });
        return { id: line?.id, hit: hit && "line" in hit ? hit.line.id : null };
      }),
    { quotes, where, lines },
  );
  console.log(
    "ATLAS_CLOUD_QUOTE " +
      JSON.stringify({ project: test.info().project.name, hits }),
  );
  expect(quotes).toHaveLength(513);
  expect(hits.filter((h) => !h.id || h.hit !== h.id)).toEqual([]);
  await page.screenshot({ path: test.info().outputPath("svbw.png") });
});

test("Sternwolken: native Geste zum Stern, Name und echter Linientipp", async ({
  page,
}) => {
  await start(page);
  await choose(page, "SVBW");
  const where = (await net(page).boundingBox())!;
  const ids = ownLines("svbw")
    .filter((l) => l.kind === "Mitgliedschaft")
    .map((l) => (l.source === "svbw" ? l.target : l.source));
  const target = await page.evaluate(
    ({ ids, width }) => {
      const observer = window.atlasPicture!,
        paint = window.cloudWitness!();
      return ids
        .map((id) => ({ id, at: observer.look(id) }))
        .filter(
          ({ at }) =>
            at &&
            !at.name &&
            Math.abs(at.x - width / 2) < width / 4 &&
            paint.stars.some(
              (s) => s.radius === 3 && Math.hypot(s.x - at.x, s.y - at.y) < 0.2,
            ),
        )
        .sort(
          (a, b) =>
            Math.abs(a.at!.x - width / 2) - Math.abs(b.at!.x - width / 2),
        )[0];
    },
    { ids, width: where.width },
  );
  expect(target).toBeTruthy();
  const x = where.x + target.at!.x,
    y = where.y + target.at!.y;
  if (test.info().project.name === "Desktop") {
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, -2200);
  } else {
    const touch = await fingers(page, net(page), y);
    const spread = Math.min(100, x - 2, page.viewportSize()!.width - x - 2);
    await touch("touchStart", x - 2, x + 2);
    await touch("touchMove", x - spread, x + spread);
    await touch("touchEnd");
  }
  await settled(page);
  const after = await page.evaluate(
    (id) => ({
      look: window.atlasPicture!.look(id),
      headings: window.cloudWitness!().headings,
      zoom: window.atlasPicture!.zoom(),
    }),
    target.id,
  );
  console.log(
    "ATLAS_CLOUD_NATIVE_GRIP " +
      JSON.stringify({
        project: test.info().project.name,
        id: target.id,
        ...after,
      }),
  );
  expect(after.look?.name).toBeTruthy();
  expect(
    after.headings.some((h) => h.text.includes("Weitere Kommunen")),
  ).toBeFalsy();
  const relation = ownLines("svbw").find(
    (l) => l.source === target.id || l.target === target.id,
  )!;
  const quote = net(page).getByRole("button", {
    name: relation.name,
    exact: true,
  });
  await expect(quote).toHaveCount(1);
  const box = (await quote.boundingBox())!,
    map = (await net(page).boundingBox())!;
  const hit = await page.evaluate(
    ({ box, map }) =>
      window.atlasPicture!.hit({
        x: box.x + box.width / 2 - map.x,
        y: box.y + box.height / 2 - map.y,
      }),
    { box, map },
  );
  expect(hit).toMatchObject({ line: { id: relation.id } });
  if (test.info().project.name === "Desktop")
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  else
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Mitgliedschaft");
  await expect(dialog).toContainText(
    atlas.graph.institutions.find((i) => i.id === target.id)!.short,
  );
});

test("Sternwolken: Ansicht und Weg, zurück zum dichten Netz", async ({
  page,
}) => {
  await start(page);
  await choose(page, "SVB");
  if (test.info().project.name !== "Desktop")
    expect(
      (await headings(page)).some((h) => h.includes("Zweckverbände")),
    ).toBeTruthy();
  await openWay(page, "Vermögen", "SVB", "BGG Bayern");
  expect(
    (await headings(page)).some((h) => h.includes("Zweckverbände")),
  ).toBeFalsy();
  await back(page).click();
  await settled(page);
  await show(page, "Unmittelbar");
  if (test.info().project.name !== "Desktop")
    expect(
      (await headings(page)).some((h) => h.includes("Zweckverbände")),
    ).toBeTruthy();
  await choose(page, "SVN");
  expect(
    (await headings(page)).some((h) =>
      /^\d+ (Zweckverbände|Weitere Kommunen|Sparkassen)/.test(h),
    ),
  ).toBeFalsy();
});
