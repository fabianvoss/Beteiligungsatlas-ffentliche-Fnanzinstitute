// Entwurf zu #119, Wegwerfcode: Wie sehen Detailansicht, Übergang und
// Sternenhimmel künftig aus? Drei Formen (A, B, C) auf der Seite
// entwurf-karte.html, mit ?form=, ?wahl= und ?probe=1 in der Adresse.
import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Search, X, ChevronLeft, ChevronRight } from "lucide-react";
import { atlas, sights, sightNames, type Sight } from "../model.ts";
import { Picture } from "./bild.ts";
import { fullName, known, sightsOf } from "./daten.ts";
import { forms, type Form } from "./formen.ts";
import { inflate } from "./himmel.ts";
import { loadSprites } from "./zeichen.tsx";

const quick = [
  ["nordlb", "NORD/LB"],
  ["svn", "SVN"],
  ["dsgv-ev", "DSGV e. V."],
  ["hanbg", "HanBG"],
  ["landkreis-osnabrueck", "Lkr. Osnabrück"],
];
const keys = Object.keys(forms) as Form[];

function App() {
  const query = new URLSearchParams(location.search);
  const [form, setForm] = useState<Form>(
    keys.find((k) => k === query.get("form")) ?? "B",
  );
  const [selected, select] = useState(query.get("wahl") ?? undefined);
  const [probe, setProbe] = useState(query.get("probe") === "1");
  const [wanted, setSight] = useState<Sight>("direct");
  const [away, setAway] = useState(false);
  const [search, setSearch] = useState("");
  const [ready, setReady] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const picture = useRef<Picture>(null);

  const graph = useMemo(
    () => (probe ? inflate(atlas.graph) : atlas.graph),
    [probe],
  );
  const current = graph.institutions.find((n) => n.id === selected);
  const calculated = useMemo(
    () => (current && known(current.id) ? sightsOf(current.id) : undefined),
    [current?.id],
  );
  const sight = calculated ? wanted : "direct";

  useEffect(() => {
    Promise.all([loadSprites(), document.fonts.load("500 12px Plex")]).then(
      () => setReady(true),
    );
  }, []);
  useEffect(() => {
    if (!ready) return;
    const p = new Picture(canvas.current!, select, setAway);
    picture.current = p;
    const observer = new ResizeObserver(([entry]) =>
      p.resize(entry.contentRect.width, entry.contentRect.height),
    );
    observer.observe(canvas.current!);
    return () => {
      observer.disconnect();
      p.destroy();
    };
  }, [ready]);
  useEffect(() => {
    picture.current?.setGraph(graph);
  }, [ready, graph]);
  useEffect(() => {
    picture.current?.show(
      form,
      current?.id,
      sight,
      sight === "direct" ? undefined : calculated![sight],
    );
  }, [ready, graph, form, current?.id, sight]);
  useEffect(() => {
    const url = new URL(location.href);
    url.searchParams.set("form", form);
    if (selected) url.searchParams.set("wahl", selected);
    else url.searchParams.delete("wahl");
    if (probe) url.searchParams.set("probe", "1");
    else url.searchParams.delete("probe");
    history.replaceState(null, "", url);
  }, [form, selected, probe]);

  const turn = (by: number) =>
    setForm(keys[(keys.indexOf(form) + by + keys.length) % keys.length]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.target as Element).closest("input")) return;
      if (e.key === "ArrowLeft") turn(-1);
      if (e.key === "ArrowRight") turn(1);
    }
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  const results = search
    ? probe
      ? graph.institutions
          .filter((n) => n.short.toLowerCase().includes(search.toLowerCase()))
          .slice(0, 6)
      : atlas.search(search).slice(0, 6)
    : [];
  const choose = (id: string) => {
    select(id);
    setSearch("");
    (document.activeElement as HTMLElement | null)?.blur();
  };
  const connections = current
    ? new Set(
        graph.relationships.flatMap((r) =>
          r.source === current.id
            ? [r.target]
            : r.target === current.id
              ? [r.source]
              : [],
        ),
      ).size
    : 0;

  return (
    <div className="entwurf">
      <header>
        <b>Entwurf</b>
        <label>
          <Search size={16} />
          <input
            value={search}
            placeholder="Institution suchen"
            aria-label="Institution suchen"
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && results[0]) choose(results[0].id);
              if (e.key === "Escape") setSearch("");
            }}
          />
          {results.length > 0 && (
            <ul>
              {results.map((r) => (
                <li key={r.id}>
                  <button onClick={() => choose(r.id)}>{r.short}</button>
                </li>
              ))}
            </ul>
          )}
        </label>
      </header>
      <div className="row">
        <div className="name">
          {current ? (
            <>
              <h1 title={known(current.id) ? fullName(current.id) : undefined}>
                {current.short}
              </h1>
              <small>
                {current.kind} · {connections}{" "}
                {connections === 1 ? "Verbindung" : "Verbindungen"}
              </small>
            </>
          ) : (
            <>
              <h1>Gesamtansicht</h1>
              <small>{graph.institutions.length} Institutionen</small>
            </>
          )}
        </div>
        {(away || current) && (
          <button
            onClick={() =>
              current && away
                ? picture.current?.toSelection()
                : picture.current?.toSky()
            }
          >
            {!current ? "Alles" : away ? "Zurück" : "Himmel"}
          </button>
        )}
        {current && (
          <>
            <button
              className={"sight" + (sight === "direct" ? "" : " on")}
              disabled={!calculated}
              onClick={() =>
                setSight(sights[(sights.indexOf(sight) + 1) % sights.length])
              }
            >
              {sightNames[sight]}
            </button>
            <button
              aria-label="Auswahl aufheben"
              onClick={() => select(undefined)}
            >
              <X size={16} />
            </button>
          </>
        )}
      </div>
      <main>
        <canvas ref={canvas} />
        {probe && <p className="probe">Probe mit erfundenen Punkten</p>}
        {!ready && <p className="probe">Lädt …</p>}
      </main>
      <footer>
        <div className="forms">
          <button aria-label="Vorige Form" onClick={() => turn(-1)}>
            <ChevronLeft size={16} />
          </button>
          {keys.map((k) => (
            <button
              key={k}
              aria-pressed={k === form}
              title={forms[k]}
              onClick={() => setForm(k)}
            >
              {k}
            </button>
          ))}
          <button aria-label="Nächste Form" onClick={() => turn(1)}>
            <ChevronRight size={16} />
          </button>
          <span>{forms[form]}</span>
        </div>
        <div className="quick">
          {quick.map(([id, label]) => (
            <button
              key={id}
              aria-pressed={id === selected}
              onClick={() => choose(id)}
            >
              {label}
            </button>
          ))}
          <button
            className="test"
            aria-pressed={probe}
            onClick={() => setProbe(!probe)}
          >
            Probe: 1.300
          </button>
        </div>
      </footer>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
