import type { Connection } from "./atlas.ts";
import type { CapitalShare, Share } from "./shares.ts";

export const percent = (bp: number | null) =>
  bp === null ? "offen" : (bp / 100).toFixed(2).replace(".", ",") + " %";

/** A proven share below the displayed precision must not read as zero. */
export const figure = (share: Share) =>
  share.state !== "berechnet"
    ? share.state
    : share.exact && share.value.numerator === share.value.denominator
      ? "100 %"
      : share.bp === 0 && share.value.numerator > 0n
        ? "unter 0,01 %"
        : percent(share.bp);
/** The total or, while it is open, the proven part of it. */
export function brief({
  total,
  known,
  attributed,
}: Pick<CapitalShare, "total" | "known" | "attributed">) {
  const least = total.state === "offen" && known.state === "berechnet";
  const share = least ? known : total;
  const bp = share.state === "berechnet" ? share.bp : null;
  return { least, value: figure(share), bp, attributed };
}

export function isZweckverbandName({
  name,
  short,
}: {
  name: string | null;
  short: string;
}) {
  return /zweckverband/i.test(name ?? short);
}

export const associationLabelOf = (
  profile: Parameters<typeof isZweckverbandName>[0],
) =>
  isZweckverbandName(profile) ? "Anteil am Zweckverband" : "Anteil am Verband";

export const euro = (cents: bigint | null) =>
  cents === null
    ? "offen"
    : (cents / 100n).toLocaleString("de-DE") +
      "," +
      String(cents % 100n).padStart(2, "0") +
      " €";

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

export const associationNoteText = (purposeAssociation: boolean) =>
  purposeAssociation
    ? "Den Anteil legt die Verbandsordnung oder Satzung fest. Danach richten sich in der Regel Gewinn und Vermögen. Die Stimmen können davon abweichen, etwa weil nur ganze Sitze vergeben werden."
    : "Den Anteil legt die Satzung fest. Die Stimmen können davon abweichen.";
