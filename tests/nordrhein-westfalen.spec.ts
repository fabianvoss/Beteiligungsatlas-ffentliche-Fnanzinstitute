import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";

for (const { bank, holder, source, location } of [
  {
    bank: "Sparkasse KölnBonn",
    holder: "Zweckverband Sparkasse KölnBonn",
    source: /Jahresabschluss 2025/,
    location: /PDF-S. 4/,
  },
  {
    bank: "Sparkasse Münsterland Ost",
    holder: "Zweckverband Sparkasse Münsterland Ost",
    source: /Amtsblatt der Stadt Münster Nr. 14/,
    location: /PDF-S. 9/,
  },
]) {
  test(`Von ${holder} zu ${bank} bis zur Fundstelle`, async ({ page }) => {
    await page.goto(
      process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
    );
    const search = page.getByRole("searchbox");
    await search.fill(bank);
    await search.press("Enter");
    await page.getByRole("button", { name: "Profil öffnen" }).click();
    const panel = page.getByRole("dialog");
    await panel
      .getByRole("button", { name: "Beziehung zu " + holder, exact: true })
      .click();
    await panel
      .getByText("Nachweise zur Trägerschaft", { exact: true })
      .click();
    await expect(panel.getByText(location).first()).toBeVisible();
    await expect(
      panel.getByRole("link", { name: source }).first(),
    ).toHaveAttribute("href", /^https:/);
  });
}
