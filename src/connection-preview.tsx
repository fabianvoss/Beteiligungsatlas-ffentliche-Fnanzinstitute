import { ChevronRight } from "lucide-react";
import type { Evidence } from "./atlas.ts";
import {
  connection,
  type ConnectionSelection,
  type SourceGroup,
} from "./connection.ts";
import {
  EvidenceConflict,
  EvidenceLink,
  EvidenceReference,
} from "./evidence.tsx";
import { Name, type Select } from "./links.tsx";
import { atlas } from "./model.ts";

const sourceById = new Map(atlas.sources.map((source) => [source.id, source]));

function Citation({
  label,
  referral,
  select,
}: {
  label: string;
  referral: Evidence[number];
  select: Select;
}) {
  return (
    <article className="connection-citation">
      <EvidenceLink
        source={sourceById.get(referral.source)!}
        referral={referral}
      />
      <span>{referral.location}</span>
      <button
        className="outline"
        type="button"
        onClick={(event) =>
          select({ kind: "evidence", label, referral }, event.currentTarget)
        }
      >
        Wortlaut <ChevronRight size={16} aria-hidden="true" />
      </button>
    </article>
  );
}

export function ConnectionPreview({
  selection,
  select,
}: {
  selection: ConnectionSelection;
  select: Select;
}) {
  const view = connection(atlas, selection);
  const primary = view.primary ?? view.groups.find(({ items }) => items.length);
  const referral = primary?.items[0];
  return (
    <section className="connection-preview" aria-label="Verbindung">
      <h2>
        <Name id={view.source} select={select} />
        {" → "}
        <Name id={view.target} select={select} />
      </h2>
      <p>{view.sentence}</p>
      {view.bp !== null && (
        <div className="connection-meter" aria-hidden="true">
          <div style={{ width: Math.min(100, view.bp / 100) + "%" }} />
        </div>
      )}
      {view.value && <p>{view.value}</p>}
      {view.amount && (
        <p>
          <strong>{view.amount}</strong>
        </p>
      )}
      <h3>
        {selection.kind === "relationship" ? "Quelle" : "Quelle zum Rechenweg"}
      </h3>
      {primary && referral ? (
        <Citation label={primary.label} referral={referral} select={select} />
      ) : (
        <p>Offen · Nachweis fehlt</p>
      )}
      {(view.groups.length > 1 ||
        (primary?.items.length ?? 0) > 1 ||
        view.groups.some(({ conflict }) => conflict)) && (
        <button
          className="outline"
          type="button"
          onClick={(event) =>
            select(
              { kind: "connection-sources", groups: view.groups },
              event.currentTarget,
            )
          }
        >
          Alle Fundstellen <ChevronRight size={16} aria-hidden="true" />
        </button>
      )}
      {selection.kind === "relationship" &&
        selection.offerCapitalCalculation && (
          <button
            className="outline"
            type="button"
            onClick={(event) =>
              select(
                {
                  kind: "share",
                  source: view.source,
                  target: view.target,
                  expanded: true,
                },
                event.currentTarget,
              )
            }
          >
            Rechenweg <ChevronRight size={16} aria-hidden="true" />
          </button>
        )}
      <button
        className="outline"
        type="button"
        onClick={(event) =>
          select({ ...selection, expanded: true }, event.currentTarget)
        }
      >
        {selection.kind === "relationship" ? "Besonderheiten" : "Rechenweg"}
        <ChevronRight size={16} aria-hidden="true" />
      </button>
    </section>
  );
}

export function ConnectionSources({
  groups,
  select,
}: {
  groups: SourceGroup[];
  select: Select;
}) {
  return (
    <section aria-label="Fundstellen">
      <h2>Fundstellen</h2>
      {groups.map(({ label, items, conflict }, index) => (
        <section key={index}>
          <h3>{label}</h3>
          {conflict && <EvidenceConflict conflict={conflict} />}
          {items.map((referral, i) => (
            <Citation
              key={i}
              label={label}
              referral={referral}
              select={select}
            />
          ))}
        </section>
      ))}
    </section>
  );
}

export function ConnectionEvidence({
  label,
  referral,
}: {
  label: string;
  referral: Evidence[number];
}) {
  return (
    <section className="sheet-proof">
      <h2>{label}</h2>
      <EvidenceReference
        source={sourceById.get(referral.source)!}
        referral={referral}
        asOf={atlas.asOf}
        inlineMetadata
      />
    </section>
  );
}
