import {
  composeSnapshot,
  loadAtlasVersions,
  type Connection,
  type RelationshipKind,
} from "./atlas.ts";
import { currentAssociationOptions } from "./association-policy.ts";
import { loadRegionalOverview } from "./regions.ts";
import { loadSparkassenUniverse } from "./sparkassen.ts";
import type { WayStep } from "./views.ts";
import snapshot from "../data/atlas-2025-12-31.json" with { type: "json" };
import hanbg from "../data/hanbg-2025-12-31.json" with { type: "json" };
import lbbw from "../data/lbbw-2025-12-31.json" with { type: "json" };
import helaba from "../data/helaba-2025-12-31.json" with { type: "json" };
import bayernlb from "../data/bayernlb-2025-12-31.json" with { type: "json" };
import saarlb from "../data/saarlb-2025-12-31.json" with { type: "json" };
import regionalverbande from "../data/regionalverbande-2025-12-31.json" with { type: "json" };
import sparkassenNiedersachsen from "../data/sparkassen-niedersachsen-2025-12-31.json" with { type: "json" };
import nbank from "../data/nbank-2025-12-31.json" with { type: "json" };
import vgh from "../data/vgh-2025-12-31.json" with { type: "json" };
import nordlbBeteiligungen from "../data/nordlb-beteiligungen-2025-12-31.json" with { type: "json" };
import sicherungssystem from "../data/sicherungssystem-2025-12-31.json" with { type: "json" };
import bremenHamburg from "../data/bremen-hamburg-2025-12-31.json" with { type: "json" };
import schleswigHolstein from "../data/schleswig-holstein-2025-12-31.json" with { type: "json" };
import schleswigHolsteinUniverse from "../data/universe/sparkassen-schleswig-holstein-2025-12-31.json" with { type: "json" };
import mecklenburgVorpommern from "../data/mecklenburg-vorpommern-2025-12-31.json" with { type: "json" };
import mecklenburgVorpommernUniverse from "../data/universe/sparkassen-mecklenburg-vorpommern-2025-12-31.json" with { type: "json" };
import sachsenAnhalt from "../data/sachsen-anhalt-2025-12-31.json" with { type: "json" };
import sachsenAnhaltUniverse from "../data/universe/sparkassen-sachsen-anhalt-2025-12-31.json" with { type: "json" };
import thueringen from "../data/thueringen-2025-12-31.json" with { type: "json" };
import thueringenUniverse from "../data/universe/sparkassen-thueringen-2025-12-31.json" with { type: "json" };
import nordrheinWestfalen from "../data/nordrhein-westfalen-2025-12-31.json" with { type: "json" };
import rheinlandUniverse from "../data/universe/sparkassen-nordrhein-westfalen-rsgv-2025-12-31.json" with { type: "json" };
import westfalenUniverse from "../data/universe/sparkassen-nordrhein-westfalen-svwl-2025-12-31.json" with { type: "json" };
import hessen from "../data/hessen-2025-12-31.json" with { type: "json" };
import hessenUniverse from "../data/universe/sparkassen-hessen-2025-12-31.json" with { type: "json" };
import sachsen from "../data/sachsen-2025-12-31.json" with { type: "json" };
import sachsenUniverse from "../data/universe/sparkassen-sachsen-2025-12-31.json" with { type: "json" };
import berlinerSparkasse from "../data/berliner-sparkasse-2025-12-31.json" with { type: "json" };
import brandenburgBerlin from "../data/brandenburg-berlin-2025-12-31.json" with { type: "json" };
import brandenburgUniverse from "../data/universe/sparkassen-brandenburg-2025-12-31.json" with { type: "json" };
import sparkassenUniverse from "../data/universe/sparkassen-niedersachsen-2025-12-31.json" with { type: "json" };
import sitze from "../data/sitze-2025-12-31.json" with { type: "json" };
import laender from "../data/laender-2025-12-31.json" with { type: "json" };
import laenderUniverse from "../data/universe/laender-2025-12-31.json" with { type: "json" };
import instituteUniverse from "../data/universe/landesbanken-regionalverbaende-2025-12-31.json" with { type: "json" };
import saarland from "../data/saarland-2025-12-31.json" with { type: "json" };
import saarlandUniverse from "../data/universe/sparkassen-saarland-2025-12-31.json" with { type: "json" };
import rheinlandPfalz from "../data/rheinland-pfalz-2025-12-31.json" with { type: "json" };
import rheinlandPfalzUniverse from "../data/universe/sparkassen-rheinland-pfalz-2025-12-31.json" with { type: "json" };
import bayern from "../data/bayern-2025-12-31.json" with { type: "json" };
import bayernUniverse from "../data/universe/sparkassen-bayern-2025-12-31.json" with { type: "json" };
import badenWuerttemberg from "../data/baden-wuerttemberg-2025-12-31.json" with { type: "json" };
import badenWuerttembergUniverse from "../data/universe/sparkassen-baden-wuerttemberg-2025-12-31.json" with { type: "json" };
import versichererLbs from "../data/versicherer-lbs-2025-12-31.json" with { type: "json" };
import verbundunternehmen from "../data/verbundunternehmen-2025-12-31.json" with { type: "json" };
import foerderinstitute from "../data/foerderinstitute-2025-12-31.json" with { type: "json" };
const versions = loadAtlasVersions([
  {
    id: "nordlb-2025-12-31",
    // The historical stand records no shares in the SVN or SZV, so none are open there.
    snapshot: {
      ...snapshot,
      institutions: snapshot.institutions.map((institution) =>
        institution.id === "svn" || institution.id === "szv"
          ? { ...institution, structure: "entfällt" }
          : institution,
      ),
    },
  },
  {
    id: "aktuell",
    options: currentAssociationOptions,
    snapshot: composeSnapshot(
      {
        ...snapshot,
        // Keep the historical profiles intact and use their researched
        // successors only in the current snapshot.
        institutions: snapshot.institutions.map(
          (institution) =>
            [
              ...(hanbg.institutions ?? []),
              ...(nordlbBeteiligungen.institutions ?? []),
              ...(sachsenAnhalt.institutions ?? []),
            ].find((i) => i.id === institution.id) ?? institution,
        ),
        gaps: "Bei der NORD/LB sind weitere Beteiligungsebenen nur teilweise, Stimmrechte und Organrechte noch nicht untersucht.",
      },
      hanbg,
      lbbw,
      {
        ...helaba,
        // The regional associations have documented capital shares. The browser test
        // fixture replaces every data file with {}, so institutions may be
        // missing from either of them.
        institutions: helaba.institutions?.map((institution) => {
          if (institution.id === "rsgv" || institution.id === "svwl")
            return { ...institution, structure: "teilweise" };
          return (
            thueringen.institutions?.find((i) => i.id === institution.id) ??
            institution
          );
        }),
      },
      bayernlb,
      {
        ...saarlb,
        institutions: saarlb.institutions?.map((i) =>
          i.id === "svsaar" ? { ...i, structure: "teilweise" } : i,
        ),
      },
      saarland,
      regionalverbande,
      laender,
      sparkassenNiedersachsen,
      nbank,
      vgh,
      nordlbBeteiligungen,
      sicherungssystem,
      bremenHamburg,
      schleswigHolstein,
      mecklenburgVorpommern,
      sachsenAnhalt,
      thueringen,
      hessen,
      sachsen,
      {
        ...brandenburgBerlin,
        institutions: brandenburgBerlin.institutions?.map((i) =>
          i.id === "vkb" ? { ...i, structure: "vollständig" } : i,
        ),
      },
      berlinerSparkasse,
      nordrheinWestfalen,
      rheinlandPfalz,
      bayern,
      badenWuerttemberg,
      versichererLbs,
      verbundunternehmen,
      foerderinstitute,
      sitze,
    ),
  },
]);
export const reference = versions.at("nordlb-2025-12-31");
export const historical =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("datenstand") ===
    "nordlb-2025-12-31";
