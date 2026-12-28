import { useId, useState } from "react";
import { ChevronRight } from "lucide-react";
import {
  associationFigure,
  associationLabel,
  associationNote,
  atlas,
  percent,
} from "./model.ts";
import type { Connection, ProfileData } from "./atlas.ts";
import { Chart, colors } from "./capital.tsx";
import { Proof } from "./evidence.tsx";
import { Name, type Select } from "./links.tsx";

/** The shares that a Verband lays down for its members, in place of a Kapitalstruktur. */
export function Association({
  id,
  association: { complete, rows },
  select,
}: {
  id: string;
  association: NonNullable<ProfileData["association"]>;
  select: Select;
}) {
  const heading = useId();
  const [active, hover] = useState<Connection>();
  const title = associationLabel(id).replace("Anteil", "Anteile");
  const sum =
    complete && rows.every((r) => r.roundedShare)
      ? rows.reduce((total, r) => total + r.associationBp!, 0)
      : 10000;
  // The members are often named together in one place of the statutes.
  const evidence = [
    ...new Map(
      rows
        .flatMap((r) => r.associationShare?.evidence ?? [])
        .map((e) => [JSON.stringify(e), e]),
    ).values(),
  ];
  return (
    <section aria-labelledby={heading}>
      <h3 id={heading}>{title}</h3>
      {complete ? (
        <Chart
          label={title}
          slices={rows.map((r) => {
            const { numerator, denominator } = r.associationShare!.value!;
            return {
              row: r,
              share: Number(numerator) / Number(denominator),
              bp: r.associationBp,
              amount: r.associationShare!.value!.fraction ?? undefined,
            };
          })}
          hover={hover}
          active={active}
          select={select}
        >
          <span>Festgelegte Anteile</span>
          <strong>
            {rows.length} {rows.length === 1 ? "Mitglied" : "Mitglieder"}
          </strong>
        </Chart>
      ) : (
        <p>Die Anteile sind noch nicht vollständig erfasst.</p>
      )}
      <table aria-label={title}>
        <thead>
          <tr>
            <th>Mitglied</th>
            <th>Anteil</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={r.id}
              className={active === r ? "active" : ""}
              onMouseEnter={() => hover(r)}
              onMouseLeave={() => hover(undefined)}
            >
              <td>
                <div>
                  {complete && (
                    <i style={{ background: colors[i % colors.length] }} />
                  )}
                  <Name id={r.source} select={select} />
                </div>
              </td>
              <td>
                <button
                  aria-label={"Beziehung zu " + atlas.profile(r.source).short}
                  onClick={() => select({ kind: "relationship", id: r.id })}
                >
                  {associationFigure(r)}
                  <ChevronRight size={13} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
        {complete && (
          <tfoot>
            <tr>
              <th>Summe</th>
              <td>{sum === 10000 ? "100 %" : percent(sum)}</td>
            </tr>
          </tfoot>
        )}
      </table>
      {sum !== 10000 && <p>Die Anteile sind gerundet.</p>}
      <p>{associationNote(id)}</p>
      {evidence.length > 0 && (
        <Proof items={evidence} label="Nachweise zu den Anteilen" />
      )}
    </section>
  );
}
