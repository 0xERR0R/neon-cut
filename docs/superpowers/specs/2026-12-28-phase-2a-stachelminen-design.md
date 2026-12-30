# Neon Cut – Phase 2a: Stachelminen und Leben

## Spielziel

Pip erobert mindestens 80 % des ursprünglich verdeckten Feldes. Neu ist die Entscheidung vor jedem Schnitt: Welche Seite kann Pip von allen Minen trennen, und wie lange bleibt seine Spur dabei gefährdet? Die Minen bewegen sich vorhersehbar. Auch ein großer Schnitt soll die Bewegung nicht sichtbar unterbrechen.

Ausgangspunkt ist der [MVP](2026-12-28-pip-mvp-design.md) mit dem Levelwechsel aus Commit `c5870d4`. Das Feld bleibt 240 × 120 Zellen groß; eine Fliese umfasst 4 × 4 Zellen. Pip ist eine Fliese groß, die Spur eine Zelle breit. Äußere Gegner, Reparaturen, Punkte und besondere Boni folgen später.

## Level und Bewegung

| Level | Minen | Tempo relativ zu Pip | Zellen/s bei Pips Standardtempo 40 |
| --- | ---: | ---: | ---: |
| 1 | 2 | 60 % | 24 |
| 2 | 3 | 60 % | 24 |
| 3 | 3 | 75 % | 30 |
| 4 | 4 | 75 % | 30 |
| 5 | 4 | 90 % | 36 |
| 6 und höher | 5 | 90 % | 36 |

- Jedes Level beginnt mit einem frischen Feld. Pip und alle Minen warten auf die erste Pfeiltaste. Zufällig platzierte Minen liegen vollständig im unbekannten Gebiet. Als Startwerte gelten mindestens vier Fliesen Abstand zwischen den Mittelpunkten zweier Minen und sechs zu Pip. Nach begrenzten Zufallsversuchen sucht das Spiel systematisch nach freien Positionen.
- Jede Mine startet in einer zufälligen der vier Diagonalrichtungen. Das Tempo bezeichnet die insgesamt zurückgelegte Strecke. Beide Achsen erhalten den Betrag Tempo geteilt durch √2. An einer senkrechten Wand wechselt das horizontale Vorzeichen, an einer waagerechten das vertikale, an einer geschlossenen Ecke beide. Die restliche Bewegung des Zeitschritts wird nach dem Abprallen ausgeführt.
- Minen durchdringen einander. Nur fertige Grenzen lenken sie ab. Die offene Spur löst bei Kontakt einen Treffer aus. Nach einem Schnitt gilt die neue Grenze sofort, auch während des Mosaiks.

## Treffer und Leben

1. Ein neues Spiel startet mit drei Leben. Kleine Pip-Symbole in der Kopfzeile zeigen die verbleibenden Leben an.
2. Der runde Minenkörper und Pips Gehäuse zählen, Stacheln und Antenne nicht. Als erste Testwerte dienen Radien von je 1,4 logischen Zellen. Die offene Spur wird als fortlaufender Linienzug mit halber Strichbreite von 0,5 Zellen geprüft. Pip ist auf aufgedeckten Zellen sicher.
3. Die Simulation prüft auch den Weg zwischen zwei Bildern. Treffer von Mine gegen Pip, Mine gegen Spur und Pips Selbstkollision haben dieselbe Folge. Mehrere gleichzeitige Kontakte kosten insgesamt **ein** Leben. Bei exakt gleichzeitigem Treffer und Schnittabschluss zählt der Treffer; ein bereits geschlossener Schnitt ist sicher.
4. Bei einem Treffer halten alle Figuren an. Die Spur blitzt rot auf, Pip zerfällt in goldene Partikel. Nach 400 ms ist die Spur gelöscht. Eroberte Flächen bleiben erhalten. Bei verbleibenden Leben kehrt Pip zum letzten sicheren Punkt vor dem Schnitt zurück. Die Minen bleiben an ihren Positionen stehen, bis der Spieler eine Pfeiltaste drückt. Eingaben während des Effekts werden nicht vorgemerkt.
5. Bei null Leben erscheint nach dem Effekt „Game Over“ mit erreichtem Level und „R für Neustart“. `R` startet jederzeit bei Level 1 mit drei Leben. Pause und Tabwechsel halten auch Effekte und Übergangszeiten an.

## Flächengewinn und Eliminierung

Nur das vor dem Schnitt zusammenhängende Gebiet wird neu bewertet. Die bestehende Gebietssuche verwendet gemeinsame Kanten. Nach erfolgreichem Abschluss wird die Spur aufgedeckt. Die Zuordnung jeder Mine erfolgt anhand ihres Mittelpunkts zum Schnittzeitpunkt.

| Inhalt einer Restfläche | Ergebnis |
| --- | --- |
| Keine Mine | Vollständig aufdecken, unabhängig von der Größe |
| Mindestens eine Mine, Fläche kleiner als 16 Fliesen | Alle darin enthaltenen Minen explodieren; Fläche aufdecken |
| Mindestens eine Mine, Fläche ab 16 Fliesen | Unbekannt lassen; Minen bleiben darin gefangen |

