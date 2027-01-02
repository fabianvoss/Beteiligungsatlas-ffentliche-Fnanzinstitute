import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";

test("BayernLB: von der Bank zur Holding mit dem Grundkapital und belegten Anteilen", async ({
  page,
}, info) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const panel = page.getByRole("dialog");
  const search = page.getByRole("searchbox");
  await search.fill("BayernLB");
  await search.press("Enter");
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  await expect(panel).toContainText("Grundkapital");
  const table = panel.getByRole("table");
  await expect(table).toContainText("2.800.000.000,00 €");
  await table
    .getByRole("button", { name: "Beziehung zu BayernLB Holding AG" })
    .click();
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
  const ring = panel.getByRole("img", {
    name: "Kapitalstruktur nach Anteilen",
  });
  await expect(ring.locator("circle")).toHaveCount(2);
  await expect(panel.locator(".chart .center")).toContainText("100,00 %");
  await expect(panel).toContainText(
    "Ring nach belegten, gerundeten Kapitalquoten",
  );
  await expect(table.locator("i")).toHaveCount(2);
  await expect(ring.locator("circle").first()).toHaveAttribute(
    "stroke",
    "#9dcaff",
  );
  await expect(table.locator("i").first()).toHaveCSS(
    "background-color",
    "rgb(157, 202, 255)",
  );
  await expect(table).toContainText("80,17 %");
  await expect(table).toContainText("19,83 %");
  await expect(table.getByRole("row", { name: /Summe/ })).toContainText(
    "100,00 %",
  );
  await expect(table).toContainText("offen");
  await ring.scrollIntoViewIfNeeded();
  const box = (await ring.boundingBox())!;
  const x = box.x + box.width * 0.9,
    y = box.y + box.height * 0.5;
  if (info.project.use.hasTouch) await page.touchscreen.tap(x, y);
  else {
    await page.mouse.move(x, y);
    await expect(panel.locator(".chart .center")).toContainText(
      "Freistaat Bayern",
    );
    await expect(panel.locator(".chart .center")).toContainText("80,17 %");
    await expect(panel.locator(".chart .center")).toContainText("offen");
    await page.mouse.click(x, y);
  }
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
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const panel = page.getByRole("dialog");
  const search = page.getByRole("searchbox");
  await search.fill("SaarLB");
  await search.press("Enter");
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  await expect(panel).toContainText("Unmittelbare Träger");
  await expect(panel).toContainText("Trägerschaft");
  const table = panel.getByRole("table");
  await expect(table).not.toContainText("39,28 %");
  await expect(table).toContainText("offen");
  await panel.getByText("Weitere Grundlagen", { exact: true }).click();
  await expect(panel.getByText(/Stammkapital 254,6/)).toBeVisible();
  const old = panel
    .locator("article")
    .filter({ hasText: "Anteil am gezeichneten Kapital (31.12.2022)" });
  await old.getByText(/Dokumentstand/).click();
  await expect(old).toContainText("Stichtag 31.12.2022");
  await table
    .getByRole("button", { name: "Beziehung zu Land Saarland" })
    .click();
  await expect(panel).toContainText("74,9 %");
  await expect(panel).toContainText("31.12.2025 offen");
  await panel.getByRole("button", { name: "Zurück" }).click();
  await table
    .getByRole("button", { name: "SRV GmbH & Co. KG", exact: true })
    .click();
  await expect(panel).toContainText("Haftkapital");
  await expect(table).toContainText("offen");
  await expect(table).not.toContainText("55,00 %");
  await expect(table).not.toContainText("45,00 %");
  await table
    .getByRole("button", { name: "Beziehung zu Land Rheinland-Pfalz" })
    .click();
  await expect(panel).toContainText("Quote am 31.12.2025 offen");
  await panel.getByText("Weitere Nachweise", { exact: true }).click();
  await expect(
    panel
      .getByRole("link", { name: /Beteiligungsbericht 2026 für 2023–2025/ })
      .first(),
  ).toHaveAttribute("href", /#page=158$/);
  await panel.getByRole("button", { name: "Zurück" }).click();
  await expect(panel).toContainText("Komplementärstellung");
  await panel
    .getByRole("button", { name: "Beziehung zu SRV Komplementär-GmbH" })
    .filter({ hasText: "Komplementärstellung" })
    .click();
  await expect(panel).toContainText("0 EUR Haftkapital");
  await expect(panel.getByText("Kapitalquote", { exact: true })).toHaveCount(0);
  await panel.getByRole("button", { name: "Zurück" }).click();
  await panel
    .getByRole("button", { name: "Beziehung zu SRV Komplementär-GmbH" })
    .filter({ hasText: "wirtschaftlichen Zuordnung" })
    .click();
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
    await page.goto(
      process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
    );
    const search = page.getByRole("searchbox");
    await search.fill(source);
    await search.press("Enter");
    await page.getByRole("button", { name: "Profil öffnen" }).click();
    const panel = page.getByRole("dialog");
    await panel
      .getByRole("button", { name: "Beziehung zu " + target, exact: true })
      .first()
      .click();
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
  }
});
