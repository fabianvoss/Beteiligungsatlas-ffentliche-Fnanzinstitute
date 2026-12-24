// ENTWURF zu #94, Wegwerfcode. Frage: Wie zeigt der Atlas „Kontrolle“ und „Vermögen und Gewinn“
// samt dem Weg zwischen zwei Institutionen? Zwei Varianten: Netz (A) und Liste (B), ?variante=.
import { createRoot } from "react-dom/client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { atlas } from "../model.ts";
import { category, relationshipColors } from "../symbols.ts";
import {
  anteil,
  faelle,
  kanten,
  kontrolle,
  landschaften,
  mehrereTreugeber,
  prozent,
  stufe,
  wege,
  type Edge,
  type Fall,
  type Sicht,
} from "./faelle.ts";

/** Die Treuhand an einem Treuhänder, auch wo sie nicht mitgerechnet wird. */
const treuhandAn = (id: string) =>
  kanten(faelle[2], true).find((e) => e.art === "treuhand" && e.to === id);

const name = (id: string) =>
  id === "landschaften"
    ? `${landschaften.length} Landschaften`
    : id === "sicherungsreserve"
      ? "Sicherungsreserve"
      : atlas.profile(id).short;

/** Was unter dem Namen in der Übersicht steht. */
function marke(edges: Edge[], id: string, fall: Fall, sicht: Sicht) {
  const treu = edges.find((e) => e.art === "treuhand" && e.from === id);
  const halter = treuhandAn(id);
  const stand = wege(edges, id, fall.ziel)
    .flat()
    .find((e) => e.stand)?.stand;
  const zusatz = [
    treu && `über ${name(treu.to)}`,
    halter &&
      (sicht === "vermoegen"
        ? "Treuhand · wirtschaftlich offen"
        : "Treuhänder"),
    id === "landschaftliche-brandkasse-hannover" &&
      `Träger: ${landschaften.length} Landschaften`,
  ];
  if (sicht === "vermoegen") {
    const bp = anteil(edges, id, fall.ziel);
    return {
      text: prozent(bp),
      art: bp === null ? "offen" : "wert",
      nachweis: stand ? `Stand ${stand}` : treu ? "Zuordnung offen" : "",
      zusatz: zusatz.filter(Boolean).join(" · "),
      unsicher: !!stand || !!treu,
    };
  }
  const k = kontrolle(edges, id, fall.ziel);
  return {
    text: k.stufe,
    art: k.stufe.replace(" ", "-"),
    nachweis:
      k.stufe === "offen"
        ? "nicht belegt"
        : (k.belegt ? "belegt" : "abgeleitet") + (stand ? ` · ${stand}` : ""),
    zusatz: [
      k.bei !== fall.ziel && `bei ${name(k.bei)}`,
      mehrereTreugeber.has(id) && "keiner allein",
      ...zusatz,
    ]
      .filter(Boolean)
      .join(" · "),
    unsicher: !!stand,
  };
}

/** Wer in der Übersicht steht: die Enden der Ketten, der Stärkste zuerst. */
function enden(edges: Edge[], fall: Fall) {
  const ids = [...new Set(edges.map((e) => e.from))].filter(
    (id) => !edges.some((e) => e.to === id),
  );
  const gewicht = (id: string) =>
    anteil(edges, id, fall.ziel) ?? kontrolle(edges, id, fall.ziel).summe;
  return ids.sort((a, b) => gewicht(b) - gewicht(a));
}

function Symbol({ id }: { id: string }) {
  const { Icon, color } =
    id === "landschaften" ? category(landschaften[0]) : category(id);
  return (
    <span className="ring" style={{ "--tint": color } as React.CSSProperties}>
      <Icon size={19} />
    </span>
  );
}

function Marke({ m }: { m: ReturnType<typeof marke> }) {
  return (
    <>
      <span className={"marke " + m.art + (m.unsicher ? " unsicher" : "")}>
        {m.text}
      </span>
      {m.nachweis && <span className="nachweis">{m.nachweis}</span>}
      {m.zusatz && <span className="zusatz">{m.zusatz}</span>}
    </>
  );
}

/** Die Kanten eines Wegs samt den Trägern ohne Anteil darüber. */
function wegKanten(edges: Edge[], von: string, ziel: string) {
  const list = [...new Set(wege(edges, von, ziel).flat())];
  const treuhand = treuhandAn(von);
  if (treuhand) list.unshift(treuhand);
  if (von === "landschaftliche-brandkasse-hannover")
    list.unshift({ from: "landschaften", to: von, bp: null, art: "traeger" });
  return list;
}

