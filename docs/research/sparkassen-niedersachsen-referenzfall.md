# Referenzfall Sparkasse Aurich-Norden (#29)

Recherche am 23.12.2026, Stichtag 31.12.2025. Die Belege stehen in [`data/sparkassen-niedersachsen-2025-12-31.json`](../../data/sparkassen-niedersachsen-2025-12-31.json), der Abgleich der Grundgesamtheit in [`data/universe/`](../../data/universe/sparkassen-niedersachsen-2025-12-31.json). Die unabhängige Prüfung steht noch aus.

## Warum Aurich-Norden

- Zwei Verbandsmitglieder, darunter eine Stadt: kleinster Fall mit Kommune, Zweckverband und Sparkasse.
- Die Verbandsordnung steht im Volltext im Amtsblatt. Die Neufassung vom 10.06.2026 hebt die Fassung vom 07.09.2016 ausdrücklich auf, damit ist deren Geltung am Stichtag belegt.
- Die Sparkassensatzung liegt im Ortsrecht der Stadt Norden, die Website der Sparkasse war abrufbar.

Verworfen: Sparkassenzweckverband Scheeßel (Verbandsordnung vom 02.11.2021 im Amtsblatt Rotenburg, elf Gemeinden, aber Website der Sparkasse nicht abrufbar) und Harburg-Buxtehude (in der Suche keine Verbandsordnung gefunden, Website nicht abrufbar).

## Was schwer zu finden war

- **Fassung am Stichtag.** Die Suche fand zuerst die Neufassung von 2026. Die ältere Fassung liegt unter einem anderen Pfad im Amtsblatt-Archiv.
- **Sparkassensatzung.** Nur eine Fassung mit dem Listendatum 04.11.2006, ohne Inkrafttreten und Änderungsstand.
- **Jahresabschluss 2025** der Sparkasse: auf ihrer Website nicht gefunden (Geschäftsberichte bis 2014, Offenlegungsberichte bis 2024).
- **Rechtsform der Sparkasse:** nur im undatierten Impressum, deshalb offen. Das Niedersächsische Sparkassengesetz wurde nicht ausgewertet; es dürfte die Frage für alle Sparkassen auf einmal beantworten.
- **Widerspruch:** Der Beteiligungsbericht 2026 des Landkreises Aurich (S. 167) nennt „Stadt Emden“ statt Stadt Norden. Nicht auf Berichte verlassen, ohne die Verbandsordnung zu lesen.

## Quellenarten

| Quelle                                            | Nutzen                                                                    |
| ------------------------------------------------- | ------------------------------------------------------------------------- |
| Verbandsordnung im Amtsblatt des Landkreises      | sehr gut: Mitglieder, Trägerschaft, Verbandsmitgliedschaft, Sitz, Geltung |
| Sparkassensatzung im Ortsrecht der Kommune        | gut für Träger und Sitz, Stand oft unklar                                 |
| Beteiligungsbericht des Landkreises               | gut als Gegenprobe, enthält Fehler                                        |
| DSGV-Rangliste 2025                               | gut: Name, Sitz und Verbandskürzel zum 31.12.2025                         |
| SVN-Seite Mitgliedssparkassen (Stand 01.01.2026)  | gut für den Abgleich, keine Träger                                        |
| Websites der Sparkassen                           | uneinheitlich; zwei von drei geprüften brachen die Verbindung ab          |
| „Sparkassen A–Z“ (PDF-Link des SVN aus der Suche) | unbrauchbar, lieferte eine Fehlerseite                                    |

## Grundgesamtheit

DSGV-Rangliste 2025: 36 Zeilen mit „SVN“ und die Weser-Elbe Sparkasse („HSGV/SVN“), zusammen 37. SVN-Liste zum 01.01.2026: 36 kommunale Sparkassen und die Braunschweigische Landessparkasse. Der Unterschied: Burgdorf fusionierte zum 01.01.2026 (geplant laut Pressemitteilung vom 08.10.2025) mit Hannover, war am Stichtag also noch eigenständig. Weitere Fusionen wurden nicht gesucht.

## Für #30

**Aufwand je Sparkasse** (Schätzung aus diesem einen Fall, Agentenzeit mit Belegerfassung): 5 bis 10 Minuten, wenn Verbandsordnung oder Satzung direkt auffindbar sind; 20 Minuten und mehr, wenn Amtsblätter mehrerer Jahrgänge durchsucht werden müssen oder die Website nicht antwortet. Für 36 weitere Sparkassen also grob 4 bis 10 Stunden, dazu die unabhängige Prüfung. Sinnvoll in Paketen von fünf bis acht.

**Schema:** trägt den Fall ohne Änderung. Sparkasse ist `Bank`, Zweckverband `Verband`, Landkreis und Stadt sind `Kommune`; Mitgliedschaft und Trägerschaft gibt es. Das Beteiligungsverhältnis im Zweckverband steht als Einordnung, weil ein `quote` eine Kapitalquote wäre.

**Dateilayout:** trägt, mit Ergänzungen.

- Alle Sparkassen können in dieselbe Datei. Sie wird bei rund 37 Fällen mehrere tausend Zeilen lang; eine Teilung in Fragmente je Paket geht mit `composeSnapshot`. `gaps` und die Abdeckungszeile müssen dann fortgeschrieben werden (`gaps` wird angehängt, nicht ersetzt).
- Die Universumsdatei hat noch keinen Lader. Der in #30 verlangte automatisierte Abgleich (Vollständigkeit, doppelte Identitäten) braucht einen, nach dem Muster von `loadRegionalOverview`.
- Offen zu entscheiden: Braunschweigische Landessparkasse (in der NORD/LB), Weser-Elbe (Träger auch aus Bremen) und Burgdorf (am Stichtag erfassen).
