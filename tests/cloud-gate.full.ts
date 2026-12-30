import { test, expect, type Page } from "@playwright/test";
import { observedUrl } from "./observed-url.ts";
import { choose, settled, back } from "./controls.ts";
import { hintHeight } from "../src/frame.ts";
import { atlas } from "../src/model.ts";
import { recordedLines } from "../src/surroundings.ts";
import type {} from "./picture-observer.ts";

declare global {
  interface Window {
    gateTexts?: () => { text: string; x: number; y: number; alpha: number }[];
  }
}
async function start(page: Page) {
  await page.setViewportSize(
    test.info().project.name === "Desktop"
      ? { width: 1264, height: 585 }
      : { width: 393, height: 663 },
  );
  await page.addInitScript(() => {
    const p = CanvasRenderingContext2D.prototype;
    const { clearRect, fillText } = p;
    const texts: ReturnType<NonNullable<Window["gateTexts"]>> = [];
    const top = (ctx: CanvasRenderingContext2D) =>
      ctx.canvas === document.querySelector(".viewport canvas:last-of-type");
    p.clearRect = function (...args) {
      Reflect.apply(clearRect, this, args);
      if (top(this)) texts.length = 0;
    };
    p.fillText = function (...args) {
      Reflect.apply(fillText, this, args);
      if (top(this) && this.globalAlpha > 0)
        texts.push({
          text: args[0],
          x: args[1],
          y: args[2],
          alpha: this.globalAlpha,
        });
    };
    window.gateTexts = () => texts;
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(await observedUrl());
  await page.evaluate(() => document.fonts.ready);
}
const ownIds = (id: string) => [
  ...new Set([
    id,
    ...recordedLines(atlas.graph)
      .filter((l) => l.source === id || l.target === id)
      .flatMap((l) => [l.source, l.target]),
  ]),
];
async function proof(page: Page, focus: string, names: readonly string[]) {
  await settled(page);
  const ids = ownIds(focus);
  return page.evaluate(
    ({ ids, names }) => {
      const p = window.atlasPicture!,
        texts = window.gateTexts!();
      const missing = ids.filter((id) => {
        const at = p.look(id),
          hit = at && p.hit(at);
        return !at || !hit || !("institution" in hit) || hit.institution !== id;
      });
      const screen = p.screen()!;
      const outside = ids.flatMap((id) => {
        const at = p.look(id);
        return at &&
          at.x >= 0 &&
          at.x <= screen.width &&
          at.y >= 0 &&
          at.y <= screen.height - screen.foot
          ? []
          : [{ id, at }];
      });
      const wanted = names.map((id) => ({ id, at: p.look(id) }));
      return { count: ids.length, missing, outside, wanted, texts, screen };
    },
    { ids, names },
  );
}
test("SVBW beide kleinen Zweckverbände werden tatsächlich namentlich geöffnet", async ({
  page,
}) => {
  await start(page);
  await choose(page, "SVBW");
  const result = await proof(page, "svbw", [
    "svbw",
    "zv-sparkasse-pforzheim-calw",
    "zv-sparkasse-ulm",
  ]);
  console.log(
    "ATLAS_GATE_SVBW " +
      JSON.stringify({ project: test.info().project.name, ...result }),
  );
  expect(result.count).toBe(514);
  expect(result.missing).toEqual([]);
  expect(result.outside).toEqual([]);
  expect(result.wanted.filter((x) => !x.at?.name)).toEqual([]);
  expect(
    result.texts.some((x) => x.text.includes("Zweckverband")),
  ).toBeTruthy();
  await page.screenshot({ path: test.info().outputPath("svbw-purpose.png") });
});
test("SVWL: wirkliche Wolken-Aufschriften und Namen mit Platz über dem Hinweis", async ({
  page,
}) => {
  await start(page);
  await choose(page, "SVWL");
  const mobile = test.info().project.name !== "Desktop";
  const result = await proof(
    page,
    "svwl",
    mobile
      ? [
          "svwl",
          "lbs-nordwest",
          "sparkasse-muensterland-ost",
          "sparkasse-paderborn-detmold-hoexter",
          "sparkasse-dortmund",
          "sparkasse-westmuensterland",
          "provinzial-holding",
        ]
      : ["svwl"],
  );
  console.log(
    "ATLAS_GATE_SVWL " +
      JSON.stringify({ project: test.info().project.name, ...result }),
  );
  expect(result.count).toBe(93);
  expect(result.missing).toEqual([]);
  expect(result.outside).toEqual([]);
  expect(result.wanted.filter((x) => !x.at?.name)).toEqual([]);
  if (mobile) {
    expect(
      result.texts.some((x) => x.text === "28 Zweckverbände"),
    ).toBeTruthy();
    expect(result.texts.some((x) => x.text === "15 Städte")).toBeTruthy();
    expect(
      result.wanted.every(
        (x) =>
          x.at!.name!.bottom <=
          result.screen.height - result.screen.foot - hintHeight,
      ),
    ).toBeTruthy();
  }
  await page.screenshot({ path: test.info().outputPath("svwl-clouds.png") });
});
test("Kleines tatsächliches SVN-Netz behält seine eigenen Punkte und Auswahl", async ({
  page,
}) => {
  await start(page);
  await choose(page, "SVN");
  const result = await proof(page, "svn", ["svn"]);
  console.log(
    "ATLAS_GATE_SVN " +
      JSON.stringify({ project: test.info().project.name, ...result }),
  );
  expect(result.count).toBe(65);
  expect(result.missing).toEqual([]);
  expect(result.outside).toEqual([]);
  expect(result.wanted[0].at?.name).toBeTruthy();
});

test("SVWL echte Reflow-Wechsel und Rückkehr behalten ein sichtbares Öffnungsbild", async ({
  page,
}) => {
  test.skip(
    test.info().project.name === "Desktop",
    "Nur mobile Vorschau ändert diese enge Höhe.",
  );
  await start(page);
  await choose(page, "SVWL");
  const check = async (stage: string, expectCloud: boolean) => {
    const p = await proof(page, "svwl", ["svwl", "lbs-nordwest"]);
    console.log(
      "ATLAS_GATE_REFLOW " +
        JSON.stringify({ project: test.info().project.name, stage, ...p }),
    );
    expect(p.count).toBe(93);
    expect(p.missing).toEqual([]);
    expect(p.outside).toEqual([]);
    expect(p.wanted.every((w) => !!w.at?.name)).toBeTruthy();
    if (expectCloud) {
      expect(p.texts.some((t) => t.text === "28 Zweckverbände")).toBeTruthy();
      expect(p.texts.some((t) => t.text === "15 Städte")).toBeTruthy();
    }
  };
  await check("opening", true);
  // 550px was the measured old-circle layout, 545px the actual new cloud.
  await page.setViewportSize({ width: 393, height: 668 });
  await settled(page);
  await check("more-height", false);
  await page.setViewportSize({ width: 393, height: 663 });
  await settled(page);
  await check("less-height", true);
  await page.setViewportSize({ width: 663, height: 393 });
  await settled(page);
  await page.setViewportSize({ width: 393, height: 663 });
  await settled(page);
  await check("rotation-return", true);
  await choose(page, "SVN");
  await back(page).click();
  await settled(page);
  await check("back", true);
});

test("SVWL Fußnotenwechsel ohne Resize und echte Picture-Hand bleiben korrekt", async ({
  page,
}) => {
  test.skip(
    test.info().project.name === "Desktop",
    "Nur mobile Fußnotenhöhe kreuzt hier die gemessene Kapazität.",
  );
  await start(page);
  await page.setViewportSize({ width: 393, height: 668 });
  await settled(page);
  await choose(page, "SVWL");
  const check = async (stage: string, cloud: boolean) => {
    const p = await proof(page, "svwl", ["svwl", "lbs-nordwest"]);
    console.log(
      "ATLAS_GATE_FOOT " +
        JSON.stringify({ project: test.info().project.name, stage, ...p }),
    );
    expect(p.count).toBe(93);
    expect(p.missing).toEqual([]);
    expect(p.outside).toEqual([]);
    expect(p.wanted.every((w) => !!w.at?.name)).toBeTruthy();
    expect(p.texts.some((t) => t.text === "28 Zweckverbände")).toBe(cloud);
    expect(p.texts.some((t) => t.text === "15 Städte")).toBe(cloud);
    return p;
  };
  const old = await check("ordinary", false);
  expect(old.screen.foot).toBe(0);
  const oldY = old.wanted[0].at!.y;
  // Signal the note using the actual public Picture of the page, without
  // changing viewport or fake hit/geometry; exactly the known-shortcut case.
  await page.evaluate(() => window.atlasPicture!.note(28));
  const noted = await check("foot28", true);
  expect(noted.screen.foot).toBe(28);
  expect(noted.screen.height).toBe(old.screen.height);
  await page.evaluate(() => window.atlasPicture!.note(0));
  const returned = await check("foot0", false);
  expect(returned.wanted[0].at!.y).toBeCloseTo(oldY, 6);
  const held = await page.evaluate(async () => {
    const p = window.atlasPicture!;
    p.hold(true);
    p.note(28);
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    const y = p.look("svwl")!.y;
    p.hold(false);
    return y;
  });
  expect(held).toBeCloseTo(oldY, 6);
  await check("stationary-release", true);
  await page.evaluate(() => window.atlasPicture!.note(0));
  await check("before-move", false);
  const moved = await page.evaluate(async () => {
    const p = window.atlasPicture!;
    p.hold(true);
    p.note(28);
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    const at = p.look("svwl")!;
    p.move(1, at, { x: at.x + 9, y: at.y - 5 });
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    const moved = p.look("svwl")!;
    p.hold(false);
    return moved;
  });
  await settled(page);
  const after = await page.evaluate(() => window.atlasPicture!.look("svwl"));
  expect(after!.x).toBeCloseTo(moved.x, 6);
  expect(after!.y).toBeCloseTo(moved.y, 6);
  console.log(
    "ATLAS_GATE_FOOT_HELD " +
      JSON.stringify({ project: test.info().project.name, moved, after }),
  );
});
