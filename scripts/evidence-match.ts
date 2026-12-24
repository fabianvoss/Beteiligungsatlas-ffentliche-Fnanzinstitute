/** Vergleich wörtlicher Auszüge mit dem Text einer Quelle, ohne Netz und Dateisystem. */

/** Eine Seite in mehreren Lesarten (pdftotext ohne und mit Layout). HTML hat nur eine Seite. */
export type Page = string[];

export type Status =
  "bestätigt" | "andere Seite" | "nicht gefunden" | "nicht lesbar";

export type Result = { status: Status; pages?: number[]; note?: string };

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

/**
 * Entfernt alles, was Satz und Textausgabe verändern: Leerraum, Trennstriche,
 * Anführungszeichen, Aufzählungszeichen, Ligaturen und Großschreibung.
 */
export function normalize(text: string): string {
  return (
    text
      .normalize("NFKC")
      .toLowerCase()
      // Das „S-“ vor „Finanzgruppe“ ist oft ein Logo und fehlt im Text.
      .replace(/s(?=[\p{Pd}\s]*finanzgruppe)/gu, "")
      // Füllstriche und Führungspunkte zwischen Spalten.
      .replace(/_+|\.{2,}/g, "")
      .replace(/[\s\p{Pd}\p{Cc}\p{Cf}"'`´„“”‚‘’«»‹›•▪●◦·∙−\uE000-\uF8FF]/gu, "")
  );
}

/**
 * Ein Auszug in prüfbaren Teilen. Auslassungen und Einfügungen in eckigen
 * Klammern trennen Teile, die in dieser Folge stehen müssen. „ · “ verbindet
 * Tabellenzellen, deren Folge die Textausgabe nicht bewahrt.
 */
export function fragments(extract: string): string[][] {
  return extract
    .split(" · ")
    .map((cell) =>
      cell
        .split(/\[[^\]]*\]|\.{3}|…|→/)
        .map(normalize)
        .filter(Boolean),
    )
    .filter((cell) => cell.length);
}

/** Vom Erfasser als Abschrift oder Wiedergabe gekennzeichnet, also nicht wörtlich. */
export const isParaphrase = (extract: string) =>
  /\((Transkription|zusammengefasste Wiedergabe|datiertes Schaubild)[^)]*\)/.test(
    extract,
  );

function inOrder(text: string, parts: string[]): boolean {
  let from = 0;
  return parts.every((part) => {
    const at = text.indexOf(part, from);
    from = at + part.length;
    return at >= 0;
  });
}

/**
 * Spaltensatz: Zellen der Layout-Ausgabe, die an derselben Stelle beginnen,
 * untereinander gelesen. So folgt „Träger“ wieder sein Wert, obwohl in jeder
 * Zeile Nachbarspalten dazwischenstehen.
 */
export function columns(layout: string): string {
  const cells = new Map<number, string[]>();
  for (const line of layout.split("\n"))
    for (const cell of line.matchAll(/\S+(?: \S+)*/g)) {
      const at = [0, -1, 1, -2, 2]
        .map((d) => cell.index + d)
        .find((i) => cells.has(i));
      const column = cells.get(at ?? cell.index) ?? [];
      column.push(cell[0]);
      cells.set(at ?? cell.index, column);
    }
  return [...cells.values()].map((column) => column.join("\n")).join("\n");
}

/** Eine Schrift ohne Zeichentabelle ergibt langen Text ohne zusammenhängende Wörter. */
const garbled = (page: Page) =>
  page.every((text) => {
    const characters = text.replace(/\s/g, "").length;
    const inWords = text.match(/[\p{L}\d]{4,}/gu)?.join("").length ?? 0;
    // Steuerzeichen oder kaum zusammenhängende Wörter.
    const controls = text.match(/[\x00-\x08\x0e-\x1f]/g)?.length ?? 0;
    return (
      controls > characters * 0.05 ||
      (characters > 100 && inWords < characters * 0.2)
    );
  });

/**
 * Manche PDF zeichnen Buchstaben doppelt („Sparkkasse“). Deutscher Text hat
 * wenige Doppelbuchstaben; erst weit darüber werden sie zusammengezogen.
 */
const doubled = (text: string) =>
  (text.match(/(\p{L})\1/gu)?.length ?? 0) > text.length * 0.06;
