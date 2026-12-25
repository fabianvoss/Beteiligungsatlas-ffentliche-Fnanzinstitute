import { test, expect, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { settled, show, zoom } from "./controls.ts";

// Der Weg wie auf der Karte (#116). Die Anordnung über alle Wege prüft
// way-layout.test.ts, hier misst der Browser die schwierigsten nach.

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;

async function open(page: Page, name: string) {
  await page.getByRole("searchbox").fill(name);
  await page.getByRole("searchbox").press("Enter");
}
const net = (page: Page) =>
  page.getByRole("region", { name: "Beteiligungsnetz" });
const way = (page: Page) => page.getByRole("region", { name: /^Weg von / });
const link = (page: Page, from: string, to: string) =>
  net(page).getByRole("button", { name: `${from} → ${to} · ` });
const step = (page: Page, from: string, to: string) =>
  way(page).getByRole("button", { name: `${from} → ${to} · ` });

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
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(url);
});

test("Der Weg zeigt nur seine Institutionen, je Schritt den eigenen Anteil und darunter das Ergebnis", async ({
  page,
}) => {
  await openWay(page, "Vermögen", "Land Niedersachsen", "NORD/LB");
  await expect(way(page).locator("button.planet")).toHaveCount(3);
  for (const [from, to, share] of [
    ["Land Niedersachsen", "HanBG", "100,00 %"],
    ["HanBG", "NORD/LB", "48,99 %"],
    ["Land Niedersachsen", "NORD/LB", "9,12 %"],
  ])
    await expect(step(page, from, to)).toHaveText(share);
  await expect(way(page).locator(".way-result strong")).toHaveText("58,11 %");
  await expect(way(page).locator(".edge")).toHaveCount(3);
});

test("Auch die längsten und verzweigtesten Wege stehen lesbar im Bild", async ({
  page,
}) => {
  for (const [width, height] of [
    [393, 663],
    [1264, 585],
  ]) {
    await page.setViewportSize({ width, height });
    for (const [sight, from, to] of [
      ["Vermögen", "Landkreis Mittelsachsen", "MBG Sachsen"],
      ["Vermögen", "Brandkasse Hannover", "VöV Rück"],
      ["Vermögen", "Landkreis Osnabrück", "SVN"],
    ] as const) {
      const what = `${from} → ${to} ${width}`;
      await openWay(page, sight, from, to);
      const map = way(page).locator(".way-map");
      await expect(map, what).toHaveAttribute("data-fits", "true");
      const problems = await map.evaluate((el) => {
        const frame = el.getBoundingClientRect();
        const boxes = [
          ...el.querySelectorAll(
            "button.planet, button.planet > span, button.quote:not(.unlabeled)",
          ),
        ].map((e) => ({ box: e.getBoundingClientRect(), text: e.textContent }));
        return boxes.flatMap(({ box: a, text }, i) => [
          ...(a.left < frame.left - 0.5 ||
          a.right > frame.right + 0.5 ||
          a.top < frame.top - 0.5 ||
          a.bottom > frame.bottom + 0.5
            ? [`außerhalb: ${text}`]
            : []),
          ...boxes
            .slice(i + 1)
            .filter(
              ({ box: b }) =>
                Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
                Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1,
            )
            .map((other) => `${text} / ${other.text}`),
        ]);
      });
      expect(problems, what).toEqual([]);
      await page.getByRole("button", { name: "Zurück", exact: true }).click();
    }
  }
});

test("Zurück führt zum unveränderten Netz", async ({ page }) => {
  await open(page, "NORD/LB");
  await show(page, "Vermögen");
  // Zoomed, so that the net is not simply at its usual place.
  await zoom(page, "in");
  const places = async () => {
    await settled(page);
    return net(page)
      .locator("button.planet")
      .evaluateAll((all) =>
        all.map((el) => {
          const { x, y } = el.getBoundingClientRect();
          return `${el.getAttribute("aria-label")} ${Math.round(x)} ${Math.round(y)}`;
        }),
      );
  };
  const before = await places();
  await link(page, "Land Niedersachsen", "NORD/LB").dispatchEvent("click");
  await expect(way(page)).toBeVisible();
  await page.getByRole("button", { name: "Zurück", exact: true }).click();
  await expect(way(page)).toHaveCount(0);
  expect(await places()).toEqual(before);
});

test("Ein Schritt öffnet seine Beziehung, eine Institution wählt sie wie auf der Karte", async ({
  page,
}) => {
  await openWay(page, "Vermögen", "Land Niedersachsen", "NORD/LB");
  await step(page, "HanBG", "NORD/LB").click();
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText("HanBG");
  await panel.getByRole("button", { name: "Schließen" }).click();
  // By keyboard, as on the map.
  await way(page)
    .getByRole("button", { name: "HanBG", exact: true })
    .press("Enter");
  await expect(way(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("HanBG");
});

test("Mit der Tastatur führt Tab vom Knopf erst zu den Zahlen, dann zu den Institutionen", async ({
  page,
  browserName,
}) => {
  await openWay(page, "Vermögen", "Land Niedersachsen", "NORD/LB");
  await expect(
    way(page).getByRole("button", { name: "Rechenweg" }),
  ).toBeFocused();
  // Tab follows the document, as long as nothing sets an order of its own:
  // after the result all figures, then all institutions, as on the map.
  await expect(way(page).locator("[tabindex]")).toHaveCount(0);
  const order = await way(page)
    .locator("button")
    .evaluateAll((all) =>
      all.map((el) => el.getAttribute("aria-label") ?? el.textContent),
    );
  expect(order).toEqual([
    "Rechenweg",
    "Land Niedersachsen → NORD/LB · Kapitalbeteiligung · 9,12 %",
    "Land Niedersachsen → HanBG · Kapitalbeteiligung · 100,00 %",
    "HanBG → NORD/LB · Kapitalbeteiligung · 48,99 %",
    "Land Niedersachsen",
    "HanBG",
    "NORD/LB",
  ]);
  // The WebKit of the tests does not move to buttons with Tab, as Safari
  // does not on a Mac without its setting for it.
  if (browserName === "webkit") return;
  for (const name of order.slice(1)) {
    await page.keyboard.press("Tab");
    await expect(
      way(page).getByRole("button", { name: name!, exact: true }),
    ).toBeFocused();
  }
});
