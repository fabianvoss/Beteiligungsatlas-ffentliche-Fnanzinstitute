# Schleswig-Holstein zum 31.12.2025

Stand der Recherche: 24.12.2026. Ticket #87. Die Belege mit Seite und Auszug stehen in `data/schleswig-holstein-2025-12-31.json`.

**Fortschreibung #26 (29.12.2026):** Alle vier direkten PH-Aktionäre und unmittelbare 100-%-Beteiligungen an PNB und PL durch Einzelabschlüsse belegt; siehe [Bundesabgleich](versicherer-lbs.md).

## Grundgesamtheit

Elf Sparkassen: die DSGV-Rangliste 2025 führt elf mit Kürzel SGVSH, die Website des SGVSH nennt dieselben elf. Abgleich in `data/universe/sparkassen-schleswig-holstein-2025-12-31.json`.

Fusionen: Um den Stichtag wurde keine gefunden (DSGV-Rangliste 2025, SGVSH-Website, SGVSH-Jahresbericht 2025, Websuche). Berichtete Vorhaben Holstein/Südholstein und Förde/Mittelholstein wurden nach Presseberichten nicht umgesetzt. Ältere, für die Trägerschaft belegte Schritte: Der Zweckverband Sparkasse Holstein ist seit 01.01.2006 Träger, der Zweckverband Förde Sparkasse seit 01.01.2007.

## Aufnahme

| Fall                                                            | Entscheidung                                                         | Grund                                                            |
| --------------------------------------------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------- |
| SGVSH-Anteil an der Sparkasse Südholstein (4,9 von 24,9 Mio. €) | aufgenommen                                                          | Sparkassensatzung § 1a; damit sind beide wechselseitig beteiligt |
| IB.SH                                                           | aufgenommen                                                          | Förderinstitut, alleiniger Träger ist das Land                   |
| Provinzial Nord Brandkasse AG, Provinzial Lebensversicherung AG | aufgenommen                                                          | öffentliche Versicherer mit Sitz in Kiel                         |
| Provinzial Holding AG (Münster)                                 | aufgenommen                                                          | vermittelt die mittelbare Beteiligung des SGVSH                  |
| HASPA Finanzholding (Hamburg)                                   | steht mit ihren Anteilen bei [Bremen und Hamburg](bremen-hamburg.md) | dort gesondert erfasst                                           |
| Hamburger Feuerkasse                                            | nicht aufgenommen                                                    | steht bei Bremen und Hamburg                                     |
| Weitere Aktionäre der Provinzial Holding                        | nicht aufgenommen                                                    | Sitz in Nordrhein-Westfalen; die Holding steht als „teilweise“   |
| LBS NordOst, DekaBank und weitere Beteiligungen des SGVSH       | nicht aufgenommen                                                    | kein Sitz in Schleswig-Holstein                                  |
| Privataktionäre der Sparkasse Mittelholstein (6,9 %)            | nicht aufgenommen                                                    | keine Personen; die Struktur steht als „teilweise“               |

Bürgschaftsbank Schleswig-Holstein GmbH (Kiel): aufgenommen, weil sie Land, SGVSH und Haspa verbindet. Erfasst sind Land (28,76 %) und SGVSH (20,58 %) aus dem Geschäftsbericht 2025. Dazu die Haspa (7,18 %). Banken ohne eigene Erfassung fehlen.

MBG Schleswig-Holstein (Kiel): aufgenommen, weil sie IB.SH (25,01 %), Bürgschaftsbank (10,1 %) und SGVSH (Höhe offen) verbindet.

## Modellentscheidungen

- Die Einzelanteile nach § 8 Abs. 5 der SGVSH-Satzung sind als Quoten geführt. Die Einlagen nach § 8 Abs. 2 weichen davon ab (Holstein 15,7 % statt 16,13 %) und sind nicht als Betrag geführt.
- Verbandsanteile nach [ADR-0006](../adr/0006-verbandsanteile-in-beteiligungsketten.md): Holstein, Südholstein und Nord-Ostsee verteilen nach § 3 Abs. 2 auch Überschuss (§ 13) und Aufhebungsvermögen (§ 16). Die Sitze der Verbandsversammlung weichen bei Südholstein und Nord-Ostsee davon ab. Für Kreis Plön, Rendsburg-Eckernförde, Förde und Westholstein ist nur die Haftung belegt; der Schlüssel steht im Vermerk.
- Nord-Ostsee: Der Geschäftsbericht nennt „sieben weitere“ Kommunen (ebenso 2018, 2022, 2024), die Satzung sechs weitere Mitglieder. Deutung, nicht belegt: fünf Kommunen und die zwei Gemeinden hinter dem Zweckverband Garding/St. Peter-Ording.
- Sitz der Kreissparkasse Herzogtum Lauenburg: Mölln nach Satzung und Impressum; die DSGV-Rangliste nennt Ratzeburg.
- Kommunen nachgeordneter Zweckverbände werden nicht einzeln erfasst; Zahl und Fundstelle stehen im Profil.

## Offene Punkte und wo gesucht wurde

| Offen                                                                                                                               | Gesucht                                                                                                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Anteile am Zweckverband Förde Sparkasse seit dem Beitritt Hohenwestedts; Verbandssatzung                                            | Förde-Sparkasse (Satzung, Geschäftsbericht 2025, Nachhaltigkeitsberichte 2022 und 2024), Beteiligungsbericht Kiel, Beteiligungsberichte Kreis Plön 2017 und 2024, Haushalt Kreis Rendsburg-Eckernförde 2024, Kreisblatt 30/2024, Websuche |
| Weitere Mitglieder der Zweckverbände Rendsburg-Eckernförde (Spur: Stadt Eckernförde, Zweckverband Hohn-Jevenstedt) und Hohenwestedt | wie oben, weitere Websuche; keine Primärquelle gefunden                                                                                                                                                                                   |
| Verbandssatzung Westholstein, 106 Kommunen; Mitglieder des Zweckverbands Schenefeld                                                 | Jahresabschluss und Offenlegungsbericht 2025, Impressum, Website einer Mitgliedsgemeinde, Websuche                                                                                                                                        |
| Mitglieder des Zweckverbands Garding/St. Peter-Ording                                                                               | Websuche; amt-eiderstedt.de und das Amtsblatt auf nordfriesland.de brachen die Verbindung ab                                                                                                                                              |
| Mitglieder des Zweckverbands Mittelholstein                                                                                         | Geschäftsbericht Mittelholstein 2025                                                                                                                                                                                                      |
| Höhe des SGVSH-Anteils an der MBG Schleswig-Holstein                                                                                | Website der MBG, IB.SH-Jahresabschluss 2025, SGVSH-Jahresbericht 2025, Landesbeteiligungsbericht 2022                                                                                                                                     |
| Höhe der Anteile von Holstein und Südholstein an Bürgschaftsbank und MBG Hamburg                                                    | Jahresabschlüsse 2025 beider Gesellschaften nennen keine Höhe                                                                                                                                                                             |

## Belegabgleich am 2026-12-24

`pnpm belege` meldet den Satz zum Anteil der HASPA Finanzholding (`luebeck-offenlegung-2025`, PDF-S. 6) als nicht gefunden. Er steht im Seitenbild wörtlich; die Textebene liest „fi“ als „fl“.

Die beiden Beteiligungsberichte aus dem Amt Büsum-Wesselburen sind als PDF verlinkt (Download-Adresse der Übersichtsseite der jeweiligen Gemeinde unter „Beteiligungsbericht“).
