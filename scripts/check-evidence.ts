/**
 * Belegabgleich: steht jeder wörtliche Auszug auf der genannten Seite?
 * Läuft von Hand, nicht in der CI, weil er von fremden Servern abhängt.
 *
 *   pnpm belege [--kurz] [--neu] [Datendatei …]
 */
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, relative, resolve, sep } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs, promisify } from "node:util";
import {
  columns,
  htmlText,
  isParaphrase,
  matcher,
  type Page,
  type Result,
} from "./evidence-match.ts";

const root = resolve(import.meta.dirname, "..");
const cache = resolve(
  process.env.BELEG_CACHE ??
    join(homedir(), ".cache", "beteiligungsatlas-belege"),
);
const perHost = 2;
const run = promisify(execFile);

type Source = { id: string; url: string };
type Evidence = { source: string; location: string; extract: string };
type Item = Evidence & { file: string; path: string };
type Text = { pages: Page[]; paged: boolean } | { unreadable: string };

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { kurz: { type: "boolean" }, neu: { type: "boolean" } },
});

function fail(message: string): never {
  console.error(message);
  process.exit(2);
}

if (cache === root || cache.startsWith(root + sep))
  fail("BELEG_CACHE darf nicht im Repository liegen: " + cache);
await run("pdftotext", ["-v"]).catch(() =>
  fail(
    "pdftotext fehlt. Es gehört zu Poppler: „apt-get install poppler-utils“ (Linux) oder „brew install poppler“ (macOS).",
  ),
);

async function dataFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  return entries
    .filter((e) => e.isFile() && e.name.endsWith(".json"))
    .map((e) => join(e.parentPath, e.name))
    .sort();
}

function walk(
  value: unknown,
  path: string,
  visit: (o: any, p: string) => void,
) {
  if (Array.isArray(value))
    value.forEach((v, i) => walk(v, `${path}[${v?.id ?? i}]`, visit));
  else if (value && typeof value === "object") {
    visit(value, path);
    for (const [key, v] of Object.entries(value))
      walk(v, path ? `${path}.${key}` : key, visit);
  }
}

// Quellen dürfen in einer anderen Datei stehen als die Belege, die sie nennen.
const all = await dataFiles(join(root, "data"));
const selected = positionals.length ? positionals.map((p) => resolve(p)) : all;
const sources = new Map<string, Source>();
const items: Item[] = [];
for (const file of new Set([...all, ...selected])) {
  const data = JSON.parse(
    await readFile(file, "utf8").catch(() => fail("Nicht lesbar: " + file)),
  );
  walk(data, "", (o, path) => {
    if (typeof o.id === "string" && typeof o.url === "string")
      sources.set(o.id, o);
    if (selected.includes(file) && typeof o.extract === "string")
      items.push({ ...o, file: relative(root, file), path });
  });
}

/** Je Server laufen nur wenige Abrufe, mit kurzer Pause dazwischen. */
const queues = new Map<string, { active: number; waiting: (() => void)[] }>();
async function limited<T>(host: string, task: () => Promise<T>): Promise<T> {
  const queue = queues.get(host) ?? { active: 0, waiting: [] };
  queues.set(host, queue);
  if (queue.active >= perHost)
    await new Promise<void>((next) => queue.waiting.push(next));
  else queue.active++;
  try {
    return await task();
  } finally {
    await sleep(500);
    const next = queue.waiting.shift();
    if (next) next();
    else queue.active--;
  }
}

/**
 * Lädt mit offenem Namen, ohne Cookies und ohne zweiten Versuch nach einer
 * Absage: Eine Sperre bleibt eine nicht lesbare Quelle.
 */
type Loaded = { body: Buffer; type: string } | { unreadable: string };
const isPdf = (body: Buffer) => body.subarray(0, 1024).includes("%PDF-");

/** Zwei Quellen mit derselben Adresse teilen sich einen Abruf. */
const downloads = new Map<string, Promise<Loaded>>();
function download(url: string): Promise<Loaded> {
  const loading = downloads.get(url) ?? fetchOnce(url);
  downloads.set(url, loading);
  return loading;
}

