# #200 – Mess- und Tempo-Paket (kein Main-Merge)

## Tatsächlicher Vorher-Stand

Produktionsstand #199 c36c1487/tree8e43a2f8bc6ad94ac8eb80eca9e9f5ab9ad51f76, exakter Testnachfolger 2f1fc465/treeefc84693. Unveränderter aktiver #164-Prüfbestand ec99cf9f (2197/3350, 47 Datenblob-Guards + Modell; Graph SHA-256 0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe). Vorherige reine #159/#198-Kombination ec5d58a/tree2b40e522 auf demselben Bestand, gleicher gepinnter nativer Runner, gleiche reale Browser-Testsequenz. Aktueller Stand zuerst, Altstand danach; keine CPU-Drosselung, keine Behauptung realer physischer Mobilhardware. Native Playwright Chromium/WebKit.

Run 52714060544 alle drei Geräte grüner Diagnoselauf (je 10 aktuelle + 4 frühere Tests, unveränderte Standard-30s). Je 22 aktuelle Visualframes SVB, SVWL, SVBW, SGVHT, Helaba in allen tatsächlich umschaltbaren Ansichten und Rotation/Rückkehr; keine abgeschnittenen Aufschriften an der Kopfzeile, keine tatsächlich überlappenden Überschriften/Namen, keine fehlende Raster-Beschriftung. SVWL Mobil/iPhone tatsächlich „15 Städte“, „28 Zweckverbände“, „39 Sparkassen“ bei Öffnen; nach Rotation wieder dieselben; SVBW beide kleinen Zweckverbände tatsächlich mit Namen. Tatsächlicher Stern Ittlingen aus Übersicht ausgewählt und zurück. Keine andere fachliche oder geometrische Änderung.

**Nicht flüssig:** vorher c36 reale mobile lange Aufgaben von 230–500ms, iPhone Spitzen 871ms. Mobil warme SVBW-Auswahl 1930–2029ms (prior1694–1712), Ziehen 1175–1208ms (prior962–986), 5 Heranzoomen 2594–2595ms (prior3964–4096), 5 Zurück 2746–2763ms (prior3865–3961). iPhone 5 Heranzoomen 3395–6072ms, 5 Zurück 4127–4887ms; prior 6849–6984/6856–6887ms. Diese realen Ergebnisse nicht als akzeptable flüssige Bedienung deklarieren. Roh je Gerät `tempo-baseline-*.jsonl`.

## Kausaldiagnose

Nominaler, no-op Canvas CPU-Profiler über das tatsächlich unveränderliche Modell und öffentliche Picture-Griffe (keine nativen Raster-/DOM-Zeitmessungen). `tempo-nominal.mjs`, gleicher Ablauf früher und Kandidat. Exakter c36 Ausgangspunkt (ms, elapsed; Self-Näherungen aus V8-Sampling):

- SVBW first/repeat 2246/2241, davon hit() 1446/1460; off() 117/118.
- 5 reale öffentliche Griffe hinein/zurück 5569/5555, hit() 3889/4035, off()755/648.
- 5 gehaltene Ziehschritte hin/zurück 1071/1166, hit()786/914.
- Max-Nähe St Blasien 1050, hit()397/off()524; Ittlingen322/Esslingen141/Weisweil38.
- SVWL first/repeat612/594, überwiegend surroundingNet/closePairs/pushApart, anderer Engpass; nicht ungeprüft anfassen.
- Neuer Kandidat nominal SVBW first/repeat1247/869, 5 hinein/zurück1588/1318, Ziehen320/295, St Blasien158, Ittlingen103/Esslingen42/Weisweil17. Unbeeinflusster SVWL582/566, cold sky 4839 vorher3816 (unabhängiger globaler Aufbau, Rechnerlast). Rohprofil `tempo-candidate-nominal.jsonl`. Keine Verbesserung anderer Bereiche behauptet.

## Exakter kleiner Kandidat

