import { useState, useRef, useEffect, useMemo, useId } from "react";
import {
  CalendarDays,
  ArrowLeft,
  CircleHelp,
  Search,
  Database,
  Info,
  X,
} from "lucide-react";
import { createRoot } from "react-dom/client";
import { counts, highlight, type Choice } from "./highlight.ts";
import { InstitutionFilter } from "./institution-filter.tsx";
import { Network } from "./network.tsx";
import { useNavigation } from "./navigation.ts";
import { useOutsidePress } from "./outside.ts";
import { usePhone } from "./phone.ts";
import { DataSheet } from "./data-sheet.tsx";
import { Panel } from "./details.tsx";
import type { Select, Selection } from "./links.tsx";
import {
  atlas,
  date,
  filterLands,
  historical,
  hyphenated,
  type Sight,
} from "./model.ts";
import { SightNotes } from "./holdings.tsx";
import { netOf, recordedNetLines } from "./net-of.ts";
import { SightButton } from "./sight-button.tsx";
import { WayResult } from "./way.tsx";
import { nameFont, figureFont } from "./lettering.ts";

const { graph, landsOf } = atlas;
function Header({
  select,
  openResult,
  home,
  sight,
  nextSight,
  hasFocus,
  sightHint,
}: {
  select: Select;
  openResult: (id: string) => void;
  /** Leaves any selection for the whole net. */
  home: () => void;
  sight: Sight;
  nextSight: () => void;
  hasFocus: boolean;
  sightHint?: string;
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
          aria-label="Beteiligungsgalaxie, zur Startansicht"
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
          <span>Beteiligungsgalaxie</span>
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
          <SightButton
            sight={sight}
            change={nextSight}
            disabled={!hasFocus}
            hint={sightHint}
          />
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

function CoverageButton({
  select,
  below,
}: {
  select: Select;
  /** Beside the zoom, as the row above belongs to the selection. */
  below?: boolean;
}) {
  return (
    <button
      className={
        "coverage" + (historical ? " historical" : "") + (below ? " below" : "")
      }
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
  /** A phone keeps a line below the net for this warning. */
  const warned = phone && historical;
  const [selected, setSelected] =
    useState<Exclude<Selection, { kind: "profile" }>>();
  const [profileShown, showProfile] = useState(false);
  const [panelSuspended, suspendPanel] = useState(false);
  const [panelKey, setPanelKey] = useState(0);
  const profileButton = useRef<HTMLButtonElement>(null);
  const navigation = useNavigation();
  function openProfile(id: string, fromPanel = false) {
    if (id !== navigation.view.focus) navigation.focus(id);
    if (fromPanel) suspendPanel(true);
    showProfile(true);
  }
  function select(selection: Selection) {
    if (selection.kind === "profile") openProfile(selection.id);
    else {
      suspendPanel(false);
      setPanelKey((key) => key + 1);
      setSelected(selection);
    }
  }
  function closeProfile() {
    showProfile(false);
    if (panelSuspended) {
      suspendPanel(false);
      setSelected(undefined);
    }
    profileButton.current?.focus({ preventScroll: true });
  }

  const [choice, setChoice] = useState<Choice>({ groups: new Set() });
  const { land } = choice;
  const filterTotals = useMemo(() => counts(graph, landsOf, land), [land]);
  const filter = useMemo(() => highlight(graph, landsOf, choice), [choice]);
  const current = navigation.view.focus
    ? atlas.profile(navigation.view.focus)
    : undefined;
  const last = navigation.history.at(-1);
  const previous =
    last?.focus &&
    (last.way
      ? "zum Weg"
      : last.focus === navigation.view.focus
        ? "zum Netz"
        : "zu " + atlas.profile(last.focus).short);
  const { focus } = navigation.view;
  useEffect(() => {
    if (!focus) {
      showProfile(false);
      if (panelSuspended) {
        setSelected(undefined);
        suspendPanel(false);
      }
    }
  }, [focus, panelSuspended]);
  const { sight } = navigation;
  const focused = useMemo(
    () => (focus ? netOf(atlas, focus, sight) : undefined),
    [focus, sight],
  );
  const { way } = navigation.view;
  /** The calculated view shown, if the focus has one and it is chosen. */
  const calculated =
    sight !== "direct" && focused?.calculated ? sight : undefined;
  const shown = calculated ? focused : undefined;
  const wayLine =
    way &&
    shown?.calculated?.lines.find(
      (l) => l.source === way.source && l.target === way.target,
    );
  const result = useRef<HTMLElement>(null);
  const { back } = navigation;
  const sightHint = useId();
  const sightNotes = shown && (
    <SightNotes
      id={sightHint}
      notes={shown.notes}
      context={
        shown.context && focus
          ? () =>
              select({
                kind: "association-context",
                id: focus,
                view: shown.context!,
                notes: shown.notes,
              })
          : undefined
      }
    />
  );
  return (
    <>
      <div className="stage map">
        <Header
          select={select}
          openResult={navigation.focus}
          home={navigation.reset}
          sight={sight}
          nextSight={navigation.nextSight}
          hasFocus={!!current}
          sightHint={shown ? sightHint : undefined}
        />
        <div className="map-content">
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
                      title={"Zurück" + (previous ? " " + previous : "")}
                    >
                      <ArrowLeft size={18} />
                    </button>
                    <div className="title">
                      <h1>{hyphenated(current.short)}</h1>
                      <p>
                        {current.name && current.name !== current.short && (
                          <span>{current.name}</span>
                        )}
                        <span>
                          {current.kind} · {current.connections}{" "}
                          {current.connections === 1
                            ? "erfasste Verbindung"
                            : "erfasste Verbindungen"}
                        </span>
                      </p>
                    </div>
                    <div className="actions">
                      {sightNotes}
                      <button
                        ref={profileButton}
                        className="profile"
                        aria-label="Profil öffnen"
                        title="Profil öffnen"
                        onClick={() =>
                          select({ kind: "profile", id: current.id })
                        }
                      >
                        <Info size={phone ? 20 : 17} />
                        <span className="on-wide">Profil</span>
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
                    <h1>Beziehungsnetz</h1>
                    <div className="date">
                      <CalendarDays size={14} /> Stichtag {date(atlas.asOf)}{" "}
                      <i />
                      {graph.institutions.length} Institutionen
                    </div>
                  </div>
                )}
              </div>
              {!warned && !current && <CoverageButton select={select} />}
            </div>
            <div className="net-area">
              <InstitutionFilter
                totals={filterTotals}
                lands={filterLands}
                choice={choice}
                paused={!!(focus || way)}
                onChange={setChoice}
              />
              {/* Before the map, so that Tab leads on into the way. */}
              {calculated && wayLine && (
                <WayResult
                  key={wayLine.source + " " + wayLine.target}
                  sight={calculated}
                  line={wayLine}
                  ref={result}
                  close={back}
                  open={() => {
                    const { stake, recorded } = wayLine;
                    if (stake)
                      select({
                        kind: "way",
                        sight: calculated,
                        stake,
                        expanded: true,
                      });
                    else select({ kind: "relationship", id: recorded! });
                  }}
                />
              )}
              <Network
                full={graph}
                highlight={filter}
                navigation={navigation}
                holdings={shown?.calculated}
                backgroundLines={recordedNetLines(atlas)}
                focusedLines={focused?.lines}
                way={wayLine}
                result={result}
                select={(id) => select({ kind: "relationship", id })}
              />
              {(warned || current) && <CoverageButton select={select} below />}
            </div>
          </main>
          {profileShown && focus && (
            <DataSheet
              key={focus}
              id={focus}
              sight={sight}
              close={closeProfile}
              returnToDetails={
                panelSuspended
                  ? () => {
                      showProfile(false);
                      suspendPanel(false);
                    }
                  : undefined
              }
              select={select}
            />
          )}
        </div>
      </div>
      {selected && (
        <Panel
          key={panelKey}
          suspended={panelSuspended}
          initial={selected}
          close={() => setSelected(undefined)}
          openProfile={(id) => openProfile(id, true)}
        />
      )}
    </>
  );
}
// The embedded Plex face can be decoded before the map measures its names.
// A slow or failed font must never prevent the page from opening; Picture still
// remeasures if a font arrives later.
const root = createRoot(document.getElementById("root")!);
let opened = false;
const open = () => {
  if (opened) return;
  opened = true;
  clearTimeout(deadline);
  root.render(<App />);
};
const deadline = window.setTimeout(open, 150);
Promise.all(
  [nameFont, figureFont].map((font) => document.fonts.load(font)),
).then(open, open);
