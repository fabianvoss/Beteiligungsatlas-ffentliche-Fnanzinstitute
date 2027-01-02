import { MoveRight } from "lucide-react";
import { relationshipKinds } from "./atlas.ts";
import type { Select } from "./links.tsx";
import { atlas, date } from "./model.ts";
import { SightIcon } from "./sight-button.tsx";
import { sights, sightNames, sightNotes } from "./sights.ts";
import { categories, relationshipColors } from "./symbols.ts";

const institutions = Object.entries(categories).filter(([kind]) =>
  atlas.graph.institutions.some((item) => item.kind === kind),
);
const relationships = relationshipKinds.filter((kind) =>
  atlas.graph.relationships.some((item) => item.kinds.includes(kind)),
);
const introductions = {
  direct: "Zeigt, wer unmittelbar beteiligt ist.",
  influence: "Mehrheiten geben den Einfluss auf weitere Anteile weiter.",
  assets: "Rechnet Anteile über die Beteiligungskette zusammen.",
};

export function Help({ select }: { select: Select }) {
  return (
    <section className="atlas-help">
      <h2>Hilfe</h2>
      <h3>Zeichen und Farben</h3>
      <ul className="help-key">
        {institutions.map(([kind, { Icon, color, label }]) => (
          <li key={kind}>
            <Icon size={16} color={color} aria-hidden="true" />
            {label}
          </li>
        ))}
      </ul>
      <p>Die Pfeilfarben kennzeichnen die Beziehungsarten.</p>
      <ul className="help-key">
        {relationships.map((kind) => (
          <li key={kind}>
            <MoveRight
              size={16}
              color={relationshipColors[kind]}
              aria-hidden="true"
            />
            {kind}
          </li>
        ))}
      </ul>
      <ul className="help-strokes">
        <li>
          <i aria-hidden="true" /> Durchgezogen · unmittelbar
        </li>
        <li>
          <i aria-hidden="true" /> Gestrichelt · ganz oder teilweise mittelbar
        </li>
        <li>
          <i aria-hidden="true" /> Gepunktet · zum Stichtag nicht belegt
        </li>
      </ul>
      <h3>Bewegen</h3>
      <p>
        Tippen oder suchen wählt eine Institution. Ziehen verschiebt die Karte.
        Mausrad, zwei Finger oder Plus und Minus zoomen.
      </p>
      <h3>Ansichten</h3>
      <ul className="help-sights">
        {sights.map((sight) => (
          <li key={sight}>
            <SightIcon sight={sight} size={16} />
            <span>
              <strong>{sightNames[sight]}.</strong> {introductions[sight]}
            </span>
          </li>
        ))}
      </ul>
      <button
        className="outline"
        onClick={(event) => select({ kind: "help-rules" }, event.currentTarget)}
      >
        So wird gerechnet
      </button>
      <footer>
        <p>
          <strong>Stichtag {date(atlas.asOf)}</strong> ·{" "}
          {atlas.graph.institutions.length} Institutionen ·{" "}
          {atlas.graph.relationships.length} Verbindungen
        </p>
        <p>Noch ist nicht alles erfasst.</p>
        <p>
          Sitzortpunkte aus VG250 (Stand 31.12.2025) ausgewählt und übertragen.
          <br />©{" "}
          <a href="https://www.bkg.bund.de" target="_blank" rel="noreferrer">
            BKG
          </a>{" "}
          2027 ·{" "}
          <a
            href="https://www.govdata.de/dl-de/by-2-0"
            target="_blank"
            rel="noreferrer"
          >
            dl-de/by-2-0
          </a>{" "}
          ·{" "}
          <a
            href="https://sgx.geodatenzentrum.de/web_public/gdz/datenquellen/datenquellen_vg_nuts.pdf"
            target="_blank"
            rel="noreferrer"
          >
            Datenquellen
          </a>
        </p>
      </footer>
    </section>
  );
}

export function HelpRules() {
  return (
    <section>
      <h2>So wird gerechnet</h2>
      <h3>Unmittelbar</h3>
      <p>
        Ein Pfeil führt vom Träger oder Kapitalgeber zur betreffenden
        Institution, vom Mitglied zum Verband, von der Zentralbank zur Sparkasse
        und vom Rechtsträger zu seinen unselbstständigen Einheiten. Bei Treuhand
        führt er vom Treugeber zum Treuhänder. Eine Prozentzahl bezeichnet einen
        Kapitalanteil oder den festgelegten Anteil an einem Verband.
      </p>
      <h3>Einfluss</h3>
      <p>
        {sightNotes.influence} Ohne Mehrheit bleibt die Gesellschaft selbst mit
        ihrem Anteil stehen, genau 50 % sind keine Mehrheit. Jeder Anteil zählt
        einmal. Am Zweckverband zählt der festgelegte Anteil wie eine
        Kapitalquote. Die Stimmen können abweichen. Bei mehreren Kapitalklassen
        zählt ihr jeweiliges Gewicht. Eine nachgewiesene Ausnahme von der
        Stimmenmehrheit bleibt berücksichtigt.
      </p>
      <h3>Vermögen</h3>
      <p>
        Entlang einer Kette werden die Anteile multipliziert. Eine belegte
        alleinige Trägerschaft zählt mit 100 %, wenn am Ziel keine
        Kapitalbeteiligung erfasst ist. Hält eine Institution über eine
        wechselseitige Beteiligung Anteile an sich selbst, verteilen sie sich
        auf die übrigen Eigentümer. {sightNotes.assets}
      </p>
      <h3>Treuhand und offene Angaben</h3>
      <p>
        Belegte Treuhand zählt in Einfluss und Vermögen beim Treugeber. Den
        Treuhänder nennt der Weg. Sind nur Teile belegt, steht beim
        nachgewiesenen Anteil „mindestens“. Ohne belegten Anteil bleibt die
        Quote „offen“. Mitgliedschaften ohne Anteil fließen nicht in die
        Rechnung ein.
      </p>
      <p>
        {atlas.associationEndpoints
          ? "Die Mehrheitsregel für Einfluss gilt auch an Verbänden. In Vermögen wird der belegte Teil über den Verband weitergerechnet. Der Rest für unbekannte Halter bleibt beim Verband. Gemeldete besondere Quoten stehen gesondert."
          : "Hinter einem Regionalverband wird nicht weiter nach oben gerechnet."}{" "}
        Bei Kapitalklassen werden nur belegte Zuordnungen weitergerechnet. Eine
        ungeklärte Zuordnung bleibt offen.
      </p>
      <h3>Rechenweg und Nachweise</h3>
      <p>
        Symbol, Stern und Name wählen die Institution in derselben Ansicht aus.
        Linie und Quote öffnen den Weg einer berechneten Beteiligung. Bei
        offener Trägerschaft öffnen die Linie und „offen“ den Weg. Von dort
        führt „Beziehung“ zu den Belegen. „Rechenweg“ zeigt die Schritte samt
        Bezugsgrößen und Fundstellen. Wortlaut und Fundstellen sind offline
        lesbar. Für das Originaldokument öffnet der Link die Quelle.
      </p>
    </section>
  );
}