Nur `src/touch.ts`: für dichte aktive Wolken ohne Weg und Punkte innerhalb des Bilds, zwischengespeicherter unveränderlicher Frame pro 32px Zelle. Die alte Referenzfunktion bleibt einschließlich ursprünglicher Priorität, strict inequalities, Reihenfolge, Tie-Break, tatsächlicher Figuren, blasser Linien und Way-Pfad unverändert; sie erhält nur konservativ vorgefilterte Kandidaten. Rechtecke und Punkt-Radius inklusive Zellränder. Für offene Linien kann ein Abstand zur Zellmitte von >14+halber Diagonale (+ Rundungstoleranz) nach Dreiecksungleichung kein Treffer in der ganzen Zelle sein. Abweichende/extreme Koordinaten bleiben in der Liste, außerhalb des Bilds bzw. gewöhnliche Auswahl/Weg unveränderte Referenz. Keine abweichende Fake-Nachbarschaft oder geänderte Geometrie, Schwellen, Zeichen, Zahlen. WeakMap der unveränderlichen Frame-Objekte, kein dauerhafter globaler Speicher.

Typecheck und 91/91 vorherige betroffene Tests grün. Neuer strikter synthetischer Differenztest über 123k+ tatsächliche ganzzahlige/halbe Pixel einschließlich Zellränder und Reihenfolge identisch; gesamte touch-Datei 22/22. Native vollständige Vergleichsprobe und ordinäre Regressionssuite noch erforderlich. Der alte Oracle wurde zusätzlich in den 1539-Nahzieltest eingebunden; alle alten Assertions bestehen weiter, keine Timeouts/Floors geändert.

Keine Abnahme/Integration bis Native-Vergleich (gleicher Runner c36 vs Kandidat), alle 1539 aktuellen nativen IDs und schwachen 48 im eigenen Netz; canonical/visual gate und unabhängige Prüfung. Keine Datenveröffentlichung.

## 31.12.2026 – isolierte Zusammenführung für #199 und #200

`b27d7e7` enthält `c36c1487`, `db90efb` und `0ad5a0e`. Zwischen `db90efb` und `b27d7e7` ist der Produktionscode unverändert. Der Nachweis für 82 dichte Ansichten mit 12.715 gerätespezifischen Verbindungen gehört zu diesem Vorlauf. Für die spätere Fassung wurden gezielt Grenzfälle geprüft. Der Kamerafix `1c1fbbac` war kein Vorfahr. `ae314b0` übernimmt genau diesen Patch ohne die anderen Arbeiten aus #216. Bei gleichem Maßstab bleibt der Zoom erhalten, bei geändertem Maßstab wird zuerst normiert. Wer den Fix bereits übernommen hat, lässt diesen Schritt aus.

`5be72bc` begrenzt die Abstandssuche in `src/touch.ts` auf bereits vergebene Tippstellen, die das Ergebnis beeinflussen können. Mehr als 14 px Abstand ändern weder den Abbruch bei mehr als 13 px noch die auf 12 px begrenzte halbe Breite nach Abzug von 2 px. Ein Stern mit Vorrang schließt eine unbeschriftete Linie am Prüfpunkt schon vor der vollständigen Suche aus. Beides gilt nur für Sternwolken ohne Weg. Der unabhängige Review beider Patches fand keinen Blocker. Kreis, Linienform, Zeichnung und Trefferpriorität blieben unverändert.

### Lokale Abnahme

