import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";

test("Von der Stadt Norden über den Zweckverband zur Sparkasse navigieren", async ({
  page,
}) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const search = page.getByRole("searchbox");
  const panel = page.getByRole("dialog");
  const preview = page.getByRole("region", { name: "Kurzvorschau" });
  const network = page.getByRole("main");
  const zv = "Sparkassenzweckverband Aurich-Norden";
  const bank = "Sparkasse Aurich-Norden";

  await search.fill("Stadt Norden");
  await search.press("Enter");
  await expect(preview.getByRole("heading")).toHaveText("Stadt Norden");

  async function inspect(title: string, kind: string, extract: string) {
    // Die Pfeilbeschriftung nennt Richtung und Art.
    await network.getByRole("button", { name: new RegExp(title) }).click();
    await expect(panel).toContainText(kind);
    await panel.getByText("Nachweise zur " + kind).click();
    await expect(panel).toContainText(extract);
    await expect(panel).toContainText("§");
    await expect(panel).toContainText("Offene Punkte");
    await expect(panel.locator(".balance")).toHaveCount(0);
    await expect(
      panel.getByRole("heading", { name: /^Kapitalbeteiligung/ }),
    ).toHaveCount(0);
    expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );
    await panel.getByRole("button", { name: "Schließen" }).click();
  }

  await inspect(
    "Stadt Norden → " + zv,
    "Mitgliedschaft",
    "Landkreis Aurich und die Stadt Norden",
  );
  await network.getByRole("button", { name: zv, exact: true }).click();
  await expect(preview.getByRole("heading")).toHaveText(zv);
  await inspect(
    zv + " → " + bank,
    "Trägerschaft",
    "Träger der Zweckverbandssparkasse",
  );
  await network.getByRole("button", { name: bank, exact: true }).click();
  await expect(preview.getByRole("heading")).toHaveText(bank);
  await preview.getByRole("button", { name: "Profil öffnen" }).click();
  await expect(panel).toContainText("Unmittelbare Träger");
  await expect(panel).toContainText(zv);
  await expect(panel).toContainText("teilweise erfasst");
  await expect(panel).toContainText("Sparkassen und kommunale Träger");
  await panel.getByRole("button", { name: /Datenstand und Abdeckung/ }).click();
  await expect(panel).toContainText("37 Sparkassen");
  await expect(panel).toContainText("teilweise erfasst");
});
