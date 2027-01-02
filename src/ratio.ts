export type Ratio = { numerator: bigint; denominator: bigint };
export const none: Ratio = { numerator: 0n, denominator: 1n };
export const whole: Ratio = { numerator: 1n, denominator: 1n };
export const half: Ratio = { numerator: 1n, denominator: 2n };
export function reduce(numerator: bigint, denominator: bigint): Ratio {
  let [a, b] = [numerator, denominator];
  while (b) [a, b] = [b, a % b];
  return { numerator: numerator / a, denominator: denominator / a };
}
/** Equal denominators first, because shortening every step is slow with many paths. */
export function add(ratios: Ratio[]) {
  const parts = new Map<bigint, bigint>();
  for (const { numerator, denominator } of ratios)
    parts.set(denominator, (parts.get(denominator) ?? 0n) + numerator);
  return [...parts].reduce(
    (total, [denominator, numerator]) =>
      reduce(
        total.numerator * denominator + numerator * total.denominator,
        total.denominator * denominator,
      ),
    none,
  );
}
export const multiply = (ratios: Ratio[]) =>
  reduce(
    ratios.reduce((all, r) => all * r.numerator, 1n),
    ratios.reduce((all, r) => all * r.denominator, 1n),
  );

export const equal = (a: Ratio, b: Ratio) =>
  a.numerator === b.numerator && a.denominator === b.denominator;
export const greater = (a: Ratio, b: Ratio) =>
  a.numerator * b.denominator > b.numerator * a.denominator;
