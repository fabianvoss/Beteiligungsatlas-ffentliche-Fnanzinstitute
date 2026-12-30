import { build } from "esbuild";
import { test, expect } from "@playwright/test";
import { createHash } from "node:crypto";
import { atlas } from "../src/model.ts";
import type {} from "./kulmbach-harness.tsx";
import type {} from "./kulmbach-probe.ts";
const bundle = build({
  entryPoints: ["tests/kulmbach-probe.ts", "src/style.css"],
  bundle: true,
  write: false,
  outdir: "unused",
  loader: { ".woff2": "dataurl" },
  define: { "process.env.NODE_ENV": '"production"' },
});
test("Actual desktop Kulmbach ordinary selected-name constraint and near recovery", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setContent("<!doctype html><div id=root></div>");
  for (const { path, text } of (await bundle).outputFiles)
    await (path.endsWith(".css")
      ? page.addStyleTag({ content: text })
      : page.addScriptTag({ content: text }));
  const graphDigest = createHash("sha256")
    .update(
      JSON.stringify(atlas.graph, (_, v) =>
        typeof v === "bigint" ? v + "n" : v,
      ),
    )
    .digest("hex");
  const result = await page.evaluate(async (digest) => {
    const map = await window.openMap({
      width: 1264,
      height: 418,
      graphDigest: digest,
    });
    const id = "zv-sparkasse-kulmbach-kronach";
    const flaws = map.nets([id], "assets");
    const opening = window.kulmbachSnapshot!(),
      geometry = window.kulmbachCandidates!();
    const near = [];
    let prior = 1;
    for (const ratio of [1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.8, 2]) {
      const gesture = map.kulmbachMove(ratio / prior),
        snapshot = window.kulmbachSnapshot!();
      near.push({ ratio, gesture, snapshot });
      prior = ratio;
    }
    return { flaws, opening, geometry, near };
  }, graphDigest);
  console.log(
    "ATLAS_KULMBACH_OPENING " +
      JSON.stringify({
        project: test.info().project.name,
        graphDigest,
        flaws: result.flaws,
        opening: result.opening,
        geometry: result.geometry,
      }),
  );
  for (const n of result.near)
    console.log(
      "ATLAS_KULMBACH_NEAR " +
        JSON.stringify({
          ratio: n.ratio,
          gesture: n.gesture,
          snapshot: {
            focus: n.snapshot.focus,
            active: n.snapshot.active,
            cloud: n.snapshot.cloud,
            way: n.snapshot.way,
            screen: n.snapshot.screen,
            zoom: n.snapshot.zoom,
            selected: n.snapshot.selected,
            selectedFull: n.snapshot.selectedFull,
            own: n.snapshot.own,
            sceneIds: n.snapshot.sceneIds,
            current: n.snapshot.current,
            rows: n.snapshot.rows.map(
              ({ id, text, item, kind, raw, rounded, painted }) => ({
                id,
                text,
                item,
                kind,
                raw,
                rounded,
                painted,
              }),
            ),
            missingStrokes: n.snapshot.missingStrokes,
            hiddenOwn: n.snapshot.hiddenOwn,
          },
        }),
    );
  const o = result.opening;
  const ordered = (x: string[]) => JSON.stringify([...x].sort());
  expect(result.flaws).toEqual([
    "Zweckverband Sparkasse Kulmbach-Kronach-Ludwigsstadt mit Märkten Thurnau, Wirsberg und Marktschorgast, assets: ohne eigenen Namen",
  ]);
  expect(o.focus).toBe("zv-sparkasse-kulmbach-kronach");
  expect(o.active && !o.cloud && !o.way && !o.selected).toBe(true);
  expect(o.originalRim).toBe(true);
  expect(o.centers.every((c) => c.raw && c.rounded)).toBe(true);
  expect(o.rows.every((r) => r.raw && r.rounded && r.painted)).toBe(true);
  expect(ordered(o.own)).toBe(ordered(o.sceneIds));
  expect(o.current.every((l) => l.raw && l.rounded)).toBe(true);
  expect(o.missingStrokes).toEqual([]);
  expect(o.hiddenOwn).toEqual([]);
  expect(result.geometry.free).toEqual([]);
  expect(result.geometry.nameOnly).toEqual([]);
  const recovered = result.near.find(
    (n) =>
      n.snapshot.selectedFull &&
      result.geometry.affected.every((a) =>
        n.snapshot.rows.some(
          (r) =>
            r.id === a.id &&
            r.text === a.text &&
            r.raw &&
            r.rounded &&
            r.painted,
        ),
      ),
  );
  expect(
    recovered,
    "actual full selected name plus all directly affected original rows in same real near snapshot",
  ).toBeTruthy();
  const through = result.near.filter((n) => n.ratio <= (recovered?.ratio ?? 0));
  expect(
    through.every(
      (n) =>
        n.snapshot.active &&
        !n.snapshot.cloud &&
        !n.snapshot.way &&
        ordered(n.snapshot.own) === ordered(o.own) &&
        ordered(n.snapshot.sceneIds) === ordered(o.own) &&
        n.snapshot.current.every((l) => l.raw),
    ),
  ).toBe(true);
});
