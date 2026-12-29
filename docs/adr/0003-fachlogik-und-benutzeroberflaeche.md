# Eigenständige Fachlogik in TypeScript und React-Oberfläche

Die Fachlogik des Beteiligungsatlas wird in TypeScript umgesetzt und über eine gemeinsame, von der Darstellung unabhängige Schnittstelle nutzbar gemacht. React stellt die Benutzeroberfläche mit den verschiedenen Ansichten dar. Kapitalrechnung, Verbindungssuche, Mehrheitenrechner, Nachweise und Datenvalidierung können dadurch auf dieselben fachlichen Regeln zugreifen, während Darstellung und Layout austauschbar bleiben. Automatisierte fachliche Tests prüfen beobachtbare Ergebnisse über die gemeinsame Schnittstelle. Browser-Tests prüfen die Benutzung und die lokale sowie die online veröffentlichte Auslieferung.

_Verbindungssuche und Mehrheitenrechner sind seit dem 24.12.2026 entfallen, siehe [Umfang](../umfang.md). Die Trennung von Fachlogik und Darstellung gilt weiter._
