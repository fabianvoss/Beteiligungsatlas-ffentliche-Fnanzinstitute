# Beteiligungsatlas öffentlicher Finanzinstitute

[Atlas öffnen](https://fabianvoss.github.io/Beteiligungsatlas-ffentliche-Fnanzinstitute/) · [Einzeldatei herunterladen](https://fabianvoss.github.io/Beteiligungsatlas-ffentliche-Fnanzinstitute/index.html)

Der Ausschnitt **NORD/LB und unmittelbare Träger** zeigt die Kapitalstruktur am 31.12.2025. Datenstand ist der 21.12.2026. Die [Satzung vom 20.06.2025, §§ 2 und 3](https://www.nordlb.de/fileadmin/redaktion/Rechtliche_Hinweise/pdf/Satzung.pdf#page=2) enthält die acht Träger und Beträge. Der [Staatsvertrag, § 3](https://www.nordlb.de/fileadmin/redaktion/Rechtliche_Hinweise/pdf/Staatsvertrag.pdf) regelt die Trägerschaft. Die Bank dokumentiert das [Inkrafttreten beider Fassungen](https://www.nordlb.de/rechtliche-hinweise/staatsvertrag-und-satzung). Weitere Ebenen, Stimm- und Organrechte bleiben außerhalb dieses Datenstands.

## Das Netzwerk erkunden

Der Atlas startet in der Gesamtansicht. Ein Klick oder Tipp auf eine Institution zentriert sie und zeigt eine Kurzvorschau. Wähle einen Nachbarn, um weiterzugehen. Die Pfeile zeigen immer vom Träger zur Bank. Eine Linie oder Quote öffnet die Nachweise. „Profil öffnen“ zeigt alle erfassten Angaben zur ausgewählten Institution. Escape schließt die Detailansicht.

Ziehe das Netz zum Verschieben. Zoome mit Mausrad, zwei Fingern oder Plus und Minus. Beim Herauszoomen werden die Symbole zu Lichtpunkten. Nur erfasste Beziehungen verbinden die Institutionen. „Zurück“ stellt den vorigen Fokus samt Ausschnitt wieder her. „Gesamtansicht“ setzt die Navigation zurück und behält die Gruppierung bei. Mit `/` zur Suche wechseln.

## Realtest ohne Entwicklungsumgebung

1. Den Atlas öffnen oder den Link „Einzeldatei herunterladen“ per Rechtsklick als `index.html` sichern. Die gespeicherte Datei bei abgeschaltetem Netz per Doppelklick öffnen. Suche, Rechnungen und Auszüge funktionieren lokal. Zum Aufrufen der Originale ist eine Verbindung nötig.
2. Ohne Suche Land Niedersachsen, NORD/LB und HanBG nacheinander auswählen. Das Profil der HanBG öffnen und schließen. Der Ausschnitt bleibt gleich. „Zurück“ führt zur NORD/LB, „Gesamtansicht“ zeigt wieder alle neun Institutionen ohne Vorauswahl. Nach „Norddeutsche Landesbank“ und anschließend „NORD/LB“ suchen. Jeweils die Eingabetaste drücken oder den Treffer auswählen. In der Kurzvorschau „Profil öffnen“ wählen. Im Profil Rechtsform, drei Sitze, Funktion, Rechtsgrundlagen und Träger prüfen. Mit Escape oder dem Kreuz schließen.
3. In „Einzeln“ die acht Quoten im Netzwerk öffnen. Unter „Kapitalstruktur“ die Zeilen oder Kreissegmente auswählen. Je Beziehung Richtung, Bezugsgröße, Datum und Belegauszüge prüfen. Die Summe muss 3.182.164.975,31 € betragen. FIDES Gamma und Delta halten je rund 11,89 %. Konkrete Weisungsrechte Dritter bleiben offen.
4. „Zusammengefasst“ wählen. „Niedersachsen gesamt“ ersetzt in der Kapitalstruktur die zwei Einzelpositionen. Im Netz bleiben das Land und die HanBG einzeln auswählbar und über die Suche erreichbar. Beim Wechsel zum Netzwerk bleibt die Gruppierung erhalten. Die Summe bleibt gleich. Ein Klick auf „Niedersachsen gesamt“ oder auf „Rechenweg“ in der Kapitalstruktur öffnet die Einzelwerte für das Land (9,12 %) und HanBG (48,99 %). 1.849.164.975,90 € geteilt durch das Stammkapital ergeben rund 58,11 %. Die [Aufschlüsselung, Anmerkungen 1–9](https://www.nordlb.de/die-nordlb/gremien-und-organe) und den [Geschäftsbericht 2025, S. 14](https://www.nordlb.de/fileadmin/redaktion/Investor_Relations/pdf/2025/NORDLB_Konzerngeschaeftsbericht_2025.pdf#page=14) vergleichen.
5. Dasselbe über den öffentlichen Link wiederholen. Sind bei schmalem Fenster auch die kleinsten Anteile über die Tabelle erreichbar, Beträge eindeutig zugeordnet und die Belege lesbar?

## Erzeugen und testen

Node.js 24 und pnpm 11.25.0 verwenden. Im Projektverzeichnis ausführen.

```sh
pnpm install --frozen-lockfile
pnpm build
```

Nur `dist/index.html` wird benötigt. Die Datei enthält auch Schrift, Symbole und Daten. Zum Testen Chromium einmal installieren.

```sh
pnpm exec playwright install chromium
pnpm test
```

`pnpm test` prüft die Typen, führt die Fachtests aus, baut die Datei und prüft sie auf Desktop- und Handybreite bei deaktiviertem Netz. Einzelaufrufe sind `pnpm typecheck`, `pnpm test:domain`, `pnpm build` und `pnpm test:browser`. Mit installiertem Chrome kann der Browserdownload entfallen (`CHROME_CHANNEL=chrome pnpm test`).

Bei einem Push auf `main` veröffentlicht GitHub Actions die geprüfte Datei über GitHub Pages (Quelle „GitHub Actions“). Für den Test der Veröffentlichung in einem frischen Browserkontext folgenden Aufruf verwenden.

```sh
ATLAS_URL=https://fabianvoss.github.io/Beteiligungsatlas-ffentliche-Fnanzinstitute/ pnpm test:browser
```

Der [Browser-Test mit 4.410 synthetischen Institutionen](docs/netztest.md) läuft lokal im Desktop-Projekt. Die Testdaten gelangen nicht in die HTML-Datei.

## Daten aktualisieren

- Die [Referenzdatei](data/nordlb-2025-12-31.json) für den historischen Test behalten. Für einen neuen Stichtag eine datierte Kopie anlegen und den Datenimport in `src/model.ts` auf die neue Datei umstellen. Den Import in `tests/atlas.test.ts` für die historische Rechnung beibehalten. Neue Sollwerte separat gegen die Originale prüfen und die Browsertests aktualisieren.
- `version` bezeichnet das Schema, `asOf` den gemeinsamen Stichtag aller Aussagen und `updated` den Recherchestand. Umfang und offene Fragen in `scope`, `gaps` und `open` pflegen. Kennungen bei Namenswechseln beibehalten. Das Feld `kind` bestimmt Symbol und Farbe im Netz. Je Träger gibt es in diesem Ausschnitt eine Zeile mit Ziel, Trägerschaft und unmittelbarer Kapitalbeteiligung. Die Kombination aus Kennung und Feld identifiziert die Aussage.
- Beträge als ganze Cent in Dezimalzeichenketten erfassen. `group.members` verweist auf die zu ersetzenden Träger. `group.published.value` enthält die veröffentlichte Quote in Basispunkten. Gerechnet wird mit ungerundeten Centbeträgen.
- In `sources` Herausgeber, Original-URL, Dokumentstand, Veröffentlichung, Abruf und bekannte Gültigkeitsgrenzen getrennt erfassen. Unbekannte Datumswerte bleiben `null`. Der Beschlusstag einer Satzung und der Bilanzstichtag ersetzen kein unbekanntes Veröffentlichungsdatum. Je Aussage unter `evidence` die Quellenkennung, genaue Fundstelle und einen kurzen Originalauszug eintragen. Die Einträge in `context` und `breakdown` dienen der Einordnung und ersetzen keinen Einzelbeleg. Bei fehlendem Nachweis das Feld `evidence` leeren (`[]`). Der Wert bleibt dann offen.
- `loadAtlas` in [src/atlas.ts](src/atlas.ts) prüft beim Test, Bau und Öffnen Schema, Verweise, Eindeutigkeit, zeitliche Vereinbarkeit und Kapitalrechnung. Vor der Veröffentlichung `pnpm test` und den Realtest wiederholen.
