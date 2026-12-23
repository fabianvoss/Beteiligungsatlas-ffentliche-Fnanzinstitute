# Zwischenstufen ausblenden statt Gesamtanteile auf jeder Ebene

Der Schalter „Unmittelbar | Gesamt“ zeigte Holding und Eigentümer nebeneinander und denselben Anteil auf jeder Ebene. Das verwirrte, und die Summe lag über 100 %. An seine Stelle tritt ein Button, der um die gewählte Institution nur die Eigentümer am Ende der Kette und die erreichten Beteiligungen stehen lässt ([#71](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/71)). In der Oberfläche heißt er „Mittelbare Beteiligungen anzeigen“, das Wort Zwischenstufe kommt dort nicht vor.

Die beiden Richtungen folgen verschiedenen Regeln. Nach oben zählt, wem etwas am Ende gehört, deshalb treten dort auch Banken zurück, die nur zwischen zwei anderen stehen. Nach unten interessiert, was jemand hält. Dort sind Banken selbst das Ziel, und nur reine Zwischenstufen verschwinden.

Die Kette endet bei jedem Verband außer den Sparkassenzweckverbänden, sonst stünden hinter der NORD/LB Dutzende Kommunen. Beide haben dieselbe Art `Verband` und oft dieselbe Rechtsform. Name und Beziehungen unterscheiden sie nicht verlässlich: Auch der SZV heißt Zweckverband, und auch der SV Saar ist Träger einer Bank. Der Datenbestand kennzeichnet Sparkassenzweckverbände deshalb mit `type`. Fehlt die Angabe, bleibt ein Verband stehen, und ein Test meldet sie.

Die Kette endet außerdem, wo Halter nur teilweise erfasst oder wechselseitig beteiligt sind. Ihre bekannten Halter daneben zu zeigen, hätte denselben Anteil doppelt gezählt oder eine Lücke verschwiegen.

## Folgen

Sind alle Anteile der Eigentümer bekannt, ergeben sie zusammen 100 %. Hält ein Eigentümer auch über einen anderen Endpunkt, steht im Netz weniger als im Rechenweg, der alle Pfade enthält. Das Netz sagt dann „mindestens“, der Rechenweg nennt den Endpunkt.

Treuhänder sind Endpunkte. Der Anteil steht im Netz nicht mehr zusätzlich beim Treugeber, sondern nur in der Berechnung unter „Über Treuhänder“.

Unter den Gesellschaften unterscheidet der Bestand Holdings nicht von Versicherern. Bisher ist kein Versicherer erfasst. Kommt einer mit eigener Beteiligung hinzu, braucht er eine Kennzeichnung, sonst verschwindet er als Zwischenstufe.
