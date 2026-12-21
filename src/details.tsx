import { useEffect, useRef } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  X,
  BookOpen,
  CircleHelp,
  Layers,
} from "lucide-react";
import { category } from "./symbols.ts";
import type { Evidence } from "./atlas.ts";
import { atlas, date, euro, percent, singles } from "./model.ts";

const { profile, holders, group, combined, sources, asOf } = atlas;
type Source = (typeof sources)[number];
export const sourcePanel = Symbol("Quellen");
export const helpPanel = Symbol("Hilfe");
export const calculationPanel = Symbol("Rechenweg");
export type Selection =
  | { kind: "profile" | "relationship"; id: string }
  | typeof calculationPanel
  | typeof sourcePanel
  | typeof helpPanel;
export function capitalSelection(id: string): Selection {
  return id === group.id ? calculationPanel : { kind: "relationship", id };
}
export type Select = (id: Selection) => void;

function Reference({
  source,
  referral,
}: {
  source: Source;
  referral?: Evidence[number];
}) {
  const page = referral?.location.match(/S\. (\d+)/);
  const href = page
    ? source.url.split("#")[0] + "#page=" + page[1]
    : source.url;
  return (
    <article>
      <a href={href} target="_blank" rel="noopener noreferrer">
        {source.title} <ArrowUpRight size={16} />
      </a>
      {referral && (
        <>
          <strong>{referral.location}</strong>
          <q>{referral.extract}</q>
        </>
      )}
      <details>
        <summary>
          {source.publisher} · Dokumentstand {date(source.version)}
        </summary>
        <p>
          {source.announcement ? (
            <a
              href={source.announcement}
              target="_blank"
              rel="noopener noreferrer"
            >
              Angekündigte Veröffentlichung {date(source.published)}
            </a>
          ) : (
            <>Veröffentlichung {date(source.published)}</>
          )}{" "}
          · Abruf {date(source.retrieved)}
          <br />
          Gültig ab {date(source.from)} · bis {date(source.to)}
        </p>
      </details>
    </article>
  );
}

function Proof({ items }: { items: Evidence }) {
  if (!items.length) return <p>Offen · Nachweis fehlt</p>;
  return items.map((item, i) => (
    <Reference
      key={i}
      source={sources.find((s) => s.id === item.source)!}
      referral={item}
    />
  ));
}

function InstitutionBadge({ id }: { id: string }) {
  const { color, Icon } = category(id);
  return <Icon className="badge" size={52} style={{ color }} />;
}

function Profile({ select }: { select: Select }) {
  return (
    <>
      <InstitutionBadge id={profile.id} />
      <h2>{profile.short}</h2>
      <p>{profile.name ?? "Name offen"}</p>
      <dl>
        {atlas.fields.map(([label, f]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{f.value ?? "offen"}</dd>
          </div>
        ))}
      </dl>
      <h3>Unmittelbare Träger</h3>
      <div className="chips">
        {holders.map((h) => (
          <button
            key={h.id}
            onClick={() => select({ kind: "relationship", id: h.id })}
          >
            {h.short}
            {!h.role.value && " · offen"}
          </button>
        ))}
      </div>
      <h3>Nachweise</h3>
      <Proof
        items={[
          ...profile.identity,
          ...atlas.fields.flatMap(([, field]) => field.evidence),
          ...profile.context,
        ]}
      />
    </>
  );
}

function Calculation({ select }: { select: Select }) {
  return (
    <>
      <Layers className="badge" size={50} />
      <h2>{group.short}</h2>
      <p>Zusammengefasster Kapitalanteil am Stammkapital der {profile.short}</p>
      <h3>Rechenweg</h3>
      {atlas.members.map((r) => (
        <button
          key={r.id}
          className="member"
          onClick={() => select({ kind: "relationship", id: r.id })}
        >
          {r.short}
          <span>
            {euro(r.cents)} · {percent(r.bp)}
          </span>
        </button>
      ))}
      <div className="equation">
        {euro(combined.cents)} ÷ {euro(profile.capital.value)} × 100 ≈{" "}
        <b>{percent(combined.bp)}</b>
      </div>
      <p>
        Die Summe der Centbeträge ersetzt die Einzelwerte. Erst die Anzeige
        rundet auf zwei Nachkommastellen.
      </p>
      <h3>Veröffentlicht · {percent(group.published.value)}</h3>
      <Proof items={group.published.evidence} />
      <h3>Aufschlüsselung der Bank · Anm. 1–9</h3>
      <Proof items={group.breakdown} />
      {holders
        .filter((h) => !group.members.includes(h.id))
        .map((h) => (
          <div key={h.id}>
            <strong>{h.short}</strong>
            <Proof items={h.note.evidence} />
          </div>
        ))}
      <h3>Stammkapital</h3>
      <Proof items={profile.capital.evidence} />
    </>
  );
}

