import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";

test("Suche, Trägerschaft, Originalbelege und Niedersachsen", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (req) => {
    if (req.url().startsWith("http")) requests.push(req.url());
  });
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const search = page.getByRole("searchbox");
  const panel = page.getByRole("dialog");
  for (const term of ["NORD/LB", "Norddeutsche Landesbank"]) {
    await search.fill(term);
    await search.press("Enter");
    await expect(panel).toContainText("Magdeburg");
    await expect(panel).toContainText("Anstalt des öffentlichen Rechts");
    await expect(panel).toContainText("Geschäftsbank");
    await expect(panel).toContainText("Staatsvertrag");
    await panel.getByRole("button", { name: "Schließen" }).click();
  }
  await page
    .getByRole("button", { name: "Kapitalstruktur", exact: true })
    .click();
  const table = page.getByRole("table");
  await expect(table).toContainText("3.182.164.975,31");
  for (const name of [
    "HanBG",
    "Land Niedersachsen",
    "Land Sachsen-Anhalt",
    "SVN",
    "SZV",
    "SBV",
    "FIDES Gamma",
    "FIDES Delta",
  ]) {
    await table.getByRole("button", { name, exact: true }).click();
    await expect(panel).toContainText(name);
    await expect(panel).toContainText("§ 2 Abs. 1");
    await expect(panel).toContainText("§ 3 Abs. 1");
    await expect(panel.getByRole("link").first()).toHaveAttribute(
      "href",
      /Satzung.pdf/,
    );
    if (name.startsWith("FIDES"))
      await expect(panel).toContainText(
        "Weisungsrechte und weitere Vertragsinhalte sind nicht belegt",
      );
    await page.keyboard.press("Escape");
  }
  await page.getByRole("button", { name: "Zusammengefasst" }).click();
  await expect(table).toContainText("58,11 %");
  await expect(table).not.toContainText("HanBG");
  await expect(table).toContainText("3.182.164.975,31");
  await table.getByRole("button", { name: "Niedersachsen gesamt" }).click();
  await expect(panel).toContainText("9,12 %");
  await expect(panel).toContainText("48,99 %");
  await expect(panel).toContainText("1.849.164.975,90");
  await expect(
    panel.getByRole("link", { name: /Geschäftsbericht/i }),
  ).toHaveAttribute("href", /#page=14/);
  await expect(panel).toContainText("Anm. 1–9");
  for (let i = 1; i <= 9; i++)
    await expect(
      panel.getByText(new RegExp("^Anm\\. " + i + "(?:$| ·)")),
    ).toBeVisible();
  await expect(panel).toContainText("Sparkassenverband Niedersachsen");
  await expect(panel).toContainText("Stand: 20. Juni 2025");
  await expect(panel).toContainText("(HanBG): 48,99 Prozent");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Einzeln" }).click();
  await expect(table).toContainText("48,99 %");
  await expect(
    page.getByText("NORD/LB und unmittelbare Träger", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  if (!process.env.ATLAS_URL) expect(requests).toEqual([]);
});

test("Das Netz zeigt alle gerichteten Kapitalbeteiligungen und behält die Gruppierung beim Ansichtswechsel", async ({
  page,
}) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const dialog = page.getByRole("dialog");
  await expect(graph).toBeVisible();
  const links = graph.getByRole("button", { name: /→ NORD\/LB/ });
  await expect(links).toHaveCount(8);
  for (const name of [
    "HanBG",
    "Land Niedersachsen",
    "Land Sachsen-Anhalt",
    "SVN",
    "SZV",
    "SBV",
    "FIDES Gamma",
    "FIDES Delta",
  ]) {
    const node = graph.getByRole("button", {
      name: new RegExp("^" + name + " →"),
    });
    await expect(node).toBeInViewport({ ratio: 0.99 });
    await node.click({ timeout: 3000 });
    await expect(dialog).toContainText(name);
    await expect(dialog).toContainText("Stammkapital");
    await dialog.getByRole("button", { name: "Schließen" }).click();
  }
  await graph.getByRole("button", { name: "Profil NORD/LB" }).click();
  await expect(dialog).toContainText("Magdeburg");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Zusammengefasst" }).click();
  await expect(links).toHaveCount(7);
  await expect(graph).not.toContainText("HanBG");
  await graph
    .getByRole("button", { name: /Niedersachsen gesamt → NORD\/LB.*58,11/ })
    .click();
  await expect(dialog).toContainText("1.849.164.975,90");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Vergrößern" }).click();
  await page.getByRole("button", { name: "Ansicht einpassen" }).click();
  await page
    .getByRole("button", { name: "Kapitalstruktur", exact: true })
    .click();
  await expect(page.getByRole("table")).toContainText("58,11 %");
  await page.getByRole("button", { name: "Netzwerk", exact: true }).click();
  await expect(links).toHaveCount(7);
});
