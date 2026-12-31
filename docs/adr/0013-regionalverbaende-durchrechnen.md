# Über Regionalverbände hinweg rechnen

_Beschlossen am 29.12.2026, gilt mit der Umsetzung von [#190](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/190). Bis dahin gelten die Regeln aus [ADR-0007](0007-zwischenstufen-ausblenden.md) und [ADR-0009](0009-einfluss-und-vermoegen.md)._

„Einfluss“ und „Vermögen“ endeten beim Regionalverband, weil hinter einer Landesbank sonst Dutzende Sparkassen und Kommunen mit kleinen Anteilen stünden. Karte und Profil konnten das nicht zeigen. Mit den Sternwolken ([#174](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/174)) und einem Ring, der kleine Anteile als „Sonstige“ zusammenfasst, entfällt der Grund. Die Ausnahme war außerdem schwer zu erklären: Von der Nassauischen Sparkasse aus standen 5,64 % an der Helaba, von der Helaba aus fehlte die Sparkasse.

In „Vermögen“ geht der bekannte Teil eines Verbands an dessen Halter, der nicht bekannte bleibt beim Verband. Nur die Ausnahme zu streichen, hätte fast nichts geändert, denn beinahe alle Regionalverbände sind nur teilweise bekannt, und dort endet die Kette ohnehin. In „Einfluss“ gilt die 50-%-Regel ohne Ausnahme.

Verworfen ist, bei einem teilweise bekannten Verband alle Mitglieder mit „offen“ aufzuführen. Beim SVWL wären das 26 Zeilen ohne Aussage.

Dasselbe gilt für kommunale Zweckverbände: Ist dort kein Anteil bekannt, steht in „Vermögen“ der Zweckverband mit seinem ganzen Anteil an der Sparkasse, etwa bei Göttingen 100 %. Die Mitglieder zeigt „Unmittelbar“ beim Zweckverband.

## Abgrenzungen für die Umsetzung

- Bekannte Halter eines Verbandes erhalten ihren belegten wirtschaftlichen Anteil. Der für unbekannte Halter verbleibende Rest ist kein Eigentum des Verbandes an sich selbst und keine zusätzliche Kante. Am Beteiligungsziel steht nur der diesem Rest zugeordnete Betrag; der Rechenweg unterscheidet ihn von der vollen rechtlichen Beteiligung des Verbandes.
- Die wirtschaftliche Berechnung darf rechtliche Gesamtquoten mit zugerechneten Anteilen sowie gemeldete Gruppen-, mittelbare und Treuhandquoten nicht ohne belegte eindeutige Aufteilung auf Mitglieder verteilen oder zusätzlich zu Einzelquoten rechnen. Die ursprüngliche Meldung bleibt mit ihrer Fundstelle gesondert sichtbar; ungeklärte Eigentums-, Stimmrechts- und Treuhandzuordnung bleibt offen.
- Bei Einfluss gelten die Mehrheitsregeln auch über Verbände. Ein belegtes abweichendes Stimmrecht ist von einer ausdrücklich belegten Gruppen-Kapitalquote als Anhaltspunkt für Einfluss zu unterscheiden. Enthaltene Einzelquoten werden nicht erneut addiert; mögliche Überschneidungen werden offengelegt. Bei einer übersprungenen Zwischenstufe bleibt der Beleg sichtbar, ohne eine zusätzliche Quote am Ziel zu erzeugen.
- Bei wechselseitigen Beteiligungen bleiben Netzverteilung, rechtliche Beteiligungsquote und unbekannter Halterrest unterschiedliche Größen. Nur die belegte oder ausdrücklich qualifizierte Quote darf in den jeweils freigegebenen Rechenweg eingehen.

Bis zur geprüften Aktivierung auf dem vollständigen aktuellen Bestand bleiben die bisherigen Berechnungen und Darstellungen unverändert. „Besondere Quoten“ öffnet nach der Aktivierung ein Blatt mit den gesonderten Angaben; ein Rechenweg zeigt gegebenenfalls den Halterrest, die rechtliche Beteiligung und die zugrunde liegenden Belege getrennt.

Die Berechnung setzt den vollständigen Beziehungsbestand voraus. Der frühere Beziehungsartenfilter wird mit [#181](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/181) spätestens vor der Aktivierung entfernt; der neue Institutionsfilter ändert nur die Darstellung, nicht die Berechnung.

Die bisherigen Rechenproben in `docs/research/190-*` verwenden nach #181 am aktuellen Rechenkern keinen Beziehungsfilterparameter mehr. Historische Vergleichsimporte mit alter Signatur und die gespeicherten Ergebnisdateien bleiben unverändert. Die Abnahme verwendet den tatsächlich aktivierten vollständigen Datenstand; alte Proben mit festem Bestands- bzw. Checkout-Nachweis bleiben an diesen gebunden.
