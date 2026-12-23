import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Maximize, Minus, Plus } from "lucide-react";
import { associationLabel, percent } from "./model.ts";
import {
  relationshipKinds,
  type Graph,
  type RelationshipKind,
} from "./atlas.ts";
import { hubFont, Lights } from "./lights.tsx";
import { categories } from "./symbols.ts";
import {
  emphasis,
  hubLabels,
  layout,
  neighborhood,
  type Point,
  spread,
} from "./layout.ts";
import { useGestures, type Navigation } from "./navigation.ts";
import type { TotalNet } from "./holdings.tsx";
import { basisKinds } from "./shares.ts";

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

const measure = document.createElement("canvas").getContext("2d")!;
// The names in the overview use the same font here and in the stylesheet.
function textWidth(text: string) {
  measure.font = hubFont;
  return measure.measureText(text).width + 6;
}

function between(from: Point, to: Point, t: number): Point {
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
  };
}

type Slide = { share: number; at: (share: number) => Point };

/** An arc beside the straight line, for a second line between the same two. */
function arc(from: Point, to: Point, clearance: number, center: Point) {
  const x = to.x - from.x,
    y = to.y - from.y;
  const length = Math.hypot(x, y) || 1;
  const offset = Math.min(60, length * 0.3);
  // Bend away from the name beside the focused institution.
  const below = from.y + to.y > 2 * center.y ? 1 : -1;
  const side = below * (Math.sign(x) || 1) * offset;
  const control = {
    x: from.x + x / 2 - (y / length) * side,
    y: from.y + y / 2 + (x / length) * side,
  };
  return curve(from, control, to, clearance);
}

// Shorten the quadratic curve along its final tangent so the arrow reaches
// the rim of the target symbol even on a curved connection.
function curve(from: Point, control: Point, to: Point, clearance: number) {
  const tangent = Math.hypot(to.x - control.x, to.y - control.y) || 1;
  const fraction = Math.max(0, 1 - clearance / (2 * tangent));
  const clippedControl = between(from, control, fraction);
  const bend = between(control, to, fraction);
  const end = between(clippedControl, bend, fraction);
  const middle = between(
    between(from, clippedControl, 0.46),
    between(clippedControl, end, 0.46),
    0.46,
  );
  return {
    path: `M ${from.x} ${from.y} Q ${clippedControl.x} ${clippedControl.y} ${end.x} ${end.y}`,
    control: clippedControl,
    label: { left: middle.x, top: middle.y },
    slide: undefined as Slide | undefined,
  };
}

function connection(from: Point, to: Point, clearance: number, around?: Point) {
  const x = to.x - from.x,
    y = to.y - from.y;
  const length = Math.hypot(x, y) || 1;
  const end = Math.max(0, 1 - clearance / length);
  const label = { left: from.x + x * end * 0.46, top: from.y + y * end * 0.46 };
  if (around) {
    const nx = -y / length,
      ny = x / length;
    const dx = around.x - from.x,
      dy = around.y - from.y;
    const t = (dx * x + dy * y) / length ** 2;
    const signedDistance = dx * nx + dy * ny;
    const margin = clearance + 16;
    if (t > 0 && t < 1 && Math.abs(signedDistance) < margin) {
      // Bend the chord away from the focused institution. For an exactly
      // opposite pair, prefer the left side, away from its usual label.
      const side =
        Math.abs(signedDistance) < 0.01
          ? nx > 0 || (nx === 0 && ny < 0)
            ? -1
            : 1
          : -Math.sign(signedDistance);
      const offset = Math.min(
        length * 0.55,
        (margin - Math.abs(signedDistance)) / (2 * t * (1 - t)),
      );
      const control = {
        x: from.x + x / 2 + nx * side * offset,
        y: from.y + y / 2 + ny * side * offset,
      };
      return curve(from, control, to, clearance);
    }
  }
  return {
    path: `M ${from.x} ${from.y} L ${from.x + x * end} ${from.y + y * end}`,
    control: from,
    label,
    // A figure may move along a straight line, not along a bent one.
    slide: {
      share: 0.46,
      at: (share: number) => between(from, to, end * share),
    } as Slide | undefined,
  };
}

