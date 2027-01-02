// Compares the map of the working tree with that of an older state. See
// docs/kartenvergleich.md.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { availableParallelism, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { chromium } from "@playwright/test";
import { build, type BuildOptions } from "esbuild";
import type {} from "./page.ts";
import type { Change } from "./names.ts";
import { units, type Unit } from "./scenarios.ts";

/** Of all scenarios, only those are played that have all words in their name. */
const { values: options, positionals: words } = parseArgs({
  allowPositionals: true,
  options: {
    all: { type: "boolean", default: false },
    base: { type: "string" },
    /** Names may differ and are counted. All else has to stay as it is. */
    namen: { type: "boolean", default: false },
    /** Another checkout to take the data from, for both states. */
    daten: { type: "string" },
  },
});
const started = performance.now();
const git = (...args: string[]) =>
  execFileSync("git", args, { encoding: "utf8" }).trim();
const root = git("rev-parse", "--show-toplevel");
process.chdir(root);
const base = git(
  "rev-parse",
  options.base ?? git("merge-base", "HEAD", "origin/main"),
);

/** Which files are read is told in `model.ts`, so it comes with the data. */
const stock = options.daten ? resolve(options.daten) : root;

/** Only the sources of the base: data and scenarios are those of the tree. */
const older = await mkdtemp(join(tmpdir(), "same-picture-"));
const bundle = async (options: BuildOptions) => {
  const { outputFiles } = await build({
    bundle: true,
    write: false,
    outdir: "unused",
    jsx: "automatic",
    loader: { ".woff2": "dataurl" },
    define: { "process.env.NODE_ENV": '"production"' },
    nodePaths: [join(root, "node_modules")],
    ...options,
  });
  return outputFiles![0].text;
};
const side = (name: string, sources: string) =>
  bundle({
    entryPoints: ["tests/same-picture/side.ts"],
    globalName: name,
    plugins: [
      {
        name: "stand",
        setup(builder) {
          builder.onResolve({ filter: /^\.\.?\// }, ({ path, resolveDir }) => {
            const wanted = resolve(resolveDir, path);
            if (
              wanted === join(root, "src/seat-anchor.ts") &&
              !existsSync(join(sources, "src/seat-anchor.ts"))
            )
              return { path: wanted, namespace: "without-seat-anchor" };
            for (const [from, to] of [
              ...(options.daten
                ? [root, sources].map((of) => [
                    join(of, "src/model.ts"),
                    join(stock, "src/model.ts"),
                  ])
                : []),
              [join(stock, "src/"), join(sources, "src/")],
              [join(root, "src/"), join(sources, "src/")],
              [join(sources, "data/"), join(stock, "data/")],
            ])
              if (wanted.startsWith(from))
                return { path: wanted.replace(from, to) };
          });
          builder.onLoad(
            { filter: /.*/, namespace: "without-seat-anchor" },
            () => ({
              contents: "",
            }),
          );
        },
      },
    ],
  });
const scripts = await (async () => {
  try {
    const packed = execFileSync("git", ["archive", base, "src"], {
      maxBuffer: 2 ** 28,
    });
    execFileSync("tar", ["-x", "-C", older], { input: packed });
    return await Promise.all([
      side("base", older),
      side("branch", root),
      bundle({ entryPoints: ["tests/same-picture/page.ts"] }),
    ]);
  } finally {
    await rm(older, { recursive: true });
  }
})();
const style = await bundle({ entryPoints: ["src/style.css"] });

/** Cloud sessions bring one along, which Playwright doesn't look for. */
const installed = "/opt/pw-browsers/chromium";
const channel = process.env.CHROME_CHANNEL;
const browser = await chromium.launch({
  channel,
  executablePath:
    process.env.CHROMIUM_PATH ??
    (!channel && existsSync(installed) ? installed : undefined),
});
const open = async () => {
  const page = await browser.newPage();
  await page.addStyleTag({ content: style });
  for (const content of scripts) await page.addScriptTag({ content });
  await page.evaluate(() => window.prepare());
  return page;
};
const nameOf = ({ scenario, setting, view, part }: Unit) =>
  [
    scenario,
    `${setting.width}×${setting.height}`,
    `${setting.count} Institutionen`,
    ...(view === "direct" ? [] : [view]),
    ...(setting.pace ? [`${setting.pace} ms je Bild`] : []),
    `Teil ${part.from}/${part.every}`,
  ].join(", ");

