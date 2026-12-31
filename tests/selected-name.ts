const focuses = new Set([
  "bsoe",
  "mbg-sachsen",
  "sparkasse-freiburg-noerdlicher-breisgau",
  "sv-holding-stuttgart",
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
