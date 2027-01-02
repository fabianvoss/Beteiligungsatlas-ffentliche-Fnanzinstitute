// The pure arrangement of many neighbors around a selection (#174). No
// painting, camera or graph access; all positions are relative to the selection.
import { sorts, type Member, type Sort } from "./circle.ts";
import { type CloudQuote, leadingMembers } from "./cloud-quotas.ts";
import {
  bendReserve,
  clearCaption,
  cloudCaption,
  shapeClouds,
} from "./cloud-shape.ts";
import { cloudFullAt } from "./cloud-symbols.ts";
import { hintHeight, type Row } from "./frame.ts";
import type { Measure, Screen } from "./open-sky.ts";
import { gap, overlaps, square, type Point, type Rect } from "./point.ts";
import { halfSymbol, textScreenMargin, wayPointRoom } from "./sizes.ts";
import { symbolBodyRadius } from "./symbols.ts";

export type Arrangement = Readonly<{
  at: ReadonlyMap<string, Point>;
  middle: Point;
  clouds: readonly Readonly<{
    sort: Sort;
    above: boolean;
    members: readonly string[];
    /** The original fan still gives the cloud its shape and color. */
    anchors?: readonly string[];
    heading: Readonly<{
      text: string;
      at: Point;
      hidden?: true;
      leader?: Point;
    }>;
  }>[];
  opens: ReadonlyMap<string, OpeningDetail>;
}>;

type OpeningDetail = Readonly<{ sign: number; name: number; leader?: true }>;

export type CloudMember = Readonly<
  Member & { rows?: readonly Row[]; quotes?: readonly CloudQuote[] }
>;
type Item = Readonly<{ member: CloudMember; width: number; height: number }>;
type Group = Readonly<{ above: boolean; sort: Sort; items: readonly Item[] }>;
type GroupPlan = {
  width: number;
  height: number;
  textBottom: number;
  points: Map<string, Point>;
  heading?: { text: string; at: Point };
  stars: string[];
};
type Plan = { height: number; rows: readonly (readonly GroupPlan[])[] };
const padding = 4;
const minimumPitch = 8;
const order = (a: Member, b: Member) =>
  (b.share ?? -1) - (a.share ?? -1) ||
  a.name.localeCompare(b.name, "de") ||
  a.id.localeCompare(b.id);

/** A group uses its exact symbol/name blocks first, then a separate heading
 * and a loose deterministic grid. Neither the heading nor any star uses a
 * name's reserved box. Returning undefined means that width is impossible. */
function pack(
  group: Group,
  width: number,
  shown: ReadonlySet<string>,
  symbols: ReadonlySet<string>,
  radius: number,
  measure: Measure,
  pitch: number,
): GroupPlan | undefined {
  const points = new Map<string, Point>();
  const stars = group.items
    .filter((i) => !shown.has(i.member.id) && !symbols.has(i.member.id))
    .map((i) => i.member.id);
  let x = padding,
    y = padding,
    rowHeight = 0,
    textBottom = 0;
  for (const item of group.items) {
    const named = shown.has(item.member.id);
    if (!named && !symbols.has(item.member.id)) continue;
    const markWidth = named ? item.width : radius * 2 + 2 * padding;
    const markHeight = named ? item.height : radius * 2 + 2 * padding;
    if (markWidth + 2 * padding > width) return;
    if (x + markWidth + padding > width) {
      x = padding;
      y += rowHeight;
      rowHeight = 0;
    }
    points.set(item.member.id, { x: x + markWidth / 2, y: y + radius + 2 });
    x += markWidth;
    rowHeight = Math.max(rowHeight, markHeight);
    if (named)
      textBottom = Math.max(textBottom, y + item.height - 2 * padding + 2);
  }
  y += rowHeight;
  let heading: GroupPlan["heading"];
  if (stars.length) {
    const text = `${stars.length} ${group.sort}`;
    if (measure.row({ text }) + 2 * padding > width) return;
    heading = { text, at: { x: width / 2, y: y + 9 } };
    textBottom = y + 16;
    y += 18;
    const columns = Math.max(1, Math.floor((width - 2 * padding - 2) / pitch));
    const rows = Math.ceil(stars.length / columns);
    for (let i = 0; i < stars.length; i++) {
      const row = Math.floor(i / columns),
        count = Math.min(columns, stars.length - row * columns);
      // A centered last row uses the otherwise free space.
      const col = i % columns;
      points.set(stars[i], {
        x: width / 2 + (col - (count - 1) / 2) * pitch + (row % 2 ? 1 : -1),
        y: y + pitch / 2 + row * pitch,
      });
    }
    y += rows * pitch;
  }
  return { width, height: y + padding, textBottom, points, heading, stars };
}

