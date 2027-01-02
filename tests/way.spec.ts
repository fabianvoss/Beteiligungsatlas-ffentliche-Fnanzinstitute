import { test as base, expect, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { holdingsNativeUrl } from "./holdings-native.ts";
import { tapPaintedHolding } from "./holdings-quote-proof.ts";
import type {} from "./holdings-native-entry.ts";
import {
  approachLine,
  back,
  choose,
  link,
  net,
  onWay,
  openWay,
  settled,
  show,
  sightButton,
  title,
  zoom,
  wayResult as way,
} from "./controls.ts";

// Der Weg steht in der Karte (#128). Ob jeder Weg des Bestands vollständig und
// lesbar steht, prüfen way-layout.test.ts und all-nets.spec.ts.

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;
const test = base.extend<{ observeWay: boolean }>({
  observeWay: [false, { option: true }],
});
// The unquoted SV Saar membership no longer contributes a BBS assets way.
// The separately tested historical BBS opening remains at 8/9.
const saarbruecken = {
  source: "Sparkasse Saarbrücken",
  target: "Deutsche Rück",
  members: 9,
};

/** Where every institution stands on the screen. */
async function places(page: Page) {
  await settled(page);
  const all = await net(page)
    .locator("button.planet")
    .evaluateAll((all) =>
      all.map((el): [string, { x: number; y: number }] => {
        const { x, y } = el.getBoundingClientRect();
        return [el.getAttribute("aria-label")!, { x, y }];
      }),
    );
  return new Map(all);
}
type Places = Awaited<ReturnType<typeof places>>;
/** How far each one has moved, for those shown both times. */
const moved = (before: Places, after: Places) =>
  [...after].flatMap(([name, { x, y }]) => {
    const old = before.get(name);
    return old ? [{ name, x: x - old.x, y: y - old.y }] : [];
  });
/** Stands as before, up to the rounding of a pixel. */
const still = (before: Places, after: Places) => {
  expect(after.size).toBe(before.size);
  expect([...after.keys()].sort()).toEqual([...before.keys()].sort());
  expect(
    moved(before, after).filter(({ x, y }) => Math.hypot(x, y) > 1),
  ).toEqual([]);
};

type PaintedPose = NonNullable<ReturnType<typeof window.holdingsPaintedPose>>;
function expectRestoredPose(
  restored: PaintedPose | undefined,
  before: PaintedPose,
) {
  expect(restored).toBeDefined();
  const { k, ...position } = before.camera;
  const { k: actualScale, ...actualPosition } = restored!.camera;
  expect(actualScale).toBeCloseTo(k, 12);
  expect({ ...restored, camera: actualPosition }).toEqual({
    ...before,
    camera: position,
  });
}

test.beforeEach(async ({ page, observeWay }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(
    observeWay && !process.env.ATLAS_URL ? await holdingsNativeUrl() : url,
  );
});

test("Der Weg hebt nur seine Institutionen hervor, je Schritt mit dem eigenen Anteil, und nennt darunter das Ergebnis", async ({
  page,
}) => {
  await openWay(page, "Vermögen", "Land Niedersachsen", "NORD/LB");
  await expect(onWay(page)).toHaveCount(3);
  for (const [from, to, share] of [
    ["Land Niedersachsen", "HanBG", "100,00 %"],
    ["HanBG", "NORD/LB", "48,99 %"],
    ["Land Niedersachsen", "NORD/LB", "9,12 %"],
  ])
    await expect(link(page, from, to)).toHaveText(share);
  await expect(way(page).locator(".way-result strong")).toHaveText("58,11 %");
  // The rest of the net stays behind it.
  expect(await net(page).locator("button.planet.fade").count()).toBeGreaterThan(
    5,
  );
});

for (const [width, height, from, to, count] of [
  [393, 663, saarbruecken.source, saarbruecken.target, saarbruecken.members],
  [1264, 585, saarbruecken.source, saarbruecken.target, saarbruecken.members],
  [820, 1180, "Landkreis Mittelsachsen", "MBG Sachsen", 11],
  [393, 663, "Landkreis Mittelsachsen", "MBG Sachsen", 11],
  [393, 663, "Regionalverband Saarbrücken", "Deutsche Rück", 11],
  [1920, 1080, "Regionalverband Saarbrücken", "Deutsche Rück", 11],
  // The result has a sentence more here.
  [393, 663, "Land Baden-Württemberg", "LBBW", 0],
] as const) {
  const what = `${from} → ${to} ${width}`;
  test(`Der ganze Weg steht beim Öffnen über dem Ergebnis, in der Reihenfolge seiner Schritte (${what})`, async ({
    page,
  }) => {
    // Keep the existing budget for this native opening proof.
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height });
    await openWay(page, "Vermögen", from, to);
    if (count) await expect(onWay(page), what).toHaveCount(count);
    const { left, right, top } = await net(page).evaluate((el) =>
      el.getBoundingClientRect(),
    );
    const floor = (await way(page).boundingBox())!.y;
    const boxes = await onWay(page).evaluateAll((all) =>
      all.map((el) => {
        const own = [el, ...el.children].map((e) => e.getBoundingClientRect());
        return {
          name: el.getAttribute("aria-label")!,
          x: own[0].x + own[0].width / 2,
          y: own[0].y + own[0].height / 2,
          left: Math.min(...own.map((b) => b.left)),
          right: Math.max(...own.map((b) => b.right)),
          top: Math.min(...own.map((b) => b.top)),
          bottom: Math.max(...own.map((b) => b.bottom)),
        };
      }),
    );
    for (const box of boxes) {
      expect(box.left, `${what}: ${box.name}`).toBeGreaterThanOrEqual(left - 1);
      expect(box.right, `${what}: ${box.name}`).toBeLessThanOrEqual(right + 1);
      expect(box.top, `${what}: ${box.name}`).toBeGreaterThanOrEqual(top - 1);
      expect(box.bottom, `${what}: ${box.name}`).toBeLessThanOrEqual(floor + 1);
    }
    // From the owner downwards, or to the right where the screen is wide.
    const at = new Map(boxes.map((box) => [box.name, box]));
    const along = width > height ? "x" : "y";
    const steps = await net(page)
      .locator("button.quote:not(.beyond)")
      .evaluateAll((all) => all.map((el) => el.getAttribute("aria-label")!));
    expect(steps.length, what).toBeGreaterThan(boxes.length - 2);
    for (const step of steps) {
      const [, a, b] = step.match(/^(.+?) → (.+?) · /)!;
      expect([...at.keys()], `${what}: ${step}`).toEqual(
        expect.arrayContaining([a, b]),
      );
      expect(at.get(b)![along], `${what}: ${step}`).toBeGreaterThan(
        at.get(a)![along] + 20,
      );
    }
    await back(page).click();
  });
}

