import { useId, useMemo, useRef } from "react";
import {
  ArrowRight,
  ArrowUpDown,
  ChevronRight,
  CircleAlert,
  Percent,
  RotateCcw,
} from "lucide-react";
import {
  associationFigure,
  associationLabel,
  associationNote,
  atlas,
  combinedQuote,
  euro,
  percent,
  soleHolderText,
  stakeOf,
} from "./model.ts";
import type { CapitalShare, OpenReason, Share } from "./shares.ts";
import { Proof } from "./evidence.tsx";
import { Name, type Select } from "./links.tsx";

type Path = CapitalShare["paths"][number];
const short = (id: string) => atlas.profile(id).short;
const listing = new Intl.ListFormat("de");
const names = (ids: string[]) => listing.format(ids.map(short));
/** A proven share below the displayed precision must not read as zero. */
const figure = (share: Share) =>
  share.state !== "berechnet"
    ? share.state
    : share.exact && share.value.numerator === share.value.denominator
      ? "100 %"
      : share.bp === 0 && share.value.numerator > 0n
        ? "unter 0,01 %"
        : percent(share.bp);
const alphabetical = (a: string, b: string) =>
  short(a).localeCompare(short(b), "de");

/** The total or, while it is open, the proven part of it. */
export function brief({
  total,
  known,
  attributed,
}: Pick<CapitalShare, "total" | "known" | "attributed">) {
  const least = total.state === "offen" && known.state === "berechnet";
  return { least, value: figure(least ? known : total), attributed };
}

function ShareRow({
  source,
  target,
  label,
  select,
}: {
  source: string;
  target: string;
  label: string;
  select: Select;
}) {
  const { least, value, attributed } = brief(
    atlas.capitalShare(source, target),
  );
  return (
    <button
      className="share-row"
      onClick={() => select({ kind: "share", source, target })}
    >
      <span>
        {label}
        {attributed && <small>inkl. zugerechneter</small>}
      </span>
      <span>
        {least && "mindestens "}
        {value} <ChevronRight size={15} />
      </span>
    </button>
  );
}

export function IndirectShares({ id, select }: { id: string; select: Select }) {
  const heading = useId();
  const { holders, investments } = useMemo(() => atlas.capitalChains(id), [id]);
  if (!holders.length && !investments.length) return null;
  const indirect = (list: typeof holders) =>
    list
      .filter((other) => other.indirect)
      .map((other) => other.id)
      .sort(alphabetical);
  const above = indirect(holders);
  const below = indirect(investments);
  return (
    <section aria-labelledby={heading}>
      <h3 id={heading}>Mittelbare Beteiligungen</h3>
      {above.length + below.length > 0 ? (
        <p>
          Angegeben ist der Gesamtanteil, unmittelbar und über
          Zwischengesellschaften oder Zweckverbände, soweit erfasst.
        </p>
      ) : (
        <p>Keine mittelbare Beteiligung erfasst.</p>
      )}
      {above.length > 0 && <h4>Beteiligt an {short(id)}</h4>}
      {above.map((other) => (
        <ShareRow
          key={other}
          source={other}
          target={id}
          label={short(other)}
          select={select}
        />
      ))}
      {below.length > 0 && <h4>{short(id)} ist beteiligt an</h4>}
      {below.map((other) => (
        <ShareRow
          key={other}
          source={id}
          target={other}
          label={short(other)}
          select={select}
        />
      ))}
      <button
        className="outline"
        onClick={() =>
          select({ kind: "share", [holders.length ? "target" : "source"]: id })
        }
      >
        <Percent size={15} /> Beteiligung berechnen
      </button>
    </section>
  );
}

function Picker({
  label,
  value,
  linked,
  exclude,
  change,
}: {
  label: string;
  value?: string;
  linked: string[];
  exclude?: string;
  change: (id: string) => void;
}) {
  const others = atlas.graph.institutions
    .map((i) => i.id)
    .filter((id) => id !== exclude && !linked.includes(id));
  const options = (ids: string[]) =>
    ids.toSorted(alphabetical).map((id) => (
      <option key={id} value={id}>
        {short(id)}
      </option>
    ));
  return (
    <label>
      {label}
      <select value={value ?? ""} onChange={(e) => change(e.target.value)}>
        <option value="" disabled>
          Institution wählen
        </option>
        {linked.length > 0 ? (
          <>
            <optgroup label="Über Anteile verbunden">
              {options(linked)}
            </optgroup>
            <optgroup label="Weitere Institutionen">{options(others)}</optgroup>
          </>
        ) : (
          options(others)
        )}
      </select>
    </label>
  );
}

