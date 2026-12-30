import { add, greater, reduce, whole, type Share } from "./shares.ts";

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
 * association completion flag, not the institution's research status.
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
  const product = (part: keyof Band) =>
    reduce(
      path[part].numerator * factor[part].numerator,
      path[part].denominator * factor[part].denominator,
    );
  return { value: product("value"), min: product("min"), max: product("max") };
}
