import { useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { atlas, combinedQuote, euro, percent } from "./model.ts";
import type { Connection, ProfileData } from "./atlas.ts";
import { Proof } from "./evidence.tsx";
import { Name, type Select } from "./links.tsx";

export const colors = [
  "#9dcaff",
  "#b8a5ff",
  "#78dec7",
  "#f7c37e",
  "#ffaabb",
  "#8bd9f7",
  "#eaa6ed",
  "#c8dc82",
];
type Structure = ProfileData["structure"];
/** One part of a whole, as the ring and its center show it. */
export type Slice = {
  row: Connection;
  /** Between 0 and 1. */
  share: number;
  bp: number | null;
  amount?: string;
};
export function Chart({
  label,
  slices,
  active,
  hover,
  select,
  children,
}: {
  label: string;
  slices: Slice[];
  active?: Connection;
  hover: (r?: Connection) => void;
  select: Select;
  /** The center while no part is active. */
  children: ReactNode;
}) {
  const shown = slices.find(({ row }) => row === active);
  let offset = 0;
  return (
    <div className="chart">
      <svg viewBox="0 0 240 240" role="img" aria-label={label}>
        {slices.map(({ row: r, share, bp }, i) => {
          const length = share * 100;
          const gap = Math.min(0.35, length / 5);
          const start = offset;
          offset += length;
          return (
            <circle
              key={r.id}
              cx="120"
              cy="120"
              r="96"
              fill="none"
              stroke={colors[i % colors.length]}
              transform="rotate(-90 120 120)"
              pathLength="100"
              strokeDasharray={length - gap + " 100"}
              strokeDashoffset={-start - gap / 2}
              opacity={active && active !== r ? 0.45 : 1}
              strokeWidth={active === r ? 34 : 28}
              onMouseEnter={() => hover(r)}
              onMouseLeave={() => hover(undefined)}
              onClick={() => select({ kind: "relationship", id: r.id })}
            >
              <title>
                {atlas.profile(r.source).short} · {percent(bp)}
              </title>
            </circle>
          );
        })}
      </svg>
      <div className="center">
        {shown ? (
          <>
            <span>{atlas.profile(shown.row.source).short}</span>
            <b>{percent(shown.bp)}</b>
            {shown.amount && <span>{shown.amount}</span>}
          </>
        ) : (
          children
        )}
      </div>
    </div>
  );
}
function Summary({
  group,
  base,
  select,
}: {
  group: Structure["groups"][number];
  base: bigint | null;
  select: Select;
}) {
  return (
    <details className="calculation">
      <summary>
        <strong>
          {group.short} · {percent(group.bp)}
        </strong>
        <span>Rechenweg</span>
      </summary>
      {group.members.map((r) => (
        <div className="connection" key={r.id}>
          <Name id={r.source} select={select} />
          <button onClick={() => select({ kind: "relationship", id: r.id })}>
            {euro(r.cents)} · {percent(r.bp)} <ChevronRight size={14} />
          </button>
        </div>
      ))}
      <p>
        {group.bp === null ? (
          "Die Berechnung ist offen, weil Beträge, Bezugsgröße oder der Umfang einer Quote nicht belegt sind."
        ) : (
          <>
            {euro(group.cents)} ÷ {euro(base)} × 100 ≈{" "}
            <strong>{percent(group.bp)}</strong>
          </>
        )}
      </p>
      <p>Veröffentlicht · {percent(group.published.value)}</p>
      {group.contradicted && (
        <p className="open">
          Der veröffentlichte Wert widerspricht den belegten Einzelanteilen.
          Welche Angabe zutrifft, ist ungeklärt.
        </p>
      )}
      <Proof
        label="Nachweise zur Zusammenfassung"
        items={[...group.published.evidence, ...group.breakdown]}
        conflict={group.published.conflict}
      />
    </details>
  );
}
export function Capital({
  profile,
  select,
}: {
  profile: ProfileData;
  select: Select;
}) {
  const [active, hover] = useState<Connection>();
  const { structure: s } = profile;
  const showChart = !s.conflicted && (s.complete || (s.quoteTotal ?? 0) > 0);
  if (s.status === "entfällt") return null;
  if (s.status === "nicht erfasst")
    return <p>Kapitalstruktur noch nicht erfasst.</p>;
  return (
    <section>
      <h3>Kapitalstruktur</h3>
      {showChart ? (
        <>
          {!s.complete && (
            <p>
              Ring nach belegten, gerundeten Kapitalquoten. {s.basisLabel} ·{" "}
              {euro(s.base)}
            </p>
          )}
          <Chart
            label="Kapitalstruktur nach Anteilen"
            slices={s.rows.map((r) => ({
              row: r,
              share: s.complete
                ? Number(r.cents) / Number(s.base)
                : r.bp! / s.quoteTotal!,
              bp: r.bp,
              amount: euro(r.cents),
            }))}
            hover={hover}
            active={active}
            select={select}
          >
            {s.complete ? (
              <>
                <span>{s.basisLabel}</span>
                <strong>{euro(s.base)}</strong>
              </>
            ) : (
              <>
                <span>Kapitalquoten (gerundet)</span>
                <strong>{percent(s.quoteTotal)}</strong>
              </>
            )}
          </Chart>
        </>
      ) : (
        <p>
          {s.conflicted
            ? "Quellenkonflikt in der Kapitalstruktur."
            : s.status === "teilweise"
              ? "Die Kapitalstruktur ist erst teilweise erfasst."
              : s.rows.every((r) => r.bp !== null)
                ? "Kapitalquoten sind belegt. Exakte Einzelbeträge sind teilweise offen."
                : "Einzelne Nachweise fehlen."}{" "}
          {s.basisLabel} · {euro(s.base)}
        </p>
      )}
      {profile.capital && (
        <Proof
          items={profile.capital.evidence}
          conflict={profile.capital.conflict}
          label={"Nachweise zum " + s.basisLabel}
        />
      )}
      {profile.capitalBasis && (
        <Proof
          items={profile.capitalBasis.evidence}
          conflict={profile.capitalBasis.conflict}
          label="Nachweise zur Bezugsgröße"
        />
      )}
      <table aria-label="Unmittelbare Kapitalbeteiligungen">
        <thead>
          <tr>
            <th>Beteiligte</th>
            <th>Betrag</th>
            <th>Quote</th>
          </tr>
        </thead>
        <tbody>
          {s.rows.map((r, i) => (
            <tr
              key={r.id}
              className={active === r ? "active" : ""}
              onMouseEnter={() => hover(r)}
              onMouseLeave={() => hover(undefined)}
            >
              <td>
                <div>
                  {showChart && (
                    <i style={{ background: colors[i % colors.length] }} />
                  )}
                  <Name id={r.source} select={select} />
                </div>
              </td>
              <td>{euro(r.cents)}</td>
              <td>
                <button
                  aria-label={"Beziehung zu " + atlas.profile(r.source).short}
                  onClick={() => select({ kind: "relationship", id: r.id })}
                >
                  {percent(r.bp)}
                  <ChevronRight size={13} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th>{s.complete || s.quoteTotal !== null ? "Summe" : "Belegt"}</th>
            <td>
              {s.complete ? euro(s.total) : s.known ? euro(s.known) : "offen"}
            </td>
            <td>{percent(s.quoteTotal)}</td>
          </tr>
        </tfoot>
      </table>
      {s.rows
        .flatMap((r) => combinedQuote(r) ?? [])
        .map((text) => (
          <p key={text}>{text}</p>
        ))}
      {s.overlapping && (
        <p>
          Die Quoten liegen zusammen über 100 %, weil sie zum Teil dieselben
          Anteile enthalten. Eine Summe wird deshalb nicht gebildet.
        </p>
      )}
      {s.quoteTotal !== null && s.quoteTotal !== 10000 && (
        <p>
          Die Summe weicht nur deshalb von 100 % ab, weil die veröffentlichten
          Quoten gerundet sind.
        </p>
      )}
      {s.groups.map((group) => (
        <Summary key={group.id} group={group} base={s.base} select={select} />
      ))}
    </section>
  );
}
