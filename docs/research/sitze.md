# Sitz und Land

Stand 28.12.2026, Tickets #102, #33 und #124. Daten: `data/sitze-2025-12-31.json`.

- Den Sitz selbst belegt jede Institution in ihrem eigenen Feld `seats`. Diese Datei ordnet nur den genannten Ort seinem Land zu.
- Quelle ist das Gemeindeverzeichnis des Statistischen Bundesamts, Gebietsstand 31.12.2025. Der Auszug je Ort gibt Regionalschlüssel und Gemeindenamen der genannten Zeile wieder. Die ersten beiden Ziffern des Schlüssels sind das Land.
- Gleichnamige Orte sind nach dem Verbandsgebiet der Institution entschieden: Burgdorf (Region Hannover), Eisenach und Mühlhausen (Thüringen), Freiberg (Sachsen), Homburg und Neunkirchen (Saarland), Husum und Mölln (Schleswig-Holstein), Münster (Nordrhein-Westfalen), Schwerin (Mecklenburg-Vorpommern), Erbach, Friedberg, Laubach und Offenbach (Hessen).
- Die Belege nennen „Offenbach“ und „Offenbach am Main“; beide Schreibweisen verweisen auf dieselbe Zeile.
- Harburg ist ein Stadtteil und steht deshalb unter Hamburg. Prag, Luxemburg-Findel und Zürich liegen im Ausland und haben keinen Eintrag.
- `pnpm belege` meldet die Quelle als nicht lesbar, weil sie eine Excel-Datei ist. Die Auszüge sind aus der Datei selbst übernommen.

## Länder und Kommunen (#124)

- Quelle ist der Datensatz GV100AD des Gemeindeverzeichnisses, Gebietsstand 31.12.2025 (`gemeindeverzeichnis-gv100ad-2025`). Er nennt zu Ländern und Kreisen auch den Sitz der Verwaltung. Der Beleg gibt Zeile und Satzart an; der Auszug ist Schlüssel, Name und Sitz. Bei Gemeinden (Satzart 60) ist der Sitz die Gemeinde selbst.
- Die Zuordnung ist auf das Land der Datendatei eingeschränkt. Kreise, Regionen, der Regionalverband Saarbrücken und die Städteregion werden nur unter den Kreissätzen gesucht, Städte und Gemeinden nur unter den Gemeindesätzen.
- Von Hand entschieden sind die Fälle, in denen der Name im Datensatz mehrfach oder anders vorkommt, etwa Burgdorf in der Region Hannover (Schlüssel 032410030003).
- `pnpm belege` meldet den Datensatz als nicht lesbar, weil er als ZIP-Datei vorliegt.

## Übrige Institutionen (#124)

- Eine Anschrift im Impressum, in einem Beteiligungsbericht oder in einem Behördenverzeichnis unter dem Namen der Institution zählt als Sitz. Eine Anschrift mit „c/o“ und die Anschrift der Sparkasse oder des Trägers zählen nicht.
- Der Sitz des Sparkassenzweckverbandes Darmstadt und Dieburg stammt aus dem Entwurf der Verbandssatzung vom 11.12.2024, den der Bestand schon als Quelle führt.
- Der Sitz des Zweckverbandes Sparkasse Vorpommern stammt aus der Anlage zur Beschlussvorlage, deren Kopfzeile sie als Entwurfsstand ausweist.
- Der Sitz des Zweckverbandes Sparkasse Kreis Plön stammt aus dem Beteiligungsbericht 2017.

## Offene Sitze (36)

Gesucht wurde in den Quellen des Bestands und im Web, Stand 28.12.2026.

