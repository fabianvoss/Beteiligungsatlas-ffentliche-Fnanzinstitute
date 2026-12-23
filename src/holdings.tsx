import { useId } from "react";
import { Circle as Off, CircleCheck as On } from "lucide-react";
import { atlas, indirectLabel } from "./model.ts";
import { brief } from "./share-view.tsx";
import type { Circle } from "./layout.ts";
import type { RelationshipKind } from "./atlas.ts";
import { basisKinds, type CapitalNet } from "./shares.ts";

type Stake = CapitalNet["stakes"][number];
const short = (id: string) => atlas.profile(id).short;
const listing = new Intl.ListFormat("de");

/** The total share between the focused institution and an owner or a holding. */
export type TotalLine = {
  source: string;
  target: string;
  value: string;
  before?: string;
  after?: string;
  title: string;
  /** What the share rests on. */
  kind: RelationshipKind;
  /** Solid if held directly, dashed as soon as others stand between, dotted if not proven. */
  style: "recorded" | "computed" | "unproven";
};
export type TotalNet = { circle: Circle; lines: TotalLine[] };

const stepsOf = ({ share }: Stake) => share.paths.flatMap((p) => p.steps);
const isProven = (step: ReturnType<typeof stepsOf>[number]) =>
  atlas.relationship(step.id).kinds.includes(basisKinds[step.basis]);

function lineOf(stake: Stake): TotalLine {
  const { source, target, share, indirect, partial, elsewhere } = stake;
  const { value, attributed, ...shown } = brief(share);
  const least = shown.least || partial;
  const steps = stepsOf(stake);
  const direct = share.paths.some((p) => p.steps.length === 1);
  return {
    source,
    target,
    value,
    before: least ? "mindestens" : undefined,
    after: attributed ? "inkl. zugerechneter" : undefined,
    title:
      `${short(source)} → ${short(target)} · Gesamtanteil ` +
      (least ? "mindestens " : "") +
      value +
      (attributed ? " inkl. zugerechneter Anteile" : "") +
      (!indirect
        ? ", nur unmittelbar"
        : direct
          ? ", unmittelbar und mittelbar"
          : ", nur mittelbar") +
      (elsewhere.length
        ? `, ohne den Teil über ${listing.format(elsewhere.map(short))}`
        : ""),
    // Whatever is not capital sets the color, so that it is not mistaken for capital.
    kind:
      steps
        .map((s) => basisKinds[s.basis])
        .find((kind) => kind !== "Kapitalbeteiligung") ?? "Kapitalbeteiligung",
    style: indirect
      ? "computed"
      : steps.every(isProven)
        ? "recorded"
        : "unproven",
  };
}

const plural: Record<string, string> = {
  Kapitalbeteiligung: "Kapitalbeteiligungen",
  Mitgliedschaft: "Mitgliedschaften",
  Trägerschaft: "Trägerschaften",
};
const kindsOf = ({ stakes }: CapitalNet) =>
  new Set(stakes.flatMap(stepsOf).map((s) => basisKinds[s.basis]));

function without(names: string[]) {
  return names.length > 2
    ? `Ohne ${names[0]} und ${names.length - 1} weitere.`
    : `Ohne ${listing.format(names)}.`;
}

/** The owners at the end of the chain and all holdings, unless nothing stands between. */
export function totalNet(
  id: string,
  hidden: string[],
): { net: TotalNet; note: string } | undefined {
  const { stakes, skipped } = atlas.capitalNet(id, hidden);
  const between = [...skipped.above, ...skipped.below];
  if (!between.length) return undefined;
  /** The hidden kinds that this net would rest on as well. */
  const missing = [...kindsOf(atlas.capitalNet(id))]
    .filter((kind) => hidden.includes(kind))
    .map((kind) => plural[kind]);
  const above = stakes.filter((s) => s.target === id).map((s) => s.source);
  return {
    note: [
      without(between.map(short)),
      ...(missing.length ? [`Ohne ${listing.format(missing)} gerechnet.`] : []),
    ].join(" "),
    net: {
      circle: {
        above,
        below: stakes
          .filter((s) => s.source === id && !above.includes(s.target))
          .map((s) => s.target),
      },
      lines: stakes.map(lineOf),
    },
  };
}

export function IndirectToggle({
  active,
  note,
  change,
}: {
  active: boolean;
  /** Who is left out while active. */
  note: string;
  change: (active: boolean) => void;
}) {
  const hint = useId();
  const Icon = active ? On : Off;
  return (
    <div className="holdings">
      <button
        aria-pressed={active}
        aria-describedby={active ? hint : undefined}
        onClick={() => change(!active)}
      >
        <Icon size={16} /> {indirectLabel}
      </button>
      {active && <p id={hint}>{note}</p>}
    </div>
  );
}
