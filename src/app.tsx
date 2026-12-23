import { useState, useRef, useEffect, useMemo } from "react";
import {
  CalendarDays,
  ArrowUpRight,
  ArrowLeft,
  CircleHelp,
  Search,
  Database,
} from "lucide-react";
import { createRoot } from "react-dom/client";
import { Network } from "./network.tsx";
import { useNavigation } from "./navigation.ts";
import { Panel } from "./details.tsx";
import type { Select, Selection } from "./links.tsx";
import { atlas, date, historical, regionalOverview } from "./model.ts";
import { RelationshipFilters, useRelationshipFilters } from "./filters.tsx";
import { Regions } from "./regional-view.tsx";
import { HoldingsSwitch, totalNet } from "./holdings.tsx";

const { graph } = atlas;
function Header({
  select,
  openResult,
}: {
  select: Select;
  openResult: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const search = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function outside(e: PointerEvent) {
      if (!search.current?.contains(e.target as Node)) setQuery("");
    }
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  }, []);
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
        <div className="brand">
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
          Beteiligungsatlas
        </div>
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
            placeholder="Name oder Kürzel suchen"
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
          <button
            className="coverage"
            title="Datenstand und Abdeckung"
            onClick={() => select({ kind: "coverage" })}
          >
            <Database size={16} />{" "}
            {historical ? "Historischer Datenstand" : "Datenstand"}{" "}
            <span>{date(atlas.updated)}</span>
          </button>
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

function App() {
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
  return (
    <>
      <div className={`stage map ${view === "regions" ? "region-stage" : ""}`}>
        <Header select={select} openResult={navigation.focus} />
        <main>
          <div className="heading">
            {current ? (
              <div className="preview" role="region" aria-label="Kurzvorschau">
                <button
                  className="back"
                  onClick={navigation.back}
                  aria-label="Zurück"
                >
                  <ArrowLeft size={16} /> Zurück{" "}
                  {previous && " · " + atlas.profile(previous).short}
                </button>
                <h1>{current.short}</h1>
                <p>
                  {current.name && current.name !== current.short && (
                    <>
                      {current.name}
                      <br />
                    </>
                  )}
                  {current.kind} · {current.connections}{" "}
                  {current.connections === 1
                    ? "erfasste Verbindung"
                    : "erfasste Verbindungen"}
                </p>
                <button
                  className="profile"
                  onClick={() => select({ kind: "profile", id: current.id })}
                >
                  Profil öffnen <ArrowUpRight size={16} />
                </button>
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
          <div className="view-toolbar">
            {regionalOverview && (
              <div
                className="view-switch glass"
                role="group"
                aria-label="Ansicht"
              >
                <button
                  aria-pressed={view === "network"}
                  onClick={() => setView("network")}
                >
                  Netz
                </button>
                <button
                  aria-pressed={view === "regions"}
                  onClick={() => setView("regions")}
                >
                  Länderübersicht
                </button>
              </div>
            )}
            <RelationshipFilters filters={filters} />
            {view === "network" && holdings && (
              <HoldingsSwitch
                total={navigation.total}
                {...("reason" in holdings
                  ? { reason: holdings.reason }
                  : { without: holdings.without })}
                change={navigation.showTotal}
              />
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
              holdings={
                holdings && "net" in holdings ? holdings.net : undefined
              }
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
