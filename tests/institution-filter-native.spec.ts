import { expect, test, type Page } from "@playwright/test";
import { bundExample } from "./example.ts";
import { renderAtlas } from "./render.ts";
import { back, choose, settled, show, wayResult, zoom } from "./controls.ts";
import { atlas } from "../src/model.ts";
import type {} from "./filter-native-observer.ts";

const entry = "tests/filter-native-entry.ts";
async function take(page: Page) {
  await settled(page);
  await page.waitForFunction(() => window.filterNativeReady());
  return page.evaluate(() => window.filterNativeSnapshot());
}
type Snapshot = Awaited<ReturnType<typeof take>>;
const geometry = (frame: Snapshot) => ({
  camera: frame.camera,
  positions: frame.positions,
  items: frame.items.map(({ id, x, y, size, symbol }) => ({
    id,
    x,
    y,
    size,
    symbol,
  })),
});
const filter = (page: Page) =>
  page.getByRole("button", { name: /^Filter(?::|$)/ });
const groups = (page: Page) =>
  page.getByRole("group", { name: "Institutionstypen" });
const group = (page: Page, name: string) =>
  groups(page).getByRole("button", { name: new RegExp("^" + name + ",") });
const close = async (page: Page) =>
  page.getByRole("button", { name: "Filter schließen" }).click();
