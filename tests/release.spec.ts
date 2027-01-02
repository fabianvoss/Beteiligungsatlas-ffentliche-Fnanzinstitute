import { renderHistoricalAtlas } from "./render.ts";
import { test, expect, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { clamp, gap, type Point } from "../src/point.ts";
import {
  back,
  choose,
  fingers,
  freeze,
  hasTouch,
  net,
  onWay,
  openWay,
  phone,
  pointers,
  settled,
  title,
  installClock,
  wayResult,
  zoom,
} from "./controls.ts";
import { places } from "./map.ts";
import { releaseNativeUrl, actuallyEnlarged } from "./release-native.ts";
import type {} from "./release-native-entry.ts";
import {
  releasePointState,
  releaseOpeningStar,
  reopenedReleasePoint,
  type ReleasePoint,
} from "./release-point.ts";
import { atlas } from "../src/model.ts";
import { seatDirection } from "../src/seat-anchor.ts";
import { stepLines } from "../src/surroundings.ts";
import { institutionId } from "./stock.ts";
import { separate, sky } from "../src/sky.ts";
import {
  associationWayRisks,
  originalWaySteps,
} from "./association-way-risks.ts";

// Fokus und Weg lösen sich beim Herauszoomen nach derselben Regel (#133).

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;
// Its star may lose its button in the growing whole sky.
const chosen = "Brandkasse Hannover";

// Keep the familiar way while it still has at least eight distinct stations.
// A documented change in the capital relationships can remove a previous way;
// choose a deterministic alternative of at least the same complexity.
// Expected names come from the public calculation, never the displayed map.
type ReleaseWay = { source: string; target: string; members: string[] };

function releaseWay(from: string, preferred: string): ReleaseWay | undefined {
  if (!atlas.graph.institutions.some((n) => n.short === from)) return undefined;
  const id = institutionId(atlas, from);
  const candidates = atlas
    .assetsNet(id)
    .stakes.filter((stake) => stake.source === id)
    .map((stake) => ({
      source: from,
      target: atlas.profile(stake.target).short,
      members: [...new Set(stake.steps.flatMap(({ from, to }) => [from, to]))]
        .map((id) => atlas.profile(id).short)
        .sort(),
    }))
    .filter(({ members }) => members.length >= 8);
  const selected =
    candidates.find(({ target }) => target === preferred) ??
    candidates.sort(
      (a, b) =>
        a.members.length - b.members.length ||
        a.target.localeCompare(b.target, "de"),
    )[0];
  return selected;
}
const selectedWay =
  releaseWay(chosen, "VöV Rück") ??
  releaseWay("SV Saar", "Bayerische Beamtenkrankenkasse");
const separateStationTitle =
  "An einer anderen Institution des Wegs löst er sich ebenso";
const archivedSaarTitle =
  "Am SRV-Stern löst sich der archivierte Saarbrücker Weg ebenso";

function requireWay(route: ReleaseWay | undefined, description: string) {
  if (!route) throw new Error("No suitable release way: " + description);
  return route;
}

const wayFixture = () =>
  requireWay(
    selectedWay,
    "Brandkasse Hannover or SV Saar, at least eight stations",
  );

async function expectWayMembers(page: Page, members: string[]) {
  await expect
    .poll(() =>
      onWay(page).evaluateAll((all) =>
        all.map((el) => el.getAttribute("aria-label")!).sort(),
      ),
    )
    .toEqual(members);
}

const focus = {
  source: () => chosen,
  open: (page: Page) => choose(page, chosen),
  isOpen: async (page: Page) => {
    await expect(title(page)).toHaveText(chosen);
    await expect(wayResult(page)).toHaveCount(0);
  },
  lit: async () => [chosen],
};
const way = {
  source: () => wayFixture().source,
  open: (page: Page) => {
    const route = wayFixture();
    return openWay(page, "Vermögen", route.source, route.target);
  },
  isOpen: async (page: Page) => {
    await expect(wayResult(page)).toBeVisible();
    await expectWayMembers(page, wayFixture().members);
  },
  lit: async () => wayFixture().members,
};
async function observedWay(page: Page) {
  return page.evaluate(() => window.releaseWay());
}

type ActualWay = NonNullable<Awaited<ReturnType<typeof observedWay>>>;

function routeInViewport({ screen, bounds, errors }: ActualWay) {
  return (
    bounds.left >= 0 &&
    bounds.top >= 0 &&
    bounds.right <= screen.width &&
    bounds.bottom <= screen.floor &&
    !errors.some((error) => error.startsWith("cropped station:"))
  );
}

/** Once the exact way is restored, take it into view with the normal controls. */
async function frameRestoredWay(page: Page, before: ActualWay) {
  const poses: ActualWay[] = [];
  for (let i = 0; i < 5; i++) {
    const actual = await observedWay(page);
    expect(actual?.geometry).toEqual(before.geometry);
    poses.push(actual!);
    const { screen, bounds, camera, observation } = actual!;
    const complete =
      routeInViewport(actual!) &&
      observation.members.length === before.observation.members.length &&
      observation.members.every((p) => p.painted && p.hit) &&
      observation.lines.length === before.observation.lines.length &&
      observation.lines.every((l) => l.painted);
    if (complete) break;
    const box = (await net(page).boundingBox())!;
    const scale = box.width / screen.width;
    const x = box.x + box.width / 2;
    const y = box.y + (screen.floor * scale) / 2;
    const delta = Math.log(camera.k / before.camera.k) / 0.002;
    if (Math.abs(delta) >= 1 && (i === 0 || routeInViewport(actual!))) {
      if (phone(page)) {
        // Mobile WebKit cannot emit a mouse wheel event. Use the same
        // two-finger gesture as the ordinary mobile zoom, with the exact
        // desired scale and endpoints physically inside the visible map.
        const factor = before.camera.k / camera.k;
        const room = Math.min(x - box.x, box.x + box.width - x) - 2;
        const from = Math.min(100, room / Math.max(1, factor));
        const apart = from * factor;
        const endpoints = [x - from, x + from, x - apart, x + apart];
        expect(
          await net(page).evaluate(
            (el, { endpoints, y }) =>
              endpoints.every((x) =>
                el.contains(document.elementFromPoint(x, y)),
              ),
            { endpoints, y },
          ),
          "Actual restoration pinch lies on map",
        ).toBe(true);
        const touch = await fingers(page, net(page), y);
        await touch("touchStart", x - from, x + from);
        await touch("touchMove", x - apart, x + apart);
        await touch("touchEnd");
      } else {
        await page.mouse.move(x, y);
        const wheel = await page.evaluateHandle(() => ({
          turn: new Promise((done) =>
            addEventListener("wheel", done, { once: true }),
          ),
        }));
        await page.mouse.wheel(0, delta);
        await wheel.evaluate(async ({ turn }) => void (await turn));
        await wheel.dispose();
      }
      await settled(page);
      continue;
    }
    if (
      bounds.right - bounds.left >= screen.width ||
      bounds.bottom - bounds.top >= screen.floor
    ) {
      await steps(page, "out", 1);
      continue;
    }
    const inView = routeInViewport(actual!);
    const dx = inView
      ? (camera.x - before.camera.x) * camera.k * scale
      : ((screen.width - bounds.left - bounds.right) * scale) / 2;
    const dy = inView
      ? (camera.y - before.camera.y) * camera.k * scale
      : ((screen.floor - bounds.top - bounds.bottom) * scale) / 2;
    if (Math.hypot(dx, dy) < 4) break;
    const toX = x + clamp(dx, -box.width / 2 + 12, box.width / 2 - 12);
    const toY =
      y + clamp(dy, box.y + 12 - y, box.y + screen.floor * scale - 12 - y);
    const onMap = await net(page).evaluate(
      (el, points) =>
        points.every((p) => el.contains(document.elementFromPoint(p.x, p.y))),
      [
        { x, y },
        { x: toX, y: toY },
      ],
    );
    if (!onMap) break;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(toX, toY);
    await page.mouse.up();
    await settled(page);
  }
  await test.info().attach("restoration poses", {
    body: JSON.stringify(poses),
    contentType: "application/json",
  });
}

async function expectActualWay(page: Page, before?: ActualWay) {
  await expect(wayResult(page)).toBeVisible();
  const route = wayFixture();
  const source = institutionId(atlas, route.source);
  const destination = institutionId(atlas, route.target);
  const stake = atlas
    .assetsNet(source)
    .stakes.find(
      (stake) => stake.source === source && stake.target === destination,
    )!;
  const edges = stepLines(stake.steps).map((line) => line.id);
  const members = [
    ...new Set(stake.steps.flatMap(({ from, to }) => [from, to])),
  ].sort();
  const actual = await observedWay(page);
  expect(actual, "Actual active route after the gesture").toBeDefined();
  expect(actual!.geometry.focus).toBe(source);
  expect(actual!.geometry.destination).toBe(destination);
  expect(actual!.geometry.lineIds).toEqual(edges);
  expect(
    actual!.observation.members
      .filter((m) => m.painted && m.hit)
      .map((m) => m.id)
      .sort(),
  ).toEqual(members);
  expect(
    actual!.observation.lines.filter((l) => l.painted).map((l) => l.id),
  ).toEqual(edges);
  expect(
    routeInViewport(actual!),
    JSON.stringify({
      bounds: actual!.bounds,
      screen: actual!.screen,
      errors: actual!.errors,
    }),
  ).toBe(true);
  if (before) expect(actual!.geometry).toEqual(before.geometry);
  await test
    .info()
    .attach(before ? "actual restored route" : "actual opening route", {
      body: JSON.stringify(actual),
      contentType: "application/json",
    });
  return actual!;
}

const kinds = { Fokus: focus, Weg: way };
const isLeft = async (page: Page) => {
  await expect(title(page)).toHaveText("Beziehungsnetz");
  await expect(wayResult(page)).toHaveCount(0);
  await expect(net(page).locator('[aria-pressed="true"]')).toHaveCount(0);
};

/** The head of the page still names the selection. */
const isStillChosen = (page: Page, source: string) =>
  expect(title(page)).toHaveText(source);

async function steps(
  page: Page,
  direction: "in" | "out",
  count: number,
  place?: Point,
) {
  for (let i = 0; i < count; i++) {
    await zoom(page, direction, place);
    await settled(page);
  }
}
/** Whether these stand in the picture. */
async function isWhole(page: Page, names: string[]) {
  const { x, y, width, height } = (await net(page).boundingBox())!;
  const all = await places(page);
  return names.every((name) => {
    const at = all.get(name);
    return at && at.x > x && at.x < x + width && at.y > y && at.y < y + height;
  });
}
/** A projection only locates the search; the visible map must identify the star. */
async function skyStar(page: Page, source: string): Promise<Point> {
  const view = net(page);
  const { x, y, width, height } = (await view.boundingBox())!;
  // The screens in this spec use scale 1, as in the sky measurement in atlas.spec.
  const map = sky(atlas.graph, width > height ? 1.8 : 0.75, seatDirection);
  const { left, right, top, bottom } = map.box;
  const fit = Math.min(
    (width - 28) / (right - left),
    (height - 28) / (bottom - top),
  );
  const p = separate(map.positions).get(institutionId(atlas, source))!;
  const seed = {
    x: x + width / 2 + (p.x - (left + right) / 2) * fit,
    y: y + height / 2 + (p.y - (top + bottom) / 2) * fit,
  };
  const tooltip = view.locator(".map-tooltip");
  const legal = (at: Point) =>
    view.evaluate((el, at) => {
      const target = document.elementFromPoint(at.x, at.y);
      return !!target && el.contains(target);
    }, at);
  async function hint(at: Point) {
    await page.mouse.move(at.x, at.y);
    // Let React display the result of the real pointer event.
    await page.evaluate(() => new Promise(requestAnimationFrame));
    if ((await tooltip.count()) !== 1) return;
    return tooltip.evaluate((el) => {
      const style = (el as HTMLElement).style;
      return {
        text: el.textContent,
        left: parseFloat(style.left),
        top: parseFloat(style.top),
      };
    });
  }
  // Start without any hint left by the preceding actions.
  await page.mouse.move(0, 0);
  await expect(tooltip).toHaveCount(0);
  const increments = [-24, -18, -12, -6, 0, 6, 12, 18, 24];
  const offsets = increments
    .flatMap((dx) => increments.map((dy) => ({ x: dx, y: dy })))
    .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
  const margin = Math.min(width / 2, 128);
  let nearest: unknown;
  let matching: unknown;
  for (const offset of offsets) {
    const probe = { x: seed.x + offset.x, y: seed.y + offset.y };
    if (!(await legal(probe))) continue;
    const shown = await hint(probe);
    nearest ??= shown;
    if (!shown || shown.text !== source) continue;
    matching = shown;
    // The tooltip is centered on the star but clamped horizontally at the
    // edges. A clamped coordinate cannot establish the star's center.
    if (shown.left <= margin || shown.left >= width - margin) continue;
    const at = { x: x + shown.left, y: y + shown.top };
    if (gap(at, seed) > 24 || !(await legal(at))) continue;
    // Re-hit the measured center itself, not just a point in its hit radius.
    await page.mouse.move(0, 0);
    await expect(tooltip).toHaveCount(0);
    const confirmed = await hint(at);
    if (
      confirmed?.text === source &&
      confirmed.left === shown.left &&
      confirmed.top === shown.top
    ) {
      await page.mouse.move(0, 0);
      console.log("Release star", source, { seed, at });
      return at;
    }
  }
  throw new Error(
    `No verified visible release star: ${source} near (${seed.x}, ${seed.y}); ` +
      `nearest: ${JSON.stringify(nearest)}, matching: ${JSON.stringify(matching)}`,
  );
}

async function gestureOnMap(page: Page, at: Point) {
  return net(page).evaluate((el, at) => {
    const room = Math.min(at.x, innerWidth - at.x) - 2;
    const start = Math.min(100, room / 1.25);
    return [0, -start, start, -start * 1.25, start * 1.25].every((dx) =>
      el.contains(document.elementFromPoint(at.x + dx, at.y)),
    );
  }, at);
}

/** Keep both contacts on the map when release reveals controls at its edge. */
async function foreignPinch(page: Page, at: Point) {
  const factor = 1.25;
  const viewport = net(page);
  const route = await viewport.evaluate(
    (el, { at, factor }) => {
      const room = Math.min(at.x, innerWidth - at.x) - 2;
      const initial = Math.min(100, room / factor);
      const assess = (span: number, vertical: boolean) => ({
        span,
        vertical,
        contact: [-span, span, -span * factor, span * factor].map((offset) => {
          const x = vertical ? at.x : at.x + offset;
          const y = vertical ? at.y + offset : at.y;
          const element = document.elementFromPoint(x, y);
          return {
            x,
            y,
            onMap: el.contains(element),
            target:
              element?.closest("button")?.getAttribute("aria-label") ??
              element?.tagName,
          };
        }),
      });
      const original = assess(initial, false);
      if (original.contact.every(({ onMap }) => onMap))
        return { original, chosen: original };
      // The side control may cover every useful horizontal span at this point.
      for (let span = initial - 4; span >= 24; span -= 4) {
        for (const vertical of [false, true]) {
          const chosen = assess(span, vertical);
          if (chosen.contact.every(({ onMap }) => onMap))
            return { original, chosen };
        }
      }
      return { original, chosen: undefined };
    },
    { at, factor },
  );
  expect(
    route.chosen,
    `Both starting and ending contacts must lie on the map at ${JSON.stringify(at)}: ${JSON.stringify(route)}`,
  ).toBeDefined();
  const contacts = route.chosen!.contact.map(({ x, y }) => ({ x, y }));
  const touch = await pointers(page, viewport);
  await touch("touchStart", contacts.slice(0, 2));
  await touch("touchMove", contacts.slice(2));
  await touch("touchEnd", []);
  await settled(page);
  return route;
}

async function releaseGesture(
  page: Page,
  id: string,
  point: ReleasePoint | undefined,
  normalMotion = false,
) {
  const state = releasePointState(point, id, normalMotion);
  const grid =
    state === "ready" || state === "visible"
      ? await page.evaluate((id) => window.releaseGridHits(id), id)
      : [];
  const checked: ((typeof grid)[number] & { onMap: boolean })[] = [];
  for (const candidate of grid) {
    const onMap = await gestureOnMap(page, candidate.at);
    checked.push({ ...candidate, onMap });
    if (candidate.hit === id && onMap)
      return { state, checked, anchor: { ...candidate, onMap } };
  }
  return { state, checked, anchor: undefined };
}

/** Where the star of the selection stands. Never zoom at the default center. */
async function selection(
  page: Page,
  source: string,
  fullSky = false,
  normalMotion = false,
) {
  const at = (await places(page)).get(source);
  if (at) return at;
  if (!process.env.ATLAS_URL) {
    const id = institutionId(atlas, source);
    const evidence = () => page.evaluate((id) => window.releasePoint(id), id);
    if (normalMotion)
      await expect.poll(async () => (await evidence())?.rested).toBe(true);
    else await expect.poll(async () => (await evidence())?.step).toBe(1);
    const point = await evidence();
    const gesture = await releaseGesture(page, id, point, normalMotion);
    await test.info().attach("release-visible-star", {
      body: JSON.stringify({
        raw: "Missing release point: " + source,
        fullSky,
        normalMotion,
        id,
        point,
        gesture,
      }),
      contentType: "application/json",
    });
    expect(
      gesture.anchor,
      "Painted remembered star has exact and reachable input hits on the map",
    ).toBeDefined();
    return gesture.anchor!.at;
  }
  if (fullSky) return skyStar(page, source);
  throw new Error("Missing release point: " + source);
}
/** An institution in the picture, as far from the selection as there is one. */
async function faraway(page: Page, source: string, fullSky = false) {
  const all = await places(page);
  const from = all.get(source) ?? (await selection(page, source, fullSky));
  const { x, y, width, height } = (await net(page).boundingBox())!;
  const result = (await wayResult(page).count())
    ? await wayResult(page).boundingBox()
    : null;
  const candidates = [...all]
    .filter(
      ([, at]) =>
        at.x > x + 70 &&
        at.x < x + width - 70 &&
        at.y > y + 50 &&
        at.y < y + height - 50 &&
        // The result covers the map below it; its button catches real touches.
        (!result || at.y < result.y - 2),
    )
    .sort(([, a], [, b]) => gap(b, from) - gap(a, from));
  // Chromium dispatches real touches, WebKit's test driver sends synthetic
  // pointers. Check all finger endpoints against the actual hit target so both
  // exercise a pinch on the map rather than a button laid over it.
  const accessible = await net(page).evaluate((el, points) => {
    const onMap = (x: number, y: number) =>
      el.contains(document.elementFromPoint(x, y));
    return points.filter(([, at]) => {
      const room = Math.min(at.x, innerWidth - at.x) - 2;
      const start = Math.min(100, room / 1.25);
      return [0, -start, start, -start * 1.25, start * 1.25].every((dx) =>
        onMap(at.x + dx, at.y),
      );
    });
  }, candidates);
  expect(accessible.length).toBeGreaterThan(0);
  const [name, place] = accessible[0];
  expect(gap(place, from)).toBeGreaterThan(150);
  return { name, place };
}
test.beforeEach(async ({ page }, info) => {
  // The screens the atlas is looked at most.
  await page.setViewportSize(
    phone(page) ? { width: 393, height: 663 } : { width: 1264, height: 585 },
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  const archived = info.title === archivedSaarTitle;
  test.skip(
    archived && !!process.env.ATLAS_URL,
    "The earlier association rule needs the local test build",
  );
  await page.goto(
    !process.env.ATLAS_URL &&
      (info.title.includes("herausgezoomt und anderswo heran") ||
        info.title.includes("Anderswo heran, wieder heraus") ||
        info.title.includes(
          "herausgezoomt und an der ausgewählten Institution",
        ) ||
        info.title.includes("Auch nach der Gesamtansicht") ||
        info.title.includes("Auch in der Bewegung entscheidet") ||
        info.title.includes("Eine unterbrochene Gesamtansicht") ||
        info.title === separateStationTitle ||
        archived)
      ? await releaseNativeUrl(archived)
      : url,
  );
});

for (const [kind, { open, isOpen, lit, source }] of Object.entries(kinds))
  test.describe(kind, () => {
    // Half way out the institutions already stand in the sky, but the selection
    // is not left yet. All the way out it is.
    for (const [far, out] of [
      ["Halb", 4],
      ["Ganz", 9],
    ] as const) {
      test(`${far} herausgezoomt und anderswo heran: gelöst, und was unter dem Finger liegt, bleibt dort`, async ({
        page,
      }) => {
        await open(page);
        await isOpen(page);
        await steps(page, "out", out);
        if (far === "Halb") await isStillChosen(page, source());
        else await isLeft(page);
        const { name, place } = await faraway(page, source(), far === "Ganz");
        const before = await places(page);
        const pinching = await hasTouch(page);
        const observed = !process.env.ATLAS_URL;
        const anchorId = observed ? institutionId(atlas, name) : undefined;
        const opening = anchorId
          ? await page.evaluate(
              (id) => ({
                zoom: window.releaseZoom(),
                point: window.releasePoint(id),
              }),
              anchorId,
            )
          : undefined;
        const onMap = observed ? await gestureOnMap(page, place) : undefined;
        if (opening)
          await test.info().attach("foreign-zoom-start", {
            body: JSON.stringify({
              anchorId,
              name,
              place,
              onMap,
              point: opening.point,
            }),
            contentType: "application/json",
          });
        let previous = opening?.zoom;
        const anchors: {
          k: number;
          canvas?: Point;
          button?: Point;
          touch?: Awaited<ReturnType<typeof foreignPinch>>;
        }[] = [];
        const seen: number[] = [];
        let moved = false;
        for (let i = 0; i < 6; i++) {
          let touch: Awaited<ReturnType<typeof foreignPinch>> | undefined;
          if (pinching) touch = await foreignPinch(page, place);
          else await steps(page, "in", 1, place);
          const now = await places(page);
          const button = now.get(name);
          let there = button;
          if (previous) {
            // A star still paints even when it loses its accessible button.
            const next = await page.evaluate(() => window.releaseZoom());
            there = next.points.find((point) => point.id === anchorId);
            anchors.push({ k: next.k, canvas: there, button, touch });
            moved ||= actuallyEnlarged(previous, next, name);
            previous = next;
          } else {
            // A published page has no local test observer.
            moved ||= [...now].some(
              ([other, at]) =>
                other !== name &&
                before.has(other) &&
                gap(at, before.get(other)!) > 5,
            );
          }
          if (there)
            seen.push(
              Math.round(
                Math.max(gap(there, place), button ? gap(button, place) : 0),
              ),
            );
        }
        if (observed)
          await test.info().attach("foreign-zoom-anchor", {
            body: JSON.stringify({
              anchorId,
              name,
              place,
              anchors,
            }),
            contentType: "application/json",
          });
        expect(moved, "A pinch actually enlarged the map").toBe(true);
        expect(seen.length).toBeGreaterThan(2);
        if (observed)
          expect(
            anchors.filter(({ canvas }) => !canvas),
            name,
          ).toEqual([]);
        if (pinching && opening) {
          const scales = [opening.zoom.k, ...anchors.map(({ k }) => k)];
          for (let i = 1; i < scales.length; i++)
            expect(scales[i], `Pinch ${i} enlarges the map`).toBeGreaterThan(
              scales[i - 1] * 1.05,
            );
        }
        // Not even the head of the page, lower without a selection, shifts it.
        expect(Math.max(...seen), name).toBeLessThan(5);
        await isLeft(page);
        // From the next institution it is one step back.
        await choose(page, source() === "SV Saar" ? chosen : "SV Saar");
        await back(page).click();
        await settled(page);
        await isOpen(page);
      });

      test(`${far} herausgezoomt und an der ausgewählten Institution heran: wieder geöffnet`, async ({
        page,
      }) => {
        await open(page);
        const nativeWay = kind === "Weg" && !process.env.ATLAS_URL;
        const initial = nativeWay ? await expectActualWay(page) : undefined;
        const before = await lit();
        await steps(page, "out", out);
        const place = await selection(page, source(), far === "Ganz");
        // About as far as it was at first.
        await steps(page, "in", 4, place);
        if (initial) {
          for (let i = 4; i < out && !(await observedWay(page)); i++)
            await steps(page, "in", 1, place);
          await frameRestoredWay(page, initial);
          await expectActualWay(page, initial);
        } else {
          for (let i = 4; i < out && !(await isWhole(page, before)); i++)
            await steps(page, "in", 1, place);
          await isOpen(page);
          expect(await isWhole(page, before)).toBe(true);
        }
      });
    }

    test("Auch nach der Gesamtansicht öffnet Heranzoomen an der ausgewählten Institution sie wieder", async ({
      page,
    }) => {
      await open(page);
      // The same as "Gesamtansicht", which a phone only offers without a choice.
      await page.getByRole("button", { name: /zur Startansicht$/ }).click();
      await settled(page);
      await isLeft(page);
      const place = await selection(page, source());
      await steps(page, "in", 5, place);
      await isOpen(page);
    });

    test("Anderswo heran, wieder heraus und an der ausgewählten Institution heran: wieder geöffnet", async ({
      page,
    }, info) => {
      await open(page);
      const initial =
        kind === "Weg" && !process.env.ATLAS_URL
          ? await expectActualWay(page)
          : undefined;
      await steps(page, "out", 4);
      const { place } = await faraway(page, source());
      await steps(page, "in", 1, place);
      await isLeft(page);
      await steps(page, "out", 2);
      const raw = (await places(page)).get(source());
      if ((!initial && raw) || process.env.ATLAS_URL) {
        const there = raw ?? (await selection(page, source()));
        await steps(page, "in", 6, there);
        await isOpen(page);
        return;
      }
      const id = institutionId(atlas, source());
      const evidence = () => page.evaluate((id) => window.releasePoint(id), id);
      let observed = await evidence();
      const out: (ReleasePoint | undefined)[] = [observed];
      const near: (ReleasePoint | undefined)[] = [];
      let gesture: Awaited<ReturnType<typeof releaseGesture>> | undefined;
      try {
        if (initial) {
          expect(observed?.selected).toBe(id);
          await isLeft(page);
        }
        for (
          let i = 0;
          releasePointState(observed, id) === "outside" && i < 7;
          i++
        ) {
          await steps(page, "out", 1);
          await isLeft(page);
          observed = await evidence();
          out.push(observed);
        }
        gesture = await releaseGesture(page, id, observed);
        expect(
          releaseOpeningStar(observed, id, source()),
          "Verified star may lack an opening name, never a wrong name",
        ).toBe(true);
        expect(
          gesture.anchor,
          "Painted remembered star has exact and reachable input hits on the map",
        ).toBeDefined();
        const there = gesture.anchor!.at;
        for (let i = 0; i < 6 + out.length - 1; i++) {
          await steps(page, "in", 1, there);
          near.push(await evidence());
        }
        expect(
          near.some((p) => reopenedReleasePoint(p, id, source())),
          "Complete actual name, symbol and exact hit upon reopening",
        ).toBe(true);
        if (initial) {
          await frameRestoredWay(page, initial);
          await expectActualWay(page, initial);
        } else await isOpen(page);
        await isStillChosen(page, source());
      } finally {
        await info.attach("release-point-qualification", {
          body: JSON.stringify({
            raw: "Missing release point: " + source(),
            id,
            out,
            gesture,
            near,
          }),
          contentType: "application/json",
        });
      }
    });

    test("Ein wenig heraus und wieder heran löst nichts, wo auch immer", async ({
      page,
    }) => {
      await open(page);
      const before = await places(page);
      await steps(page, "out", 2);
      await steps(page, "in", 2);
      await isOpen(page);
      const after = await places(page);
      for (const name of await lit()) expect(after.has(name)).toBe(true);
      for (const [name, place] of after)
        expect(gap(before.get(name) ?? place, place), name).toBeLessThan(2);
      await steps(page, "out", 2);
      const { x, y, width } = (await net(page).boundingBox())!;
      await steps(page, "in", 2, { x: x + width * 0.8, y: y + 120 });
      await isStillChosen(page, source());
    });

    test("Schieben löst nichts und ordnet nichts neu, auch nicht halb herausgezoomt", async ({
      page,
    }) => {
      await open(page);
      for (const out of [0, 4]) {
        await steps(page, "out", out);
        const before = await places(page);
        const box = (await net(page).boundingBox())!;
        const y = box.y + box.height / 2;
        const x = box.x + box.width / 2;
        const touch = await fingers(page, net(page), y);
        await touch("touchStart", x);
        await touch("touchMove", x - 20);
        await touch("touchMove", x - 40);
        await touch("touchEnd");
        const after = await places(page);
        await isStillChosen(page, source());
        const moved = [...after].flatMap(([name, p]) => {
          const old = before.get(name);
          return old ? [{ x: p.x - old.x, y: p.y - old.y }] : [];
        });
        const [first] = moved;
        for (const m of moved) expect(gap(m, first)).toBeLessThan(1);
      }
    });
  });

async function dissolveAtStation(page: Page, at: Point) {
  for (let i = 0; i < 6; i++) {
    await zoom(page, "in", at);
    await settled(page);
    if (!(await wayResult(page).count())) break;
  }
  await isLeft(page);
}

test(separateStationTitle, async ({ page }, info) => {
  const [source, target] = associationWayRisks.dissolve.active.map(
    (id) => atlas.profile(id).short,
  );
  const route = requireWay(
    releaseWay(source, target),
    "Sparkasse Saarbrücken → Deutsche Rück, at least eight stations",
  );
  expect(route.target).toBe(target);
  await openWay(page, "Vermögen", route.source, route.target);
  await expectWayMembers(page, route.members);
  await steps(page, "out", 4);
  await expect(wayResult(page)).toBeVisible();
  const from = await selection(page, source);
  let candidates: { id: string; at: Point }[];
  if (process.env.ATLAS_URL) {
    const all = await places(page);
    candidates = route.members.flatMap((name) => {
      const at = all.get(name);
      return name !== source && at
        ? [{ id: institutionId(atlas, name), at }]
        : [];
    });
  } else {
    const members = route.members
      .filter((name) => name !== source)
      .map((name) => institutionId(atlas, name));
    candidates = await page.evaluate(
      (ids) =>
        ids.flatMap((id) => {
          const point = window.releasePoint(id);
          return point?.exact === id &&
            point.rounded === id &&
            point.tiles.some(
              (tile) => tile.kind === point.kind && (tile.diameter ?? 0) > 0,
            )
            ? [
                {
                  id,
                  at: { x: Math.round(point.at.x), y: Math.round(point.at.y) },
                },
              ]
            : [];
        }),
      members,
    );
  }
  candidates.sort((a, b) => gap(b.at, from) - gap(a.at, from));
  let anchor: (typeof candidates)[number] | undefined;
  for (const candidate of candidates) {
    if (
      gap(candidate.at, from) <= 70 ||
      !(await gestureOnMap(page, candidate.at))
    )
      continue;
    anchor = candidate;
    break;
  }
  expect(
    anchor,
    "A separate, actually hittable station of this way",
  ).toBeDefined();
  await info.attach("actual separate station", {
    body: JSON.stringify({
      route,
      from,
      anchor,
      distance: gap(anchor!.at, from),
    }),
    contentType: "application/json",
  });
  await dissolveAtStation(page, anchor!.at);
});

test(archivedSaarTitle, async ({ page }, info) => {
  const [source, target] = associationWayRisks.dissolve.original;
  const anchor = "SRV GmbH & Co. KG";
  const members = [
    ...new Set(
      originalWaySteps(atlas, source, target).flatMap((step) => [
        step.from,
        step.to,
      ]),
    ),
  ]
    .map((id) => atlas.profile(id).short)
    .sort();
  expect(members).toHaveLength(8);
  expect(members).toContain(anchor);
  await openWay(
    page,
    "Vermögen",
    atlas.profile(source).short,
    atlas.profile(target).short,
  );
  await expectWayMembers(page, members);
  await steps(page, "out", 4);
  await expect(wayResult(page)).toBeVisible();
  const all = await places(page);
  const from = all.get(atlas.profile(source).short)!;
  const id = institutionId(atlas, anchor);
  const point = await page.evaluate((id) => window.releasePoint(id), id);
  expect(point?.exact).toBe(id);
  expect(point?.rounded).toBe(id);
  expect(point?.tiles.some((tile) => (tile.diameter ?? 0) > 0)).toBe(true);
  const place = { x: Math.round(point!.at.x), y: Math.round(point!.at.y) };
  const distance = gap(place, from);
  expect(distance).toBeGreaterThan(70);
  expect(await gestureOnMap(page, place)).toBe(true);
  await info.attach("archived separate station", {
    body: JSON.stringify({ source, target, from, id, place, distance }),
    contentType: "application/json",
  });
  await dissolveAtStation(page, place);
});

test("In den geöffneten Weg lässt sich an jeder Stelle hineinzoomen", async ({
  page,
}) => {
  await way.open(page);
  const { width, height, x, y } = (await net(page).boundingBox())!;
  for (const [u, v] of [
    [0.15, 0.2],
    [0.85, 0.7],
  ]) {
    await steps(page, "in", 4, { x: x + width * u, y: y + height * v });
    await isStillChosen(page, way.source());
    await expect(wayResult(page)).toBeVisible();
    await steps(page, "out", 4);
  }
});

test("Auch in der Bewegung entscheidet jedes Heranzoomen nur einmal", async ({
  page,
}) => {
  // Rendering the intermediate full-stock frames takes real wall time.
  test.setTimeout(60_000);
  await installClock(page);
  await page.goto(process.env.ATLAS_URL || (await releaseNativeUrl()));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await way.open(page);
  await steps(page, "out", 9);
  await isLeft(page);
  const place = await selection(page, way.source(), false, true);
  // One step follows the other while the net still comes out of the sky.
  await freeze(page);
  for (let i = 0; i < 8; i++) {
    await zoom(page, "in", place);
    await page.clock.runFor(60);
  }
  await page.clock.resume();
  await settled(page);
  await way.isOpen(page);
});

test("Eine unterbrochene Gesamtansicht lässt sich an der Auswahl wieder öffnen", async ({
  page,
}) => {
  await installClock(page);
  await page.goto(process.env.ATLAS_URL || (await releaseNativeUrl()));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await focus.open(page);
  await freeze(page);
  await page.getByRole("button", { name: /zur Startansicht$/ }).click();
  // Part of the way out into the sky.
  await page.clock.runFor(250);
  await zoom(page, "out");
  await page.clock.resume();
  await settled(page);
  await steps(page, "in", 6, await selection(page, focus.source()));
  await focus.isOpen(page);
});

test("Auch im kleinen Netz: anderswo gelöst, nach der Gesamtansicht wieder zu öffnen", async ({
  page,
}) => {
  await renderHistoricalAtlas(page);
  await choose(page, "SVN");
  await steps(page, "out", 2);
  const all = await places(page);
  const from = all.get("SVN")!;
  const [place] = [...all.values()].sort((a, b) => gap(b, from) - gap(a, from));
  await steps(page, "in", 3, place);
  await isLeft(page);
  await page.getByRole("button", { name: /zur Startansicht$/ }).click();
  await settled(page);
  await steps(page, "in", 4, (await places(page)).get("SVN")!);
  await expect(title(page)).toHaveText("SVN");
});

test("Zur Startansicht aus einem Weg mit normaler Bewegung", async ({
  page,
}) => {
  await page.setViewportSize(
    phone(page) ? { width: 375, height: 812 } : { width: 1264, height: 585 },
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(url);
  await way.open(page);
  await way.isOpen(page);
  await page.getByRole("button", { name: /zur Startansicht$/ }).click();
  await settled(page);
  await isLeft(page);
});
