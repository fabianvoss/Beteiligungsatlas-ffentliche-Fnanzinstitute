import { useId } from "react";
import { atlas } from "./model.ts";
import { brief } from "./share-view.tsx";
import type { Circle } from "./layout.ts";
import type { RelationshipKind } from "./atlas.ts";
import type { CapitalNet } from "./shares.ts";

const short = (id: string) => atlas.profile(id).short;

/** A total between the focused institution and one other. */
export type TotalLine = {
  source: string;
  target: string;
  figures: { value: string; before?: string; after?: string }[];
  /** A holding on behalf of someone else, without own capital beside it. */
  trust: boolean;
  /** Whether the figure is more than the single recorded quote. */
  calculated: boolean;
  title: string;
  /** The recorded relationships behind the figures. */
  steps: string[];
};
export type TotalNet = {
  circle: Circle;
  lines: TotalLine[];
  steps: CapitalNet["steps"];
};

function ownFigure({ share, indirect }: CapitalNet["stakes"][number]) {
  const { least, value, attributed } = brief(share);
  const direct = share.paths.some((p) => p.steps.length === 1);
  return {
    figure: {
      value,
      before: least ? "mindestens" : undefined,
      after: attributed ? "inkl. zugerechneter" : undefined,
    },
    text:
      `Gesamtanteil ${least ? "mindestens " : ""}${value}` +
      (attributed ? " inkl. zugerechneter Anteile" : "") +
      (!indirect
        ? ", nur unmittelbar"
        : direct
          ? ", unmittelbar und mittelbar"
          : ", nur mittelbar"),
  };
}
function trustFigure({ share, trustee }: CapitalNet["trusts"][number]) {
  const { least, value } = brief(share);
  const amount = (least ? "mindestens " : "") + value;
  return {
    figure: { value: amount, before: "über Treuhänder" },
    text: `über Treuhänder ${amount} (${short(trustee)})`,
  };
}

const stepsOf = ({ share }: Pick<CapitalNet["stakes"][number], "share">) =>
  share.paths.flatMap((p) => p.steps.map((s) => s.id));

/** The focused net around an institution, or why it would not show more than the direct holdings. */
export function totalNet(
  id: string,
  hidden: string[],
): { net: TotalNet } | { reason: string } {
  const isHidden = (kind: RelationshipKind) => hidden.includes(kind);
  if (isHidden("Kapitalbeteiligung"))
    return { reason: "Kapitalbeteiligungen sind ausgeblendet." };
  const { stakes, trusts: all, steps } = atlas.capitalNet(id);
  const trusts = isHidden("Treuhand") ? [] : all;
  if (!trusts.length && !stakes.some((s) => s.indirect))
    return {
      reason: stakes.length
        ? "Keine mittelbare Beteiligung erfasst."
        : "Keine Kapitalbeteiligung erfasst.",
    };
  const lines = new Map<string, TotalLine>();
  const add = (
    { source, target }: { source: string; target: string },
    { figure, text }: ReturnType<typeof ownFigure | typeof trustFigure>,
    trust: boolean,
    calculated: boolean,
    steps: string[],
  ) => {
    const key = source + " " + target;
    const line = lines.get(key);
    if (line) {
      line.figures.push(figure);
      line.steps.push(...steps);
      line.title += "; " + text;
    } else
      lines.set(key, {
        source,
        target,
        trust,
        calculated,
        steps,
        figures: [figure],
        title: `${short(source)} → ${short(target)} · ${text}`,
      });
  };
  for (const stake of stakes)
    add(stake, ownFigure(stake), false, stake.indirect, stepsOf(stake));
  for (const trust of trusts)
    add(trust, trustFigure(trust), true, true, [
      trust.connection,
      ...stepsOf(trust),
    ]);
  const above = new Set(
    [...lines.values()].filter((l) => l.target === id).map((l) => l.source),
  );
  const below = new Set(
    [...lines.values()].filter((l) => l.source === id).map((l) => l.target),
  );
  for (const { source, trustee } of trusts)
    if (source === id && !above.has(trustee)) below.add(trustee);
  const links = [
    ...steps,
    ...trusts.map((t) => ({ source: t.source, target: t.trustee })),
  ];
  return {
    net: {
      circle: {
        above: [...above],
        below: [...below].filter((other) => !above.has(other)),
        links: links.map((l) => [l.source, l.target]),
      },
      lines: [...lines.values()],
      steps,
    },
  };
}

export function HoldingsSwitch({
  total,
  reason,
  change,
}: {
  total: boolean;
  /** Why there is nothing to switch for the focused institution. */
  reason?: string;
  change: (total: boolean) => void;
}) {
  const hint = useId();
  const active = total && !reason;
  return (
    <div className="holdings">
      <div
        className="view-switch glass"
        role="group"
        aria-label="Beteiligungen"
        aria-describedby={hint}
      >
        <button aria-pressed={!active} onClick={() => change(false)}>
          Unmittelbar
        </button>
        <button
          aria-pressed={active}
          disabled={!!reason}
          aria-describedby={hint}
          onClick={() => change(true)}
        >
          Gesamt
        </button>
      </div>
      <p id={hint}>
        {reason ??
          (active
            ? "Die Summe kann über 100 % liegen, weil derselbe Anteil auf jeder Ebene erscheint."
            : "„Gesamt“ rechnet Anteile über Zwischengesellschaften und Treuhänder ein.")}
      </p>
    </div>
  );
}
