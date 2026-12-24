// Wegwerfcode (#94): die vier Fälle, die Wege und der Rechenweg.
import { atlas, connectionLabel, percent } from "../model.ts";
import { relationshipColors } from "../symbols.ts";
import saarlb from "../../data/saarlb-2025-12-31.json" with { type: "json" };
import {
  bestand,
  beteiligungen,
  einflussAn,
  einflussEigentuemer,
  kontrolliert,
  mehrereTreugeber,
  treuhand,
  vermoegenEigentuemer,
  type Netz,
} from "./rechnung.ts";

export type Ansicht = "standard" | "einfluss" | "vermoegen";

export const faelle = [
  { id: "oldenburg", tab: "Oldenburg", ziel: "oeffentliche-leben-oldenburg" },
  { id: "nordlb", tab: "NORD/LB", ziel: "nordlb" },
  { id: "saarlb", tab: "SaarLB", ziel: "saarlb" },
  { id: "ostfriesland", tab: "Ostfries.", ziel: "ostfriesische-brandkasse" },
];

export const name = (id: string) =>
  id === "sicherungsreserve" ? "Sicherungsreserve" : atlas.profile(id).short;

export const prozent = (bp: number | null) =>
  bp === null ? "offen" : percent(bp).replace(/,00 %$/, " %");

/** Das Beispiel aus dem Ticket: Quoten an der SaarLB aus anderen Ständen. */
const andererStand = new Map(
  saarlb.relationships
    .filter((r) => r.target === "saarlb")
    .map((r) => [r.source, r.quote!.value]),
);
export const netzFuer = (ticket: boolean): Netz =>
  ticket
    ? (id) =>
        bestand(id).map((h) =>
          id === "saarlb"
            ? { source: h.source, bp: andererStand.get(h.source) ?? h.bp }
            : h,
        )
    : bestand;
const stand: Record<string, string> = {
  sl: "Stand 31.12.2022",
  svsaar: "Stand 31.12.2022",
  "srv-kg": "Stand 30.09.2025/26",
};

export type Eintrag = {
  id: string;
  /** Die Zahl am Knoten. */
  text: string | null;
  vermerk: string;
  unsicher: boolean;
  farbe: string;
  gestrichelt: boolean;
  /** Ob es einen Weg aufzuspannen gibt. */
  weg: boolean;
};

const blau = relationshipColors.Kapitalbeteiligung;

