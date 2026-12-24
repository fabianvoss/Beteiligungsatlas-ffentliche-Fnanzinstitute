# Eigentümer hinter der Berliner Sparkasse zum 31.12.2025

Stand der Recherche: 24.12.2026. Ticket #109. Die Belege mit Seite und Auszug stehen in `data/berliner-sparkasse-2025-12-31.json`.

## Befund

- Kette: Berliner Sparkasse, BSK 1818 AG, BSK 1818 Holding AG (100 %), Erwerbsgesellschaft der S-Finanzgruppe mbH & Co. KG (100 %, schon erfasst). Weitere Aktionäre der Holding gibt es damit nicht.
- Kommanditist der Erwerbsgesellschaft ist der DSGV ö. K. (Versicherungskammer Bayern, Geschäftsbericht 2025; Sparkasse Göttingen, Lagebericht 2025). Seine Quote zum 31.12.2025 ist nicht veröffentlicht. „Einziger Kommanditist“ ist nur für 2012 belegt (Übertragungsbericht vom 05.03.2012, Ziff. [93]) und steht als Kontext.
- Der DSGV ö. K. hält den Anteil im Sondervermögen Berlin. Sparkassen und weitere sind daran unterbeteiligt (Frankfurter Sparkasse, Geschäftsbericht 2025).
- Komplementärin ohne Kapitalanteil ist die Regionalverbandsgesellschaft (schon erfasst).

## Was der DSGV ö. K. ist

Eine Körperschaft des öffentlichen Rechts in Berlin, vom DSGV e.V. zu unterscheiden (HSGV-Jahresbericht 2025 nennt beide nebeneinander, ebenso die SVBW-Satzung). 2012 war er nach seiner Satzung ein Zusammenschluss der Regionalverbände einschließlich der damaligen Landesbank Berlin; die Landesbanken gehören nur dem e.V. an. Er ist als eigene Institution erfasst.

Nach Treffern einer Websuche beruht die Körperschaft auf der Dritten Verordnung des Reichspräsidenten vom 06.10.1931. `gesetze-im-internet.de` brach den Abruf ab; die Rechtsgrundlage ist nicht erfasst.

## Aufnahme und Modellentscheidungen

- **Unterbeteiligungen** sind nicht als Beziehungen erfasst. Das Schema kennt nur Kapitalbeteiligungen und Rollen, und eine Kapitalbeteiligung an der Erwerbsgesellschaft wäre unmittelbar. Die Angaben stehen als Kontext an der Beziehung DSGV ö. K. → Erwerbsgesellschaft. Eine eigene Darstellung braucht eine Schemaentscheidung.
- **BSK 1818 AG am DSGV ö. K. (3,79 %):** Die Quote steht in der Anteilsbesitzliste 2025 (PDF-S. 101). Als Beziehung erfasst, schlösse sie mit dem Kommanditanteil einen Kreis bis zur BSK 1818 AG selbst, obwohl der Kommanditanteil im Sondervermögen der Unterbeteiligten liegt. Sie steht deshalb nur als Kontext an der Institution und wartet auf dieselbe Schemaentscheidung.
- **Mitglieder des DSGV ö. K.:** HSGV (Jahresbericht 2025) und SVBW (Satzung, Fassung 2020). Die 2001 festgeschriebenen 6,91 % und 8,5 % in der Anlage zur SVBW-Satzung verteilen Anteile zwischen den früheren Verbänden und sind nur Kontext.
- **UBB Vermögensverwaltungsgesellschaft** (Versicherungskammer Bayern 66 %): nicht aufgenommen, weil ihre Unterbeteiligung nicht darstellbar ist. **Zu prüfen** mit der Schemaentscheidung.
- **Frankfurter Sparkasse:** nicht erfasst, obwohl der Helaba-Anteil von 1,76 % nach der Liste nur mittelbar ist und zur Unterbeteiligung der Frankfurter Sparkasse passt (eigene Folgerung). Sie fällt voraussichtlich unter die Aufnahme von Töchtern; **zu prüfen**.
- **DSGV e.V.:** hält nichts an der Kette (Übertragungsbericht 2012; der Jahresabschluss 2025 des e.V. nennt keine Beteiligung an der Erwerbsgesellschaft).

## Veröffentlichte Angaben zu Unterbeteiligungen

Die Berichte nennen den Anteil teils „Beteiligung“, teils „Unterbeteiligung“. Dass die Sparkassen nicht selbst Kommanditisten sind, folgt aus der Beschreibung des Sondervermögens (Frankfurter Sparkasse) und aus dem Aufwendungsersatz gegenüber dem DSGV ö. K.