function kantenText(edges: Edge[], e: Edge, sicht: Sicht) {
  if (e.art === "treuhand")
    return { text: "Treuhand", nachweis: "belegt", art: "treuhand" };
  if (e.art === "traeger")
    return sicht === "kontrolle"
      ? { text: "reden mit", nachweis: "belegt: Träger", art: "redet-mit" }
      : {
          text: "Anteil offen",
          nachweis: "kein Gewinn an Träger",
          art: "offen",
        };
  if (sicht === "vermoegen")
    return {
      text: prozent(e.bp),
      nachweis: e.stand ? `Stand ${e.stand}` : "",
      art: e.bp === null ? "offen" : "wert",
    };
  // Eigene und kontrollierte Anteile desselben Ursprungs zählen zusammen.
  const s = stufe(e.bp);
  return {
    text: s,
    nachweis:
      e.bp === null
        ? "nicht belegt"
        : (e.stimmen ? "belegt" : "abgeleitet") +
          (e.stand ? ` · ${e.stand}` : ""),
    art: s.replace(" ", "-"),
  };
}

/** Der Satz unter dem Weg. */
function ergebnis(edges: Edge[], fall: Fall, von: string, sicht: Sicht) {
  const ziel = name(fall.ziel);
  if (sicht === "vermoegen") {
    if (edges.some((e) => e.art === "treuhand" && e.from === von))
      return `${name(von)}: ${prozent(anteil(edges, von, fall.ziel))} über Treuhänder. Wem sie wirtschaftlich zustehen, ist offen.`;
    const bp = anteil(edges, von, fall.ziel);
    const rechnung = wege(edges, von, fall.ziel)
      .map((w) => w.map((e) => prozent(e.bp)).join(" × "))
      .join(" + ");
    return bp === null
      ? `${name(von)} an ${ziel}: offen. Zum 31.12.2025 nicht belegt.`
      : `${name(von)}: ${rechnung}${/[×+]/.test(rechnung) ? ` = ${prozent(bp)}` : ""} von ${ziel}.${treuhandAn(von) ? " Treuhänderisch gehalten: Wem es wirtschaftlich zusteht, ist offen." : ""}${
          wege(edges, von, fall.ziel)
            .flat()
            .some((e) => e.stand)
            ? " Aus anderen Ständen, zum 31.12.2025 offen."
            : ""
        }`;
  }
  const k = kontrolle(edges, von, fall.ziel);
  if (k.stufe === "offen")
    return `Ob ${name(von)} ${ziel} bestimmt, ist offen: Anteile zum 31.12.2025 nicht belegt.`;
  const teile = k.teile
    .map(
      (e) =>
        prozent(e.bp) + (e.from === von ? " selbst" : ` über ${name(e.from)}`),
    )
    .join(" + ");
  const grund =
    k.stufe === "bestimmt"
      ? "mehr als die Hälfte"
      : k.stufe === "kann blockieren"
        ? "mehr als ein Viertel"
        : "höchstens ein Viertel";
  if (mehrereTreugeber.has(von))
    return `Mehrere Träger: Keiner bestimmt allein. ${name(k.teile[0].from)} hält ${prozent(k.summe)}, höchstens ein Viertel.`;
  const stand = k.teile.some((e) => e.stand)
    ? " Aus anderen Ständen, zum 31.12.2025 offen."
    : "";
  return `${name(von)} ${k.stufe === "bestimmt" ? "bestimmt" : k.stufe === "redet mit" ? "redet mit bei" : "kann blockieren bei"} ${name(k.bei)}: ${teile}, ${grund}.${stand}`;
}

function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setSize({
        w: entry.contentRect.width,
        h: entry.contentRect.height,
      }),
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

const farbe = (e: Edge) =>
  relationshipColors[
    e.art === "treuhand"
      ? "Treuhand"
      : e.art === "traeger"
        ? "Trägerschaft"
        : "Kapitalbeteiligung"
  ];

function Linie({
  d,
  e,
  gestrichelt,
  onClick,
  label,
}: {
  d: string;
  e: Edge;
  gestrichelt?: boolean;
  onClick?: () => void;
  label: string;
}) {
  return (
    <g
      className={onClick ? "linie tippbar" : "linie"}
      onClick={onClick}
      aria-label={label}
    >
      <path className="treffer" d={d} />
      <path
        d={d}
        stroke={farbe(e)}
        strokeDasharray={gestrichelt ? "7 5" : undefined}
        markerEnd="url(#spitze)"
      />
    </g>
  );
}

