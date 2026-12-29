import { build } from "esbuild";
import { mkdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtemp } from "node:fs/promises";

// A separate test artifact; the distribution and remote URL are untouched.
let local: Promise<string> | undefined;
export const observedUrl = () =>
  process.env.ATLAS_URL
    ? Promise.resolve(process.env.ATLAS_URL)
    : (local ??= bundle());

async function bundle() {
  const dir = await mkdtemp(join(tmpdir(), "atlas-observed-"));
  await mkdir(dir, { recursive: true });
  const { outputFiles } = await build({
    entryPoints: ["tests/observed-app.tsx", "src/style.css"],
    outdir: dir,
    write: false,
    bundle: true,
    minify: true,
    format: "iife",
    target: "es2022",
    loader: { ".woff2": "dataurl" },
    legalComments: "inline",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const content = (suffix: string) =>
    outputFiles.find((f) => f.path.endsWith(suffix))!.text;
  const file = join(dir, "index.html");
  await writeFile(
    file,
    `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Beteiligungsatlas öffentlicher Finanzinstitute</title><link rel="icon" href="data:,">
<style>${content(".css")}</style></head>
<body><div id="root"></div><script>${content(".js")}</script></body></html>`,
  );
  return pathToFileURL(file).href;
}
