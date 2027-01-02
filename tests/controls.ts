import { expect, type Locator, type Page } from "@playwright/test";
import { clamp, type Point } from "../src/point.ts";

/** Up to this width the atlas shows its controls for a phone. */
export const phone = (page: Page) => page.viewportSize()!.width <= 760;
export const hasTouch = (page: Page) =>
  // iPhone emulation on WebKit GTK reports zero maxTouchPoints at any width.
  page.evaluate(
    () =>
      navigator.maxTouchPoints > 0 || matchMedia("(pointer: coarse)").matches,
  );

type Touch = "touchStart" | "touchMove" | "touchEnd" | "touchCancel";

/**
 * Fingers on a horizontal line through the net. Chromium takes real touches.
 * WebKit offers Playwright only single taps, so there the pointer events that a
 * finger would cause are sent to the net itself.
 */
export async function fingers(page: Page, net: Locator, y: number) {
  const send = await pointers(page, net);
  return (type: Touch, ...xs: number[]) =>
    send(
      type,
      xs.map((x) => ({ x, y })),
    );
}

export async function pointers(page: Page, net: Locator) {
  if (page.context().browser()!.browserType().name() === "chromium") {
    const session = await page.context().newCDPSession(page);
    return async (type: Touch, points: Point[]) => {
      await session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: points.map((point, id) => ({ ...point, id })),
      });
    };
  }
  // Such a pointer is not active, so the net cannot capture it.
  await net.evaluate((el) => (el.setPointerCapture = () => {}));
  let down: Point[] = [];
  return async (type: Touch, points: Point[]) => {
    const [event, at] = (
      {
        touchStart: ["pointerdown", points],
        touchMove: ["pointermove", points],
        touchEnd: ["pointerup", down],
        touchCancel: ["pointercancel", down],
      } as const
    )[type];
    down = [...at];
    for (const [id, { x, y }] of at.entries())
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

/** Drag through the map with one finger or a held mouse button. */
export async function pan(page: Page, from: Point, to: Point) {
  if (!(await hasTouch(page))) {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 3 });
    await page.mouse.up();
    return;
  }
  const send = await pointers(page, net(page));
  await send("touchStart", [from]);
  await send("touchMove", [{ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }]);
  await send("touchMove", [to]);
  await send("touchEnd", []);
}

const steps = { in: 1.25, out: 0.8 };

/**
 * Zoom with two fingers on a touch device, otherwise with the mouse wheel
 * at a point or the zoom button for a standard step.
 */
export async function zoom(
  page: Page,
  direction: keyof typeof steps,
  place?: Point,
  factor?: number,
) {
  if (!(await hasTouch(page))) {
    if (place || phone(page) || factor !== undefined) {
      const { x, y, width, height } = (await net(page).boundingBox())!;
      const point = place ?? { x: x + width / 2, y: y + height / 2 };
      await page.mouse.move(point.x, point.y);
      // The call returns before the page has the turn of the wheel.
      const next = await page.evaluateHandle(() => ({
        turn: new Promise((done) =>
          addEventListener("wheel", done, { once: true }),
        ),
      }));
      const delta =
        factor === undefined
          ? direction === "in"
            ? -100
            : 100
          : -Math.log(factor) / 0.002;
      await page.mouse.wheel(0, delta);
      return next.evaluate(async ({ turn }) => void (await turn));
    }
    const name = direction === "in" ? "Vergrößern" : "Verkleinern";
    return page.getByRole("button", { name }).click();
  }
  const network = net(page);
  const box = (await network.boundingBox())!;
  const { x, y } = place ?? {
    x: box.x + box.width / 2,
    y: box.y + box.height / 2,
  };
  const touch = await fingers(page, network, y);
  // At the edge of the screen both fingers still have to be on it.
  const room = Math.min(x, page.viewportSize()!.width - x) - 2;
  const scale = factor ?? steps[direction];
  const from = Math.min(100, room / Math.max(1, scale));
  const apart = from * scale;
  await touch("touchStart", x - from, x + from);
  await touch("touchMove", x - apart, x + apart);
  await touch("touchEnd");
}

