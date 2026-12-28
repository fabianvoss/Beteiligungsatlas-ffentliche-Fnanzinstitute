import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { gap } from "../src/point.ts";
import { net, phone, settled, zoom } from "./controls.ts";
import { collisions, places } from "./map.ts";

// Ohne Auswahl vergrößert sich die Karte wie ein Foto (#146), mit echtem
// Mausrad und echten Fingern und mit Bewegung.

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;

test.beforeEach(async ({ page }) => {
  // The screens the atlas is looked at most.
  await page.setViewportSize(
    phone(page) ? { width: 393, height: 663 } : { width: 1264, height: 585 },
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(url);
  await settled(page);
});

for (const name of ["SVN", "NORD/LB"])
  test(`An ${name} heran und wieder heraus: Alles bleibt an seinem Platz im Himmel`, async ({
    page,
  }) => {
    const home = await places(page);
    const star = home.get(name)!;
    // A mouse tells its place in whole pixels only.
    const finger = { x: Math.round(star.x), y: Math.round(star.y) };
    let before = home;
    let compared = 0;
    for (let step = 0; step < 14; step++) {
      await zoom(page, "in", finger);
      const now = await places(page);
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
    const again = await places(page);
    expect(again.size).toBe(home.size);
    for (const [id, at] of home)
      expect(gap(again.get(id)!, at), id).toBeLessThan(2);
  });

test("Ins Leere heran bleibt die Stelle unter dem Finger, und heraus steht wieder der ganze Himmel", async ({
  page,
}) => {
  const home = await places(page);
  const { x, y, width, height } = (await net(page).boundingBox())!;
  // In a corner of the sky nothing stands.
  const corner = { x: x + width * 0.06, y: y + height * 0.94 };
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