Eine Fläche von 16 Fliesen entspricht **256 logischen Zellen**. Auch Teilfliesen zählen zellgenau. Es gibt keine Rundung und keinen zusätzlichen Flächenbedarf pro Mine. Bei 255 Zellen werden die Minen eliminiert, bei 256 bleiben sie aktiv. Liegen auf beiden Seiten eines Schnitts Minen in ausreichend großen Gebieten, gewinnt Pip nur die Spur. Bereits isolierte andere Gebiete bleiben unberührt.

Die Logik aktualisiert Flächen und Minen gemeinsam. Die Explosion eliminierter Minen und das 400-ms-Mosaik laufen parallel. Ab 80 % stoppt die Bewegung. Das Spiel vergibt einmalig ein zusätzliches Leben bis maximal fünf, zeigt nach dem Mosaik für 1,5 Sekunden „Level geschafft“ und lädt das nächste Level. Verbleibende Leben werden übernommen.

## Debug-Menü

`D` öffnet das bestehende Menü. Zusätzlich zu FPS, Spielertempo, Raster und Selbstkollision gibt es:

- Minenanzahl und Minentempo als separate Einstellungen, mit Rückkehr zu den Levelwerten. Angepasstes Tempo wird als absolute Geschwindigkeit in Zellen/s eingestellt. Die Anzahl bestimmt die Startbesetzung ab dem nächsten Feld; eliminierte Minen erscheinen nicht automatisch wieder.
- Mindestfläche in Fliesen, standardmäßig 16. Änderungen gelten beim nächsten Schnitt.
- Minen einfrieren, Pip–Mine und Spur–Mine getrennt ein- und ausschalten, unbegrenzte Leben sowie sichtbare Kollisionskreise. Eingefrorene Minen bleiben für Treffer und Gebietsauswahl relevant. Unbegrenzte Leben verhindern den Abzug, der Trefferablauf bleibt bestehen.
- Bei abgeschalteter Spurkollision darf eine Mine die Spur überqueren. Liegt ihr Mittelpunkt beim Abschluss genau auf der Spur, gilt die zuletzt durchquerte angrenzende Restfläche. Eine überlappende Mine wird an die nächste passende Position in ihrer Restfläche zurückgesetzt. Ist keine Bewegung möglich, bleibt sie dort stehen.

Wie im MVP bleiben Debug-Einstellungen beim Neustart erhalten. Veränderte Regeln sind bei geschlossenem Menü erkennbar.

## Technischer Aufbau

- `js/levels.js` liefert Anzahl und Tempo pro Level. `js/enemies.js` erzeugt Minen und berechnet ihre Bewegungsbahnen mit Reflexionen. Die Zufallsquelle ist für reproduzierbare Tests austauschbar.
- `js/collision.js` prüft Wand-, Körper- und Spurkontakte entlang der Bewegung. `js/game.js` koordiniert Spieler und Minen in zeitlicher Reihenfolge: bis zum nächsten Ereignis fortschreiten, Treffer oder Abschluss verarbeiten, verbleibende Zeit nur im neuen Zustand nutzen. Es gibt eine gemeinsame Spieluhr.
- `js/field.js` trennt Gebietssuche und Flächenwahl. Die bisherige Regel „größte Fläche behalten“ wird durch die Tabelle oben ersetzt. Das Ergebnis enthält Zellen zum Aufdecken und die zu entfernenden Minen.
- `js/renderer.js` zeichnet eine rote Stachelmine mit leuchtendem Kern und acht langsam rotierenden Spitzen. Der Durchmesser einschließlich Spitzen entspricht einer Fliese. Ein vorgerendertes Minenbild wird wiederverwendet und gedreht. `js/effects.js` verwaltet zeitlich begrenzte Treffer- und Explosionsbilder. Das inkrementelle Zeichnen der Fliesen bleibt erhalten.
- `index.html`, `style.css`, `js/main.js` und `js/debug.js` zeigen Leben, Meldungen und Einstellungen an. Die statische Auslieferung ohne Build-Schritt bleibt erhalten.

## Abnahme

- Automatisiert: Level 1–7, Startabstände, 45°-Bewegung, Wand und Ecke, durchdringende Minen, schnell überquerte Spur, simultane Treffer, exakter Schnittabschluss, Pause und Neustart während eines Treffers.
- Gebietstests: minenfreie größere Seite, Minen auf beiden Seiten, mehrere Minen in 255 bzw. 256 Zellen, unveränderte Nachbargebiete. Bestehende MVP-Tests für Flächengewinn erhalten kontrollierte Minenpositionen.
- Lebenszyklus: drei Startleben, Rückkehr zum Schnittbeginn, Game Over beim letzten Treffer, Neustart, einmaliger Levelgewinn und Obergrenze von fünf. Debug-Schalter jeweils isoliert prüfen.
- Firefox: Spiel mit zwei und fünf Minen, sichtbare Kollisionskreise, schnelle Richtungswechsel, Tabwechsel und große Schnitte prüfen. Einzelbildzeiten besonders beim Mosaik messen und mit dem MVP vergleichen; Ziel sind flüssige 60 FPS auf demselben Testsystem.
