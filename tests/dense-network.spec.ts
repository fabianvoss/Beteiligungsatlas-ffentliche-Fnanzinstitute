import { test, expect, type Page } from "@playwright/test";
import { zoom } from "./controls.ts";
import { pathToFileURL } from "node:url";

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;

/**
 * What covers a name, a figure or the middle of a place to tap in the focused
 * net, or reaches out of the picture.
 */
function collisions(page: Page) {
  return page.evaluate(async () => {
    const frame = () => new Promise(requestAnimationFrame);
    await frame();
    await frame();
    const boxes = (selector: string) =>
      [...document.querySelectorAll<HTMLElement>(selector)]
        .filter((el) => el.checkVisibility({ visibilityProperty: true }))
        .map((el) => ({
          el,
          text: el.getAttribute("aria-label") || el.textContent,
          box: el.getBoundingClientRect(),
        }));
    const view = document.querySelector(".viewport")!.getBoundingClientRect();
    const names = boxes(".planet:not(.fade) > span:not(.map-tooltip)");
    const figures = boxes(".quote:not(.unlabeled)");
    const symbols = boxes(".planet");
    // The legend and the zoom lie on top of the net on wide screens.
    const panels = boxes(".legend, .zoom");
    const all = [...names, ...figures, ...symbols, ...panels];
    const found: string[] = [];
    // Every figure and every place to tap a line is on top at its middle.
    for (const { el, text, box } of boxes(".quote")) {
      const top = document.elementFromPoint(
        box.x + box.width / 2,
        box.y + box.height / 2,
      );
      // Below the window there is nothing to hit until the page scrolls.
      if (top && !el.contains(top)) found.push(`${text} ist verdeckt`);
    }
    for (const item of [...names, ...figures]) {
      const { box, el, text } = item;
      if (
        box.left < Math.max(0, view.left) - 0.5 ||
        box.right > Math.min(innerWidth, view.right) + 0.5 ||
        box.top < view.top - 0.5 ||
        box.bottom > view.bottom + 0.5
      )
        found.push(`${text} ragt hinaus`);
      for (const other of all) {
        if (other === item || other.el === el.closest(".planet")) continue;
        const x =
            Math.min(box.right, other.box.right) -
            Math.max(box.left, other.box.left),
          y =
            Math.min(box.bottom, other.box.bottom) -
            Math.max(box.top, other.box.top);
        if (x > 0.5 && y > 0.5) found.push(`${text} auf ${other.text}`);
      }
    }
    return found;
  });
}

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

// One test per window, so that each stays within the time of a single test.
for (const [index, window] of ["großen", "kleinen"].entries())
  test(`Auch dichte Nachbarschaften sind im ${window} Fenster auf einen Blick lesbar`, async ({
    page,
  }, info) => {
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    const search = page.getByRole("searchbox");
    const toggle = page.getByRole("button", {
      name: "Mittelbare Beteiligungen anzeigen",
    });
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
      await search.fill(name);
      await search.press("Enter");
      const switchable = (await toggle.count()) > 0;
      for (const pressed of switchable ? ["false", "true"] : ["false"]) {
        if (switchable) {
          if ((await toggle.getAttribute("aria-pressed")) !== pressed)
            await toggle.click();
          await expect(toggle).toHaveAttribute("aria-pressed", pressed);
        }
        await expect
          .poll(() => collisions(page), {
            message: `${name} ${width}×${height} ${pressed}`,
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
  await page.goto(url);
  const network = page.getByRole("region", { name: "Beteiligungsnetz" });
  const search = page.getByRole("searchbox");
  await search.fill("SVN");
  await search.press("Enter");
  const hint = network.getByText(
    "Vergrößern zeigt mehr Namen, das Profil alle Verbindungen.",
  );
  await expect(hint).toBeVisible();
  // The hint covers no name.
  const line = (await hint.boundingBox())!;
  for (const name of await network
    .locator(".planet:not(.fade) > span:not(.map-tooltip)")
    .filter({ visible: true })
    .all()) {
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
  // Every neighbor is in the picture and can be tapped.
  for (const symbol of await symbols.all()) {
    await expect(symbol).toBeInViewport({ ratio: 1 });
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
  const names = network
    .locator(".planet:not(.fade) > span:not(.map-tooltip)")
    .filter({ visible: true });
  const before = await names.count();
  for (let i = 0; i < 4; i++) await zoom(page, "in");
  await expect.poll(() => names.count()).toBeGreaterThan(before + 5);
});

test("Ein Zahlenfeld in der Spalte führt zum Rechenweg und bleibt mit der Tastatur erreichbar", async ({
  page,
}) => {
  await page.goto(url);
  await page.setViewportSize({ width: 393, height: 852 });
  await page.getByRole("searchbox").fill("Brandkasse Hannover");
  await page.getByRole("searchbox").press("Enter");
  await page
    .getByRole("button", { name: "Mittelbare Beteiligungen anzeigen" })
    .click();
  const figure = page.getByRole("button", {
    name: "Brandkasse Hannover → Provinzial Leben Hannover · ",
  });
  await figure.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toContainText(
    "Berechnete Beteiligung",
  );
});
