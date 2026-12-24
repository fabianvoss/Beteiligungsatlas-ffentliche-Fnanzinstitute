import { useEffect, useRef } from "react";
import { ArrowRight, ChevronRight } from "lucide-react";
import {
  associationFigure,
  atlas,
  date,
  percent,
  sightNames,
  sightNotes,
} from "./model.ts";
import { category } from "./symbols.ts";
import { Name, type Select } from "./links.tsx";
import { ShareCalculation, brief } from "./share-view.tsx";
import type { Calculated, TotalLine } from "./holdings.tsx";
import { equal, half, type Share } from "./shares.ts";
import type { ViewStake, WayStep } from "./views.ts";

const short = (id: string) => atlas.profile(id).short;
const listing = new Intl.ListFormat("de");

/** A share in percent, "offen" if not proven. */
const figure = (share: Share) =>
  share.state === "berechnet" ? percent(share.bp) : "offen";
/** The same after the fraction that a Verband lays down. */
function stepFigure({ id, share }: WayStep) {
  if (!share) return "Treuhand";
  const relationship = atlas.relationship(id);
  return share.state === "berechnet" &&
    relationship.associationShare?.value?.fraction
    ? associationFigure(relationship)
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
  line: { source, target, stake, steps = [] },
  open,
  close,
}: {
  line: TotalLine;
  /** The calculation, or the relationship if there is nothing to calculate. */
  open: () => void;
  close: () => void;
}) {
  const ids = stations(steps);
  const elsewhere = stake?.elsewhere ?? [];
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
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      // A sheet above closes itself, and the search clears what was typed.
      if (
        e.key === "Escape" &&
        !document.querySelector("dialog") &&
        !(e.target as Element).closest(".search")
      )
        close();
    }
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [close]);
  return (
    <section
      className="way"
      aria-label={`Weg von ${short(source)} zu ${short(target)}`}
    >
      <ol>
        {ids.map((id, i) => {
          const above = ids[i - 1];
          // The step from the station right above comes first.
          const all = steps.filter((s) => s.to === id);
          const into = [
            ...all.filter((s) => s.from === above),
            ...all.filter((s) => s.from !== above),
          ];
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
      {elsewhere.length > 0 && (
        <p>
          Die Zahl im Netz gilt ohne den Teil über{" "}
          {listing.format(elsewhere.map(short))}, der dort eigens steht.
        </p>
      )}
      <button className="outline" ref={onward} onClick={open}>
        {stake ? "Rechenweg" : "Beziehung"}
      </button>
    </section>
  );
}

/** Where the share counts if a trustee holds it. */
function trustSentence({ source, via, principals }: ViewStake) {
  if (via.length)
    return (
      `Treuhand belegt: Der Anteil zählt beim Treugeber ${short(source)}, über ${listing.format(via.map(short))}.` +
      collectiveSentence(source)
    );
  if (!principals.length) return undefined;
  if (principals.length > 1)
    return `Treuhand: ${short(source)} hält für mehrere Treugeber. Der Anteil bleibt beim Treuhänder.`;
  return (
    `Treuhand: ${short(source)} hält für ${short(principals[0])}. Der Anteil zählt beim Treugeber.` +
    collectiveSentence(principals[0])
  );
}
/** Who stands behind a Treugeber that is a collective node. */
const collectiveSentence = (id: string) =>
  atlas.profile(id).collective
    ? ` Hinter ${short(id)} stehen mehrere Fonds gemeinsam, nach den Belegen hat keiner allein die Mehrheit.`
    : "";

/** Why something counts by influence, one sentence each. */
function reasons(stake: ViewStake) {
  const { source, target, total, known, reasons } = stake;
  const { held, counted, blocked, openOver } = reasons!;
  const sentences = [
    "Wer mehr als 50 % an einer Gesellschaft hat, dem zählen deren Anteile voll, zusammen mit den eigenen.",
  ];
  const trust = trustSentence(stake);
  if (trust) sentences.push(trust);
  for (const { at, share } of held)
    sentences.push(
      `${figure(share)} an ${short(at)}: mehr als 50 %, deren Anteile zählen voll.`,
    );
  for (const at of [...[...held, ...blocked].map((o) => o.at), target]) {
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
      {via.length > 0 && <p>{trustSentence(stake)}</p>}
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
