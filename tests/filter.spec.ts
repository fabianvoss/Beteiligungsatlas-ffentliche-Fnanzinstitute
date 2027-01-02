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
const region = (page: Page) =>
  panel(page).getByRole("combobox", { name: "Bundesland" });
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
      browserName,
    }, { project }) => {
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
      await groups.first().press("Shift+Tab");
      const land = region(page);
      await expect(land).toBeFocused();
      const landBox = (await land.boundingBox())!;
      expect(landBox.height).toBeGreaterThanOrEqual(44);
      expect(landBox.width).toBeGreaterThanOrEqual(44);
      await land.selectOption({ label: "Niedersachsen" });
      await insurer.press("Space");
      await insurer.press("Escape");
      await expect(button).toHaveText("Versicherer · Niedersachsen");
      await expect(button).toHaveAccessibleName(
        "Filter: Versicherer · Niedersachsen",
      );
      const labelFits = await button.locator("span").evaluate((label) => {
        const { left, right, top, bottom } = label.getBoundingClientRect();
        return (
          label.scrollWidth <= label.clientWidth &&
          label.scrollHeight <= label.clientHeight &&
          left >= 0 &&
          right <= innerWidth &&
          top >= 0 &&
          bottom <= innerHeight
        );
      });
      expect(labelFits).toBe(true);
      await expect(
        page
          .getByRole("status")
          .filter({ hasText: "Versicherer · Niedersachsen" }),
      ).toHaveText("Filter: Versicherer · Niedersachsen");
      await button.press("Enter");
      await expect(land).toHaveValue("ni");
      await land.selectOption({ label: "Ganz Deutschland" });
      await expect(insurer).toHaveAttribute("aria-pressed", "true");
      await land.selectOption({ label: "Niedersachsen" });
      await remove(page).click();
      await expect(land).toHaveValue("");
      await expect(insurer).toHaveAttribute("aria-pressed", "false");
      await expect(bank).toHaveAttribute("aria-pressed", "false");
      await expect(panel(page)).toBeVisible();
      const net = page.getByRole("region", { name: "Beteiligungsnetz" });
      const boundsOfMap = (await net.boundingBox())!;
      const clearMap = { x: width / 2, y: boundsOfMap.y + 110 };
      // Wide viewports still offer zoom buttons on mobile WebKit, where the
      // browser does not support a mouse wheel event.
      const noWheel =
        width > 760 && browserName === "webkit" && project.use.isMobile;
      await zoom(page, "in", noWheel ? undefined : clearMap);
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
    const landChoice = region(page);
    const land = panel(page).getByRole("button", {
      name: /^Bund und Länder, /,
    });
    const ordinary = await stars();
    expect(ordinary).toHaveLength(5);
    await trigger(page).click();
    await expect(landChoice).toHaveValue("");
    await landChoice.selectOption({ label: "Land" });
    await settled(page);
    expect(await stars()).toEqual(ordinary);
    await expect(land).toHaveAccessibleName("Bund und Länder, 1");
    await expect(
      panel(page).getByRole("button", { name: "Gesellschaften, 0" }),
    ).toBeVisible();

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
    await landChoice.selectOption({ label: "Land" });
    await land.click();
    await page.keyboard.press("Escape");
    await settled(page);
    await expect(faded.locator("span")).toHaveCount(0);
    const box = (await faded.boundingBox())!;
    expect(box).toEqual(ordinaryBank);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.getByRole("heading", { name: "Bank B" })).toBeVisible();
    await expect(trigger(page)).toHaveAccessibleName(
      /Bund und Länder · Land.*ruht/,
    );
    await release.click();
    await settled(page);
    await expect(trigger(page)).toHaveAccessibleName(
      "Filter: Bund und Länder · Land",
    );
    await expect(faded).toBeVisible();
    await expect(faded.locator("span")).toHaveCount(0);
    await remove(page).click();
    await settled(page);
    await expect(faded.locator("span")).toHaveText("Bank B");
  });

  test("findet Verblasste, ruht im Netz und im Weg und kehrt beim Herauszoomen zurück", async ({
    page,
  }) => {
    // Both computed nets and the return from the way use the full stock.
    test.setTimeout(60_000);
    await page.goto(url);
    await settled(page);
    const button = trigger(page);
    await button.click();
    await region(page).selectOption({ label: "Sachsen-Anhalt" });
    await panel(page)
      .getByRole("button", { name: /^Banken, / })
      .click();
    await page.keyboard.press("Escape");
    await settled(page);
    const search = page.getByRole("searchbox");
    await search.fill("Öffentliche Leben Oldenburg");
    await search.press("Enter");
    await settled(page);
    await expect(button).toHaveAccessibleName(/Banken · Sachsen-Anhalt.*ruht/);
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
    // The known holders receive their share of the SVN's 9 %. The remainder
    // is 34.16 % of that share, rounded to 3.07 percentage points.
    await expect(from("SVN")).toHaveText("3,07 % Halter nicht bekannt");
    await from("Brandkasse Hannover").click();
    await expect(wayResult(page)).toBeVisible();
    await expect(button).toHaveAccessibleName(/Banken · Sachsen-Anhalt.*ruht/);
    for (let step = 0; step < 12 && (await wayResult(page).count()); step++) {
      await zoom(page, "out");
      await settled(page);
    }
    await expect(wayResult(page)).toHaveCount(0, { timeout: 10_000 });
    await expect(button).toHaveAccessibleName(
      "Filter: Banken · Sachsen-Anhalt",
    );
    await button.click();
    await expect(
      panel(page).getByRole("button", { name: /^Banken, / }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(region(page)).toHaveValue("st");
  });
});

test("bietet alle 16 Länder mit ihren jeweiligen Anzahlen", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const { atlas } = await import("../src/model.ts");
  const { counts, groupNames } = await import("../src/highlight.ts");
  const countries = [
    ["bw", "Baden-Württemberg"],
    ["by", "Bayern"],
    ["be", "Berlin"],
    ["bb", "Brandenburg"],
    ["hb", "Bremen"],
    ["hh", "Hamburg"],
    ["he", "Hessen"],
    ["mv", "Mecklenburg-Vorpommern"],
    ["ni", "Niedersachsen"],
    ["nw", "Nordrhein-Westfalen"],
    ["rp", "Rheinland-Pfalz"],
    ["sl", "Saarland"],
    ["sn", "Sachsen"],
    ["st", "Sachsen-Anhalt"],
    ["sh", "Schleswig-Holstein"],
    ["th", "Thüringen"],
  ] as const;
  const number = new Intl.NumberFormat("de-DE");
  await page.goto(url);
  await settled(page);
  await trigger(page).click();
  const select = region(page);
  await expect(select.getByRole("option")).toHaveText([
    "Ganz Deutschland",
    ...countries.map(([, name]) => name),
  ]);
  const groups = panel(page).getByRole("button", { name: /, [\d.]+$/ });
  for (const [id, name] of countries) {
    await test.step(name, async () => {
      await select.selectOption({ label: name });
      await settled(page);
      await expect(select).toHaveValue(id);
      const totals = counts(atlas.graph, atlas.landsOf, id);
      const labels = Object.entries(totals).map(
        ([group, count]) =>
          `${groupNames[group as keyof typeof groupNames]}, ${number.format(count)}`,
      );
      await expect(groups).toHaveCount(labels.length);
      expect(
        await groups.evaluateAll((buttons) =>
          buttons.map((button) => button.getAttribute("aria-label")),
        ),
      ).toEqual(labels);
    });
  }
});
