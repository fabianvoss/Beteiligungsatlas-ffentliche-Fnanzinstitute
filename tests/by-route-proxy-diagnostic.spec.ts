// Temporary actual BY risk proof: original candidate graph, five explicit frozen route identities.
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import { atlas } from "../src/model.ts";
const fixtures = [
  {
    focus: "sparkasse-saarbruecken",
    source: "sparkasse-saarbruecken",
    target: "union-krankenversicherung",
    steps: [
      {
        id: "sparkasse-saarbruecken-vbg",
        from: "sparkasse-saarbruecken",
        to: "vbg",
      },
      {
        id: "vbg-vkb",
        from: "vbg",
        to: "vkb",
      },
      {
        id: "vkb-consal",
        from: "vkb",
        to: "consal",
      },
      {
        id: "consal-union-krankenversicherung",
        from: "consal",
        to: "union-krankenversicherung",
      },
      {
        id: "sparkasse-saarbruecken-svsaar",
        from: "sparkasse-saarbruecken",
        to: "svsaar",
      },
      {
        id: "svsaar-vkb",
        from: "svsaar",
        to: "vkb",
      },
      {
        id: "consal-bayerische-beamtenkrankenkasse",
        from: "consal",
        to: "bayerische-beamtenkrankenkasse",
      },
      {
        id: "bayerische-beamtenkrankenkasse-union-krankenversicherung",
        from: "bayerische-beamtenkrankenkasse",
        to: "union-krankenversicherung",
      },
      {
        id: "vkb-bayern-versicherung-leben",
        from: "vkb",
        to: "bayern-versicherung-leben",
      },
      {
        id: "bayern-versicherung-leben-bsoe",
        from: "bayern-versicherung-leben",
        to: "bsoe",
      },
      {
        id: "bsoe-sv-holding-dresden",
        from: "bsoe",
        to: "sv-holding-dresden",
      },
      {
        id: "sv-holding-dresden-sv-sachsen-allgemeine",
        from: "sv-holding-dresden",
        to: "sv-sachsen-allgemeine",
      },
      {
        id: "sv-sachsen-allgemeine-consal",
        from: "sv-sachsen-allgemeine",
        to: "consal",
      },
    ],
    members: [
      "bayerische-beamtenkrankenkasse",
      "bayern-versicherung-leben",
      "bsoe",
      "consal",
      "sparkasse-saarbruecken",
      "sv-holding-dresden",
      "sv-sachsen-allgemeine",
      "svsaar",
      "union-krankenversicherung",
      "vbg",
      "vkb",
    ],
  },
  {
    focus: "zv-sparkasse-saarbruecken",
    source: "zv-sparkasse-saarbruecken",
    target: "union-krankenversicherung",
    steps: [
      {
        id: "zv-sparkasse-saarbruecken-sparkasse-saarbruecken",
        from: "zv-sparkasse-saarbruecken",
        to: "sparkasse-saarbruecken",
      },
      {
        id: "sparkasse-saarbruecken-vbg",
        from: "sparkasse-saarbruecken",
        to: "vbg",
      },
      {
        id: "vbg-vkb",
        from: "vbg",
        to: "vkb",
      },
      {
        id: "vkb-consal",
        from: "vkb",
        to: "consal",
      },
      {
        id: "consal-union-krankenversicherung",
        from: "consal",
        to: "union-krankenversicherung",
      },
      {
        id: "sparkasse-saarbruecken-svsaar",
        from: "sparkasse-saarbruecken",
        to: "svsaar",
      },
      {
        id: "svsaar-vkb",
        from: "svsaar",
        to: "vkb",
      },
      {
        id: "consal-bayerische-beamtenkrankenkasse",
        from: "consal",
        to: "bayerische-beamtenkrankenkasse",
      },
      {
        id: "bayerische-beamtenkrankenkasse-union-krankenversicherung",
        from: "bayerische-beamtenkrankenkasse",
        to: "union-krankenversicherung",
      },
      {
        id: "vkb-bayern-versicherung-leben",
        from: "vkb",
        to: "bayern-versicherung-leben",
      },
      {
        id: "bayern-versicherung-leben-bsoe",
        from: "bayern-versicherung-leben",
        to: "bsoe",
      },
      {
        id: "bsoe-sv-holding-dresden",
        from: "bsoe",
        to: "sv-holding-dresden",
      },
      {
        id: "sv-holding-dresden-sv-sachsen-allgemeine",
        from: "sv-holding-dresden",
        to: "sv-sachsen-allgemeine",
      },
      {
        id: "sv-sachsen-allgemeine-consal",
        from: "sv-sachsen-allgemeine",
        to: "consal",
      },
    ],
    members: [
      "bayerische-beamtenkrankenkasse",
      "bayern-versicherung-leben",
      "bsoe",
      "consal",
      "sparkasse-saarbruecken",
      "sv-holding-dresden",
      "sv-sachsen-allgemeine",
      "svsaar",
      "union-krankenversicherung",
      "vbg",
      "vkb",
      "zv-sparkasse-saarbruecken",
    ],
  },
  {
    focus: "kreissparkasse-saarlouis",
    source: "kreissparkasse-saarlouis",
    target: "union-krankenversicherung",
    steps: [
      {
        id: "kreissparkasse-saarlouis-vbg",
        from: "kreissparkasse-saarlouis",
        to: "vbg",
      },
      {
        id: "vbg-vkb",
        from: "vbg",
        to: "vkb",
      },
      {
        id: "vkb-consal",
        from: "vkb",
        to: "consal",
      },
      {
        id: "consal-union-krankenversicherung",
        from: "consal",
        to: "union-krankenversicherung",
      },
      {
        id: "kreissparkasse-saarlouis-svsaar",
        from: "kreissparkasse-saarlouis",
        to: "svsaar",
      },
      {
        id: "svsaar-vkb",
        from: "svsaar",
        to: "vkb",
      },
      {
        id: "consal-bayerische-beamtenkrankenkasse",
        from: "consal",
        to: "bayerische-beamtenkrankenkasse",
      },
      {
        id: "bayerische-beamtenkrankenkasse-union-krankenversicherung",
        from: "bayerische-beamtenkrankenkasse",
        to: "union-krankenversicherung",
      },
      {
        id: "vkb-bayern-versicherung-leben",
        from: "vkb",
        to: "bayern-versicherung-leben",
      },
      {
        id: "bayern-versicherung-leben-bsoe",
        from: "bayern-versicherung-leben",
        to: "bsoe",
      },
      {
        id: "bsoe-sv-holding-dresden",
        from: "bsoe",
        to: "sv-holding-dresden",
      },
      {
        id: "sv-holding-dresden-sv-sachsen-allgemeine",
        from: "sv-holding-dresden",
        to: "sv-sachsen-allgemeine",
      },
      {
        id: "sv-sachsen-allgemeine-consal",
        from: "sv-sachsen-allgemeine",
        to: "consal",
      },
    ],
    members: [
      "bayerische-beamtenkrankenkasse",
      "bayern-versicherung-leben",
      "bsoe",
      "consal",
      "kreissparkasse-saarlouis",
      "sv-holding-dresden",
      "sv-sachsen-allgemeine",
      "svsaar",
      "union-krankenversicherung",
      "vbg",
      "vkb",
    ],
  },
  {
    focus: "landkreis-saarlouis",
    source: "landkreis-saarlouis",
    target: "union-krankenversicherung",
    steps: [
      {
        id: "landkreis-saarlouis-kreissparkasse-saarlouis",
        from: "landkreis-saarlouis",
        to: "kreissparkasse-saarlouis",
      },
      {
        id: "kreissparkasse-saarlouis-vbg",
        from: "kreissparkasse-saarlouis",
        to: "vbg",
      },
      {
        id: "vbg-vkb",
        from: "vbg",
        to: "vkb",
      },
      {
        id: "vkb-consal",
        from: "vkb",
        to: "consal",
      },
      {
        id: "consal-union-krankenversicherung",
        from: "consal",
        to: "union-krankenversicherung",
      },
      {
        id: "kreissparkasse-saarlouis-svsaar",
        from: "kreissparkasse-saarlouis",
        to: "svsaar",
      },
      {
        id: "svsaar-vkb",
        from: "svsaar",
        to: "vkb",
      },
      {
        id: "consal-bayerische-beamtenkrankenkasse",
        from: "consal",
        to: "bayerische-beamtenkrankenkasse",
      },
      {
        id: "bayerische-beamtenkrankenkasse-union-krankenversicherung",
        from: "bayerische-beamtenkrankenkasse",
        to: "union-krankenversicherung",
      },
      {
        id: "vkb-bayern-versicherung-leben",
        from: "vkb",
        to: "bayern-versicherung-leben",
      },
      {
        id: "bayern-versicherung-leben-bsoe",
        from: "bayern-versicherung-leben",
        to: "bsoe",
      },
      {
        id: "bsoe-sv-holding-dresden",
        from: "bsoe",
        to: "sv-holding-dresden",
      },
      {
        id: "sv-holding-dresden-sv-sachsen-allgemeine",
        from: "sv-holding-dresden",
        to: "sv-sachsen-allgemeine",
      },
      {
        id: "sv-sachsen-allgemeine-consal",
        from: "sv-sachsen-allgemeine",
        to: "consal",
      },
    ],
    members: [
      "bayerische-beamtenkrankenkasse",
      "bayern-versicherung-leben",
      "bsoe",
      "consal",
      "kreissparkasse-saarlouis",
      "landkreis-saarlouis",
      "sv-holding-dresden",
      "sv-sachsen-allgemeine",
      "svsaar",
      "union-krankenversicherung",
      "vbg",
      "vkb",
    ],
  },
  {
    focus: "landkreis-saarlouis",
    source: "landkreis-saarlouis",
    target: "union-reiseversicherung",
    steps: [
      {
        id: "landkreis-saarlouis-kreissparkasse-saarlouis",
        from: "landkreis-saarlouis",
        to: "kreissparkasse-saarlouis",
      },
      {
        id: "kreissparkasse-saarlouis-vbg",
        from: "kreissparkasse-saarlouis",
        to: "vbg",
      },
      {
        id: "vbg-vkb",
        from: "vbg",
        to: "vkb",
      },
      {
        id: "vkb-consal",
        from: "vkb",
        to: "consal",
      },
      {
        id: "consal-union-reiseversicherung",
        from: "consal",
        to: "union-reiseversicherung",
      },
      {
        id: "kreissparkasse-saarlouis-svsaar",
        from: "kreissparkasse-saarlouis",
        to: "svsaar",
      },
      {
        id: "svsaar-vkb",
        from: "svsaar",
        to: "vkb",
      },
      {
        id: "vkb-bayern-versicherung-leben",
        from: "vkb",
        to: "bayern-versicherung-leben",
      },
      {
        id: "bayern-versicherung-leben-bsoe",
        from: "bayern-versicherung-leben",
        to: "bsoe",
      },
      {
        id: "bsoe-sv-holding-dresden",
        from: "bsoe",
        to: "sv-holding-dresden",
      },
      {
        id: "sv-holding-dresden-sv-sachsen-allgemeine",
        from: "sv-holding-dresden",
        to: "sv-sachsen-allgemeine",
      },
      {
        id: "sv-sachsen-allgemeine-consal",
        from: "sv-sachsen-allgemeine",
        to: "consal",
      },
    ],
    members: [
      "bayern-versicherung-leben",
      "bsoe",
      "consal",
      "kreissparkasse-saarlouis",
      "landkreis-saarlouis",
      "sv-holding-dresden",
      "sv-sachsen-allgemeine",
      "svsaar",
      "union-reiseversicherung",
      "vbg",
      "vkb",
    ],
  },
];
const graphDigest = createHash("sha256")
  .update(
    JSON.stringify(atlas.graph, (_, v) =>
      typeof v === "bigint" ? v + "n" : v,
    ),
  )
  .digest("hex");
