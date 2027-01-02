# „Bild gleich“ prüfen

Beim Umbau des Kartencodes (#153, [ADR-0012](adr/0012-module-der-karte.md)) darf sich das Bild der Karte nicht ändern. Das Werkzeug unter `tests/same-picture/` spielt dieselben Abläufe mit zwei Ständen von `src/` und vergleicht nach jedem Schritt alles, was die Karte zeichnet und meldet: Zeichenbefehle beider Ebenen, Szene, Auswahl, `place()` und die Treffer auf einem Raster. Es lebt für diesen Umbau und kann danach entfallen.

## Aufrufen

```sh
pnpm vergleich                    # Ausschnitt, lokal unter einer Minute
pnpm vergleich --all              # alles, wie in der CI
pnpm vergleich --all Wege assets  # nur Abläufe, in deren Namen beides steht
pnpm vergleich --base main~3      # gegen einen anderen Stand
pnpm vergleich --namen            # Namen dürfen sich ändern und werden gezählt
pnpm vergleich --daten ../andere  # Bestand aus einem anderen Arbeitsverzeichnis
```

Ohne `--base` gilt der Stand, an dem der Branch von `origin/main` abzweigt; vorher also `git fetch origin main`. Verglichen wird der Arbeitsstand, auch ohne Commit. Nur `src/` kommt aus der Basis, Daten und Abläufe kommen aus dem Arbeitsstand. Ohne `CHROMIUM_PATH` nimmt das Werkzeug in Cloud-Sitzungen den Browser unter `/opt/pw-browsers/chromium`.

In der CI läuft `--all` als eigener Workflow „Kartenvergleich“. Er wird von Hand gestartet, wenn ein PR am Code der Karte das Bild nicht ändern soll: `gh api -X POST repos/{owner}/{repo}/actions/workflows/kartenvergleich.yml/dispatches -f ref=<Branch>`. Ändert der PR mit Absicht nur Namen, kommt `-f 'inputs[namen]=true'` dazu. Lokal genügt `pnpm vergleich`. Die Veröffentlichung wartet nicht auf ihn. Bis zum Ende des Umbaus (#153) startete er bei jedem PR von selbst.

### Wenn sich Namen ändern sollen

Mit `--namen` vergleicht das Werkzeug weiter streng, was von Namen nicht abhängt: jede Linie in jedem Bild, die Kamera, die Auswahl und die Lage aller Institutionen, die beide Stände melden. Namen zählt es am Ende jedes Schritts, sobald die Karte ruht: neu, versetzt (andere Seite) und weggefallen. Die weggefallenen führt es einzeln auf, mit dem Schritt, in dem sie zuerst fehlen, und mit allem, was jetzt an ihrer Stelle steht. Rot wird der Lauf nur, wenn sich etwas anderes ändert. Pfeilspitzen, Zeichen und Zahlen hängen von den Namen ab und werden in diesem Modus nicht verglichen.

Ein Zoom hält sich an der Institution fest, auf deren Zeichen oder Namen der Finger liegt. Trägt nur ein Stand dort einen Namen, blicken beide danach auf verschiedene Stellen. Der Ablauf endet dann mit dem Vermerk „nicht vergleichbar“, ohne rot zu werden.

`--daten` nimmt `data/` und `src/model.ts` für beide Stände aus einem anderen Verzeichnis, etwa für einen Bestand, der noch nicht auf `main` ist.

## Meldung lesen

```text
✗ Wege, 393×566, 1093 Institutionen, influence, Teil 0/280
  nach „Zoom mal 1.6“ (Schritt 9), Bild 1
    34. drawImage (oben), bei Hildesheimsche Landschaft: alpha 0.072 → 0.082
```

Ablauf, letzter Schritt, Bild nach diesem Schritt, dann höchstens drei Unterschiede: Nummer und Name des Zeichenbefehls, Ebene, nächste Institution, Wert der Basis → Wert des Branches. Statt eines Bildes kann dort auch Szene, Auswahl, Unterwegs, Zurück oder Treffer stehen. Zahlen dürfen um 0,001 abweichen, die Reihenfolge der Befehle nicht. Ein Ablauf endet bei seiner ersten Abweichung.

## In jedem Ticket des Umbaus

1. Zwei bis drei kleine Fehler in den verschobenen Code einbauen, jeden einzeln, und nachsehen, dass das Werkzeug ihn meldet. Meldet es ihn nicht, fehlt ein Ablauf in `scenarios.ts`. Die Fehler nicht einchecken.
2. Vor dem Push `pnpm vergleich`; `--all` läuft in der CI, von Hand gestartet.

Die Abläufe benutzen nur öffentliche Methoden der Karte. Bekommt eine davon eine neue Form, muss `stage.ts` beide Stände bedienen können. Zeichnet die Karte mit einem Befehl, den das Werkzeug nicht kennt, bricht es mit dessen Namen ab; er gehört dann nach `recording.ts`, Teile eines Pfads nach `segments` in `difference.ts`.

Nicht verglichen werden das Aussehen der Zeichen und Sterne (`src/sprites.tsx`), Knöpfe und Texte außerhalb der Karte (`src/network.tsx`) und die Geschwindigkeit. Dafür bleiben die Browsertests zuständig.

## Stand vom 29.12.2026

Gegen sich selbst ist der Vergleich leer: im Ausschnitt mit 22 Abläufen (52 s in einer Cloud-Sitzung mit vier Kernen) und ganz mit 88 Abläufen und 45.586 Bildern je Stand (9 Minuten, in der CI 16). Seit #168 sind es mit 2.000 Institutionen in Bewegung 94 Abläufe und 52.761 Bilder (13 Minuten). Schon der Ausschnitt meldet jeden dieser Fehler:

| Eingebauter Fehler                                                   | meldende Abläufe von 22 |
| -------------------------------------------------------------------- | ----------------------- |
| Seite des Namens gemerkt ab Zoom 1,2 statt 1,1                       | 13                      |
| Wachstum der Sterne 5,4 statt 5,5                                    | 21                      |
| Zahl an der Linie weicht aus der Mitte zuerst nach 0,6 statt 0,4 aus | 4                       |
| Freigehaltener Platz am Weg 2 px höher                               | 1                       |
| Weg: Abstand der Linie zum Zeichen 1 px größer                       | 11                      |
| Kamera: Spielraum am Rand beim Zoomen 2 % kleiner                    | 4                       |
| Berührung: Umkreis eines Sterns 13 statt 14 px                       | 22                      |
| Einblenden der Namen in 140 statt 130 ms                             | 4                       |

Der freigehaltene Platz am Weg entscheidet nur selten etwas. Damit der Vergleich ihn trotzdem prüft, enthält jeder Lauf einen Weg, bei dem 2 px zählen. Er steht als `tight` in `scenarios.ts`. Ebenso enthält jeder Lauf ein Netz, bei dem der waagerechte Abstand zweier Namen bestimmt, wie nah man herankommt (`crowded`). Ohne dieses Netz blieb ein Pixel mehr Abstand unbemerkt (#169). „Verlassen“ zielt zuletzt aus der ganzen Ansicht neben eine Institution, neben der keine andere so nah steht (`lonely`). Ohne diesen Schritt blieb unbemerkt, wenn ein Zoom den Halt an der gemeinten Institution verlor (#171).

## Bekannte Abweichung aus #168

Beim offenen Himmel hängt die Nahansicht nicht mehr davon ab, was gerade ausgewählt ist. Vorher fehlte darin der Platz für „noch ohne erfasste Beziehungen“, wenn der Himmel neu berechnet wurde (Schrift trifft ein, Bildschirm gedreht), während eine Institution ohne erfasste, aber mit berechneten Beziehungen offen war. Das betrifft fünf Institutionen. In einem eigenen Versuch mit allen fünf auf beiden Bildschirmen wichen nur die Abläufe der SRV Beteiligungs-GmbH am Rechner ab: Einige Namen stehen danach auf einer anderen Seite. Die Abläufe des Werkzeugs berühren den Fall nicht.

Mit #181 entfällt der alte Beziehungsartenfilter. Der Kartenvergleich enthält deshalb nur die gemeinsamen ungefilterten Abläufe (Himmel, Netze, Wege mit Rückkehr und Verlassen); die frühere absichtliche Änderung „ohne Beziehungsart“ ist nicht mehr Bedienung der Karte. Die vollständige Rechnung bleibt unabhängig davon Prüfgegenstand.
