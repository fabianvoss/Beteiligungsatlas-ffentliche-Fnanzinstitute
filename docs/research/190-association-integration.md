# #190: lokale Integration der getrennt geprüften Rechenpakete (30.12.2026)

**Nur lokale Entwicklung, keine Übertragung dieses Pakets nach GitHub, keine Aktivierung oder Veröffentlichung.** Basis `a8d8f428b5f0450e3d226aba52dde4fa9b2da357`, Baum `802336cee30183e99850ea4cf944c737c5c21d6f`. Erster echter Zweieltern-Merge `b706d88daeb1c0ea90f1f2a10c6f7f7934085754` (Eltern Basis und geprüfter Einfluss-Zweig `f06b57093a9afc58a3a1550fca002d9b8c5fcc02`, Baum `8013609a5a931c72ee2ac83c2b3362f157dbbb06`); zweiter echter Zweieltern-Merge auf diesem Stand mit geprüftem Treuhand-Zweig `3c79b832aff0723ee94b045ff0a1e169ea004bae`, Baum `063838c37ad32c582a327465f5b6888c8e820603`. Keine Abspaltung von Cherry-picks oder umgeschriebener Historie. Historische Nachweise in den drei vorherigen Forschungsdokumenten bleiben unverändert:

- [Kreise](190-association-cycles.md)
- [Einfluss](190-association-influence.md)
- [Treuhand](190-association-treuhand.md)

## Zusammenführung und abgegrenzte Modi

Der erste Merge war textuell automatisch, aber der Einfluss-Zweig referenzierte `requireAcyclicNet`, das nach der Kreisarbeit `requireSupportedNet` heißt. Expliziter Wrapper: Einfluss ausschließlich im Modus `acyclic`, im Modus `cycles` ausdrücklich noch nicht freigegeben. Keine Erweiterung der Mehrheitsregel oder neue Kreis-Zurechnung im Einfluss. 22 vorherige Opt-in-Tests bestanden vor erstem Commit.

Der zweite Merge hatte einen Konflikt in `src/shares.ts` an genau der Schranke für nicht freigegebene Netze. Beide vorher geprüften Teile erhalten: unbekannter innerer Kreis, gemischter/geschlossener Kreis und sonstige Kreis-Schranken bleiben; obere gewöhnliche Treuhand nur nach dem geprüften Endpunktkriterium (keine Halter über Treugeber oder Treuhänder, kein Verband als Treuhänder, keine Kettentreuhand, kein auf denselben Zielpfad treffender eigener Verbandsrest plus treuhänderisches Interesse). Gruppenwerte und kombinierte/zurechenbare Quoten unverändert gesperrt. Die obere Endpunkt-Treuhand darf im zyklischen Vermögen erst durch die folgenden gemischten Testfälle mit einbezogen werden. Treuhand-Zuordnung bleibt in vorhandenem Ansichtsmodul, nicht Teil des Graphsolvers. Vor diesen sechs neuen Tests bestanden alle 27 früheren Opt-in-Tests gemeinsam. Bestehende Standardaufrufe der Anwendung bleiben ohne Option, keine UI-/Modell-/Datenänderung.

### Sechs neue gemischte echte Domänentests

- Azyklischer Einfluss: F hat 3/5 an V, der gewöhnliche obere Treugeber P hat F für sich halten lassen. P kontrolliert V und damit T ganz, im Vermögen P 3/5 und V 2/5 unbekannter Rest. Beziehungs-IDs P–F, F–V, V–T; nach beiden Richtungen geprüft. Zwei einzeln bezeichnete Treugeber dagegen: Einfluss bleibt ganz bei F, keine erfundene Mehrheit bei P/Q; Vermögen F 3/5, V Rest 2/5.
- Zyklisches Vermögen: T→V 2/5, A→V 1/5, V Rest 2/5, V→T 1/2, F→T 1/2 für gewöhnlichen oberen Treugeber P. Belegter Rücklauf 1/5, Faktor 5/4. T: A 1/8, V Rest 1/4, P 5/8; P→T individuell 5/8, echte Schritte P–F und F–T, kein künstlicher Rest am Fonds. Azyklischer Modus lehnt Kreis ab; zyklischer Modus lehnt Einfluss ab.
- P eigener Anteil 1/4 und über F 1/4 im selben Kreis: zusammen 5/8 nach Korrektur, drei wirkliche Beziehungs-IDs, keine doppelte Eigenanteilsverteilung. Bei mehreren Treugebern bleibt F 5/8, keine künstliche Aufteilung an P/Q.
- F hält selbst 1/5 an V im zuvor beschriebenen Kreis statt A; oberer Treugeber P erhält tatsächlichen Pfad P–F–V–T, Anteil 1/8 in beiden Richtungen. Restfaktor von V 2/5 und Zielrest 1/4 unverändert, B 5/8. Keine Vermischung von unbekannten Resten und entrichteten Treuhandanteilen.
- Treuhänder mit bekannten Haltern oberhalb und gleichzeitiger Verbandsrest plus Treuhand am selben Ziel bleiben im Kreis-Modus ausdrücklich gesperrt, auch von unten bei der Restkollision.

