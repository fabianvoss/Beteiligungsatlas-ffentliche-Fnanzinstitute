// Scoped native diagnostic only. Never change selection, memory or hit rules.
import type { Frame } from "../src/frame.ts";
import type { Picture, Scene } from "../src/picture.ts";
import { center, type Point } from "../src/point.ts";
import type { Memory } from "../src/texts.ts";
import { hitReference } from "../src/touch.ts";

type Internals = {
  width: number;
  height: number;
  foot: number;
  top: number;
  sky: Frame["sky"];
  selection?: Frame["selection"];
  shown: Frame["shown"];
  lanes: Frame["lanes"];
  memory: Memory;
  last?: Frame;
  journey: {
    view: Frame["camera"];
    active: boolean;
    focusing: number;
    light: number;
    hold?: unknown;
  };
};
type Entry = readonly [string, unknown];
type Entries = readonly Entry[];
const entries = <T>(map: ReadonlyMap<string, T>): Entries => [...map];
const lines = (all: readonly { id: string }[]) => all.map(({ id }) => id);
const same = (a: unknown, b: unknown, exact = false): boolean =>
  typeof a === "number" && typeof b === "number"
    ? exact
      ? Object.is(a, b)
      : Math.abs(a - b) < 0.001
    : a && b && typeof a === "object" && typeof b === "object"
      ? [...new Set([...Object.keys(a), ...Object.keys(b)])].every((key) =>
          same(a[key as never], b[key as never], exact),
        )
      : a === b;
const hitId = (found: ReturnType<Picture["hit"]>) =>
  !found
    ? null
    : "institution" in found
      ? "institution:" + found.institution
      : "line:" + found.line.id;
const hitAt = (picture: Picture, frame: Frame, p: Point) => {
  const rounded = { x: Math.round(p.x), y: Math.round(p.y) };
  return [
    hitId(picture.hit(p)),
    hitId(picture.hit(rounded)),
    hitId(hitReference(frame, p)),
    hitId(hitReference(frame, rounded)),
  ];
};

function live(picture: Picture) {
  const p = picture as unknown as Internals;
  const { selection, sky, journey, shown, last } = p;
  return {
    meta: {
      screen: { width: p.width, height: p.height, foot: p.foot, top: p.top },
      camera: { ...journey.view },
      active: journey.active,
      focusing: journey.focusing,
      light: journey.light,
      hold: structuredClone(journey.hold),
      sky: {
        fit: sky.fit,
        middle: sky.middle,
        spread: sky.spread,
        zooms: sky.zooms,
        near: sky.near,
        closest: sky.closest,
      },
      selection: selection && {
        id: selection.id,
        k0: selection.k0,
        opens: selection.opens,
        roomy: selection.roomy,
        extent: selection.extent,
        sides: selection.sides,
        own: lines(selection.own),
        lines: lines(selection.lines),
        clouds: selection.clouds && {
          middle: selection.clouds.middle,
          groups: selection.clouds.clouds,
        },
      },
      shown: {
        focus: shown.focus,
        own: lines(shown.own),
        way: !!shown.way,
        foot: shown.foot,
      },
      // The transitional calls have not rendered yet. This is deliberately
      // marked as stale; don't compare its hits against the new live camera.
      lastRendered: last && {
        focus: last.selection?.id,
        camera: last.camera,
        screen: last.screen,
      },
    },
    sets: {
      net: selection ? entries(selection.net) : [],
      cloudAt: selection?.clouds ? entries(selection.clouds.at) : [],
      cloudOpens: selection?.clouds ? entries(selection.clouds.opens) : [],
      members: selection ? entries(selection.members) : [],
      memorySides: entries(p.memory.sides),
      memorySlots: entries(p.memory.slots),
      lanes: [...p.lanes].map(([line, lane]) => [line.id, lane] as const),
    },
  };
}

