// Wegwerfcode (#94). Alle Zahlen kommen aus dem Bestand, hier wird nichts erfasst.
import { atlas } from "../model.ts";
import saarlb from "../../data/saarlb-2025-12-31.json" with { type: "json" };

export type Sicht = "kontrolle" | "vermoegen";
export type Edge = {
  from: string;
  to: string;
  /** Basispunkte; null heißt offen oder kein Anteil. */
  bp: number | null;
  art: "anteil" | "treuhand" | "traeger";
  /** Ob die Stimmen belegt sind oder nur aus dem Anteil folgen. */
  stimmen?: boolean;
  /** Wert aus einem Bericht eines anderen Stichtags. */
  stand?: string;
};
export type Fall = {
  id: string;
  tab: string;
  ziel: string;
  ids: string[];
  /** Feste Regel zu Vermögen und Gewinn, wenn der Bestand eine nennt oder eine Lücke hat. */
  vermoegen: string;
};

export const faelle: Fall[] = [
  {
    id: "oldenburg",
    tab: "Oldenburg",
    ziel: "oeffentliche-leben-oldenburg",
    ids: [
      "oldenburgische-landesbrandkasse-oeffentliche-leben-oldenburg",
      "ni-oeffentliche-leben-oldenburg",
      "landschaftliche-brandkasse-hannover-oldenburgische-landesbrandkasse",
      "ni-oldenburgische-landesbrandkasse",
      "svn-oldenburgische-landesbrandkasse",
    ],
    vermoegen:
      "Prozent vom Trägerkapital. Vom übrigen Vermögen steht den Trägern nichts zu (§§ 10, 12 NöVersG). Gewinnverteilung: offen.",
  },
  {
    id: "srv",
    tab: "SRV",
    ziel: "srv-kg",
    ids: [
      "sl-srv-beteiligungs-gmbh",
      "sparkassen-srv-srv-beteiligungs-gmbh",
      "svsaar-sparkassen-srv",
      "srv-beteiligungs-gmbh-srv-kg",
      "rp-srv-kg",
    ],
    vermoegen:
      "Prozent vom Haftkapital. Eine abweichende Gewinnverteilung ist nicht erfasst.",
  },
  {
    id: "nordlb",
    tab: "NORD/LB",
    ziel: "nordlb",
    ids: [
      "hanbg-nordlb",
      "ni-nordlb",
      "ni-hanbg",
      "svn-nordlb",
      "st-nordlb",
      "sbv-nordlb",
      "szv-nordlb",
      "gamma-nordlb",
      "delta-nordlb",
      "sparkassenstuetzungsfonds-gamma-treuhand",
      "sicherungsreserve-delta-treuhand",
    ],
    vermoegen:
      "Prozent vom Stammkapital. Eine abweichende Gewinnverteilung ist nicht erfasst.",
  },
];

/** Stand der Angaben, die zum 31.12.2025 nicht belegt sind (Vermerke im Bestand). */
const anderePeriode: Record<string, string> = {
  "sl-srv-beteiligungs-gmbh": "Bericht 2022",
  "sparkassen-srv-srv-beteiligungs-gmbh": "Bericht 2022",
  "svsaar-sparkassen-srv": "31.12.2022",
  "srv-beteiligungs-gmbh-srv-kg": "30.09.2025/26",
  "rp-srv-kg": "30.09.2025/26",
};

export function kanten(fall: Fall, andereStaende: boolean): Edge[] {
  return fall.ids.map((id) => {
    const r = atlas.relationship(id);
    const art = r.kinds.includes("Treuhand") ? "treuhand" : "anteil";
    const stand = anderePeriode[id];
    const roh = stand
      ? saarlb.relationships.find((x) => x.id === id)?.quote?.value
      : undefined;
    return {
      from: r.source,
      to: r.target,
      art,
      bp: stand ? (andereStaende ? (roh ?? null) : null) : r.bp,
      // Nur wo der Vermerk sagt, dass die Stimmen dem Anteil folgen.
      stimmen: /folgen die Stimmen/.test(r.note?.value ?? ""),
      stand,
    };
  });
}

/** Träger ohne Anteil an der Brandkasse Hannover. */
export const landschaften = atlas
  .profile("landschaftliche-brandkasse-hannover")
  .holders.map((r) => r.source);

/** Mehrere Träger hinter einem Sammelknoten: Keiner bestimmt allein. */
export const mehrereTreugeber = new Set(["sparkassenstuetzungsfonds"]);

export type Stufe = "bestimmt" | "kann blockieren" | "redet mit" | "offen";
export const stufe = (bp: number | null): Stufe =>
  bp === null
    ? "offen"
    : bp > 5000
      ? "bestimmt"
      : bp > 2500
        ? "kann blockieren"
        : "redet mit";

/** Alle Wege von oben nach unten. */
export function wege(edges: Edge[], from: string, to: string): Edge[][] {
  return edges
    .filter((e) => e.from === from)
    .flatMap((e) =>
      e.to === to ? [[e]] : wege(edges, e.to, to).map((rest) => [e, ...rest]),
    );
}

/** Durchgerechnet: Produkte je Weg, Summe über alle Wege. */
export function anteil(edges: Edge[], from: string, to: string) {
  let summe = 0;
  for (const weg of wege(edges, from, to)) {
    let wert = 10000;
    for (const e of weg) {
      if (e.art === "treuhand") continue;
      if (e.bp === null) return null;
      wert = (wert * e.bp) / 10000;
    }
    summe += wert;
  }
  return Math.round(summe + 1e-9);
}

/** Eigene und kontrollierte Anteile am Ziel: durchgereicht, nicht multipliziert. */
export function kontrolle(edges: Edge[], wer: string, ziel: string) {
  const beherrscht = new Set([wer]);
  const direkt = (to: string) =>
    edges.filter((e) => e.to === to && beherrscht.has(e.from));
  let offen = false;
  for (let neu = true; neu;) {
    neu = false;
    for (const to of new Set(edges.map((e) => e.to))) {
      if (beherrscht.has(to) || to === ziel) continue;
      const eigene = direkt(to);
      if (!eigene.length) continue;
      const allein = eigene.some(
        (e) => e.art === "treuhand" && !mehrereTreugeber.has(e.from),
      );
      const summe = eigene.reduce((s, e) => s + (e.bp ?? 0), 0);
      if (allein || summe > 5000) {
        beherrscht.add(to);
        neu = true;
      }
    }
  }
  let teile = direkt(ziel);
  let bei = ziel;
  // Ohne eigenen oder kontrollierten Anteil am Ziel zählt, wo jemand mitredet.
  if (!teile.length) {
    const weg = wege(edges, wer, ziel)[0];
    const i = weg.findIndex((e) => !beherrscht.has(e.to));
    bei = weg[i].to;
    teile = direkt(bei);
  }
  // Ein Treuhänder ohne eigenen Anteil am Weg: Es zählt, was er hält.
  if (mehrereTreugeber.has(wer)) {
    const treuhaender = edges.find((e) => e.from === wer)!.to;
    teile = edges.filter((e) => e.from === treuhaender);
    bei = ziel;
  }
  offen = teile.some((e) => e.bp === null);
  const summe = teile.reduce((s, e) => s + (e.bp ?? 0), 0);
  return {
    stufe: offen ? ("offen" as const) : stufe(summe),
    bei,
    teile,
    summe,
    belegt: !offen && teile.every((e) => e.stimmen),
    beherrscht,
  };
}

export const prozent = (bp: number | null) =>
  bp === null
    ? "offen"
    : (bp / 100).toLocaleString("de-DE", { maximumFractionDigits: 2 }) + " %";
