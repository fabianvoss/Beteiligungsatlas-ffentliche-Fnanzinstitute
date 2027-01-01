import { expect, test, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { atlas as model } from "../src/model.ts";
import { symbolSizes } from "../src/sizes.ts";
import { graphDigest, isBundReleaseStock } from "./bund-release-policy.ts";
import {
  choose,
  fingers,
  phone,
  settled,
  show,
  toggleFilters,
  wholeNet,
  zoom,
} from "./controls.ts";
import { collisions } from "./map.ts";
import { actuallyEnlarged, releaseNativeUrl } from "./release-native.ts";
import type {} from "./release-native-entry.ts";
import { releasePointState } from "./release-point.ts";

const atlas = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;
const oldenburg = "Landessparkasse zu Oldenburg";
const oldenburgId = "landessparkasse-oldenburg";
const bundStock = isBundReleaseStock(graphDigest(model.graph));

test("Die Auswahl lässt sich mit einem Tipp aufheben, auch nach mehreren Schritten", async ({
  page,
}) => {
  await page.goto(atlas);
  const search = page.getByRole("searchbox");
  const chosen = page.getByRole("region", { name: "Kurzvorschau" });
  const overview = page.getByRole("heading", { name: "Beziehungsnetz" });
  for (const name of [
    "Auswahl aufheben",
    "Beteiligungsatlas, zur Startansicht",
  ]) {
    for (const term of ["BayernLB", "NORD/LB", "HanBG"]) {
      await search.fill(term);
      await search.press("Enter");
      await expect(chosen).toContainText(term);
    }
    await page.getByRole("button", { name }).click();
    await expect(chosen).toHaveCount(0);
    await expect(overview).toBeVisible();
  }
});

test("Das Kreuz löst nur den Fokus, das Netz bleibt an der Stelle", async ({
  page,
}, info) => {
  const canCheckNear =
    bundStock && !!info.project.use.hasTouch && !process.env.ATLAS_URL;
  test.slow(
    canCheckNear,
    "Auf dem Bund-Bestand kann ein Nahnachweis hinzukommen",
  );
  await page.goto(canCheckNear ? await releaseNativeUrl() : atlas);
  const search = page.getByRole("searchbox");
  const net = page.getByRole("region", { name: "Beteiligungsnetz" });
  const chosen = page.getByRole("region", { name: "Kurzvorschau" });
  for (const term of ["NORD/LB", "SVN", oldenburg]) {
    await search.fill(term);
    await search.press("Enter");
    await expect(chosen).toContainText(term);
    const node = net.getByRole("button", { name: term, exact: true });
    const offset = async () => {
      await settled(page);
      const [a, b] = [(await node.boundingBox())!, (await net.boundingBox())!];
      return {
        x: a.x + a.width / 2 - b.x - b.width / 2,
        y: a.y + a.height / 2 - b.y - b.height / 2,
      };
    };
    const center = (p: { x: number; y: number }) =>
      Math.max(Math.abs(p.x), Math.abs(p.y));
    await expect(node).toHaveAttribute("aria-pressed", "true");
    const before = await offset();
    const scale =
      term === oldenburg && canCheckNear
        ? await page.evaluate(() => window.releaseZoom().relative)
        : undefined;
    // These ordinary openings are centered. SVN can be a cloud whose
    // measured sectors put its focus away from the viewport center.
    if (term !== "SVN") expect(center(before), term).toBeLessThan(2);
    await page.getByRole("button", { name: "Auswahl aufheben" }).click();
    await expect(chosen).toHaveCount(0);
    // Nothing is chosen; the institution remains at its opening location.
    await expect(node).toHaveAttribute("aria-pressed", "false");
    await settled(page);
    await expect(net.locator(".fade")).toHaveCount(0);
    await expect
      .poll(async () => {
        const after = await offset();
        return Math.max(
          Math.abs(after.x - before.x),
          Math.abs(after.y - before.y),
        );
      })
      .toBeLessThan(2);
    if (center(before) < 2)
      await expect.poll(async () => center(await offset())).toBeLessThan(2);
    // Once they have arrived, names cover neither each other nor a figure or
    // symbol.
    expect(await collisions(page), term).toEqual([]);
    const label = node.locator("span");
    if (scale === undefined || (await label.count())) {
      await expect(label).toBeVisible();
    } else {
      await verifyOldenburgNameNear(page, scale, !!info.project.use.hasTouch);
      await expect(chosen).toContainText(oldenburg);
      await page.getByRole("button", { name: "Auswahl aufheben" }).click();
      await expect(chosen).toHaveCount(0);
    }
  }
  // From here the way to all institutions is one tap.
  await page.getByRole("button", { name: "Gesamtansicht" }).click();
  await settled(page);
  await expect(net.locator(".planet:not(.point)")).toHaveCount(0);
});

async function verifyOldenburgNameNear(
  page: Page,
  scale: number,
  touch: boolean,
) {
  const see = () => page.evaluate((id) => window.releasePoint(id), oldenburgId);
  const opening = await see();
  const near: Awaited<ReturnType<typeof see>>[] = [];
  try {
    const zoomBefore = await page.evaluate(() => window.releaseZoom());
    // The map's fitting scale can change when the phone header collapses.
    expect(zoomBefore.relative).toBeCloseTo(scale, 6);
    expect(opening?.name).toBeUndefined();
    expect(releasePointState(opening, oldenburgId, true)).toBe("ready");
    const minSymbol = symbolSizes(phone(page)).small;
    const isReachable = (state: Awaited<ReturnType<typeof see>>) =>
      state?.name === oldenburg &&
      releasePointState(state, oldenburgId, true) === "ready" &&
      state.tiles.some(
        (tile) =>
          tile.kind === state.kind &&
          tile.symbol &&
          (tile.diameter ?? 0) >= minSymbol,
      );
    for (let step = 0; step < 8; step++) {
      await zoom(page, "in", opening!.at);
      await settled(page);
      const state = await see();
      near.push(state);
      if (isReachable(state)) break;
    }
    const found = near.at(-1);
    const enlarged = await page.evaluate(() => window.releaseZoom());
    expect(actuallyEnlarged(zoomBefore, enlarged, oldenburg)).toBe(true);
    expect(isReachable(found)).toBe(true);
    const at = found!.at;
    if (touch) await page.touchscreen.tap(Math.round(at.x), Math.round(at.y));
    else await page.mouse.click(Math.round(at.x), Math.round(at.y));
  } finally {
    await test.info().attach("Oldenburg · Platz beim Aufheben und Nahbereich", {
      body: JSON.stringify({ opening, near }),
      contentType: "application/json",
    });
  }
}

test("Auf dem Handy passt das Netz samt Bedienung auf einen Bildschirm", async ({
  page,
}) => {
  // An iPhone with the bars of its browser.
  await page.setViewportSize({ width: 393, height: 663 });
  await page.goto(atlas);
  const search = page.getByRole("searchbox");
  const net = page.getByRole("region", { name: "Beteiligungsnetz" });
  // A smaller font makes an iPhone zoom into the field.
  await expect(search).toHaveCSS("font-size", "16px");
  for (const term of ["", "NORD/LB", "Landessparkasse zu Oldenburg"]) {
    if (term) {
      await search.fill(term);
      await search.press("Enter");
    }
    await expect(net).toBeInViewport({ ratio: 1 });
    // The controls leave the net most of the screen, with a name on two lines too.
    expect((await net.boundingBox())!.y, term).toBeLessThan(130);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollHeight - innerHeight,
      ),
      term,
    ).toBe(0);
    for (const button of await page
      .locator(".controls button, header button, summary")
      .all()) {
      const { width, height } = (await button.boundingBox())!;
      expect(width).toBeGreaterThanOrEqual(34);
      expect(height).toBeGreaterThanOrEqual(34);
    }
  }
});

