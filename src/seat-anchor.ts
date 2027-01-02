import officialPoints from "../data/ortspunkte-2025-12-31.json" with { type: "json" };
import type { loadAtlas } from "./atlas.ts";
import { atlas } from "./model.ts";
import type { Point } from "./point.ts";
import { direction, projectDirection, type SeatDirection } from "./sky.ts";

// Synthetic builds can replace the imported data with an empty object.
const points = new Map(Object.entries(officialPoints.places ?? {}));

type SeatAnchor =
  | { kind: "place"; point: Point; places: number }
  | { kind: "fallback"; point: Point | undefined; missing: string[] };

/** A direction only uses the official points if all recorded seats resolve. */
export function seatAnchor(
  model: Pick<ReturnType<typeof loadAtlas>, "landsOf" | "profile">,
  id: string,
): SeatAnchor {
  const { kind, seats } = model.profile(id);
  const missing: string[] = [];
  if (kind !== "Land" && seats?.value) {
    const municipalities = new Set<string>();
    let longitude = 0;
    let latitude = 0;
    for (const seat of new Set(seats.value.split(/, | und /))) {
      const at = points.get(seat);
      if (!at) {
        missing.push(seat);
        continue;
      }
      if (municipalities.has(at.ags)) continue;
      municipalities.add(at.ags);
      longitude += at.longitude;
      latitude += at.latitude;
    }
    const places = municipalities.size;
    if (places && !missing.length)
      return {
        kind: "place",
        point: projectDirection(longitude / places, latitude / places),
        places,
      };
  }
  return { kind: "fallback", point: direction(model.landsOf(id)), missing };
}

/** The seat directions of the active atlas, including the Länder fallback. */
export const seatDirection: SeatDirection = (id) => seatAnchor(atlas, id).point;