export const atlas = historical ? reference : versions.current;
const currentOverview =
  laenderUniverse === null && instituteUniverse === null
    ? undefined
    : loadRegionalOverview(
        versions.current,
        laenderUniverse,
        instituteUniverse,
      );
export const regionalOverview = historical ? undefined : currentOverview;
const landNames = new Map(
  currentOverview?.regions.map(({ id, name }) => [id, name]),
);
export const filterLands = atlas.graph.institutions
  .filter(({ kind }) => kind === "Land")
  .map(({ id, short }) => ({ id, name: landNames.get(id) ?? short }))
  .sort((a, b) => a.name.localeCompare(b.name, "de"));
// Fails the build and the tests when the network and the universe drift apart.
// The synthetic browser fixture replaces universe files with null.
if (sparkassenUniverse !== null)
  loadSparkassenUniverse(versions.current, sparkassenUniverse);
if (schleswigHolsteinUniverse !== null)
  loadSparkassenUniverse(versions.current, schleswigHolsteinUniverse, {
    association: "sgvsh",
    region: "Schleswig-Holstein",
  });
if (mecklenburgVorpommernUniverse !== null)
  loadSparkassenUniverse(versions.current, mecklenburgVorpommernUniverse, {
    association: "szv",
    region: "Mecklenburg-Vorpommern",
  });
