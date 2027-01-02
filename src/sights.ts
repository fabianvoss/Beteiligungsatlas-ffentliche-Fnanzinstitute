/** The views on the net around an institution, in the order the button steps through them. */
export const sights = ["direct", "influence", "assets"] as const;
export type Sight = (typeof sights)[number];

export const sightNames: Record<Sight, string> = {
  direct: "Unmittelbar",
  influence: "Einfluss",
  assets: "Vermögen",
};
/** What a view's figures mean, shown with it. */
export const sightNotes: Record<Sight, string> = {
  direct: "",
  influence: "Mehr als 50 % an einer Gesellschaft: Deren Anteile zählen voll.",
  assets: "Rechnerischer Anteil, kein Anspruch auf Auszahlung.",
};