const stake = ({ source, target }: { source: string; target: string }) =>
  `${short(source)} an ${short(target)}`;
type Step = Path["steps"][number];
/** The share of one step, after the fraction that a Verband lays down for it. */
const fractionOf = (step: Step) =>
  step.basis === "Verbandsanteil"
    ? atlas.relationship(step.id).associationShare?.value?.fraction
    : undefined;
const stepFigure = (step: Step) =>
  step.input === "festgelegt" && step.basis === "Verbandsanteil"
    ? associationFigure(atlas.relationship(step.id))
    : figure(step.share);
/** Whether the display leaves nothing out. */
const isPlain = (share: Share) =>
  share.state === "berechnet" &&
  share.exact &&
  (share.value.numerator * 10000n) % share.value.denominator === 0n;
/** "=" only if every displayed number is the exact one. */
const equals = (parts: boolean[], result: Share) =>
  parts.every(Boolean) && isPlain(result) ? "=" : "≈";
/** Whether the stakes in the target are measured by Kapitalquoten. */
const isCapital = ({ target }: { target: string }) =>
  atlas.profile(target).stakes.basis === "Kapitalquote";
function reasonText(open: OpenReason) {
  if (open.reason === "Kreis") {
    const stakes = open.connections.map(atlas.relationship).map((r) => {
      const { basis, label, value } = stakeOf(r)!;
      return `${stake(r)} (${basis === "Kapitalquote" ? "" : label + " "}${value})`;
    });
    return `${names(open.institutions)} sind wechselseitig aneinander beteiligt: ${listing.format(stakes)}. Wie sich das auf den Gesamtanteil auswirkt, ist ungeklärt.`;
  }
  const r = atlas.relationship(open.connection);
  if (!isCapital(r))
    return {
      "offene Quote": `Der ${associationLabel(r.target)} ist nicht belegt: ${stake(r)}.`,
      "Beteiligung nicht belegt": `Die Mitgliedschaft ${stake(r)} ist zum Stichtag nicht belegt.`,
      Quellenkonflikt: `Zum ${associationLabel(r.target)} widersprechen sich die Quellen: ${stake(r)}.`,
    }[open.reason as string];
  return {
    "offene Quote": `Die Kapitalquote ${stake(r)} ist nicht belegt.`,
    "Beteiligung nicht belegt": `Die Kapitalbeteiligung ${stake(r)} ist zum Stichtag nicht belegt.`,
    Quellenkonflikt: `Zur Kapitalbeteiligung ${stake(r)} widersprechen sich die Quellen.`,
    "Quellenkonflikt zur Bezugsgröße": `Zum Kapital von ${short(r.target)}, auf das sich die Quote bezieht, widersprechen sich die Quellen. Der Anteil ${stake(r)} bleibt deshalb offen.`,
    "zusammengefasste Quote": `Die Quote ${stake(r)} kann Anteile anderer enthalten, die nur zugerechnet sind. Welcher Teil weiterzurechnen ist, ist ungeklärt.`,
    Überschneidung: `Die Quote ${stake(r)} kann ${r.combined?.value === "ungeklärt" ? "mittelbare" : "zugerechnete"} Anteile schon enthalten, die der Rechenweg einzeln aufführt.`,
  }[open.reason];
}
/** Where a reason applies on the listed paths. */
function isOpenAt(open: OpenReason, path: Path, step: Path["steps"][number]) {
  if (path.replaced) return false;
  return open.reason === "Kreis"
    ? step.circular &&
        [step.source, step.target].some((id) => open.institutions.includes(id))
    : step.id === open.connection;
}

const trustee = ({ source, target }: { source: string; target: string }) =>
  `${short(target)} handelt für ${short(source)} als Treuhänder.`;
const trustText = (trust: { source: string; target: string }) =>
  `${trustee(trust)} ${attribution(trust)}`;