export function ansichtFuer(ansicht: Ansicht, ziel: string, ticket: boolean) {
  if (ansicht === "standard") {
    const eintrag = (
      r: (typeof atlas.graph.relationships)[number],
      id: string,
    ): Eintrag => ({
      id,
      // Nur Zahlen am Knoten, die Art der Beziehung zeigt die Farbe.
      text: /%|offen/.test(connectionLabel(r)) ? connectionLabel(r) : null,
      vermerk: "",
      unsicher: false,
      farbe: relationshipColors[r.kinds.at(-1)!],
      gestrichelt: false,
      weg: false,
    });
    const alle = atlas.graph.relationships;
    return {
      oben: alle
        .filter((r) => r.target === ziel)
        .map((r) => eintrag(r, r.source)),
      unten: alle
        .filter((r) => r.source === ziel)
        .map((r) => eintrag(r, r.target)),
    };
  }
  const netz = netzFuer(ticket);
  const beispiel = ticket && ziel === "saarlb";
  const posten =
    ansicht === "einfluss" || beispiel
      ? einflussEigentuemer(netz, ziel)
      : vermoegenEigentuemer(ziel);
  const oben = posten.map((p): Eintrag => {
    const dahinter =
      p.bp !== null && netz(p.id).some((h) => h.bp === null) && beispiel;
    const vermerk = [
      p.ueber && `über ${p.ueber.map(name).join(", ")}`,
      p.ueber?.some((t) => mehrereTreugeber.has(treuhand.get(t)!)) &&
        "mehrere Fonds",
      !p.ueber && treuhand.has(p.id) && "Treuhänder",
      beispiel && stand[p.id],
      dahinter && "dahinter offen",
    ];
    return {
      id: p.id,
      text:
        p.mindestens && p.bp !== null
          ? `mind. ${prozent(p.bp)}`
          : prozent(p.bp),
      vermerk: vermerk.filter(Boolean).join(" · "),
      unsicher: p.bp === null || !!p.mindestens,
      farbe: p.ueber ? relationshipColors.Treuhand : blau,
      gestrichelt: routen(netz, p.id, ziel).some((r) => r.length > 1),
      weg: true,
    };
  });
  const unten = beteiligungen(ziel, ansicht).map((p): Eintrag => {
    return {
      id: p.id,
      text:
        p.bp === null
          ? "offen"
          : (p.mindestens ? "mind. " : "") + prozent(p.bp),
      vermerk: "",
      unsicher: p.bp === null || !!p.mindestens,
      farbe: blau,
      gestrichelt: routen(netz, ziel, p.id).some((r) => r.length > 1),
      weg: true,
    };
  });
  // Träger ohne Kapital an der Institution, etwa an einer unselbstständigen Einheit.
  for (const r of atlas.profile(ziel).sponsorships)
    if (!unten.some((e) => e.id === r.target))
      unten.push({
        id: r.target,
        text: null,
        vermerk: "",
        unsicher: false,
        farbe: relationshipColors.Trägerschaft,
        gestrichelt: false,
        weg: false,
      });
  return { oben, unten };
}

export type Schritt = {
  von: string;
  zu: string;
  bp: number | null;
  treu?: boolean;
};

/** Alle Wege von oben nach unten. */
export function routen(
  netz: Netz,
  von: string,
  zu: string,
  gesehen: string[] = [],
): Schritt[][] {
  if (gesehen.length > 5) return [];
  return netz(zu).flatMap((h) => {
    const schritt = { von: h.source, zu, bp: h.bp };
    const direkt = h.source === von ? [[schritt]] : [];
    const geber = treuhand.get(h.source);
    if (geber === von)
      return [[{ von, zu: h.source, bp: null, treu: true }, schritt]];
    if (direkt.length || gesehen.includes(h.source)) return direkt;
    return routen(netz, von, h.source, [...gesehen, zu]).map((r) => [
      ...r,
      schritt,
    ]);
  });
}

/** Die Wege, die in dieser Ansicht zählen, samt der Treuhand über einem Treuhänder. */
export function wege(
  netz: Netz,
  ansicht: Ansicht,
  von: string,
  zu: string,
): Schritt[][] {
  let list = routen(netz, von, zu);
  if (ansicht === "einfluss") {
    const hat = kontrolliert(netz, von, new Set(list.flat().map((s) => s.zu)));
    const zaehlen = list.filter((r) =>
      r.every((s) => s.treu || hat.has(s.von)),
    );
    // Ohne Mehrheit unterwegs bleibt der offene oder unwirksame Weg sichtbar.
    if (zaehlen.length)
      list = list.filter(
        (r) => zaehlen.includes(r) || r.some((s) => s.bp === null && !s.treu),
      );
  }
  const geber = treuhand.get(von);
  return geber
    ? list.map((r) => [{ von: geber, zu: von, bp: null, treu: true }, ...r])
    : list;
}

