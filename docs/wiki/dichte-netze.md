# Dichte Netze

Den aktuellen Stand beschreibt [Karte und Profile](../karte-und-profile.md#viele-nachbarn), die Maße stehen in `src/dense.ts`.

## 2026-12-24: Spalten statt vollem Ring (#74)

- Am Handy war ein Ring ab etwa 16 Nachbarn unlesbar, auch mit versetzten Zahlen ist dort kein Platz für Namen und Werte nebeneinander. Deshalb stehen die Nachbarn in Spalten und die Zahl unter dem Namen.
- Reichen die Spalten nicht, etwa beim SVN am Handy, stehen nur die Symbole geordnet auf Ringen. Die Ansicht weist auf Vergrößern und Profil hin.
- Netze mit wenigen Nachbarn behalten den Ring.

## 2026-12-24: Spalten schon bei weniger Nachbarn (#48, #65)

- Seit diesem Tag beginnen Spalten am Handy ab 9 statt 10 Nachbarn. Mit mittelbaren Beteiligungen beginnen sie am Handy ab 7 und am Rechner ab 11. Auf dem Ring waren bei 9 Nachbarn Namen abgeschnitten, beim SVBW (7) passten die Zahlen nur knapp: lokal grün, in der CI rot.
- Für die unmittelbare Ansicht wurde die Grenze 7 verworfen: In Spalten fehlen die Linien zwischen Nachbarn, beim Land Niedersachsen etwa HanBG → NORD/LB.
- Eine aufwendigere Platzsuche für volle Ringe wurde verworfen. Wo der Platz nur knapp reicht, entscheidet die Schriftbreite des Geräts.

## Erfahrungen

- Neue Institutionen ändern die Zahl der Nachbarn. Tests dürfen keine feste Zahl für dichte Netze voraussetzen.
- Lesbarkeit mit den gerenderten Rechtecken über **alle** Institutionen messen, in beiden Zuständen des Buttons: Name, Zahl, Symbol, Bildrand, Legende und die Mitte jeder Antippstelle. Einzelbeispiele übersehen kleine Netze mit langen Namen. `tests/dense-network.spec.ts` prüft eine Auswahl.
- Vom Netz ragt bei niedrigen Fenstern der untere Teil unter den Rand, weil die Karte eine Mindesthöhe hat. Das gilt für Ringe und Spalten.
- Jede Datenerweiterung verschiebt das Gesamtlayout und damit die Reihenfolge auf den Ringen, auch bei nicht betroffenen Institutionen (#48: Land Niedersachsen). Sitzt eine Zahl zwischen zwei Namen fest, braucht es eine zweite Runde Namen und Zahlen. Browsertests, die auf eine Linie tippen, brauchen Abstand zu Buttons.
- Knappe Fälle findet eine Messung mit etwas breiterer Schrift (`letter-spacing: 0.25px`).

## 24.12.2026: Neue Daten verschieben Positionen (#51)

Neue Institutionen ändern das Gesamtlayout und damit die Lage der Nachbarn in fokussierten Netzen. Zwei Regeln kamen dazu: In dichten Netzen rechnet die Namensplatzierung für das fokussierte Symbol mit dessen eigener Größe, und Namen lassen die Mitte kurzer Linien zwischen zwei Nachbarn frei, damit sie anwählbar bleiben. Die Zählwerte in `tests/holdings.spec.ts` wachsen mit jeder belegten Beteiligung.

## 24.12.2026: Eine weitere Spalte, wenn Karten nicht passen (#89)

Mit einer weiteren Beteiligung der NORD/LB passten am Rechner die Karten nicht mehr in zwei Spalten je Seite, und die Ansicht fiel auf Ringe ohne die meisten Namen zurück. Seither wird dann eine weitere Spalte versucht. Platz voneinander brauchen nur Karten, die übereinander in derselben Spalte stehen, und die äußeren zum Bildrand. Ansichten, die vorher in Spalten passten, bleiben unverändert.
