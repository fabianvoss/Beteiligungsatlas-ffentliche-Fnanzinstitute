import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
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
  placeNames,
  spread,
  clutter,
  type Box,
  type Label,
  type Point,
} from "./layout.ts";
import { useGestures, type Navigation } from "./navigation.ts";
import type { TotalNet } from "./holdings.tsx";

const relationshipColors: Record<RelationshipKind, string> = {
  Kapitalbeteiligung: "#76b8ff",
  Trägerschaft: "#ffc46d",
  Mitgliedschaft: "#6de6bc",
  Zentralbankfunktion: "#de9bfd",
  "Organisatorische Zuordnung": "#aeb8d2",
  Treuhand: "#ff8da0",
  Komplementärstellung: "#d6e87a",
};

type Size = { width: number; height: number };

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
    /** A figure may move along a straight line if its place is taken. */
    slide: {
      share: 0.46,
      at: (share: number) => ({
        x: from.x + x * end * share,
        y: from.y + y * end * share,
      }),
    },
  };
}

type Variant = { own?: Label["side"]; weight: number; rounds: number };
const variants: Variant[] = [undefined, "south", "north"].flatMap((own) =>
  [0, 1, 5].flatMap((weight) =>
    [1, 2, 3].map((rounds) => ({
      own: own as Label["side"] | undefined,
      weight,
      rounds,
    })),
  ),
);

