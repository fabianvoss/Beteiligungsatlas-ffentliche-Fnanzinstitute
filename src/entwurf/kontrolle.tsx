// ENTWURF zu #94, Wegwerfcode. Frage: Wie zeigt der Atlas „Einfluss“ und „Vermögen“?
// Zwei offene Punkte mit je zwei Varianten: die zwei Knöpfe (?knoepfe=) und der Weg (?wegart=).
import { createRoot } from "react-dom/client";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type CSSProperties,
} from "react";
import { ArrowLeft, Coins, Info, Vote, X } from "lucide-react";
import { atlas } from "../model.ts";
import { category } from "../symbols.ts";
import {
  ansichtFuer,
  faelle,
  name,
  netzFuer,
  prozent,
  rechenweg,
  vermerke,
  wege,
  type Ansicht,
  type Eintrag,
  type Schritt,
} from "./daten.ts";

function Ring({ id }: { id: string }) {
  const { Icon, color } = category(id);
  return (
    <span className="ring" style={{ "--tint": color } as React.CSSProperties}>
      <Icon size={17} />
    </span>
  );
}

function Knoten({
  e,
  spalte,
  onClick,
}: {
  e: Eintrag;
  spalte?: number;
  onClick?: () => void;
}) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      className="knoten"
      data-id={e.id}
      onClick={onClick}
      style={{ "--spalte": spalte } as CSSProperties}
    >
      <Ring id={e.id} />
      <span className="text">
        <b>{name(e.id)}</b>
        {e.text && (
          <span className={"wert" + (e.unsicher ? " unsicher" : "")}>
            {e.text}
          </span>
        )}
        {e.vermerk && <span className="vermerk">{e.vermerk}</span>}
      </span>
    </Tag>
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

type Linie = { id: string; d: string; e: Eintrag };

