import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { Maximize, Minus, Plus } from "lucide-react";
import { percent } from "./model.ts";
import {
  relationshipKinds,
  type Graph,
  type RelationshipKind,
} from "./atlas.ts";
import { Lights } from "./lights.tsx";
import { categories } from "./symbols.ts";
import { layout, neighborhood, type Point } from "./layout.ts";
import { useGestures, type Navigation } from "./navigation.ts";

const relationshipColors: Record<RelationshipKind, string> = {
  Kapitalbeteiligung: "#76b8ff",
  Trägerschaft: "#ffc46d",
  Mitgliedschaft: "#6de6bc",
  Zentralbankfunktion: "#de9bfd",
  "Organisatorische Zuordnung": "#aeb8d2",
  Treuhand: "#ff8da0",
  Komplementärstellung: "#d6e87a",
};

function markerId(kind: RelationshipKind) {
  return "tip-" + relationshipKinds.indexOf(kind);
}

function connection(from: Point, to: Point, clearance: number) {
  const x = to.x - from.x,
    y = to.y - from.y;
  const length = Math.hypot(x, y) || 1;
  const end = Math.max(0, 1 - clearance / length);
  return {
    path: `M ${from.x} ${from.y} L ${from.x + x * end} ${from.y + y * end}`,
    label: { left: from.x + x * end * 0.46, top: from.y + y * end * 0.46 },
  };
}

