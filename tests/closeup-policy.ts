// #157: preserve the square-root envelope through 2,000 institutions. The
// historical native series first crosses it with Baden-Württemberg; interpolate
// to the historical peak at 2,129 rounded up to 100. The newer 2,197 measurement
// also fits within 100. Keep that envelope until the square-root limit
// overtakes it. This is a bound, not a zoom prediction.
export function closestLimit(count: number) {
  const baseline = 1.65 * Math.sqrt(count);
  if (count <= 2000) return baseline;
  const start = 1.65 * Math.sqrt(2000);
  const dense = start + (100 - start) * Math.min(1, (count - 2000) / 129);
  return Math.max(baseline, dense);
}

export const withinClosestLimit = (zoom: number, count: number) =>
  Number.isFinite(zoom) && zoom > 0 && zoom < closestLimit(count);