/** Das Netz um die Auswahl: Eigentümer oben, Beteiligungen unten. */
function Netz({
  ziel,
  oben,
  unten,
  tippe,
  mitte,
  knoepfe,
}: {
  ziel: string;
  oben: Eintrag[];
  unten: Eintrag[];
  tippe: (id: string) => void;
  /** Ein aufgespannter Weg an Stelle der oberen oder unteren Hälfte. */
  mitte?: { seite: "oben" | "unten"; inhalt: ReactNode };
  /** Variante B: die zwei Knöpfe links und rechts der Auswahl. */
  knoepfe?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [linien, setLinien] = useState<Linie[]>([]);
  const [hoehe, setHoehe] = useState(0);
  useLayoutEffect(() => {
    const box = ref.current!;
    const zeichne = () => {
      const r = box.getBoundingClientRect();
      const rahmen = (el: Element) => {
        const q = el.getBoundingClientRect();
        return {
          l: q.left - r.left,
          r: q.right - r.left,
          t: q.top - r.top + box.scrollTop,
          b: q.bottom - r.top + box.scrollTop,
          x: q.left - r.left + q.width / 2,
          y: q.top - r.top + box.scrollTop + q.height / 2,
        };
      };
      const mittelring = box.querySelector(".ziel .ring");
      if (!mittelring) return;
      const z = rahmen(box.querySelector(".ziel")!);
      const zr = rahmen(mittelring);
      const schmal = r.width < 700;
      const next: Linie[] = [];
      for (const [seite, list] of [
        ["oben", oben],
        ["unten", unten],
      ] as const) {
        if (mitte) continue;
        for (const e of list) {
          const knoten = box.querySelector(`.${seite} [data-id="${e.id}"]`)!;
          const k = rahmen(knoten.querySelector(".ring")!);
          const ganz = rahmen(knoten);
          let d: string;
          if (schmal) {
            const x = k.x < zr.x ? k.r : k.l;
            const ende = seite === "oben" ? z.t - 2 : z.b + 2;
            d =
              seite === "oben"
                ? `M${x} ${k.y} C${zr.x} ${k.y} ${zr.x} ${k.y} ${zr.x} ${ende}`
                : `M${zr.x} ${ende} C${zr.x} ${k.y} ${zr.x} ${k.y} ${x} ${k.y}`;
          } else if (seite === "oben") {
            // Versetzte Reihen: erst senkrecht durch die Lücke, dann zur Auswahl.
            const b = Math.max(
              ...[...knoten.parentElement!.children].map((c) => rahmen(c).b),
            );
            d = `M${ganz.x} ${ganz.b} V${b} C${ganz.x} ${z.t - 10} ${zr.x} ${b} ${zr.x} ${z.t - 2}`;
          } else {
            const t = Math.min(
              ...[...knoten.parentElement!.children].map((c) => rahmen(c).t),
            );
            d = `M${zr.x} ${z.b} C${zr.x} ${t} ${k.x} ${z.b} ${k.x} ${t - 2} V${k.t - 2}`;
          }
          next.push({ id: seite + e.id, d, e });
        }
      }
      setLinien(next);
      setHoehe(box.scrollHeight);
    };
    zeichne();
    const observer = new ResizeObserver(zeichne);
    observer.observe(box);
    document.fonts.ready.then(zeichne);
    return () => observer.disconnect();
  }, [ziel, oben, unten, mitte?.seite]);
  const gruppe = (seite: "oben" | "unten", list: Eintrag[]) =>
    mitte?.seite === seite ? (
      mitte.inhalt
    ) : (
      <div
        className={
          seite +
          " gruppe" +
          (mitte ? " blass" : "") +
          (list.length <= 3 ? " wenige" : "") +
          (list.length > 7 ? " versetzt" : "")
        }
      >
        {list.map((e, i) => (
          <Knoten
            key={e.id}
            spalte={i + 1}
            e={e}
            onClick={e.weg ? () => tippe(e.id) : undefined}
          />
        ))}
      </div>
    );
  return (
    <div
      className={"netz" + (oben.length + unten.length > 12 ? " dicht" : "")}
      ref={ref}
    >
      <svg width="100%" height={hoehe}>
        <Spitze />
        {linien.map((l) => (
          <g
            key={l.id}
            className={l.e.weg ? "linie tippbar" : "linie"}
            onClick={l.e.weg ? () => tippe(l.e.id) : undefined}
          >
            <path className="treffer" d={l.d} />
            <path
              d={l.d}
              stroke={l.e.farbe}
              strokeDasharray={l.e.gestrichelt ? "7 5" : undefined}
              markerEnd="url(#spitze)"
            />
          </g>
        ))}
      </svg>
      {gruppe("oben", oben)}
      <div className="zielzeile">
        {knoepfe}
        <div className="ziel">
          <Ring id={ziel} />
          <b>{name(ziel)}</b>
        </div>
      </div>
      {gruppe("unten", unten)}
    </div>
  );
}

/** Der aufgespannte Weg als Kette, nur von oben nach unten. */
function Kette({
  list,
  ohne,
}: {
  list: Schritt[][];
  /** Die Auswahl, wenn sie schon in der Mitte des Netzes steht. */
  ohne?: string;
}) {
  const schritte = [
    ...new Map(list.flat().map((s) => [s.von + s.zu, s])).values(),
  ];
  const ids = [...new Set(schritte.flatMap((s) => [s.von, s.zu]))];
  // Ebene: der längste Weg von ganz oben.
  const ebene = (id: string, tiefe = 0): number =>
    tiefe > 6
      ? 0
      : Math.max(
          0,
          ...schritte
            .filter((s) => s.zu === id)
            .map((s) => ebene(s.von, tiefe + 1) + 1),
        );
  ids.sort((a, b) => ebene(a) - ebene(b));
  const wert = (s: Schritt) => (s.treu ? "Treuhand" : prozent(s.bp));
  return (
    <ol className="kette">
      {ids.map((id, i) => {
        const vorher = ids[i - 1];
        // Der Schritt von der Station darüber zuerst.
        const rein = schritte
          .filter((s) => s.zu === id)
          .sort((a) => (a.von === vorher ? -1 : 1));
        return (
          <li key={id}>
            {rein.length > 0 && (
              <span className="schritte">
                {rein.map((s) => (
                  <span
                    key={s.von}
                    className={
                      "wert" +
                      (s.treu ? " treu" : s.bp === null ? " unsicher" : "")
                    }
                  >
                    {s.von === vorher
                      ? `↓ ${wert(s)}`
                      : `${wert(s)} direkt von ${name(s.von)}`}
                  </span>
                ))}
              </span>
            )}
            {id !== ohne && (
              <span className="station">
                <Ring id={id} />
                <b>{name(id)}</b>
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

const Saetze = ({ list }: { list: string[] }) => (
  <ul className="saetze">
    {list.map((s) => (
      <li key={s}>{s}</li>
    ))}
  </ul>
);

function Wahl<T extends string>({
  label,
  wert,
  optionen,
  setze,
}: {
  label: string;
  wert: T;
  optionen: [T, ReactNode, string?][];
  setze: (v: T) => void;
}) {
  return (
    <div className="wahl" role="group" aria-label={label}>
      {optionen.map(([v, inhalt, titel]) => (
        <button
          key={v}
          aria-pressed={v === wert}
          aria-label={titel}
          title={titel}
          onClick={() => setze(v)}
        >
          {inhalt}
        </button>
      ))}
    </div>
  );
}

const start = () => {
  const q = new URLSearchParams(location.search);
  const ansicht = q.get("ansicht");
  return {
    fall: faelle.find((f) => f.id === q.get("fall"))?.id ?? faelle[0].id,
    ansicht: (ansicht === "einfluss" || ansicht === "vermoegen"
      ? ansicht
      : "standard") as Ansicht,
    knoepfe: q.get("knoepfe") === "B" ? "B" : "A",
    wegart: q.get("wegart") === "B" ? "B" : "A",
    auf: q.get("auf") ?? "",
    rechnung: q.get("rechnung") ? "1" : "",
    ticket: q.get("ticket") ? "1" : "",
  };
};

function App() {
  const [s, set] = useState(start);
  const [profil, setProfil] = useState(false);
  const setze = (neu: Partial<typeof s>) => {
    setProfil(false);
    set((alt) => ({ ...alt, ...neu }));
  };
  useEffect(() => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(s)) if (v) q.set(k, v);
    history.replaceState(null, "", "?" + q);
  }, [s]);
  const ziel = faelle.find((f) => f.id === s.fall)!.ziel;
  const ticket = !!s.ticket && ziel === "saarlb";
  const { oben, unten } = useMemo(
    () => ansichtFuer(s.ansicht, ziel, ticket),
    [s.ansicht, ziel, ticket],
  );
  const netz = netzFuer(ticket);
  const hoch = oben.some((e) => e.id === s.auf && e.weg);
  const auf = hoch || unten.some((e) => e.id === s.auf && e.weg) ? s.auf : "";
  const [von, zu] = hoch ? [auf, ziel] : [ziel, auf];
  const list = auf ? wege(netz, s.ansicht, von, zu) : [];
  const saetze = auf
    ? rechenweg(netz, s.ansicht, von, zu, ticket)
    : ([] as string[]);
  const knopf = (ansicht: Ansicht) =>
    setze({
      ansicht: s.ansicht === ansicht ? "standard" : ansicht,
      auf: "",
      rechnung: "",
    });
  const knoepfe = (
    <div className={"knoepfe " + s.knoepfe} role="group" aria-label="Ansicht">
      {(
        [
          ["einfluss", "Einfluss", Vote],
          ["vermoegen", "Vermögen", Coins],
        ] as const
      ).map(([id, text, Icon]) => (
        <button
          key={id}
          aria-pressed={s.ansicht === id}
          aria-label={text}
          title={text}
          onClick={() => knopf(id)}
        >
          <Icon size={18} />
          <span>{text}</span>
        </button>
      ))}
    </div>
  );
  const zurueck = () =>
    profil
      ? setProfil(false)
      : s.rechnung && s.wegart === "A"
        ? setze({ rechnung: "" })
        : auf
          ? setze({ auf: "", rechnung: "" })
          : setze({ ansicht: "standard" });
  const fuss =
    s.ansicht === "einfluss"
      ? "Mehr als 50 % an einer Gesellschaft: Deren Anteile zählen voll."
      : s.ansicht === "vermoegen"
        ? "Rechnerischer Anteil, kein Anspruch auf Auszahlung."
        : "";
  const rechenKnopf = (
    <button
      className="rechnen"
      aria-expanded={!!s.rechnung}
      onClick={() => setze({ rechnung: s.rechnung ? "" : "1" })}
    >
      Rechenweg
    </button>
  );
  let flaeche: ReactNode;
  if (profil)
    flaeche = (
      <section className="blatt">
        <h2>Profil: {atlas.profile(ziel).name}</h2>
        <Saetze list={vermerke(ziel)} />
      </section>
    );
  else if (auf && s.wegart === "A")
    flaeche = s.rechnung ? (
      <section className="blatt">
        <h2>
          Rechenweg: {name(von)} an {name(zu)}
        </h2>
        <Saetze list={saetze} />
      </section>
    ) : (
      <section className="blatt mittig">
        <Kette list={list} />
        {rechenKnopf}
      </section>
    );
  else
    flaeche = (
      <Netz
        knoepfe={s.knoepfe === "B" ? knoepfe : undefined}
        ziel={ziel}
        oben={oben}
        unten={unten}
        tippe={(id) => setze({ auf: id, rechnung: "" })}
        mitte={
          auf
            ? {
                seite: hoch ? "oben" : "unten",
                inhalt: (
                  <div className="eingespannt">
                    <Kette list={list} ohne={ziel} />
                    {rechenKnopf}
                    {s.rechnung && <Saetze list={saetze} />}
                  </div>
                ),
              }
            : undefined
        }
      />
    );
  return (
    <div className="stage entwurf">
      <header>
        <div className="kopf">
          <span className="stempel">Entwurf</span>
          <Wahl
            label="Fall"
            wert={s.fall}
            optionen={faelle.map((f) => [f.id, f.tab])}
            setze={(fall) => setze({ fall, auf: "", rechnung: "" })}
          />
        </div>
      </header>
      <main>
        <div className="auswahl">
          <button className="rund" aria-label="Zurück" onClick={zurueck}>
            <ArrowLeft size={18} />
          </button>
          <h1>{name(ziel)}</h1>
          {s.knoepfe === "A" && knoepfe}
          <button
            className="rund"
            aria-label="Profil"
            aria-pressed={profil}
            onClick={() => setProfil(!profil)}
          >
            <Info size={18} />
          </button>
          <button
            className="rund"
            aria-label="Auswahl aufheben"
            onClick={() =>
              setze({ ansicht: "standard", auf: "", rechnung: "" })
            }
          >
            <X size={18} />
          </button>
        </div>
        {flaeche}
        {fuss && <p className="fuss">{fuss}</p>}
      </main>
      <nav className="varianten" aria-label="Varianten des Entwurfs">
        <span>Knöpfe</span>
        <Wahl
          label="Knöpfe"
          wert={s.knoepfe}
          optionen={[
            ["A", "A", "Knöpfe A: in der Namenszeile"],
            ["B", "B", "Knöpfe B: neben der Auswahl"],
          ]}
          setze={(knoepfe) => setze({ knoepfe })}
        />
        <span>Weg</span>
        <Wahl
          label="Weg"
          wert={s.wegart}
          optionen={[
            ["A", "A", "Weg A: nur der Weg"],
            ["B", "B", "Weg B: im Netz"],
          ]}
          setze={(wegart) => setze({ wegart })}
        />
        {ziel === "saarlb" && (
          <button
            className="beispiel"
            aria-pressed={ticket}
            onClick={() => setze({ ticket: ticket ? "" : "1", auf: "" })}
          >
            Stand 2022
          </button>
        )}
      </nav>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
