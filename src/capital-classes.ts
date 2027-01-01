import type { Band } from "./owner-partition.ts";
import { add, equal, greater, reduce, whole } from "./shares.ts";

type Ratio = Band["value"];
type CapitalClass = {
  id: string;
  name: string;
  capital: { value: bigint | null };
};
type ClassHolding = { id: string; share: { value: Band | null } };
type Allocation = {
  onward: readonly string[];
  shares: { value: readonly { id: string; part: Ratio }[] | null };
};
type AllocationEdge = {
  id: string;
  source: string;
  target: string;
  classAllocations?: readonly Allocation[];
};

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

export function validateClassAllocations(
  edge: AllocationEdge,
  classes: readonly CapitalClass[] | undefined,
  byId: ReadonlyMap<string, AllocationEdge>,
) {
  const ids = new Set(classes?.map(({ id }) => id));
  const paths = new Set<string>();
  for (const { onward, shares } of edge.classAllocations ?? []) {
    if (!ids.size)
      throw Error("Klassenzuordnung ohne Kapitalklassen: " + edge.id);
    const key = JSON.stringify(onward);
    if (paths.has(key)) throw Error("Doppelte Klassenzuordnung: " + edge.id);
    paths.add(key);
    let target = edge.target;
    const visited = new Set([edge.source, target]);
    for (const id of onward) {
      const step = byId.get(id);
      if (!step || step.source !== target || visited.has(step.target))
        throw Error("Ungültiger Weg der Klassenzuordnung: " + edge.id);
      target = step.target;
      visited.add(target);
    }
    if (!shares.value) continue;
    const assigned = new Set(shares.value.map(({ id }) => id));
    if (
      assigned.size !== shares.value.length ||
      [...assigned].some((id) => !ids.has(id)) ||
      !equal(add(shares.value.map(({ part }) => part)), whole)
    )
      throw Error("Ungültige Aufteilung der Kapitalklassen: " + edge.id);
  }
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

/** Use the most specific proved onward path, with no default to an institution's overall quote. */
export function classesOnPath(
  edges: readonly AllocationEdge[],
  start: number,
  classes: ReturnType<typeof classInterest>["components"],
) {
  const allocation = edges[start]?.classAllocations
    ?.filter(({ onward }) =>
      onward.every((id, index) => edges[start + index + 1]?.id === id),
    )
    .sort((a, b) => b.onward.length - a.onward.length)[0]?.shares.value;
  if (!allocation) return undefined;
  const components = allocation.map(({ id, part }) => ({
    ...classes.find((share) => share.id === id)!,
    weight: part,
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
