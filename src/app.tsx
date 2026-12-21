import { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  CalendarDays,
  ChartPie,
  ChevronRight,
  FileText,
  Landmark,
  Network,
  Search,
  Calculator,
  ArrowRight,
  Database,
} from "lucide-react";
import { Panel } from "./details.tsx";
import { atlas, date, euro, percent, singles, type Row } from "./model.ts";

const { profile, group, combined } = atlas;
const colors = [
  "#2659b7",
  "#15968f",
  "#7356b4",
  "#ea9142",
  "#5399d9",
  "#c75579",
  "#8da749",
  "#536079",
];
const color = (id: string) =>
  colors[
    id === group.id ? 0 : singles.findIndex((r) => r.id === id) % colors.length
  ];
type Select = (id: string) => void;

function Header({ select }: { select: Select }) {
  const [query, setQuery] = useState("");
  const results = atlas.search(query);
  function open(id: string) {
    setQuery("");
    select(id);
  }
  return (
    <header>
      <div className="wrap">
        <div className="brand">
          <Network size={29} />
          <div>
            Beteiligungsatlas<small>Öffentliche Finanzinstitute</small>
          </div>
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
            placeholder="Institution oder Kürzel suchen"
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
        <button className="sources" onClick={() => select("sources")}>
          <BookOpen size={19} />
          Quellen
        </button>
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
              onClick={() => select(r.id)}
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
            <Landmark size={26} />
            <span>Stammkapital</span>
            <strong>{euro(profile.capital.value)}</strong>
          </>
        )}
      </div>
    </div>
  );
}

function Structure({ select }: { select: Select }) {
  const [grouped, setGrouped] = useState(false);
  const [hovered, hover] = useState<Row>();
  const { rows, total } = atlas.capital(grouped);
  return (
    <section>
      <div className="sectionHead">
        <h2>
          <ChartPie />
          Trägerstruktur
        </h2>
        <div className="switch">
          {["Einzeln", "Zusammengefasst"].map((label, i) => (
            <button
              key={label}
              aria-pressed={grouped === !!i}
              onClick={() => {
                hover(undefined);
                setGrouped(!!i);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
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
                onClick={() => select(r.id)}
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
      <button className="calc" onClick={() => select(group.id)}>
        <Calculator size={19} />
        <strong>Niedersachsen</strong>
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
  const [selected, select] = useState("");
  return (
    <>
      <Header select={select} />
      <main className="wrap">
        <div className="intro">
          <div>
            <h1>{profile.short}</h1>
            <p>{profile.identity.length ? profile.name : "Name offen"}</p>
          </div>
          <div className="actions">
            <span>
              <CalendarDays size={17} /> Stichtag {date(atlas.asOf)}
            </span>
            <button className="outline" onClick={() => select(profile.id)}>
              <FileText size={17} />
              Institutsprofil
            </button>
          </div>
        </div>
        <Structure select={select} />
        <footer>
          <Database size={17} />
          <div>
            <strong>{atlas.scope}</strong>
            <p>{atlas.gaps}</p>
          </div>
          <span>Datenstand {date(atlas.updated)}</span>
        </footer>
      </main>
      {selected && (
        <Panel id={selected} select={select} close={() => select("")} />
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
