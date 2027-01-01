import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Check, ListFilter, X } from "lucide-react";
import { groupNames, type Group } from "./highlight.ts";
import { categories } from "./symbols.ts";

const groups = Object.keys(groupNames) as Group[];
const number = new Intl.NumberFormat("de-DE");

/** Disclosure, legend and controls for the same choice. */
export function InstitutionFilter({
  totals,
  selected,
  paused,
  onChange,
}: {
  totals: Readonly<Record<Group, number>>;
  selected: ReadonlySet<Group>;
  paused: boolean;
  onChange: (selected: ReadonlySet<Group>) => void;
}) {
  const panelId = useId();
  const opener = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  const wasExpanded = useRef(false);
  useLayoutEffect(() => {
    if (expanded) first.current?.focus({ preventScroll: true });
    else if (wasExpanded.current)
      opener.current?.focus({ preventScroll: true });
    wasExpanded.current = expanded;
  }, [expanded]);

  useEffect(() => {
    if (!expanded) return;
    function close(event: KeyboardEvent) {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !(event.target instanceof HTMLInputElement) &&
        !document.querySelector("dialog[open]")
      ) {
        event.preventDefault();
        setExpanded(false);
      }
    }
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [expanded]);

  const chosen = groups.filter((group) => selected.has(group));
  const names = chosen.map((group) => groupNames[group]).join(", ");
  const active = selected.size > 0;
  const suspended = paused && active;
  const summary = active
    ? `Filter: ${names}${suspended ? " (ruht)" : ""}`
    : "Filter";
  const caption = chosen.length > 2 ? `${chosen.length} Arten` : names;

  function toggle(group: Group) {
    const next = new Set(selected);
    if (!next.delete(group)) next.add(group);
    onChange(next);
  }
  function clear() {
    onChange(new Set());
    (expanded ? first : opener).current?.focus({ preventScroll: true });
  }

  return (
    <>
      <div
        className="institution-filter-button"
        hidden={expanded}
        data-active={active}
      >
        <button
          ref={opener}
          aria-expanded={expanded}
          aria-controls={panelId}
          aria-label={summary}
          title={summary}
          onClick={() => setExpanded(true)}
        >
          <ListFilter size={18} aria-hidden="true" />
          <span>
            {caption || "Filter"}
            {suspended && " (ruht)"}
          </span>
        </button>
        {active && (
          <button
            type="button"
            aria-label="Alles aufheben"
            title="Alles aufheben"
            onClick={clear}
          >
            <X size={17} aria-hidden="true" />
          </button>
        )}
      </div>
      <section
        id={panelId}
        className="institution-filter-panel"
        aria-label="Institutionen filtern"
        hidden={!expanded}
      >
        <div className="institution-filter-heading">
          <span>{suspended ? "Filter ruht" : "Filter"}</span>
          {active && (
            <button type="button" onClick={clear}>
              Alles aufheben
            </button>
          )}
          <button
            type="button"
            aria-label="Filter schließen"
            title="Filter schließen"
            onClick={() => setExpanded(false)}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="institution-filter-groups">
          {groups.map((group, i) => {
            const { Icon, color } = categories[group];
            const total = number.format(totals[group]);
            return (
              <button
                key={group}
                ref={i === 0 ? first : undefined}
                aria-pressed={selected.has(group)}
                aria-label={`${groupNames[group]}, ${total}`}
                onClick={() => toggle(group)}
              >
                <span
                  className="institution-filter-symbol"
                  style={{ color }}
                  aria-hidden="true"
                >
                  <Icon size={17} />
                  {selected.has(group) && (
                    <Check size={14} className="institution-filter-check" />
                  )}
                </span>
                <span>{groupNames[group]}</span>
                <small>{total}</small>
              </button>
            );
          })}
        </div>
      </section>
      <span className="institution-filter-status" role="status">
        {active ? summary : "Kein Filter gewählt"}
      </span>
    </>
  );
}
