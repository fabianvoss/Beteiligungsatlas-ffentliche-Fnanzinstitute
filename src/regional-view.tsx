import { ArrowUpRight } from "lucide-react";
import type { Graph } from "./atlas.ts";
import { Proof } from "./evidence.tsx";
import type { Select } from "./links.tsx";
import { atlas, date, connectionLabel } from "./model.ts";
import type { RegionalOverview } from "./regions.ts";

export function OverviewTotals({ overview }: { overview: RegionalOverview }) {
  return (
    <section className="universe-totals">
      <h3>Abgleich der Grundgesamtheiten</h3>
      <p>
        {overview.regions.length}/16 Länder · {overview.basis} · geprüft{" "}
        {date(overview.checked)}
      </p>
      <ul>
        {overview.groups.map((group) => (
          <li key={group.role}>
            <b>
              {group.found}/{group.expected} {group.name}
            </b>
            <p>
              {group.basis} · geprüft {date(overview.institutesChecked)}
            </p>
            <details>
              <summary>Abgleich und Abgrenzungen</summary>
              <p>
                {group.entries
                  .map((entry) => atlas.profile(entry.id).short)
                  .join(" · ")}
              </p>
              {group.missing.length ? (
                group.missing.map((entry) => (
                  <p key={entry.name}>
                    {entry.name} · fehlt: {entry.reason}
                  </p>
                ))
              ) : (
                <p>Fehlende Einträge der Grundgesamtheit: keine.</p>
              )}
              {group.boundaries.map((entry) => (
                <p key={entry.name}>
                  <b>
                    {entry.name} · {entry.status}
                  </b>
                  <br />
                  {entry.reason}
                </p>
              ))}
              {group.sources.map((id) => {
                const source = atlas.sources.find((s) => s.id === id)!;
                return (
                  <p key={id}>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {source.title} <ArrowUpRight size={14} />
                    </a>{" "}
                    · Abruf {date(source.retrieved)}
                  </p>
                );
              })}
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CoverageRows({
  rows,
}: {
  rows: RegionalOverview["regions"][number]["coverage"];
}) {
  return (
    <ul className="region-coverage">
      {rows.map((row) => (
        <li key={JSON.stringify([row.region, row.group, row.relationship])}>
          <span className="status" data-status={row.status}>
            {row.status}
          </span>
          <b>
            {row.group} · {row.relationship}
          </b>
          <small>
            Prüfbereich {row.region} · {date(row.checked)}
          </small>
          <p>{row.reason}</p>
          {row.universe && <p>Grundgesamtheit – {row.universe}</p>}
          {row.evidence.length > 0 && <Proof items={row.evidence} />}
        </li>
      ))}
    </ul>
  );
}

export function Regions({
  overview,
  graph,
  active,
  focus,
  select,
}: {
  overview: RegionalOverview;
  graph: Graph;
  active?: string;
  focus: (id: string) => void;
  select: Select;
}) {
  const relationships = active
    ? graph.relationships.filter(
        (r) => r.source === active || r.target === active,
      )
    : [];
  return (
    <div className="regions-view" role="region" aria-label="Länderübersicht">
      <p className="regions-intro">
        16 Länder ·{" "}
        {overview.groups
          .map((group) => `${group.found} ${group.name}`)
          .join(" · ")}
        . Zuständigkeitsgebiete und weitere Zugänge sind belegt. Die regionalen
        Zuordnungen bilden keine eigenen Kanten im Netz.
      </p>
      {active && (
        <section
          className="region-connections"
          aria-label="Gefilterte Beziehungen der Auswahl"
        >
          <h3>Beziehungen von {atlas.profile(active).short}</h3>
          {relationships.length ? (
            <ul>
              {relationships.map((row) => (
                <li key={row.id}>
                  <button
                    onClick={() => select({ kind: "relationship", id: row.id })}
                  >
                    {atlas.profile(row.source).short} →{" "}
                    {atlas.profile(row.target).short} · {row.kind}
                    {row.kind !== connectionLabel(row) &&
                      ` · ${connectionLabel(row)}`}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p>Keine belegte Verbindung unter den gewählten Filtern.</p>
          )}
        </section>
      )}
      <div className="region-grid">
        {overview.regions.map((region) => (
          <section
            className="region-card"
            key={region.id}
            aria-label={region.name}
          >
            <h2>
              <button
                aria-pressed={active === region.id}
                onClick={() => focus(region.id)}
              >
                {region.name}
              </button>
              <button
                className="region-profile"
                aria-label={`Profil ${region.name} öffnen`}
                onClick={() => select({ kind: "profile", id: region.id })}
              >
                <ArrowUpRight size={16} />
              </button>
            </h2>
            {region.bankGap && (
              <p className="status" data-status="offen">
                Landesbankzuständigkeit offen
              </p>
            )}
            {region.associations.map((association) => (
              <div className="region-association" key={association.id}>
                <div>
                  <button
                    className="region-institution"
                    aria-pressed={active === association.id}
                    onClick={() => focus(association.id)}
                  >
                    {atlas.profile(association.id).short}
                  </button>
                  <small>
                    {[
                      ...new Set([...association.roles, association.label]),
                    ].join(" · ")}
                  </small>
                  {region.coverage.some((row) =>
                    row.institutions?.includes(association.id),
                  ) && (
                    <small>
                      Abdeckung:{" "}
                      {(["geprüft", "teilweise erfasst", "offen"] as const)
                        .filter((status) =>
                          region.coverage.some(
                            (row) =>
                              row.institutions?.includes(association.id) &&
                              row.status === status,
                          ),
                        )
                        .join(" · ")}
                    </small>
                  )}
                </div>
                <button
                  className="region-profile"
                  aria-label={`Profil ${atlas.profile(association.id).short} öffnen`}
                  onClick={() =>
                    select({ kind: "profile", id: association.id })
                  }
                >
                  <ArrowUpRight size={16} />
                </button>
                <Proof
                  label="Fundstellen zur Zuordnung"
                  items={association.evidence}
                />
              </div>
            ))}
            <details className="region-status">
              <summary>
                Abdeckungsstatus ·{" "}
                {(["geprüft", "teilweise erfasst", "offen"] as const)
                  .map(
                    (status) =>
                      `${region.coverage.filter((row) => row.status === status).length} ${status}`,
                  )
                  .join(" · ")}
              </summary>
              <CoverageRows rows={region.coverage} />
            </details>
          </section>
        ))}
      </div>
    </div>
  );
}
