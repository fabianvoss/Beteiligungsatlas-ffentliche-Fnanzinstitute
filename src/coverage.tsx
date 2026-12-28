import { ArrowUpRight } from "lucide-react";
import { Proof } from "./evidence.tsx";
import { Name, type Select } from "./links.tsx";
import { atlas, date } from "./model.ts";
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

function CoverageRows({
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

const statuses = ["geprüft", "teilweise erfasst", "offen"] as const;

/** Each Land with its assigned institutions and the coverage that applies to it. */
export function Countries({
  overview,
  select,
}: {
  overview: RegionalOverview;
  select: Select;
}) {
  return (
    <section className="countries">
      <h3>Abdeckung je Land</h3>
      <p>
        Zuständigkeitsgebiete und weitere Zugänge sind belegt. Die regionalen
        Zuordnungen bilden keine eigenen Kanten im Netz.
      </p>
      {overview.regions.map((region) => (
        <details className="land" key={region.id} aria-label={region.name}>
          <summary>
            <b>{region.name}</b>
            <small>
              {statuses
                .map(
                  (status) =>
                    `${region.coverage.filter((row) => row.status === status).length} ${status}`,
                )
                .join(" · ")}
            </small>
            {region.bankGap && (
              <span className="status" data-status="offen">
                Landesbankzuständigkeit offen
              </span>
            )}
          </summary>
          <button
            className="outline"
            onClick={() => select({ kind: "profile", id: region.id })}
          >
            Profil {region.name} öffnen <ArrowUpRight size={14} />
          </button>
          {region.associations.map((association) => {
            const covered = statuses.filter((status) =>
              region.coverage.some(
                (row) =>
                  row.institutions?.includes(association.id) &&
                  row.status === status,
              ),
            );
            return (
              <div className="region-association" key={association.id}>
                <Name id={association.id} select={select} />
                <small>
                  {[...new Set([...association.roles, association.label])].join(
                    " · ",
                  )}
                </small>
                {covered.length > 0 && (
                  <small>Abdeckung: {covered.join(" · ")}</small>
                )}
                <Proof
                  label="Fundstellen zur Zuordnung"
                  items={association.evidence}
                />
              </div>
            );
          })}
          <h4>Abdeckungsstatus</h4>
          <CoverageRows rows={region.coverage} />
        </details>
      ))}
    </section>
  );
}
