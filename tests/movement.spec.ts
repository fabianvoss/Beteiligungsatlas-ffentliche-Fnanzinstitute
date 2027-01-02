import { test, expect, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";
import {
  choose,
  fingers,
  freeze,
  phone,
  settled,
  show,
  installClock,
} from "./controls.ts";
import { collisions } from "./map.ts";

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;

/** The middle of a line's place to tap in the net of the Helaba. */
async function openHelaba(page: Page) {
  await page.goto(url);
  await choose(page, "Helaba");
  const net = page.getByRole("region", { name: "Beteiligungsnetz" });
  const line = net.getByRole("button", { name: /^Land Hessen → Helaba/ });
  const box = (await line.boundingBox())!;
  return { net, x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test("Ein Tipp ohne Bewegung öffnet die Beziehung, auch wenn sich die Seite dabei verschiebt", async ({
  page,
}) => {
  const { x, y } = await openHelaba(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.evaluate(() => {
    document.querySelector("main")!.style.marginTop = "30px";
  });
  // A resting finger reports itself again, less than a pixel further.
  await page.mouse.move(x + 0.5, y);
  await page.mouse.up();
  const connection = page
    .getByRole("dialog", { name: "Detailansicht" })
    .getByRole("region", { name: "Verbindung" });
  await expect(connection).toContainText("Land Hessen ist Träger von Helaba");
  await expect(connection).toContainText(
    "Land Hessen hält 30,07 % am Kapital von Helaba",
  );
});

test("Ziehen und Zoomen mit zwei Fingern öffnen nichts", async ({ page }) => {
  const { net, x, y } = await openHelaba(page);
  const chosen = page.getByRole("region", { name: "Kurzvorschau" });
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 20, y, { steps: 3 });
  // Back where it began, it was still a movement.
  await page.mouse.move(x, y, { steps: 3 });
  await page.mouse.up();
  await settled(page);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  const touch = await fingers(page, net, y);
  await touch("touchStart", x, x + 60);
  await touch("touchMove", x, x + 80);
  await touch("touchEnd");
  await settled(page);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(chosen).toContainText("Helaba");
});

test("Beim Ziehen kommt das Netz erst mit dem Loslassen zur Ruhe", async ({
  page,
}) => {
  await installClock(page);
  const { net, x, y } = await openHelaba(page);
  await expect(net).toHaveAttribute("aria-busy", "false");
  await freeze(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y, { steps: 3 });
  // A pause longer than it takes the net to come to rest.
  await page.clock.runFor(400);
  await expect(net).toHaveAttribute("aria-busy", "true");
  await page.mouse.up();
  await page.clock.resume();
  await expect(net).toHaveAttribute("aria-busy", "false");
  // What can be tapped has come along.
  const line = net.getByRole("button", { name: /^Land Hessen → Helaba/ });
  const box = (await line.boundingBox())!;
  expect(Math.abs(box.x + box.width / 2 - x - 40)).toBeLessThan(12);
});

type Spot = { x: number; y: number };
declare global {
  interface Window {
    /** What each frame drew: the middles of the symbols and the lines. */
    drawnFrames: { symbols: Spot[]; lines: [Spot, Spot][] }[];
  }
}

/** From here on every frame is recorded, with movement. */
async function record(page: Page) {
  await page.addInitScript(() => {
    window.drawnFrames = [];
    const proto = CanvasRenderingContext2D.prototype;
    const { clearRect, drawImage, moveTo, lineTo } = proto;
    const layer = (ctx: CanvasRenderingContext2D) =>
      [...document.querySelectorAll(".viewport canvas")].indexOf(ctx.canvas);
    let from: Spot;
    proto.clearRect = function (...box) {
      // Every frame begins by clearing both, the lower one first.
      if (layer(this) === 0)
        window.drawnFrames.push({ symbols: [], lines: [] });
      clearRect.apply(this, box);
    };
    proto.drawImage = function (
      this: CanvasRenderingContext2D,
      ...all: unknown[]
    ) {
      const [, x, y, w, h] = all as number[];
      if (layer(this) === 1)
        window.drawnFrames.at(-1)?.symbols.push({ x: x + w / 2, y: y + h / 2 });
      drawImage.apply(this, all as Parameters<typeof drawImage>);
    } as typeof drawImage;
    proto.moveTo = function (x, y) {
      from = { x, y };
      moveTo.call(this, x, y);
    };
    proto.lineTo = function (x, y) {
      // The strokes of an arrow are shorter than any line.
      if (layer(this) === 0 && Math.hypot(x - from.x, y - from.y) > 25)
        window.drawnFrames.at(-1)?.lines.push([from, { x, y }]);
      lineTo.call(this, x, y);
    };
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(url);
}

test("Ein Schritt von Knopf oder Mausrad gleitet, und die Auswahl darunter bleibt an ihrer Stelle", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1264, height: 585 });
  await installClock(page);
  await record(page);
  await choose(page, "Land Niedersachsen");
  const net = page.getByRole("region", { name: "Beteiligungsnetz" });
  const star = net.getByRole("button", {
    name: "Land Niedersachsen",
    exact: true,
  });
  const on = (await star.boundingBox())!;
  const box = (await net.boundingBox())!;
  const at = { x: on.x + on.width / 2, y: on.y + on.height / 2 };
  await freeze(page);
  const paintedLengths: Record<string, number[]> = {};
  for (const [input, step] of [
    ["Knopf", () => page.getByRole("button", { name: "Vergrößern" }).click()],
    // WebKit on a phone has no wheel to turn, but takes its event.
    [
      "Mausrad",
      () =>
        net.dispatchEvent("wheel", {
          deltaY: -100,
          clientX: at.x,
          clientY: at.y,
        }),
    ],
  ] as const) {
    await page.evaluate(() => (window.drawnFrames = []));
    await step();
    // Deliver each animation frame even if a slow runner misses display turns.
    await page.clock.runFor(1000);
    await expect(net).toHaveAttribute("aria-busy", "false");
    const frames = await page.evaluate(() => window.drawnFrames);
    const lengths = new Set<number>();
    for (const { symbols, lines } of frames) {
      const [[a, b]] = lines;
      lengths.add(Math.round(Math.hypot(a.x - b.x, a.y - b.y)));
      const off = symbols.map((s) =>
        Math.hypot(s.x + box.x - at.x, s.y + box.y - at.y),
      );
      expect(Math.min(...off)).toBeLessThan(2);
    }
    expect(lengths.size, input).toBeGreaterThan(2);
    paintedLengths[input] = [...lengths];
  }
  await info.attach("Gemalte Linienlängen pro Eingabe", {
    body: JSON.stringify(paintedLengths),
    contentType: "application/json",
  });
});

test("Linien und Symbole bewegen sich gemeinsam", async ({ page }) => {
  await record(page);
  await choose(page, "Land Niedersachsen");
  await page.evaluate(() => (window.drawnFrames = []));
  await show(page, "Vermögen");
  const { width, height } = await page
    .locator(".viewport")
    .evaluate((el) => ({ width: el.clientWidth, height: el.clientHeight }));
  const frames = await page.evaluate(() => window.drawnFrames);
  let places = new Set<string>();
  for (const { symbols, lines } of frames) {
    expect(lines.length).toBeGreaterThan(0);
    for (const end of lines.flat()) {
      // Beyond the picture no symbols are drawn.
      if (end.x < 0 || end.y < 0 || end.x > width || end.y > height) continue;
      const off = Math.min(
        ...symbols.map((s) => Math.hypot(s.x - end.x, s.y - end.y)),
      );
      // Several lines between the same two run side by side.
      expect(off).toBeLessThan(10);
    }
    places = new Set([
      ...places,
      lines
        .flat()
        .map(({ x, y }) => `${Math.round(x)},${Math.round(y)}`)
        .join(),
    ]);
  }
  // They were on their way for several frames, not at the end at once.
  expect(places.size).toBeGreaterThan(5);
});

for (const name of ["S.V. Holding Dresden", "DSGV ö. K.", "BSK 1818 AG"])
  test(`Kein Name ist abgeschnitten oder durchgestrichen: ${name}`, async ({
    page,
  }) => {
    await page.setViewportSize(
      phone(page) ? { width: 393, height: 663 } : { width: 1264, height: 585 },
    );
    await page.addInitScript(() => {
      const { clearRect, drawImage } = CanvasRenderingContext2D.prototype;
      const layer = document.createElement("canvas");
      let captured = false;
      const isMap = (canvas: HTMLCanvasElement) =>
        canvas === document.querySelector(".viewport canvas");
      CanvasRenderingContext2D.prototype.clearRect = function (...args) {
        if (isMap(this.canvas)) captured = false;
        clearRect.apply(this, args);
      };
      CanvasRenderingContext2D.prototype.drawImage = function (
        this: CanvasRenderingContext2D,
        ...args: unknown[]
      ) {
        // Sample the erased line layer before background light is added to it.
        if (
          !captured &&
          this.globalCompositeOperation === "destination-over" &&
          isMap(this.canvas)
        ) {
          layer.width = this.canvas.width;
          layer.height = this.canvas.height;
          Reflect.apply(drawImage, layer.getContext("2d"), [this.canvas, 0, 0]);
          captured = true;
        }
        Reflect.apply(drawImage, this, args);
      } as typeof drawImage;
      Object.defineProperty(window, "mapLineLayer", {
        get: () => (captured ? layer : undefined),
      });
    });
    await page.goto(url);
    await choose(page, name);
    const names = page.locator(".viewport .planet > span");
    expect(await names.count()).toBeGreaterThan(1);
    expect(await collisions(page)).toEqual([]);
    // Lines are drawn on the lower canvas. Where a name stands, it is empty
    // but for its round corners.
    const struck = await names.evaluateAll((all) => {
      const canvas =
        document.querySelector<HTMLCanvasElement>(".viewport canvas")!;
      const box = canvas.getBoundingClientRect();
      const ratio = canvas.width / box.width;
      const layer =
        (window as Window & { mapLineLayer?: HTMLCanvasElement })
          .mapLineLayer ?? canvas;
      return all.flatMap((el) => {
        const name = el.getBoundingClientRect();
        const { data } = layer
          .getContext("2d")!
          .getImageData(
            Math.ceil((name.x - box.x + 3) * ratio),
            Math.ceil((name.y - box.y + 3) * ratio),
            Math.floor((name.width - 6) * ratio),
            Math.floor((name.height - 6) * ratio),
          );
        return data.some((v, i) => i % 4 === 3 && v > 8)
          ? [el.textContent]
          : [];
      });
    });
    expect(struck).toEqual([]);
  });
