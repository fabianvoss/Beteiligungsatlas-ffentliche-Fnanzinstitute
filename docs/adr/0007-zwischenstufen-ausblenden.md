# Zwischenstufen ausblenden statt Gesamtanteile auf jeder Ebene

_Teilweise überholt durch [ADR-0009](0009-einfluss-und-vermoegen.md): An die Stelle des Buttons treten die Ansichten „Einfluss“ und „Vermögen“, und Treuhänderanteile zählen dort beim Treugeber. Die Regeln zu Endpunkten, Regionalverbänden und Trägern ohne Anteil gelten für „Vermögen“ weiter. Seit [ADR-0011](0011-wechselseitige-beteiligungen.md) rechnet „Vermögen“ Kreise zu Ende; wechselseitig Beteiligte bleiben als Endpunkte stehen, aber nicht mehr mit „mindestens“ allein wegen des Kreises. Ab der Umsetzung von [ADR-0013](0013-regionalverbaende-durchrechnen.md) enden die Ansichten nicht mehr an Regionalverbänden. Seit dem 29.12.2026 endet die Kette an einem Sparkassenzweckverband nicht, wenn seine festgelegten Anteile das Ganze ergeben, auch bei teilweisem Recherchestand._

Der Schalter „Unmittelbar | Gesamt“ zeigte Holding und Eigentümer nebeneinander und denselben Anteil auf jeder Ebene. Das verwirrte, und die Summe lag über 100 %. An seine Stelle tritt ein Button, der um die gewählte Institution nur die Eigentümer am Ende der Kette und die erreichten Beteiligungen stehen lässt ([#71](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/71)). In der Oberfläche heißt er „Mittelbare Beteiligungen anzeigen“, das Wort Zwischenstufe kommt dort nicht vor.

Der Button erscheint bei jeder mittelbaren Beteiligung, auch wenn niemand ausgeblendet wird. Zuerst hing er an den ausgeblendeten Zwischenstufen. Beim SVN fehlte er dadurch, obwohl der Verband über die öffentlichen Versicherer mittelbar beteiligt ist, und der Name versprach etwas anderes. Ohne mittelbare Beteiligung fehlt er, auch bei der LBBW: Der Anteil des Landes über die Landesbeteiligungen BW steht dort bei diesen.

Die beiden Richtungen folgen verschiedenen Regeln. Nach oben zählt, wem etwas am Ende gehört, deshalb treten dort auch Banken und Versicherer zurück, die nur zwischen zwei anderen stehen. Nach unten interessiert, was jemand hält. Dort sind Banken und Versicherer selbst das Ziel, und nur reine Zwischenstufen verschwinden.

Die Kette endet bei jedem Verband außer den Sparkassenzweckverbänden, sonst stünden hinter der NORD/LB Dutzende Kommunen. Beide haben dieselbe Art `Verband` und oft dieselbe Rechtsform. Name und Beziehungen unterscheiden sie nicht verlässlich: Auch der SZV heißt Zweckverband, und auch der SV Saar ist Träger einer Bank. Der Datenbestand kennzeichnet Sparkassenzweckverbände deshalb mit `type`. Fehlt die Angabe, bleibt ein Verband stehen, und ein Test meldet sie.

Ist ein Regionalverband selbst gewählt, bleiben seine unmittelbaren Halter stehen ([#65](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/65)). Beim SVN sind das die Sparkassen. Ihre Kommunen an ihrer Stelle ergäben Dutzende Kleinstanteile. Umgekehrt führt der Weg von einer Sparkasse oder Kommune durch den SVN hindurch zu dessen Beteiligungen, mit durchgerechnetem Anteil.

Nach unten endet das Bild dort eine Stufe hinter dem Regionalverband: Es erscheinen die Institutionen, an denen er selbst beteiligt ist, Gesellschaften dazwischen zählen nicht als Stufe. Was erst über diese weiter erreicht wird, etwa über die NORD/LB oder die Versicherer, ergab auf dem Handy rund zwanzig Symbole, meist ohne Namen und mit Anteilen unter 1 %. Die Regel betrifft nur das Netz. Profil und Berechnung nennen alle Beteiligungen mit allen Pfaden. Wer auch auf einem Weg ohne den Verband erreicht wird, steht mit seinem ganzen Anteil im Netz. Das Netz um den Verband selbst bleibt vollständig.

Die Kette endet außerdem, wo Halter nur teilweise erfasst oder wechselseitig beteiligt sind. Ihre bekannten Halter daneben zu zeigen, hätte denselben Anteil doppelt gezählt oder eine Lücke verschwiegen.

## Folgen

Sind alle Anteile der Eigentümer bekannt, ergeben sie zusammen 100 %. Hält ein Eigentümer auch über einen anderen Endpunkt, steht im Netz weniger als im Rechenweg, der alle Pfade enthält. Das Netz sagt dann „mindestens“, der Rechenweg nennt den Endpunkt.

Treuhänder sind Endpunkte. Der Anteil steht im Netz nicht mehr zusätzlich beim Treugeber, sondern nur in der Berechnung unter „Über Treuhänder“. Seit die freie Wahl zweier Institutionen entfallen ist ([#84](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/84)), öffnet sich diese nur, wenn der Treugeber auch eigenes Kapital am Ziel hält. Sonst zeigt die Treuhand sich allein als Linie zum Treuhänder.

Versicherer haben eine eigene Institutionsart. Als `Gesellschaft` wären sie mit jeder eigenen Beteiligung als Zwischenstufe verschwunden. Sie folgen denselben Regeln wie Banken: Unter den Beteiligungen bleiben sie stehen, zwischen Eigentümern und Ziel treten sie zurück.

Träger ohne festgelegten Anteil bleiben neben der gewählten Institution stehen. Zu rechnen gibt es bei ihnen nichts, aber ohne sie sähe etwa die Landschaftliche Brandkasse Hannover trägerlos aus. Hinter einer anderen Institution erscheinen sie nicht, dort steht deren Anteil.

_Mit der geprüften Umsetzung von [ADR-0013](0013-regionalverbaende-durchrechnen.md) gelten die dortigen Regeln zum unbekannten Halterrest und zu gesonderten rechtlichen bzw. gemeldeten Gesamtquoten. Diese werden nicht als zusätzliche wirtschaftliche Anteile addiert._
