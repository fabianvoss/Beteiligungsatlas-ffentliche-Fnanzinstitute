import { build } from "esbuild";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { gap, type Point } from "../src/point.ts";
import { legacyAssociationRules } from "./association-way-risks.ts";

export type ReleaseZoom = {
  k: number;
  points: (Point & { id: string; name: string })[];
};

/** A genuine enlarging pinch, not a pure pan, and another actual drawn star moves. */
export function actuallyEnlarged(
  before: ReleaseZoom,
  after: ReleaseZoom,
  anchor: string,
) {
  if (!(after.k > before.k * 1.05)) return false;
  const previous = new Map(before.points.map((p) => [p.id, p]));
  return after.points.some((p) => {
    const old = previous.get(p.id);
    return p.name !== anchor && !!old && gap(p, old) > 5;
  });
}

const apps = new Map<boolean, Promise<string>>();
/** The production app with a test-only paint observer, as in way-native.spec. */
export function releaseNativeUrl(legacy = false) {
  const cached = apps.get(legacy);
  if (cached) return cached;
  const app = (async () => {
    const dir = await mkdtemp(join(tmpdir(), "atlas-release-native-"));
    const { outputFiles } = await build({
      entryPoints: ["tests/release-native-entry.ts", "src/style.css"],
      outdir: dir,
      bundle: true,
      write: false,
      minify: true,
      format: "iife",
      target: "es2022",
      loader: { ".woff2": "dataurl" },
      define: { "process.env.NODE_ENV": '"production"' },
      plugins: legacy ? [legacyAssociationRules] : [],
    });
    const text = (suffix: string) =>
      outputFiles.find((f) => f.path.endsWith(suffix))!.text;
    const file = join(dir, "index.html");
    await writeFile(
      file,
      `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Beteiligungsgalaxie — Öffentliche Finanzinstitute und ihre Verbindungen</title><link rel="icon" href="data:,"><style>${text(".css")}</style></head><body><div id="root"></div><script>${text(".js")}</script></body></html>`,
    );
    return pathToFileURL(file).href;
  })();
  apps.set(legacy, app);
  return app;
}