/** Der Rechenweg in Sätzen. */
export function rechenweg(
  netz: Netz,
  ansicht: Ansicht,
  von: string,
  zu: string,
  beispiel: boolean,
): string[] {
  const list = wege(netz, ansicht, von, zu);
  const saetze: string[] = [];
  const treu = list.flat().find((s) => s.treu);
  if (treu)
    saetze.push(
      mehrereTreugeber.has(treu.von) && ansicht === "einfluss"
        ? `Treuhand: ${name(treu.zu)} hält für mehrere Fonds ohne Mehrheit. Der Anteil bleibt beim Treuhänder.`
        : `Treuhand belegt: Der Anteil zählt beim Treugeber, über ${name(treu.zu)}.`,
    );
  const ketten = list.map((r) => r.filter((s) => !s.treu));
  if (ansicht === "vermoegen") {
    const teile = ketten.map((r) => {
      const bp = r.some((s) => s.bp === null)
        ? null
        : Math.round(r.reduce((w, s) => (w * s.bp!) / 10000, 10000));
      const weg = r.map((s) => prozent(s.bp)).join(" × ");
      const ueber = r.slice(0, -1).map((s) => name(s.zu));
      saetze.push(
        `${ueber.length ? `Über ${ueber.join(" und ")}` : "Direkt"}: ${weg}${r.length > 1 && bp !== null ? ` = ${prozent(bp)}` : ""}${bp === null ? " (nicht belegt)" : ""}`,
      );
      return bp;
    });
    const bekannt = teile.filter((t) => t !== null);
    if (teile.length > 1 && bekannt.length)
      saetze.push(
        `Zusammen ${bekannt.length < teile.length ? "mindestens " : ""}${prozent(bekannt.reduce((s, t) => s + t, 0))}.`,
      );
    saetze.push("Rechnerischer Anteil, kein Anspruch auf Auszahlung.");
  } else {
    const hat = kontrolliert(
      netz,
      von,
      new Set(
        routen(netz, von, zu)
          .flat()
          .map((s) => s.zu),
      ),
    );
    for (const id of hat) {
      if (id === von || id === zu) continue;
      const summe = netz(id)
        .filter((h) => hat.has(h.source))
        .reduce((s, h) => s + (h.bp ?? 0), 0);
      saetze.push(
        `${prozent(summe)} an ${name(id)}: mehr als 50 %, deren Anteile zählen voll.`,
      );
    }
    const teile = netz(zu).filter((h) => hat.has(h.source));
    if (teile.some((h) => h.bp !== null))
      saetze.push(
        `An ${name(zu)}: ` +
          teile
            .filter((h) => h.bp !== null)
            .map(
              (h) =>
                prozent(h.bp) +
                (h.source === von ? " selbst" : ` über ${name(h.source)}`),
            )
            .join(" + ") +
          (teile.length > 1
            ? ` = ${prozent(einflussAn(netz, von, zu) ?? null)}`
            : "") +
          ".",
      );
    else saetze.push(`An ${name(zu)}: offen, zum 31.12.2025 nicht belegt.`);
    // Warum ein weiterer Weg nicht zählt.
    for (const r of routen(netz, von, zu)) {
      const bruch = r.find((s) => !s.treu && !hat.has(s.zu) && s.zu !== zu);
      if (bruch && bruch.bp !== null)
        saetze.push(
          `Über ${name(bruch.zu)} kommt nichts dazu: ${prozent(bruch.bp)} sind keine Mehrheit.`,
        );
    }
    const amZiel = einflussAn(netz, von, zu);
    if (amZiel === 5000) saetze.push("Genau 50 % sind keine Mehrheit.");
    for (const r of routen(netz, von, zu))
      if (r.length > 1 && r.some((s) => s.bp === null && !s.treu))
        saetze.push(
          `Der Weg über ${name(r.at(-1)!.von)} ist nicht belegt und bleibt offen.`,
        );
  }
  if (beispiel && stand[von]) saetze.push(`${stand[von]}, nicht 31.12.2025.`);
  return [...new Set(saetze)];
}

/** Was das Profil im Entwurf nennt: die Vermerke an den Anteilen. */
export function vermerke(ziel: string) {
  return [
    ...new Set(
      atlas.graph.relationships
        .filter((r) => r.target === ziel)
        .flatMap((r) => atlas.relationship(r.id).note?.value ?? []),
    ),
  ];
}
