/** A ring displays the documented parts of one whole. Percent values used for
 * labels are independent of any extra precision available for the geometry. */
export type RingOwner = {
  name: string;
  share: number | null;
  geometry?: number;
  unknown?: number;
};

type Space = {
  width: number;
  height: number;
  fits: (name: string, width: number) => boolean;
};

type Part = { name: string; share: number; weight: number } & (
  | { kind: "owner"; owner: number }
  | { kind: "other"; count: number }
  | { kind: "unknown" }
);

type Arc = Part & { start: number; sweep: number; angle: number };

const labelHeight = 44;
const gutter = 9;
const epsilon = 1e-8;

function partsOf(owners: RingOwner[], complete: boolean) {
  const known: Part[] = [];
  let total = 0;
  let unknown = 0;
  for (const [
    owner,
    { name, share, geometry, unknown: rest = 0 },
  ] of owners.entries()) {
    if (share === null) continue;
    const gross = geometry ?? share;
    const knownShare = Math.max(0, share - rest);
    const knownWeight =
      rest === 0
        ? gross
        : rest >= share - epsilon
          ? 0
          : Math.max(0, gross - rest);
    total += gross;
    unknown += gross - knownWeight;
    if (knownWeight > epsilon)
      known.push({
        kind: "owner",
        name,
        owner,
        share: knownShare,
        weight: knownWeight,
      });
  }
  if (!known.length) return;
  // Only a documented complete partition may reconcile published roundings.
  const rounding =
    complete &&
    owners.every(({ share }) => share !== null) &&
    Math.abs(100 - total) <= 0.005 * owners.length + epsilon;
  if (total - 100 > epsilon && !rounding) return;
  const missing = rounding ? 0 : Math.max(0, 100 - total);
  if (missing + unknown > epsilon)
    return {
      known,
      rest: {
        kind: "unknown" as const,
        name: "Nicht bekannt",
        share: missing + unknown,
        weight: missing + unknown,
      },
    };
  return { known, rest: undefined };
}

function arcsOf(parts: Part[]): Arc[] {
  const sorted = parts.sort((a, b) => b.weight - a.weight);
  const total = sorted.reduce((sum, part) => sum + part.weight, 0);
  let start = -90 - (sorted[0].weight / total) * 180;
  return sorted.map((part) => {
    const sweep = (part.weight / total) * 360;
    const arc = { ...part, start, sweep, angle: start + sweep / 2 };
    start += sweep;
    return arc;
  });
}

/** Space and a text-fit measurement are supplied by the caller. */
export function ownerRing(owners: RingOwner[], space: Space, complete = false) {
  const partition = partsOf(owners, complete);
  if (!partition) return;
  const { width, height, fits } = space;
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(77, cy - 3, cx - 83);
  const labelWidth = cx - radius - gutter;
  const slots = Math.floor(height / labelHeight);
  if (radius < 34 || slots < 1) return;
  const { known, rest } = partition;
  const ordered = known.sort((a, b) => b.weight - a.weight);
  const names =
    ordered.length === 1 && !rest
      ? ordered
      : ordered.filter(
          (part) => part.weight >= 2 && fits(part.name, labelWidth),
        );
  // Try the largest individual names first. Reduce the count only when the
  // arcs leave too many labels competing for the column on the same side.
  for (let count = Math.min(names.length, slots * 2); count >= 0; count--) {
    const named = names.slice(0, count);
    const hidden = ordered.filter((part) => !named.includes(part));
    const parts = [...named];
    if (hidden.length)
      parts.push({
        kind: "other",
        name: "Sonstige",
        count: hidden.length,
        share: hidden.reduce((sum, part) => sum + part.share, 0),
        weight: hidden.reduce((sum, part) => sum + part.weight, 0),
      });
    if (rest) parts.push(rest);
    const arcs = arcsOf(parts);
    const columns: [Arc[], Arc[]] = [[], []];
    for (const arc of arcs) {
      const horizontal = Math.cos((arc.angle * Math.PI) / 180);
      const side =
        Math.abs(horizontal) < epsilon
          ? columns[0].length <= columns[1].length
            ? 0
            : 1
          : horizontal < 0
            ? 0
            : 1;
      columns[side].push(arc);
    }
    if (columns.some(({ length }) => length > slots)) continue;
    const located = new Map(
      columns.flatMap((column, side) =>
        column
          .sort(
            (a, b) =>
              Math.sin((a.angle * Math.PI) / 180) -
              Math.sin((b.angle * Math.PI) / 180),
          )
          .map((arc, row) => {
            const y = (height / column.length) * (row + 0.5) - labelHeight / 2;
            return [arc, { x: side ? width - labelWidth : 0, y }] as const;
          }),
      ),
    );
    return {
      cx,
      cy,
      radius,
      labelWidth,
      labelHeight,
      pieces: arcs.map((arc) => ({ ...arc, ...located.get(arc)! })),
    };
  }
}
