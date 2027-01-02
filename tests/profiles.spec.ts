import { test, expect } from "@playwright/test";
import { partialExample } from "./example.ts";
import { renderAtlas } from "./render.ts";

test("Profile folgen der ausgewählten Institution auch ohne Referenzbank", async ({
  page,
}) => {
  test.skip(!!process.env.ATLAS_URL, "Nur synthetische Daten");
  const base = partialExample();
  const evidence = base.institutions[0].identity;
  const fixture = {
    ...base,
    institutions: [
      ...base.institutions,
      {
        id: "Quote",
        short: "Quote",
        name: "Quote",
        kind: "Gesellschaft",
        structure: "vollständig",
        identity: evidence,
      },
      {
        id: "Konflikt",
        short: "Konflikt",
        name: "Konflikt",
        kind: "Gesellschaft",
        structure: "vollständig",
        identity: evidence,
        capital: { value: "10000", evidence },
      },
      {
        id: "Teilweise",
        short: "Teilweise",
        name: "Teilweise",
        kind: "Gesellschaft",
        structure: "teilweise",
        identity: evidence,
      },
    ],
    relationships: [
      ...base.relationships,
      {
        id: "holding-quote",
        source: "Holding",
        target: "Quote",
        quote: { value: 7501, evidence },
      },
      {
        id: "land-quote",
        source: "Land",
        target: "Quote",
        quote: { value: 2500, evidence },
        quotePrecision: 10,
      },
      {
        id: "land-konflikt",
        source: "Land",
        target: "Konflikt",
        capital: { value: "10000", evidence },
        quote: {
          value: 10000,
          evidence: [...evidence, { ...evidence[0], location: "Tabelle 2" }],
          conflict: {
            question: "Welche Quote ist maßgeblich?",
            checks: {
              entity: "Derselbe Rechtsträger",
              asOf: "Derselbe Stichtag",
              basis: "Dieselbe Bezugsgröße",
              rounding: "Keine Rundungsfrage",
            },
          },
        },
      },
      {
        id: "land-teilweise",
        source: "Land",
        target: "Teilweise",
        quote: { value: 10000, evidence },
      },
    ],
  };
  await renderAtlas(page, fixture);
  const panel = page.getByRole("dialog", { name: "Datenblatt" });
  const search = page.getByRole("searchbox");
  const open = async (term: string) => {
    await search.fill(term);
    await search.press("Enter");
    await page.getByRole("button", { name: "Profil öffnen" }).click();
  };
  const owners = panel.getByRole("region", { name: "Eigentümer" });
  const detail = page.getByRole("dialog", { name: "Detailansicht" });
  const preview = page.getByRole("region", { name: "Kurzvorschau" });
  await open("Holding");
  await panel.getByText("Mehr", { exact: true }).click();
  await expect(
    panel.getByRole("definition").filter({ hasText: "100,00 €" }),
  ).toBeVisible();
  await panel.getByRole("button", { name: "Bank A", exact: true }).click();
  await expect(preview.getByRole("heading")).toHaveText("Bank A");
  await expect(panel).toContainText("teilweise");
  await panel
    .getByRole("button", { name: "Alle Eigentümer als Liste" })
    .click();
  await expect(
    owners.getByRole("button", { name: /Beziehung zu Land/ }),
  ).toContainText("Trägerschaft");
  await expect(owners).toContainText("offen");
  await expect(owners).toContainText("75,00 %");
  await expect(owners).not.toContainText("100,00 %");
  await preview.getByRole("button", { name: "Zurück" }).click();
  await panel.getByRole("button", { name: "Bank B", exact: true }).click();
  await panel
    .getByRole("button", { name: "Alle Eigentümer als Liste" })
    .click();
  await expect(owners).toContainText("200,00 €");
  await owners.getByRole("button", { name: "Beziehung zu Holding" }).click();
  await detail.getByRole("button", { name: "Besonderheiten" }).click();
  await expect(detail).toContainText("200,00 € von 200,00 €");
  await expect(detail).not.toContainText("Trägerschaft");
  await detail.getByRole("button", { name: "Schließen" }).click();
  await open("Verband");
  await expect(
    panel.getByRole("group", { name: "Eigentümerring" }),
  ).toHaveCount(0);
  await expect(panel).toContainText("Kapitalstruktur noch nicht erfasst");
  await expect(owners.getByRole("listitem")).toHaveCount(0);
  await open("Quote");
  await panel
    .getByRole("button", { name: "Alle Eigentümer als Liste" })
    .click();
  await expect(owners).toContainText("75,01 %");
  await expect(owners).toContainText("25,00 %");
  await panel.getByRole("button", { name: "Zurück", exact: true }).click();
  await panel.getByText("Mehr", { exact: true }).click();
  await expect(panel.getByText("100,01 %", { exact: true })).toBeVisible();
  await expect(panel).toContainText(
    "Die veröffentlichten Quoten sind gerundet.",
  );
  await open("Konflikt");
  await expect(panel).toContainText("Quellenkonflikt in der Kapitalstruktur");
  await open("Teilweise");
  if (
    await panel
      .getByRole("button", { name: "Alle Eigentümer als Liste" })
      .isVisible()
  )
    await panel
      .getByRole("button", { name: "Alle Eigentümer als Liste" })
      .click();
  await expect(owners).toContainText("100,00 %");
});