const Spitze = () => (
  <defs>
    <marker
      id="spitze"
      viewBox="0 0 10 10"
      refX="8"
      refY="5"
      markerWidth="7"
      markerHeight="7"
      orient="auto"
    >
      <path d="M1 1 9 5 1 9" fill="none" stroke="#8fbfff" strokeWidth="1.5" />
    </marker>
  </defs>
);

type AnsichtProps = {
  edges: Edge[];
  fall: Fall;
  sicht: Sicht;
  weg: string | null;
  waehle: (id: string | null) => void;
};

/** Übersicht im Netz: oben, wer am Ende der Kette steht, unten das Ziel. */
function Netz({ edges, fall, sicht, waehle }: AnsichtProps) {
  const [ref, { w, h }] = useSize();
  const ids = enden(edges, fall);
  const reihe = ids.length <= 3;
  const zeilen = Math.ceil(ids.length / 2);
  const abstand = Math.min(100, (h - 150) / Math.max(zeilen - 1, 1));
  const ziel = {
    x: w / 2,
    y: reihe
      ? Math.min(h - 60, 330)
      : Math.min(h - 45, 40 + zeilen * abstand + 40),
  };
  const gasse = w < 700 ? 34 : 130;
  const platz = (i: number) =>
    reihe
      ? { x: (w * (2 * i + 1)) / (2 * ids.length), y: 40, seite: 0 }
      : {
          x: w / 2 + (i % 2 ? 1 : -1) * (gasse + 20),
          y: 34 + Math.floor(i / 2) * abstand,
          seite: i % 2 ? 1 : -1,
        };
  return (
    <div className="flaeche" ref={ref}>
      {w > 0 && (
        <>
          <svg width={w} height={h}>
            <Spitze />
            {ids.map((id, i) => {
              const p = platz(i);
              const e = wege(edges, id, fall.ziel)[0];
              const indirekt = wege(edges, id, fall.ziel).some(
                (w) => w.length > 1,
              );
              const unten = reihe ? 40 + 118 : p.y;
              const d = reihe
                ? `M${p.x} ${unten} C${p.x} ${ziel.y - 40} ${ziel.x} ${unten} ${ziel.x} ${ziel.y - 27}`
                : `M${p.x - p.seite * 22} ${p.y} C${ziel.x} ${p.y} ${ziel.x} ${p.y} ${ziel.x} ${ziel.y - 27}`;
              return (
                <Linie
                  key={id}
                  d={d}
                  e={e.find((x) => x.art === "treuhand") ?? e[0]}
                  gestrichelt={indirekt}
                  onClick={() => waehle(id)}
                  label={`Weg von ${name(id)} zeigen`}
                />
              );
            })}
          </svg>
          {ids.map((id, i) => {
            const p = platz(i);
            return (
              <button
                key={id}
                className={
                  "knoten " +
                  (p.seite < 0 ? "seite-l" : p.seite > 0 ? "seite-r" : "unten")
                }
                style={{
                  top: p.y,
                  ...(p.seite < 0
                    ? { right: w - p.x - 20, maxWidth: p.x + 16 }
                    : p.seite > 0
                      ? { left: p.x - 20, maxWidth: w - p.x + 16 }
                      : { left: p.x, width: w / ids.length - 4 }),
                }}
                onClick={() => waehle(id)}
              >
                <Symbol id={id} />
                <span className="text">
                  <b>{name(id)}</b>
                  <Marke m={marke(edges, id, fall, sicht)} />
                </span>
              </button>
            );
          })}
          <div className="ziel" style={{ left: ziel.x, top: ziel.y }}>
            <Symbol id={fall.ziel} />
            <b>{name(fall.ziel)}</b>
          </div>
        </>
      )}
    </div>
  );
}