const attribution = ({ target }: { target: string }) =>
  `Wem die von ${short(target)} gehaltenen Anteile wirtschaftlich zuzurechnen sind, ist ungeklärt.`;

/** How far rounded quotes blur a result. */
function Rounding({ share, partly }: { share: Share; partly: boolean }) {
  if (share.state !== "berechnet") return null;
  if (share.bp > 10000)
    return (
      <p>
        Die Summe liegt nur deshalb über 100 %, weil die veröffentlichten Quoten
        gerundet sind. Mehr als 100 % sind nicht möglich.
      </p>
    );
  return share.range ? (
    <p>
      Weil die veröffentlichten Quoten gerundet sind, liegt der{" "}
      {partly ? "belegte Teil" : "genaue Wert"} zwischen{" "}
      {percent(share.range.from)} und {percent(share.range.to)}.
    </p>
  ) : null;
}

/** What limits the figures, next to the figures. The steps explain the rest. */
function Limits({ share }: { share: CapitalShare }) {
  const listed = share.incomplete.toSorted(alphabetical);
  const steps = new Map(
    share.paths.flatMap((path) => path.steps).map((s) => [s.id, s]),
  );
  const attributed = [...steps.values()].filter(
    (s) => share.attributed && s.combined === "zugerechnete Anteile",
  );
  const explained = new Set(
    share.open.flatMap((o) => ("connection" in o ? [o.connection] : [])),
  );
  const noted = [...steps.keys()].some(
    (id) =>
      atlas.relationship(id).note?.value &&
      !attributed.some((s) => s.id === id),
  );
  return (
    <>
      {share.summaries
        .filter((s) => s.use === "widerspricht Einzelanteilen")
        .map((s) => (
          <p className="open" key={s.id}>
            Widerspruch: Der veröffentlichte Gruppenwert „{s.short}“ (
            {percent(s.published.value)}) passt nicht zu den belegten
            Einzelanteilen und zählt nicht mit.
          </p>
        ))}
      {attributed
        .filter((s) => !explained.has(s.id))
        .map((s) => (
          <p key={s.id}>{combinedQuote(atlas.relationship(s.id))}</p>
        ))}
      {share.trusts.map((r) => (
        <p key={r.id}>{steps.size ? trustee(r) : trustText(r)}</p>
      ))}
      {noted && !share.open.length && (
        <p>Der Rechenweg enthält eine Einordnung dazu.</p>
      )}
      {listed.length > 0 && (
        <details>
          <summary>Nicht alle Beteiligten sind vollständig erfasst</summary>
          Weitere Beteiligte sind möglich bei{" "}
          {listed.length > 6
            ? listed.slice(0, 5).map(short).join(", ") +
              ` und ${listed.length - 5} weiteren`
            : names(listed)}
          . Darüber kann es weitere mittelbare Anteile geben.
        </details>
      )}
      {[...steps.values()].some(
        (s) =>
          s.basis === "Alleinige Trägerschaft" &&
          atlas.profile(s.target).structure.status === "nicht erfasst",
      ) && (
        <details>
          <summary>Zur alleinigen Trägerschaft</summary>
          Ob neben dem alleinigen Träger jemand Kapital hält, ist nicht erfasst.
        </details>
      )}
    </>
  );
}

