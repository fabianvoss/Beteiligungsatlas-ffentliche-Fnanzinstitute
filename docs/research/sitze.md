# Sitz und Land

Stand 28.12.2026, Tickets #102, #33, #32 und #124. Daten: `data/sitze-2025-12-31.json`.

- Den Sitz selbst belegt jede Institution in ihrem eigenen Feld `seats`. Diese Datei ordnet nur den genannten Ort seinem Land zu.
- Quelle ist das Gemeindeverzeichnis des Statistischen Bundesamts, Gebietsstand 31.12.2025. Der Auszug je Ort gibt Regionalschlüssel und Gemeindenamen der genannten Zeile wieder. Die ersten beiden Ziffern des Schlüssels sind das Land.
- Gleichnamige Orte sind nach dem Verbandsgebiet der Institution entschieden: Burgdorf (Region Hannover), Eisenach und Mühlhausen (Thüringen), Freiberg (Sachsen), Homburg und Neunkirchen (Saarland), Husum und Mölln (Schleswig-Holstein), Münster (Nordrhein-Westfalen), Schwerin (Mecklenburg-Vorpommern), Erbach, Friedberg, Laubach und Offenbach (Hessen).
- Die Belege nennen „Offenbach“ und „Offenbach am Main“; beide Schreibweisen verweisen auf dieselbe Zeile.
- Für Nordrhein-Westfalen ergänzt #32 zunächst 72 Orte, die vertiefte Sitzprüfung weitere 154. Alle 352 neu erfassten Institutionen (70 Banken, 42 Zweckverbände, 240 Kommunen) haben einen Sitzbeleg. Die DSGV-Schreibweisen „Olpe / Biggesee“, „Hattingen Ruhr“ und „Geseke Westf“ verweisen auf Olpe, Hattingen und Geseke. „Langenfeld“ steht für Langenfeld (Rheinland). „Neuenkirchen (Kreis Steinfurt)“ und „Neunkirchen (Kreis Siegen-Wittgenstein)“ unterscheiden sich von den gleichnamigen Orten in Niedersachsen und im Saarland.
- Harburg ist ein Stadtteil und steht deshalb unter Hamburg. Prag, Luxemburg-Findel und Zürich liegen im Ausland und haben keinen Eintrag.
- `pnpm belege` meldet die Quelle als nicht lesbar, weil sie eine Excel-Datei ist. Die Auszüge sind aus der Datei selbst übernommen.

## Länder und Kommunen (#124)

- Quelle ist der Datensatz GV100AD des Gemeindeverzeichnisses, Gebietsstand 31.12.2025 (`gemeindeverzeichnis-gv100ad-2025`). Er nennt zu Ländern und Kreisen auch den Sitz der Verwaltung. Der Beleg gibt Zeile und Satzart an; der Auszug ist Schlüssel, Name und Sitz. Bei Gemeinden (Satzart 60) ist der Sitz die Gemeinde selbst.
- Die Zuordnung ist auf das Land der Datendatei eingeschränkt. Kreise, Regionen, der Regionalverband Saarbrücken und die Städteregion werden nur unter den Kreissätzen gesucht, Städte und Gemeinden nur unter den Gemeindesätzen.
- Von Hand entschieden sind die Fälle, in denen der Name im Datensatz mehrfach oder anders vorkommt, etwa Burgdorf in der Region Hannover (Schlüssel 032410030003).
- `pnpm belege` meldet den Datensatz als nicht lesbar, weil er als ZIP-Datei vorliegt.

## Übrige Institutionen (#124)

- Nennt eine amtliche oder eigene Quelle die Anschrift unter dem Namen der Institution selbst, etwa im Impressum, in einem Beteiligungsbericht oder in einem Behördenverzeichnis, zählt der Ort als Sitz, auch wenn die Sparkasse im selben Haus sitzt. Eine Anschrift mit „c/o“, eine bloße Vertretung (etwa eine Kanzlei) und Angaben, die nur die Sparkasse oder den Träger nennen, zählen nicht.
- Der Sitz des Sparkassenzweckverbandes Darmstadt und Dieburg stammt aus dem Entwurf der Verbandssatzung vom 11.12.2024, den der Bestand schon als Quelle führt.
- Der Sitz des Zweckverbandes Sparkasse Vorpommern stammt aus der Anlage zur Beschlussvorlage, deren Kopfzeile sie als Entwurfsstand ausweist.
- Der Sitz des Zweckverbandes Sparkasse Kreis Plön stammt aus dem Beteiligungsbericht 2017.
- Die Sitze der Bürgschaftsbank Saarland und der Sparkassenförderungsgesellschaft Saar stammen aus einem Beteiligungsbericht von 2023, der Sitz der MBG Sachsen-Anhalt aus dem Beteiligungsbericht 2021. Beide Stände liegen vor dem Stichtag.
- Impressum-Belege geben den Stand des Abrufs am 28.12.2026 wieder, nicht den Stichtag.
- Der Sitz der Sparkassenstiftung Bremerhaven stammt aus dem Gesetzentwurf des Senats (Drucksache 15/1405). Die Bürgerschaft (Landtag) hat ihn laut Plenarprotokoll 15/76 in zweiter Lesung beschlossen. Gesetz und Satzung im Transparenzportal Bremen antworten mit 403.

## Belegprüfung (28.12.2026)

