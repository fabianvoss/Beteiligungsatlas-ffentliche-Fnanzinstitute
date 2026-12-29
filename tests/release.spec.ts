import { test, expect, type Page } from "@playwright/test";
import { observedUrl } from "./observed-url.ts";
import { anchor, star, stars, witness } from "./star-coordinates.ts";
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
import { assetWay } from "./stock.ts";

// Fokus und Weg lösen sich beim Herauszoomen nach derselben Regel (#133).

const chosen = "Brandkasse Hannover";
const selectedWay = assetWay(atlas, chosen, "VöV Rück", 8);
const saarWay = assetWay(atlas, "Sparkasse Saarbrücken", "BBS Saarland", 8);

const focus = {
  open: (page: Page) => choose(page, chosen),
  isOpen: async (page: Page) => {
    await expect(title(page)).toHaveText(chosen);
    await expect(wayResult(page)).toHaveCount(0);
  },
  lit: async () => [chosen],
};
const way = {
  open: (page: Page) => openWay(page, "Vermögen", chosen, selectedWay.target),
  isOpen: async (page: Page) => {
    await expect(wayResult(page)).toBeVisible();
    await expect(onWay(page)).toHaveCount(selectedWay.members);
  },
  lit: (page: Page) =>
    onWay(page).evaluateAll((all) =>
      all.map((el) => el.getAttribute("aria-label")!),
    ),
};
const kinds = { Fokus: focus, Weg: way };
const isLeft = async (page: Page) => {
  await expect(title(page)).toHaveText("Beziehungsnetz");
  await expect(wayResult(page)).toHaveCount(0);
  await expect(net(page).locator('[aria-pressed="true"]')).toHaveCount(0);
};

/** The head of the page still names the selection. */
const isStillChosen = (page: Page) => expect(title(page)).toHaveText(chosen);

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
/** Where the star of the selection stands. */
const selection = (page: Page) => star(page, chosen);
/** An institution in the picture, as far from the selection as there is one. */
async function faraway(page: Page) {
  const all = await stars(page);
  const from = anchor(all, chosen);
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
  await witness(page);
  // The screens the atlas is looked at most.
  await page.setViewportSize(
    phone(page) ? { width: 393, height: 663 } : { width: 1264, height: 585 },
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(await observedUrl());
});

for (const [kind, { open, isOpen, lit }] of Object.entries(kinds))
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
        if (far === "Halb") await expect(title(page)).toHaveText(chosen);
        else await isLeft(page);
        const { name, place } = await faraway(page);
        const before = await stars(page);
        const seen: number[] = [];
        let moved = false;
        for (let i = 0; i < 6; i++) {
          await steps(page, "in", 1, place);
          const now = await stars(page);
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
        await choose(page, "SV Saar");
        await back(page).click();
        await settled(page);
        await isOpen(page);
      });

      test(`${far} herausgezoomt und an der ausgewählten Institution heran: wieder geöffnet`, async ({
        page,
      }) => {
        await open(page);
        const before = await lit(page);
        await steps(page, "out", out);
        const place = await selection(page);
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
      const place = await selection(page);
      await steps(page, "in", 5, place);
      await isOpen(page);
    });

    test("Anderswo heran, wieder heraus und an der ausgewählten Institution heran: wieder geöffnet", async ({
      page,
    }) => {
      await open(page);
      await steps(page, "out", 4);
      const { place } = await faraway(page);
      await steps(page, "in", 1, place);
      await isLeft(page);
      await steps(page, "out", 2);
      const there = await selection(page);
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
      for (const name of await lit(page)) expect(after.has(name)).toBe(true);
      for (const [name, place] of after)
        expect(gap(before.get(name) ?? place, place), name).toBeLessThan(2);
      await steps(page, "out", 2);
      const { x, y, width } = (await net(page).boundingBox())!;
      await steps(page, "in", 2, { x: x + width * 0.8, y: y + 120 });
      await isStillChosen(page);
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
        await isStillChosen(page);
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
  await openWay(page, "Vermögen", "Sparkasse Saarbrücken", saarWay.target);
  await expect(onWay(page)).toHaveCount(saarWay.members);
  await steps(page, "out", 4);
  const all = await stars(page);
  const place = anchor(all, "SRV GmbH & Co. KG");
  expect(gap(place, anchor(all, "Sparkasse Saarbrücken"))).toBeGreaterThan(70);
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
    await isStillChosen(page);
    await expect(wayResult(page)).toBeVisible();
    await steps(page, "out", 4);
  }
});

test("Auch in der Bewegung entscheidet jedes Heranzoomen nur einmal", async ({
  page,
}) => {
  await installClock(page);
  await page.goto(await observedUrl());
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await way.open(page);
  await steps(page, "out", 9);
  await isLeft(page);
  const place = await selection(page);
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
  await page.goto(await observedUrl());
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await focus.open(page);
  await freeze(page);
  await page.getByRole("button", { name: /zur Startansicht$/ }).click();
  // Part of the way out into the sky.
  await page.clock.runFor(250);
  await zoom(page, "out");
  await page.clock.resume();
  await settled(page);
  await steps(page, "in", 6, await selection(page));
  await focus.isOpen(page);
});

test("Auch im kleinen Netz: anderswo gelöst, nach der Gesamtansicht wieder zu öffnen", async ({
  page,
}) => {
  await page.goto(`${await observedUrl()}?datenstand=nordlb-2025-12-31`);
  await choose(page, "SVN");
  await steps(page, "out", 2);
  const all = await stars(page);
  const from = anchor(all, "SVN");
  const [place] = [...all.values()].sort((a, b) => gap(b, from) - gap(a, from));
  await steps(page, "in", 3, place);
  await isLeft(page);
  await page.getByRole("button", { name: /zur Startansicht$/ }).click();
  await settled(page);
  await steps(page, "in", 4, await star(page, "SVN"));
  await expect(title(page)).toHaveText("SVN");
});

test("Zur Startansicht aus einem Weg mit normaler Bewegung", async ({
  page,
}) => {
  await page.setViewportSize(
    phone(page) ? { width: 375, height: 812 } : { width: 1264, height: 585 },
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(await observedUrl());
  await way.open(page);
  await way.isOpen(page);
  await page.getByRole("button", { name: /zur Startansicht$/ }).click();
  await settled(page);
  await isLeft(page);
});
