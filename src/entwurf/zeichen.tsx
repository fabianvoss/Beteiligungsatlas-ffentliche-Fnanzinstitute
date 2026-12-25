// Vorgezeichnete Symbole und Sterne, damit auch das Handy flüssig zeichnet.
import { renderToStaticMarkup } from "react-dom/server.browser";
import { categories } from "../symbols.ts";

export type Kind = keyof typeof categories;
const size = 128;
export const symbolSprites = new Map<Kind, HTMLCanvasElement>();
export const starSprites = new Map<Kind, HTMLCanvasElement>();

function tile() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  return [canvas, canvas.getContext("2d")!] as const;
}

/** The sprite of a symbol leaves this share of its tile for the glow. */
export const glow = 1.5;

export async function loadSprites() {
  await Promise.all(
    Object.entries(categories).map(async ([kind, { color, Icon }]) => {
      const [star, s] = tile();
      const light = s.createRadialGradient(64, 64, 0, 64, 64, 64);
      light.addColorStop(0, "white");
      light.addColorStop(0.2, "white");
      light.addColorStop(0.36, color + "c0");
      light.addColorStop(0.62, color + "30");
      light.addColorStop(1, color + "00");
      s.fillStyle = light;
      s.fillRect(0, 0, size, size);
      starSprites.set(kind as Kind, star);

      const image = new Image();
      image.src =
        "data:image/svg+xml," +
        encodeURIComponent(
          renderToStaticMarkup(
            <Icon xmlns="http://www.w3.org/2000/svg" color={color} size={96} />,
          ),
        );
      await image.decode();
      const [symbol, c] = tile();
      const radius = size / 2 / glow;
      const halo = c.createRadialGradient(64, 64, radius, 64, 64, 64);
      halo.addColorStop(0, color + "50");
      halo.addColorStop(1, color + "00");
      c.fillStyle = halo;
      c.fillRect(0, 0, size, size);
      c.beginPath();
      c.arc(64, 64, radius, 0, 2 * Math.PI);
      c.fillStyle = "#0c1020";
      c.fill();
      c.lineWidth = 3.5;
      c.strokeStyle = color;
      c.stroke();
      const icon = radius * 1.12;
      c.drawImage(image, 64 - icon / 2, 64 - icon / 2, icon, icon);
      symbolSprites.set(kind as Kind, symbol);
    }),
  );
}

/** A cool and a warm cloud. */
export const cloudSprites = ["122, 146, 255", "255, 208, 160"].map((color) => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, `rgba(${color}, 0.55)`);
  fade.addColorStop(0.45, `rgba(${color}, 0.2)`);
  fade.addColorStop(1, `rgba(${color}, 0)`);
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 128, 128);
  return canvas;
});
