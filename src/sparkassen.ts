import { z } from "zod";
import type { loadAtlas } from "./atlas.ts";

const text = z.string().trim().min(1);
const date = z.iso.date();
const schema = z.strictObject({
  asOf: date,
  checked: date,
  basis: text,
  sources: z.array(text).min(1),
  entries: z.array(
    z.strictObject({
      id: text.optional(),
      rank: z.int().min(1),
      name: text,
      seat: text,
      status: z.enum(["erfasst", "fehlt"]),
    }),
  ),
  deviations: z.array(
    z.strictObject({ name: text, reason: text, source: text }),
  ),
});

function unique(values: (string | number)[]) {
  if (new Set(values).size !== values.length)
    throw Error("Doppelte Angabe im Sparkassenabgleich: " + values.join(", "));
}
const normalize = (name: string) =>
  name.toLowerCase().replace(/[^a-zäöüß0-9]/g, "");

/** The dated universe of Sparkassen is compared with the atlas of the network. */
export function loadSparkassenUniverse(
  atlas: ReturnType<typeof loadAtlas>,
  input: unknown,
  /** The Verbandsgebiet; free Sparkassen have shareholders instead of a Träger. */
  area: {
    association: string;
    region: string;
    /** Sparkassen of another Land in the same Verbandsgebiet, compared there. */
    elsewhere?: string[];
  } = { association: "svn", region: "Niedersachsen" },
) {
  const universe = schema.parse(input);
  unique(universe.entries.map((e) => normalize(e.name)));
  unique(universe.entries.map((e) => e.rank));
  unique(universe.entries.flatMap((e) => (e.id ? [e.id] : [])));
  if (
    universe.asOf !== atlas.asOf ||
    universe.checked < universe.asOf ||
    universe.checked > atlas.updated
  )
    throw Error(
      "Abweichender Stichtag oder Prüfzeitpunkt im Sparkassenabgleich",
    );
  for (const id of [
    ...universe.sources,
    ...universe.deviations.map((d) => d.source),
  ]) {
    const source = atlas.sources.find((s) => s.id === id);
    if (!source || source.retrieved > universe.checked)
      throw Error(
        "Quelle des Sparkassenabgleichs fehlt oder liegt nach der Prüfung: " +
          id,
      );
  }

  // An explicitly open Trägerschaft with a dated reference counts for the
  // inventory only. It stays outside the network of proven holders.
  const covered = atlas.graph.institutions
    .filter((i) => i.kind === "Bank" && !area.elsewhere?.includes(i.id))
    .map((i) => atlas.profile(i.id))
    .filter(
      (p) =>
        (p.holders.length ||
          p.structure.rows.length ||
          p.pending.some(
            (r) =>
              r.target === p.id &&
              r.open &&
              r.roles.some(
                (role) =>
                  role.declared === "Trägerschaft" && !role.evidence.length,
              ) &&
              r.context.some((item) => item.asOf),
          )) &&
        p.institutionalConnections.some(
          (r) =>
            r.target === area.association && r.kinds.includes("Mitgliedschaft"),
        ),
    );
  const labels = (p: (typeof covered)[number]) =>
    [p.short, p.name ?? "", ...p.aliases].map(normalize);
  const found = universe.entries.filter((e) => e.status === "erfasst");
  for (const e of universe.entries) {
    const match = covered.filter((p) => labels(p).includes(normalize(e.name)));
    if (
      e.status === "erfasst"
        ? match.length !== 1 || match[0].id !== e.id
        : match.length || e.id
    )
      throw Error("Abweichung zwischen Abgleich und Netz: " + e.name);
  }
  const unlisted = covered.filter((p) => !found.some((e) => e.id === p.id));
  if (unlisted.length)
    throw Error(
      "Erfasste Sparkassen fehlen in der Grundgesamtheit: " +
        unlisted.map((p) => p.id).join(", "),
    );
  const row = atlas.coverage.find(
    (c) =>
      c.region === area.region && c.group === "Sparkassen und kommunale Träger",
  );
  if (
    !row?.reason.startsWith(
      `${found.length} von ${universe.entries.length} Sparkassen`,
    ) ||
    (row.status === "geprüft" && found.length < universe.entries.length)
  )
    throw Error("Abdeckung weicht vom Sparkassenabgleich ab");
  return {
    ...universe,
    expected: universe.entries.length,
    found: found.length,
    missing: universe.entries.filter((e) => e.status === "fehlt"),
  };
}
