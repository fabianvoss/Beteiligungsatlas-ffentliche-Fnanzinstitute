# Sachsen-Anhalt zum 31.12.2025

Stand der Recherche: 24.12.2026. Tickets #89 und #42. Die Belege mit Seite und Auszug stehen in `data/sachsen-anhalt-2025-12-31.json`.

## Grundgesamtheit

Zwölf Sparkassen, alle im OSV: DSGV-Rangliste 2025 und OSV-Jahresbericht 2025 (S. 51–53) nennen dieselben zwölf. Abgleich in `data/universe/sparkassen-sachsen-anhalt-2025-12-31.json`.

Fusionen: Um den Stichtag wurde keine gefunden (beide Listen, Websuche). Ältere Schritte, soweit sie die heutigen Institute betreffen:

| Sparkasse         | Zeitpunkt                  | Beleg                                                                                                              |
| ----------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| MagdeBurg         | 2021                       | Lagebericht 2025, S. 26 (im Datenbestand); der Zweckverband wurde laut Landesverwaltungsamt im März 2021 genehmigt |
| Saalesparkasse    | 30.12.2007                 | Öffentlich-rechtliche Vereinbarung vom 05.12.2007, § 1 Abs. 1                                                      |
| Börde             | 01.07.2008                 | Satzung des Landkreises Börde                                                                                      |
| Mansfeld-Südharz  | 01.07.2008                 | Satzung der Sparkasse                                                                                              |
| Salzlandsparkasse | 2009, nur aus Suchtreffern | Die Satzung beim Salzlandkreis weist automatisierte Abrufe ab; nicht im Datenbestand                               |

## Aufnahme

| Fall                                                               | Entscheidung      | Grund                                                                                                                      |
| ------------------------------------------------------------------ | ----------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Investitionsbank Sachsen-Anhalt                                    | aufgenommen       | Förderinstitut; Trägerkapital beim Land                                                                                    |
| Bürgschaftsbank Sachsen-Anhalt: OSV und ÖSA Feuer                  | ergänzt           | stehen in der Gesellschafterliste neben der NORD/LB                                                                        |
| Mittelständische Beteiligungsgesellschaft Sachsen-Anhalt           | aufgenommen       | verbindet NORD/LB und ÖSA Feuer                                                                                            |
| Weitere Gesellschafter beider Gesellschaften                       | nicht aufgenommen | Banken, Kammern und Verbände ohne eigene Erfassung; OSV ist bei der MBG nicht gelistet                                     |
| Investitionsbank als Gesellschafterin von Bürgschaftsbank oder MBG | keine Beziehung   | steht in keiner der beiden Listen                                                                                          |
| ÖSA Feuer und Leben: Sparkassen oder Verbände aus dem Land         | keine Beziehung   | Trägerin zu 100 % ist die Landschaftliche Brandkasse Hannover (SFCR 2025, Geschäftsbericht 2025, bereits erfasst)          |
| Förderservice GmbH der Investitionsbank                            | nicht aufgenommen | Servicetochter, keine Bank; **zu prüfen**, falls die Servicegesellschaften der Förderbanken gleich behandelt werden sollen |
| Träger als Mitglieder des OSV (§ 1 Abs. 2 der Satzung)             | nicht erfasst     | der Auftrag nennt die Mitgliedschaft der Sparkassen                                                                        |

## Modellentscheidungen

