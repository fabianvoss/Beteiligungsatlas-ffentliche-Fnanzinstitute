// A reduced, fixed neighborhood of the full-stock SGVHT regression. Only the
// public names, rank, category, shares and direction matter at this seam.
import { test } from "node:test";
import assert from "node:assert/strict";
import { room, split, type Member } from "../src/circle.ts";
import {
  namedCircle,
  focusSides,
  outwardSides,
} from "../src/selection-names.ts";
import { Lettering } from "../src/lettering.ts";
import { hyphenated } from "../src/model.ts";
import { rowsOf, type Line } from "../src/lines.ts";
import { placeTexts, type Want } from "../src/texts.ts";
import { type Point, gap, off, crosses } from "../src/point.ts";
import { plexWidth } from "./plex-widths.ts";

const focus = "sgvht";
const data: [string, string, Member["sort"], boolean, number | null, number][] =
  [
    ["helaba", "Helaba", "Banken", false, 50, 27],
    ["dsgv-ev", "DSGV e.V.", "Verbände", false, null, 13],
    [
      "sparkassenstuetzungsfonds",
      "Sparkassenstützungsfonds",
      "Unselbstständige Einheiten",
      false,
      null,
      14,
    ],
    [
      "sparkasse-mittelthueringen",
      "Sparkasse Mittelthüringen",
      "Sparkassen",
      true,
      2.59,
      3,
    ],
    [
      "sparkasse-jena-saale-holzland",
      "Sparkasse Jena-Saale-Holzland",
      "Sparkassen",
      true,
      null,
      3,
    ],
    [
      "sparkasse-gera-greiz",
      "Sparkasse Gera-Greiz",
      "Sparkassen",
      true,
      1.76,
      4,
    ],
    [
      "rhoen-rennsteig-sparkasse",
      "Rhön-Rennsteig-Sparkasse",
      "Sparkassen",
      true,
      null,
      2,
    ],
    ["wartburg-sparkasse", "Wartburg-Sparkasse", "Sparkassen", true, null, 3],
    [
      "kreissparkasse-eichsfeld",
      "Kreissparkasse Eichsfeld",
      "Sparkassen",
      true,
      null,
      2,
    ],
    [
      "sparkasse-unstrut-hainich",
      "Sparkasse Unstrut-Hainich",
      "Sparkassen",
      true,
      0.71,
      3,
    ],
    [
      "kreissparkasse-saalfeld-rudolstadt",
      "Kreissparkasse Saalfeld-Rudolstadt",
      "Sparkassen",
      true,
      null,
      2,
    ],
    [
      "kreissparkasse-gotha",
      "Kreissparkasse Gotha",
      "Sparkassen",
      true,
      0.79,
      3,
    ],
    [
      "sparkasse-arnstadt-ilmenau",
      "Sparkasse Arnstadt-Ilmenau",
      "Sparkassen",
      true,
      null,
      2,
    ],
    [
      "kreissparkasse-nordhausen",
      "Kreissparkasse Nordhausen",
      "Sparkassen",
      true,
      null,
      2,
    ],
    [
      "kyffhaeusersparkasse",
      "Kyffhäusersparkasse",
      "Sparkassen",
      true,
      null,
      2,
    ],
    [
      "kreissparkasse-saale-orla",
      "Kreissparkasse Saale-Orla",
      "Sparkassen",
      true,
      null,
      2,
    ],
    [
      "sparkasse-altenburger-land",
      "Sparkasse Altenburger Land",
      "Sparkassen",
      true,
      null,
      2,
    ],
    [
      "kreissparkasse-hildburghausen",
      "Kreissparkasse Hildburghausen",
      "Sparkassen",
      true,
      0.29,
      3,
    ],
    ["sparkasse-sonneberg", "Sparkasse Sonneberg", "Sparkassen", true, 0.57, 2],
    ["sv-gebaeude", "SV Gebäudeversicherung", "Versicherer", false, null, 6],
    ["sv-leben", "SV Lebensversicherung", "Versicherer", false, null, 10],
    [
      "frankfurter-sparkasse",
      "Frankfurter Sparkasse",
      "Sparkassen",
      true,
      15.54,
      6,
    ],
    [
      "nassauische-sparkasse",
      "Nassauische Sparkasse",
      "Sparkassen",
      true,
      10.4,
      5,
    ],
    ["taunus-sparkasse", "Taunus Sparkasse", "Sparkassen", true, null, 2],
    ["sparkasse-darmstadt", "Sparkasse Darmstadt", "Sparkassen", true, null, 3],
    ["kasseler-sparkasse", "Kasseler Sparkasse", "Sparkassen", true, null, 3],
    [
      "sparkasse-oberhessen",
      "Sparkasse Oberhessen",
      "Sparkassen",
      true,
      null,
      4,
    ],
    ["sparkasse-hanau", "Sparkasse Hanau", "Sparkassen", true, 3.04, 3],
    [
      "sparkasse-marburg-biedenkopf",
      "Sparkasse Marburg-Biedenkopf",
      "Sparkassen",
      true,
      null,
      3,
    ],
    [
      "sparkasse-langen-seligenstadt",
      "Sparkasse Langen-Seligenstadt",
      "Sparkassen",
      true,
      null,
      3,
    ],
    ["sparkasse-fulda", "Sparkasse Fulda", "Sparkassen", true, null, 3],
    [
      "kreissparkasse-gross-gerau",
      "Kreissparkasse Groß-Gerau",
      "Sparkassen",
      true,
      null,
      3,
    ],
    ["sparkasse-dieburg", "Sparkasse Dieburg", "Sparkassen", true, null, 2],
    ["sparkasse-wetzlar", "Sparkasse Wetzlar", "Sparkassen", true, null, 3],
    ["sparkasse-giessen", "Sparkasse Gießen", "Sparkassen", true, null, 3],
    [
      "kreissparkasse-schwalm-eder",
      "Kreissparkasse Schwalm-Eder",
      "Sparkassen",
      true,
      null,
      2,
    ],
    [
      "sparkasse-waldeck-frankenberg",
      "Sparkasse Waldeck-Frankenberg",
      "Sparkassen",
      true,
      null,
      2,
    ],
    [
      "sparkasse-starkenburg",
      "Sparkasse Starkenburg",
      "Sparkassen",
      true,
      null,
      2,
    ],
    ["sparkasse-bensheim", "Sparkasse Bensheim", "Sparkassen", true, null, 2],
    [
      "sparkasse-bad-hersfeld-rotenburg",
      "Sparkasse Bad Hersfeld-Rotenburg",
      "Sparkassen",
      true,
      null,
      3,
    ],
    [
      "staedtische-sparkasse-offenbach",
      "Sparkasse Offenbach",
      "Sparkassen",
      true,
      1.58,
      4,
    ],
    [
      "sparkasse-werra-meissner",
      "Sparkasse Werra-Meißner",
      "Sparkassen",
      true,
      null,
      2,
    ],
    [
      "sparkasse-odenwaldkreis",
      "Sparkasse Odenwaldkreis",
      "Sparkassen",
      true,
      null,
      2,
    ],
    [
      "kreissparkasse-limburg",
      "Kreissparkasse Limburg",
      "Sparkassen",
      true,
      1.17,
      3,
    ],
    [
      "sparkasse-dillenburg",
      "Sparkasse Dillenburg",
      "Sparkassen",
      true,
      null,
      3,
    ],
    [
      "kreissparkasse-gelnhausen",
      "Kreissparkasse Gelnhausen",
      "Sparkassen",
      true,
      null,
      2,
    ],
    [
      "kreissparkasse-weilburg",
      "Kreissparkasse Weilburg",
      "Sparkassen",
      true,
      0.9,
      3,
    ],
    [
      "kreissparkasse-schluechtern",
      "Kreissparkasse Schlüchtern",
      "Sparkassen",
      true,
      null,
      2,
    ],
    [
      "sparkasse-borken-schwalmstadt",
      "Sparkasse Borken-Schwalmstadt",
      "Sparkassen",
      true,
      null,
      3,
    ],
    ["sparkasse-gruenberg", "Sparkasse Grünberg", "Sparkassen", true, 0.28, 4],
    [
      "sparkasse-laubach-hungen",
      "Sparkasse Laubach-Hungen",
      "Sparkassen",
      true,
      null,
      2,
    ],
    [
      "stadtsparkasse-grebenstein",
      "Stadtsparkasse Grebenstein",
      "Sparkassen",
      true,
      null,
      2,
    ],
    [
      "sv-holding-stuttgart",
      "SV Holding Stuttgart",
      "Versicherer",
      false,
      33.03,
      9,
    ],
    ["siz", "SIZ", "Gesellschaften", false, null, 22],
  ];
