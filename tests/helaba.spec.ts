import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";

test("Helaba aus Hessen und Thüringen: gemeinsames Profil und getrennte Fundstellen", async ({
  page,
}) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const search = page.getByRole("searchbox");
  const panel = page.getByRole("dialog");
  for (const land of ["Land Hessen", "Freistaat Thüringen"]) {
    await search.fill(land);
    await search.press("Enter");
    await page.getByRole("button", { name: "Profil öffnen" }).click();
    await panel
      .getByRole("button", { name: "Helaba", exact: true })
      .first()
      .click();
    await expect(
      panel.getByRole("heading", { name: "Helaba", exact: true }),
    ).toBeVisible();
    await expect(panel).toContainText("Frankfurt am Main und Erfurt");
    const table = panel.getByRole("table", {
      name: "Unmittelbare Kapitalbeteiligungen",
    });
    await expect(table).toContainText("773.957.639,68");
    await expect(table).toContainText("100,00 %");
    await expect(table).toContainText("FIDES Alpha");
    await expect(table).toContainText("FIDES Beta");
    await table.getByRole("button", { name: "Beziehung zu " + land }).click();
    await panel
      .getByText("Nachweise zur Trägerschaft", { exact: true })
      .click();
    await expect(panel.getByText("§ 4 Abs. 1, S. 7").first()).toBeVisible();
    await panel
      .getByText("Nachweise zur Kapitalbeteiligung", { exact: true })
      .click();
    await expect(
      panel
        .getByRole("link", {
          name: "Beteiligungsbericht des Landes Hessen 2025",
        })
        .first(),
    ).toHaveAttribute("href", /#page=129$/);
    await panel.getByRole("button", { name: "Schließen" }).click();
  }
});