/** Choose the row breaks and proportions of the available width jointly.
 * Groups can share a row; the smallest total height wins. Width fractions
 * are candidate partitions, not fixed allocations by institution type. */
function side(
  groups: readonly Group[],
  width: number,
  shown: ReadonlySet<string>,
  symbols: ReadonlySet<string>,
  radius: number,
  measure: Measure,
  pitch: number,
  bottomMargin = 0,
): Plan | undefined {
  const units = 12;
  const variants = groups.map((g) =>
    Array.from({ length: units + 1 }, (_, u) =>
      u
        ? pack(g, (width * u) / units, shown, symbols, radius, measure, pitch)
        : undefined,
    ),
  );
  const best: (Plan | undefined)[] = Array(groups.length + 1);
  best[groups.length] = { height: 0, rows: [] };
  for (let first = groups.length - 1; first >= 0; first--) {
    const tryRow = (
      next: number,
      left: number,
      row: GroupPlan[],
      height: number,
    ) => {
      if (!left) {
        const rest = best[next];
        if (!rest) return;
        // The Board reserves a hint below the last label/caption, but can
        // still show the little stars there. Include the real text boundary,
        // not an arbitrary subtraction from every group.
        const rowHeight =
          next === groups.length
            ? Math.max(height, ...row.map((g) => g.textBottom + bottomMargin))
            : height;
        const total = rowHeight + rest.height;
        if (!best[first] || total < best[first]!.height - 1e-8)
          best[first] = { height: total, rows: [row, ...rest.rows] };
        return;
      }
      if (next >= groups.length || row.length >= 4) return;
      for (let u = left; u >= 1; u--) {
        const plan = variants[next][u];
        if (plan)
          tryRow(
            next + 1,
            left - u,
            [...row, plan],
            Math.max(height, plan.height),
          );
      }
    };
    tryRow(first, units, [], 0);
  }
  return best[0];
}

export function arrange(
  members: readonly CloudMember[],
  screen: Screen,
  measure: Measure,
  focusId?: string,
): Arrangement {
  return arrangeOnBoard(members, screen, measure, focusId, false);
}