- Aktiver Bestand unverändert. Build, Typprüfung und 652/652 Domänentests grün, darunter der neue Zellrandfall. 25/25 nominale Vergleiche der serialisierten Ruhebilder identisch. Der Vergleich nutzt keine Browserpixel.
- Für den Browser je eine getrennte Kopie von `ae314b0` und `5be72bc` mit ausschließlich `data/` und `src/model.ts` aus `ec99cf9f`. Alle 47 Datenblobs des Manifests stimmen, Modellblob `83823ed2bf9e38889e9db4712506ecc5573d515e`. 2.197 Institutionen und 3.350 Beziehungen. Keine Übernahme der Prüfdaten in den Branch.
- `focused-return.log` dokumentiert je 6/6 in Chromium Mobil und WebKit iPhone. Die Originalgruppe SVB/SVBW/SVN kehrt nach dem Höhenwechsel exakt wieder. Der Einzeltest wurde anschließend von `svbw-return.spec.ts` nach `tests/cloud-return.full.ts` verschoben und umbenannt. Die fünf Kontrollen je Projekt betreffen Tipp, Bildschirmgröße, Fokus und beide Rückwege. Die separate Rundungsabweichung Aach–Engen wurde hier nicht behoben.
- `focused-before.log` und `focused-after.log` enthalten je 4/4 Fälle. SVB am Rechner und SVWL mobil in allen drei Ansichten ohne angeschnittene oder überlappende Aufschriften. Beim Öffnen liegen die ersten Aufschriften 69,8 bzw. 71,4 CSS-Pixel unter dem Kopf. Zwischen „15 Städte“ und „28 Zweckverbände“ liegen vertikal 28 Pixel. Beide Öffnungsbilder zusätzlich angesehen. Der Tipp auf Ittlingen wählt die Gemeinde, „Zurück“ wieder SVBW. Der DOM-Test `elementFromPoint` meldet am Stern in beiden Läufen `exact:false`. Maßgeblich für den tatsächlichen Tipp ist `drawn.hit` in `network.tsx`, vor dem Rückgriff auf den DOM-Knopf.
- `focused-targeted.log` dokumentiert 8/8 weitere Fälle. In Mobil und iPhone lagen alle 514 Mittelpunkte im Bild und trafen exakt, 513 Einzelstriche waren gezeichnet. Weisweil und Ittlingen wurden in der Nähe über die Kartenkamera geprüft, der tatsächliche Tipp öffnete jeweils die richtige Beziehung. Die beiden kleinen Zweckverbände trugen Namen. Am Rechner bestanden die beiden VBG-Fälle zum Wechsel der Ansicht sowie zur Erhaltung des Ausschnitts nach Verschieben und Zoomen.

### SVBW auf dem Handy

Playwright 1.66.1, Chromium, 393 × 663, echte Touch-Eingaben auf der gebauten `dist/index.html`. Je ein Lauf mit einem Worker, Zeit bis zur Ruhe in ms einschließlich Bedienung und Übergang. Der Vorlauf überschnitt sich teilweise mit den Domänentests. Die Messung belegt keinen isolierten Geschwindigkeitsgewinn auf Hardware.

| Vorgang                           |     ae314b0 |     5be72bc |
| --------------------------------- | ----------: | ----------: |
| Erste Auswahl aus der Gesamtkarte |        1851 |        1952 |
| Auswahl nach SVWL, zweimal        | 1792 / 1711 | 1422 / 1426 |
| 75 px schieben und zurück         |   679 / 674 |   594 / 584 |
| Fünf Schritte heran               |        1929 |        1690 |
| Fünf Schritte zurück              |        1858 |        1678 |
| Ittlingen antippen und zurück     | 1243 / 1691 | 1264 / 1373 |

Die größte Bildpause bei der ersten Auswahl beträgt 1450 ms, beim Schieben 67 ms und beim Zurückzoomen 100 ms. Die flüssige Bedienung bleibt offen. Für die weitere Arbeit zuerst den langen ersten Aufbau getrennt vom Suchen der Tippstellen messen. Auf einem physischen Telefon wurde nicht gemessen.

### Nachstellen

In der isolierten Prüfkopie die Konfigurationen und Tests dieses Nachweisstands verwenden. `stock.ts` prüft den Graphen. Nach `node build.ts` jeweils aus der Projektwurzel ausführen.

```sh
d=docs/research/sternwolken-200
pnpm exec playwright test -c "$d/focused.config.ts" --reporter=list > /tmp/tempo.log
node "$d/focused-proof.mjs" /tmp/tempo.log
WEBKIT=1 pnpm exec playwright test -c "$d/targeted.config.ts" --reporter=list
```

Der zweite Satz enthält die beiden separat protokollierten Rückkehrfälle. Der übrige Lauf steht in `focused-targeted.log`. Die 12.715 früheren Nachweise wurden nicht neu ausgeführt. Die Freigabe mit #159, der Kartenvergleich in CI und die Abnahme auf dem endgültigen Datenstand bleiben offen.

## 31.12.2026 – erster Aufbau von SVBW (#200)

Beim Aufbau der Umgebung vergleicht die Karte benachbarte Punkte, um Platz zu schaffen. Bei SVBW stehen die Auswahl und ihre 513 Nachbarn bereits fest. Zwei feststehende Punkte können einander nicht verschieben. Bisher wurde das erst beim Besuch des Paares geprüft.

