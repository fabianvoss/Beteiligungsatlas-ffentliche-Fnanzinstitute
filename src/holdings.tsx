import { useId } from "react";
import { Circle as Off, CircleCheck as On } from "lucide-react";
import { atlas, indirectLabel } from "./model.ts";
import { usePhone } from "./phone.ts";
import { Skip } from "./skip.tsx";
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
  /** Missing where a Trägerschaft comes without a share. */
  value?: string;
  before?: string;
  after?: string;
  title: string;
  /** The recorded relationship, if there is nothing to calculate. */
  recorded?: string;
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

function supportOf(id: string): TotalLine {
  const { source, target } = atlas.relationship(id);
  const kind = "Trägerschaft";
  return {
    source,
    target,
    title: `${short(source)} → ${short(target)} · ${kind}`,
    recorded: id,
    kind,
    style: "recorded",
  };
}

const plural: Record<string, string> = {
  Kapitalbeteiligung: "Kapitalbeteiligungen",
  Mitgliedschaft: "Mitgliedschaften",
  Trägerschaft: "Trägerschaften",
};
const kindsOf = ({ stakes }: CapitalNet) =>
  new Set(stakes.flatMap(stepsOf).map((s) => basisKinds[s.basis]));

/** Two names appear together only where they fit into one line on a phone. */
function without(names: string[]) {
  const all = listing.format(names);
  const more = names.length - 1;
  return more > 1 || (more && all.length > 45)
    ? `Ohne ${names[0]} und ${more > 1 ? more : "eine"} weitere.`
    : `Ohne ${all}.`;
}

/** The owners at the end of the chain, all holdings and any Träger without a share, unless nothing is indirect. */
export function totalNet(
  id: string,
  hidden: string[],
): { net: TotalNet; note: string } | undefined {
  const { stakes, skipped, supported, differs } = atlas.capitalNet(id, hidden);
  const between = [...skipped.above, ...skipped.below];
  if (!differs) return undefined;
  /** The hidden kinds that this net would rest on as well. */
  const missing = [...kindsOf(atlas.capitalNet(id))]
    .filter((kind) => hidden.includes(kind))
    .map((kind) => plural[kind]);
  const lines = [...stakes.map(lineOf), ...supported.map(supportOf)];
  const above = lines.filter((l) => l.target === id).map((l) => l.source);
  return {
    note: [
      ...(between.length ? [without(between.map(short))] : []),
      ...(missing.length ? [`Ohne ${listing.format(missing)} gerechnet.`] : []),
    ].join(" "),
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

export function IndirectToggle({
  active,
  note,
  change,
}: {
  active: boolean;
  /** Who is left out while active, if anybody. */
  note: string;
  change: (active: boolean) => void;
}) {
  const hint = useId();
  const phone = usePhone();
  const Icon = active ? On : Off;
  return (
    <div className="holdings">
      <button
        aria-pressed={active}
        aria-label={indirectLabel}
        aria-describedby={active && note ? hint : undefined}
        onClick={() => change(!active)}
      >
        {phone ? (
          <Skip />
        ) : (
          <>
            <Icon size={16} /> {indirectLabel}
          </>
        )}
      </button>
      {active && note && <p id={hint}>{note}</p>}
    </div>
  );
}
