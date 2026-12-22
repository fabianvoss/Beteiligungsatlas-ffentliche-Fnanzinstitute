import { z } from "zod";
import { evidence, type Evidence, type loadAtlas } from "./atlas.ts";

const text = z.string().trim().min(1);
const role = z.enum(["Landesbank", "Regionalverband"]);
const associationRole = z.enum([
  "Landesbank",
  "Regionalverband",
  "Weitere Institution",
]);
const dated = { asOf: z.iso.date(), checked: z.iso.date() };
const countryUniverse = z.strictObject({
  ...dated,
  basis: text,
  sources: z.array(text).min(1),
  regions: z
    .array(
      z.strictObject({
        id: text,
        name: text,
        bankGap: text.optional(),
        associations: z.array(
          z.strictObject({
            id: text,
            roles: z.array(associationRole).min(1),
            label: text,
            evidence: evidence.refine(
              (items) => items.length > 0,
              "Regionale Zuordnung ohne Nachweis",
            ),
          }),
        ),
      }),
    )
    .length(16),
});
const entry = z.strictObject({
  id: text,
  name: text,
  status: z.literal("erfasst"),
  ticket: z.int(),
  region: text,
});
const boundary = z.strictObject({
  id: text.optional(),
  name: text,
  status: z.enum(["erfasst", "abgegrenzt"]),
  reason: text,
  ticket: z.int().optional(),
});
const institutesUniverse = z.strictObject({
  ...dated,
  groups: z
    .array(
      z.strictObject({
        name: text,
        role,
        basis: text,
        sources: z.array(text).min(1),
        entries: z.array(entry),
        missing: z.array(
          z.strictObject({ id: text.optional(), name: text, reason: text }),
        ),
        boundaries: z.array(boundary),
      }),
    )
    .length(2),
});

function unique(ids: string[]) {
  if (new Set(ids).size !== ids.length)
    throw Error("Doppelte Kennung im Länderabgleich: " + ids.join(", "));
}

/** The dated universes are compared with the same atlas used by the network.
 * Regional associations provide a navigational index and do not add graph relationships. */
export function loadRegionalOverview(
  atlas: ReturnType<typeof loadAtlas>,
  countryInput: unknown,
  instituteInput: unknown,
) {
  const countries = countryUniverse.parse(countryInput);
  const institutes = institutesUniverse.parse(instituteInput);
  const sourceById = new Map(atlas.sources.map((s) => [s.id, s]));
  const graphIds = new Set(atlas.graph.institutions.map((i) => i.id));
  function checkSource(id: string, checked: string) {
    const source = sourceById.get(id);
    if (!source || source.retrieved > checked)
      throw Error(
        "Quelle des Länderabgleichs fehlt oder liegt nach der Prüfung: " + id,
      );
  }
  function checkEvidence(items: Evidence) {
    for (const item of items) {
      checkSource(item.source, countries.checked);
      if (
        (item.asOf && item.asOf !== atlas.asOf) ||
        (item.from && item.from > atlas.asOf) ||
        (item.to && item.to < atlas.asOf)
      )
        throw Error(
          "Widersprüchliche Zeitangaben der Länderzuordnung: " + item.source,
        );
    }
  }
  for (const universe of [countries, institutes]) {
    if (
      universe.asOf !== atlas.asOf ||
      universe.checked < universe.asOf ||
      universe.checked > atlas.updated
    )
      throw Error("Abweichender Stichtag oder Prüfzeitpunkt im Länderabgleich");
  }
  countries.sources.forEach((id) => checkSource(id, countries.checked));
  unique(countries.regions.map((r) => r.id));
  unique(countries.regions.map((r) => r.name));
  const landIds = atlas.graph.institutions
    .filter((i) => i.kind === "Land")
    .map((i) => i.id);
  if (
    landIds.length !== countries.regions.length ||
    landIds.some((id) => !countries.regions.some((r) => r.id === id))
  )
    throw Error(
      "Ländergrundgesamtheit und Beziehungsnetz weichen voneinander ab",
    );
  for (const r of countries.regions) {
    if (
      atlas.profile(r.id).kind !== "Land" ||
      !atlas.profile(r.id).identity.length
    )
      throw Error("Länderidentität fehlt: " + r.id);
    unique(r.associations.map((a) => a.id));
    for (const a of r.associations) {
      unique(a.roles);
      if (!graphIds.has(a.id) || !atlas.profile(a.id).identity.length)
        throw Error("Unbekannte Institution der Länderzuordnung: " + a.id);
      checkEvidence(a.evidence);
    }
    if (
      !r.associations.some((a) => a.roles.includes("Landesbank")) &&
      !r.bankGap
    )
      throw Error("Offene Landesbankzuordnung ohne Begründung: " + r.name);
    if (!r.associations.some((a) => a.roles.includes("Regionalverband")))
      throw Error("Regionalverbandsfunktion fehlt: " + r.name);
  }
  unique(institutes.groups.map((g) => g.role));
  const groups = institutes.groups.map((g) => {
    g.sources.forEach((id) => checkSource(id, institutes.checked));
    unique(g.entries.map((e) => e.id));
    const expected = [
      ...g.entries.map((e) => e.id),
      ...g.boundaries
        .filter((e) => e.status === "erfasst")
        .map((e) => {
          if (!e.id)
            throw Error("Erfasster Sonderfall ohne Identität: " + e.name);
          return e.id;
        }),
    ];
    unique(expected);
    const actual = new Set(
      countries.regions.flatMap((r) =>
        r.associations.filter((a) => a.roles.includes(g.role)).map((a) => a.id),
      ),
    );
    const missing = expected.filter(
      (id) => !graphIds.has(id) || !actual.has(id),
    );
    const unexpected = [...actual].filter((id) => !expected.includes(id));
    if (missing.length || unexpected.length)
      throw Error(
        "Abweichung im Abgleich " +
          g.name +
          ": fehlend " +
          missing.join(", ") +
          "; zusätzlich " +
          unexpected.join(", "),
      );
    unique([...expected, ...g.missing.flatMap((e) => (e.id ? [e.id] : []))]);
    if (g.missing.some((e) => e.id && graphIds.has(e.id)))
      throw Error("Als fehlend vermerkte Institution vorhanden: " + g.name);
    return {
      ...g,
      expected: g.entries.length + g.missing.length,
      found: g.entries.filter((e) => actual.has(e.id)).length,
    };
  });
  const regions = countries.regions.map((r) => ({
    ...r,
    coverage: atlas.coverage.filter((row) =>
      row.regions
        ? row.regions.includes(r.id)
        : row.institutions
          ? row.institutions.some((id) =>
              r.associations.some((a) => a.id === id),
            )
          : [r.name, "Bundesweit", "Bund und Länder"].includes(row.region),
    ),
  }));
  return {
    ...countries,
    regions,
    groups,
    institutesChecked: institutes.checked,
  };
}
export type RegionalOverview = ReturnType<typeof loadRegionalOverview>;
