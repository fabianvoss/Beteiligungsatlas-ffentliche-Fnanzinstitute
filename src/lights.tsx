import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import type { Institution, Relationship } from "./atlas.ts";
import { emphasis, hubLabels, type Point } from "./layout.ts";
import { categories } from "./symbols.ts";

export type Placed = Institution & Point;
export const hubFont = "500 12px Plex, Arial, sans-serif";

// A single reusable star per category keeps the overview cheap to redraw. It
// resembles the lights drawn as elements in smaller networks.
const tileSize = 128;
function star(color: string) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = tileSize;
  const ctx = tile.getContext("2d")!;
  const middle = tileSize / 2;
  const glow = ctx.createRadialGradient(
    middle,
    middle,
    0,
    middle,
    middle,
    middle,
  );
  glow.addColorStop(0, "white");
  glow.addColorStop(0.13, "white");
  glow.addColorStop(0.22, color + "d0");
  glow.addColorStop(0.42, color + "48");
  glow.addColorStop(1, color + "00");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, tileSize, tileSize);
  const ray = ctx.createLinearGradient(0, 0, tileSize, 0);
  ray.addColorStop(0, "#ffffff00");
  ray.addColorStop(0.5, "white");
  ray.addColorStop(1, "#ffffff00");
  ctx.fillStyle = ray;
  ctx.fillRect(0, middle - 1, tileSize, 2);
  ctx.setTransform(0, 1, 1, 0, 0, 0);
  ctx.fillRect(0, middle - 1, tileSize, 2);
  return tile;
}
const stars = Object.fromEntries(
  Object.entries(categories).map(([kind, c]) => [kind, star(c.color)]),
);

export function Lights({
  neighbors,
  nodes,
  relationships,
  width,
  height,
  focus,
}: {
  neighbors: Map<string, Set<string>>;
  nodes: Map<string, Placed>;
  relationships: Relationship[];
  width: number;
  height: number;
  focus: (id: string) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [hovered, setHovered] = useState<Placed>();
  // A canvas keeps the fallback font it was drawn with, so draw again.
  const [fontReady, setFontReady] = useState(() =>
    document.fonts.check(hubFont),
  );
  useEffect(() => {
    let mounted = true;
    document.fonts.load(hubFont).then(
      () => mounted && setFontReady(true),
      () => {},
    );
    return () => {
      mounted = false;
    };
  }, []);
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
    ctx.strokeStyle = "#88baff58";
    ctx.beginPath();
    for (const edge of relationships) {
      const a = nodes.get(edge.source)!,
        b = nodes.get(edge.target)!;
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    ctx.globalCompositeOperation = "lighter";
    const shown = [...nodes.values()].filter(
      ({ x, y }) => x >= -10 && x <= width + 10 && y >= -10 && y <= height + 10,
    );
    // The more lights share the area, the smaller each of them.
    const spacing = Math.sqrt((width * height) / Math.max(1, shown.length));
    const unit = Math.max(10, Math.min(34, spacing * 0.45));
    for (const { id, x, y, kind } of shown) {
      const size = unit * emphasis(neighbors.get(id)!.size);
      ctx.drawImage(stars[kind], x - size / 2, y - size / 2, size, size);
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.font = hubFont;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#030a16";
    ctx.fillStyle = "white";
    const labels = hubLabels(
      shown.map(({ id, x, y }) => ({
        id,
        x,
        y,
        degree: neighbors.get(id)!.size,
      })),
      width,
      (id) => ctx.measureText(nodes.get(id)!.short).width + 6,
    );
    for (const { id, x, y } of labels) {
      ctx.strokeText(nodes.get(id)!.short, x, y);
      ctx.fillText(nodes.get(id)!.short, x, y);
    }
  }, [width, height, nodes, relationships, neighbors, fontReady]);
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
