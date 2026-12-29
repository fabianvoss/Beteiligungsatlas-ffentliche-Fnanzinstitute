# Architektur des Kartencodes: Befund und Vorschlag vom 29.12.2026

Momentaufnahme vor dem Umbau ([#153](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/153)). Zeilenangaben gelten nur für den genannten Stand. Was davon beschlossen ist, steht in [ADR-0012](../adr/0012-module-der-karte.md) und in den Tickets; bei Abweichungen gelten diese.

Stand: `origin/main` = 36ee5c8, Bestand 1.093 Institutionen. Am Code wurde nichts geändert. Zeilenangaben ohne Datei meinen `src/picture.ts`.

**Wie die Aussagen belegt sind.** Der größte Teil stammt aus dem Lesen des Codes. Zwei Punkte habe ich mit einem Wegwerfversuch gemessen (nicht eingecheckt): warum Knotenpunkte ohne Namen bleiben (Abschnitt 2.4) und ob sich aufgezeichnete Zeichenbefehle zum Vergleich eignen (Abschnitt 5). Gemessen wurde mit dem vorinstallierten Chromium, nicht mit der Version des Lockfiles und nicht mit WebKit. Die Tests des Repositorys habe ich nicht ausgeführt. Aus Issue #159 übernommene Angaben sind als solche genannt.

Begriffe: **Modul**, **Schnittstelle**, **Tiefe**, **Naht**, **Adapter**, **Lokalität** wie in `codebase-design`. „Hub“ heißt im Glossar Knotenpunkt (ab 8 Verbindungen, `src/stars.ts:38`).

## Das Wichtigste

1. `Picture` ist nach außen ein tiefes Modul: elf Methoden und ein Getter vor 2.450 Zeilen. Die Schnittstelle zu `network.tsx` ist gut und bleibt. Innen fehlen Nähte: 13 Aufgaben teilen sich rund 45 veränderliche Felder.
2. Über den Platz von Namen entscheiden **sechs** Stellen mit sechs verschiedenen Hindernismengen. Jeder in der Messung namenlose Knotenpunkt hatte einen reservierten Platz. Gefehlt hat nie die Reservierung, immer ihre Einlösung.
3. Empfohlen sind sechs Module, vor denen `Picture` als dünner Ablauf stehen bleibt. Fürs Platzieren empfehle ich **einen Platzgeber**, den Planung und Zeichnen gemeinsam benutzen.
4. „Bild gleich“ lässt sich über aufgezeichnete Zeichenbefehle prüfen. Zwei getrennte Läufe waren identisch, je Lauf rund 20 Sekunden für zwei Bildschirmgrößen.
5. „Nur zusätzliche Namen“ ist im letzten Schritt **nicht streng erfüllbar**. In 150 von 180 gemessenen Fällen steht auf dem reservierten Platz ein anderer Name. Findet sich keine freie andere Stelle, muss dieser Name die Seite wechseln oder in Einzelfällen weichen.

---

## 1. Aufgaben in der Klasse `Picture`

Klasse: 330–2783. Davor Typen und Helfer (54–328). „Fremd“ nennt, wer den Zustand außerhalb der Aufgabe liest (L) oder schreibt (S).

| #   | Aufgabe                            | Methoden (Zeilen)                                                                                                                                                                                                                                                              | Umfang | Zustand                                                                                                 | Fremde Zugriffe                                                                                                                                                                    |
| --- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Bildschirm, Schrift, Lebenszyklus  | `constructor` 424, `destroy` 450, `remeasure` 457, `dress` 467, `resize` 476–531                                                                                                                                                                                               | ~110   | `below`, `ctx`, `width`, `height`, `ratio`, `foot`, `top`, `gone`, `sprites`, `text`                    | `foot` S: `show` 777. `width/height/foot` L: fast alle. `resize` S: `camera`, `slots`, `flight`                                                                                    |
| 2   | Offener Himmel                     | `arrange` 534, `degree` 551, `extent` 556, `open` 578–626, `closeUp` 628, `body` 633, `nameOf` 642, `few` 662, `sizes` 981                                                                                                                                                     | ~120   | `sky`, `aspect`, `places`, `spread`, `stars`, `sparse`, `close`, `grow`, `nameSides`, `openFor`, `near` | `openFor` S: `remeasure` 460. `stars[].size/side` S: `grow` in `compose` 1790. L: `name` 1862, `letter` 2064, Kamera 1068, `paint` 2512–2516, Auswahl 836                          |
| 3   | Auswahl und Weg aufbauen           | `rebuild` 811, `select` 818–865, `netAround` 868, `wayFrom` 889–968, `figureWidth` 969, `around` 974, `radius` 985, `rowsAt` 990, `lone` 996, `under` 1003, `widthOf` 1012, `roomFor` 1022, `freeSides` 1052                                                                   | ~250   | `shown`, `selection`, `net`, `ways`, `lanes`                                                            | `selection` L: Kamera, Platzieren, Malen, Treffen, Szene. `shown.recorded` L: `compose` 1805, `openLines` 2358, `figures`, `paleLine` 1452, `lines` 2679. `net` S: `remeasure` 461 |
| 4   | Kamera, Zoom, Flug                 | `zooms` 651, `morphAt` 657, `fit` 666, `middle` 677, `home` 681, `detail` 684, `go` 696, `away` 746, `closest` 1067, `limit` 1070, `move` 1084, `zoomBy` 1091, `approach` 1106, `zoom` 1118–1185, `enlarged` 1191, `fly` 1337, `travel` 1367, `onScreen` 1673, `standing` 1682 | ~430   | `camera`, `aim`, `flight`, `zooming`, `grip`                                                            | `camera` S: `resize` 504/527, `show` 781, `textsAt` 1359. `flight.texts` L: `name` 1936, `letter` 2140                                                                             |
| 5   | Auswahl verlassen und wiederfinden | `active` 692, `settle` 1246, `decide` 1272, `aimAnew` 1279, `release` 1284, `leave` 1289, `isAt` 1298, `gripped` 1313                                                                                                                                                          | ~90    | `released`, `findable`, `aimed`, `turned`, `going`, `focusing`, `light`                                 | `released` S: `show` 792–795, `select` 822, `textsAt` 1354, `render` 1642. `light/focusing` S: `render` 1661–1663, L: `star` 2610/2649, `lines` 2734. `gripped` ruft `hit` 1322    |
| 6   | Textplätze merken                  | `content` 714, `place` 721, `settleTexts` 735, `textsAt` 1351                                                                                                                                                                                                                  | ~60    | `seen[].side`, `slots`, `flight.texts`, `tween.texts`                                                   | `seen.side` S: `name` 1929, `letter` 2179/2233, **`paint` 2485**. `slots` S: `rebuild` 813, `resize` 506, `stepFigures` 2275                                                       |
| 7   | Übergang zu neuem Inhalt           | `show` 757–805, `glide` 806                                                                                                                                                                                                                                                    | ~50    | `tween`                                                                                                 | S: `go` 707, `compose` 1749                                                                                                                                                        |
| 8   | Einzelbild zusammensetzen          | `compose` 1701–1849                                                                                                                                                                                                                                                            | ~150   | keiner eigener                                                                                          | S: `tween`, `stars` (über `grow`), `seen`, `slots`                                                                                                                                 |
| 9   | **Namen und Zahlen platzieren**    | `budget` 1852, `name` 1859–1968, `letter` 1974–2248, `stepFigures` 2255, `stepPlaces` 2288, `sidesFor` 2313, `figures` 2376–2420                                                                                                                                               | ~570   | `seen[].side`, `slots`                                                                                  | siehe Abschnitt 2                                                                                                                                                                  |
| 10  | Linien auswählen und führen        | `openLines` 2344, `isOwn` 2423, `layLanes` 2429, `ends` 2444, `holds` 2457, `visible` 2460, `remote` 2769                                                                                                                                                                      | ~80    | `lanes`                                                                                                 | L: Treffen, Szene, Malen                                                                                                                                                           |
| 11  | Treffen und Szene                  | `hit` 1391, `onWay` 1425, `paleLine` 1445, `hint` 1464, `scene` 1475–1563, `inside` 1565, `tapping` 1581                                                                                                                                                                       | ~215   | `last`                                                                                                  | `last` S: `render` 1667. L: `glide` 807, `gripped` über `hit`, Tests                                                                                                               |
| 12  | Bildtakt                           | `draw` 1610, `hold` 1618, `rest` 1623, `render` 1629–1671                                                                                                                                                                                                                      | ~70    | `frame`, `drawnAt`, `resting`, `quiet`, `held`                                                          | `render` S: `released`, `going`, `light`, `focusing`                                                                                                                               |
| 13  | Malen                              | `paint` 2470–2588, `star` 2590, `lines` 2658–2767                                                                                                                                                                                                                              | ~300   | `seen[].size/label` (Überblenden)                                                                       | setzt `seen.side` zurück (2485)                                                                                                                                                    |

**Wo es klemmt**

- `seen` trägt zwei Dinge mit verschiedenem Grund zur Änderung: wie weit etwas eingeblendet ist (13) und auf welcher Seite ein Name steht (6, 9). Ob ein Name seine Seite behält, hängt dadurch an der Bildrate.
- `compose` sieht aus wie eine Berechnung, schreibt aber Sterngrößen, Textplätze und das Ende des Übergangs. Deshalb muss `textsAt` sechs Felder austauschen und zurückschreiben, um ein Bild zu berechnen, das niemand sieht (1351–1364).
- Die Kamera fragt über `gripped` → `hit` → `last.labels`, was unter dem Finger liegt. **Die Lage von Namen beeinflusst also die Kamera.**

---

## 2. Wer über Lage, Seite, Umbruch und Sichtbarkeit entscheidet

### 2.1 Übersicht

| Stelle                                                          | Entscheidet                                                 | Kennt als Hindernis                                                                          | Kennt nicht                                                             | Angenommene Größe                                                                    | Reihenfolge                                                            |
| --------------------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| `closeUp` `closeup.ts:167–332`                                  | Seite und Ausweichen je Institution, ab dem Maßstab `close` | alle Zeichen und Namen                                                                       | Bildrand, Fußzeile, Zahlen                                              | volle Zeichengröße, Umbruch bei 92 px (`body` 633)                                   | engste Stelle zuerst                                                   |
| `growing` `stars.ts:85–168`                                     | Größe aller Sterne, Seite der Knotenpunkte                  | reservierte Namen, Zeichen **früherer** Hubs (145), Hubs als Punkt ±5 (113)                  | Zeichen und Namen aller Nicht-Hubs, Rand, Fußzeile, Plätze aus `budget` | Größe **vor** der Kappung in 154–157                                                 | von nah nach fern in Schritten von 1,05, je Schritt nach Grad          |
| `Picture.open` 592–618                                          | ob der Himmel licht ist (`sparse`), dann `makeRoom`         | Summe der Flächen, danach alle Rechtecke                                                     | Rand                                                                    | `extent`: Name unter dem Zeichen, halbe Breite ≥ 18, Breite von „100,00 %“ (556–572) | keine                                                                  |
| `Picture.name` 1859–1968                                        | Name, Seite, Größe 0 für Verdeckte                          | Zeichen **aller** Sterne > 9 px, Hub-Sterne ±5, vergebene Namen, Rand 2 px, Fußzeile         | Reservierungen später Drankommender                                     | tatsächliche Größe, Radius ≥ 5                                                       | nah: alle an der Heimatseite, sonst letzte Auswahl, dann Grad, dann ID |
| `Picture.letter` 1974–2248                                      | Zeichen ja/nein, Name, Seite, Umbruch                       | Zeichen, Namen, eigene Punkte ±9, freigehaltene Plätze `kept`, Weglinien, Rand, Hinweiszeile | Himmelsgrößen aus `grow` (nur 2246 zum Überblenden)                     | `small`/`large`, Umbruch 150 **oder** 92 (2128–2131)                                 | führende eigene, übrige eigene, Tausch, Zahlen des Wegs, andere        |
| `sidesFor` 2313–2341                                            | Reihenfolge der Seiten                                      | keine                                                                                        | –                                                                       | –                                                                                    | nach Richtung zur Auswahl                                              |
| `stepFigures/stepPlaces` 2255–2310                              | Zahl auf dem Weg                                            | alles Vergebene, andere Weglinien                                                            | –                                                                       | Höhe 14, neun Schritte (`way-layout.ts:95–97`)                                       | gemerkter Platz, kürzeste Linie zuerst, dann umgekehrt                 |
| `figures` 2376–2420                                             | Zahl auf anderen Linien                                     | alles Vergebene, eigene Linien der Auswahl                                                   | Bildrand, übrige Linien                                                 | ±7 px, fünf Schritte, höchstens 10                                                   | **Reihenfolge der erfassten Daten**                                    |
| `layoutWay`, `flawsOf` `way-layout.ts:214, 538`                 | Lage und Seite auf dem Weg                                  | Namen, Zahlen, Linien des Wegs                                                               | Rest des Netzes (den schiebt `stepAside`)                               | wirkliche Breiten, Radius mit Ring                                                   | Kostenfunktion                                                         |
| `roomFor`/`under` 1003–1050                                     | ab wann alle eigenen Namen passen (`roomy`)                 | Rechtecke unter den Zeichen                                                                  | andere Seiten, Rand                                                     | Umbruch 92, `small/2`                                                                | paarweise                                                              |
| `circle.room` `circle.ts:38–53`                                 | Größe des Kreises                                           | keine                                                                                        | wirkliche Namen                                                         | feste Ränder 52/74/160 und 56/92/64                                                  | –                                                                      |
| `surroundingNet`, `stepAside` `around.ts:17, 175`               | Lage der blassen Umgebung                                   | freigehaltene Mitte, `extent`                                                                | wirkliche Zeilen der Auswahl                                            | `extent`                                                                             | –                                                                      |
| `Lettering.wrap` `lettering.ts:37`, `hyphenated` `model.ts:249` | Umbruch, höchstens drei Zeilen                              | –                                                                                            | –                                                                       | –                                                                                    | –                                                                      |
| `star.covered` 2613                                             | blasser Stern unter einem Namen verschwindet                | Namen                                                                                        | –                                                                       | ±4                                                                                   | beim Malen                                                             |
| `scene.unnamed` 1553, `hint` 1464                               | Hinweiszeile und Einzelhinweis                              | –                                                                                            | –                                                                       | –                                                                                    | nach dem Platzieren                                                    |

### 2.2 Wo sie einander widersprechen

**Im Himmel, `growing` gegen `name`** (Kern von #159)

1. **Zeichen kleinerer Institutionen.** `name` nimmt jedes Zeichen über 9 px als Hindernis (1869, 1892). `growing` lässt kleinere Sterne zwar neben reservierten Namen warten (`waits`, 148–149), prüft bei der Wahl der Seite aber nur Hubs (124–133).
2. **Namen aus dem Budget.** Ab Grad 6 bekommt auch ein bloßer Stern einen Namen (1942). Auch ein Hub, der noch Stern ist, zählt dazu und kommt nach Grad sortiert **vor** dem kleineren Hub an die Reihe, für den die Seite reserviert ist. `growing` weiß davon nichts.
3. **Nachträgliche Kappung.** Die Größen werden in 154–157 begrenzt, nachdem die Namen reserviert sind. Der Name rückt mit dem kleineren Radius näher heran, das reservierte Rechteck stimmt nicht mehr.
4. **Zwischen zwei Schritten.** Größen werden gemischt, die Seite kommt aus `low.named ?? high.named` (165). Geprüft wurde nur auf den Schritten selbst.
5. **Weitere Wahl nach der ersten.** `name` probiert nach der reservierten Seite die gemerkte, die Heimatseite und alle übrigen (1953–1955). Weicht einer aus, nimmt er dem nächsten den reservierten Platz.
6. **Rand und Fußzeile** kennt nur `name` (1883–1888).

**Zwischen Himmel und Auswahl, `name` gegen `letter`**

7. Bei aktiver Auswahl gilt `letter` auch dort, wo das Netz noch im Himmel liegt (`morph` 0, Zoom 1,25 bis 1,6, siehe `zooms` 654). Zeichen entscheidet dort eine Ja/Nein-Regel mit festem Abstand (2070–2096) statt der stufenlosen Größe. Beim Loslassen können Zeichen und Namen deshalb springen.
8. Die gemerkte Seite gilt in `name` erst ab Zoom 1,1 (1950), in `letter` immer (2141).

**In der Auswahl**

9. `letter` probiert für eigene Nachbarn am Rechner erst Umbruch 150, dann 92. `under`, `roomFor`, `extent` und `body` rechnen immer mit 92.
10. `under` rechnet auch bei der größeren Auswahl mit `small/2`. `roomFor` gleicht das mit +8 aus (1028), `kept` nicht (2055–2061).
11. `circle.room` kennt keine Namen. Ob ein Name am Rand passt, zeigt sich erst in `letter`.
12. `letter` kennt einen Tausch zwischen genau zwei Namen (2208–2237), `name` keinen. Reicht der Tausch nicht, fehlt der Name (#159: VMU-Einfluss am Handy).

**Mehrfach festgelegte Maße**

13. Abstand Zeichen–Name 3 px: `closeup.ts` (`spots`) und `way-layout.ts:37–51` (`nameBox` bildet Seite 0–3 nach).
14. Linie durch Rechteck: `passage`/`crosses` 236–254 und `within` `way-layout.ts:61–87`.
15. Zahl auf Linie: Höhe 14 und neun Schritte gegen ±7 und fünf Schritte in anderer Folge (2396).
16. „So viel Platz braucht eine Institution“: `body` 633, `extent` 556, `under` 1003, `kept` 2045.

### 2.3 Was richtig und zu erhalten ist

- Der Name steht fest, von nah nach fern (`stars.ts:89`). Dadurch behält er die Seite, die er am Ende hat.
- Ein Hub ohne Platz für seinen Namen bleibt Stern (139).
- Wo Texte stehen, hängt auch davon ab, woher man kommt. Deshalb trägt `Place` sie mit (#147).

### 2.4 Gemessen: warum fehlen Namen?

Verfahren wie im vorhandenen Test (`tests/all-nets.tsx`, `hubs`): an jedem Knotenpunkt achtmal um 1,4 heranzoomen, nur Zeichen mindestens 110 px vom seitlichen und 70 px vom oberen und unteren Rand. Gezählt sind Bilder, nicht verschiedene Knotenpunkte.

| Bestand, Größe           | Hub-Zeichen | ohne Namen | davon ohne Reservierung | auf anderer Seite als reserviert |
| ------------------------ | ----------- | ---------- | ----------------------- | -------------------------------- |
| 1.093, 393×566           | 864         | 28 (3,2 %) | 0                       | 7                                |
| 1.093, 1264×418          | 1.966       | 7 (0,4 %)  | 0                       | 27                               |
| 2.000 (Kopien), 393×566  | 2.236       | 71 (3,2 %) | 0                       | 38                               |
| 2.000 (Kopien), 1264×418 | 5.551       | 74 (1,3 %) | 0                       | 49                               |

Was am reservierten Platz im Weg war (ein Fall kann mehrere Gründe haben):

| Grund                                                                   | 1.093 Handy | 1.093 Rechner | 2.000 Handy | 2.000 Rechner |
| ----------------------------------------------------------------------- | ----------- | ------------- | ----------- | ------------- |
| Name eines Hubs auf anderer Seite als reserviert                        | 6           | 2             | 33          | 3             |
| Name eines Hubs, der noch kein volles Zeichen ist (unter 17 px, Budget) | 17          | 0             | 25          | 2             |
| Zeichen eines Hubs                                                      | 17          | 0             | 22          | 15            |
| Zeichen eines Nicht-Hubs                                                | 6           | 0             | 11          | 30            |
| Name eines Nicht-Hubs (Zeichen oder Stern)                              | 0           | 0             | 18          | 34            |
| Name eines Hubs auf reservierter Seite                                  | 0           | 0             | 12          | 20            |
| Bildrand                                                                | 0           | 5             | 2           | 8             |

Folgerungen:

- Es gibt keine einzelne Ursache. Die Widersprüche 1, 2, 5 und 6 sind direkt zu sehen. Dass sich zwei reservierte Plätze überdecken (32 Fälle), passt zu 3 und 4; welcher von beiden es ist, habe ich nicht getrennt. Ein weiteres Flicken in `growing` behebt immer nur eine Zeile dieser Tabelle.
- Der Test begrenzt den Anteil auf 5 % (`all-nets.spec.ts`, Test „Aus jeder Nähe tragen fast alle Knotenpunkte …“). Mit wirklich gewachsenen Beständen wird er am Rechner überschritten (6,35 %, Angabe aus #159). Kopien des Bestands zeigen das nicht.
- Folgt man **einem** Knotenpunkt in kleinen Schritten und zählt auch den Rand mit, sind es am Handy 194 von 1.662 Bildern. In 187 davon ragt der reservierte Platz aus dem Bild. Der Test sieht das nicht, weil er den Rand ausnimmt. Ein Platzgeber mit Randwissen kann einen Teil dieser Namen auf eine andere Seite setzen.

---

## 3. Vorschlag für Module

`Picture` behält seine öffentliche Schnittstelle (`show`, `resize`, `move`, `zoomBy`, `hold`, `hit`, `hint`, `place`, `away`, `dress`, `draw`, `destroy`) und wird zum Ablauf: Eingaben annehmen, Bildtakt, Übergang, Module der Reihe nach fragen. Grobe Schätzung: 500 bis 600 Zeilen. `network.tsx` ändert sich nicht.

Alle Abhängigkeiten sind reine Berechnung. Ausnahmen sind das Messen der Schrift und der Zeichenkontext; für beide gibt es bereits zwei Adapter (Browser und Schätzung in `way-layout.test.ts`), die Naht ist also echt.

```ts
// Zwei Eingaben, die mehrere Module teilen. Sie liegen bei ihrem Haupteigentümer.
export type Screen = {
  width: number;
  height: number;
  foot: number;
  narrow: boolean;
};
export type Measure = { block(id: string, rows?: Row[], wrap?: number): Block }; // Lettering erfüllt es
export type Block = {
  lines: string[];
  rows: Row[];
  width: number;
  height: number;
};
```

### 3.1 Offener Himmel – `open-sky.ts`

Zweck: Sagt für jeden Zoom, wo eine Institution im Himmel steht, wie groß sie ist und welcher Platz für ihren Namen vorgesehen ist.

```ts
export type Star = Readonly<{
  id: string;
  x: number;
  y: number;
  degree: number;
}>;
export type Grown = Readonly<{ size: number; side?: Side }>;
export type OpenSky = Readonly<{
  places: ReadonlyMap<string, Point>;
  spread: Rect;
  clouds: readonly Cloud[];
  fit: number; // Maßstab der Gesamtansicht
  closest: number; // so viel näher kommt man höchstens
  near: number; // ab hier haben alle Platz (heute `close`)
  sparse: boolean;
  zooms: { left: number; sky: number; net: number; opens: number };
  degree(id: string): number;
  /** Reine Abfrage. Ändert nichts, auch nicht zwischen zwei Aufrufen. */
  at(zoom: number): ReadonlyMap<string, Grown>;
}>;
export class Skies {
  constructor(graph: Graph, measure: Measure);
  for(screen: Screen): OpenSky; // merkt sich Form, Nahansicht und Wachstum selbst
  forget(): void; // die Schrift ist da
}
```

Verborgen: `sky`, `separate`, `closeUp`, `byWeight`, `growing`, `makeRoom`, die Entscheidung `sparse`, die Zwischenspeicher `openFor` und `near`. Die vorhandenen Dateien bleiben innere Module mit eigenen Tests.

Tests: `stars.test.ts` und `closeup.test.ts` bleiben. Neu an der Schnittstelle: „kein Zeichen ragt in ein anderes“, „kein Zeichen wird beim Heranzoomen wieder Stern“, „zweimal gefragt, dasselbe Ergebnis“.

Löschprobe: Ohne das Modul stünden die Schlüssel der Zwischenspeicher und die Fallunterscheidung `sparse` wieder in Kamera, Platzierung und Malen. Es verdient seinen Platz.

### 3.2 Netz um die Auswahl – `selection.ts`

Zweck: Ordnet zu einer Auswahl oder einem Weg alle Institutionen an und sagt, ab welcher Nähe alle Namen passen.

```ts
export type Chosen = {
  id: string;
  own: Line[];
  way?: Line[];
  calculated?: boolean;
};
export type Net = Readonly<{
  id: string;
  members: ReadonlyMap<string, number>; // Rang
  own: readonly Line[];
  lines: readonly Line[];
  figures: ReadonlyMap<string, readonly Line[]>;
  at: ReadonlyMap<string, Point>; // relativ zur Auswahl, im Maßstab k0
  k0: number;
  opens: number;
  roomy: number;
  sides: readonly Side[]; // freie Seiten der Auswahl
  extent: Rect;
  way?: Readonly<{
    told: ReadonlySet<Line>;
    sides: ReadonlyMap<string, Side>;
    box: Rect;
    middle: Point;
  }>;
  isOwn(line: Line): boolean;
}>;
export class Nets {
  constructor(graph: Graph, measure: Measure);
  around(
    chosen: Chosen,
    recorded: readonly Line[],
    sky: OpenSky,
    screen: Screen,
  ): Net;
  forget(): void;
}
```

Verborgen: `membersOf`, `circle`, `around`, `way-layout`, `roomFor`, `freeSides`, die Speicher `net` und `ways`, die Regel „ein Weg steht in dem Netz, aus dem er geöffnet wurde“ (870–873).

Tests: `surroundings.test.ts` und `way-layout.test.ts` bleiben. Neu: Netz ist unabhängig von der Reihenfolge der Daten; Weg behält das Netz, auch wenn die Fußzeile höher wird.

### 3.3 Namen und Zahlen – `texts.ts`

Siehe 3.7 mit zwei Alternativen.

### 3.4 Kamera – `camera.ts`

Zweck: Wohin die Karte blickt, was dabei unter dem Finger bleibt und wann eine Auswahl verlassen oder wiedergefunden wird.

```ts
export type Terrain = {
  // was die Kamera von der Welt wissen muss
  sky: OpenSky;
  net?: Net;
  screen: Screen;
  /** Welche Institution man an dieser Stelle trifft, im zuletzt gezeigten Bild. */
  meant(p: Point): string | undefined;
};
export type Told = { focused?: { id: string | undefined } }; // Rückgabe statt Rückruf
export class Journey {
  readonly view: Camera;
  readonly active: boolean; // Auswahl gilt, ist also nicht gelöst
  readonly light: number;
  readonly focusing: number;
  zoom(t: Terrain, factor: number, from: Point, to: Point): Told;
  glide(t: Terrain, factor: number, on: Point, now: number): Told;
  fly(t: Terrain, to: "home" | "detail", now: number): void;
  step(t: Terrain, now: number, calm: boolean): Told & { moving: boolean };
  resized(before: Terrain, after: Terrain): void;
  stand(t: Terrain, view?: Camera): Standing;
}
```

Verborgen: `limit`, `enlarged`, `settle`, `decide`, `isAt`, `gripped`, Grip, Nachlauf, Flugkurve, `released/findable/aimed/turned/going`. Diese fünf Felder sind eine Zustandsmaschine; im Modul lassen sie sich als ein benannter Zustand schreiben.

Tests: Ohne Browser und ohne Zeichnen. Der Bezugspunkt bleibt unter dem Finger, Umkehren führt zurück, Verlassen und Wiederfinden nach Regel. Das prüfen heute nur Browser-Tests.

`Told` als Rückgabe beseitigt eine Falle: Heute ruft `report.focused` mitten in `zoom` nach außen, und `show` kann noch während des Zoomens zurückkommen.

### 3.5 Malen – `paint.ts`

Zweck: Bringt ein fertiges Einzelbild auf die zwei Ebenen und blendet dabei über.

```ts
export class Painter {
  constructor(below: CanvasRenderingContext2D, above: CanvasRenderingContext2D);
  dress(sprites: Sprites): void;
  size(width: number, height: number, ratio: number): void;
  /** Ob noch etwas überblendet. */
  paint(frame: Frame, step: number): boolean;
  /** Von wem noch etwas vom Namen zu sehen ist. */
  shows(id: string): boolean;
}
```

Verborgen: `star`, `lines`, `arrow`, Farben, Dunst, Wolken, Ausblenden am Rand, Überblendzustand. `Frame` muss dafür alles tragen, was Malen heute aus `this` holt (`selection`, `light`, `focusing`, `sparse`, `shown.previous`, `lanes`).

`shows` ist nur nötig, solange die Regel aus 2485 gilt (Seite vergessen, sobald der Name ausgeblendet ist).

Tests: das Vergleichswerkzeug aus Abschnitt 5 und die vorhandenen Bildtests.

### 3.6 Berühren – `touch.ts`

Zweck: Sagt zu einem Einzelbild, was ein Tipp bedeutet und welche Schaltflächen darüber liegen.

```ts
export function hit(
  frame: Frame,
  p: Point,
): { institution: string } | { line: Line } | undefined;
export function sceneOf(frame: Frame): Scene;
export function hintAt(
  frame: Frame,
  id: string,
): (Point & { text: string }) | undefined;
```

Verborgen: `onWay`, `paleLine`, `inside`, `tapping`, Vorrangregeln, Abstand der Trefferflächen. `hit` und `sceneOf` gehören zusammen, weil `tapping` für jede Linie `hit` befragt (1601).

Tests: Einzelbild als Daten hineingeben, ohne Browser. „Jede Linie der Szene öffnet an ihrer Stelle sich selbst“ prüft heute `flaws` in `all-nets.tsx:148–156`.

### 3.7 Namen und Zahlen platzieren: zwei Alternativen

#### A – Fahrplan im Voraus

Ein Modul legt je Himmel für **alle** Zoomstufen fest, wer wann in welcher Größe mit welchem Namen auf welcher Seite steht. Zeichnen liest nur ab.

```ts
export type Timetable = {
  at(zoom: number): ReadonlyMap<string, { size: number; side?: Side }>; // side fehlt = kein Name
};
export function schedule(
  stars: readonly Star[],
  measure: Measure,
  range: { fit: number; closest: number },
): Timetable;
```

Dafür spricht:

- Reservierung und Zeichnen können nicht mehr auseinanderlaufen, es gibt nur eine Entscheidung.
- Das Bild hängt im Himmel nicht mehr vom Weg dorthin ab. `Place.texts`, `textsAt` und `settleTexts` entfallen dort.
- Das Zeichnen wird billiger.

Dagegen spricht:

- Der Bildrand ist im Voraus nicht bekannt. Namen am Rand verschwinden, oder es braucht doch eine zweite Entscheidung beim Zeichnen.
- `budget` hängt vom Ausschnitt ab. Auch das muss in den Plan oder entfallen. **Viele Namen stehen danach woanders als heute**, das verletzt die Vorgabe „Aussehen gleich“.
- Für die Auswahl passt es nicht: Seiten, Zeilen, Weglinien und Lage hängen von der Auswahl ab. `letter` bliebe als zweite Stelle bestehen.
- Zwischen zwei Stufen braucht der Plan sichere Intervalle, sonst bleibt Widerspruch 4.
- Rechenzeit fällt beim Öffnen und bei jeder Größenänderung an, für den ganzen Bestand statt für den Ausschnitt.

#### B – Ein Platzgeber für Planung und Zeichnen (Empfehlung)

Ein Modul vergibt Plätze. Wer Namen haben möchte und in welcher Reihenfolge, sagt der Aufrufer. **Ob und wo** Platz ist, entscheidet nur das Modul. Drei Aufrufer: die Planung des Himmels (`growing`), der gezeichnete Himmel, die Auswahl.

```ts
export type Side = number; // 0–15 wie in closeup.spots
export type Want = {
  id: string;
  at: Point;
  radius: number;
  symbol: "steht" | "wenn Platz ist" | "Stern";
  blocks: readonly Block[]; // Umbrüche, der liebste zuerst; leer = nur Zeichen
  sides: readonly Side[]; // Vorlieben
  promised?: Side; // zugesagt: wird zuerst vergeben und hält stand
  over?: boolean; // darf notfalls andere verdrängen (letzte Auswahl)
};
export type Ground = {
  area?: Rect; // fehlt bei der Planung: dort gibt es keinen Rand
  lines?: readonly Segment[]; // Linien, durch die kein Name gehen darf
  kept?: ReadonlyMap<string, Rect>; // frei zu halten, bis der Betreffende dran war
  figures?: readonly FigureWant[];
};
/** Wo Texte zuletzt standen. Ein Wert, kein geteilter Zustand. */
export type Memory = Readonly<{
  sides: ReadonlyMap<string, Side>;
  slots: ReadonlyMap<string, number>;
}>;
export type Placed = {
  symbols: ReadonlySet<string>;
  names: ReadonlyMap<string, Label>;
  figures: readonly Figure[];
  without: readonly string[]; // wer keinen Platz fand
  memory: Memory;
};
export function placeTexts(
  wants: readonly Want[],
  ground: Ground,
  memory: Memory,
): Placed;
```

Verborgen: `spots`, `nameBox`, der Abstand von 3 px, Raster zur schnellen Suche (heute `Boxes` in `stars.ts:171`), alle Überschneidungsprüfungen, Tausch bei fehlenden Namen, Plätze der Zahlen auf Linien, Verdrängen.

Reihenfolge im Innern, einmal festgelegt: feststehende Zeichen → zugesagte Namen → übrige in der Reihenfolge der Wünsche → Tausch → Zahlen.

Dafür spricht:

- Planung und Zeichnen fragen dieselbe Stelle. Weichen sie ab, dann nur noch, weil sich ihre **Eingaben** unterscheiden, und das ist an einer Stelle sichtbar.
- Erst unverändert herausziehen, dann vereinheitlichen. Beides sind getrennte Tickets.
- Gilt für Himmel und Auswahl. Tausch und Umbruchregel kommen beiden zugute (VMU-Fall aus #159).
- Die Schnittstelle nimmt Daten und gibt Daten zurück, ist also ohne Browser prüfbar.

Dagegen spricht:

- Das Gedächtnis bleibt, wenn auch als Ein- und Ausgabe sichtbar.
- Die Zusage ist nur so gut wie die Eingaben der Planung. Sie muss mit den endgültigen (gekappten) Größen rechnen, beide Nachbarstufen prüfen und Nicht-Hubs kennen.
- `letter` verschränkt Zeichen und Namen (ein Nachbar wird zum Punkt, weil ein Name dort steht, 2083). Das macht `Want.symbol` nötig und die Schnittstelle breiter als bei A.

**Empfehlung: B**, mit einer Anleihe bei A: Was die Planung zusagt, ist verbindlich (`promised`). A wäre die reinere Lösung für den Himmel, ändert aber das Aussehen in der Fläche und löst die Auswahl nicht. B lässt A später zu, weil der Plan schon durch denselben Platzgeber entsteht.

Tests an der Schnittstelle von B:

- Kein Text überdeckt einen anderen, ein Zeichen oder den Rand (Eigenschaft über alle Bestände, Stufen und Größen).
- Jede Zusage der Planung wird im Bildinnern eingelöst. **Das ist der Test, der #159 abschließt**, und er ersetzt langfristig die 5-Prozent-Grenze.
- Gleiche Eingaben, gleiche Ausgabe; mit dem eigenen Ergebnis als Gedächtnis ändert sich nichts.
- Fälle aus #159 als feste Beispiele.

### 3.8 Was ich nicht vorschlage

- Kein eigenes Modul für Rechteckhilfen. `crosses` und `within` werden eins und ziehen nach `point.ts`.
- Kein Modul „Bildtakt“ und kein Modul „Gedächtnis“. Beide wären flach.
- Kein Umbau von `gestures.ts`, `sprites.tsx`, `navigation.ts`. Ihre Schnittstellen sind klein und stimmen.

Für `GLOSSARY.md` kämen infrage: _Platzgeber_, _Zusage_, _Einzelbild_. Heute stehen sie dort nicht.

---

## 4. Tickets

Für jedes Ticket: ein Pull Request, eine Sitzung, `Picture` nach außen unverändert, vorhandene Tests grün, Grenzwerte unverändert. T1 bis T6 ändern das Bild nicht.

| Ticket                          | Was wandert                                                                                                                                                                                           | Risiko                                                                            | Woran man „Bild gleich“ erkennt                                       |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| **T1 Vergleichswerkzeug**       | Neu: `tests/same-picture.*` (Abschnitt 5). `picture["last"]` und `picture["degree"]` in `all-nets.tsx` (163, 523, 618, 698, 705, 729, 733, 737) durch eine kleine lesende Abfrage ersetzen            | gering                                                                            | Vergleich mit sich selbst ist leer, eingebaute Fehler werden gemeldet |
| **T2 Malen**                    | 2470–2767, Pfeil 259–278, Farben 316. `seen` teilen: Überblenden zum `Painter`, Seite zum Gedächtnis. `Frame` wird vollständig                                                                        | gering bis mittel: Zeichenreihenfolge, Regel 2485                                 | Befehlsliste gleich, **mit Bewegung** in drei Bildraten               |
| **T3 Berühren**                 | 1391–1606, `hit` und `scene` als Funktionen von `Frame`. Linienhelfer 2423–2468 gehen an `Frame` oder `Net`                                                                                           | gering                                                                            | Szene und Trefferraster gleich                                        |
| **T4 Offener Himmel**           | 534–642, 578–626, `zooms`, `closest`, `fit`. `growing` gibt Werte zurück, statt Sterne zu ändern                                                                                                      | mittel: `textsAt` stellt Sterngrößen heute nicht zurück; Zwischenspeicher         | Befehlsliste gleich, zusätzlich Drehen und Größe ändern               |
| **T5 Netz um die Auswahl**      | 811–1062, `lanes`                                                                                                                                                                                     | mittel: Speicher `net` ist ohne `foot` verschlüsselt, `lone` hängt an `shown.own` | Befehlsliste gleich, Schwerpunkt Wege und „Zurück“                    |
| **T6a Platzgeber herausziehen** | 1852–2420 nach `texts.ts`, Gedächtnis als Ein- und Ausgabe, `textsAt` ohne Feldertausch. Zunächst **zwei** Reihenfolgen (Himmel, Auswahl) hinter einer Schnittstelle, noch kein gemeinsames Verhalten | hoch: Reihenfolgen, Tausch, geteilte Listen                                       | Befehlsliste gleich, größtes Szenarienpaket                           |
| **T6b Kamera**                  | 651–711, 746, 1064–1386, 1639–1663, 1673–1698                                                                                                                                                         | hoch: Zustände, Rückruf `focused`                                                 | Befehlsliste gleich, Schwerpunkt Gesten, Verlassen, Wiederfinden      |
| **T7 Eine Entscheidung**        | `growing` fragt den Platzgeber, Zusagen sind verbindlich, gemeinsame Hindernisse, Rand bekannt, Tausch für alle                                                                                       | hoch, **einzige gewollte Änderung**                                               | Zweiter Modus des Werkzeugs: Liste „neu / andere Seite / weggefallen“ |
| **T8 Große Bestände**           | kein Umbau: Grenze der Zoomtiefe, tiefe Wege am Handy, Rechenzeit, Testbestand mit 2.100+ wirklichen Institutionen                                                                                    | mittel                                                                            | eigene Abnahme                                                        |

T8 gehört nicht in den Umbau, aber vor die Veröffentlichung. #159 nennt für diese Bestände eine größte Nähe von 47 bis 79 bei einer Testgrenze von 40 sowie Wege, die am Handy zu weit weg liegen. T7 behebt davon nichts.

**Reihenfolge und Nebeneinander**

```
T1 ─┬─ T2 (Malen) ───┬─ T4 (Himmel) ─┬─ T6a (Platzgeber) ─ T7 ─ T8
    └─ T3 (Berühren) ┴─ T5 (Netz) ───┴─ T6b (Kamera) ─────┘
```

- **T1 zuerst und allein.** Ohne das Werkzeug ist jedes weitere Ticket ein Blindflug.
- **T2 und T3 können nebeneinander laufen.** Sie schneiden getrennte Zeilenbereiche heraus, erweitern aber beide `Frame`. Deshalb legt T1 am besten den Typ `Frame` schon vollständig fest. T4 und T5 ebenso, mit `OpenSky` als vorab vereinbarter Schnittstelle.
- **T6a und T6b nicht nebeneinander.** Die Kamera hängt über `hit` an der Lage der Namen, und beide greifen in `compose`, `flight.texts` und `resize` ein. Reihenfolge egal; ich würde T6a vorziehen, weil daran T7 hängt.
- **T7 erst nach T6a.** T6b darf danach kommen, wenn die Zeit drängt.
- Alle Tickets ändern `picture.ts`. Auch nebeneinander entwickelte werden nacheinander gemergt, der zweite vergleicht nach dem Zusammenführen noch einmal.
- Bis T7 keine Fehlerbehebung an der Karte im selben Pull Request. `AGENTS.md` verlangt die Trennung ohnehin.
- Datenpakete stören nicht, solange Basis und Branch **mit demselben Bestand** verglichen werden (Abschnitt 5). Pakete, die über 2.100 Institutionen führen, warten auf T7 und T8.

**Kürzere Fassung.** Drängt die Veröffentlichung, genügen T1, T4, T6a, T7, T8. Dann muss T6a die Trennung von `seen` aus T2 mit erledigen. T2, T3, T5 und T6b verbessern die Lesbarkeit, beheben aber keinen der Funde.

---

## 5. „Bild gleich“ prüfen

### Vorschlag

`tests/same-picture`: Basis und Branch werden mit esbuild zu zwei Bündeln gebaut und spielen in **demselben Browser** dieselben Szenarien ab. Verglichen werden die Zeichenbefehle beider Ebenen, dazu die gemeldete Szene, `place()`, `focused` und `hit()` auf einem Raster. Keine Bilder, keine abgelegten Referenzdateien.

Warum Befehle statt Pixel oder Namenslisten:

- Pixel melden Unterschiede in Kantenglättung und sagen nicht, **was** abweicht.
- Einzelbild-Daten (`Frame`) ändern im Umbau selbst ihre Form. Die Zeichenbefehle sind das Ergebnis jenseits aller neuen Nähte.
- Der Vergleich im selben Browser umgeht Unterschiede in Schrift und Browserstand, an denen Lagetests schon gescheitert sind (`docs/wiki/dichte-netze.md`).

Vorhandenes, das passt: eigene Uhr und Warteschlange (`all-nets.tsx:40–53`), Mitschneiden von `drawImage` (87–107), Vergleich mit Toleranz 0,001 (`same`, 32–39), vergrößerte Bestände (`tests/graphs.ts`), Mitschnitt je Bild in `movement.spec.ts`.

### Erprobt

Der Versuch zeichnet 40 Zoomschritte im Himmel und 60 Auswahlen auf, ohne Bewegung, mit 1.093 Institutionen.

| Größe    | Befehle Zoom | Befehle Auswahlen | Dauer | zweiter Lauf |
| -------- | ------------ | ----------------- | ----- | ------------ |
| 393×566  | 36.009       | 9.812             | 9 s   | identisch    |
| 1264×418 | 49.046       | 13.774            | 10 s  | identisch    |

Danach habe ich vier kleine Änderungen eingebaut, nur im Bündel:

| Änderung                                          | erkannt?                                      |
| ------------------------------------------------- | --------------------------------------------- |
| Seite merken ab Zoom 1,2 statt 1,1 (1950)         | nur am Rechner                                |
| Wachstum je Schritt 5,4 statt 5,5 (`stars.ts:82`) | ja, beide                                     |
| Zahl sucht zuerst 0,6 statt 0,4 (2396)            | nur am Handy                                  |
| Freigehaltener Platz am Weg 2 px höher (2052)     | **nein**, die Szenarien enthielten keinen Weg |

Das Verfahren ist also genau genug. **Seine Schwäche ist die Abdeckung.** Jedes Umbau-Ticket sollte deshalb zeigen, dass die Szenarien den verschobenen Code berühren: zwei bis drei Fehler einbauen, die gemeldet werden müssen.

### Einzelheiten

- **Schnittstelle:** Das Szenario benutzt nur öffentliche Methoden von `Picture`. Dann läuft dasselbe Skript gegen beide Stände.
- **Zwei Bündel:** Basis aus `git worktree add` am gemeinsamen Vorfahren. Ein esbuild-Plugin lenkt `../src/` um, Daten und Testskript kommen aus dem Branch. In der CI braucht `actions/checkout` dafür die Historie (`fetch-depth: 0`), heute lädt es nur den letzten Stand.
- **`Path2D`** gibt seinen Inhalt nicht preis. `moveTo`, `lineTo` und Verwandte müssen am Prototyp mitgeschrieben werden, sonst bleiben alle Linien unsichtbar für den Vergleich.
- **Zustand mitschreiben:** `globalAlpha`, Farben, Linienbreite, Strichmuster, `globalCompositeOperation`, `font`, `textAlign`. Bildteile (`Sprites`) über einen festen Namen, nicht über das Objekt.
- **Vergleichen:** je Bild eine Prüfsumme, nur bei Abweichung Befehl für Befehl als Zahlen mit Toleranz 0,001. Gerundete Zeichenketten würden an Rundungsgrenzen falsch anschlagen.
- **Meldung:** Szenario, Bildnummer, erste drei abweichende Befehle, betroffene Institution.
- **Reihenfolge zählt**, weil Überdeckung davon abhängt.

### Szenarien

1. Himmel: öffnen, an mehreren Stellen heran und zurück, auch mit umkehrender Richtung.
2. Auswahlen in allen drei Sichten, je ein Teil des Bestands.
3. Wege in beiden Sichten, auch gefiltert, und „Zurück“.
4. Verlassen und Wiederfinden der Auswahl, Halt auf dem Weg nach draußen.
5. Größe ändern, Drehen, Fußzeile höher und niedriger, Schrift trifft später ein.
6. **Mit Bewegung** (`reducedMotion` aus) bei 16, 90 und 400 ms je Bild.
7. Bestand 1.093 und 2.000. Handy und Rechner.

Lokal ein Ausschnitt unter einer Minute, in der CI alles. Der Job läuft nur für die Umbau-Tickets und kann danach entfallen.

### Zweiter Modus für T7

Nicht „gleich“, sondern eine Liste je Bild: Namen **neu**, **andere Seite**, **weggefallen**, Zeichen neu oder weg, alles Übrige unverändert. Als Zusage im Test: Linien, Lage der Institutionen und Kamera bleiben gleich; kein Knotenpunkt verliert seinen Namen; Weggefallene werden einzeln ausgewiesen.

---

## 6. Fallen

**Reihenfolgen**

1. `items` wird nach Rang sortiert, bei Gleichstand bleibt die Reihenfolge der IDs (1817–1818). Ein anderer Weg zur Liste ändert, wer den Platz bekommt. Gemalt wird rückwärts (2545).
2. `figures` nimmt die ersten zehn passenden Linien **in Datenreihenfolge** (2388, 2417). Neue Daten verschieben Zahlen, auch weit entfernt.
3. `lanes`: erst die erfassten Linien, dann überschreiben die der Auswahl (815–816).
4. Der Tausch in `letter` findet Einträge über gleiche Werte für `left` und `top` (2219–2222) und lässt das Sternquadrat eines Punktes in `taken` stehen.
5. `render`: `approach(now) || travel(now)` (1634). Beides zugleich schließen nur 1131 und 1338 aus. Trennt man Nachlauf und Flug, muss das erhalten bleiben.
6. Das Loslassen beim Herauszoomen geschieht in `render`, vor `compose` (1639–1643), nicht in `zoom`.

**Verdeckte Zustandsänderungen**

7. `compose` ist keine reine Berechnung: Sterngrößen (1790), Ende des Übergangs samt Textplätzen (1748–1751), `seen.side`, `slots`.
8. `textsAt` (1351–1364) tauscht Felder aus und stellt sie nach Namen wieder her. Sterngrößen bleiben verändert; das fällt nur nicht auf, weil das nächste Bild sie neu setzt. Ein Feld, das umzieht oder dazukommt, wird hier leicht vergessen.
9. `paint` löscht die Seite eines Namens, sobald er ausgeblendet ist (2485), aber nur für Institutionen im Bild. **Damit hängt die Lage von Namen an der Bildrate.** Ohne Bewegung ist jeder fehlende Name sofort ausgeblendet, deshalb zeigt sich das nur in Tests mit Bewegung.
10. `report.focused` ruft mitten in `zoom` nach außen. Der Testaufbau antwortet sofort mit `show`, der Browser über React später.

**Abhängigkeit vom Weg zum Zoom**

11. Namen behalten ihre Seite ab Zoom 1,1 (1950). Derselbe Zoom zeigt je nach Herkunft anderes. „Zurück“ gelingt nur, weil `Place` die Texte mitbringt, und nur bei gleichem `content` (705).
12. `gripped` und `isAt` treffen über Namen (1322, 1412). **Zusätzliche Namen aus T7 können deshalb ändern, woran der Zoom sich festhält und ob eine Auswahl wiedergefunden wird.** T7 muss das mitprüfen.
13. Verlassen wird bei 1,25, der Himmel gilt bis 1,6, das Netz ab 3, geöffnet wird bei 5 (654). Dazu 1,3 für Zeichen (2074), 1,1 für die Seite, 0,5 und 0,9 für `morph`. Diese Schwellen sind verstreut.

**Zwischenspeicher**

14. `openFor` gilt je Maßstab und „schmal“ (582). `near` überlebt eine Größenänderung (584). Seine Sternobjekte werden geteilt **und** verändert.
15. `extent` und `body` hängen über `lone` von `shown.own` ab (996–1001). Der Himmel fällt damit theoretisch anders aus, je nachdem, was bei der Berechnung ausgewählt war.
16. Der Schlüssel von `net` enthält die Fußzeile nicht (870). Das ist Absicht für offene Wege (871–873), sieht aber wie ein Fehler aus.
17. `ways` wird nie geleert (911–914), Schlüssel ist der ganze Weg als JSON.
18. Trifft die Schrift später ein, wird alles neu berechnet (457–466), aber `ways` bleibt. Das ist richtig, weil gemessene Breiten im Schlüssel stehen.

**Rechenzeit**

19. Jede Änderung des Maßstabs lässt `growing` neu laufen (rund 50 bis 90 Stufen über alle Sterne), also auch eine Änderung der Höhe.
20. `gripped` läuft für jedes Zoomereignis über alle Institutionen (1330). `scene` sucht Reihenfolgen mit `indexOf` (1494).
21. Mit größerer Nähe wachsen die Stufen: Bei 79-fach sind es rund 90 statt 60.