const clickPoint = async (page: Page, frame: Snapshot, id: string) => {
  return tapAt(
    page,
    frame,
    frame.items.find((n) => n.id === id)!,
  );
};
const tapAt = async (
  page: Page,
  frame: Snapshot,
  point: { x: number; y: number },
) => {
  const map = (await page
    .getByRole("region", { name: "Beteiligungsnetz" })
    .boundingBox())!;
  const x = map.x + (point.x * map.width) / frame.screen.width,
    y = map.y + (point.y * map.height) / frame.screen.height;
  const touch = await page.evaluate(() => navigator.maxTouchPoints > 0);
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
};
test("Native Institutionsfilter ändert weder Position noch Größe; echte Namen, Striche und Treffer", async ({
  page,
}, info) => {
  test.skip(!!process.env.ATLAS_URL, "Nur synthetischer nativer Testbestand");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await renderAtlas(page, bundExample(), undefined, entry);
  const before = await take(page);
  await filter(page).click();
  await group(page, "Banken").click();
  const after = await take(page);
  expect(geometry(after)).toEqual(geometry(before));
  expect(after.highlight).toEqual({
    chosen: ["Bank A", "Bank B"],
    near: ["Holding", "Land", "bund"],
  });
  expect(after.items.find((n) => n.id === "Verband")!.alpha).toBeLessThan(0.5);
  for (const item of after.items) {
    expect(item.marks.length, item.id).toBeGreaterThan(0);
    const previous = before.items.find((n) => n.id === item.id)!;
    expect(
      item.marks.map((m) => [m.symbol, m.diameter]),
      item.id,
    ).toEqual(previous.marks.map((m) => [m.symbol, m.diameter]));
    if (item.id === "Verband") {
      expect(item.labels).toEqual([]);
      expect(after.words).not.toContain("Verband");
      expect(item.hit).toEqual({ institution: item.id });
    }
  }
  expect(
    after.items.some(
      (n) => after.highlight!.chosen.includes(n.id) && n.labels.length > 0,
    ),
  ).toBe(true);
  for (const edge of after.edges.filter((e) => e.visible)) {
    const incident = [edge.source, edge.target].some((id) =>
      after.highlight!.chosen.includes(id),
    );
    expect(edge.painted, edge.id).toBe(incident);
    if (!incident) {
      expect(edge.open, edge.id).toBe(false);
      expect(edge.midHit).not.toEqual({ line: edge.id });
    }
  }
  expect(after.controls.length).toBeGreaterThan(0);
  for (const c of after.controls) expect(c.hit).toEqual({ line: c.id });
  await close(page);
  await page.getByRole("button", { name: "Alles aufheben" }).click();
  const cleared = await take(page);
  expect(geometry(cleared)).toEqual(geometry(before));
  expect(cleared.items.map((n) => [n.id, n.labels])).toEqual(
    before.items.map((n) => [n.id, n.labels]),
  );
  expect(cleared.edges).toEqual(before.edges);
  await filter(page).click();
  await group(page, "Banken").click();
  await close(page);
  const reapplied = await take(page);
  expect(geometry(reapplied)).toEqual(geometry(before));
  await clickPoint(page, reapplied, "Verband");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Verband");
  expect((await take(page)).highlight).toBeUndefined();
  await page.getByRole("button", { name: "Auswahl aufheben" }).click();
  expect((await take(page)).highlight).toEqual(after.highlight);
  // Search finds a faded institution; a calculated route suspends the filter too.
  await choose(page, "Verband");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Verband");
  await choose(page, "Bank B");
  await show(page, "Vermögen");
  await page
    .getByRole("region", { name: "Beteiligungsnetz" })
    .getByRole("button", { name: /Land → Bank B/ })
    .click();
  await expect(wayResult(page)).toBeVisible();
  expect((await take(page)).way).toBe(true);
  expect((await take(page)).highlight).toBeUndefined();
  await back(page).click();
  await page.getByRole("button", { name: "Auswahl aufheben" }).click();
  expect((await take(page)).highlight).toEqual(after.highlight);
  await page.getByRole("button", { name: "Alles aufheben" }).click();
  expect((await take(page)).highlight).toBeUndefined();
  await info.attach("actual before/after", {
    body: JSON.stringify({ before, after }),
    contentType: "application/json",
  });
});
test("Institutionsfilter ist an drei Breiten mit Tastatur, Maus und Finger bedienbar", async ({
  page,
}) => {
  test.skip(!!process.env.ATLAS_URL, "Nur synthetischer nativer Testbestand");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await renderAtlas(page, bundExample(), undefined, entry);
  for (const [width, height] of [
    [393, 663],
    [820, 663],
    [1264, 585],
  ]) {
    await page.setViewportSize({ width, height });
    await take(page);
    await filter(page).focus();
    await filter(page).press("Enter");
    await expect(groups(page).getByRole("button")).toHaveCount(6);
    await expect(group(page, "Bund und Länder")).toHaveAccessibleName(
      "Bund und Länder, 2",
    );
    for (const button of await page
      .getByRole("region", { name: "Institutionsfilter" })
      .getByRole("button")
      .all()) {
      const box = (await button.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width + 0.1);
    }
    await group(page, "Banken").focus();
    await group(page, "Banken").press("Space");
    await expect(group(page, "Banken")).toHaveAttribute("aria-pressed", "true");
    await group(page, "Verbände").click();
    const before = await take(page);
    await zoom(page, "in");
    const moved = await take(page);
    expect(moved.camera.k).toBeGreaterThan(before.camera.k);
    await expect(groups(page)).toBeVisible();
    await group(page, "Gesellschaften").click();
    await close(page);
    await expect(filter(page)).toHaveAccessibleName(/Banken.*Gesellschaften/);
    await expect(filter(page)).toContainText("3 Arten");
    await expect(filter(page)).toBeFocused();
    await filter(page).click();
    await page
      .getByRole("region", { name: "Institutionsfilter" })
      .getByRole("button", { name: "Alles aufheben" })
      .click();
    for (const button of await groups(page).getByRole("button").all())
      await expect(button).toHaveAttribute("aria-pressed", "false");
    await close(page);
    await expect(filter(page)).toHaveAccessibleName("Filter");
  }
});
test("Native realer Bestand: Filter verändert das ausgewählte Netz und seine Rechnung nicht", async ({
  page,
}, info) => {
  test.skip(!!process.env.ATLAS_URL, "Nur lokaler beobachteter Bestand");
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await renderAtlas(page, undefined, undefined, entry);
  const before = await take(page);
  await filter(page).click();
  await group(page, "Versicherer").click();
  const after = await take(page);
  expect(geometry(after)).toEqual(geometry(before));
  expect(after.highlight!.chosen).toEqual(
    atlas.graph.institutions
      .filter((n) => n.kind === "Versicherer")
      .map((n) => n.id)
      .sort(),
  );
  expect(after.highlight!.chosen.length).toBeGreaterThan(0);
  expect(after.items.filter((n) => n.alpha === 0.24).length).toBeGreaterThan(0);
  for (const edge of after.edges.filter((e) => e.visible)) {
    const incident = [edge.source, edge.target].some((id) =>
      after.highlight!.chosen.includes(id),
    );
    expect(edge.painted, edge.id).toBe(incident);
    if (!incident) {
      expect(edge.open).toBe(false);
      expect(edge.midHit).not.toEqual({ line: edge.id });
    }
  }
  await close(page);
  expect(after.zoom).toBeLessThan(4); // actual dense full sky, normally no individual open lines
  const witnessed = after.controls.find(
    (c) =>
      c.hit &&
      "line" in c.hit &&
      c.hit.line === c.id &&
      c.at.x > 45 &&
      c.at.x < after.screen.width - 45 &&
      c.at.y > 45 &&
      c.at.y < after.screen.height - 110,
  );
  expect(
    witnessed,
    "actual exposed chosen-incident line in full sky",
  ).toBeDefined();
  const actualEdge = after.edges.find((e) => e.id === witnessed!.id)!;
  expect(actualEdge.painted).toBe(true);
  expect(
    [actualEdge.source, actualEdge.target].some((id) =>
      after.highlight!.chosen.includes(id),
    ),
  ).toBe(true);
  await tapAt(page, after, witnessed!.at);
  const relationship = page.getByRole("dialog");
  await expect(relationship).toBeVisible();
  for (const id of [actualEdge.source, actualEdge.target])
    await expect(relationship).toContainText(atlas.profile(id).short);
  await relationship.getByRole("button", { name: "Schließen" }).click();
  const faded = after.items.find(
    (n) =>
      n.alpha === 0.24 &&
      n.marks.length > 0 &&
      n.hit &&
      "institution" in n.hit &&
      n.hit.institution === n.id &&
      n.x > 45 &&
      n.x < after.screen.width - 45 &&
      n.y > 45 &&
      n.y < after.screen.height - 110,
  );
  expect(faded).toBeDefined();
  await clickPoint(page, after, faded!.id);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    atlas.profile(faded!.id).short,
  );
  expect((await take(page)).highlight).toBeUndefined();
  await choose(page, "NORD/LB");
  await show(page, "Vermögen");
  const selected = await take(page);
  expect(selected.highlight).toBeUndefined();
  await expect(
    page
      .getByRole("region", { name: "Beteiligungsnetz" })
      .getByRole("button", { name: /Land Niedersachsen → NORD\/LB/ }),
  ).toBeVisible();
  // Same real camera movement in two independent apps. Clearing the filter
  // must return the ordinary labels, including placement memory after moving.
  const ordinaryPage = await page.context().newPage();
  try {
    await ordinaryPage.setViewportSize(page.viewportSize()!);
    await ordinaryPage.emulateMedia({ reducedMotion: "reduce" });
    await renderAtlas(ordinaryPage, undefined, undefined, entry);
    await page.reload(); // Test fixture was a setContent page; remount exact stock.
    await renderAtlas(page, undefined, undefined, entry);
    await Promise.all([take(ordinaryPage), take(page)]);
    await filter(page).click();
    await group(page, "Versicherer").click();
    await close(page);
    const move = async (p: Page) => {
      const current = await take(p);
      const from = {
        x: current.screen.width * 0.48,
        y: current.screen.height * 0.47,
      };
      const to = { x: from.x + 34, y: from.y - 22 };
      await p.evaluate(
        ({ from, to }) => window.filterNativeMove(1.7, from, to),
        { from, to },
      );
      return take(p);
    };
    const [ordinary, moved] = await Promise.all([
      move(ordinaryPage),
      move(page),
    ]);
    expect(geometry(moved)).toEqual(geometry(ordinary));
    await page.getByRole("button", { name: "Alles aufheben" }).click();
    const cleared = await take(page);
    expect(geometry(cleared)).toEqual(geometry(ordinary));
    expect(cleared.items.map((n) => [n.id, n.labels])).toEqual(
      ordinary.items.map((n) => [n.id, n.labels]),
    );
    expect(cleared.edges).toEqual(ordinary.edges);
    await info.attach("actual stock filter", {
      body: JSON.stringify({
        before,
        after,
        selected,
        ordinary,
        moved,
        cleared,
      }),
      contentType: "application/json",
    });
  } finally {
    await ordinaryPage.close();
  }
});
