# Referenzfall Sparkasse Aurich-Norden (#29)

Recherche am 23.12.2026, Stichtag 31.12.2025. Die Belege stehen in [`data/sparkassen-niedersachsen-2025-12-31.json`](../../data/sparkassen-niedersachsen-2025-12-31.json), der Abgleich der Grundgesamtheit in [`data/universe/`](../../data/universe/sparkassen-niedersachsen-2025-12-31.json). Eine unabhängige Belegprüfung hat stattgefunden, ihre Korrekturen sind eingearbeitet.

## Warum Aurich-Norden

- Zwei Verbandsmitglieder, darunter eine Stadt: kleinster Fall mit Kommune, Zweckverband und Sparkasse.
- Die Verbandsordnung steht im Volltext im Amtsblatt. Die Neufassung vom 10.06.2026 hebt die Fassung vom 07.09.2016 ausdrücklich auf, damit ist deren Geltung am Stichtag belegt.
- Die Sparkassensatzung liegt im Ortsrecht der Stadt Norden, die Website der Sparkasse war abrufbar.

Verworfen: Sparkassenzweckverband Scheeßel (Verbandsordnung vom 02.11.2021 im Amtsblatt Rotenburg, elf Gemeinden, aber Website der Sparkasse nicht abrufbar) und Harburg-Buxtehude (in der Suche keine Verbandsordnung gefunden, Website nicht abrufbar).

## Was schwer zu finden war