test("Auch auf einem Laptop passt das Netz samt Bedienung auf einen Bildschirm", async ({
  page,
}) => {
  // Full HD at 150 percent, with the bars of the browser and of Windows.
  await page.setViewportSize({ width: 1264, height: 585 });
  await page.goto(atlas);
  const search = page.getByRole("searchbox");
  const net = page.getByRole("region", { name: "Beteiligungsnetz" });
  for (const term of ["", "WFB Bremen", "NORD/LB", "BayernLB"]) {
    if (term) {
      await search.fill(term);
      await search.press("Enter");
    }
    await expect(net).toBeInViewport({ ratio: 1 });
    const { y, height } = (await net.boundingBox())!;
    expect(y, term).toBeLessThan(130);
    expect(height, term).toBeGreaterThan(400);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollHeight - innerHeight,
      ),
      term,
    ).toBe(0);
  }
});

test("Im schmalen Fenster am Rechner behält die Auswahlzeile Platz für den Namen", async ({
  page,
}) => {
  await page.goto(atlas);
  const search = page.getByRole("searchbox");
  const net = page.getByRole("region", { name: "Beteiligungsnetz" });
  const chosen = page.getByRole("region", { name: "Kurzvorschau" });
  for (const width of [761, 900, 1050]) {
    await page.setViewportSize({ width, height: 600 });
    await search.fill("SV Saar");
    await search.press("Enter");
    await show(page, "Unmittelbar");
    const before = (await net.boundingBox())!;
    await show(page, "Vermögen");
    const name = chosen.getByRole("heading");
    // One line, not broken into letters or words.
    expect((await name.boundingBox())!.height, `${width}`).toBeLessThan(30);
    // Who is left out and what the figures mean.
    await expect(page.locator(".holdings p")).toContainText(/^Ohne /);
    const note = (await page.locator(".holdings p").boundingBox())!;
    const picture = (await net.boundingBox())!;
    expect(note.y).toBeGreaterThanOrEqual(picture.y + picture.height);
    // Dense nets need the height, and switching must not move the net.
    expect(picture).toEqual(before);
    const zoomBox = (await page.locator(".zoom").boundingBox())!;
    expect(note.x + note.width).toBeLessThanOrEqual(zoomBox.x);
    for (const entry of await page.locator(".legend span").all()) {
      const box = (await entry.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(note.y + note.height);
      expect(box.y + box.height).toBeLessThanOrEqual(600);
    }
  }
});

test("Der Filter behält seinen Namen, wenn eine Art abgewählt ist", async ({
  page,
}) => {
  await page.goto(atlas);
  const filter = page.locator(".relationship-filters summary");
  await toggleFilters(page);
  await page.getByRole("checkbox").first().uncheck();
  for (const width of [393, 900, 1264]) {
    await page.setViewportSize({ width, height: 663 });
    await expect(filter).toHaveAccessibleName(
      /^Beziehungen filtern, \d+ von \d+ Arten$/,
    );
  }
});

test("Auch beim Verkleinern nennt die Legende eines dichten Netzes nur seine Arten", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1264, height: 585 });
  await page.goto(atlas);
  const search = page.getByRole("searchbox");
  await search.fill("NORD/LB");
  await search.press("Enter");
  const legend = page.locator(".legend span");
  await expect(legend.first()).toBeVisible();
  const kinds = await legend.allTextContents();
  await zoom(page, "out");
  await expect(legend).toHaveText(kinds);
});