`702ca672` führt für große Auswahlen neben der bisherigen Liste pro Zelle eine zweite nur mit beweglichen Vorgängern. Nur ein feststehender Punkt verwendet die zweite Liste. Der Aufwand lohnt sich vor allem bei vielen festen Nachbarn. Ist die Zahl der festen Punkte im Quadrat höchstens so groß wie die Zahl aller Punkte, bleibt es bei der bisherigen Liste. Die Änderung wirkt auch bei anderen großen Auswahlen. Der Differenztest in `tests/spread.test.ts` vergleicht bei laufenden Verschiebungen Reihenfolge und Endkoordinaten mit dem bisherigen Verfahren. Unabhängiges Review ohne blockierende Befunde.

### Erste Auswahl aus der Suche

Chromium Mobil 393 × 663, Prüfbestand `ec99cf9f`, jeweils frischer Browser. Nach dem ersten ruhigen Bild der Gesamtkarte SVBW in die Suche eingeben und mit Enter öffnen. Je zwei Läufe pro Stand in umgekehrter Reihenfolge. Summen in ms, die Umgebung ist im Netzaufbau enthalten. Die Spalte Szene umfasst die Tippstellensuche und das Erstellen der zugänglichen Elemente im Szenenmodell. Gesamtzeit einschließlich Eingabe und Warten auf Ruhe.

| Stand            | Gesamtkarte bei Größenwechsel | Netzaufbau | davon Umgebung | Bildaufbau | Zeichnen | Szene | Gesamtzeit |
| ---------------- | ----------------------------: | ---------: | -------------: | ---------: | -------: | ----: | ---------: |
| vorher 184dd477  |                         999,6 |      700,2 |          614,3 |      138,9 |     68,7 |  18,8 |     2231,2 |
| nachher 702ca672 |                         617,3 |      436,7 |          359,6 |      134,5 |     40,7 |  16,6 |     1533,4 |
| nachher 702ca672 |                         671,9 |      442,7 |          370,1 |      124,3 |     41,1 |  17,9 |     1617,9 |
| vorher 184dd477  |                         667,1 |      595,3 |          513,0 |      135,4 |     39,7 |  17,7 |     1733,0 |

Die Umgebung brauchte in beiden Vergleichen weniger Zeit. Im zweiten Paar war der Aufwand für die Gesamtkarte ähnlich, die Umgebung benötigte 143 ms weniger. Die Schwankung der Gesamtkarte im ersten Paar erlaubt keine entsprechende Aussage über den gesamten Zeitgewinn. Der SHA-256-Wert der serialisierten Szene ist in allen vier Läufen gleich. Er umfasst die Positionen und Tippflächen, keine Browserpixel.

Getrennte Kontrolle der gebauten `dist/index.html` ohne Zeitgeber im Kartencode mit dem vorhandenen Test „Benchmark: reale Finger oder Maus schieben, heran und zurück 0“. Erste Auswahl 1530 ms, längste Bildpause 1083 ms. Alle 514 Mittelpunkte im Bild. Verschieben um 75 px, Rückkehr und fünf Zoomschritte in beide Richtungen bestanden. Der flüssige Erstaufbau bleibt offen. Die größte verbleibende Einzelzeit liegt in `Skies.for` beim geänderten Kartenausschnitt. Die Kamera verwendet den genauen Maßstab. Zeitpunkt und Wiederverwendung dieser Berechnung erst mit #159 gemeinsam beurteilen.

`initial.jsonl` enthält die vier Läufe in Tabellenreihenfolge, `initial-prod.log` die Kontrolle der Auslieferungsdatei. Zur Auswertung `node docs/research/sternwolken-200/initial-check.mjs` ausführen. Für eine Einzelmessung nach `node build.ts` in der isolierten Prüfkopie `node docs/research/sternwolken-200/initial.mjs` starten. Das Skript ergänzt im separaten Browser-Bundle Zeitgeber an den Aufrufen der Kartenfunktionen. Keine neuen Vollprüfungen der 12.715 Verbindungen und keine Messung auf physischer Telefonhardware.

Aktiver Bestand auf `702ca672` unverändert. Build, Typprüfung, Format der geänderten Dateien und 653/653 Domänentests bestanden.