const figures: [string, string, string, number][] = [
  ["sgvht", "helaba", "50,00 %", 50],
  ["sparkasse-mittelthueringen", "sgvht", "2,59 %", 2.59],
  ["sparkasse-gera-greiz", "sgvht", "1,76 %", 1.76],
  ["sparkasse-unstrut-hainich", "sgvht", "0,71 %", 0.71],
  ["kreissparkasse-gotha", "sgvht", "0,79 %", 0.79],
  ["kreissparkasse-hildburghausen", "sgvht", "0,29 %", 0.29],
  ["sparkasse-sonneberg", "sgvht", "0,57 %", 0.57],
  ["sgvht", "sv-holding-stuttgart", "33,03 %", 33.03],
  ["frankfurter-sparkasse", "sgvht", "15,54 %", 15.54],
  ["nassauische-sparkasse", "sgvht", "10,40 %", 10.4],
  ["sparkasse-hanau", "sgvht", "3,04 %", 3.04],
  ["staedtische-sparkasse-offenbach", "sgvht", "1,58 %", 1.58],
  ["kreissparkasse-limburg", "sgvht", "1,17 %", 1.17],
  ["kreissparkasse-weilburg", "sgvht", "0,90 %", 0.9],
  ["sparkasse-gruenberg", "sgvht", "0,28 %", 0.28],
];