const squeeze = (text: string) => text.replace(/(\p{L})\1+/gu, "$1");

/**
 * Die ähnlichste Stelle im Text, wenn sie höchstens `limit` Zeichen abweicht
 * (Editierabstand). Sie zeigt Lesefehler der Texterkennung ebenso wie falsch
 * abgeschriebene Auszüge, deshalb bleibt sie ein Hinweis.
 */
export function nearest(text: string, part: string, limit: number) {
  const distance = Array.from({ length: part.length + 1 }, (_, i) => i);
  const start = distance.map(() => 0);
  let best: { distance: number; from: number; to: number } | null = null;
  for (let at = 0; at < text.length; at++) {
    let [diagonal, from] = [distance[0], start[0]];
    start[0] = at + 1;
    for (let i = 1; i <= part.length; i++) {
      let value = diagonal + (part[i - 1] === text[at] ? 0 : 1);
      let origin = from;
      if (distance[i] + 1 < value)
        [value, origin] = [distance[i] + 1, start[i]];
      if (distance[i - 1] + 1 < value)
        [value, origin] = [distance[i - 1] + 1, start[i - 1]];
      [diagonal, from] = [distance[i], start[i]];
      [distance[i], start[i]] = [value, origin];
    }
    const end = distance[part.length];
    if (end <= limit && (!best || end < best.distance))
      best = { distance: end, from: start[part.length], to: at + 1 };
  }
  return best;
}

const inAll = (text: string, cells: string[][]) =>
  cells.every((parts) => inOrder(text, parts));

/** Seiten (ab 1), auf denen der Auszug beginnt; über den Seitenumbruch nur, wenn er auf keiner allein steht. */
function findPages(pages: string[][], cells: string[][]): number[] {
  const holds = (texts: string[]) =>
    cells.every((parts) => texts.some((text) => inOrder(text, parts)));

  const single = pages.flatMap((texts, i) => (holds(texts) ? [i + 1] : []));
  if (single.length) return single;
  return pages.flatMap((texts, i) => {
    const next = pages[i + 1];
    return next && holds(texts.map((text, v) => text + (next[v] ?? "")))
      ? [i + 1]
      : [];
  });
}

/**
 * Aufgedruckte Seitenzahl am Kopf oder Fuß der Seite: freistehend, auch als
 * „– 112 –“, „4 von 154“, „Seite 695“ oder „59 |“.
 */
function printedNumbers(page: Page): Set<number> {
  const numbers = new Set<number>();
  const alone =
    /(?:^|\s{2}|\|\s*|Seite )(?:[–-] )?(\d{1,4})(?: [–-]| von \d+)?(?=\s{2}|\s*\||$)/g;
  for (const text of page) {
    const lines = text.split("\n").filter((line) => line.trim());
    for (const line of [...lines.slice(0, 3), ...lines.slice(-3)])
      for (const match of line.trim().matchAll(alone))
        numbers.add(Number(match[1]));
  }
  return numbers;
}

/** Ein Vergleich für alle Auszüge derselben Quelle. `paged` ist bei HTML falsch. */
export function matcher(pages: Page[], paged: boolean) {
  const normalized = pages.map((page) => page.map(normalize));
  const squeezed = normalized.map((page) =>
    page.some(doubled) ? page.map(squeeze) : page,
  );
  // Unter 100 Zeichen trägt eine Seite höchstens eine Überschrift zu einem Bild.
  const unreadable = pages.map((page, i) =>
    paged && normalized[i].every((text) => text.length < 100)
      ? "Seite ohne Textebene"
      : garbled(page)
        ? "Textebene der Seite ist unlesbar"
        : normalized[i].some(doubled)
          ? "Textebene der Seite ist zerrissen"
          : null,
  );
  return (extract: string, location: string): Result => {
    const cells = fragments(extract);
    if (!cells.length)
      return { status: "nicht gefunden", note: "Auszug ohne Text" };
    let found = findPages(normalized, cells);
    if (!found.length)
      found = findPages(
        squeezed,
        cells.map((parts) => parts.map(squeeze)),
      );
    const cited = paged ? citedPage(location) : null;
    const within = (n: number) => !!cited && n >= cited.from && n <= cited.to;
    const hit = !cited
      ? found
      : found.filter(
          (n) =>
            within(n) ||
            // Über den Umbruch beginnt der Treffer eine Seite vor der zitierten.
            (within(n + 1) &&
              !normalized[n - 1].some((t) => inAll(t, cells))) ||
            (cited.kind === "printed" &&
              [...printedNumbers(pages[n - 1])].some(within)),
        );
    if (hit.length) return { status: "bestätigt", pages: hit };
    const blind = cited && unreadable[cited.from - 1];
    if (blind)
      return {
        status: "nicht lesbar",
        note: found.length
          ? `${blind}, Wortlaut auf S. ${found.join(", ")}`
          : blind,
      };
    if (found.length) return { status: "andere Seite", pages: found };
    if (unreadable.every(Boolean))
      return { status: "nicht lesbar", note: "Quelle ohne lesbare Textebene" };
    if (!paged && citedPage(location)?.kind === "pdf")
      return {
        status: "nicht gefunden",
        note: "Fundstelle nennt eine PDF-Seite, die Adresse liefert HTML",
      };
    const near = similar(normalized, cells, cited);
    const words = near ? [] : scattered(pages, extract);
    const note =
      near ??
      (words.length
        ? `alle Wörter einzeln auf S. ${words.slice(0, 5).join(", ")}`
        : undefined);
    return { status: "nicht gefunden", ...(note && { note }) };
  };
}

