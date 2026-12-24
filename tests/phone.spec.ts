import { expect, test } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { toggleFilters, wholeNet, zoom } from "./controls.ts";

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
  // The atlas sign also leads out of the overview of the Länder.
  await page.getByRole("button", { name: "Länderübersicht" }).click();
  await expect(overview).toHaveCount(0);
  await page.getByRole("button", { name: /zur Startansicht/ }).click();
  await expect(overview).toBeVisible();
});

test("Das Kreuz löst nur den Fokus, das Netz bleibt an der Stelle", async ({
  page,
}) => {
  await page.goto(atlas);
  const search = page.getByRole("searchbox");
  const net = page.getByRole("region", { name: "Beteiligungsnetz" });
  const chosen = page.getByRole("region", { name: "Kurzvorschau" });
  for (const term of ["NORD/LB", "SVN", "Landessparkasse zu Oldenburg"]) {
    await search.fill(term);
    await search.press("Enter");
    await expect(chosen).toContainText(term);
    await page.getByRole("button", { name: "Auswahl aufheben" }).click();
    await expect(chosen).toHaveCount(0);
    // Nothing is chosen, and the institution still stands in the middle by name.
    const node = net.getByRole("button", { name: term, exact: true });
    await expect(node).toHaveAttribute("aria-pressed", "false");
    await expect(node.getByText(term)).toBeVisible();
    await expect(net.locator(".fade")).toHaveCount(0);
    const off = async () => {
      const [a, b] = [(await node.boundingBox())!, (await net.boundingBox())!];
      return Math.max(
        Math.abs(a.x + a.width / 2 - b.x - b.width / 2),
        Math.abs(a.y + a.height / 2 - b.y - b.height / 2),
      );
    };
    await expect.poll(off).toBeLessThan(2);
    // Once they have arrived, names cover neither each other nor a figure or
    // symbol.
    const covering = () =>
      net.evaluate((el) => {
        const boxes = [
          ...el.querySelectorAll(
            ".planet > span:not(.map-tooltip), .quote:not(.unlabeled), .planet",
          ),
        ]
          .filter((e) => e.checkVisibility({ visibilityProperty: true }))
          .map((e) => ({ e, box: e.getBoundingClientRect() }));
        return boxes.flatMap(({ e, box }, i) =>
          boxes
            .slice(i + 1)
            .filter(
              (o) =>
                !e.contains(o.e) &&
                !(e.matches(".planet") && o.e.matches(".planet")) &&
                Math.min(box.right, o.box.right) -
                  Math.max(box.left, o.box.left) >
                  1 &&
                Math.min(box.bottom, o.box.bottom) -
                  Math.max(box.top, o.box.top) >
                  1,
            )
            .map((o) => `${e.textContent} auf ${o.e.textContent}`),
        );
      });
    await expect.poll(covering, term).toEqual([]);
  }
  // From here the way to all institutions is one tap.
  await page.getByRole("button", { name: "Gesamtansicht" }).click();
  await expect(net.locator("canvas")).toBeVisible();
});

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
  const toggle = page.getByRole("button", {
    name: "Mittelbare Beteiligungen anzeigen",
  });
  for (const width of [761, 900, 1050]) {
    await page.setViewportSize({ width, height: 600 });
    await search.fill("SV Saar");
    await search.press("Enter");
    if ((await toggle.getAttribute("aria-pressed")) === "true")
      await toggle.click();
    const before = (await net.boundingBox())!;
    await toggle.click();
    const name = chosen.getByRole("heading");
    // One line, not broken into letters or words.
    expect((await name.boundingBox())!.height, `${width}`).toBeLessThan(30);
    const note = (await page.getByText(/^Ohne /).boundingBox())!;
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

test("Um die Auswahl stehen nur ihre Nachbarn, Verkleinern zeigt die übrigen blass", async ({
  page,
}) => {
  await page.goto(atlas);
  const net = page.getByRole("region", { name: "Beteiligungsnetz" });
  const search = page.getByRole("searchbox");
  await search.fill("WFB Bremen");
  await search.press("Enter");
  await expect(net.locator(".planet:not(.fade)")).toHaveCount(6);
  const others = net.locator(".planet.fade").filter({ visible: true });
  // Of the faded lines, only the one between two neighbors remains.
  const lines = net.locator(".edge.fade title");
  await expect(others).toHaveCount(0);
  await expect(lines).toHaveText([/^BAB → Bürgschaftsbank Bremen/]);
  await zoom(page, "out");
  await expect(others).not.toHaveCount(0);
  await expect.poll(() => lines.count()).toBeGreaterThan(1);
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
  await expect(net.locator(".edge.fade").first()).toBeAttached();
  await expect(net.locator(".edge:not(.fade) .glint")).toHaveCount(2);
  await expect(lights).toHaveCount(2);
  await page.getByRole("button", { name: "Auswahl aufheben" }).click();
  await expect(net.locator(".edge").first()).toBeAttached();
  await expect(lights).toHaveCount(0);
});
