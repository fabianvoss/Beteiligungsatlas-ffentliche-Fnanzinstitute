import { useLayoutEffect, useRef } from "react";
import type { Institution, Relationship } from "./atlas.ts";
import type { Point } from "./layout.ts";
import { categories } from "./symbols.ts";

export type Placed = Institution & Point;

// A single reusable halo per category keeps the overview cheap to redraw.
function halo(color: string) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 48;
  const ctx = tile.getContext("2d")!;
  const glow = ctx.createRadialGradient(24, 24, 0, 24, 24, 24);
  glow.addColorStop(0, "white");
  glow.addColorStop(0.12, color);
  glow.addColorStop(0.3, color + "60");
  glow.addColorStop(1, color + "00");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 48, 48);
  return tile;
}
const halos = Object.fromEntries(
  Object.entries(categories).map(([kind, c]) => [kind, halo(c.color)]),
);

export function Lights({
  nodes,
  relationships,
  width,
  height,
  focus,
}: {
  nodes: Map<string, Placed>;
  relationships: Relationship[];
  width: number;
  height: number;
  focus: (id: string) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const ratio = Math.min(2, window.devicePixelRatio);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.scale(ratio, ratio);
    ctx.strokeStyle = "#88baff36";
    ctx.beginPath();
    for (const edge of relationships) {
      const a = nodes.get(edge.source)!,
        b = nodes.get(edge.target)!;
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    ctx.globalCompositeOperation = "lighter";
    for (const { x, y, kind } of nodes.values()) {
      if (x < -10 || x > width + 10 || y < -10 || y > height + 10) continue;
      const r = kind === "Bank" ? 9 : 5;
      ctx.drawImage(halos[kind], x - r, y - r, 2 * r, 2 * r);
    }
  }, [width, height, nodes, relationships]);
  return (
    <canvas
      ref={ref}
      style={{ width, height }}
      onClick={(e) => {
        let nearest,
          distance = 9;
        for (const node of nodes.values()) {
          const d = Math.hypot(
            node.x - e.nativeEvent.offsetX,
            node.y - e.nativeEvent.offsetY,
          );
          if (d < distance) {
            nearest = node;
            distance = d;
          }
        }
        if (nearest) focus(nearest.id);
      }}
    />
  );
}