if (
  graphDigest !==
  "f81f527ca53ccb0827173174b667d0fcfc77d9c53e61691760cec94fb68e10dd"
)
  throw Error("Wrong BY stock");
const bundle = build({
  entryPoints: ["tests/all-nets.tsx", "src/style.css"],
  bundle: true,
  write: false,
  outdir: "unused",
  loader: { ".woff2": "dataurl" },
  define: { "process.env.NODE_ENV": ' "production" '.trim() },
});
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setContent("<!doctype html><div id=root></div>");
  for (const { path, text } of (await bundle).outputFiles)
    await (path.endsWith(".css")
      ? page.addStyleTag({ content: text })
      : page.addScriptTag({ content: text }));
});
for (const r of fixtures)
  test(
    "Actual BY route: " + r.focus + " → " + r.target,
    async ({ page }, info) => {
      expect(info.project.name).toBe("Mobil");
      const actual = atlas
        .assetsNet(r.focus, [])
        .stakes.filter((s) => s.source === r.source && s.target === r.target);
      expect(actual).toHaveLength(1);
      expect(
        actual[0].steps.map(({ id, from, to }) => ({ id, from, to })),
      ).toEqual(r.steps);
      expect(
        [...new Set(actual[0].steps.flatMap((s) => [s.from, s.to]))].sort(),
      ).toEqual(r.members);
      const got = await page.evaluate(
        async ({ r }) => {
          const map = await window.openMap({ width: 393, height: 538 });
          return map.ways(
            [r.focus],
            "assets",
            { foot: 103, sentence: 34 },
            { source: r.source, target: r.target, expectedSteps: r.steps },
            true,
          );
        },
        { r },
      );
      await info.attach("Actual named route audit", {
        body: JSON.stringify(got),
        contentType: "application/json",
      });
      expect(got.count).toBe(1);
      expect(got.audits).toHaveLength(1);
      expect(
        got.audits[0].before.opening.expected.members.map((m) => m.id).sort(),
      ).toEqual(r.members);
      expect(
        got.audits[0].before.opening.expected.lines.map((l) => l.id),
      ).toEqual(r.steps.map((s) => "step " + s.from + " " + s.to));
      expect(got.found).toEqual([]);
    },
  );