/** Back to all institutions. A phone offers it once nothing is chosen. */
export async function wholeNet(page: Page) {
  const chosen = page.getByRole("region", { name: "Kurzvorschau" });
  if (phone(page) && (await chosen.count()))
    await page.getByRole("button", { name: "Auswahl aufheben" }).click();
  await page.getByRole("button", { name: "Gesamtansicht" }).click();
}

/**
 * Puts the time of the page into the test's hands, which has to happen before it
 * loads. Until `freeze` it passes as usual.
 */
export const installClock = (page: Page) => page.clock.install({ time: 0 });
/**
 * Stops the time of the page. From here on only `page.clock.runFor` moves it, so
 * a movement is caught at the same point on every machine. It goes on with
 * `page.clock.resume`, without which the net never comes to rest.
 */
export const freeze = (page: Page) => page.clock.pauseAt(10 * 60_000);

/**
 * Waits until the net has come to rest. A movement may start only with the frame
 * after the click.
 */
export const settled = (page: Page) =>
  page.locator(".viewport").evaluate(async (net) => {
    const frame = () => new Promise(requestAnimationFrame);
    for (let still = 0; still < 3; still++) {
      await frame();
      if (net.getAttribute("aria-busy") === "true") still = -1;
    }
  });

/** Chooses an institution by its name and waits until its net stands. */
export async function choose(page: Page, name: string) {
  await page.getByRole("searchbox").fill(name);
  await page.getByRole("searchbox").press("Enter");
  await settled(page);
}

/** The one button that steps through the views of the net. */
export const sightButton = (page: Page) =>
  page.getByRole("button", { name: /^Ansicht: / });

export async function show(
  page: Page,
  sight: "Unmittelbar" | "Einfluss" | "Vermögen",
) {
  const button = sightButton(page);
  const wanted = `Ansicht: ${sight}`;
  for (let step = 0; step < 2; step++) {
    if ((await button.getAttribute("aria-label")) === wanted) break;
    await button.click();
  }
  await expect(button).toHaveAccessibleName(wanted);
  await settled(page);
}

export const net = (page: Page) =>
  page.getByRole("region", { name: "Beteiligungsnetz" });
/** The line of a net between these two, by its figure in a calculated view. */
export const link = (page: Page, from: string, to: string) =>
  net(page).getByRole("button", { name: `${from} → ${to} · ` });
export const back = (page: Page) =>
  page.getByRole("button", { name: "Zurück", exact: true });
export const title = (page: Page) => page.getByRole("heading", { level: 1 });

async function findLine(
  page: Page,
  focus: string,
  from: string,
  to: string,
  numbered: boolean,
) {
  const network = net(page);
  const control = link(page, from, to).and(
    network.locator(
      numbered ? ".quote:not(.beyond,.unlabeled)" : ".quote:not(.beyond)",
    ),
  );
  const endpoint = network.getByRole("button", {
    name: focus === from ? to : from,
    exact: true,
  });
  const center = ({
    x,
    y,
    width,
    height,
  }: Point & { width: number; height: number }) => ({
    x: x + width / 2,
    y: y + height / 2,
  });
  for (let step = 0; step < 8; step++) {
    if (await control.count()) return control;
    if (!(await endpoint.count())) break;
    const area = (await network.boundingBox())!;
    const point = await endpoint.boundingBox();
    if (!point) break;
    const middle = center(area);
    const anchor = center(point);
    const dx = middle.x - anchor.x;
    const dy = middle.y - anchor.y;
    if (Math.abs(dx) > area.width / 3 || Math.abs(dy) > area.height / 3)
      await pan(page, middle, {
        x: middle.x + clamp(dx, -area.width / 3, area.width / 3),
        y: middle.y + clamp(dy, -area.height / 3, area.height / 3),
      });
    else await zoom(page, "in", anchor);
    await settled(page);
  }
  if (await control.count()) return control;
}

