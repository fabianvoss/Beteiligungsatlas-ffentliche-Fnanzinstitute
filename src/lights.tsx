import { useLayoutEffect, useRef, useState, type MouseEvent } from "react";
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
  const [hovered, setHovered] = useState<Placed>();
  function nearest(e: MouseEvent<HTMLCanvasElement>) {
    let match: Placed | undefined;
    let distance = 9 ** 2;
    const { offsetX, offsetY } = e.nativeEvent;
    for (const node of nodes.values()) {
      const d = (node.x - offsetX) ** 2 + (node.y - offsetY) ** 2;
      if (d < distance) {
        match = node;
        distance = d;
      }
    }
    return match;
  }
  useLayoutEffect(() => {
    setHovered(undefined);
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
      ctx.drawImage(halos[kind], x - 5, y - 5, 10, 10);
    }
  }, [width, height, nodes, relationships]);
  const margin = Math.min(width / 2, 130);
  return (
    <>
      <canvas
        ref={ref}
        style={{ width, height }}
        onPointerMove={(e) => {
          if (!e.buttons && e.pointerType !== "touch") setHovered(nearest(e));
        }}
        onPointerLeave={() => setHovered(undefined)}
        onPointerDown={() => setHovered(undefined)}
        onClick={(e) => {
          const node = nearest(e);
          if (node) focus(node.id);
        }}
      />
      {hovered && (
        <div
          className="map-tooltip light-tooltip"
          role="tooltip"
          data-below={hovered.y < 42}
          style={{
            left: Math.min(width - margin, Math.max(margin, hovered.x)),
            top: hovered.y,
          }}
        >
          {hovered.short}
        </div>
      )}
    </>
  );
}
