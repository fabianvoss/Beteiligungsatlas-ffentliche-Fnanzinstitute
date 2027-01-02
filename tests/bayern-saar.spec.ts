import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";

test("BayernLB: von der Bank zur Holding mit dem Grundkapital und belegten Anteilen", async ({
  page,
}) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const panel = page.getByRole("dialog", { name: "Detailansicht" });
  const sheet = page.getByRole("dialog", { name: "Datenblatt" });
  const search = page.getByRole("searchbox");
  await search.fill("BayernLB");
  await search.press("Enter");
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  await sheet.getByText("Mehr", { exact: true }).click();
  await expect(
    sheet.getByRole("term").filter({ hasText: /^Grundkapital$/ }),
  ).toBeVisible();
  await expect(
    sheet
      .getByRole("definition")
      .filter({ hasText: /^2\.800\.000\.000,00 €$/ }),
  ).toBeVisible();
  const owners = sheet.getByRole("region", { name: "Eigentümer" });
  const allOwners = sheet.getByRole("button", {
    name: "Alle Eigentümer als Liste",
  });
  await allOwners.click();
  await expect(owners).toContainText("2.800.000.000,00 €");
  await owners
    .getByRole("button", { name: "Beziehung zu BayernLB Holding AG" })
    .click();
  await panel.getByRole("button", { name: "Besonderheiten" }).click();
  await expect(panel).toContainText(
    "2.800.000.000,00 € von 2.800.000.000,00 € Grundkapital",
  );
  await panel.getByText("Nachweise zur Trägerschaft", { exact: true }).click();
  await expect(
    panel
      .getByRole("link", { name: /Satzung der Bayerischen Landesbank/ })
      .first(),
  ).toHaveAttribute("href", /#page=3$/);
  await panel
    .getByRole("button", { name: "BayernLB Holding AG", exact: true })
    .click();
  await sheet.getByText("Mehr", { exact: true }).click();
  await expect(
    sheet.getByRole("definition").filter({ hasText: /^100,00 %$/ }),
  ).toBeVisible();
  if (await allOwners.isVisible()) await allOwners.click();
  await expect(owners).toContainText("80,17 %");
  await expect(owners).toContainText("19,83 %");
  await owners
    .getByRole("button", { name: /Beziehung zu Freistaat Bayern/ })
    .click();
  await panel.getByRole("button", { name: "Besonderheiten" }).click();
  await expect(panel).toContainText("mittelbarer Träger");
  await panel
    .getByText("Nachweise zur Kapitalbeteiligung", { exact: true })
    .click();
  await expect(
    panel.getByRole("link", { name: /Nachhaltigkeitsbericht 2025/ }),
  ).toHaveAttribute("href", /#page=80$/);
});

test("SaarLB: Trägerschaft und Beteiligung der SRV mit eigener KG-Bezugsgröße", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const panel = page.getByRole("dialog", { name: "Detailansicht" });
  const sheet = page.getByRole("dialog", { name: "Datenblatt" });
  const search = page.getByRole("searchbox");
  await search.fill("SaarLB");
  await search.press("Enter");
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  const table = sheet.getByRole("region", { name: "Eigentümer" });
  await expect(table).toContainText("Trägerschaft");
  await expect(table).not.toContainText("39,28 %");
  await expect(table).toContainText("offen");
  await sheet.getByText(/^Nachweise \d+ Quellen/).click();
  const grounds = sheet.getByRole("region", { name: "Weitere Grundlagen" });
  for (const [location, extract, date] of [
    [/Passiva 12 a aa/, "Stammkapital 254,6 254,6", "31.12.2025"],
    [/Anteil am gezeichneten Kapital/, "254.619.407,03 EUR", "31.12.2022"],
  ] as const) {
    await grounds.getByRole("button", { name: location }).click();
    await expect(sheet).toContainText(extract);
    await expect(sheet).toContainText("Stichtag " + date);
    await sheet.getByRole("button", { name: "Zurück", exact: true }).click();
  }
  await table
    .getByRole("button", { name: "Beziehung zu Land Saarland" })
    .click();
  await panel.getByRole("button", { name: "Besonderheiten" }).click();
  await expect(panel).toContainText("74,9 %");
  await expect(panel).toContainText("31.12.2025 offen");
  await panel.getByRole("button", { name: "Schließen" }).click();
  await sheet.getByText("Mehr", { exact: true }).click();
  await sheet
    .getByRole("region", { name: "Weitere Beziehungen" })
    .getByRole("button", { name: "SRV GmbH & Co. KG", exact: true })
    .click();
  await sheet.getByText("Mehr", { exact: true }).click();
  await expect(
    sheet
      .locator("dl > div")
      .filter({ hasText: "Bezugsgröße" })
      .getByRole("definition"),
  ).toHaveText("offen");
  await expect(table.getByRole("listitem")).toHaveCount(0);
  await expect(table).not.toContainText("55,00 %");
  await expect(table).not.toContainText("45,00 %");
  await sheet.getByText(/^Nachweise \d+ Quellen/).click();
  for (const [location, extract, date] of [
    [/Allgemeine Angaben.*PDF-S\. 164/, "Haftkapital · 25.000", "30.09.2025"],
    [
      /Allgemeine Angaben zum Unternehmen.*PDF-S\. 158/,
      "Haftkapital 25.000 €",
      "30.09.2026",
    ],
  ] as const) {
    await grounds.getByRole("button", { name: location }).click();
    await expect(sheet).toContainText(extract);
    await expect(sheet).toContainText("Stichtag " + date);
    await sheet.getByRole("button", { name: "Zurück", exact: true }).click();
  }
  const further = sheet.getByRole("region", { name: "Weitere Beziehungen" });
  await further
    .getByRole("button", { name: "Beziehung zu Land Rheinland-Pfalz" })
    .click();
  await panel.getByRole("button", { name: "Besonderheiten" }).click();
  await expect(panel).toContainText("Quote am 31.12.2025 offen");
  await panel.getByText("Weitere Nachweise", { exact: true }).click();
  await expect(
    panel
      .getByRole("link", { name: /Beteiligungsbericht 2026 für 2023–2025/ })
      .first(),
  ).toHaveAttribute("href", /#page=158$/);
  await panel.getByRole("button", { name: "Schließen" }).click();
  await expect(further).toContainText("Komplementärstellung am 31.12.2025");
  await further
    .getByRole("button", { name: "Beziehung zu SRV Komplementär-GmbH" })
    .filter({ hasText: "Komplementärstellung" })
    .click();
  await panel.getByRole("button", { name: "Besonderheiten" }).click();
  await expect(panel).toContainText("0 EUR Haftkapital");
  await expect(panel.getByText("Kapitalquote", { exact: true })).toHaveCount(0);
  await panel.getByRole("button", { name: "Schließen" }).click();
  await further
    .getByRole("button", { name: "Beziehung zu SRV Komplementär-GmbH" })
    .filter({ hasText: "wirtschaftlichen Zuordnung" })
    .click();
  await panel.getByRole("button", { name: "Besonderheiten" }).click();
  await expect(panel).toContainText("Quellenkonflikt · Aussage offen");
  await panel
    .getByText("Nachweise zur Kapitalbeteiligung", { exact: true })
    .click();
  await expect(
    panel.getByRole("link", { name: /Beteiligungsbericht 2026 für 2023–2025/ }),
  ).toHaveAttribute("href", /#page=158$/);
  await expect(
    panel.getByRole("link", {
      name: /Beteiligungsbericht des Saarlandes 2022/,
    }),
  ).toHaveAttribute("href", /#page=192$/);
});

test("Kapitalklassen im direkten Beziehungsblatt behalten ihre Fundstellen", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  for (const [source, target, proofs] of [
    [
      "Sparkasse Ansbach",
      "SVB",
      [
        [
          "Anteil an dieser Klasse: 2,1 %",
          "Nachweise zu Stammkapital I",
          /sparkasse-ansbach\.de\/.*jahresabschluss_2025\.pdf.*#page=12$/i,
        ],
        [
          "Anteil an dieser Klasse: 2,7 %",
          "Nachweise zu Stammkapital II",
          /sparkasse-ansbach\.de\/.*jahresabschluss_2025\.pdf.*#page=12$/i,
        ],
      ],
    ],
    [
      "SVB",
      "Versicherungskammer Bayern",
      [
        [
          "Stammkapital I: 100 % dieser Beteiligung",
          "Nachweise zur Klassenzuordnung",
          /Jahresabschluss-2025-SVB\.pdf#page=68$/i,
        ],
      ],
    ],
  ] as const) {
    const search = page.getByRole("searchbox");
    await search.fill(source);
    await search.press("Enter");
    await page.getByRole("button", { name: "Profil öffnen" }).click();
    const sheet = page.getByRole("dialog", { name: "Datenblatt" });
    const panel = page.getByRole("dialog", { name: "Detailansicht" });
    const button = sheet.getByRole("button", {
      name: "Beziehung zu " + target,
    });
    if (!(await button.count()))
      await sheet
        .getByRole("button", { name: "Alle Beteiligungen anzeigen" })
        .click();
    await sheet
      .getByRole("button", { name: "Beziehung zu " + target })
      .first()
      .click();
    await panel.getByRole("button", { name: "Besonderheiten" }).click();
    for (const [text, label, href] of proofs) {
      const section = panel
        .locator("section")
        .filter({ has: page.getByText(label, { exact: true }) })
        .last();
      await expect(section.getByText(text, { exact: true })).toBeVisible();
      await section.getByText(label, { exact: true }).click();
      await expect(section.getByRole("link").first()).toHaveAttribute(
        "href",
        href,
      );
    }
    await panel.getByRole("button", { name: "Schließen" }).click();
    await sheet.getByRole("button", { name: "Schließen" }).click();
  }
});
