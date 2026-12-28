// The map is a drawing. What can be used on it are buttons at the same places,
// how a line looks only the picture tells.
import type { Page } from "@playwright/test";
import type { Point } from "../src/point.ts";
import { settled } from "./controls.ts";

/** Where institutions stand on the screen, by their names. */
export async function places(page: Page) {
  await settled(page);
  return new Map(
    await page.locator(".viewport .planet").evaluateAll((all) =>
      all.map((el): [string, Point] => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return [
          el.getAttribute("aria-label")!,
          { x: x + width / 2, y: y + height / 2 },
        ];
      }),
    ),
  );
}

/** A point on the line between two institutions, 0 at the first of them. */
export async function onLine(page: Page, from: string, to: string, t = 0.5) {
  const all = await places(page);
  const [a, b] = [all.get(from)!, all.get(to)!];
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** How many of the neighbors in the picture carry their names, 1 for all. */
export async function named(page: Page) {
  await settled(page);
  const all = await page
    .locator(".viewport .planet:not(.fade)")
    .evaluateAll((all) => {
      const view = document.querySelector(".viewport")!.getBoundingClientRect();
      return all.flatMap((el) => {
        const { x, y } = el.getBoundingClientRect();
        // At the edge a name would be cut off.
        const inside =
          x > view.left + 40 &&
          x < view.right - 80 &&
          y > view.top + 40 &&
          y < view.bottom - 80;
        return inside ? [!!el.querySelector("span")] : [];
      });
    });
  return all.length > 1 ? all.filter(Boolean).length / all.length : NaN;
}

/** How the line between two institutions is drawn: its color, how strongly and its dashes. */
export async function drawn(page: Page, from: string, to: string) {
  const ends = [
    await onLine(page, from, to, 0),
    await onLine(page, from, to, 1),
  ];
  return page
    .locator(".viewport canvas")
    .first()
    .evaluate((el, [a, b]) => {
      const canvas = el as HTMLCanvasElement;
      const box = canvas.getBoundingClientRect();
      const ratio = canvas.width / box.width;
      const { data } = canvas
        .getContext("2d")!
        .getImageData(0, 0, canvas.width, canvas.height);
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      // Beside the line as well, as it is hardly wider than a pixel.
      const [sideX, sideY] = [(a.y - b.y) / length, (b.x - a.x) / length];
      const samples: number[][] = [];
      for (let at = 30; at < length - 30; at += 0.5) {
        const pixels = [-1.5, -1, -0.5, 0, 0.5, 1, 1.5].map((side) => {
          const x = a.x + ((b.x - a.x) * at) / length + side * sideX - box.x;
          const y = a.y + ((b.y - a.y) * at) / length + side * sideY - box.y;
          const i =
            4 * (Math.floor(y * ratio) * canvas.width + Math.floor(x * ratio));
          return [...data.slice(i, i + 4)];
        });
        samples.push(pixels.sort((p, q) => q[3] - p[3])[0]);
      }
      const bright = [...samples].sort((p, q) => q[3] - p[3]);
      const [red, green, blue, most] = bright[
        Math.floor(bright.length / 20)
      ] ?? [0, 0, 0, 0];
      // Where pieces begin, and how long the longest is. A crossing line or
      // the gap around a name disturbs only a few of them.
      const starts: number[] = [];
      let [piece, longest] = [0, 0];
      samples.forEach(([, , , alpha], i) => {
        if (alpha > most / 3) {
          if (!piece) starts.push(i / 2);
          piece += 0.5;
          longest = Math.max(longest, piece);
        } else piece = 0;
      });
      const periods = starts
        .slice(1)
        .map((at, i) => at - starts[i])
        .sort((p, q) => p - q);
      const period = periods[periods.length >> 1];
      return {
        color: [red, green, blue],
        strength: most,
        dash:
          most < 20
            ? "none"
            : longest > 14
              ? "solid"
              : period > 7.5
                ? "dashed"
                : "dotted",
      };
    }, ends);
}

/** At which of its two ends the line between two institutions has its arrow. */
export async function arrow(page: Page, from: string, to: string) {
  const ends = [
    await onLine(page, from, to, 0),
    await onLine(page, from, to, 1),
  ];
  const [atFrom, atTo] = await page
    .locator(".viewport canvas")
    .first()
    .evaluate((el, [a, b]) => {
      const canvas = el as HTMLCanvasElement;
      const box = canvas.getBoundingClientRect();
      const ratio = canvas.width / box.width;
      const { data } = canvas
        .getContext("2d")!
        .getImageData(0, 0, canvas.width, canvas.height);
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      const [ux, uy] = [(b.x - a.x) / length, (b.y - a.y) / length];
      // What is drawn on both sides of the line, where only an arrow is as wide.
      const beside = (start: { x: number; y: number }, way: number) => {
        let most = 0;
        for (let at = 14; at < 60; at += 0.5) {
          const both = [-3, 3].map((side) => {
            const x = start.x + way * at * ux - side * uy - box.x;
            const y = start.y + way * at * uy + side * ux - box.y;
            const column = Math.floor(x * ratio),
              row = Math.floor(y * ratio);
            return data[4 * (row * canvas.width + column) + 3];
          });
          most = Math.max(most, Math.min(...both));
        }
        return most;
      };
      return [beside(a, 1), beside(b, -1)];
    }, ends);
  if (Math.max(atFrom, atTo) < 30) return "none";
  return atTo > atFrom ? to : from;
}

/**
 * Names and figures of the map that cover each other or a symbol, reach out of
 * the picture or lie under something else.
 */
export async function collisions(page: Page) {
  await settled(page);
  return page.evaluate(() => {
    const boxes = (selector: string) =>
      [...document.querySelectorAll<HTMLElement>(".viewport " + selector)].map(
        (el) => ({
          el,
          text: el.getAttribute("aria-label") || el.textContent,
          box: el.getBoundingClientRect(),
        }),
      );
    const view = document.querySelector(".viewport")!.getBoundingClientRect();
    const symbols = boxes(".planet");
    const texts = [
      ...boxes(".planet > span"),
      ...boxes(".quote:not(.unlabeled)"),
    ];
    const found: string[] = [];
    for (const { el, text, box } of boxes(".quote")) {
      const top = document.elementFromPoint(
        box.x + box.width / 2,
        box.y + box.height / 2,
      );
      // Below the window there is nothing to hit until the page scrolls, and
      // from under a control of the map a line can be moved.
      if (top?.closest(".viewport") && !el.contains(top))
        found.push(
          `${text} ist verdeckt von ${top.ariaLabel || top.textContent}`,
        );
    }
    texts.forEach(({ el, text, box }, i) => {
      if (
        box.left < Math.max(0, view.left) - 0.5 ||
        box.right > Math.min(innerWidth, view.right) + 0.5 ||
        box.top < view.top - 0.5 ||
        box.bottom > view.bottom + 0.5
      )
        found.push(`${text} ragt hinaus`);
      for (const other of texts.slice(i + 1))
        if (
          Math.min(box.right, other.box.right) -
            Math.max(box.left, other.box.left) >
            0.5 &&
          Math.min(box.bottom, other.box.bottom) -
            Math.max(box.top, other.box.top) >
            0.5
        )
          found.push(`${text} auf ${other.text}`);
      // Symbols are round. A point is far smaller than the place to tap it.
      for (const { el: symbol, text: name, box: around } of symbols) {
        if (symbol.contains(el)) continue;
        // In the open sky a name may lie on other stars.
        if (
          symbol.matches(".point:not(:has(span))") &&
          !document.querySelector('.viewport [aria-pressed="true"]')
        )
          continue;
        const x = around.x + around.width / 2,
          y = around.y + around.height / 2;
        const radius = symbol.matches(".point") ? 4 : around.width / 2;
        const off = Math.hypot(
          Math.max(box.left - x, 0, x - box.right),
          Math.max(box.top - y, 0, y - box.bottom),
        );
        if (off < radius - 1) found.push(`${text} auf dem Zeichen von ${name}`);
      }
    });
    return found;
  });
}
