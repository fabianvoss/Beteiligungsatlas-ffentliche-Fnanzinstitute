import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";

test("Dieselbe sächsische Sparkasse ist über Mitgliedschaft und Zentralbankfunktion auffindbar", async ({
  page,
}) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const network = page.getByRole("region", { name: "Beteiligungsnetz" });
  const search = page.getByRole("searchbox");
  const show = async (term: string) => {
    await search.fill(term);
    await search.press("Enter");
  };
  const sparkasse = network.getByRole("button", {
    name: "Sparkasse Leipzig",
    exact: true,
  });
  const membership = network.getByRole("button", {
    name: "Sparkasse Leipzig → OSV · Mitgliedschaft",
    exact: true,
  });
  const centralBank = network.getByRole("button", {
    name: "LBBW → Sparkasse Leipzig · Zentralbankfunktion",
    exact: true,
  });
  await show("Ostdeutscher Sparkassenverband");
  await expect(sparkasse).toBeVisible();
  await expect(membership).toBeVisible();
  await show("Landesbank Baden-Württemberg");
  await expect(sparkasse).toBeVisible();
  await expect(centralBank).toBeVisible();
  await show("Sparkasse Leipzig");
  await expect(membership).toBeVisible();
  await expect(centralBank).toBeVisible();
  await page.getByText("Beziehungen filtern", { exact: true }).click();
  const membershipFilter = page.getByRole("checkbox", {
    name: "Mitgliedschaft",
    exact: true,
  });
  const centralFilter = page.getByRole("checkbox", {
    name: "Zentralbankfunktion",
    exact: true,
  });
  await membershipFilter.uncheck();
  await expect(membership).toHaveCount(0);
  await expect(centralBank).toBeVisible();
  await membershipFilter.check();
  await centralFilter.uncheck();
  await expect(centralBank).toHaveCount(0);
  await expect(membership).toBeVisible();
  await centralFilter.check();
  await page.getByText("Beziehungen filtern", { exact: true }).click();
  const dialog = page.getByRole("dialog");
  for (const [edge, source, kind] of [
    [membership, "Die Mitgliedssparkassen des OSV", "Mitgliedschaft"],
    [centralBank, "§ 4 Abs. 4", "Zentralbankfunktion"],
  ] as const) {
    await edge.click();
    await expect(dialog).toContainText(kind);
    await dialog.getByText("Nachweise zur " + kind).click();
    await expect(dialog).toContainText(source);
    await expect(dialog).not.toContainText("Kapitalquote");
    await dialog.getByRole("button", { name: "Schließen" }).click();
  }
});

test("LBBW hat vier satzungsmäßige Trägerpositionen und gesondert auffindbare unselbstständige Einheiten", async ({
  page,
}) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const search = page.getByRole("searchbox");
  const dialog = page.getByRole("dialog");
  const open = async (term: string) => {
    await search.fill(term);
    await search.press("Enter");
    await page.getByRole("button", { name: "Profil öffnen" }).click();
  };
  await open("Landesbank Baden-Württemberg");
  await expect(dialog).toContainText(
    "Stuttgart, Karlsruhe, Mannheim und Mainz",
  );
  const table = dialog.getByRole("table", {
    name: "Unmittelbare Kapitalbeteiligungen",
  });
  await expect(table).toContainText("3.483.912.867,65 €");
  for (const [holder, amount] of [
    ["SVBW", "1.412.173.351,77 €"],
    ["Land Baden-Württemberg", "870.573.351,77 €"],
    ["Stadt Stuttgart", "659.566.164,11 €"],
    ["Landesbeteiligungen BW", "541.600.000,00 €"],
  ])
    await expect(
      table.getByRole("row").filter({ hasText: holder }),
    ).toContainText(amount);
  await dialog.getByRole("button", { name: "Schließen" }).click();
  for (const [unit, section] of [
    ["BW-Bank", "§ 4 Abs. 8"],
    ["Berlin Hyp", "§ 4 Abs. 9"],
  ]) {
    await open(unit);
    await expect(dialog).toContainText("Unselbstständige Einheit");
    await expect(dialog).toContainText(
      "Rechtlich unselbstständige Anstalt des öffentlichen Rechts innerhalb der LBBW",
    );
    await expect(dialog.getByRole("table")).toHaveCount(0);
    await dialog.getByRole("button", { name: "Beziehung zu LBBW" }).click();
    await expect(dialog).toContainText("Organisatorische Zuordnung");
    await expect(dialog).toContainText(
      "Eine unselbstständige Einheit gehört zu einem Rechtsträger. Die organisatorische Zuordnung begründet keine Kapitalbeteiligung.",
    );
    await dialog.getByText("Nachweise zur organisatorischen Zuordnung").click();
    await expect(dialog).toContainText(section);
    await dialog.getByRole("button", { name: "Schließen" }).click();
  }
  await open("Landeskreditbank Baden-Württemberg");
  await expect(dialog).toContainText("Grundkapital");
  await expect(table).toContainText("250.000.000,00 €");
});
