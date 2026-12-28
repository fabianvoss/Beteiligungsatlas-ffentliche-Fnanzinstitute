import { test, expect, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";
import {
  onWay,
  settled,
  show,
  sightButton,
  toggleFilters,
  wayResult as way,
  zoom,
} from "./controls.ts";

// Der Weg steht in der Karte (#128). Ob jeder Weg des Bestands vollständig und
// lesbar steht, prüfen way-layout.test.ts und all-nets.spec.ts.

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;

async function open(page: Page, name: string) {
  await page.getByRole("searchbox").fill(name);
  await page.getByRole("searchbox").press("Enter");
  await settled(page);
}
const net = (page: Page) =>
  page.getByRole("region", { name: "Beteiligungsnetz" });
const link = (page: Page, from: string, to: string) =>
  net(page).getByRole("button", { name: `${from} → ${to} · ` });
const back = (page: Page) =>
  page.getByRole("button", { name: "Zurück", exact: true });
const title = (page: Page) => page.getByRole("heading", { level: 1 });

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
  expect(
    moved(before, after).filter(({ x, y }) => Math.hypot(x, y) > 1),
  ).toEqual([]);
};

/** Opens the way of a line in a calculated view. */
async function openWay(
  page: Page,
  sight: "Einfluss" | "Vermögen",
  from: string,
  to: string,
) {
  await open(page, from);
  await show(page, sight);
  if (!(await link(page, from, to).count())) {
    await open(page, to);
    await show(page, sight);
  }
  // In a dense net another figure may lie above it.
  await link(page, from, to).dispatchEvent("click");
  await expect(way(page)).toBeVisible();
  await settled(page);
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(url);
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

test("Der ganze Weg steht beim Öffnen über dem Ergebnis, in der Reihenfolge seiner Schritte", async ({
  page,
}) => {
  for (const [width, height, sight, from, to, count] of [
    [393, 663, "Vermögen", "Sparkasse Saarbrücken", "BBS Saarland", 8],
    [1264, 585, "Vermögen", "Sparkasse Saarbrücken", "BBS Saarland", 8],
    [820, 1180, "Vermögen", "Landkreis Mittelsachsen", "MBG Sachsen", 11],
    [393, 663, "Vermögen", "Landkreis Mittelsachsen", "MBG Sachsen", 11],
    [393, 663, "Vermögen", "Regionalverband Saarbrücken", "BBS Saarland", 10],
    [1920, 1080, "Vermögen", "Regionalverband Saarbrücken", "BBS Saarland", 10],
    // The result has a sentence more here.
    [393, 663, "Vermögen", "Land Baden-Württemberg", "LBBW", 0],
  ] as const) {
    await page.setViewportSize({ width, height });
    const what = `${from} → ${to} ${width}`;
    await openWay(page, sight, from, to);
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
  }
});

test("Schieben ordnet den Weg nicht neu und wählt nichts Neues, Vergrößern zeigt alle Namen und Anteile", async ({
  page,
}) => {
  await openWay(page, "Vermögen", "Sparkasse Saarbrücken", "BBS Saarland");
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
  await expect(title(page)).toHaveText("Sparkasse Saarbrücken");
  // Until the hint is gone that something is missing.
  for (let i = 0; i < 6 && (await page.locator(".dense-hint").count()); i++) {
    await zoom(page, "in");
    await settled(page);
  }
  await expect(page.locator(".dense-hint")).toHaveCount(0);
  await expect(way(page)).toBeVisible();
});

test("Zurück führt zum unveränderten Netz", async ({ page }) => {
  await open(page, "NORD/LB");
  await show(page, "Vermögen");
  // Zoomed, so that the net is not simply at its usual place.
  await zoom(page, "in");
  const before = await places(page);
  await link(page, "Land Niedersachsen", "NORD/LB").dispatchEvent("click");
  await expect(way(page)).toBeVisible();
  await back(page).click();
  await expect(way(page)).toHaveCount(0);
  still(before, await places(page));
});

test("Eine Institution des Wegs zeigt ihr Netz, Zurück führt wieder zum Weg", async ({
  page,
}) => {
  await openWay(page, "Vermögen", "Sparkasse Saarbrücken", "BBS Saarland");
  await zoom(page, "in");
  const before = await places(page);
  // By keyboard, as on the map.
  const next = net(page).getByRole("button", { name: "SaarLB", exact: true });
  await next.press("Enter");
  await expect(way(page)).toHaveCount(0);
  await expect(title(page)).toHaveText("SaarLB");
  await expect(sightButton(page)).toHaveAccessibleName("Ansicht: Vermögen");
  // Another view of the next net does not lose the way.
  await show(page, "Unmittelbar");
  await back(page).click();
  await expect(way(page)).toBeVisible();
  await expect(title(page)).toHaveText("Sparkasse Saarbrücken");
  await expect(sightButton(page)).toHaveAccessibleName("Ansicht: Vermögen");
  still(before, await places(page));
  await back(page).click();
  await expect(way(page)).toHaveCount(0);
  await expect(title(page)).toHaveText("Sparkasse Saarbrücken");
});

test("Auch das Ende des Wegs zeigt sein Netz, statt den Weg noch einmal zu öffnen", async ({
  page,
}) => {
  await openWay(page, "Vermögen", "Sparkasse Saarbrücken", "BBS Saarland");
  await net(page)
    .getByRole("button", { name: "BBS Saarland", exact: true })
    .press("Enter");
  await expect(way(page)).toHaveCount(0);
  await expect(title(page)).toHaveText("BBS Saarland");
});

test("Ganz herausgezoomt löst sich der Weg im Himmel auf, Zurück bringt ihn wieder", async ({
  page,
}) => {
  await openWay(page, "Vermögen", "Sparkasse Saarbrücken", "BBS Saarland");
  for (let i = 0; i < 20 && (await way(page).count()); i++) {
    await zoom(page, "out");
    await settled(page);
  }
  await expect(way(page)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Kurzvorschau" })).toHaveCount(
    0,
  );
  await open(page, "Helaba");
  await back(page).click();
  await expect(way(page)).toBeVisible();
  await settled(page);
  await expect(onWay(page)).toHaveCount(8);
});

test("Auch nach der Gesamtansicht holt Heranzoomen an einer seiner Institutionen den Weg zurück", async ({
  page,
}) => {
  await openWay(page, "Vermögen", "Sparkasse Saarbrücken", "BBS Saarland");
  // The same as "Gesamtansicht", which a phone only offers without a choice.
  await page.getByRole("button", { name: /zur Startansicht$/ }).click();
  await settled(page);
  await expect(way(page)).toHaveCount(0);
  // From afar the stars are no buttons, but the pointer tells their names.
  const star = await page.locator(".viewport").evaluate(async (net) => {
    const frame = () => new Promise(requestAnimationFrame);
    const { left, top, width, height } = net.getBoundingClientRect();
    for (let y = top + height - 4; y > top; y -= 4)
      for (let x = left; x < left + width; x += 4) {
        const at = { clientX: x, clientY: y, pointerType: "mouse" };
        net.dispatchEvent(new PointerEvent("pointermove", at));
        if ((net as HTMLElement).style.cursor !== "pointer") continue;
        for (let i = 0; i < 2; i++) await frame();
        const name = net.querySelector(".map-tooltip")?.textContent;
        if (name?.startsWith("SRV GmbH")) return { x, y };
      }
  });
  await page.mouse.move(star!.x, star!.y);
  const whole = async () =>
    (await way(page).count()) && (await onWay(page).count()) === 8;
  for (let i = 0; i < 20 && !(await whole()); i++) {
    await page.mouse.wheel(0, -100);
    await settled(page);
  }
  await expect(way(page)).toBeVisible();
  await expect(onWay(page)).toHaveCount(8);
  // The net it stands in is one step back.
  await back(page).click();
  await expect(way(page)).toHaveCount(0);
  await expect(title(page)).toHaveText("Sparkasse Saarbrücken");
});

test("Der Weg fließt aus dem Netz, statt zu springen", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page, "Land Niedersachsen");
  await show(page, "Vermögen");
  const share = link(page, "Land Niedersachsen", "NORD/LB");
  // Each frame of the way there is another picture.
  const frames = await share.evaluate(async (share: HTMLElement) => {
    const canvas =
      document.querySelectorAll<HTMLCanvasElement>(".viewport canvas")[1];
    const net = document.querySelector(".viewport")!;
    const frame = () => new Promise(requestAnimationFrame);
    share.click();
    while (net.getAttribute("aria-busy") !== "true") await frame();
    const seen = new Set<string>();
    while (net.getAttribute("aria-busy") === "true") {
      seen.add(canvas.toDataURL());
      await frame();
    }
    return seen.size;
  });
  expect(frames).toBeGreaterThan(3);
  await settled(page);
  await expect(onWay(page)).toHaveCount(3);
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
  await openWay(page, "Vermögen", "Sparkasse Saarbrücken", "BBS Saarland");
  // The end of the way slides under the text of the result.
  const text = (await way(page).locator(".way-result").boundingBox())!;
  const on = { x: text.x + 30, y: text.y + text.height / 2 };
  const end = net(page).getByRole("button", {
    name: "BBS Saarland",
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
  await expect(title(page)).toHaveText("Sparkasse Saarbrücken");
});

test("Von einer Institution des Wegs zurück, steht der Fokus am Ende wieder auf der Zahl im Netz", async ({
  page,
}) => {
  await open(page, "Land Niedersachsen");
  await show(page, "Vermögen");
  const share = link(page, "Land Niedersachsen", "NORD/LB");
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
  await expect(way(page)).toHaveCount(0);
  await expect(title(page)).toHaveText("Land Niedersachsen");
  await openWay(page, "Vermögen", "Land Niedersachsen", "NORD/LB");
  await open(page, "Helaba");
  await expect(way(page)).toHaveCount(0);
  await back(page).click();
  await expect(way(page)).toBeVisible();
});

test("Nimmt ein Filter dem Weg einige Schritte, steht der Rest wieder ganz im Bild", async ({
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
  await toggleFilters(page);
  await page
    .getByRole("checkbox", { name: "Mitgliedschaft", exact: true })
    .uncheck();
  await toggleFilters(page);
  await settled(page);
  await expect(way(page)).toBeVisible();
  await expect(steps).toHaveCount(6);
  for (const one of await onWay(page).all())
    await expect(one).toBeInViewport({ ratio: 1 });
});

test("Mit der Tastatur führt Tab vom Knopf zu den Institutionen und den Zahlen des Wegs", async ({
  page,
  browserName,
}) => {
  await openWay(page, "Vermögen", "Land Niedersachsen", "NORD/LB");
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
