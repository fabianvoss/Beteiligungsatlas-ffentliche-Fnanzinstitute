import { useRef, useState, useLayoutEffect, type CSSProperties } from "react";
import { Landmark, Maximize, Minus, Plus } from "lucide-react";
import { atlas, percent, euro, type Row } from "./model.ts";
import type { Select, Selection } from "./details.tsx";

import { category, categories } from "./symbols.ts";
const { profile, group } = atlas;
type Point = { x: number; y: number };
const center = { x: 0, y: 0 };
const position = ({ x, y }: Point) => ({ left: x, top: y });

// Lay out each side independently. Collapsing the Niedersachsen pair leaves
// the opposite side in place. Edges and hit targets share the same coordinates.
function layout(rows: Row[], width: number, height: number, hub: number) {
  const narrow = width <= 880;
  const byId = new Map(rows.map((row) => [row.id, row]));
  const sides: Row[][] = [[], []];
  const places = [
    ["hanbg", group.id, "ni", "gamma", "delta"],
    ["svn", "st", "sbv", "szv"],
  ];
  places.forEach((ids, side) =>
    ids.forEach((id) => {
      const row = byId.get(id);
      if (row) {
        sides[side].push(row);
        byId.delete(id);
      }
    }),
  );
  for (const row of byId.values())
    sides[sides[0].length <= sides[1].length ? 0 : 1].push(row);
  const rx = narrow
    ? Math.min(width * 0.38, width / 2 - 47)
    : Math.min(width * 0.329, width / 2 - 203, 515);
  const ry = narrow
    ? Math.min(height * 0.365, width * 0.63)
    : Math.min(height * 0.391, 410);
  return sides.flatMap((side, index) =>
    side.map((row, i) => {
      const sign = index ? 1 : -1;
      const angle = Math.PI * ((i + 0.5) / side.length - 0.5);
      const x = sign * rx * Math.cos(angle),
        y = ry * Math.sin(angle);

      const bend = width < 440 ? 0.038 : narrow ? 0.075 : 0.125;
      const control = { x: x / 2 - y * bend, y: y / 2 + x * bend };
      const k =
        (hub / 2 + (narrow ? 7 : 13)) / Math.hypot(control.x, control.y);
      const end = { x: control.x * k, y: control.y * k };
      const t = narrow ? 0.44 : 0.43;
      const at = (a: number, b: number, c: number) =>
        a * (1 - t) ** 2 + 2 * b * t * (1 - t) + c * t * t;
      const label = { x: at(x, control.x, end.x), y: at(y, control.y, end.y) };
      const path = `M ${x} ${y} Q ${control.x} ${control.y} ${end.x} ${end.y}`;
      return { row, point: { x, y }, label, path, index };
    }),
  );
}

