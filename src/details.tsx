import { ClassEvidence } from "./class-evidence.tsx";
import { AssociationContext } from "./association-presentation.tsx";
import { useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CircleHelp,
  Database,
  Info,
  MapPin,
  MoveRight,
  X,
  ChevronRight,
} from "lucide-react";
import {
  relationshipKinds,
  type ProfileData,
  type Connection,
} from "./atlas.ts";
import { categories, relationshipColors } from "./symbols.ts";
import {
  associationFigure,
  associationLabel,
  associationNote,
  atlas,
  combinedQuote,
  soleHolderText,
  reference,
  historical,
  regionalOverview,
  date,
  euro,
  percent,
  connectionLabel,
  sightNames,
  sightNotes,
} from "./model.ts";
import { useNarrow, usePhone } from "./phone.ts";
import { SightIcon } from "./sight-button.tsx";
import { Proof } from "./evidence.tsx";
import { Countries, OverviewTotals } from "./coverage.tsx";
import { Association } from "./association.tsx";
import { Capital } from "./capital.tsx";
import { IndirectShares, ShareCalculation } from "./share-view.tsx";
import { Name, type Select, type Selection } from "./links.tsx";
import { WayCalculation } from "./way.tsx";

const category = (id: string) => categories[atlas.profile(id).kind];

