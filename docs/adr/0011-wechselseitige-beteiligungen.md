# Wechselseitige Beteiligungen zu Ende rechnen

Die Helaba hält 100 % der Frankfurter Sparkasse, diese 15,54 % am SGVHT und dieser 50 % der Helaba. Damit gehören der Helaba 7,77 % ihrer selbst. Bisher brach „Vermögen“ an einem solchen Kreis ab und zeigte an der Helaba und hinter ihr „mindestens“, obwohl alle Anteile im Kreis belegt sind. Seit dem 28.12.2026 wird der Kreis aufgelöst ([#138](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/138)). Das ersetzt die Festlegung vom 27.12.2026 zu Hessen ([#131](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/131)) und in [ADR-0007](0007-zwischenstufen-ausblenden.md) die offene Summe bei Kreisen. „Unmittelbar“ und „Einfluss“ bleiben, wie sie sind.

## Regel

Der Eigenanteil verteilt sich im Verhältnis der Anteile auf die übrigen Eigentümer. Das ist dasselbe, als folgte man der Kette ohne Ende: Von den 7,77 % gehören dem Land Hessen wieder 30,07 %, und so weiter. Es hat damit 30,07 % ÷ (100 % − 7,77 %) ≈ 32,61 % der Helaba. Gerechnet wird mit exakten Brüchen, gerundet erst das Ergebnis. Die Regel gilt für jeden Kreis, auch für mehrere, die ineinandergreifen, und für alle Institutionen davor, darin und dahinter.

Bei einem Eigentümer, der selbst im Kreis steht, sind zwei Fragen zu unterscheiden:

- **Das Netz** fragt, wem eine Institution gehört. Der Teil, der über einen Eigentümer zu ihr zurückführt, zählt bei ihm nicht mit und verteilt sich auf alle. Der SGVHT steht an der Helaba deshalb mit 45,79 %, obwohl er 50 % hält. Nur so ergeben alle Eigentümer zusammen genau 100 %, wenn kein Anteil fehlt, und nie mehr.
- **Der Rechenweg** und die Liste im Profil fragen, was eine Institution an einer anderen hält. Niemand ist an sich selbst beteiligt, deshalb endet die Kette bei ihr. Der SGVHT hat dort 50 %. Auch im Netz um den SGVHT steht die Helaba als seine Beteiligung mit 50 %.

Für alle Eigentümer außerhalb des Kreises ergeben beide Fragen dieselbe Zahl.

## Untergrenze

Ist im Kreis ein Anteil nicht belegt, nur zugerechnet oder womöglich doppelt gezählt, geht er mit null in den Eigenanteil ein. Der Eigenanteil ist dann eher zu klein, und der Wert der Eigentümer außerhalb bleibt eine gültige Untergrenze: „mindestens“. Kann eine Quote auf dem Weg selbst schon andere Wege desselben Halters enthalten, wächst gar nichts, und die Gesamtsumme bleibt offen. Bei einem Eigentümer im Kreis läge der Wert ohne den fehlenden Anteil eher zu hoch. Dort zählt nur, was sicher anderen gehört, die an der Institution nicht beteiligt sind. Gibt es das nicht, steht „offen“.

Haben die Institutionen eines Kreises außerhalb keinen Eigentümer, gibt es niemanden, auf den sich der Eigenanteil verteilen ließe. Um sie steht „offen“, der Weg nennt den Grund. Was der Kreis an anderen hält, behält seine Zahlen. Im Bestand kommt das nicht vor.

## Folgen

Wechselseitig Beteiligte bleiben Endpunkte wie in ADR-0007. Hinter der Helaba ihre Eigentümer statt ihrer selbst zu zeigen, wäre jetzt rechnerisch möglich, ließe sie aber aus den Netzen ihrer Töchter verschwinden.

Ein veröffentlichter Gruppenwert tritt hinter einem gelösten Kreis wie sonst an die Stelle offener Einzelanteile. An einer Institution im Kreis selbst nicht, denn sein Anteil am Eigenanteil lässt sich nicht aufteilen.

Verworfen ist, auch im Netz die 50 % des SGVHT zu zeigen: Die Eigentümer der Helaba ergäben dann zusammen mehr als 100 %. Verworfen ist ebenso, den Rechenweg auf 45,79 % umzustellen: Die Zahl folgt nicht aus den Beteiligungen des SGVHT, sondern aus der Aufteilung der Helaba. Er nennt sie nur und sagt, warum sie abweicht.

_Mit der geprüften Umsetzung von [ADR-0013](0013-regionalverbaende-durchrechnen.md) werden auch freigegebene Verbands-Zwischenstufen durchgerechnet. Die Trennung von Netzverteilung und rechtlicher Beteiligung bleibt bestehen; unbekannte Halterreste und nicht aufteilbare gemeldete Gesamtquoten werden gesondert ausgewiesen._