if (sachsenAnhaltUniverse !== null)
  loadSparkassenUniverse(versions.current, sachsenAnhaltUniverse, {
    association: "osv",
    region: "Sachsen-Anhalt",
    // The OSV spans several Länder. The fixture has no universe files.
    elsewhere: [
      mecklenburgVorpommernUniverse,
      sachsenUniverse,
      brandenburgUniverse,
    ].flatMap((u) => u?.entries.flatMap((e) => e.id ?? []) ?? []),
  });
if (sachsenUniverse !== null)
  loadSparkassenUniverse(versions.current, sachsenUniverse, {
    association: "osv",
    region: "Sachsen",
    elsewhere: [
      mecklenburgVorpommernUniverse,
      sachsenAnhaltUniverse,
      brandenburgUniverse,
    ].flatMap((u) => u?.entries.flatMap((e) => e.id ?? []) ?? []),
  });
if (brandenburgUniverse !== null)
  loadSparkassenUniverse(versions.current, brandenburgUniverse, {
    association: "osv",
    region: "Brandenburg",
    elsewhere: [
      mecklenburgVorpommernUniverse,
      sachsenAnhaltUniverse,
      sachsenUniverse,
    ].flatMap((u) => u?.entries.flatMap((e) => e.id ?? []) ?? []),
  });
if (thueringenUniverse !== null)
  loadSparkassenUniverse(versions.current, thueringenUniverse, {
    association: "sgvht",
    region: "Thüringen",
    // The SGVHT spans two Länder. The fixture has no universe files.
    elsewhere: hessenUniverse?.entries.flatMap((entry) => entry.id ?? []) ?? [],
  });
if (hessenUniverse !== null)
  loadSparkassenUniverse(versions.current, hessenUniverse, {
    association: "sgvht",
    region: "Hessen",
    elsewhere:
      thueringenUniverse?.entries.flatMap((entry) => entry.id ?? []) ?? [],
  });
if (saarlandUniverse !== null)
  loadSparkassenUniverse(versions.current, saarlandUniverse, {
    association: "svsaar",
    region: "Saarland",
  });
if (rheinlandUniverse !== null)
  loadSparkassenUniverse(versions.current, rheinlandUniverse, {
    association: "rsgv",
    region: "Nordrhein-Westfalen (Rheinland)",
  });
if (westfalenUniverse !== null)
  loadSparkassenUniverse(versions.current, westfalenUniverse, {
    association: "svwl",
    region: "Nordrhein-Westfalen (Westfalen-Lippe)",
  });
if (rheinlandPfalzUniverse !== null)
  loadSparkassenUniverse(versions.current, rheinlandPfalzUniverse, {
    association: "svrp",
    region: "Rheinland-Pfalz",
  });
if (bayernUniverse !== null)
  loadSparkassenUniverse(versions.current, bayernUniverse, {
    association: "svb",
    region: "Bayern",
  });
if (badenWuerttembergUniverse !== null)
  loadSparkassenUniverse(versions.current, badenWuerttembergUniverse, {
    association: "svbw",
    region: "Baden-Württemberg",
  });
export const date = (iso: string | null) =>
  iso?.split("-").reverse().join(".") ?? "offen";
export const euro = (cents: bigint | null) =>
  cents === null
    ? "offen"
    : (cents / 100n).toLocaleString("de-DE") +
      "," +
      String(cents % 100n).padStart(2, "0") +
      " €";
export const percent = (bp: number | null) =>
  bp === null ? "offen" : (bp / 100).toFixed(2).replace(".", ",") + " %";

export const printedPercent = (text: string) => text.replace(".", ",") + " %";

export function connectionLabel({
  kind,
  kinds,
  bp,
  associationBp,
}: {
  kind: string | null;
  kinds: RelationshipKind[];
  bp: number | null;
  associationBp?: number | null;
}) {
  if (!kind) return "Prüfung offen";
  if (kinds.includes("Kapitalbeteiligung")) return percent(bp);
  return associationBp == null ? kind : percent(associationBp);
}

