# #192 – deterministische Schichten/Kanäle, 29.12.2026

**Forschungsstand, abgelehnt für Integration.** Kein Produktivcode, keine Datenänderung, keine geänderte Akzeptanzprüfung. Die Diagnose arbeitet mit nominellen Schriftbreiten, nicht im tatsächlichen Browser.

## Bezug

Kartenstand `93de97df84ae87302e07f8f24135a76650640622` und in einer wegwerfbaren Kopie zugeschalteter Bestand #164 `d7b60a9c422027028acdf49aedc8b172eb6c7a09` (2.197 Institutionen, 3.350 Beziehungen). Die jüngeren Namensumbrüche des Kartenstands erhalten. Der vorherige verworfene Reparaturversuch ist in `dot/karte-192-svb` / `8513d4494bce0e778d22c732d390ff9a8132b007` dokumentiert. Dessen tatsächliche 21 nominalen Fälle mit fremder Linienberührung und erzwungener Öffnungsnähe 0,2 sind in `guard-cases.jsonl` festgehalten. Kein Versuch, den alten Fehler als grüne Prüfung neu zu beschreiben.

## Versuch

Die Topologie bestimmt frühe bzw. späte Schichten allein aus Vorgängern und Nachfolgern; Schriftbreite oder Institutsname bestimmen die Reihenfolge nicht. Überspringende gerade Schritte besetzen an jeder Zwischenschicht einen virtuellen Kanal; eine kleine feste Zahl baryzentrischer Ordnungsdurchläufe sortiert diese Kanäle gemeinsam mit den Stationen. Eine Schicht mit mehreren Stationen erhält einen vertikalen Bereich proportional zu ihrer Besetzung; Stationsreihen werden darin in fester Reihenfolge gestaffelt. Der Mindestabstand in Weg-Richtung beträgt 20 px, der freie sichtbare Linienabstand 26 px. Die tatsächlich gezeichnete Linie bleibt gerade, der virtuelle Kanal wird nie angezeigt. Auf Höhe einer fremden Station wird der x-Bereich der Linie über die ganze Zeichenhöhe plus Radius reserviert. Höchstens vier deterministische Korrekturdurchläufe je Variante prüfen lokale Intervallgrenzen; kein zufälliger Suchschritt. Winkel gemeinsamer Vorgänger/Nachfolger erhalten zusätzlich Raum. Die zwölf Varianten unterscheiden nur früh/spät, Spiegelung und drei feste Staffelungsreihenfolgen, nicht Namen oder bestimmte Instituts-IDs.

Die Öffnung wird bei unverändert 0,44 gegen die alte Öffnung auf die konkreten Namens-/Zahlen-IDs geprüft; beide verwenden den produktiven `placeTexts` mit denselben nominalen Plex-Messungen. Nahaufnahme: gemeinsame Platzvergabe aller Namen/Zahlen bei Maßstab 1, zusätzlich Rechtecke und fremde Linien geprüft. Alte strenge Kreuzungszahl und robuste Kontaktzahl werden getrennt erfasst. Eine Variante mit nur besseren Summen, aber einem verlorenen Namen, Wert oder Zeichen ist nicht akzeptabel.

Eine letzte begrenzte Variante (`board-reserve.ts`) leitet aus den tatsächlich zugeteilten Zeichen-, Namens- und Zahlenrechtecken sowie fremden Linien ab, welche Stelle einen fehlenden Zahlenplatz blockiert. Sie verschiebt nur den betroffenen Endpunkt oder die blockierende Station um höchstens einen Symbolradius quer bzw. eine Schriftzeile längs; keine zufällige Suche. Höchstens 3 × 5 Stationen × 4 Richtungen; tatsächlich 20 Versuche nach strenger Zeichenwache. Eine frühe unzureichende Diagnose verbesserte die Zahlensumme um eins unter Verlust eines Zeichens (11/12) und wurde sofort verworfen. Die strenge Zeichenwache lässt keine solche Variante zu.

## Messung

### SVB → BGG Bayern, sieben Schriftfaktoren

Der Vorversuch mit kompakten statt gestaffelten Schichten hatte bei nomineller Breite 12/12 Zeichen, null Öffnungsgeometriefehler und 13 Kreuzungen, aber nur 9/23 Öffnungszahlen (13 alte Zahlen weggefallen, zwei Nah-Namen und zwei Nah-Geometriefehler). Die Staffelung ist stabiler: bei allen sieben Schriftfaktoren null Öffnungsgeometriefehler, alle zwölf Zeichen, elf strenge und robuste Kreuzungen (vorher 13 roh, 15 inklusive degenerierter Berührungen), dennoch kein vollständig gültiger Weg.

| Schriftfaktor | Verlorene alte Namens-IDs | Verlorene alte Zahlen-IDs | Fehlende Nah-Namen | Nah-Geometriefehler | Zusatz ms |
| ------------- | ------------------------: | ------------------------: | -----------------: | ------------------: | --------: |
| 0,988         |                         1 |                         6 |                  1 |                   1 |       830 |
| 0,994         |                         1 |                         5 |                  1 |                   1 |       311 |
| 0,997         |                         1 |                         5 |                  1 |                   1 |       338 |
| 1,000         |                         1 |                         6 |                  1 |                   1 |       167 |
| 1,003         |                         1 |                         6 |                  1 |                   1 |       260 |
| 1,006         |                         1 |                         6 |                  1 |                   1 |       644 |
| 1,012         |                         1 |                         6 |                  1 |                   1 |       341 |

