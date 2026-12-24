# Eigentümer hinter der Berliner Sparkasse zum 31.12.2025

Stand der Recherche: 24.12.2026. Ticket #109. Die Belege mit Seite und Auszug stehen in `data/berliner-sparkasse-2025-12-31.json`.

## Befund

- Kette: Berliner Sparkasse, BSK 1818 AG, BSK 1818 Holding AG (100 %), Erwerbsgesellschaft der S-Finanzgruppe mbH & Co. KG (100 %, schon erfasst), Sondervermögen Berlin (Kommanditanteil, Quote offen). Weitere Aktionäre der Holding gibt es damit nicht.
- Rechtlicher Kommanditist der Erwerbsgesellschaft ist der DSGV ö. K. (Versicherungskammer Bayern, Geschäftsbericht 2025; Sparkasse Göttingen, Lagebericht 2025). Die Quote zum 31.12.2025 ist nicht veröffentlicht. „Einziger Kommanditist“ ist nur für 2012 belegt (Übertragungsbericht vom 05.03.2012, Ziff. [93]) und steht als Kontext.
- Der DSGV ö. K. hält den Anteil im Sondervermögen Berlin. Sparkassen und weitere sind daran unterbeteiligt (Frankfurter Sparkasse, Geschäftsbericht 2025, PDF-S. 105; Versicherungskammer Bayern, PDF-S. 60).
- Komplementärin der Erwerbsgesellschaft ist die Regionalverbandsgesellschaft (schon erfasst). Dass sie keinen Kapitalanteil hat, ist **nur für 2012** belegt (Übertragungsbericht, Ziff. [101]).

## Was der DSGV ö. K. ist

Eine Körperschaft des öffentlichen Rechts in Berlin, vom DSGV e.V. zu unterscheiden (HSGV-Jahresbericht 2025, PDF-S. 8, nennt beide nebeneinander, ebenso die SVBW-Satzung). 2012 war er nach seiner Satzung ein Zusammenschluss der Regionalverbände einschließlich der damaligen Landesbank Berlin. Dass die Landesbanken nur dem e.V. angehören, ist ebenfalls **nur für 2012** belegt. Er ist als eigene Institution erfasst.

