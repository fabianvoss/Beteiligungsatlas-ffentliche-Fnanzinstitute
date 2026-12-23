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
  const panel = page.getByRole("dialog");
  const search = page.getByRole("searchbox");
  const open = async (term: string) => {
    await search.fill(term);
    await search.press("Enter");
    await page.getByRole("button", { name: "Profil öffnen" }).click();
  };
  await open("Holding");
  const table = panel.getByRole("table");
  await expect(table).toContainText("100,00 €");
  await panel.getByRole("button", { name: "Bank A", exact: true }).click();
  await expect(panel).toContainText("teilweise");
  await expect(
    panel.getByRole("button", { name: "Beziehung zu Land" }).first(),
  ).toHaveText("Trägerschaft");
  await expect(table).toContainText("offen");
  await expect(table).toContainText("75,00 %");
  await expect(table).not.toContainText("100,00 %");
  await expect(panel.getByRole("img")).toHaveCount(0);
  await panel.getByRole("button", { name: "Zurück" }).click();
  await panel.getByRole("button", { name: "Bank B", exact: true }).click();
  await expect(table).toContainText("200,00 €");
  await expect(panel.getByRole("img")).toHaveCount(1);
  await table.getByRole("button", { name: "Beziehung zu Holding" }).click();
  await expect(panel).toContainText("200,00 € von 200,00 €");
  await expect(panel).not.toContainText("Trägerschaft");
  await page.keyboard.press("Escape");
  await open("Verband");
  await expect(panel).toContainText("Kapitalstruktur noch nicht erfasst");
  await expect(table).toHaveCount(0);
  await page.keyboard.press("Escape");
  await open("Quote");
  const ring = panel.getByRole("img", { name: /Kapitalstruktur/ });
  await expect(ring.locator("circle")).toHaveCount(2);
  await expect(table).toContainText("75,01 %");
  await expect(table).toContainText("25,00 %");
  await expect(table).toContainText("100,01 %");
  await expect(panel).toContainText(
    "weicht nur deshalb von 100 % ab, weil die veröffentlichten Quoten gerundet sind",
  );
  await expect(table).toContainText("offen");
  const dashes = await ring
    .locator("circle")
    .evaluateAll((circles) =>
      circles.map((c) =>
        Number(c.getAttribute("stroke-dasharray")!.split(" ")[0]),
      ),
    );
  expect(dashes[0]).toBeCloseTo((7501 / 10001) * 100 - 0.35, 6);
  expect(dashes[1]).toBeCloseTo((2500 / 10001) * 100 - 0.35, 6);
  await page.keyboard.press("Escape");
  await open("Konflikt");
  await expect(panel).toContainText("Quellenkonflikt in der Kapitalstruktur");
  await expect(ring).toHaveCount(0);
  await expect(table.locator("i")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await open("Teilweise");
  await expect(table).toContainText("100,00 %");
  await expect(ring).toHaveCount(0);
});