export function Network({
  rows,
  select,
  selected,
}: {
  rows: Row[];
  select: Select;
  selected?: Selection;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, resize] = useState({ width: 0, height: 0 });
  const [active, setActive] = useState<string>();
  const [scale, zoom] = useState(1);
  const [offset, pan] = useState(center);
  const drag = useRef<Point | null>(null);
  useLayoutEffect(() => setActive(undefined), [selected, rows.length]);
  function reset() {
    zoom(1);
    pan(center);
  }
  useLayoutEffect(() => {
    const el = ref.current!;
    const observer = new ResizeObserver(() => {
      resize({ width: el.clientWidth, height: el.clientHeight });
      reset();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const { width, height } = size;
  const hub =
    width <= 540
      ? Math.min(88, width * 0.235)
      : width <= 880
        ? 112
        : Math.max(120, Math.min(152, height * 0.255));
  const nodes = layout(rows, width, height, hub);
  const focusNode = nodes.find((n) => n.row.id === (selected ?? active));
  const focused = focusNode?.row.id;
  // Keep the selected route beside the detail drawer without losing the user's pan.
  const inspecting = selected && width > 760;
  const drawer = Math.min(490, width * 0.44);
  const visible = width - drawer;
  const direction = focusNode?.index === 1 ? 1 : -1;
  const extent = focusNode
    ? Math.abs(focusNode.point.x) + (width > 880 ? 220 : 70)
    : 0;
  const fit = Math.min(1, visible / (extent + hub));
  const view = inspecting
    ? {
        x: -drawer / 2 - (direction * Math.max(0, extent - hub / 2) * fit) / 2,
        y: 0,
        scale: fit,
      }
    : { ...offset, scale };
  const zoomTo = (level: number) => {
    const next = Math.max(0.7, Math.min(2, level));
    zoom(next);
    pan({ x: (offset.x * next) / scale, y: (offset.y * next) / scale });
  };
  return (
    <>
      <div
        className="viewport"
        style={{ touchAction: scale > 1 ? "none" : "pan-y pinch-zoom" }}
        role="region"
        aria-label="Beteiligungsnetz"
        ref={ref}
        onPointerDown={(e) => {
          if (e.button !== 0 || (e.target as Element).closest("button,.edge"))
            return;
          drag.current = { x: e.clientX - offset.x, y: e.clientY - offset.y };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const limit = (v: number, range: number) =>
            Math.max(-range, Math.min(v, range));
          pan({
            x: limit(e.clientX - drag.current.x, width * 0.45 * scale),
            y: limit(e.clientY - drag.current.y, height * 0.45 * scale),
          });
        }}
        onLostPointerCapture={() => (drag.current = null)}
      >
        {width > 0 && (
          <div
            className="space"
            style={{
              transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
            }}
          >
            <svg
              className="links"
              width={width}
              height={height}
              viewBox={[-width / 2, -height / 2, width, height].join(" ")}
              aria-hidden="true"
            >
              {nodes.map(({ row, path }, i) => {
                const { color } = category(row.id);
                const highlight = focused === row.id;
                return (
                  <g
                    key={row.id}
                    className={"edge " + (focused && !highlight ? "fade" : "")}
                    onMouseEnter={() => setActive(row.id)}
                    onMouseLeave={() => setActive(undefined)}
                    onClick={() => select(row.id)}
                  >
                    <defs>
                      <marker
                        id={"tip" + i}
                        markerWidth="10"
                        markerHeight="10"
                        markerUnits="userSpaceOnUse"
                        orient="auto"
                        refX="8"
                        refY="5"
                      >
                        <path
                          d="M1 1 L9 5 L1 9"
                          stroke={color}
                          fill="none"
                          strokeWidth="1.45"
                        />
                      </marker>
                    </defs>
                    <path
                      d={path}
                      fill="none"
                      stroke="transparent"
                      strokeWidth="20"
                    />
                    <path
                      d={path}
                      fill="none"
                      stroke={color}
                      opacity={highlight ? 1 : 0.8}
                      strokeWidth={highlight ? 2.2 : 1.25}
                      markerEnd={"url(#tip" + i + ")"}
                    />
                    <path
                      className="glint"
                      d={path}
                      fill="none"
                      stroke="white"
                      pathLength="100"
                      strokeDasharray="3 100"
                      strokeLinecap="round"
                      style={{ animationDelay: -i * 1.37 + "s" }}
                    />
                  </g>
                );
              })}
            </svg>
            {nodes.map(({ row, point, label, index }) => {
              const { Icon, color } = category(row.id);
              return (
                <div
                  key={row.id}
                  className={
                    "spoke " +
                    (focused === row.id ? "lit" : focused ? "fade" : "")
                  }
                  style={{ "--tint": color } as CSSProperties}
                  onMouseEnter={() => setActive(row.id)}
                  onMouseLeave={() => setActive(undefined)}
                  onFocus={() => setActive(row.id)}
                  onBlur={() => setActive(undefined)}
                >
                  <button
                    className={
                      "planet " +
                      (index ? "right" : "left") +
                      (point.y < 0 ? " north" : " south")
                    }
                    style={position(point)}
                    aria-label={
                      row.short +
                      " → " +
                      profile.short +
                      " · " +
                      percent(row.bp)
                    }
                    onClick={() => select(row.id)}
                  >
                    <Icon strokeWidth={1.6} />
                    <span>{row.short}</span>
                  </button>
                  <button
                    className="quote"
                    style={position(label)}
                    tabIndex={-1}
                    aria-label={
                      "Kapitalquote " + row.short + " " + percent(row.bp)
                    }
                    onClick={() => select(row.id)}
                  >
                    {percent(row.bp)}
                  </button>
                </div>
              );
            })}
            <button
              className="sun"
              style={{ width: hub, height: hub }}
              onClick={() => select(profile.id)}
              aria-label={"Profil " + profile.short}
              title={"Stammkapital " + euro(profile.capital.value)}
            >
              <Landmark strokeWidth={1.5} />
              {profile.short}
            </button>
          </div>
        )}
      </div>
      <div className="legend">
        {Object.values(categories).map((c) => (
          <span key={c.label}>
            <i style={{ background: c.color }} />
            {c.label}
          </span>
        ))}
      </div>
      <div className="zoom glass">
        <button
          aria-label="Verkleinern"
          title="Verkleinern"
          disabled={scale <= 0.7}
          onClick={() => zoomTo(scale - 0.2)}
        >
          <Minus size={17} />
        </button>
        <button
          aria-label="Vergrößern"
          title="Vergrößern"
          disabled={scale >= 2}
          onClick={() => zoomTo(scale + 0.2)}
        >
          <Plus size={17} />
        </button>
        <button
          aria-label="Ansicht einpassen"
          title="Ansicht einpassen"
          onClick={reset}
        >
          <Maximize size={16} />
        </button>
      </div>
    </>
  );
}
