import { ArrowUpRight } from "lucide-react";
import { atlas, date } from "./model.ts";
import type { Evidence, SourceConflict } from "./atlas.ts";
const { sources } = atlas;
type Source = (typeof sources)[number];
function Reference({
  source,
  referral,
  asOf,
}: {
  source: Source;
  referral: Evidence[number];
  asOf: string;
}) {
  const page =
    referral.location.match(/PDF-S\. (\d+)/)?.[1] ??
    source.url.match(/#page=(\d+)/)?.[1] ??
    referral.location.match(/S\. (\d+)/)?.[1];
  const href = page ? source.url.split("#")[0] + "#page=" + page : source.url;
  return (
    <article>
      <a href={href} target="_blank" rel="noopener noreferrer">
        {source.title} <ArrowUpRight size={16} />
      </a>
      <strong>{referral.location}</strong>
      <q>{referral.extract}</q>
      <details>
        <summary>
          {source.publisher} · Dokumentstand {date(source.version)}
        </summary>
        <p>
          {source.announcement ? (
            <a
              href={source.announcement}
              target="_blank"
              rel="noopener noreferrer"
            >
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
      </details>
    </article>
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
      {conflict && (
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
      )}
      <details className="proof">
        <summary>{label}</summary>
        {items.map((item, i) => (
          <Reference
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
