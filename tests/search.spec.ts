import { expect, test, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";

const atlas = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;
const field = (page: Page) => page.getByLabel("Institution oder Kürzel suchen");
const results = (page: Page) => page.locator(".results");

// Safari gibt angeklickten Schaltflächen keinen Fokus: Das Suchfeld verliert
// ihn vor dem Klick, ohne dass ein neues Ziel bekannt ist.
async function likeSafari(page: Page) {
  await page.addInitScript(() =>
    document.addEventListener(
      "mousedown",
      (event) => {
        if (!(event.target as Element).closest("button")) return;
        event.preventDefault();
        (document.activeElement as HTMLElement | null)?.blur();
      },
      true,
    ),
  );
}

test("Ein Klick auf einen Treffer öffnet die Institution auch in Safari", async ({
  page,
}) => {
  await likeSafari(page);
  await page.goto(atlas);
  await field(page).fill("BayernLB");
  await results(page).getByRole("button").first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("BayernLB");
  await expect(field(page)).toHaveValue("");
});

test("Treffer bleiben stehen, wenn nur die Bildschirmtastatur schließt", async ({
  page,
}) => {
  await page.goto(atlas);
  await field(page).fill("BayernLB");
  await field(page).blur();
  await expect(results(page)).toBeVisible();
});

test("Die Trefferliste schließt beim Klick daneben und beim Weitergehen mit der Tastatur", async ({
  page,
}) => {
  await page.goto(atlas);
  await field(page).fill("BayernLB");
  await page.getByRole("main").click({ position: { x: 5, y: 5 } });
  await expect(results(page)).toHaveCount(0);

  await field(page).fill("BayernLB");
  await page.getByRole("button", { name: "Hilfe" }).focus();
  await expect(results(page)).toHaveCount(0);
});
