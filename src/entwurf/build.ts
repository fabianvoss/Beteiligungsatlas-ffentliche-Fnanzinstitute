// Wegwerfcode für den Entwurf zu #94: diesen Ordner und den Import in ../../build.ts löschen.
import { build } from "esbuild";
import { writeFile } from "node:fs/promises";

const { outputFiles } = await build({
  entryPoints: [
    "src/entwurf/kontrolle.tsx",
    "src/style.css",
    "src/entwurf/kontrolle.css",
  ],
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
const files = (suffix: string) =>
  outputFiles
    .filter((f) => f.path.endsWith(suffix))
    .sort(
      (a, b) =>
        Number(a.path.includes("entwurf")) - Number(b.path.includes("entwurf")),
    )
    .map((f) => f.text)
    .join("\n");
await writeFile(
  "dist/entwurf-kontrolle.html",
  `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Entwurf: Kontrolle und Vermögen · Beteiligungsatlas</title><link rel="icon" href="data:,">
<style>${files(".css")}</style></head>
<body><div id="root"></div><script>${files(".js")}</script></body></html>`,
);
