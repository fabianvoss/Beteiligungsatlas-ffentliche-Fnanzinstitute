import { ArrowUpRight } from "lucide-react";
import { atlas, date } from "./model.ts";
import type { Evidence } from "./atlas.ts";
const { sources } = atlas;
type Source = (typeof sources)[number];
function Reference({
  source,
  referral,
}: {
  source: Source;
  referral?: Evidence[number];
}) {
  const page = referral?.location.match(/S\. (\d+)/);
  const href = page
    ? source.url.split("#")[0] + "#page=" + page[1]
    : source.url;
  return (
    <article>
      <a href={href} target="_blank" rel="noopener noreferrer">
        {source.title} <ArrowUpRight size={16} />
      </a>
      {referral && (
        <>
          <strong>{referral.location}</strong>
          <q>{referral.extract}</q>
        </>
      )}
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
          Gültig ab {date(source.from)} · bis {date(source.to)}
        </p>
      </details>
    </article>
  );
}

export function Proof({
  items,
  label = "Nachweise",
}: {
  items: Evidence;
  label?: string;
}) {
  if (!items.length) return <p>Offen · Nachweis fehlt</p>;
  return (
    <details className="proof">
      <summary>{label}</summary>
      {items.map((item, i) => (
        <Reference
          key={i}
          source={sources.find((s) => s.id === item.source)!}
          referral={item}
        />
      ))}
    </details>
  );
}
