import { ArrowLeft, ChevronRight, MapPin, X } from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";
import {
  EvidenceConflict,
  EvidenceLink,
  EvidenceReference,
} from "./evidence.tsx";
import type { Select } from "./links.tsx";
import { OwnerChart } from "./owner-chart.tsx";
import { atlas, date } from "./model.ts";
import { sheet, type SheetEntry } from "./sheet.ts";
import { sightNames, type Sight } from "./sights.ts";
import { categories } from "./symbols.ts";

const sourceById = new Map(atlas.sources.map((source) => [source.id, source]));

type List = "owners" | "members" | "holdings";
const labels: Record<List, string> = {
  owners: "Eigentümer",
  members: "Mitglieder",
  holdings: "Beteiligungen",
};
type Page = { list: List } | { group: number; item: number };

function openRecordedRelationship(id: string, sight: Sight, select: Select) {
  const row = atlas.relationship(id);
  select({
    kind: "relationship",
    id,
    ...(sight === "assets" &&
      atlas.profile(row.target).stakes.rows.includes(row) && {
        offerCapitalCalculation: true,
      }),
  });
}

function openRelationship(entry: SheetEntry, sight: Sight, select: Select) {
  if ("relationship" in entry.opens)
    openRecordedRelationship(entry.opens.relationship, sight, select);
  else if (sight !== "direct")
    select({ kind: "way", sight, stake: entry.opens.stake });
}

