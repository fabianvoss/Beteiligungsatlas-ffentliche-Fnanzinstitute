# FIDES-Gesellschaften und Sicherungssystem der Sparkassen-Finanzgruppe

Recherche zu [#11](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/11). Stichtag 31.12.2025, Abruf 24.12.2026. Belege stehen mit Auszug und Fundstelle in [`data/sicherungssystem-2025-12-31.json`](../../data/sicherungssystem-2025-12-31.json), bei den Gesellschaften auch in den Datenbeständen zu Helaba und NORD/LB.

## Was das Sicherungssystem rechtlich ist

| Frage                    | Befund                                                                                                                                                                                                                 | Fundstelle                                                                |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Rechtsnatur              | Als Einlagensicherungssystem anerkanntes institutsbezogenes Sicherungssystem, keine eigene Rechtsperson                                                                                                                | Rahmensatzung § 1 Abs. 1, S. 10                                           |
| Träger                   | DSGV e.V. als Rechtsträger, zugleich formaler Anspruchsgegner der Einleger                                                                                                                                             | Rahmensatzung § 1 Abs. 1, S. 10 und § 16, S. 19–20                        |
| Zwei Fonds               | Seit dem 1.1.2025 neben dem Einheitlichen Stützungsfonds ein Zusatzfonds. Dessen ZF-Teilvermögen gehören nicht zum Einheitlichen Stützungsfonds, aber zum Sicherungssystem.                                            | § 134 Abs. 1 und 2, § 135 Abs. 2, S. 90                                   |
| Sparkassenstützungsfonds | Elf Sparkassen-Teilfonds bei den Regionalverbänden, je mit zwei rechtlich unselbstständigen Sondervermögen (ESF- und ZF-Teilvermögen). Das Sicherungssystem erhält Verfügungsmacht und Vollmachten für Stützungsfälle. | Präambel, S. 8; § 40 Abs. 1, S. 35; § 41 Abs. 3, S. 36                    |
| Landesbanken             | „Sicherungsreserve“, Teilfonds mit zwei unselbstständigen Sondervermögen beim DSGV. Die DSGV-Bilanz führt beide im Verwaltungsvermögen.                                                                                | § 79 Abs. 1, S. 59; Jahresabschluss 2025, PDF-S. 3; SA.49094 Rn. 40, S. 8 |
| Landesbausparkassen      | Eigener Teilfonds mit zwei Vermögen, ebenfalls im Verwaltungsvermögen des DSGV                                                                                                                                         | Jahresabschluss 2025, PDF-S. 3                                            |
| Öffentliche Mittel       | „Die Mittel des Sicherungssystems sind keine öffentlichen Mittel.“                                                                                                                                                     | Rahmensatzung, Präambel, S. 9                                             |

Der DSGV ö.K. kommt in diesen Fundstellen nicht vor. Die hier erfassten Rollen liegen beim DSGV e.V.

## Die Gesellschaften

| Gesellschaft | Handelt für                        | Treugeber laut Quelle                                                      | Gehaltener Anteil | Sitz   |
| ------------ | ---------------------------------- | -------------------------------------------------------------------------- | ----------------- | ------ |
| FIDES Alpha  | Sparkassenstützungsfonds           | Sparkassen-Regionalverbände (Helaba-Satzung § 4 Abs. 1, S. 7)              | Helaba 4,106 %    | Berlin |
| FIDES Beta   | Sicherungsreserve der Landesbanken | DSGV e.V. (ebenda)                                                         | Helaba 4,106 %    | Berlin |
| FIDES Gamma  | Sparkassenstützungsfonds           | Regionalverbände (SA.49094 Rn. 40; Drs. 18/9549; Staatsvertrag § 3 Abs. 3) | NORD/LB 11,89 %   | Berlin |
| FIDES Delta  | Sicherungsreserve der Landesbanken | DSGV e.V. (ebenda)                                                         | NORD/LB 11,89 %   | Berlin |

Alle vier sind GmbHs. Der DSGV e.V. führt ihre Anteile im [Jahresabschluss 2025](https://www.lobbyregister.bundestag.de/media/2c/df/832590/DSGV_Bilanz_2025.pdf) als Anteile an verbundenen Unternehmen (Alpha und Beta je 27.500,00 €, Gamma und Delta je 29.316,20 €). Das sind Buchwerte, keine Quoten. Laut Kommission werden Gamma und Delta vom DSGV in seiner Funktion für das Sicherungssystem kontrolliert (Rn. 40), laut Drs. 18/5173, S. 4 hat er sie gegründet. SA.49094, S. 9, Fn. 16, nennt sie „the two "FIDES" SPVs established by the IPS“. Den Sitz Berlin von Alpha und Beta nennt die Trefferliste des Bundesanzeigers zu den Abschlüssen 2012 (Stand 2013), bei Beta auch der Helaba-Geschäftsbericht 2025, PDF-S. 365. Dieselbe Liste führt „FIDES Alpha GmbH (vormals: Salvo Garantiegesellschaft mbH)“.

Die [Investorenpräsentation der Helaba vom November 2026](https://www.helaba.com/sites/default/files/media/document/2026-10/ir_2026_de.pdf), Folie 7, nennt Alpha „Treuhänder der regionalen Sparkassenstützungsfonds, vertreten durch den DSGV“ und Beta „Treuhänder der Sicherungsreserve der Landesbanken, vertreten durch den DSGV“. Sie hat einen Stand nach dem Stichtag, stützt aber die Linie vom Fonds unmittelbar.

Eine Beteiligung des Sparkassen-Verbunds an den Landesbausparkassen über FIDES wurde nicht gefunden.

## Darstellung

Der Weg führt über die Fonds, damit im Netz steht, wofür die Gesellschaften handeln ([ADR-0008](../adr/0008-treuhand-fuer-fonds-des-sicherungssystems.md)).

- Sicherungssystem, „Sparkassenstützungsfonds“ und „Sicherungsreserve der Landesbanken“ sind unselbstständige Einheiten. Das System gehört zum DSGV e.V., die beiden Fonds sind Teile des Systems (Rahmensatzung § 1 Abs. 2).
- Jeder der elf Regionalverbände ist dem Sparkassenstützungsfonds organisatorisch zugeordnet. Gemeint ist je sein eigenes Sondervermögen. Die Verbände nennt die [DSGV-Seite](https://www.dsgv.de/s-finanzgruppe/sicherungssystem.html) als Träger der elf Fonds.
- Treuhand führt von den Stützungsfonds zu Alpha und Gamma und von der Sicherungsreserve zu Beta und Delta. Der rechtliche Treugeber (Regionalverbände oder DSGV e.V. als Träger) steht mit Beleg im Vermerk der Linie.
- Die Anteile des DSGV e.V. an den vier Gesellschaften stehen nur im Profil. Als Kapitalbeteiligung mit offener Quote erhielte der Verein in der Rechnung mittelbare Anteile an Helaba, NORD/LB und deren Beteiligungen, auch über Alpha und Gamma, die für die Stützungsfonds handeln. Außerdem wäre die Kapitalstruktur der Gesellschaften dann als teilweise erfasst zu führen.

## Wo die Quellen etwas anderes zeigen als die Ausgangsannahme

- Die Gesellschaften „gehören zum Sicherungssystem“: Keine Fundstelle nennt sie Teil oder Mitglied des Systems. Rahmensatzung (103 Seiten), DSGV-Satzung und DSGV-Seite erwähnen FIDES nicht. Die Kommission nennt sie vom Sicherungssystem errichtete Zweckgesellschaften (S. 9, Fn. 16).
- Treugeber ist nach Staatsvertrag und Helaba-Satzung der DSGV e.V. oder die Regionalverbände, weder das System noch ein Fonds. Die Linie vom Fonds ist eine Darstellungsentscheidung.
- Der [Konzerngeschäftsbericht 2025 der NORD/LB](https://www.nordlb.de/fileadmin/redaktion/Investor_Relations/pdf/2025/NORDLB_Konzerngeschaeftsbericht_2025.pdf), S. 14 und 127, nennt als Träger dagegen „das Sicherungssystem der Sparkassenfinanzgruppe mit den zwei Treuhandgesellschaften“. Satzung und Staatsvertrag nennen die Gesellschaften selbst als Träger.
- Die Zuordnung von Gamma zu den Stützungsfonds steht nicht im Staatsvertrag, der beide Treugeber zur Wahl nennt, sondern im Beschluss der Kommission und in der Antwort der Landesregierung.

## Gesucht und nicht gefunden

- **Helaba-Satzung in der Fassung zum Stichtag:** Die englische Fassung nach der Änderung vom 12.07.2024 war am 24.12.2026 unter ihrer Adresse nicht mehr abrufbar (404). Der [Staatsanzeiger Hessen 32/2024](https://www.staatsanzeiger-hessen.de/browse/document/1f912444-dc04-358f-9b24-89d8c7e43f34), S. 713 f., enthält nur die Änderungen, darunter FIDES Alpha und Beta als Träger (§ 3 Abs. 1), nicht den Treuhand-Wortlaut aus § 4 Abs. 1. Eine Kopie im Webarchiv ist aus dieser Umgebung nicht erreichbar. Die Auszüge aus der Fassung 2024 stammen vom Abruf am 21.12.2026.
- **Weitere FIDES-Gesellschaften:** Die DSGV-Bilanz 2025 führt nur vier. Kein Treffer für „FIDES“ in den Finanzberichten der Sparkassen-Finanzgruppe 2021, 2024 und 2025, den Abschlüssen 2025 von LBBW (Konzern und HGB), BayernLB, SaarLB, dem Jahresbericht 2025 des SV Saar und der Teilfonds-Satzung des SVWL. Die Suche im Bundesanzeiger nach „FIDES Epsilon“ und „FIDES Zeta“ ergab nichts. Berichte der übrigen Regionalverbände wurden nicht durchsucht.
- **Jahresabschlüsse der Gesellschaften:** Die Suche im Bundesanzeiger nach den vollen Firmen zeigte nur Abschlüsse 2011 (Alpha) und 2012 (Alpha, Beta), für Gamma und Delta keine. Die Anzeige verlangt ein Captcha, das nicht gelöst wurde. Das Unternehmensregister lieferte am 24.12.2026 bei zwei Versuchen eine Fehlerseite. Spätere Jahrgänge können dort hinterlegt sein.
- **Gegenstand laut Handelsregister:** Nur über Sammeldienste gefunden, deshalb nicht erfasst. Nach diesen Treffern nennt der Gegenstand bei Alpha die Sparkassenstützungsfonds der Regionalverbände und bei Beta die Sicherungsreserve beim DSGV. Ein Registerausdruck würde das belegen.
- **Gesellschafterquoten, Treuhandverträge, Weisungsrechte, Anteil je Verband oder Fonds:** in keiner gelesenen Quelle.
- Ein früherer DSGV-Jahresabschluss (2023) war unter der per Suche gefundenen Adresse nicht abrufbar (404).

## Trefferliste im Bundesanzeiger

Die Trefferliste hat keine eigene Adresse. Weg dorthin: auf der [Startseite](https://www.bundesanzeiger.de/pub/de/start) „FIDES Alpha“ oder „FIDES Beta“ ins Suchfeld eingeben. Die Einträge stehen unter „Rechnungslegung/Finanzberichte“. Am 2026-12-24 standen dort die drei erfassten Auszüge; `pnpm belege` meldet sie als nicht gefunden, weil es die Suche nicht ausführt.

## Nach dem Stichtag

Laut [Börsen-Zeitung vom 09.12.2026](https://www.boersen-zeitung.de/banken-finanzen/sparkassen-beenden-stuetzungsmassnahmen-bei-nord-lb) sind die Stützungsmaßnahmen bei der NORD/LB beendet. Das ist keine Primärquelle und nicht in den Bestand übernommen.
