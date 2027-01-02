import { test, expect } from "@playwright/test";
import { drawn } from "./map.ts";
import { pathToFileURL } from "node:url";

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;

test("Die länderübergreifende Identität und Auswahl bleiben mit dem Datenblatt erhalten", async ({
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
  const panel = page.getByRole("dialog", { name: "Detailansicht" });
  await panel.getByRole("button", { name: "Besonderheiten" }).click();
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

  await page.getByRole("button", { name: "Profil öffnen" }).click();
  const sheet = page.getByRole("dialog", { name: "Datenblatt" });
  await expect(
    sheet.getByRole("heading", { name: "Helaba", exact: true }),
  ).toBeVisible();
  await sheet.getByText("Mehr", { exact: true }).click();
  await sheet.getByRole("button", { name: "Auf Karte zeigen" }).click();
  await expect(panel).toHaveCount(0);
  await expect(helaba).toHaveCount(1);
  await expect(helaba).toHaveAttribute("aria-pressed", "true");
});

test("Trägerschaft und Kapitalbeteiligung bleiben gemeinsam im Netz und Nachweis", async ({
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
  expect(await color()).toBeDefined();
  await expect(
    network.getByRole("button", { name: /^Land Hessen → Helaba · / }),
  ).toHaveAccessibleName(
    /^Land Hessen → Helaba · Trägerschaft und Kapitalbeteiligung · .* %/,
  );
  const shared = network.getByRole("button", { name: /^Land Hessen → Helaba/ });
  await expect(shared).toHaveAccessibleName(/%/);
  await expect(shared).toHaveAccessibleName(
    /Trägerschaft und Kapitalbeteiligung/,
  );
  await shared.click();
  const panel = page.getByRole("dialog", { name: "Detailansicht" });
  await panel.getByRole("button", { name: "Besonderheiten" }).click();
  await expect(
    panel.getByText("Nachweise zur Trägerschaft", { exact: true }),
  ).toBeVisible();
  await expect(
    panel.getByText("Nachweise zur Kapitalbeteiligung", { exact: true }),
  ).toBeVisible();
});
