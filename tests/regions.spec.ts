import { test, expect, type Locator } from "@playwright/test";
import { toggleFilters } from "./controls.ts";
import { drawn } from "./map.ts";
import countries from "../data/universe/laender-2025-12-31.json" with { type: "json" };
import { pathToFileURL } from "node:url";

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;

/** The entry of one Land under „Datenstand und Abdeckung“. */
const land = (panel: Locator, name: string) =>
  panel.getByRole("group", { name, exact: true });

for (const [width, height] of [
  [393, 663],
  [1264, 585],
])
  test(`Der Datenstand zeigt für jedes Land Zuordnung und Abdeckung, bei ${width} × ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto(url);
    await expect(
      page.getByRole("button", { name: "Länderübersicht" }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: /Datenstand/ }).click();
    const panel = page.getByRole("dialog");
    await expect(panel).toContainText(
      "Die regionalen Zuordnungen bilden keine eigenen Kanten im Netz.",
    );
    const lands = panel.locator("details.land");
    await expect(lands).toHaveCount(16);
    for (const [i, { name, associations }] of countries.regions.entries()) {
      const entry = lands.nth(i);
      const summary = entry.locator(":scope > summary");
      await expect(summary).toContainText(name);
      await expect(summary).toContainText(
        /\d+ geprüft · \d+ teilweise erfasst · \d+ offen/,
      );
      await summary.click();
      await expect(
        entry.getByRole("button", { name: `Profil ${name} öffnen` }),
      ).toBeVisible();
      await expect(
        entry.getByText("Fundstellen zur Zuordnung", { exact: true }),
      ).toHaveCount(associations.length);
      await expect(
        entry.locator(".region-association small").first(),
      ).toContainText(associations[0].label);
      // Scope, date and reason of each line of the coverage.
      const rows = entry.locator(".region-coverage > li");
      expect(await rows.count()).toBeGreaterThan(3);
      await expect(rows.first()).toContainText(/Prüfbereich .+ · \d\d\./);
      await expect(rows.first()).toBeVisible();
      expect(
        await panel.evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true);
      await summary.click();
    }
    const bremen = land(panel, "Bremen");
    await expect(bremen.locator(":scope > summary")).toContainText(
      "Landesbankzuständigkeit offen",
    );
    const hesse = land(panel, "Hessen");
    await hesse.locator(":scope > summary").click();
    await expect(hesse).not.toContainText("Landesbankzuständigkeit offen");
    await expect(hesse).toContainText("Regionalverband");
    await expect(hesse).toContainText(/Abdeckung: .*teilweise erfasst/);
    const sources = hesse.locator(".region-association .proof").first();
    await sources.locator(":scope > summary").click();
    await expect(sources.getByRole("link").first()).toBeVisible();
    // Coming back from a profile, the Land is still open.
    await hesse.getByRole("button", { name: "Helaba", exact: true }).click();
    await expect(
      panel.getByRole("heading", { name: "Helaba", exact: true }),
    ).toBeVisible();
    await panel.getByRole("button", { name: "Zurück" }).click();
    await expect(sources.getByRole("link").first()).toBeVisible();
  });

test("Die länderübergreifende Identität, Auswahl und Filter bleiben beim Blick in den Datenstand erhalten", async ({
  page,
}) => {
  await page.goto(url);
  await expect(
    page.getByRole("heading", { name: "Beziehungsnetz" }),
  ).toBeVisible();
  const network = page.getByRole("region", { name: "Beteiligungsnetz" });
  await expect(network).toBeVisible();
  const helaba = network.getByRole("button", { name: "Helaba", exact: true });
  const search = page.getByRole("searchbox");
  await search.fill("Helaba");
  await search.press("Enter");
  await expect(helaba).toHaveCount(1);
  await network.getByRole("button", { name: /Land Hessen → Helaba/ }).click();
  const panel = page.getByRole("dialog");
  await panel.getByText("Nachweise zur Trägerschaft", { exact: true }).click();
  await expect(panel.getByText("§ 4 Abs. 1, S. 7").first()).toBeVisible();
  await panel
    .getByText("Nachweise zur Kapitalbeteiligung", { exact: true })
    .click();
  await expect(
    panel
      .getByRole("link", { name: "Beteiligungsbericht des Landes Hessen 2025" })
      .first(),
  ).toHaveAttribute("href", /#page=129$/);
  await panel.getByRole("button", { name: "Schließen" }).click();

  await toggleFilters(page);
  const membership = page.getByRole("checkbox", {
    name: "Mitgliedschaft",
    exact: true,
  });
  await membership.uncheck();
  await toggleFilters(page);
  // A phone leads to the record from the profile, not while one is chosen.
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  await panel.getByRole("button", { name: /Datenstand und Abdeckung/ }).click();
  for (const name of ["Hessen", "Thüringen"]) {
    const entry = land(panel, name);
    await entry.locator(":scope > summary").click();
    await expect(
      entry.getByRole("button", { name: "Helaba", exact: true }),
    ).toBeVisible();
  }
  // The Helaba of Thüringen is the institution chosen on the map.
  await land(panel, "Thüringen")
    .getByRole("button", { name: "Helaba", exact: true })
    .click();
  await panel.getByRole("button", { name: "Auf Karte zeigen" }).click();
  await expect(panel).toHaveCount(0);
  await expect(helaba).toHaveCount(1);
  await expect(helaba).toHaveAttribute("aria-pressed", "true");
  await toggleFilters(page);
  await expect(membership).not.toBeChecked();
});

test("Trägerschaft und Kapitalbeteiligung filtern Beschriftungen unabhängig im Netz", async ({
  page,
}) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const network = page.getByRole("region", { name: "Beteiligungsnetz" });
  const search = page.getByRole("searchbox");
  await search.fill("Helaba");
  await search.press("Enter");
  const color = async () => (await drawn(page, "Land Hessen", "Helaba")).color;
  const capitalColor = await color();
  await expect(
    network.getByRole("button", { name: /^Land Hessen → Helaba · / }),
  ).toHaveAccessibleName(
    /^Land Hessen → Helaba · Trägerschaft und Kapitalbeteiligung · .* %/,
  );
  await toggleFilters(page);
  const capital = page.getByRole("checkbox", {
    name: "Kapitalbeteiligung",
    exact: true,
  });
  const holder = page.getByRole("checkbox", {
    name: "Trägerschaft",
    exact: true,
  });
  await capital.uncheck();
  await toggleFilters(page);
  const edge = network.getByRole("button", {
    name: "Land Hessen → Helaba · Trägerschaft",
    exact: true,
  });
  await expect(edge).toBeVisible();
  await expect(edge).toBeEmpty();
  expect(await color()).not.toEqual(capitalColor);
  await toggleFilters(page);
  await capital.check();
  await holder.uncheck();
  await toggleFilters(page);
  const shared = network.getByRole("button", { name: /^Land Hessen → Helaba/ });
  await expect(shared).toHaveAccessibleName(/%/);
  await expect(shared).not.toHaveAccessibleName(/Trägerschaft/);
  await shared.click();
  const panel = page.getByRole("dialog");
  await expect(
    panel.getByText("Nachweise zur Trägerschaft", { exact: true }),
  ).toBeVisible();
  await expect(
    panel.getByText("Nachweise zur Kapitalbeteiligung", { exact: true }),
  ).toBeVisible();
});
