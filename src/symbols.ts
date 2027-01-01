import {
  Landmark,
  Building2,
  FlagTriangleRight,
  Flag,
  UsersRound,
  Building,
  ShieldCheck,
  Network,
  HandHeart,
} from "lucide-react";
import { relationshipKinds, type RelationshipKind } from "./atlas.ts";

export const categories = {
  Bank: { label: "Bank", Icon: Landmark, color: "#9ccdff" },
  Versicherer: { label: "Versicherer", Icon: ShieldCheck, color: "#ff9dbb" },
  Bund: { label: "Bund", Icon: FlagTriangleRight, color: "#ffcd57" },
  Land: { label: "Land", Icon: Flag, color: "#76efdc" },
  Gesellschaft: { label: "Gesellschaft", Icon: Building2, color: "#c5b2ff" },
  Kommune: { label: "Kommune", Icon: Building, color: "#a1dec2" },
  Stiftung: { label: "Stiftung", Icon: HandHeart, color: "#f2ee7e" },
  "Unselbstständige Einheit": {
    label: "Unselbstständige Einheit",
    Icon: Network,
    color: "#a9b5e3",
  },
  Verband: { label: "Verband", Icon: UsersRound, color: "#ffd5a1" },
};

/** How many times as wide as its symbol its tile is, to leave room for its glow. */
export const glow = 1.5;
export const symbolTileSize = 128;
export const symbolRimWidth = 3.5;

/** Outer edge of the painted symbol ring, without its glow. */
export const symbolBodyRadius = (diameter: number) =>
  (symbolTileSize / glow + symbolRimWidth) *
  ((diameter * glow) / (2 * symbolTileSize));

/** The color of an arrow by what it stands for. */
export const relationshipColors: Record<RelationshipKind, string> = {
  Kapitalbeteiligung: "#76b8ff",
  Trägerschaft: "#ffc46d",
  Mitgliedschaft: "#6de6bc",
  Zentralbankfunktion: "#de9bfd",
  "Organisatorische Zuordnung": "#aeb8d2",
  Treuhand: "#ff8da0",
  Komplementärstellung: "#d6e87a",
};

/** The kind that gives a recorded line its color: capital before all else. */
export const lineKind = ({ kinds }: { kinds: RelationshipKind[] }) =>
  kinds.includes("Kapitalbeteiligung")
    ? "Kapitalbeteiligung"
    : relationshipKinds.find((kind) => kinds.includes(kind))!;
