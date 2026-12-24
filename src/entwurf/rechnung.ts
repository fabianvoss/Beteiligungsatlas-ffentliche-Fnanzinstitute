// Wegwerfcode (#94): die Regeln für „Einfluss“ und „Vermögen“. Alle Zahlen kommen aus dem Bestand.
import { atlas } from "../model.ts";

/** Ein Anteil an einem Ziel in Basispunkten; null heißt offen. */
export type Halter = { source: string; bp: number | null };
export type Netz = (id: string) => Halter[];

export type Posten = {
  /** Wem der Anteil zählt. */
  id: string;
  bp: number | null;
  /** Ein Teil der Kette ist nicht belegt. */
  mindestens?: boolean;
  /** Treuhänder, über die der Anteil zählt. */
  ueber?: string[];
};

/** Treuhänder → Treugeber, soweit die Treuhand belegt ist. */
export const treuhand = new Map(
  atlas.graph.relationships
    .filter((r) => r.kinds.includes("Treuhand"))
    .map((r) => [r.target, r.source]),
);
/** Ein Sammelknoten steht für mehrere Treugeber. */
export const mehrereTreugeber = new Set(["sparkassenstuetzungsfonds"]);

/** Die Anteile, nach denen der Atlas rechnet; Träger ohne Anteil sind offen. */
export const bestand: Netz = (id) => {
  const profil = atlas.profile(id);
  const { basis, rows } = profil.stakes;
  const list: Halter[] = rows.map((r) => ({
    source: r.source,
    bp:
      basis === "Kapitalquote"
        ? r.bp
        : basis === "Alleinige Trägerschaft"
          ? 10000
          : null,
  }));
  // Reine Mitgliedschaften entfallen.
  if (basis === "Verbandsanteil") return [];
  for (const r of profil.holders)
    if (!list.some((h) => h.source === r.source))
      if (basis !== "Kapitalquote") list.push({ source: r.source, bp: null });
  return list;
};

/** Alle, die über Anteile über einem Ziel stehen, es selbst eingeschlossen. */
function darueber(netz: Netz, id: string) {
  const ids = new Set([id]);
  for (const at of ids) for (const h of netz(at)) ids.add(h.source);
  return ids;
}

/** Wessen Anteile voll zählen: mehr als 50 %, eigene und kontrollierte zusammen. */
export function kontrolliert(netz: Netz, wer: string, kandidaten: Set<string>) {
  const hat = new Set([wer]);
  for (let neu = true; neu;) {
    neu = false;
    for (const id of kandidaten) {
      if (hat.has(id)) continue;
      const summe = netz(id)
        .filter((h) => hat.has(h.source))
        .reduce((s, h) => s + (h.bp ?? 0), 0);
      if (summe > 5000) {
        hat.add(id);
        neu = true;
      }
    }
  }
  return hat;
}

/** Ob es von hier einen Weg mit einer offenen Stelle zum Ziel gibt. */
function offenerWeg(
  netz: Netz,
  von: string,
  ziel: string,
  offen = false,
  gesehen = new Set<string>(),
): boolean {
  return netz(ziel).some((h) => {
    const bisher = offen || h.bp === null;
    if (h.source === von) return bisher;
    if (gesehen.has(h.source)) return false;
    return offenerWeg(netz, von, h.source, bisher, new Set([...gesehen, ziel]));
  });
}

function sammeln(
  teile: { id: string; bp: number | null; ueber?: string }[],
): Posten[] {
  const posten = new Map<string, Posten>();
  for (const t of teile) {
    const p = posten.get(t.id) ?? { id: t.id, bp: null };
    if (t.bp !== null) p.bp = (p.bp ?? 0) + t.bp;
    if (t.ueber) p.ueber = [...(p.ueber ?? []), t.ueber];
    posten.set(t.id, p);
  }
  return [...posten.values()].sort((a, b) => (b.bp ?? -1) - (a.bp ?? -1));
}

/** Eigentümer nach Einfluss: Jeder unmittelbare Anteil zählt genau einmal. */
export function einflussEigentuemer(
  netz: Netz,
  ziel: string,
  treu: Map<string, string> = treuhand,
): Posten[] {
  const teile = netz(ziel).map((h) => {
    const geber = treu.get(h.source);
    const beim = geber && !mehrereTreugeber.has(geber) ? geber : h.source;
    const alle = darueber(netz, beim);
    const vonOben = new Map(
      [...alle].map((id) => [id, kontrolliert(netz, id, alle)]),
    );
    // Oben steht, wer diesen hier kontrolliert und selbst von keinem Dritten kontrolliert wird.
    const oben = [...alle].filter(
      (id) =>
        id !== beim &&
        vonOben.get(id)!.has(beim) &&
        [...alle].every(
          (other) =>
            !vonOben.get(other)!.has(id) || vonOben.get(id)!.has(other),
        ),
    );
    // Bei gegenseitiger Kontrolle bleibt der Halter selbst stehen.
    const im_kreis = [...alle].some(
      (id) =>
        id !== beim && vonOben.get(id)!.has(beim) && vonOben.get(beim)!.has(id),
    );
    return {
      id: !im_kreis && oben.length ? oben[0] : beim,
      bp: h.bp,
      ueber: beim === h.source ? undefined : h.source,
    };
  });
  return sammeln(teile).map((p) => ({
    ...p,
    mindestens: p.bp !== null && offenerWeg(netz, p.id, ziel),
  }));
}

/** Was eine Institution an einem Ziel nach Einfluss hat: eigene und kontrollierte Anteile. */
export function einflussAn(netz: Netz, wer: string, ziel: string) {
  const hat = kontrolliert(netz, wer, darueber(netz, ziel));
  const teile = netz(ziel).filter((h) => hat.has(h.source));
  return teile.length
    ? teile.reduce<number | null>(
        (s, h) => (h.bp === null ? s : (s ?? 0) + h.bp),
        null,
      )
    : undefined;
}

/** Der ganze Anteil, auch wenn das Netz des Atlas einen Teil an anderer Stelle zeigt. */
const ganz = (s: { source: string; target: string }) =>
  atlas.capitalShare(s.source, s.target);

/** Eigentümer nach Vermögen: durchgerechnet wie heute, Treuhand beim Treugeber. */
export function vermoegenEigentuemer(ziel: string): Posten[] {
  const teile = atlas
    .capitalNet(ziel)
    .stakes.filter((s) => s.target === ziel)
    .map((s) => {
      const geber = treuhand.get(s.source);
      const share = ganz(s);
      const bekannt = share.total.bp ?? share.known.bp;
      return {
        id: geber ?? s.source,
        bp: bekannt,
        ueber: geber ? s.source : undefined,
        mindestens: share.total.bp === null && bekannt !== null,
      };
    });
  return sammeln(teile).map((p) => ({
    ...p,
    mindestens: teile.some((t) => t.id === p.id && t.mindestens),
  }));
}

/** Beteiligungen einer Institution, in beiden Ansichten dieselben Ziele wie heute. */
export function beteiligungen(
  id: string,
  sicht: "einfluss" | "vermoegen",
): Posten[] {
  return atlas
    .capitalNet(id)
    .stakes.filter((s) => s.source === id)
    .flatMap((s) => {
      if (sicht === "vermoegen") {
        const share = ganz(s);
        const bp = share.total.bp ?? share.known.bp;
        return [
          {
            id: s.target,
            bp,
            mindestens: share.total.bp === null && bp !== null,
          },
        ];
      }
      const bp = einflussAn(bestand, id, s.target);
      return bp === undefined ? [] : [{ id: s.target, bp }];
    });
}
