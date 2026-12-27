import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { ArrowRight, ChevronRight, Maximize, Minus, Plus } from "lucide-react";
import {
  associationLabel,
  atlas,
  date,
  hyphenated,
  percent,
  sightNames,
  sightNotes,
  stepFigure,
} from "./model.ts";
import { category, lineKind, relationshipColors } from "./symbols.ts";
import { Edge, Markers, textWidth } from "./map.tsx";
import { listen } from "./gestures.ts";
import { layoutWay } from "./way-layout.ts";
import type { Point } from "./layout.ts";
import { Name, type Select } from "./links.tsx";
import { ShareCalculation, brief } from "./share-view.tsx";
import type { Calculated, TotalLine } from "./holdings.tsx";
import { basisKinds, equal, half, type Share } from "./shares.ts";
import type { ViewStake, WayStep } from "./views.ts";

const short = (id: string) => atlas.profile(id).short;
const listing = new Intl.ListFormat("de");

/** A share in percent, "offen" if not proven. */
const figure = (share: Share) =>
  share.state === "berechnet" ? percent(share.bp) : "offen";

const font = (size: number) => `500 ${size}px Plex, Arial, sans-serif`;
const measure = (text: string, size: number) => textWidth(text, font(size));

/** The way as a path, its bends rounded. */
function pathOf(points: Point[]) {
  const toward = (from: Point, to: Point) => {
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const t = Math.min(0.5, 10 / (length || 1));
    return `${from.x + (to.x - from.x) * t} ${from.y + (to.y - from.y) * t}`;
  };
  const bends = points
    .slice(1, -1)
    .map(
      (p, i) =>
        ` L ${toward(p, points[i])} Q ${p.x} ${p.y} ${toward(p, points[i + 2])}`,
    );
  const end = points.at(-1)!;
  return `M ${points[0].x} ${points[0].y}${bends.join("")} L ${end.x} ${end.y}`;
}

