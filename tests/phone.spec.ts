import { expect, test } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { symbolSizes } from "../src/sizes.ts";
import {
  choose,
  fingers,
  phone,
  settled,
  show,
  sightButton,
  wholeNet,
  zoom,
} from "./controls.ts";
import { collisions } from "./map.ts";
import { actuallyEnlarged, releaseNativeUrl } from "./release-native.ts";
import type {} from "./release-native-entry.ts";
import { releasePointState, type ReleasePoint } from "./release-point.ts";
import {
  releasedFocusCases,
  releasedNameQualification,
} from "./released-name-space.ts";
import { completeMapName } from "./selected-name.ts";

const atlas = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;

test("Die Auswahl lässt sich mit einem Tipp aufheben, auch nach mehreren Schritten", async ({
  page,
}) => {
  await page.goto(atlas);
  const search = page.getByRole("searchbox");
  const chosen = page.getByRole("region", { name: "Kurzvorschau" });
  const overview = page.getByRole("heading", { name: "Beziehungsnetz" });
  for (const name of [
    "Auswahl aufheben",
    "Beteiligungsgalaxie, zur Startansicht",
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
}) => {
  await page.goto(process.env.ATLAS_URL || (await releaseNativeUrl()));
  const search = page.getByRole("searchbox");
  const net = page.getByRole("region", { name: "Beteiligungsnetz" });
  const chosen = page.getByRole("region", { name: "Kurzvorschau" });
  for (const [id, term] of [
    ["nordlb", "NORD/LB"],
    ["svn", "SVN"],
  ] as const) {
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
    await expect(node).toHaveAttribute("aria-pressed", "true");
    const before = await offset();
    await expect(node).toBeInViewport({ ratio: 1 });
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
    // Once they have arrived, names cover neither each other nor a figure or
    // symbol.
    expect(await collisions(page), term).toEqual([]);
    await expect(node.locator("span")).toBeVisible();
    if (!process.env.ATLAS_URL) {
      const point = await page.evaluate((id) => window.releasePoint(id), id);
      expect(point?.tiles.some((tile) => tile.kind === point.kind)).toBe(true);
      expect(point?.rounded).toBe(id);
      const x = Math.round(point!.at.x),
        y = Math.round(point!.at.y);
      if (phone(page)) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
      await expect(chosen.getByRole("heading")).toHaveText(term);
      await expect(node).toHaveAttribute("aria-pressed", "true");
      await page.getByRole("button", { name: "Auswahl aufheben" }).click();
      await expect(chosen).toHaveCount(0);
      await settled(page);
    }
  }
  // From here the way to all institutions is one tap.
  await page.getByRole("button", { name: "Gesamtansicht" }).click();
  await settled(page);
  await expect(net.locator(".planet:not(.point)")).toHaveCount(0);
});

// The header can collapse after release. Measure against the map, not the page.
const offsetInMap = ({ local, screen }: ReleasePoint) => ({
  x: local.x - screen.width / 2,
  y: local.y - screen.height / 2,
});

for (const [id, name] of releasedFocusCases) {
  test(`Nach dem Fokuslösen bleibt ${name} einzeln erreichbar`, async ({
    page,
  }, info) => {
    test.slow(!!info.project.use.hasTouch, "Native Gesten für den Nahbereich");
    const point = () => page.evaluate((id) => window.releasePoint(id), id);
    const see = () => page.evaluate((id) => window.releaseName(id), id);
    const view = () => page.evaluate(() => window.releaseZoom());
    await page.goto(await releaseNativeUrl());
    await choose(page, name);
    const chosen = page.getByRole("region", { name: "Kurzvorschau" });
    const title = chosen.getByRole("heading", { level: 1 });
    await expect(title).toHaveText(name);
    const focus = await point();
    const focusZoom = (await view()).relative;
    expect(releasePointState(focus, id, true)).toBe("ready");

    const releaseFocus = async () => {
      const release = page.getByRole("button", { name: "Auswahl aufheben" });
      if (info.project.use.hasTouch) await release.tap();
      else await release.click();
      await expect(chosen).toHaveCount(0);
      await settled(page);
    };
    const chooseAt = async (position: ReleasePoint["at"]) => {
      const x = Math.round(position.x);
      const y = Math.round(position.y);
      if (info.project.use.hasTouch) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
      await expect(title).toHaveText(name);
      await settled(page);
      expect((await point())?.selected).toBe(id);
      return { x, y };
    };
    await releaseFocus();
    const opening = await see();
    const zoomBefore = await view();
    const near: Awaited<ReturnType<typeof see>>[] = [];
    let openingTap: ReleasePoint["at"] | undefined;
    let tap: ReleasePoint["at"] | undefined;
    try {
      expect(opening).toBeDefined();
      const from = offsetInMap(focus!);
      const to = offsetInMap(opening!.point);
      const stable =
        Math.max(Math.abs(from.x - to.x), Math.abs(from.y - to.y)) < 2;
      expect(zoomBefore.relative).toBeCloseTo(focusZoom, 6);
      expect(stable).toBe(true);
      expect(opening?.member?.painted).toBe(true);
      expect(await collisions(page), name).toEqual([]);

      const minSymbol = symbolSizes(phone(page)).small;
      const reachable = (state: Awaited<ReturnType<typeof see>>) =>
        state?.member?.painted &&
        state.member.hit &&
        state.symbol?.inside &&
        !state.symbol.covering.length &&
        state.symbol.diameter >= minSymbol &&
        completeMapName(state.name ?? [], name) &&
        releasePointState(state.point, id, true) === "ready";
      let state = opening;
      const named = opening!.point.name !== undefined;
      if (named) {
        expect(completeMapName(opening!.name ?? [], name)).toBe(true);
        expect(releasePointState(opening!.point, id, true)).toBe("ready");
        await expect(
          page
            .getByRole("region", { name: "Beteiligungsnetz" })
            .getByRole("button", { name, exact: true })
            .locator("span"),
        ).toBeVisible();
        if (!opening!.symbol) {
          const limit = opening!.sizeLimit;
          expect(limit).toBeDefined();
          expect(limit!.planned).toBeLessThan(limit!.full);
          expect(opening!.point.tiles.every((tile) => !tile.symbol)).toBe(true);
          openingTap = await chooseAt(opening!.point.at);
          await releaseFocus();
          state = await see();
          const again = offsetInMap(state!.point);
          expect(again.x).toBeCloseTo(to.x, 3);
          expect(again.y).toBeCloseTo(to.y, 3);
          expect((await view()).relative).toBeCloseTo(zoomBefore.relative, 6);
        }
      }

      if (!named || !opening!.symbol) {
        for (let step = 0; step < 16; step++) {
          await zoom(page, "in", state?.point.at ?? opening!.point.at);
          await settled(page);
          state = await see();
          near.push(state);
          if (reachable(state)) break;
        }
        expect(actuallyEnlarged(zoomBefore, await view(), name)).toBe(true);
        if (!named) {
          const space = opening!.space;
          expect(space).toBeDefined();
          expect(
            releasedNameQualification({
              ...space!,
              stable,
              reached: !!reachable(state),
            }),
          ).toBe(true);
        }
        expect(await collisions(page), name).toEqual([]);
      }
      expect(reachable(state), `${name} mit Name, Vollsymbol und Treffer`).toBe(
        true,
      );
      tap = await chooseAt(state!.point.at);
    } finally {
      await info.attach("Platz beim Aufheben und Nahbereich", {
        body: JSON.stringify({
          focus,
          focusZoom,
          opening,
          releasedZoom: zoomBefore.relative,
          near,
          openingTap,
          tap,
        }),
        contentType: "application/json",
      });
    }
  });
}

for (const [width, height] of [
  [393, 663],
  [820, 650],
  [1264, 585],
]) {
  test(`Die Kopfzeile hält den Ansichtsknopf sichtbar und kündigt die Ansicht an bei ${width} px`, async ({
    page,
  }) => {
    // The full stock boots and opens two nets at each width.
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height });
    await page.goto(atlas);
    const header = page.getByRole("banner");
    const button = sightButton(page);
    const search = header.getByRole("searchbox");
    const help = header.getByRole("button", { name: "Hilfe", exact: true });
    const status = header.getByRole("status");
    await expect(button).toHaveCount(1);
    await expect(
      header.getByRole("button", { name: "Ansicht: Unmittelbar" }),
    ).toBeDisabled();
    await expect(button).toHaveText("Unmittelbar");
    const initial = (await button.boundingBox())!;
    expect(initial.width).toBeGreaterThanOrEqual(44);
    expect(initial.height).toBeGreaterThanOrEqual(44);
    const searchBox = (await search.boundingBox())!;
    const helpBox = (await help.boundingBox())!;
    expect(searchBox.x + searchBox.width).toBeLessThanOrEqual(initial.x);
    expect(initial.x + initial.width).toBeLessThanOrEqual(helpBox.x);

    await choose(page, "Sparkasse Emden");
    await button.press("Enter");
    await expect(button).toHaveText("Einfluss");
    await expect(status).toHaveText("Ansicht: Einfluss");
    expect(await button.boundingBox()).toEqual(initial);

    await choose(page, "NORD/LB");
    await expect(button).toHaveAccessibleName("Ansicht: Einfluss");
    await page.getByRole("button", { name: "Zurück", exact: true }).click();
    await expect(button).toHaveAccessibleName("Ansicht: Einfluss");
    await page.getByRole("button", { name: "Auswahl aufheben" }).click();
    await expect(button).toBeDisabled();
    await expect(button).toHaveText("Einfluss");
    expect(await button.boundingBox()).toEqual(initial);
  });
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

