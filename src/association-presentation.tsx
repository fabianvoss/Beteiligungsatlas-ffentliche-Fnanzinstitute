import { atlas, percent } from "./model.ts";
import { evidenceHref } from "./evidence-location.ts";
import { Proof } from "./evidence.tsx";
import { Name, type Select } from "./links.tsx";
import type { NetView, ViewStake } from "./views.ts";
import type { Share } from "./shares.ts";

const figure = (share: Share) =>
  share.state === "berechnet" ? percent(share.bp) : "offen";
const relationName = (id: string) => {
  const { source, target } = atlas.relationship(id);
  return atlas.profile(source).short + " → " + atlas.profile(target).short;
};

export function hasAssociationContext(view: NetView) {
  return !!(
    view.unknownOwners ||
    view.nonDivisibleAttributed?.length ||
    view.reportedAggregates?.length ||
    view.skippedInfluenceAttributions?.length
  );
}
function Sources({
  items,
}: {
  items: readonly { source: string; location: string }[];
}) {
  return (
    <ul>
      {items.map((item) => {
        const source = atlas.sources.find((s) => s.id === item.source)!;
        return (
          <li key={item.source + item.location}>
            <a
              href={evidenceHref(source.url, item.location)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {source.title} · {item.location}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
export function AttributionDetails({ stake }: { stake: ViewStake }) {
  return (
    <>
      {stake.influenceAttributions?.map(
        ({ proof, contained, possibleOverlap, countedAtTarget }) => (
          <section key={proof.id}>
            <h4>
              {relationName(proof.id)}: {figure(proof.reported)}
            </h4>
            <p>
              {proof.directVoting
                ? "Belegtes gesetzliches Stimmrecht."
                : "Veröffentlichte Gruppen-Kapitalquote als Anhaltspunkt für Einfluss; kein Nachweis eigener unmittelbarer Stimmrechte."}{" "}
              Unmittelbares wirtschaftliches Eigentum: offen.{" "}
              {countedAtTarget
                ? "In der Einflussquote berücksichtigt."
                : "Nachweis einer Zwischenstufe, keine zusätzliche Quote am Ziel."}
            </p>
            {!!contained.length && (
              <p>
                Bereits enthalten, nicht nochmals addiert:{" "}
                {contained.map(relationName).join(", ")}.
              </p>
            )}
            {!!possibleOverlap.length && (
              <p>
                Mögliche Überschneidung, nicht nochmals addiert:{" "}
                {possibleOverlap.map(relationName).join(", ")}.
              </p>
            )}
            <Sources items={proof.evidence} />
          </section>
        ),
      )}
      {!!stake.nonAdditiveWithGroups?.length && (
        <p>
          Nicht zusätzlich zur möglicherweise umfassenden Gruppenquote addieren:{" "}
          {stake.nonAdditiveWithGroups.map(relationName).join(", ")}.
        </p>
      )}
      {!!stake.possibleReportedOverlap?.length && (
        <p>
          Gesondert gemeldete Quote, nicht hinzuaddiert; mögliche
          Überschneidung:{" "}
          {stake.possibleReportedOverlap.map(relationName).join(", ")}.
        </p>
      )}
      {stake.steps
        .filter((step) => step.unallocatedReport)
        .map((step) => (
          <p key={step.id}>
            Gemeldete, nicht zugeordnete Beziehung {relationName(step.id)}: kein
            nachgewiesenes Stimmrecht, nicht als solches gezählt.
          </p>
        ))}
      {stake.steps
        .flatMap((step) =>
          step.directQualification ? [step.directQualification] : [],
        )
        .map((proof) => (
          <section key={proof.id}>
            <h4>
              {relationName(proof.id)}: belegte unmittelbare Quote{" "}
              {figure(proof.share)}
            </h4>
            <p>
              Die ursprüngliche Meldung war nicht eindeutig zugeordnet. Die
              Einordnung für diese Rechnung beruht auf folgenden Nachweisen,
              ohne den ursprünglichen Beleg zu ändern.
            </p>
            <Proof items={proof.originalQuoteEvidence} />
            <ul>
              {proof.corroboration.map((source) => (
                <li key={source.url}>
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {source.location}
                  </a>
                  : {source.finding}
                </li>
              ))}
            </ul>
          </section>
        ))}
    </>
  );
}

export function ResidualDetails({ stake }: { stake: ViewStake }) {
  if (!stake.unknownHolders) return null;
  return (
    <section>
      <p>
        {figure(stake.unknownHolders)} am Ziel werden für unbekannte Halter beim
        Verband {atlas.profile(stake.source).short} belassen.
      </p>
      {stake.unknownHolderFactor && (
        <p>
          {figure(stake.unknownHolderFactor)} der Verbandsanteile entfallen auf
          unbekannte Halter. Nur dieser Rest wird auf dessen Beteiligungsweg
          angewandt.
        </p>
      )}
    </section>
  );
}

/** Separate source context; never a new counted stake or a fictitious self-relation. */
export function AssociationContext({
  view,
  id,
  notes,
  select,
}: {
  view: NetView;
  id: string;
  notes: string[];
  select: Select;
}) {
  return (
    <>
      <h2>Besondere Quoten</h2>
      <h3>{atlas.profile(id).short}</h3>
      {notes.map((note) => (
        <p className="note" key={note}>
          {note}
        </p>
      ))}
      {view.unknownOwners && (
        <p>
          {figure(view.unknownOwners)} der Verbandsanteile entfallen auf
          unbekannte Halter. Dieser Rest bleibt beim Verband; er ist keine
          Beteiligung an sich selbst.
        </p>
      )}
      {view.nonDivisibleAttributed?.map((row) => (
        <section key={row.id}>
          <h4>
            <Name id={row.source} select={select} /> →{" "}
            <Name id={row.target} select={select} />
          </h4>
          <p>
            Rechtliche Gesamtquote mit zugerechneten Anteilen:{" "}
            {figure(row.aggregate)}. Eigenes wirtschaftliches Eigentum:{" "}
            {figure(row.economicOwn)}. Nicht auf Halter verteilt und wegen
            möglicher Überschneidung nicht zu den wirtschaftlichen Anteilen
            addiert.
          </p>
          <button onClick={() => select({ kind: "relationship", id: row.id })}>
            Beziehung und Nachweise
          </button>
        </section>
      ))}
      {view.reportedAggregates?.map((row) => (
        <section key={row.id}>
          <h4>
            <Name id={row.source} select={select} /> →{" "}
            <Name id={row.target} select={select} />
          </h4>
          <p>
            {row.kind === "reported-trust"
              ? "Als treuhänderisch gehalten gemeldete Quote"
              : row.kind === "reported-indirect"
                ? "Als mittelbar gemeldete Quote"
                : "Gemeldete Gruppenquote"}
            : {figure(row.reported)}. Unmittelbares wirtschaftliches Eigentum:
            offen. {row.voting === "offen" && "Stimmrecht: offen. "}
            {row.beneficiary === "offen" && "Treugeber: offen. "}Nicht
            zusätzlich zu den wirtschaftlichen Anteilen gerechnet; mögliche
            Überschneidung.
          </p>
          <Sources items={row.evidence} />
          <button onClick={() => select({ kind: "relationship", id: row.id })}>
            Beziehung
          </button>
        </section>
      ))}
      {view.skippedInfluenceAttributions?.map((stake) => (
        <section key={stake.source + " " + stake.target}>
          <h3>Nachweis einer übersprungenen Zwischenstufe</h3>
          <AttributionDetails stake={stake} />
        </section>
      ))}
    </>
  );
}
