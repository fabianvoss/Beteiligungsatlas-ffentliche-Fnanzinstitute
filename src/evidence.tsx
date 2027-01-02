import { evidenceHref } from "./evidence-location.ts";
import { ArrowUpRight } from "lucide-react";
import { atlas, date } from "./model.ts";
import type { Evidence, SourceConflict } from "./atlas.ts";
const { sources } = atlas;
type Source = (typeof sources)[number];
export function EvidenceLink({
  source,
  referral,
  iconOnly = false,
}: {
  source: Source;
  referral: Pick<Evidence[number], "location">;
  iconOnly?: boolean;
}) {
  return (
    <a
      href={evidenceHref(source.url, referral.location)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={iconOnly ? "Dokument öffnen: " + source.title : undefined}
    >
      {!iconOnly && source.title} <ArrowUpRight size={16} aria-hidden="true" />
    </a>
  );
}

export function EvidenceReference({
  source,
  referral,
  asOf,
  inlineMetadata = false,
}: {
  source: Source;
  referral: Evidence[number];
  asOf: string;
  inlineMetadata?: boolean;
}) {
  const metadata = (
    <p>
      {source.announcement ? (
        <a href={source.announcement} target="_blank" rel="noopener noreferrer">
          Angekündigte Veröffentlichung {date(source.published)}
        </a>
      ) : (
        <>Veröffentlichung {date(source.published)}</>
      )}{" "}
      · Abruf {date(source.retrieved)}
      <br />
      {referral.asOf === undefined ? "Atlas-Stichtag " : "Stichtag "}
      {date(referral.asOf === undefined ? asOf : referral.asOf)}
      <br />
      Gültig ab {date(referral.from ?? source.from)} · bis{" "}
      {date(referral.to ?? source.to)}
    </p>
  );
  return (
    <article>
      <EvidenceLink source={source} referral={referral} />
      <strong>{referral.location}</strong>
      <q>{referral.extract}</q>
      {inlineMetadata ? (
        <div>
          <p>
            {source.publisher} · Dokumentstand {date(source.version)}
          </p>
          {metadata}
        </div>
      ) : (
        <details>
          <summary>
            {source.publisher} · Dokumentstand {date(source.version)}
          </summary>
          {metadata}
        </details>
      )}
    </article>
  );
}

export function EvidenceConflict({ conflict }: { conflict: SourceConflict }) {
  return (
    <div className="conflict">
      <strong>Quellenkonflikt · Aussage offen</strong>
      <p>{conflict.question}</p>
      <dl>
        <div>
          <dt>Rechtsträger</dt>
          <dd>{conflict.checks.entity}</dd>
        </div>
        <div>
          <dt>Stichtag</dt>
          <dd>{conflict.checks.asOf}</dd>
        </div>
        <div>
          <dt>Bezugsgröße</dt>
          <dd>{conflict.checks.basis}</dd>
        </div>
        <div>
          <dt>Rundung</dt>
          <dd>{conflict.checks.rounding}</dd>
        </div>
      </dl>
    </div>
  );
}

export function Proof({
  items,
  label = "Nachweise",
  conflict,
  sourceList = sources,
  asOf = atlas.asOf,
}: {
  items: Evidence;
  label?: string;
  conflict?: SourceConflict;
  sourceList?: Source[];
  asOf?: string;
}) {
  if (!items.length) return <p>Offen · Nachweis fehlt</p>;
  return (
    <>
      {conflict && <EvidenceConflict conflict={conflict} />}
      <details className="proof">
        <summary>{label}</summary>
        {items.map((item, i) => (
          <EvidenceReference
            key={i}
            source={sourceList.find((s) => s.id === item.source)!}
            referral={item}
            asOf={asOf}
          />
        ))}
      </details>
    </>
  );
}