function ListRows({
  rows,
  sight,
  select,
}: {
  rows: SheetEntry[];
  sight: Sight;
  select: Select;
}) {
  return (
    <ul className="sheet-rows">
      {rows.map((entry) => {
        const { id, figure, share, opens, amount, notice } = entry;
        const name = atlas.profile(id).short;
        return (
          <li key={"relationship" in opens ? opens.relationship : id}>
            <div className="sheet-row">
              <button onClick={() => select({ kind: "profile", id })}>
                {name}
              </button>
              <button
                aria-label={"Beziehung zu " + name + " · " + figure}
                onClick={() => openRelationship(entry, sight, select)}
              >
                <span>
                  {figure}
                  {amount && <small>{amount}</small>}
                  {notice && <small>{notice}</small>}
                </span>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>
            {share !== null && (
              <span className="sheet-track" aria-hidden="true">
                <span style={{ width: Math.min(100, share) + "%" }} />
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Grip({
  expanded,
  setExpanded,
  panel,
}: {
  expanded: boolean;
  setExpanded: (next: boolean) => void;
  panel: RefObject<HTMLElement | null>;
}) {
  const drag = useRef<{
    pointer: number;
    y: number;
    height: number;
    container: HTMLElement;
  }>(null);
  const dragged = useRef(false);

  function stopDrag() {
    const active = drag.current;
    if (!active) return;
    drag.current = null;
    active.container.removeAttribute("data-sheet-dragging");
    // Let WebKit apply the transition while the last drag height still holds.
    panel.current?.getBoundingClientRect();
    active.container.style.removeProperty("--sheet-drag-height");
  }

  useLayoutEffect(() => stopDrag, []);

  return (
    <button
      className="sheet-grip"
      aria-label={expanded ? "Datenblatt verkleinern" : "Datenblatt vergrößern"}
      aria-expanded={expanded}
      aria-controls="sheet-content"
      onPointerDown={(event) => {
        const sheet = panel.current;
        const container = sheet?.parentElement;
        if (event.button !== 0 || drag.current || !sheet || !container) return;
        // A new drag takes over at the current height, even during a snap.
        const height = sheet.getBoundingClientRect().height;
        drag.current = {
          pointer: event.pointerId,
          y: event.clientY,
          height,
          container,
        };
        dragged.current = false;
        event.currentTarget.setPointerCapture(event.pointerId);
        container.setAttribute("data-sheet-dragging", "");
        container.style.setProperty("--sheet-drag-height", `${height}px`);
      }}
      onPointerMove={(event) => {
        const active = drag.current;
        if (!active || active.pointer !== event.pointerId) return;
        const distance = event.clientY - active.y;
        if (Math.abs(distance) >= 18) dragged.current = true;
        active.container.style.setProperty(
          "--sheet-drag-height",
          `${active.height - distance}px`,
        );
      }}
      onPointerCancel={(event) => {
        if (drag.current?.pointer === event.pointerId) stopDrag();
      }}
      onLostPointerCapture={(event) => {
        if (drag.current?.pointer === event.pointerId) stopDrag();
      }}
      onPointerUp={(event) => {
        const active = drag.current;
        if (!active || active.pointer !== event.pointerId) return;
        const distance = event.clientY - active.y;
        if (Math.abs(distance) >= 18) {
          dragged.current = true;
          // Commit the new target while the sheet still holds the drag height.
          flushSync(() => setExpanded(distance < 0));
        }
        stopDrag();
      }}
      onClick={(event) => {
        if (dragged.current && event.detail > 0) {
          dragged.current = false;
          return;
        }
        stopDrag();
        setExpanded(!expanded);
      }}
    >
      <span />
    </button>
  );
}

export function DataSheet({
  id,
  sight,
  close,
  returnToDetails,
  select,
}: {
  id: string;
  sight: Sight;
  close: () => void;
  returnToDetails?: () => void;
  select: Select;
}) {
  const view = useMemo(() => sheet(atlas, id, sight), [id, sight]);
  const { Icon, color } = categories[view.kind];
  const [expanded, setExpanded] = useState(false);
  const [page, setPage] = useState<Page>();
  const panel = useRef<HTMLElement>(null);
  const contents = useRef<HTMLDivElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const previous = useRef<{ button: HTMLElement | null; scroll: number }>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);
  useLayoutEffect(() => {
    const area = contents.current;
    if (!area || !previous.current) return;
    if (page) {
      area.scrollTop = 0;
      backButton.current?.focus({ preventScroll: true });
    } else {
      area.scrollTop = previous.current.scroll;
      previous.current.button?.focus({ preventScroll: true });
      previous.current = null;
    }
  }, [page]);
  useLayoutEffect(() => {
    if (page && "list" in page && page.list === "members" && sight !== "direct")
      setPage(undefined);
  }, [page, sight]);
  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        document.querySelector("dialog[open]") ||
        (event.target instanceof Element && event.target.closest(".search"))
      )
        return;
      if (page) setPage(undefined);
      else if (returnToDetails) returnToDetails();
      else close();
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [page, returnToDetails, close]);

  function open(next: Page, opener: HTMLElement) {
    previous.current = {
      button: opener,
      scroll: contents.current!.scrollTop,
    };
    setPage(next);
  }
  const hideEmpty =
    sight !== "direct" && !view.owners.length && !view.holdings.length;

  return (
    <aside
      ref={panel}
      role="dialog"
      aria-label="Datenblatt"
      className={"data-sheet" + (expanded ? " sheet-expanded" : "")}
    >
      <div className="sheet-top">
        <Grip expanded={expanded} setExpanded={setExpanded} panel={panel} />
        {returnToDetails && !page && (
          <button className="sheet-return" onClick={returnToDetails}>
            <ArrowLeft size={16} /> Zurück
          </button>
        )}
        <button className="sheet-close" aria-label="Schließen" onClick={close}>
          <X size={20} />
        </button>
      </div>
      <div className="sheet-content" id="sheet-content" ref={contents}>
        <div hidden={!!page}>
          <div className="sheet-identity">
            <Icon size={28} style={{ color }} aria-hidden="true" />
            <div>
              <h2 tabIndex={-1} ref={heading}>
                {view.title}
              </h2>
              {view.fullName && <p>{view.fullName}</p>}
              <p>{[view.kind, view.seat].filter(Boolean).join(" · ")}</p>
            </div>
          </div>
          {view.purpose && <p>{view.purpose}</p>}
          {hideEmpty ? (
            <p>
              Für „{sightNames[sight]}“ sind keine Eigentümer oder Beteiligungen
              erfasst.
            </p>
          ) : null}
          {(["owners", "members", "holdings"] as const).map((list) => {
            const rows = view[list];
            const gap = list === "members" ? undefined : view.gaps[list];
            if (list === "members" && !rows.length) return null;
            if (hideEmpty && !gap) return null;
            const preview = (
              <>
                <ListRows
                  rows={rows.slice(0, 5)}
                  sight={sight}
                  select={select}
                />
                {rows.length > 5 && (
                  <button
                    className="sheet-link"
                    onClick={(event) => open({ list }, event.currentTarget)}
                  >
                    Alle {labels[list]} anzeigen <ChevronRight size={16} />
                  </button>
                )}
              </>
            );
            return (
              <section key={list} aria-label={labels[list]}>
                <h3>{labels[list]}</h3>
                {list === "owners" ? (
                  <OwnerChart
                    key={sight}
                    model={view.ownerRing}
                    owners={view.owners}
                    viewport={contents}
                    expanded={expanded}
                    openList={(opener) => open({ list }, opener)}
                    openRelationship={(entry) =>
                      openRelationship(entry, sight, select)
                    }
                    openProfile={(id) => select({ kind: "profile", id })}
                    fallback={preview}
                  />
                ) : (
                  preview
                )}
                {gap && <p className="sheet-note">{gap}</p>}
                {!rows.length && !gap && (
                  <p className="sheet-note">Keine Angaben erfasst.</p>
                )}
              </section>
            );
          })}
          {sight !== "direct" && view.memberCount > 0 && (
            <p className="sheet-note">
              {view.memberCount} Mitglieder ohne Anteil stehen in „Unmittelbar“.
            </p>
          )}
          <details>
            <summary>Mehr</summary>
            {view.more.length > 0 && (
              <dl>
                {view.more.map(({ label, value }, i) => (
                  <div key={i}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {view.groups.map((group) => (
              <section key={group.name} aria-label={group.name}>
                <h3>{group.name}</h3>
                <ul className="sheet-rows">
                  {group.members.map(({ id, relationship, amount, figure }) => {
                    const name = atlas.profile(id).short;
                    return (
                      <li key={relationship} className="sheet-row">
                        <button onClick={() => select({ kind: "profile", id })}>
                          {name}
                        </button>
                        <button
                          aria-label={`Beziehung zu ${name} · ${figure} · ${amount}`}
                          onClick={() =>
                            openRecordedRelationship(
                              relationship,
                              sight,
                              select,
                            )
                          }
                        >
                          <span>
                            {figure}
                            <small>{amount}</small>
                          </span>
                          <ChevronRight size={16} aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <p>{group.calculation}</p>
                <p>Veröffentlichte Gruppenquote: {group.published}</p>
                {group.contradicted && (
                  <p className="sheet-note">
                    Die veröffentlichte Gruppenquote widerspricht den belegten
                    Einzelanteilen.
                  </p>
                )}
              </section>
            ))}
            {view.additional.length > 0 && (
              <section aria-label="Weitere Beziehungen">
                <h3>Weitere Beziehungen</h3>
                <ul className="sheet-rows">
                  {view.additional.map(
                    ({ relationship, id: other, figure }) => {
                      const name = atlas.profile(other).short;
                      return (
                        <li key={relationship} className="sheet-row">
                          <button
                            onClick={() =>
                              select({ kind: "profile", id: other })
                            }
                          >
                            {name}
                          </button>
                          <button
                            aria-label={"Beziehung zu " + name + " · " + figure}
                            onClick={() =>
                              openRecordedRelationship(
                                relationship,
                                sight,
                                select,
                              )
                            }
                          >
                            {figure} <ChevronRight size={16} />
                          </button>
                        </li>
                      );
                    },
                  )}
                </ul>
              </section>
            )}
            <button className="sheet-link" onClick={close}>
              <MapPin size={16} /> Auf Karte zeigen
            </button>
          </details>
          <details>
            <summary>
              Nachweise{" "}
              <span>
                {view.sourceCount}{" "}
                {view.sourceCount === 1 ? "Quelle" : "Quellen"} · Stand{" "}
                {date(view.asOf)}
              </span>
            </summary>
            {view.sources.map(({ label, items, conflict }, group) => (
              <section key={group} aria-label={label}>
                <h3>{label}</h3>
                {conflict && <EvidenceConflict conflict={conflict} />}
                <ul className="sheet-rows">
                  {items.map(({ source, location }, item) => (
                    <li key={item} className="sheet-citation">
                      <button
                        className="sheet-link"
                        onClick={(event) =>
                          open({ group, item }, event.currentTarget)
                        }
                      >
                        <span>
                          {sourceById.get(source)!.title}
                          <small>{location}</small>
                        </span>
                        <ChevronRight size={16} />
                      </button>
                      <EvidenceLink
                        source={sourceById.get(source)!}
                        referral={{ location }}
                        iconOnly
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </details>
        </div>
        {page && (
          <>
            <button
              className="sheet-link"
              ref={backButton}
              onClick={() => setPage(undefined)}
            >
              <ArrowLeft size={16} /> Zurück
            </button>
            {"list" in page ? (
              <section aria-label={labels[page.list]}>
                <h2>{labels[page.list]}</h2>
                <ListRows
                  rows={view[page.list]}
                  sight={sight}
                  select={select}
                />
              </section>
            ) : (
              <section className="sheet-proof">
                <h2>{view.sources[page.group].label}</h2>
                <EvidenceReference
                  source={sourceById.get(
                    view.sources[page.group].items[page.item].source,
                  )!}
                  referral={view.sources[page.group].items[page.item]}
                  asOf={view.asOf}
                  inlineMetadata
                />
              </section>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
