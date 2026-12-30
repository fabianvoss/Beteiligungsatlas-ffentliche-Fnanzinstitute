import type { Picture, Scene } from "../src/picture.ts";
import type { Frame } from "../src/frame.ts";
import type { Painter } from "../src/paint.ts";
import { rowBox, lineHeight } from "../src/lettering.ts";
import { center, type Point } from "../src/point.ts";

/**
 * #159: narrowly proved ordinary Straubing portrait exception. This is a
 * mandatory live native proof, not a string allowlist or a skipped check.
 * See docs/research/159-straubing-near-exception.md.
 */
export function straubingNearProof(
  picture: Picture,
  getScene: () => Scene,
  above: HTMLCanvasElement,
  rest: (act: () => void) => void,
  expected: string[],
) {
  const width = 393,
    height = 566;
  const id = "zv-sparkasse-niederbayern-mitte";
  const affected = [
    {
      id: "stadt-straubing",
      line: "total stadt-straubing " + id,
      text: "20,40 %",
    },
    {
      id: "bavariadirekt",
      line: "total " + id + " bavariadirekt",
      text: "offen",
    },
    { id: "oevx", line: "total " + id + " oevx", text: "offen" },
  ];
  // Immutable native reference #52724429977: all 41 original own IDs,
  // all 20 actual visible attached quote/status rows. A changed fixture
  // must establish its own proof, not silently use this exception.
  const openingOwn = [
    "total landkreis-dingolfing-landau zv-sparkasse-niederbayern-mitte",
    "total landkreis-straubing-bogen zv-sparkasse-niederbayern-mitte",
    "total stadt-straubing zv-sparkasse-niederbayern-mitte",
    "total stadt-dingolfing zv-sparkasse-niederbayern-mitte",
    "total stadt-landau-a-d-isar zv-sparkasse-niederbayern-mitte",
    "total stadt-bogen zv-sparkasse-niederbayern-mitte",
    "total zv-sparkasse-niederbayern-mitte sparkasse-niederbayern-mitte",
    "total zv-sparkasse-niederbayern-mitte vkb",
    "total zv-sparkasse-niederbayern-mitte saarland-feuerversicherung",
    "total zv-sparkasse-niederbayern-mitte feuersozietaet-bb",
    "total zv-sparkasse-niederbayern-mitte bayerischer-versicherungsverband",
    "total zv-sparkasse-niederbayern-mitte vkb-konzern-rueck",
    "total zv-sparkasse-niederbayern-mitte bayerische-landesbrandversicherung",
    "total zv-sparkasse-niederbayern-mitte bavariadirekt",
    "total zv-sparkasse-niederbayern-mitte bayern-versicherung-leben",
    "total zv-sparkasse-niederbayern-mitte vkb-pensionskasse",
    "total zv-sparkasse-niederbayern-mitte oev-online-dienste",
    "total zv-sparkasse-niederbayern-mitte oevx",
    "total zv-sparkasse-niederbayern-mitte idf",
    "total zv-sparkasse-niederbayern-mitte s-vm",
    "total zv-sparkasse-niederbayern-mitte bayerische-beamtenkrankenkasse",
    "total zv-sparkasse-niederbayern-mitte union-krankenversicherung",
    "total zv-sparkasse-niederbayern-mitte union-reiseversicherung",
    "total zv-sparkasse-niederbayern-mitte mbg-berlin-brandenburg",
    "total zv-sparkasse-niederbayern-mitte deutsche-rueck",
    "total zv-sparkasse-niederbayern-mitte oerag",
    "total zv-sparkasse-niederbayern-mitte deutsche-rueck-schweiz",
    "total zv-sparkasse-niederbayern-mitte bgg-bayern",
    "total zv-sparkasse-niederbayern-mitte deutsche-assistance-versicherung",
    "total zv-sparkasse-niederbayern-mitte sparkassen-pensionskasse",
    "total zv-sparkasse-niederbayern-mitte sparkassen-pensionsfonds",
    "total zv-sparkasse-niederbayern-mitte sv-sachsen-allgemeine",
    "total zv-sparkasse-niederbayern-mitte sv-sachsen-leben",
    "total zv-sparkasse-niederbayern-mitte sv-pojistovna",
    "total zv-sparkasse-niederbayern-mitte s-markt-mehrwert",
    "total zv-sparkasse-niederbayern-mitte s-markt-mehrwert-geschaeftsfuehrung",
    "total zv-sparkasse-niederbayern-mitte da-shared-service",
    "total zv-sparkasse-niederbayern-mitte cyco-cyber-competence",
    "total zv-sparkasse-niederbayern-mitte reha-assist",
    "total zv-sparkasse-niederbayern-mitte mbg-sachsen",
    "total zv-sparkasse-niederbayern-mitte assistance-partner-verwaltung",
  ];
  const openingRows = [
    {
      id: "landkreis-dingolfing-landau",
      line: "total landkreis-dingolfing-landau zv-sparkasse-niederbayern-mitte",
      text: "36,80 %",
    },
    {
      id: "stadt-straubing",
      line: "total stadt-straubing zv-sparkasse-niederbayern-mitte",
      text: "20,40 %",
    },
    {
      id: "stadt-dingolfing",
      line: "total stadt-dingolfing zv-sparkasse-niederbayern-mitte",
      text: "6,10 %",
    },
    {
      id: "stadt-bogen",
      line: "total stadt-bogen zv-sparkasse-niederbayern-mitte",
      text: "3,10 %",
    },
    {
      id: "vkb",
      line: "total zv-sparkasse-niederbayern-mitte vkb",
      text: "offen",
    },
    {
      id: "oerag",
      line: "total zv-sparkasse-niederbayern-mitte oerag",
      text: "offen",
    },
    {
      id: "deutsche-assistance-versicherung",
      line: "total zv-sparkasse-niederbayern-mitte deutsche-assistance-versicherung",
      text: "offen",
    },
    {
      id: "oev-online-dienste",
      line: "total zv-sparkasse-niederbayern-mitte oev-online-dienste",
      text: "offen",
    },
    {
      id: "bgg-bayern",
      line: "total zv-sparkasse-niederbayern-mitte bgg-bayern",
      text: "offen",
    },
    {
      id: "s-markt-mehrwert",
      line: "total zv-sparkasse-niederbayern-mitte s-markt-mehrwert",
      text: "offen",
    },
    {
      id: "s-vm",
      line: "total zv-sparkasse-niederbayern-mitte s-vm",
      text: "offen",
    },
    {
      id: "assistance-partner-verwaltung",
      line: "total zv-sparkasse-niederbayern-mitte assistance-partner-verwaltung",
      text: "offen",
    },
    {
      id: "bavariadirekt",
      line: "total zv-sparkasse-niederbayern-mitte bavariadirekt",
      text: "offen",
    },
    {
      id: "cyco-cyber-competence",
      line: "total zv-sparkasse-niederbayern-mitte cyco-cyber-competence",
      text: "offen",
    },
    {
      id: "oevx",
      line: "total zv-sparkasse-niederbayern-mitte oevx",
      text: "offen",
    },
    {
      id: "reha-assist",
      line: "total zv-sparkasse-niederbayern-mitte reha-assist",
      text: "offen",
    },
    {
      id: "sparkassen-pensionskasse",
      line: "total zv-sparkasse-niederbayern-mitte sparkassen-pensionskasse",
      text: "offen",
    },
    {
      id: "sv-pojistovna",
      line: "total zv-sparkasse-niederbayern-mitte sv-pojistovna",
      text: "offen",
    },
    {
      id: "union-reiseversicherung",
      line: "total zv-sparkasse-niederbayern-mitte union-reiseversicherung",
      text: "offen",
    },
    {
      id: "sparkassen-pensionsfonds",
      line: "total zv-sparkasse-niederbayern-mitte sparkassen-pensionsfonds",
      text: "offen",
    },
  ];
  const openingItems = [
    "zv-sparkasse-niederbayern-mitte",
    "sparkasse-niederbayern-mitte",
    "landkreis-dingolfing-landau",
    "landkreis-straubing-bogen",
    "stadt-straubing",
    "stadt-dingolfing",
    "stadt-landau-a-d-isar",
    "stadt-bogen",
    "vkb",
    "deutsche-rueck",
    "oerag",
    "deutsche-assistance-versicherung",
    "oev-online-dienste",
    "bayern-versicherung-leben",
    "bgg-bayern",
    "feuersozietaet-bb",
    "mbg-sachsen",
    "sv-sachsen-allgemeine",
    "sv-sachsen-leben",
    "bayerischer-versicherungsverband",
    "deutsche-rueck-schweiz",
    "mbg-berlin-brandenburg",
    "union-krankenversicherung",
    "bayerische-beamtenkrankenkasse",
    "bayerische-landesbrandversicherung",
    "s-markt-mehrwert",
    "s-markt-mehrwert-geschaeftsfuehrung",
    "s-vm",
    "saarland-feuerversicherung",
    "assistance-partner-verwaltung",
    "bavariadirekt",
    "cyco-cyber-competence",
    "da-shared-service",
    "oevx",
    "reha-assist",
    "sparkassen-pensionskasse",
    "sv-pojistovna",
    "union-reiseversicherung",
    "vkb-konzern-rueck",
    "vkb-pensionskasse",
    "idf",
    "sparkassen-pensionsfonds",
    "sparkasse-hegau-bodensee",
    "sv-holding-stuttgart",
    "zv-sparkasse-herford",
    "sparkasse-hanauerland",
    "zv-sparkasse-schweinfurt-hassberge",
    "sparkasse-dortmund",
    "kreissparkasse-duesseldorf",
    "sparkasse-siegen",
    "stadt-engen",
    "gemeinde-otzberg",
    "stadt-bad-sachsa",
    "stadt-duderstadt",
    "stadt-freising",
  ];
  const state = picture as unknown as { last: Frame; painter: Painter };
  const exact = (a: string[], b: string[]) =>
    JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
  const normal = (s: string) => s.replace(/[\s\u00ad-]/g, "").toLowerCase();
  const round = (p: Point) => ({ x: Math.round(p.x), y: Math.round(p.y) });
  function snapshot() {
    const f = state.last;
    const scene = getScene();
    const own = f.open.filter((o) => o.own).map((o) => o.line.id);
    const sceneExact = scene.lines
      .filter((s) => {
        if (!s.own) return false;
        const h = picture.hit(center(s.box));
        return !!h && "line" in h && h.line === s.line;
      })
      .map((s) => s.line.id);
    const context = above.getContext("2d")!;
    const fill = context.fillText;
    const painted: { text: string; x: number; y: number }[] = [];
    context.fillText = function (text, x, y, ...extra: number[]) {
      if (this.globalAlpha > 0) painted.push({ text, x, y });
      return Reflect.apply(fill, this, [text, x, y, ...extra]);
    };
    try {
      state.painter.paint(f, 1);
    } finally {
      context.fillText = fill;
    }
    const textPaint = (text: string, x: number, y: number) =>
      painted.some(
        (p) =>
          p.text === text &&
          Math.abs(p.x - x) < 1e-6 &&
          Math.abs(p.y - y) < 1e-6,
      );
    const labels = new Map(
      [id, ...openingRows.map((a) => a.id)].map((who) => {
        const item = f.items.find((i) => i.id === who);
        const label = item && f.labels.get(item);
        if (!label)
          return [
            who,
            {
              name: false,
              rows: [] as { id: string; text: string; valid: boolean }[],
            },
          ] as const;
        const x =
          label.align === "left"
            ? label.left + 2
            : label.align === "right"
              ? label.right - 2
              : (label.left + label.right) / 2;
        const p = center({
          ...label,
          bottom: label.top + label.lines.length * lineHeight.name,
        });
        const name =
          [p, round(p)].every((q) => {
            const h = picture.hit(q);
            return !!h && "institution" in h && h.institution === who;
          }) &&
          normal(label.lines.join("")) ===
            normal(f.institutions.get(who)!.short) &&
          label.left >= 0 &&
          label.right <= width &&
          label.top >= 0 &&
          label.bottom <= height - 28 &&
          label.lines.every((line, i) =>
            textPaint(line, x, label.top + (i + 0.5) * lineHeight.name),
          );
        const rows = label.rows.flatMap((r, i) => {
          if (!r.line) return [];
          const q = center(rowBox(label, i));
          return [
            {
              id: r.line.id,
              text: r.text,
              valid:
                [q, round(q)].every((t) => {
                  const h = picture.hit(t);
                  return !!h && "line" in h && h.line === r.line;
                }) && textPaint(r.text, x, q.y),
            },
          ];
        });
        return [who, { name, rows }] as const;
      }),
    );
    const rows = affected.every(
      (a) =>
        labels.get(a.id)?.name &&
        labels
          .get(a.id)
          ?.rows.some((r) => r.id === a.line && r.text === a.text && r.valid),
    );
    const valid =
      f.active &&
      f.selection?.id === id &&
      !f.selection.clouds &&
      !f.selection.way &&
      f.screen.width === 393 &&
      f.screen.height === 566 &&
      f.screen.foot === 28 &&
      expected.length === 41 &&
      exact(own, expected) &&
      exact(sceneExact, expected);
    const allOpeningRows = openingRows.every((a) =>
      labels
        .get(a.id)
        ?.rows.some((r) => r.id === a.line && r.text === a.text && r.valid),
    );
    const allOpeningCenters =
      JSON.stringify(f.items.map((item) => item.id)) ===
        JSON.stringify(openingItems) &&
      f.items.every((item) =>
        [item, round(item)].every((p) => {
          const h = picture.hit(p);
          return !!h && "institution" in h && h.institution === item.id;
        }),
      );
    return {
      valid,
      frameItems: f.items.length,
      sceneItems: scene.institutions.length,
      exactScene: sceneExact.length,
      unmatchedRows: openingRows
        .filter(
          (a) =>
            !labels
              .get(a.id)
              ?.rows.some(
                (r) => r.id === a.line && r.text === a.text && r.valid,
              ),
        )
        .map((a) => a.id),
      chosen: labels.get(id)?.name === true,
      rows,
      allOpeningRows,
      allOpeningCenters,
      zoom: picture.place().zoom,
    };
  }
  const opening = snapshot();
  console.info(
    "ATLAS_STRAUBING_PROOF " +
      JSON.stringify({
        opening,
        exactOriginalIds: exact(expected, openingOwn),
      }),
  );
  if (
    !exact(expected, openingOwn) ||
    !opening.valid ||
    !opening.rows ||
    !opening.allOpeningRows ||
    !opening.allOpeningCenters ||
    opening.chosen ||
    Math.abs(opening.zoom - 5) > 1e-6
  )
    return false;
  let previous = 1;
  let first = false,
    all = false;
  for (const ratio of [1.1, 1.2, 1.3, 1.4, 1.5, 1.6]) {
    const focus = picture.look(id)!;
    if (!focus) return false;
    rest(() => picture.move(ratio / previous, { x: focus.x, y: focus.y }));
    const near = snapshot();
    console.info("ATLAS_STRAUBING_PROOF " + JSON.stringify({ ratio, near }));
    if (!near.valid || Math.abs(near.zoom / opening.zoom - ratio) > 1e-6)
      return false;
    if (ratio === 1.2) first = near.chosen;
    if (ratio === 1.5) all = near.chosen && near.rows;
    if (ratio === 1.6 && (!near.chosen || !near.rows)) return false;
    previous = ratio;
  }
  return first && all;
}
