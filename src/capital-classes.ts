import type { Band } from "./owner-partition.ts";
import { add, greater, reduce, whole } from "./shares.ts";

type Ratio = Band["value"];
type CapitalClass = {
  id: string;
  name: string;
  capital: { value: bigint | null };
};
type ClassHolding = { id: string; share: { value: Band | null } };

/** Preserve every printed decimal and its rounding interval. */
export function classPercentage(text: string): Band {
  const [wholePercent, decimals = ""] = text.split(".");
  const numerator = BigInt(wholePercent + decimals);
  const denominator = 100n * 10n ** BigInt(decimals.length);
  if (numerator > denominator) throw Error("Kapitalklassenquote über 100 %");
  const precision = denominator * 2n;
  const lower = numerator === 0n ? 0n : numerator * 2n - 1n;
  const upper = numerator === denominator ? precision : numerator * 2n + 1n;
  return {
    value: reduce(numerator, denominator),
    min: reduce(lower, precision),
    max: reduce(upper, precision),
  };
}

export function validateClassHoldings(
  classes: readonly CapitalClass[],
  holdings: readonly {
    source: string;
    classShares?: readonly ClassHolding[];
  }[],
) {
  const known = new Map<string, Ratio[]>();
  for (const { id, capital } of classes) {
    if (known.has(id)) throw Error("Doppelte Kapitalklasse: " + id);
    if (capital.value === null)
      throw Error("Unbelegter Betrag der Kapitalklasse: " + id);
    known.set(id, []);
  }
  for (const { source, classShares } of holdings) {
    const seen = new Set<string>();
    for (const { id, share } of classShares ?? []) {
      if (seen.has(id)) throw Error("Doppelter Klassenanteil: " + source);
      seen.add(id);
      const quotes = known.get(id);
      if (!quotes) throw Error("Unbekannte Kapitalklasse: " + id);
      if (share.value) quotes.push(share.value.value);
    }
  }
  for (const [id, quotes] of known)
    if (greater(add(quotes), whole))
      throw Error("Anteile der Kapitalklasse übersteigen 100 %: " + id);
}

/** A whole-Verband quote exists only when every class share is known. */
export function classInterest(
  classes: readonly CapitalClass[],
  holdings: readonly ClassHolding[],
) {
  const total = classes.reduce((sum, { capital }) => sum + capital.value!, 0n);
  const components = classes.map(({ id, name, capital }) => ({
    id,
    name,
    weight: reduce(capital.value!, total),
    share: holdings.find((row) => row.id === id)?.share.value ?? null,
  }));
  return { components, weighted: weightedClasses(components) };
}

function weightedClasses(
  components: readonly { weight: Ratio; share: Band | null }[],
) {
  if (components.some(({ share }) => share === null)) return null;
  const at = (bound: keyof Band) =>
    add(
      components.map(({ weight, share }) => {
        const { numerator, denominator } = share![bound];
        return reduce(
          weight.numerator * numerator,
          weight.denominator * denominator,
        );
      }),
    );
  return { value: at("value"), min: at("min"), max: at("max") };
}
