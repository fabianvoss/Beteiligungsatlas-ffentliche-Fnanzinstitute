# Rheinland-Pfalz (#33)

**Zwischenstand 28.12.2026: Grundgesamtheit abgeglichen; Paket 1 erfasst, unabhängige Prüfung und übrige Pakete offen.** Stichtag 31.12.2025. Nicht zur Veröffentlichung vorgesehen, solange die vollständige Erfassung und unabhängige Belegprüfung fehlen.

## Grundgesamtheit

Die [DSGV-Rangliste 2025](https://www.dsgv.de/uploads/Sparkassenrangliste_2025_fuer_DSGV_de_f459b6667b.pdf) enthält genau 20 Einträge mit Kürzel SVRP. Sämtliche 20 Institute entsprechen der [Mitgliedsliste des SVRP](https://www.sv-rlp.de/s-finanzgruppe/sparkassen), abgerufen 28.12.2026; dort hat die Rheinhessen Sparkasse zwei Standorte (Mainz und Worms), aber nur eine Identität. Das [Landeswirtschaftsministerium](https://mwtek.rlp.de/themen/wirtschaftszweige/sparkassen) nennt ebenfalls 20 Sparkassen und zusätzlich das Geschäftsgebiet der in Hessen erfassten Nassauischen Sparkasse im Rhein-Lahn-Kreis und Westerwaldkreis. Keine Abweichung im Mitgliederbestand zwischen Stichtag und aktuellem Verzeichnis festgestellt; die Rechtsform und Fusionen sind bei der Einzelprüfung zu belegen. Die Tabelle gibt Namen, Sitz und Rang aus der Rangliste wieder, nicht die endgültigen Kurz- oder Firmennamen des Atlas.

| Paket | Rang | Institut | Sitz laut Rangliste | PDF-S. | Status |
| --- | ---: | --- | --- | ---: | --- |
| 1 | 189 | Kreissparkasse Ahrweiler | Bad Neuenahr-Ahrweiler | 5 | erfasst, Prüfung offen |
| 1 | 249 | Kreissparkasse Birkenfeld | Idar-Oberstein | 6 | erfasst, Prüfung offen |
| 1 | 255 | Kreissparkasse Bitburg-Prüm | Bitburg | 6 | erfasst, Prüfung offen |
| 1 | 234 | Kreissparkasse Kusel | Kusel | 6 | erfasst, Prüfung offen |
| 1 | 193 | Kreissparkasse Mayen | Mayen | 5 | erfasst, Prüfung offen |
| 2 | 224 | Kreissparkasse Rhein-Hunsrück | Simmern | 6 | offen |
| 2 | 300 | Kreissparkasse Vulkaneifel | Daun | 7 | offen |
| 2 | 63 | Rheinhessen Sparkasse | Worms | 2 | offen |
| 2 | 277 | Sparkasse Donnersberg | Rockenhausen | 7 | offen |
| 2 | 82 | Sparkasse Kaiserslautern | Kaiserslautern | 2 | offen |
| 3 | 79 | Sparkasse Koblenz | Koblenz | 2 | offen |
| 3 | 158 | Sparkasse Mittelmosel Eifel Mosel Hunsrück | Bernkastel-Kues | 4 | offen |
| 3 | 188 | Sparkasse Neuwied | Neuwied | 5 | offen |
| 3 | 108 | Sparkasse Rhein-Haardt | Bad Dürkheim | 3 | offen |
| 3 | 96 | Sparkasse Rhein-Nahe | Bad Kreuznach | 3 | offen |
| 4 | 84 | Sparkasse Südpfalz | Landau | 2 | offen |
| 4 | 177 | Sparkasse Südwestpfalz | Pirmasens | 5 | offen |
| 4 | 83 | Sparkasse Trier | Trier | 2 | offen |
| 4 | 72 | Sparkasse Vorderpfalz | Ludwigshafen a. Rh. | 2 | offen |
| 4 | 121 | Sparkasse Westerwald-Sieg | Bad Marienberg | 3 | offen |

## Einarbeitung und Übergabe

Vier bereits im Saarland-Paket vorhandene Identitäten wiederverwenden: `kreissparkasse-birkenfeld`, `ksk-kusel` (Regionalverbandsdaten, bereits im Saarland referenziert), `sparkasse-donnersberg`, `sparkasse-kaiserslautern`. Nassauische Sparkasse (`nassauische-sparkasse`) bleibt im Hessen-Paket erfasst. Vor jeder neuen Institution alle Daten nach Namen, Kurzname, Alias und Sitz prüfen. Weitere Pakete: oben Paket 2–4, anschließend ISB, Bürgschaftsbank, MBG. Quellen, Belege und offene Suchorte je Institut dokumentieren. Unvollständige Fassung nicht in composeSnapshot einbinden; erst vollständige Grundgesamtheit, separate unabhängige Belegprüfung, Einarbeitung und Codeprüfung, grüne CI und Merge. Nächster Schritt: Paket 1 unabhängig prüfen und offene Quoten nachsuchen, dann Paket 2 erheben.

## Paket 1

Alle fünf Sparkassen sind von einem Landkreis unmittelbar getragen, kein Zweckverband. Der Landkreis Mayen-Koblenz sitzt in Koblenz, nicht in Mayen; Landkreis Birkenfeld in Birkenfeld, nicht Idar-Oberstein. Die Sitze der fünf Landkreise stammen aus dem GV100AD zum 31.12.2025; Orte in der globalen Sitzdatei ergänzt. Der SVRP hat nach § 3 seiner Satzung Sparkassen und Träger als Mitglieder, Stammkapitalbeteiligungen aber nur der Mitgliedssparkassen (§ 6 Abs. 2). Die bereits in den Regionalverbandsdaten vorhandene Beziehung `ksk-kusel-mitglied-svrp` wurde ergänzt, nicht gedoppelt.

| Sparkasse | Unmittelbarer Träger | Einzelanteil SVRP | Primäre Fundstelle |
| --- | --- | ---: | --- |
| Ahrweiler | Landkreis Ahrweiler | offen | [Satzung § 1](https://kreis-ahrweiler.de/wp-content/uploads/2021/03/Satzung_Kreissparkassen.pdf); [2025 Kurzabschluss](https://www.kreissparkasse-ahrweiler.de/content/dam/myif/ksk-ahrweiler/work/dokumente/pdf/allgemein/GB%202025_finale%20Version.pdf?n=true), PDF-S. 19 ff. |
| Birkenfeld | Landkreis Birkenfeld | offen | [Satzung § 1](https://www.landkreis-birkenfeld.de/city_info/display/dokument/show.cfm?id=354251&region_id=310), [Impressum](https://www.ksk-birkenfeld.de/de/home/toolbar/impressum.html) |
| Bitburg-Prüm | Eifelkreis Bitburg-Prüm | 2,32 % | [2025 Geschäftsbericht](https://www.kskbitburg-pruem.de/content/dam/myif/sk-bitburg-pruem/work/dokumente/pdf/allgemein/geschaeftsbericht.pdf?n=true), PDF-S. 18, 32 |
| Kusel | Landkreis Kusel | 2,86 % | [Jahresabschluss 2025](https://www.ksk-kusel.de/content/dam/myif/ksk-kusel/work/dokumente/pdf/geschaeftszahlen-berichte/Jahresabschluss_2025.pdf?stref=iconbox), PDF-S. 15, 28 |
| Mayen | Landkreis Mayen-Koblenz | 2,9 % | [Jahresabschluss 2025](https://www.kskmayen.de/content/dam/myif/ksk-mayen/work/dokumente/pdf/preise-leistungen/Ver%C3%B6ffentlichung%20Jahresabschluss%202025%20KSK%20Mayen.pdf?n=true), PDF-S. 14, 28; Seitenbild gelesen |

### Offene Punkte und konkrete Suchorte

- Ahrweiler: [Preise und Hinweise](https://www.kreissparkasse-ahrweiler.de/de/home/toolbar/preise-und-hinweise.html) verlinken nur den Geschäftsbericht mit Kurzabschluss (PDF-S. 19–24), dort kein Einzelbeteiligungsverzeichnis; die Vollfassung ist laut PDF im Bundesanzeiger veröffentlicht. 2025 [Kreishaushalt](https://kreis-ahrweiler.de/wp-content/uploads/2025/04/Haushalt_2025_Digital.pdf#page=19) vermerkt die Ausschüttung, keine Quote am SVRP. [Kreistag 10.10.2025](https://session.kreis-ahrweiler.de/biaw/getfile.php?id=90691&type=do#page=11) bestätigt Verwaltungsratswahl, keine Quote. Drittanbieter weisen 3,08 % aus älteren Abschlüssen aus, der Jahrgang und das Original 2025 sind noch abzugleichen, keine Übernahme ohne Primärbeleg. [Unternehmensregister](https://www.unternehmensregister.de/) und aktuelle Amtsblätter sowie vollständigen Beteiligungsbericht noch direkt prüfen (Suchmaschinenabfrage lieferte keinen direkten Vollabschluss).
- Birkenfeld: Die [Geschäftsentwicklung 2025](https://www.ksk-birkenfeld.de/content/dam/myif/ksk-birkenfeld/work/dokumente/pdf/allgemein/Gesch%C3%A4ftsentwicklung_2025.pdf?stref=textbox) nennt auf S. 1 die Gesamtsumme der Beteiligungen, keinen Einzelanteil und verweist auf den Anhang. Die [Publikationsseite](https://www.ksk-birkenfeld.de/de/home/ihre-sparkasse/geschaeftsberichte-und-sonstige-publikationen.html?n=true&stref=hnav) listet die Geschäftsentwicklung und Offenlegungsberichte 2024–2021, keinen vollständigen Abschluss 2025. [Preise und Hinweise](https://www.ksk-birkenfeld.de/de/home/toolbar/preise-und-hinweise.html) ohne Geschäftsbericht; [Landkreis-Bekanntmachung](https://www.landkreis-birkenfeld.de/Leben-im-Landkreis/Jugend-2-Familie.htm/Bekanntmachungen?record_id=30154) enthält Satzung, keine SVRP-Quote. Vollabschluss 2025 im Unternehmensregister, Kreis-RIS, Amtsblatt und Beteiligungsbericht noch direkt nachprüfen; Suchmaschinenabfrage lieferte keinen direkten Vollabschluss. Birkenfelder Landesbank ist satzungsmäßiger Namenszusatz, kein eigener Rechtsträger; vorhandene Kennung `kreissparkasse-birkenfeld` behalten, bei Einarbeitung Namen, Alias und Form im Saarland-Datensatz nachtragen.
- Keine Näherungsquoten aus Bilanzsummen; SVRP § 6 setzt Einzelanteile nach Beschluss auf einem anderen Bemessungsstichtag fest. Mayen auf eine Dezimalstelle veröffentlicht (quotePrecision 10 Basispunkte).
- Neue Daten bleiben bis zur gesamten Erfassung unkomponiert; Paket 1 hat keine Tests für vollständige Grundgesamtheit aktiviert. Nächste Sitzung prüft Originale einschließlich neuerer Quellen und die offenen Punkte. Danach Paket 2. 

- Unternehmensregister direkt am 28.12.2026 per Firmenname „Kreissparkasse Ahrweiler“ gesucht: Vollabschluss 01.01.–31.12.2025 im Trefferverzeichnis vorhanden, Veröffentlichung 07.08.2026, HRA 12864 Koblenz. Abruf der Veröffentlichung endet in einer Sicherheitsabfrage (Fox-Captcha, nicht gelöst). Die 2025er Quote bleibt daher offen; kein Umweg um die Sperre. Für Birkenfeld im Register HRA 11696 Bad Kreuznach suchen; Zugang zur Veröffentlichungsansicht ebenfalls von Sicherheitsabfrage abhängig. Amtsblatt des Landkreises Birkenfeld: https://www.landkreis-birkenfeld.de/News/Amtsblatt.htm (Jahresarchiv 2025 vorhanden, noch nicht vollständig durchsucht).
