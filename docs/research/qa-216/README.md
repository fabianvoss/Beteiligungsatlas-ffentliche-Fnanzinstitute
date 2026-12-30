# #216 – deterministische Browser-Abnahme (Entwicklungsstand)

Diese Änderung betrifft die **Prüfstrategie**, nicht die Freigabe der Karte. Die bisherigen Fehler, Zeitüberschreitungen und nicht ausgeführten Titel gelten dadurch nicht als bestanden.

## Manifest vor der Ausführung

Der Generator `node tests/representative-manifest.ts` durchsucht den tatsächlichen Modellbestand vollständig und wählt unabhängig von Browserergebnissen. Bei Gleichstand entscheidet die vollständige lexikografische Identität Ansicht/Fokus/Quelle/Ziel. Gemessen wird die Kantenzahl, eindeutige Stationszahl, größte Ein- oder Ausgangsverzweigung und die Länge eines kürzesten gerichteten Pfads (nicht die Zahl paralleler Kanten). Die mittlere gewöhnliche Klasse kommt aus den tatsächlichen Wegen mit drei bis sechs Stationen. Die ursprünglichen bekannten Fehlerwege sind explizite Pflichtfälle und werden nicht durch die Größenstichprobe verdrängt.

Der historische, unveränderte Prüfdatenstand `ec99cf9f9a9f80bc35bf6a6f8681275d14517560` hat 2.197 Institutionen, 3.350 Beziehungen, SHA-256 `0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe` (BigInt mit n). Der vollständige Modell-Zensus umfasst 30.731 Vermögen- und 4.600 Einfluss-Wegidentitäten. Vor Browserausführung wurden 32 Wege, 26 Netze sowie je 16/20 Gezielt-Bedienungs-/Himmel-Fälle bestimmt, ohne eine fehlende Pflichtidentität. Das [exakte Manifest](representative-ec99.json) enthält alle gewählten Stations- und Beziehungs-IDs, geordneten Schritte, Gründe und die exakten historischen ungeklärten Segmente. Richtung und Beziehungs-ID jeder Station wurden gegen die Modellbeziehungen geprüft (auch offene Prüfbeziehungen, die kein Graphstrich sind). Die Liste enthält keinen Browser-Erfolgsbefund.

Die aktuell kleinere, bereits veröffentlichte Datenfassung enthält nur 1.093 Institutionen und 1.402 Beziehungen. Pflichtfälle aus noch nicht aktivierten Daten werden ausdrücklich im erzeugten Manifest unter `missing` aufgeführt. Das ist keine Abnahme des vollständigen Bestands. Bei exakt diesem vollständigen oder größerem Datenstand sind fehlende Pflichtfälle ein Fehler, Mehrdeutigkeiten immer. Ein späterer fachlich belegter Wegfall eines Wegs erfordert eine ausdrückliche Korrektur des Manifests, keine stille Substitution.

## Aufruf und Prüfgrenzen

