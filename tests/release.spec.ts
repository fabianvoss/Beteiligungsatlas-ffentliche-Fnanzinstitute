import { test, expect, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { gap, type Point } from "../src/point.ts";
import {
  back,
  choose,
  fingers,
  freeze,
  net,
  onWay,
  openWay,
  phone,
  settled,
  title,
  installClock,
  wayResult,
  zoom,
} from "./controls.ts";
import { places } from "./map.ts";
import { atlas } from "../src/model.ts";
import { institutionId } from "./stock.ts";
import { direction, separate, sky } from "../src/sky.ts";

// Fokus und Weg lösen sich beim Herauszoomen nach derselben Regel (#133).

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;
// Its star may lose its button in the growing whole sky.
const chosen = "Brandkasse Hannover";

// Keep the familiar way while it still has at least eight distinct stations.
// A documented change in the capital relationships can remove a previous way;
// choose a deterministic alternative of at least the same complexity.
// Expected names come from the public calculation, never the displayed map.
type ReleaseWay = { source: string; target: string; members: string[] };

function releaseWay(
  from: string,
  preferred: string,
  required?: string,
): ReleaseWay | undefined {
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
    .filter(
      ({ members }) =>
        members.length >= 8 && (!required || members.includes(required)),
    );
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
const saarWay = releaseWay(
  "Sparkasse Saarbrücken",
  "BBS Saarland",
  "SRV GmbH & Co. KG",
);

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
/**
 * The upper canvas paints stars with a white center fading into a colored
 * halo (the lower canvas carries clouds). On the tooltip's measured y,
 * find bounded, distinct bright cores, measuring their pixel-run midpoints.
 * Read backing pixels, then convert their centers to viewport CSS coordinates.
 */
async function edgeStarCores(
  page: Page,
  seed: Point,
  starY: number,
  leftEdge: boolean,
): Promise<Point[]> {
  return net(page)
    .locator("canvas")
    .nth(1)
    .evaluate(
      (canvas: HTMLCanvasElement, { seed, starY, leftEdge }) => {
        const rect = canvas.getBoundingClientRect();
        const sx = canvas.width / rect.width;
        const sy = canvas.height / rect.height;
        const row = Math.floor((starY - rect.top) * sy);
        const margin = Math.min(rect.width / 2, 128);
        const edge = leftEdge ? rect.left + margin : rect.right - margin;
        const start = Math.max(
          0,
          Math.floor(
            (Math.max(seed.x - 24, leftEdge ? rect.left : edge) - rect.left) *
              sx,
          ),
        );
        const end = Math.min(
          canvas.width,
          Math.ceil(
            (Math.min(seed.x + 24, leftEdge ? edge : rect.right) - rect.left) *
              sx,
          ),
        );
        if (row < 0 || row >= canvas.height || end - start < 3) return [];
        const rgba = canvas
          .getContext("2d")!
          .getImageData(start, row, end - start, 1).data;
        // The sprite's center is white and opaque before the star's paint
        // alpha is applied. Require both brightness and opacity, not just RGB.
        const core = (i: number) =>
          Math.min(rgba[4 * i], rgba[4 * i + 1], rgba[4 * i + 2]) >= 240 &&
          rgba[4 * i + 3] >= 128;
        const centers: Point[] = [];
        for (let i = 0; i < end - start;) {
          if (!core(i)) {
            i++;
            continue;
          }
          const first = i++;
          while (i < end - start && core(i)) i++;
          // A core truncated by the image or search bounds has no measured
          // midpoint. Do not invent a center from its visible half.
          if (first === 0 || i === end - start) continue;
          centers.push({
            x: rect.left + (start + (first + i) / 2) / sx,
            y: starY,
          });
        }
        return centers;
      },
      { seed, starY, leftEdge },
    );
}

/** A projection only locates the search; the visible map must identify the star. */
async function skyStar(page: Page, source: string): Promise<Point> {
  const view = net(page);
  const { x, y, width, height } = (await view.boundingBox())!;
  // The screens in this spec use scale 1, as in the sky measurement in atlas.spec.
  const map = sky(atlas.graph, width > height ? 1.8 : 0.75, (id) =>
    direction(atlas.landsOf(id)),
  );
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
    // The tooltip gives the star's y even when its x is clamped. Read the
    // visible upper canvas in that case, not the projected x or tooltip edge.
    const clamped = shown.left <= margin || shown.left >= width - margin;
    if (clamped) {
      const candidates = await edgeStarCores(
        page,
        seed,
        y + shown.top,
        shown.left <= margin,
      );
      const confirmedCenters: Point[] = [];
      const confirms = async (point: Point) => {
        if (!(await legal(point))) return false;
        await page.mouse.move(0, 0);
        await expect(tooltip).toHaveCount(0);
        const confirmed = await hint(point);
        return (
          confirmed?.text === source &&
          confirmed.left === shown.left &&
          confirmed.top === shown.top
        );
      };
      for (const at of candidates) {
        if (gap(at, seed) > 24 || !(await confirms(at))) continue;
        if (!(await confirms({ x: Math.round(at.x), y: Math.round(at.y) })))
          continue;
        confirmedCenters.push(at);
      }
      if (confirmedCenters.length !== 1)
        throw new Error(
          `No unique visible edge-star center: ${source}; seed ${JSON.stringify(seed)}, ` +
            `tooltip ${JSON.stringify(shown)}, pixel centers ${JSON.stringify(candidates)}, ` +
            `re-hit ${JSON.stringify(confirmedCenters)}`,
        );
      const [at] = confirmedCenters;
      await page.mouse.move(0, 0);
      console.log("Release edge star", source, { seed, shown, candidates, at });
      return at;
    }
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

/** Where the star of the selection stands. Never zoom at the default center. */
async function selection(page: Page, source: string, fullSky = false) {
  const at = (await places(page)).get(source);
  if (at) return at;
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
test.beforeEach(async ({ page }) => {
  // The screens the atlas is looked at most.
  await page.setViewportSize(
    phone(page) ? { width: 393, height: 663 } : { width: 1264, height: 585 },
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(url);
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
        const seen: number[] = [];
        let moved = false;
        for (let i = 0; i < 6; i++) {
          await steps(page, "in", 1, place);
          const now = await places(page);
          moved ||= [...now].some(
            ([other, at]) =>
              other !== name &&
              before.has(other) &&
              gap(at, before.get(other)!) > 5,
          );
          // Where many stand close, its star is no button for a while.
          const there = now.get(name);
          if (there) seen.push(Math.round(gap(there, place)));
        }
        expect(moved, "A pinch actually enlarged the map").toBe(true);
        expect(seen.length).toBeGreaterThan(2);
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
        const before = await lit();
        await steps(page, "out", out);
        const place = await selection(page, source(), far === "Ganz");
        // About as far as it was at first.
        await steps(page, "in", 4, place);
        for (let i = 4; i < out && !(await isWhole(page, before)); i++)
          await steps(page, "in", 1, place);
        await isOpen(page);
        expect(await isWhole(page, before)).toBe(true);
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
    }) => {
      await open(page);
      await steps(page, "out", 4);
      const { place } = await faraway(page, source());
      await steps(page, "in", 1, place);
      await isLeft(page);
      await steps(page, "out", 2);
      const there = await selection(page, source());
      await steps(page, "in", 6, there);
      await isOpen(page);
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

test("An einer anderen Institution des Wegs löst er sich ebenso", async ({
  page,
}) => {
  const route = requireWay(
    saarWay,
    "Sparkasse Saarbrücken via SRV GmbH & Co. KG, at least eight stations",
  );
  await openWay(page, "Vermögen", route.source, route.target);
  await expectWayMembers(page, route.members);
  await steps(page, "out", 4);
  const all = await places(page);
  const place = all.get("SRV GmbH & Co. KG")!;
  expect(gap(place, all.get(route.source)!)).toBeGreaterThan(70);
  await steps(page, "in", 6, place);
  await isLeft(page);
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
  await installClock(page);
  await page.goto(url);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await way.open(page);
  await steps(page, "out", 9);
  await isLeft(page);
  const place = await selection(page, way.source());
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
  await page.goto(url);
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
  await page.goto(`${url}?datenstand=nordlb-2025-12-31`);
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
