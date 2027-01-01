import { test, expect } from "@playwright/test";
import {
  fingers,
  choose,
  settled,
  show,
  sightButton,
  zoom,
} from "./controls.ts";
import { collisions, named } from "./map.ts";
import { pathToFileURL } from "node:url";
import { holdingsNativeUrl } from "./holdings-native.ts";
import type {} from "./holdings-native-entry.ts";

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;

const sizes = (phone: boolean | undefined) =>
  phone
    ? [
        // An iPhone with the bars of its browser, then without.
        [393, 663],
        [393, 852],
        [360, 740],
      ]
    : [
        [1400, 900],
        [1100, 800],
      ];

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

// One test per window; each still checks every named institution and sight.
for (const [index, window] of ["großen", "kleinen"].entries())
  test(`Auch dichte Nachbarschaften sind im ${window} Fenster auf einen Blick lesbar`, async ({
    page,
  }, info) => {
    // The full BW round of every institution and sight takes 35–39 s on
    // Chromium and WebKit. Give only these two all-neighborhood tests headroom.
    test.setTimeout(90_000);
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    const toggle = sightButton(page);
    const [width, height] = sizes(info.project.use.hasTouch)[index];
    await page.setViewportSize({ width, height });
    for (const name of [
      "Brandkasse Hannover",
      "NORD/LB",
      "Land Niedersachsen",
      "LBBW",
      "DSGV e.V.",
      "VöV Rück",
      "SVN",
      "SVBW",
      "BWK",
      "Land Hessen",
      "BayernLB",
      "Landkreis Goslar",
      "Provinzial Kranken Hannover",
    ]) {
      await choose(page, name);
      const switchable = (await toggle.count()) > 0;
      const sights = ["Unmittelbar", "Einfluss", "Vermögen"] as const;
      for (const sight of switchable ? sights : sights.slice(0, 1)) {
        if (switchable) await show(page, sight);
        await expect
          .poll(() => collisions(page), {
            message: `${name} ${width}×${height} ${sight}`,
          })
          .toEqual([]);
      }
    }
  });

test("Bei sehr vielen Verbindungen bleibt das Netz geordnet und weist den Weg zu den Namen", async ({
  page,
}, info) => {
  // Sized before the page loads: WebKit's emulation otherwise keeps the old
  // height when it decides what is in the viewport.
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto(process.env.ATLAS_URL || (await holdingsNativeUrl()));
  const network = page.getByRole("region", { name: "Beteiligungsnetz" });
  await choose(page, "SVN");
  const hint = network.getByText(
    "Vergrößern zeigt mehr Namen, das Profil alle Verbindungen.",
  );
  await expect(hint).toBeVisible();
  // The hint covers no name.
  const line = (await hint.boundingBox())!;
  for (const name of await network.locator(".planet > span").all()) {
    const box = (await name.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(line.y + 0.5);
  }
  const symbols = network.locator(".planet:not(.fade)");
  const connections = Number(
    (
      await page.getByRole("region", { name: "Kurzvorschau" }).innerText()
    ).match(/(\d+) erfasste Verbindungen/)![1],
  );
  expect(connections).toBeGreaterThan(40);
  await expect(symbols).toHaveCount(connections + 1);
  // Dense stars may overlap in the overview. Every member remains actually
  // painted; exact controls for full symbols stay mandatory. The separate
  // sealed representative direct/SVN audit verifies each actual near identity.
  const opening = process.env.ATLAS_URL
    ? undefined
    : await page.evaluate(() => window.holdingsObserved());
  const cloud = opening?.cloud;
  if (cloud) {
    expect(cloud.positions.find((p) => p.id === opening!.focus)?.symbol).toBe(
      true,
    );
    expect(cloud.positions).toHaveLength(connections + 1);
    expect(new Set(cloud.positions.map((p) => p.id)).size).toBe(
      connections + 1,
    );
    expect(cloud.positions.every((p) => p.painted)).toBe(true);
    await info.attach("dense opening raw hits", {
      body: JSON.stringify(opening),
      contentType: "application/json",
    });
  }
  for (const symbol of await symbols.all()) {
    await expect(symbol).toBeInViewport({ ratio: 1 });
    const overviewStar =
      !!cloud && (await symbol.evaluate((el) => el.matches(".point")));
    if (overviewStar) continue;
    expect(
      await symbol.evaluate((el) => {
        const box = el.getBoundingClientRect();
        return el.contains(
          document.elementFromPoint(
            box.x + box.width / 2,
            box.y + box.height / 2,
          ),
        );
      }),
    ).toBe(true);
  }
  // Close enough, all in the picture carry their names, and the hint is gone.
  expect(await named(page)).toBeLessThan(0.6);
  for (let i = 0; i < 8 && (await hint.count()); i++) {
    await zoom(page, "in");
    await settled(page);
  }
  await expect(hint).toHaveCount(0);
  // From this close a small picture may show the middle of the net alone, so
  // look along to its neighbors.
  const box = (await network.boundingBox())!;
  const touch = await fingers(page, network, box.y + box.height / 2);
  const x = box.x + box.width / 2;
  for (let i = 0; i < 8 && Number.isNaN(await named(page)); i++) {
    await touch("touchStart", x + 50);
    for (const way of [20, -20, -50]) await touch("touchMove", x + way);
    await touch("touchEnd");
  }
  expect(await named(page)).toBe(1);
});

test("Ein Zahlenfeld führt zum Rechenweg und bleibt mit der Tastatur erreichbar", async ({
  page,
}) => {
  await page.goto(url);
  await page.setViewportSize({ width: 393, height: 852 });
  await choose(page, "Brandkasse Hannover");
  await show(page, "Vermögen");
  const figure = page.getByRole("button", {
    name: "Brandkasse Hannover → Provinzial Leben Hannover · ",
  });
  await figure.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Rechenweg" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toContainText(
    "Berechnete Beteiligung",
  );
});
