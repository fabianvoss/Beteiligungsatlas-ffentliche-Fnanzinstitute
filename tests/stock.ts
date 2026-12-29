import { atlas as current } from "../src/model.ts";
import type { ViewStake } from "../src/views.ts";

type Atlas = typeof current;
export function institutionId(atlas: Atlas, name: string) {
  const match = atlas.graph.institutions.filter((n) => n.short === name);
  if (match.length !== 1) throw new Error("Unclear institution: " + name);
  return match[0].id;
}

// The public calculation is the oracle for the browser presentation, not the
// UI's computed notes or rendered DOM. Exact out-of-band arithmetic examples
// remain in holdings.spec.ts and the domain suite.
export function omitted(names: string[]) {
  if (!names.length) return "";
  const listed = new Intl.ListFormat("de").format(names);
  if (names.length === 1 || (names.length === 2 && listed.length <= 45))
    return "Ohne " + listed + ".";
  return (
    "Ohne " +
    names[0] +
    " und " +
    (names.length === 2 ? "eine" : names.length - 1) +
    " weitere."
  );
}
function displayedNumber(stake: ViewStake) {
  const share =
    stake.total.state === "offen" && stake.known.state === "berechnet"
      ? stake.known
      : stake.total;
  if (share.state !== "berechnet") return share.state;
  if (share.exact && share.value.numerator === share.value.denominator)
    return "100 %";
  if (share.bp === 0 && share.value.numerator > 0n) return "0,01 %";
  return (
    (share.bp / 100).toLocaleString("de-DE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + " %"
  );
}
export function assetExpectation(atlas: Atlas, id: string) {
  const { stakes, supported, skipped } = atlas.assetsNet(id);
  const own = [...stakes, ...supported];
  const short = (id: string) => atlas.profile(id).short;
  const without = omitted([...skipped.above, ...skipped.below].map(short));
  return {
    without,
    description: [
      without,
      "Rechnerischer Anteil, kein Anspruch auf Auszahlung.",
    ]
      .filter(Boolean)
      .join(" "),
    lines: own.length,
    figures: stakes.length + supported.filter((s) => s.open).length,
    members: [
      ...new Set([id, ...own.flatMap((l) => [l.source, l.target])]),
    ].map(short),
    owners: own.filter((l) => l.target === id).length,
    stakeValues: stakes.map(displayedNumber),
  };
}

// Keep an established way while it still covers at least as many stations.
// A newly researched intermediate may now be omitted, so select a real
// alternative of the same (or greater) complexity, never a shorter one.
export function assetWay(
  atlas: Atlas,
  from: string,
  preferred: string,
  minimum: number,
) {
  const id = institutionId(atlas, from);
  const candidates = atlas
    .assetsNet(id)
    .stakes.filter((s) => s.source === id)
    .map((s) => ({
      target: atlas.profile(s.target).short,
      members: new Set(s.steps.flatMap((step) => [step.from, step.to])).size,
    }))
    .filter((s) => s.members >= minimum);
  const candidate =
    candidates.find((s) => s.target === preferred) ??
    candidates.sort(
      (a, b) => a.members - b.members || a.target.localeCompare(b.target, "de"),
    )[0];
  if (!candidate) throw new Error("No suitable way from " + from);
  return candidate;
}

/** Partition the union of the original sample and extra suitable candidates. */
export function sampleWayIds(
  eligible: { id: string; index: number }[],
  every: number,
  extraEvery: number,
  each: number,
) {
  const selected = eligible
    .filter(({ index }, i) => index % every === 0 || i % extraEvery === 0)
    .map(({ id }) => id);
  const parts = Math.ceil(selected.length / each);
  return Array.from({ length: parts }, (_, part) => ({
    part,
    ids: selected.filter((_, i) => i % parts === part),
  }));
}

/** One scalar survey per institution; never retain the much larger view nets. */
export function waySurvey(atlas: Pick<Atlas, "assetsNet" | "influenceNet">) {
  const remembered = new Map<
    string,
    { canSwitch: boolean; assets: number; influence: number }
  >();
  return (id: string) => {
    const known = remembered.get(id);
    if (known) return known;
    const assets = atlas.assetsNet(id),
      influence = atlas.influenceNet(id);
    const canSwitch = assets.differs || influence.differs;
    const count = (net: typeof assets) =>
      canSwitch
        ? net.stakes.length + net.supported.filter((s) => s.open).length
        : 0;
    const result = {
      canSwitch,
      assets: count(assets),
      influence: count(influence),
    };
    remembered.set(id, result);
    return result;
  };
}

/** One accessible line per calculated stake or supporting relationship. */
export function calculatedLineCount(
  atlas: Pick<Atlas, "assetsNet" | "influenceNet">,
  id: string,
  sight: "Einfluss" | "Vermögen",
) {
  const net =
    sight === "Einfluss" ? atlas.influenceNet(id) : atlas.assetsNet(id);
  return net.stakes.length + net.supported.length;
}

/** All indirect profile rows, including a holder who is also an investment. */
export function indirectShareLabels(
  atlas: Pick<Atlas, "capitalChains" | "profile">,
  id: string,
) {
  const { holders, investments } = atlas.capitalChains(id);
  return [...holders, ...investments]
    .filter((other) => other.indirect)
    .map((other) => atlas.profile(other.id).short)
    .sort();
}
