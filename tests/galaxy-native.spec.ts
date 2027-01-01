import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { atlas } from "../src/model.ts";
import { gap, type Point } from "../src/point.ts";
import { graphDigest } from "./graph-digest.ts";
import { net, pan, phone, settled, zoom } from "./controls.ts";
import { reachableGalaxyPoint } from "./galaxy-gesture.ts";
import { releaseNativeUrl } from "./release-native.ts";
import type {} from "./release-native-entry.ts";

const profile = (page: Page) =>
  page.getByRole("region", { name: "Kurzvorschau" });
const observe = (page: Page, id: string) =>
  page.evaluate(
    (id) => ({
      point: window.galaxyPoint(id),
      view: window.galaxyView(),
    }),
    id,
  );

async function openGalaxy(page: Page, info: TestInfo) {
  const viewport =
    info.project.name === "Desktop"
      ? { width: 1264, height: 585 }
      : info.project.name === "Mobil"
        ? { width: 393, height: 663 }
        : { width: 393, height: 852 };
  await page.setViewportSize(viewport);
  await page.goto(await releaseNativeUrl());
  await page.evaluate(async () => {
    await document.fonts.load("500 12px Plex");
    await document.fonts.load("400 11px Plex");
    await document.fonts.ready;
  });
  await settled(page);
  await expect(profile(page)).toHaveCount(0);
}

const clamp = (amount: number, max: number) =>
  Math.max(-max, Math.min(max, amount));

async function reachGalaxyPoint(page: Page, info: TestInfo, id: string) {
  const name = atlas.profile(id).short;
  let state = await observe(page, id);
  const opening = state;
  const gestures: { action: "zoom" | "pan"; at: Point; state: typeof state }[] =
    [];
  let tap: Point | undefined;
  let selected: typeof state | undefined;
  try {
    expect(opening.view.active).toBe(false);
    expect(opening.view.zoom).toBeCloseTo(1, 6);
    expect(opening.point?.point.tiles.length).toBeGreaterThan(0);
    expect(Number.isFinite(opening.view.closest)).toBe(true);
    expect(opening.view.closest).toBeGreaterThanOrEqual(opening.view.near);
    let stableAnchor = false;
    do {
      const box = (await net(page).boundingBox())!;
      const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      const before = state;
      const at = before.point!.point.at;
      const step = {
        x: clamp(middle.x - at.x, box.width / 4),
        y: clamp(middle.y - at.y, box.height / 4),
      };
      // Move a target near the edge into the view before the next spread. A
      // drag at whole-sky zoom cannot move the map, so start with enlargement.
      if (
        before.view.zoom > 1 &&
        gap(at, middle) > Math.min(box.width, box.height) / 4
      ) {
        const to = { x: middle.x + step.x, y: middle.y + step.y };
        await pan(page, middle, to);
        await settled(page);
        state = await observe(page, id);
        gestures.push({ action: "pan", at: to, state });
        expect(state.view.zoom).toBeCloseTo(before.view.zoom, 6);
        expect(gap(state.point!.point.at, middle)).toBeLessThan(
          gap(at, middle),
        );
      }
      if (stableAnchor && reachableGalaxyPoint(state.point, id, name)) break;

      const zoomFrom = state;
      const center = zoomFrom.point!.point.at;
      const anchor = {
        x: Math.max(box.x + 12, Math.min(box.x + box.width - 12, center.x)),
        y: Math.max(box.y + 12, Math.min(box.y + box.height - 12, center.y)),
      };
      await zoom(page, "in", anchor);
      await settled(page);
      state = await observe(page, id);
      gestures.push({ action: "zoom", at: anchor, state });
      expect(state.view.active).toBe(false);
      expect(Number.isFinite(state.view.zoom)).toBe(true);
      expect(state.view.zoom).toBeGreaterThan(zoomFrom.view.zoom);
      expect(state.view.zoom).toBeLessThanOrEqual(state.view.closest + 1e-6);
      if (
        gap(center, anchor) < 1 &&
        gap(anchor, middle) < Math.min(box.width, box.height) / 4
      ) {
        expect(gap(state.point!.point.at, center)).toBeLessThan(3);
        stableAnchor = true;
      }
    } while (!stableAnchor || !reachableGalaxyPoint(state.point, id, name));

    expect(stableAnchor).toBe(true);
    expect(state.view.active).toBe(false);
    expect(reachableGalaxyPoint(state.point, id, name)).toBe(true);
    const { x, y } = state.point!.point.at;
    tap = { x: Math.round(x), y: Math.round(y) };
    if (phone(page)) await page.touchscreen.tap(tap.x, tap.y);
    else await page.mouse.click(tap.x, tap.y);
    await expect(profile(page)).toContainText(name);
    await settled(page);
    selected = await observe(page, id);
    expect(selected.view.active).toBe(true);
    expect(selected.point?.point.selected).toBe(id);
  } finally {
    const proof = { id, name, opening, gestures, tap, selected };
    const file = info.outputPath(`galaxy-gesture-${id}.json`);
    await writeFile(
      file,
      JSON.stringify({ graph: graphDigest(atlas.graph), ...proof }),
    );
    await info.attach(`galaxy-gesture-${id}`, {
      path: file,
      contentType: "application/json",
    });
    console.log(
      "GALAXY_GESTURE",
      JSON.stringify({
        id,
        name,
        zoom: state.view.zoom,
        gestures: gestures.length,
        panned: gestures.filter(({ action }) => action === "pan").length,
        exact: selected?.point?.point.selected,
      }),
    );
  }
}

test("In der dichtesten Galaxiestelle öffnen Gesten beide einzelnen Institutionen", async ({
  page,
}, info) => {
  test.setTimeout(180_000);
  await openGalaxy(page, info);
  const pair = await page.evaluate(() => window.galaxyBinding());
  expect(pair).toBeDefined();
  const file = info.outputPath("galaxy-binding-pair.json");
  await writeFile(file, JSON.stringify(pair));
  await info.attach("galaxy-binding-pair", {
    path: file,
    contentType: "application/json",
  });
  for (const [index, id] of [pair!.first.id, pair!.second.id].entries()) {
    if (index) await openGalaxy(page, info);
    await reachGalaxyPoint(page, info, id);
  }
});

test("Der SVB wird aus der Galaxie über sein eigenes sichtbares Symbol ausgewählt", async ({
  page,
}, info) => {
  test.setTimeout(100_000);
  await openGalaxy(page, info);
  await reachGalaxyPoint(page, info, "svb");
});
