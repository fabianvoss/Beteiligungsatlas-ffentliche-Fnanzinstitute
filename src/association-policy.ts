import type { loadAtlas } from "./atlas.ts";

/** The source-specific decisions for the current data stand in ADR-0013. */
export const associationPolicy = {
  associationEndpoints: "cycles",
  influenceCycles: true,
  nonDivisibleAttributed: ["svbw-lbbw"],
  influenceAttributions: [
    {
      id: "svbw-lbbw",
      kind: "statutory-voting",
      evidence: [
        {
          source: "lbbw-satzung",
          location:
            "§ 3 Abs. 2 Buchst. a, § 3 Abs. 3 · S. 2; § 10 Abs. 4 · S. 5",
        },
      ],
    },
    {
      id: "vkb-consal",
      kind: "group-capital-proxy",
      evidence: [
        {
          source: "vkb-aoer-gb-2025",
          location:
            "Anhang · Anteilsbesitz · PDF-S. 55–56 · Spaltenüberschrift * / Fußnote",
        },
      ],
    },
    {
      id: "vkb-vkb-pensionskasse",
      kind: "group-capital-proxy",
      evidence: [
        {
          source: "vkb-aoer-gb-2025",
          location:
            "Anhang · Anteilsbesitz · PDF-S. 56 · Spaltenüberschrift * / Fußnote",
        },
      ],
    },
  ],
  reportedAggregates: ["vkb-consal", "vkb-vkb-pensionskasse"],
  unallocatedReports: [
    {
      id: "bayernlb-voeb-immobilienanalyse",
      kind: "reported-indirect",
      evidence: [
        {
          source: "bayernlb-bericht",
          location: "Konzernanhang, Anteilsbesitz · S. 519",
        },
      ],
    },
    {
      id: "svb-deka-erwerbsgesellschaft",
      kind: "reported-trust",
      evidence: [
        {
          source: "svb-jahresabschluss-2025",
          location:
            "PDF-S. 91 · Anlage 5 · Treuhänderisch gehaltene Beteiligungen",
        },
      ],
    },
    {
      id: "svb-deutsche-leasing-kg",
      kind: "reported-trust",
      evidence: [
        {
          source: "svb-jahresabschluss-2025",
          location:
            "PDF-S. 91 · Anlage 5 · Treuhänderisch gehaltene Beteiligungen",
        },
      ],
    },
  ],
} as const satisfies Parameters<typeof loadAtlas>[1];

/** Use the association rules for the current snapshot with all relationships. */
export const currentAssociationOptions: Parameters<typeof loadAtlas>[1] =
  associationPolicy;
