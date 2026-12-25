// Das Land des Sitzes als Himmelsrichtung. Grobe Mittelpunkte genügen: keine
// Karte, keine Grenzen, nur eine Tendenz.
import type { Point } from "../layout.ts";
import { atlas } from "../model.ts";
import brandenburg from "../../data/universe/sparkassen-brandenburg-2025-12-31.json" with { type: "json" };
import bremenHamburg from "../../data/universe/sparkassen-bremen-hamburg-2025-12-31.json" with { type: "json" };
import mecklenburgVorpommern from "../../data/universe/sparkassen-mecklenburg-vorpommern-2025-12-31.json" with { type: "json" };
import niedersachsen from "../../data/universe/sparkassen-niedersachsen-2025-12-31.json" with { type: "json" };
import sachsen from "../../data/universe/sparkassen-sachsen-2025-12-31.json" with { type: "json" };
import sachsenAnhalt from "../../data/universe/sparkassen-sachsen-anhalt-2025-12-31.json" with { type: "json" };
import schleswigHolstein from "../../data/universe/sparkassen-schleswig-holstein-2025-12-31.json" with { type: "json" };
import thueringen from "../../data/universe/sparkassen-thueringen-2025-12-31.json" with { type: "json" };

/** Längen- und Breitengrad, ungefähr, und die dort genannten Sitze. */
const laender: Record<string, [number, number, string]> = {
  sh: [
    9.7,
    54.2,
    "Kiel|Bad Oldesloe|Eutin|Schleswig|Husum|Flensburg|Neumünster|Itzehoe|Heide|Mölln|Rendsburg|Lübeck|Elmshorn|Bordesholm|Wedel",
  ],
  hh: [10, 53.55, "Hamburg|Hamburg-Harburg"],
  hb: [8.8, 53.1, "Bremen|Bremerhaven"],
  ni: [
    9.2,
    52.7,
    "Hannover|Braunschweig|Aurich|Norden|Verden (Aller)|Wilhelmshaven|Barsinghausen|Meppen|Leer|Wittmund|Scheeßel|Syke|Lüneburg|Rotenburg (Wümme)|Zeven|Gifhorn|Nienburg/Weser|Göttingen|Duderstadt|Osterode am Harz|Hildesheim|Bückeburg|Rinteln|Northeim|Nordhorn|Stade|Oldenburg|Osnabrück|Uelzen|Hameln|Bersenbrück|Melle|Walsrode|Soltau|Einbeck|Cuxhaven|Emden|Bad Pyrmont|Burgdorf|Winsen (Luhe)|Sögel|Vechta",
  ],
  mv: [
    12.5,
    53.8,
    "Rostock|Greifswald|Schwerin|Neubrandenburg|Wismar|Waren (Müritz)|Pasewalk|Neustrelitz",
  ],
  be: [13.4, 52.55, "Berlin"],
  bb: [
    13.8,
    52.1,
    "Potsdam|Neuhardenberg|Neuruppin|Pritzwalk|Strausberg|Schwedt/Oder|Prenzlau|Eberswalde|Finsterwalde|Senftenberg|Frankfurt (Oder)|Cottbus",
  ],
  st: [
    11.7,
    51.9,
    "Magdeburg|Wernigerode|Oschersleben (Bode)|Zeitz|Dessau-Roßlau|Lutherstadt Eisleben|Bitterfeld-Wolfen|Lutherstadt Wittenberg|Salzwedel|Stendal|Staßfurt|Halle (Saale)",
  ],
  sn: [
    13.4,
    51,
    "Dresden|Leipzig|Annaberg-Buchholz|Chemnitz|Zittau|Plauen|Freiberg|Riesa|Zwickau|Bautzen|Grimma|Döbeln",
  ],
  th: [
    11,
    50.9,
    "Erfurt|Jena|Gera|Meiningen|Eisenach|Leinefelde-Worbis|Mühlhausen|Saalfeld|Gotha|Ilmenau|Nordhausen|Sondershausen|Schleiz|Altenburg|Hildburghausen|Sonneberg",
  ],
  he: [9, 50.6, "Frankfurt am Main"],
  nw: [7.5, 51.5, "Düsseldorf|Münster"],
  rp: [7.4, 49.9, "Mainz"],
  sl: [7, 49.35, "Saarbrücken"],
  bw: [9, 48.6, "Stuttgart|Karlsruhe|Mannheim"],
  by: [11.5, 48.9, "München"],
};

/** East and south of the middle of the country, in degrees of latitude. */
const towards = ([long, lat]: [number, number, string]): Point => ({
  x: (long - 10.2) * 0.63,
  y: 51.3 - lat,
});
const byCity = new Map(
  Object.values(laender).flatMap((land) =>
    land[2].split("|").map((city): [string, Point] => [city, towards(land)]),
  ),
);
const recorded = new Map(
  [
    brandenburg,
    bremenHamburg,
    mecklenburgVorpommern,
    niedersachsen,
    sachsen,
    sachsenAnhalt,
    schleswigHolstein,
    thueringen,
  ].flatMap((u) => u.entries.map((e): [string, string] => [e.id, e.seat])),
);

/** Where the recorded seat draws an institution; several seats in between. */
export function seatOf(id: string): Point | undefined {
  // Invented copies of the probe sit where their model sits.
  const real = id.split(" ")[0];
  const land = laender[real];
  if (land) return towards(land);
  const text = atlas.profile(real).seats?.value ?? recorded.get(real);
  const places = (text?.split(/, | und /) ?? [])
    .map((city) => byCity.get(city))
    .filter((p) => !!p);
  if (!places.length) return;
  return {
    x: places.reduce((n, p) => n + p.x, 0) / places.length,
    y: places.reduce((n, p) => n + p.y, 0) / places.length,
  };
}
