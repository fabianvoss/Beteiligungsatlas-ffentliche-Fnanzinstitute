import { expect, test, type Locator } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { choose, pointers, settled, show } from "./controls.ts";

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;

for (const [width, height] of [
  [393, 663],
  [820, 650],
  [1264, 585],
]) {
  test(`Datenblatt und Karte bleiben gemeinsam bedienbar bei ${width} px`, async ({
    page,
  }, info) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height });
    await page.goto(url);
    await choose(page, "Helaba");
    const trigger = page.getByRole("button", { name: "Profil öffnen" });
    await trigger.click();
    const sheet = page.getByRole("dialog", { name: "Datenblatt" });
    const map = page.getByRole("region", { name: "Beteiligungsnetz" });
    await expect(
      sheet.getByRole("heading", { name: "Helaba", exact: true }),
    ).toBeVisible();
    await expect(sheet).toContainText("Frankfurt am Main und Erfurt");
    if (width === 393) {
      const grip = sheet.getByRole("button", { name: "Datenblatt vergrößern" });
      const half = (await sheet.boundingBox())!;
      expect(half.height).toBeCloseTo(height / 2, 0);
      const initial = (await grip.boundingBox())!;
      expect(initial.height).toBeGreaterThanOrEqual(44);
      await page.mouse.move(
        initial.x + initial.width / 2,
        initial.y + initial.height / 2,
      );
      await page.mouse.down();
      await page.mouse.move(initial.x + initial.width / 2, initial.y - 100, {
        steps: 4,
      });
      await page.mouse.up();
      await expect(
        sheet.getByRole("button", { name: "Datenblatt verkleinern" }),
      ).toHaveAttribute("aria-expanded", "true");
      await sheet
        .getByRole("button", { name: "Datenblatt verkleinern" })
        .click();
      await expect(grip).toHaveAttribute("aria-expanded", "false");
      await expect
        .poll(async () => (await sheet.boundingBox())!.height)
        .toBeCloseTo(half.height, 0);
      const mapBounds = (await map.boundingBox())!;
      const clear = { x: mapBounds.x + 8, y: mapBounds.y + 8 };
      expect(clear.y).toBeLessThan(half.y);
      expect(
        await page.evaluate(
          ({ x, y }) => !!document.elementFromPoint(x, y)?.closest(".viewport"),
          clear,
        ),
      ).toBe(true);
      const focus = map.getByRole("button", { name: "Helaba", exact: true });
      const startingX = (await focus.boundingBox())!.x;
      await page.mouse.move(clear.x, clear.y);
      await page.mouse.down();
      await page.mouse.move(clear.x + 42, clear.y, { steps: 4 });
      await page.mouse.up();
      await settled(page);
      await expect
        .poll(async () => (await focus.boundingBox())!.x)
        .toBeGreaterThan(startingX + 10);
    } else {
      const [mapBox, sheetBox] = await Promise.all([
        map.boundingBox(),
        sheet.boundingBox(),
      ]);
      expect(mapBox!.x + mapBox!.width).toBeLessThanOrEqual(sheetBox!.x);
    }
    await expect(sheet.locator("details")).toHaveCount(2);
    await expect(sheet.locator("details details")).toHaveCount(0);
    const owners = sheet.getByRole("region", { name: "Eigentümer" });
    const all = owners.getByRole("button", {
      name: "Alle Eigentümer als Liste",
    });
    const ring = owners.getByRole("group", { name: "Eigentümerring" });
    await expect(ring).toBeVisible();
    if (width === 393) {
      await ringFits(ring, sheet);
      await page.screenshot({ path: info.outputPath("datenblatt-393.png") });
    }
    await all.press("Enter");
    expect(await owners.getByRole("listitem").count()).toBeGreaterThan(5);
    await sheet
      .getByRole("button", { name: "Zurück", exact: true })
      .press("Enter");
    await expect(all).toBeFocused();
    await show(page, "Vermögen");
    await all.click();
    await expect(
      owners.getByRole("button", { name: /^Beziehung zu Land Hessen/ }),
    ).toContainText("32,61 %");
    await sheet.getByRole("button", { name: "Schließen" }).click();
    await expect(trigger).toBeFocused();
    await expect(
      page.getByRole("region", { name: "Kurzvorschau" }),
    ).toContainText("Helaba");
  });
}

