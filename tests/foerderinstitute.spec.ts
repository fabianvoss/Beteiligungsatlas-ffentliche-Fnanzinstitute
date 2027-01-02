import { expect, test, type Page } from "@playwright/test";
import { choose, net, settled } from "./controls.ts";
import { holdingsNativeUrl } from "./holdings-native.ts";
import { exactRecordedStroke } from "./holdings-stroke.ts";
import type {} from "./holdings-native-entry.ts";

test.beforeEach(async ({ page }) => {
  test.skip(!!process.env.ATLAS_URL, "Benötigt den Beobachter des Kartenbilds");
  await page.goto(await holdingsNativeUrl());
});

async function openLine(
  page: Page,
  touch: boolean,
  id: string,
  name: string,
  quote?: string,
) {
  await settled(page);
  const { lines, evidence, screen } = await page.evaluate(() =>
    window.holdingsObserved(),
  );
  const line = lines.find((line) => line.id === id);
  const witness = evidence.lines.find((line) => line.id === id);
  expect(line?.name).toBe(name);
  expect(exactRecordedStroke(line, witness), name).toBe(true);
  if (quote) expect(witness?.quote).toBe(quote);
  expect(witness?.at, name).toBeDefined();
  const bounds = (await net(page).locator("canvas").first().boundingBox())!;
  const x = Math.round(
    bounds.x + (witness!.at!.x * bounds.width) / screen.width,
  );
  const y = Math.round(
    bounds.y + (witness!.at!.y * bounds.height) / screen.height,
  );
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  return page.getByRole("dialog");
}

test("Der Bund trägt die KfW und hält 80 Prozent ihres Grundkapitals", async ({
  page,
}, info) => {
  await choose(page, "Bundesrepublik Deutschland");
  const panel = await openLine(
    page,
    !!info.project.use.hasTouch,
    "bund-kfw",
    "Bund → KfW · Trägerschaft und Kapitalbeteiligung · 80,00 %",
    "80,00 %",
  );
  await panel.getByRole("button", { name: "Besonderheiten" }).click();
  const endpoints = panel.getByRole("heading", { level: 2 });
  await expect(
    endpoints.getByRole("button", { name: "Bund", exact: true }),
  ).toBeVisible();
  await expect(panel).toContainText("Kapitalquote");
  await expect(panel.getByText("80,00 %", { exact: true })).toBeVisible();
  await expect(
    panel.getByRole("heading", { name: "Trägerschaft" }),
  ).toBeVisible();
  await expect(panel).toContainText(
    "3.000.000.000,00 € von 3.750.000.000,00 €",
  );

  await endpoints.getByRole("button", { name: "KfW", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Datenblatt" });
  await expect(
    sheet.getByRole("heading", { name: "KfW", exact: true }),
  ).toBeVisible();
  const table = sheet.getByRole("region", { name: "Eigentümer" });
  await sheet
    .getByRole("button", { name: "Alle Eigentümer als Liste" })
    .click();
  const federalShare = table.getByRole("listitem").filter({
    has: page.getByRole("button", { name: "Bund", exact: true }),
  });
  await expect(federalShare).toContainText("3.000.000.000,00 €");
  await expect(
    federalShare.getByRole("button", { name: "Beziehung zu Bund" }),
  ).toContainText("80,00 %");
});

test("Trägerschaft und Treuhand der Rentenbank erscheinen ohne Kapitalquote", async ({
  page,
}, info) => {
  await choose(page, "Landwirtschaftliche Rentenbank");
  const touch = !!info.project.use.hasTouch;
  const panel = await openLine(
    page,
    touch,
    "bund-rentenbank",
    "Bund → Rentenbank · Trägerschaft",
  );
  await panel.getByRole("button", { name: "Besonderheiten" }).click();
  await expect(
    panel.getByRole("heading", { name: "Trägerschaft" }),
  ).toBeVisible();
  await expect(panel).toContainText("Bund trägt die Anstaltslast und haftet");
  await expect(panel).not.toContainText("Kapitalquote");
  await panel.getByRole("button", { name: "Schließen" }).click();

  await openLine(
    page,
    touch,
    "rentenbank-zweckvermoegen-treuhand",
    "Zweckvermögen Bund (LR) → Rentenbank · Treuhand",
  );
  await panel.getByRole("button", { name: "Besonderheiten" }).click();
  await expect(panel.getByRole("heading", { name: "Treuhand" })).toBeVisible();
  await expect(panel).toContainText("Rechtlicher Treugeber ist der Bund");
  await expect(panel).not.toContainText("Kapitalquote");

  await panel
    .getByRole("heading", { level: 2 })
    .getByRole("button", { name: "Rentenbank", exact: true })
    .click();
  const sheet = page.getByRole("dialog", { name: "Datenblatt" });
  await expect(sheet).toContainText("Landwirtschaftliche Rentenbank");
  await expect(
    sheet
      .getByRole("region", { name: "Eigentümer" })
      .getByRole("button", { name: /%/ }),
  ).toHaveCount(0);
  await expect(
    sheet.getByRole("button", { name: "Beziehung zu Bund" }),
  ).toHaveText("Trägerschaft");
  await sheet.getByRole("button", { name: "Bund", exact: true }).click();
  await expect(
    sheet.getByRole("heading", { name: "Bund", exact: true }),
  ).toBeVisible();
  await expect(
    panel.getByText("Bundesrepublik Deutschland", { exact: true }),
  ).toBeVisible();
  const kfw = sheet.getByRole("button", { name: "Beziehung zu KfW" });
  await expect(kfw).toHaveAccessibleName("Beziehung zu KfW · 80,00 %");
  await expect(
    kfw.getByText("3.000.000.000,00 €", { exact: true }),
  ).toBeVisible();
  await expect(
    sheet.getByRole("button", { name: "Beziehung zu Rentenbank" }),
  ).toHaveText("Trägerschaft");
});