- Normal: `pnpm test:browser`, in der CI Desktop/Mobil und WebKit/iPhone; alle anderen regulären Browser-Specs bleiben vollständig erhalten. Konfiguration erzeugt das Manifest einmal vor der Discovery. Ein explizites `ATLAS_EXPECT_STOCK=<SHA-256>` sichert eine erwartete Datenfassung. Die CI speichert das Manifest pro repräsentativem Shard als Artefakt.
- Vollständige ursprüngliche Browser-Diagnose: `ATLAS_ALL_NETS=1 pnpm exec playwright test all-nets.spec --project=Desktop --project=Mobil`; WebKit: `WEBKIT=1 ATLAS_ALL_NETS=1 pnpm exec playwright test all-nets.spec --project=iPhone --workers=1`. Ursprüngliche Titel, Assertions und 30-s-Testtimeout bleiben bestehen; die vollständige Datei ist unverändert. Historisches 1.383-Titel-Manifest: [canonical-full-manifest.jsonl](../sternwolken-200/canonical-full-manifest.jsonl).
- Repräsentative Fälle nutzen denselben realen Browser-/Kartenharness einschließlich ursprünglicher Bedingungen. Zusätzlich werden die erwarteten Identitäten überprüft. Die Nutzerpräzisierung zu sichtbar anklickbaren Teilsternen bei nachweislich dichten Wegen wird in einem getrennten produktiven Nachweis umgesetzt, nicht durch eine pauschale Lockerung hier.
- Der vollständige fachliche Zensus, Domain-Tests, Belegprüfung, unabhängige Quellenkontrolle und die gewöhnlichen Browser-Specs bleiben unangetastet. Performance-Sondermessungen und die vollständig nachgewiesenen Sternwolken (82 Ansichten / 12.715 Einzelbeziehungen; #174) bleiben separate Belege, nicht stellvertretende Wegfreigaben.

## Noch zu klärende alte rote Titel

Im ursprünglichen nativen Run 52734925290 wurden etliche Jobs durch den Jobdeckel beendet; unter den abgebrochenen Segmenten sind insbesondere die im Manifest `unknown` exakt aufgeführten unter 30 s rot gemeldeten Titel ohne ausgegebene konkrete Fehleridentität. Das sind keine nachgewiesenen Timeouts und keine bestandenen Produktprüfungen. Vor vollständiger Abnahme jeweils begrenzte, titelgenaue Diagnose mit festgeschriebener Fokus-/Wegliste, tatsächliche Fehler in die Pflichtregressionen aufnehmen. Keine Wiederholung bereits abgeschlossener grüner Tests, kein Hochsetzen des Limits zur Maskierung. Alle weiteren alten Timeout-/Abbruch-Titel bleiben im Originalmanifest und den historischen Laufprotokollen erhalten; nicht ausgeführte Titel sind nicht grün. Der frühere hunderte-Wege-Aggregat-Timeout ist zudem durch identisch alten Produktionscode auf gleichem Bestand belegt. Einzelwege werden separat gemessen (Germersheim, Mayen-Koblenz, Landstuhl); lange extreme Ladezeit ist nachrangig, sichtbare Fehler nicht.

### Neue punktgenaue native Befunde zum Nutzerkriterium

Am unveränderten b27-Kandidaten, native Diagnose Run 52782925026 / Job 163376197741: Zweckverband Vorderpfalz → Deutsche Rück: 15 Stationen/19 Kanten, davon 14 Vollsymbole und ein tatsächlich einzeln gezeichneter und roh/gerundet exakt treffbarer Sachsen-Stern. Beide Endpunkte vollständig, alle 19 Linien/Zahlen und alle Stationen aus der Nähe exakt, Wiederöffnung/Rückkehr bestätigt. Das besteht das präzisierte Benutzerkriterium, **nicht** die ältere Vollsymbol-Assertion; die repräsentative Suite behält die strenge alte Assertion bis zur separaten, belegten Integration des neuen Prüfkriteriums.

Sparkasse Vorderpfalz → OEV (19/29) und Zweckverband Vorderpfalz → OEV (20/30) haben tatsächliche sichtbare und treffbare Zwischensterne und vollständigen Nahbereich. Beide bleiben **echte rote Geometriefälle** (fremde Linien kreuzen/tangieren Stationskörper; sechs Öffnungsquoten je Fall fehlen, Notwendigkeit der Aufschiebung noch nicht vollständig belegt). Keine pauschale Ausnahme. #215 bleibt optional.

### Historische dynamische Fingeranker

Die früheren release.spec-Fälle HSGV, Heppenheim, Eifelkreis, Helaba und ÖSA Leben bezeichneten teils dynamisch gewählte weit entfernte Ankerpunkte, nicht eine feste Fokus-/Ziel-Testidentität. `release.spec.ts` einschließlich des tatsächlichen Pinch-Ankers und seiner Grenze von <5 Pixeln bleibt unverändert. Die bekannten Institutions-IDs sind als Himmel-/Bedienungsrisiken vermerkt; sie werden nicht als bereits exakt wiederholte historische Fingerkoordinaten ausgegeben. Wo die früheren Ankerpositionen im neuen Bestand noch erreichbar sind, folgt eine punktgenaue Diagnose mit echten Koordinaten; ein durch tatsächliches Bestandswachstum veränderter Ausgangspunkt wird dokumentiert, nicht erfunden.

## Prüfstatus

Dieses Paket bereitet die Auswahl und die Ausführung vor. Es ersetzt keine unabhängige Codeprüfung oder native Ausführung auf dem exakten Kandidaten. Vor Freigabe: exaktes Manifest, Typen/Format, tatsächliche native Stichprobe und bekannte Regressionen, notwendige Diagnose der ungeklärten roten Fälle, vollständiger Fachcheck; keine Datenaktivierung oder Main-Merge durch dieses Paket.
