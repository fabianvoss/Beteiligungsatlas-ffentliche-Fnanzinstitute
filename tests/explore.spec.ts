import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { gap } from "../src/point.ts";
import { net, phone, settled, zoom } from "./controls.ts";
import { collisions, places } from "./map.ts";
import { atlas } from "../src/model.ts";
import { institutionId } from "./stock.ts";
import { releaseNativeUrl } from "./release-native.ts";
import type {} from "./release-native-entry.ts";
import type { Page } from "@playwright/test";

// A crowded whole-sky star is painted even without an accessible DOM button.
// Track the actual painted positions by exact institution ID, not just the
// subset with buttons. The published-page diagnostic retains its DOM view.
async function paintedPlaces(page: Page) {
  await settled(page);
  return new Map(
    (await page.evaluate(() => window.releaseZoom())).points.map((p) => [
      p.id,
      { x: p.x, y: p.y },
    ]),
  );
}

// Ohne Auswahl vergrößert sich die Karte wie ein Foto (#146), mit echtem
// Mausrad und echten Fingern und mit Bewegung.

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;

test.beforeEach(async ({ page }, info) => {
  // The screens the atlas is looked at most.
  await page.setViewportSize(
    phone(page) ? { width: 393, height: 663 } : { width: 1264, height: 585 },
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(
    !process.env.ATLAS_URL && info.title.startsWith("An ")
      ? await releaseNativeUrl()
      : url,
  );
  await settled(page);
});

for (const name of ["SVN", "NORD/LB"])
  test(`An ${name} heran und wieder heraus: Alles bleibt an seinem Platz im Himmel`, async ({
    page,
  }) => {
    const observed = !process.env.ATLAS_URL;
    const id = observed ? institutionId(atlas, name) : name;
    const positions = observed ? paintedPlaces : places;
    const home = await positions(page);
    const star = home.get(id);
    expect(star, `Gemalte Institution ${name}`).toBeDefined();
    if (!star) throw Error(`Missing opening star ${name}`);
    if (observed) {
      const point = await page.evaluate((id) => window.releasePoint(id), id);
      expect(point?.id).toBe(id);
      expect(
        point?.tiles.some(
          (t) => t.kind === point.kind && (t.diameter ?? 0) > 0,
        ),
      ).toBe(true);
      expect([...home.keys()].sort()).toEqual(
        atlas.graph.institutions.map((item) => item.id).sort(),
      );
    }
    // A mouse tells its place in whole pixels only.
    const finger = { x: Math.round(star.x), y: Math.round(star.y) };
    let before = home;
    let beforeScale = observed
      ? await page.evaluate(() => window.releaseZoom().k)
      : 0;
    let compared = 0;
    for (let step = 0; step < 14; step++) {
      await zoom(page, "in", finger);
      const now = await positions(page);
      const both = [...before.keys()].filter((id) => now.has(id));
      // As large as the picture has become, by the one furthest away.
      const far = both.sort(
        (a, b) => gap(before.get(b)!, finger) - gap(before.get(a)!, finger),
      )[0];
      const growth = gap(now.get(far)!, finger) / gap(before.get(far)!, finger);
      // When all other stars are outside this crop, the anchored point cannot
      // measure a ratio of distances. The actual camera scale still can.
      let grown = growth;
      if (observed) {
        const scale = await page.evaluate(() => window.releaseZoom().k);
        grown = scale / beforeScale;
        if (far === id) expect(grown).toBeGreaterThanOrEqual(1);
        beforeScale = scale;
      }
      if (far !== id) expect(growth).toBeGreaterThan(1.1);
      expect(now.has(id)).toBe(true);
      for (const id of both) {
        const [a, b] = [before.get(id)!, now.get(id)!];
        const there = {
          x: finger.x + (a.x - finger.x) * grown,
          y: finger.y + (a.y - finger.y) * grown,
        };
        expect(gap(b, there), `${id}, Schritt ${step + 1}`).toBeLessThan(3);
        compared++;
      }
      expect(await collisions(page), `Schritt ${step + 1}`).toEqual([]);
      before = now;
    }
    expect(compared).toBeGreaterThan(100);
    await expect(
      net(page).getByRole("button", { name, exact: true }).locator("span"),
    ).toBeVisible();
    if (observed) {
      const point = await page.evaluate((id) => window.releasePoint(id), id);
      expect(point?.exact).toBe(id);
      expect(point?.rounded).toBe(id);
      expect(point?.name).toBe(name);
      expect(
        point?.tiles.some(
          (t) => t.kind === point.kind && t.symbol && (t.diameter ?? 0) > 0,
        ),
      ).toBe(true);
    }
    for (let step = 0; step < 16; step++) await zoom(page, "out", finger);
    const again = await positions(page);
    expect(again.size).toBe(home.size);
    for (const [id, at] of home)
      expect(gap(again.get(id)!, at), id).toBeLessThan(2);
  });

test("Ins Leere heran bleibt die Stelle unter dem Finger, und heraus steht wieder der ganze Himmel", async ({
  page,
}) => {
  const home = await places(page);
  const map = net(page);
  const { x, y, width, height } = (await map.boundingBox())!;
  // On a phone both fingers start above the filter button.
  const corner = {
    x: x + width * 0.06,
    y: y + height * (phone(page) ? 0.88 : 0.94),
  };
  expect(
    await map.evaluate(
      (element, at) => element.contains(document.elementFromPoint(at.x, at.y)),
      corner,
    ),
  ).toBe(true);
  expect(
    Math.min(...[...home.values()].map((p) => gap(p, corner))),
  ).toBeGreaterThan(15);
  for (let step = 0; step < 16; step++) await zoom(page, "in", corner);
  expect((await places(page)).size).toBeLessThan(10);
  for (let step = 0; step < 18; step++) await zoom(page, "out", corner);
  const again = await places(page);
  expect(again.size).toBe(home.size);
  for (const [id, at] of home)
    expect(gap(again.get(id)!, at), id).toBeLessThan(2);
});
