import { expect, test } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { atlas } from "../src/model.ts";

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;

for (const [width, height] of [
  [393, 663],
  [1264, 585],
]) {
  test(`Hilfe passt bei ${width} × ${height} auf einen Bildschirm`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const requests: string[] = [];
    await page.route(/^https?:/, async (route) => {
      if (route.request().isNavigationRequest()) await route.continue();
      else {
        requests.push(route.request().url());
        await route.abort();
      }
    });
    await page.goto(url);
    const help = page.getByRole("button", { name: "Hilfe", exact: true });
    await help.click();
    const panel = page.getByRole("dialog", { name: "Detailansicht" });
    await expect(panel.getByRole("heading", { name: "Hilfe" })).toBeVisible();
    await expect(panel).toContainText(
      `${atlas.graph.institutions.length} Institutionen`,
    );
    await expect(panel).toContainText(
      `${atlas.graph.relationships.length} Verbindungen`,
    );
    await expect(panel).toContainText("Stichtag 31.12.2025");
    await expect(panel).toContainText("Noch ist nicht alles erfasst.");
    await expect(panel).toContainText(
      "Sitzortpunkte aus VG250 (Stand 31.12.2025) ausgewählt und übertragen.",
    );
    await expect(panel).toContainText("© BKG 2027");
    for (const [name, href] of [
      ["BKG", "https://www.bkg.bund.de"],
      ["dl-de/by-2-0", "https://www.govdata.de/dl-de/by-2-0"],
      [
        "Datenquellen",
        "https://sgx.geodatenzentrum.de/web_public/gdz/datenquellen/datenquellen_vg_nuts.pdf",
      ],
    ]) {
      const link = panel.getByRole("link", { name, exact: true });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute("href", href);
    }
    for (const style of [/Durchgezogen/, /Gestrichelt/, /Gepunktet/])
      await expect(panel.getByText(style)).toBeVisible();
    expect(
      await panel.evaluate((el) => el.scrollHeight - el.clientHeight),
    ).toBeLessThanOrEqual(1);
    expect(
      await panel.evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
    const rules = panel.getByRole("button", { name: "So wird gerechnet" });
    await rules.click();
    await expect(
      panel.getByRole("heading", { name: "So wird gerechnet" }),
    ).toBeVisible();
    await expect(panel).toContainText("genau 50 % sind keine Mehrheit");
    await expect(panel).toContainText("Kapitalklassen");
    await panel.getByRole("button", { name: "Zurück" }).click();
    await expect(rules).toBeFocused();
    await panel.getByRole("button", { name: "Schließen" }).click();
    expect(requests).toEqual([]);
  });
}

test("Der alte Datenstand-Link öffnet den aktiven Bestand", async ({
  page,
}) => {
  const old = new URL(url);
  old.searchParams.set("datenstand", "nordlb-2025-12-31");
  await page.goto(old.href);
  await expect(page.getByRole("main")).toContainText(
    `${atlas.graph.institutions.length} Institutionen`,
  );
  await expect(page.getByRole("button", { name: /Datenstand/ })).toHaveCount(0);
  const search = page.getByRole("searchbox");
  await search.fill("HanBG");
  await search.press("Enter");
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  const sheet = page.getByRole("dialog", { name: "Datenblatt" });
  await sheet.getByText("Mehr", { exact: true }).click();
  await expect(sheet).toContainText("315.978.000,00 €");
  await expect(sheet.getByRole("button", { name: /Datenstand/ })).toHaveCount(
    0,
  );
});
