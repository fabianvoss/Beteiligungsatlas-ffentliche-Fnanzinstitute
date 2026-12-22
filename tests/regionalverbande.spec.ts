import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";

test("Regionalverband und Berliner Landesbank-Nachfolger sind offline auffindbar", async ({
  page,
}) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const search = page.getByRole("searchbox");
  const panel = page.getByRole("dialog");
  await search.fill("Hanseatischer Sparkassen- und Giroverband");
  await search.press("Enter");
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  await expect(panel).toContainText(
    "Hanseatischer Sparkassen- und Giroverband",
  );
  await expect(panel).toContainText("Bremen und Hamburg");
  await expect(panel).toContainText("Mitgliedschaft");
  await expect(panel).toContainText("DSGV");
  await page.keyboard.press("Escape");
  await search.fill("Landesbank Berlin AG");
  await search.press("Enter");
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  await expect(panel).toContainText("BSK 1818 AG");
  await expect(panel).toContainText("Grundkapital");
  await expect(panel.getByRole("table")).toContainText("1.200.000.000,00 €");
  await expect(panel.getByRole("table")).toContainText("100,00 %");
  await panel
    .getByRole("button", { name: "Beziehung zu BSK 1818 Holding" })
    .click();
  await panel.getByText("Nachweise zur Kapitalbeteiligung").click();
  await expect(panel).toContainText("Konzernverbund zum 31.12.2025");
});
