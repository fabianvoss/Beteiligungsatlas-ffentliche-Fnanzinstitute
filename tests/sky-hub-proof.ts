/** A missing top-ranked sky name is never justified by rank or label budget alone. */
type Hit = { institution?: string } | { line: unknown } | null | undefined;
type Mark = { symbol: boolean; diameter?: number };
type Rank = {
  id: string;
  degree: number;
  marks: Mark[];
  hit: Hit;
  rounded: Hit;
  paintedNameHit?: Hit;
};
type Slot = {
  room: { side: number };
  edge: boolean;
  hubs: readonly { id: string }[];
  labels: readonly { id: string; degree: number; painted: boolean }[];
};
type Home = {
  id: string;
  degree: number;
  zoom: number;
  active: boolean;
  morph: number;
  visible: boolean;
  label?: unknown;
  marks: Mark[];
  hit: Hit;
  rounded: Hit;
  slots: readonly Slot[];
  leaders: readonly Rank[];
  rgba: readonly number[];
};
const exact = (hit: Hit, id: string) =>
  !!hit && "institution" in hit && hit.institution === id;
const diameter = (marks: readonly Mark[]) =>
  Math.max(
    0,
    ...marks
      .filter((m) => !m.symbol && Number.isFinite(m.diameter))
      .map((m) => m.diameter!),
  );

export function qualifiedSkyHub(
  home: Home,
  ranks: readonly { id: string; degree: number }[],
  near: readonly string[],
  publicPixel: readonly number[],
  sameOpening: boolean,
) {
  const rank = ranks.find((r) => r.id === home.id);
  if (
    !sameOpening ||
    !rank ||
    rank.degree !== home.degree ||
    home.zoom !== 1 ||
    home.active ||
    home.morph !== 0 ||
    !home.visible ||
    home.label ||
    !exact(home.hit, home.id) ||
    !exact(home.rounded, home.id) ||
    !(home.rgba[3] > 0) ||
    !(publicPixel[3] > 0) ||
    !near.includes(home.id)
  )
    return false;
  if (
    home.leaders.length !== ranks.length ||
    !home.leaders.every(
      (r, i) =>
        r.id === ranks[i].id &&
        r.degree === ranks[i].degree &&
        exact(r.hit, r.id) &&
        (exact(r.rounded, r.id) || exact(r.paintedNameHit, r.id)) &&
        diameter(r.marks) > 0 &&
        (i === 0 ||
          diameter(home.leaders[i - 1].marks) + 1e-6 >= diameter(r.marks)),
    )
  )
    return false;
  const own = home.leaders.find((r) => r.id === home.id)!;
  if (
    diameter(home.marks) <= 0 ||
    diameter(home.marks) !== diameter(own.marks) ||
    home.slots.length !== 8 ||
    new Set(home.slots.map((s) => s.room.side)).size !== 8 ||
    home.slots.some((s) => s.room.side < 0 || s.room.side > 7)
  )
    return false;
  return home.slots.every(
    (s) =>
      s.edge ||
      s.hubs.some((h) => h.id !== home.id) ||
      s.labels.some(
        (l) =>
          l.painted &&
          (l.degree > home.degree ||
            (l.degree === home.degree && l.id < home.id)),
      ),
  );
}

/** Same alpha class in the production star paint (degree <=1 is dimmed).
 * The historical degree>=6 isolated comparison is always preferred.
 */
export function isolatedSkyComparison<
  T extends { degree: number; apart: number; x: number; y: number },
>(
  stars: readonly T[],
  largestDegree: number,
  width: number,
  height: number,
  allowFallback: boolean,
) {
  const eligible = stars
    .filter(
      (s) =>
        s.degree > 1 &&
        s.degree * 2 <= largestDegree &&
        s.x > 14 &&
        s.x < width - 14 &&
        s.y > 22 &&
        s.y < height - 22 &&
        s.apart > 28,
    )
    .sort((a, b) => b.degree - a.degree);
  const old = eligible.find((s) => s.degree >= 6);
  const chosen = old ?? (allowFallback ? eligible[0] : undefined);
  // The production star radius saturates, so even a much higher degree need
  // not yield 1.4 times the *area* of another large hub. Choose a comparable
  // fixture before inspecting the painted pixels. This is only test selection,
  // never a computed substitute for actual brightness.
  const radius = (degree: number) => Math.min(14, 3 + 1.3 * Math.sqrt(degree));
  const enoughContrast = (s: T) =>
    (radius(largestDegree) / radius(s.degree)) ** 2 >= 1.4;
  const comparable = eligible.find((s) => s.degree >= 6 && enoughContrast(s));
  return {
    old,
    chosen,
    contrast:
      comparable ?? (allowFallback ? eligible.find(enoughContrast) : undefined),
  };
}