for (const width of [761, 900, 1050]) {
  test(`Im schmalen Fenster am Rechner behält die Auswahlzeile Platz für den Namen bei ${width} × 600`, async ({
    page,
  }) => {
    // Load the full stock and switch through both calculations before opening the note.
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height: 600 });
    await page.goto(atlas);
    await expect(page.getByRole("main")).toHaveCSS("padding-bottom", "70px");
    const search = page.getByRole("searchbox");
    const net = page.getByRole("region", { name: "Beteiligungsnetz" });
    const chosen = page.getByRole("region", { name: "Kurzvorschau" });
    await search.fill("SV Saar");
    await search.press("Enter");
    await show(page, "Unmittelbar");
    const before = (await net.boundingBox())!;
    await show(page, "Vermögen");
    const name = chosen.getByRole("heading");
    // One line, not broken into letters or words.
    expect((await name.boundingBox())!.height, `${width}`).toBeLessThan(30);
    // The control for the note fits below the map itself.
    const context = page.getByRole("button", {
      name: "Besondere Quoten",
      exact: true,
    });
    await expect(context).toBeVisible();
    const note = (await page.locator(".holdings p").boundingBox())!;
    const picture = (await net.boundingBox())!;
    expect(note.y).toBeGreaterThanOrEqual(picture.y + picture.height);
    // Dense nets need the height, and switching must not move the net.
    expect(picture).toEqual(before);
    const zoomBox = (await page.locator(".zoom").boundingBox())!;
    expect(note.x + note.width).toBeLessThanOrEqual(zoomBox.x);
    const filter = (await page
      .getByRole("button", { name: "Filter", exact: true })
      .boundingBox())!;
    expect(filter.y).toBeGreaterThanOrEqual(note.y + note.height);
    expect(filter.y + filter.height).toBeLessThanOrEqual(600);
    await context.click();
    const panel = page.getByRole("dialog");
    await expect(panel.getByText(/^Ohne /)).toBeVisible();
    await expect(
      panel.getByText("Rechnerischer Anteil, kein Anspruch auf Auszahlung."),
    ).toBeVisible();
    await panel.getByRole("button", { name: "Schließen" }).click();
  });
}

test("Kopfzeile und Hilfe zeigen die Beziehungsarten ohne Filter", async ({
  page,
}, { project }) => {
  await page.goto(atlas);
  const native = page.viewportSize()!;
  const sizes =
    project.name === "Desktop"
      ? [393, 820, 1264].map((width) => ({ width, height: 663 }))
      : [native];
  for (const size of sizes) {
    await page.setViewportSize(size);
    await expect(page.getByTitle("Beziehungen filtern")).toHaveCount(0);
    const helpButton = page.getByRole("button", { name: "Hilfe", exact: true });
    if (project.use.hasTouch) await helpButton.tap();
    else await helpButton.click();
    const help = page.getByRole("dialog");
    await expect(help).not.toContainText("Beziehungen filtern");
    await expect(help).toContainText(
      "Die Pfeilfarben kennzeichnen die Beziehungsarten",
    );
    for (const kind of [
      "Trägerschaft",
      "Mitgliedschaft",
      "Zentralbankfunktion",
      "Organisatorische Zuordnung",
      "Treuhand",
      "Komplementärstellung",
      "Kapitalbeteiligung",
    ])
      await expect(help.getByText(kind, { exact: true })).toBeVisible();
    await help.getByRole("button", { name: "Schließen" }).click();
  }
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