- Länder und Kommunen: Zeile, Satzart, Schlüssel, Name, Sitz und Land sind per Skript gegen GV100AD und die Excel-Fassung abgeglichen, ohne Fehler.
- Übrige Sitze: am Original geprüft. Zwei Belege sind ersetzt.
- MBG Berlin-Brandenburg: Potsdam statt Berlin. Das Impressum nennt den Sitz der Gesellschaft; die Anschrift in Berlin aus dem Geschäftsbericht ist einer von zwei Standorten.
- Berlin Hyp: Der Beleg nannte die frühere Berlin Hyp AG. Jetzt belegt die Anschrift im Impressum der Anstalt. Dasselbe Impressum schreibt von der „unselbstständige[n] Anstalt der Landesbank Baden-Württemberg nach deutschem Recht mit Sitz in Stuttgart“; der Satz lässt sich auch auf die Berlin Hyp beziehen. Das Statut der Berlin Hyp war nicht abrufbar (502).

## Offene Sitze (32)

Gesucht wurde in den Quellen des Bestands und im Web, Stand 28.12.2026.

| Institution                                                                                           | Suchweg und Ergebnis                                                                                                                                                                                                       |
| ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sicherungssystem, Sparkassenstützungsfonds, Sicherungsreserve der Landesbanken, Sondervermögen Berlin | Satzungen und Berichte des Bestands nennen keinen eigenen Sitz der Einheit.                                                                                                                                                |
| ZV Mittelbrandenburgische Sparkasse                                                                   | Amtsblatt für Brandenburg 30/2009, 34/2009, 7/2025 und Amtsblatt Potsdam 18/2009: kein Sitz. „Auf einen Blick 2025“ des OSV: nur Anschrift der Sparkasse.                                                                  |
| ZV Taunus, Hanau, Wetzlar, Dillenburg, Heppenheim, Laubach-Hungen                                     | Websuche nach Satzung und Bekanntmachung ohne Treffer mit Sitz; Sparkassenangaben nennen nur die Sparkasse. Zu Wetzlar und Dillenburg nennen die Beteiligungsberichte des Lahn-Dill-Kreises 2020 und 2025 keine Anschrift. |
| ZV Langen-Seligenstadt                                                                                | Geschäftsbericht 2025 der Sparkasse nennt den Zweckverband ohne eigene Anschrift.                                                                                                                                          |
| ZV OstseeSparkasse Rostock                                                                            | Bekanntmachungen auf rathaus.rostock.de und im Städtischen Anzeiger nennen nur den Tagungsort bei der Sparkasse, keine Verbandssatzung. Eine Kopie der Satzung bei einem Dokumentenportal zählt nicht als Quelle.          |
| ZV Mecklenburg-Nordwest                                                                               | Keine Verbandssatzung gefunden; die Kreistagsvorlage 012/01/2019 nennt keine Anschrift.                                                                                                                                    |
| ZV Elbtal-Westlausitz                                                                                 | Keine Verbandssatzung gefunden; der Beteiligungsbericht 2023 des Landkreises Sächsische Schweiz-Osterzgebirge nennt keinen Sitz.                                                                                           |
| ZV Magdeburg                                                                                          | Verbandssatzung bei lkjl.de und Amtsblatt des Landesverwaltungsamts 3/2021: Verbindung abgebrochen (laut Suchmaschine mit Sitzklausel, nicht geprüft). Amtsblatt Magdeburg 22/2022: kein Sitz.                             |
| ZV Oldenburg, Stade-Altes Land                                                                        | Keine Verbandsordnung gefunden; der Beteiligungsbericht des Landkreises Ammerland antwortet mit „Kein Zugriff“.                                                                                                            |
| ZV Garding/St. Peter-Ording                                                                           | amt-eiderstedt.de bricht die Verbindung ab.                                                                                                                                                                                |
| ZV Rendsburg-Eckernförde                                                                              | Kreisblatt 30/2024 und Beteiligungsbericht Kronshagen 2024: kein Sitz.                                                                                                                                                     |
| ZV Westholstein, Meldorf, Schenefeld, Mittelholstein, Hohenwestedt                                    | Beteiligungsberichte des Bestands und Websuche: keine Anschrift und keine Satzung.                                                                                                                                         |
| ZV Hennstedt-Wesselburen                                                                              | Beteiligungsbericht 2024 Wesselburener Deichhausen nennt nur „c/o Sparkasse Mittelholstein AG“ in Wesselburen.                                                                                                             |
| Stiftung Spar- und Leih-Kasse in Rendsburg                                                            | Seite der Stiftung bei spk-mittelholstein.de nennt keinen Sitz; nur private Stiftungsverzeichnisse nennen Rendsburg. Der Ortsname im Namen wird nicht als Sitz gewertet.                                                   |
| Stiftung ehemalige Sparkasse in Glückstadt                                                            | Nur ein privates Stiftungsportal nennt eine Anschrift.                                                                                                                                                                     |
| Stadtwerke Rendsburg                                                                                  | Impressum gehört der Stadtwerke SH GmbH & Co. KG; die Gleichheit ist nicht belegt.                                                                                                                                         |
| Regionalverbandsgesellschaft der S-Finanzgruppe                                                       | Nur ein Bericht von 2012 nennt Neuhardenberg; der Jahresabschluss 2025 nennt für die Gesellschaft keinen Sitz.                                                                                                             |
| Wirtschaftsverein Bordesholmer Sparkasse                                                              | Offenlegungsbericht, Lagebericht, Pressemitteilung und Satzung der AG nennen keinen Sitz.                                                                                                                                  |
| Landschaft des ehemaligen Fürstentums Osnabrück                                                       | Impressum nennt nur die Anschrift einer Kanzlei als Vertretung.                                                                                                                                                            |
