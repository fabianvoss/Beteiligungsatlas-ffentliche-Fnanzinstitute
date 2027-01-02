import { expect, test } from "@playwright/test";
import { bundExample } from "./example.ts";
import { renderAtlas } from "./render.ts";

test("Bund und Land bleiben im Netz und im Profil unterscheidbar", async ({
  page,
}) => {
  test.skip(!!process.env.ATLAS_URL, "Nur synthetische Daten");
  await renderAtlas(page, bundExample());

  const map = page.getByRole("region", { name: "Beteiligungsnetz" });
  const search = page.getByRole("searchbox");
  await search.fill("Bank A");
  await search.press("Enter");
  await expect(
    map.getByRole("button", { name: "Bund", exact: true }),
  ).toBeVisible();
  await expect(
    map.getByRole("button", { name: "Land", exact: true }),
  ).toBeVisible();

  await map.getByRole("button", { name: /Bund → Bank A/ }).click();
  const panel = page.getByRole("dialog");
  await panel.getByRole("button", { name: "Besonderheiten" }).click();
  await expect(
    panel.getByText("Nachweise zur Kapitalbeteiligung"),
  ).toBeVisible();
  await panel.getByRole("button", { name: "Schließen" }).click();

  await search.fill("Bundesrepublik Deutschland");
  await search.press("Enter");
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  const sheet = page.getByRole("dialog", { name: "Datenblatt" });
  const identity = sheet.locator(".sheet-identity");
  await expect(
    identity.getByRole("heading", { name: "Bund", exact: true }),
  ).toBeVisible();
  await expect(
    identity.locator("p").filter({ hasText: /^Bund$/ }),
  ).toBeVisible();
  await expect(identity.getByText("Bundesrepublik Deutschland")).toBeVisible();
});
