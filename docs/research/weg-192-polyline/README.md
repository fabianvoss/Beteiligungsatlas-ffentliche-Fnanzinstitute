# #192 – geführte Linien (Forschung; nicht mergen)

Ein einziges neues, vom geraden Layout unterschiedliches Geometriemodell. Keine Änderung an src/, Daten, Modellen, Tests, Workflows, PR207 oder main. Kein Browser-/Produktionsnachweis. Der zuvor geprüfte unveränderte Vollbestand (ec99cf9f9a9f80bc35bf6a6f8681275d14517560, SHA256 0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe, 2197/3350) liefert exakt dieselben gerichteten Wege und Quoten. Fünf tatsächliche Wege bei Kartenformat 393×545/103 Fuß (Öffnungsfläche 393×422 oberhalb Hinweis und Fuß). Die festen Stationspositionen stammen aus dem dokumentierten deterministischen DAG-Projektionsversuch, auch wenn dessen gerades Layout wegen Kreuzungen zurückgewiesen wurde. Symbole werden nicht verkleinert.

## Schnittstelle und Versuch

Feste Symbolquadrate plus zwei priorisierte Namensboxen werden als Hindernisse behandelt. Eindeutige Rasterports werden an jedem Symbol auf Grundlage realer Richtung und Radius zugeordnet (Hungarian assignment), exakter Anschluss an den Mittelpunkt unterhalb des gezeichneten Symbols. Ein deterministischer Richtungs-A*-Router auf 4px-Raster mit diagonalen Schritten reserviert bisher benutzte Segmente, vermeidet Hindernisse und bestraft Kreuzungen, Richtungswechsel, Nähe und Rückwärtsgänge. Kürzere freie Strecken zuerst. Kein neues Variantenraten. Die Kante bleibt ihre exakte ursprüngliche Beziehungs-ID, Richtung, Stil und Quote; Knicke haben kein Symbol. Eine gemeinsame Pfadschnittstelle (geometry.mjs: pathDistance/pathMeets/segments/length/along) wird vom Visualisierungsmodul, Trefferverhalten, text/figure placement und unabhängiger Intervallmessung benutzt. Alles kommt aus demselben Pfad, nicht aus separat approximierter SVG-Klickfläche. Keine Annahme dass A* bereits kreuzungsfrei ist; exakte Vektorkonflikte separat erhoben. Kamera des Forschungsprototyps erlaubt Pinch-/Griff-ähnliches Zoomen und Schieben vom tatsächlich sichtbaren Treffer, Begrenzung auf Kartenextents. Nicht die echte Picture-/Journey-Kamera; beliebige Datenkoordinaten werden nicht als Treffer ausgegeben.

## Ergebnis (ein Lauf)

| Weg, gewähltes Ende | Stationen/Kanten | Eigener kleinster sichtbarer Linienabschnitt | Fremdchord/Kollinear-Überlappung | Strenge Kreuzung inkl. außerhalb gemeinsamen Symbols / fremde Enden allein (alte strenge Kreuzung fremder Enden) | Weitere Kontakte | Nah-Namen fehlen | Nah-Quoten fehlen |
|---|---:|---:|---:|---:|---:|---:|---:|
| SVB→BGG, SVB | 12/23 | 21 px | 0/0 | 10/9 (9) | 1 | 2 | 0 |
| SVB→BGG, BGG | 12/23 | 20 px | 0/0 | 11/8 (11) | 1 | 2 | 0 |
| Helaba→Private Equity Thüringen | 6/7 | 33 px | 0/0 | 0/0 (0) | 0 | 1 | 0 |
| Mayen-Koblenz→ÖV Online-Dienste | 22/34 | 14 px | 0/0 | 10/10 (9) | 0 | 4 | 0 |
| Helaba→S-MM Geschäftsführung | 13/15 | 14 px | 0/0 | 0/0 (2) | 0 | 0 | 0 |

