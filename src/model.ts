import { loadAtlas } from "./atlas.ts";
import snapshot from "../data/nordlb-2025-12-31.json" with { type: "json" };
export const atlas = loadAtlas(snapshot);
export const singles = atlas.capital(false).rows;
export type Row = (typeof singles)[number];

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

const quotes = new Map(singles.map((r) => [r.id, r.bp]));
export const graph = {
  institutions: [
    { id: atlas.profile.id, short: atlas.profile.short, kind: "Bank" as const },
    ...atlas.holders,
  ],
  relationships: atlas.holders.map(({ id, target }) => ({
    id,
    source: id,
    target,
    bp: quotes.get(id)!,
  })),
};
