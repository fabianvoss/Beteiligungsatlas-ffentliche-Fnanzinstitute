import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";

test("DSGV und FIDES Beta bleiben bis zur entfernten Ansicht als Institutionen erkennbar", async ({
  page,
}) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const network = page.getByRole("region", { name: "Beteiligungsnetz" });
  const search = page.getByRole("searchbox");
  const zoomOut = page.getByRole("button", { name: "Verkleinern" });
  const focus = async (term: string) => {
    await search.fill(term);
    await search.press("Enter");
  };
  for (const term of ["DSGV e.V.", "FIDES Beta"]) {
    await focus(term);
    const nodes = ["DSGV e.V.", "FIDES Beta"].map((name) =>
      network.getByRole("button", { name, exact: true }),
    );
    for (let i = 0; i < 3; i++) {
      for (const node of nodes) await expect(node.locator("svg")).toBeVisible();
      await zoomOut.click();
    }
    await zoomOut.click();
    for (const node of nodes) await expect(node.locator(".core")).toBeVisible();
  }
});

test("Pfeile tragen die Beziehungsart, Richtung und belegte Kapitalquote ohne dauerhafte Rollenbeschriftung", async ({
  page,
}, info) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const network = page.getByRole("region", { name: "Beteiligungsnetz" });
  const search = page.getByRole("searchbox");
  await search.fill("FIDES Beta");
  await search.press("Enter");
  const trustLabel = "DSGV e.V. → FIDES Beta · Treuhand";
  const trust = network.getByRole("button", { name: trustLabel, exact: true });
  const capital = network.getByRole("button", { name: /FIDES Beta → Helaba/ });
  await expect(trust).toBeEmpty();
  await expect(trust).toHaveAttribute("title", trustLabel);
  await expect(capital).toHaveText("4,11 %");
  const arrow = network
    .locator(".edge")
    .filter({ has: page.locator("title", { hasText: trustLabel }) });
  const capitalArrow = network
    .locator(".edge")
    .filter({ has: page.locator("title", { hasText: /FIDES Beta → Helaba/ }) });
  const tint = async (edge: typeof arrow) =>
    edge.locator("path[marker-end]").getAttribute("stroke");
  expect(await tint(arrow)).not.toEqual(await tint(capitalArrow));
  await expect(arrow.locator("title")).toHaveText(trustLabel);
  await trust.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { level: 2 })).toContainText(
    "DSGV e.V.",
  );
  await expect(dialog).toContainText("Treuhand");
  await expect(dialog).not.toContainText("Kapitalquote");
  await dialog.getByRole("button", { name: "Schließen" }).click();
  if (info.project.name === "Mobil") await trust.tap();
  else await trust.click();
  await expect(dialog).toContainText("Treuhand");
  await dialog.getByRole("button", { name: "Schließen" }).click();
  const point = await arrow
    .locator("path[marker-end]")
    .evaluate((path: SVGPathElement) => {
      const p = path
        .getPointAtLength(path.getTotalLength() * 0.7)
        .matrixTransform(path.getScreenCTM()!);
      return { x: p.x, y: p.y };
    });
  if (info.project.name === "Mobil")
    await page.touchscreen.tap(point.x, point.y);
  else {
    await page.mouse.move(point.x, point.y);
    await expect(arrow).toHaveCSS("cursor", "pointer");
    await page.mouse.click(point.x, point.y);
  }
  await expect(dialog).toContainText("Treuhand");
});

test("Lichtpunkte in der Gesamtansicht und im Fokus zeigen den Namen bei Bedarf", async ({
  page,
}, info) => {
  const url = new URL(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  url.searchParams.set("datenstand", "nordlb-2025-12-31");
  await page.goto(url.href);
  const network = page.getByRole("region", { name: "Beteiligungsnetz" });
  const bank = network.getByRole("button", { name: "NORD/LB", exact: true });
  const zoom = page.getByRole("button", { name: "Verkleinern" });
  for (let i = 0; i < 4; i++) await zoom.click();
  await expect(bank.locator(".core")).toBeVisible();
  const label = bank.locator(".map-tooltip");
  await expect(label).not.toBeVisible();
  if (info.project.name === "Mobil") await bank.tap();
  else {
    await bank.hover();
    await expect(label).toHaveText("NORD/LB");
    await expect(label).toBeVisible();
    await zoom.hover();
    await expect(label).not.toBeVisible();
    await page.keyboard.press("Tab");
    await bank.focus();
    await expect(label).toBeVisible();
    await page.keyboard.press("Enter");
  }
  await expect(bank).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("region", { name: "Kurzvorschau" }),
  ).toContainText("NORD/LB");
  for (let i = 0; i < 4; i++) await zoom.click();
  await expect(bank.locator(".core")).toBeVisible();
  if (info.project.name !== "Mobil") {
    await bank.hover();
    await expect(label).toBeVisible();
  } else await bank.tap();
});
