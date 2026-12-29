// Wer im Code der Karte wen lädt (ADR-0012). Es zählt, was zur Laufzeit übrig
// bleibt: Reine Typen lässt esbuild weg.
import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";

const { metafile } = await build({
  entryPoints: ["src/picture.ts"],
  bundle: true,
  write: false,
  metafile: true,
  packages: "external",
});
/** For each file those that it loads itself. */
const loads = new Map(
  Object.entries(metafile.inputs).map(([file, { imports }]) => [
    file,
    imports.filter(({ external }) => !external).map(({ path }) => path),
  ]),
);

/** The ways from a file to one that is on the way already. */
function circles(file: string, way: string[] = [], done = new Set<string>()) {
  const start = way.indexOf(file);
  if (start >= 0) return [[...way.slice(start), file].join(" → ")];
  if (done.has(file)) return [];
  const found: string[] = loads
    .get(file)!
    .flatMap((next) => circles(next, [...way, file], done));
  done.add(file);
  return found;
}
/** All that comes along with a file. */
function all(file: string, found = new Set<string>()) {
  if (found.has(file)) return found;
  found.add(file);
  for (const next of loads.get(file)!) all(next, found);
  return found;
}

test("Unter den Modulen der Karte gibt es keinen Kreis", () => {
  assert.deepEqual(circles("src/picture.ts"), []);
});

for (const file of ["src/texts.ts", "src/paint.ts", "src/touch.ts"])
  test(`${file} kommt ohne den Datenbestand aus`, () => {
    const data = [...all(file)].filter((path) => path.startsWith("data/"));
    assert.deepEqual(data, []);
  });

test("Der Datenbestand fällt auf, wo er geladen wird", () => {
  assert.ok([...all("src/picture.ts")].some((p) => p.startsWith("data/")));
});
