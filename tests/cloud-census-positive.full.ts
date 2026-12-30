import { test, expect } from "@playwright/test";
import { observedUrl } from "./observed-url.ts";
import { choose, settled } from "./controls.ts";
import type {} from "./picture-observer.ts";
type Cell = {
  id: string;
  view: string;
  screen: { width: number; height: number; foot: number; narrow: boolean };
  count: number;
};
const expected: Cell[] = JSON.parse(process.env.ATLAS_POSITIVE_CELLS ?? "[]");
if (!expected.length)
  throw Error("Exact prior native positive manifest required");
const ids = [...new Set(expected.map((c) => c.id))];
test("Exact current rim source rechecks every prior measured positive cloud cell", async ({
  page,
}) => {
  const project = test.info().project.name,
    mobile = project !== "Desktop",
    viewport = mobile
      ? { width: 393, height: 663 }
      : { width: 1264, height: 585 };
  await page.setViewportSize(viewport);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(await observedUrl());
  await page.evaluate(() => document.fonts.ready);
  await choose(page, "SVBW");
  const primary = await page.evaluate(() => window.atlasPicture!.screen()!);
  await page.setViewportSize({
    width: viewport.height,
    height: viewport.width,
  });
  await settled(page);
  const rotate = await page.evaluate(() => window.atlasPicture!.screen()!);
  await page.setViewportSize(viewport);
  await settled(page);
  expect(await page.evaluate(() => window.atlasPicture!.screen()!)).toEqual(
    primary,
  );
  const canon = mobile
    ? { width: 393, height: 566, foot: 0, narrow: true }
    : { width: 1264, height: 418, foot: 0, narrow: false };
  const screens = [
    ...new Map(
      [primary, rotate, canon].map((s) => [
        [s.width, s.height, s.narrow].join("/"),
        s,
      ]),
    ).values(),
  ];
  const result = await page.evaluate(
    ({ ids, screens }) => window.atlasPicture!.surveyClouds(ids, screens),
    { ids, screens },
  );
  const key = (c: Cell) =>
    [
      c.id,
      c.view,
      c.screen.width,
      c.screen.height,
      c.screen.foot,
      c.screen.narrow,
      c.count,
    ].join("/");
  const actual = result.positives.map((x) => ({
    id: x.id,
    view: x.view,
    screen: x.screen,
    count: x.own.length,
  }));
  console.log(
    "ATLAS_POSITIVE_RECENSUS " +
      JSON.stringify({ project, expected, ...result }),
  );
  expect(actual.map(key).sort()).toEqual(expected.map(key).sort());
  expect(result.positives.every((x) => x.relativeSame)).toBe(true);
});