- Die frühere „Investitionsbank Sachsen-Anhalt – Anstalt der NORD/LB“ ist kein eigener Knoten. Sie steht als Alias und als befristeter Kontext beim heutigen Institut, weil zum Stichtag keine Beziehung der früheren Einheit mehr gilt.
- Bei der ursprünglichen Recherche war die amtliche Fassung des Errichtungsgesetzes nicht abrufbar. Deshalb diente zunächst die Wiedergabe bei Lexaris als Beleg. Der Gesetzentwurf (Drs. 8/144) weicht im Wortlaut von § 1 ab. [#43](foerderinstitute.md#investitionsbank-sachsen-anhalt) übernimmt den [amtlichen Scan](https://www.ib-sachsen-anhalt.de/fileadmin/user_upload/Dokumente/Gesetze/IB-ErrG_GVBl-2021-598.pdf#page=2) und belegt das Trägerkapital von 100 Mio. EUR mit der Bilanz 2025.
- Quoten aus dem Beteiligungsbericht des Landes 2021 (Stand 31.12.2021) stehen nur in der Anmerkung, nicht als Quote zum Stichtag.
- Verbandsanteile an OSV und SBV sind nur mit Wert zum 31.12.2025 als Quote geführt. Ältere Werte stehen beim Institut oder im offenen Punkt.
- Die Gesellschafterlisten von Bürgschaftsbank und MBG sind undatiert (Stand der Seiten 2024 und 2026).
- Sparkasse MagdeBurg: Die Anteile von 2,62 % (OSV) und 12,68 % (SBV) stammen aus dem Anteilsbesitz des Jahresabschlusses 2025.
- Saalesparkasse: Die Vereinbarung von 2007 verteilte die Ausschüttungen 45 % (Saalekreis) zu 55 % (Halle). Seit 18.02.2015 gilt nach der Änderung vom 31.07.2015 das jährliche Geschäftsvolumen je Trägergebiet. Deshalb steht keine Quote, nur der Schlüssel in der Anmerkung.
- Saalesparkasse und SBV: Der Beteiligungsbericht Halle 2024 nennt 20,43 % (PDF-S. 669). Eine Beziehung ist nicht erfasst, weil jede Beziehung einen Beleg zum Stichtag braucht und keiner gefunden wurde (auch kein Beteiligungsbericht 2025 der Stadt). Der Offenlegungsbericht 2022 nennt mittelbare Beteiligungen über den SBV.
- Harz (Lagebericht 2018, S. 5) und Wittenberg (Lagebericht 2017, mittelbare Beteiligungen innerhalb des SBV) zeigen eine Beteiligung nur für ältere Jahre; der Jahresabschluss 2025 der Harzsparkasse nennt keinen SBV. Für Anhalt-Bitterfeld war der Offenlegungsbericht 2020 in der abgerufenen Datei nicht lesbar. Keine der drei Beziehungen ist erfasst.
- Sparkasse MagdeBurg, ältere Werte am SBV: 13,01 % (Jahresabschluss 2021) und 12,40 % (2024). Die Belegprüfung nennt außerdem 9,58, 12,90 und 12,65 % für weitere Jahre von 2020 bis 2024; diese drei sind hier nicht nachgesehen.
- Die Trägerschaft von Altmark West und Stendal stützt der OSV-Jahresbericht 2025; die eigenen Belege der Institute sind von 2015 und stehen als Kontext.

## Offene Punkte und wo gesucht wurde

| Offen                                                                                                                                                       | Gesucht                                                                                                                                                                                                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Anteile am Zweckverband MagdeBurg. 73,5 % (Magdeburg) und 26,5 % (Jerichower Land) sind nur aus Suchtreffern bekannt und nicht erfasst                      | Verbandssatzung (lkjl.de, `/de/datei/download/id/7968`) und 1. Änderungssatzung (`id/68398`): Verbindungsabbruch und 503 bei allen Versuchen. Jahresabschlüsse 2021, 2024 und 2025 der Sparkasse, Amtsblatt-Seite und Beteiligungsseite der Stadt Magdeburg, Pressemitteilung des Landesverwaltungsamts, Websuche |
| Anteile am SBV zum 31.12.2025 außer MagdeBurg; SBV-Satzung                                                                                                  | Beteiligungsberichte Halle 2023 und 2024, Lageberichte Harz 2018 und Wittenberg 2017, Jahresabschluss 2025 der Harzsparkasse, Jahresabschlüsse auf den Websites der Sparkassen, Websuche nach der Satzung                                                                                                         |
| Anteile am OSV zum 31.12.2025 außer MagdeBurg                                                                                                               | Satzung des OSV (§ 5 nennt nur den Maßstab), OSV-Jahresbericht 2025, Jahresabschlüsse wie oben; Halle 2024: Saalesparkasse 4,24 % (31.12.2024)                                                                                                                                                                    |
| Träger und Satzung Salzland                                                                                                                                 | Träger nach OSV-Jahresbericht. salzlandkreis.de weist den Abruf ab (403); die Satzung liegt dort unter `/verwaltung-politik/satzungen/salzlandsparkasse/satzungsalzlandsparkasse.pdf`. Sitz Staßfurt nach Impressum und OSV-Jahresbericht; die DSGV-Rangliste nennt Bernburg                                      |
| Sitz Börde: Die DSGV-Rangliste nennt Haldensleben, Satzung 2008 und Impressum Oschersleben. Ein Jahresabschluss 2025 wurde auf ksk-boerde.de nicht gefunden | Kreisrecht des Landkreises Börde, Impressum                                                                                                                                                                                                                                                                       |
| Satzungen Stendal, Altmark West, Wittenberg, Saalesparkasse                                                                                                 | Kreisrecht Wittenberg, Ratsinformationssystem Halle, Websuche; landkreis-stendal.de weist den Abruf ab (403)                                                                                                                                                                                                      |
| Aktuelle Anteile an Bürgschaftsbank und MBG; neuere Landesberichte                                                                                          | Beteiligungsberichte des Landes: die Seite des Ministeriums liefert ohne Skript keinen Link zum Bericht 2024; NORD/LB nennt für 2025 nur die Bürgschaftsbank (20,36 %)                                                                                                                                            |
| Jahresabschluss 2022 der IB (#42), Errichtungsgesetz in #43 nachgetragen                                                                                    | ib-sachsen-anhalt.de antwortete bei allen Versuchen mit 503 (Wartung); landesrecht.sachsen-anhalt.de brach die Verbindung ab. Ersatz: NORD/LB AöR, Geschäftsbericht 2023, S. 20                                                                                                                                   |
| Stimm- und Organrechte, Haftungsumfang                                                                                                                      | nicht untersucht                                                                                                                                                                                                                                                                                                  |

Web-Archive sind in dieser Umgebung gesperrt und wurden nicht als Quelle genutzt.

## Belegabgleich am 2026-12-24

`pnpm belege` meldet zwei Auszüge aus der Vereinbarung zur Saalesparkasse (`halle-oerv-2007`, PDF-S. 1 und 2) als nicht gefunden. Beide stehen im Seitenbild wörtlich; die Textebene des Scans liest einzelne Zeichen falsch.
