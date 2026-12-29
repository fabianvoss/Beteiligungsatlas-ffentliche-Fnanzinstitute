# Architektur außerhalb der Karte: Befund und Vorschlag vom 29.12.2026

Momentaufnahme für den Teil „Untersuchen“ von [#201](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/201). Zeilenangaben gelten nur für den genannten Stand. Beschlossen ist davon noch nichts; bei Abweichungen gelten Tickets und ADRs.

Stand: `5ca2d6a`, Bestand 1.093 Institutionen und 1.402 Beziehungen. „Voller Bestand“ meint die Daten aus `d7b60a9` (`dot/recherche-verbund-28`): 2.197 Institutionen, 3.350 Beziehungen. Am Code wurde nichts geändert. Die Kartenmodule sind nicht Gegenstand, siehe [Architektur des Kartencodes](kartencode.md).

**Wie die Aussagen belegt sind.** Gelesen am Code, gemessen an Kopien außerhalb des Repositorys (Node 22, 4 Kerne; Chromium bei 393×663). Zwei Umbauten habe ich dort als Wegwerfversuch gebaut: die schnellere Rechnung (Abschnitt 3) und die Teilung aus #190 (Abschnitt 2). Zeiten sind Einzelmessungen auf einem Cloud-Rechner. Die Größenordnung trägt, die zweite Stelle nicht. Was nur geschlossen ist, steht dabei.

Begriffe: **Modul**, **Schnittstelle**, **Tiefe**, **Naht**, **Lokalität** wie in `codebase-design`, Fachwörter wie im [Glossar](../../GLOSSARY.md).

## Das Wichtigste

1. Der Aufbau trägt. Daten, Rechnung und Ansichten sind getrennt, `src/shares.ts` und `src/views.ts` sind tiefe Module. Ein großer Umbau lohnt sich nicht.
2. **Ein Umbau lohnt sofort:** Die Anteilsrechnung rechnet dieselben Zwischenergebnisse viele Male neu. Am vollen Bestand wurde die CI-Prüfung `check` deshalb nach zehn Minuten abgebrochen, und ohne sie wird nichts veröffentlicht. Der Versuch rechnet „Einfluss“ 29-mal und „Vermögen“ siebenmal so schnell, bei gleichen Ergebnissen.
3. **Ein zweiter lohnt unmittelbar vor dem Datenblatt:** Wer in einer Ansicht steht und wie seine Zahl heißt, entscheiden heute Komponenten. Karte und Datenblatt brauchen dafür ein gemeinsames Modul ohne Browser.
4. Die Tickets #190, #161, #135 und #139 passen im Grundsatz. Jedes braucht Berichtigungen, am meisten #190: Eine Abnahme widerspricht dort der eigenen Regel.
5. Auch mit schnellerer Rechnung bleibt die Auswahl sehr großer Netze träge. Den größeren Teil der Zeit braucht dann die Karte (#174, #194).

---

## 1. Vom Datenpaket zur Anzeige

### 1.1 Weg der Daten

| Schritt               | Modul                                                   | Entscheidet                                                                                      |
| --------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Pakete zusammensetzen | `src/model.ts:60–150`                                   | welche Pakete gelten, Korrekturen beim Zusammensetzen                                            |
| Prüfen und auflösen   | `src/atlas.ts`                                          | Schema, Widersprüche, Quote je Beziehung, eine Grundlage je Ziel (`measuredBy`), Verbandsanteile |
| Ketten rechnen        | `src/shares.ts`                                         | exakte Brüche, Kreise, Endpunkte, was offen bleibt und warum                                     |
| Ansichten             | `src/views.ts`                                          | „Einfluss“ und „Vermögen“: wer steht da, über wen, mit welchem Anteil                            |
| Zahl und Hinweise     | `src/holdings.tsx`, `src/share-view.tsx`, `src/way.tsx` | „mindestens“, „offen“, „unter 0,01 %“, Sätze, Hinweise                                           |
| Linien und Nachbarn   | `src/surroundings.ts`                                   | „Unmittelbar“ für die Karte, Sorten im Kreis                                                     |
| Anzeige               | Karte, `src/details.tsx`, `src/capital.tsx`             | Anordnung                                                                                        |

Die ersten vier Schritte haben klare Nähte. Die Tests setzen über `loadAtlas` an derselben Schnittstelle an wie die Anwendung. Unscharf ist nur der fünfte: Er enthält Regeln, steckt aber in `.tsx`, und `node --test` kann diese Dateien nicht laden (`ERR_UNKNOWN_FILE_EXTENSION`). Geprüft wird er deshalb nur im Browser.

### 1.2 Dieselbe Regel an mehreren Stellen

| Regel                                  | Stellen                                                                                    | Folge heute                                                                                                    |
| -------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| Am Regionalverband endet die Kette     | `shares.ts` 828, 840, 861, 882 und in `isLink`; `views.ts` 182, 358                        | #190 muss alle sieben anfassen                                                                                 |
| Trägerschaft ohne Anteil steht daneben | `shares.ts:1074` (`supported`), `views.ts:108` (`supportedBeside`)                         | die erste liest nur noch ein Test                                                                              |
| Was ein Zweckverband ist               | `model.ts:271` nach Namen, `way.tsx:150`, `surroundings.ts:22` und `shares.ts` nach `type` | abweichend nur beim SZV, derzeit ohne sichtbare Wirkung                                                        |
| Anteil als Text                        | `share-view.tsx:30`, `way.tsx:21`                                                          | die zweite kennt „unter 0,01 %“ nicht; im Bestand ohne Folge, weil so kleine Werte nur in „Vermögen“ vorkommen |
| Seitenangabe eines Belegs              | `evidence.tsx:15–18`, `scripts/evidence-match.ts:14`                                       | **falsche Sprungziele**, siehe Abschnitt 5                                                                     |
| Ausgeblendete Beziehungsarten          | `shares.ts`, `atlas.ts`, `holdings.tsx`, `filters.tsx`, `app.tsx`                          | entfällt mit #181                                                                                              |

### 1.3 Wo die Anzeige selbst rechnet oder nachfragt

- `share-view.tsx:704` rechnet ein ganzes Netz (`capitalNet`), nur um `elsewhere` zu finden. In `ViewStake` steht es schon.
- `share-view.tsx:65` rechnet für jede Zeile der „Mittelbaren Beteiligungen“ einen eigenen Rechenweg.
- `way.tsx:242` rechnet den Anteil neu, um zu wissen, ob es einen Weg gibt.
- `association.tsx:28` und `capital.tsx:168` rechnen Summen und Ringstücke mit Gleitkommazahlen. Das betrifft nur die Zeichnung.

Falsche Zahlen habe ich dadurch nicht gefunden. Alle diese Stellen ersetzt #139.

---

## 2. Berichtigungen je Ticket

„Neu“ ist als Wortlaut für das Ticket gedacht.

### #190 Über Regionalverbände hinweg rechnen

Der Versuch bestätigt die Regel am Bestand von `main`: An der NORD/LB stehen SVN 3,03 %, Region Hannover 1,48 % und Land Niedersachsen 58,11 %. An der Helaba hat der SGVHT noch 32,73 % statt 45,79 %. Nötig sind rund 25 Zeilen in `shares.ts`.

1. **Abnahme „oben gleich unten, für jedes Paar“ ist nicht erfüllbar.** Der SVN hält 8,88 % der NORD/LB, an ihr stehen nach der Regel aber nur 3,03 %. Bei Kreisen unterscheidet ADR-0011 beide Fragen ausdrücklich (SGVHT 50 % und 45,79 %). Heute stimmen von 989 Paaren, die in beiden Richtungen stehen, 40 nicht überein.
   Neu: „Der Wert von oben ist gleich dem von unten für jedes Paar in ‚Vermögen‘, dessen Halter seinen Anteil nicht teilweise weitergibt, nicht in einem Kreis steht und an der Beteiligung nichts über einen anderen Endpunkt hält. Beim teilweise bekannten Verband ist der Wert von unten der Wert von oben mal seinem nicht bekannten Teil.“
2. **Abnahme „Summe wie vorher“ gilt nicht für die Zweckverbände ohne bekannten Anteil.** Dort ist die Summe heute 0 %.
   Neu: „Die Summe der Eigentümer bleibt je Institution gleich. Ausnahme sind Sparkassen, deren Zweckverband keinen bekannten Anteil hat: Dort steht künftig der Zweckverband mit 100 % statt der Mitglieder mit ‚offen‘.“
   Im Versuch blieb die Summe bei 1.082 von 1.093 gleich. Sieben Sparkassen gehen von 0 auf 100 %, die MBG MV von 31 auf 36 %, drei weichen erst in der sechsten Nachkommastelle ab. Diese drei muss das Ticket erklären.
3. **„Acht Zweckverbände“ gilt nur für `main`.** Am vollen Bestand sind es 25. Vier weitere stehen auf `teilweise`, haben aber gar keinen bekannten Anteil, darunter der der Mittelbrandenburgischen Sparkasse. Wirklich teilweise bekannt ist nur Paderborn-Detmold-Höxter.
   Neu: „Maßgeblich ist, ob Anteile bekannt sind, nicht die Angabe `nicht erfasst` oder `teilweise`.“
4. **Es fehlt der Verband im Kreis** (SGVHT, SGVSH). ADR-0011 lässt wechselseitig Beteiligte als Endpunkte stehen.
   Neu: „Auch ein Verband im Kreis gibt den bekannten Teil weiter. Was dabei zur Institution selbst zurückführt, wird nach ADR-0011 verteilt. Wer dadurch 0 % hätte, erscheint nicht. ADR-0011 bekommt einen Hinweis auf ADR-0013.“
5. **„Regionalverband“ meint im Code jeden Verband, der kein Sparkassenzweckverband ist** (`shares.ts:828`), also auch DSGV ö. K., SBV, SZV und die Landschaften.
   Neu: „Die Regel gilt für alle Verbände.“
6. **Nicht genannt sind teilweise bekannte Gesellschaften** auf dem Weg, auf `main` 14 (etwa Landesbeteiligungen BW, SIKB, Provinzial Holding), am vollen Bestand mehr.
   Neu: „Gesellschaften mit teilweise bekannten Anteilen bleiben Endpunkte wie bisher.“
7. **Der nicht bekannte Teil hat keinen Platz in der Schnittstelle.** `ViewStake` (`views.ts:36`) braucht ein Feld dafür, sonst müssen Karte und Datenblatt ihn erraten.
   Neu: „`ViewStake` nennt den nicht bekannten Teil als eigenes Feld.“
8. **Rechenzeit:** Ohne den Umbau aus Abschnitt 3 wird „Einfluss“ durch die Regel vier- bis fünfmal so langsam (Provinzial Holding 1,4 s), mit ihm bleiben es 11 bis 42 ms.
   Neu: „Setzt die schnellere Anteilsrechnung voraus (#201).“
9. **Umfang der Netze:** Am vollen Bestand hat das Netz der Helaba dann 116 bis 139 Linien, das der Provinzial Holding rund 260, heute 7 bis 36. #190 darf erst nach den Sternwolken online gehen. Die Reihenfolge in #1 ist richtig.

### #161 Zwei Kapitalklassen beim SVB

1. **„Die Schnittstelle der Anteilsrechnung nach außen ändert sich nicht“ stimmt nur für Aufrufe, nicht für das Ergebnis.** Heute hat jede Beziehung genau einen Anteil (`measure(r)`, `shares.ts:242`; ebenso `Connection.bp` und `WayStep.share`). Mit Klassen hängt der Anteil eines Mitglieds davon ab, wohin der Weg weitergeht.
   Neu: „Aufrufe bleiben gleich. Der Anteil eines Schritts hängt auch vom nächsten Schritt ab: `measure(r, onward?: Connection)`. Ein Weg über zwei Klassen nennt am selben Schritt zwei Anteile.“
2. **Der nicht bekannte Teil ist je Klasse verschieden.**
   Neu: „Der Teil, der nach #190 beim Verband bleibt, wird je Klasse berechnet.“
3. **„Einfluss“ fehlt.**
   Neu: „In ‚Einfluss‘ zählt am SVB der Anteil am gesamten Stammkapital.“ Das ist ein Vorschlag, die Entscheidung ist offen.
4. Die Reihenfolge nach #190 ist richtig.

### #135 Filter

1. **Dem Auswahlmodul fehlt das Land.** `graph.institutions` enthält nur Kennung, Kurzname, Art und Typ. Das Land kennt `atlas.landsOf(id)`.
   Neu: `highlight(graph, landsOf, choice)` und `counts(graph, landsOf, land?)`, mit `landsOf: (id: Id) => readonly Land[]`.
2. **`landsOf` nennt ein Land zweimal,** wenn beide Sitze darin liegen: bei 17 Institutionen, am vollen Bestand bei 20, etwa NORD/LB, LBBW und NRW.BANK.
   Neu: „Zwei Sitze im selben Land zählen einmal.“
3. **Sitz im Ausland** ist nicht geregelt (3 Institutionen, voll 7).
   Neu: „Wer keinen Sitz in Deutschland hat oder dessen Sitz nicht bekannt ist, gehört zu keinem Land.“ Ohne bekannten Sitz sind 36, voll 62, darunter 41 Verbände. Ein Landesfilter zeigt Verbände also oft nicht als gewählt.
4. **Die Hinweise zum alten Filter stehen nicht im Profil,** sondern am Ansichtsknopf (`holdings.tsx:126–155`) und in der Hilfe.
   Neu in #135 und #181: „samt den Hinweisen am Ansichtsknopf und in der Hilfe und dem Parameter `hidden` in `shares.ts`, `atlas.ts` und `holdings.tsx`“.

### #139 Datenblatt

1. **`sheet(id, sight)` braucht den Bestand als Eingabe.** Sonst lässt es sich nicht an kleinen Beständen prüfen.
   Neu: `sheet(atlas, id, sight)`.
2. **`Entry` reicht nicht.** In „Einfluss“ und „Vermögen“ steht hinter einem Eintrag keine einzelne Beziehung, und ein einzelnes `share` unterscheidet nicht zwischen „mindestens“, „einschließlich zugerechneter“ und „offen“.
   Neu: `Entry` aus dem gemeinsamen Modul in Abschnitt 3.
3. **„Dieselben Berechnungen wie das Netz“ gibt es für „Unmittelbar“ nicht.** Die Karte liest `recordedLines` (`surroundings.ts:36`), das Profil `holders`, `structure.rows` und `investments`.
   Neu: „Karte und Datenblatt lesen in allen drei Ansichten dieselbe Liste.“
4. **Ansichtsknopf:** Heute fehlt er, wenn beide Ansichten nichts Mittelbares zeigen (`holdings.tsx:157`), das sind 347 von 1.093 Institutionen.
   Neu: „Der Knopf schaltet bei jeder Institution. `docs/karte-und-profile.md` wird angepasst.“ An 170 Institutionen sind „Einfluss“ und „Vermögen“ leer, etwa der BW-Bank oder der Berlin Hyp. Das Datenblatt braucht dafür einen Satz.
5. **#185 widerspricht dem heutigen „Zurück“:** Führt es zu einem Weg, kehrt dessen Ansicht mit zurück (`navigation.ts:back`).
   Neu: „Die Ansicht bleibt bei ‚Zurück‘ erhalten, außer es führt zu einem Weg; der bringt seine Ansicht mit.“
6. **#185 lässt das alte Profil der Ansicht folgen,** #186 ersetzt es direkt danach.
   Neu: „In #185 folgt nur die Karte dem Knopf, das Datenblatt ab #186.“
7. **„Einfluss und Vermögen zeigen sie“ gilt erst nach #190.** Heute stehen 11.481 von 15.262 mittelbaren Paaren in keinem Netz. Mit der Regel aus #190 sind es noch 1.893, alles ausgeblendete Zwischenstufen.
   Neu unter „Reihenfolge“: „nach #190 und #161“.

---

## 3. Vorschläge

### Vorschlag 1: Zurechnung und Kreise einmal je Bestand ausrechnen

**Wann:** jetzt, vor #159. **Aufwand:** klein (rund 60 Zeilen in zwei Dateien). **Risiko:** klein, weil sich das Ergebnis vollständig vergleichen lässt.

**Ort und Ursache**

- `shares.ts:488`: `investments` durchsucht bei jedem Aufruf alle Beteiligungen.
- `shares.ts:519`: `circles` verfolgt für jede Institution oberhalb des Ziels die Kette neu. Das kostet in „Vermögen“ mehr als die Hälfte der Zeit.
- `shares.ts:504` und der Aufbau der Pfade darüber verfolgen Ketten, die nicht zum Ziel führen.
- `views.ts:176–215`: `attribution` rechnet für jedes Ziel neu aus, wer wen beherrscht. Für alle Ziele außer Regionalverbänden ist die Antwort dieselbe.

**Was heute schadet**

- Am Datenstand `d7b60a9` brach die CI den Job `check` nach 10 Minuten in `pnpm test:domain` ab. `publish` hängt daran und wurde übersprungen. Auf `main` dauert derselbe Schritt 97 Sekunden. Lokal war allein `tests/circles.test.ts` nach neun Minuten nicht fertig.
- Beide Ansichten werden bei jeder Auswahl beim Rendern gerechnet (`app.tsx:194`) und halten die Seite so lange an.

| Voller Bestand                                            | heute                        | Versuch                    |
| --------------------------------------------------------- | ---------------------------- | -------------------------- |
| „Einfluss“, alle Institutionen nacheinander               | 28,9 s, höchstens 691 ms     | 1,0 s, höchstens 46 ms     |
| „Vermögen“, alle Institutionen nacheinander               | 226,7 s, höchstens 1.293 ms  | 31,2 s, höchstens 112 ms   |
| Domänentests                                              | Abbruch nach 10 Minuten (CI) | 2 min 50 s (Cloud-Rechner) |
| Rechnung bei Auswahl SVBW, 4fach gedrosselt               | 3,0 bis 4,9 s                | 0,4 bis 0,5 s              |
| Rechnung bei Auswahl Provinzial Holding, 4fach gedrosselt | 2,9 bis 3,9 s                | 0,4 s                      |

**Zielschnittstelle:** Nach außen ändert sich nichts. Innen kommen gemerkte Zwischenergebnisse dazu:

```ts
// shares.ts
const bySource: ReadonlyMap<Id, Connection[]>; // statt stakes.filter
const sourcesOf: (id: Id) => ReadonlySet<Id>; // alle oberhalb, einmal je Institution
// Kreis = Institutionen auf dem Weg, die in sourcesOf voneinander stehen

// views.ts, einmal je Bestand statt je Ziel
type Control = {
  controls(who: Id): ReadonlySet<Id>; // alles, was who mit mehr als 50 % hält
  masters(at: Id): readonly Id[];
};
const control: (end: Id | "") => Control; // eigener Schlüssel nur für Regionalverbände
```

Mit #190 entfällt der Schlüssel `end`, dann gibt es genau ein `Control`.

**Hilft:** #159 (Prüfungen laufen durch, Auswahl schneller), #190 (Rechenzeit), #187 und #199 (große Netze).

**Prüfen:** Vor und nach dem Umbau beide Netze jeder Institution als Text ausgeben und vergleichen. Im Versuch waren am vollen Bestand alle 4.394 Netze gleich, ebenso die Rechenwege einer Stichprobe (jede 40. Institution). Am Bestand von `main` bestanden 521 von 525 Domänentests; die übrigen vier brauchen Dateien, die meiner Kopie fehlten. Der Vergleich gehört als Skript in den PR-Text, nicht dauerhaft ins Repository.

**Was er nicht löst:** Bei der Auswahl SVBW braucht die Karte zum Legen des Netzes gedrosselt rund 5 s und für die Szene weitere 3 bis 6 s. Das gehört zu #174 und #194.

### Vorschlag 2: Ein Modul sagt, wer in einer Ansicht steht

**Wann:** nach #181 und #190, unmittelbar vor #186. Früher lohnt es nicht, weil beide Tickets dieselben Zeilen ändern. **Aufwand:** mittel. **Risiko:** mittel, weil auch die Karte umgestellt wird.

**Ort:** `holdings.tsx:39–170` (`lineOf`, `supportOf`, `sightNet`), `share-view.tsx:30–50` (`figure`, `brief`), `surroundings.ts:36–77` (`recordedLines`, `calculatedLines`).

**Was heute schadet:** „Mindestens“, „offen“ und die Hinweise entstehen in Komponenten und sind ohne Browser nicht prüfbar. „Unmittelbar“ entsteht zweimal, für die Karte und für das Profil. #186 verlangt aber eine Prüfung ohne Browser über den ganzen Bestand gegen die Netze aller Ansichten. Ohne das Modul bekäme das Datenblatt eine dritte Fassung derselben Regeln.

**Zielschnittstelle:**

```ts
export type Entry = {
  id: Id;
  figure: string; // „mindestens 24,99 %“, „offen“, „unter 0,01 %“
  share: number | null; // für Balken, Ring und Reihenfolge
  unknown?: number; // nicht bekannter Teil eines Verbands (#190)
  kind: RelationshipKind;
  line: "durchgezogen" | "gestrichelt" | "gepunktet";
  opens: { relationship: Id } | { stake: ViewStake };
};
export function netOf(
  atlas: Atlas,
  id: Id,
  sight: Sight,
): {
  owners: Entry[];
  members: Entry[]; // ohne Anteil
  holdings: Entry[];
  notes: string[];
};
```

Karte und `sheet` lesen beide daraus. Damit hat die Naht zwei echte Nutzer.

**Hilft:** #186 (Prüfung gegen die Netze wird ein Test ohne Browser), #187 (der Ring bekommt den nicht bekannten Teil fertig), #188.

**Prüfen:** Kartenvergleich ohne Abweichung, dazu Text jeder Linie des Bestands vorher und nachher gleich.

### Geprüft und nicht vorgeschlagen

- **`shares.ts` zerteilen.** Die Datei ist lang, ihre Schnittstelle klein. Jeder Schnitt würde Begriffe wie Grundlage, Kreis und Endpunkt auf mehrere Dateien verteilen.
- **#190 vorbereiten,** indem die Ausnahme vorab an einer Stelle gesammelt wird. Das Ticket entfernt sie ohnehin.
- **`model.ts` teilen.** Offene Datenbranches ändern die Datei gerade. Siehe Abschnitt 4 zu #189.
- **Das Profil aufräumen.** #139 ersetzt es:

| Übernehmen                                                     | Löschen                                                                       |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `Proof` und Quellenlogik, Inhalte der Beziehung                | `Profile`, `IndirectShares`, `ShareRow`                                       |
| Rechenweg: `ShareCalculation`, `PathCard`, `Reasons`, `Limits` | `capital.tsx` und `association.tsx` (alter Ring)                              |
| Sätze aus `way.tsx`, `ownSentence`                             | `coverage.tsx`, `HistoricalReference` samt `reference` und `historical`       |
| `brief` und `figure`, im Modul aus Vorschlag 2                 | `capitalChains`, sobald `IndirectShares` und die Tests es nicht mehr brauchen |

---

## 4. Voller Bestand

- **Rechnung:** trägt mit Vorschlag 1, ohne ihn nicht (Tabelle oben).
- **Prüfungen:** Mit Vorschlag 1 laufen alle 387 Domänentests am vollen Bestand durch, 384 bestehen. Zwei Dateien scheitern nur, weil meine Kopie alten Kartencode mit neueren Tests mischt. Rot bleibt „Jeder Weg des Bestands steht vollständig …“ (LBBW am Handy), eine Kartenfrage für #192.
- **Laden:** Zusammensetzen und Prüfen der Daten dauert in Node 124 ms, voll 253 ms. Das wiederholt der Browser bei jedem Start, obwohl `build.ts` es schon getan hat. Am gedrosselten Gerät ruht die Karte nach 8,6 s, voll nach 21 bis 29 s. Der größte Teil davon ist nicht die Datenprüfung.
- **Bündel:** `dist/index.html` wächst von 3,65 auf 6,20 MB, gepackt von 575 auf 809 KB. Das trägt.

Das Prüfen in den Bau zu verlegen, passt zu #189: Dort fallen Datenstand, Abdeckung und Referenzfall aus der Anwendung. Dann muss das Bündel weder Abgleichslisten noch den historischen Bestand enthalten. Vorher spart es wenig.

---

## 5. Gefundene Fehler und Reste

### Fehler (nicht behoben)

1. **Belege springen auf die falsche Seite.** `evidence.tsx:15–18` setzt auch die gedruckte Seitenzahl als Seite der PDF-Datei ein. Betroffen sein können 172 von 2.283 Fundstellen, die nur „S. …“ nennen. Beispiel: „S. 699“ in Nds. MBl. Nr. 22/2022, einer Datei mit den Seiten 695 bis 709, ergibt `#page=699`. Mindestens sieben Links sind so sicher falsch. Das ist aus Fundstelle und Dateiname geschlossen, die Dateien habe ich nicht geöffnet. Umgekehrt erkennt die Stelle „PDF-Seite 49“ nicht und verlinkt ohne Seite. `citedPage` in `scripts/evidence-match.ts` unterscheidet beides schon richtig. Die Korrektur ist klein und überlebt #139, weil `Proof` bleibt.
2. **Acht Sparkassen ohne Eigentümeranteil in „Vermögen“:** Die Summe ist 0 %, weil ihr Zweckverband `nicht erfasst` ist. Steht schon in #190.
3. **Abbruch der CI am vollen Bestand,** siehe Vorschlag 1.

### Reste

- `InstitutionalRole` (`atlas.ts:109`) benutzt niemand.
- `supported` in `capitalNet` (`shares.ts:1074`) liest nur `tests/capital-net.test.ts`.
- `Ratio`, `SightNet` und `Slice` sind exportiert, werden aber nur in der eigenen Datei gebraucht.

Unbenutzte Stilregeln und offene `TODO` habe ich nicht gefunden. Ein eigenes Ticket lohnt dafür nicht; Vorschlag 1 und #181 können sie mitnehmen.

---

## 6. Was so bleiben soll

- exakte Brüche und der Typ `Share`, der „offen“ und „nicht erfasst“ von einer Zahl trennt
- eine Grundlage je Ziel (`measuredBy`), damit Kapitalquote und Verbandsanteil nie vermischt werden
- strenge Prüfungen beim Laden, die den Bau abbrechen
- `shares.ts` als ein tiefes Modul und `views.ts` darauf
- Tests über `loadAtlas` statt über innere Funktionen
