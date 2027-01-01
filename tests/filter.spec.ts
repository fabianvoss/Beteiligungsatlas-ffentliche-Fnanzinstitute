import { expect, test, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { settled, sightButton, wayResult, zoom, pan } from "./controls.ts";
import { example } from "./example.ts";
import { renderAtlas } from "./render.ts";

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;

const trigger = (page: Page) =>
  page.getByRole("button", { name: /^Filter(?:$|:)/ });
const panel = (page: Page) =>
  page.getByRole("region", { name: "Institutionen filtern" });
const remove = (page: Page) =>
  page.getByRole("button", { name: "Alles aufheben" });

for (const [width, height] of [
  [393, 663],
  [820, 650],
  [1264, 585],
]) {
  test.describe(`Filter bei ${width} × ${height}`, () => {
    // A cold full stock plus the complete pointer and keyboard sequence.
    test.describe.configure({ timeout: 90_000 });
    test.use({
      viewport: { width, height },
      reducedMotion: "reduce",
      hasTouch: width < 761,
    });

    test("öffnet die Legende und merkt, nennt und löscht die Wahl", async ({
      page,
    }) => {
      await page.goto(url);
      await settled(page);
      const button = trigger(page);
      if (width < 761) await button.tap();
      else if (width === 820) await button.click();
      else await button.press("Enter");
      const groups = panel(page).getByRole("button", { name: /, [\d.]+$/ });
      await expect(groups).toHaveCount(6);
      await expect(groups.first()).toBeFocused();
      const bounds = (await panel(page).boundingBox())!;
      const firstGroup = (await groups.nth(0).boundingBox())!;
      const nextGroup = (await groups.nth(1).boundingBox())!;
      if (width <= 760) {
        expect(bounds.width).toBe(width);
        expect(bounds.y + bounds.height).toBe(height);
        expect(nextGroup.x).toBeGreaterThan(firstGroup.x);
        expect(nextGroup.y).toBe(firstGroup.y);
      } else {
        expect(bounds.width).toBe(246);
        expect(nextGroup.x).toBe(firstGroup.x);
        expect(nextGroup.y).toBeGreaterThan(firstGroup.y);
      }
      for (const control of await panel(page).getByRole("button").all()) {
        const rect = await control.boundingBox();
        expect(rect!.height).toBeGreaterThanOrEqual(44);
        expect(rect!.width).toBeGreaterThanOrEqual(44);
        expect(rect!.x).toBeGreaterThanOrEqual(0);
        expect(rect!.y + rect!.height).toBeLessThanOrEqual(height);
      }
      const bank = panel(page).getByRole("button", { name: /^Banken, \d/ });
      if (width < 761) await bank.tap();
      else await bank.click();
      await expect(bank).toHaveAttribute("aria-pressed", "true");
      await expect(bank.getByText(/^\d/)).toBeVisible();
      const insurer = panel(page).getByRole("button", {
        name: /^Versicherer, \d/,
      });
      await bank.press("Tab");
      await expect(insurer).toBeFocused();
      await insurer.press("Space");
      await insurer.press("Escape");
      await expect(button).toBeFocused();
      await expect(button).toHaveText("Banken, Versicherer");
      await expect(button).toHaveAccessibleName("Filter: Banken, Versicherer");

      await button.press("Enter");
      await panel(page)
        .getByRole("button", { name: /^Verbände, / })
        .press("Space");
      await page.keyboard.press("Escape");
      await expect(button).toHaveText("3 Arten");
      await expect(button).toHaveAccessibleName(
        "Filter: Verbände, Banken, Versicherer",
      );

      await remove(page).click();
      await expect(button).toBeFocused();
      await expect(button).toHaveAccessibleName("Filter");

      await button.click();
      await bank.press("Space");
      await remove(page).click();
      await expect(bank).toHaveAttribute("aria-pressed", "false");
      await expect(panel(page)).toBeVisible();
      const net = page.getByRole("region", { name: "Beteiligungsnetz" });
      const boundsOfMap = (await net.boundingBox())!;
      const clearMap = { x: width / 2, y: boundsOfMap.y + 110 };
      await zoom(page, "in", clearMap);
      await settled(page);
      await pan(page, clearMap, { x: clearMap.x + 30, y: clearMap.y - 20 });
      await settled(page);
      await expect(panel(page)).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Gesamtansicht" }),
      ).toBeVisible();
    });
  });
}

