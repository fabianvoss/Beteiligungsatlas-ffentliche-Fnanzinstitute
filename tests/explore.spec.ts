import { test, expect } from "@playwright/test";
import { observedUrl } from "./observed-url.ts";
import { anchor, stars, witness } from "./star-coordinates.ts";
import { gap } from "../src/point.ts";
import { net, phone, settled, zoom } from "./controls.ts";
import { collisions, places } from "./map.ts";

// Ohne Auswahl vergrößert sich die Karte wie ein Foto (#146), mit echtem
// Mausrad und echten Fingern und mit Bewegung.

test.beforeEach(async ({ page }) => {
  await witness(page);
  // The screens the atlas is looked at most.
  await page.setViewportSize(
    phone(page) ? { width: 393, height: 663 } : { width: 1264, height: 585 },
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(await observedUrl());
  await settled(page);
});

for (const name of ["SVN", "NORD/LB"])
  test(`An ${name} heran und wieder heraus: Alles bleibt an seinem Platz im Himmel`, async ({
    page,
  }) => {
    const home = await stars(page);
    const star = anchor(home, name);
    // A mouse tells its place in whole pixels only.
    const finger = { x: Math.round(star.x), y: Math.round(star.y) };
    let before = home;
    let compared = 0;
    for (let step = 0; step < 14; step++) {
      await zoom(page, "in", finger);
      const now = await stars(page);
      const both = [...before.keys()].filter((id) => now.has(id));
      // As large as the picture has become, by the one furthest away.
      const far = both.sort(
        (a, b) => gap(before.get(b)!, finger) - gap(before.get(a)!, finger),
      )[0];
      const grown = gap(now.get(far)!, finger) / gap(before.get(far)!, finger);
      if (far !== name) expect(grown).toBeGreaterThan(1.1);
      expect(now.has(name)).toBe(true);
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
    for (let step = 0; step < 16; step++) await zoom(page, "out", finger);
    const again = await stars(page);
    expect(again.size).toBe(home.size);
    for (const [id, at] of home)
      expect(gap(anchor(again, id), at), id).toBeLessThan(2);
  });

test("Ins Leere heran bleibt die Stelle unter dem Finger, und heraus steht wieder der ganze Himmel", async ({
  page,
}) => {
  const home = await stars(page);
  const { x, y, width, height } = (await net(page).boundingBox())!;
  // In a corner of the sky nothing stands.
  const corner = { x: x + width * 0.06, y: y + height * 0.94 };
  expect(
    Math.min(...[...home.values()].map((p) => gap(p, corner))),
  ).toBeGreaterThan(15);
  for (let step = 0; step < 16; step++) await zoom(page, "in", corner);
  expect((await stars(page)).size).toBeLessThan(10);
  for (let step = 0; step < 18; step++) await zoom(page, "out", corner);
  const again = await stars(page);
  expect(again.size).toBe(home.size);
  for (const [id, at] of home)
    expect(gap(anchor(again, id), at), id).toBeLessThan(2);
});

// The production deployment cannot expose its private Picture. This is a
// supplementary local-browser test, not a substitute for remote acceptance.
if (!process.env.ATLAS_URL)
  test("Der gemalte Himmel enthält Sterne, die keine Schaltflächen sind", async ({
    page,
  }) => {
    const painted = await stars(page);
    const buttons = await places(page);
    expect(
      [...painted.keys()].filter((name) => !buttons.has(name)).length,
    ).toBeGreaterThan(0);
    expect(() => anchor(painted, "Not an institution")).toThrow(
      "Required painted anchor missing",
    );
    // Match independent DOM coordinates wherever both witnesses exist.
    const both = [...buttons].filter(([name]) => painted.has(name));
    expect(both.length).toBeGreaterThan(0);
    for (const [name, point] of both)
      expect(gap(point, anchor(painted, name)), name).toBeLessThan(1);
  });
