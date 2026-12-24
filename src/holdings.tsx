import { useId } from "react";
import { Coins, Vote } from "lucide-react";
import { atlas, sightNames, sightNotes, type Sight } from "./model.ts";
import { Skip } from "./skip.tsx";
import { brief } from "./share-view.tsx";
import type { Circle } from "./layout.ts";
import type { RelationshipKind } from "./atlas.ts";
import { basisKinds, unsettled } from "./shares.ts";
import type { NetView, ViewStake, WayStep } from "./views.ts";

/** The two views beside the direct net. */
export type Calculated = Exclude<Sight, "direct">;
const short = (id: string) => atlas.profile(id).short;
const listing = new Intl.ListFormat("de");

/** The share between the focused institution and an owner or a holding. */
export type TotalLine = {
  source: string;
  target: string;
  /** Missing where a Trägerschaft can have no share. */
  value?: string;
  before?: string;
  after?: string[];
  title: string;
  /** The recorded relationship, if there is nothing to calculate. */
  recorded?: string;
  /** The way from the source down to the target, unless no share is possible. */
  steps?: WayStep[];
  /** The calculation behind the figure. */
  stake?: ViewStake;
  /** What the share rests on. */
  kind: RelationshipKind;
  /** Solid if held directly, dashed as soon as others stand between, dotted if not proven. */
  style: "recorded" | "computed" | "unproven";
};
export type TotalNet = { circle: Circle; lines: TotalLine[] };

function lineOf(sight: Calculated, id: string, stake: ViewStake): TotalLine {
  const { source, target, indirect, elsewhere, via } = stake;
  const { least, value, attributed } = brief(stake);
  const direct = stake.holders.includes(source);
  const after = [
    ...(via.length ? [`über ${listing.format(via.map(short))}`] : []),
    ...(sight === "influence" && target === id && atlas.trustOf(source)
      ? ["Treuhänder"]
      : []),
    ...(attributed ? ["inkl. zugerechneter"] : []),
  ];
  return {
    source,
    target,
    stake,
    steps: stake.steps,
    value,
    before: least ? "mindestens" : undefined,
    after,
    title:
      `${short(source)} → ${short(target)} · ` +
      (sight === "influence" ? "Einfluss " : "Gesamtanteil ") +
      (least ? "mindestens " : "") +
      value +
      (attributed ? " inkl. zugerechneter Anteile" : "") +
      (!indirect
        ? ", nur unmittelbar"
        : direct
          ? ", unmittelbar und mittelbar"
          : ", nur mittelbar") +
      (via.length ? `, über ${listing.format(via.map(short))}` : "") +
      (elsewhere.length
        ? `, ohne den Teil über ${listing.format(elsewhere.map(short))}`
        : ""),
    kind: stake.kind,
    style: indirect ? "computed" : stake.proven ? "recorded" : "unproven",
  };
}

function supportOf({
  id,
  source,
  target,
  open,
}: NetView["supported"][number]): TotalLine {
  const kind = "Trägerschaft";
  return {
    source,
    target,
    value: open ? "offen" : undefined,
    title: `${short(source)} → ${short(target)} · ${kind}`,
    recorded: id,
    steps: open
      ? [{ from: source, to: target, share: unsettled, id }]
      : undefined,
    kind,
    style: "recorded",
  };
}

const plural: Record<string, string> = {
  Kapitalbeteiligung: "Kapitalbeteiligungen",
  Mitgliedschaft: "Mitgliedschaften",
  Trägerschaft: "Trägerschaften",
};
const kindsOf = ({ stakes }: NetView) =>
  new Set(
    stakes
      .flatMap((s) => s.steps)
      .filter((s) => s.share)
      .map((s) => basisKinds[atlas.profile(s.to).stakes.basis]),
  );

/** Two names appear together only where they fit into one line on a phone. */
function without(names: string[]) {
  const all = listing.format(names);
  const more = names.length - 1;
  return more > 1 || (more && all.length > 45)
    ? `Ohne ${names[0]} und ${more > 1 ? more : "eine"} weitere.`
    : `Ohne ${all}.`;
}

const calculate = (sight: Calculated, id: string, hidden: string[]) =>
  sight === "influence"
    ? atlas.influenceNet(id, hidden)
    : atlas.assetsNet(id, hidden);

export type SightNet = {
  net: TotalNet;
  /** What the figures mean and, if anyone, who is left out. */
  notes: string[];
};
function sightNet(
  sight: Calculated,
  id: string,
  hidden: string[],
  view: NetView,
): SightNet {
  const { stakes, skipped, supported } = view;
  const between = [...skipped.above, ...skipped.below];
  /** The hidden kinds that this net would rest on as well. */
  const missing = hidden.length
    ? [...kindsOf(calculate(sight, id, []))]
        .filter((kind) => hidden.includes(kind))
        .map((kind) => plural[kind])
    : [];
  const lines = [
    ...stakes.map((s) => lineOf(sight, id, s)),
    ...supported.map(supportOf),
  ];
  const above = lines.filter((l) => l.target === id).map((l) => l.source);
  const keepers = sight === "influence" ? atlas.keepers(id, hidden) : [];
  const left = [
    ...(keepers.length
      ? [
          `Anteile bleiben hier bei ${keepers.length > 1 ? "den Treuhändern" : "dem Treuhänder"} ${listing.format(keepers.map(short))}.`,
        ]
      : []),
    ...(between.length ? [without(between.map(short))] : []),
    ...(missing.length ? [`Ohne ${listing.format(missing)} gerechnet.`] : []),
  ].join(" ");
  return {
    notes: [...(left ? [left] : []), sightNotes[sight]],
    net: {
      circle: {
        above,
        below: lines
          .filter((l) => l.source === id && !above.includes(l.target))
          .map((l) => l.target),
      },
      lines,
    },
  };
}

/** Both views of the focused institution, unless neither shows anything indirect. */
export function sightNets(
  id: string,
  hidden: string[],
): Record<Calculated, SightNet> | undefined {
  const influence = calculate("influence", id, hidden);
  const assets = calculate("assets", id, hidden);
  if (!influence.differs && !assets.differs) return undefined;
  return {
    influence: sightNet("influence", id, hidden, influence),
    assets: sightNet("assets", id, hidden, assets),
  };
}

const icons = { direct: Skip, influence: Vote, assets: Coins };

/** One button that steps through the views. */
export function SightButton({
  sight,
  notes,
  change,
}: {
  sight: Sight;
  /** Belonging to the shown view. */
  notes: string[];
  change: () => void;
}) {
  const hint = useId();
  const Icon = icons[sight];
  const label = "Ansicht: " + sightNames[sight];
  return (
    <div className="holdings">
      <button
        className={sight === "direct" ? undefined : "on"}
        aria-label={label}
        title={label}
        aria-describedby={notes.length ? hint : undefined}
        onClick={change}
      >
        <Icon size={18} />
        <span className="on-wide">{sightNames[sight]}</span>
      </button>
      {notes.length > 0 && (
        <p id={hint}>
          {notes.map((note) => (
            <span key={note}>{note} </span>
          ))}
        </p>
      )}
    </div>
  );
}
