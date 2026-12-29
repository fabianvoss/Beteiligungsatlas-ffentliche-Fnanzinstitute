import { atlas, hyphenated } from "../../../src/model.ts";
import { stepLines } from "../../../src/surroundings.ts";
import { Lettering } from "../../../src/lettering.ts";
import { halfSymbol } from "../../../src/sizes.ts";
import { figureWidth } from "../../../src/lines.ts";
import { layoutWay } from "../../../src/way-layout.ts";
import { repairWay } from "../../../src/way-repair.ts";
import { plexWidth } from "../../../tests/plex-widths.ts";
const lines = stepLines(
  atlas.assetsNet("svb", []).stakes.find((s) => s.target === "bgg-bayern")!
    .steps,
);
const ids = [...new Set(lines.flatMap((l) => [l.source, l.target]))],
  screen = { width: 393, height: 538, foot: 103, narrow: true },
  area = { width: 393, height: 415, down: true };
for (const f of [0.988, 0.994, 0.997, 1, 1.003, 1.006, 1.012]) {
  const m = new Lettering(
    (id) => hyphenated(atlas.profile(id).short),
    (text, font) => plexWidth(text, font) * f,
  );
  const nodes = ids.map((id) => ({
      id,
      radius: halfSymbol(id === "svb", true),
      ...m.block(id),
    })),
    edges = lines.map((l) => ({
      from: l.source,
      to: l.target,
      figure: l.value ? figureWidth(l, m) : undefined,
    }));
  const t = performance.now(),
    b = layoutWay(nodes, edges, area),
    elapsed = performance.now() - t,
    r = performance.now(),
    a = repairWay(b, nodes, lines, "svb", screen, m);
  console.log(
    JSON.stringify({
      f,
      baseZoom: b.zoom,
      changed: b !== a,
      zoom: a.zoom,
      baseMS: elapsed,
      repairMS: performance.now() - r,
    }),
  );
}