test.describe("Mobiler Datenblattgriff", () => {
  test.use({ hasTouch: true });

  test("Das Datenblatt folgt dem Finger und gleitet in beide Höhen", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 393, height: 663 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(url);
    await choose(page, "Helaba");
    await page.getByRole("button", { name: "Profil öffnen" }).click();
    const sheet = page.getByRole("dialog", { name: "Datenblatt" });
    const grip = sheet.getByRole("button", {
      name: /Datenblatt (verkleinern|vergrößern)/,
    });
    const height = async () => (await sheet.boundingBox())!.height;
    const half = 331.5;
    const full = 545;
    const touch = await pointers(page, grip);

    for (const [expanded, start, target] of [
      [false, half, full],
      [true, full, half],
    ] as const) {
      const bounds = (await grip.boundingBox())!;
      const x = bounds.x + bounds.width / 2;
      const y = bounds.y + bounds.height / 2;
      const offset = expanded ? 75 : -75;
      await touch("touchStart", [{ x, y }]);
      await touch("touchMove", [{ x, y: y + offset }]);
      await expect.poll(height).toBeCloseTo(start - offset, 0);
      await expect(grip).toHaveAttribute("aria-expanded", String(expanded));

      const intermediate = start - offset;
      const animation = await sheet.evaluateHandle((panel) => ({
        midpoint: new Promise<number | null>((resolve) => {
          window.addEventListener(
            "pointerup",
            () => {
              const motion = panel
                .getAnimations()
                .find(
                  (animation) =>
                    "transitionProperty" in animation &&
                    animation.transitionProperty === "height",
                );
              const duration = motion?.effect?.getComputedTiming().duration;
              if (!motion || typeof duration !== "number" || duration <= 0) {
                resolve(null);
                return;
              }
              // Read the browser's interpolated height even if its first frame is stalled.
              motion.pause();
              motion.currentTime = duration / 2;
              resolve(panel.getBoundingClientRect().height);
              motion.play();
            },
            { once: true },
          );
        }),
      }));
      await touch("touchEnd", []);
      await expect.poll(height).toBeCloseTo(target, 0);
      await expect(grip).toHaveAttribute("aria-expanded", String(!expanded));
      const midpoint = await animation.evaluate(({ midpoint }) => midpoint);
      expect(
        midpoint,
        "Das Einrasten startet eine Höhenanimation",
      ).not.toBeNull();
      expect(midpoint).toBeGreaterThan(Math.min(intermediate, target) + 2);
      expect(midpoint).toBeLessThan(Math.max(intermediate, target) - 2);
      await animation.dispose();
    }

    const bounds = (await grip.boundingBox())!;
    const start = {
      x: bounds.x + bounds.width / 2,
      y: bounds.y + bounds.height / 2,
    };
    await touch("touchStart", [start]);
    await touch("touchMove", [{ ...start, y: start.y - 60 }]);
    await expect.poll(height).toBeCloseTo(half + 60, 0);
    await touch("touchCancel", []);
    await expect.poll(height).toBeCloseTo(half, 0);
    await expect(grip).toHaveAttribute("aria-expanded", "false");

    await page.emulateMedia({ reducedMotion: "reduce" });
    await grip.tap();
    await expect(grip).toHaveAttribute("aria-expanded", "true");
    expect(await height()).toBeCloseTo(full, 0);
    await grip.press("Enter");
    await expect(grip).toHaveAttribute("aria-expanded", "false");
    expect(await height()).toBeCloseTo(half, 0);
    await expect(sheet.getByRole("heading", { name: "Helaba" })).toBeVisible();
  });
});

async function ringFits(ring: Locator, sheet: Locator) {
  await expect
    .poll(async () => {
      const [chart, sheetBounds] = await Promise.all([
        ring.boundingBox(),
        sheet.boundingBox(),
      ]);
      return chart!.y + chart!.height - sheetBounds!.y - sheetBounds!.height;
    })
    .toBeLessThanOrEqual(0);
  expect((await ring.boundingBox())!.height).toBeGreaterThanOrEqual(100);
}

