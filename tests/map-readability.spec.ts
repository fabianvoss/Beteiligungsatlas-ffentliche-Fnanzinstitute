import { test, expect } from "@playwright/test";
import { toggleFilters, zoom } from "./controls.ts";
import { pathToFileURL } from "node:url";

test("Sicherungsreserve und FIDES Beta bleiben bis zur entfernten Ansicht als Institutionen erkennbar", async ({
  page,
}) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const network = page.getByRole("region", { name: "Beteiligungsnetz" });
  const search = page.getByRole("searchbox");
  const focus = async (term: string) => {
    await search.fill(term);
    await search.press("Enter");
  };
  for (const term of ["Sicherungsreserve", "FIDES Beta"]) {
    await focus(term);
    const nodes = ["Sicherungsreserve der Landesbanken", "FIDES Beta"].map(
      (name) => network.getByRole("button", { name, exact: true }),
    );
    for (let i = 0; i < 3; i++) {
      for (const node of nodes) await expect(node.locator("svg")).toBeVisible();
      await zoom(page, "out");
    }
    await zoom(page, "out");
    // Bei mehr als 100 Institutionen ersetzt ganz aus der Ferne die Zeichnung
    // aus Lichtpunkten die einzelnen Symbole.
    await expect(network.locator("canvas")).toBeVisible();
    for (const node of nodes) await expect(node).toHaveCount(0);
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
  const trustLabel =
    "Sicherungsreserve der Landesbanken → FIDES Beta · Treuhand";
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
    "Sicherungsreserve der Landesbanken",
  );
  await expect(dialog).toContainText("Treuhand");
  await expect(dialog).not.toContainText("Kapitalquote");
  await dialog.getByRole("button", { name: "Schließen" }).click();
  if (info.project.use.hasTouch) await trust.tap();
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
  if (info.project.use.hasTouch) await page.touchscreen.tap(point.x, point.y);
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
  const node = network.getByRole("button", { name: "HanBG", exact: true });
  for (let i = 0; i < 4; i++) await zoom(page, "out");
  await expect(node.locator(".core")).toBeVisible();
  const label = node.locator(".map-tooltip");
  await expect(label).not.toBeVisible();
  if (info.project.use.hasTouch) await node.tap();
  else {
    await node.hover();
    await expect(label).toHaveText("HanBG");
    await expect(label).toBeVisible();
    await page.getByRole("button", { name: "Verkleinern" }).hover();
    await expect(label).not.toBeVisible();
    await page.keyboard.press("Tab");
    await node.focus();
    await expect(label).toBeVisible();
    await page.keyboard.press("Enter");
  }
  await expect(node).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("region", { name: "Kurzvorschau" }),
  ).toContainText("HanBG");
  for (let i = 0; i < 4; i++) await zoom(page, "out");
  await expect(node.locator(".core")).toBeVisible();
  if (!info.project.use.hasTouch) {
    await node.hover();
    await expect(label).toBeVisible();
  } else await node.tap();
});