Er hält die Hälfte der Anteile an der DekaBank (Jahresabschluss 2025, PDF-S. 3). Die Satzung der DekaBank nennt ihn als Träger (§ 2 Abs. 1, PDF-S. 3); die abrufbare Fassung ist vom 24.04.2026 und steht deshalb als Kontext. Eine ältere Fassung bei `epflicht-hessen.hebis.de` antwortet mit 403. Die DekaBank selbst wird nicht hier aufgenommen (#28).

Nach Treffern einer Websuche beruht die Körperschaft auf der Dritten Verordnung des Reichspräsidenten vom 06.10.1931. `gesetze-im-internet.de` brach den Abruf ab; die Rechtsgrundlage ist nicht erfasst.

## Anteile am DSGV ö. K.

| Halter      | Anteil  | Fundstelle (31.12.2025)                                     |
| ----------- | ------- | ----------------------------------------------------------- |
| SVB         | 12,63 % | Jahresabschluss 2025, Anlage 5, PDF-S. 91 (Seitenbild)      |
| BSK 1818 AG | 3,79 %  | Jahresabschluss 2025, Liste des Anteilsbesitzes, PDF-S. 101 |
| SGVSH       | offen   | Sparkasse Holstein, Geschäftsbericht 2025, PDF-S. 13 und 14 |

Die 3,79 % sind ein Anteil der BSK 1818 AG, die als eigener Sparkassenverband gilt, am Kapital des ö. K., nicht am Sondervermögen. Eigenkapital und Ergebnis derselben Zeile haben den Stand 31.12.2024 (Fußnote 4); die Quote gilt nach der Regel zu #104 zum Stichtag. Beim SGVSH nennt der Bericht nur, dass er am ö. K. beteiligt ist; eine Mitgliedschaft nennt weder er noch die Satzung des SGVSH, deshalb steht keine an der Beziehung.

**Mitglieder des DSGV ö. K.:** HSGV (Jahresbericht 2025) und SVBW (Satzung, Fassung 2020). Die 2001 festgeschriebenen 6,91 % und 8,5 % in der Anlage zur SVBW-Satzung verteilen Anteile zwischen den früheren Verbänden und sind nur Kontext.

**Stimmrechte an der DekaBank über den ö. K.** (nur Fundort, nach dem Stichtag): Die [Anteilseignerseite der Deka](https://www.deka.de/deka-gruppe/wer-wir-sind/unsere-struktur/anteilseigner-toechter-und-beteiligungen), Stand 01.10.2026, teilt die 50 % des ö. K. auf alle zwölf Regionalverbände auf: SVBW 7,70, RSGV 6,56, SVN 6,46, SVB 6,31, SVWL 6,17, SGVHT 5,81, SVRP 3,21, SV Berlin / BSK 1818 AG 1,90, OSV 1,83, SGVSH 1,78, SV Saar 1,37, HSGV 0,90 %. Das sind Stimmrechte an der DekaBank, keine Kapitalquoten am ö. K., und sie werden nicht hochgerechnet.

## Aufnahme und Modellentscheidungen

- **Sondervermögen Berlin** ist eine unselbstständige Einheit mit organisatorischer Zuordnung zum DSGV ö. K.; der Kommanditanteil geht von ihm aus ([ADR-0010](../adr/0010-kapital-an-unselbststaendigen-einheiten.md)). Die Zuordnung wird nicht durchgerechnet: Kein Verband erhält über den ö. K. einen Anteil an der Berliner Sparkasse, und es entsteht kein Kreis.
- **Unterbeteiligungen** haben keine eigene Beziehungsart. Sie stehen mit Quellen im Profil des Sondervermögens.
- **Widerspruch:** Der Geschäftsbericht 2025 der Versicherungskammer Bayern nennt in der Anteilsliste (PDF-S. 56) eine „Unterbeteiligung am KG-Anteil des DSGV e. V.“, im Anhang (PDF-S. 60) den „DSGV ö. K.“. Erfasst ist der ö. K., den auch die anderen Berichte nennen.
- **UBB Vermögensverwaltungsgesellschaft** (Versicherungskammer Bayern 66 %): nicht als Institution aufgenommen; ihre Unterbeteiligung steht im Profil des Sondervermögens.
- **Frankfurter Sparkasse:** nicht als Institution erfasst. Sie fällt voraussichtlich unter die Aufnahme von Töchtern; **zu prüfen**.
- **DSGV e.V.:** hält nichts an der Kette (Übertragungsbericht 2012; der [Jahresabschluss 2025 des e.V.](https://www.lobbyregister.bundestag.de/media/07/31/834767/DSGV_Bilanz_2025.pdf) nennt keine Beteiligung an der Erwerbsgesellschaft).

## Veröffentlichte Angaben zu Unterbeteiligungen

Die Berichte nennen den Anteil teils „Beteiligung“, teils „Unterbeteiligung“ und beziehen die Quote verschieden. Die Spalte „Bezugsgröße“ gibt wieder, wie der jeweilige Bericht sie nennt. Vergleichbar sind die Quoten deshalb nicht ohne Weiteres.

| Institution                     | Anteil     | Bezugsgröße laut Bericht                              | Fundstelle (Bericht 2025) |
| ------------------------------- | ---------- | ----------------------------------------------------- | ------------------------- |
| Versicherungskammer Bayern, UBB | 2,62 %     | Kommanditanteil des ö. K.                             | PDF-S. 60                 |
| Frankfurter Sparkasse           | 1,76 %     | Unterbeteiligung „Sondervermögen Berlin“ des DSGV öK  | PDF-S. 105                |
| Helaba (mittelbar)              | 1,76 %     | Erwerbsgesellschaft; derselbe Anteil, nicht mitzählen | PDF-S. 341                |
| Sparkasse Bremen                | 1,1 %      | Erwerbsgesellschaft                                   | PDF-S. 56, Bild           |
| Sparkasse Holstein              | 0,6 %      | Erwerbsgesellschaft                                   | PDF-S. 56                 |
| Förde Sparkasse                 | 0,60 %     | Erwerbsgesellschaft                                   | PDF-S. 46, Bild           |
| Sparkasse Westholstein          | 0,34 %     | Erwerbsgesellschaft                                   | PDF-S. 50, Bild           |
| Kreissparkasse Kusel            | 0,17 %     | Erwerbsgesellschaft                                   | PDF-S. 15                 |
| Sparkasse Elmshorn              | 0,073275 % | Erwerbsgesellschaft                                   | PDF-S. 37                 |
| Stadtsparkasse Wedel            | 0,04 %     | Erwerbsgesellschaft                                   | PDF-S. 41                 |

Ältere Stände, nur als Kontext: LzO 0,65 % zum 31.12.2023 ([Nachhaltigkeitsbericht 2023](https://www.lzo.com/content/dam/myif/lspk-oldenburg/work/dokumente/pdf/ihre-sparkasse/berichte/Nachhaltigkeitsbericht_2023.pdf?n=true), PDF-S. 7) und Sparkasse Saarbrücken 0,52 % zum 31.12.2023 ([Beteiligungsbericht des Regionalverbands Saarbrücken](https://www.regionalverband-saarbruecken.de/fileadmin/RVSBR/Service/Downloads/Broschueren/Allgemein/beteiligungsbericht_regionalverband.pdf), PDF-S. 68).

Ohne Quote genannt (PDF-S. des Berichts 2025): Lübeck (6), LzO (13), Göttingen (8), Melle (8), Nordhorn (10), Barsinghausen (11, 15), Hameln-Weserbergland (11, 14), Osterode (7), Rotenburg Osterholz (10), Celle-Gifhorn-Wolfsburg (10), Weser-Elbe (19).

Eine Unterbeteiligung des OSV an „einer Erwerbsgesellschaft mbH & Co. KG“ ohne Namen nennen Uckermark, Niederlausitz, Spree-Neiße, Magdeburg, Mecklenburg-Schwerin, Uecker-Randow, Vorpommern und die Sachsen-Finanzgruppe. Die Gesellschaft ist nicht benannt, deshalb steht sie nicht an der Beziehung.

Die Zahlen ergeben zusammen nur einen kleinen Teil; der Rest ist nicht veröffentlicht. Nach dem Übertragungsbericht 2012 waren mehr als 400 Sparkassen beteiligt.

## Offene Punkte und wo gesucht wurde

| Offen                                                        | Gesucht und Ergebnis                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kommanditquote des DSGV ö. K. und Liste der Unterbeteiligten | Jahresabschluss BSK 1818 AG 2025 und Halbjahresbericht zum 30.06.2025 (`berliner-sparkasse.de`): nicht darin. DSGV-Finanzbericht 2025 (`finanzbericht.dsgv.de/downloads/Finanzbericht_2025.pdf`): nicht darin. Konzernabschluss der Erwerbsgesellschaft: laut BSK-Anhang im Unternehmensregister, **nicht abgerufen** (`unternehmensregister.de`, `bundesanzeiger.de`; frühere Recherche: Volltext hinter Captcha). Jahresabschluss 2025 des DSGV e.V. (`https://www.lobbyregister.bundestag.de/media/07/31/834767/DSGV_Bilanz_2025.pdf`): nicht darin. Websuche: nichts zum Stichtag                                                                                                                                                           |
| Jahresabschluss der BSK 1818 Holding AG 2025                 | Websuche: kein Dokument gefunden; Unternehmensregister **nicht abgerufen**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Anteile der übrigen Verbände am DSGV ö. K.                   | SVB 12,63 % und BSK 1818 AG 3,79 % erfasst (oben). HSGV-Jahresbericht 2025: Mitgliedschaft ohne Quote. SV Saar: Beteiligungsbericht des Regionalverbands Saarbrücken, Jahrgang 2023, PDF-S. 75: 2,74 % (anderer Stichtag, nicht erfasst); ein neuerer Jahrgang ist gesucht: unter der [Adresse des Berichts](https://www.regionalverband-saarbruecken.de/fileadmin/RVSBR/Service/Downloads/Broschueren/Allgemein/beteiligungsbericht_regionalverband.pdf) liegt nur der von 2023, eine Websuche fand keinen neueren. OSV-Jahresbericht 2025: nicht darin. Berichte von RSGV, SVWL, SVRP, SGVHT, SVN, SGVSH zum DSGV ö. K.: **nicht systematisch gesucht** (Websuche ohne Treffer). SVB-Website: 403; der Jahresabschluss liegt im Lobbyregister |
| Landesbanken                                                 | Anteilsbesitz bzw. Berichte 2025 von LBBW, NORD/LB, BayernLB und SaarLB im Textlayer: keine Nennung; Helaba: 1,76 % mittelbar                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Sparkassen ohne Jahresabschluss im Bestand                   | Neu gesucht nur in Schleswig-Holstein: Holstein gefunden (0,6 %); Mittelholstein (Geschäftsbericht 2025, `spk-mittelholstein.de`): keine Anteilsliste mit der Erwerbsgesellschaft; Südholstein: Berichtsseite ohne auslesbare Datei; Nord-Ostsee, Herzogtum Lauenburg, Bordesholm: nicht gefunden. Für die übrigen erfassten Sparkassen ohne Bericht gelten die Suchen der Länderpakete (Notizen dort); sie wurden **nicht neu** auf diesen Anteil abgesucht. Ratsinformationssysteme, Amtsblätter und kommunale Beteiligungsberichte wurden für diesen Anteil **nicht systematisch** durchsucht                                                                                                                                                |

Durchsucht wurden die abrufbaren Quellen des Bestands im Volltext, Bildseiten von Berichten per Texterkennung (ohne Satzungen und die Beteiligungsberichte von Rheinland-Pfalz, Hessen, Niedersachsen und Halle).
