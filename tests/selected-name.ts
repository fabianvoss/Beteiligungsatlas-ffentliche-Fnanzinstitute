const focuses = new Set([
  "sparkasse-freiburg-noerdlicher-breisgau",
  "zv-sparkasse-eschenbach-neustadt-vohenstrauss",
  "zv-sparkasse-im-landkreis-neustadt-aisch-bad-windsheim",
  "zv-sparkasse-kulmbach-kronach",
]);

/** Named historical risks; the reachability rule itself is not a waiver tied to a digest. */
export const historicalSelectedName = (id: string, view: string) =>
  focuses.has(id) && view === "assets";

/** A discretionary hyphen may be visible only at the end of a wrapped line. */
export function completeMapName(lines: readonly string[], name: string) {
  const clean = (text: string) => text.replace(/[\s\u00ad]/g, "");
  const full = clean(name);
  let positions = [0];
  for (const [i, line] of lines.entries()) {
    const text = clean(line);
    const variants =
      i < lines.length - 1 && text.endsWith("-")
        ? [text, text.slice(0, -1)]
        : [text];
    positions = [
      ...new Set(
        positions.flatMap((position) =>
          variants
            .filter((part) => full.startsWith(part, position))
            .map((part) => position + part.length),
        ),
      ),
    ];
  }
  return positions.includes(full.length);
}

type SelectedNameProof = {
  space: readonly {
    id: string;
    kind: string;
    blocked: readonly { by: readonly string[] }[];
  }[];
  observations: readonly {
    members: readonly {
      id: string;
      painted: boolean;
      symbol: boolean;
      hit: boolean;
      name?: readonly string[];
    }[];
  }[];
  openingErrors: readonly string[];
};

/** A missing selected map label is acceptable only on actual measured shortage,
 * with that exact painted institution individually readable and hittable near.
 * The caller separately verifies the full, visible selected header and retains
 * every other opening check.
 */
export function qualifiedSelectedName(
  id: string,
  full: string,
  proof: SelectedNameProof,
) {
  const opening = proof.observations[0]?.members.find((p) => p.id === id);
  if (
    !opening?.painted ||
    !opening.hit ||
    opening.name ||
    proof.openingErrors.some((error) => error.endsWith(":" + id))
  )
    return false;
  const slots =
    proof.space.find((p) => p.id === id && p.kind === "name-and-quotes") ??
    proof.space.find((p) => p.id === id && p.kind === "name-only");
  if (!slots?.blocked.length || slots.blocked.some((p) => !p.by.length))
    return false;
  return proof.observations
    .slice(1)
    .some((p) =>
      p.members.some(
        (m) =>
          m.id === id &&
          m.painted &&
          m.symbol &&
          m.hit &&
          !!m.name &&
          completeMapName(m.name, full),
      ),
    );
}