/** Brings the named relationship into view through the map's own gestures. */
export async function approachLine(
  page: Page,
  focus: string,
  from: string,
  to: string,
  numbered = false,
) {
  const control = await findLine(page, focus, from, to, numbered);
  expect(
    control,
    `Reachable map relationship ${from} → ${to} at ${focus}`,
  ).toBeDefined();
  await expect(control!).toHaveCount(1);
  return control!;
}

/** Brings the same directed relation into reach from either of its endpoints. */
export async function approachLineAtEitherEnd(
  page: Page,
  sight: "Einfluss" | "Vermögen",
  from: string,
  to: string,
  first = from,
  numbered = false,
) {
  await choose(page, first);
  await show(page, sight);
  const control = await findLine(page, first, from, to, numbered);
  if (control) {
    await expect(control).toHaveCount(1);
    return control;
  }
  const other = first === from ? to : from;
  await choose(page, other);
  await show(page, sight);
  return approachLine(page, other, from, to, numbered);
}

/** The selected name is complete and all of its text is visibly inside the preview. */
export async function expectFullMapHeader(page: Page, name: string) {
  await expect(
    net(page).getByRole("button", { name, exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const title = page
    .getByRole("region", { name: "Kurzvorschau" })
    .getByRole("heading", { level: 1 });
  await expect(title).toBeVisible();
  expect(
    (await title.innerText())
      .replaceAll("\u00ad", "")
      .replace(/\s+/g, " ")
      .trim(),
  ).toBe(name);
  expect(
    await title.evaluate((heading) => {
      const range = document.createRange();
      range.selectNodeContents(heading);
      const lines = [...range.getClientRects()].filter(
        (r) => r.width && r.height,
      );
      return (
        lines.length > 0 &&
        lines.every((line) => {
          if (
            line.left < -0.5 ||
            line.right > innerWidth + 0.5 ||
            line.top < -0.5 ||
            line.bottom > innerHeight + 0.5
          )
            return false;
          for (
            let ancestor: Element | null = heading;
            ancestor;
            ancestor = ancestor.parentElement
          ) {
            const { overflowX, overflowY } = getComputedStyle(ancestor);
            const box = ancestor.getBoundingClientRect();
            if (
              overflowX !== "visible" &&
              (line.left < box.left - 0.5 || line.right > box.right + 0.5)
            )
              return false;
            if (
              overflowY !== "visible" &&
              (line.top < box.top - 0.5 || line.bottom > box.bottom + 0.5)
            )
              return false;
          }
          return true;
        })
      );
    }),
  ).toBe(true);
}

/** Opens the exact relationship from the focused institution's map. */
export async function openWay(
  page: Page,
  sight: "Einfluss" | "Vermögen",
  from: string,
  to: string,
) {
  const control = await approachLineAtEitherEnd(page, sight, from, to);
  await control.press("Enter");
  await expect(
    page.getByRole("region", { name: `Weg von ${from} zu ${to}`, exact: true }),
  ).toBeVisible();
  await settled(page);
}

/** From a figure in a calculated view over the way to its calculation. */
export async function calculation(page: Page, figure: Locator) {
  await figure.click();
  await page.getByRole("button", { name: "Rechenweg" }).click();
}

/** Closes the calculation and leaves the way, back to the net. */
export async function backToNet(page: Page) {
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Schließen" })
    .click();
  await page.getByRole("button", { name: "Zurück", exact: true }).click();
}

/** What the way comes to, below it on the map, with the button to its calculation. */
export const wayResult = (page: Page) =>
  page.getByRole("region", { name: /^Weg von / });

/** The institutions of the way on the map. All others stand pale behind it. */
export const onWay = (page: Page) =>
  page.locator(".viewport button.planet:not(.fade)");
