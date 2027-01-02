import { expect, test } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { choose, settled, show } from "./controls.ts";

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;

for (const [width, height] of [
  [393, 663],
  [820, 650],
  [1264, 585],
]) {
  test(`Datenblatt und Karte bleiben gemeinsam bedienbar bei ${width} px`, async ({
    page,
  }, info) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height });
    await page.goto(url);
    await choose(page, "Helaba");
    const trigger = page.getByRole("button", { name: "Profil öffnen" });
    await trigger.click();
    const sheet = page.getByRole("dialog", { name: "Datenblatt" });
    const map = page.getByRole("region", { name: "Beteiligungsnetz" });
    await expect(
      sheet.getByRole("heading", { name: "Helaba", exact: true }),
    ).toBeVisible();
    await expect(sheet).toContainText("Frankfurt am Main und Erfurt");
    if (width === 393) {
      const grip = sheet.getByRole("button", { name: "Datenblatt vergrößern" });
      const half = (await sheet.boundingBox())!;
      expect(half.height).toBeCloseTo(height / 2, 0);
      const initial = (await grip.boundingBox())!;
      expect(initial.height).toBeGreaterThanOrEqual(44);
      await page.mouse.move(
        initial.x + initial.width / 2,
        initial.y + initial.height / 2,
      );
      await page.mouse.down();
      await page.mouse.move(initial.x + initial.width / 2, initial.y - 100, {
        steps: 4,
      });
      await page.mouse.up();
      await expect(
        sheet.getByRole("button", { name: "Datenblatt verkleinern" }),
      ).toHaveAttribute("aria-expanded", "true");
      await sheet
        .getByRole("button", { name: "Datenblatt verkleinern" })
        .click();
      await expect(grip).toHaveAttribute("aria-expanded", "false");
      const mapBounds = (await map.boundingBox())!;
      const clear = { x: mapBounds.x + 8, y: mapBounds.y + 8 };
      expect(clear.y).toBeLessThan(half.y);
      expect(
        await page.evaluate(
          ({ x, y }) => !!document.elementFromPoint(x, y)?.closest(".viewport"),
          clear,
        ),
      ).toBe(true);
      const focus = map.getByRole("button", { name: "Helaba", exact: true });
      const startingX = (await focus.boundingBox())!.x;
      await page.mouse.move(clear.x, clear.y);
      await page.mouse.down();
      await page.mouse.move(clear.x + 42, clear.y, { steps: 4 });
      await page.mouse.up();
      await settled(page);
      await expect
        .poll(async () => (await focus.boundingBox())!.x)
        .toBeGreaterThan(startingX + 10);
    } else {
      const [mapBox, sheetBox] = await Promise.all([
        map.boundingBox(),
        sheet.boundingBox(),
      ]);
      expect(mapBox!.x + mapBox!.width).toBeLessThanOrEqual(sheetBox!.x);
    }
    await expect(sheet.locator("details")).toHaveCount(2);
    await expect(sheet.locator("details details")).toHaveCount(0);
    const owners = sheet.getByRole("region", { name: "Eigentümer" });
    if (width === 393)
      await page.screenshot({ path: info.outputPath("datenblatt-393.png") });
    const all = owners.getByRole("button", {
      name: "Alle Eigentümer anzeigen",
    });
    await expect(owners.getByRole("listitem")).toHaveCount(5);
    await all.press("Enter");
    expect(await owners.getByRole("listitem").count()).toBeGreaterThan(5);
    await sheet
      .getByRole("button", { name: "Zurück", exact: true })
      .press("Enter");
    await expect(all).toBeFocused();
    await show(page, "Vermögen");
    await expect(
      owners.getByRole("button", { name: /^Beziehung zu Land Hessen/ }),
    ).toContainText("32,61 %");
    await sheet.getByRole("button", { name: "Schließen" }).click();
    await expect(trigger).toBeFocused();
    await expect(
      page.getByRole("region", { name: "Kurzvorschau" }),
    ).toContainText("Helaba");
  });
}