const unproven = {
  "offene Quote": {
    capital: "Nicht belegt sind die Kapitalquoten",
    any: "Nicht belegt sind die Anteile",
  },
  "Beteiligung nicht belegt": {
    capital: "Zum Stichtag nicht belegt sind die Kapitalbeteiligungen",
    any: "Zum Stichtag nicht belegt sind die Beteiligungen",
  },
};
/** Each reason once with a way to its step. Several unproven holdings share a sentence. */
function Reasons({
  open,
  show,
}: {
  open: OpenReason[];
  show: (reason: number) => void;
}) {
  const reasons = open.map((reason, i) => ({ ...reason, i }));
  const listed = Object.entries(unproven).flatMap(([kind, text]) => {
    const list = reasons.flatMap((r) => {
      if (!("connection" in r) || r.reason !== kind) return [];
      const connection = atlas.relationship(r.connection);
      const capital = isCapital(connection);
      return [{ i: r.i, label: stake(connection), capital }];
    });
    const capital = list.every((entry) => entry.capital);
    return list.length > 1
      ? [{ kind, text: capital ? text.capital : text.any, list }]
      : [];
  });
  const single = reasons.filter((r) =>
    listed.every((group) => group.kind !== r.reason),
  );
  return (
    <>
      <b>Warum die Gesamtsumme offen ist</b>
      <ul>
        {listed.map(({ kind, text, list }) => {
          let next = 0;
          return (
            <li key={kind}>
              {text}{" "}
              {listing
                .formatToParts(list.map((entry) => entry.label))
                .map((part, i) => {
                  if (part.type === "literal") return part.value;
                  const entry = list[next++];
                  return (
                    <button
                      className="name"
                      key={i}
                      onClick={() => show(entry.i)}
                    >
                      {entry.label}
                    </button>
                  );
                })}
              .
            </li>
          );
        })}
        {single.map((reason) => (
          <li key={reason.i}>
            {reasonText(reason)}{" "}
            <button className="name" onClick={() => show(reason.i)}>
              Im Rechenweg zeigen
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function Result({
  share,
  show,
}: {
  share: CapitalShare;
  /** Leads to the open step behind the reason at this position. */
  show: (reason: number) => void;
}) {
  const { total, direct, indirect, known } = share;
  /** Sole holders on the way whose target is measured by the capital of others. */
  const superseded = new Set(
    share.institutional.paths.flat().filter((r) => r.soleHolder && !stakeOf(r)),
  );
  if (total.state === "nicht erfasst")
    return (
      <section className="balance share-result" aria-label="Ergebnis">
        <b>Kein Anteil erfasst</b>
        <p>
          Im Bestand führt keine Kette von Anteilen von {short(share.source)} zu{" "}
          {short(share.target)}. Das schließt eine Beteiligung nicht aus.
        </p>
        {[...superseded].map((r) => (
          <p key={r.id}>{soleHolderText(r)}</p>
        ))}
        <Limits share={share} />
      </section>
    );
  const partly = total.state === "offen" && known.state === "berechnet";
  const steps = share.paths.flatMap((p) => p.steps);
  const associations = steps
    .filter((s) => s.basis === "Verbandsanteil")
    .map((s) => s.target);
  const label = (text: string, limited = "") =>
    text +
    (share.attributed ? ", einschließlich zugerechneter Anteile" : limited);
  const combined = share.paths.some(
    ({ steps }) =>
      steps.length === 1 &&
      steps[0].share.state === "berechnet" &&
      steps[0].combined === "zugerechnete Anteile",
  );
  return (
    <section
      className="balance share-result"
      aria-label="Ergebnis"
      aria-live="polite"
    >
      {steps.every((s) => s.basis === "Kapitalquote")
        ? "Kapitalanteil"
        : "Anteil"}{" "}
      {short(share.source)} an {short(share.target)}
      <dl>
        {partly && (
          <div className="total">
            <dt>{label("Mindestens belegt")}</dt>
            <dd>{figure(known)}</dd>
          </div>
        )}
        <div className={partly ? undefined : "total"}>
          <dt>
            {total.state === "berechnet"
              ? label(
                  "Gesamt",
                  share.incomplete.length ? ", soweit erfasst" : "",
                )
              : "Gesamt"}
          </dt>
          <dd>{figure(total)}</dd>
        </div>
        <div>
          <dt>Unmittelbar</dt>
          <dd>
            {combined
              ? "nicht gesondert veröffentlicht"
              : direct.state === "nicht erfasst"
                ? "–"
                : figure(direct)}
          </dd>
        </div>
        <div>
          <dt>Mittelbar</dt>
          <dd>{indirect.state === "nicht erfasst" ? "–" : figure(indirect)}</dd>
        </div>
      </dl>
      <Rounding share={partly ? known : total} partly={partly} />
      {share.open.length > 0 && <Reasons open={share.open} show={show} />}
      <Limits share={share} />
      {associations.length > 0 && (
        <p>
          Ein Anteil an einem Verband ist keine Kapitalquote.{" "}
          {associationNote(...associations)}
        </p>
      )}
    </section>
  );
}

const quotePrecision = {
  1: "",
  10: ", auf eine Nachkommastelle gerundet",
  100: ", auf ganze Prozent gerundet",
};

function PathCard({
  path,
  share,
  end,
  select,
}: {
  path: Path;
  share: CapitalShare;
  /** Who stands for this path in the net around the target. */
  end?: string;
  select: Select;
}) {
  const { steps } = path;
  const [first] = steps;
  const overlaps = share.open.some(
    (o) => o.reason === "Überschneidung" && o.connection === first.id,
  );
  const title =
    steps.length === 1
      ? first.combined === "zugerechnete Anteile"
        ? "Unmittelbar und zugerechnet"
        : overlaps
          ? "Unmittelbar, Umfang ungeklärt"
          : "Unmittelbar"
      : "Mittelbar über " + names(steps.slice(1).map((s) => s.source));
  return (
    <li className="share-path" aria-label={title}>
      <div className="share-title">
        <strong>{title}</strong>
        <strong className={path.share.state === "offen" ? "open" : undefined}>
          {figure(path.share)}
        </strong>
      </div>
      {steps.map((step) => {
        const r = atlas.relationship(step.id);
        const target = atlas.profile(step.target);
        const reasons = share.open.flatMap((open, i) =>
          isOpenAt(open, path, step) ? [{ open, i }] : [],
        );
        const basis = target.capitalBasis?.conflict
          ? target.capitalBasis
          : target.capital;
        const disputed =
          step.reason?.reason === "Quellenkonflikt"
            ? [
                r.capital,
                r.quote,
                r.capitalParticipation,
                r.associationShare,
              ].find((f) => f?.conflict)
            : step.reason?.reason === "Quellenkonflikt zur Bezugsgröße"
              ? basis
              : undefined;
        return (
          <div
            className={reasons.length ? "share-step open-step" : "share-step"}
            data-reasons={reasons.map(({ i }) => i).join(" ")}
            tabIndex={reasons.length ? -1 : undefined}
            key={step.id}
          >
            {reasons.length > 0 && (
              <strong className="open-badge">
                <CircleAlert size={15} /> Offene Stelle
              </strong>
            )}
            <div className="share-title">
              <span>
                <Name id={step.source} select={select} />{" "}
                <ArrowRight size={13} aria-label="an" />{" "}
                <Name id={step.target} select={select} />
              </span>
              <button
                aria-label={`Beziehung ${short(step.source)} zu ${short(step.target)}`}
                onClick={() => select({ kind: "relationship", id: step.id })}
              >
                {stepFigure(step)} <ChevronRight size={14} />
              </button>
            </div>
            {reasons.map(({ open, i }) => (
              <small className="open" key={i}>
                {reasonText(open)}
              </small>
            ))}
            {step.input === "Betrag" ? (
              <small>
                Kapitalquote: {euro(r.cents)} von {euro(target.structure.base)}{" "}
                {target.structure.basisLabel}
              </small>
            ) : step.input === "offen" ? (
              <small className="open">
                {!reasons.length && step.reason && reasonText(step.reason)}{" "}
                {r.open}
              </small>
            ) : step.input === "festgelegt" ? (
              <small>
                {step.basis === "Verbandsanteil"
                  ? associationLabel(step.target) + ", vom Verband festgelegt"
                  : "Alleinige Trägerschaft, zählt mit 100 %"}
              </small>
            ) : (
              <small>
                Veröffentlichte Kapitalquote{quotePrecision[r.quotePrecision]},
                Beträge nicht belegt
              </small>
            )}
            {!reasons.length && r.combined?.value === "ungeklärt" && (
              <small className="context">{combinedQuote(r)}</small>
            )}
            {share.trusts
              .filter((trust) => trust.target === step.source)
              .map((trust) => (
                <small className="context" key={trust.id}>
                  {trustText(trust)}
                </small>
              ))}
            {r.note?.value && (
              <small className="context">
                Einordnung: {r.note.value}
                {step.input !== "offen" && r.open && ` Noch offen: ${r.open}`}
              </small>
            )}
            {disputed && (
              <Proof items={disputed.evidence} conflict={disputed.conflict} />
            )}
            {step.input !== "offen" && (
              <Proof
                items={[
                  ...(step.input === "Betrag"
                    ? [
                        ...(r.capital?.evidence ?? []),
                        ...(target.capital?.evidence ?? []),
                      ]
                    : step.basis === "Verbandsanteil"
                      ? (r.associationShare?.evidence ?? [])
                      : step.basis === "Alleinige Trägerschaft"
                        ? r.roles
                            .filter((role) => role.value === "Trägerschaft")
                            .flatMap((role) => role.evidence)
                        : (r.quote?.evidence ?? [])),
                  ...(r.combined?.evidence ?? []),
                ]}
              />
            )}
          </div>
        );
      })}
      {steps.length > 1 && path.share.state === "berechnet" && (
        <p>
          {steps.map((s) => fractionOf(s) ?? figure(s.share)).join(" × ")}{" "}
          {equals(
            steps.map((s) => !!fractionOf(s) || isPlain(s.share)),
            path.share,
          )}{" "}
          <strong>{figure(path.share)}</strong>
        </p>
      )}
      {end && (
        <p>
          Im Netz um {short(share.target)} gehört dieser Teil zum Anteil von{" "}
          {short(end)}.
        </p>
      )}
      {path.replaced && (
        <p>In der Summe durch den veröffentlichten Gruppenwert ersetzt.</p>
      )}
      {path.contained ? (
        <p>
          Möglicherweise bereits enthalten in der Quote{" "}
          {stake(atlas.relationship(path.contained))}.
          {!path.counted && " Zählt nicht zusätzlich."}
        </p>
      ) : (
        !path.counted &&
        !path.replaced &&
        path.share.state === "berechnet" && (
          <p>
            Enthält möglicherweise andere Pfade, die zusammen mindestens ebenso
            viel belegen. Zählt nicht zusätzlich.
          </p>
        )
      )}
    </li>
  );
}

/** What trustees hold for the source, beside and never within its own capital. */
function Entrusted({
  source,
  target,
  select,
}: {
  source: string;
  target: string;
  select: Select;
}) {
  const heading = useId();
  const trustees = atlas.entrusted(source, target);
  if (!trustees.length) return null;
  /** A trustee of several holds its stake for them together. */
  const shared = trustees.filter((trustee) =>
    atlas
      .profile(trustee)
      .institutionalConnections.some(
        (r) =>
          r.target === trustee &&
          r.source !== source &&
          r.kinds.includes("Treuhand"),
      ),
  );
  return (
    <section aria-labelledby={heading}>
      <h3 id={heading}>Über Treuhänder</h3>
      {trustees.map((trustee) => (
        <ShareRow
          key={trustee}
          source={trustee}
          target={target}
          label={`${short(trustee)} an ${short(target)}`}
          select={select}
        />
      ))}
      {shared.length > 0 && (
        <p>
          {shared.map(short).join(" und ")}{" "}
          {shared.length > 1 ? "handeln" : "handelt"} für mehrere Treugeber. Wie
          viel davon auf {short(source)} entfällt, ist nicht bekannt.
        </p>
      )}
      <p>
        Zählt für {short(source)} nicht als eigenes Kapital. Rechenweg und
        Nachweise stehen beim Treuhänder.
      </p>
    </section>
  );
}

const summaryUse: Record<CapitalShare["summaries"][number]["use"], string> = {
  Vergleich:
    "Er enthält dieselben Einzelanteile, dient dem Vergleich und wird nicht addiert.",
  "ersetzt Einzelanteile":
    "Er ersetzt in der Summe die Einzelanteile, weil sie nicht vollständig belegt sind.",
  "widerspricht Einzelanteilen":
    "Er widerspricht den belegten Einzelanteilen und ersetzt sie deshalb nicht. Welche Angabe zutrifft, ist ungeklärt.",
  "nicht aufteilbar":
    "Welcher Teil davon der gewählten Institution zuzurechnen ist, lässt sich aus dem Bestand nicht ableiten. Er wird nicht addiert.",
};

function Calculation({
  share,
  select,
}: {
  share: CapitalShare;
  select: Select;
}) {
  const { paths, summaries, institutional, total, known } = share;
  const replacing = summaries.filter((s) => s.use === "ersetzt Einzelanteile");
  const terms = [
    ...paths.filter((p) => p.counted).map((p) => p.share),
    ...replacing.flatMap((s) => (s.share ? [s.share] : [])),
  ].filter((s) => s.state === "berechnet");
  /** In the net the chain may end earlier, so that the source stands there with less. */
  const { elsewhere = [] } =
    atlas
      .capitalNet(share.target)
      .stakes.find((s) => s.source === share.source) ?? {};
  const calculation = useRef<HTMLElement>(null);
  function show(reason: number) {
    const step = calculation.current?.querySelector<HTMLElement>(
      `[data-reasons~="${reason}"]`,
    );
    step?.focus({ preventScroll: true });
    step?.scrollIntoView({ block: "center" });
  }
  return (
    <>
      <Result share={share} show={show} />
      <Entrusted source={share.source} target={share.target} select={select} />
      {paths.length > 0 && (
        <section ref={calculation}>
          <h3>Rechenweg</h3>
          <ul className="share-paths">
            {paths.map((path) => (
              <PathCard
                key={path.steps.map((s) => s.id).join(" ")}
                path={path}
                share={share}
                end={path.steps
                  .slice(1)
                  .map((s) => s.source)
                  .find((id) => elsewhere.includes(id))}
                select={select}
              />
            ))}
          </ul>
          {terms.length > 1 && (
            <p>
              {total.state === "offen" ? "Belegte Teilsumme" : "Summe"}{" "}
              {terms.map(figure).join(" + ")}{" "}
              {equals(terms.map(isPlain), known)}{" "}
              <strong>{figure(known)}</strong>
            </p>
          )}
          <p className="note">
            Entlang einer Kette werden die Anteile multipliziert, die Pfade
            danach addiert. Gerundet wird erst das Ergebnis.
            {known.state === "berechnet" &&
              !known.exact &&
              " Für mindestens eine Beteiligung liegt nur eine veröffentlichte Prozentzahl vor. Das Ergebnis ist so genau wie diese Angabe."}
          </p>
        </section>
      )}
      {summaries.length > 0 && (
        <section aria-label="Veröffentlichte Zusammenfassung">
          <h3>Veröffentlichte Zusammenfassung</h3>
          {summaries.map((s) => (
            <div key={s.id}>
              <div className="share-title">
                <strong>{s.short}</strong>
                <strong>{percent(s.published.value)}</strong>
              </div>
              <p
                className={
                  s.use === "widerspricht Einzelanteilen" ? "open" : undefined
                }
              >
                Veröffentlichter Wert für {names(s.members)} zusammen
                {quotePrecision[s.quotePrecision]}. {summaryUse[s.use]}
              </p>
              <Proof
                items={[...s.published.evidence, ...s.breakdown]}
                label="Nachweise zur Zusammenfassung"
              />
            </div>
          ))}
        </section>
      )}
      {institutional.paths.length > 0 && (
        <section aria-label="Institutionelle Verbindungen">
          <h3>Institutionelle Verbindungen</h3>
          <p>
            Diese Wege enthalten Beziehungen ohne festgelegten Anteil. Sie
            zählen in der Rechnung nicht mit.
          </p>
          {institutional.paths.map((path) => (
            <ol
              className="share-chain"
              key={path.map((r) => r.id).join(" ")}
              aria-label={"Über " + names(path.map((r) => r.target))}
            >
              {path.map((r) => (
                <li key={r.id}>
                  <span>
                    <Name id={r.source} select={select} />{" "}
                    <ArrowRight size={13} aria-label="zu" />{" "}
                    <Name id={r.target} select={select} />
                  </span>
                  <button
                    aria-label={`Beziehung ${short(r.source)} zu ${short(r.target)}`}
                    onClick={() => select({ kind: "relationship", id: r.id })}
                  >
                    {r.kind} <ChevronRight size={14} />
                  </button>
                </li>
              ))}
            </ol>
          ))}
          {institutional.trusts.map((r) => (
            <p key={r.id}>{trustText(r)}</p>
          ))}
          {institutional.more && (
            <p>Weitere, längere Verbindungen sind nicht aufgeführt.</p>
          )}
        </section>
      )}
    </>
  );
}

/** Without a selection every indirect holding, otherwise every pair matching the chosen side. */
function Overview({
  source,
  target,
  select,
}: {
  source?: string;
  target?: string;
  select: Select;
}) {
  const heading = useId();
  const { calculated, open } = useMemo(() => {
    const pairs = target
      ? atlas
          .capitalChains(target)
          .holders.map(({ id }) => ({ source: id, target }))
      : source
        ? atlas
            .capitalChains(source)
            .investments.map(({ id }) => ({ source, target: id }))
        : atlas.graph.institutions.flatMap(({ id }) =>
            atlas
              .capitalChains(id)
              .holders.filter((holder) => holder.indirect)
              .map((holder) => ({ source: holder.id, target: id })),
          );
    pairs.sort(
      (a, b) =>
        alphabetical(a.source, b.source) || alphabetical(a.target, b.target),
    );
    const isOpen = (pair: (typeof pairs)[number]) =>
      atlas.capitalShare(pair.source, pair.target).total.state === "offen";
    return {
      calculated: pairs.filter((pair) => !isOpen(pair)),
      open: pairs.filter(isOpen),
    };
  }, [source, target]);
  const chosen = target ?? source;
  if (!calculated.length && !open.length)
    return chosen ? (
      <p>
        {target
          ? `Im Bestand ist kein Anteil an ${short(target)} erfasst.`
          : `Im Bestand ist kein Anteil von ${short(chosen)} erfasst.`}
      </p>
    ) : null;
  const rows = (pairs: typeof calculated) =>
    pairs.map((pair) => (
      <ShareRow
        key={pair.source + " " + pair.target}
        {...pair}
        label={`${short(pair.source)} an ${short(pair.target)}`}
        select={select}
      />
    ));
  return (
    <section aria-labelledby={heading}>
      <h3 id={heading}>Gesamtanteile</h3>
      <p>
        {target
          ? `Alle erfassten Beteiligten an ${short(target)}.`
          : source
            ? `Alle erfassten Beteiligungen von ${short(source)}.`
            : "Alle Institutionen, die über Zwischengesellschaften oder Zweckverbände beteiligt sind."}{" "}
        Angegeben ist der Gesamtanteil, unmittelbar und mittelbar, soweit
        erfasst.
      </p>
      {rows(calculated)}
      {open.length > 0 && (
        <details className="share-open">
          <summary>
            {open.length === 1
              ? "1 offener Gesamtanteil"
              : `${open.length} offene Gesamtanteile`}
          </summary>
          {rows(open)}
        </details>
      )}
    </section>
  );
}

export function ShareCalculation({
  source,
  target,
  change,
  select,
}: {
  source?: string;
  target?: string;
  change: Select;
  select: Select;
}) {
  const pickers = useRef<HTMLDivElement>(null);
  const ids = (list: { id: string }[]) => list.map((i) => i.id);
  return (
    <>
      <h2>Beteiligung berechnen</h2>
      <p>
        Welchen Anteil hat eine Institution an einer anderen, unmittelbar und
        über Zwischengesellschaften oder Zweckverbände?
      </p>
      <div className="share-pickers" ref={pickers}>
        <Picker
          label="Wer hält Anteile?"
          value={source}
          exclude={target}
          linked={target ? ids(atlas.capitalChains(target).holders) : []}
          change={(id) => change({ kind: "share", source: id, target })}
        />
        <button
          aria-label="Richtung tauschen"
          title="Richtung tauschen"
          onClick={() =>
            change({ kind: "share", source: target, target: source })
          }
        >
          <ArrowUpDown size={17} />
        </button>
        <Picker
          label="An wem?"
          value={target}
          exclude={source}
          linked={source ? ids(atlas.capitalChains(source).investments) : []}
          change={(id) => change({ kind: "share", source, target: id })}
        />
      </div>
      {(source || target) && (
        <button
          className="outline share-reset"
          onClick={() => {
            change({ kind: "share" });
            pickers.current?.querySelector("select")?.focus();
          }}
        >
          <RotateCcw size={14} /> Auswahl zurücksetzen
        </button>
      )}
      {source && target ? (
        <Calculation
          share={atlas.capitalShare(source, target)}
          select={select}
        />
      ) : (
        <Overview source={source} target={target} select={select} />
      )}
    </>
  );
}