- **Fassung am Stichtag.** Die Suche fand zuerst die Neufassung von 2026. Die ältere Fassung liegt unter einem anderen Pfad im Amtsblatt-Archiv.
- **Sparkassensatzung.** In Kraft seit 04.11.2006; der Hinweis dazu steht erst auf der letzten Seite. Die 2. Änderungssatzung (Amtsblatt Nr. 52/2018, in Kraft 01.10.2019, §§ 5, 13, 14) wurde erst in der Prüfung gefunden. Die 1. Änderungssatzung ist nicht gefunden, eine konsolidierte Fassung liegt nicht vor. Künftig die Amtsblätter gezielt nach Änderungssatzungen durchsuchen.
- **Jahresabschluss 2025** der Sparkasse: auf ihrer Website nicht gefunden (Geschäftsberichte bis 2014, Offenlegungsberichte bis 2024).
- **Rechtsform der Sparkasse:** Das Impressum ist undatiert. Belegt ist sie über [§ 3 NSpG auf NI-VORIS](https://voris.wolterskluwer-online.de/browse/document/89dc4b2b-35bc-3d21-8e3f-d4598e57572e) (Fassung seit 01.01.2005). Der Beleg lässt sich in #30 für jede niedersächsische Sparkasse wiederverwenden.
- **Widerspruch:** Die Beteiligungsberichte 2022, 2024 und 2026 des Landkreises Aurich nennen „Stadt Emden“ statt Stadt Norden. Nicht auf Berichte verlassen, ohne die Verbandsordnung zu lesen.

## Quellenarten

| Quelle                                            | Nutzen                                                                    |
| ------------------------------------------------- | ------------------------------------------------------------------------- |
| Verbandsordnung im Amtsblatt des Landkreises      | sehr gut: Mitglieder, Trägerschaft, Verbandsmitgliedschaft, Sitz, Geltung |
| Sparkassensatzung im Ortsrecht der Kommune        | gut für Träger und Sitz, Stand oft unklar                                 |
| Beteiligungsbericht des Landkreises               | gut als Gegenprobe, enthält Fehler                                        |
| NI-VORIS (Niedersächsisches Sparkassengesetz)     | sehr gut: Rechtsform aller Sparkassen                                     |
| DSGV-Rangliste 2025                               | gut: Name, Sitz und Verbandskürzel zum 31.12.2025                         |
| SVN-Seite Mitgliedssparkassen (Stand 01.01.2026)  | gut für den Abgleich, keine Träger                                        |
| Websites der Sparkassen                           | uneinheitlich; zwei von drei geprüften brachen die Verbindung ab          |
| „Sparkassen A–Z“ (PDF-Link des SVN aus der Suche) | unbrauchbar, lieferte eine Fehlerseite                                    |

## Grundgesamtheit

DSGV-Rangliste 2025: 36 Zeilen mit „SVN“ und die Weser-Elbe Sparkasse („HSGV/SVN“), zusammen 37, darunter Harburg-Buxtehude mit Sitz in Hamburg und Weser-Elbe mit Sitz in Bremerhaven. SVN-Liste zum 01.01.2026: 36 kommunale Sparkassen und die Braunschweigische Landessparkasse. Der Unterschied: Burgdorf fusionierte zum 01.01.2026 (geplant laut Pressemitteilung vom 08.10.2025) mit Hannover, war am Stichtag also noch eigenständig. Weitere Fusionen wurden nicht gesucht.

## Für #30

**Aufwand je Sparkasse** (Schätzung aus diesem einen Fall, Agentenzeit mit Belegerfassung): 5 bis 10 Minuten, wenn Verbandsordnung oder Satzung direkt auffindbar sind; 20 Minuten und mehr, wenn Amtsblätter mehrerer Jahrgänge durchsucht werden müssen oder die Website nicht antwortet. Für 36 weitere Sparkassen also grob 4 bis 10 Stunden, dazu die unabhängige Prüfung. Sinnvoll in Paketen von fünf bis acht.

**Schema:** trägt den Fall ohne Änderung. Sparkasse ist `Bank`, Zweckverband `Verband`, Landkreis und Stadt sind `Kommune`; Mitgliedschaft und Trägerschaft gibt es. Das Beteiligungsverhältnis im Zweckverband steht als Einordnung, weil ein `quote` eine Kapitalquote wäre.

Nachtrag 2026-12-24: Überholt ist, dass das Beteiligungsverhältnis nur als Einordnung steht: Seit #64 (`a8e63ca`) ist es als Verbandsanteil erfasst ([ADR-0006](../adr/0006-verbandsanteile-in-beteiligungsketten.md)).

**Dateilayout:** trägt, mit Ergänzungen.

- Alle Sparkassen können in dieselbe Datei. Sie wird bei rund 37 Fällen mehrere tausend Zeilen lang; eine Teilung in Fragmente je Paket geht mit `composeSnapshot`. `gaps` und die Abdeckungszeile müssen dann fortgeschrieben werden (`gaps` wird angehängt, nicht ersetzt).
- Überholt seit Paket 1: Die Universumsdatei hatte noch keinen Lader. Den in #30 verlangten Abgleich (Vollständigkeit, doppelte Identitäten) erledigt `loadSparkassenUniverse` in [`src/sparkassen.ts`](../../src/sparkassen.ts).
- Offen zu entscheiden: Braunschweigische Landessparkasse (in der NORD/LB), Weser-Elbe (Träger auch aus Bremen), Harburg-Buxtehude (Sitz in Hamburg) und Burgdorf (am Stichtag erfassen).
  - Nachtrag 2026-12-24: Entschieden und erfasst mit [#73](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/pull/73), siehe Paket 5.

## Paket 1 (#30), Recherche am 23.12.2026

Eine unabhängige Belegprüfung hat Paket 1 geprüft, ihre Korrekturen sind eingearbeitet.

Sechs weitere Sparkassen, damit 7 von 37. Alle Träger zum 31.12.2025 stehen in den Daten, die offenen Punkte je Beziehung in `open`.

| Sparkasse     | Träger                                            | Hauptbeleg                                                            | Offen                                                                                                                               | Aufwand (ca.) |
| ------------- | ------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| Verden        | Landkreis Verden                                  | Satzung in der Fassung der 4. Änderung, Änderungssatzung im Amtsblatt | keine Kapitalquote                                                                                                                  | 3 Min.        |
| Wilhelmshaven | Stadt Wilhelmshaven                               | Satzung 2006                                                          | Bekanntmachungen 2006 bis 15.12.2021 nicht geprüft                                                                                  | 4 Min.        |
| Barsinghausen | Stadt Barsinghausen                               | Satzung 2014 (Scan), Lagebericht 2025                                 | Bekanntmachung und Inkrafttreten der Satzung nicht gefunden, Suche nach Änderungen unvollständig, Calenberger Zeitung nicht geprüft | 5 Min.        |
| Emsland       | Zweckverband (Landkreis Emsland, Stadt Papenburg) | Verbandsordnung 2024, Satzung 2023                                    | Amtsblatt 17/2025 nicht abrufbar                                                                                                    | 5 Min.        |
| LeerWittmund  | Zweckverband (zwei Landkreise, zwei Städte)       | Verbandsordnung 2024 (2026 aufgehoben), Satzung mit 2. Änderung       | –                                                                                                                                   | 5 Min.        |
| Scheeßel      | Zweckverband (elf Gemeinden)                      | Verbandsordnung 2021, DSGV-Rangliste                                  | Mitglieder (#48), Sparkassensatzung im Amtsblattverzeichnis 2006 genannt, Text nicht abgerufen                                      | 3 Min.        |

Der Aufwand ist Uhrzeit bei parallel laufenden Abrufen, aufgeteilt nach Augenmaß; gemessen ist nur die Gesamtzeit von rund 30 Minuten einschließlich Lader, Tests und Gegenkontrolle. Die frühere Schätzung von 5 bis 10 Minuten je einfachem Fall passt.

### Erkenntnisse

- **Übersichtsseiten der Amtsblätter sind oft unvollständig.** Emsland zeigte je Jahr nur rund zehn Ausgaben, Leer und Wittmund versteckten Ausgaben hinter Detailseiten. „Keine Änderung gefunden“ erst behaupten, wenn die Ausgabennummern lückenlos sind. Bei Emsland ließen sich die Adressen `Amtsblatt-NN-JJJJ.pdf` durchprobieren.
- **Volltextsuche nach Änderungssatzungen** nur über den zusammengezogenen Text (Zeilenumbrüche und Trennstriche entfernen) und mit `[Ss]parkasse`, sonst fehlen „Kreissparkasse“ und „Stadtsparkasse“.
- **Suchmaschinen** finden Satzungen selten direkt. Der Weg über das Amtsblatt-Archiv des Trägers ist verlässlicher.
- **Kleine Städte mit eigener Sparkasse** sind am schwersten: Die Stadt Barsinghausen macht heute [in der Calenberger Zeitung](https://www.barsinghausen.de/rathaus/buergerservice/veroeffentlichungen/bekanntmachungen/) bekannt, nicht im Gemeinsamen Amtsblatt der Region Hannover. Ob das 2014 galt, ist offen.
- **Für spätere Pakete:** Der Sparkassenzweckverband Rotenburg Osterholz hat seine Verbandsordnung am 18.11.2025 geändert. Für Emden und Cuxhaven wurde bei kurzer Suche kein Satzungstext gefunden.

Nachtrag 2026-12-24: Die offenen Mitglieder von Scheeßel sind mit #48 erfasst, siehe den Abschnitt zu den Mitgliedskommunen.

## Paket 2 (#30), Recherche am 23.12.2026

| Sparkasse               | Träger                 | Belegt durch                                 | Offen                                                                                    | Aufwand etwa |
| ----------------------- | ---------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------ |
| Kreissparkasse Diepholz | Landkreis Diepholz     | Sparkassensatzung 2023                       | –                                                                                        | 3 Min.       |
| Hannover                | Region Hannover        | § 33a NSpG, DSGV-Rangliste                   | Sparkassensatzung nicht abgerufen                                                        | 2 Min.       |
| Lüneburg                | Zweckverband (60 : 40) | Verbandsordnung 2025, Sparkassensatzung 2015 | –                                                                                        | 4 Min.       |
| Rotenburg Osterholz     | Zweckverband (59 : 41) | Verbandsordnung und Sparkassensatzung 2017   | kein Zeitpunkt für die Änderung der Verbandsordnung von 2025                             | 7 Min.       |
| Celle-Gifhorn-Wolfsburg | Zweckverband           | Sparkassensatzung 2019                       | Verbandsordnung nicht gefunden, Mitglieder                                               | 5 Min.       |
| Nienburg                | Zweckverband           | Sparkassensatzung in der Fassung 2018        | Inkrafttreten der 2. Änderung, Zeit vor dem 10.11.2021, Tageszeitungen, Mitglieder (#48) | 5 Min.       |

Was geholfen hat:

- **Volltext zusammenziehen:** vor der Suche Trennstriche und Leerraum entfernen. Manche Amtsblätter haben eine zerstückelte Textebene (Rotenburg 23/2017); dort die Seite als Bild lesen.
- **Auch nach „Kreissparkasse“ und „Stadtsparkasse“ suchen** (kleines „s“ in der Wortmitte).
- **Über das Amtsblattarchiv des Trägers gehen** und auf fehlende Ausgabennummern achten.
- Manche Portale zeigen eine Zwischenseite, die erst ein Browser überwindet (Diepholz).
- Manche Sparkassen stellen ihre Satzung selbst bereit (Nienburg).
- **Letzte Seiten der Satzungs-PDFs** auf Bekanntmachungsvermerke lesen (Nienburg).
- **Übersichtsseiten im Browser öffnen,** bevor etwas als „nicht abrufbar“ gilt (Diepholz 23/2025).

Eine unabhängige Belegprüfung hat Paket 2 geprüft, ihre Korrekturen sind eingearbeitet.

Für #48: Das Ratsinformationssystem der Stadt Celle enthält eine [Beschlussvorlage zum Beitritt zum Zweckverband](https://www.celle.de/buergerinformationssystem/vo020?VOLFDNR=7357&TOLFDNR=41377) mit Entwurf der Verbandsordnung; die Sachdarstellung nennt Landkreis Gifhorn, Stadt Wolfsburg, Landkreis Celle und Stadt Celle. Ein Entwurf belegt die Mitgliedschaft nicht.

Zurückgestellt: Northeim (Träger nur im Jahresabschluss gefunden), Emden und Cuxhaven (Satzungstext nicht gefunden).

Die Auszüge aus dem Amtsblatt Rotenburg 23/2017 sind am Seitenbild geprüft, weil der automatische Vergleich mit der Textebene scheitert.

Nachtrag 2026-12-24: Northeim, Emden und Cuxhaven sind nicht mehr zurückgestellt, sie sind mit Paket 3 und Paket 5 erfasst. Die Mitglieder von Celle-Gifhorn-Wolfsburg und Nienburg sind mit #48 erfasst.

## Paket 3 (#30), Recherche am 23.12.2026

| Sparkasse                | Träger                               | Belegt durch                                                  | Offen                                                                     |
| ------------------------ | ------------------------------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Hildesheim Goslar Peine  | Zweckverband (5 Mitglieder)          | Sparkassensatzung 2017, Verbandsordnung 2016                  | Änderung 2022 nur als Entwurf gefunden                                    |
| Göttingen                | Zweckverband (Landkreis und Stadt)   | Sparkassensatzung 2022, Geschäftsbericht 2025, zwei Meldungen | Verbandsordnung von 2024 nicht abrufbar, deshalb keine Anteile am Verband |
| Schaumburg               | Zweckverband (54 : 16 : 12 : 12 : 6) | Verbandsordnung 2025, Sparkassensatzung 2016                  | –                                                                         |
| Grafschaft Bentheim      | Landkreis Grafschaft Bentheim        | Lagebericht und Deckblatt 2025                                | Sparkassensatzung nicht abgerufen                                         |
| Kreissparkasse Stade     | Landkreis Stade                      | Sparkassensatzung 2006, Geschäftsbericht 2025                 | Bekanntmachung nicht gefunden; Änderungen vor 2020 nicht geprüft          |
| Kreis-Sparkasse Northeim | Landkreis Northeim                   | Sparkassensatzung 2020, Geschäftsbericht 2025                 | Ausgaben 2020 nach Nr. 45 nicht auf Änderungen geprüft                    |
| Osterode am Harz         | Zweckverband (4 : 3 : 2 : 1)         | Verbandsordnung, Lagebericht und Deckblatt 2025               | Sparkassensatzung nicht gefunden                                          |
| Duderstadt               | Zweckverband (je zur Hälfte)         | Verbandsordnung 2025, Sparkassensatzung 2016                  | –                                                                         |

Was geholfen hat:

- **Das Deckblatt des Jahresabschlusses** im Geschäftsbericht nennt den Sitz („Sitz … eingetragen beim Amtsgericht …“). Dort nachsehen, bevor ein Sitz nur auf der DSGV-Rangliste ruht.
- **Ortsrecht der Sitzstadt** und **Amtsblätter des Trägers** nach Neufassungen durchsuchen, auch wenn die Website der Sparkasse keine Satzung zeigt (Hildesheim, Northeim).
- **Geschäftsberichte 2025** nennen Träger, Rechtsform und Verbandsmitgliedschaft oft wörtlich, auch wenn die Satzung fehlt. Ein Bericht für 2024 belegt nichts zum Stichtag und steht nur im Kontext.
- **Scans ohne Textebene** mit `tesseract -l deu` lesen und die belegte Seite als Bild prüfen. „§§“ wird dabei oft als „88“ erkannt.
- **Auszüge vor dem Commit maschinell** gegen den Originaltext prüfen. Zweispaltige Amtsblätter liefern mit `pdftotext -layout` falsche Treffer, dann `-raw` verwenden.

Nebenwirkung: Mit 130 statt 98 Institutionen überschreitet das Netz die Schwelle von 100 (`src/network.tsx`). Die Gesamtansicht zeichnet seitdem Lichtpunkte. Die erste Zeichnung nutzt eine Ersatzschrift, weil sie vor dem Laden der Schrift entsteht.

## Paket 4 (#30), Recherche am 23.12.2026

| Sparkasse                    | Träger                                            | Belegt durch                                                                                                                  | Offen                                                                               |
| ---------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Landessparkasse zu Oldenburg | Zweckverband (8 Mitglieder)                       | Geschäftsbericht 2025 (Auszug)                                                                                                | Satzung, Verbandsordnung, Anteile, SVN-Mitgliedschaft des Verbands                  |
| Osnabrück                    | Zweckverband (Stadt und Landkreis, je zur Hälfte) | Verbandsordnung 2017, Satzung, Geschäftsbericht 2025                                                                          | Bekanntmachung im Kreis-Amtsblatt nicht geprüft, zwei Daten zur 3. Satzungsänderung |
| Uelzen Lüchow-Dannenberg     | Zweckverband (46,4 : 36,0 : 17,6)                 | Verbandsordnung 2012, Jahresbericht 2025                                                                                      | Sparkassensatzung                                                                   |
| Hameln-Weserbergland         | Zweckverband (4 Mitglieder)                       | Geschäftsbericht 2025                                                                                                         | Satzung, Verbandsordnung, Anteile                                                   |
| Kreissparkasse Bersenbrück   | Landkreis Osnabrück                               | Geschäftsbericht 2025                                                                                                         | Sparkassensatzung                                                                   |
| Kreissparkasse Melle         | Landkreis Osnabrück                               | Geschäftsbericht 2025. Die Textebene der Datei enthält wiederholt den Vermerk „Entwurf“, im Seitenbild ist er nicht zu sehen. | Sparkassensatzung                                                                   |
| Kreissparkasse Walsrode      | Landkreis Heidekreis                              | Geschäftsbericht 2025, Änderungssatzung 2015                                                                                  | Satzung von 2006                                                                    |
| Kreissparkasse Soltau        | Landkreis Heidekreis                              | Änderungssatzung 2015 mit § 6 Abs. 2 NSpG, Website des Heidekreises                                                           | kein wörtlicher Trägersatz gelesen                                                  |

Kein Sonderfall für Glossar oder Schema. Für die Belegprüfung zuerst ansehen:

- **Soltau:** Die Trägerschaft ist aus Gesetz und Satzungsbeschluss abgeleitet, nicht wörtlich gelesen.
- **Scans:** Die Zitate aus den Änderungssatzungen des Heidekreises (verschobene Zeichencodierung) und aus der Osnabrücker Verbandsordnung (Bildscan) sind am Seitenbild gelesen.

Verbandsanteile und alleinige Träger (ADR 0006): Anteile sind für Osnabrück (je 1/2) und Uelzen (46,4 : 36,0 : 17,6 %) erfasst, für Oldenburg und Hameln-Weserbergland offen, weil deren Verbandsordnungen nicht gefunden wurden. Alleinige Träger sind überall vermerkt außer bei Soltau, wo kein gelesener Satz den Träger nennt.

Was geholfen hat:

- **Geschäftsberichte 2025** lagen für sieben der acht auf den Websites und nennen den Träger wörtlich, außer bei Uelzen (Auszug ohne Trägersatz). Die Links stehen teils nur in „Lightbox“-Unterseiten.
- **Amtsblatt der Stadt Osnabrück** besteht aus Bildscans. `pdftotext` liefert nichts; „kein Treffer“ wäre ohne OCR falsch gewesen. `tesseract-ocr-deu` ließ sich per `apt-get` nachinstallieren, rund 290 Ausgaben brauchten etwa 25 Minuten.
- **Ratsinformationssystem des Heidekreises** (`egov3.heidekreis.de`) brach alle Abrufe ab.

Nebenwirkung: `tests/map-readability.spec.ts:130` schlug mit dem größeren Netz fehl (eine Linie überdeckte eine andere); auf `main` in `src/network.tsx` behoben.

Nachtrag aus der Belegprüfung (23.12.2026): Geratene Adressmuster verfehlten beim Amtsblatt des Landkreises Uelzen 2014 und 2015 ganz; die [Archivseite](https://www.landkreis-uelzen.de/desktopdefault.aspx/tabid-37/) verlinkt alle Ausgaben. In Osnabrück fehlte in der Linkliste die Ausgabe Nr. 30/2026 mit einer Änderung der Verbandsordnung nach dem Stichtag. Die neueste Ausgabe vor dem Abschluss noch einmal gezielt prüfen.

Nachtrag 2026-12-24: Überholt für Oldenburg: Die Anteile aller acht Mitglieder sind mit #48 (`8e9bb36`) erfasst, siehe unten. Hameln-Weserbergland bleibt offen.

## Paket 5 (#30), Recherche am 23.12.2026

| Institut                          | Träger                                                 | Belegt durch                                             | Offen                                                              |
| --------------------------------- | ------------------------------------------------------ | -------------------------------------------------------- | ------------------------------------------------------------------ |
| Harburg-Buxtehude                 | Zweckverband (Landkreis Harburg 80 %, Buxtehude 20 %)  | Verbandsordnung 2025, Jahresbericht 2025                 | –                                                                  |
| Weser-Elbe                        | Zweckverband (Landkreis Cuxhaven, Stiftung, je ½)      | Verbandsordnung 2024, Satzung 2024, Staatsvertrag 2014   | –                                                                  |
| Stade-Altes Land                  | Zweckverband (8 Mitglieder)                            | Geschäftsbericht 2025                                    | Verbandsordnung, Anteile, Sitz und SVN-Mitgliedschaft des Verbands |
| Stadtsparkasse Cuxhaven           | Stadt Cuxhaven                                         | Satzung 2006, Beteiligungsbericht 2025 der Stadt         | Geschäftsbericht 2025                                              |
| Emden                             | Stadt Emden                                            | Satzung 2006 (Ratsanlage), Änderung 2021, Abschluss 2022 | Inkrafttreten 2006, Geschäftsbericht                               |
| Einbeck                           | Zweckverband (Stadt Einbeck, Landkreis Northeim, je ½) | Verbandsordnung 2025, Geschäftsbericht 2025              | Veröffentlichungen der Stadt                                       |
| Stadtsparkasse Burgdorf           | Stadt Burgdorf                                         | Geschäftsbericht 2025                                    | Sparkassensatzung nicht aufgefunden                                |
| Stadtsparkasse Bad Pyrmont        | Stadt Bad Pyrmont                                      | Geschäftsbericht 2025                                    | Satzung                                                            |
| Braunschweigische Landessparkasse | NORD/LB (Trägerstellung); unselbstständige Einheit     | Staatsvertrag § 13, Statut 2023                          | eigene SVN-Mitgliedschaft nicht belegt                             |

Sonderfälle:

- **Braunschweigische Landessparkasse:** „teilrechtsfähige Anstalt des öffentlichen Rechts in der NORD/LB“. Staatsvertrag § 13 Abs. 8 spricht von der „Trägerstellung der Bank“. Erfasst nach dem Vorbild der Berliner Sparkasse: unselbstständige Einheit mit Trägerschaft und organisatorischer Zuordnung, ohne Kapitalquote. Sie zählt nicht in den 37.
- **Weser-Elbe:** Träger auf beiden Seiten der Landesgrenze. Ein Mitglied ist eine Stiftung; dafür gibt es jetzt die Institutionsart „Stiftung“.
- **Burgdorf:** Am Stichtag selbstständig. Die Zusammenlegung zum 01.01.2026 belegt der Geschäftsbericht 2025 (PDF-S. 2); sie ist im Netz nur als Hinweis geführt.

Was geholfen hat:

- **Amtsblätter gesammelt laden und lokal durchsuchen.** Northeim folgt dem Muster `medien/dokumente/amtsblatt_NN_JJJJ.pdf`, Stade und Harburg verlinken Jahresordner (`dokumenteplus-…`).
- **Geschäftsberichte 2025** nennen bei sechs der acht Sparkassen den Träger. Der Bericht von Einbeck hat eine unbrauchbare Zeichencodierung und wurde am Seitenbild gelesen. Bei Bad Pyrmont führt der naheliegende Link zum Bericht 2022.
- **Bremische Portale** (`amtsblatt.bremen.de`, `gesetzblatt.bremen.de`, `transparenz.bremen.de`) antworteten mit 403. Verbandsordnung und Satzung stehen frei auf der [Seite des Zweckverbands](https://szv-wespa.netactive.de/); das hat erst die Belegprüfung gefunden.

Nebenwirkung: Mit dem größeren Netz bewegt sich die SRV im Browsertest „Entfernte Zwischengesellschaften rücken fließend heran“ fast senkrecht. Der Test maß nur waagerecht und misst jetzt den Weg in beiden Richtungen.

## Mitgliedskommunen der Zweckverbände (#48), Recherche am 24.12.2026

| Zweckverband            | Mitglieder | Belegt durch                                  | Anteile am Verband                                       |
| ----------------------- | ---------- | --------------------------------------------- | -------------------------------------------------------- |
| Scheeßel                | 11         | Verbandsordnung 2021, § 1 Abs. 1              | offen: nach Einwohnerzahlen, Festsetzung unbekannt       |
| Celle-Gifhorn-Wolfsburg | 4          | Geschäftsbericht 2025 der Sparkasse, PDF-S. 3 | 30 / 25 / 25 / 20 %, ebenda                              |
| Nienburg                | 13         | Geschäftsbericht 2025 der Sparkasse, PDF-S. 3 | offen                                                    |
| Oldenburg               | 8          | schon erfasst                                 | alle acht, Landkreis Ammerland, Haushalt 2026, PDF-S. 41 |
| Göttingen               | 2          | schon erfasst                                 | offen, siehe unten                                       |
| Hameln-Weserbergland    | 4          | schon erfasst                                 | offen                                                    |
| Stade-Altes Land        | 8          | schon erfasst                                 | offen                                                    |

Hinweise unterhalb der Belegschwelle:

- **Göttingen:** Der [Beteiligungsbericht 2025 der Stadt](https://www.goettingen.de/downloads/datei/ODc3YzYyMjIwMzRiOTYyMVNuek1ycG1kOWdKYU10cUF1M2RRZDg4S3U2SVcrT2tRdE91L1o3KzRPbGpIQURudklNbzRkaEJrYy9HZjNaSnFzZUEvU1R4Sy9TdjdoSmZJZDZBVm5DakZ6VlcrNmloVzk2QkNEQnMvU2xjSFdVTTZqaytLVThGUTQ1dmR3am5xZkJmaGR1TVdWcGxkdFA0U3M2QU1oQT09) nennt 50 % (PDF-S. 6 und 8), Angaben zum 31.12.2024 mit Redaktionsschluss 31.12.2025. Die Verbandsordnung vom 29.10.2026 nennt je 50 %. Die Fassung vom 19.08.2024 ist nicht mehr abrufbar. Beides steht als Hinweis an den Beziehungen.
- **Oldenburg:** Die Anteile stehen im [Beteiligungsbericht im Haushalt 2026 des Landkreises Ammerland](https://ammerland.de/media/custom/3047_1127_1.PDF?1772023148=), Abschnitt 3.8. Der Link leitet auf `www.` weiter; dort folgen (`curl -L`). Gedruckte Summe 99,99 %. Ältere Stände in anderen Haushalten sind damit überholt und nicht erfasst.
- **Nienburg:** [Vorlage 11/128/2021 der Stadt](https://ratsinfo.nienburg.de/bineu/vo0050.php?__kvonr=50953) nennt dieselben 13 Mitglieder; die Verbandsordnung i. d. F. vom 18.10.2021 ist nur in der Gremieninfo einsehbar.
- **Hameln-Weserbergland:** Prozentwerte nur auf Wikipedia.

Ohne Treffer gesucht:

- Verbandsordnung Celle-Gifhorn-Wolfsburg vom 30.04.2019: Amtsblatt Gifhorn 2019 Nr. 4 bis 9, Amtsblatt Wolfsburg 2019. Das Ratsinformationssystem Celle hat nur einen Entwurf (BV/0098/19).
- Verbandsordnung Nienburg: Gefunden ist nur die [4. Änderung von 2025](https://www.weser-aue.de/downloads/datei/ODJlNzUxYjBkNzU2MzE3NnBXRkFNa1VCSjdlQllDSW9uWFNIYzljZ0JqMEZ4M3pVd0ZyQ0VUZVI5V21RS1RjOXd3RjJLaHVBRTQ1V1NKWkliem9hNG5DSzhSMDY4VFUwOVBrRTZldGZSc1NOQWlSODFJOW5IT0lXeThOSHRLeU9YV0N2ZGo1L2R3dHVVVk40RWZXSitlZU11cEJSR3VtWlVLY1RCRDhEcWdLVjRpd0J6cTRpeEVIcFE3dmlLeDNPd1h6NGFMWjF4dC9IZ1dpTA) aus „Die Harke“. Das Ratsinformationssystem des Landkreises antwortete mit 403.
- Stade-Altes Land: Das Online-Amtsblatt des Landkreises Stade beginnt 2020; die Jahresregister 2018 und 2019 des Landkreises Harburg nennen den Verband nicht.
- Hameln: Haushaltspläne 2025 und 2026 und Beteiligungsbericht 2021 der Stadt, Gesamtabschluss 2024 des Landkreises, Geschäftsbericht 2015 der Sparkasse.
