# Pip – Phase 1: Bewegung und Flächenschnitt

## Ziel

Im Browser lässt sich der kleine Roboter Pip mit kurzen Tastendrücken flüssig steuern. Der Spieler kann in mehreren Schnitten zusammenhängende Flächen aufdecken und während der Mosaikanimation sofort weiterspielen. Phase 1 dient dazu, Steuerung, Tempo und Lesbarkeit auszuprobieren. Gegner, Leben, Punkte, Level und die Veröffentlichung per GitHub Actions folgen später.

## Feld und Bewegung

- Das rechteckige Spielfeld hat ein Seitenverhältnis von 2:1. Auf 240 × 120 logischen Zellen liegen 60 × 30 sichtbare Fliesen zu je 4 × 4 Zellen. Als Startwert ist der aufgedeckte Rand zwei Fliesen breit. Das Innere ist unbekannt.
- Pip steht anfangs oben mittig im Randstreifen, Blick nach unten. Bei nullbasierter Zählung startet er auf Zelle (120, 4). Für Kollisionen zählt seine logische Zelle, nicht die Ausdehnung der Grafik.
- Ein Pfeiltastendruck setzt die Richtung bis zur nächsten gültigen Eingabe oder bis zum äußeren Spielfeldrand. Loslassen ändert nichts. Pip läuft nach einem Schnitt auch auf aufgedecktem Gebiet weiter. Er dreht sich in Bewegungsrichtung. Keine Diagonalen, Beschleunigung oder automatische Kurvenfahrt.
- Beim Start aus dem Stand reagiert Pip sofort. Unterwegs übernimmt er die letzte gültige Eingabe am nächsten Zellmittelpunkt. Eine direkte Umkehr während eines offenen Schnitts wird ignoriert. Auf aufgedecktem Gebiet ist sie erlaubt.
- Standardtempo: 40 Zellen pro Sekunde, entsprechend 6 s pro Feldbreite bzw. 3 s pro Feldhöhe. Ein Zellschritt dauert 25 ms. Die Simulation verarbeitet jede durchlaufene Zelle der Reihe nach, auch bei niedriger Bildrate. Der Renderer interpoliert entlang des aktuellen Wegsegments anhand der verstrichenen Zeit. Er schneidet keine Kurven ab.

## Schnitt und Fortschritt

Jede Zelle ist `HIDDEN`, `REVEALED` oder `TRAIL`. Beim Übergang von `REVEALED` zu `HIDDEN` merkt sich das Spiel die letzte sichere Zelle und das betroffene unbekannte Gebiet. Jede betretene unbekannte Zelle wird Teil der goldenen Spur.

1. Betritt Pip eine eigene Spurzelle, wird die offene Spur wieder unbekannt. Pip kehrt ohne Gleitbewegung zur letzten sicheren Zelle vor dem Schnitt zurück und wartet dort auf eine Eingabe. Früher eroberte Flächen bleiben erhalten.
2. Erreicht Pip eine aufgedeckte Zelle, wird die Spur dauerhaft aufgedeckt. Ein iterativer Flood-Fill ermittelt die Restflächen des betroffenen Gebiets. Nur gemeinsame Kanten verbinden Zellen; diagonale Berührung genügt nicht.
3. Die größte Restfläche bleibt unbekannt, alle kleineren werden aufgedeckt. Bei Gleichstand bleibt die Fläche unbekannt, deren erste Zelle beim zeilenweisen Lesen von oben links zuerst erscheint. Entsteht keine Teilung, zählt nur die Spur. Bereits getrennte andere Gebiete bleiben unberührt.
4. Der Fortschritt zeigt den Anteil dauerhaft aufgedeckter Zellen am ursprünglich unbekannten Inneren, beginnend bei 0,0 %. Rand und offene Spur zählen nicht. Nach dem Schnitt aktualisieren sich Feld und Prozentwert sofort. Bei 100 % bleibt das Feld bis zum Neustart begehbar.

Die Auswahl der aufzudeckenden Restflächen ist von der Gebietssuche getrennt. Ab Phase 2 sollen nur Teilflächen ohne innere Gegner aufgedeckt werden. Das Zellmodell erlaubt auch spätere Rückeroberungen.

## Darstellung

Das Feld nutzt möglichst viel Platz im Fenster, behält beim Skalieren die Proportionen und berücksichtigt die Pixeldichte des Displays. Die Arcade-Oberfläche zeigt oben links einen Neon-Schriftzug, rechts Fortschrittsbalken und Prozentwert, darunter das leuchtend umrahmte Feld und kurze Tastenhinweise.

