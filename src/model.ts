import { composeSnapshot, loadAtlasVersions } from "./atlas.ts";
import snapshot from "../data/atlas-2025-12-31.json" with { type: "json" };
const versions = loadAtlasVersions([
  { id: "nordlb-2025-12-31", snapshot },
  { id: "aktuell", snapshot: composeSnapshot(snapshot) },
]);
export const atlas = versions.current;
export const reference = versions.at("nordlb-2025-12-31");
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
  bp,
}: {
  kind: string | null;
  bp: number | null;
}) {
  if (!kind) return "Prüfung offen";
  return kind === "Trägerschaft" ? kind : percent(bp);
}