async function fetchOnce(url: string): Promise<Loaded> {
  const name = join(cache, createHash("sha256").update(url).digest("hex"));
  if (!values.neu) {
    try {
      const type = await readFile(name + ".type", "utf8");
      return { body: await readFile(name), type };
    } catch {
      // Noch nicht zwischengespeichert.
    }
  }
  return limited(new URL(url).host, async () => {
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": "belegabgleich/1.0" },
        signal: AbortSignal.timeout(120_000),
      });
      if (!response.ok) {
        await response.body?.cancel();
        return { unreadable: "HTTP " + response.status };
      }
      const body = Buffer.from(await response.arrayBuffer());
      const type = response.headers.get("content-type") ?? "";
      // Eine Ersatzseite anstelle des PDF beim nächsten Lauf erneut holen.
      if (!/\.pdf$/i.test(new URL(url).pathname) || isPdf(body)) {
        await writeFile(name + ".part", body);
        await rename(name + ".part", name);
        await writeFile(name + ".type", type);
      }
      return { body, type };
    } catch (error) {
      const { message, cause } = error as Error & { cause?: Error };
      return {
        unreadable: "Abruf fehlgeschlagen: " + (cause ?? { message }).message,
      };
    }
  });
}

function decode(body: Buffer, type: string): string {
  const charset =
    type.match(/charset=["']?([\w-]+)/i)?.[1] ??
    body
      .subarray(0, 4096)
      .toString("latin1")
      .match(/charset=["']?([\w-]+)/i)?.[1];
  try {
    return new TextDecoder(charset ?? "utf-8").decode(body);
  } catch {
    return new TextDecoder().decode(body);
  }
}

async function pdfPages(url: string): Promise<Page[]> {
  const file = join(cache, createHash("sha256").update(url).digest("hex"));
  const variants = await Promise.all(
    [[], ["-layout"], ["-raw"]].map(async (mode) => {
      const { stdout } = await run(
        "pdftotext",
        [...mode, "-enc", "UTF-8", file, "-"],
        { maxBuffer: 1 << 28 },
      );
      // Auf jede Seite folgt ein Seitenvorschub.
      return stdout.split("\f").slice(0, -1);
    }),
  );
  return variants[0].map((_, i) => {
    const page = variants.map((pages) => pages[i] ?? "");
    return [...page, columns(page[1])];
  });
}

async function read(url: string): Promise<Text> {
  const address = url.split("#")[0];
  const loaded = await download(address);
  if ("unreadable" in loaded) return loaded;
  const { body, type } = loaded;
  if (isPdf(body)) {
    try {
      return { pages: await pdfPages(address), paged: true };
    } catch {
      return { unreadable: "PDF lässt sich nicht in Text wandeln" };
    }
  }
  if (/\.pdf$/i.test(new URL(address).pathname))
    return { unreadable: "statt der PDF-Datei kommt etwas anderes" };
  if (!/html|^text\//i.test(type))
    return { unreadable: "weder PDF noch HTML: " + type };
  const text = htmlText(decode(body, type));
  return text.replace(/\s/g, "").length < 200
    ? { unreadable: "Seite ohne Text, vermutlich erst per Skript geladen" }
    : { pages: [[text]], paged: false };
}

await mkdir(cache, { recursive: true });
const used = [...new Set(items.map((i) => i.source))];
const matchers = new Map<string, (i: Item) => Result>();
await Promise.all(
  used.map(async (id) => {
    const source = sources.get(id);
    const text: Text = source
      ? await read(source.url)
      : { unreadable: "Quellenkennung unbekannt" };
    if ("unreadable" in text) {
      matchers.set(id, () => ({
        status: "nicht lesbar",
        note: text.unreadable,
      }));
    } else {
      const match = matcher(text.pages, text.paged);
      matchers.set(id, (i) => match(i.extract, i.location));
    }
  }),
);

const counts: Record<string, number> = {};
let current = "";
for (const item of items) {
  const result: Result = isParaphrase(item.extract)
    ? {
        status: "nicht lesbar",
        note: "als Wiedergabe gekennzeichnet, kein wörtlicher Auszug",
      }
    : matchers.get(item.source)!(item);
  counts[result.status] = (counts[result.status] ?? 0) + 1;
  if (values.kurz && result.status === "bestätigt") continue;
  if (current !== item.file) console.log(`\n${(current = item.file)}`);
  const page =
    result.status === "andere Seite" ? " " + result.pages!.join(", ") : "";
  console.log(
    `${result.status}${page}${result.note ? ` (${result.note})` : ""} · ${item.source} · ${item.location} · ${item.path}`,
  );
  if (result.status !== "bestätigt")
    console.log(
      `    ${item.extract}\n    ${sources.get(item.source)?.url ?? ""}`,
    );
}

console.log(
  `\n${items.length} Belege aus ${used.length} Quellen: ` +
    ["bestätigt", "andere Seite", "nicht gefunden", "nicht lesbar"]
      .map((status) => `${counts[status] ?? 0} ${status}`)
      .join(", "),
);
process.exitCode = counts["andere Seite"] || counts["nicht gefunden"] ? 1 : 0;
