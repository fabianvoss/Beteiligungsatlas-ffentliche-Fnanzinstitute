import { test, expect, type Locator, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";

const historicalUrl = new URL(
  process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
);
historicalUrl.searchParams.set("datenstand", "nordlb-2025-12-31");

type Touch = "touchStart" | "touchMove" | "touchEnd";

/**
 * Fingers on a horizontal line through the net. Chromium takes real touches.
 * WebKit offers Playwright only single taps, so there the pointer events that a
 * finger would cause are sent to the net itself.
 */
async function fingers(page: Page, net: Locator, y: number) {
  if (page.context().browser()!.browserType().name() === "chromium") {
    const session = await page.context().newCDPSession(page);
    return async (type: Touch, ...xs: number[]) => {
      await session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: xs.map((x, id) => ({ x, y, id })),
      });
    };
  }
  // Such a pointer is not active, so the net cannot capture it.
  await net.evaluate((el) => (el.setPointerCapture = () => {}));
  let down: number[] = [];
  return async (type: Touch, ...xs: number[]) => {
    const [event, at] = (
      {
        touchStart: ["pointerdown", xs],
        touchMove: ["pointermove", xs],
        touchEnd: ["pointerup", down],
      } as const
    )[type];
    down = [...at];
    for (const [id, x] of at.entries())
      await net.dispatchEvent(event, {
        pointerId: id + 1,
        pointerType: "touch",
        isPrimary: !id,
        button: event === "pointermove" ? -1 : 0,
        clientX: x,
        clientY: y,
      });
  };
}

test("Suche, Trägerschaft, Originalbelege und Niedersachsen", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (req) => {
    if (req.url().startsWith("http")) requests.push(req.url());
  });
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const search = page.getByRole("searchbox");
  const panel = page.getByRole("dialog");
  for (const term of ["NORD/LB", "Norddeutsche Landesbank"]) {
    await search.fill(term);
    await search.press("Enter");
    await page.getByRole("button", { name: "Profil öffnen" }).click();
    await expect(panel).toContainText("Magdeburg");
    await expect(panel).toContainText("Anstalt des öffentlichen Rechts");
    await expect(panel).toContainText("Geschäftsbank");
    await expect(panel).toContainText("Staatsvertrag");
    await panel.getByRole("button", { name: "Schließen" }).click();
  }
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  const table = panel.getByRole("table");
  const ring = panel.getByRole("img", { name: /Kapitalstruktur/ });
  await expect(ring).toBeVisible();
  const hanbgArc = await ring
    .locator("circle")
    .first()
    .getAttribute("stroke-dasharray");
  expect(Number(hanbgArc!.split(" ")[0])).toBeCloseTo(
    (155905786859 / 318216497531) * 100 - 0.35,
    8,
  );
  await expect(table).toContainText("3.182.164.975,31");
  await expect(table).toContainText("48,99 %");
  await expect(table).not.toContainText("58,11 %");
  await expect(panel.getByText(/Niedersachsen gesamt/).first()).toBeVisible();
  await panel
    .getByText(/Rechenweg/)
    .first()
    .click();
  await expect(panel).toContainText("1.849.164.975,90");
  await expect(panel).toContainText("58,11 %");
  await panel.getByText("Nachweise zur Zusammenfassung").click();
  await expect(
    panel.getByRole("link", { name: /Geschäftsbericht/i }).first(),
  ).toHaveAttribute("href", /#page=14/);
  for (let i = 1; i <= 9; i++)
    await expect(
      panel.getByText(new RegExp("^Anm\\. " + i + "(?:$| ·)")).first(),
    ).toBeVisible();
  await expect(panel).toContainText("Sparkassenverband Niedersachsen");
  await expect(panel).toContainText("Stand: 20. Juni 2025");
  await expect(panel).toContainText("(HanBG): 48,99 Prozent");
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  for (const name of [
    "HanBG",
    "Land Niedersachsen",
    "Land Sachsen-Anhalt",
    "SVN",
    "SZV",
    "SBV",
    "FIDES Gamma",
    "FIDES Delta",
  ]) {
    await table
      .getByRole("button", { name: "Beziehung zu " + name, exact: true })
      .click();
    await expect(panel).toContainText(name);
    await panel.getByText("Nachweise zur Trägerschaft").click();
    await panel.getByText("Nachweise zur Kapitalbeteiligung").click();
    await expect(panel.getByText(/§ 2 Abs. 1/).first()).toBeVisible();
    await expect(panel.getByText(/§ 3 Abs. 1/).first()).toBeVisible();
    await expect(panel.getByRole("link").first()).toHaveAttribute(
      "href",
      /Satzung.pdf/,
    );
    if (name.startsWith("FIDES"))
      await expect(panel).toContainText(
        "Weisungsrechte und weitere Vertragsinhalte sind nicht belegt",
      );
    await panel.getByRole("button", { name: "Zurück" }).click();
  }
  await page.keyboard.press("Escape");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  if (!process.env.ATLAS_URL) expect(requests).toEqual([]);
});

