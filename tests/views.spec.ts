import { test, expect, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { phone, show, sightButton } from "./controls.ts";

// „Einfluss“ und „Vermögen“ in der Oberfläche (#94). Die Regeln prüft views.test.ts.

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;
const oldenburg = "Öffentliche Leben Oldenburg";

async function open(page: Page, name: string) {
  await page.getByRole("searchbox").fill(name);
  await page.getByRole("searchbox").press("Enter");
}
const net = (page: Page) =>
  page.getByRole("region", { name: "Beteiligungsnetz" });
const figure = (page: Page, from: string) =>
  net(page).getByRole("button", { name: `${from} → ${oldenburg} · ` });
const way = (page: Page) =>
  page.getByRole("region", { name: `Weg von Brandkasse Hannover zu ` });

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(url);
});

test("Ein Knopf schaltet der Reihe nach durch und nennt die Ansicht", async ({
  page,
}) => {
  await open(page, oldenburg);
  const button = sightButton(page);
  const preview = page.getByRole("region", { name: "Kurzvorschau" });
  for (const [sight, shares] of [
    [
      "Einfluss",
      { "Brandkasse Hannover": "90,00 %", "Land Niedersachsen": "10,00 %" },
    ],
    [
      "Vermögen",
      {
        "Brandkasse Hannover": "72,00 %",
        "Land Niedersachsen": "19,00 %",
        SVN: "9,00 %",
      },
    ],
  ] as const) {
    await button.click();
    await expect(button).toHaveAccessibleName(`Ansicht: ${sight}`);
    for (const [from, share] of Object.entries(shares))
      await expect(figure(page, from)).toHaveText(share);
    // On a phone the name of the view stands below the institution, on a wide
    // screen on the button.
    if (phone(page)) await expect(preview.locator(".shown")).toHaveText(sight);
    else await expect(button).toHaveText(sight);
  }
  await button.click();
  await expect(button).toHaveAccessibleName("Ansicht: Unmittelbar");
});

test("Linie, Wert und Institution öffnen den Weg, der Pfeil führt zurück", async ({
  page,
}) => {
  await open(page, oldenburg);
  await show(page, "Einfluss");
  const back = page.getByRole("button", { name: "Zurück", exact: true });
  for (const target of [
    figure(page, "Brandkasse Hannover"),
    net(page).getByRole("button", { name: "Brandkasse Hannover", exact: true }),
  ]) {
    await target.click();
    // From the top down, with every station between.
    await expect(way(page).getByRole("listitem")).toContainText([
      "Brandkasse Hannover",
      "Landesbrandkasse Oldenburg",
      oldenburg,
    ]);
    await back.click();
    await expect(way(page)).toHaveCount(0);
    await expect(sightButton(page)).toHaveAccessibleName("Ansicht: Einfluss");
  }
  const line = net(page)
    .locator(".edge")
    .filter({
      has: page.locator("title", {
        hasText: `Brandkasse Hannover → ${oldenburg} · `,
      }),
    });
  // The line is thin, its box mostly empty: send the click to the line itself.
  await line.dispatchEvent("click");
  await expect(way(page)).toBeVisible();
});

test("Der Rechenweg nennt bei Einfluss die Mehrheit, bei Vermögen den Hinweis", async ({
  page,
}) => {
  await open(page, oldenburg);
  const panel = page.getByRole("dialog");
  for (const [sight, sentences] of [
    [
      "Einfluss",
      [
        "Wer mehr als 50 % an einer Gesellschaft hat",
        "deren Anteile zählen voll",
      ],
    ],
    ["Vermögen", ["kein Anspruch auf Auszahlung", "72,00 %"]],
  ] as const) {
    await show(page, sight);
    await figure(page, "Brandkasse Hannover").click();
    await page.getByRole("button", { name: "Rechenweg" }).click();
    for (const sentence of sentences)
      await expect(panel).toContainText(sentence);
    await panel.getByRole("button", { name: "Schließen" }).click();
    await page.getByRole("button", { name: "Zurück", exact: true }).click();
  }
});

test("Auf einem niedrigen Handy behalten dichte Netze in den berechneten Ansichten ihre Spalten", async ({
  page,
}) => {
  // An iPhone with the bars of its browser. In rings only a few figures show,
  // as it happens once the two notes below the net take more room. The direct
  // view sits right at the limit and depends on the browser's fonts.
  await page.setViewportSize({ width: 393, height: 659 });
  await open(page, "NORD/LB");
  const figures = net(page).locator(".quote:not(.unlabeled)");
  for (const sight of ["Einfluss", "Vermögen"] as const) {
    await show(page, sight);
    await expect.poll(() => figures.count(), sight).toBeGreaterThan(18);
  }
});
