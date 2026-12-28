// Wegwerfcode für den Entwurf zu #143: diesen Ordner und den Import in
// ../../build.ts löschen.
import { build } from "esbuild";
import { writeFile } from "node:fs/promises";

const { outputFiles } = await build({
  entryPoints: ["src/entwurf/seite.ts", "src/entwurf/seite.css"],
  outdir: "dist",
  outbase: "src",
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
await writeFile(
  "dist/entwurf-erkunden.html",
  `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>Entwurf: Karte erkunden · Beteiligungsatlas</title><link rel="icon" href="data:,">
<style>${content(".css")}</style></head>
<body><div id="root"></div><script>${content(".js")}</script></body></html>`,
);