Alle 5 vollständige Stationenzahl, alle gerichteten Kanten vorhanden, Name gewählte Institution und Ziel sofort, jeder Stationsmittelpunkt sowie jede gezeichnete Quotenbox genau der eigenen ID zugeordnet. Jede Kante hat einen unabhängig treffbaren kontinuierlichen Abschnitt mindestens14px. Alle Quoten-Nah-Treffer wiedergewonnen im Prototyp. Vorwärts SVB hat eine zusätzliche Kreuzung und einen Kontakt zweier Kanten mit gemeinsamem Endsymbol außerhalb des Symbols; rückwärts 3 solche Kreuzungen und einen nichtgemeinsamen Kontakt. Mayen-Koblenz eine zusätzliche strenge Kreuzung. Detail-Liste und verlustbehaftete Nah-Namen in results.json (SVB je BayernLB/Bürgschaftsbank, PE SV Leben, Mayen vier). Nur Helaba→S-MM GF erfüllt diese nominalen Prototypmessungen, auch dort nicht alle früher sichtbaren Namen sofort (11 vs alter nominaler 12), keine Freigabe. Öffnungsbeschriftung bewusst restriktiv, keine Rechtfertigung für allgemeines Ausblenden. Bei Antippen wird konkrete Beziehungs-/Institutions-ID in eigener Information angezeigt; dennoch fehlen einige Namen direkt an den Nah-Symbolen. Der Router läuft im Python-/SciPy-Forschungsmodell 580–1457ms, nicht Browserleistung. Kein weiterer Routing-Versuch.

## Reproduktion / private Ansicht

Die Skripte und Ergebnisdatei sind Forschung; keine gerenderte/hosted Seite im Repository. Aus einem separaten Arbeitsordner zunächst gemäß docs/research/weg-192-dag-projection/README.md die exakt geprüften fixtures.json und solved.json mit unveränderten Checkouts erzeugen. CODE_CHECKOUT auf den Codebaum 510b12ac5a42ecd7d3976953992ec8472b1eb2f6 (oder exakt dessen Tree 85fd5ba8b60febf1c4d38cf5552c89934b0af0b8) samt installierten Abhängigkeiten, STOCK_CHECKOUT auf ec99 setzen. Der folgende Aufruf kann aus diesem Arbeitsordner erfolgen; PROTOTYPE_DIR enthält die Skripte dieses Ordners (Node 24.24, SciPy 1.17, Graphviz aus vorheriger Forschung).

```sh
python "$PROTOTYPE_DIR/select.py"
python "$PROTOTYPE_DIR/route.py" input.json output.json
node "$PROTOTYPE_DIR/verify.mjs"
node "$PROTOTYPE_DIR/baseline.mjs"
node "$PROTOTYPE_DIR/build.mjs"
inkscape Beteiligungsatlas-Linienvergleich.svg --export-filename=Beteiligungsatlas-Linienvergleich.png --export-dpi=144
```

Die private interaktive HTML-Datei (mit lokal eingebettetem Plex-Font) erlaubt Auswahl der fünf Wege, Antippen, Zoom und Schieben. Vergleich links original nominale direkte Linien und reale Produktions-Textmessung im isolierten Frame, rechts routed Forschung; beide vereinfachte Symbole in unveränderter Größe, nicht echte Browser-Aufnahme. Die HTML-/PNG-Dateien wurden privat erstellt. Ein versuchter Browser-Aufruf auf localhost (nicht gehostet) ergab ERR_CONNECTION_REFUSED; native Chrome-Binary auf Arbeitsumgebung fehlt. Die konkreten pruefenden Node-Auswertungen nutzen dieselbe Pfadgeometrie wie die HTML-Oberfläche, keine tatsächlich beobachtete Browserbedienung oder öffentliches Release. Produktrenderer hat weiterhin gerade Open.from/to; ein möglicher späterer Pfadadapter muss tatsächliche paint.ts, touch.ts, texts.ts, frame.ts, Kamera-/Resize/Transition- und Linienhierarchie-Schnittstellen gemeinsam umstellen und die alten strengen Tests um echte Pfad-Identitäts-, Kollisions-, Biege-/Kreuzungs- und Reachability-Tests erweitern. Mehrdeutige Pfadknicke oder Kreuzungen dürfen nicht als zusätzliche Institution erscheinen. Das wäre ein architektonischer Umbau und andere Darstellung, keine kleine Korrektur. Keine Empfehlung zur Integration der vorliegenden Forschung; die priorisierte Auswahl zeigt, dass eigenständige Linienintervalle möglich, aber Kreuzungs- und Nahlabelprobleme noch real sind.
