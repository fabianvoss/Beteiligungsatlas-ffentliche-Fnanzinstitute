import { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  CalendarDays,
  ChartPie,
  ChevronRight,
  Layers,
  ArrowUpRight,
  ArrowLeft,
  CircleHelp,
  Share2,
  Network,
  Search,
  Calculator,
  ArrowRight,
  Database,
} from "lucide-react";
import { Network as Galaxy } from "./network.tsx";
import { category } from "./symbols.ts";
import { useNavigation } from "./navigation.ts";
import {
  Panel,
  sourcePanel,
  calculationPanel,
  capitalSelection,
  helpPanel,
  type Select,
  type Selection,
} from "./details.tsx";
import { atlas, singles, date, euro, percent, type Row } from "./model.ts";

const { profile, group, combined, graph, holderCount } = atlas;
const openRoles = atlas.holders.length - holderCount;
const holderSummary =
  holderCount + " Träger" + (openRoles ? " · " + openRoles + " offen" : "");
const color = (id: string) => category(id).color;
function Header({
  select,
  openResult,
}: {
  select: Select;
  openResult: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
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
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setQuery("");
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
                    <b>{h.short}</b> {h.name}
                  </button>
                ))
              ) : (
                <p>Kein Treffer im erfassten Bestand.</p>
              )}
            </div>
          )}
        </div>
        <div className="resources">
          <button className="sources" onClick={() => select(sourcePanel)}>
            <BookOpen size={19} />
            Quellen
          </button>
          <button
            aria-label="Hilfe"
            title="Hilfe"
            onClick={() => select(helpPanel)}
          >
            <CircleHelp size={20} />
          </button>
        </div>
      </div>
    </header>
  );
}

function Chart({
  rows,
  active,
  hover,
  select,
}: {
  rows: Row[];
  active?: Row;
  hover: (row?: Row) => void;
  select: Select;
}) {
  const { Icon } = category(profile.id);
  let start = -Math.PI / 2;
  const point = (angle: number) =>
    [160 + 132 * Math.cos(angle), 160 + 132 * Math.sin(angle)].join(" ");
  return (
    <div className="chart">
      <svg viewBox="0 0 320 320" aria-hidden="true">
        {rows.map((r) => {
          if (r.bp === null) return null;
          const end = start + (2 * Math.PI * r.bp) / 10000;
          const path =
            "M " +
            point(start + 0.006) +
            " A 132 132 0 " +
            (r.bp > 5000 ? 1 : 0) +
            " 1 " +
            point(end - 0.006);
          start = end;
          return (
            <path
              key={r.id}
              d={path}
              fill="none"
              stroke={color(r.id)}
              strokeWidth={active === r ? 52 : 44}
              opacity={active && active !== r ? 0.55 : 1}
              onMouseEnter={() => hover(r)}
              onMouseLeave={() => hover()}
              onClick={() => select(capitalSelection(r.id))}
            >
              <title>
                {r.short} · {percent(r.bp)}
              </title>
            </path>
          );
        })}
      </svg>
      <div className="center">
        {active ? (
          <>
            <span>{active.short}</span>
            <b>{percent(active.bp)}</b>
            <span>{euro(active.cents)}</span>
          </>
        ) : (
          <>
            <Icon size={26} />
            <span>Stammkapital</span>
            <strong>{euro(profile.capital.value)}</strong>
          </>
        )}
      </div>
    </div>
  );
}

function Structure({ select, grouped }: { select: Select; grouped: boolean }) {
  const [hovered, hover] = useState<Row>();
  const { rows, total } = atlas.capital(grouped);
  return (
    <section>
      <div className="content">
        <Chart rows={rows} active={hovered} hover={hover} select={select} />
        <table>
          <thead>
            <tr>
              <th>Träger</th>
              <th>Kapitalbetrag</th>
              <th>Kapitalquote</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.id}
                className={hovered === r ? "active" : ""}
                onClick={() => select(capitalSelection(r.id))}
                onMouseEnter={() => hover(r)}
                onMouseLeave={() => hover(undefined)}
              >
                <td>
                  <button>
                    <i style={{ background: color(r.id) }} />
                    {r.short}
                  </button>
                </td>
                <td>{euro(r.cents)}</td>
                <td>{percent(r.bp)}</td>
                <td>
                  <ChevronRight size={16} />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th>Summe</th>
              <td>{euro(total)}</td>
              <td>
                {total === null || profile.capital.value === null
                  ? "offen"
                  : "100,00 %"}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      <button className="calc" onClick={() => select(calculationPanel)}>
        <Calculator size={19} />
        <strong>{group.label}</strong>
        <span>
          {atlas.members
            .map((r) => r.short + " " + percent(r.bp))
            .join("  +  ")}{" "}
          ≈ <b>{percent(combined.bp)}</b>
        </span>
        <em>
          Rechenweg <ArrowRight size={16} />
        </em>
      </button>
    </section>
  );
}

