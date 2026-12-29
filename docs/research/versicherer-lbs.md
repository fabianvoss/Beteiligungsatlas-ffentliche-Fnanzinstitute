# Bundesweiter Abgleich öffentliche Versicherer und LBS (#26)

Stichtag 31.12.2025; Abruf 29.12.2026. **Erfassung, nicht freigegeben.** Ausgangsbestand einschließlich RLP #160, Bayern #161 und BW #162, BW-Head `29dbca9bb69203427704d7334bcf45e833e2d6bb`. Keine Aktivierung einzelner Pakete. Identitätssuche in allen kumulierten Datendateien; nicht nur in main. Vor Übernahme nach Main-Merges wiederholen.

## Soll-Ist-Grundgesamtheit

Ausgangsquellen: [VöV-Übersicht](https://www.voev.de/oeffentliche-versicherer/), [regionale Karte](https://www.voev.de/oeffentliche-versicherer/die-versicherer-der-sparkassen/), [Unternehmensporträts mit Geschäftszahlen 2025](https://www.voev.de/zahlen/unternehmensportraets/) (acht Erstversicherungsgruppen, keine vollständigen Konzernlisten), [Beteiligungen und Trägerschaften](https://www.voev.de/zahlen/beteiligungen-und-traegerschaften/) (undatierte aktuelle Tabelle, nicht als Stichtagsanteil übernehmen). Gruppenbezeichnung ist nicht selbst ein weiterer Rechtsträger. Die folgende Übersicht ist der initiale Identitätsabgleich gegen die vollständigen Länderpakete. Noch keine abschließende Prüfung aller Konzernlisten.

| VöV-Gruppe | Identitäten im Bestand | Lücken / Abgrenzung |
| --- | --- | --- |
| Konzern Versicherungskammer | vkb, bayerische-landesbrandversicherung, bayerischer-versicherungsverband, saarland-feuerversicherung, feuersozietaet-bb, union-reiseversicherung, bavariadirekt, bayern-versicherung-leben, bayerische-beamtenkrankenkasse, union-krankenversicherung, vkb-konzern-rueck, consal | Alle elf im Porträt genannten Versicherungsträger vorhanden; vkb-pensionskasse zusätzlich aus Jahresbericht. SAARLAND-Leben nur Marke. Reste VBG und Consal erneut prüfen: aktuelle VöV-Tabelle Consal 70,11 %, Konzernbild 2025 71,40 %. Keine Fortschreibung des späteren Werts. |
| Provinzial Konzern | provinzial-holding, provinzial-versicherung, provinzial-nord-brandkasse, hamburger-feuerkasse, provinzial-lebensversicherung | Lippische Landesbrandversicherung AG, Sparkassen DirektVersicherung AG, ProTect Versicherung AG, andsafe AG und unmittelbare Zwischenholding Provinzial Beteiligungsgesellschaft mbH fehlen. OCC Assekuradeur und Asset Management als Vermittler/Vermögensmanager prüfen, nicht automatisch als Versicherer. Alte Provinzial-Marken keine weiteren Träger. neue leben Holding und Pensionskasse vorhanden; übrige Rechtsträger und tatsächliche 2025er Mehrheitsbeziehungen gesondert untersuchen. |
| SV SparkassenVersicherung | sv-holding-stuttgart, sv-gebaeude, sv-leben | SV Rückversicherung S.A. fehlt; SV Pensionsfonds AG gesondert nach Rechtsstatus/Aufnahmekriterium prüfen, SV Informatik nur bei eigenständiger Verbundfunktion. Keine Überschreibung der im BW-Paket belegten rechtlichen Kapitalstruktur durch gerundete spätere VöV-Werte. |
| Versicherungsgruppe Hannover | landschaftliche-brandkasse-hannover, oldenburgische-landesbrandkasse, oesa-feuer, provinzial-leben-hannover, oesa-leben, provinzial-pensionskasse-hannover, provinzial-kranken-hannover, alte-oldenburger-kranken | Alle acht im Porträt genannten Versicherer vorhanden; oeffentliche-leben-oldenburg sowie alte-oldenburger-vvag aus der Trägertabelle ebenfalls im Bestand. ÖVB Bremen Vertriebsmarke, kein neuer Rechtsträger. |
| Sparkassen-Versicherung Sachsen | sv-holding-dresden, sv-sachsen-allgemeine, sv-sachsen-leben, sv-pojistovna | Alle vier vorhanden; Deutsche Rück/ÖRAG-Vernetzung gesondert. |
| Öffentliche Versicherung Braunschweig | oevb-sach, oevb-leben | Beide AöR vorhanden, nicht mit Bremer ÖVB-Marke verwechseln. |
| Badischer Gemeinde-Versicherungs-Verband | Keine der drei Versichereridentitäten | Badischer Gemeinde-Versicherungs-Verband (KöR), BGV-Versicherung AG, Badische Rechtsschutzversicherung AG fehlen vollständig. BGV Immobilien Verwaltung GmbH, Immobilien GmbH & Co. KG und Vertriebs- und Service GmbH nicht selbst als Versicherer ausgewiesen; nur bei eigenständigem Aufnahmekriterium, nicht allein wegen Konzernzugehörigkeit. |
| Ostfriesische Landschaftliche Brandkasse | ostfriesische-brandkasse | Vorhanden. |

Für VöV-Gemeinschaften: Deutsche Rück, VöV Rück, ÖRAG, Consal und ihre Versicherer sind im Bestand. DR Swiss und Deutsche Assistance Versicherung AG fehlen; S-PensionsManagement, Sparkassen Pensionskasse/Pensionsfonds, ÖBAV auf Rechtsform und qualifizierende Pfade überprüfen. Weitere in Übersicht/Trägertabelle genannte Dienstleister als #28-Folge prüfen: D.R.S., Deutsche Assistance Service, DA Shared Service, CyCo, S-Markt & Mehrwert, Reha Assist, idf, IFS e.V./IFS Umwelt und Sicherheit, ivv, OEV, Elementa (Projekt), Verband öffentlicher Versicherer e.V. (Mitgliedschaften statt Kapital). Nicht automatisch alle Dienstleister als Versicherer zählen. Der vollständige Konzernlistenabgleich verbleibt in den Folgepaketen.

## LBS

[DSGV Sparkassen-Finanzgruppe in Zahlen 2025, PDF-S. 1](https://finanzbericht.dsgv.de/downloads/SFG_in_Zahlen_2025.pdf#page=1), Organigramm mit Stichtag 31.12.2025, listet fünf Institute. [DSGV-LBS-Übersicht](https://www.dsgv.de/s-finanzgruppe/organisation-und-struktur/landesbausparkassen.html), [LBS-Übersicht](https://www.lbs.de/unternehmen/bausparkassen), [LBS-Gruppe Geschäftsjahr 2025](https://www.lbs.de/unternehmen/wir-als-gruppe) bestätigen fünf. Bundesgeschäftsstelle organisatorisch im DSGV, keine sechste Bausparkasse.

| Soll | Ist |
| --- | --- |
| LBS Süd | fehlt |
| LBS NordWest | lbs-nordwest |
| LBS NordOst | fehlt |
| LBS Hessen-Thüringen | lbs-hessen-thueringen (unselbstständig) |
| LBS Saar | lbs-saar (unselbstständig) |

## Serielle Arbeitspakete (keine parallele Bearbeitung desselben Bestands)

1. BGV (drei fehlende Versicherer, unmittelbare Halter und Mitgliedschaftsgrundlage; besonders wichtig als öffentliche Gruppe außerhalb S-Finanzgruppe). 
2. Provinzial (vier fehlende Versicherer und unmittelbare Zwischenholding); datiertes 2025er Organigramm, SFCR und Konsolidierungsliste.
3. SV Rück, SV Pensionsfonds und weitere noch fehlende qualifizierende Versicherer aus den Original-Konzernlisten (einschließlich neue leben, gegebenenfalls DR Swiss in Gemeinschaftspaket).
4. Deutsche Rück, VöV Rück, ÖRAG: genaue unmittelbare Halter und Zurechnungen, DR Swiss und Deutsche Assistance, keine Konzernanteile doppelt addieren. Bayern 25,10 % Deutsche Rück/ÖRAG nur nach Fußnoten, Sachsen Allgemeine 2,50 % bzw. 0,50 % prüfen. Zusätzliche Gemeinschaftsunternehmen zum #28-Abgleich abgrenzen.
5. LBS NordOst und Süd, alle fünf gegen 2025er Einzelabschlüsse und Rechtsgrundlagen prüfen. 
6. VBG-Anteilslücken neu suchen (Saarland-Notiz, Rheinland-Pfalz-Abschlüsse Rhein-Haardt/Trier und übrige bayerische/rheinland-pfälzische/saarländische Sparkassen); Consal-Stichtagskonflikte und übrige Abweichungen prüfen. 
7. Abschließender vollständiger Identitäts- und Abdeckungsabgleich, unabhängige Belegprüfung, frische Einarbeitung; erst dann Aktivierung/Test/Veröffentlichung. 

Aktuell nur Paket 1 begonnen.
