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
import { categories, relationshipColors } from "./symbols.ts";
import {
  emphasis,
  hubLabels,
  layout,
  neighborhood,
  placeNames,
  type Box,
  type Label,
  type Point,
} from "./layout.ts";
import {
  columnCount,
  columns,
  covered,
  isDense,
  placeFigure,
  rings,
  type Card,
} from "./dense.ts";
import { useGestures, type Navigation } from "./navigation.ts";
import type { TotalNet } from "./holdings.tsx";

type Size = { width: number; height: number };

/** From this scale on, lines carry their figures. */
const readable = 0.72;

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
  };
}

/** Where a long name may break, instead of wherever the browser would. */
const hyphenated = (name: string) =>
  name.replace(
    "Sparkassenstützungsfonds",
    "Sparkassen\u00adstützungs\u00adfonds",
  );

export function Network({
  graph,
  navigation,
  holdings,
  joining = [],
  select,
}: {
  graph: Graph;
  navigation: Navigation;
  /** The owners and holdings of the focused institution in the view shown, if not the direct one. */
  holdings?: TotalNet;
  /** Who a calculated view would draw in, so that they start their way outside the picture. */
  joining?: string[];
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
  const total = holdings;
  const base = useMemo(() => layout(graph), [graph]);
  const { positions, extent } = useMemo(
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
  const middle = active ?? view.near;
  const center = middle ? positions.get(middle)! : { x: 0, y: 0 };

  // The browser knows how large the names and figures are, so measure them
  // once and again with every new font or text.
  const [sizes, setSizes] = useState(new Map<string, Size>());
  const sizeOf = (key: string) => sizes.get(key) ?? { width: 0, height: 0 };
  const narrow = width <= 880;
  const rx = narrow
    ? Math.min(width / 2 - 42, 280)
    : Math.min(width / 2 - 196, 510);
  const ry = Math.min(height * (narrow ? 0.36 : 0.385), 390);
  // Room that symbols and their names need between the closest institutions.
  const room = narrow ? 55 : 80;
  // Around a former focus the net stands close enough for most names.
  const fit =
    !active && view.near && ry > 0
      ? Math.min(extent, 1 / readable, (base.gap * ry) / (narrow ? 115 : 90))
      : extent;
  const scale = view.zoom / fit;
  // Too many neighbors for one ring stand in columns beside the focused
  // institution, and if their names don't fit there either, on several rings.
  // Both are measured in pixels.
  const dense =
    !!neighbors && width > 0 && isDense(neighbors.size, width, !!total);
  const arranged = dense ? arrange() : undefined;
  function arrange() {
    const members = [...neighbors!];
    const symbol =
      members.map((id) => sizeOf("symbol " + id).width).find(Boolean) ?? 40;
    const top = 6,
      bottom = 6;
    const area = { width, height: height - top - bottom };
    const layout = columnCount(members.length, area, symbol);
    /** The captions of the lines between the focus and each neighbor. */
    const captions = new Map<string, string[]>(members.map((id) => [id, []]));
    const holders = new Set<string>();
    for (const line of total
      ? total.lines.map((t) => ({
          ...t,
          id: "total " + t.source + " " + t.target,
          caption: t.value,
        }))
      : graph.relationships.map((e) => ({
          ...e,
          caption: e.bp ?? e.associationBp ?? undefined,
        }))) {
      const { source, target, id, caption } = line;
      if (source !== active && target !== active) continue;
      if (target === active) holders.add(source);
      if (caption !== undefined)
        captions.get(source === active ? target : source)?.push(id);
    }
    // Owners on top, then those of a kind together and by name.
    const byId = new Map(graph.institutions.map((n) => [n.id, n]));
    members.sort((a, b) => {
      const x = byId.get(a)!,
        y = byId.get(b)!;
      return (
        Number(holders.has(b)) - Number(holders.has(a)) ||
        x.kind.localeCompare(y.kind, "de") ||
        x.short.localeCompare(y.short, "de")
      );
    });
    const cards: Card[] = members.map((id) => ({
      id,
      name: sizeOf("name " + id),
      figures: captions
        .get(id)!
        .map((figure) => ({ id: figure, ...sizeOf("figure " + figure) })),
    }));
    const column = layout && columns(cards, area, symbol, layout);
    // Without columns, the symbols alone keep the net in order.
    // There the hint takes a line at the bottom.
    const points = column
      ? undefined
      : rings(members.length, { width, height: area.height - 22 }, symbol);
    const offset = top + (area.height - (column ? 0 : 22)) / 2 - height / 2;
    const places = new Map(
      members.map((id, i) => [
        id,
        column ? column.places.get(id)!.symbol : points![i],
      ]),
    ).set(active!, { x: 0, y: 0 });
    return {
      symbol,
      cards,
      column,
      // Names on the rings end above the hint, legend and zoom.
      floor: top + area.height - 22,
      room: layout?.room ?? (narrow ? 100 : 160),
      places: new Map(
        [...places].map(([id, { x, y }]) => [id, { x, y: y + offset }]),
      ),
    };
  }
  const nodes = new Map(
    graph.institutions.map((node) => {
      const point = positions.get(node.id)!;
      const own = arranged?.places.get(node.id);
      const x =
        width / 2 +
        (own ? own.x * view.zoom : (point.x - center.x) * rx * scale) +
        view.x;
      const y =
        height / 2 +
        (own ? own.y * view.zoom : (point.y - center.y) * ry * scale) +
        view.y;
      return [node.id, { ...node, x, y }];
    }),
  );
  const { zoom, handlers } = useGestures(ref, navigation, fit);
  // In a fitted neighborhood the extent reflects the number of neighbors,
  // not the user's distance from them. Keep their symbols at normal zoom.
  const detailScale = active ? view.zoom : scale;
  const detailed = detailScale >= readable;
  // The overview keeps plain lights until full symbols and their names fit
  // between even the closest institutions.
  const crowded = !active && base.gap * ry * scale < room;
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
  // Those that a calculated net draws together start their way outside the picture.
  const drawnIn = new Set(joining);
  const visible = [...nodes.values()].filter(
    ({ id, x, y }) =>
      drawnIn.has(id) ||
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
    const drawn =
      arranged?.column && direct && !distant
        ? branch(source, target)
        : connection(
            from,
            to,
            // Neighbors are smaller in a dense net than the focused symbol.
            arranged && target !== active && !distant
              ? arranged.symbol / 2 + 6
              : clearance,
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
  /**
   * A line between the focus and a neighbor in a column. It leaves the middle
   * toward the neighbor's height and runs level from there, so that it
   * crosses no card.
   */
  function branch(source: string, target: string) {
    const out = source === active;
    const other = nodes.get(out ? target : source)!,
      hub = nodes.get(active!)!;
    const side = other.x < hub.x ? -1 : 1;
    const { corridor } = arranged!.column!;
    const end = {
      x: other.x - side * (arranged!.symbol / 2 + 5),
      y: other.y,
    };
    const elbow = {
      x: hub.x + side * Math.max(14, corridor - 14) * view.zoom,
      y: other.y,
    };
    const control = { x: hub.x + side * 4, y: other.y };
    const toControl = Math.hypot(control.x - hub.x, control.y - hub.y) || 1;
    // Stop at the rim of the focused symbol.
    const rim = Math.min(
      1,
      (sizeOf("symbol " + active).width / 2 + 6) / toControl,
    );
    const start = between(hub, control, rim);
    const point = ({ x, y }: Point) => x + " " + y;
    return {
      path: out
        ? `M ${point(start)} Q ${point(control)} ${point(elbow)} L ${point(end)}`
        : `M ${point(end)} L ${point(elbow)} Q ${point(control)} ${point(start)}`,
      control,
      // Where a line without a figure is tapped, right before the neighbor.
      label: { left: end.x - side * 8, top: other.y },
    };
  }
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
    const { x, y } = between(nodes.get(active!)!, nodes.get(other)!, share);
    return { left: x, top: y };
  };
  const openWay = ({ source, target }: TotalNet["lines"][number]) =>
    navigation.openWay({ source, target });
  /** A neighbor in a calculated view opens its way instead of taking the focus. */
  const choose = (id: string) => {
    const way = total?.lines.find(
      (l) =>
        !l.recorded && id !== active && (l.source === id || l.target === id),
    );
    if (way) openWay(way);
    else focus(id);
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
        ends: [edge.source, edge.target],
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
        ends: [t.source, t.target],
        kind: t.kind,
        style: t.style,
        // In columns the line itself knows where it is tapped.
        drawn:
          drawn &&
          (arranged?.column ? drawn : { ...drawn, label: totalLabel(t) }),
        caption: (t.value && (
          <span>
            {t.before && <small>{t.before}</small>}
            {t.value}
            {t.after?.map((word) => (
              <small key={word}>{word}</small>
            ))}
          </span>
        )) as ReactNode,
        title: t.title,
        name: t.title,
        open: () => (t.recorded ? select(t.recorded) : openWay(t)),
      };
    });
  /** Around the focus, the rest of the net only shows from farther away. */
  const beyond = !active || view.zoom < 1;
  const links = compact
    ? []
    : (total ? totalLinks(total) : recordedLinks())
        .flatMap(({ drawn, ...link }) => (drawn ? [{ ...link, ...drawn }] : []))
        // Between the columns, lines among the neighbors would cross them.
        .filter((link) => !dense || link.direct)
        // Lines to institutions beyond the neighbors lead out of the picture.
        .filter((link) => link.layer || beyond)
        .sort((a, b) => a.layer - b.layer);
  // A line without a figure has a place to tap instead, names keep clear of both.
  const figures = distant ? [] : links.filter((link) => link.direct);
  /** Whether the rest of the net is in the picture, which dense nets leave out. */
  const restShown = distant || (beyond && !dense);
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
  const [, remeasure] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    document.fonts.addEventListener("loadingdone", remeasure);
    return () => document.fonts.removeEventListener("loadingdone", remeasure);
  }, []);
  useLayoutEffect(() => {
    const changed = [
      ...(space.current?.querySelectorAll<HTMLElement>("[data-size]") ?? []),
    ].flatMap((el) => {
      const key = el.dataset.size!,
        known = sizes.get(key);
      const size = { width: el.offsetWidth, height: el.offsetHeight };
      return known?.width === size.width && known.height === size.height
        ? []
        : [[key, size] as const];
    });
    // What is out of the picture or hidden for now keeps its last size.
    if (changed.length) setSizes(new Map([...sizes, ...changed]));
  });
  /** Lines of the whole net whose figure has no room. */
  const without = new Set<string>();
  /** Whether a line carries its figure, or only a place to tap. */
  const shown = (link: (typeof links)[number]) =>
    detailed &&
    !!link.caption &&
    !without.has(link.id) &&
    !link.ends.some((id) => labels?.get(id)?.hidden);
  const boxOf = (link: (typeof links)[number]) =>
    shown(link) ? sizeOf("figure " + link.id) : { width: 24, height: 24 };
  /** Slides figures and targets along their lines where they would be covered. */
  function settle(lines: typeof links, taken: Box[]) {
    for (const link of lines) {
      const size = boxOf(link);
      const [from, to] = link.ends.map((id) => nodes.get(id)!);
      const { x, y } = placeFigure(
        { x: link.label.left, y: link.label.top },
        size,
        from,
        to,
        taken,
      );
      link.label = { left: x, top: y };
      taken.push({ x, y, ...size });
    }
  }
  const beside = narrow ? 13 : 21;
  const symbolOf = (node: (typeof visible)[number]) => ({
    x: node.x - view.x,
    y: node.y - view.y,
    // The focused symbol is larger than the listed ones around it.
    ...(arranged && node.id !== active
      ? { width: arranged.symbol, height: arranged.symbol }
      : sizeOf("symbol " + node.id)),
  });
  /** Where names stand, without the panning. Hidden ones are only measured. */
  let labels: Map<string, Point & { hidden?: boolean }> | undefined;
  // Where one ring holds all, figures first make way for the symbols and each
  // other, then names for both.
  if (active && !dense && !distant)
    settle(
      figures,
      named.map(({ id, x, y }) => ({ x, y, ...sizeOf("symbol " + id) })),
    );
  /**
   * The middle of each line between two neighbors that their names can reach.
   * A name there would leave nowhere to tap the line.
   */
  const shortLines = () =>
    links.flatMap(({ ends }) => {
      if (ends.includes(active!) || !ends.every((id) => neighbors!.has(id)))
        return [];
      const [from, to] = ends.map((id) => nodes.get(id)!);
      if (Math.hypot(from.x - to.x, from.y - to.y) > 320) return [];
      return {
        x: (from.x + to.x) / 2 - view.x,
        y: (from.y + to.y) / 2 - view.y,
        width: 24,
        height: 24,
      };
    });
  const namesAroundFigures = () =>
    placeNames(
      named.map((node) => ({
        id: node.id,
        symbol: symbolOf(node),
        ...sizeOf("name " + node.id),
        side: sideOf(node),
      })),
      // In the whole net the names choose first and figures take what is left.
      active
        ? figures.map((link) => ({
            x: link.label.left - view.x,
            y: link.label.top - view.y,
            ...boxOf(link),
          }))
        : [],
      { width, height },
      { beside, above: 10 },
      active ? shortLines() : [],
    );
  labels = arranged ? listedNames() : namesAroundFigures();
  // Where no place for a name was free of figures, the figure moves once more.
  // A figure hemmed in between two names moves them in turn.
  if (active && !dense && !distant) {
    const settleBesideNames = () =>
      settle(
        figures,
        named.flatMap(({ id, x, y }) => {
          const label = labels!.get(id);
          return [
            { x, y, ...sizeOf("symbol " + id) },
            ...(label
              ? [
                  {
                    x: label.x + view.x,
                    y: label.y + view.y,
                    ...sizeOf("name " + id),
                  },
                ]
              : []),
          ];
        }),
      );
    settleBesideNames();
    labels = namesAroundFigures();
    settleBesideNames();
  }
  if (!active && !distant) thinOut();
  /**
   * In the whole net, names and figures only stand where they cover nothing.
   * The former focus comes first, then the best connected.
   */
  function thinOut() {
    const taken: Box[] = named.map(symbolOf);
    const rank = (id: string) =>
      id === view.near ? Infinity : base.neighbors.get(id)!.size;
    for (const { id } of [...named].sort((a, b) => rank(b.id) - rank(a.id))) {
      const label = labels!.get(id);
      if (!label) continue;
      const box = { ...label, ...sizeOf("name " + id) };
      if (id !== view.near && taken.some((other) => covered(box, other)))
        labels!.set(id, { ...label, hidden: true });
      else taken.push(box);
    }
    for (const link of figures.filter(shown)) {
      const { x, y } = placeFigure(
        { x: link.label.left - view.x, y: link.label.top - view.y },
        sizeOf("figure " + link.id),
        ...(link.ends.map((id) => {
          const { x, y } = nodes.get(id)!;
          return { x: x - view.x, y: y - view.y };
        }) as [Point, Point]),
        taken,
      );
      link.label = { left: x + view.x, top: y + view.y };
      const box = {
        x: link.label.left - view.x,
        y: link.label.top - view.y,
        ...sizeOf("figure " + link.id),
      };
      if (taken.some((other) => covered(box, other))) without.add(link.id);
      else taken.push(box);
    }
  }
  function listedNames() {
    const { column, cards, places, floor } = arranged!;
    const result = new Map<string, Point & { hidden?: boolean }>();
    const hub = named.find(({ id }) => id === active);
    const taken = named.map(symbolOf);
    if (hub) {
      const size = sizeOf("name " + hub.id);
      const at = {
        x: hub.x - view.x,
        y:
          hub.y -
          view.y +
          sizeOf("symbol " + hub.id).height / 2 +
          8 +
          size.height / 2,
      };
      result.set(hub.id, at);
      taken.push({ ...at, ...size });
    }
    /** The figures of a card follow its name. */
    const put = (id: string, at: Point[]) =>
      links
        .filter((link) => link.ends.includes(id) && link.caption)
        .forEach((link, i) => {
          if (at[i]) link.label = { left: at[i].x, top: at[i].y };
        });
    if (distant) return result;
    if (column) {
      for (const node of named) {
        const at = column.places.get(node.id);
        if (!at) continue;
        // A card keeps its form, however far the columns are zoomed.
        const own = places.get(node.id)!;
        const offset = places.get(active!)!.y;
        const beside = ({ x, y }: Point): Point => ({
          x: node.x + x - own.x,
          y: node.y + y + offset - own.y,
        });
        const name = beside(at.name);
        result.set(node.id, { x: name.x - view.x, y: name.y - view.y });
        put(node.id, at.figures.map(beside));
      }
      return result;
    }
    // On the rings, a name appears where it has room. Zooming makes more.
    const whole = cards.map((card) => ({
      ...card,
      width: Math.max(card.name.width, ...card.figures.map((f) => f.width)),
      height: card.figures.reduce((h, f) => h + f.height + 1, card.name.height),
    }));
    const listed = whole.flatMap((card) => {
      const node = named.find(({ id }) => id === card.id);
      return node ? [{ card, node, symbol: symbolOf(node) }] : [];
    });
    const spots = placeNames(
      listed.map(({ card, symbol }) => ({
        id: card.id,
        symbol,
        width: card.width,
        height: card.height,
        side: symbol.y < height / 2 ? "north" : "south",
      })),
      [],
      { width, height },
      { beside: 6, above: 2 },
    );
    for (const { card, symbol } of listed) {
      const at = spots.get(card.id)!;
      const box = { ...at, width: card.width, height: card.height };
      const inside = (p: Box) =>
        Math.abs(p.x - width / 2) + p.width / 2 <= width / 2 &&
        p.y - p.height / 2 >= 0 &&
        p.y + p.height / 2 <= floor;
      const free =
        !taken.some((other) => covered(box, other)) &&
        (inside(box) || !inside(symbol));
      let y = at.y - card.height / 2;
      const next = (size: Size) => {
        const point = { x: at.x, y: y + size.height / 2 };
        y += size.height + 1;
        return point;
      };
      const name = next(card.name);
      result.set(card.id, { ...name, hidden: !free });
      if (!free) continue;
      taken.push(box);
      put(
        card.id,
        card.figures.map(next).map((p) => ({
          x: p.x + view.x,
          y: p.y + view.y,
        })),
      );
    }
    // Every other line keeps a free place to tap beside what stands already.
    labels = result;
    const onScreen = ({ x, y, width, height }: Box) => ({
      x: x + view.x,
      y: y + view.y,
      width,
      height,
    });
    const placed = figures.filter(shown);
    // Short lines have the fewest free places, so they choose first.
    const length = ({ ends }: (typeof links)[number]) => {
      const [from, to] = ends.map((id) => nodes.get(id)!);
      return Math.hypot(from.x - to.x, from.y - to.y);
    };
    settle(
      figures
        .filter((link) => !shown(link))
        .sort((a, b) => length(a) - length(b)),
      [
        ...taken.map(onScreen),
        ...placed.map((link) => ({
          x: link.label.left,
          y: link.label.top,
          ...boxOf(link),
        })),
      ],
    );
    return result;
  }
  const unnamed = !!arranged && named.some(({ id }) => labels!.get(id)?.hidden);
  /** Background symbols make way for the neighbors, their names and figures. */
  const inTheWay = new Set<string>();
  if (active && !distant) {
    const boxes = [
      ...named.flatMap((node) => {
        const label = labels!.get(node.id);
        return [
          { ...symbolOf(node), x: node.x - view.x, y: node.y - view.y },
          ...(label && !label.hidden
            ? [{ ...label, ...sizeOf("name " + node.id) }]
            : []),
        ];
      }),
      ...figures.map((link) => ({
        x: link.label.left - view.x,
        y: link.label.top - view.y,
        ...boxOf(link),
      })),
    ];
    const size = named.length ? symbolOf(named[0]) : { width: 0, height: 0 };
    for (const { id, x, y } of visible)
      if (
        isDim(id) &&
        (dense ||
          !beyond ||
          boxes.some((box) =>
            covered(box, {
              x: x - view.x,
              y: y - view.y,
              width: size.width,
              height: size.height,
            }),
          ))
      )
        inTheWay.add(id);
  }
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
              // Among the lights, names end right above the row.
              top: compact
                ? Math.max(...lone.map((node) => node.y)) + 12
                : Math.min(...lone.map((node) => node.y)) - 26,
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
                      {/* Only around the focus: every moving light costs power. */}
                      {active && direct && style === "recorded" && (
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
                const displayed = shown(link) && link.caption;
                return (
                  <button
                    key={link.id}
                    className={
                      "quote" +
                      (displayed ? "" : " unlabeled") +
                      (link.style === "computed" ? " calculated" : "") +
                      (dense ? " listed" : "")
                    }
                    style={
                      {
                        ...link.label,
                        "--tint": relationshipColors[link.kind],
                      } as CSSProperties
                    }
                    title={link.title}
                    aria-label={link.name}
                    onClick={link.open}
                    data-size={displayed ? "figure " + link.id : undefined}
                  >
                    {displayed}
                  </button>
                );
              })}
              {visible.map(({ id, short, kind, x, y }) => {
                const name = names.get(id);
                const label = labels!.get(id);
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
                      (distant ? " distant-node" : "") +
                      (dense && !distant && !dim ? " listed" : "") +
                      (inTheWay.has(id) ? " aside" : "")
                    }
                    style={
                      {
                        left: x,
                        top: y,
                        "--tint": color,
                        "--emphasis": emphasis(base.neighbors.get(id)!.size),
                        // Long names at the edges break into lines.
                        "--room":
                          (arranged && !dim
                            ? id === active
                              ? arranged.column
                                ? 2 * arranged.column.corridor - 4
                                : 100
                              : arranged.room
                            : Math.max(
                                110,
                                Math.min(x - view.x, width - x + view.x) -
                                  35 -
                                  beside,
                              )) + "px",
                      } as CSSProperties
                    }
                    aria-label={short}
                    aria-pressed={id === active}
                    data-size={label && !distant ? "symbol " + id : undefined}
                    onClick={() => choose(id)}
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
                            style={{
                              visibility: label.hidden ? "hidden" : undefined,
                              left: `calc(50% + ${label.x + view.x - x}px)`,
                              top: `calc(50% + ${label.y + view.y - y}px)`,
                              textAlign:
                                Math.abs(label.x + view.x - x) <
                                (dense ? 2 : 40)
                                  ? "center"
                                  : label.x + view.x < x
                                    ? "right"
                                    : "left",
                            }}
                          >
                            {hyphenated(short)}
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
        {unnamed && (
          <p className="dense-hint">
            Vergrößern zeigt mehr Namen, das Profil alle Verbindungen.
          </p>
        )}
      </div>
      <div className="legend">
        {Object.entries(categories)
          .filter(([kind]) =>
            graph.institutions.some(
              (node) => node.kind === kind && (restShown || isMember(node.id)),
            ),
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
      <div
        className={
          "zoom glass" +
          (!active && (view.near || view.zoom !== 1 || view.x || view.y)
            ? " moved"
            : "")
        }
      >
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
