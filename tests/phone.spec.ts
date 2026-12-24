import { expect, test } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { wholeNet, zoom } from "./controls.ts";

const atlas = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;

test("Die Auswahl lässt sich mit einem Tipp aufheben, auch nach mehreren Schritten", async ({
  page,
}) => {
  await page.goto(atlas);
  const search = page.getByRole("searchbox");
  const chosen = page.getByRole("region", { name: "Kurzvorschau" });
  const overview = page.getByRole("heading", { name: "Beziehungsnetz" });
  for (const name of [
    "Auswahl aufheben",
    "Beteiligungsatlas, zur Startansicht",
  ]) {
    for (const term of ["BayernLB", "NORD/LB", "HanBG"]) {
      await search.fill(term);
      await search.press("Enter");
      await expect(chosen).toContainText(term);
    }
    await page.getByRole("button", { name }).click();
    await expect(chosen).toHaveCount(0);
    await expect(overview).toBeVisible();
  }
  // The atlas sign also leads out of the overview of the Länder.
  await page.getByRole("button", { name: "Länderübersicht" }).click();
  await expect(overview).toHaveCount(0);
  await page.getByRole("button", { name: /zur Startansicht/ }).click();
  await expect(overview).toBeVisible();
});

test("Auf dem Handy passt das Netz samt Bedienung auf einen Bildschirm", async ({
  page,
}) => {
  // An iPhone with the bars of its browser.
  await page.setViewportSize({ width: 393, height: 663 });
  await page.goto(atlas);
  const search = page.getByRole("searchbox");
  const net = page.getByRole("region", { name: "Beteiligungsnetz" });
  // A smaller font makes an iPhone zoom into the field.
  await expect(search).toHaveCSS("font-size", "16px");
  for (const term of ["", "NORD/LB", "Landessparkasse zu Oldenburg"]) {
    if (term) {
      await search.fill(term);
      await search.press("Enter");
    }
    await expect(net).toBeInViewport({ ratio: 1 });
    // The controls leave the net most of the screen, with a name on two lines too.
    expect((await net.boundingBox())!.y, term).toBeLessThan(130);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollHeight - innerHeight,
      ),
      term,
    ).toBe(0);
    for (const button of await page
      .locator(".controls button, header button, summary")
      .all()) {
      const { width, height } = (await button.boundingBox())!;
      expect(width).toBeGreaterThanOrEqual(34);
      expect(height).toBeGreaterThanOrEqual(34);
    }
  }
});

test("Auf dem Handy erscheint die Gesamtansicht erst, wenn das Netz verschoben ist", async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 663 });
  await page.goto(atlas);
  const whole = page.getByRole("button", { name: "Gesamtansicht" });
  await expect(whole).toHaveCount(0);
  await zoom(page, "in");
  await expect(whole).toBeVisible();
  await wholeNet(page);
  await expect(whole).toHaveCount(0);
});