/** Der aufgespannte Weg, nur von oben nach unten. */
function Weg({ edges, fall, sicht, weg, waehle }: AnsichtProps) {
  const [ref, { w, h }] = useSize();
  const list = wegKanten(edges, weg!, fall.ziel);
  // Höhe über dem Ziel: der längste Weg nach unten.
  const hoehe = (id: string): number =>
    id === fall.ziel
      ? 0
      : 1 +
        Math.max(...list.filter((e) => e.from === id).map((e) => hoehe(e.to)));
  const ids = [...new Set([...list.map((e) => e.from), fall.ziel])];
  const oben = Math.max(...ids.map(hoehe));
  const schritt = Math.min(130, (h - 60) / oben);
  const x = w < 700 ? w * 0.46 : w * 0.44;
  const y = (id: string) => 30 + (oben - hoehe(id)) * schritt;
  return (
    <div className="flaeche" ref={ref}>
      {w > 0 && (
        <>
          <svg width={w} height={h}>
            <Spitze />
            {list.map((e) => {
              const ueber = hoehe(e.from) - hoehe(e.to) > 1;
              const d = ueber
                ? `M${x - 20} ${y(e.from)} C${x - 120} ${y(e.from) + 30} ${x - 120} ${y(e.to) - 30} ${x - 24} ${y(e.to)}`
                : `M${x} ${y(e.from) + 21} V${y(e.to) - 24}`;
              return (
                <Linie
                  key={e.from + e.to}
                  d={d}
                  e={e}
                  gestrichelt={e.art === "treuhand" || !!e.stand}
                  label={`${name(e.from)} zu ${name(e.to)}`}
                />
              );
            })}
          </svg>
          {list.map((e) => {
            const ueber = hoehe(e.from) - hoehe(e.to) > 1;
            const t = kantenText(edges, e, sicht);
            return (
              <div
                key={e.from + e.to}
                className={"schild" + (ueber ? " aussen" : "")}
                style={{
                  top: (y(e.from) + y(e.to)) / 2,
                  ...(ueber ? { right: w - x + 40 } : { left: x + 10 }),
                }}
              >
                <span
                  className={"marke " + t.art + (e.stand ? " unsicher" : "")}
                >
                  {t.text}
                </span>
                {t.nachweis && <span className="nachweis">{t.nachweis}</span>}
              </div>
            );
          })}
          {ids.map((id) => (
            <div
              key={id}
              className="knoten seite-r stumm"
              style={{ left: x - 20, top: y(id), maxWidth: w - x + 16 }}
            >
              <Symbol id={id} />
              <span className="text">
                <b>{name(id)}</b>
                {id === "sicherungsreserve" && (
                  <span className="zusatz">der Landesbanken · DSGV e.V.</span>
                )}
                {mehrereTreugeber.has(id) && (
                  <span className="zusatz">mehrere Regionalverbände</span>
                )}
              </span>
            </div>
          ))}
        </>
      )}
      <button className="zurueck" onClick={() => waehle(null)}>
        <ArrowLeft size={17} /> Alle
      </button>
    </div>
  );
}

