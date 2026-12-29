# Funktionsbeschreibungen der Institutionen (#180)

## Abgrenzung und Arbeitsplan

Bestandsabgleich am exakten Stand `4b4fce6f9b8b351a3617a829647c93af697f4808` des Entwurfs #179: 31 JSON-Fragmente, 2.225 rohe Institutionen einschließlich neun mehrfach geführter historischer bzw. ersetzter Profile, 2.216 eindeutige Institutionen. Die Nachfolgerprofile im aktuellen Modell sind maßgeblich; historische Profile werden nicht geändert. Die 19 zusätzlichen Institutionen aus #43 sind mitgezählt, auch wenn dieses Paket noch nicht aktiviert wird.

Alle 226 in #180 genannten Kurznamen sind eindeutig ihren IDs zugeordnet. 223 haben kein Funktionsfeld; drei SRV-Profile haben bereits kurze Funktionswerte, aber leere Nachweislisten. Ihre Werte werden nur mit tragfähigen Belegen bestätigt oder berichtigt. Zwölf vorhandene Funktionswerte sind dem Auftrag entsprechend vor dem ersten Semikolon zu kürzen. Im nach #180 fortgeschrittenen Datenbestand kommen sieben analoge, noch nicht beschriebene Finanz-/Verbundinstitutionen aus #43 hinzu (in der Tabelle ausdrücklich markiert). Die übrigen aufgrund Art/Name ausgenommenen Kommunen, Länder, Sparkassen und Sparkassenzweckverbände werden nicht bearbeitet; der Bund und die Europäische Union sind hier als selbst erklärende öffentliche bzw. supranationale Ebenen keine zusätzlichen Finanz-/Verbundinstitutionen.

Damit beträgt der Arbeitsumfang **245 IDs**: 226 aus dem Ticket (einschließlich der drei unbelegten SRV-Werte), sieben zusätzliche und zwölf zu kürzende. Je Paket Erfassung, unabhängige Belegprüfung und Einarbeitung; keine Karten-, Profiloberflächen-, Schema- oder Aktivierungsänderung. Bei den Belegen gilt die tatsächliche Dokumentfassung. Die kurz gefassten Aussagen nennen ausschließlich belegbare Aufgaben des jeweiligen Rechtsträgers, nach Möglichkeit unter 90 Zeichen vor dem ersten Semikolon.

## Paketmanifest

| Paket | Umfang                                    | Zahl |
| ----- | ----------------------------------------- | ---: |
| P1    | Bürgschaftsbanken und BGG                 |   12 |
| P2    | Übrige Banken einschließlich Förderbanken |   17 |
| P3    | Versicherer                               |   12 |
| P4    | Versicherer                               |   12 |
| P5    | Versicherer                               |   12 |
| P6    | Versicherer                               |   12 |
| P7    | Gesellschaften                            |   15 |
| P8    | Gesellschaften                            |   15 |
| P9    | Gesellschaften                            |   15 |
| P10   | Gesellschaften                            |   15 |
| P11   | Gesellschaften                            |   15 |
| P12   | Gesellschaften                            |   15 |
| P13   | Gesellschaften                            |   15 |
| P14   | Gesellschaften                            |   15 |
| P15   | Gesellschaften                            |   15 |
| P16   | Verbände (ausdrücklich benannte)          |   16 |
| P17   | Stiftungen und unselbstständige Einheiten |    5 |
| P18   | Bestehende längere Funktionssätze         |   12 |