const first = await open();
const count = await first.evaluate(
  () => window.branch.atlas.graph.institutions.length,
);
const waiting = units(options.all, count).filter((unit) =>
  words.every((word) => nameOf(unit).includes(word)),
);
const total = waiting.length;
if (!total) throw Error(`Kein Ablauf heißt so: ${words.join(" ")}`);
let [done, steps, pictures, wrong, named] = [0, 0, 0, 0, 0];
const changes: (Change & { of: string })[] = [];
/** One core is left for the browser itself, and for whoever works beside it. */
const pages = Math.max(1, Math.min(total, availableParallelism() - 1));
await Promise.all(
  [...Array(pages).keys()].map(async (i) => {
    const page = i ? await open() : first;
    for (let unit; (unit = waiting.shift());) {
      const outcome = await page
        .evaluate((unit) => window.compare(...unit), [
          unit,
          options.namen,
        ] as const)
        .catch((cause) => {
          throw Error(`${nameOf(unit)} bricht ab`, { cause });
        });
      if (!outcome.pictures) throw Error(`${nameOf(unit)} zeigt kein Bild`);
      steps += outcome.steps;
      pictures += outcome.pictures;
      named += outcome.names;
      changes.push(
        ...outcome.changes.map((change) => ({ ...change, of: nameOf(unit) })),
      );
      const { found, held } = outcome;
      if (held)
        console.log(
          `${nameOf(unit)}: ab „${held}“ (Schritt ${outcome.steps}) nicht vergleichbar, der Finger liegt auf einem Namen, den nur ein Stand hat`,
        );
      done++;
      // Playing all takes minutes, so tell how far it has got.
      if (options.all && !found)
        console.log(`✓ ${done}/${total} ${nameOf(unit)}`);
      if (!found) continue;
      wrong++;
      console.log(`\n✗ ${nameOf(unit)}`);
      console.log(
        `  nach „${found.step}“ (Schritt ${outcome.steps}), ${found.entry}`,
      );
      for (const line of found.first) console.log("    " + line);
    }
  }),
);
await browser.close();
if (options.namen) {
  const grouped = (by: (change: (typeof changes)[number]) => string) => {
    const groups = new Map<string, typeof changes>();
    for (const change of changes) {
      const list = groups.get(by(change));
      if (list) list.push(change);
      else groups.set(by(change), [change]);
    }
    return groups.values();
  };
  const tell = (list: typeof changes) =>
    ["neu", "versetzt", "weg"]
      .map((what) => `${list.filter((c) => c.what === what).length} ${what}`)
      .join(", ");
  for (const list of grouped(({ of }) => of))
    console.log(`${list[0].of}: ${tell(list)}`);
  if (changes.some(({ what }) => what === "weg")) console.log("\nWeggefallen:");
  for (const list of grouped(({ what, id, as }) => what + id + as)) {
    const [{ what, name, as, step, of }] = list;
    if (what !== "weg") continue;
    console.log(
      `  ${name} (${as}), ${list.length}-mal, zuerst nach „${step}“ in ${of}`,
    );
  }
  console.log(`\nNamen: ${named} je Stand, ${tell(changes)}.`);
}
const seconds = Math.round((performance.now() - started) / 1000);
console.log(
  `\n${wrong ? `${wrong} von ${total} Abläufen weichen ab` : `${options.namen ? "Lage, Linien und Kamera" : "Bild"} gleich in ${total} Abläufen`}` +
    ` gegenüber ${base.slice(0, 7)}: ${steps} Schritte, ${pictures} Bilder je Stand, ${seconds} s.`,
);
process.exitCode = wrong ? 1 : 0;