test.describe("Filter und vollständige Netze", () => {
  test.use({ viewport: { width: 1264, height: 585 }, reducedMotion: "reduce" });
  test("behält alle Positionen und Größen und ein blasser Stern bleibt antippbar", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 900 });
    await renderAtlas(page, example);
    await settled(page);
    const net = page.getByRole("region", { name: "Beteiligungsnetz" });
    const stars = () =>
      net
        .locator(".planet")
        .evaluateAll((buttons) =>
          buttons.map((button) => [
            button.getAttribute("aria-label"),
            button.classList.contains("point"),
            button.getBoundingClientRect().toJSON(),
          ]),
        );
    const faded = net.getByRole("button", { name: "Bank B", exact: true });
    const land = panel(page).getByRole("button", {
      name: /^Bund und Länder, /,
    });
    const ordinary = await stars();
    expect(ordinary).toHaveLength(5);
    await trigger(page).click();
    await land.click();
    await settled(page);
    expect(await stars()).toEqual(ordinary);

    await remove(page).click();
    await page.keyboard.press("Escape");
    const search = page.getByRole("searchbox");
    await search.fill("Bank B");
    await search.press("Enter");
    await settled(page);
    const release = page.getByRole("button", { name: "Auswahl aufheben" });
    await release.click();
    await settled(page);
    await expect(faded.locator("span")).toHaveText("Bank B");
    const ordinaryBank = await faded.boundingBox();

    await trigger(page).click();
    await land.click();
    await page.keyboard.press("Escape");
    await settled(page);
    await expect(faded.locator("span")).toHaveCount(0);
    const box = (await faded.boundingBox())!;
    expect(box).toEqual(ordinaryBank);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.getByRole("heading", { name: "Bank B" })).toBeVisible();
    await expect(trigger(page)).toHaveAccessibleName(/Bund und Länder.*ruht/);
    await release.click();
    await settled(page);
    await expect(trigger(page)).toHaveAccessibleName("Filter: Bund und Länder");
    await expect(faded).toBeVisible();
    await expect(faded.locator("span")).toHaveCount(0);
    await remove(page).click();
    await settled(page);
    await expect(faded.locator("span")).toHaveText("Bank B");
  });

  test("findet Verblasste, ruht im Netz und im Weg und kehrt beim Herauszoomen zurück", async ({
    page,
  }) => {
    await page.goto(url);
    await settled(page);
    const button = trigger(page);
    await button.click();
    await panel(page)
      .getByRole("button", { name: /^Banken, / })
      .click();
    await page.keyboard.press("Escape");
    await settled(page);
    const search = page.getByRole("searchbox");
    await search.fill("Öffentliche Leben Oldenburg");
    await search.press("Enter");
    await settled(page);
    await expect(button).toHaveAccessibleName(/Banken.*ruht/);
    const net = page.getByRole("region", { name: "Beteiligungsnetz" });
    const from = (name: string) =>
      net.getByRole("button", {
        name: `${name} → Öffentliche Leben Oldenburg · `,
      });
    await sightButton(page).click();
    await expect(from("Brandkasse Hannover")).toHaveText("90,00 %");
    await expect(from("Land Niedersachsen")).toHaveText("10,00 %");
    await sightButton(page).click();
    await expect(from("Brandkasse Hannover")).toHaveText("72,00 %");
    await expect(from("Land Niedersachsen")).toHaveText("19,00 %");
    await expect(from("SVN")).toHaveText("9,00 %");
    await from("Brandkasse Hannover").click();
    await expect(wayResult(page)).toBeVisible();
    await expect(button).toHaveAccessibleName(/Banken.*ruht/);
    for (let step = 0; step < 12 && (await wayResult(page).count()); step++) {
      await zoom(page, "out");
      await settled(page);
    }
    await expect(wayResult(page)).toHaveCount(0, { timeout: 10_000 });
    await expect(button).toHaveAccessibleName("Filter: Banken");
    await button.click();
    await expect(
      panel(page).getByRole("button", { name: /^Banken, / }),
    ).toHaveAttribute("aria-pressed", "true");
  });
});
