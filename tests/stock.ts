import type { atlas as current } from "../src/model.ts";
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
function omitted(names: string[]) {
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
  const links = [...stakes, ...supported];
  const short = (id: string) => atlas.profile(id).short;
  const visible = new Set(links.flatMap((l) => [l.source, l.target]));
  const without = omitted(
    [...new Set([...skipped.above, ...skipped.below])]
      .filter((id) => !visible.has(id))
      .map(short),
  );
  return {
    without,
    description: [
      without,
      "Rechnerischer Anteil, kein Anspruch auf Auszahlung.",
    ]
      .filter(Boolean)
      .join(" "),
    lines: links.length,
    figures: stakes.length + supported.filter((s) => s.open).length,
    members: [...new Set([id, ...visible])].map(short),
    owners: links.filter((l) => l.target === id).length,
    stakeValues: stakes.map(displayedNumber),
  };
}

/** The public profile contains one row per indirect relationship, even if an
 * institution occurs in both directions. */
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

/** One accessible line per stake or supporting relationship. */
export function calculatedLineCount(
  atlas: Pick<Atlas, "assetsNet" | "influenceNet">,
  id: string,
  sight: "Einfluss" | "Vermögen",
) {
  const net =
    sight === "Einfluss" ? atlas.influenceNet(id) : atlas.assetsNet(id);
  return net.stakes.length + net.supported.length;
}

/** A researched relationship may gain or lose its capital participation. */
export function assetStakeValue(atlas: Atlas, source: string, target: string) {
  const sourceId = institutionId(atlas, source);
  const targetId = institutionId(atlas, target);
  const stake = atlas
    .assetsNet(sourceId)
    .stakes.find(
      (stake) => stake.source === sourceId && stake.target === targetId,
    );
  return stake ? displayedNumber(stake) : undefined;
}
