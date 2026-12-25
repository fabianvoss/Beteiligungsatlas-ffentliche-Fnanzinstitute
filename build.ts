import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { regionalOverview } from "./src/model.ts"; // Validate the data before bundling.

if (!regionalOverview) throw Error("Der aktuelle Länderabgleich fehlt.");

const { outputFiles } = await build({
  entryPoints: ["src/app.tsx", "src/style.css"],
  outdir: "dist",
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
const fontLicense = await readFile(
  "node_modules/@fontsource-variable/ibm-plex-sans/LICENSE",
  "utf8",
);
await mkdir("dist", { recursive: true });
await writeFile(
  "dist/index.html",
  `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Beteiligungsatlas öffentlicher Finanzinstitute</title><link rel="icon" href="data:,">
<style>/* ${fontLicense} */${content(".css")}</style></head>
<body><div id="root"></div><script>${content(".js")}</script></body></html>`,
);

// Entwurf zu #119: eigene Seite neben dem Atlas, nirgends verlinkt.
await import("./src/entwurf/build.ts");
