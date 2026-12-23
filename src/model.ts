import {
  composeSnapshot,
  loadAtlasVersions,
  type Connection,
  type RelationshipKind,
} from "./atlas.ts";
import { loadRegionalOverview } from "./regions.ts";
import { loadSparkassenUniverse } from "./sparkassen.ts";
import snapshot from "../data/atlas-2025-12-31.json" with { type: "json" };
import hanbg from "../data/hanbg-2025-12-31.json" with { type: "json" };
import lbbw from "../data/lbbw-2025-12-31.json" with { type: "json" };
import helaba from "../data/helaba-2025-12-31.json" with { type: "json" };
import bayernlb from "../data/bayernlb-2025-12-31.json" with { type: "json" };
import saarlb from "../data/saarlb-2025-12-31.json" with { type: "json" };
import regionalverbande from "../data/regionalverbande-2025-12-31.json" with { type: "json" };
import sparkassenNiedersachsen from "../data/sparkassen-niedersachsen-2025-12-31.json" with { type: "json" };
import sparkassenUniverse from "../data/universe/sparkassen-niedersachsen-2025-12-31.json" with { type: "json" };
import laender from "../data/laender-2025-12-31.json" with { type: "json" };
import laenderUniverse from "../data/universe/laender-2025-12-31.json" with { type: "json" };
import instituteUniverse from "../data/universe/landesbanken-regionalverbaende-2025-12-31.json" with { type: "json" };
const versions = loadAtlasVersions([
  { id: "nordlb-2025-12-31", snapshot },
  {
    id: "aktuell",
    snapshot: composeSnapshot(
      {
        ...snapshot,
        // Keep the historical profile intact and use its researched successor
        // only in the current snapshot.
        institutions: snapshot.institutions.map((institution) =>
          institution.id === "hanbg"
            ? (hanbg.institutions?.find((i) => i.id === institution.id) ??
              institution)
            : institution,
        ),
        gaps: "Bei der NORD/LB sind weitere Beteiligungsebenen, Stimmrechte und Organrechte noch nicht untersucht.",
      },
      hanbg,
      lbbw,
      helaba,
      bayernlb,
      saarlb,
      regionalverbande,
      laender,
      sparkassenNiedersachsen,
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
// Fails the build and the tests when the network and the universe drift apart.
// The synthetic browser fixture replaces universe files with null.
if (sparkassenUniverse !== null)
  loadSparkassenUniverse(versions.current, sparkassenUniverse);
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

/** What the Verbandsanteil is called at this Verband. */
export function associationLabel(id: string) {
  const { name, short } = atlas.profile(id);
  return /zweckverband/i.test(name ?? short)
    ? "Anteil am Zweckverband"
    : "Anteil am Verband";
}
export const associationNote =
  "Den Anteil legt die Verbandsordnung oder Satzung fest. Danach richten sich in der Regel Gewinn und Vermögen. Die Stimmen können davon abweichen, etwa weil nur ganze Sitze vergeben werden.";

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