Auf dunkelblauem Grund mit dezentem Punktraster heben sich blau-türkise Fliesen, leuchtende Grenzlinien und die goldene Spur ab. Pip hat ein weißes Gehäuse, türkise Augen und eine goldene Antenne. Beim Fahren reicht die Spur bis zu seiner interpolierten Position.

Neue Fliesen wachsen in zufälliger Reihenfolge aus ihrer Mitte. Einschließlich der versetzten Starts dauert ein Mosaik insgesamt 400 ms. Die Darstellung beschränkt sich auf die neu gewonnenen Teile jeder Fliese: Ein Schnitt mitten durch eine Fliese bleibt zellgenau sichtbar. Bereits sichtbare Teile bleiben stehen. Weitere Schnitte können während des Effekts beginnen und eigene Animationen auslösen. Effekte ändern keine Spielregeln.

## Bedienung und Debug-Menü

- `P` pausiert Bewegung und Effekte oder setzt sie fort. Ein ausgeblendeter Tab pausiert automatisch. Nach der Rückkehr setzt erst `P` das Spiel fort, ohne verstrichene Hintergrundzeit nachzuholen.
- `R` setzt Feld, Fortschritt, Pip, Eingaben und Effekte auf den Startzustand zurück. Debug-Einstellungen bleiben für die Sitzung erhalten.
- `D` öffnet und schließt ein halbtransparentes Menü. Es zeigt FPS und Tempo, erlaubt Tempoänderungen sowie das Einblenden des logischen Rasters und das Abschalten der Selbstkollision. `+` und `−` ändern das Tempo ebenfalls. Einstellungen wirken bei geschlossenem Menü weiter. Eine sichtbare Markierung kennzeichnet geänderte Spielregeln.
- Ohne Selbstkollision kann Pip die Spur kreuzen. Eine erneut betretene Spurzelle bleibt `TRAIL`. Erst auf `REVEALED` endet der Schnitt. Die Umkehrregel bleibt aktiv.
- Mit den Gegnern folgen separate Schalter für Kontakte mit Pip und mit der Spur, das Einfrieren der Gegner sowie Einstellungen für Gegnertyp und Tempo.

## Technischer Aufbau

Statische `index.html`, `style.css` und native ES-Module unter `js/` mit relativen Pfaden für GitHub Pages. Lokaler Start über einen einfachen HTTP-Server. Keine externen Laufzeitabhängigkeiten und kein Build-Schritt. Canvas 2D zeichnet das Feld, HTML und CSS bilden Anzeigen und Menü.

| Modul | Aufgabe |
| --- | --- |
| `main.js` | Initialisierung, Uhr und `requestAnimationFrame` |
| `config.js` | Rastermaße, Tempo, Farben und Effektdauer |
| `input.js` | Tasten in Spielbefehle übersetzen, Scrollen durch Spieltasten verhindern |
| `game.js` | Befehle verarbeiten, Spielzustand, Schnittablauf, Pause und Neustart koordinieren |
| `player.js` | Richtung, Zellschritte und aktuelle Position berechnen |
| `field.js` | Zellzustände, Spur, Gebietssuche, Flächenauswahl und Fortschritt verwalten |
| `effects.js` | Neu aufgedeckte Zellen nach Fliesen gruppieren und Animationen zeitlich steuern |
| `renderer.js` | Feld, Effekte und Pip aus dem Spielzustand zeichnen |
| `debug.js` | Messwerte anzeigen und Debug-Befehle auslösen |

Spiellogik und Gebietssuche laufen unabhängig von Canvas und DOM. Der Renderer liest den Zustand, ohne ihn zu verändern. Bei Größenänderungen wird nur die Darstellung neu berechnet.

## Abnahme für Phase 1

**Automatisiert unter `tests/`:** Gleich lange Zeitintervalle mit unterschiedlichen Bildraten ergeben dieselbe logische Position. Testfälle prüfen Randstopp, Abbiegen, Umkehrverbot, Selbstkollision mit und ohne Debug-Schalter, Rücksetzen, gerade und gewinkelte Schnitte, Gleichstand, diagonale Berührung, Schnitte ohne Teilung, isolierte Gebiete und korrekte Prozentwerte.

**Im Browser:** Pfeiltaste kurz antippen und loslassen, bei mehreren Geschwindigkeiten abbiegen und auf sichtbare Sprünge prüfen. Während des 400-ms-Mosaiks direkt den nächsten Schnitt beginnen. Einen Schnitt durch eine Teilfliese prüfen. Fenster skalieren, Tab wechseln, pausieren und während eines Schnitts neu starten. Debug-Menü schließen und die weiter aktiven Einstellungen prüfen.
