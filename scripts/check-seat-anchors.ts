import officialPoints from "../data/ortspunkte-2025-12-31.json" with { type: "json" };
import { atlas } from "../src/model.ts";
import { seatAnchor } from "../src/seat-anchor.ts";

const missing = new Map(Object.entries(officialPoints.missing));
const counts = { singleSeat: 0, multipleSeats: 0, land: 0, network: 0 };
const reasons = new Map<string, number>();
for (const { id, kind } of atlas.graph.institutions) {
  const anchor = seatAnchor(atlas, id);
  if (anchor.kind === "place") {
    counts[anchor.places === 1 ? "singleSeat" : "multipleSeats"]++;
    continue;
  }
  counts[anchor.point ? "land" : "network"]++;
  const why = anchor.missing.map(
    (seat) => missing.get(seat)?.reason ?? "placeOutsideRegister",
  );
  if (!why.length) why.push(kind === "Land" ? "landNode" : "noSeat");
  for (const reason of new Set(why))
    reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
}

console.log(
  JSON.stringify(
    {
      institutions: atlas.graph.institutions.length,
      relationships: atlas.graph.relationships.length,
      ...counts,
      fallbackReasons: Object.fromEntries(reasons),
    },
    null,
    2,
  ),
);
