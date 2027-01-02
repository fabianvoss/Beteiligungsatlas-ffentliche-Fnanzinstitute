import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";

test("Von der Stadt Norden über den Zweckverband zur Sparkasse navigieren", async ({
  page,
}) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const search = page.getByRole("searchbox");
  const panel = page.getByRole("dialog", { name: "Detailansicht" });
  const preview = page.getByRole("region", { name: "Kurzvorschau" });
  const network = page.getByRole("main");
  const zv = "Zweckverband Aurich-Norden";
  const bank = "Sparkasse Aurich-Norden";

  await search.fill("Stadt Norden");
  await search.press("Enter");
  await expect(preview.getByRole("heading")).toHaveText("Stadt Norden");

  // Kartenbeschriftungen bleiben vollständig im Bild.
  async function visibleLabel(name: string) {
    await expect(async () => {
      const box = await network
        .getByRole("button", { name, exact: true })
        .locator("span")
        .first()
        .boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(
        page.viewportSize()!.width,
      );
    }).toPass();
  }

  async function inspect(
    title: string,
    kind: string,
    extract: string,
    share?: string,
  ) {
    // Die Pfeilbeschriftung nennt Richtung und Art.
    await network.getByRole("button", { name: new RegExp(title) }).click();
    await panel.getByRole("button", { name: "Besonderheiten" }).click();
    await expect(panel).toContainText(kind);
    await panel.getByText("Nachweise zur " + kind).click();
    await expect(panel).toContainText(extract);
    await expect(panel).toContainText("§");
    await expect(panel).toContainText("Offene Punkte");
    if (share)
      await expect(panel.locator(".balance")).toContainText(
        "Anteil am Zweckverband" + share + "Keine Kapitalquote.",
      );
    else await expect(panel.locator(".balance")).toHaveCount(0);
    await expect(
      panel.getByRole("heading", { name: /^Kapitalbeteiligung/ }),
    ).toHaveCount(0);
    expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );
    await panel.getByRole("button", { name: "Schließen" }).click();
  }

  await visibleLabel(zv);
  await inspect(
    "Stadt Norden → " + zv,
    "Mitgliedschaft",
    "Landkreis Aurich und die Stadt Norden",
    "13,22 %",
  );
  await network.getByRole("button", { name: zv, exact: true }).click();
  await expect(preview.getByRole("heading")).toHaveText(zv);
  await visibleLabel(zv);
  await visibleLabel(bank);
  await inspect(
    zv + " → " + bank,
    "Trägerschaft",
    "Träger der Zweckverbandssparkasse",
  );
  await network.getByRole("button", { name: bank, exact: true }).click();
  await expect(preview.getByRole("heading")).toHaveText(bank);
  await preview.getByRole("button", { name: "Profil öffnen" }).click();
  const sheet = page.getByRole("dialog", { name: "Datenblatt" });
  await expect(sheet).toContainText("Eigentümer");
  await expect(sheet).toContainText(zv);
  const ownerList = sheet.getByRole("button", {
    name: "Alle Eigentümer als Liste",
  });
  const hasRing = await ownerList.isVisible();
  if (hasRing) await ownerList.click();
  // „Trägerschaft“ bleibt in einer Zeile.
  const lines = await sheet
    .getByRole("button", { name: "Beziehung zu " + zv })
    .evaluate((button) => {
      const range = document.createRange();
      range.selectNodeContents(button.firstChild!);
      return range.getClientRects().length;
    });
  expect(lines).toBe(1);
  if (hasRing)
    await sheet.getByRole("button", { name: "Zurück", exact: true }).click();
  await sheet.getByText("Mehr", { exact: true }).click();
  await expect(
    sheet.getByText("teilweise erfasst", { exact: true }).first(),
  ).toBeVisible();
  await expect(sheet).toContainText("Sparkassen und kommunale Träger");
  await sheet.getByRole("button", { name: /Datenstand und Abdeckung/ }).click();
  await expect(panel).toContainText("37 Sparkassen");
  await expect(panel).toContainText("teilweise erfasst");
});

test("Der Datenstand führt ohne Kenntnis des Namens über das Land zum Referenzfall", async ({
  page,
}) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  await page.getByRole("button", { name: /Datenstand/ }).click();
  const panel = page.getByRole("dialog", { name: "Detailansicht" });
  const land = panel.getByRole("group", { name: "Niedersachsen", exact: true });
  await land.locator(":scope > summary").click();
  await land
    .getByRole("button", { name: "Sparkasse Aurich-Norden", exact: true })
    .click();
  const sheet = page.getByRole("dialog", { name: "Datenblatt" });
  await sheet.getByText("Mehr", { exact: true }).click();
  await sheet.getByRole("button", { name: "Auf Karte zeigen" }).click();
  await expect(page.getByRole("main")).toContainText("Sparkasse Aurich-Norden");
});