| Institution                                                                                           | Suchweg und Ergebnis                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sicherungssystem, Sparkassenstützungsfonds, Sicherungsreserve der Landesbanken, Sondervermögen Berlin | Satzungen und Berichte des Bestands nennen keinen eigenen Sitz der Einheit.                                                                               |
| ZV Mittelbrandenburgische Sparkasse                                                                   | Amtsblatt für Brandenburg 30/2009, 34/2009, 7/2025 und Amtsblatt Potsdam 18/2009: kein Sitz. „Auf einen Blick 2025“ des OSV: nur Anschrift der Sparkasse. |
| ZV Taunus, Hanau, Wetzlar, Dillenburg, Gießen, Heppenheim, Laubach-Hungen                             | Websuche nach Satzung und Bekanntmachung ohne Treffer mit Sitz; Sparkassenangaben nennen nur die Sparkasse.                                               |
| ZV Langen-Seligenstadt                                                                                | Geschäftsbericht 2025 der Sparkasse nennt den Zweckverband ohne eigene Anschrift.                                                                         |
| ZV OstseeSparkasse Rostock                                                                            | rathaus.rostock.de bricht die Verbindung ab. Eine Kopie der Satzung bei einem Dokumentenportal zählt nicht als Quelle.                                    |
| ZV Mecklenburg-Nordwest                                                                               | Keine Verbandssatzung gefunden.                                                                                                                           |
| ZV Oberlausitz-Niederschlesien, Elbtal-Westlausitz                                                    | Keine Verbandssatzung gefunden; der Beteiligungsbericht Görlitz war nicht abrufbar.                                                                       |
| ZV Vogtland                                                                                           | Haushaltssatzung 2024/2025 im Amtsblatt des Vogtlandkreises: kein Sitz.                                                                                   |
| ZV Magdeburg                                                                                          | Verbandssatzung bei lkjl.de: Verbindung abgebrochen (laut Suchmaschine mit Sitzklausel, nicht geprüft). Amtsblatt Magdeburg 22/2022: kein Sitz.           |
| ZV Oldenburg, Stade-Altes Land                                                                        | Keine Verbandsordnung gefunden.                                                                                                                           |
| ZV Garding/St. Peter-Ording                                                                           | amt-eiderstedt.de bricht die Verbindung ab.                                                                                                               |
| ZV Rendsburg-Eckernförde                                                                              | Kreisblatt 30/2024 und Beteiligungsbericht Kronshagen 2024: kein Sitz.                                                                                    |
| ZV Westholstein, Meldorf, Schenefeld, Mittelholstein, Hohenwestedt                                    | Beteiligungsberichte des Bestands und Websuche: keine Anschrift und keine Satzung.                                                                        |
| ZV Hennstedt-Wesselburen                                                                              | Beteiligungsbericht 2024 Wesselburener Deichhausen nennt nur „c/o Sparkasse Mittelholstein AG“ in Wesselburen.                                            |
| Sparkassenstiftung Bremerhaven                                                                        | amtsblatt.bremen.de und gesetzblatt.bremen.de antworten mit 403; die Website der Stiftung ist nicht erreichbar.                                           |
| Stiftung Spar- und Leih-Kasse in Rendsburg                                                            | Seite der Stiftung bei spk-mittelholstein.de nennt keinen Sitz; der Ortsname im Namen wird nicht als Sitz gewertet.                                       |
| Stiftung ehemalige Sparkasse in Glückstadt                                                            | Nur ein privates Stiftungsportal nennt eine Anschrift.                                                                                                    |
| Stadtwerke Rendsburg                                                                                  | Impressum gehört der Stadtwerke SH GmbH & Co. KG; die Gleichheit ist nicht belegt.                                                                        |
| Regionalverbandsgesellschaft der S-Finanzgruppe                                                       | Nur ein Bericht von 2012 nennt Neuhardenberg; der Jahresabschluss 2025 nennt für die Gesellschaft keinen Sitz.                                            |
| Wirtschaftsverein Bordesholmer Sparkasse                                                              | Offenlegungsbericht, Lagebericht, Pressemitteilung und Satzung der AG nennen keinen Sitz.                                                                 |
| Landschaft des ehemaligen Fürstentums Osnabrück                                                       | Impressum nennt nur die Anschrift einer Kanzlei als Vertretung.                                                                                           |
