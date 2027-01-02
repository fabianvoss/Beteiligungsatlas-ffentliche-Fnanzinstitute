# Amtliche Ortspunkte für den Sitzanker

Die Gesamtansicht verwendet die Gemeinde-Ortspunkte des BKG aus VG250 zum Gebietsstand 31.12.2025. Der Abruf erfolgte am 02.01.2027. Das Archiv enthält den Gebietsstand in `dokumentation/aktualitaet.txt` und auf dem Deckblatt der Arbeitsmappe. Der Excel-Download „aktuell“ kann inzwischen einen anderen Stand enthalten. [BKG-Produktseite und Download](https://gdz.bkg.bund.de/index.php/default/open-data/verwaltungsgebiete-1-250-000-stand-31-12-vg250-31-12.html)

## Import wiederholen

Aus dem Archiv `vg250_ebenen_1231/verwaltungsgebiete.xlsx` entpacken. Die ursprüngliche Arbeitsmappe hat die SHA-256-Prüfsumme `6df5d176c305738cc5dd62dba792e7516c17ccdaeb60f92441e4a9a8bada01ec`. Der Import braucht Python und `openpyxl` (geprüft mit 3.1.5). Im Repository ausführen und die erzeugte Datei mit dem versionierten Ergebnis vergleichen.

```sh
python scripts/import-seat-points.py /pfad/verwaltungsgebiete.xlsx /tmp/ortspunkte.json
cmp /tmp/ortspunkte.json data/ortspunkte-2025-12-31.json
node scripts/check-seat-anchors.ts
```

Das Skript prüft den Gebietsstand auf dem Deckblatt. Es liest `AGS`, `LON_DEZ` und `LAT_DEZ` aus `VG250_PK` und verbindet sie über den achtstelligen amtlichen Gemeindeschlüssel (AGS) mit den Ortsbelegen in [sitze-2025-12-31.json](../../data/sitze-2025-12-31.json). Maßgeblich sind Satzart 60 im GV100AD oder die AGS-Spalten im Tabellenblatt des Gemeindeverzeichnisses. Jeder Eintrag unter `places` im [Ergebnis](../../data/ortspunkte-2025-12-31.json) enthält den AGS, die Länge und die Breite. Seine Ortskennung führt zum vorhandenen Beleg mit Quelle, Fundstelle und Auszug.

Identische Amtspunkte zum selben AGS zählen einmal. Unter `missing` steht, welcher Ort ohne eindeutigen Punkt blieb, mit den infrage kommenden AGS, soweit sie belegt waren.

| Rückfallgrund              | Bedeutung                            |
| -------------------------- | ------------------------------------ |
| `noMunicipalityKey`        | Kein AGS auf Gemeindeebene belegt    |
| `ambiguousMunicipalityKey` | Belege nennen verschiedene AGS       |
| `officialPointMissing`     | Kein gültiger Punkt zu diesem AGS    |
| `officialPointNotUnique`   | Mehrere gültige Punkte zu diesem AGS |

## Abgleich für Version 1

1.258 der 1.299 vorhandenen Ortskennungen erhalten einen amtlichen Punkt. Die übrigen 41 sind mit einem Kreisschlüssel (Satzart 40) belegt, etwa Augsburg. Der Import verwendet nur belegte Gemeindeschlüssel.

| Anker für die 2.216 Institutionen mit 3.397 Beziehungen | Anzahl |
| ------------------------------------------------------- | -----: |
| Amtlicher Einzelsitz                                    |  2.022 |
| Mittelwert amtlicher Mehrfachsitze                      |     28 |
| Bisherige Landesrichtung                                |    118 |
| Anordnung aus den Verbindungen                          |     48 |

Die Landesrichtung betrifft 16 Länderknoten und 102 Institutionen mit Sitzen ohne Gemeinde-AGS. Die Netzanordnung betrifft 38 Institutionen ohne erfassten Sitz und zehn mit Auslandssitz. Die beiden NRW-Verbände verwenden Münster (`05515000`) und Düsseldorf (`05111000`). Für die NORD/LB ergibt der Mittelwert aus Hannover (`03241001`), Braunschweig (`03101000`) und Magdeburg (`15003000`) 10,630445° Ost und 52,254429667° Nord.

Die Anwendung verwendet die Ortspunkte in der Projektion der Landespunkte. Sie mittelt über eindeutige Gemeinden, auch über Ländergrenzen hinweg. Fehlt ein Ortspunkt, geht die gesamte Institution auf ihre bisherige Landesrichtung zurück. Ist auch diese offen, greift die Netzanordnung. Die BKG-Daten der Einzeldatei sind in der Hilfe als ausgewählte und übertragene Ortspunkte ausgewiesen. [Karte und Profile](../karte-und-profile.md#himmel) · [Nutzungsbedingungen](https://sgx.geodatenzentrum.de/web_public/gdz/lizenz/deu/nutzungsbedingungen_vg250.pdf)
