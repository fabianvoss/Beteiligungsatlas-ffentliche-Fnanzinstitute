import type { Connection } from "./atlas.ts";
import { Proof } from "./evidence.tsx";
import { atlas, percent, printedPercent } from "./model.ts";

export function ClassEvidence({ row }: { row: Connection }) {
  const name = (institution: string, id: string) =>
    atlas.profile(institution).capitalClasses?.find((c) => c.id === id)?.name ??
    id;
  return (
    <>
      {row.classShares?.map(({ id, share }) => (
        <section key={id}>
          <h3>{name(row.target, id)}</h3>
          <p>
            Anteil an dieser Klasse:{" "}
            {share.value?.printed
              ? printedPercent(share.value.printed)
              : "offen"}
          </p>
          <Proof
            items={share.evidence}
            conflict={share.conflict}
            label={"Nachweise zu " + name(row.target, id)}
          />
        </section>
      ))}
      {row.classAllocations?.map(({ onward, shares }) => (
        <section key={JSON.stringify(onward)}>
          <h3>Zuordnung zu Kapitalklassen</h3>
          {!!onward.length && (
            <p>
              Für den weiteren Weg über{" "}
              {onward
                .map(
                  (edge) =>
                    atlas.profile(atlas.relationship(edge).target).short,
                )
                .join(" → ")}
            </p>
          )}
          {shares.value?.map(({ id, part }) => (
            <p key={id}>
              {name(row.source, id)}:{" "}
              {part.numerator === part.denominator
                ? "100 %"
                : (part.fraction ??
                  percent(
                    Number((part.numerator * 10000n) / part.denominator),
                  ))}{" "}
              dieser Beteiligung
            </p>
          )) ?? <p>Zuordnung offen</p>}
          <Proof
            items={shares.evidence}
            conflict={shares.conflict}
            label="Nachweise zur Klassenzuordnung"
          />
        </section>
      ))}
    </>
  );
}