## Reproduzierbare lokale Prüfung am unveränderten Bestand

`node docs/research/190-association-integration-probe.mjs <unveränderlicher ec99-Checkout> <unveränderlicher d808ffe-Baum>`; [erzeugte exakte Ergebnisse](190-association-integration-results.json). Ruft die vorherigen vier bereits abgelegten Prüfskripte auf und vergleicht ihre tatsächlich angenommenen Netze, Beziehungs-IDs, Nominalwerte, Berechnungsbänder und Gründe; vergleicht alle zurückgewiesenen Fälle als zurückgewiesen, selbst wenn eine andere noch verbleibende Schranke zuerst greift. Keine Daten-/Modell-Überlagerung; echter Graph-SHA vor/nach unverändert, 2.197/3.350. Reproduzierbare Ergebnisse:

- Standardzustand 3.279 Netze bytegleich, 1.093/1.402, Digest `37d7bc16a99d9048b700de83c8862ceaba074f6b23a6608acddb7dde26badbea`.
- 24 zuvor angenommene einfache azyklische Vermögensnetze exakt gleich; vorherige NORD/LB-Schranke Treuhand → Gruppe/Zurechnung, alle negativen Fälle weiterhin abgewiesen. 24 angenommene azyklische Einflussnetze samt Beziehungs-IDs/Gründen exakt gleich; nur dieselbe NORD/LB-Schranke hat sich geändert. Vollständiges altes azyklisches Treuhand-Prüfergebnis als kanonisches JSON bytegleich.
- 24 angenommene einfache Netze im Kreis-Modus exakt vorherige Ergebnisse. Die beiden realen SCCs, ihre fünf belegten Verbindungen und alle vorhandenen Quellen-IDs/Bänder sind exakt die vorherigen, keine neue Eigentümersumme für reale Kreisnetze. Vier Schranken ändern sich: Frankfurter Sparkasse, Helaba, SGVHT und NORD/LB jetzt Gruppe/Zurechnung statt Treuhand.
- Tatsächlich geprüft im kombinierten Vermögensmodus: alle fünf SCC-Institutionen, drei Landesbanken (Helaba, NORD/LB, LBBW), vier FIDES-Treuhänder und beide Fonds werden durch **Zusammenfassung/Zurechnung** gesperrt (Helaba bereits SCC). Mecklenburg-Vorpommern und LFI-MV bleiben leer (keine erfundene Beteiligungsquote). Also kein realer neuer nichtleerer Fonds-/Kreis-Nachweis, nur synthetisch.

**Stopp an dieser Stelle:** der nächste Auftrag muss Gruppenwerte und kombinierte/zurechenbare Quoten fachlich getrennt vorbereiten und unabhängig prüfen, nicht diese Schranke nur entfernen. Einfluss über Kreise, komplexe Treuhand, vollständige tatsächliche Anteilsnachrechnung (einschl. MBG MV und drei sechste Nachkommastellen) und Leistungs-/Kartenabnahme bleiben offen. #161 folgt erst wie beschlossen. Keine Abnahme von #190 und keine Veröffentlichung.

Vollständiges lokales `pnpm check` am kombinierten Stand erfolgreich: Typecheck/Format/Build, 594/594 Domänentests, 0 Fehler/Skip/Abbruch, 41,984 s. Alte Einfluss-Zeitprüfung 0,1 ms je Institution im Standardzustand, kein Nachweis der neuen vollständigen Rechenzeit. Keine Browser-/Pages-Prüfung.
