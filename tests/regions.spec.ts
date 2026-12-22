import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";

test("Netz und Länderübersicht bewahren die länderübergreifende Identität, Auswahl und Filter", async ({
  page,
}) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  await expect(
    page.getByRole("heading", { name: "Beziehungsnetz" }),
  ).toBeVisible();
  const network = page.getByRole("region", { name: "Beteiligungsnetz" });
  await expect(network).toBeVisible();
  const search = page.getByRole("searchbox");
  await search.fill("Helaba");
  await search.press("Enter");
  await expect(
    network.getByRole("button", { name: "Helaba", exact: true }),
  ).toHaveCount(1);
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

  await page.getByText("Beziehungen filtern", { exact: false }).click();
  const membership = page.getByRole("checkbox", {
    name: "Mitgliedschaft",
    exact: true,
  });
  await membership.uncheck();
  await page.getByText("Beziehungen filtern", { exact: false }).click();
  await page
    .getByRole("button", { name: "Länderübersicht", exact: true })
    .click();
  const regions = page.getByRole("region", { name: "Länderübersicht" });
  await expect(regions.getByRole("heading", { level: 2 })).toHaveCount(16);
  for (const country of ["Hessen", "Thüringen"]) {
    const region = regions.getByRole("region", { name: country, exact: true });
    await expect(
      region.getByRole("button", { name: "Helaba", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  }
  await page.getByText("Beziehungen filtern", { exact: false }).click();
  await expect(membership).not.toBeChecked();
  await page.getByText("Beziehungen filtern", { exact: false }).click();
  await regions
    .getByRole("region", { name: "Thüringen", exact: true })
    .getByRole("button", { name: "Profil Helaba öffnen" })
    .click();
  await expect(
    panel.getByRole("heading", { name: "Helaba", exact: true }),
  ).toBeVisible();
  await panel.getByRole("button", { name: "Schließen" }).click();
  await page.getByRole("button", { name: "Netz", exact: true }).click();
  await expect(
    network.getByRole("button", { name: "Helaba", exact: true }),
  ).toHaveCount(1);
  await expect(
    network.getByRole("button", { name: "Helaba", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByText("Beziehungen filtern", { exact: false }).click();
  await expect(membership).not.toBeChecked();
});

test("Trägerschaft und Kapitalbeteiligung filtern Beschriftungen unabhängig in Netz und Länderübersicht", async ({
  page,
}) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const network = page.getByRole("region", { name: "Beteiligungsnetz" });
  const search = page.getByRole("searchbox");
  await search.fill("Helaba");
  await search.press("Enter");
  const arrow = network.locator(".edge").filter({
    has: page.locator("title", { hasText: /Land Hessen → Helaba/ }),
  });
  const stroke = arrow.locator("path[marker-end]");
  const capitalColor = await stroke.getAttribute("stroke");
  await expect(arrow.locator("title")).toHaveText(
    "Land Hessen → Helaba · Trägerschaft und Kapitalbeteiligung",
  );
  await page.getByText("Beziehungen filtern", { exact: false }).click();
  const capital = page.getByRole("checkbox", {
    name: "Kapitalbeteiligung",
    exact: true,
  });
  const holder = page.getByRole("checkbox", {
    name: "Trägerschaft",
    exact: true,
  });
  await capital.uncheck();
  await page.getByText("Beziehungen filtern", { exact: false }).click();
  const edge = network.getByRole("button", {
    name: "Land Hessen → Helaba · Trägerschaft",
    exact: true,
  });
  await expect(edge).toBeVisible();
  await expect(edge).toBeEmpty();
  await expect(stroke).not.toHaveAttribute("stroke", capitalColor!);
  await expect(edge).toHaveAttribute(
    "title",
    "Land Hessen → Helaba · Trägerschaft",
  );
  await page
    .getByRole("button", { name: "Länderübersicht", exact: true })
    .click();
  await expect(
    page
      .getByRole("region", { name: "Gefilterte Beziehungen der Auswahl" })
      .getByRole("button", {
        name: "Land Hessen → Helaba · Trägerschaft",
        exact: true,
      }),
  ).toBeVisible();
  await page.getByText("Beziehungen filtern", { exact: false }).click();
  await capital.check();
  await holder.uncheck();
  await page.getByText("Beziehungen filtern", { exact: false }).click();
  const listed = page
    .getByRole("region", { name: "Gefilterte Beziehungen der Auswahl" })
    .getByRole("button", { name: /Land Hessen → Helaba/ });
  await expect(listed).toContainText("%");
  await expect(listed).not.toContainText("Trägerschaft");
  await listed.click();
  const panel = page.getByRole("dialog");
  await expect(
    panel.getByText("Nachweise zur Trägerschaft", { exact: true }),
  ).toBeVisible();
  await expect(
    panel.getByText("Nachweise zur Kapitalbeteiligung", { exact: true }),
  ).toBeVisible();
});
