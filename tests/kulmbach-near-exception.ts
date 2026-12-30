import type { Picture, Scene } from "../src/picture.ts";
import type { Frame } from "../src/frame.ts";
import type { Painter } from "../src/paint.ts";
import type { Measure } from "../src/open-sky.ts";
import { center, overlaps, square, type Point } from "../src/point.ts";
import { rowBox, lineHeight, nameWidth } from "../src/lettering.ts";
import { spots } from "../src/closeup.ts";
import { halfSymbol } from "../src/sizes.ts";
import { visibleStrokeLength } from "../src/texts.ts";

/** Exact independently measured #159 ordinary Desktop Kulmbach near exception.
 * The canonical opening checks still run first. This actual proof must pass
 * before the one missing-name flaw is removed. No general name allowlist. */
export function kulmbachNearProof(
  picture: Picture,
  getScene: () => Scene,
  above: HTMLCanvasElement,
  rest: (act: () => void) => void,
  expected: string[],
) {
  const id = "zv-sparkasse-kulmbach-kronach";
  const noninteractive = "zv-ostseesparkasse-rostock";
  const openingOwn = [
    "total landkreis-kronach zv-sparkasse-kulmbach-kronach",
    "total stadt-kulmbach zv-sparkasse-kulmbach-kronach",
    "total landkreis-kulmbach zv-sparkasse-kulmbach-kronach",
    "total stadt-kronach zv-sparkasse-kulmbach-kronach",
    "total markt-thurnau zv-sparkasse-kulmbach-kronach",
    "total markt-wirsberg zv-sparkasse-kulmbach-kronach",
    "total markt-marktschorgast zv-sparkasse-kulmbach-kronach",
    "total zv-sparkasse-kulmbach-kronach sparkasse-kulmbach-kronach",
    "total zv-sparkasse-kulmbach-kronach vkb",
    "total zv-sparkasse-kulmbach-kronach saarland-feuerversicherung",
    "total zv-sparkasse-kulmbach-kronach feuersozietaet-bb",
    "total zv-sparkasse-kulmbach-kronach bayerischer-versicherungsverband",
    "total zv-sparkasse-kulmbach-kronach vkb-konzern-rueck",
    "total zv-sparkasse-kulmbach-kronach bayerische-landesbrandversicherung",
    "total zv-sparkasse-kulmbach-kronach bavariadirekt",
    "total zv-sparkasse-kulmbach-kronach bayern-versicherung-leben",
    "total zv-sparkasse-kulmbach-kronach vkb-pensionskasse",
    "total zv-sparkasse-kulmbach-kronach oev-online-dienste",
    "total zv-sparkasse-kulmbach-kronach oevx",
    "total zv-sparkasse-kulmbach-kronach idf",
    "total zv-sparkasse-kulmbach-kronach s-vm",
    "total zv-sparkasse-kulmbach-kronach bayerische-beamtenkrankenkasse",
    "total zv-sparkasse-kulmbach-kronach union-krankenversicherung",
    "total zv-sparkasse-kulmbach-kronach union-reiseversicherung",
    "total zv-sparkasse-kulmbach-kronach mbg-berlin-brandenburg",
    "total zv-sparkasse-kulmbach-kronach deutsche-rueck",
    "total zv-sparkasse-kulmbach-kronach oerag",
    "total zv-sparkasse-kulmbach-kronach deutsche-rueck-schweiz",
    "total zv-sparkasse-kulmbach-kronach bgg-bayern",
    "total zv-sparkasse-kulmbach-kronach deutsche-assistance-versicherung",
    "total zv-sparkasse-kulmbach-kronach sparkassen-pensionskasse",
    "total zv-sparkasse-kulmbach-kronach sparkassen-pensionsfonds",
    "total zv-sparkasse-kulmbach-kronach sv-sachsen-allgemeine",
    "total zv-sparkasse-kulmbach-kronach sv-sachsen-leben",
    "total zv-sparkasse-kulmbach-kronach sv-pojistovna",
    "total zv-sparkasse-kulmbach-kronach s-markt-mehrwert",
    "total zv-sparkasse-kulmbach-kronach s-markt-mehrwert-geschaeftsfuehrung",
    "total zv-sparkasse-kulmbach-kronach da-shared-service",
    "total zv-sparkasse-kulmbach-kronach cyco-cyber-competence",
    "total zv-sparkasse-kulmbach-kronach reha-assist",
    "total zv-sparkasse-kulmbach-kronach mbg-sachsen",
    "total zv-sparkasse-kulmbach-kronach assistance-partner-verwaltung",
  ];
  const openingItems = [
    "zv-sparkasse-kulmbach-kronach",
    "sparkasse-kulmbach-kronach",
    "landkreis-kronach",
    "stadt-kulmbach",
    "landkreis-kulmbach",
    "stadt-kronach",
    "markt-marktschorgast",
    "markt-thurnau",
    "markt-wirsberg",
    "vkb",
    "feuersozietaet-bb",
    "bayerischer-versicherungsverband",
    "bayerische-landesbrandversicherung",
    "saarland-feuerversicherung",
    "bavariadirekt",
    "vkb-konzern-rueck",
    "bayern-versicherung-leben",
    "union-krankenversicherung",
    "bayerische-beamtenkrankenkasse",
    "union-reiseversicherung",
    "deutsche-rueck",
    "oerag",
    "deutsche-assistance-versicherung",
    "da-shared-service",
    "deutsche-rueck-schweiz",
    "reha-assist",
    "sv-sachsen-allgemeine",
    "sv-sachsen-leben",
    "cyco-cyber-competence",
    "sv-pojistovna",
    "s-markt-mehrwert",
    "s-markt-mehrwert-geschaeftsfuehrung",
    "assistance-partner-verwaltung",
    "mbg-sachsen",
    "mbg-berlin-brandenburg",
    "s-vm",
    "sparkassen-pensionskasse",
    "oev-online-dienste",
    "bgg-bayern",
    "oevx",
    "vkb-pensionskasse",
    "idf",
    "sparkassen-pensionsfonds",
    "rsgv",
    "svrp",
    "voev-rueck",
    "sparkasse-bodensee",
    "svb-versicherungsbeteiligung-nr-10",
    "ostfriesische-brandkasse",
    "zv-rheinhessen-sparkasse",
    "bgv",
    "zv-sparkasse-vorderpfalz",
    "oesa-feuer",
    "sparkasse-mittelfranken-sued",
    "zv-sparkasse-krefeld",
    "glb-verwaltung",
    "kreissparkasse-ahrweiler",
    "provinzial-nord-brandkasse",
    "zv-elbtal-westlausitz",
    "zv-sparkasse-kierspe-meinerzhagen",
    "bsoe",
    "kreissparkasse-rhein-hunsrueck",
    "s-pensionsmanagement",
    "sparkasse-amberg-sulzbach",
    "zv-ostseesparkasse-rostock",
    "deutsche-assistance-service",
    "galintis",
    "gemeinde-oftersheim",
    "herner-sparkasse",
    "landkreis-miesbach",
    "sparkasse-an-volme-und-ruhr",
    "andsafe",
    "badische-rechtsschutzversicherung",
    "gemeinde-benediktbeuern",
    "gemeinde-recke",
    "gemeinde-wadersloh",
    "kreis-borken",
    "kreis-heinsberg",
    "landkreis-roth",
    "markt-teisendorf",
    "stadt-bad-rodach",
    "stadt-bodenwerder",
    "stadt-burgkunstadt",
    "stadt-feuchtwangen",
    "stadt-hagen",
    "stadt-herford",
    "stadt-horn-bad-meinberg",
    "stadt-horstmar",
    "stadt-illertissen",
    "stadt-minden",
    "stadt-ratingen",
    "stadt-rothenburg-ob-der-tauber",
    "stadt-speyer",
    "stadt-voerde",
    "stadt-werl",
    "stadt-worms",
    "unstrut-hainich-kreis",
  ];
  const openingOwnItems = [
    "zv-sparkasse-kulmbach-kronach",
    "sparkasse-kulmbach-kronach",
    "landkreis-kronach",
    "stadt-kulmbach",
    "landkreis-kulmbach",
    "stadt-kronach",
    "markt-marktschorgast",
    "markt-thurnau",
    "markt-wirsberg",
    "vkb",
    "feuersozietaet-bb",
    "bayerischer-versicherungsverband",
    "bayerische-landesbrandversicherung",
    "saarland-feuerversicherung",
    "bavariadirekt",
    "vkb-konzern-rueck",
    "bayern-versicherung-leben",
    "union-krankenversicherung",
    "bayerische-beamtenkrankenkasse",
    "union-reiseversicherung",
    "deutsche-rueck",
    "oerag",
    "deutsche-assistance-versicherung",
    "da-shared-service",
    "deutsche-rueck-schweiz",
    "reha-assist",
    "sv-sachsen-allgemeine",
    "sv-sachsen-leben",
    "cyco-cyber-competence",
    "sv-pojistovna",
    "s-markt-mehrwert",
    "s-markt-mehrwert-geschaeftsfuehrung",
    "assistance-partner-verwaltung",
    "mbg-sachsen",
    "mbg-berlin-brandenburg",
    "s-vm",
    "sparkassen-pensionskasse",
    "oev-online-dienste",
    "bgg-bayern",
    "oevx",
    "vkb-pensionskasse",
    "idf",
    "sparkassen-pensionsfonds",
  ];
  const openingRows = [
    {
      item: "sparkasse-kulmbach-kronach",
      id: "total zv-sparkasse-kulmbach-kronach sparkasse-kulmbach-kronach",
      text: "100 %",
    },
    {
      item: "landkreis-kronach",
      id: "total landkreis-kronach zv-sparkasse-kulmbach-kronach",
      text: "26,40 %",
    },
    {
      item: "stadt-kulmbach",
      id: "total stadt-kulmbach zv-sparkasse-kulmbach-kronach",
      text: "22,40 %",
    },
    {
      item: "stadt-kronach",
      id: "total stadt-kronach zv-sparkasse-kulmbach-kronach",
      text: "17,60 %",
    },
    {
      item: "markt-thurnau",
      id: "total markt-thurnau zv-sparkasse-kulmbach-kronach",
      text: "4,48 %",
    },
    {
      item: "markt-wirsberg",
      id: "total markt-wirsberg zv-sparkasse-kulmbach-kronach",
      text: "4,48 %",
    },
    {
      item: "vkb",
      id: "total zv-sparkasse-kulmbach-kronach vkb",
      text: "1,00 %",
    },
    {
      item: "bayerischer-versicherungsverband",
      id: "total zv-sparkasse-kulmbach-kronach bayerischer-versicherungsverband",
      text: "1,00 %",
    },
    {
      item: "vkb-konzern-rueck",
      id: "total zv-sparkasse-kulmbach-kronach vkb-konzern-rueck",
      text: "1,00 %",
    },
    {
      item: "bayerische-beamtenkrankenkasse",
      id: "total zv-sparkasse-kulmbach-kronach bayerische-beamtenkrankenkasse",
      text: "mindestens 0,71 %",
    },
    {
      item: "oerag",
      id: "total zv-sparkasse-kulmbach-kronach oerag",
      text: "0,25 %",
    },
    {
      item: "deutsche-assistance-versicherung",
      id: "total zv-sparkasse-kulmbach-kronach deutsche-assistance-versicherung",
      text: "0,25 %",
    },
    {
      item: "da-shared-service",
      id: "total zv-sparkasse-kulmbach-kronach da-shared-service",
      text: "0,25 %",
    },
    {
      item: "deutsche-rueck-schweiz",
      id: "total zv-sparkasse-kulmbach-kronach deutsche-rueck-schweiz",
      text: "0,18 %",
    },
    {
      item: "reha-assist",
      id: "total zv-sparkasse-kulmbach-kronach reha-assist",
      text: "0,18 %",
    },
    {
      item: "sv-pojistovna",
      id: "total zv-sparkasse-kulmbach-kronach sv-pojistovna",
      text: "0,17 %",
    },
    {
      item: "s-markt-mehrwert",
      id: "total zv-sparkasse-kulmbach-kronach s-markt-mehrwert",
      text: "0,12 %",
    },
    {
      item: "mbg-sachsen",
      id: "total zv-sparkasse-kulmbach-kronach mbg-sachsen",
      text: "0,01 %",
    },
    {
      item: "mbg-berlin-brandenburg",
      id: "total zv-sparkasse-kulmbach-kronach mbg-berlin-brandenburg",
      text: "0,01 %",
    },
    {
      item: "s-vm",
      id: "total zv-sparkasse-kulmbach-kronach s-vm",
      text: "mindestens 0,01 %",
    },
    {
      item: "oev-online-dienste",
      id: "total zv-sparkasse-kulmbach-kronach oev-online-dienste",
      text: "mindestens unter 0,01 %",
    },
    {
      item: "bgg-bayern",
      id: "total zv-sparkasse-kulmbach-kronach bgg-bayern",
      text: "offen",
    },
    {
      item: "oevx",
      id: "total zv-sparkasse-kulmbach-kronach oevx",
      text: "offen",
    },
  ];
  const measuredFullLines = [
    "Zweckverband",
    "Sparkasse",
    "Kulmbach-",
    "Kronach-",
    "Ludwigsstadt",
    "mit Märkten",
    "Thurnau,",
    "Wirsberg und",
    "Marktschorgast",
  ];
  const state = picture as unknown as {
    last: Frame;
    painter: Painter;
    text: Measure;
  };
  const exact = (a: string[], b: string[]) =>
    JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
  const round = (p: Point) => ({ x: Math.round(p.x), y: Math.round(p.y) });
  const normal = (s: string) => s.replace(/[\s\u00ad-]/g, "").toLowerCase();
  const isItem = (p: Point, who: string) => {
    const h = picture.hit(p);
    return !!h && "institution" in h && h.institution === who;
  };
  const isLine = (p: Point, line: Frame["open"][number]["line"]) => {
    const h = picture.hit(p);
    return !!h && "line" in h && h.line === line;
  };
  function snapshot() {
    const f = state.last,
      scene = getScene();
    const own = f.open.filter((o) => o.own);
    const ownItems = f.items.filter(
      (i) => i.id === id || f.selection?.members.has(i.id),
    );
    const exactScene = scene.lines
      .filter(
        (s) =>
          s.own &&
          [center(s.box), round(center(s.box))].every((p) => isLine(p, s.line)),
      )
      .map((s) => s.line.id);
    const context = above.getContext("2d")!,
      fill = context.fillText;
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
    const rows = [...f.labels].flatMap(([item, l]) => {
      const x =
        l.align === "left"
          ? l.left + 2
          : l.align === "right"
            ? l.right - 2
            : (l.left + l.right) / 2;
      return l.rows.flatMap((r, i) => {
        if (!r.line) return [];
        const p = center(rowBox(l, i));
        return [
          {
            item: item.id,
            id: r.line.id,
            text: r.text,
            valid:
              [p, round(p)].every((q) => isLine(q, r.line!)) &&
              textPaint(r.text, x, p.y),
          },
        ];
      });
    });
    const item = f.items.find((i) => i.id === id),
      label = item && f.labels.get(item);
    const chosen =
      !!label &&
      (() => {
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
        return (
          normal(label.lines.join("")) ===
            normal(f.institutions.get(id)!.short) &&
          label.left >= 0 &&
          label.right <= 1264 &&
          label.top >= 0 &&
          label.bottom <= 418 &&
          [p, round(p)].every((q) => isItem(q, id)) &&
          label.lines.every((line, i) =>
            textPaint(line, x, label.top + (i + 0.5) * lineHeight.name),
          )
        );
      })();
    const valid =
      f.active &&
      f.selection?.id === id &&
      !f.selection.clouds &&
      !f.selection.way &&
      f.screen.width === 1264 &&
      f.screen.height === 418 &&
      f.screen.foot === 0 &&
      !f.screen.narrow &&
      expected.length === 42 &&
      exact(
        own.map((o) => o.line.id),
        expected,
      ) &&
      exact(exactScene, expected);
    return {
      f,
      scene,
      own,
      ownItems,
      rows,
      chosen,
      valid,
      zoom: picture.place().zoom,
    };
  }
  const o = snapshot();
  const blank = o.f.items.find((i) => i.id === noninteractive);
  const itemsMatch =
    JSON.stringify(o.f.items.map((i) => i.id)) === JSON.stringify(openingItems);
  const ownCenters =
    exact(
      o.ownItems.map((i) => i.id),
      openingOwnItems,
    ) && o.ownItems.every((i) => [i, round(i)].every((p) => isItem(p, i.id)));
  const oldCenters =
    itemsMatch &&
    o.f.items
      .filter((i) => i.id !== noninteractive)
      .every((i) => [i, round(i)].every((p) => isItem(p, i.id))) &&
    !!blank &&
    blank.size === 0 &&
    !o.f.symbols.has(blank) &&
    !o.ownItems.includes(blank) &&
    !o.f.labels.has(blank) &&
    !o.scene.institutions.some((i) => i.id === noninteractive) &&
    !isItem(blank, noninteractive) &&
    !isItem(round(blank), noninteractive);
  const oldRows =
    o.rows.length === 23 &&
    !o.f.figures.length &&
    openingRows.every((r) =>
      o.rows.some(
        (v) =>
          v.item === r.item && v.id === r.id && v.text === r.text && v.valid,
      ),
    );
  const hasRim = o.scene.institutions
    .filter((i) => o.ownItems.some((x) => x.id === i.id))
    .every((i) => i.x >= 12 && i.y >= 12 && i.x <= 1252 && i.y <= 406);
  const erasures = [
    ...o.f.labels.values(),
    ...o.f.figures,
    ...(o.f.headings ?? []),
  ];
  const visibleOwn = o.own.every(
    (s) =>
      visibleStrokeLength(
        s,
        { left: 0, top: 0, right: 1264, bottom: 418 },
        erasures,
      ) > 1e-6,
  );
  // Actual opening geometry, all four production wraps and 16 sides.
  // Each measured candidate is blocked by a protected own point/symbol
  // even without taking other existing name/quote labels into account.
  const selected = o.f.items.find((i) => i.id === id);
  const protectedItems = o.f.items
    .filter(
      (i) => i !== selected && (o.ownItems.includes(i) || o.f.symbols.has(i)),
    )
    .map((i) =>
      square(
        i,
        Math.max(
          o.ownItems.includes(i) ? 9 : 0,
          o.f.symbols.has(i) ? i.size / 2 : 0,
        ),
      ),
    );
  const blocked =
    !!selected &&
    o.f.symbols.has(selected) &&
    [nameWidth, 72, 56, 40].every((wrap) => {
      const body = state.text.block(id, [], wrap);
      if (
        body.width !== 91 ||
        body.height !== 126 ||
        JSON.stringify(body.lines) !== JSON.stringify(measuredFullLines)
      )
        return false;
      return spots(
        selected,
        halfSymbol(true, false),
        body.width,
        body.height,
      ).every(([left, top]) => {
        const box = {
          left,
          top,
          right: left + body.width,
          bottom: top + body.height,
        };
        return protectedItems.some((p) => overlaps(box, p));
      });
    });
  const openingValid =
    exact(expected, openingOwn) &&
    o.valid &&
    !o.chosen &&
    !!selected &&
    !o.f.labels.has(selected) &&
    Math.abs(o.zoom - 5) < 1e-6 &&
    ownCenters &&
    oldCenters &&
    oldRows &&
    hasRim &&
    visibleOwn &&
    blocked;
  console.info(
    "ATLAS_KULMBACH_CANONICAL_PROOF " +
      JSON.stringify({
        openingValid,
        ownCenters,
        oldCenters,
        oldRows,
        hasRim,
        visibleOwn,
        blocked,
        frame: o.f.items.length,
        own: o.own.length,
        rows: o.rows.length,
      }),
  );
  if (!openingValid) return false;
  let previous = 1;
  for (const ratio of [1.1, 1.2]) {
    const focus = picture.look(id);
    if (!focus) return false;
    rest(() => picture.move(ratio / previous, { x: focus.x, y: focus.y }));
    const near = snapshot();
    console.info(
      "ATLAS_KULMBACH_CANONICAL_PROOF " +
        JSON.stringify({
          ratio,
          valid: near.valid,
          chosen: near.chosen,
          zoom: near.zoom,
        }),
    );
    if (
      !near.valid ||
      Math.abs(near.zoom / o.zoom - ratio) > 1e-6 ||
      (ratio === 1.2 && !near.chosen)
    )
      return false;
    previous = ratio;
  }
  return true;
}
