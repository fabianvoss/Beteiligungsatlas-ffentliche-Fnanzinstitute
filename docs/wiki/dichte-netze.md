# Dichte Netze

Den aktuellen Stand beschreibt [Karte und Profile](../karte-und-profile.md#viele-nachbarn), die Maße stehen in `src/dense.ts`.

## 2026-12-24: Spalten statt vollem Ring (#74)

- Am Handy war ein Ring ab etwa 16 Nachbarn unlesbar, auch mit versetzten Zahlen ist dort kein Platz für Namen und Werte nebeneinander. Deshalb stehen die Nachbarn in Spalten und die Zahl unter dem Namen.
- Reichen die Spalten nicht, etwa beim SVN am Handy, stehen nur die Symbole geordnet auf Ringen. Die Ansicht weist auf Vergrößern und Profil hin.
- Netze mit wenigen Nachbarn behalten den Ring.

## Erfahrungen

- Neue Institutionen ändern die Zahl der Nachbarn. Tests dürfen keine feste Zahl für dichte Netze voraussetzen.
- Lesbarkeit mit den gerenderten Rechtecken über **alle** Institutionen messen, in beiden Zuständen des Buttons: Name, Zahl, Symbol, Bildrand, Legende und die Mitte jeder Antippstelle. Einzelbeispiele übersehen kleine Netze mit langen Namen. `tests/dense-network.spec.ts` prüft eine Auswahl.
- Vom Netz ragt bei niedrigen Fenstern der untere Teil unter den Rand, weil die Karte eine Mindesthöhe hat. Das gilt für Ringe und Spalten.
- Jede Datenerweiterung verschiebt das Gesamtlayout und damit die Reihenfolge auf den Ringen, auch bei nicht betroffenen Institutionen (#48: Land Niedersachsen). Sitzt eine Zahl zwischen zwei Namen fest, braucht es eine zweite Runde Namen und Zahlen. Die zweizeiligen Gesamtanteile passen am Handy ab sieben Nachbarn nicht mehr sicher auf einen Ring, dafür stehen dort Spalten; der Ring war je nach Breite und Schriftbild um wenige Pixel unlösbar. Browsertests, die auf eine Linie tippen, brauchen Abstand zu Buttons.
