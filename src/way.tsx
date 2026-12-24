import { useEffect, useRef } from "react";
import { ArrowRight, ChevronRight } from "lucide-react";
import { atlas, date, percent, sightNames, sightNotes } from "./model.ts";
import { category } from "./symbols.ts";
import { Name, type Select } from "./links.tsx";
import { ShareCalculation, brief } from "./share-view.tsx";
import type { Calculated } from "./holdings.tsx";
import { equal, type Share } from "./shares.ts";
import type { ViewStake, WayStep } from "./views.ts";

const short = (id: string) => atlas.profile(id).short;
const listing = new Intl.ListFormat("de");

/** A share as published or laid down, "offen" if not proven. */
const figure = (share: Share) =>
  share.state === "berechnet" ? percent(share.bp) : "offen";
function stepFigure({ id, share }: WayStep) {
  if (!share) return "Treuhand";
  const { associationShare } = atlas.relationship(id);
  return share.state === "berechnet" && associationShare?.value?.fraction
    ? associationShare.value.fraction
    : figure(share);
}

/** Every institution on the way below all that hold it. */
function stations(steps: WayStep[]) {
  const ids = [...new Set(steps.flatMap((s) => [s.from, s.to]))];
  /** The longest way from the top, cut off where holdings run in a circle. */
  const level = (id: string, seen: Set<string>): number =>
    Math.max(
      0,
      ...steps
        .filter((s) => s.to === id && !seen.has(s.from))
        .map((s) => level(s.from, new Set([...seen, id])) + 1),
    );
  const levels = new Map(ids.map((id) => [id, level(id, new Set())]));
  return ids.sort((a, b) => levels.get(a)! - levels.get(b)!);
}

/** The way from one institution down to another, instead of the net. */
export function Way({
  stake,
  calculation,
}: {
  stake: ViewStake;
  calculation: () => void;
}) {
  const ids = stations(stake.steps);
  const onward = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Whoever came by keyboard stays with it, here and back in the net.
    const before = document.activeElement as HTMLElement | SVGElement | null;
    onward.current!.focus({ preventScroll: true });
    return () => {
      // Also from the arrow that led back, but not from the search.
      const now = document.activeElement;
      if (now === document.body || now?.matches(".preview .back"))
        before?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <section
      className="way"
      aria-label={`Weg von ${short(stake.source)} zu ${short(stake.target)}`}
    >
      <ol>
        {ids.map((id, i) => {
          const above = ids[i - 1];
          // The step from the station right above comes first.
          const into = stake.steps
            .filter((s) => s.to === id)
            .sort((a) => (a.from === above ? -1 : 1));
          const { Icon, color } = category(id);
          return (
            <li key={id}>
              {into.length > 0 && (
                <span className="way-steps">
                  {into.map((s) => (
                    <span
                      key={s.from}
                      className={
                        !s.share
                          ? "trust"
                          : s.share.state === "berechnet"
                            ? undefined
                            : "unsettled"
                      }
                    >
                      {s.from === above
                        ? `↓ ${stepFigure(s)}`
                        : `${stepFigure(s)} direkt von ${short(s.from)}`}
                    </span>
                  ))}
                </span>
              )}
              <span className="station">
                <i style={{ color }}>
                  <Icon size={17} />
                </i>
                <b>{short(id)}</b>
              </span>
            </li>
          );
        })}
      </ol>
      <button className="outline" ref={onward} onClick={calculation}>
        Rechenweg
      </button>
    </section>
  );
}

const half = { numerator: 1n, denominator: 2n };

