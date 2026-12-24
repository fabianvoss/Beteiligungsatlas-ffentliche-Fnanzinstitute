import { useState, useRef, useEffect, useMemo, type ReactNode } from "react";
import {
  CalendarDays,
  ArrowUpRight,
  ArrowLeft,
  CircleHelp,
  Search,
  Database,
  Info,
  ListTree,
  Waypoints,
  X,
} from "lucide-react";
import { createRoot } from "react-dom/client";
import { Network } from "./network.tsx";
import { useNavigation } from "./navigation.ts";
import { useOutsidePress } from "./outside.ts";
import { usePhone } from "./phone.ts";
import { Panel } from "./details.tsx";
import type { Select, Selection } from "./links.tsx";
import { atlas, date, historical, regionalOverview } from "./model.ts";
import { RelationshipFilters, useRelationshipFilters } from "./filters.tsx";
import { Regions } from "./regional-view.tsx";
import { IndirectToggle, totalNet } from "./holdings.tsx";

const { graph } = atlas;
function Header({
  select,
  openResult,
  home,
  tools,
}: {
  select: Select;
  openResult: (id: string) => void;
  /** Leaves any selection for the whole net. */
  home: () => void;
  /** What stands beside the search on a phone. */
  tools: ReactNode;
}) {
  const phone = usePhone();
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const search = useRef<HTMLDivElement>(null);
  useOutsidePress(search, () => setQuery(""));
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        e.key === "/" &&
        !document.querySelector("dialog") &&
        document.activeElement !== input.current &&
        !e.metaKey &&
        !e.ctrlKey
      ) {
        e.preventDefault();
        input.current?.focus();
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);
  const results = atlas.search(query);
  function open(id: string) {
    setQuery("");
    openResult(id);
  }
  return (
    <header>
      <div className="wrap">
        <button
          className="brand"
          aria-label="Beteiligungsatlas, zur Startansicht"
          title="Zur Startansicht"
          onClick={home}
        >
          <svg width="33" height="33" viewBox="0 0 36 36" aria-hidden="true">
            <g stroke="currentColor" fill="none" strokeWidth="1.5">
              {[0, 60, 120].map((a) => (
                <ellipse
                  key={a}
                  cx="18"
                  cy="18"
                  rx="8"
                  ry="16"
                  transform={"rotate(" + a + " 18 18)"}
                />
              ))}
            </g>
            <circle cx="18" cy="18" r="2.75" fill="currentColor" />
          </svg>
          <span>Beteiligungsatlas</span>
        </button>
        <div
          className="search"
          ref={search}
          onBlur={(e) => {
            // Safari fokussiert angeklickte Schaltflächen nicht. Ohne neues
            // Fokusziel muss die Liste stehen bleiben, sonst geht der Klick verloren.
            if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
              setQuery("");
          }}
        >
          <Search size={19} />
          <input
            type="search"
            ref={input}
            placeholder={phone ? "Suchen" : "Name oder Kürzel suchen"}
            aria-label="Institution oder Kürzel suchen"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && results.length) {
                e.preventDefault();
                open(results[0].id);
              }
              if (e.key === "Escape") setQuery("");
            }}
          />
          {!query && <kbd>/</kbd>}
          {query.trim() && (
            <div className="results">
              {results.length ? (
                results.map((h) => (
                  <button key={h.id} onClick={() => open(h.id)}>
                    <b>{h.short}</b> {h.name !== h.short && h.name}
                  </button>
                ))
              ) : (
                <p>Kein Treffer im erfassten Bestand.</p>
              )}
            </div>
          )}
        </div>
        <div className="resources">
          {tools}
          {!phone && <CoverageButton select={select} />}
          <button
            aria-label="Hilfe"
            title="Hilfe"
            onClick={() => select({ kind: "help" })}
          >
            <CircleHelp size={20} />
          </button>
        </div>
      </div>
    </header>
  );
}

function CoverageButton({ select }: { select: Select }) {
  return (
    <button
      className={"coverage" + (historical ? " historical" : "")}
      title={
        (historical ? "Historischer Datenstand" : "Datenstand") +
        " und Abdeckung"
      }
      onClick={() => select({ kind: "coverage" })}
    >
      <Database size={18} />
      <span className="on-wide">
        {historical ? "Historischer Datenstand" : "Datenstand"}{" "}
        <span>{date(atlas.updated)}</span>
      </span>
    </button>
  );
}

