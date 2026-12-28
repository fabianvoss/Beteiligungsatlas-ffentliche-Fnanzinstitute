# Sitz und Land

Stand 28.12.2026, Tickets #102, #33 und #32. Daten: `data/sitze-2025-12-31.json`.

- Den Sitz selbst belegt jede Institution in ihrem eigenen Feld `seats`. Diese Datei ordnet nur den genannten Ort seinem Land zu.
- Quelle ist das Gemeindeverzeichnis des Statistischen Bundesamts, Gebietsstand 31.12.2025. Der Auszug je Ort gibt Regionalschlüssel und Gemeindenamen der genannten Zeile wieder. Die ersten beiden Ziffern des Schlüssels sind das Land.
- Gleichnamige Orte sind nach dem Verbandsgebiet der Institution entschieden: Burgdorf (Region Hannover), Eisenach und Mühlhausen (Thüringen), Freiberg (Sachsen), Homburg und Neunkirchen (Saarland), Husum und Mölln (Schleswig-Holstein), Münster (Nordrhein-Westfalen), Schwerin (Mecklenburg-Vorpommern), Erbach, Friedberg, Laubach und Offenbach (Hessen).
- Die Belege nennen „Offenbach“ und „Offenbach am Main“; beide Schreibweisen verweisen auf dieselbe Zeile.
- Für Nordrhein-Westfalen ergänzt #32 zunächst 72 Orte, die vertiefte Sitzprüfung weitere 154. Alle 352 neu erfassten Institutionen (70 Banken, 42 Zweckverbände, 240 Kommunen) haben einen Sitzbeleg. Die DSGV-Schreibweisen „Olpe / Biggesee“, „Hattingen Ruhr“ und „Geseke Westf“ verweisen auf Olpe, Hattingen und Geseke. „Langenfeld“ steht für Langenfeld (Rheinland). „Neuenkirchen (Kreis Steinfurt)“ und „Neunkirchen (Kreis Siegen-Wittgenstein)“ unterscheiden sich von den gleichnamigen Orten in Niedersachsen und im Saarland.
- Harburg ist ein Stadtteil und steht deshalb unter Hamburg. Prag, Luxemburg-Findel und Zürich liegen im Ausland und haben keinen Eintrag.
- `pnpm belege` meldet die Quelle als nicht lesbar, weil sie eine Excel-Datei ist. Die Auszüge sind aus der Datei selbst übernommen.
- Offen sind die Sitze, die noch keine Quelle im Bestand belegt, vor allem bei Kommunen und Sparkassenzweckverbänden (#124).
