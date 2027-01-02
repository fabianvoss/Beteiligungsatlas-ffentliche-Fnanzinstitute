import { associationWayRisks } from "./association-way-risks.ts";

// Actual red path identities from #216's native baseline 52789848362.
// This list is a diagnosis selector, not a replacement of the sealed manifest.
const risks = [
  [
    "assets/landkreis-mayen-koblenz/landkreis-mayen-koblenz/oev-online-dienste",
    "DMI",
  ],
  [
    "assets/sparkasse-vorderpfalz/sparkasse-vorderpfalz/oev-online-dienste",
    "DMI",
  ],
  [
    "assets/zv-sparkasse-vorderpfalz/zv-sparkasse-vorderpfalz/oev-online-dienste",
    "DMI",
  ],
  ["assets/alb-donau-kreis/alb-donau-kreis/mbg-baden-wuerttemberg", "M"],
  [
    "assets/landkreis-germersheim/landkreis-germersheim/oev-online-dienste",
    "MI",
  ],
  [
    "assets/landkreis-mayen-koblenz/landkreis-mayen-koblenz/assistance-partner-verwaltung",
    "MI",
  ],
  ["assets/stadt-landstuhl/stadt-landstuhl/sparkassen-pensionskasse", "M"],
  [
    "assets/zv-sparkasse-vorderpfalz/zv-sparkasse-vorderpfalz/deutsche-rueck",
    "M",
  ],
  [
    "assets/zv-sparkasse-vorderpfalz/zv-sparkasse-vorderpfalz/s-markt-mehrwert-geschaeftsfuehrung",
    "MI",
  ],
  ["influence/svb/svb/bgg-bayern", "M"],
  [
    "assets/landkreis-germersheim/landkreis-germersheim/union-reiseversicherung",
    "I",
  ],
  [
    "assets/sparkasse-vorderpfalz/sparkasse-vorderpfalz/sparkassen-pensionsfonds",
    "I",
  ],
  [
    "assets/sparkasse-vorderpfalz/sparkasse-vorderpfalz/sparkassen-pensionskasse",
    "I",
  ],
  [
    "assets/zv-sparkasse-vorderpfalz/zv-sparkasse-vorderpfalz/cyco-cyber-competence",
    "I",
  ],
  ["assets/zv-sparkasse-vorderpfalz/zv-sparkasse-vorderpfalz/reha-assist", "I"],
] as const;

export function namedWayTitles(project: string, associationEndpoints = false) {
  const code = { Desktop: "D", Mobil: "M", iPhone: "I" }[project];
  if (!code) return [];
  return [
    ...risks
      .filter(([, devices]) => devices.includes(code))
      .map(([key]) => "Weg: " + key),
    ...(associationEndpoints && project === "Mobil"
      ? [
          `Weg: assets/${associationWayRisks.dense.active[0]}/${associationWayRisks.dense.active.join("/")}`,
        ]
      : []),
    ...(project === "Desktop"
      ? [
          "Physische OEV-Öffnung: sparkasse-vorderpfalz → oev-online-dienste",
          "Physische OEV-Öffnung: zv-sparkasse-vorderpfalz → oev-online-dienste",
        ]
      : []),
  ];
}