/** The views on the net around an institution, in the order the button steps through them. */
export const sights = ["direct", "influence", "assets"] as const;
export type Sight = (typeof sights)[number];
/** Where a long name may break, instead of wherever the browser would. */
export const hyphenated = (name: string) =>
  name
    .replace("Sparkassenstützungsfonds", "Sparkassen\u00adstützungs\u00adfonds")
    .replace(/(sparkassen)(zweckverband)/gi, "$1\u00ad$2")
    .replace(/(zweck)(verband)/gi, "$1\u00ad$2")
    .replace(
      /(?<!\p{L})(\p{L}{7,})(gesellschaft|beteiligung(?:en)?|versicherung|sparkasse|mecklenburg|kammer)(?!\p{L})/gu,
      (word, first, last) =>
        word.length > 18 ? first + "\u00ad" + last : word,
    );
export const sightNames: Record<Sight, string> = {
  direct: "Unmittelbar",
  influence: "Einfluss",
  assets: "Vermögen",
};
/** What a view's figures mean, shown with it. */
export const sightNotes: Record<Sight, string> = {
  direct: "",
  influence: "Mehr als 50 % an einer Gesellschaft: Deren Anteile zählen voll.",
  assets: "Rechnerischer Anteil, kein Anspruch auf Auszahlung.",
};

const isZweckverband = (id: string) => {
  const { name, short } = atlas.profile(id);
  return /zweckverband/i.test(name ?? short);
};
/** What the Verbandsanteil is called at this Verband. */
export const associationLabel = (id: string) =>
  isZweckverband(id) ? "Anteil am Zweckverband" : "Anteil am Verband";
/** What the Verbandsanteil decides, as far as that holds for all of these Verbände. */
export const associationNote = (...ids: string[]) =>
  ids.every(isZweckverband)
    ? "Den Anteil legt die Verbandsordnung oder Satzung fest. Danach richten sich in der Regel Gewinn und Vermögen. Die Stimmen können davon abweichen, etwa weil nur ganze Sitze vergeben werden."
    : "Den Anteil legt die Satzung fest. Die Stimmen können davon abweichen.";
/** A Verbandsanteil in percent, after the fraction that the statutes lay down. */
export function associationFigure({
  associationShare,
  associationBp,
}: Pick<Connection, "associationShare" | "associationBp">) {
  const fraction = associationShare?.value?.fraction;
  return fraction
    ? `${fraction} (${percent(associationBp)})`
    : percent(associationBp);
}

/**
 * What stands on a step of a way: its share, "offen" if not proven, after the
 * fraction that a Verband lays down if there is one. A Treuhand has no share.
 */
export function stepFigure({ id, share }: WayStep) {
  if (!share) return "Treuhand";
  if (share.state !== "berechnet") return "offen";
  const relationship = atlas.relationship(id);
  return relationship.associationShare?.value?.fraction
    ? associationFigure(relationship)
    : percent(share.bp);
}

/** What this relationship counts for at its target, or null if something else counts there. */
export function stakeOf(r: Connection) {
  const { basis, rows } = atlas.profile(r.target).stakes;
  if (!rows.includes(r)) return null;
  return {
    basis,
    ...{
      Kapitalquote: { label: "Kapitalquote", value: percent(r.bp) },
      Verbandsanteil: {
        label: associationLabel(r.target),
        value: percent(r.associationBp),
      },
      "Alleinige Trägerschaft": {
        label: "Alleinige Trägerschaft",
        value: "100 %",
      },
    }[basis],
  };
}
/** Whether the sole holder counts, or only the capital that others or it hold. */
export function soleHolderText(r: Connection) {
  const holder = `${atlas.profile(r.source).short} ist alleiniger Träger von ${atlas.profile(r.target).short}.`;
  return stakeOf(r)?.basis === "Alleinige Trägerschaft"
    ? `${holder} In der Rechnung zählt das mit 100 %. Das ist keine Kapitalquote.`
    : `${holder} Es zählt aber nur die Kapitalbeteiligung.`;
}

/** What a published quote may contain besides the direct stake, in plain words. */
export function combinedQuote({
  source,
  target,
  combined,
}: Pick<Connection, "source" | "target" | "combined">) {
  if (!combined) return null;
  const holder = atlas.profile(source).short;
  const quote = `Quote ${holder} an ${atlas.profile(target).short}`;
  return combined.value === "ungeklärt"
    ? `Ungeklärt ist, ob die veröffentlichte ${quote} auch mittelbar gehaltene Anteile enthält.`
    : `Die veröffentlichte ${quote} kann Anteile anderer enthalten, die nur zugerechnet sind.`;
}
