import { useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CircleHelp,
  Database,
  MapPin,
  X,
  ChevronRight,
} from "lucide-react";
import type { ProfileData, Connection } from "./atlas.ts";
import { category } from "./symbols.ts";
import { atlas, date, euro, percent, connectionLabel } from "./model.ts";
import { Proof } from "./evidence.tsx";
import { Capital } from "./capital.tsx";
import { Name, type Select, type Selection } from "./links.tsx";

function Connections({
  title,
  rows,
  current,
  select,
}: {
  title: string;
  rows: Connection[];
  current: string;
  select: Select;
}) {
  if (!rows.length) return null;
  return (
    <section>
      <h3>{title}</h3>
      {rows.map((r) => {
        const id = r.source === current ? r.target : r.source;
        return (
          <div key={r.id} className="connection">
            <Name id={id} select={select} />
            <button
              aria-label={"Beziehung zu " + atlas.profile(id).short}
              onClick={() => select({ kind: "relationship", id: r.id })}
            >
              {connectionLabel(r)} <ChevronRight size={15} />
            </button>
          </div>
        );
      })}
    </section>
  );
}
function Profile({
  profile: p,
  select,
  show,
}: {
  profile: ProfileData;
  select: Select;
  show: () => void;
}) {
  const { Icon, color } = category(p.id);
  const fields = [
    ["Rechtsform", p.form],
    ["Sitz", p.seats],
    ["Funktion", p.function],
    ["Rechtsgrundlagen", p.basis],
  ] as const;
  return (
    <>
      <div className="identity">
        <Icon className="badge" size={52} style={{ color }} />
        <div>
          <small>{p.kind}</small>
          <h2>{p.short}</h2>
        </div>
      </div>
      {p.name !== p.short && <p>{p.name ?? "Name offen"}</p>}
      <button className="outline" onClick={show}>
        <MapPin size={16} />
        Auf Karte zeigen
      </button>
      <Proof items={p.identity} label="Identitätsnachweis" />
      {fields.some(([, field]) => field) && (
        <dl>
          {fields.map(
            ([label, field]) =>
              field && (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>
                    {field.value ?? "offen"}
                    <Proof
                      items={field.evidence}
                      label={"Nachweise · " + label}
                    />
                  </dd>
                </div>
              ),
          )}
        </dl>
      )}
      {p.context.length > 0 && (
        <Proof items={p.context} label="Weitere Grundlagen" />
      )}
      <Connections
        title="Unmittelbare Träger"
        rows={p.holders}
        current={p.id}
        select={select}
      />
      <Capital profile={p} select={select} />
      <Connections
        title="Eigene Beteiligungen"
        rows={p.investments}
        current={p.id}
        select={select}
      />
      <Connections
        title="Weitere Trägerschaften"
        rows={p.sponsorships}
        current={p.id}
        select={select}
      />
      <Connections
        title="Weitere institutionelle Beziehungen"
        rows={p.institutionalConnections}
        current={p.id}
        select={select}
      />
      <Connections
        title="Offene Fragen"
        rows={p.pending}
        current={p.id}
        select={select}
      />
      {!p.investments.length && (
        <p>Eigene Beteiligungen sind in diesem Datenstand nicht erfasst.</p>
      )}
    </>
  );
}

function Relationship({ row: r, select }: { row: Connection; select: Select }) {
  const target = atlas.profile(r.target);
  return (
    <>
      <h2>
        <Name id={r.source} select={select} />
        <ArrowRight size={20} />
        <Name id={r.target} select={select} />
      </h2>
      <p>{r.kind ?? "Beziehung noch offen"}</p>
      {(r.capital || r.quote) && (
        <div
          className="balance"
          style={{ "--tint": category(r.source).color } as React.CSSProperties}
        >
          Kapitalquote<strong>{percent(r.bp)}</strong>
          {r.bp !== null && (
            <div className="bar">
              <div style={{ width: r.bp / 100 + "%" }} />
            </div>
          )}
          <b>{euro(r.cents)}</b> von {euro(target.structure.base)} Stammkapital
          {r.quote?.value != null && r.cents === null && (
            <p>Veröffentlichte Kapitalquote · Betrag offen</p>
          )}
        </div>
      )}
      {r.role && (
        <>
          <h3>{r.role.value ?? "Institutionelle Beziehung offen"}</h3>
          <Proof
            items={r.role.evidence}
            label={
              "Nachweise zur " +
              (r.role.value === "Organisatorische Zuordnung"
                ? "organisatorischen Zuordnung"
                : (r.role.value ?? "Beziehungsart"))
            }
          />
        </>
      )}
      {(r.capital || r.quote) && (
        <>
          <h3>
            Kapitalbeteiligung{r.cents === null && r.bp === null && " offen"}
          </h3>
          <Proof
            items={[
              ...(r.capital?.evidence ?? []),
              ...(r.quote?.evidence ?? []),
            ]}
            label="Nachweise zur Kapitalbeteiligung"
          />
          {target.capital && (
            <Proof
              items={target.capital.evidence}
              label="Nachweise zum Stammkapital"
            />
          )}
        </>
      )}
      {r.note && (
        <>
          <h3>Einordnung</h3>
          <p>{r.note.value ?? "offen"}</p>
          <Proof items={r.note.evidence} label="Nachweise zur Einordnung" />
        </>
      )}
      {!!r.context.length && (
        <Proof items={r.context} label="Weitere Nachweise" />
      )}
      {r.open && (
        <>
          <h3>Offene Punkte</h3>
          <p>{r.open}</p>
        </>
      )}
    </>
  );
}

