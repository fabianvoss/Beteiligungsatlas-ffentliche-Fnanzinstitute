import { type Page } from "@playwright/test";
import { atlas, reference } from "../src/model.ts";
import type { Point } from "../src/point.ts";
import { settled } from "./controls.ts";
import { places } from "./map.ts";
import {
  anchor,
  paintedCenter,
  type Painted,
  type CanvasBox,
} from "./painted-stars.ts";
import type {} from "./picture-observer.ts";

declare global {
  interface Window {
    atlasPaint?: () => { drawn: Painted[]; box: CanvasBox } | undefined;
  }
}

/** Observe actual upper-canvas draw calls before the application's first frame. */
export async function witness(page: Page) {
  if (process.env.ATLAS_URL) return;
  await page.addInitScript(() => {
    const prototype = CanvasRenderingContext2D.prototype;
    const draw = prototype.drawImage;
    const clear = prototype.clearRect;
    const frames = new WeakMap<HTMLCanvasElement, Painted[]>();
    // A clear begins a frame. Only the real upper canvas is witnessed;
    // a sprite or the lower layer never enters this map.
    const upper = (canvas: HTMLCanvasElement) =>
      canvas === document.querySelector(".viewport canvas:last-of-type");
    prototype.clearRect = function (...args) {
      Reflect.apply(clear, this, args);
      if (upper(this.canvas)) frames.set(this.canvas, []);
    };
    prototype.drawImage = function (
      this: CanvasRenderingContext2D,
      ...args: unknown[]
    ) {
      Reflect.apply(draw, this, args);
      if (
        !frames.has(this.canvas) ||
        args.length !== 5 ||
        this.globalAlpha <= 0
      )
        return;
      const [, x, y, w, h] = args as number[];
      if (w <= 0 || h <= 0) return;
      const transform = this.getTransform();
      const p = transform.transformPoint({ x: x + w / 2, y: y + h / 2 });
      frames
        .get(this.canvas)
        ?.push({ x: p.x, y: p.y, scaleX: transform.a, scaleY: transform.d });
    } as typeof draw;
    window.atlasPaint = () => {
      const canvas = document.querySelector<HTMLCanvasElement>(
        ".viewport canvas:last-of-type",
      );
      if (!canvas || !frames.has(canvas)) return;
      const { x, y, width, height } = canvas.getBoundingClientRect();
      return {
        drawn: frames.get(canvas) ?? [],
        box: {
          x,
          y,
          width,
          height,
          pixelsWide: canvas.width,
          pixelsHigh: canvas.height,
        },
      };
    };
  });
}

const modelAt = (page: Page) =>
  new URL(page.url()).searchParams.get("datenstand") === "nordlb-2025-12-31"
    ? reference
    : atlas;

/** Geometry only. A remote production page retains its real DOM oracle. */
export async function stars(page: Page): Promise<Map<string, Point>> {
  if (process.env.ATLAS_URL) return places(page);
  await settled(page);
  const model = modelAt(page);
  const entries = model.graph.institutions.map(({ id, short }) => ({
    id,
    short,
  }));
  const snapshot = await page.evaluate((ids) => {
    if (!window.atlasPicture || !window.atlasPaint)
      throw Error("Atlas observation not installed");
    const paint = window.atlasPaint();
    if (!paint) throw Error("Upper canvas missing");
    return {
      ...paint,
      looks: ids.map(({ id, short }) => ({
        id,
        short,
        at: window.atlasPicture!.look(id),
      })),
    };
  }, entries);
  const all = new Map<string, Point>();
  for (const { short, at } of snapshot.looks) {
    if (!at) continue;
    const center = paintedCenter(at, snapshot.drawn, snapshot.box);
    if (center) all.set(short, center);
  }
  return all;
}

export { anchor };

export async function star(page: Page, name: string) {
  const at = anchor(await stars(page), name);
  if (!process.env.ATLAS_URL) {
    const diagnostic = await page.evaluate((point) => {
      const paint = window.atlasPaint!()!;
      const { box, drawn } = paint;
      const { scaleX, scaleY } = drawn[0];
      const hit = window.atlasPicture!.hit({
        x: ((point.x - box.x) * box.pixelsWide) / box.width / scaleX,
        y: ((point.y - box.y) * box.pixelsHigh) / box.height / scaleY,
      });
      return {
        hit: hit && ("institution" in hit ? hit.institution : "line"),
        zoom: window.atlasPicture!.zoom(),
      };
    }, at);
    const named = modelAt(page).graph.institutions.find(
      (n) => n.short === name,
    );
    console.log("Anchor", {
      name,
      id: named?.id,
      at,
      ...diagnostic,
      match: diagnostic.hit === named?.id ? "exact" : "nearby or no hit",
    });
  }
  return at;
}
