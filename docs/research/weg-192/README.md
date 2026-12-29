# #192 – dichter Weg, Versuchsstand 29./30.12.2026

**Forschungszweig, nicht zur Integration.** Der Versuch behebt einen tatsächlichen Fehler mit nominellen Schriftbreiten, ist aber im Vollbestand zu langsam und gegenüber kleinen Schriftbreitenänderungen zu unzuverlässig. Die bestehenden Prüfungen bleiben unverändert. Kein Browser-Erfolgsnachweis.

## Ausgangspunkt und Reproduktion

Gemeinsamer Kartenstand `86f62b1e00745ace26b841e2d9a2318bfbe01068`. Daten ausschließlich in einer wegwerfbaren Kopie des vollständigen recherchierten Bestands PR #164, `d7b60a9c422027028acdf49aedc8b172eb6c7a09`; tatsächliche Zusammensetzung 2.197 Institutionen, 3.350 Beziehungen. Daten und Modellaktivierung sind nicht Teil dieses Zweigs. Beim Übernehmen der Aktivierung aus #164 müssen die jüngeren Namensumbrüche des Kartenstands erhalten bleiben.

- Unveränderte nominale Plex-Breiten, produktives `Picture`, synchroner Bildtakt und öffentliches `hit`, 393 × 538 px, Ergebnis 103 px, Hinweis 20 px, somit 415 px Wegfläche.
- `SVB → BGG Bayern` in Vermögen: 12 Stationen, 23 Schritte, 23 Zahlen (einschließlich „offen“).
- Ursprünglicher Weg bei 0,2: alle 12 Symbole treffen ihren eigenen Mittelpunkt, aber drei Stationen stehen am Rand. Die Linie SVB → BGG Bayern läuft durch KGG Handwerk, SVB → KGG Gartenbau durch BayernLB. Nur SVB, BayernLB Holding AG, KGG HoGa und Bürgschaftsbank Bayern tragen Namen; drei von 23 Zahlen fehlen (Holding → BayernLB, BayernLB → KGG Gartenbau, SVB → KGG Handwerk).
- Die rohe Kreuzungsformel zählt in diesem nominellen Beispiel 13, bei proportionalen Skalierungen der Koordinaten teilweise nur neun. Mit skalierungsabhängigem Vorzeichentoleranzmaß: neun strenge Kreuzungen und sechs degenerierte Berührungen, alle an der erwähnten fremden Linie durch BayernLB. Das ist keine neue Akzeptanzgrenze und kein Grund zum Abschwächen der alten Prüfung. Berührungen müssen als Geometriefehler erkannt werden; eine Alternative darf weder die bestehende rohe Kreuzungszahl noch die robuste Kontaktzahl überschreiten.

Die Testdaten in `tests/way-repair.test.ts` enthalten die exakten Namen/Schritte/Quoten, auch bei noch nicht aufgeschaltetem #164. Mit absichtlich sofortiger Rückgabe des alten Wegs: 1/2 rot („Weg muss wirklich neu angeordnet werden“), danach 2/2 grün. Betroffene aktuelle Domänenprüfungen einschließlich der gesamten bestehenden Wegprüfung, Treffer und Übergänge 22/22 grün. TypeScript, Build, Format und Diff-Prüfung grün. Kein Vollbestands-Browserlauf auf diesem Zweig.

## Versuch

Der neue, eigenständige Platzgeber `src/way-repair.ts` wird nur bei stehendem kleinem Handy-Weg (0,2), höchstens 14 Stationen, mindestens 1,5 Linien je Station, einer gemeinsamen Fächerstruktur (vier oder mehr Stationen mit denselben zwei Vorgängern und demselben Nachfolger), ohne gemeinsam geführte Gegenlinien oder Rückschritt und mit tatsächlich berührter fremder Station aufgerufen. Er normiert die vorhandene Lagenanordnung in die sichtbare Fläche, prüft 3 × 600 deterministische Veränderungsschritte und bevorzugt, sobald die Geometrie stimmt, die Endpunkte noch fehlender Zahlen. Kein Bezug zu Instituts-IDs oder festen Beispielkoordinaten im Produktivcode. Die normale Anordnung bleibt unverändert, wenn der Suchversuch keinen vollständig validierten Ersatz findet.

Die Prüfungen verlangen 0,44 Öffnungsnähe, ≥20 px Vorwärtsfortschritt und ≥26 px freie Linienlänge, keine fremde Linie durch ein Zeichen oder einen Nah-Namen und gleichzeitig freie Räume für sämtliche Nah-Zahlen. Der gemeinsame Platzgeber prüft die Öffnung auf Erhalt aller bereits sichtbaren Namen und Zahlen, eigene Symbol- und Linien-Treffer. Robuste Kontakte und alte rohe Kreuzungsgrenze werden separat begrenzt.

Nominelles Ergebnis im tatsächlichen `Picture` für die obige Eingabe:

- alle zwölf Stationen im Bild, 12/12 eigene Mittelpunkte, 23/23 eigene Schritte und tatsächliche Linientreffer;
- alle vier alten Namen und zusätzlicher Name KGG Gartenbau (fünf); unverändert dieselben zwanzig sichtbaren Zahlen samt Figuren-Treffern;
- keine fremde Linie durch ein eigenes Zeichen, alle Schritte vorwärts mindestens 20 px;
- beim nacheinander ausgeführten Heranzoomen und Verschieben auf die zwölf Stationszentren und 23 Linienmittelpunkte (Vereinigung der sichtbaren Ausschnitte) alle zwölf Namen und alle 23 Figuren samt tatsächlichen Figuren-Treffern, kein falscher eigener Mittelpunkttreffer.