function Help() {
  return (
    <>
      <CircleHelp className="badge" size={50} />
      <h2>Den Atlas erkunden</h2>
      <h3>Im Netz navigieren</h3>
      <p>
        Wähle eine Institution auf der Karte oder über die Suche. Die
        Kurzvorschau zeigt, mit wie vielen Institutionen sie direkt verbunden
        ist. Über „Profil öffnen“ erfährst du mehr. Mit der Taste / gelangst du
        zur Suche.
      </p>
      <p>
        Verschiebe die Karte durch Ziehen. Zoome mit Mausrad, zwei Fingern oder
        Plus und Minus. „Zurück“ stellt den vorigen Ausschnitt wieder her.
        „Gesamtansicht“ zeigt alle Institutionen.
      </p>
      <h3>Verbindungen lesen</h3>
      <p>
        Pfeile führen vom Träger bzw. Kapitalgeber zur betreffenden Institution,
        vom Mitglied zum Verband, von der Zentralbank zur Sparkasse und vom
        Rechtsträger zu seinen unselbstständigen Einheiten. Eine Prozentzahl
        bezeichnet einen Kapitalanteil. Wähle eine Linie oder eine Quote für die
        einzelnen Rollen und Nachweise.
      </p>
      <h3>Profile und Nachweise</h3>
      <p>
        Über verlinkte Namen wechselst du zwischen Profilen. „Auf Karte zeigen“
        führt zur gewählten Institution. Schließen oder Escape führt zurück zum
        bisherigen Kartenausschnitt.
      </p>
      <p>
        Klappe die Nachweise an der jeweiligen Angabe auf. Auszüge sind offline
        verfügbar. Für die Originaldokumente brauchst du eine
        Internetverbindung.
      </p>
    </>
  );
}
function Coverage() {
  return (
    <>
      <Database className="badge" size={50} />
      <h2>Datenstand und Abdeckung</h2>
      <p>Recherchestand {date(atlas.updated)}</p>
      <h3>Erfasster Bestand</h3>
      <p>{atlas.scope}</p>
      <dl>
        <div>
          <dt>Institutionen</dt>
          <dd>{atlas.graph.institutions.length}</dd>
        </div>
        <div>
          <dt>Belegte Verbindungen</dt>
          <dd>{atlas.graph.relationships.length}</dd>
        </div>
      </dl>
      <h3>Stand der Recherche</h3>
      <p>{atlas.gaps}</p>
    </>
  );
}

export function Panel({
  initial,
  close,
  focus,
}: {
  initial: Selection;
  close: () => void;
  focus: (id: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [stack, setStack] = useState<
    { selection: Selection; scroll: number; expanded: boolean[] }[]
  >([{ selection: initial, scroll: 0, expanded: [] }]);
  const { selection, scroll, expanded } = stack.at(-1)!;
  const select: Select = (next) => {
    const previous = stack.slice(0, -1);
    const dialog = ref.current!;
    // Each entry renders the same ordered disclosures from the immutable snapshot.
    const expanded = Array.from(
      dialog.querySelectorAll("details"),
      (item) => item.open,
    );
    setStack([
      ...previous,
      { selection, scroll: dialog.scrollTop, expanded },
      { selection: next, scroll: 0, expanded: [] },
    ]);
  };
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.querySelector("button")?.focus({ preventScroll: true });
    el.querySelectorAll("details").forEach((item, index) => {
      item.open = expanded[index] ?? false;
    });
    el.scrollTop = scroll;
  }, [stack, scroll, expanded]);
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
          {stack.length > 1 && (
            <button onClick={() => setStack(stack.slice(0, -1))}>
              <ArrowLeft size={16} /> Zurück
            </button>
          )}
          <span>Stichtag {date(atlas.asOf)}</span>
          <button aria-label="Schließen" onClick={close}>
            <X size={21} />
          </button>
        </div>
        <div key={stack.length}>
          {selection.kind === "help" ? (
            <Help />
          ) : selection.kind === "coverage" ? (
            <Coverage />
          ) : selection.kind === "relationship" ? (
            <Relationship
              row={atlas.relationship(selection.id)}
              select={select}
            />
          ) : (
            <Profile
              profile={atlas.profile(selection.id)}
              select={select}
              show={() => {
                close();
                focus(selection.id);
              }}
            />
          )}
        </div>
      </div>
    </dialog>
  );
}