test("Die höchsten Anteile finden im vollen Kreis Platz, ohne einen anderen Namen oder ein Zeichen zu verdrängen", () => {
  const members: Member[] = data.map(([id, name, sort, owner, share]) => ({
    id,
    name,
    sort,
    owner,
    share,
  }));
  const names = new Map(data.map(([id, name]) => [id, name]));
  names.set(focus, "SGVHT");
  const degrees = new Map(data.map(([id, , , , , degree]) => [id, degree]));
  degrees.set(focus, 54);
  const sky = { degree: (id: string) => degrees.get(id)! };
  const measure = new Lettering((id) => hyphenated(names.get(id)!), plexWidth);
  const screen = { width: 1280, height: 542, narrow: false, foot: 0 };
  const space = room(screen.width, screen.height, members.length);
  const middle = { x: screen.width / 2, y: screen.height / 2 };
  const line = (
    source: string,
    target: string,
    share: number | null,
    value?: string,
  ): Line => ({
    id: source + "-" + target,
    source,
    target,
    share,
    value,
    name: source + " → " + target,
    kind: "Kapitalbeteiligung",
    style: "recorded",
  });
  const own = members.flatMap((m) => {
    const source = m.owner ? m.id : focus,
      target = m.owner ? focus : m.id;
    const told = figures.filter(([a, b]) => a === source && b === target);
    return told.length
      ? told.map(([a, b, value, share]) => line(a, b, share, value))
      : [line(source, target, m.share)];
  });
  const ordered = [...members].sort(
    (a, b) =>
      ((b.share ?? -1) - (a.share ?? -1)) * 1000 +
        sky.degree(b.id) -
        sky.degree(a.id) || (a.id < b.id ? -1 : 1),
  );
  const placed = (places: Map<string, Point>) => {
    const wants: Want[] = [
      {
        id: focus,
        ...middle,
        role: "chosen",
        size: 48,
        alpha: 1,
        degree: sky.degree(focus),
        name: true,
        rows: [],
        sides: focusSides(focus, places, measure, screen),
      },
      ...ordered.map(({ id }) => {
        const p = places.get(id)!;
        return {
          id,
          x: p.x + middle.x,
          y: p.y + middle.y,
          role: "neighbor" as const,
          size: 34,
          alpha: 1,
          degree: sky.degree(id),
          name: true,
          rows: own
            .filter((l) => l.value && (l.source === id || l.target === id))
            .flatMap(rowsOf),
          sides: outwardSides(p.x, p.y, false),
        };
      }),
    ];
    return placeTexts(
      wants,
      {
        screen,
        zoom: 5,
        sparse: false,
        open: [],
        net: { way: false, figures: false },
      },
      { sides: new Map(), slots: new Map() },
      measure,
    );
  };
  const original = split(members, space),
    before = placed(original);
  assert.equal(before.labels.size, 45);
  assert.ok(before.labels.has("helaba"));
  assert.ok(!before.labels.has("sv-holding-stuttgart"));
  const result = namedCircle(focus, members, own, sky, space, screen, measure);
  const after = placed(result);
  assert.deepEqual([...result.keys()], [...original.keys()]);
  assert.equal(
    after.labels.get("sv-holding-stuttgart")?.lines.join(" "),
    "SV Holding Stuttgart",
  );
  assert.equal(
    after.labels.get("sv-holding-stuttgart")?.rows[0].text,
    "33,03 %",
  );
  for (const id of before.labels.keys()) assert.ok(after.labels.has(id), id);
  for (const id of before.symbols) assert.ok(after.symbols.has(id), id);
  assert.equal(
    [...original].filter(([id, p]) => gap(p, result.get(id)!) > 0.001).length,
    1,
  );
  const at = (places: Map<string, Point>, id: string) =>
    places.get(id) ?? { x: 0, y: 0 };
  const onScreen = (p: Point) => ({ x: p.x + middle.x, y: p.y + middle.y });
  for (const l of own) {
    for (const [id, b] of after.labels)
      if (
        id !== l.source &&
        id !== l.target &&
        crosses(
          onScreen(at(result, l.source)),
          onScreen(at(result, l.target)),
          b,
        )
      ) {
        const earlier = before.labels.get(id);
        assert.ok(
          earlier &&
            crosses(
              onScreen(at(original, l.source)),
              onScreen(at(original, l.target)),
              earlier,
            ),
          id,
        );
      }
    for (const other of result.keys())
      if (other !== l.source && other !== l.target)
        assert.ok(
          off(at(result, other), at(result, l.source), at(result, l.target)) +
            1e-6 >=
            Math.min(
              18,
              off(
                at(original, other),
                at(original, l.source),
                at(original, l.target),
              ),
            ),
          other,
        );
  }
});
