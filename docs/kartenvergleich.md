# „Bild gleich“ prüfen

Beim Umbau des Kartencodes (#153, [ADR-0012](adr/0012-module-der-karte.md)) darf sich das Bild der Karte nicht ändern. Das Werkzeug unter `tests/same-picture/` spielt dieselben Abläufe mit zwei Ständen von `src/` und vergleicht nach jedem Schritt alles, was die Karte zeichnet und meldet: Zeichenbefehle beider Ebenen, Szene, Auswahl, `place()` und die Treffer auf einem Raster. Es lebt für diesen Umbau und kann danach entfallen.

## Aufrufen

```sh
pnpm vergleich                    # Ausschnitt, lokal unter einer Minute
pnpm vergleich --all              # alles, wie in der CI
pnpm vergleich --all Wege assets  # nur Abläufe, in deren Namen beides steht
pnpm vergleich --base main~3      # gegen einen anderen Stand
```

Ohne `--base` gilt der Stand, an dem der Branch von `origin/main` abzweigt; vorher also `git fetch origin main`. Verglichen wird der Arbeitsstand, auch ohne Commit. Nur `src/` kommt aus der Basis, Daten und Abläufe kommen aus dem Arbeitsstand. In Cloud-Sitzungen `CHROMIUM_PATH` setzen, siehe [Cloud-Umgebung](wiki/cloud-umgebung.md).

In der CI läuft `--all` als eigener Workflow „Kartenvergleich“, sobald ein PR den Code der Karte berührt. PRs, die nur Daten bringen, starten ihn nicht, und die Veröffentlichung wartet nicht auf ihn. Soll ein PR das Bild ändern, ist der Workflow zu Recht rot. Der PR nennt dann, welche Abweichungen gewollt sind.

## Meldung lesen

```text
✗ Wege, 393×566, 1093 Institutionen, influence, Teil 0/280
  nach „Zoom mal 1.6“ (Schritt 9), Bild 1
    34. drawImage (oben), bei Hildesheimsche Landschaft: alpha 0.072 → 0.082
```

Ablauf, letzter Schritt, Bild nach diesem Schritt, dann höchstens drei Unterschiede: Nummer und Name des Zeichenbefehls, Ebene, nächste Institution, Wert der Basis → Wert des Branches. Statt eines Bildes kann dort auch Szene, Auswahl, Unterwegs, Zurück oder Treffer stehen. Zahlen dürfen um 0,001 abweichen, die Reihenfolge der Befehle nicht. Ein Ablauf endet bei seiner ersten Abweichung.

## In jedem Ticket des Umbaus

1. Zwei bis drei kleine Fehler in den verschobenen Code einbauen, jeden einzeln, und nachsehen, dass das Werkzeug ihn meldet. Meldet es ihn nicht, fehlt ein Ablauf in `scenarios.ts`. Die Fehler nicht einchecken.
2. Vor dem Push `pnpm vergleich`, die CI übernimmt den Rest.

Die Abläufe benutzen nur öffentliche Methoden der Karte. Bekommt eine davon eine neue Form, muss `stage.ts` beide Stände bedienen können. Zeichnet die Karte mit einem Befehl, den das Werkzeug nicht kennt, bricht es mit dessen Namen ab; er gehört dann nach `recording.ts`, Teile eines Pfads nach `segments` in `difference.ts`.

Nicht verglichen werden das Aussehen der Zeichen und Sterne (`src/sprites.tsx`), Knöpfe und Texte außerhalb der Karte (`src/network.tsx`) und die Geschwindigkeit. Dafür bleiben die Browsertests zuständig.