function Holder({
  id,
  select,
  asProfile = false,
}: {
  id: string;
  select: Select;
  asProfile?: boolean;
}) {
  const h = holders.find((h) => h.id === id)!;
  const row = singles.find((r) => r.id === id)!;
  const { color } = category(id);
  return (
    <>
      <InstitutionBadge id={id} />
      {asProfile ? (
        <>
          <h2>{h.short}</h2>
          <p>
            {h.kind}
            {h.name !== h.short && " · " + h.name}
          </p>
          <h3>
            {row.cents === null
              ? "Kapitalbeteiligung offen"
              : "Unmittelbare Beteiligung"}{" "}
            an {profile.short}
          </h3>
        </>
      ) : (
        <>
          <h2>
            {h.short} <ArrowRight size={22} /> {profile.short}
          </h2>
          {h.name !== h.short && <p>{h.name}</p>}
        </>
      )}
      <div
        className="balance"
        style={{ "--tint": color } as React.CSSProperties}
      >
        <span>Kapitalquote</span>
        <strong>{percent(row.bp)}</strong>
        <div className="bar">
          <div style={{ width: (row.bp ?? 0) / 100 + "%" }} />
        </div>
        <b>{euro(row.cents)}</b> von {euro(profile.capital.value)} Stammkapital
      </div>
      <h3>
        {h.role.value ?? "Trägerschaft offen"} und Kapitalbeteiligung
        {row.cents === null ? " offen" : ""}
      </h3>
      <p>{h.note.value ?? "Einordnung offen"}</p>
      {group.members.includes(id) && (
        <button className="outline" onClick={() => select(calculationPanel)}>
          Rechenweg {group.label} <ArrowRight size={16} />
        </button>
      )}
      <h3>Offene Punkte</h3>
      <p>{h.open}</p>
      <h3>Trägerschaft</h3>
      <Proof items={h.role.evidence} />
      <h3>Kapitalbeteiligung</h3>
      <Proof items={h.capital.evidence} />
      <h3>Einordnung</h3>
      <Proof items={h.note.evidence} />
      {h.context.length > 0 && <Proof items={h.context} />}
      <h3>Stammkapital</h3>
      <Proof items={profile.capital.evidence} />
    </>
  );
}

export function Panel({
  selection,
  select,
  close,
}: {
  selection: Selection;
  select: Select;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current!.showModal();
  }, []);
  useEffect(() => {
    ref.current!.scrollTop = 0;
    ref.current!.querySelector("button")?.focus();
  }, [selection]);
  return (
    <dialog
      ref={ref}
      aria-label="Detailansicht"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="panel">
        <div className="panelBar">
          Stichtag {date(asOf)}
          <button aria-label="Schließen" onClick={close}>
            <X size={21} />
          </button>
        </div>
        {selection === helpPanel ? (
          <>
            <CircleHelp className="badge" size={50} />
            <h2>Den Atlas erkunden</h2>
            <h3>Verbindungen lesen</h3>
            <p>
              Die Pfeile zeigen vom jeweiligen Träger zum Institut. Die
              Prozentwerte geben den Anteil am Stammkapital an. Wähle eine
              Institution für die Kurzvorschau und öffne dort ihr Profil. Eine
              Linie oder Quote führt zu den Nachweisen der Beziehung.
            </p>
            <h3>Ansicht wechseln</h3>
            <p>
              „Zusammengefasst“ zeigt den gemeinsamen Kapitalanteil von{" "}
              {atlas.members.map((r) => r.short).join(" und ")}. Im Netz bleiben
              beide erreichbar. In der Kapitalstruktur ersetzt die Summe die
              Einzelwerte.
            </p>
            <h3>Navigieren</h3>
            <p>
              Ziehe das Netz zum Verschieben. Zoome mit dem Mausrad, zwei
              Fingern oder Plus und Minus. Wähle einen Nachbarn, um
              weiterzugehen. „Zurück“ stellt den vorigen Ausschnitt wieder her.
              „Gesamtansicht“ zeigt alle Institutionen. Die Taste / öffnet die
              Suche. Escape schließt die Detailansicht.
            </p>
            <h3>{atlas.scope}</h3>
            <p>{atlas.gaps}</p>
            <p>Datenstand {date(atlas.updated)}</p>
          </>
        ) : selection === sourcePanel ? (
          <>
            <BookOpen className="badge" size={50} />
            <h2>Quellen</h2>
            <p>
              Die Belegauszüge sind offline verfügbar. Die Originale öffnen sich
              mit Internetzugang.
            </p>
            {sources.map((s) => (
              <Reference key={s.id} source={s} />
            ))}
          </>
        ) : selection === calculationPanel ? (
          <Calculation select={select} />
        ) : selection.kind === "profile" && selection.id === profile.id ? (
          <Profile select={select} />
        ) : (
          <Holder
            id={selection.id}
            asProfile={selection.kind === "profile"}
            select={select}
          />
        )}
      </div>
    </dialog>
  );
}
