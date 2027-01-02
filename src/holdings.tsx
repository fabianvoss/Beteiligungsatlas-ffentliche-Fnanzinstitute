import { useId } from "react";
import { Coins, Vote } from "lucide-react";
import { atlas, sightNames, sightNotes, type Sight } from "./model.ts";
import { Skip } from "./skip.tsx";
import { hasAssociationContext } from "./association-presentation.tsx";
import { brief } from "./share-view.tsx";
import type { RelationshipKind } from "./atlas.ts";
import { unsettled } from "./shares.ts";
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
  /** The same as a number in percent, null if open. */
  share: number | null;
  before?: string;
  after?: string;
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
export type TotalNet = { lines: TotalLine[] };

function lineOf(sight: Calculated, stake: ViewStake): TotalLine {
  const { source, target, indirect, elsewhere, via } = stake;
  const { least, value, bp, attributed } = brief(stake);
  const direct = stake.holders.includes(source);
  return {
    source,
    target,
    stake,
    steps: stake.steps,
    value,
    share: bp === null ? null : bp / 100,
    before: least ? "mindestens" : undefined,
    after: stake.unknownHolders
      ? "Halter nicht bekannt"
      : stake.openClassAllocation
        ? "Klassenzuordnung offen"
        : attributed
          ? "inkl. zugerechneter"
          : undefined,
    title:
      `${short(source)} → ${short(target)} · ` +
      (sight === "influence" ? "Einfluss " : "Gesamtanteil ") +
      (least ? "mindestens " : "") +
      value +
      (stake.unknownHolders
        ? " · Halter nicht bekannt"
        : attributed
          ? " inkl. zugerechneter Anteile"
          : "") +
      (stake.openClassAllocation ? " · Klassenzuordnung offen" : "") +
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
    share: null,
    title: `${short(source)} → ${short(target)} · ${kind}`,
    recorded: id,
    steps: open
      ? [{ from: source, to: target, share: unsettled, id }]
      : undefined,
    kind,
    style: "recorded",
  };
}

/** Two names appear together only where they fit into one line on a phone. */
function without(names: string[]) {
  const all = listing.format(names);
  const more = names.length - 1;
  return more > 1 || (more && all.length > 45)
    ? `Ohne ${names[0]} und ${more > 1 ? more : "eine"} weitere.`
    : `Ohne ${all}.`;
}

const calculate = (sight: Calculated, id: string) =>
  sight === "influence" ? atlas.influenceNet(id) : atlas.assetsNet(id);

type SightNet = {
  net: TotalNet;
  /** What the figures mean and, if anyone, who is left out. */
  notes: string[];
  context?: NetView;
};
function sightNet(sight: Calculated, view: NetView): SightNet {
  const { stakes, skipped, supported } = view;
  const lines = [
    ...stakes.map((s) => lineOf(sight, s)),
    ...supported.map(supportOf),
  ];
  const shown = new Set(
    lines.flatMap(({ source, target }) => [source, target]),
  );
  const omitted = [...new Set([...skipped.above, ...skipped.below])].filter(
    (id) => !shown.has(id),
  );
  const left = omitted.length ? without(omitted.map(short)) : "";
  return {
    notes: [...(left ? [left] : []), sightNotes[sight]],
    ...(hasAssociationContext(view) && { context: view }),
    net: {
      lines,
    },
  };
}

/** Both views of the focused institution, unless neither shows anything indirect. */
export function sightNets(
  id: string,
): Record<Calculated, SightNet> | undefined {
  const influence = calculate("influence", id);
  const assets = calculate("assets", id);
  if (
    !influence.differs &&
    !assets.differs &&
    !hasAssociationContext(influence) &&
    !hasAssociationContext(assets)
  )
    return undefined;
  return {
    influence: sightNet("influence", influence),
    assets: sightNet("assets", assets),
  };
}

const icons = { direct: Skip, influence: Vote, assets: Coins };

/** One button that steps through the views. */
export function SightButton({
  sight,
  notes,
  change,
  context,
}: {
  sight: Sight;
  /** Belonging to the shown view. */
  notes: string[];
  change: () => void;
  context?: () => void;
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
          {context ? (
            <button className="association-context" onClick={context}>
              Besondere Quoten
            </button>
          ) : (
            notes.map((note) => <span key={note}>{note} </span>)
          )}
        </p>
      )}
    </div>
  );
}