test("Schieben ordnet den Weg nicht neu und wählt nichts Neues, Vergrößern zeigt alle Namen und Anteile", async ({
  page,
}) => {
  await openWay(page, "Vermögen", saarbruecken.source, saarbruecken.target);
  const before = await places(page);
  const box = (await net(page).boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + 12;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 90, { steps: 6 });
  await page.mouse.up();
  const after = await places(page);
  const shifts = moved(before, after);
  expect(shifts.length).toBeGreaterThan(8);
  expect(shifts.filter(({ x, y }) => Math.hypot(x - 60, y - 90) > 1)).toEqual(
    [],
  );
  await expect(way(page)).toBeVisible();
  await expect(title(page)).toHaveText(saarbruecken.source);
  // Until the hint is gone that something is missing.
  for (let i = 0; i < 6 && (await page.locator(".dense-hint").count()); i++) {
    await zoom(page, "in");
    await settled(page);
  }
  await expect(page.locator(".dense-hint")).toHaveCount(0);
  await expect(way(page)).toBeVisible();
});

test.describe(() => {
  test.use({ observeWay: true });
  test.beforeAll(async () => {
    if (!process.env.ATLAS_URL) await holdingsNativeUrl();
  });

  test("Zurück führt zum unveränderten Netz", async ({ page }) => {
    const local = !process.env.ATLAS_URL;
    const source = "Land Niedersachsen";
    const target = "NORD/LB";
    const id = "total ni nordlb";
    await choose(page, target);
    await show(page, "Vermögen");
    const share = link(page, source, target);
    const opening = local
      ? await page.evaluate((id) => window.holdingsObserved(id), id)
      : undefined;
    const point = opening?.evidence.lines.find((line) => line.id === id)?.at;
    const box = local ? undefined : await share.boundingBox();
    if (opening) expect(point).toBeDefined();
    if (!local) expect(box).not.toBeNull();
    const anchor = opening
      ? { x: opening.zone.x + point!.x, y: opening.zone.y + point!.y }
      : { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 };
    // Magnify the exact relationship, so it remains under an ordinary gesture.
    await zoom(page, "in", anchor);
    const before = await places(page);
    const magnified = local
      ? await page.evaluate((id) => window.holdingsObserved(id), id)
      : undefined;
    if (magnified) {
      expect(magnified.focus).toBe("nordlb");
      expect(magnified.camera.k).toBeGreaterThan(opening!.camera.k);
      await tapPaintedHolding(page, magnified, id);
    } else await share.click();
    await expect(way(page)).toHaveAccessibleName(
      `Weg von ${source} zu ${target}`,
    );
    await expect(way(page).locator(".way-result strong")).toHaveText("58,11 %");
    await back(page).click();
    await expect(way(page)).toHaveCount(0);
    await expect(title(page)).toHaveText(target);
    await expect(sightButton(page)).toHaveAccessibleName("Ansicht: Vermögen");
    still(before, await places(page));
    if (magnified) {
      const restored = await page.evaluate(() => window.holdingsPaintedPose());
      expectRestoredPose(restored, {
        focus: magnified.focus,
        camera: magnified.camera,
        way: false,
      });
    }
  });

  test("Eine Institution des Wegs zeigt ihr Netz, Zurück führt wieder zum Weg", async ({
    page,
  }) => {
    const local = !process.env.ATLAS_URL;
    const source = "Land Niedersachsen";
    const destination = "NORD/LB";
    const station = "HanBG";
    const route = `Weg von ${source} zu ${destination}`;
    await choose(page, source);
    await show(page, "Vermögen");
    const share = await approachLine(page, source, source, destination);
    await share.press("Enter");
    await expect(way(page)).toHaveAccessibleName(route);
    await settled(page);
    const next = onWay(page).and(
      net(page).getByRole("button", { name: station, exact: true }),
    );
    await expect(next).toBeVisible();
    const box = (await next.boundingBox())!;
    await zoom(page, "in", {
      x: box.x + box.width / 2,
      y: box.y + box.height / 2,
    });
    const before = await places(page);
    const pose = local
      ? await page.evaluate(() => window.holdingsPaintedPose())
      : undefined;
    if (local) expect(pose).toMatchObject({ focus: "ni", way: true });
    await next.focus();
    await expect(next).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(way(page)).toHaveCount(0);
    await expect(title(page)).toHaveText(station);
    await expect(sightButton(page)).toHaveAccessibleName("Ansicht: Vermögen");
    await show(page, "Unmittelbar");
    await back(page).click();
    await expect(way(page)).toHaveAccessibleName(route);
    await expect(title(page)).toHaveText(source);
    await expect(sightButton(page)).toHaveAccessibleName("Ansicht: Vermögen");
    await expect(next).toBeVisible();
    still(before, await places(page));
    if (pose)
      expectRestoredPose(
        await page.evaluate(() => window.holdingsPaintedPose()),
        pose,
      );
    await back(page).click();
    await expect(way(page)).toHaveCount(0);
    await expect(title(page)).toHaveText(source);
  });
});