function Connections({
  title,
  rows,
  current,
  select,
  caption = connectionLabel,
}: {
  title: string;
  rows: Connection[];
  caption?: (row: Connection) => string;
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
              {caption(r)} <ChevronRight size={15} />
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
  const coverage = atlas.coverage.filter((row) =>
    row.institutions?.includes(p.id),
  );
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
                      conflict={field.conflict}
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
        caption={() => "Trägerschaft"}
        current={p.id}
        select={select}
      />
      {p.association ? (
        <Association id={p.id} association={p.association} select={select} />
      ) : (
        <Capital profile={p} select={select} />
      )}
      <Connections
        title="Eigene Beteiligungen"
        rows={p.investments}
        current={p.id}
        select={select}
      />
      <IndirectShares id={p.id} select={select} />
      <Connections
        title="Weitere Trägerschaften"
        rows={p.sponsorships}
        caption={() => "Trägerschaft"}
        current={p.id}
        select={select}
      />
      <Connections
        title="Weitere institutionelle Beziehungen"
        rows={p.institutionalConnections.filter(
          (r) => !p.association?.rows.includes(r),
        )}
        caption={(r) =>
          r.kinds
            .filter(
              (kind) =>
                kind !== "Trägerschaft" && kind !== "Kapitalbeteiligung",
            )
            .join(" und ") +
          (r.associationBp === null ? "" : " · " + percent(r.associationBp))
        }
        current={p.id}
        select={select}
      />
      <Connections
        title="Offene Fragen"
        rows={p.pending}
        caption={(r) => r.open ?? "Prüfung offen"}
        current={p.id}
        select={select}
      />
      {coverage.length > 0 && (
        <section>
          <h3>Abdeckungsstatus</h3>
          <ul className="region-coverage">
            {coverage.map((row) => (
              <li
                key={JSON.stringify([row.region, row.group, row.relationship])}
              >
                <span className="status" data-status={row.status}>
                  {row.status}
                </span>
                {row.group} · {row.relationship}
                <small>
                  Prüfbereich {row.region} · {date(row.checked)}
                </small>
              </li>
            ))}
          </ul>
          <button
            className="outline"
            onClick={() => select({ kind: "coverage" })}
          >
            Datenstand und Abdeckung <ChevronRight size={16} />
          </button>
        </section>
      )}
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
      {(r.capital || r.quote || r.capitalParticipation) && (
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
          <b>{euro(r.cents)}</b> von {euro(target.structure.base)}{" "}
          {target.structure.basisLabel}
          {r.bp !== null && r.quote?.value != null && r.cents === null && (
            <p>Veröffentlichte Kapitalquote · Betrag offen</p>
          )}
        </div>
      )}
      <ClassEvidence row={r} />
      {r.associationShare && (
        <>
          <div
            className="balance"
            style={
              { "--tint": category(r.source).color } as React.CSSProperties
            }
          >
            {associationLabel(r.target)}
            <strong>{associationFigure(r)}</strong>
            {r.associationBp !== null && (
              <div className="bar">
                <div style={{ width: r.associationBp / 100 + "%" }} />
              </div>
            )}
            <p>Keine Kapitalquote. {associationNote(r.target)}</p>
          </div>
          {r.noVotingMajority?.value && (
            <>
              <p>
                Der Mehrheitsanteil begründet keine Stimmenmehrheit. Im Netz
                „Einfluss“ bleibt der Zweckverband stehen.
              </p>
              <Proof
                items={r.noVotingMajority.evidence}
                label="Nachweis zur fehlenden Stimmenmehrheit"
              />
            </>
          )}
          <Proof
            items={r.associationShare.evidence}
            conflict={r.associationShare.conflict}
            label={"Nachweise zum " + associationLabel(r.target)}
          />
        </>
      )}
      {r.roles.map((role, i) => (
        <section key={i}>
          <h3>{role.value ?? "Institutionelle Beziehung offen"}</h3>
          {role.value === "Trägerschaft" && r.soleHolder && (
            <p>{soleHolderText(r)}</p>
          )}
          {role.value === "Organisatorische Zuordnung" && (
            <p>
              {atlas.profile(r.source).kind === "Unselbstständige Einheit"
                ? "Eine unselbstständige Einheit kann Teil einer anderen sein."
                : "Eine unselbstständige Einheit gehört zu einem Rechtsträger."}{" "}
              Die organisatorische Zuordnung begründet keine Kapitalbeteiligung.
            </p>
          )}
          <Proof
            items={role.evidence}
            conflict={role.conflict}
            label={
              "Nachweise zur " +
              (role.value === "Organisatorische Zuordnung"
                ? "organisatorischen Zuordnung"
                : (role.value ?? "Beziehungsart"))
            }
          />
        </section>
      ))}
      {(r.capital || r.quote || r.capitalParticipation) && (
        <>
          <h3>
            Kapitalbeteiligung
            {!r.kinds.includes("Kapitalbeteiligung") && " offen"}
          </h3>
          <Proof
            items={
              r.capitalParticipation?.evidence ??
              r.capital?.evidence ??
              r.quote?.evidence ??
              []
            }
            conflict={
              r.capitalParticipation?.conflict ??
              r.capital?.conflict ??
              (!r.capital ? r.quote?.conflict : undefined)
            }
            label="Nachweise zur Kapitalbeteiligung"
          />
          {(r.capital || r.capitalParticipation) && r.quote && (
            <Proof
              items={r.quote.evidence}
              conflict={r.quote.conflict}
              label="Nachweise zur veröffentlichten Kapitalquote"
            />
          )}
          {r.capitalParticipation && r.capital && (
            <Proof
              items={r.capital.evidence}
              conflict={r.capital.conflict}
              label="Nachweise zum Kapitalbetrag"
            />
          )}
          {target.capitalBasis && (
            <Proof
              items={target.capitalBasis.evidence}
              conflict={target.capitalBasis.conflict}
              label="Nachweise zur Bezugsgröße"
            />
          )}
          {target.capital && (
            <Proof
              items={target.capital.evidence}
              conflict={target.capital.conflict}
              label={"Nachweise zum " + target.structure.basisLabel}
            />
          )}
        </>
      )}
      {r.combined && (
        <>
          <h3>Umfang der Quote</h3>
          <p>{combinedQuote(r)}</p>
          {r.combined.evidence.length > 0 && (
            <Proof
              items={r.combined.evidence}
              conflict={r.combined.conflict}
              label="Nachweise zum Umfang der Quote"
            />
          )}
        </>
      )}
      {r.note && (
        <>
          <h3>Einordnung</h3>
          <p>{r.note.value ?? "offen"}</p>
          <Proof
            items={r.note.evidence}
            conflict={r.note.conflict}
            label="Nachweise zur Einordnung"
          />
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
  const phone = usePhone();
  const narrow = useNarrow();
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
        am Rechner mit Plus und Minus. „Zurück“ stellt den vorigen Ausschnitt
        wieder her. Das Kreuz neben dem Profil hebt die Auswahl auf, das Netz
        bleibt an derselben Stelle. „Gesamtansicht“ und das Zeichen des Atlas
        führen zur Gesamtansicht.
      </p>
      <p>
        In der Gesamtansicht sind alle Institutionen als Lichter zu sehen. Je
        mehr Verbindungen, desto heller. Aus der Nähe werden daraus Zeichen mit
        Namen.
      </p>
      <p>
        Um eine gewählte Institution stehen ihre Nachbarn, nach Art und Anteil
        geordnet. Bei vielen Nachbarn bekommen die höchsten Anteile zuerst einen
        Namen, Vergrößern zeigt die übrigen. Alle anderen Institutionen stehen
        blass darum herum. Folge den Linien durch Verschieben: Was in die Mitte
        kommt, wird deutlich und zeigt Namen und Anteile. Weit herausgezoomt
        führt das Netz in die Gesamtansicht zurück. Dort leuchtet die letzte
        Auswahl noch etwas heller.
      </p>
      <p>
        „Filter“ hebt eine oder mehrere Arten hervor. Direkt verbundene
        Institutionen bleiben sichtbar, die übrigen verblassen an ihrem Platz.
        Bei ausgewählter Institution oder geöffnetem Weg ruht der Filter. Bund
        und Länder bilden eine Art. Gesellschaften umfassen auch Stiftungen und
        unselbstständige Einheiten.
      </p>
      <h3>Farben und Zeichen</h3>
      {narrow && (
        <ul className="key">
          <li>
            <SightIcon sight="direct" size={18} /> Ansicht: {sightNames.direct}
          </li>
          <li>
            <SightIcon sight="influence" size={18} /> Ansicht:{" "}
            {sightNames.influence}
          </li>
          <li>
            <SightIcon sight="assets" size={18} /> Ansicht: {sightNames.assets}
          </li>
          <li>
            <Info size={18} /> Profil öffnen
          </li>
          <li>
            <Database size={18} /> Datenstand
            {phone && ", in der Gesamtansicht"}
          </li>
        </ul>
      )}
      <ul className="key">
        {Object.entries(categories)
          .filter(([kind]) =>
            atlas.graph.institutions.some((n) => n.kind === kind),
          )
          .map(([kind, { Icon, color, label }]) => (
            <li key={kind}>
              <Icon size={18} color={color} /> {label}
            </li>
          ))}
      </ul>
      <ul className="key">
        {relationshipKinds
          .filter((kind) =>
            atlas.graph.relationships.some((r) => r.kinds.includes(kind)),
          )
          .map((kind) => (
            <li key={kind}>
              <MoveRight size={18} color={relationshipColors[kind]} /> {kind}
            </li>
          ))}
      </ul>
      <h3>Verbindungen lesen</h3>
      <p>
        Pfeile führen vom Träger bzw. Kapitalgeber zur betreffenden Institution,
        vom Mitglied zum Verband, von der Zentralbank zur Sparkasse und vom
        Rechtsträger zu seinen unselbstständigen Einheiten. Bei Treuhand führt
        der Pfeil vom Treugeber zum Treuhänder. Eine Prozentzahl bezeichnet
        einen Kapitalanteil oder den festgelegten Anteil eines Mitglieds an
        einem Verband. Die Pfeilfarben kennzeichnen die Beziehungsarten. Mit der
        Maus über einem Pfeil erscheint ein Hinweis. Wähle eine Linie oder eine
        Quote für die einzelnen Rollen und Nachweise.
      </p>
      <h3>Einfluss und Vermögen</h3>
      <p>
        Manche Anteile laufen über andere, etwa über eine Holding, einen
        Zweckverband oder eine Bank, oder ein Treuhänder hält sie. Der Knopf in
        der Kopfzeile schaltet die Ansichten der Reihe nach durch:{" "}
        {sightNames.direct}, {sightNames.influence}, {sightNames.assets}. Beide
        zeigen um die gewählte Institution die Eigentümer und die Beteiligungen
        in Prozent. Der Hinweis bei der Ansicht nennt die ausgeblendeten
        Zwischenstufen.
      </p>
      <p>
        <strong>{sightNames.influence}</strong> fragt, wer über die Anteile
        verfügt. {sightNotes.influence} Sie zählen dort zusammen mit den
        eigenen. Ohne Mehrheit bleibt die Gesellschaft selbst mit ihrem Anteil
        stehen, genau 50 % sind keine Mehrheit. Jeder Anteil zählt genau einmal.
        Ein Anteil am Zweckverband zählt dabei wie eine Kapitalquote, auch wenn
        die Stimmen davon abweichen können.
      </p>
      <p>
        <strong>{sightNames.assets}</strong> fragt, wem welcher Teil rechnerisch
        zuzurechnen ist. Entlang einer Kette werden die Anteile multipliziert.
        Wer nachweislich alleiniger Träger ist, zählt mit 100 %. Hält eine
        Institution über eine wechselseitige Beteiligung Anteile an sich selbst,
        verteilen sie sich auf die übrigen Eigentümer. {sightNotes.assets}{" "}
        Besonderheiten stehen im Profil, wo sie belegt sind.
      </p>
      <p>
        In beiden Ansichten zählt eine belegte Treuhand beim Treugeber. Den
        Treuhänder nennt der Weg. Fehlt in einer Kette ein belegter Anteil,
        steht dort „mindestens“, ohne jeden belegten Anteil „offen“. Auch Träger
        ohne festgelegten Anteil stehen mit „offen“ da. Mitgliedschaften ohne
        Anteil fehlen.{" "}
        {atlas.associationEndpoints
          ? "Die Mehrheitsregel für Einfluss gilt auch an Verbänden. In Vermögen wird der belegte Teil über den Verband weitergerechnet, der Rest für unbekannte Halter bleibt beim Verband. Gemeldete besondere Quoten stehen gesondert."
          : "Hinter einem Regionalverband wird nicht weiter nach oben gerechnet."}
      </p>
      <p>
        Durchgezogene Linien stehen für unmittelbare Anteile, gestrichelte
        laufen ganz oder teilweise über andere. Gepunktete Beteiligungen sind
        zum Stichtag nicht belegt.
      </p>
      <p>
        Tippe auf eine Linie, eine Prozentzahl oder die Institution an ihrem
        Ende: Der ganze Weg ordnet sich in der Reihenfolge seiner Schritte, das
        übrige Netz steht blass dahinter. Eine Institution des Wegs öffnet ihr
        Netz, „Zurück“ führt wieder zum Weg und von dort ins Netz, „Rechenweg“
        zeigt die Rechnung mit den Nachweisen. Die Rechnung nach Vermögen lässt
        sich auch im Profil unter „Mittelbare Beteiligungen“ öffnen.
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
function Coverage({ select }: { select: Select }) {
  return (
    <>
      <Database className="badge" size={50} />
      <h2>Datenstand und Abdeckung</h2>
      <p>Recherchestand {date(atlas.updated)}</p>
      {historical && (
        <p>
          <a href="?datenstand=aktuell">Zum aktuellen Beziehungsnetz</a>
        </p>
      )}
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
      {regionalOverview && (
        <>
          <OverviewTotals overview={regionalOverview} />
          <Countries overview={regionalOverview} select={select} />
        </>
      )}
      <h3>Stand der Recherche</h3>
      <p>{atlas.gaps}</p>
      {atlas.coverage.map((row) => (
        <section
          key={JSON.stringify([row.region, row.group, row.relationship])}
          className="coverageEntry"
        >
          <h3>{row.region}</h3>
          <p>
            {row.group} · {row.relationship}
          </p>
          <strong>
            {row.status} · {date(row.checked)}
          </strong>
          {row.universe && <p>Grundgesamtheit – {row.universe}</p>}
          <p>{row.reason}</p>
          {row.evidence.length > 0 && <Proof items={row.evidence} />}
        </section>
      ))}
      {reference.graph.institutions.some((i) => i.id === "nordlb") && (
        <section>
          <h3>Historischer Referenzfall</h3>
          <button
            className="outline"
            onClick={() => select({ kind: "historical" })}
          >
            NORD/LB · {date(reference.asOf)} <ChevronRight size={16} />
          </button>
          {!historical && (
            <p>
              <a href="?datenstand=nordlb-2025-12-31">
                Historisches Beziehungsnetz öffnen
              </a>
            </p>
          )}
        </section>
      )}
    </>
  );
}

function HistoricalReference() {
  const p = reference.profile("nordlb");
  const s = p.structure;
  const archive = { sourceList: reference.sources, asOf: reference.asOf };
  return (
    <>
      <h2>Historischer Referenzfall NORD/LB</h2>
      <p>
        Stichtag {date(reference.asOf)} · Recherchestand{" "}
        {date(reference.updated)}
      </p>
      <h3>Kapitalstruktur</h3>
      <p>Stammkapital {euro(s.base)}</p>
      {p.capital && <Proof items={p.capital.evidence} {...archive} />}
      <table aria-label="Historische Kapitalstruktur">
        <thead>
          <tr>
            <th>Träger</th>
            <th>Betrag</th>
            <th>Quote</th>
          </tr>
        </thead>
        <tbody>
          {s.rows.map((r) => (
            <tr key={r.id}>
              <td>{reference.profile(r.source).short}</td>
              <td>{euro(r.cents)}</td>
              <td>{percent(r.bp)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th>Summe</th>
            <td>{euro(s.total)}</td>
            <td>{s.complete ? "100,00 %" : "offen"}</td>
          </tr>
        </tfoot>
      </table>
      <h3>Belege zu den Trägern</h3>
      {s.rows.map((r) => (
        <Proof
          key={r.id}
          label={"Nachweise · " + reference.profile(r.source).short}
          items={[...(r.role?.evidence ?? []), ...(r.capital?.evidence ?? [])]}
          {...archive}
        />
      ))}
      {s.groups.map((g) => (
        <section key={g.id}>
          <h3>
            {g.short} · {percent(g.bp)}
          </h3>
          <p>
            {g.members.map((r) => euro(r.cents)).join(" + ")} = {euro(g.cents)}
          </p>
          <p>
            {euro(g.cents)} ÷ {euro(s.base)} × 100 ≈ {percent(g.bp)}
          </p>
          <p>Berechnet · {percent(g.bp)}</p>
          <p>Veröffentlicht · {percent(g.published.value)}</p>
          <Proof
            items={[...g.published.evidence, ...g.breakdown]}
            {...archive}
          />
        </section>
      ))}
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
  }, [stack.length, scroll, expanded]);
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
          <span>
            Stichtag{" "}
            {date(
              selection.kind === "historical" ? reference.asOf : atlas.asOf,
            )}
          </span>
          <button aria-label="Schließen" onClick={close}>
            <X size={21} />
          </button>
        </div>
        <div key={stack.length}>
          {selection.kind === "help" ? (
            <Help />
          ) : selection.kind === "coverage" ? (
            <Coverage select={select} />
          ) : selection.kind === "historical" ? (
            <HistoricalReference />
          ) : selection.kind === "association-context" ? (
            <AssociationContext {...selection} select={select} />
          ) : selection.kind === "way" ? (
            <WayCalculation {...selection} select={select} />
          ) : selection.kind === "share" ? (
            <ShareCalculation {...selection} select={select} />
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