/** Hinweis auf eine fast wörtliche Stelle, für Auszüge aus einem Stück. */
function similar(
  pages: string[][],
  cells: string[][],
  cited: Cited | null,
): string | null {
  const [part] = cells[0];
  if (cells.length > 1 || cells[0].length > 1 || part.length < 25) return null;
  // Ohne ein gemeinsames Stück lohnt der zeichenweise Vergleich nicht.
  const seeds = part.match(/.{8}/g)!;
  for (const [i, texts] of pages.entries()) {
    if (cited && (i + 2 < cited.from || i > cited.to)) continue;
    for (const text of texts) {
      if (!seeds.some((seed) => text.includes(seed))) continue;
      const best = nearest(text, part, Math.ceil(part.length * 0.08));
      if (best)
        return `fast wörtlich auf S. ${i + 1}, dort „${text.slice(best.from, best.to)}“`;
    }
  }
  return null;
}

/** Seiten, die jedes Wort enthalten, nur nicht in dieser Folge: ein Hinweis, kein Beleg. */
function scattered(pages: Page[], extract: string): number[] {
  const words = extract
    .split(/\[[^\]]*\]|[\s…→·;:]+/)
    .map(normalize)
    .filter(Boolean);
  return pages.flatMap((page, i) => {
    const text = normalize(page[0]);
    return words.every((word) => text.includes(word)) ? [i + 1] : [];
  });
}

const entities: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  shy: "",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  bdquo: "„",
  ldquo: "“",
  rdquo: "”",
  lsquo: "‘",
  rsquo: "’",
  sbquo: "‚",
  laquo: "«",
  raquo: "»",
  auml: "ä",
  ouml: "ö",
  uuml: "ü",
  Auml: "Ä",
  Ouml: "Ö",
  Uuml: "Ü",
  szlig: "ß",
  sect: "§",
  euro: "€",
  bull: "•",
  middot: "·",
  eacute: "é",
};

/** Sichtbarer Text einer HTML-Seite, dazu Beschreibungen in Attributen. */
export function htmlText(html: string): string {
  // Meta-Beschreibungen und Bildbeschriftungen stehen nur in Attributen.
  const attributes = [
    ...html.matchAll(/<meta\s[^>]*?\bcontent="([^"]*)"/gi),
    ...html.matchAll(/<[^>]+?\s(?:alt|title)="([^"]+)"/gi),
  ].map((m) => m[1]);
  const body = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, " ")
    // Zeilenelemente stehen mitten im Wort, alle anderen trennen.
    .replace(/<\/?(a|abbr|b|em|i|span|strong|sub|sup|u)\b[^>]*>/gi, "")
    .replace(/<[^>]+>/g, "\n");
  return [body, ...attributes]
    .join("\n")
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (all, name: string) => {
      if (name[0] !== "#") return entities[name] ?? all;
      const code = /^#x/i.test(name)
        ? parseInt(name.slice(2), 16)
        : Number(name.slice(1));
      return code <= 0x10ffff ? String.fromCodePoint(code) : all;
    });
}
