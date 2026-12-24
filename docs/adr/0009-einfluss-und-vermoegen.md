# Einfluss und Vermögen als zwei Ansichten

„Mittelbare Beteiligungen“ mischte zwei Fragen: Wer kann über die Anteile verfügen, und wem ist welcher Teil wirtschaftlich zuzurechnen? Treuhand und Mitgliedschaft passten in die eine Rechnung nicht hinein. Zwei Ansichten neben der unmittelbaren beantworten sie getrennt, ein Knopf schaltet der Reihe nach durch ([#94](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/94)). Damit ersetzt dieser Entscheid in [ADR-0006](0006-verbandsanteile-in-beteiligungsketten.md) die Absage an eine Zurechnung nach Beherrschung und in [ADR-0007](0007-zwischenstufen-ausblenden.md) den Button „Mittelbare Beteiligungen anzeigen“.

## Einfluss

Wer mehr als 50 % an einer Gesellschaft hat, dem zählen deren Anteile voll, zusammen mit den eigenen. Genau 50 % sind keine Mehrheit. Ohne Mehrheit bleibt die Gesellschaft selbst stehen. Das ist eine Rechenregel und kein Beleg für Stimm- oder Organrechte, die der Bestand nicht erhebt. Die drei Stufen „bestimmt“, „kann blockieren“ und „redet mit“ sind verworfen, weil sie genau solche Belege gebraucht hätten.

Festgelegte Anteile an Sparkassenzweckverbänden zählen wie Kapitalquoten, der Rechenweg nennt sie als Anteil am Verband und sagt, dass die Stimmen davon abweichen können. Ist eine Stimmverteilung belegt, nach der die Anteilsmehrheit keine Stimmenmehrheit hat, soll der Verband stehen bleiben. Im Bestand gibt es keinen solchen Fall, deshalb ist dafür nichts gebaut; kommt einer hinzu, braucht er eine Angabe im Datenbestand.

Jeder unmittelbare Anteil an einer Institution zählt genau einmal, auch bei gegenseitiger Beteiligung: Er gehört dem, der den Halter beherrscht und selbst von niemandem beherrscht wird, im Kreis bleibt er beim Halter. Sind alle Anteile bekannt, ergeben sie deshalb zusammen 100 %. Die Regeln zu Regionalverbänden aus ADR-0007 gelten weiter.

## Vermögen

Die bisherige Rechnung durch Multiplikation mit den Endpunkten aus ADR-0007, neu mit einem Unterschied: Was ein Treuhänder hält, zählt beim Treugeber. Die Ansicht nennt, dass die Zahl ein rechnerischer Anteil ist und kein Anspruch auf Auszahlung.

## Treuhand

Bei „Einfluss“ zählt der Anteil beim Treugeber mit dem Vermerk „über …“. Steht der Treugeber als Sammelknoten für mehrere, von denen keiner die Mehrheit hat (`collective`), bleibt der Anteil beim Treuhänder.

## Weg

Ein Tipp auf Linie, Wert oder Institution am Ende zeigt statt des Netzes die Ketten von oben nach unten mit allen Zwischenstufen. Das Netz bleibt darunter bestehen, damit der Pfeil zurück zum selben Ausschnitt führt. Der Rechenweg öffnet sich als eigenes Blatt. Die Kette endet bei der letzten Institution mit belegtem Anteil; auf Träger dahinter weist nichts eigens hin.

## Folgen

Beide Ansichten rechnen in `src/views.ts` auf den Regeln aus `src/shares.ts`. Fehlt in der Kette ein belegter Anteil, heißt es „mindestens“; ist gar keiner belegt, „offen“. Träger ohne Anteil bleiben mit „offen“ stehen, reine Mitgliedschaften und Komplementärstellungen ohne Anteil erscheinen nicht. Der Knopf steht nur, wo sich eine der beiden Ansichten in Institutionen oder Werten von der unmittelbaren unterscheidet; das gilt auch, wo nur eine Treuhand beim Treugeber erscheint.