/** Variante B: eine Zeile je Ende, der Weg klappt darunter auf. */
function Liste({ edges, fall, sicht, weg, waehle }: AnsichtProps) {
  return (
    <ul className="liste">
      {enden(edges, fall).map((id) => {
        const offen = weg === id;
        return (
          <li key={id} className={offen ? "offen-zeile" : ""}>
            <button
              aria-expanded={offen}
              onClick={() => waehle(offen ? null : id)}
            >
              <Symbol id={id} />
              <b>{name(id)}</b>
              <Marke m={marke(edges, id, fall, sicht)} />
            </button>
            {offen &&
              ketten(edges, id, fall.ziel).map((kette, i) => (
                <ol key={i}>
                  <li>{name(kette[0].from)}</li>
                  {kette.map((e) => {
                    const t = kantenText(edges, e, sicht);
                    return (
                      <li key={e.to}>
                        <span className="pfeil" style={{ color: farbe(e) }}>
                          ↓
                        </span>
                        <span
                          className={
                            "marke " + t.art + (e.stand ? " unsicher" : "")
                          }
                        >
                          {t.text}
                        </span>
                        <span className="nachweis">{t.nachweis}</span>
                        <span className="bis">{name(e.to)}</span>
                      </li>
                    );
                  })}
                </ol>
              ))}
            {offen && (
              <p className="summe">{ergebnis(edges, fall, id, sicht)}</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Jeder Weg als eigene Kette, mit dem, was über dem Anfang steht. */
function ketten(edges: Edge[], von: string, ziel: string) {
  const darueber = wegKanten(edges, von, ziel).filter(
    (e) => e.to === von && e.from !== von,
  );
  return wege(edges, von, ziel).map((w) => [...darueber, ...w]);
}

function Wahl<T extends string>({
  label,
  wert,
  optionen,
  setze,
}: {
  label: string;
  wert: T;
  optionen: [T, string][];
  setze: (v: T) => void;
}) {
  return (
    <div className="wahl" role="group" aria-label={label}>
      {optionen.map(([v, text]) => (
        <button key={v} aria-pressed={v === wert} onClick={() => setze(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}

const start = () => {
  const q = new URLSearchParams(location.search);
  return {
    fall: faelle.find((f) => f.id === q.get("fall"))?.id ?? faelle[0].id,
    sicht: (q.get("sicht") === "vermoegen"
      ? "vermoegen"
      : "kontrolle") as Sicht,
    variante: q.get("variante") === "B" ? "B" : "A",
    weg: q.get("weg"),
    staende: q.get("staende") === "stichtag" ? "stichtag" : "andere",
    treuhand: q.get("treuhand") === "treugeber" ? "treugeber" : "treuhaender",
  };
};

function App() {
  const [s, set] = useState(start);
  const setze = (neu: Partial<typeof s>) => set((alt) => ({ ...alt, ...neu }));
  useEffect(() => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(s)) if (v) q.set(k, v);
    history.replaceState(null, "", "?" + q);
  }, [s]);
  const fall = faelle.find((f) => f.id === s.fall)!;
  let edges = kanten(fall, s.staende === "andere");
  // Vermögen: ohne belegte wirtschaftliche Zuordnung bleibt der Anteil beim Treuhänder.
  if (s.sicht === "vermoegen" && s.treuhand === "treuhaender")
    edges = edges
      .map((e) => (e.art === "treuhand" ? { ...e, from: "" } : e))
      .filter((e) => e.from);
  const weg = s.weg && enden(edges, fall).includes(s.weg) ? s.weg : null;
  const props: AnsichtProps = {
    edges,
    fall,
    sicht: s.sicht,
    weg,
    waehle: (id) => setze({ weg: id }),
  };
  return (
    <div className="stage entwurf">
      <header>
        <div className="kopf">
          <span className="stempel">Entwurf</span>
          <Wahl
            label="Fall"
            wert={s.fall}
            optionen={faelle.map((f) => [f.id, f.tab])}
            setze={(id) => setze({ fall: id, weg: null })}
          />
        </div>
      </header>
      <main>
        <div className="frage">
          <Wahl
            label="Sicht"
            wert={s.sicht}
            optionen={[
              ["kontrolle", "Kontrolle"],
              ["vermoegen", "Vermögen und Gewinn"],
            ]}
            setze={(sicht) => setze({ sicht })}
          />
          <h1>
            {s.sicht === "kontrolle"
              ? `Wer kann bei ${name(fall.ziel)} bestimmen?`
              : `Wem steht wie viel von ${name(fall.ziel)} zu?`}
          </h1>
        </div>
        {fall.id === "srv" && (
          <Wahl
            label="Stände"
            wert={s.staende}
            optionen={[
              ["andere", "Mit anderen Ständen"],
              ["stichtag", "Nur 31.12.2025"],
            ]}
            setze={(staende) => setze({ staende })}
          />
        )}
        {fall.id === "nordlb" && s.sicht === "vermoegen" && (
          <Wahl
            label="Treuhand"
            wert={s.treuhand}
            optionen={[
              ["treuhaender", "Beim Treuhänder"],
              ["treugeber", "Beim Treugeber"],
            ]}
            setze={(treuhand) => setze({ treuhand, weg: null })}
          />
        )}
        {s.variante === "B" ? (
          <Liste {...props} />
        ) : weg ? (
          <Weg {...props} />
        ) : (
          <Netz {...props} />
        )}
        <p className="fuss">
          {weg && s.variante === "A" ? (
            <strong>{ergebnis(edges, fall, weg, s.sicht)}</strong>
          ) : s.sicht === "kontrolle" ? (
            "Bestimmt: über 50 %. Blockiert: über 25 %. Belegt: Stimmen nachgewiesen. Abgeleitet: nur aus dem Anteil." +
            (fall.id === "srv"
              ? " Geschäfte der KG führt die SRV Komplementär-GmbH."
              : "")
          ) : (
            fall.vermoegen
          )}
        </p>
      </main>
      <nav className="varianten" aria-label="Varianten des Entwurfs">
        {[ChevronLeft, ChevronRight].map((Icon, i) => (
          <button
            key={i}
            style={{ order: i * 2 }}
            aria-label={i ? "Nächste Variante" : "Vorige Variante"}
            onClick={() => setze({ variante: s.variante === "A" ? "B" : "A" })}
          >
            <Icon size={18} />
          </button>
        ))}
        <span style={{ order: 1 }}>
          {s.variante === "A" ? "A · Netz" : "B · Liste"}
        </span>
      </nav>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
