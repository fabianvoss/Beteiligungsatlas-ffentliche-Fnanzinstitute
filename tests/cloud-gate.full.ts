import { test, expect, type Page } from "@playwright/test";
import { observedUrl } from "./observed-url.ts";
import { choose, settled, net } from "./controls.ts";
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
      const wanted = names.map((id) => ({ id, at: p.look(id) }));
      return { count: ids.length, missing, wanted, texts };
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
  expect(result.wanted.filter((x) => !x.at?.name)).toEqual([]);
  if (mobile) {
    expect(
      result.texts.some((x) => x.text === "28 Zweckverbände"),
    ).toBeTruthy();
    expect(result.texts.some((x) => x.text === "15 Städte")).toBeTruthy();
    const where = (await net(page).boundingBox())!;
    expect(
      result.wanted.every((x) => x.at!.name!.bottom <= where.height - 28 - 20),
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
  expect(result.wanted[0].at?.name).toBeTruthy();
});