Nominelles Ergebnis bei 1,000: sechs Öffnungsnamen, vierzehn Öffnungszahlen, aber der bisher sichtbare Name KGG HoGa und sechs bisher sichtbare konkrete Zahlen fehlen (nicht nur eine veränderte Gesamtzahl). Nah fehlt BayernLB als Name und es gibt einen Nah-Geometriefehler. 20 gezielte Zusatzversuche mit strenger Zeichenwache verbessern diesen Stand nicht. Laufzeit des letzten nominellen Versuchs 250 ms Zusatz (ohne Basisanordnung); die schwankenden Node-Zeiten sind keine Browser-Zeitmessungen.

### Alle 21 vorher tatsächlich aktivierten Fälle

- 2/21 ohne Öffnungsgeometriefehler (einer davon trotzdem nur zehn Zeichen).
- 18/21 unter beiden Kreuzungsgrenzen.
- 0/21 erhalten alle bisherigen Namens-IDs, 0/21 erhalten alle bisherigen Zahlen-IDs, 0/21 sind von nah vollständig und geometrisch fehlerfrei.
- 0/21 akzeptiert. Zusatzlaufzeit min/Median/max 136/255/1.242 ms; keine Verbesserung des Ziels „nicht spürbar lange“.

Vollständige Einzelwerte und diagnostische Koordinaten stehen in `widths.jsonl`, `guards.jsonl`, `board.jsonl`; sie sind keine fest eingebauten Zielkoordinaten. Reproduzierbar ausschließlich in der beschriebenen isolierten #164-Kopie:

```sh
node docs/research/weg-192-lanes/probe.ts --widths
node docs/research/weg-192-lanes/probe.ts --guards
node docs/research/weg-192-lanes/board-reserve.ts
```

Der Versuch ersetzt weder echte Canvas-/WebKit-Messung, tatsächliche Trefferprüfung des gesamten produktiven Bilds, Bildvergleich noch bestehende Domänen-/Browserprüfung. Keine Integration und keine Behauptung, eine gültige geradlinige Anordnung sei mathematisch unmöglich.

## Entscheidungsvorbereitung, nicht beschlossen

Das konkrete Ziel bleibt vollständig sichtbar und bedienbar am kleinen Handy. Die bisherigen Versuche zeigen, dass insbesondere die **gleichzeitigen Zahlen** in einem vollständigen, dicht verzweigten Weg und die Erhaltung aller bisher sichtbaren Namen den Raum stark beanspruchen. Das ist ein belastbarer Zielkonflikt, kein Unmöglichkeitsbeweis. Weitere zufällige Varianten versprechen nach den bisherigen Messungen wenig.

Zwei konkret unterscheidbare Optionen für eine spätere Entscheidung:

1. **Dichte Wege als kompakte Gesamtansicht im bisherigen Kartenbild.** Alle Stationen und gerade Verbindungslinien sind beim Öffnen sichtbar und treffbar; gewählte Institution und Ziel tragen ihren Namen. Bei sehr dichten Wegen wird bewusst deutlicher priorisiert, welche weiteren Namen und Werte bereits in dieser Entfernung gezeigt werden. Andere Werte erscheinen beim Heranzoomen oder beim Tippen auf die konkrete Linie, mit einem ehrlichen Hinweis. Vorteil: ganzer Weg auf einem Blick, direkter Anschluss an die Karte, bisherige Linienführung bleibt. Nachteil: einige bislang sofort sichtbare Prozente/Namen wären auf dem Handy erst auf Nachfrage sichtbar. Das wäre eine **neue ausdrückliche Gestaltungsentscheidung** für statische Wege; von nah muss alles vollständig und fehlerfrei sein und die verbleibenden Öffnungsgeometriefehler der 21 Fälle sind vorher zu beheben. Der aktuelle Versuch erfüllt auch diese Variante noch nicht.
2. **Bei sehr dichten Wegen eine lesbare geschichtete Detailansicht ergänzen.** Der Nutzer sieht den Weg als Ganzes in der Karte; wählt er „Weg im Detail“, stehen die aufeinanderfolgenden Gruppen in einer vertikal verschiebbaren Schichtenansicht. Innerhalb der Schicht sind Institutionen, gerichtete Schritte und ihre jeweiligen Prozente eindeutig zu erkennen, bei Bedarf mit Verweisen zu den nächsten/oberen Schichten. Vorteil: lesbare Namen und Zahlen auch für nichtplanare Fächer, kein Kampf um jeden einzelnen Pixel derselben kleinen Fläche. Nachteil: nicht mehr alle Detailangaben und alle Schritte gleichzeitig in einer Handyansicht; zusätzlicher Modus und Bedienungs-/Umsetzungsaufwand. Das ist eine sichtbare Erweiterung der bisherigen Kartenkonzeption und müsste vor Umsetzung ausdrücklich freigegeben werden; keine Änderung an Daten oder Berechnung.

Empfehlung für eine Entscheidung: erst Option 1 als tatsächlichen Kompromiss abwägen, nicht stillschweigend umsetzen. Wenn die vollständige geometrische Öffnung allein auch dort unverhältnismäßig teuer bleibt oder sichtbare Informationen nicht zurücktreten sollen, Option 2 als begrenzten Prototyp prüfen. Keine neue Linienführung oder Detailansicht ohne Zustimmung.