function App() {
  const [selected, select] = useState<Selection>();
  const [grouped, setGrouped] = useState(false);
  const [network, setNetwork] = useState(true);
  const navigation = useNavigation();
  const current = [profile, ...atlas.holders].find(
    (h) => h.id === navigation.view.focus,
  );
  const previous = graph.institutions.find(
    (h) => h.id === navigation.history.at(-1)?.focus,
  );
  return (
    <>
      <div className={"stage " + (network ? "map" : "data")}>
        <Header
          select={select}
          openResult={
            network ? navigation.focus : (id) => select({ kind: "profile", id })
          }
        />
        <main>
          <div className="heading">
            {network ? (
              current ? (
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
                    <ArrowLeft size={16} /> Zurück{" "}
                    {previous && " · " + previous.short}
                  </button>
                  <h1>{current.short}</h1>
                  <p>
                    {"kind" in current
                      ? current.kind +
                        " · " +
                        (current.role.value ?? "Trägerschaft offen") +
                        " · " +
                        percent(singles.find((r) => r.id === current.id)!.bp) +
                        " an " +
                        profile.short
                      : (profile.form.value ?? "Rechtsform offen") +
                        " · " +
                        holderSummary}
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
                  <h1>Beziehungsnetz</h1>
                  <div className="date">
                    <CalendarDays size={14} /> Stichtag {date(atlas.asOf)} <i />
                    {graph.institutions.length} Institutionen
                  </div>
                </div>
              )
            ) : (
              <div>
                <h1>
                  <button
                    onClick={() => select({ kind: "profile", id: profile.id })}
                    title="Institutsprofil"
                  >
                    {profile.short}
                    <ArrowUpRight size={22} />
                  </button>
                </h1>
                <p>{profile.name ?? "Name offen"}</p>
                <div className="date">
                  <CalendarDays size={14} /> Stichtag {date(atlas.asOf)} <i />
                  {holderSummary}
                </div>
              </div>
            )}
            <div>
              <div className="tabs glass">
                <button aria-pressed={network} onClick={() => setNetwork(true)}>
                  <Share2 size={16} />
                  Netzwerk
                </button>
                <button
                  aria-pressed={!network}
                  onClick={() => setNetwork(false)}
                >
                  <ChartPie size={16} />
                  Kapitalstruktur
                </button>
              </div>
              {network && grouped && (
                <button
                  className="summary"
                  onClick={() => select(calculationPanel)}
                >
                  <Calculator size={15} />
                  {group.short} · {percent(combined.bp)}{" "}
                  <ChevronRight size={15} />
                </button>
              )}
            </div>
          </div>
          {network ? (
            <Galaxy
              graph={graph}
              navigation={navigation}
              select={(id) => select({ kind: "relationship", id })}
            />
          ) : (
            <Structure
              key={String(grouped)}
              select={select}
              grouped={grouped}
            />
          )}
          <div className="grouping glass">
            <button aria-pressed={!grouped} onClick={() => setGrouped(false)}>
              <Network size={16} />
              Einzeln
            </button>
            <button aria-pressed={grouped} onClick={() => setGrouped(true)}>
              <Layers size={16} />
              Zusammengefasst
            </button>
          </div>
        </main>
      </div>
      <footer>
        <Database size={16} />
        <div>
          <strong>{atlas.scope}</strong>
          <p>{atlas.gaps}</p>
        </div>
        <span>Datenstand {date(atlas.updated)}</span>
      </footer>
      {selected && (
        <Panel
          selection={selected}
          select={select}
          close={() => select(undefined)}
        />
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