| Paket | ID                                                    | Kurzname                                   | Fragment                                        | Stand                |
| ----- | ----------------------------------------------------- | ------------------------------------------ | ----------------------------------------------- | -------------------- |
| P1    | `bgg-bayern`                                          | BGG Bayern                                 | `data/bayern-2025-12-31.json`                   | belegt               |
| P1    | `buergschaftsbank-baden-wuerttemberg`                 | Bürgschaftsbank Baden-Württemberg          | `data/baden-wuerttemberg-2025-12-31.json`       | belegt               |
| P1    | `buergschaftsbank-bayern`                             | Bürgschaftsbank Bayern                     | `data/bayern-2025-12-31.json`                   | belegt               |
| P1    | `buergschaftsbank-berlin`                             | Bürgschaftsbank Berlin                     | `data/brandenburg-berlin-2025-12-31.json`       | belegt               |
| P1    | `buergschaftsbank-brandenburg`                        | Bürgschaftsbank Brandenburg                | `data/brandenburg-berlin-2025-12-31.json`       | belegt               |
| P1    | `buergschaftsbank-hessen`                             | Bürgschaftsbank Hessen                     | `data/hessen-2025-12-31.json`                   | belegt               |
| P1    | `buergschaftsbank-mv`                                 | Bürgschaftsbank MV                         | `data/nordlb-beteiligungen-2025-12-31.json`     | belegt               |
| P1    | `buergschaftsbank-niedersachsen`                      | Bürgschaftsbank Niedersachsen              | `data/nordlb-beteiligungen-2025-12-31.json`     | belegt               |
| P1    | `buergschaftsbank-rheinland-pfalz`                    | Bürgschaftsbank Rheinland-Pfalz            | `data/rheinland-pfalz-2025-12-31.json`          | belegt               |
| P1    | `buergschaftsbank-sachsen-anhalt`                     | Bürgschaftsbank Sachsen-Anhalt             | `data/nordlb-beteiligungen-2025-12-31.json`     | belegt               |
| P1    | `buergschaftsbank-schleswig-holstein`                 | Bürgschaftsbank Schleswig-Holstein         | `data/schleswig-holstein-2025-12-31.json`       | belegt               |
| P1    | `buergschaftsbank-thueringen`                         | Bürgschaftsbank Thüringen                  | `data/thueringen-2025-12-31.json`               | belegt               |
| P2    | `aka`                                                 | AKA                                        | `data/verbundunternehmen-2025-12-31.json`       | belegt               |
| P2    | `dekabank`                                            | DekaBank                                   | `data/versicherer-lbs-2025-12-31.json`          | belegt               |
| P2    | `deutsche-factoring-bank`                             | Deutsche Factoring Bank                    | `data/bremen-hamburg-2025-12-31.json`           | belegt               |
| P2    | `dkb`                                                 | DKB                                        | `data/bayern-2025-12-31.json`                   | belegt               |
| P2    | `deutsche-leasing-finance`                            | DL Finance                                 | `data/verbundunternehmen-2025-12-31.json`       | belegt               |
| P2    | `fbg-deutschland`                                     | Frankfurter Bankgesellschaft (Deutschland) | `data/hessen-2025-12-31.json`                   | belegt               |
| P2    | `fbg-schweiz`                                         | Frankfurter Bankgesellschaft (Schweiz)     | `data/hessen-2025-12-31.json`                   | belegt               |
| P2    | `hcob`                                                | HCOB                                       | `data/verbundunternehmen-2025-12-31.json`       | belegt               |
| P2    | `ibsh`                                                | IB.SH                                      | `data/schleswig-holstein-2025-12-31.json`       | belegt               |
| P2    | `ibb`                                                 | IBB                                        | `data/brandenburg-berlin-2025-12-31.json`       | belegt               |
| P2    | `nrw-bank`                                            | NRW.BANK                                   | `data/brandenburg-berlin-2025-12-31.json`       | belegt               |
| P2    | `olb`                                                 | OLB                                        | `data/verbundunternehmen-2025-12-31.json`       | belegt               |
| P2    | `sab`                                                 | SAB                                        | `data/sachsen-2025-12-31.json`                  | belegt               |
| P2    | `sikb`                                                | SIKB                                       | `data/saarland-2025-12-31.json`                 | belegt               |
| P2    | `eib`                                                 | EIB                                        | `data/foerderinstitute-2025-12-31.json`         | belegt (#43 ergänzt) |
| P2    | `unicredit-bank-gmbh`                                 | UniCredit Bank                             | `data/foerderinstitute-2025-12-31.json`         | belegt (#43 ergänzt) |
| P2    | `deutsche-bank-ag`                                    | Deutsche Bank                              | `data/foerderinstitute-2025-12-31.json`         | belegt (#43 ergänzt) |
| P3    | `bavariadirekt`                                       | BavariaDirekt                              | `data/bayern-2025-12-31.json`                   | belegt               |
| P3    | `bayerische-beamtenkrankenkasse`                      | Bayerische Beamtenkrankenkasse             | `data/bayern-2025-12-31.json`                   | belegt               |
| P3    | `bayerische-landesbrandversicherung`                  | Bayerische Landesbrandversicherung         | `data/bayern-2025-12-31.json`                   | belegt               |
| P3    | `bayerischer-versicherungsverband`                    | Bayerischer Versicherungsverband           | `data/bayern-2025-12-31.json`                   | belegt               |
| P3    | `union-krankenversicherung`                           | UKV                                        | `data/bayern-2025-12-31.json`                   | belegt               |
| P3    | `union-reiseversicherung`                             | URV                                        | `data/bayern-2025-12-31.json`                   | belegt               |
| P3    | `vkb-konzern-rueck`                                   | VKB Konzern-Rück                           | `data/bayern-2025-12-31.json`                   | belegt               |
| P3    | `vkb-pensionskasse`                                   | VKB Pensionskasse                          | `data/bayern-2025-12-31.json`                   | belegt               |
| P3    | `feuersozietaet-bb`                                   | Feuersozietät Berlin Brandenburg           | `data/brandenburg-berlin-2025-12-31.json`       | belegt               |
| P3    | `vkb`                                                 | Versicherungskammer Bayern                 | `data/brandenburg-berlin-2025-12-31.json`       | belegt               |
| P3    | `neue-leben-pensionskasse`                            | neue leben Pensionskasse                   | `data/bremen-hamburg-2025-12-31.json`           | belegt               |
| P3    | `provinzial-holding`                                  | Provinzial Holding AG                      | `data/bremen-hamburg-2025-12-31.json`           | belegt               |
| P4    | `provinzial-versicherung`                             | Provinzial Versicherung AG                 | `data/bremen-hamburg-2025-12-31.json`           | belegt               |
| P4    | `saarland-feuerversicherung`                          | SAARLAND Feuerversicherung AG              | `data/saarland-2025-12-31.json`                 | belegt               |
| P4    | `bayern-versicherung-leben`                           | Bayern-Versicherung Leben                  | `data/sachsen-2025-12-31.json`                  | belegt               |
| P4    | `sv-sachsen-allgemeine`                               | Sparkassen-Versicherung Sachsen Allgemeine | `data/sachsen-2025-12-31.json`                  | belegt               |
| P4    | `sv-sachsen-leben`                                    | Sparkassen-Versicherung Sachsen Leben      | `data/sachsen-2025-12-31.json`                  | belegt               |
| P4    | `sv-holding-stuttgart`                                | SV Holding Stuttgart                       | `data/sachsen-2025-12-31.json`                  | belegt               |
| P4    | `sv-pojistovna`                                       | SV pojišťovna                              | `data/sachsen-2025-12-31.json`                  | belegt               |
| P4    | `provinzial-lebensversicherung`                       | Provinzial Lebensversicherung              | `data/schleswig-holstein-2025-12-31.json`       | belegt               |
| P4    | `provinzial-nord-brandkasse`                          | Provinzial Nord Brandkasse                 | `data/schleswig-holstein-2025-12-31.json`       | belegt               |
| P4    | `sv-gebaeude`                                         | SV Gebäudeversicherung                     | `data/thueringen-2025-12-31.json`               | belegt               |
| P4    | `sv-leben`                                            | SV Lebensversicherung                      | `data/thueringen-2025-12-31.json`               | belegt               |
| P4    | `badische-rechtsschutzversicherung`                   | Badische Rechtsschutz                      | `data/versicherer-lbs-2025-12-31.json`          | belegt               |
| P5    | `bgv-versicherung`                                    | BGV-Versicherung                           | `data/versicherer-lbs-2025-12-31.json`          | belegt               |
| P5    | `deutsche-assistance-versicherung`                    | Deutsche Assistance                        | `data/versicherer-lbs-2025-12-31.json`          | belegt               |
| P5    | `deutsche-rueck-schweiz`                              | DR Swiss                                   | `data/versicherer-lbs-2025-12-31.json`          | belegt               |
| P5    | `gvv-direktversicherung`                              | GVV Direkt                                 | `data/versicherer-lbs-2025-12-31.json`          | belegt               |
| P5    | `gvv-kommunalversicherung`                            | GVV Kommunal                               | `data/versicherer-lbs-2025-12-31.json`          | belegt               |
| P5    | `neue-leben-leben`                                    | neue leben Leben                           | `data/versicherer-lbs-2025-12-31.json`          | belegt               |
| P5    | `neue-leben-unfall`                                   | neue leben Unfall                          | `data/versicherer-lbs-2025-12-31.json`          | belegt               |
| P5    | `oberoesterreichische-versicherung`                   | OÖ Versicherung                            | `data/versicherer-lbs-2025-12-31.json`          | belegt               |
| P5    | `sparkassen-pensionskasse`                            | Sparkassen Pensionskasse                   | `data/versicherer-lbs-2025-12-31.json`          | belegt               |
| P5    | `sv-rueckversicherung`                                | SV Rück                                    | `data/versicherer-lbs-2025-12-31.json`          | belegt               |
| P5    | `alte-oldenburger-kranken`                            | ALTE OLDENBURGER Kranken                   | `data/vgh-2025-12-31.json`                      | belegt               |
| P5    | `alte-oldenburger-vvag`                               | ALTE OLDENBURGER VVaG                      | `data/vgh-2025-12-31.json`                      | belegt               |
| P6    | `landschaftliche-brandkasse-hannover`                 | Brandkasse Hannover                        | `data/vgh-2025-12-31.json`                      | belegt               |
| P6    | `deutsche-rueck`                                      | Deutsche Rück                              | `data/vgh-2025-12-31.json`                      | belegt               |
| P6    | `oldenburgische-landesbrandkasse`                     | Landesbrandkasse Oldenburg                 | `data/vgh-2025-12-31.json`                      | belegt               |
| P6    | `oeffentliche-leben-oldenburg`                        | Öffentliche Leben Oldenburg                | `data/vgh-2025-12-31.json`                      | belegt               |
| P6    | `oerag`                                               | ÖRAG                                       | `data/vgh-2025-12-31.json`                      | belegt               |
| P6    | `oesa-feuer`                                          | ÖSA Feuer                                  | `data/vgh-2025-12-31.json`                      | belegt               |
| P6    | `oesa-leben`                                          | ÖSA Leben                                  | `data/vgh-2025-12-31.json`                      | belegt               |
| P6    | `ostfriesische-brandkasse`                            | Ostfriesische Brandkasse                   | `data/vgh-2025-12-31.json`                      | belegt               |
| P6    | `provinzial-kranken-hannover`                         | Provinzial Kranken Hannover                | `data/vgh-2025-12-31.json`                      | belegt               |
| P6    | `provinzial-leben-hannover`                           | Provinzial Leben Hannover                  | `data/vgh-2025-12-31.json`                      | belegt               |
| P6    | `provinzial-pensionskasse-hannover`                   | Provinzial Pensionskasse                   | `data/vgh-2025-12-31.json`                      | belegt               |
| P6    | `voev-rueck`                                          | VöV Rück                                   | `data/vgh-2025-12-31.json`                      | belegt               |
| P7    | `kgg-allgemein-baden-wuerttemberg`                    | KGG allgemein BW                           | `data/baden-wuerttemberg-2025-12-31.json`       | belegt               |
| P7    | `kgg-freie-berufe-baden-wuerttemberg`                 | KGG Freie Berufe BW                        | `data/baden-wuerttemberg-2025-12-31.json`       | belegt               |
| P7    | `kgg-gartenbau-baden-wuerttemberg`                    | KGG Gartenbau BW                           | `data/baden-wuerttemberg-2025-12-31.json`       | belegt               |
| P7    | `kgg-handel-baden-wuerttemberg`                       | KGG Handel BW                              | `data/baden-wuerttemberg-2025-12-31.json`       | belegt               |
| P7    | `kgg-handwerk-baden-wuerttemberg`                     | KGG Handwerk BW                            | `data/baden-wuerttemberg-2025-12-31.json`       | belegt               |
| P7    | `kgg-industrie-baden-wuerttemberg`                    | KGG Industrie, Verkehr, Gastgewerbe BW     | `data/baden-wuerttemberg-2025-12-31.json`       | belegt               |
| P7    | `mbg-baden-wuerttemberg`                              | MBG Baden-Württemberg                      | `data/baden-wuerttemberg-2025-12-31.json`       | belegt               |
| P7    | `svb-versicherungsbeteiligung-nr-1`                   | SVB Nr. 1                                  | `data/baden-wuerttemberg-2025-12-31.json`       | belegt               |
| P7    | `svb-versicherungsbeteiligung-nr-10`                  | SVB Nr. 10                                 | `data/baden-wuerttemberg-2025-12-31.json`       | belegt               |
| P7    | `svb-versicherungsbeteiligung-nr-2`                   | SVB Nr. 2                                  | `data/baden-wuerttemberg-2025-12-31.json`       | belegt               |
| P7    | `svb-versicherungsbeteiligung-nr-3`                   | SVB Nr. 3                                  | `data/baden-wuerttemberg-2025-12-31.json`       | belegt               |
| P7    | `svb-versicherungsbeteiligung-nr-4`                   | SVB Nr. 4                                  | `data/baden-wuerttemberg-2025-12-31.json`       | belegt               |
| P7    | `svb-versicherungsbeteiligung-nr-5`                   | SVB Nr. 5                                  | `data/baden-wuerttemberg-2025-12-31.json`       | belegt               |
| P7    | `svb-versicherungsbeteiligung-nr-6`                   | SVB Nr. 6                                  | `data/baden-wuerttemberg-2025-12-31.json`       | belegt               |
| P7    | `svb-versicherungsbeteiligung-nr-7`                   | SVB Nr. 7                                  | `data/baden-wuerttemberg-2025-12-31.json`       | belegt               |
| P8    | `svb-versicherungsbeteiligung-nr-8`                   | SVB Nr. 8                                  | `data/baden-wuerttemberg-2025-12-31.json`       | belegt               |
| P8    | `svb-versicherungsbeteiligung-nr-9`                   | SVB Nr. 9                                  | `data/baden-wuerttemberg-2025-12-31.json`       | belegt               |
| P8    | `baybg`                                               | BayBG                                      | `data/bayern-2025-12-31.json`                   | belegt               |
| P8    | `kgg-gartenbau-bayern`                                | KGG Gartenbau Bayern                       | `data/bayern-2025-12-31.json`                   | belegt               |
| P8    | `kgg-handel-bayern`                                   | KGG Handel Bayern                          | `data/bayern-2025-12-31.json`                   | belegt               |
| P8    | `kgg-handwerk-bayern`                                 | KGG Handwerk Bayern                        | `data/bayern-2025-12-31.json`                   | belegt               |
| P8    | `kgg-hoga-bayern`                                     | KGG HoGa Bayern                            | `data/bayern-2025-12-31.json`                   | belegt               |
| P8    | `vkb-rechtsschutz-service`                            | VKB Rechtsschutz Service                   | `data/bayern-2025-12-31.json`                   | belegt               |
| P8    | `bg-sparkassen-brandenburg`                           | BG Brandenburger Sparkassen                | `data/brandenburg-berlin-2025-12-31.json`       | belegt               |
| P8    | `mbg-berlin-brandenburg`                              | MBG Berlin-Brandenburg                     | `data/brandenburg-berlin-2025-12-31.json`       | belegt               |
| P8    | `finanzholding-sparkasse-bremen`                      | Finanzholding der Sparkasse in Bremen      | `data/bremen-hamburg-2025-12-31.json`           | belegt               |
| P8    | `freie-sparkassen-beteiligungsgesellschaft`           | Freie Sparkassen Beteiligungsges.          | `data/bremen-hamburg-2025-12-31.json`           | belegt               |
| P8    | `haspa-finanzholding`                                 | HASPA Finanzholding                        | `data/bremen-hamburg-2025-12-31.json`           | belegt               |
| P8    | `mbg-hamburg`                                         | MBG Hamburg                                | `data/bremen-hamburg-2025-12-31.json`           | belegt               |
| P8    | `neue-leben-holding`                                  | neue leben Holding AG                      | `data/bremen-hamburg-2025-12-31.json`           | belegt               |
| P9    | `wfb-bremen`                                          | WFB Bremen                                 | `data/bremen-hamburg-2025-12-31.json`           | offen                |
| P9    | `mbg-niedersachsen`                                   | MBG Niedersachsen                          | `data/foerderinstitute-2025-12-31.json`         | offen (#43 ergänzt)  |
| P9    | `nlg-niedersaechsische-landgesellschaft`              | NLG                                        | `data/foerderinstitute-2025-12-31.json`         | offen (#43 ergänzt)  |
| P9    | `procredit-holding`                                   | ProCredit Holding                          | `data/foerderinstitute-2025-12-31.json`         | offen (#43 ergänzt)  |
| P9    | `true-sale-international`                             | TSI                                        | `data/foerderinstitute-2025-12-31.json`         | offen (#43 ergänzt)  |
| P9    | `hanbg`                                               | HanBG                                      | `data/hanbg-2025-12-31.json`                    | offen                |
| P9    | `fbg-holding`                                         | Frankfurter Bankgesellschaft Holding       | `data/hessen-2025-12-31.json`                   | offen                |
| P9    | `htsd`                                                | HTSD                                       | `data/hessen-2025-12-31.json`                   | offen                |
| P9    | `mbg-hessen`                                          | MBG H                                      | `data/hessen-2025-12-31.json`                   | offen                |
| P9    | `s-international-mittelhessen`                        | S-International Mittelhessen               | `data/hessen-2025-12-31.json`                   | offen                |
| P9    | `sparkassen-marktservice`                             | Sparkassen-Marktservice                    | `data/hessen-2025-12-31.json`                   | offen                |
| P9    | `austria-beteiligung`                                 | Austria Beteiligung                        | `data/lbbw-2025-12-31.json`                     | offen                |
| P9    | `bwk`                                                 | BWK                                        | `data/lbbw-2025-12-31.json`                     | offen                |
| P9    | `lbbw-berlin-beteiligungs-ag`                         | LBBW Berlin Beteiligungs-AG                | `data/lbbw-2025-12-31.json`                     | offen                |
| P9    | `mbg-mv`                                              | MBG MV                                     | `data/mecklenburg-vorpommern-2025-12-31.json`   | offen                |
| P10   | `provinzial-nord-brandkasse-beteiligungsgesellschaft` | PNB Beteiligung                            | `data/mecklenburg-vorpommern-2025-12-31.json`   | offen                |
| P10   | `servicegesellschaft-foerderbanken`                   | FöServ                                     | `data/nbank-2025-12-31.json`                    | offen                |
| P10   | `fl-finanz-leasing`                                   | FL Finanz-Leasing                          | `data/nordlb-beteiligungen-2025-12-31.json`     | offen                |
| P10   | `glb-ohg`                                             | GLB                                        | `data/nordlb-beteiligungen-2025-12-31.json`     | offen                |
| P10   | `nbv`                                                 | NBV Beteiligungs-GmbH                      | `data/nordlb-beteiligungen-2025-12-31.json`     | offen                |
| P10   | `voeb-immobilienanalyse`                              | VÖB-ImmobilienAnalyse                      | `data/nordlb-beteiligungen-2025-12-31.json`     | offen                |
| P10   | `fib-rheinland-pfalz`                                 | FIB                                        | `data/rheinland-pfalz-2025-12-31.json`          | offen                |
| P10   | `mbg-rheinland-pfalz`                                 | MBG Rheinland-Pfalz                        | `data/rheinland-pfalz-2025-12-31.json`          | offen                |
| P10   | `s-ifg`                                               | S-IFG                                      | `data/rheinland-pfalz-2025-12-31.json`          | offen                |
| P10   | `sparkasse-trier-beteiligungsgesellschaft`            | Sparkasse Trier Beteiligungsgesellschaft   | `data/rheinland-pfalz-2025-12-31.json`          | offen                |
| P10   | `tbg-technologie-beteiligung`                         | tbg                                        | `data/rheinland-pfalz-2025-12-31.json`          | offen                |
| P10   | `vc-rhein-neckar`                                     | VC RN                                      | `data/rheinland-pfalz-2025-12-31.json`          | offen                |
| P10   | `vc-suedpfalz`                                        | VcS                                        | `data/rheinland-pfalz-2025-12-31.json`          | offen                |
| P10   | `vc-vorderpfalz`                                      | VcV                                        | `data/rheinland-pfalz-2025-12-31.json`          | offen                |
| P10   | `vc-mittelrhein`                                      | VMU                                        | `data/rheinland-pfalz-2025-12-31.json`          | offen                |
| P11   | `vc-region-trier`                                     | VRT                                        | `data/rheinland-pfalz-2025-12-31.json`          | offen                |
| P11   | `buergschaftsbank-saarland`                           | BBS Saarland                               | `data/saarland-2025-12-31.json`                 | offen                |
| P11   | `kbg-saarland`                                        | KBG Saarland                               | `data/saarland-2025-12-31.json`                 | offen                |
| P11   | `qards`                                               | qards                                      | `data/saarland-2025-12-31.json`                 | offen                |
| P11   | `s-international-saar-pfalz`                          | S-International Saar Pfalz                 | `data/saarland-2025-12-31.json`                 | offen                |
| P11   | `sparkassen-sikb-beteiligung`                         | S/SIKB Beteiligung                         | `data/saarland-2025-12-31.json`                 | offen                |
| P11   | `sparkassenfoerderungsgesellschaft-saar`              | Sparkassenförderung Saar                   | `data/saarland-2025-12-31.json`                 | offen                |
| P11   | `swg-saarland`                                        | SWG Saarland                               | `data/saarland-2025-12-31.json`                 | offen                |
| P11   | `vbg`                                                 | VBG                                        | `data/saarland-2025-12-31.json`                 | offen                |
| P11   | `sparkassen-srv`                                      | Sparkassen SRV                             | `data/saarlb-2025-12-31.json`                   | offen                |
| P11   | `srv-beteiligungs-gmbh`                               | SRV Beteiligungs-GmbH                      | `data/saarlb-2025-12-31.json`                   | Beleg nachtragen     |
| P11   | `srv-kg`                                              | SRV GmbH & Co. KG                          | `data/saarlb-2025-12-31.json`                   | Beleg nachtragen     |
| P11   | `srv-komplementaer`                                   | SRV Komplementär-GmbH                      | `data/saarlb-2025-12-31.json`                   | Beleg nachtragen     |
| P11   | `bsoe`                                                | BSÖ Beteiligungsgesellschaft               | `data/sachsen-2025-12-31.json`                  | offen                |
| P11   | `buergschaftsbank-sachsen`                            | Bürgschaftsbank Sachsen                    | `data/sachsen-2025-12-31.json`                  | offen                |
| P12   | `mbg-sachsen`                                         | MBG Sachsen                                | `data/sachsen-2025-12-31.json`                  | offen                |
| P12   | `sv-holding-dresden`                                  | S.V. Holding Dresden                       | `data/sachsen-2025-12-31.json`                  | offen                |
| P12   | `sachsen-finanzgruppe`                                | Sachsen-Finanzgruppe                       | `data/sachsen-2025-12-31.json`                  | offen                |
| P12   | `beteiligungsgesellschaft-sparkassen-sachsen`         | Sparkassenbeteiligung Sachsen              | `data/sachsen-2025-12-31.json`                  | offen                |
| P12   | `mbg-sachsen-anhalt`                                  | MBG Sachsen-Anhalt                         | `data/sachsen-anhalt-2025-12-31.json`           | offen                |
| P12   | `mbg-schleswig-holstein`                              | MBG Schleswig-Holstein                     | `data/schleswig-holstein-2025-12-31.json`       | offen                |
| P12   | `stadtwerke-rendsburg`                                | Stadtwerke Rendsburg                       | `data/schleswig-holstein-2025-12-31.json`       | offen                |
| P12   | `wirtschaftsverein-bordesholmer-sparkasse`            | Wirtschaftsverein Bordesholmer Sparkasse   | `data/schleswig-holstein-2025-12-31.json`       | offen                |
| P12   | `consal`                                              | Consal                                     | `data/thueringen-2025-12-31.json`               | offen                |
| P12   | `htsb`                                                | HTSB                                       | `data/thueringen-2025-12-31.json`               | offen                |
| P12   | `mbg-thueringen`                                      | MBG Thüringen                              | `data/thueringen-2025-12-31.json`               | offen                |
| P12   | `private-equity-thueringen`                           | Private Equity Thüringen                   | `data/thueringen-2025-12-31.json`               | offen                |
| P12   | `sv-bw-beteiligungen`                                 | Sparkassen-Beteiligungen BW                | `data/thueringen-2025-12-31.json`               | offen                |
| P12   | `assistance-partner`                                  | assistance partner                         | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P12   | `assistance-partner-verwaltung`                       | assistance partner Verwaltung              | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P13   | `bayern-card-services-beteiligungs-kg`                | Bayern Card-Services Beteiligung           | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P13   | `cyco-cyber-competence`                               | CYCO                                       | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P13   | `da-shared-service`                                   | DA Shared Service                          | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P13   | `deka-anteilseigner`                                  | Deka Anteilseigner                         | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P13   | `deutsche-assistance-service`                         | Deutsche Assistance Service                | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P13   | `deutsche-factoring-gmbh`                             | Deutsche Factoring GmbH                    | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P13   | `deutsche-leasing-kg`                                 | Deutsche Leasing                           | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P13   | `deutsche-leasing-ag`                                 | Deutsche Leasing AG                        | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P13   | `deutsche-leasing-verwaltung`                         | DL Verwaltungs-AG                          | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P13   | `foerderungsgesellschaft-svn`                         | Förderungsgesellschaft SVN                 | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P13   | `glb-verwaltung`                                      | GLB Verwaltung                             | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P13   | `hypoport`                                            | Hypoport                                   | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P13   | `idf`                                                 | id-fabrik                                  | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P13   | `nsl-leasing-kg`                                      | NSL Leasing                                | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P13   | `oev-online-dienste`                                  | OEV                                        | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P14   | `oevx`                                                | ÖVX                                        | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P14   | `payone`                                              | PAYONE                                     | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P14   | `provinzial-beteiligungsgesellschaft`                 | Provinzial Beteiligungsgesellschaft        | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P14   | `reha-assist`                                         | Reha Assist                                | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P14   | `rsl-leasing-kg`                                      | RSL Leasing                                | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P14   | `s-broker-management`                                 | S Broker Management                        | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P14   | `s-payment`                                           | S-Payment                                  | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P14   | `s-schufa-pooling`                                    | S-SCHUFA Pooling                           | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P14   | `s-servicepartner-berlin`                             | S-Servicepartner Berlin                    | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P14   | `s-servicepartner-deutschland`                        | S-Servicepartner Deutschland               | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P14   | `s-vm`                                                | S-VM                                       | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P14   | `sbg-bayern-kg`                                       | SBG Bayern                                 | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P14   | `sbg-bayern-verwaltung`                               | SBG Bayern Verwaltung                      | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P14   | `schufa-holding`                                      | SCHUFA Holding                             | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P14   | `si-bw-kg`                                            | SI-BW                                      | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P15   | `skp-verbund-verwaltung`                              | SKP Verbund Verwaltung                     | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P15   | `sparkassen-pensionsfonds`                            | Sparkassen Pensionsfonds                   | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P15   | `src-security-research`                               | SRC                                        | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P15   | `sv-informatik`                                       | SV Informatik                              | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P15   | `worldline-payone-holding`                            | Worldline PAYONE Holding                   | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P15   | `wsl-leasing-kg`                                      | WSL Leasing                                | `data/verbundunternehmen-2025-12-31.json`       | offen                |
| P15   | `bav-beteiligung-oeffentliche-versicherer`            | bAV Beteiligungs-GmbH                      | `data/versicherer-lbs-2025-12-31.json`          | offen                |
| P15   | `hdi-deutschland-bancassurance`                       | HDI Bancassurance                          | `data/versicherer-lbs-2025-12-31.json`          | offen                |
| P15   | `lbs-beteiligungsgesellschaft`                        | LBS Beteiligungs-KG                        | `data/versicherer-lbs-2025-12-31.json`          | offen                |
| P15   | `s-pensionsmanagement`                                | S-PensionsManagement                       | `data/versicherer-lbs-2025-12-31.json`          | offen                |
| P15   | `sv-kapitalanlage-beteiligung`                        | SVK                                        | `data/versicherer-lbs-2025-12-31.json`          | offen                |
| P15   | `vhv-holding`                                         | VHV Holding                                | `data/versicherer-lbs-2025-12-31.json`          | offen                |
| P15   | `westfaelisch-lippische-vermoegensverwaltung`         | WLV                                        | `data/versicherer-lbs-2025-12-31.json`          | offen                |
| P15   | `ao-beteiligungsgesellschaft`                         | ALTE OLDENBURGER Beteiligung               | `data/vgh-2025-12-31.json`                      | offen                |
| P15   | `norddeutsche-gesellschaft-vermoegensanlagen`         | Norddt. Ges. für Vermögensanlagen          | `data/vgh-2025-12-31.json`                      | offen                |
| P16   | `calenberg-grubenhagensche-landschaft`                | Calenberg-Grubenhagensche Landschaft       | `data/vgh-2025-12-31.json`                      | offen                |
| P16   | `dsgv-ev`                                             | DSGV e.V.                                  | `data/helaba-2025-12-31.json`                   | offen                |
| P16   | `emslaendische-landschaft`                            | Emsländische Landschaft                    | `data/vgh-2025-12-31.json`                      | offen                |
| P16   | `genossenschaftsverband-bayern`                       | GVB                                        | `data/bayern-2025-12-31.json`                   | offen                |
| P16   | `hildesheimsche-landschaft`                           | Hildesheimsche Landschaft                  | `data/vgh-2025-12-31.json`                      | offen                |
| P16   | `hoya-diepholzsche-landschaft`                        | Hoya-Diepholz’sche Landschaft              | `data/vgh-2025-12-31.json`                      | offen                |
| P16   | `landschaft-bremen-verden`                            | Landschaft Bremen-Verden                   | `data/vgh-2025-12-31.json`                      | offen                |
| P16   | `lueneburgische-landschaft`                           | Lüneburgische Landschaft                   | `data/vgh-2025-12-31.json`                      | offen                |
| P16   | `landschaftsverband-rheinland`                        | LVR                                        | `data/versicherer-lbs-2025-12-31.json`          | offen                |
| P16   | `landschaftsverband-westfalen-lippe`                  | LWL                                        | `data/versicherer-lbs-2025-12-31.json`          | offen                |
| P16   | `osnabrueckische-landschaft`                          | Osnabrücker Landschaft                     | `data/vgh-2025-12-31.json`                      | offen                |
| P16   | `ostfriesische-landschaft`                            | Ostfriesische Landschaft                   | `data/vgh-2025-12-31.json`                      | offen                |
| P16   | `sbv`                                                 | SBV                                        | `data/sachsen-anhalt-2025-12-31.json`           | offen                |
| P16   | `svbw`                                                | SVBW                                       | `data/lbbw-2025-12-31.json`                     | offen                |
| P16   | `svn`                                                 | SVN                                        | `data/nordlb-beteiligungen-2025-12-31.json`     | offen                |
| P16   | `szv`                                                 | SZV                                        | `data/nordlb-beteiligungen-2025-12-31.json`     | offen                |
| P17   | `gemeinnuetzige-sparkassenstiftung-luebeck`           | Gemeinnützige Sparkassenstiftung zu Lübeck | `data/schleswig-holstein-2025-12-31.json`       | offen                |
| P17   | `lbs-saar`                                            | LBS Saar                                   | `data/saarland-2025-12-31.json`                 | offen                |
| P17   | `sparkassenstiftung-bremerhaven`                      | Sparkassenstiftung Bremerhaven             | `data/sparkassen-niedersachsen-2025-12-31.json` | offen                |
| P17   | `stiftung-sparkasse-glueckstadt`                      | Stiftung ehemalige Sparkasse in Glückstadt | `data/schleswig-holstein-2025-12-31.json`       | offen                |
| P17   | `stiftung-spar-und-leih-kasse-rendsburg`              | Stiftung Spar- und Leih-Kasse Rendsburg    | `data/schleswig-holstein-2025-12-31.json`       | offen                |
| P18   | `mmv-bank`                                            | MMV Bank                                   | `data/baden-wuerttemberg-2025-12-31.json`       | zu kürzen            |
| P18   | `dsgv-oek`                                            | DSGV ö. K.                                 | `data/berliner-sparkasse-2025-12-31.json`       | zu kürzen            |
| P18   | `bw-bank`                                             | BW-Bank                                    | `data/lbbw-2025-12-31.json`                     | zu kürzen            |
| P18   | `bsk1818`                                             | BSK 1818 AG                                | `data/regionalverbande-2025-12-31.json`         | zu kürzen            |
| P18   | `svrp`                                                | SVRP                                       | `data/regionalverbande-2025-12-31.json`         | zu kürzen            |
| P18   | `sgvsh`                                               | SGVSH                                      | `data/regionalverbande-2025-12-31.json`         | zu kürzen            |
| P18   | `sicherungssystem`                                    | Sicherungssystem                           | `data/sicherungssystem-2025-12-31.json`         | zu kürzen            |
| P18   | `sparkassenstuetzungsfonds`                           | Sparkassenstützungsfonds                   | `data/sicherungssystem-2025-12-31.json`         | zu kürzen            |
| P18   | `sicherungsreserve`                                   | Sicherungsreserve der Landesbanken         | `data/sicherungssystem-2025-12-31.json`         | zu kürzen            |
| P18   | `deka-treuhand-erwerbsgesellschaft`                   | Deka Treuhand Erwerb                       | `data/verbundunternehmen-2025-12-31.json`       | zu kürzen            |
| P18   | `s-kreditpartner`                                     | S-Kreditpartner                            | `data/verbundunternehmen-2025-12-31.json`       | zu kürzen            |
| P18   | `siz`                                                 | SIZ                                        | `data/verbundunternehmen-2025-12-31.json`       | zu kürzen            |

## Erfassung

P1: Bestand und Paketmanifest erstellt. Die Recherche der zwölf Bürgschaftsbanken und BGG folgt in demselben Paket.

## P1 – Erfassung (29.12.2026)

Zwölf Kurzfunktionen aus Geschäftsberichten und offiziellen Eigenseiten; Belegprüfung noch ausstehend. Die sechs neuen Quellen beschreiben eigene Aufgaben bzw. Produkte; frühere Berichtsstände werden nicht als Stichtagsbelege ausgegeben. Thüringen: Geschäftsbericht 2023; Fortführung der Bürgschafts- und Garantieprogramme in der [Programmübersicht Oktober 2025](https://bb-thueringen.de/storage/2025/10/BBT-MBG-Programmuebersicht-10-2025.pdf). Keine Änderung an sonstigen Profilfeldern.

## P1 – Unabhängige Belegprüfung und Einarbeitung (29.12.2026)

- Die unabhängige Prüfung des exakten Stands `9ef264da12442da07d0ac46532f4fbba61df875c` bestätigt das Manifest: 226 ursprüngliche Fälle (223 ohne Wert und drei SRV-Profile ohne Beleg), zwölf Kürzungen und sieben analoge Neuaufnahmen, insgesamt 245 eindeutige IDs in 18 Paketen.
- Alle zwölf P1-Belege wurden direkt am Original überprüft (sieben PDFs und fünf Eigenseiten). Funktionsangaben und Zitate stimmen; die zwölf Werte umfassen 50–78 Zeichen. Die ergänzenden offiziellen Eigenaussagen zum [Ziel der BGG](https://bgg.ermoeglicher.de/de/ueber-uns/profil/unser-ziel/) und in der Thüringer Programmübersicht Oktober 2025 bestätigen die Fortführung der beschriebenen Aufgaben. Keine Umdeutung älterer Berichtsstände zum Stichtag.
- Unabhängig geprüft: ausschließlich zwölf Funktionsfelder und sechs Quellen in acht Datenfragmenten geändert. Aktives Modell 2.197 Institutionen und 3.350 Beziehungen; alle zwölf Funktionen geladen. Rohbestand 2.216 eindeutige Institutionen, 1.299 Orte, 1.129 Quellen und 16.577 Belegverweise, keine fehlenden Referenzen oder Quellenkonflikte. Keine Datenkorrektur erforderlich. Das bereits im Vorgänger bestehende, sachfremde Formatproblem der Schleswig-Holstein-Datei bleibt unangetastet.

P1 ist damit geprüft; P2 (17 übrige Banken einschließlich Förderbanken) folgt gemäß Manifest.

## P2 – Erfassung (29.12.2026)

- 17 Kurzfunktionen erfasst (29–83 Zeichen), davon 14 im aktiven Datenbestand und drei im weiterhin inaktiven Förderinstitute-Fragment (#175). Fünf neue Quellen, zwölf vorhandene Quellen wiederverwendet.
- 15 Quellen direkt am Original kontrolliert; bei AKA und UniCredit Bank bestätigte der offiziell indexierte PDF-Text die Originalpassage, während der direkte PDF-Abruf technisch scheiterte. Keine Stichtagsbehauptung aus undatierten Eigenseiten oder anderen Fassungsständen.
- Ausschließlich die Funktionsfelder und notwendigen Quellen ergänzt; keine Aktivierung oder Änderung an übrigen Profilfeldern. Die unabhängige Belegprüfung folgt.

## P2 – Unabhängige Belegprüfung und Einarbeitung (29.12.2026)

- Die unabhängige Prüfung des exakten Erfassungsstands `9ea4f7d689b807486effa82b879a54e558d87d3d` bestätigt alle 17 Kurzfunktionen (29–83 Zeichen). Die direkte Original-PDF der UniCredit Bank (PDF-S. 12) war dabei abrufbar; die Deutsche Leasing Finance-Unterlage wurde direkt aus dem Web-PDF geprüft, Deutsche Factoring Bank und SIKB anhand des PDF-Texts. Die AKA-Original-PDF lieferte HTTP 503; die identische Passage des offiziellen indexierten Originaldokuments (PDF-S. 24) wurde bestätigt.
- Zwei wörtliche bzw. Fundstellenkorrekturen: Deutsche Bank, die beiden unmittelbar aufeinanderfolgenden Sätze ohne Auslassungszeichen sowie die genaue FAQ-Frage; AKA, Präzisierung auf PDF-S. 24. Keine Änderung der Funktionswerte.
- Gegenüber dem geprüften P1-Stand ausschließlich 17 Funktionsfelder und fünf ergänzte Quellen, keine anderen Datenfelder. Aktives Modell 2.197 Institutionen und 3.350 Beziehungen; 14 P2-Funktionen darin geladen, drei im weiterhin inaktiven Förderinstitute-Fragment separat per Schema/composeSnapshot geprüft. Rohbestand 2.216 eindeutige Institutionen, 1.299 Orte, 1.134 Quellen und 16.594 Belegverweise; 3.438 rohe Beziehungen, keine fehlenden Referenzen oder Quellenkonflikte. Das bestehende sachfremde Formatproblem der Schleswig-Holstein-Datei bleibt unangetastet.

P2 ist damit geprüft; P3 (zwölf Versicherer) folgt gemäß Manifest.

## P3 – Erfassung (29.12.2026)

- Zwölf Kurzfunktionen aus den Originalgeschäftsberichten 2025 erfasst; sieben neu aufgenommene amtlich hinterlegte Originalberichte, fünf vorhandene Quellen wiederverwendet. Alle Original-PDFs direkt gelesen; der Geschäftsbericht des Bayerischen Versicherungsverbands war über die bestehende Original-URL technisch nicht abrufbar, die identische Fassung liegt im [Lobbyregister](https://www.lobbyregister.bundestag.de/media/80/dc/784095/VKB_GB25_BVV.pdf) (PDF-S. 10) vor und die offizielle Original-URL ist mit derselben Passage indexiert.
- Die eigene Erst- und Rückversicherungstätigkeit der VKB AöR wurde von ihrer Holdingrolle getrennt beschrieben, der Bayerische Versicherungsverband ist nicht mit der Konzern-Rückversicherung gleichzusetzen; Provinzial Holding betreibt selbst aktives Rückversicherungsgeschäft. Die neue leben Pensionskasse hat das Neugeschäft zum 1.1.2024 eingestellt und erfüllt bestehende Verträge weiter.
- Ausschließlich die zwölf Funktionsfelder und sieben erforderlichen Quellen in drei Datenfragmenten ergänzt. Die unabhängige Belegprüfung folgt. P3 ohne offene Fundstellen; 41 der 245 Fälle erfasst, 204 in den Folgepaketen.

## P3 – Unabhängige Belegprüfung und Einarbeitung (29.12.2026)

- Die unabhängige Prüfung des exakten Erfassungsstands `2c593075cba88930314efc2aaa4616e08feab9ff` bestätigt alle zwölf Kurzfunktionen (56–83 Zeichen) und 15 wörtliche Belegpassagen samt Fundstellen in den jeweiligen Originalgeschäftsberichten 2025. Der Originalbericht des Bayerischen Versicherungsverbands war über die bestehende URL nicht abrufbar (HTTP 403); die amtlich hinterlegte Original-PDF im Lobbyregister wurde direkt auf PDF-S. 10 überprüft. BBKK und UKV: jeweils eigene Produkt- und GuV-Angaben zur Pflegeversicherung auf PDF-S. 21 zusätzlich bestätigt. Neue leben: betriebliche Altersversorgung auf PDF-S. 20 im tatsächlichen Sachzusammenhang bestätigt.
- Keine Korrektur der Daten oder Fundstellen erforderlich; keine unzulässigen Stichtagsangaben. Gegenüber P2 ausschließlich zwölf Funktionsfelder und sieben Quellen in drei Datenfragmenten sowie die Forschungsnotiz geändert. Alle vier geänderten Dateien im Erfassungsstand entsprechen Prettier 3.10.3. Aktives Modell 2.197 Institutionen und 3.350 Beziehungen; alle zwölf P3-Funktionen darin geladen. Rohbestand 2.216 eindeutige Institutionen, 1.299 Orte, 1.141 Quellen und 16.609 Belegverweise; 3.438 rohe Beziehungen, keine fehlenden Referenzen oder Quellenkonflikte. Der exakte entfernte Dateibaum des Erfassungsstands umfasst 318 Dateien.

P3 ist damit geprüft; P4 folgt gemäß Manifest. Keine Aktivierung, Schema-, Karten- oder UI-Änderung.

## P4 – Erfassung (29.12.2026)

- Zwölf Kurzfunktionen aus den Originalgeschäfts- und Solvenzberichten 2025 erfasst; acht bestehende Quellen wiederverwendet und vier neue Quellen ergänzt. Alle zwölf Originaldokumente direkt gelesen. Die beiden direkten Konzern-URLs der SFCR-Berichte von SAARLAND Feuerversicherung und Bayern-Versicherung Leben lieferten HTTP 403. Stattdessen die im amtlichen Lobbyregister hinterlegten Originalgeschäftsberichte 2025 (je PDF-S. 11) gelesen. Der Solvenzbericht der Sparkassen-Versicherung Sachsen Leben wurde ergänzend gelesen; der Geschäftsbericht 2025 enthält den klareren rechtsträgerspezifischen Produktnachweis, während die SFCR-Produktaufzählung auf PDF-S. 7 im Fließtext noch das Jahr 2024 nennt.
- Die SV Holding Stuttgart betreibt eigene Rückversicherung und leitet die Versicherungsgruppe; die SV Gebäudeversicherung betreibt Erstversicherung und begrenzte Rückversicherung. Die Provinzial Nord Brandkasse vermittelt Lebensversicherungen nur für die Provinzial Lebensversicherung AG, ihr aktives Rückversicherungsgeschäft wurde 2018 beendet (PDF-S. 15). Die SV pojišťovna betreibt Lebens- und Nichtlebensversicherung; das tschechische Original benennt neben Leben/Rente ausdrücklich Unfall-, Reise-/Kranken- und Sachversicherungsprodukte. Die Badische Rechtsschutzversicherung ist auch kommunaler Rechtsschutzspezialist.
- Ausschließlich zwölf Funktionsfelder und vier benötigte Quellen in sechs Datenfragmenten sowie dieses Manifest ergänzt. Keine Aktivierung, Schema-, Karten- oder UI-Änderung; unabhängige Belegprüfung folgt. P4 ohne offene Fundstellen; 53 der 245 Fälle erfasst, 192 in den Folgepaketen.
- Technische Erfassungsprüfung: aktives Modell 2.197 Institutionen/3.350 Beziehungen, alle zwölf P4-Funktionen sichtbar; Rohbestand 2.216 eindeutige Institutionen, 1.299 Orte, 1.145 Quellen, 16.624 Belegverweise und 3.438 rohe Beziehungen, ohne fehlende Referenzen oder Quellenkonflikte. Typecheck und Build bestanden. Die gezielten 54 Domain-Tests ergeben 51 bestanden, drei unveränderte Fehlschläge (Sachsen, Schleswig-Holstein und Thüringen: Quellenabruf nach Fragment-Aktualisierungsdatum) sowohl im P4-Stand als auch im exakten Vorgängerstand `97afe29237aec11f6651e652dfeddca8faca5636`. Prettier 3.10.3 meldet nur das vorbestehende Formatproblem der Schleswig-Holstein-Datei. Diese sachfremden Änderungen bleiben aus dem Recherchepaket ausgeklammert.

## P4 – Unabhängige Belegprüfung und Einarbeitung (29.12.2026)

- Die unabhängige Prüfung des exakten Erfassungsstands `1bc23d061ab063e4065d65b14e48d1ea114d869f` bestätigt alle zwölf Kurzfunktionen (52–88 Zeichen) und 15 wörtliche Belegpassagen samt Fundstellen. Alle zwölf rechtsträgerspezifischen Original-PDFs wurden erneut direkt abgerufen. Bei SV pojišťovna stimmt der Auszug auf PDF-S. 16; die abweichende gedruckte Seitenzahl 15 wurde in der Fundstelle ergänzt. Keine Änderung des Funktionswerts erforderlich.
- Gegenüber P3 ausschließlich zwölf Funktionsfelder und vier Quellen in sechs Datenfragmenten sowie die Forschungsnotiz geändert. Alle 318 Dateiblobs des exakten entfernten Erfassungsstands verifiziert. Aktives Modell 2.197 Institutionen und 3.350 Beziehungen; alle zwölf P4-Funktionen darin geladen. Rohbestand 2.216 eindeutige Institutionen, 1.299 Orte, 1.145 Quellen und 16.624 Belegverweise; 3.438 rohe Beziehungen, keine fehlenden Referenzen oder Quellenkonflikte.
- Typecheck und In-Memory-Build bestanden. Gezielte Domain-Tests: 51 von 54 bestanden; die drei Zeitstempelfehler in Sachsen, Schleswig-Holstein und Thüringen sowie das Formatproblem der Schleswig-Holstein-Datei wurden im exakten Vorgängerstand unabhängig reproduziert. Sie bleiben sachfremd und unangetastet.

P4 ist damit geprüft; P5 (zwölf weitere Versicherer) folgt gemäß Manifest. Keine Aktivierung, Schema-, Karten- oder UI-Änderung.

## P5 – Erfassung (29.12.2026)

- Zwölf Kurzfunktionen aus den Originalgeschäfts- und Solvenzberichten sowie institutionseigenen Informationen erfasst; fünf Quellen wiederverwendet und acht spezifische Quellen ergänzt. BGV AG betreibt im Gegensatz zum namensähnlichen Verband Erst- und Rückversicherung. Die Deutsche Assistance Versicherung AG ist Anbieter von Schutzbriefen und Assistance-Leistungen, nicht identisch mit der ausführenden Service-GmbH. DR Swiss betreibt nach Offenlegungsbericht 2025 (S. 6, PDF-S. 7) Rückversicherung außerhalb der Sparten Leben und Kranken. Die Rolle der SV Rück ist im Konzernbericht 2025 ausdrücklich für diesen Rechtsträger (S. 149, PDF-S. 150) bezeichnet.
- Direkte Talanx-URLs zu SFCR neue leben Leben 2025 und Geschäftsbericht neue leben Unfall 2025 lieferten HTTP 403 (siehe bestehende Quelleneinträge). Die eigenen, separat veröffentlichten Geschäftsberichte 2025 sind unter den neuen Quellen-URLs direkt abrufbar. Die jeweiligen Rechtsträger-Produktlisten bestätigen Altersvorsorge und Lebensrisiken (Leben) bzw. Unfall- und Arbeitslosigkeitsversicherung einschließlich übernommener Versicherung (Unfall). Die Pensionskasse ist eine eigenständige Einrichtung betrieblicher Altersversorgung.
- GVV Kommunal Geschäftsbericht 2025, Satzung 2022 und [GVV Direkt Geschäftsbericht 2025](https://gvv-direkt.de/fileadmin/user_upload/downloads/Berichte/Geschaeftsbericht_GVV_Direkt_2025.pdf) auf den im Bestand genannten bzw. verlinkten Original-URLs lieferten HTTP 403. Die beiden Original-SFCR 2024 sind in der Deutschen Nationalbibliothek direkt abrufbar, beide S. 5 (PDF-S. 7). Die aktuelle [GVV-Direkt-Referenzseite](https://gvv-direkt.de/unternehmen/referenz/gvv-direktversicherung), verifiziert 30.09.2026, bestätigt den Schwerpunkt öffentlicher Dienst und Ehrenamt (indexierte vollständige Originalseite gelesen, direkter Shell-Abruf 403). Das aktuelle [GVV-Kommunal-Porträt](https://gvv-kommunal.de/unternehmen/ueber-uns/portrait) bzw. die [offizielle Referenzseite](https://gvv-kommunal.de/unternehmen/referenz/gvv-kommunalversicherung) bestätigen die kommunale Zielgruppe im indexierten Originaltext; direkter Abruf und Volltext-Öffnung 403/nicht zugänglich. Die Belege für GVV Kommunal stützen sich daher auf den direkt gelesenen SFCR 2024. Kein Beleg erhält einen unbelegten Stichtag.
- Die eigene [Berichteseite](https://www.deutsche-assistance.de/berichte.html) und [Unternehmensseite](https://www.deutsche-assistance.de/ueber_uns.html) von Deutsche Assistance lieferten beim direkten Abruf HTTP 403; die Originalseite der Muttergesellschaft ÖRAG enthält den rechtsträgerspezifischen Satz. ALTE OLDENBURGER Kranken AG betreibt private Kranken- und Pflegeversicherung, während der VVaG nur Auslandsreisekrankenversicherung und Beteiligungshaltung betreibt (beide eigene Geschäftsberichte 2025, PDF-S. 8). Oberösterreichische Versicherung: Schaden-, Unfall- und Lebensversicherung mit regionalem Schwerpunkt (Geschäftsbericht 2025, Druck-S. 42 auf PDF-S. 22).
- Nur zwölf Funktionsfelder, acht benötigte Quellen in zwei Datenfragmenten sowie dieses Manifest ergänzt. Keine Aktivierung, Schema-, Karten- oder UI-Änderung. P5: 65 der 245 Fälle erfasst, 180 in den Folgepaketen; unabhängige Belegprüfung folgt.
- Technische Erfassungsprüfung: 20 von 21 neuen Belegauszügen am direkt abgerufenen Original einschließlich Seitenangabe bestätigt (19 PDF, 1 HTML); der 21. aus der vollständigen indexierten GVV-Direkt-Originalseite bestätigt. Strikter Modellimport 2.197 Institutionen/3.350 Beziehungen, alle zwölf P5-Funktionen sichtbar. Rohbestand 2.216 eindeutige Institutionen, 1.299 Orte, 1.153 Quellen, 16.645 Belegverweise in den Datenfragmenten und 3.438 rohe Beziehungen, ohne fehlende Referenzen oder Quellenkonflikte. Prettier 3.10.3, Typecheck, Build und 32 gezielte Domain-Tests bestanden. Der vollständige Domainlauf wurde zusätzlich gestartet.

## P5 – Unabhängige Belegprüfung und Einarbeitung (29.12.2026)

- Die unabhängige Prüfung des exakten Erfassungsstands `59fafc5d9f121e15920eb307df0e1cf53e54b9f9` bestätigt alle zwölf Kurzfunktionen (69–88 Zeichen) und sämtliche 21 wortgetreuen Belegauszüge einschließlich Fundstellen und rechtsträgerspezifischer Zuordnung. Alle 13 verwendeten Originalquellen konnten erneut direkt abgerufen werden, diesmal auch die aktuelle GVV-Direkt-Referenzseite mit ausdrücklichem Verifizierungsdatum 30.09.2026. Keine sachliche oder formale Korrektur erforderlich.
- Gegenüber P4 ausschließlich zwölf Funktionsfelder und acht neue Quellen in zwei Datenfragmenten sowie die Forschungsnotiz geändert. Alle 318 Dateiblobs des exakten entfernten Erfassungsstands verifiziert. Strikter Modellimport 2.197 Institutionen und 3.350 Beziehungen; alle zwölf P5-Funktionen darin geladen. Rohbestand 2.216 eindeutige Institutionen, 1.299 Orte, 1.153 Quellen und 16.645 Belegverweise; 3.438 rohe Beziehungen, keine fehlenden Referenzen oder Quellenkonflikte.
- Prettier 3.10.3, Typecheck, In-Memory-Build und alle 32 gezielten Domain-Tests bestanden. Der vollständige Domainlauf war zum Zeitpunkt dieser unabhängigen Prüfung noch nicht abgeschlossen.

P5 ist damit geprüft; 65 von 245 Fällen erfasst, 180 in den Folgepaketen. P6 (zwölf weitere Versicherer) folgt gemäß Manifest. Keine Aktivierung, Schema-, Karten- oder UI-Änderung.

## P6 – Erfassung (29.12.2026)

- Zwölf Kurzfunktionen aus direkt abgerufenen Originalgeschäfts- und Solvenzberichten 2025 sowie den ÖSA-Satzungen im bestehenden Quellenbestand erfasst. Die Brandkasse Hannover ist Schaden-/Unfallversicherer und VGH-Mutterunternehmen. Die Deutsche Rück ist Multiline-Rückversicherer; die VöV Rück ist der gruppeneigene Rückversicherer der öffentlichen Versicherer ohne Gewinnstreben. Die Oldenburger Brandkasse betreibt im Unterschied zur Ostfriesischen Brandkasse auch Kraftfahrtversicherung; die eigenständige Lebensversicherungsanstalt Oldenburg betreibt ausschließlich Lebens- und Rentenversicherung. Die ÖSA-Statuten belegen ausdrücklich die jeweiligen eigenen Aufgaben und die Region, Druck-S. 6 (PDF-S. 8) und Druck-S. 18 (PDF-S. 20). Die drei Provinzial-Rechtsträger Hannover wurden anhand der jeweiligen Einzelgeschäftsberichte beschrieben.
- Alle verwendeten Original-PDFs waren direkt abrufbar; die vorhandenen Quellen-IDs wurden wiederverwendet. Keine neue Quelle nötig. Keine unstimmige Stichtagsbehauptung.
- Ausschließlich zwölf Funktionsfelder in einem Fragment sowie dieses Manifest ergänzt. P6 ohne offene Fundstellen; 77 der 245 Fälle erfasst, 168 in den Folgepaketen. Keine Aktivierung, Schema-, Karten- oder UI-Änderung; unabhängige Belegprüfung folgt.
- Technische Erfassungsprüfung: alle 18 neuen wörtlichen Auszüge in zehn vorhandenen Original-PDFs einschließlich Seitenangabe bestätigt. Funktionslängen 29–80 Zeichen. Strikter Modellimport 2.197 Institutionen/3.350 Beziehungen; alle zwölf P6-Funktionen sichtbar. Rohbestand 2.216 eindeutige Institutionen, 1.299 Orte, 1.153 Quellen, 16.663 Belegverweise und 3.438 rohe Beziehungen, ohne fehlende Referenzen oder Quellenkonflikte. Prettier 3.10.3, Typecheck, Build und alle 15 gezielten Domain-Tests bestanden. Vollständigen Domainlauf zusätzlich gestartet.

## P6 – Unabhängige Belegprüfung und Einarbeitung (29.12.2026)

- Die unabhängige Prüfung des exakten Erfassungsstands `f910adcc29e7f02d891c829e87b40dc7e49567bf` bestätigt alle zwölf Kurzfunktionen (29–80 Zeichen) und sämtliche 18 wörtlichen Belegauszüge einschließlich Fundstellen und rechtsträgerspezifischer Zuordnung. Alle zehn verwendeten Original-PDFs wurden erneut direkt abgerufen. Insbesondere die ÖSA-Satzungen (Druck-S. 6/PDF-S. 8 und Druck-S. 18/PDF-S. 20), die unterschiedlichen Aufgaben der beiden Oldenburger Rechtsträger und die VöV Rück ohne Gewinnstreben sind bestätigt. Keine sachliche oder formale Korrektur erforderlich.
- Gegenüber P5 ausschließlich zwölf Funktionsfelder im VGH-Fragment und diese Forschungsnotiz geändert, keine neuen Quellen. Alle 318 Dateiblobs des exakten entfernten Erfassungsstands verifiziert. Strikter Modellimport 2.197 Institutionen und 3.350 Beziehungen; alle zwölf P6-Funktionen darin geladen. Rohbestand 2.216 eindeutige Institutionen, 1.299 Orte, 1.153 Quellen und 16.663 Belegverweise; 3.438 rohe Beziehungen, keine fehlenden Referenzen und keine Quellenkonflikte.
- Prettier 3.10.3, Typecheck, In-Memory-Build und alle 15 gezielten Domain-Tests bestanden. Der Fehler in `tests/brandenburg-berlin.test.ts:146` (vier Quellen mit Abrufdatum 29.12.2026 nach dem Fragment-Aktualisierungsdatum 28.12.2026) wurde unabhängig sowohl im P6-Stand als auch im zum Vorgänger identischen Daten-/Code-Stand reproduziert; er bleibt sachfremd und unangetastet. Der vollständige Domainlauf war zum Zeitpunkt dieser unabhängigen Prüfung noch nicht abgeschlossen.

P6 ist damit geprüft; 77 von 245 Fällen erfasst, 168 in den Folgepaketen. P7 (15 Gesellschaften in Baden-Württemberg) folgt gemäß Manifest. Keine Aktivierung, Schema-, Karten- oder UI-Änderung.

## P7 – Erfassung (29.12.2026)

- Alle sechs Kreditgarantiegemeinschaften und acht SVB-Gesellschaften wurden einzeln über den gemeinsamen amtlichen Registerportal-Suchzugang abgerufen (Aktueller Abdruck, AG Stuttgart, jeweilige HRB-Nummer im Quellentitel). Gegenstand jeweils PDF-S. 1, Nr. 2 c). Bei der KGG wird die Förderung durch Bürgschaften Dritter bzw. deren Ermöglichung von der Verwaltung ihrer Beteiligung an der Bürgschaftsbank getrennt. Ergänzender Primärbeleg: Geschäftsbericht 2025 der Bürgschaftsbank und MBG Baden-Württemberg, PDF-S. 86, benennt alle sechs KGG als reine Verwaltungsgesellschaften. Bei der SVB Nr. 1–6 ist der Gegenstand insbesondere auf die Sparkassen-Beteiligungen Baden-Württemberg GmbH gerichtet; bei der Nr. 10 auf SVB Nr. 4 und bei der Nr. 7 auf SVB Nr. 6. Die acht individuellen Registerauszüge belegen dies ausdrücklich, nicht bloß die Firmennamen.
- MBG Baden-Württemberg: bestehender gemeinsamer Original-Geschäftsbericht 2025, PDF-S. 14, eigene Aufgaben der MBG (Beteiligungskapital für den Mittelstand und Management von Beteiligungsfonds). Die Finanzierungsrolle wird von derjenigen der Bürgschaftsbank getrennt gehalten.
- Vierzehn neue amtliche Registerquellen (Abrufdatum 29.12.2026; das Registerportal erzeugt die PDFs sitzungsbezogen, der Quellentitel enthält die reproduzierbare AG-/HRB-/AD-Kennung), eine bestehende Originalquelle wiederverwendet. Keine Stichtagsbehauptung aus späteren Registerauszügen; `asOf` bleibt in allen Funktionsbelegen offen. Keine offenen Fundstellen. Ausschließlich fünfzehn Funktionsfelder und erforderliche Quellen im Baden-Württemberg-Fragment sowie dieses Manifest ergänzt. 92 der 245 Fälle erfasst, 153 in den Folgepaketen. Keine Aktivierung, Schema-, Karten- oder UI-Änderung; unabhängige Belegprüfung folgt.
- Technische Erfassungsprüfung: 17 Auszüge in 15 direkt abgerufenen Original-PDFs, Funktionslängen vor einem Semikolon 45–80 Zeichen. Strikter Modellimport 2.197 Institutionen/3.350 Beziehungen; alle 15 P7-Funktionen sichtbar. Rohbestand 2.216 eindeutige Institutionen, 1.299 Orte, 1.167 Quellen, 16.680 Belegverweise, 3.438 rohe Beziehungen, ohne fehlende Referenzen oder Quellenkonflikte; neun vorbestehende Institutionsüberlagerungen unverändert. Prettier 3.10.3, Typecheck, Build und alle sechs gezielten Baden-Württemberg-Domain-Tests bestanden. Vollständigen Domainlauf zusätzlich gestartet.

## P7 – Unabhängige Belegprüfung und Einarbeitung (29.12.2026)

- Die unabhängige Prüfung des exakten Erfassungsstands `4e29c44b0a2d53886bf187860a58aab68e0a40b9` bestätigt sämtliche 17 wörtlichen Auszüge in 14 individuell erneut abgerufenen amtlichen Registerabdrücken und dem Originalgeschäftsbericht der Bürgschaftsbank/MBG Baden-Württemberg. Die Rechtsträger, Registerangaben und Fundstellen sind bestätigt; die zeitlich nach dem Stichtag abgerufenen Registergegenstände erhalten keine unbelegte Stichtagsangabe.
- Präzisierung der sechs Kreditgarantiegemeinschaften: Der Geschäftsbericht 2025, PDF-S. 86, bezeichnet alle sechs ausdrücklich als reine Verwaltungsgesellschaften und Gesellschafter der Bürgschaftsbank. Der im Profil allein sichtbare erste Satzteil benennt daher nun die Beteiligungsverwaltung, die registerbelegte Förderzielsetzung steht je Rechtsträger hinter dem Semikolon. Der wörtliche Geschäftsberichtsauszug ist in allen sechs Funktionen mit der vorhandenen Quelle ergänzt; die individuellen Registerbelege bleiben erhalten. Keine anderen Funktions- oder Datenänderungen.
- Gegenüber P6 ausschließlich 15 Funktionsfelder, 14 neue Quellen im Baden-Württemberg-Fragment und diese Forschungsnotiz geändert. Alle 318 Dateiblobs des exakten entfernten Erfassungsstands verifiziert. Strikter Modellimport auch nach der Präzisierung: 2.197 Institutionen und 3.350 Beziehungen; die sechs präzisierten Funktionen sind mit je zwei Belegen im Modell sichtbar. Rohbestand 2.216 eindeutige Institutionen, 1.299 Orte, 1.167 Quellen, 16.686 Belegverweise und 3.438 rohe Beziehungen, ohne fehlende Referenzen oder Quellenkonflikte. Neun vorbestehende Institutionsüberlagerungen bleiben unverändert.
- Unabhängig Prettier 3.10.3, Typecheck, In-Memory-Build und sechs gezielte Domain-Tests bestanden. Nach Einarbeitung des Präzisierungspunkts Prettier, strikten Modellimport, Referenzprüfung und alle sechs Baden-Württemberg-Domain-Tests erneut bestanden. Der vollständige Domainlauf war zum Zeitpunkt der Belegprüfung noch nicht abgeschlossen.

P7 ist damit geprüft; 92 der 245 Fälle erfasst, 153 in den Folgepaketen. P8 (15 weitere Gesellschaften) folgt gemäß Manifest. Keine Aktivierung, Schema-, Karten- oder UI-Änderung.

## P8 – Erfassung (29.12.2026)

- SVB Nr. 8 und 9: amtliche Registerauszüge (AD) des AG Stuttgart, HRB 23446 bzw. 23449, PDF-S. 1 Nr. 2 c), beide ausdrücklich Beteiligung an SVB Nr. 6. Vier bayerische KGG: individuelle ADs des AG München, HRB 4598 (Gartenbau), 3988 (Handel), 3912 (Handwerk), 7310 (HoGa) – jeweils Halten und Verwaltung der Beteiligung an der Bürgschaftsbank Bayern zur jeweiligen Zielgruppenförderung; tatsächliche Beteiligungsverwaltung vor dem Semikolon. BayBG: unmittelbar abrufbare eigene Seite, stille und offene Mittelstandsbeteiligungen sowie Venture Capital.
- VKB Rechtsschutz Vertriebs- und Service: aktueller AD AG München HRB 240788, PDF-S. 1 Nr. 2 c) und 6 b), belegt die Rolle und Verschmelzung der gleichnamigen früheren HRB 42052 auf die nunmehr gleichnamige Gesellschaft (Vertrag und Beschlüsse 25.07.2025). Der vorhandene Datenstand bezieht sich auf den Stichtag 31.12.2025, der AöR-Geschäftsbericht 2025, PDF-S. 56, nennt den am Stichtag bestehenden Rechtsträger, ebenso die bereits dokumentierte ÖRAG-Relation ab 18.12.2025. Der Konzern-Geschäftsbericht 2025 erläutert auf PDF-S. 185 die Verschmelzung/Umfirmierung und den Gesellschaftszweck (amtliche AD-Originale direkt abrufbar; ursprünglicher Konzernbericht-URL 403, Originaltext indexiert). Keine Änderung der bestehenden ID, Beziehung oder Stammdaten. Der Funktionssatz bezieht sich auf den verbleibenden Rechtsträger, nicht die erloschene Gesellschaft.
- Die Beteiligungsgesellschaft der Sparkassen des Landes Brandenburg mbH & Co. KG wird von der gleichnamigen Komplementär-GmbH unterschieden: Originalberichte der Bürgschaftsbank Brandenburg (PDF-S. 21) und der MBG Berlin-Brandenburg (PDF-S. 3) führen sie als Gesellschafterin, der Originalabschluss der Sparkasse Uckermark (S. 10/PDF-S. 14) führt die KG und GmbH getrennt. Nur diese belegte Beteiligungsrolle wird erfasst, kein weitergehender Satzungszweck zugeschrieben. Das Registerportal lieferte bei der KG-Suche keine auswertbare Zweckangabe (503/keine Treffer bei verkürzter Firmenbezeichnung). MBG Berlin-Brandenburg: eigene Website direkt, Kapitalgeber über stille Beteiligungen.
- Finanzholding der Sparkasse in Bremen und HASPA Finanzholding: jeweiliger Tochterabschluss 2025, PDF-S. 57 bzw. PDF-S. 3, Muttergesellschafts-/Sparkassenauftrag. Freie Sparkassen Beteiligungsgesellschaft: einzelner amtlicher AD AG Hamburg HRB 133845, PDF-S. 1 Nr. 2 c), Erwerb und Verwaltung von Beteiligungen, die der Bankgeschäftstätigkeit der Gesellschafter dienen. MBG Hamburg: eigener Geschäftsbericht 2025 S. 2/PDF-S. 3, stille Beteiligungen und regionale Zielgruppe. neue leben Holding: zwei rechtsträgerspezifische Original-Geschäftsberichte 2025 der Lebens- und Unfallversicherung, jeweils S. 2/PDF-S. 4, belegen beide 100%igen Tochtergesellschaften (kein Konzernproduktversprechen als Tätigkeit der Holding).
- Zehn neue Quellen (acht amtliche individuelle Registerauszüge, zwei eigene Websites), acht vorhandene Quellen wiederverwendet. Register-PDFs sind sitzungsbezogen; HRB, Gericht, AD und Abrufzeit erlauben reproduzierbare Recherche. Keine `asOf`-Angaben aus späteren ADs/aktuellen Websites abgeleitet. Keine offene Funktionsfundstelle. Nur fünfzehn Funktionen und nötige Quellen in vier Datenfragmenten sowie dieses Manifest ergänzt. 107/245 Fälle erfasst, 138 verbleiben in den nachfolgenden Paketen. Aktualisierungsdatum der Fragmente sowie vorbestehende sachfremde Zeitstempel-/Formatfehler unberührt (echtes Abrufdatum der neuen Quellen ausdrücklich 29.12.2026). Keine Aktivierung, Schema-, Karten- oder UI-Änderung; unabhängige Belegprüfung folgt.

## P8 – Unabhängige Belegprüfung und Einarbeitung (29.12.2026)

- Die unabhängige Prüfung des exakten Erfassungsstands `97ca7200d1a02967dc592ea4a0eaa288bf0a6ce4` bestätigt alle 15 rechtsträgerspezifischen Kurzfunktionen (42–86 Zeichen) und sämtliche 22 wörtlichen Auszüge einschließlich Fundstellen. 17 der 18 Quellen wurden eigenständig erneut direkt abgerufen (sieben der acht amtlichen Registerabdrucke und alle zehn übrigen Originale). Der amtliche Treffer HRB 133845 Hamburg war sichtbar, der erneute AD-Download scheiterte wegen ausdrücklich gemeldeter Überlastung des Registerportals; der Prüfer hat den am selben Tag bereits direkt abgerufenen amtlichen Original-PDF vollständig selbst geprüft. Kein inhaltlicher Korrekturbedarf. Insbesondere die tatsächliche Beteiligungsverwaltung der vier bayerischen KGG und der SVB-Gesellschaften Nr. 8/9, die rechtsträgergenaue Verschmelzung bei VKB Rechtsschutz und die Unterscheidung der Brandenburger KG von ihrer Komplementär-GmbH sind bestätigt.
- Gegenüber P7 ausschließlich 15 Funktionsfelder, zehn neue Quellen in vier Datenfragmenten sowie die Forschungsnotiz geändert. Alle 318 Dateiblobs des exakten entfernten Erfassungsstands verifiziert. Strikter Modellimport 2.197 Institutionen und 3.350 Beziehungen; alle 15 P8-Funktionen darin geladen. Rohbestand 2.216 eindeutige Institutionen, 1.299 Orte, 1.177 Quellen und 16.708 Belegverweise; 3.438 rohe Beziehungen, keine fehlenden Referenzen oder Quellenkonflikte.
- Nach unabhängiger Prüfung Prettier 3.10.3, Typecheck, In-Memory-Build und 24 von 25 gezielten Domain-Tests bestanden. Brandenburg-Berlin enthielt bereits im Vorgänger vier Quellen mit Abrufdatum 29.12.2026 bei Fragment-Aktualisierungsdatum 28.12.2026, P8 ergänzte eine fünfte; auch Bremen-Hamburg erhielt in P8 eine Quelle mit diesem Abrufdatum. Das Aktualisierungsdatum wird daher in genau diesen beiden am 29.12.2026 tatsächlich bearbeiteten Fragmenten auf diesen Tag gesetzt. Abrufdaten, Stichtag, Dateninhalte und Tests bleiben unverändert. Alle 25 gezielten Domain-Tests mit der Korrektur im tatsächlich geladenen Modell bestanden; die sonstigen vorbestehenden Zeitstempel- und Formatprobleme bleiben unangetastet. Der vollständige Domainlauf war zum Zeitpunkt der Belegprüfung noch nicht abgeschlossen.

P8 ist damit geprüft; 107 der 245 Fälle erfasst, 138 in den Folgepaketen. P9 (15 weitere Gesellschaften) folgt gemäß Manifest. Keine Aktivierung, Schema-, Karten- oder UI-Änderung.
