# Sachsen-Anhalt zum 31.12.2025

Stand der Recherche: 24.12.2026. Tickets #89 und #42. Die Belege mit Seite und Auszug stehen in `data/sachsen-anhalt-2025-12-31.json`.

## Grundgesamtheit

Zwölf Sparkassen, alle im OSV: DSGV-Rangliste 2025 und OSV-Jahresbericht 2025 (S. 51–53) nennen dieselben zwölf. Abgleich in `data/universe/sparkassen-sachsen-anhalt-2025-12-31.json`.

Fusionen: Um den Stichtag wurde keine gefunden (beide Listen, Websuche). Ältere Schritte, soweit sie die heutigen Institute betreffen:

| Sparkasse         | Zeitpunkt                  | Beleg                                                                                                                     |
| ----------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| MagdeBurg         | 2021                       | Lagebericht 2025, S. 26 (im Datenbestand); der Zweckverband wurde laut Landesverwaltungsamt im März 2021 genehmigt        |
| Saalesparkasse    | Ende 2007                  | Entwurf der öffentlich-rechtlichen Vereinbarung, Ratsinformationssystem Halle, Vorlage IV/2007/06813; kein Beschlussstand |
| Börde             | 01.07.2008                 | Satzung des Landkreises Börde                                                                                             |
| Mansfeld-Südharz  | 01.07.2008                 | Satzung der Sparkasse                                                                                                     |
| Salzlandsparkasse | 2009, nur aus Suchtreffern | Die Satzung beim Salzlandkreis weist automatisierte Abrufe ab; nicht im Datenbestand                                      |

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
- Das Errichtungsgesetz ist nach der Wiedergabe von Lexaris zitiert (private Sammlung). Die amtliche Fassung (GVBl. LSA 2021 S. 598) war nicht abrufbar. Der Gesetzentwurf (Drs. 8/144) weicht im Wortlaut von § 1 ab.
- Quoten aus dem Beteiligungsbericht des Landes 2021 (Stand 31.12.2021) stehen nur in der Anmerkung, nicht als Quote zum Stichtag.
- Verbandsanteile an OSV und SBV sind nur mit Wert zum 31.12.2025 als Quote geführt. Ältere Werte stehen beim Institut oder im offenen Punkt.
- Die Gesellschafterlisten von Bürgschaftsbank und MBG sind undatiert (Stand der Seiten 2024 und 2026).
- Sparkasse MagdeBurg: Die Anteile von 2,62 % (OSV) und 12,68 % (SBV) stammen aus dem Anteilsbesitz des Jahresabschlusses 2025.
- Die Trägerschaft von Altmark West und Stendal stützt der OSV-Jahresbericht 2025; die eigenen Belege der Institute sind von 2015 und stehen als Kontext.

## Offene Punkte und wo gesucht wurde

| Offen                                                                                                                                                                                                                   | Gesucht                                                                                                                                                                                                                                                                              |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Anteile am Zweckverband MagdeBurg. Suchtreffer nennen 73,5 % (Magdeburg) und 26,5 % (Jerichower Land) aus der Verbandssatzung beim Landkreis Jerichower Land; die Datei brach bei jedem Abruf ab, deshalb nicht erfasst | lkjl.de (mehrfach, Verbindungsabbruch und 503), Jahresabschlüsse 2021, 2024 und 2025 der Sparkasse, Amtsblatt Magdeburg 22/2022, Pressemitteilung des Landesverwaltungsamts, Websuche                                                                                                |
| Anteile am SBV zum 31.12.2025 außer MagdeBurg; SBV-Satzung                                                                                                                                                              | Beteiligungsbericht Halle 2023 (19,76 %, Saalesparkasse) und Kurzbericht 2024, Lageberichte Harz 2018 und Wittenberg 2017 (Beteiligung ohne Quote), Abruf üblicher Dateinamen für Jahres-, Lage- und Offenlegungsberichte auf den Websites der Sparkassen, Websuche nach der Satzung |
| Anteile am OSV zum 31.12.2025 außer MagdeBurg                                                                                                                                                                           | Satzung des OSV (§ 5 nennt nur den Maßstab), OSV-Jahresbericht 2025, Jahresberichte wie oben; Halle 2023: Saalesparkasse 4,07 %                                                                                                                                                      |
| Träger von Salzland, Satzung und Sitz                                                                                                                                                                                   | Träger nach OSV-Jahresbericht. salzlandkreis.de weist den Abruf ab (403); die Satzung liegt dort unter `/verwaltung-politik/satzungen/salzlandsparkasse/satzungsalzlandsparkasse.pdf`. Offenlegungsberichte 2022–2024 ohne Sitzangabe                                                |
| Sitz Börde: Die DSGV-Rangliste nennt Haldensleben, Satzung 2008 und Impressum Oschersleben                                                                                                                              | Kreisrecht des Landkreises Börde, Impressum                                                                                                                                                                                                                                          |
| Satzungen Stendal, Altmark West, Wittenberg, Saalesparkasse (beschlossene Fassung)                                                                                                                                      | Kreisrecht Wittenberg, Ratsinformationssystem Halle, Websuche; landkreis-stendal.de weist den Abruf ab (403)                                                                                                                                                                         |
| Aktuelle Anteile an Bürgschaftsbank und MBG; neuere Landesberichte                                                                                                                                                      | Beteiligungsberichte des Landes: die Seite des Ministeriums liefert ohne Skript keinen Link zum Bericht 2024; NORD/LB nennt für 2025 nur die Bürgschaftsbank (20,36 %)                                                                                                               |
| Amtliche Fassung des IB-Errichtungsgesetzes und Jahresabschluss 2022 der IB (#42 nennt beide)                                                                                                                           | ib-sachsen-anhalt.de antwortete bei allen Versuchen mit 503 (Wartung); landesrecht.sachsen-anhalt.de brach die Verbindung ab. Ersatz: NORD/LB AöR, Geschäftsbericht 2023, S. 20                                                                                                      |
| Stimm- und Organrechte, Haftungsumfang                                                                                                                                                                                  | nicht untersucht                                                                                                                                                                                                                                                                     |

Web-Archive sind in dieser Umgebung gesperrt und wurden nicht als Quelle genutzt.
