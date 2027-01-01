import { build } from "esbuild";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
let app: Promise<string> | undefined;
/** The production app with a test-only paint observer, as in way-native.spec. */
export function holdingsNativeUrl() {
  return (app ??= (async () => {
    const dir = await mkdtemp(join(tmpdir(), "atlas-release-native-"));
    const { outputFiles } = await build({
      entryPoints: ["tests/holdings-native-entry.ts", "src/style.css"],
      outdir: dir,
      bundle: true,
      write: false,
      minify: true,
      format: "iife",
      target: "es2022",
      loader: { ".woff2": "dataurl" },
      define: { "process.env.NODE_ENV": '"production"' },
    });
    const text = (suffix: string) =>
      outputFiles.find((f) => f.path.endsWith(suffix))!.text;
    const file = join(dir, "index.html");
    await writeFile(
      file,
      `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Beteiligungsgalaxie — Öffentliche Finanzinstitute und ihre Verbindungen</title><link rel="icon" href="data:,"><style>${text(".css")}</style></head><body><div id="root"></div><script>${text(".js")}</script></body></html>`,
    );
    return pathToFileURL(file).href;
  })());
}