/** Why something counts by influence, one sentence each. */
function reasons({ source, target, via, total, known, reasons }: ViewStake) {
  const { held, counted, blocked, openOver } = reasons!;
  const sentences = [
    "Wer mehr als 50 % an einer Gesellschaft hat, dem zählen deren Anteile voll, zusammen mit den eigenen.",
  ];
  if (via.length)
    sentences.push(
      `Treuhand belegt: Der Anteil zählt beim Treugeber, über ${listing.format(via.map(short))}.`,
    );
  else if (
    atlas.graph.relationships.some(
      (r) => r.target === source && r.kinds.includes("Treuhand"),
    )
  )
    sentences.push(
      `Treuhand: ${short(source)} hält für mehrere ohne Mehrheit. Der Anteil bleibt beim Treuhänder.`,
    );
  for (const { at, share } of held)
    sentences.push(
      `${figure(share)} an ${short(at)}: mehr als 50 %, deren Anteile zählen voll.`,
    );
  for (const { at } of [...held, ...blocked]) {
    const { stakes, type } = atlas.profile(at);
    if (stakes.basis === "Verbandsanteil")
      sentences.push(
        `An ${short(at)} zählt der Anteil am ${type === "Sparkassenzweckverband" ? "Zweckverband" : "Verband"}. Die Stimmen können davon abweichen.`,
      );
  }
  const proven = counted.filter((c) => c.share.state === "berechnet");
  if (!proven.length)
    sentences.push(
      `An ${short(target)}: offen, zum ${date(atlas.asOf)} nicht belegt.`,
    );
  else {
    const terms = proven.map(
      (c) =>
        figure(c.share) +
        (c.holder === source ? " selbst" : ` über ${short(c.holder)}`),
    );
    const exact = known.state === "berechnet" && known.exact;
    sentences.push(
      `An ${short(target)}: ${terms.join(" + ")}` +
        (terms.length > 1 ? ` ${exact ? "=" : "≈"} ${figure(known)}` : "") +
        ".",
    );
    if (total.state === "offen")
      sentences.push("Das ist mindestens belegt, der Rest ist offen.");
  }
  for (const { at, share } of blocked)
    if (share.state === "berechnet")
      sentences.push(
        equal(share.value, half)
          ? `Über ${short(at)} kommt nichts dazu: Genau 50 % sind keine Mehrheit.`
          : `Über ${short(at)} kommt nichts dazu: ${figure(share)} sind keine Mehrheit.`,
      );
  for (const id of openOver)
    sentences.push(
      `Der Weg über ${short(id)} ist nicht belegt und bleibt offen.`,
    );
  return sentences;
}

function Influence({ stake, select }: { stake: ViewStake; select: Select }) {
  const { least, value } = brief(stake);
  return (
    <>
      <h2>
        Rechenweg: {short(stake.source)} an {short(stake.target)}
      </h2>
      <p>
        Einfluss: {least && "mindestens "}
        {value}
      </p>
      <ul className="sentences">
        {reasons(stake).map((sentence) => (
          <li key={sentence}>{sentence}</li>
        ))}
      </ul>
      <h3>Beziehungen auf dem Weg</h3>
      <ol className="share-chain">
        {stake.steps.map((s) => (
          <li key={s.from + " " + s.to}>
            <span>
              <Name id={s.from} select={select} />{" "}
              <ArrowRight size={13} aria-label="zu" />{" "}
              <Name id={s.to} select={select} />
            </span>
            <button
              aria-label={`Beziehung ${short(s.from)} zu ${short(s.to)}`}
              onClick={() => select({ kind: "relationship", id: s.id })}
            >
              {stepFigure(s)} <ChevronRight size={14} />
            </button>
          </li>
        ))}
      </ol>
    </>
  );
}

/** The calculation behind a way, as a sheet of its own. */
export function WayCalculation({
  sight,
  stake,
  select,
}: {
  sight: Calculated;
  stake: ViewStake;
  select: Select;
}) {
  if (sight === "influence") return <Influence stake={stake} select={select} />;
  const { source, target, via } = stake;
  /** What the source holds itself, and what its trustees hold for it. */
  const from = [
    ...(atlas.capitalShare(source, target).paths.length ? [source] : []),
    ...via,
  ];
  return (
    <>
      <p className="note">
        {sightNames.assets}: {sightNotes.assets}
      </p>
      {via.length > 0 && (
        <p>
          Treuhand belegt: Der Anteil zählt beim Treugeber {short(source)}, über{" "}
          {listing.format(via.map(short))}.
        </p>
      )}
      {from.map((holder) => (
        <ShareCalculation
          key={holder}
          source={holder}
          target={target}
          select={select}
        />
      ))}
    </>
  );
}
