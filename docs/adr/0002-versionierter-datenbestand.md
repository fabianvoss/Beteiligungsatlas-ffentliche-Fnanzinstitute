# Versionierter Datenbestand mit dauerhaften Nachweisen

Die fachliche Datenpflege erfolgt in einem vom Programmcode unabhängigen, versionierten Datenbestand im Repository. Dadurch können Rechercheänderungen und deren Belege im Versionsvergleich nachvollzogen werden. Die Browseranwendung verwendet den daraus erzeugten Datenstand für sämtliche Ansichten, Berechnungen und Ausgaben. Der vollständige bearbeitbare Export muss sich unter Erhalt der fachlichen Identitäten, Beziehungen, Regeln, Zeiträume und Belege wieder einlesen lassen. _Überholt am 28.12.2026: Der bearbeitbare Gesamtexport ([#22](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/22)) entfällt, weil die Daten im Repository gepflegt werden._

Der Bestand wird in strukturierten, schemavalidierten JSON-Dateien gepflegt. Stabile Kennungen, typisierte Beziehungen, exakt darstellbare Kapitalbeträge, Gültigkeitszeiträume und einzeln zugeordnete Belege bilden die gemeinsame Datengrundlage. Die Validierung prüft insbesondere Verweise, Eindeutigkeit, widersprüchliche Zeiträume und unerklärte Summendifferenzen.

Bei der Erfassung bleiben Original-URL, Dokumentfassung, Fundstelle und der maßgebliche Belegauszug erhalten. Vollständige Quelldokumente können bei Bedarf archiviert werden. Historische Referenzfälle bleiben so auch bei späteren Änderungen der veröffentlichten Unterlagen nachvollziehbar.
