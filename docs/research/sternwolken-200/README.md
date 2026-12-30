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
