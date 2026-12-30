// The current strict browser limits, until the growth rule is decided in #157.
type Stock = "recorded" | "grown";

export const closestLimit = (stock: Stock) => (stock === "recorded" ? 40 : 80);

export const withinClosestLimit = (zoom: number, stock: Stock) =>
  Number.isFinite(zoom) && zoom < closestLimit(stock);