test("Der Eigentümerring zeigt Minden-Lübbeckes belegte Vermögensanteile", async ({
  page,
}, info) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 393, height: 663 });
  await page.goto(url);
  await choose(page, "Sparkasse Minden-Lübbecke");
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  await show(page, "Vermögen");
  const sheet = page.getByRole("dialog", { name: "Datenblatt" });
  const ring = sheet.getByRole("group", { name: "Eigentümerring" });
  await ringFits(ring, sheet);
  await expect(ring.getByRole("button")).toHaveCount(3);
  for (const [owner, share] of [
    ["Kreis Minden-Lübbecke", 49],
    ["Stadt Minden", 42],
    ["Stadt Petershagen", 9],
  ] as const) {
    await expect(
      ring.getByRole("button", {
        name: new RegExp(owner + " " + share + " %"),
      }),
    ).toBeVisible();
  }
  const owner = ring.getByRole("button", { name: /Stadt Minden 42 %/ });
  const arc = ring.locator("svg .owner-arc path").nth(1);
  const position = await arc.evaluate((element) => {
    const path = element as SVGPathElement;
    const screen = path.getScreenCTM()!;
    const point = path
      .getPointAtLength(path.getTotalLength() / 2)
      .matrixTransform(screen);
    return { x: point.x, y: point.y };
  });
  if (info.project.use.hasTouch)
    await page.touchscreen.tap(position.x, position.y);
  else await page.mouse.click(position.x, position.y);
  await expect(
    ring.getByRole("button", { name: /Stadt Minden, 42 %/ }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(owner).toBeFocused();
  await owner.press("Enter");
  await expect(
    ring.getByRole("button", { name: /Stadt Minden, 42 %/ }),
  ).toBeFocused();
  await expect(
    ring.getByRole("button", { name: "Profil", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(owner).toBeFocused();
  await owner.click();
  await ring.getByRole("button", { name: "Verbindung", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Detailansicht" }),
  ).toContainText("42");
});

test("Sonstige öffnet aus dem Ring die vollständige Textliste", async ({
  page,
}, info) => {
  test.setTimeout(65_000);
  await page.setViewportSize({ width: 393, height: 663 });
  await page.goto(url);
  await choose(page, "Helaba");
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  const sheet = page.getByRole("dialog", { name: "Datenblatt" });
  const ring = sheet.getByRole("group", { name: "Eigentümerring" });
  await expect(ring).toBeVisible();
  await ringFits(ring, sheet);
  for (const owner of await ring.getByRole("button").all()) {
    const box = (await owner.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
  }
  await page.screenshot({
    path: info.outputPath("eigentuemer-helaba-393.png"),
  });
  await ring.getByRole("button", { name: /^Sonstige / }).click();
  await expect(ring).toContainText(/\d+ Eigentümer/);
  const list = ring.getByRole("button", { name: "Als Liste", exact: true });
  await list.click();
  await expect(
    sheet.getByRole("region", { name: "Eigentümer" }).getByRole("listitem"),
  ).toHaveCount(7);
  await sheet.getByRole("button", { name: "Zurück", exact: true }).click();
  await expect(list).toBeFocused();
});

test("Das Blatt unterscheidet Trägerschaft und bewahrt die Aufschlüsselung einer Gruppenquote", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1264, height: 585 });
  await page.goto(url);
  await choose(page, "Sparkasse Ostprignitz-Ruppin");
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  const sheet = page.getByRole("dialog", { name: "Datenblatt" });
  const ring = sheet.getByRole("group", { name: "Eigentümerring" });
  await expect(ring).toContainText("Trägerschaft");
  await expect(ring).not.toContainText("100 %");
  await expect(
    ring.getByRole("button", {
      name: /Landkreis Ostprignitz-Ruppin.*Trägerschaft/,
    }),
  ).toBeVisible();

  await choose(page, "NORD/LB");
  await expect(
    sheet.getByRole("heading", { name: "NORD/LB", exact: true }),
  ).toBeVisible();
  await sheet.getByText("Mehr", { exact: true }).click();
  const group = sheet.getByRole("region", { name: "Niedersachsen gesamt" });
  await expect(
    group.getByRole("button", { name: /Beziehung zu HanBG · 48,99 %/ }),
  ).toBeVisible();
  await expect(
    group.getByRole("button", {
      name: /Beziehung zu Land Niedersachsen · 9,12 %/,
    }),
  ).toBeVisible();
  await expect(group).toContainText("58,11 %");
  await group.getByRole("button", { name: /Beziehung zu HanBG/ }).click();
  const connection = page.getByRole("dialog", { name: "Detailansicht" });
  await expect(
    connection.getByRole("region", { name: "Verbindung" }),
  ).toContainText("48,99 %");
});