export function returnedTrace(picture: Picture, scene?: Scene) {
  const current = live(picture);
  const frame = (picture as unknown as Internals).last;
  if (!scene || !frame)
    return structuredClone({ ...current, actual: undefined });
  const targets = [
    ...scene.institutions.flatMap((item) => [
      {
        id: "institution:" + item.id + "/center",
        point: { x: item.x, y: item.y },
      },
      ...(item.name
        ? [{ id: "institution:" + item.id + "/name", point: center(item.name) }]
        : []),
    ]),
    ...scene.lines.map((line) => ({
      id: "line:" + line.line.id,
      point: center(line.box),
    })),
  ];
  return structuredClone({
    ...current,
    actual: {
      meta: {
        screen: frame.screen,
        camera: frame.camera,
        morph: frame.morph,
        active: frame.active,
        focusing: frame.focusing,
        light: frame.light,
        away: frame.away,
        focus: frame.selection?.id,
        unnamed: scene.unnamed,
        foot: scene.foot,
        headings: frame.headings,
      },
      sets: {
        positions: entries(frame.positions),
        items: frame.items.map((item) => [item.id, item] as const),
        symbols: [...frame.symbols].map(({ id }) => [id, true] as const),
        labels: [...frame.labels].map(
          ([item, label]) => [item.id, label] as const,
        ),
        figures: frame.figures.map(
          (figure) => [figure.line.id, figure] as const,
        ),
        open: frame.open.map((o) => [o.line.id, o] as const),
        lanes: [...frame.lanes].map(([line, lane]) => [line.id, lane] as const),
        sceneInstitutions: scene.institutions.map(
          (item) => [item.id, item] as const,
        ),
        sceneLines: scene.lines.map((line) => [line.line.id, line] as const),
        targets: targets.map(
          ({ id, point }) =>
            [
              id,
              {
                point,
                visible:
                  point.x >= 0 &&
                  point.x <= frame.screen.width &&
                  point.y >= 0 &&
                  point.y <= frame.screen.height - frame.screen.foot,
                hits: hitAt(picture, frame, point),
              },
            ] as const,
        ),
      },
      targets,
    },
  });
}
type Trace = ReturnType<typeof returnedTrace>;

function difference(before: Entries, after: Entries, limit = 100) {
  // IDs in the Scene are unique. Preserve the actual array order separately
  // so a keyed-equal but order-only failure is visible, not hidden.
  const a = new Map(before),
    b = new Map(after);
  const added = [...b.keys()].filter((id) => !a.has(id));
  const removed = [...a.keys()].filter((id) => !b.has(id));
  const changed: { id: string; before: unknown; after: unknown }[] = [];
  const rawOnly: typeof changed = [];
  for (const [id, value] of a) {
    if (!b.has(id)) continue;
    const next = b.get(id);
    if (!same(value, next)) changed.push({ id, before: value, after: next });
    else if (!same(value, next, true))
      rawOnly.push({ id, before: value, after: next });
  }
  const ao = before.map(([id]) => id),
    bo = after.map(([id]) => id);
  const firstOrder = ao.findIndex((id, i) => id !== bo[i]);
  return {
    beforeCount: before.length,
    afterCount: after.length,
    added: added.slice(0, limit),
    addedCount: added.length,
    removed: removed.slice(0, limit),
    removedCount: removed.length,
    changed: changed.slice(0, limit),
    changedCount: changed.length,
    rawOnly: rawOnly.slice(0, 5),
    rawOnlyCount: rawOnly.length,
    sameOrder: same(ao, bo, true),
    firstOrder:
      firstOrder < 0
        ? undefined
        : {
            index: firstOrder,
            before: ao.slice(firstOrder, firstOrder + 8),
            after: bo.slice(firstOrder, firstOrder + 8),
          },
  };
}

export function compareReturnedTrace(
  before: Trace,
  after: Trace,
  intermediate = false,
) {
  const compareSets = (
    a: Record<string, Entries>,
    b: Record<string, Entries>,
  ) =>
    Object.fromEntries(
      [...new Set([...Object.keys(a), ...Object.keys(b)])].map((key) => [
        key,
        difference(a[key] ?? [], b[key] ?? [], intermediate ? 12 : 100),
      ]),
    );
  return {
    live: {
      before: before.meta,
      after: after.meta,
      sets: compareSets(before.sets, after.sets),
    },
    actual: before.actual &&
      after.actual && {
        before: before.actual.meta,
        after: after.actual.meta,
        sets: compareSets(before.actual.sets, after.actual.sets),
      },
  };
}

export function previousReturnedHits(picture: Picture, original: Trace) {
  const frame = (picture as unknown as Internals).last!;
  const old = original.actual;
  if (!old) return [];
  return old.targets.flatMap(({ id, point }) => {
    const expected = old.sets.targets.find(([key]) => key === id)?.[1];
    const value = expected as {
      hits: readonly (string | null)[];
      visible: boolean;
    };
    const next = hitAt(picture, frame, point);
    return same(value.hits, next, true)
      ? []
      : [
          {
            id,
            point,
            visible: value.visible,
            before: value.hits,
            after: next,
          },
        ];
  });
}

export function returnedTargetWitnesses(picture: Picture, original: Trace) {
  const frame = (picture as unknown as Internals).last!;
  const old = original.actual;
  if (!old) return [];
  return old.targets
    .filter(
      ({ id }) =>
        id === "line:svbw-sv-gebaeude" ||
        id === "line:stadt-aach-sparkasse-engen-gottmadingen",
    )
    .map(({ id, point }) => {
      const expected = old.sets.targets.find(([key]) => key === id)?.[1] as {
        hits: readonly (string | null)[];
        visible: boolean;
      };
      return {
        id,
        point,
        visible: expected.visible,
        before: expected.hits,
        after: hitAt(picture, frame, point),
      };
    });
}
