import { composeSnapshot, loadAtlasVersions } from "./atlas.ts";
import { loadRegionalOverview } from "./regions.ts";
import snapshot from "../data/atlas-2025-12-31.json" with { type: "json" };
import hanbg from "../data/hanbg-2025-12-31.json" with { type: "json" };
import lbbw from "../data/lbbw-2025-12-31.json" with { type: "json" };
import helaba from "../data/helaba-2025-12-31.json" with { type: "json" };
import bayernlb from "../data/bayernlb-2025-12-31.json" with { type: "json" };
import saarlb from "../data/saarlb-2025-12-31.json" with { type: "json" };
import regionalverbande from "../data/regionalverbande-2025-12-31.json" with { type: "json" };
import sparkassenNiedersachsen from "../data/sparkassen-niedersachsen-2025-12-31.json" with { type: "json" };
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
}: {
  kind: string | null;
  kinds: import("./atlas.ts").RelationshipKind[];
  bp: number | null;
}) {
  if (!kind) return "Prüfung offen";
  return kinds.includes("Kapitalbeteiligung") ? percent(bp) : kind;
}

/** What a combined published quote contains, in plain words. */
export function combinedQuote(
  r: Pick<import("./atlas.ts").Connection, "source" | "target" | "combined">,
) {
  if (!r.combined?.value) return null;
  const [holder, target] = [r.source, r.target].map(
    (id) => atlas.profile(id).short,
  );
  return (
    `Die veröffentlichte Quote ${holder} an ${target} ist zusammengefasst: ` +
    (r.combined.value === "mittelbare Anteile"
      ? "Sie enthält auch mittelbar gehaltene Anteile."
      : "Sie kann Anteile anderer enthalten, die nur zugerechnet sind.") +
    ` Wie viel ${holder} unmittelbar hält, ist offen. Die Quote zählt nur einmal.`
  );
}
