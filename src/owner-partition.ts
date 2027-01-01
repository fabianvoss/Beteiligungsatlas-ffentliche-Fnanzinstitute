import {
  add,
  basisKinds,
  greater,
  reduce,
  unsettled,
  whole,
  type Share,
} from "./shares.ts";
import type { Connection, ProfileData } from "./atlas.ts";
import { classInterest } from "./capital-classes.ts";

type Calculated = Extract<Share, { state: "berechnet" }>;
/** Unrounded ratio and its uncertainty; converted to Share by the calculation. */
export type Band = Pick<Calculated, "value" | "min" | "max">;
type Row = { id: string; proven: boolean; share: Share };
type Known = Row & { share: Calculated };
type Partition = {
  status: "partitioned";
  forward: Known[];
  terminal: { kind: "ordinary" | "unknown-holders"; factor: Band } | null;
};

type Input =
  | { kind: "Verband"; complete: boolean; rows: Row[] }
  | { kind: "ordinary-endpoint" };
const zero = { numerator: 0n, denominator: 1n };
const one: Band = { value: whole, min: whole, max: whole };

/**
 * The known holders and the distinct terminal remainder of an existing endpoint.
 * Rows come from the validated holding basis, and proven excludes contradictions
 * and any share that cannot safely pass through. complete is the validated
 * holding-basis completion flag, not an inferred proportion.
 * This decides local allocation only, not paths, circles or Treuhand.
 */
export function ownerPartition(
  input: Input,
): Partition | { status: "unresolved-rounding" } {
  if (input.kind === "ordinary-endpoint")
    return {
      status: "partitioned",
      forward: [],
      terminal: { kind: "ordinary", factor: one },
    };
  if (new Set(input.rows.map((row) => row.id)).size !== input.rows.length)
    throw Error("Doppelte Halterzeile");
  for (const { share } of input.rows)
    if (share.state === "berechnet") checkBand(share, true);
  const forward = input.rows.filter(
    (row): row is Known =>
      row.proven &&
      row.share.state === "berechnet" &&
      row.share.max.numerator > 0n,
  );
  const totals = (part: keyof Band) =>
    add(forward.map((row) => row.share[part]));
  const value = totals("value"),
    min = totals("min"),
    max = totals("max");
  // A positive remainder and a displayed known total above one cannot both be
  // assigned without a normalization decision; do not silently make one.
  const allProven = input.rows.every(
    (row) => row.proven && row.share.state === "berechnet",
  );
  const complete =
    input.complete && allProven && !greater(min, whole) && !greater(whole, max);
  if (greater(min, whole) || (!complete && greater(value, whole)))
    return { status: "unresolved-rounding" };
  if (complete) return { status: "partitioned", forward, terminal: null };
  const rest = (share: Band["value"]) =>
    greater(share, whole)
      ? zero
      : reduce(share.denominator - share.numerator, share.denominator);
  const factor = { value: rest(value), min: rest(max), max: rest(min) };
  return {
    status: "partitioned",
    forward,
    terminal:
      factor.max.numerator > 0n ? { kind: "unknown-holders", factor } : null,
  };
}

/** Apply a fractional endpoint factor to an already calculated nonnegative path. */
export function scaleBand(path: Band, factor: Band): Band {
  checkBand(path, false);
  checkBand(factor, true);
  const product = (part: keyof Band) =>
    reduce(
      path[part].numerator * factor[part].numerator,
      path[part].denominator * factor[part].denominator,
    );
  return { value: product("value"), min: product("min"), max: product("max") };
}

/** A direct holding and a terminal factor lie in [0,1]; a path's conservative upper bound may exceed one. */
function checkBand(band: Band, bounded: boolean) {
  if (
    [band.value, band.min, band.max].some(
      (r) => r.denominator <= 0n || r.numerator < 0n,
    ) ||
    greater(band.min, band.value) ||
    greater(band.value, band.max) ||
    (bounded && greater(band.max, whole))
  )
    throw Error("Ungültiger Anteilsbereich");
}

type EndpointProfile = Pick<
  ProfileData,
  "id" | "kind" | "stakes" | "structure" | "association" | "holders"
>;
/**
 * Adapter at the validated profile seam. For an ordinary endpoint the existing
 * solver decides whether to stop there; this only divides a Verband. The caller
 * still supplies the path-safe proof decision, never a reconstructed quotient.
 */
export function partitionEndpoint(
  profile: EndpointProfile,
  measure: (row: Connection) => Omit<Row, "id">,
) {
  if (profile.kind !== "Verband")
    return ownerPartition({ kind: "ordinary-endpoint" });
  const { basis, rows } = profile.stakes;
  const capital = profile.structure.rows;
  const association = profile.association;
  const sole = profile.holders.filter((r) => r.soleHolder);
  if (capital.length && association) throw Error("Mehrere Anteilsgrundlagen");
  const actualBasis = capital.length
    ? "Kapitalquote"
    : association
      ? "Verbandsanteil"
      : "Alleinige Trägerschaft";
  if (basis !== actualBasis)
    throw Error("Fehlende oder widersprüchliche Anteilsgrundlage");
  const expected = capital.length
    ? capital
    : association
      ? association.rows
      : sole;
  if (
    rows.length !== expected.length ||
    new Set(rows.map((r) => r.id)).size !== rows.length ||
    new Set(rows.map((r) => r.source)).size !== rows.length ||
    rows.some((r) => r.target !== profile.id || !expected.includes(r))
  )
    throw Error("Ungültige Halterliste der Anteilsgrundlage");
  const complete =
    basis === "Kapitalquote"
      ? profile.structure.status === "vollständig"
      : basis === "Verbandsanteil"
        ? !!association?.complete
        : rows.length > 0;
  return ownerPartition({
    kind: "Verband",
    complete,
    rows: rows.map((r) => {
      const measured = measure(r);
      // The local measured proof is necessary but never enough to cure an ambiguous or unproven relationship.
      const proven =
        measured.proven &&
        r.kinds.includes(basisKinds[basis]) &&
        !r.combined &&
        !r.associationShare?.conflict &&
        !r.capital?.conflict &&
        !r.quote?.conflict &&
        !r.capitalParticipation?.conflict;
      return { id: r.id, share: measured.share, proven };
    }),
  });
}

/** Use the same proved-owner partition separately for every class. */
export function partitionCapitalClasses(
  profile: Pick<ProfileData, "capitalClasses" | "stakes" | "structure">,
  toShare: (band: Band) => Share,
  proven: (row: Connection) => boolean,
) {
  const classes = profile.capitalClasses!;
  const holders = new Set<string>();
  const remainders = classes.map(({ id }) => {
    const partition = ownerPartition({
      kind: "Verband",
      complete: profile.structure.status === "vollständig",
      rows: profile.stakes.rows.map((row) => {
        const band = row.classStake?.components.find(
          (part) => part.id === id,
        )?.share;
        return {
          id: row.id,
          proven: !!band && proven(row),
          share: band ? toShare(band) : unsettled,
        };
      }),
    });
    if (partition.status !== "partitioned")
      throw Error("Ungeklärte Rundung der Kapitalklasse: " + id);
    for (const row of partition.forward) holders.add(row.id);
    const factor = partition.terminal?.factor ?? {
      value: zero,
      min: zero,
      max: zero,
    };
    return { id, share: { value: factor } };
  });
  const { components, weighted } = classInterest(classes, remainders);
  return {
    holders,
    components,
    residual: weighted?.max.numerator ? weighted : null,
  };
}
