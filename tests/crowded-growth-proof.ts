import { hubDegree } from "../src/sizes.ts";
import type { Star } from "../src/stars.ts";

const mean = (stars: readonly Star[], hub: boolean) => {
  const members = stars.filter((s) => s.degree >= hubDegree === hub);
  return members.reduce((sum, s) => sum + s.size, 0) / members.length;
};

/** A controlled, per-ID crowding witness on copied data only. The roomier
 * counterpart uses precisely the same fixed sky, names and degree ordering;
 * only the pixel fit changes. The old absolute early-growth threshold stays
 * mandatory on real data and whenever a low hub does not recover. */
export function crowdedEarlyGrowth(
  actual: readonly Star[],
  roomier: readonly Star[],
  actualStock: number,
  fit: number,
  roomyFit: number,
) {
  const low = actual.filter((s) => s.degree >= hubDegree && s.size <= 10);
  const roomyById = new Map(roomier.map((s) => [s.id, s]));
  const recovered = low.map((s) => ({
    id: s.id,
    constrained: s.size,
    roomy: roomyById.get(s.id)?.size,
  }));
  const same =
    actual.length === roomier.length &&
    roomyById.size === actual.length &&
    new Set(actual.map((s) => s.id)).size === actual.length &&
    actual.every((s, i) => {
      const t = roomier[i];
      return (
        s.id === t?.id && s.degree === t.degree && s.x === t.x && s.y === t.y
      );
    });
  const constrainedHub = mean(actual, true);
  const constrainedOther = mean(actual, false);
  const roomyHub = mean(roomier, true);
  const roomyOther = mean(roomier, false);
  return {
    qualifies:
      actual.length > actualStock &&
      same &&
      Number.isFinite(fit) &&
      Number.isFinite(roomyFit) &&
      fit > 0 &&
      roomyFit > fit &&
      low.length > 0 &&
      actual.some((s) => s.degree >= hubDegree && s.size > 10) &&
      constrainedHub > constrainedOther &&
      constrainedOther < 1 &&
      roomyHub > 10 &&
      roomyOther < 1 &&
      recovered.every(
        (p) => p.roomy !== undefined && p.roomy > 10 && p.roomy > p.constrained,
      ),
    constrainedHub,
    constrainedOther,
    roomyHub,
    roomyOther,
    recovered,
  };
}