export function Network({
  graph,
  navigation,
  holdings,
  select,
  calculate,
}: {
  graph: Graph;
  navigation: Navigation;
  /** The owners and holdings of the focused institution, if any of it is indirect. */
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
  const total = navigation.indirect ? holdings : undefined;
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
  const chosen = useRef<{ net: string; variant: Variant }>(null);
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
  // Those that the reduced net draws together start their way outside the picture.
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
  const isMember = (id: string) => id === active || !!neighbors?.has(id);
  const line = ({ source, target }: { source: string; target: string }) => {
    const from = nodes.get(source)!,
      to = nodes.get(target)!;
    const direct = !active || source === active || target === active;
    const drawn = connection(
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
    const at = (share: number) =>
      between(nodes.get(active!)!, nodes.get(other)!, share);
    const { x, y } = at(share);
    return { label: { left: x, top: y }, slide: { share, at } };
  };
  const recordedLinks = () =>
    graph.relationships.map((edge) => {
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
      return {
        id: edge.id,
        kind,
        style: "recorded" as TotalNet["lines"][number]["style"],
        drawn: line(edge),
        caption: caption as ReactNode,
        title,
        name: title + (caption ? " · " + association + caption : ""),
        open: () => select(edge.id),
      };
    });
  const totalLinks = ({ lines }: TotalNet) =>
    lines.map((t) => {
      const drawn = line(t);
      return {
        id: "total " + t.source + " " + t.target,
        kind: t.kind,
        style: t.style,
        drawn: drawn && { ...drawn, ...totalLabel(t) },
        caption: (t.value && (
          <span>
            {t.before && <small>{t.before}</small>}
            {t.value}
            {t.after && <small>{t.after}</small>}
          </span>
        )) as ReactNode,
        title: t.title,
        name: t.title,
        open: () =>
          t.recorded ? select(t.recorded) : calculate?.(t.source, t.target),
      };
    });
  const links = compact
    ? []
    : (total ? totalLinks(total) : recordedLinks())
        .flatMap(({ drawn, ...link }) => (drawn ? [{ ...link, ...drawn }] : []))
        .sort((a, b) => a.layer - b.layer);
  // A line without a figure has a place to tap instead, names keep clear of both.
  const figures = distant ? [] : links.filter((link) => link.direct);
  const isDim = (id: string) => !!active && !isMember(id);
  const named = distant ? [] : visible.filter(({ id }) => !isDim(id));
  /** Where a name stands if nothing is in the way. Independent of the panning. */
  function sideOf({ id, x, y }: (typeof visible)[number]): Label["side"] {
    const dx = x - view.x - width / 2,
      dy = y - view.y - height / 2;
    if (parent && id === active)
      return narrow
        ? parent.y > y
          ? "north"
          : "south"
        : parent.x > x
          ? "left"
          : "right";
    if (!narrow) return dx < 0 ? "left" : "right";
    const branching =
      base.neighbors.get(id)!.size > 1 || (total && id === active);
    // Keep mobile labels clear of the line between a pair of
    // neighbors and of the top and bottom of a crowded ring.
    const vertical =
      neighbors?.has(id) &&
      (total ||
        neighbors.size === 2 ||
        (neighbors.size >= 8 && Math.abs(dy / ry) > Math.abs(dx / rx)));
    return branching && !vertical
      ? dx > 0
        ? "left"
        : "right"
      : dy < 0
        ? "north"
        : "south";
  }
  // The browser knows how large the names and figures are, so measure them
  // once and again with every new font or text.
  const [sizes, setSizes] = useState(new Map<string, Size>());
  const [, remeasure] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    document.fonts.addEventListener("loadingdone", remeasure);
    return () => document.fonts.removeEventListener("loadingdone", remeasure);
  }, []);
  useLayoutEffect(() => {
    const measured = new Map(
      [
        ...(space.current?.querySelectorAll<HTMLElement>("[data-size]") ?? []),
      ].map((el) => [
        el.dataset.size!,
        // A name left out keeps the size it had, or it would come back.
        el.hidden && sizes.has(el.dataset.size!)
          ? sizes.get(el.dataset.size!)!
          : { width: el.offsetWidth, height: el.offsetHeight },
      ]),
    );
    const same =
      measured.size === sizes.size &&
      [...measured].every(([key, { width, height }]) => {
        const known = sizes.get(key);
        return known?.width === width && known.height === height;
      });
    if (!same) setSizes(measured);
  });
  const sizeOf = (key: string) => sizes.get(key) ?? { width: 0, height: 0 };
  const beside = narrow ? 13 : 21;
  const symbolOf = (node: (typeof named)[number]) => ({
    x: node.x,
    y: node.y,
    ...sizeOf("symbol " + node.id),
  });
  const namesBeside = (occupied: Box[], own?: Label["side"]) =>
    placeNames(
      named.map((node) => ({
        id: node.id,
        symbol: { ...symbolOf(node), x: node.x - view.x, y: node.y - view.y },
        ...sizeOf("name " + node.id),
        side: (node.id === active && own) || sideOf(node),
      })),
      occupied,
      { width, height },
      { beside, above: 10 },
    );
  // Figures give way along their lines to each other and to symbols, names
  // avoid the figures, and either may give way first. In a dense net no single
  // order suits every picture, so the least cluttered of a few is taken.
  const onScreen = (names: ReturnType<typeof placeNames>) =>
    named.map(({ id }) => {
      const { x, y } = names.get(id)!;
      return { x: x + view.x, y: y + view.y, ...sizeOf("name " + id) };
    });
  const figureBoxes = (moved: Map<string, Point>) =>
    figures.map(({ id, label }) => ({
      ...(moved.get(id) ?? { x: label.left, y: label.top }),
      ...sizeOf("figure " + id),
    }));
  // One variant: who gives way first, for how long, and on which side the
  // chosen institution carries its name.
  function arrange({ own, weight, rounds }: Variant) {
    let labels = namesBeside([], own);
    let moved: ReturnType<typeof spread>;
    let boxes: Box[];
    let round = 0;
    do {
      moved = spread(
        figures.flatMap((l) =>
          "slide" in l && l.slide
            ? [{ id: l.id, ...l.slide, ...sizeOf("figure " + l.id) }]
            : [],
        ),
        named.map(symbolOf),
        onScreen(labels),
        weight,
      );
      boxes = figureBoxes(moved);
      labels = namesBeside(
        boxes.map((b) => ({ ...b, x: b.x - view.x, y: b.y - view.y })),
        own,
      );
    } while (++round < rounds);
    const cost = clutter(onScreen(labels), boxes, named.map(symbolOf), width);
    return { moved, labels, cost };
  }
  // Searching is only worth it when the net changes. While it is panned or
  // zoomed, the chosen variant stays.
  const measured =
    named.every(({ id }) => sizes.has("name " + id)) &&
    figures.every(({ id }) => sizes.has("figure " + id));
  // Texts of the figures change their size, so they are part of the net too.
  const texts = figures.reduce(
    (sum, { id }) => sum + sizeOf("figure " + id).width,
    0,
  );
  const net = [active, !!total, width, height, measured, texts].join(" ");
  const kept = chosen.current;
  let variant = kept?.net === net ? kept.variant : variants[0];
  let picture = arrange(variant);
  if (picture.cost && kept?.net !== net)
    for (const next of variants.slice(1)) {
      const candidate = arrange(next);
      if (candidate.cost < picture.cost) [picture, variant] = [candidate, next];
      if (!picture.cost) break;
    }
  chosen.current = { net, variant };
  const { moved, labels } = picture;
  // The heading already names the chosen institution. Where its name in the
  // net finds no place beside the figures, the figure stays readable instead.
  const focused = named.find((node) => node.id === active);
  const unnamed =
    narrow &&
    focused &&
    clutter(
      [onScreen(labels)[named.indexOf(focused)]],
      figureBoxes(moved),
      [],
      width,
    ) > 0
      ? focused.id
      : undefined;
  const placeOf = ({ id, label }: (typeof links)[number]) => {
    const place = moved.get(id);
    return place ? { left: place.x, top: place.y } : label;
  };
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
                  ({ id, kind, style, direct, path, title, open }, i) => (
                    <g
                      key={id}
                      className={"edge " + style + (direct ? "" : " fade")}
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
                      (link.style === "computed" ? " calculated" : "")
                    }
                    style={
                      {
                        ...placeOf(link),
                        "--tint": relationshipColors[link.kind],
                      } as CSSProperties
                    }
                    title={link.title}
                    aria-label={link.name}
                    onClick={link.open}
                    data-size={"figure " + link.id}
                  >
                    {displayed}
                  </button>
                );
              })}
              {visible.map(({ id, short, kind, x, y }) => {
                const name = names.get(id);
                const label = labels.get(id);
                const { Icon, color } = categories[kind];
                const dim = isDim(id);
                const tooltip = (distant || dim) && !name;
                const margin = Math.min(width / 2, 130);
                const tooltipShift =
                  Math.min(width - margin, Math.max(margin, x)) - x;
                return (
                  <button
                    key={id}
                    className={
                      "planet" +
                      (dim ? " fade" : "") +
                      (id === previous && !total ? " previous" : "") +
                      (distant ? " distant-node" : "")
                    }
                    style={
                      {
                        left: x,
                        top: y,
                        "--tint": color,
                        "--emphasis": emphasis(base.neighbors.get(id)!.size),
                        // Long names at the edges break into lines.
                        "--room":
                          Math.max(
                            110,
                            Math.min(x - view.x, width - x + view.x) -
                              35 -
                              beside,
                          ) + "px",
                      } as CSSProperties
                    }
                    aria-label={short}
                    aria-pressed={id === active}
                    data-size={label && "symbol " + id}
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
                        {label && (
                          <span
                            data-size={"name " + id}
                            hidden={id === unnamed}
                            style={{
                              left: `calc(50% + ${label.x + view.x - x}px)`,
                              top: `calc(50% + ${label.y + view.y - y}px)`,
                              textAlign:
                                Math.abs(label.x + view.x - x) < 40
                                  ? "center"
                                  : label.x + view.x < x
                                    ? "right"
                                    : "left",
                            }}
                          >
                            {short}
                          </span>
                        )}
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
            <i className="dashes solid" />
            Durchgezogen: unmittelbar
          </span>
        )}
        {total && (
          <span>
            <i className="dashes" />
            Gestrichelt: ganz oder teilweise mittelbar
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