test("Das Netz zeigt alle gerichteten Kapitalbeteiligungen ohne Gruppierung", async ({
  page,
}) => {
  await page.goto(historicalUrl.href);
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const dialog = page.getByRole("dialog");
  await expect(graph).toBeVisible();
  const links = graph.getByRole("button", { name: /→ NORD\/LB/ });
  await expect(links).toHaveCount(8);
  for (const name of [
    "HanBG",
    "Land Niedersachsen",
    "Land Sachsen-Anhalt",
    "SVN",
    "SZV",
    "SBV",
    "FIDES Gamma",
    "FIDES Delta",
  ]) {
    const node = graph.getByRole("button", {
      name: new RegExp("^" + name + " →"),
    });
    await expect(node).toBeInViewport({ ratio: 0.99 });
    await node.click({ timeout: 3000 });
    await expect(dialog).toContainText(name);
    await expect(dialog).toContainText("Stammkapital");
    await dialog.getByRole("button", { name: "Schließen" }).click();
  }
  await graph.getByRole("button", { name: "NORD/LB", exact: true }).click();
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  await expect(dialog).toContainText("Magdeburg");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Vergrößern" }).click();
  await page.getByRole("button", { name: "Gesamtansicht" }).click();
  for (const name of [
    "HanBG",
    "Land Niedersachsen",
    "FIDES Gamma",
    "FIDES Delta",
  ]) {
    const node = graph.getByRole("button", { name, exact: true });
    await expect(
      page.getByRole("region", { name: "Kurzvorschau" }),
    ).toHaveCount(0);
    // Finish the return to the overview before clicking a moving target.
    await expect
      .poll(() =>
        node.evaluate((el) =>
          el
            .getAnimations()
            .some(
              (a) =>
                a instanceof CSSTransition &&
                ["left", "top"].includes(a.transitionProperty),
            ),
        ),
      )
      .toBe(false);
    await node.click();
    await expect(node).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText(/Niedersachsen gesamt/)).toHaveCount(0);
    await page.getByRole("button", { name: "Gesamtansicht" }).click();
    await page.getByRole("searchbox").fill(name);
    await page.getByRole("searchbox").press("Enter");
    await expect(node).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Gesamtansicht" }).click();
  }
});