test("Am Handy steht der Name dicht neben dem Pfeil zurück", async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 663 });
  await page.goto(atlas);
  const search = page.getByRole("searchbox");
  await search.fill("NORD/LB");
  await search.press("Enter");
  const chosen = page.getByRole("region", { name: "Kurzvorschau" });
  const back = (await chosen
    .getByRole("button", { name: "Zurück" })
    .boundingBox())!;
  const name = (await chosen.getByRole("heading").boundingBox())!;
  expect(name.x - back.x - back.width).toBeLessThanOrEqual(2);
});

test("Um die Auswahl stehen ihre Nachbarn hell und die übrigen von Anfang an blass, Verschieben wählt nichts Neues", async ({
  page,
}) => {
  await page.goto(atlas);
  const net = page.getByRole("region", { name: "Beteiligungsnetz" });
  await choose(page, "WFB Bremen");
  await expect(net.locator(".planet:not(.fade)")).toHaveCount(6);
  const own = await net
    .locator(".planet:not(.fade)")
    .evaluateAll((all) => all.map((el) => el.ariaLabel));
  const pale = net.locator(".planet.fade");
  expect(await pale.count()).toBeGreaterThan(3);
  // They have no names yet and only the line between two neighbors opens.
  await expect(pale.locator("span")).toHaveCount(0);
  const lines = net.locator(".quote.beyond");
  await expect(lines).toHaveCount(1);
  await expect(lines).toHaveAccessibleName(/^BAB → Bürgschaftsbank Bremen/);
  // What comes to the middle gets clearer, while the selection stays.
  const box = (await net.boundingBox())!;
  const x = box.x + box.width / 2;
  const touch = await fingers(page, net, box.y + box.height - 60);
  for (let i = 0; i < 3; i++) {
    await touch("touchStart", x + 150);
    for (let step = 1; step <= 5; step++)
      await touch("touchMove", x + 150 - 60 * step);
    await touch("touchEnd");
  }
  await settled(page);
  // The six bright ones are no longer all that carry names.
  const now = await net
    .locator(".planet:has(span)")
    .evaluateAll((all) => all.map((el) => el.ariaLabel));
  expect(now.filter((name) => !own.includes(name)).length).toBeGreaterThan(0);
  await expect(
    page.getByRole("region", { name: "Kurzvorschau" }),
  ).toContainText("WFB Bremen");
  expect(await collisions(page)).toEqual([]);
});

test("Auf dem Handy erscheint die Gesamtansicht erst, wenn das Netz verschoben ist", async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 663 });
  await page.goto(atlas);
  const whole = page.getByRole("button", { name: "Gesamtansicht" });
  await expect(whole).toHaveCount(0);
  await zoom(page, "in");
  await expect(whole).toBeVisible();
  await wholeNet(page);
  await expect(whole).toHaveCount(0);
});

test("Lichtpunkte wandern nur auf den Linien der gewählten Institution", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(atlas);
  const net = page.getByRole("region", { name: "Beteiligungsnetz" });
  const lights = net.locator(".glint");
  const search = page.getByRole("searchbox");
  await search.fill("FIDES Gamma");
  await search.press("Enter");
  // They repaint the net all the time, so the rest of it has to go without.
  await zoom(page, "out");
  await settled(page);
  await expect(net.locator(".planet.fade")).not.toHaveCount(0);
  await expect(net.locator(".quote:not(.beyond)")).toHaveCount(2);
  await expect(lights).toHaveCount(2);
  await page.getByRole("button", { name: "Auswahl aufheben" }).click();
  await settled(page);
  await expect(lights).toHaveCount(0);
});