Das genügt nicht für die Akzeptanz. Nominelle Schriftskalierung wie in der bisherigen Wiki-Diagnose ergibt:

| Schriftfaktor | Ersatz gefunden | Basis ms | Zusatz ms |
| ------------- | --------------- | -------: | --------: |
| 0,988         | nein            |      772 |       976 |
| 0,994         | nein            |      677 |     1.019 |
| 0,997         | nein            |      667 |     1.140 |
| 1,000         | ja              |      702 |       672 |
| 1,003         | nein            |      538 |       909 |
| 1,006         | ja              |      528 |       635 |
| 1,012         | nein            |      449 |       738 |

Alle fehlgeschlagenen Versuche geben den alten Weg unverändert zurück. Die unterschiedlichen Schriftfaktoren sind keine Browser-Messungen.

## Gesamter Fächertest am Bestand #164

34.941 Wegvorkommen in beiden berechneten Ansichten gezählt; 152 unterschiedliche Kombinationen aus Fokus + vollständigen Schritten erfüllen die strukturelle Vorbedingung. Alle 152 mit unveränderten Bildschirmvorgaben (Fuß abhängig von den tatsächlichen Zusatzsätzen) durch alte Anordnung und neuen Versuch geprüft. 21 aktivieren die vollständige geometrische Wache. Nur **einer** erhält einen Ersatz (SVB → BGG Bayern), 20 bleiben unverändert (vor allem Wege zu MBG Baden-Württemberg und Bürgschaftsbank). Zusatzaufwand der 21 aktivierten Fälle min/Median/max 638/788/1.239 ms; Basis der 152 43/168/813 ms, gesamte Zeit min/Median/max 43/168/1.693 ms. Letzteres nur nominelle Node-Zeit, keine iPhone-Zeit. Das ist ein negativer Geschwindigkeitsbefund, nicht akzeptabel als fertige Lösung.

Reproduzieren in der isolierten #164-Kopie (die Dateien dieses Ordners sind Diagnoseprogramme, nicht Teil des Builds):

```sh
node docs/research/weg-192/stock.ts
node docs/research/weg-192/widths.ts
node_modules/.bin/esbuild docs/research/weg-192/picture-opening.ts --bundle --platform=node --format=esm --outfile=/tmp/weg-opening.mjs
node /tmp/weg-opening.mjs
node_modules/.bin/esbuild docs/research/weg-192/picture-near.ts --bundle --platform=node --format=esm --outfile=/tmp/weg-near.mjs
node /tmp/weg-near.mjs
```

Denselben Produktionsbild-Versuch zum Vergleich auf dem Ausgangsstand ausführen. Die Diagnosen ersetzen nicht `tests/all-nets.spec.ts`, WebKit, tatsächliche Canvas-Schriftmessung, unabhängige Prüfung und Bildvergleich.

## Zwei nächste Ansätze

1. **Deterministische Lagen- und Kanalkonstruktion statt reparierendem Zufallspfad.** Für gerichtete Wege Topologie und lange überspringende Schritte zuerst als feste freie Kanäle anordnen; Schichten mit gemeinsamen Vorgängern/Nachfolgern stabil sortieren und freie Bereiche der Kanäle reservieren. Gleichartige Fächer auf mehrere Höhen versetzen und Kandidaten gezielt nur an den tatsächlich blockierten Stellen korrigieren. Den sichtbaren Stationsraum zuerst sichern; danach die schon vorhandenen Namensseiten und die Nahnamen/-zahlen gegen eine kleine Schrifttoleranz prüfen, tatsächliche gemeinsame Platzvergabe als letzte Wache. Vorteil: geringe und nachvollziehbare Kosten, gerade Linien und bisherige Bedienung bleiben, keine empfindliche Suche bei jedem Öffnen. Nachteil: die kombinatorische Anordnung auch für große, nichtplanare Wege muss separat entwickelt und an den bisherigen echten Fehlern und allen 21 Fällen gemessen werden.
2. **Berechnungen vorziehen und nach gemessener Schrift wiederverwenden.** Für wirklich problematische Wege einen geprüften, aus dem Graphen abgeleiteten Lagenplan beim Erstellen des Bestands bzw. nach Laden der Schrift erzeugen, getrennt von der konkreten Positionierung im sichtbaren Fenster. Beim Öffnen nur noch passende Seite/Skalierung wählen und dieselben strengen Geometrie- und Platzprüfungen durchführen. Vorteil: die teuren Schritte fallen nicht beim Öffnen an, auch bei wiederholter Wahl bleibt der Weg gleich. Nachteil: zusätzliche Speicher-/Buildkosten, echte Schrift und wechselnde Fenstergröße passen nicht exakt zur Vorrechnung; ein Plan darf nie als Ersatz für die aktuelle Gültigkeitsprüfung dienen. Ein Start mit Ansatz 1 ist vorzuziehen.

Keine andere sichtbare Linienführung oder neue Datenannahmen ohne Entscheidung. Kein Main-/Integrations-Merge dieses Versuchs.
