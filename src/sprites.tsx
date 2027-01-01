// Symbols, stars and clouds drawn once in advance, so that a phone too draws the
// map fluidly.
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { Institution } from "./atlas.ts";
import { categories, glow, symbolRimWidth, symbolTileSize } from "./symbols.ts";

type Kind = Institution["kind"];
const size = symbolTileSize;
const middle = size / 2;

export type Sprites = {
  symbols: Map<Kind, HTMLCanvasElement>;
  stars: Map<Kind, HTMLCanvasElement>;
  glows: Map<Kind, HTMLCanvasElement>;
  /** A cool one and a warm one. */
  clouds: HTMLCanvasElement[];
};

function tile() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  return [canvas, canvas.getContext("2d")!] as const;
}

function light(stops: [number, string][], inner = 0) {
  const [canvas, ctx] = tile();
  const fade = ctx.createRadialGradient(
    middle,
    middle,
    inner,
    middle,
    middle,
    middle,
  );
  for (const [at, color] of stops) fade.addColorStop(at, color);
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, size, size);
  return [canvas, ctx] as const;
}

const star = (color: string) =>
  light([
    [0, "white"],
    [0.2, "white"],
    [0.36, color + "c0"],
    [0.62, color + "30"],
    [1, color + "00"],
  ])[0];

const groupGlow = (color: string) =>
  light([
    [0, color + "38"],
    [0.5, color + "16"],
    [1, color + "00"],
  ])[0];

const cloud = (color: string) =>
  light([
    [0, `rgba(${color}, 0.55)`],
    [0.45, `rgba(${color}, 0.2)`],
    [1, `rgba(${color}, 0)`],
  ])[0];

async function symbol({ color, Icon }: (typeof categories)[Kind]) {
  // React renders nothing else while it still renders the map.
  await null;
  const holder = document.createElement("div");
  const root = createRoot(holder);
  flushSync(() =>
    root.render(
      <Icon xmlns="http://www.w3.org/2000/svg" color={color} size={96} />,
    ),
  );
  const image = new Image();
  image.src = "data:image/svg+xml," + encodeURIComponent(holder.innerHTML);
  root.unmount();
  await image.decode();
  const radius = middle / glow;
  const [canvas, ctx] = light(
    [
      [0, color + "50"],
      [1, color + "00"],
    ],
    radius,
  );
  ctx.beginPath();
  ctx.arc(middle, middle, radius, 0, 2 * Math.PI);
  ctx.fillStyle = "#0c1020";
  ctx.fill();
  ctx.lineWidth = symbolRimWidth;
  ctx.strokeStyle = color;
  ctx.stroke();
  const icon = radius * 1.12;
  ctx.drawImage(image, middle - icon / 2, middle - icon / 2, icon, icon);
  return canvas;
}

const kinds = Object.keys(categories) as Kind[];
let loading: Promise<Sprites> | undefined;
/** Drawn when first asked for. */
export const loadSprites = () =>
  (loading ??= Promise.all(kinds.map((kind) => symbol(categories[kind]))).then(
    (symbols) => ({
      symbols: new Map(kinds.map((kind, i) => [kind, symbols[i]])),
      stars: new Map(kinds.map((kind) => [kind, star(categories[kind].color)])),
      glows: new Map(
        kinds.map((kind) => [kind, groupGlow(categories[kind].color)]),
      ),
      clouds: ["122, 146, 255", "255, 208, 160"].map(cloud),
    }),
  ));
