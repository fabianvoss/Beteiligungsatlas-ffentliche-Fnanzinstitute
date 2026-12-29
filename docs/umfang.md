# Umfang und Aufnahmekriterien

Was der Atlas zeigt und was er weglässt. Was noch fehlt, steht in der [Roadmap](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/1), wie sich die Karte verhält, in [Karte und Profile](karte-und-profile.md), wie gerechnet wird, in den [Entscheidungen](adr/).

## Zweck

Der Atlas beantwortet, wer über welchen Rechtsträger mit wem verbunden ist und wie weit der öffentliche Nachweis dafür trägt. Er hilft fachkundigen Lesern, Verbindungen zu erkunden und Ergebnisse zu belegen. Lücken bleiben als Lücken erkennbar.

## Untersuchungsgruppen

Vollständig erfasst werden, jeweils mit datiertem Abgleich gegen eine benannte Liste:

- Sparkassen, ihre unmittelbaren Träger, Zweckverbände und deren veröffentlichte Mitgliedskommunen
- Landesbanken, Regionalverbände und die Organisationen des DSGV
- öffentliche Versicherer und Landesbausparkassen, auch ohne Verbindung zur Sparkassen-Finanzgruppe
- öffentliche Förderinstitute der 16 Länder und des Bundes, auch ohne Verbindung zur Sparkassen-Finanzgruppe

## Weitere Gesellschaften

Aufgenommen wird, wer mindestens eines erfüllt, auch bei kleinen Anteilen:

1. verbindet mindestens zwei untersuchte Finanzinstitute oder Verbände
2. vermittelt eine mittelbare Beteiligung
3. erfüllt eine zentrale Aufgabe im Verbund
4. ist als Holding, Treuhänderin oder Zweckgesellschaft für die Eigentümerstruktur wichtig
5. wird von einer erfassten Institution unmittelbar oder mittelbar mehrheitlich gehalten und ist selbst Bank, Versicherer, Bausparkasse oder Förderinstitut (Projektinhaber, 23.12.2026)

Zweifelsfälle stehen mit Grund in der Recherchenotiz.

## Nicht erfasst

- operative Beteiligungen, Immobilien-, Leasing- und IT-Töchter ohne Verbundaufgabe
- Stimmrechte, Organrechte und Mehrheiten; keine eigene Recherche dazu
- Geschäftsbeziehungen, Rechtsaufsicht und persönliche Verflechtungen
- einzelne Förderprogramme und ihre Empfänger
- frühere Stände und ein Zeitregler; es gilt ein Stichtag, derzeit der 31.12.2025

## Grundsätze für Daten

- Primärquellen zuerst. Jede Angabe hat Dokument, Fundstelle, Dokumentstand und Abrufdatum. Einzelheiten: [Recherche und Belegprüfung](agents/recherche.md).
- Eine unbekannte Quote ist kein Nullwert. Nichts wird geschätzt oder als Rest errechnet.
- Trägerschaft und Mitgliedschaft begründen für sich keine Kapitalquote. Einzige Ausnahme ist die belegte alleinige Trägerschaft ([ADR-0006](adr/0006-verbandsanteile-in-beteiligungsketten.md)).
- Unselbstständige Einheiten stehen bei ihrem Rechtsträger und sind trotzdem auffindbar.
- Jede Institution kommt einmal vor, mit einer festen Kennung.

## Auslieferung

Eine einzelne HTML-Datei, die ohne Netz funktioniert, und dieselbe Datei auf GitHub Pages. Kein Server, keine Nutzerkonten, keine Datenpflege im Browser ([ADR-0001](adr/0001-statische-browseranwendung.md)).