| Institution                     | Anteil     | Fundstelle (Bericht 2025) |
| ------------------------------- | ---------- | ------------------------- |
| Versicherungskammer Bayern, UBB | 2,62 %     | PDF-S. 60                 |
| Frankfurter Sparkasse           | 1,76 %     | PDF-S. 105                |
| Helaba (mittelbar)              | 1,76 %     | PDF-S. 341                |
| Sparkasse Bremen                | 1,1 %      | PDF-S. 56, Bild           |
| Sparkasse Holstein              | 0,6 %      | PDF-S. 56                 |
| Förde Sparkasse                 | 0,60 %     | PDF-S. 46, Bild           |
| Sparkasse Westholstein          | 0,34 %     | PDF-S. 50, Bild           |
| Kreissparkasse Kusel            | 0,17 %     | PDF-S. 15                 |
| Sparkasse Elmshorn              | 0,073275 % | PDF-S. 37                 |
| Stadtsparkasse Wedel            | 0,04 %     | PDF-S. 41                 |

Ohne Quote genannt (PDF-S. des Berichts 2025): Lübeck (6), LzO (13), Göttingen (8), Melle (8), Nordhorn (10), Barsinghausen (11, 15), Hameln-Weserbergland (11, 14), Osterode (7), Rotenburg Osterholz (10), Celle-Gifhorn-Wolfsburg (10), Weser-Elbe (19).

Eine Unterbeteiligung des OSV an „einer Erwerbsgesellschaft mbH & Co. KG“ ohne Namen nennen Uckermark, Niederlausitz, Spree-Neiße, Magdeburg, Mecklenburg-Schwerin, Uecker-Randow, Vorpommern und die Sachsen-Finanzgruppe. Die Gesellschaft ist nicht benannt, deshalb steht sie nicht an der Beziehung.

Die Zahlen ergeben zusammen nur einen kleinen Teil; der Rest ist nicht veröffentlicht. Nach dem Übertragungsbericht 2012 waren mehr als 400 Sparkassen beteiligt.

## Offene Punkte und wo gesucht wurde

| Offen                                                        | Gesucht und Ergebnis                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Kommanditquote des DSGV ö. K. und Liste der Unterbeteiligten | Jahresabschluss BSK 1818 AG 2025 und Halbjahresbericht zum 30.06.2025 (`berliner-sparkasse.de`): nicht darin. DSGV-Finanzbericht 2025 (`finanzbericht.dsgv.de/downloads/Finanzbericht_2025.pdf`): nicht darin. Konzernabschluss der Erwerbsgesellschaft: laut BSK-Anhang im Unternehmensregister, **nicht abgerufen** (`unternehmensregister.de`, `bundesanzeiger.de`; frühere Recherche: Volltext hinter Captcha). Websuche: nichts zum Stichtag                                                                                                                                                |
| Jahresabschluss der BSK 1818 Holding AG 2025                 | Websuche: kein Dokument gefunden; Unternehmensregister **nicht abgerufen**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Anteile der übrigen Verbände am DSGV ö. K.                   | HSGV-Jahresbericht 2025: Mitgliedschaft ohne Quote. Beteiligungsbericht des Regionalverbands Saarbrücken, Jahrgang 2023: SV Saar 2,74 % (anderer Stichtag, nicht erfasst); ein neuerer Jahrgang ist **nicht gesucht**. OSV-Jahresbericht 2025: nicht darin. Berichte von RSGV, SVWL, SVRP, SGVHT, SVN, SGVSH zum DSGV ö. K.: **nicht systematisch gesucht** (Websuche ohne Treffer). SVB: Website antwortet mit 403                                                                                                                                                                              |
| Landesbanken                                                 | Anteilsbesitz bzw. Berichte 2025 von LBBW, NORD/LB, BayernLB und SaarLB im Textlayer: keine Nennung; Helaba: 1,76 % mittelbar                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Sparkassen ohne Jahresabschluss im Bestand                   | Neu gesucht nur in Schleswig-Holstein: Holstein gefunden (0,6 %); Mittelholstein (Geschäftsbericht 2025, `spk-mittelholstein.de`): keine Anteilsliste mit der Erwerbsgesellschaft; Südholstein: Berichtsseite ohne auslesbare Datei; Nord-Ostsee, Herzogtum Lauenburg, Bordesholm: nicht gefunden. Für die übrigen erfassten Sparkassen ohne Bericht gelten die Suchen der Länderpakete (Notizen dort); sie wurden **nicht neu** auf diesen Anteil abgesucht. Ratsinformationssysteme, Amtsblätter und kommunale Beteiligungsberichte wurden für diesen Anteil **nicht systematisch** durchsucht |

Durchsucht wurden die abrufbaren Quellen des Bestands im Volltext, Bildseiten von Berichten per Texterkennung (ohne Satzungen und die Beteiligungsberichte von Rheinland-Pfalz, Hessen, Niedersachsen und Halle).