test("Auch das Ende des Wegs zeigt sein Netz, statt den Weg noch einmal zu öffnen", async ({
  page,
}) => {
  await openWay(page, "Vermögen", saarbruecken.source, saarbruecken.target);
  await net(page)
    .getByRole("button", { name: saarbruecken.target, exact: true })
    .press("Enter");
  await expect(way(page)).toHaveCount(0);
  await expect(title(page)).toHaveText(saarbruecken.target);
});

test("Ganz herausgezoomt löst sich der Weg im Himmel auf, Zurück bringt ihn wieder", async ({
  page,
}) => {
  await openWay(page, "Vermögen", saarbruecken.source, saarbruecken.target);
  for (let i = 0; i < 20 && (await way(page).count()); i++) {
    await zoom(page, "out");
    await settled(page);
  }
  await expect(way(page)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Kurzvorschau" })).toHaveCount(
    0,
  );
  await choose(page, "MBG Sachsen");
  await expect(title(page)).toHaveText("MBG Sachsen");
  await back(page).click();
  await expect(way(page)).toBeVisible();
  await settled(page);
  await expect(onWay(page)).toHaveCount(saarbruecken.members);
});

test("Der Weg fließt aus dem Netz, statt zu springen", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await choose(page, "Land Niedersachsen");
  await show(page, "Vermögen");
  const share = await approachLine(
    page,
    "Land Niedersachsen",
    "Land Niedersachsen",
    "NORD/LB",
  );
  // Start sampling before activating the real map control.
  const animation = await net(page).evaluateHandle((net) => {
    const canvas = net.querySelectorAll("canvas")[1];
    const frame = () => new Promise(requestAnimationFrame);
    const busy = () => net.getAttribute("aria-busy") === "true";
    return {
      frames: (async () => {
        while (!busy()) await frame();
        const seen = new Set<string>();
        while (busy()) {
          seen.add(canvas.toDataURL());
          await frame();
        }
        return seen.size;
      })(),
    };
  });
  await share.press("Enter");
  await expect(way(page)).toHaveAccessibleName(
    "Weg von Land Niedersachsen zu NORD/LB",
  );
  const frames = await animation.evaluate(({ frames }) => frames);
  expect(frames).toBeGreaterThan(3);
  await settled(page);
  await expect(net(page)).not.toHaveAttribute("aria-busy", "true");
  await expect(onWay(page)).toHaveCount(3);
  for (const name of ["Land Niedersachsen", "HanBG", "NORD/LB"])
    await expect(
      onWay(page).and(net(page).getByRole("button", { name, exact: true })),
    ).toBeVisible();
});