/** The institutions on a way and its steps, arranged like a piece of the map. */
function WayMap({
  steps,
  focused,
  select,
  focus,
}: {
  steps: WayStep[];
  focused: string;
  select: Select;
  focus: (id: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [area, resize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current!;
    const observer = new ResizeObserver(() =>
      resize({ width: el.clientWidth, height: el.clientHeight }),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  // Names are measured, so arrange again once their font is there.
  const [fonts, loaded] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    document.fonts.addEventListener("loadingdone", loaded);
    return () => document.fonts.removeEventListener("loadingdone", loaded);
  }, []);
  const layout = useMemo(() => {
    if (!area.width) return undefined;
    const ids = [...new Set(steps.flatMap((s) => [s.from, s.to]))];
    return layoutWay(
      ids.map((id) => ({ id, name: hyphenated(short(id)) })),
      steps.map((s) => ({
        from: s.from,
        to: s.to,
        figure: s.share ? stepFigure(s) : undefined,
      })),
      area,
      measure,
    );
  }, [steps, area, fonts]);
  // Only a way that fits nowhere is moved and zoomed, without moving the net.
  const [view, setView] = useState({ x: 0, y: 0, zoom: 1 });
  const fits = !layout || layout.fits;
  /** Zoom while what is at `from` comes to `to`, seen from the middle. */
  const zoom = (factor: number, from: Point = { x: 0, y: 0 }, to = from) =>
    setView((current) => {
      const zoom = Math.max(0.15, Math.min(4, current.zoom * factor));
      const ratio = zoom / current.zoom;
      return {
        zoom,
        x: to.x + (current.x - from.x) * ratio,
        y: to.y + (current.y - from.y) * ratio,
      };
    });
  useEffect(() => {
    const el = ref.current!;
    if (fits) return;
    const inside = ({ x, y }: Point) => ({
      x: x - el.clientWidth / 2,
      y: y - el.clientHeight / 2,
    });
    return listen(el, {
      move: (factor, from, to) => zoom(factor, inside(from), inside(to)),
    });
  }, [fits]);
  /** Top down or from left to right, as the arrows run. */
  const order = layout
    ? [...layout.symbols].sort(([, a], [, b]) =>
        layout.direction === "down"
          ? a.y - b.y || a.x - b.x
          : a.x - b.x || a.y - b.y,
      )
    : [];
  const drawn = layout?.lines.map((line, i) => {
    const step = steps[i];
    const relationship = atlas.relationship(step.id);
    // A step that is not proven is drawn as what it would rest on.
    const kind = step.share
      ? (lineKind(relationship) ??
        basisKinds[atlas.profile(step.to).stakes.basis])
      : "Treuhand";
    const caption = step.share ? stepFigure(step) : "";
    const title = `${short(step.from)} → ${short(step.to)} · ${kind}`;
    const association =
      step.share && relationship.bp === null && relationship.associationBp
        ? associationLabel(step.to) + " "
        : "";
    return {
      ...line,
      key: step.from + " " + step.to,
      kind,
      caption,
      title,
      name: title + (caption ? " · " + association + caption : ""),
      open: () => select({ kind: "relationship", id: step.id }),
    };
  });
  return (
    <div className="way-map" data-fits={fits} ref={ref}>
      {layout && (
        <div
          className="space"
          style={{
            left: (area.width - layout.width) / 2,
            top: (area.height - layout.height) / 2,
            width: layout.width,
            height: layout.height,
            transform: fits
              ? undefined
              : `translate(${view.x}px,${view.y}px) scale(${view.zoom})`,
          }}
        >
          <svg
            className="links"
            width={layout.width}
            height={layout.height}
            aria-hidden="true"
          >
            <Markers set="way" />
            {drawn!.map((line, i) => (
              <Edge
                key={line.key}
                set="way"
                kind={line.kind}
                path={pathOf(line.points)}
                title={line.title}
                open={line.open}
                className="recorded"
                glint={-i * 1.37}
              />
            ))}
          </svg>
          {drawn!.map((line) => {
            const at = line.figure ?? line.target;
            return (
              at && (
                <button
                  key={line.key}
                  className={"quote listed" + (line.figure ? "" : " unlabeled")}
                  style={
                    {
                      left: at.x,
                      top: at.y,
                      "--tint": relationshipColors[line.kind],
                    } as CSSProperties
                  }
                  title={line.title}
                  aria-label={line.name}
                  onClick={line.open}
                >
                  {line.figure && line.caption}
                </button>
              )
            );
          })}
          {order.map(([id, at]) => {
            const { Icon, color } = category(id);
            const name = layout.names.get(id)!;
            return (
              <button
                key={id}
                className="planet listed"
                style={
                  {
                    left: at.x,
                    top: at.y,
                    "--tint": color,
                    "--symbol": layout.symbol + "px",
                  } as CSSProperties
                }
                aria-label={short(id)}
                aria-pressed={id === focused}
                onClick={() => focus(id)}
              >
                <Icon strokeWidth={1.6} />
                <span
                  style={{
                    left: `calc(50% + ${name.x - at.x}px)`,
                    top: `calc(50% + ${name.y - at.y}px)`,
                    textAlign: name.align,
                  }}
                >
                  {name.lines.map((text, i) => (
                    <Fragment key={i}>
                      {i > 0 && <br />}
                      {text}
                    </Fragment>
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      )}
      {!fits && (
        <div className="zoom glass moved">
          <button
            aria-label="Verkleinern"
            title="Verkleinern"
            onClick={() => zoom(0.8)}
          >
            <Minus size={17} />
          </button>
          <button
            aria-label="Vergrößern"
            title="Vergrößern"
            onClick={() => zoom(1.25)}
          >
            <Plus size={17} />
          </button>
          <button
            aria-label="Ganzer Weg"
            title="Ganzer Weg"
            onClick={() => setView({ x: 0, y: 0, zoom: 1 })}
          >
            <Maximize size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

/** The way from one institution down to another, instead of the net. */
export function Way({
  sight,
  line: { source, target, stake, value, before, after, steps = [] },
  focused,
  select,
  focus,
  open,
  close,
}: {
  sight: Calculated;
  line: TotalLine;
  /** The institution the net stands around. */
  focused: string;
  select: Select;
  focus: (id: string) => void;
  /** The calculation, or the relationship if there is nothing to calculate. */
  open: () => void;
  close: () => void;
}) {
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
      <div className="way-foot">
        {elsewhere.length > 0 && (
          <p>
            Die Zahl im Netz gilt ohne den Teil über{" "}
            {listing.format(elsewhere.map(short))}, der dort eigens steht.
          </p>
        )}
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
      </div>
      {/* After the result, so that Tab leads on from the button into the way. */}
      <WayMap steps={steps} focused={focused} select={select} focus={focus} />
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