function App() {
  const phone = usePhone();
  const [selected, select] = useState<Selection>();
  const navigation = useNavigation();
  const [view, setView] = useState<"network" | "regions">("network");
  const filters = useRelationshipFilters(graph);
  const current = navigation.view.focus
    ? atlas.profile(navigation.view.focus)
    : undefined;
  const previous = navigation.history.at(-1)?.focus;
  const { focus } = navigation.view;
  const { hiddenKinds } = filters;
  const holdings = useMemo(
    () => (focus ? totalNet(focus, hiddenKinds) : undefined),
    [focus, hiddenKinds],
  );
  const other = view === "network" ? "regions" : "network";
  const viewSwitch = regionalOverview && (
    <div className="view-switch glass" role="group" aria-label="Ansicht">
      <button
        aria-pressed={view === "network"}
        title="Netz"
        onClick={() => setView("network")}
      >
        <Waypoints size={18} />
        <span className="on-wide">Netz</span>
      </button>
      <button
        aria-pressed={view === "regions"}
        title="Länderübersicht"
        onClick={() => setView("regions")}
      >
        <ListTree size={18} />
        <span className="on-wide">Länderübersicht</span>
      </button>
    </div>
  );
  /** One button that leads to the other view. */
  const viewButton = regionalOverview && (
    <button
      aria-label={other === "regions" ? "Länderübersicht" : "Netz"}
      title={other === "regions" ? "Länderübersicht" : "Netz"}
      onClick={() => setView(other)}
    >
      {other === "regions" ? <ListTree size={20} /> : <Waypoints size={20} />}
    </button>
  );
  const indirect = view === "network" && holdings && (
    <IndirectToggle
      active={navigation.indirect}
      note={holdings.note}
      change={navigation.showIndirect}
    />
  );
  return (
    <>
      <div className={`stage map ${view === "regions" ? "region-stage" : ""}`}>
        <Header
          select={select}
          openResult={navigation.focus}
          home={() => {
            setView("network");
            navigation.reset();
          }}
          tools={
            phone && (
              <>
                {viewButton}
                <RelationshipFilters filters={filters} />
              </>
            )
          }
        />
        <main>
          <div className={"controls" + (current ? " focused" : "")}>
            <div className="heading">
              {current ? (
                <div
                  className="preview"
                  role="region"
                  aria-label="Kurzvorschau"
                >
                  <button
                    className="back"
                    onClick={navigation.back}
                    aria-label="Zurück"
                  >
                    <ArrowLeft size={18} />
                    <span className="on-wide">
                      Zurück
                      {previous && " · " + atlas.profile(previous).short}
                    </span>
                  </button>
                  <div className="title">
                    <h1>{current.short}</h1>
                    <p>
                      {current.name && current.name !== current.short && (
                        <span>{current.name}</span>
                      )}
                      {phone && indirect && navigation.indirect ? (
                        <span className="shown">
                          Mit mittelbaren Beteiligungen
                        </span>
                      ) : (
                        <span>
                          {current.kind} · {current.connections}{" "}
                          {current.connections === 1
                            ? "erfasste Verbindung"
                            : "erfasste Verbindungen"}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="actions">
                    {phone && indirect}
                    <button
                      className="profile"
                      aria-label="Profil öffnen"
                      title="Profil öffnen"
                      onClick={() =>
                        select({ kind: "profile", id: current.id })
                      }
                    >
                      {phone ? (
                        <Info size={20} />
                      ) : (
                        <>
                          Profil öffnen <ArrowUpRight size={16} />
                        </>
                      )}
                    </button>
                    <button
                      className="release"
                      aria-label="Auswahl aufheben"
                      title="Auswahl aufheben"
                      onClick={navigation.release}
                    >
                      <X size={18} />
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <h1>
                    {view === "regions" ? "Länderübersicht" : "Beziehungsnetz"}
                  </h1>
                  <div className="date">
                    <CalendarDays size={14} /> Stichtag {date(atlas.asOf)} <i />
                    {graph.institutions.length} Institutionen
                  </div>
                </div>
              )}
            </div>
            {phone && !current && <CoverageButton select={select} />}
            {!phone && (
              <div className="view-toolbar">
                {viewSwitch}
                <RelationshipFilters filters={filters} />
                {indirect}
              </div>
            )}
          </div>
          {view === "regions" && regionalOverview ? (
            <Regions
              overview={regionalOverview}
              graph={filters.graph}
              active={navigation.view.focus}
              focus={navigation.focus}
              select={select}
            />
          ) : (
            <Network
              graph={filters.graph}
              navigation={navigation}
              holdings={holdings?.net}
              select={(id) => select({ kind: "relationship", id })}
              calculate={(source, target) =>
                select({ kind: "share", source, target })
              }
            />
          )}
        </main>
      </div>
      {selected && (
        <Panel
          initial={selected}
          close={() => select(undefined)}
          focus={(id) => {
            setView("network");
            navigation.focus(id);
          }}
        />
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