function arrangeOnBoard(
  members: readonly CloudMember[],
  screen: Screen,
  measure: Measure,
  focusId: string | undefined,
  reservedHint: boolean,
): Arrangement {
  const pictureHeight = screen.height - screen.foot;
  const hint = reservedHint ? 0 : hintHeight;
  const width = screen.width - 2 * padding,
    height = pictureHeight - (reservedHint ? hintHeight : 0);
  const radius = halfSymbol(false, screen.narrow),
    // Reserve the actual selected name on either side of the selection's
    // ring. A short name need not pay for an unneeded second line.
    focus = halfSymbol(true, screen.narrow),
    // The chosen name is reserved below its ring in the integrated mobile
    // opening. Above it only the ring and the identical text gap need room.
    topFocus = focus + (focusId === undefined ? 28 : 7),
    bottomFocus =
      focus + (focusId === undefined ? 28 : measure.block(focusId).height + 7);
  if (new Set(members.map((m) => m.id)).size !== members.length)
    throw new Error("Doppelte Institution in Sternwolken");
  const all = members.map((member) => {
    const rows =
      member.rows ?? (member.share === null ? [] : [{ text: "100,00 %" }]);
    const block = measure.block(member.id, rows);
    return {
      member,
      width: Math.max(radius * 2, block.width) + 2 * padding,
      height: radius * 2 + 3 + block.height + 2 * padding,
    };
  });
  const grouped = new Map<string, Item[]>();
  for (const item of all) {
    const key = `${item.member.owner}/${item.member.sort}`;
    const list = grouped.get(key) ?? [];
    list.push(item);
    grouped.set(key, list);
  }
  const groups = [...grouped.values()]
    .map((items) => ({
      above: items[0].member.owner,
      sort: items[0].member.sort,
      items: items.sort((a, b) => order(a.member, b.member)),
    }))
    .sort(
      (a, b) =>
        Number(b.above) - Number(a.above) ||
        a.items.length - b.items.length ||
        a.sort.localeCompare(b.sort, "de"),
    );
  const upper = groups.filter((g) => g.above),
    lower = groups.filter((g) => !g.above);
  const shown = new Set(members.map((m) => m.id));
  const symbols = new Set<string>();
  const leaders = new Set(
    groups.flatMap(({ items }) => [
      ...leadingMembers(
        items.map(({ member }) => ({
          id: member.id,
          quotes:
            member.quotes ??
            (member.share === null ? [] : [{ basis: "", share: member.share }]),
        })),
      ),
    ]),
  );
  const starCount = (plan: Plan) =>
    plan.rows.flat().reduce((n, group) => n + group.stars.length, 0);
  const attempt = () => {
    const up = side(
        upper,
        width,
        shown,
        symbols,
        radius,
        measure,
        minimumPitch,
      ),
      down = side(
        lower,
        width,
        shown,
        symbols,
        radius,
        measure,
        minimumPitch,
        focusId !== undefined && shown.size < members.length ? hint : 0,
      );
    if (!up || !down) return;
    if (up.height + down.height + topFocus + bottomFocus <= height)
      return { up, down };
  };
  let planned = attempt();
  if (!planned) {
    // Measured group footprints compete for room. Prefer retaining full
    // groups in ascending size and keep exceptional symbol slots in the rest.
    shown.clear();
    planned = attempt();
    if (!planned)
      throw new Error("Sternwolken passen nicht in den verfügbaren Raum");
    const smallest = [...groups].sort(
      (a, b) =>
        a.items.length - b.items.length || a.sort.localeCompare(b.sort, "de"),
    );
    const name = (items: readonly Item[]) => {
      const ids = items
        .map(({ member }) => member.id)
        .filter((id) => !shown.has(id));
      for (const id of ids) shown.add(id);
      const full = attempt();
      if (full) planned = full;
      else for (const id of ids) shown.delete(id);
    };
    for (const { items } of smallest.filter((g) => g.items.length <= 3))
      name(items);
    for (const id of leaders) {
      if (shown.has(id)) continue;
      symbols.add(id);
      const withSymbol = attempt();
      if (withSymbol) planned = withSymbol;
      else symbols.delete(id);
    }
    for (const { items } of smallest.filter((g) => g.items.length > 3))
      name(items);
    for (const id of symbols)
      name(all.filter(({ member }) => member.id === id));
  }
  const { up, down } = planned;
  const spare = height - topFocus - bottomFocus - up.height - down.height;
  const upperStars = Math.sqrt(starCount(up));
  const lowerStars = Math.sqrt(starCount(down));
  const extra =
    upperStars + lowerStars
      ? (spare * upperStars) / (upperStars + lowerStars)
      : up.height + down.height
        ? (spare * up.height) / (up.height + down.height)
        : spare / 2;
  // Keep the side with fewer stars eligible for its own detail slots. A
  // radial fan shares spare room with a measured row of neighboring text.
  const lowerHeights = lower
    .flatMap(({ items }) => items)
    .filter(({ member }) => !shown.has(member.id))
    .map(({ height }) => height)
    .sort((a, b) => a - b);
  const localRoom =
    screen.narrow && upperStars && lowerStars
      ? Math.min(
          spare / 2,
          2 * lowerHeights[Math.floor(lowerHeights.length / 2)],
        )
      : 0;
  let top = topFocus + up.height + Math.min(extra, spare - localRoom);
  if (
    screen.narrow &&
    focusId !== undefined &&
    shown.size < members.length &&
    !down.height &&
    spare >= hint
  )
    top -= hint;
  const at = new Map<string, Point>();
  const clouds: Arrangement["clouds"][number][] = [];
  const put = (plan: Plan, y0: number, above: boolean) => {
    let y = y0;
    for (const row of plan.rows) {
      let x = -width / 2;
      for (const group of row) {
        for (const [id, p] of group.points)
          at.set(id, { x: p.x + x, y: p.y + y });
        if (group.heading) {
          const g = groups.find((g) =>
            g.items.some((i) => i.member.id === group.stars[0]),
          )!;
          clouds.push({
            sort: g.sort,
            above,
            members: group.stars,
            heading: {
              text: group.heading.text,
              at: { x: group.heading.at.x + x, y: group.heading.at.y + y },
            },
          });
        }
        x += group.width;
      }
      y += Math.max(...row.map((g) => g.height));
    }
  };
  put(up, -topFocus - up.height, true);
  put(down, bottomFocus, false);
  const fixed: Rect[] = [];
  const fixedPoints: Point[] = [];
  // The place giver keeps room around a tappable point while promising a
  // full neighbor name. Its clearance is larger than the painted star.
  const reach = wayPointRoom - padding;
  const boxOf = (item: Item, point: Point): Rect => ({
    left: point.x - item.width / 2 + padding - reach,
    right: point.x + item.width / 2 - padding + reach,
    top: point.y - radius - reach,
    bottom: point.y + item.height - radius - 2 * padding + reach,
  });
  for (const item of all) {
    const id = item.member.id;
    if (!shown.has(id) && !symbols.has(id)) continue;
    const point = at.get(id)!;
    fixedPoints.push(point);
    fixed.push(
      shown.has(id) ? boxOf(item, point) : square(point, radius + reach),
    );
  }
  const captionBox = (text: string, point: Point) => {
    const half = measure.row({ text }) / 2 + 2;
    return {
      left: point.x - half,
      right: point.x + half,
      top: point.y - 7,
      bottom: point.y + 7,
    };
  };
  const captions = clouds.map(({ heading }) =>
    captionBox(heading.text, heading.at),
  );
  for (const above of [true, false]) {
    const sideClouds = clouds
      .filter((cloud) => cloud.above === above)
      .sort((a, b) => sorts.indexOf(a.sort) - sorts.indexOf(b.sort));
    const depth = above ? top : height - top;
    const blocked = [...fixed, ...captions];
    const shape =
      shapeClouds(
        sideClouds,
        screen.width,
        depth,
        above,
        blocked,
        fixedPoints.filter(({ y }) => y < 0 === above),
      ) ?? bendReserve(sideClouds, at, depth, screen.width, above, blocked);
    for (const [id, point] of shape) at.set(id, point);
  }
  // Promote individual stars into measured spare space without moving
  // previously visible full marks or changing the initial arrangement.
  if (clouds.length) {
    const starBoxes = new Map(
      all
        .filter(
          (item) => !shown.has(item.member.id) && !symbols.has(item.member.id),
        )
        .map(({ member }) => [member.id, square(at.get(member.id)!, 4)]),
    );
    // An index of painted star cores makes compound-space tests local,
    // rather than repeating a scan of a several-hundred-member cloud.
    const tile = 32;
    const slot = (n: number) => Math.floor(n / tile);
    const bins = new Map<string, string[]>();
    for (const [id, b] of starBoxes) {
      const key = `${slot((b.left + b.right) / 2)},${slot((b.top + b.bottom) / 2)}`;
      const ids = bins.get(key) ?? [];
      ids.push(id);
      bins.set(key, ids);
    }
    const clearOfStars = (box: Rect, ignore?: string) => {
      for (let y = slot(box.top - 4); y <= slot(box.bottom + 4); y++)
        for (let x = slot(box.left - 4); x <= slot(box.right + 4); x++)
          for (const id of bins.get(`${x},${y}`) ?? []) {
            const b = starBoxes.get(id);
            if (id !== ignore && b && overlaps(b, box)) return false;
          }
      return true;
    };
    const fits = (box: Rect, above: boolean, ignore?: string) =>
      box.left >= -screen.width / 2 + 2 &&
      box.right <= screen.width / 2 - 2 &&
      box.top >= (above ? -top + 2 : bottomFocus) &&
      box.bottom <= (above ? -topFocus : height - top - hint - 2) &&
      clearOfStars(box, ignore) &&
      !captions.some((caption) => overlaps(box, caption));
    // Fill an individual name slot wherever there is room for the measured
    // symbol, name and figures. This does not require the entire group to fit.
    for (const item of all
      .filter((i) => !shown.has(i.member.id) && !symbols.has(i.member.id))
      .sort((a, b) => order(a.member, b.member))) {
      const id = item.member.id;
      const origin = at.get(id)!;
      // Walk outwards from the point into truly free space. The maximum is
      // inherited from the size of the symbol/name block, not a layout quota.
      // A point converted on the edge of a group remains in that angular fan.
      const angle = Math.atan2(origin.x, Math.abs(origin.y));
      const max = screen.narrow
        ? Math.min(width / 3, Math.max(48, item.height + item.width / 2))
        : Math.max(110, item.width + item.height);
      let best: Point | undefined;
      for (let distance = 0; distance <= max && !best; distance += 12) {
        const count = distance ? Math.ceil(distance / 8) * 4 : 1;
        for (let j = 0; j < count; j++) {
          const theta = (2 * Math.PI * j) / count;
          const p = {
            x: origin.x + distance * Math.cos(theta),
            y: origin.y + distance * Math.sin(theta),
          };
          if (Math.abs(Math.atan2(p.x, Math.abs(p.y)) - angle) > 0.4) continue;
          const box = boxOf(item, p);
          if (
            !fits(box, item.member.owner, id) ||
            fixed.some((b) => overlaps(b, box))
          )
            continue;
          best = p;
          break;
        }
      }
      if (!best) continue;
      at.set(id, best);
      shown.add(id);
      starBoxes.delete(id);
      fixed.push(boxOf(item, best));
    }
    for (let i = clouds.length - 1; i >= 0; i--) {
      const cloud = clouds[i];
      const members = cloud.members.filter((id) => !shown.has(id));
      if (!members.length) clouds.splice(i, 1);
      else
        clouds[i] = {
          ...cloud,
          members,
          heading: {
            ...cloud.heading,
            text: `${members.length} ${cloud.sort}`,
          },
        };
    }
  }
  // The opening camera may use spare room on the other side of a cloud.
  // Keep the established 12px institution-center rim without changing any
  // relative member/heading position or the measured reveal thresholds.
  // Also keep the actual reserved name blocks and captions inside their
  // existing Board space (including the real dense-hint strip).
  if (clouds.length && at.size) {
    const epsilon = 0.000001;
    const minY = Math.min(...[...at.values()].map((p) => p.y));
    const rimLow = 12 - minY + epsilon;
    // The hint covers the bottom of the canvas. Leave the actual bodies of
    // both stars and symbols above it while retaining every relative anchor.
    const rimHigh = Math.min(
      ...[...at].map(
        ([id, p]) =>
          height -
          hint -
          p.y -
          (shown.has(id) || symbols.has(id)
            ? symbolBodyRadius(2 * radius)
            : 7) -
          epsilon,
      ),
    );
    if (top < rimLow || top > rimHigh) {
      let low = rimLow,
        high = rimHigh;
      for (const { heading } of clouds) {
        // Board.inside keeps two actual pixels at the top.
        low = Math.max(low, 9 - heading.at.y);
        high = Math.min(high, height - hint - 7 - heading.at.y);
      }
      for (const item of all) {
        if (!shown.has(item.member.id)) continue;
        const p = at.get(item.member.id)!;
        const blockHeight = item.height - radius * 2 - 3 - 2 * padding;
        low = Math.max(low, radius - p.y);
        high = Math.min(high, height - hint - p.y - radius - 3 - blockHeight);
      }
      // Never squeeze/reshuffle an arrangement or sacrifice a name merely
      // to move the opening. Use only a demonstrably free interval.
      if (low <= high) top = Math.max(low, Math.min(high, top));
      else if (top > rimHigh && !reservedHint) {
        // Both rims are occupied. Pack this opening once more on the actually
        // usable board instead of clipping the lower institutions with the hint.
        try {
          return arrangeOnBoard(members, screen, measure, focusId, true);
        } catch (reason) {
          if (
            !(reason instanceof Error) ||
            reason.message !==
              "Sternwolken passen nicht in den verfügbaren Raum"
          )
            throw reason;
        }
      }
    }
  }
  const visibleCaptions: (Rect | undefined)[] = clouds.map(({ heading }) =>
    captionBox(heading.text, heading.at),
  );
  const leadersAt = new Set<Point>();
  for (let i = 0; i < clouds.length; i++) {
    const cloud = clouds[i];
    const { heading } = cloud;
    const half = measure.row({ text: heading.text }) / 2 + 2;
    const board = {
      left: -screen.width / 2 + 2,
      right: screen.width / 2 - 2,
      top: cloud.above ? 2 - top : bottomFocus,
      bottom: cloud.above ? -topFocus : height - top - hint - 2,
    };
    const ownStars = cloud.members.map((id) => at.get(id)!);
    const otherStars = clouds.flatMap((other) =>
      other === cloud ? [] : other.members.map((id) => at.get(id)!),
    );
    const focusHalf = Math.max(
      focus + 5,
      focusId ? measure.block(focusId).width / 2 : focus + 24,
    );
    const reserved = [
      ...fixed,
      ...visibleCaptions.filter(
        (box, index): box is Rect => index !== i && box !== undefined,
      ),
      {
        left: -focusHalf,
        right: focusHalf,
        top: -topFocus,
        bottom: bottomFocus,
      },
    ];
    const here = (space: Rect, guide = false, clearCores = false) =>
      cloudCaption(
        ownStars,
        otherStars,
        reserved,
        half,
        space,
        heading.at,
        guide,
        clearCores,
      );
    // Edge sectors may have their nearest room beside the focus. If all
    // nearby free positions would be ambiguous, point back to an own star.
    const wider = {
      ...board,
      top: cloud.above ? board.top : -topFocus,
      bottom: cloud.above
        ? Math.min(bottomFocus, height - top - hint - 2)
        : board.bottom,
    };
    const nearby = here(board) ?? here(wider);
    let point = nearby ?? here(wider, true);
    if (!point) {
      const withSlot = here(wider, true, true);
      const shifted =
        withSlot &&
        clearCaption(
          captionBox(heading.text, withSlot),
          clouds,
          at,
          {
            left: -screen.width / 2 + 12,
            right: screen.width / 2 - 12,
            top: 12 - top,
            bottom: height - top - 12,
          },
          reserved,
          leadersAt,
        );
      if (shifted) {
        for (const [id, p] of shifted) at.set(id, p);
        point = withSlot;
      }
    }
    const leader =
      point && !nearby
        ? cloud.members
            .map((id) => at.get(id)!)
            .reduce((a, b) =>
              Math.hypot(point.x - a.x, point.y - a.y) <
              Math.hypot(point.x - b.x, point.y - b.y)
                ? a
                : b,
            )
        : undefined;
    if (leader) leadersAt.add(leader);
    visibleCaptions[i] = point && captionBox(heading.text, point);
    clouds[i] = {
      ...cloud,
      heading: point
        ? { ...heading, at: point, ...(leader && { leader }) }
        : { ...heading, hidden: true },
    };
  }
  // Keep the accepted cloud geometry. A star with room at its own anchor can
  // already show a whole symbol, even if its measured name and rows did not
  // fit as a block. Labels themselves still go through placeTexts.
  if (clouds.length) {
    const body = symbolBodyRadius(2 * radius);
    const room = {
      left: -screen.width / 2 + textScreenMargin,
      right: screen.width / 2 - textScreenMargin,
      top: textScreenMargin - top,
      bottom: height - top - hint - textScreenMargin,
    };
    const focusHalf = Math.max(
      focus,
      focusId ? measure.block(focusId).width / 2 : 0,
    );
    const focusRoom = {
      left: -focusHalf,
      right: focusHalf,
      top: -topFocus,
      bottom: bottomFocus,
    };
    const occupied = [
      ...fixed,
      ...visibleCaptions.filter((box) => box !== undefined),
      focusRoom,
    ];
    const full = [...shown, ...symbols].map((id) => at.get(id)!);
    const stars = [...at].filter(([id]) => !shown.has(id) && !symbols.has(id));
    stars.sort(([a], [b]) => Number(leaders.has(b)) - Number(leaders.has(a)));
    for (const [id, point] of stars) {
      const box = square(point, body);
      if (
        leadersAt.has(point) ||
        box.left < room.left ||
        box.right > room.right ||
        box.top < room.top ||
        box.bottom > room.bottom ||
        occupied.some((other) => overlaps(other, box)) ||
        full.some((other) => gap(point, other) < 2 * radius + 2) ||
        stars.some(
          ([other, at]) => other !== id && overlaps(box, square(at, 4)),
        )
      )
        continue;
      symbols.add(id);
      full.push(point);
      occupied.push(box);
    }
    for (let i = clouds.length - 1; i >= 0; i--) {
      const cloud = clouds[i];
      const members = cloud.members.filter((id) => !symbols.has(id));
      if (members.length === cloud.members.length) continue;
      if (!members.length) clouds.splice(i, 1);
      else
        clouds[i] = {
          ...cloud,
          members,
          anchors: cloud.members,
          heading: {
            ...cloud.heading,
            text: `${members.length} ${cloud.sort}`,
          },
        };
    }
  }
  const opens = new Map<string, OpeningDetail>();
  for (const a of all) {
    const id = a.member.id;
    if (shown.has(id)) {
      opens.set(id, { sign: 1, name: 1 });
      continue;
    }
    const p = at.get(id)!;
    let sign = 1,
      name = 1;
    for (const b of all) {
      if (a === b) continue;
      const q = at.get(b.member.id)!;
      const dx = Math.abs(p.x - q.x),
        dy = Math.abs(p.y - q.y);
      sign = Math.max(
        sign,
        Math.min((radius + b.width / 2 + 4) / dx, (radius + b.height + 4) / dy),
      );
      name = Math.max(
        name,
        Math.min(
          (a.width + b.width) / 2 / dx,
          Math.max(a.height, b.height) / dy,
        ),
      );
    }
    // A neighbor-only estimate can be 1 even when a caption, the focus or
    // the screen edge leaves no opening slot. It is still a growing star.
    if (sign === 1 && !symbols.has(id)) sign = cloudFullAt;
    opens.set(id, {
      sign: symbols.has(id) ? 1 : sign,
      name: Math.max(symbols.has(id) ? 1.05 : sign * 1.05, name),
      ...(leaders.has(id) && !symbols.has(id) && { leader: true }),
    });
  }
  return {
    at,
    middle: { x: 0, y: pictureHeight / 2 - top },
    clouds,
    opens: new Map([...at.keys()].map((id) => [id, opens.get(id)!])),
  };
}