export function Network({
  graph,
  navigation,
  holdings,
  select,
  calculate,
}: {
  graph: Graph;
  navigation: Navigation;
  /** The total holdings of the focused institution, for the view "Gesamt". */
  holdings?: TotalNet;
  select: (id: string) => void;
  calculate?: (source: string, target: string) => void;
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
  const total = navigation.total ? holdings : undefined;
  const base = useMemo(() => layout(graph), [graph]);
  const { positions, extent: fit } = useMemo(
    () => neighborhood(base, view.focus, total?.circle),
    [base, view.focus, total],
  );
  const active = view.focus;
  const previous = history.at(-1)?.focus;
  const neighbors = useMemo(
    () =>
      total
        ? new Set([...total.circle.above, ...total.circle.below])
        : active
          ? base.neighbors.get(active)!
          : undefined,
    [base, active, total],
  );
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
  // The overview keeps plain lights until full symbols and their names fit
  // between even the closest institutions.
  const crowded = !active && base.gap * ry * scale < (narrow ? 55 : 80);
  const distant = detailScale < 0.5 || crowded;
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
  // Seen from a distance, only the best connected institutions carry names.
  const names = new Map(
    distant && !compact
      ? hubLabels(
          [...nodes.values()].map(({ id, x, y }) => ({
            id,
            x,
            y,
            degree: base.neighbors.get(id)!.size,
          })),
          width,
          (id) => textWidth(nodes.get(id)!.short),
        ).map((label) => [label.id, label])
      : [],
  );
  const lone = active
    ? []
    : [...nodes.values()].filter(({ id }) => !base.neighbors.get(id)!.size);
  // Those that "Gesamt" draws together start their way outside the picture.
  const joining = new Set([
    ...(holdings?.circle.above ?? []),
    ...(holdings?.circle.below ?? []),
  ]);
  const visible = [...nodes.values()].filter(
    ({ id, x, y }) =>
      joining.has(id) ||
      (x >= -200 && x <= width + 200 && y >= -90 && y <= height + 90),
  );
  const parent =
    neighbors?.size === 1 ? nodes.get([...neighbors][0]) : undefined;
  const clearance = distant ? 6 : narrow ? 28 : 40;
  // Pointing at a total shows the chain behind it.
  const [traced, trace] = useState<{ focus?: string; steps: string[] }>();
  const isTraced = (id: string) =>
    !!total && !!traced && traced.focus === active && traced.steps.includes(id);
  const tracing = (steps: string[]) =>
    steps.length
      ? {
          onPointerEnter: () => trace({ focus: active, steps }),
          onPointerLeave: () => trace(undefined),
        }
      : {};
  const isMember = (id: string) => id === active || !!neighbors?.has(id);
  const line = (
    { source, target }: { source: string; target: string },
    beside = false,
  ) => {
    const from = nodes.get(source)!,
      to = nodes.get(target)!;
    const direct = !active || source === active || target === active;
    const drawn = beside
      ? arc(from, to, clearance, nodes.get(active!)!)
      : connection(
          from,
          to,
          clearance,
          direct ? undefined : nodes.get(active!),
        );
    const { control } = drawn;
    return Math.max(from.x, to.x, control.x) < 0 ||
      Math.min(from.x, to.x, control.x) > width ||
      Math.max(from.y, to.y, control.y) < 0 ||
      Math.min(from.y, to.y, control.y) > height
      ? null
      : {
          // Later lines are painted above earlier ones and receive the click.
          layer: direct ? 2 : isMember(source) && isMember(target) ? 1 : 0,
          direct,
          ...drawn,
        };
  };
  /** Places on the ring in circular order, to set neighboring figures apart. */
  const places = new Map(
    total && neighbors
      ? [...neighbors]
          .map((id) => {
            const p = positions.get(id)!;
            return { id, at: Math.atan2(p.y - center.y, p.x - center.x) };
          })
          .sort((a, b) => a.at - b.at)
          .map(({ id }, i) => [id, i])
      : [],
  );
  /** The figure of a total, between the focused institution and the other one. */
  const totalLabel = ({ source, target }: TotalNet["lines"][number]) => {
    const other = source === active ? target : source;
    const mutual = total!.lines.some(
      (l) => l.source === target && l.target === source,
    );
    const share = mutual
      ? source === active
        ? 0.68
        : 0.36
      : narrow && places.size >= 6
        ? places.get(other)! % 2
          ? 0.64
          : 0.44
        : 0.5;
    const from = nodes.get(active!)!,
      to = nodes.get(other)!;
    const at = (share: number) => between(from, to, share);
    const { x, y } = at(share);
    return { label: { left: x, top: y }, slide: { share, at } };
  };
  const recorded = new Map(
    total ? graph.relationships.map((e) => [e.source + " " + e.target, e]) : [],
  );
  const stepKinds = new Map(
    total?.steps.map((s) => [s.id, basisKinds[s.basis]]) ?? [],
  );
  const holds = (edge?: Graph["relationships"][number]) =>
    !!edge &&
    edge.kinds.some(
      (kind) =>
        kind === "Kapitalbeteiligung" || kind === stepKinds.get(edge.id),
    );
  /** Recorded holdings of the focused institution carry its total. */
  const carriers = new Map<string, TotalNet["lines"][number]>();
  for (const t of total?.lines ?? []) {
    const edge = recorded.get(t.source + " " + t.target);
    if (edge && holds(edge)) carriers.set(edge.id, t);
  }
  const totalLink = (t: TotalNet["lines"][number]) => ({
    caption: t.figures.map((figure) => (
      <span key={figure.before + figure.value}>
        {figure.before && <small>{figure.before}</small>}
        {figure.value}
        {figure.after && <small>{figure.after}</small>}
      </span>
    )) as ReactNode,
    lines: t.figures.flatMap((figure) =>
      [figure.before, figure.value, figure.after].filter((part) => !!part),
    ) as string[],
    title: t.title,
    name: t.title,
    calculated: t.calculated,
    steps: t.steps,
    open: () => calculate?.(t.source, t.target),
  });
  const placed = (
    drawn: ReturnType<typeof line>,
    t?: TotalNet["lines"][number],
  ) => (drawn && t ? { ...drawn, ...totalLabel(t) } : drawn);
  /** Between two others only what a total can rest on: shares and Treuhand. */
  const belongs = (edge: Graph["relationships"][number]) =>
    isMember(edge.source) &&
    isMember(edge.target) &&
    (edge.source === active ||
      edge.target === active ||
      holds(edge) ||
      edge.kinds.includes("Treuhand"));
  const links = compact
    ? []
    : [
        ...graph.relationships
          .filter((edge) => !total || belongs(edge))
          .map((edge) => {
            const kind = edge.kinds.includes("Kapitalbeteiligung")
              ? "Kapitalbeteiligung"
              : relationshipKinds.find((kind) => edge.kinds.includes(kind))!;
            const bp = edge.bp ?? edge.associationBp ?? null;
            const caption = bp === null ? "" : percent(bp);
            const association =
              edge.bp === null && bp !== null
                ? associationLabel(edge.target) + " "
                : "";
            const title = `${nodes.get(edge.source)!.short} → ${nodes.get(edge.target)!.short} · ${edge.kind}`;
            const carried = carriers.get(edge.id);
            return {
              id: edge.id,
              kind,
              style: "recorded" as "recorded" | "computed" | "unproven",
              drawn: placed(line(edge), carriers.get(edge.id)),
              ...(carried
                ? totalLink(carried)
                : {
                    caption: caption as ReactNode,
                    lines: caption ? [caption] : [],
                    title,
                    name:
                      title + (caption ? " · " + association + caption : ""),
                    calculated: false,
                    steps: [] as string[],
                    open: () => select(edge.id),
                  }),
            };
          }),
        ...(total?.lines ?? [])
          .filter((t) => ![...carriers.values()].includes(t))
          .map((t) => ({
            id: "total " + t.source + " " + t.target,
            kind: t.kind,
            style: t.calculated ? ("computed" as const) : ("unproven" as const),
            // Another recorded relationship already takes the straight line.
            drawn: recorded.has(t.source + " " + t.target)
              ? line(t, true)
              : placed(line(t), t),
            ...totalLink(t),
          })),
        ...(total?.steps ?? [])
          .filter(
            (s) =>
              s.source !== active &&
              s.target !== active &&
              isMember(s.source) &&
              isMember(s.target) &&
              !holds(recorded.get(s.source + " " + s.target)),
          )
          .map((s) => {
            const kind: RelationshipKind = basisKinds[s.basis];
            const title = `${nodes.get(s.source)!.short} → ${nodes.get(s.target)!.short} · ${kind} zum Stichtag nicht belegt`;
            return {
              id: s.id,
              kind,
              style: "unproven" as const,
              drawn: line(s),
              caption: "" as ReactNode,
              lines: [] as string[],
              title,
              name: title,
              calculated: false,
              steps: [],
              open: () => select(s.id),
            };
          }),
      ]
        .flatMap(({ drawn, ...link }) => (drawn ? [{ ...link, ...drawn }] : []))
        .sort((a, b) => a.layer - b.layer);
  // In a crowded net figures give way to each other along their own lines.
  // Recorded figures keep their place before calculated ones.
  const moved = spread(
    links
      .filter((l) => detailed && !distant && l.direct && l.lines.length)
      .sort((a, b) => Number(a.calculated) - Number(b.calculated))
      .flatMap(({ id, slide, lines }) =>
        slide
          ? [
              {
                id,
                ...slide,
                width: Math.max(...lines.map(textWidth)) + (narrow ? 14 : 20),
                height: lines.length * 17 + 8,
              },
            ]
          : [],
      ),
    [...nodes.values()]
      .filter(({ id }) => active && isMember(id))
      .map(({ x, y }) => ({
        x,
        y,
        width: clearance * 1.6,
        height: clearance * 1.6,
      })),
  );
  return (
    <>
      <div
        className="viewport"
        role="region"
        aria-label="Beteiligungsnetz"
        ref={ref}
        {...handlers}
      >
        {width > 0 && lone.length > 0 && lone.length < nodes.size && (
          <p
            className="lone-caption"
            style={{
              left: width / 2 + view.x,
              top: Math.min(...lone.map((node) => node.y)) - 26,
            }}
          >
            Noch ohne erfasste Beziehungen
          </p>
        )}
        {width > 0 &&
          (compact ? (
            <Lights
              neighbors={base.neighbors}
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
                {links.map(
                  (
                    { id, kind, style, direct, path, title, open, steps },
                    i,
                  ) => (
                    <g
                      key={id}
                      className={
                        "edge " +
                        style +
                        (direct ? "" : total ? " step" : " fade") +
                        (isTraced(id) ? " traced" : "")
                      }
                      {...tracing(steps)}
                      onClick={open}
                    >
                      <title>{title}</title>
                      <path
                        d={path}
                        fill="none"
                        stroke="transparent"
                        strokeWidth="24"
                      />
                      <path
                        className="stroke"
                        d={path}
                        fill="none"
                        stroke={relationshipColors[kind]}
                        strokeWidth="1.1"
                        opacity={distant ? 0.4 : 0.72}
                        markerEnd={`url(#${markerId(kind)})`}
                      />
                      {style === "recorded" && (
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
                      )}
                    </g>
                  ),
                )}
              </svg>
              {links.map((link) => {
                if (!link.direct || distant) return null;
                const displayed = detailed && link.caption;
                return (
                  <button
                    key={link.id}
                    className={
                      "quote" +
                      (displayed ? "" : " unlabeled") +
                      (link.calculated ? " calculated" : "")
                    }
                    style={
                      {
                        ...link.label,
                        ...(moved.has(link.id) && {
                          left: moved.get(link.id)!.x,
                          top: moved.get(link.id)!.y,
                        }),
                        "--tint": relationshipColors[link.kind],
                      } as CSSProperties
                    }
                    title={link.title}
                    aria-label={link.name}
                    onClick={link.open}
                    {...tracing(link.steps)}
                    onFocus={() =>
                      link.steps.length &&
                      trace({ focus: active, steps: link.steps })
                    }
                    onBlur={() => trace(undefined)}
                  >
                    {displayed}
                  </button>
                );
              })}
              {visible.map(({ id, short, kind, x, y }) => {
                const name = names.get(id);
                const { Icon, color } = categories[kind];

                const branching =
                  base.neighbors.get(id)!.size > 1 ||
                  (!!total && id === active);
                // Keep mobile labels clear of the line between a pair of
                // neighbors and of the top and bottom of a crowded ring.
                const verticalLabel =
                  narrow &&
                  neighbors &&
                  neighbors.has(id) &&
                  (!!total ||
                    neighbors.size === 2 ||
                    (neighbors.size >= 8 &&
                      Math.abs((y - height / 2 - view.y) / ry) >
                        Math.abs((x - width / 2 - view.x) / rx)));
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
                const tooltip = (distant || dim) && !name;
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
                      (id === previous && !total ? " previous" : "") +
                      (total && !dim ? " member" : "") +
                      (distant ? " distant-node" : "")
                    }
                    style={
                      {
                        left: x,
                        top: y,
                        "--tint": color,
                        "--emphasis": emphasis(base.neighbors.get(id)!.size),
                        "--label-shift": verticalLabel
                          ? (total
                              ? Math.max(62, Math.min(width - 62, x)) - x
                              : Math.sign(x - width / 2 - view.x) * 10) + "px"
                          : undefined,
                        // Long names at the edges break into lines.
                        "--room": total
                          ? Math.max(90, (left ? x : width - x) - 66) + "px"
                          : undefined,
                      } as CSSProperties
                    }
                    aria-label={short}
                    aria-pressed={id === active}
                    onClick={() => focus(id)}
                  >
                    {distant ? (
                      <>
                        <i className="core" />
                        {name && (
                          <span
                            className="hub-label"
                            style={{
                              left: `calc(50% + ${name.x - x}px)`,
                              top: `calc(50% + ${name.y - y}px)`,
                            }}
                          >
                            {short}
                          </span>
                        )}
                      </>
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
        {total && (
          <span>
            <i className="dashes" />
            Gestrichelt: berechnet
          </span>
        )}
        {links.some((link) => link.style === "unproven") && (
          <span>
            <i className="dashes dots" />
            Gepunktet: nicht belegt
          </span>
        )}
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
