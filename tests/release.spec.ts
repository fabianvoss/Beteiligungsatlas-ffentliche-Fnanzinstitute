import { test, expect, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";
import {
  choose,
  fingers,
  onWay,
  phone,
  settled,
  show,
  wayResult,
  zoom,
} from "./controls.ts";
import { places } from "./map.ts";

// Fokus und Weg lösen sich beim Herauszoomen nach derselben Regel (#133).

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;
// Its star is large enough to be a button in the whole sky as well.
const chosen = "Brandkasse Hannover";

type Point = { x: number; y: number };
const off = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const net = (page: Page) =>
  page.getByRole("region", { name: "Beteiligungsnetz" });
const title = (page: Page) => page.getByRole("heading", { level: 1 });
const back = (page: Page) =>
  page.getByRole("button", { name: "Zurück", exact: true });

async function openWay(page: Page, from: string, to: string) {
  await choose(page, from);
  await show(page, "Vermögen");
  const link = net(page).getByRole("button", { name: `${from} → ${to} · ` });
  // Where many lines meet, only the net at its other end offers this one.
  if (!(await link.count())) {
    await choose(page, to);
    await show(page, "Vermögen");
  }
  await link.dispatchEvent("click");
  await settled(page);
}
const kinds = [
  {
    kind: "Fokus",
    open: (page: Page) => choose(page, chosen),
    isOpen: async (page: Page) => {
      await expect(title(page)).toHaveText(chosen);
      await expect(wayResult(page)).toHaveCount(0);
    },
    lit: async () => [chosen],
  },
  {
    kind: "Weg",
    open: (page: Page) => openWay(page, chosen, "VöV Rück"),
    isOpen: async (page: Page) => {
      await expect(wayResult(page)).toBeVisible();
      await expect(onWay(page)).toHaveCount(8);
    },
    lit: (page: Page) =>
      onWay(page).evaluateAll((all) =>
        all.map((el) => el.getAttribute("aria-label")!),
      ),
  },
];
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
const selection = async (page: Page) => (await places(page)).get(chosen)!;
/** An institution in the picture, as far from the selection as there is one. */
async function faraway(page: Page) {
  const all = await places(page);
  const from = all.get(chosen)!;
  const { x, y, width, height } = (await net(page).boundingBox())!;
  const [[name, place]] = [...all]
    .filter(
      ([, at]) =>
        at.x > x + 70 &&
        at.x < x + width - 70 &&
        at.y > y + 50 &&
        at.y < y + height - 50,
    )
    .sort(([, a], [, b]) => off(b, from) - off(a, from));
  expect(off(place, from)).toBeGreaterThan(150);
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

for (const { kind, open, isOpen, lit } of kinds)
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
        const seen: number[] = [];
        for (let i = 0; i < 6; i++) {
          await steps(page, "in", 1, place);
          // Where many stand close, its star is no button for a while.
          const there = (await places(page)).get(name);
          if (there) seen.push(Math.round(off(there, place)));
        }
        expect(seen.length).toBeGreaterThan(2);
        expect(Math.max(...seen), name).toBeLessThan(10);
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
        expect(off(before.get(name) ?? place, place), name).toBeLessThan(2);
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
        for (const m of moved) expect(off(m, first)).toBeLessThan(1);
      }
    });
  });

test("An einer anderen Institution des Wegs löst er sich ebenso", async ({
  page,
}) => {
  await openWay(page, "Sparkasse Saarbrücken", "BBS Saarland");
  await expect(onWay(page)).toHaveCount(8);
  await steps(page, "out", 4);
  const all = await places(page);
  const place = all.get("SRV GmbH & Co. KG")!;
  expect(off(place, all.get("Sparkasse Saarbrücken")!)).toBeGreaterThan(70);
  await steps(page, "in", 6, place);
  await isLeft(page);
});

test("In den geöffneten Weg lässt sich an jeder Stelle hineinzoomen", async ({
  page,
}) => {
  await kinds[1].open(page);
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
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openWay(page, chosen, "VöV Rück");
  await steps(page, "out", 9);
  await isLeft(page);
  const place = await selection(page);
  // One step follows the other while the net still comes out of the sky.
  for (let i = 0; i < 8; i++) {
    await zoom(page, "in", place);
    await page.waitForTimeout(60);
  }
  await settled(page);
  await kinds[1].isOpen(page);
});
