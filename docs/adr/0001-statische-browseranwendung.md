# Statische Browseranwendung lokal und auf GitHub Pages

Der Beteiligungsatlas wird als selbstständig im Browser lauffähige HTML-Datei mit den für seine Funktionen benötigten Daten und Ressourcen erzeugt. Dieselbe Anwendung soll zusätzlich auf GitHub Pages verfügbar sein, damit ihr aktueller Stand per Link gezeigt und geteilt werden kann. Beide Auslieferungsformen gehen aus demselben Quellcode und Datenstand hervor. Alle Anwendungsfunktionen einschließlich Suche, Berechnungen und Exporten laufen clientseitig. Externe Quellen bleiben über ihre Fundstellen verlinkt. Eine lokal archivierte Fassung bleibt ohne Internetverbindung nutzbar.

Bereits der erste abgenommene NORD/LB-Durchlauf wird veröffentlicht. GitHub Actions prüft und erzeugt die Anwendung aus `main` und veröffentlicht sie bei erfolgreichen Tests auf GitHub Pages. In der Anwendung sind Datenstand und Abdeckungsstatus erkennbar.
