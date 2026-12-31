const verifiedDigest =
  "0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe";
const focuses = new Set([
  "zv-sparkasse-eschenbach-neustadt-vohenstrauss",
  "zv-sparkasse-im-landkreis-neustadt-aisch-bad-windsheim",
  "zv-sparkasse-kulmbach-kronach",
]);

/** Issue #191, decision on 31 December: only these dense Vermögen nets. */
export function selectedNameCase(
  digest: string,
  id: string,
  view: string,
  { width, height }: { width: number; height: number },
) {
  return (
    digest === verifiedDigest &&
    focuses.has(id) &&
    view === "assets" &&
    ((width === 393 && height === 566) || (width === 1264 && height === 418))
  );
}

export function selectedNameIssues(
  issues: string[],
  missing: string,
  fullHeader: boolean,
  fullMapNameNear: boolean,
) {
  return fullHeader && fullMapNameNear
    ? issues.filter((issue) => issue !== missing)
    : issues;
}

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