test("Direkte Nachbarn bleiben untereinander sichtbar und auswählbar", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const network = page.getByRole("region", { name: "Beteiligungsnetz" });
  const search = page.getByRole("searchbox");
  const dialog = page.getByRole("dialog");
  const cases = [
    {
      focus: "HanBG",
      title:
        "Land Niedersachsen → NORD/LB · Trägerschaft und Kapitalbeteiligung",
      names: ["Land Niedersachsen", "NORD/LB"],
      quota: "9,12 %",
    },
    {
      focus: "Land Niedersachsen",
      title: "HanBG → NORD/LB · Trägerschaft und Kapitalbeteiligung",
      names: ["HanBG", "NORD/LB"],
      quota: "48,99 %",
    },
    // The NORD/LB has so many neighbors that they stand in columns, without
    // the lines among them.
    {
      focus: "Öffentliche Sach Braunschweig",
      title:
        "Land Niedersachsen → NORD/LB · Trägerschaft und Kapitalbeteiligung",
      names: ["Land Niedersachsen", "NORD/LB"],
      quota: "9,12 %",
    },
  ];
  for (const { focus, title, names, quota } of cases) {
    await search.fill(focus);
    await search.press("Enter");
    const active = network.getByRole("button", { name: focus, exact: true });
    await expect(active).toHaveAttribute("aria-pressed", "true");
    for (const name of names)
      await expect(
        network.getByRole("button", { name, exact: true }),
      ).toBeVisible();
    // On a low screen part of the net lies below the window.
    await network.scrollIntoViewIfNeeded();
    const arrow = network.locator(".edge.fade").filter({
      has: page.locator("title", { hasText: title }),
    });
    const path = arrow.locator("path[marker-end]");
    // Horizontal SVG paths can have a zero-height bounding box even
    // though their stroke is painted and selectable.
    await expect(path).toHaveCount(1);
    expect(
      await path.evaluate((el: SVGPathElement) => el.getTotalLength()),
    ).toBeGreaterThan(0);
    await expect(arrow.locator("title")).toHaveText(title);
    await expect(arrow).toHaveCSS("opacity", "0.36");
    // Secondary connections remain unlabeled and selectable on the line.
    await expect(
      network.getByRole("button", { name: title + " · " + quota, exact: true }),
    ).toHaveCount(0);
    const activeBox = (await active.boundingBox())!;
    // The middle of the connecting path must lie clear of the focused
    // symbol, including when the focus has exactly two neighbors.
    const middle = await path.evaluate((el: SVGPathElement) => {
      const p = el
        .getPointAtLength(el.getTotalLength() / 2)
        .matrixTransform(el.getScreenCTM()!);
      return { x: p.x, y: p.y };
    });
    expect(
      Math.hypot(
        middle.x - activeBox.x - activeBox.width / 2,
        middle.y - activeBox.y - activeBox.height / 2,
      ),
    ).toBeGreaterThan(activeBox.width / 2 + 8);
    // Find a real, exposed point of the arrow to verify that the SVG
    // connection itself can be opened.
    const point = await path.evaluate((el: SVGPathElement) => {
      for (let i = 3; i <= 17; i++) {
        const p = el
          .getPointAtLength((el.getTotalLength() * i) / 20)
          .matrixTransform(el.getScreenCTM()!);
        // A tap right beside a figure or symbol goes to that button.
        const clear = [-10, 0, 10].every((dx) =>
          [-10, 0, 10].every(
            (dy) =>
              !document.elementFromPoint(p.x + dx, p.y + dy)?.closest("button"),
          ),
        );
        if (
          clear &&
          document.elementFromPoint(p.x, p.y)?.closest(".edge") ===
            el.parentElement
        )
          return { x: p.x, y: p.y };
      }
      return null;
    });
    expect(point).not.toBeNull();
    if (info.project.use.hasTouch)
      await page.touchscreen.tap(point!.x, point!.y);
    else {
      await page.mouse.move(point!.x, point!.y);
      await expect(arrow).toHaveCSS("cursor", "pointer");
      await page.mouse.click(point!.x, point!.y);
    }
    for (const name of names) await expect(dialog).toContainText(name);
    await expect(dialog).toContainText(quota);
    await dialog.getByRole("button", { name: "Schließen" }).click();
    await expect(active).toHaveAttribute("aria-pressed", "true");
  }
  // Lines beyond the neighbors only show from farther away.
  await zoom(page, "out");
  await toggleFilters(page);
  const capital = page.getByRole("checkbox", {
    name: "Kapitalbeteiligung",
    exact: true,
  });
  const cross = network.locator(".edge.fade").filter({
    has: page.locator("title", { hasText: /Land Niedersachsen → HanBG/ }),
  });
  await capital.uncheck();
  await expect(cross).toHaveCount(0);
  await capital.check();
  await expect(cross).toHaveCount(1);
});

test("Linien aus dem Hintergrund liegen unter denen zwischen sichtbaren Nachbarn", async ({
  page,
}) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const network = page.getByRole("region", { name: "Beteiligungsnetz" });
  const search = page.getByRole("searchbox");
  await search.fill("HanBG");
  await search.press("Enter");
  await expect(
    network.getByRole("button", { name: "HanBG", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  // The background only shows from farther away.
  await zoom(page, "out");
  // In SVG the last element is painted on top and receives the click.
  const lines = network.locator(".edge.fade title");
  await expect.poll(() => lines.count()).toBeGreaterThan(1);
  await expect(lines.last()).toHaveText(
    "Land Niedersachsen → NORD/LB · Trägerschaft und Kapitalbeteiligung",
  );
});
