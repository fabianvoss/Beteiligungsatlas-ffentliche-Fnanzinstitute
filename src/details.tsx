import {
  ConnectionPreview,
  ConnectionSources,
  ConnectionEvidence,
} from "./connection-preview.tsx";
import { ClassEvidence } from "./class-evidence.tsx";
import { AssociationContext } from "./association-presentation.tsx";
import { useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import type { Connection } from "./atlas.ts";
import { categories } from "./symbols.ts";
import {
  associationFigure,
  associationLabel,
  associationNote,
  atlas,
  combinedQuote,
  soleHolderText,
  date,
  euro,
  percent,
} from "./model.ts";
import { Help, HelpRules } from "./help.tsx";
import { Proof } from "./evidence.tsx";
import { ShareCalculation } from "./share-view.tsx";
import { Name, type Select, type Selection } from "./links.tsx";
import { WayCalculation } from "./way.tsx";

const category = (id: string) => categories[atlas.profile(id).kind];

function Relationship({ row: r, select }: { row: Connection; select: Select }) {
  const target = atlas.profile(r.target);
  return (
    <>
      <h2>
        <Name id={r.source} select={select} />
        <ArrowRight size={20} />
        <Name id={r.target} select={select} />
      </h2>
      <p>{r.kind ?? "Beziehung noch offen"}</p>
      {(r.capital || r.quote || r.capitalParticipation) && (
        <div
          className="balance"
          style={{ "--tint": category(r.source).color } as React.CSSProperties}
        >
          Kapitalquote<strong>{percent(r.bp)}</strong>
          {r.bp !== null && (
            <div className="bar">
              <div style={{ width: r.bp / 100 + "%" }} />
            </div>
          )}
          <b>{euro(r.cents)}</b> von {euro(target.structure.base)}{" "}
          {target.structure.basisLabel}
          {r.bp !== null && r.quote?.value != null && r.cents === null && (
            <p>Veröffentlichte Kapitalquote · Betrag offen</p>
          )}
        </div>
      )}
      <ClassEvidence row={r} />
      {r.associationShare && (
        <>
          <div
            className="balance"
            style={
              { "--tint": category(r.source).color } as React.CSSProperties
            }
          >
            {associationLabel(r.target)}
            <strong>{associationFigure(r)}</strong>
            {r.associationBp !== null && (
              <div className="bar">
                <div style={{ width: r.associationBp / 100 + "%" }} />
              </div>
            )}
            <p>Keine Kapitalquote. {associationNote(r.target)}</p>
          </div>
          {r.noVotingMajority?.value && (
            <>
              <p>
                Der Mehrheitsanteil begründet keine Stimmenmehrheit. Im Netz
                „Einfluss“ bleibt der Zweckverband stehen.
              </p>
              <Proof
                items={r.noVotingMajority.evidence}
                label="Nachweis zur fehlenden Stimmenmehrheit"
              />
            </>
          )}
          <Proof
            items={r.associationShare.evidence}
            conflict={r.associationShare.conflict}
            label={"Nachweise zum " + associationLabel(r.target)}
          />
        </>
      )}
      {r.roles.map((role, i) => (
        <section key={i}>
          <h3>{role.value ?? "Institutionelle Beziehung offen"}</h3>
          {role.value === "Trägerschaft" && r.soleHolder && (
            <p>{soleHolderText(r)}</p>
          )}
          {role.value === "Organisatorische Zuordnung" && (
            <p>
              {atlas.profile(r.source).kind === "Unselbstständige Einheit"
                ? "Eine unselbstständige Einheit kann Teil einer anderen sein."
                : "Eine unselbstständige Einheit gehört zu einem Rechtsträger."}{" "}
              Die organisatorische Zuordnung begründet keine Kapitalbeteiligung.
            </p>
          )}
          <Proof
            items={role.evidence}
            conflict={role.conflict}
            label={
              "Nachweise zur " +
              (role.value === "Organisatorische Zuordnung"
                ? "organisatorischen Zuordnung"
                : (role.value ?? "Beziehungsart"))
            }
          />
        </section>
      ))}
      {(r.capital || r.quote || r.capitalParticipation) && (
        <>
          <h3>
            Kapitalbeteiligung
            {!r.kinds.includes("Kapitalbeteiligung") && " offen"}
          </h3>
          <Proof
            items={
              r.capitalParticipation?.evidence ??
              r.capital?.evidence ??
              r.quote?.evidence ??
              []
            }
            conflict={
              r.capitalParticipation?.conflict ??
              r.capital?.conflict ??
              (!r.capital ? r.quote?.conflict : undefined)
            }
            label="Nachweise zur Kapitalbeteiligung"
          />
          {(r.capital || r.capitalParticipation) && r.quote && (
            <Proof
              items={r.quote.evidence}
              conflict={r.quote.conflict}
              label="Nachweise zur veröffentlichten Kapitalquote"
            />
          )}
          {r.capitalParticipation && r.capital && (
            <Proof
              items={r.capital.evidence}
              conflict={r.capital.conflict}
              label="Nachweise zum Kapitalbetrag"
            />
          )}
          {target.capitalBasis && (
            <Proof
              items={target.capitalBasis.evidence}
              conflict={target.capitalBasis.conflict}
              label="Nachweise zur Bezugsgröße"
            />
          )}
          {target.capital && (
            <Proof
              items={target.capital.evidence}
              conflict={target.capital.conflict}
              label={"Nachweise zum " + target.structure.basisLabel}
            />
          )}
        </>
      )}
      {r.combined && (
        <>
          <h3>Umfang der Quote</h3>
          <p>{combinedQuote(r)}</p>
          {r.combined.evidence.length > 0 && (
            <Proof
              items={r.combined.evidence}
              conflict={r.combined.conflict}
              label="Nachweise zum Umfang der Quote"
            />
          )}
        </>
      )}
      {r.note && (
        <>
          <h3>Einordnung</h3>
          <p>{r.note.value ?? "offen"}</p>
          <Proof
            items={r.note.evidence}
            conflict={r.note.conflict}
            label="Nachweise zur Einordnung"
          />
        </>
      )}
      {!!r.context.length && (
        <Proof items={r.context} label="Weitere Nachweise" />
      )}
      {r.open && (
        <>
          <h3>Offene Punkte</h3>
          <p>{r.open}</p>
        </>
      )}
    </>
  );
}

export function Panel({
  initial,
  close,
  openProfile,
  suspended,
}: {
  initial: Exclude<Selection, { kind: "profile" }>;
  close: () => void;
  openProfile: (id: string) => void;
  suspended: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const profileOpener = useRef<{ button: HTMLElement | null; scroll: number }>(
    null,
  );
  const [stack, setStack] = useState<
    {
      selection: typeof initial;
      scroll: number;
      expanded: boolean[];
      focus?: number;
    }[]
  >([{ selection: initial, scroll: 0, expanded: [] }]);
  const { selection, scroll, expanded, focus } = stack.at(-1)!;
  const select: Select = (next, opener) => {
    if (next.kind === "profile") {
      const active = document.activeElement;
      profileOpener.current = {
        button:
          active instanceof HTMLElement && ref.current!.contains(active)
            ? active
            : null,
        scroll: ref.current!.scrollTop,
      };
      openProfile(next.id);
      return;
    }
    const previous = stack.slice(0, -1);
    const dialog = ref.current!;
    // Each entry renders the same ordered disclosures from the immutable snapshot.
    const expanded = Array.from(
      dialog.querySelectorAll("details"),
      (item) => item.open,
    );
    const controls = Array.from(
      dialog.querySelectorAll("button, a[href], summary"),
    );
    const trigger = opener ?? document.activeElement;
    const focus = trigger ? controls.indexOf(trigger) : -1;
    setStack([
      ...previous,
      { selection, scroll: dialog.scrollTop, expanded, focus },
      { selection: next, scroll: 0, expanded: [] },
    ]);
  };
  useLayoutEffect(() => {
    const dialog = ref.current!;
    if (!suspended) {
      dialog.showModal();
      if (profileOpener.current) {
        dialog.scrollTop = profileOpener.current.scroll;
        profileOpener.current.button?.focus({ preventScroll: true });
        profileOpener.current = null;
      }
    }
    return () => dialog.close();
  }, [suspended]);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.querySelectorAll("details").forEach((item, index) => {
      item.open = expanded[index] ?? false;
    });
    el.scrollTop = scroll;
    const controls = el.querySelectorAll<HTMLElement>(
      "button, a[href], summary",
    );
    (controls[focus ?? -1] ?? el.querySelector("button"))?.focus({
      preventScroll: true,
    });
  }, [stack.length, scroll, expanded, focus]);
  return (
    <dialog
      ref={ref}
      aria-label="Detailansicht"
      className={selection.kind === "help" ? "help-dialog" : undefined}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="panel">
        <div className="panelBar">
          {stack.length > 1 && (
            <button onClick={() => setStack(stack.slice(0, -1))}>
              <ArrowLeft size={16} /> Zurück
            </button>
          )}
          {selection.kind !== "help" && (
            <span>Stichtag {date(atlas.asOf)}</span>
          )}
          <button aria-label="Schließen" onClick={close}>
            <X size={21} />
          </button>
        </div>
        <div key={stack.length}>
          {selection.kind === "help" ? (
            <Help select={select} />
          ) : selection.kind === "help-rules" ? (
            <HelpRules />
          ) : selection.kind === "association-context" ? (
            <AssociationContext {...selection} select={select} />
          ) : selection.kind === "connection-sources" ? (
            <ConnectionSources groups={selection.groups} select={select} />
          ) : selection.kind === "evidence" ? (
            <ConnectionEvidence {...selection} />
          ) : !selection.expanded ? (
            <ConnectionPreview selection={selection} select={select} />
          ) : selection.kind === "way" ? (
            <WayCalculation {...selection} select={select} />
          ) : selection.kind === "share" ? (
            <ShareCalculation {...selection} select={select} />
          ) : (
            <Relationship
              row={atlas.relationship(selection.id)}
              select={select}
            />
          )}
        </div>
      </div>
    </dialog>
  );
}