export function Network({
  graph,
  navigation,
  select,
}: {
  graph: Graph;
  navigation: Navigation;
  select: (id: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [{ width, height }, resize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current!;
    const observer = new ResizeObserver(() =>
      resize({ width: el.clientWidth, height: el.clientHeight }),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const { view, focus, animate, history, reset } = navigation;
  const base = useMemo(() => layout(graph), [graph]);
  const { positions, extent: fit } = useMemo(
    () => neighborhood(base, view.focus),
    [base, view.focus],
  );
  const active = view.focus;
  const previous = history.at(-1)?.focus;
  const neighbors = active ? base.neighbors.get(active)! : undefined;
  const center = active ? positions.get(active)! : { x: 0, y: 0 };

  const scale = view.zoom / fit;
  const narrow = width <= 880;
  const rx = narrow
    ? Math.min(width / 2 - 42, 280)
    : Math.min(width / 2 - 196, 510);
  const ry = Math.min(height * (narrow ? 0.36 : 0.385), 390);
  const nodes = new Map(
    graph.institutions.map((node) => {
      const point = positions.get(node.id)!;
      const x = width / 2 + (point.x - center.x) * rx * scale + view.x;
      const y = height / 2 + (point.y - center.y) * ry * scale + view.y;
      return [node.id, { ...node, x, y }];
    }),
  );
  const { zoom, handlers } = useGestures(ref, navigation, fit);
  // In a fitted neighborhood the extent reflects the number of neighbors,
  // not the user's distance from them. Keep their symbols at normal zoom.
  const detailScale = active ? view.zoom : scale;
  const detailed = detailScale >= 0.72;
  const distant = detailScale < 0.5;
  const compact = nodes.size > 100 && (active ? distant : scale < 0.66);
  // The detailed view mounts after a canvas overview, so it has no prior
  // DOM positions for the usual focus transition.
  const space = useRef<HTMLDivElement>(null);
  const overview = useRef<Map<string, Point> | null>(null);
  useLayoutEffect(() => {
    const start = active && overview.current?.get(active);
    overview.current = compact ? nodes : null;
    if (
      !start ||
      !animate ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    space.current?.animate(
      [
        {
          transform: `translate(${start.x - width / 2}px,${start.y - height / 2}px) scale(.15)`,
        },
        { transform: "none" },
      ],
      { duration: 350, easing: "ease-out" },
    );
  });
  const visible = [...nodes.values()].filter(
    ({ x, y }) => x >= -200 && x <= width + 200 && y >= -90 && y <= height + 90,
  );
  const parent =
    neighbors?.size === 1 ? nodes.get([...neighbors][0]) : undefined;
  const links = compact
    ? []
    : graph.relationships
        .flatMap((edge) => {
          const from = nodes.get(edge.source)!,
            to = nodes.get(edge.target)!;
          if (
            Math.max(from.x, to.x) < 0 ||
            Math.min(from.x, to.x) > width ||
            Math.max(from.y, to.y) < 0 ||
            Math.min(from.y, to.y) > height
          )
            return [];
          const direct =
            !active || edge.source === active || edge.target === active;
          const clearance = distant ? 6 : narrow ? 28 : 40;
          const kind = edge.kinds.includes("Kapitalbeteiligung")
            ? "Kapitalbeteiligung"
            : relationshipKinds.find((kind) => edge.kinds.includes(kind))!;
          const caption = edge.bp === null ? "" : percent(edge.bp);
          const title = `${from.short} → ${to.short} · ${edge.kind}`;
          return [
            {
              edge,
              direct,
              kind,
              caption,
              title,
              ...connection(from, to, clearance),
            },
          ];
        })
        .sort((a, b) => Number(a.direct) - Number(b.direct));
  return (
    <>
      <div
        className="viewport"
        role="region"
        aria-label="Beteiligungsnetz"
        ref={ref}
        {...handlers}
      >
        {width > 0 &&
          (compact ? (
            <Lights
              nodes={nodes}
              relationships={graph.relationships}
              width={width}
              height={height}
              focus={focus}
            />
          ) : (
            <div
              ref={space}
              className={
                "space" +
                (animate ? " moving" : "") +
                (distant ? " distant" : "")
              }
            >
              <svg
                className="links"
                width={width}
                height={height}
                aria-hidden="true"
              >
                {relationshipKinds.map((kind) => (
                  <marker
                    key={kind}
                    id={markerId(kind)}
                    markerWidth="10"
                    markerHeight="10"
                    markerUnits="userSpaceOnUse"
                    orient="auto"
                    refX="8"
                    refY="5"
                  >
                    <path
                      d="M1 1 L9 5 L1 9"
                      stroke={relationshipColors[kind]}
                      fill="none"
                      strokeWidth="1.45"
                    />
                  </marker>
                ))}
                {links.map(({ edge, kind, direct, path, title }, i) => {
                  return (
                    <g
                      key={edge.id}
                      className={"edge " + (direct ? "" : "fade")}
                      onClick={() => select(edge.id)}
                    >
                      <title>{title}</title>
                      <path
                        d={path}
                        fill="none"
                        stroke="transparent"
                        strokeWidth="24"
                      />
                      <path
                        d={path}
                        fill="none"
                        stroke={relationshipColors[kind]}
                        strokeWidth="1.1"
                        opacity={distant ? 0.25 : 0.72}
                        markerEnd={`url(#${markerId(kind)})`}
                      />
                      <path
                        className="glint"
                        style={{ animationDelay: -i * 1.37 + "s" }}
                        d={path}
                        fill="none"
                        stroke="white"
                        pathLength="100"
                        strokeDasharray="3 100"
                        strokeLinecap="round"
                      />
                    </g>
                  );
                })}
              </svg>
              {links.map(({ edge, direct, kind, caption, title, label }) => {
                if (!direct || distant) return null;
                const displayed = detailed && caption;
                return (
                  <button
                    key={edge.id}
                    className={"quote" + (displayed ? "" : " unlabeled")}
                    style={
                      {
                        ...label,
                        "--tint": relationshipColors[kind],
                      } as CSSProperties
                    }
                    title={title}
                    aria-label={title + (caption ? " · " + caption : "")}
                    onClick={() => select(edge.id)}
                  >
                    {displayed}
                  </button>
                );
              })}
              {visible.map(({ id, short, kind, x, y }) => {
                const { Icon, color } = categories[kind];

                const branching = base.neighbors.get(id)!.size > 1;
                // Near the top and bottom of a crowded mobile neighborhood,
                // keep labels outside the ring so adjacent symbols stay clear.
                const verticalLabel =
                  narrow &&
                  neighbors &&
                  neighbors.size >= 8 &&
                  neighbors.has(id) &&
                  Math.abs((y - height / 2 - view.y) / ry) >
                    Math.abs((x - width / 2 - view.x) / rx);
                const left =
                  branching && narrow
                    ? x > width / 2
                    : parent && id === active
                      ? parent.x > x
                      : x < width / 2;
                const north = verticalLabel
                  ? y < height / 2 + view.y
                  : parent && id === active
                    ? parent.y > y
                    : y < height / 2;
                const dim = active && id !== active && !neighbors?.has(id);
                const tooltip = distant || dim;
                const margin = Math.min(width / 2, 130);
                const tooltipShift =
                  Math.min(width - margin, Math.max(margin, x)) - x;
                return (
                  <button
                    key={id}
                    className={
                      "planet" +
                      (left ? " left" : " right") +
                      (branching && !verticalLabel
                        ? " branching"
                        : north
                          ? " north"
                          : " south") +
                      (dim ? " fade" : "") +
                      (id === previous ? " previous" : "") +
                      (distant ? " distant-node" : "")
                    }
                    style={
                      {
                        left: x,
                        top: y,
                        "--tint": color,
                        "--label-shift": verticalLabel
                          ? Math.sign(x - width / 2 - view.x) * 10 + "px"
                          : undefined,
                      } as CSSProperties
                    }
                    aria-label={short}
                    aria-pressed={id === active}
                    onClick={() => focus(id)}
                  >
                    {distant ? (
                      <i className="core" />
                    ) : (
                      <>
                        <Icon strokeWidth={1.6} />
                        {!tooltip && <span>{short}</span>}
                      </>
                    )}
                    {tooltip && (
                      <span
                        className="map-tooltip"
                        aria-hidden="true"
                        data-below={y < 65}
                        style={
                          {
                            "--tooltip-shift": `${tooltipShift}px`,
                          } as CSSProperties
                        }
                      >
                        {short}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
      </div>
      <div className="legend">
        {Object.entries(categories)
          .filter(([kind]) =>
            graph.institutions.some((node) => node.kind === kind),
          )
          .map(([, c]) => (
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
          onClick={() => zoom(0.8)}
        >
          <Minus size={17} />
        </button>
        <button
          aria-label="Vergrößern"
          title="Vergrößern"
          onClick={() => zoom(1.25)}
        >
          <Plus size={17} />
        </button>
        <button
          aria-label="Gesamtansicht"
          title="Gesamtansicht"
          onClick={reset}
        >
          <Maximize size={16} />
        </button>
      </div>
    </>
  );
}