test("Ohne Suche vom Land über die NORD/LB zur HanBG und zurück", async ({
  page,
}) => {
  await page.goto(historicalUrl.href);
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const node = (name: string) =>
    graph.getByRole("button", { name, exact: true });
  const preview = page.getByRole("region", { name: "Kurzvorschau" });
  const panel = page.getByRole("dialog");
  await expect(preview).toHaveCount(0);
  const land = node("Land Niedersachsen");
  await expect(land).toBeInViewport();
  async function position(node: Locator) {
    const box = (await node.boundingBox())!;
    const viewport = (await graph.boundingBox())!;
    return [
      box.x + box.width / 2 - viewport.x - viewport.width / 2,
      box.y + box.height / 2 - viewport.y - viewport.height / 2,
    ].map((value) => Math.round(value) || 0);
  }
  const start = await position(land);
  await land.click();
  await expect(preview).toContainText("Land Niedersachsen");
  const bank = node("NORD/LB");
  await bank.click();
  await expect(preview).toContainText("NORD/LB");
  await expect(
    graph.getByRole("button", { name: /Land Niedersachsen → NORD\/LB/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Verkleinern" }).click();
  const hanbg = node("HanBG");
  await hanbg.hover();
  const previous = await position(hanbg);
  await hanbg.click();
  await expect(preview).toContainText("HanBG");
  await expect(panel).toHaveCount(0);
  await expect(
    graph.getByRole("button", { name: /HanBG → NORD\/LB/ }),
  ).toBeVisible();
  await hanbg.hover();
  await expect.poll(() => position(hanbg)).toEqual([0, 0]);
  await preview.getByRole("button", { name: "Profil öffnen" }).click();
  await expect(panel).toContainText("Hannoversche Beteiligungsgesellschaft");
  await expect(
    panel.getByRole("heading", { name: "HanBG", exact: true }),
  ).toBeVisible();
  await expect(panel).toContainText("Gesellschaft");
  await expect(panel).toContainText("Eigene Beteiligungen");
  await expect(panel).toContainText("48,99 %");
  await panel.getByRole("button", { name: "Schließen" }).click();
  await expect(preview).toContainText("HanBG");
  expect(await position(hanbg)).toEqual([0, 0]);
  await page.getByRole("button", { name: "Zurück", exact: true }).click();
  await expect(preview).toContainText("NORD/LB");
  await expect.poll(() => position(hanbg)).toEqual(previous);
  await page.getByRole("button", { name: "Gesamtansicht" }).click();
  await expect(preview).toHaveCount(0);
  await expect.poll(() => position(land)).toEqual(start);
});

test("Verschieben und Zoomen per Maus und Touch mit Rückkehr zur Gesamtansicht", async ({
  page,
}, info) => {
  await page.goto(historicalUrl.href);
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const node = graph.getByRole("button", { name: "NORD/LB", exact: true });
  await expect(node).toBeVisible();
  const box = (await graph.boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const offset = async () => {
    const rect = (await node.boundingBox())!;
    return Math.round(rect.x + rect.width / 2 - x) || 0;
  };
  const mobile = !!info.project.use.hasTouch;
  if (mobile) {
    const touch = await fingers(page, graph, y);
    await touch("touchStart", x - 80);
    await touch("touchMove", x - 40);
    await touch("touchEnd");
    await expect.poll(offset).toBe(40);
    await touch("touchStart", x - 100, x + 100);
    await touch("touchMove", x - 45, x + 45);
    await touch("touchEnd");
  } else {
    await page.mouse.move(x - 100, y);
    await page.mouse.down();
    await page.mouse.move(x - 60, y);
    await page.mouse.up();
    await expect.poll(offset).toBe(40);
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, 480);
  }
  await expect(graph.getByText("48,99 %")).toHaveCount(0);
  await expect(graph.getByText("HanBG", { exact: true })).not.toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const reset = page.getByRole("button", { name: "Gesamtansicht" });
  if (mobile) await reset.tap();
  else await reset.click();
  await expect(graph.getByText("48,99 %")).toBeVisible();
  await expect.poll(offset).toBe(0);
  if (mobile) {
    await node.tap();
    await expect(
      page.getByRole("region", { name: "Kurzvorschau" }),
    ).toContainText("NORD/LB");
  }
});

test("Aus der Nähe sind alle gleich groß, aus der Ferne treten Knotenpunkte hervor", async ({
  page,
}) => {
  await page.goto(historicalUrl.href);
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const institutions = graph.locator('button[aria-pressed="false"]');
  await expect(institutions).toHaveCount(9);
  const sizes = () =>
    institutions.evaluateAll((buttons) =>
      buttons.map((button) => {
        const { width, height } = button.getBoundingClientRect();
        const symbol = button.firstElementChild!.getBoundingClientRect();
        return [width, height, symbol.width, symbol.height].map(Math.round);
      }),
    );
  const detail = await sizes();
  for (const size of detail) expect(size).toEqual(detail[0]);
  await page.getByRole("button", { name: "Verkleinern" }).click();
  await page.getByRole("button", { name: "Verkleinern" }).click();
  await expect(graph.getByText("NORD/LB", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Verkleinern" }).click();
  await page.getByRole("button", { name: "Verkleinern" }).click();
  await expect(graph.getByText("NORD/LB", { exact: true })).toBeVisible();
  await expect(graph.getByText("HanBG", { exact: true })).not.toBeVisible();
  const lights = await sizes();
  expect(lights[0][0]).toBeLessThan(detail[0][0]);
  // The touch targets stay equal, only the light of the hub is larger.
  for (const size of lights)
    expect(size.slice(0, 2)).toEqual(lights[0].slice(0, 2));
  const light = async (name: string) =>
    (await graph
      .getByRole("button", { name, exact: true })
      .locator(".core")
      .boundingBox())!.width;
  expect(await light("NORD/LB")).toBeGreaterThan(1.4 * (await light("HanBG")));
  await page.getByRole("searchbox").press("Enter");
  await expect(institutions).toHaveCount(9);
  await expect(page).toHaveTitle(
    "Beteiligungsatlas öffentlicher Finanzinstitute",
  );
});
test("Die Karte zeigt nur Navigation und den Zugang zur Abdeckung", async ({
  page,
}) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  await expect(
    page.getByRole("button", {
      name: /Kapitalstruktur|Zusammengefasst|Einzeln|Quellen|Netzwerk/,
    }),
  ).toHaveCount(0);
  await expect(page.getByText(/Weisungsrechte/)).toHaveCount(0);
  await page.getByRole("button", { name: /Datenstand/ }).click();
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText("NORD/LB und unmittelbare Träger");
  await expect(panel).toContainText("22.12.2026");
  await expect(panel).toContainText("31.12.2025");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Hilfe" }).click();
  await expect(panel).not.toContainText(/NORD|HanBG|Zusammengefasst/);
});

test("Profilverlauf und Kartenverlauf bleiben unabhängig", async ({ page }) => {
  await page.goto(historicalUrl.href);
  const preview = page.getByRole("region", { name: "Kurzvorschau" });
  const panel = page.getByRole("dialog");
  const button = (name: string) =>
    panel.getByRole("button", { name, exact: true });
  await page.getByRole("searchbox").fill("HanBG");
  await page.getByRole("searchbox").press("Enter");
  await expect(preview).toContainText("1 erfasste Verbindung");
  await expect(preview).not.toContainText("NORD/LB");
  await preview.getByRole("button", { name: "Profil öffnen" }).click();
  await expect(panel).toContainText("Kapitalstruktur noch nicht erfasst");
  await expect(panel.getByRole("table")).toHaveCount(0);
  await expect(panel).not.toContainText("Niedersachsen gesamt");
  expect(await panel.evaluate((el) => el.clientWidth >= innerWidth - 1)).toBe(
    // Up to this width the panel takes the whole screen.
    page.viewportSize()!.width <= 760,
  );
  await button("NORD/LB").click();
  await panel
    .getByRole("table")
    .getByRole("button", { name: "Land Niedersachsen", exact: true })
    .click();
  await expect(
    panel.getByRole("heading", { name: "Land Niedersachsen" }),
  ).toBeVisible();
  await expect(panel).not.toContainText("Kapitalstruktur");
  await button("Zurück").click();
  await expect(panel.getByRole("table")).toBeVisible();
  await button("Schließen").click();
  await expect(preview).toContainText("HanBG");
  await preview.getByRole("button", { name: "Profil öffnen" }).click();
  await button("NORD/LB").click();
  await button("Auf Karte zeigen").click();
  await expect(preview).toContainText("8 erfasste Verbindungen");
  await preview.getByRole("button", { name: "Zurück" }).click();
  await expect(preview).toContainText("HanBG");
});

test("Zurück erhält den aufgeklappten Rechenweg und den gezoomten Kartenausschnitt", async ({
  page,
}) => {
  await page.goto(historicalUrl.href);
  const search = page.getByRole("searchbox");
  await search.fill("NORD/LB");
  await search.press("Enter");
  await page.getByRole("button", { name: "Vergrößern" }).click();
  const panel = page.getByRole("dialog");
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const neighbor = graph.getByRole("button", { name: "HanBG", exact: true });
  await neighbor.hover();
  // Within the net: on a low screen, tapping "Zurück" scrolls the page.
  const position = async () =>
    Math.round(
      (await neighbor.boundingBox())!.y - (await graph.boundingBox())!.y,
    );
  const before = await position();
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  await panel.getByText("Rechenweg").click();
  const proof = panel.getByText("Nachweise zur Zusammenfassung");
  await proof.click();
  await panel
    .getByRole("button", { name: "HanBG", exact: true })
    .last()
    .click();
  await panel.getByRole("button", { name: "Zurück" }).click();
  await expect.soft(proof).toBeVisible();
  await expect.soft(panel.getByText("Anm. 1 · Rundung")).toBeVisible();
  await panel.getByRole("button", { name: "Auf Karte zeigen" }).click();
  await page.getByRole("button", { name: "Zurück", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Kurzvorschau" }),
  ).toContainText("NORD/LB");
  await expect.poll(position).toBe(before);
});

test("HanBG zeigt das Stammkapital des Landes Niedersachsen im aktuellen Profil", async ({
  page,
}, info) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const search = page.getByRole("searchbox");
  await search.fill("HanBG");
  await search.press("Enter");
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  const panel = page.getByRole("dialog");
  const ring = panel.getByRole("img", {
    name: "Kapitalstruktur nach Anteilen",
  });
  const table = panel.getByRole("table");
  await expect(ring.locator("circle")).toHaveCount(1);
  await expect(
    table.getByRole("row", { name: /Land Niedersachsen/ }),
  ).toContainText("315.978.000,00 €");
  await expect(table).toContainText("100,00 %");
  await expect(table.locator("i")).toHaveCSS(
    "background-color",
    "rgb(157, 202, 255)",
  );
  await expect(panel).toContainText("48,99 %");
  await ring.scrollIntoViewIfNeeded();
  const box = (await ring.boundingBox())!;
  const x = box.x + box.width * 0.9,
    y = box.y + box.height * 0.5;
  if (info.project.use.hasTouch) await page.touchscreen.tap(x, y);
  else {
    await page.mouse.move(x, y);
    await expect(panel.locator(".chart .center")).toContainText(
      "Land Niedersachsen",
    );
    await page.mouse.click(x, y);
  }
  await expect(panel).toContainText(
    "315.978.000,00 € von 315.978.000,00 € Stammkapital",
  );
  await panel
    .getByText("Nachweise zur Kapitalbeteiligung", { exact: true })
    .click();
  await expect(
    panel
      .getByRole("link", { name: /Geschäftsbericht 2025 der HanBG/ })
      .first(),
  ).toHaveAttribute("href", /#page=15$/);
});
