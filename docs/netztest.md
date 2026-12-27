# Freie Navigation mit 4.410 Institutionen

Am 21.12.2026 lief der [Playwright-Test](../tests/large-network.spec.ts) in Google Chrome 159.0.8154.112 ohne sichtbares Browserfenster bei 1280 × 720 Pixeln. Der Testrechner war ein Mac mit Intel Core i5-7267U, 3,10 GHz, 16 GB RAM und macOS 13.7.8.

Nach der [Installation](../README.md#erzeugen-und-testen) lässt sich der Versuch mit lokal installiertem Chrome wiederholen.

```sh
CHROME_CHANNEL=chrome pnpm test:browser tests/large-network.spec.ts --project Desktop
```

Der [Generator](../tests/large-network.tsx) erzeugt deterministisch 441 getrennte Teilnetze mit jeweils acht Trägern und zwei Banken. Alle acht Träger halten je 12,5 % an der ersten Bank. Zwei davon halten zusätzlich je 50 % an der zweiten Bank. Das ergibt 4.410 gerichtete Kapitalbeteiligungen. Der Test bündelt die Netzwerkansicht mit diesen Daten nur im Arbeitsspeicher. Der veröffentlichte Datenstand bleibt unverändert.

Der Test verschiebt den Überblick in zehn Schritten, zoomt am Mauszeiger in eine Verdichtung und folgt im Teilnetz 000 der Folge Bank 0 → Träger 1 → Bank 9 → Träger 2 → Bank 0. Die Pfeile der Kapitalbeteiligungen zeigen dabei stets zu den Banken. Der Test prüft die beiden ausgehenden Beziehungen von Träger 1, die eindeutige Auswahl und die Rückkehr zur Gesamtansicht. Bilder von Übersicht, Zoom und gemeinsamer Beteiligung liegen nach dem Lauf unter `test-results/`.

| Eingabe                                               | Messwerte eines lokalen Durchlaufs |
| ----------------------------------------------------- | ---------------------------------- |
| Verschieben, zehn Schritte                            | 17–22 ms pro Schritt               |
| Mausrad, großer Zoomschritt bis zu einzelnen Symbolen | 71 ms                              |
| Fünf Klicks auf Institutionen                         | 20, 23, 23, 25 und 21 ms           |

Gemessen wurde vom Eingang des Browserereignisses bis zum zweiten Aufruf von `requestAnimationFrame`. Das ist ein Näherungswert für die erste sichtbare Reaktion. Die gewollte Bewegung zum neuen Fokus dauert bei normaler Bewegungseinstellung 350 ms. Der Übergang von der verdichteten Ansicht zu den einzelnen Symbolen benötigte merklich mehr Zeit als das Verschieben. Bei den Fokuswechseln trat keine vergleichbare Pause auf. Die Werte hängen vom Gerät und seiner Auslastung ab. Der Versuch mit vielen kleinen Teilnetzen lässt keine Aussage über ein einzelnes dicht verflochtenes Netz dieser Größe zu.

Bei einem weiteren Lauf im Rahmen von `pnpm test` mit einem parallelen Browserprojekt stiegen die Spitzen beim Verschieben auf 121 ms und beim Fokuswechsel auf 115 ms. Unter Last können also einzelne Bewegungen stocken.

## Anordnung nach Verbindungen

Seit dem 23.12.2026 ordnet sich das Netz nach seinen Verbindungen (#57). Der Versuch oben lief mit den früheren Ringen. Die Anordnung wird beim Start und nach jeder Filteränderung neu berechnet. Gemessen in Chromium in einer Cloud-Sitzung, drei Läufe je Größe, mit zusammenhängenden synthetischen Netzen:

| Institutionen | Rechenzeit | bei vierfach gedrosseltem Prozessor |
| ------------- | ---------- | ----------------------------------- |
| 64            | 7–20 ms    | 32–67 ms                            |
| 140           | 25–42 ms   | 137–164 ms                          |
| 1.000         | 0,4–0,9 s  | 2,7–4,1 s                           |

Die 4.410 Institutionen des Versuchs brauchen in Node rund 0,6 s, weil sich ab 1.500 verbundenen Institutionen nur noch nahe abstoßen. Unter 1.500 vergleicht jede Runde alle Paare. Bei 1.000 Institutionen ist der Start auf einem schwachen Gerät damit spürbar verzögert.

## Himmel und Umgebung

Seit dem 27.12.2026 gilt die neue Karte (#102), die Abschnitte oben beschreiben frühere Stände. Der Himmel wird beim Start und beim Wechsel zwischen Hoch- und Querformat berechnet, die Umgebung bei jeder Auswahl und Filteränderung. Gemessen in Node in einer Cloud-Sitzung, der größere Bestand aus Kopien des erfassten:

| Institutionen | Himmel | Umgebung einer Auswahl |
| ------------- | ------ | ---------------------- |
| 563           | 143 ms | 50 ms                  |
| 1.300         | 581 ms | 216 ms                 |

`tests/surroundings.test.ts` hält Obergrenzen dafür fest.
