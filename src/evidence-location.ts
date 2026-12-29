/** `pdf` zählt die Seiten der Datei, `printed` kann auch die aufgedruckte Zahl meinen. */
export type Cited = { kind: "pdf" | "printed"; from: number; to: number };

export function citedPage(location: string): Cited | null {
  const match = (prefix: string) =>
    location.match(
      new RegExp(prefix + String.raw`\s*(\d+)(?:\s*[–-]\s*(\d+))?`),
    );
  const pdf = match(String.raw`PDF[- ](?:S\.|Seite)`);
  const found =
    pdf ?? match(String.raw`(?<![\p{L}])(?:S\.|Seite|Berichtsseite|Folie)`);
  return found
    ? {
        kind: pdf ? "pdf" : "printed",
        from: Number(found[1]),
        to: Number(found[2] ?? found[1]),
      }
    : null;
}

/** Use a file page only where the reference explicitly identifies one. A source URL's own fragment is already an explicit link. */
export function evidenceHref(url: string, location: string): string {
  const cited = citedPage(location);
  return cited?.kind === "pdf"
    ? url.split("#")[0] + "#page=" + cited.from
    : url;
}