test("Ein Schritt öffnet seine Beziehung, am Anteil und auf der Linie", async ({
  page,
}) => {
  await openWay(page, "Vermögen", "Land Niedersachsen", "NORD/LB");
  const panel = page.getByRole("dialog");
  const share = link(page, "HanBG", "NORD/LB");
  await share.click();
  await expect(panel).toContainText("HanBG");
  await panel.getByRole("button", { name: "Schließen" }).click();
  await expect(way(page)).toBeVisible();
  const [a, b] = ["HanBG", "NORD/LB"].map((name) =>
    net(page).getByRole("button", { name, exact: true }).boundingBox(),
  );
  const [from, to] = [(await a)!, (await b)!];
  const at = (p: "x" | "y", side: "width" | "height") =>
    (from[p] + from[side] / 2) * 0.25 + (to[p] + to[side] / 2) * 0.75;
  await page.mouse.click(at("x", "width"), at("y", "height"));
  await expect(panel).toContainText("HanBG");
});

test("Unter dem Ergebnis öffnet ein Tipp nichts, was man kaum sieht", async ({
  page,
}) => {
  await openWay(page, "Vermögen", saarbruecken.source, saarbruecken.target);
  // The end of the way slides under the text of the result.
  const text = (await way(page).locator(".way-result").boundingBox())!;
  const on = { x: text.x + 30, y: text.y + text.height / 2 };
  const end = net(page).getByRole("button", {
    name: saarbruecken.target,
    exact: true,
  });
  const at = (await end.boundingBox())!;
  const from = { x: at.x + at.width / 2, y: at.y + at.height / 2 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(on.x, on.y, { steps: 6 });
  await page.mouse.up();
  await settled(page);
  const under = (await end.boundingBox())!;
  expect(Math.abs(under.x + under.width / 2 - on.x)).toBeLessThan(2);
  await page.mouse.click(on.x, on.y);
  await settled(page);
  await expect(way(page)).toBeVisible();
  await expect(title(page)).toHaveText(saarbruecken.source);
});

test("Von einer Institution des Wegs zurück, steht der Fokus am Ende wieder auf der Zahl im Netz", async ({
  page,
}) => {
  await choose(page, "Land Niedersachsen");
  await show(page, "Vermögen");
  const share = await approachLine(
    page,
    "Land Niedersachsen",
    "Land Niedersachsen",
    "NORD/LB",
    true,
  );
  await expect(share).toHaveText("58,11 %");
  await share.press("Enter");
  await expect(way(page)).toBeVisible();
  await settled(page);
  await net(page)
    .getByRole("button", { name: "HanBG", exact: true })
    .press("Enter");
  await expect(title(page)).toHaveText("HanBG");
  await settled(page);
  await back(page).press("Enter");
  await expect(way(page)).toBeVisible();
  await settled(page);
  await back(page).press("Enter");
  await expect(way(page)).toHaveCount(0);
  await expect(share).toBeFocused();
});

test("Eine andere Ansicht und ein neuer Fokus verlassen den Weg", async ({
  page,
}) => {
  await openWay(page, "Vermögen", "Land Niedersachsen", "NORD/LB");
  await sightButton(page).click();
  await expect(sightButton(page)).toHaveAccessibleName("Ansicht: Unmittelbar");
  await expect(way(page)).toHaveCount(0);
  await expect(title(page)).toHaveText("Land Niedersachsen");
  await openWay(page, "Vermögen", "Land Niedersachsen", "NORD/LB");
  await choose(page, "Helaba");
  await expect(way(page)).toHaveCount(0);
  await back(page).click();
  await expect(way(page)).toBeVisible();
});

test("Nach Zurück und erneutem Öffnen steht der vollständige lange Weg wieder ganz im Bild", async ({
  page,
}) => {
  await openWay(
    page,
    "Vermögen",
    "Landkreis Vorpommern-Greifswald",
    "Bürgschaftsbank MV",
  );
  const steps = net(page).locator("button.quote:not(.beyond)");
  await expect(steps).toHaveCount(10);
  for (let i = 0; i < 5; i++) await zoom(page, "in");
  await back(page).click();
  await net(page)
    .getByRole("button", {
      name: /^Landkreis Vorpommern-Greifswald → Bürgschaftsbank MV/,
    })
    .click();
  await settled(page);
  await expect(way(page)).toBeVisible();
  await expect(steps).toHaveCount(10);
  for (const one of await onWay(page).all())
    await expect(one).toBeInViewport({ ratio: 1 });
});

test("Mit der Tastatur führt Tab vom Knopf zu den Institutionen und den Zahlen des Wegs", async ({
  page,
  browserName,
}) => {
  const filter = page.getByRole("button", { name: /^Filter(?:$|:)/ });
  await filter.click();
  await page.getByRole("combobox", { name: "Bundesland" }).selectOption("ni");
  await page.keyboard.press("Escape");
  await openWay(page, "Vermögen", "Land Niedersachsen", "NORD/LB");
  await expect(filter).toHaveAccessibleName("Filter: Niedersachsen (ruht)");
  await expect(
    way(page).getByRole("button", { name: "Rechenweg" }),
  ).toBeFocused();
  // Safari reaches buttons with Option and Tab.
  const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
  // The way comes before whatever stands pale behind it.
  const own = ["Land Niedersachsen", "HanBG", "NORD/LB"].map((name) =>
    net(page).getByRole("button", { name, exact: true }),
  );
  const figures = net(page).locator("button.quote:not(.beyond)");
  await expect(figures).toHaveCount(3);
  for (const next of [...own, ...(await figures.all())]) {
    await page.keyboard.press(tab);
    await expect(next).toBeFocused();
  }
});

test("Beim halben Datenblatt bleiben aktiver Filter und Rechenweg auf dem Handy erreichbar", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 393, height: 663 });
  await page.getByRole("button", { name: "Filter", exact: true }).click();
  const filterPanel = page.getByRole("region", {
    name: "Institutionen filtern",
  });
  await filterPanel
    .getByRole("combobox", { name: "Bundesland" })
    .selectOption({ label: "Niedersachsen" });
  await filterPanel.getByRole("button", { name: "Filter schließen" }).click();

  await openWay(page, "Vermögen", "Land Niedersachsen", "NORD/LB");
  const opener = page.getByRole("button", { name: "Profil öffnen" });
  await opener.click();
  const sheet = page.getByRole("dialog", { name: "Datenblatt" });
  const filter = page.getByRole("button", {
    name: /^Filter: Niedersachsen.*ruht/,
  });
  await filter.click();
  await expect(
    filterPanel
      .getByRole("combobox", { name: "Bundesland" })
      .locator("option:checked"),
  ).toHaveText("Niedersachsen");
  await filterPanel.getByRole("button", { name: "Filter schließen" }).click();

  const result = way(page).getByRole("button", { name: "Rechenweg" });
  await result.click();
  const calculation = page.getByRole("dialog", { name: "Detailansicht" });
  await expect(calculation).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(calculation).not.toBeVisible();
  await expect(sheet).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).not.toBeVisible();
  await expect(way(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(way(page)).not.toBeVisible();
});
