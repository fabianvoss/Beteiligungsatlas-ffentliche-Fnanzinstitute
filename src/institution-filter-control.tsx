import { useEffect, useId, useRef, useState } from "react";
import { Check, SlidersHorizontal, X } from "lucide-react";
import { groupOf, groups, type Group } from "./institution-filter.ts";
import { categories } from "./symbols.ts";
import type { Institution } from "./atlas.ts";

const display = (choice: ReadonlySet<Group>) => {
  const selected = groups.filter((group) => choice.has(group));
  return selected.length > 2
    ? selected.length + " Arten"
    : selected.join(", ") || "Filter";
};

export function InstitutionFilter({
  choice,
  counts,
  change,
  focus,
  way,
  calculated,
  historical,
}: {
  choice: ReadonlySet<Group>;
  counts: Record<Group, number>;
  change: (choice: ReadonlySet<Group>) => void;
  focus?: string;
  way: boolean;
  calculated: boolean;
  historical: boolean;
}) {
  const [open, setOpen] = useState(false);
  const control = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const restore = useRef(false);
  const panel = useId();
  useEffect(() => {
    setOpen(false);
  }, [focus, way]);
  const close = () => {
    restore.current = true;
    setOpen(false);
  };
  useEffect(() => {
    if (open) first.current?.focus({ preventScroll: true });
    else if (restore.current) {
      restore.current = false;
      control.current?.focus({ preventScroll: true });
    }
  }, [open]);
  function toggle(group: Group) {
    const next = new Set(choice);
    if (!next.delete(group)) next.add(group);
    change(next);
  }
  const clear = () => {
    change(new Set());
    if (open) first.current?.focus({ preventScroll: true });
    else control.current?.focus({ preventScroll: true });
  };
  const selected = groups.filter((group) => choice.has(group)).join(", ");
  const label = selected
    ? "Filter: " + selected + (focus ? " (ruht bei Auswahl)" : "")
    : "Filter";
  return (
    <div
      className={
        "institution-filter" +
        (open ? " expanded" : "") +
        (way ? " on-way" : "") +
        (calculated ? " calculated" : "") +
        (historical ? " historical" : "")
      }
    >
      {!open && (
        <div
          className="institution-filter-summary"
          data-selected={choice.size > 0}
        >
          <button
            ref={control}
            aria-expanded={false}
            aria-controls={panel}
            aria-label={label}
            onClick={() => setOpen(true)}
          >
            <SlidersHorizontal size={18} />
            <span>{display(choice)}</span>
          </button>
          {!!choice.size && (
            <button
              aria-label="Alles aufheben"
              title="Alles aufheben"
              onClick={clear}
            >
              <X size={18} />
            </button>
          )}
        </div>
      )}
      {open && (
        <section
          id={panel}
          className="institution-filter-panel"
          aria-label="Institutionsfilter"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              close();
            }
          }}
        >
          <div className="institution-filter-head">
            <h2>Filter</h2>
            <button onClick={clear} disabled={!choice.size}>
              Alles aufheben
            </button>
            <button aria-label="Filter schließen" onClick={close}>
              <X size={19} />
            </button>
          </div>
          <div
            role="group"
            aria-label="Institutionstypen"
            className="institution-filter-groups"
          >
            {groups.map((group, i) => (
              <button
                key={group}
                ref={i === 0 ? first : undefined}
                className="institution-filter-group"
                aria-pressed={choice.has(group)}
                aria-label={
                  group + ", " + counts[group].toLocaleString("de-DE")
                }
                onClick={() => toggle(group)}
              >
                <span className="filter-icons" aria-hidden="true">
                  {(Object.keys(groupOf) as Institution["kind"][])
                    .filter((kind) => groupOf[kind] === group)
                    .map((kind) => {
                      const { Icon, color, label } = categories[kind];
                      return (
                        <span key={kind} title={label} style={{ color }}>
                          <Icon size={15} />
                        </span>
                      );
                    })}
                  {choice.has(group) && (
                    <Check className="filter-chosen" size={13} />
                  )}
                </span>
                <span>{group}</span>
                <small>{counts[group].toLocaleString("de-DE")}</small>
              </button>
            ))}
          </div>
          {focus && choice.size > 0 && (
            <p className="filter-suspended">
              Bei der gewählten Institution ruht der Filter.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
