import {
  AttributionDetails,
  ResidualDetails,
} from "./association-presentation.tsx";
import { useEffect, useRef, type Ref } from "react";
import { ArrowRight, ChevronRight } from "lucide-react";
import {
  atlas,
  date,
  percent,
  printedPercent,
  sightNames,
  sightNotes,
  stepFigure,
} from "./model.ts";
import { Name, type Select } from "./links.tsx";
import { ShareCalculation, ownSentence } from "./share-view.tsx";
import { brief } from "./share-figure.ts";
import type { Calculated, TotalLine } from "./net-of.ts";
import { equal, half, type Share } from "./shares.ts";
import type { ViewStake } from "./views.ts";

const short = (id: string) => atlas.profile(id).short;
const listing = new Intl.ListFormat("de");

/** A share in percent, "offen" if not proven. */
const figure = (share: Share) =>
  share.state === "berechnet" ? percent(share.bp) : "offen";

/**
 * What a way comes to, below it on the map, and what leads on to its
 * calculation.
 */
export function WayResult({
  sight,
  line: { source, target, stake, value, before, after },
  ref,
  open,
  close,
}: {
  sight: Calculated;
  line: TotalLine;
  /** The map leaves it free. */
  ref: Ref<HTMLElement>;
  /** The calculation, or the relationship if there is nothing to calculate. */
  open: () => void;
  close: () => void;
}) {
  const elsewhere = stake?.elsewhere ?? [];
  const onward = useRef<HTMLButtonElement>(null);
  // Whoever came by keyboard goes on from here into the way.
  useEffect(() => onward.current!.focus({ preventScroll: true }), []);
  const leave = useRef(close);
  useEffect(() => {
    leave.current = close;
  });
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      // A sheet above closes itself, and the search clears what was typed.
      if (
        e.key === "Escape" &&
        !e.defaultPrevented &&
        !document.querySelector("dialog[open], .data-sheet") &&
        !(e.target as Element).closest(".search")
      )
        leave.current();
    }
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, []);
  return (
    <section
      className="way"
      ref={ref}
      aria-label={`Weg von ${short(source)} zu ${short(target)}`}
    >
      {elsewhere.length > 0 && (
        <p>
          Die Zahl im Netz gilt ohne den Teil über{" "}
          {listing.format(elsewhere.map(short))}, der dort eigens steht.
        </p>
      )}
      {stake && circleSentences(stake).map((text) => <p key={text}>{text}</p>)}
      <div>
        <p className="way-result">
          <span>
            {stake
              ? sight === "influence"
                ? "Einfluss insgesamt"
                : "Gesamtanteil"
              : "Trägerschaft"}
            {after && `, ${after}`}
          </span>
          <strong>
            {before && <small>{before} </small>}
            {value}
          </strong>
        </p>
        <button className="outline" ref={onward} onClick={open}>
          {stake ? "Rechenweg" : "Beziehung"}
        </button>
      </div>
    </section>
  );
}

/** What a circle on the way does to the share, each circle named once. */
const circleSentences = ({ own, deducted, source }: ViewStake) => [
  ...new Map(
    [...own]
      .reverse()
      .map((part) => [
        [part.at, ...part.through].sort().join(" "),
        ownSentence(part, deducted ? source : undefined),
      ]),
  ).values(),
];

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
    "Wer mehr als 50 % an einer Gesellschaft hat, dem zählen deren Anteile voll, zusammen mit den eigenen. Eine belegte fehlende Stimmenmehrheit am Zweckverband verhindert die Zurechnung.",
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
    const terms = proven.map((c) => {
      const named = stake.influenceAttributions?.find(
        (a) => a.countedAtTarget && a.proof.source === c.holder,
      );
      return (
        figure(c.share) +
        (named
          ? ` laut ${named.proof.directVoting ? "gesetzlichem Stimmrecht" : "Gruppenquote"} von ${short(c.holder)}`
          : c.holder === source
            ? " selbst"
            : ` über ${short(c.holder)}`)
      );
    });
    const exact = known.state === "berechnet" && known.exact;
    sentences.push(
      `An ${short(target)}: ${terms.join(" + ")}` +
        (terms.length > 1 ? ` ${exact ? "=" : "≈"} ${figure(known)}` : "") +
        ".",
    );
    if (total.state === "offen")
      sentences.push("Das ist mindestens belegt, der Rest ist offen.");
  }
  for (const { at, share, noVotingMajority } of blocked)
    if (share.state === "berechnet")
      sentences.push(
        noVotingMajority
          ? `Über ${short(at)} kommt nichts dazu: Trotz Mehrheitsanteil besteht keine belegte Stimmenmehrheit.`
          : equal(share.value, half)
            ? `Über ${short(at)} kommt nichts dazu: Genau 50 % sind keine Mehrheit.`
            : `Über ${short(at)} kommt nichts dazu: ${figure(share)} sind keine Mehrheit.`,
      );
  for (const id of openOver)
    sentences.push(
      `Der Weg über ${short(id)} ist nicht belegt und bleibt offen.`,
    );
  for (const step of stake.steps) {
    const classes = atlas.relationship(step.id).classStake?.components;
    if (!classes) continue;
    const values = classes.map(
      ({ name, share }) =>
        `${name}: ${share?.printed ? printedPercent(share.printed) : "offen"}`,
    );
    sentences.push(
      `${short(step.from)} an ${short(step.to)}: ${values.join(", ")}. Für Einfluss zählen die Anteile gewichtet nach den Beträgen der Kapitalklassen.`,
    );
  }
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
      <AttributionDetails stake={stake} />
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
  const { least, value } = brief(stake);
  const reportedOverlap = !!stake.possibleReportedOverlap?.length;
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
      <ResidualDetails stake={stake} />
      <AttributionDetails stake={stake} />
      {(stake.deducted || reportedOverlap) && (
        <p>
          {reportedOverlap
            ? "Im Vermögensnetz "
            : `Im Netz um ${short(target)}: `}
          {least && "mindestens "}
          {value}.{stake.deducted && ` ${circleSentences(stake).join(" ")}`}
        </p>
      )}
      {(stake.unknownHolders || stake.openClassAllocation) && (
        <h3>Gesondert: rechtlicher Beteiligungsweg</h3>
      )}
      {from.map((holder) => (
        <ShareCalculation
          key={holder}
          source={holder}
          target={target}
          reportedOverlap={reportedOverlap}
          select={select}
        />
      ))}
    </>
  );
}
