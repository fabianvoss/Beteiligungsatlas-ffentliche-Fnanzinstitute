import { useId, useMemo, useRef } from "react";
import {
  ArrowRight,
  ArrowUpDown,
  ChevronRight,
  Percent,
  RotateCcw,
} from "lucide-react";
import { atlas, euro, percent } from "./model.ts";
import type { CapitalShare, OpenReason, Share } from "./shares.ts";
import { Proof } from "./evidence.tsx";
import { Name, type Select } from "./links.tsx";

type Path = CapitalShare["paths"][number];
const short = (id: string) => atlas.profile(id).short;
const listing = new Intl.ListFormat("de");
const names = (ids: string[]) => listing.format(ids.map(short));
/** A proven share below the displayed precision must not read as zero. */
const shown = (share: Share) =>
  share.state !== "berechnet"
    ? share.state
    : share.bp === 0 && share.value.numerator > 0n
      ? "unter 0,01 %"
      : percent(share.bp);
const alphabetical = (a: string, b: string) =>
  short(a).localeCompare(short(b), "de");

export function ShareButton({
  focus,
  select,
}: {
  focus?: string | null;
  select: Select;
}) {
  return (
    <button
      className="share-entry"
      onClick={() => {
        if (!focus) return select({ kind: "share" });
        const { holders } = atlas.capitalChains(focus);
        select({
          kind: "share",
          [holders.length ? "target" : "source"]: focus,
        });
      }}
    >
      <Percent size={15} /> Beteiligung berechnen
    </button>
  );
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
  const { total, known } = atlas.capitalShare(source, target);
  return (
    <button
      className="share-row"
      onClick={() => select({ kind: "share", source, target })}
    >
      <span>{label}</span>
      <span>
        {total.state === "offen" && known.state === "berechnet"
          ? "mindestens " + shown(known)
          : shown(total)}{" "}
        <ChevronRight size={15} />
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
          Zwischengesellschaften, soweit erfasst.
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
            <optgroup label="Mit Kapitalbeteiligung verbunden">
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

function reasonText(open: OpenReason) {
  if (open.reason === "Kreis")
    return (
      names(open.institutions) +
      " sind wechselseitig aneinander beteiligt. Die Zurechnung ist ungeklärt."
    );
  const { source, target } = atlas.relationship(open.connection);
  const stake = `${short(source)} an ${short(target)}`;
  return {
    "offene Quote": `Die Kapitalquote ${stake} ist nicht belegt.`,
    "Beteiligung nicht belegt": `Die Kapitalbeteiligung ${stake} ist zum Stichtag nicht belegt.`,
    Quellenkonflikt: `Zur Kapitalbeteiligung ${stake} widersprechen sich die Quellen.`,
  }[open.reason];
}

/** What limits the figures, next to the figures. */
function Limits({ share }: { share: CapitalShare }) {
  const listed = share.incomplete.toSorted(alphabetical);
  const notes = new Set(
    share.paths
      .flatMap((path) => path.steps)
      .flatMap((s) => atlas.relationship(s.id).note?.value ?? []),
  );
  return (
    <>
      {share.trusts.map((r) => (
        <p key={r.id}>
          {short(r.target)} handelt für {short(r.source)} als Treuhänder. Die
          wirtschaftliche Zuordnung des Anteils kann abweichen.
        </p>
      ))}
      {notes.size > 0 && (
        <p>
          {notes.size === 1
            ? "Einordnung: " + [...notes][0]
            : "Zu mehreren Schritten gibt es Einordnungen im Rechenweg."}
        </p>
      )}
      {listed.length > 0 && (
        <p>
          Noch nicht vollständig erfasst ist die Kapitalstruktur von{" "}
          {listed.length > 6
            ? listed.slice(0, 5).map(short).join(", ") +
              ` und ${listed.length - 5} weiteren`
            : names(listed)}
          . Darüber sind weitere mittelbare Anteile möglich.
        </p>
      )}
    </>
  );
}

function Result({ share }: { share: CapitalShare }) {
  const { total, direct, indirect, known } = share;
  if (total.state === "nicht erfasst")
    return (
      <section className="balance share-result" aria-label="Ergebnis">
        <b>Keine Kapitalbeteiligung erfasst</b>
        <p>
          Im Bestand führt keine Kette von Kapitalbeteiligungen von{" "}
          {short(share.source)} zu {short(share.target)}. Das schließt eine
          Beteiligung nicht aus.
        </p>
        <Limits share={share} />
      </section>
    );
  const partly = total.state === "offen" && known.state === "berechnet";
  return (
    <section
      className="balance share-result"
      aria-label="Ergebnis"
      aria-live="polite"
    >
      Kapitalanteil {short(share.source)} an {short(share.target)}
      <dl>
        {partly && (
          <div className="total">
            <dt>Mindestens belegt</dt>
            <dd>{shown(known)}</dd>
          </div>
        )}
        <div className={partly ? undefined : "total"}>
          <dt>
            {total.state === "berechnet" && share.incomplete.length
              ? "Gesamt, soweit erfasst"
              : "Gesamt"}
          </dt>
          <dd>{shown(total)}</dd>
        </div>
        <div>
          <dt>Unmittelbar</dt>
          <dd>{direct.state === "nicht erfasst" ? "–" : shown(direct)}</dd>
        </div>
        <div>
          <dt>Mittelbar</dt>
          <dd>{indirect.state === "nicht erfasst" ? "–" : shown(indirect)}</dd>
        </div>
      </dl>
      {share.open.length > 0 && (
        <>
          <b>Warum die Gesamtsumme offen ist</b>
          <ul>
            {share.open.map((open, i) => (
              <li key={i}>{reasonText(open)}</li>
            ))}
          </ul>
        </>
      )}
      <Limits share={share} />
    </section>
  );
}

function PathCard({ path, select }: { path: Path; select: Select }) {
  const { steps } = path;
  const title =
    steps.length === 1
      ? "Unmittelbar"
      : "Mittelbar über " + names(steps.slice(1).map((s) => s.source));
  return (
    <li className="share-path" aria-label={title}>
      <div className="share-title">
        <strong>{title}</strong>
        <strong>{shown(path.share)}</strong>
      </div>
      {steps.map((step) => {
        const r = atlas.relationship(step.id);
        const target = atlas.profile(step.target);
        return (
          <div className="share-step" key={step.id}>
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
                {shown(step.share)} <ChevronRight size={14} />
              </button>
            </div>
            {step.input === "Betrag" ? (
              <small>
                {euro(r.cents)} von {euro(target.structure.base)}{" "}
                {target.structure.basisLabel}
              </small>
            ) : step.input === "offen" ? (
              <small className="open">
                {step.reason && reasonText(step.reason)} {r.open}
              </small>
            ) : (
              <small>Veröffentlichte Quote, Beträge nicht belegt</small>
            )}
            {r.note?.value && (
              <small className="context">Einordnung: {r.note.value}</small>
            )}
            {step.input !== "offen" && (
              <Proof
                items={
                  step.input === "Betrag"
                    ? [
                        ...(r.capital?.evidence ?? []),
                        ...(target.capital?.evidence ?? []),
                      ]
                    : (r.quote?.evidence ?? [])
                }
              />
            )}
          </div>
        );
      })}
      {steps.length > 1 && path.share.state === "berechnet" && (
        <p>
          {steps.map((s) => shown(s.share)).join(" × ")} ≈{" "}
          <strong>{shown(path.share)}</strong>
        </p>
      )}
      {path.replaced && (
        <p>In der Summe durch den veröffentlichten Gruppenwert ersetzt.</p>
      )}
    </li>
  );
}

const summaryUse: Record<CapitalShare["summaries"][number]["use"], string> = {
  Vergleich:
    "Er enthält dieselben Einzelanteile, dient dem Vergleich und wird nicht addiert.",
  "ersetzt Einzelanteile":
    "Er ersetzt in der Summe die Einzelanteile, weil sie nicht vollständig belegt sind.",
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
    ...paths.filter((p) => !p.replaced).map((p) => p.share),
    ...replacing.flatMap((s) => (s.share ? [s.share] : [])),
  ].filter((s) => s.state === "berechnet");
  return (
    <>
      <Result share={share} />
      {paths.length > 0 && (
        <section>
          <h3>Rechenweg</h3>
          <ul className="share-paths">
            {paths.map((path) => (
              <PathCard
                key={path.steps.map((s) => s.id).join(" ")}
                path={path}
                select={select}
              />
            ))}
          </ul>
          {terms.length > 1 && (
            <p>
              {total.state === "offen" ? "Belegte Teilsumme" : "Summe"}{" "}
              {terms.map(shown).join(" + ")} ≈ <strong>{shown(known)}</strong>
            </p>
          )}
          <p className="note">
            Entlang einer Kette werden die Quoten multipliziert, die Pfade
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
              <p>
                Veröffentlichter Wert für {names(s.members)} zusammen.{" "}
                {summaryUse[s.use]}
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
            Diese Wege enthalten Beziehungen ohne Kapitalbeteiligung. Aus ihnen
            folgt kein Kapitalanteil.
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
          ? `Im Bestand ist keine Kapitalbeteiligung an ${short(target)} erfasst.`
          : `Im Bestand ist keine Kapitalbeteiligung von ${short(chosen)} erfasst.`}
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
            : "Alle Institutionen, die über Zwischengesellschaften beteiligt sind."}{" "}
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
        Wie viel Kapital hält eine Institution an einer anderen, unmittelbar und
        über Zwischengesellschaften?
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
