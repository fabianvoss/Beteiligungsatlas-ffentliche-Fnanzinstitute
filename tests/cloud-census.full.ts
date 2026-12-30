import {
  test,
  expect,
  devices,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import { observedUrl } from "./observed-url.ts";
import { choose, settled } from "./controls.ts";
import { atlas } from "../src/model.ts";
import type { Screen } from "../src/open-sky.ts";
import type {} from "./picture-observer.ts";
const ids = atlas.graph.institutions.map((i) => i.id);
if (ids.length !== 2197) throw Error("Exact immutable stock required");
const part = Number(process.env.ATLAS_CENSUS_PART);
if (!Number.isInteger(part) || part < 0 || part >= 4)
  throw Error("Exact census partition ATLAS_CENSUS_PART=0..3 required");
const from = Math.floor((ids.length * part) / 4),
  until = Math.floor((ids.length * (part + 1)) / 4),
  partition = ids.slice(from, until);
let ctx: BrowserContext, page: Page, screens: Screen[];
test.beforeAll(async ({ browser }) => {
  const project = test.info().project.name,
    mobile = project !== "Desktop",
    viewport = mobile
      ? { width: 393, height: 663 }
      : { width: 1264, height: 585 };
  ctx = await browser.newContext({
    ...(project === "iPhone" ? devices["iPhone 15"] : { hasTouch: mobile }),
    locale: "de-DE",
    offline: !process.env.ATLAS_URL,
    viewport,
    reducedMotion: "reduce",
  });
  page = await ctx.newPage();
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
  const restored = await page.evaluate(() => window.atlasPicture!.screen()!);
  expect(restored).toEqual(primary);
  const canon = mobile
    ? { width: 393, height: 566, foot: 0, narrow: true }
    : { width: 1264, height: 418, foot: 0, narrow: false };
  screens = [
    ...new Map(
      [primary, rotate, canon].map((s) => [
        [s.width, s.height, s.narrow].join("/"),
        s,
      ]),
    ).values(),
  ];
  console.log(
    "ATLAS_CENSUS_PARTITION " +
      JSON.stringify({
        project,
        part,
        from,
        until,
        ids: partition,
        screens,
        restored,
      }),
  );
});
test.afterAll(async () => ctx?.close());
const size = 40;
for (let start = 0; start < partition.length; start += size) {
  const batch = partition.slice(start, start + size);
  test(
    "Gemessene Wolken-Eignung " +
      (from + start) +
      "–" +
      (from + start + batch.length - 1),
    async () => {
      const result = await page.evaluate(
        ({ ids, screens }) => window.atlasPicture!.surveyClouds(ids, screens),
        { ids: batch, screens },
      );
      console.log(
        "ATLAS_CENSUS_BATCH " +
          JSON.stringify({
            project: test.info().project.name,
            part,
            ...result,
          }),
      );
      expect(result.ids).toEqual(batch);
      expect(result.boundaries.filter((x) => x.positive)).toEqual([]);
      for (const [, c] of result.counts) {
        expect(c.checked).toBe(c.areaReject + c.areaCandidate);
        expect(c.areaCandidate).toBe(
          c.gapReject + c.nearReject + c.layoutReject + c.positive,
        );
      }
    },
  );
}
