// #157: preserve the square-root envelope through 2,000 institutions. The
// historical native series first crosses it with Baden-Württemberg; interpolate
// to the historical peak at 2,129 rounded up to 100. From there continue the
// square-root growth: the current mobile run at 2,747 exceeded a flat ceiling
// of 100. This is a conservative bound, not a zoom prediction.
export function closestLimit(count: number) {
  const baseline = 1.65 * Math.sqrt(count);
  if (count <= 2000) return baseline;
  if (count <= 2129) {
    const start = 1.65 * Math.sqrt(2000);
    return start + (100 - start) * ((count - 2000) / 129);
  }
  return 100 * Math.sqrt(count / 2129);
}

export const withinClosestLimit = (zoom: number, count: number) =>
  Number.isFinite(zoom) && zoom > 0 && zoom < closestLimit(count);
