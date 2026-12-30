# Neon Cut

**[Im Browser spielen](https://0xerr0r.github.io/neon-cut/)**

Steuere Pip durch das dunkle Gebiet und erreiche wieder die blauen Fliesen. Jeder abgetrennte Bereich ohne Stachelmine gehört dir. Sind auf beiden Seiten Minen, gewinnst du nur die Spur. Schließt du Minen auf weniger als 16 Fliesen ein, explodieren sie und du gewinnst auch ihre Fläche.

Du beginnst mit drei Leben. Berührt eine Mine Pip oder seine offene Spur, verlierst du ein Leben. Das gilt auch, wenn Pip seine Spur kreuzt. Nach der Explosion wartet Pip am Anfang des Schnitts auf eine Pfeiltaste. Bei null Leben endet das Spiel. Jedes geschaffte Level bringt ein Leben, bis zu fünf insgesamt.

Sobald du mindestens 80 % des inneren Felds aufgedeckt hast, ist das Level geschafft. Das nächste Level lädt automatisch mit einem frischen Feld. Pip wartet oben auf deinen ersten Tastendruck.

Im Projektverzeichnis ausführen und [lokal spielen](http://127.0.0.1:8000/):

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Ein kurzer Druck auf eine Pfeiltaste reicht. Pip fährt bis zum Außenrand. Auf der offenen Spur ist direktes Umkehren gesperrt.

| Taste | Funktion |
| --- | --- |
| P | Pause oder fortsetzen, auch nach Tabwechsel |
| R | Neustart ab Level 1 mit aktuellen Einstellungen |
| D | Debug-Menü mit FPS, Tempo, Minen, Kollisionsregeln und Hilfsanzeigen |
| + / − | Tempo in Schritten von 5 Zellen/s ändern (20–80, Startwert 40) |

Die Minen starten mit 60 % von Pips Tempo. Anzahl und Geschwindigkeit steigen bis Level 6 auf fünf Minen und 90 %. Im Debug-Menü schaltet die linke Position der beiden Minenregler zurück auf die Levelwerte. Eine neue Anzahl gilt ab dem nächsten Feld, die Mindestfläche ab dem nächsten Schnitt. Eingefrorene Minen bleiben gefährlich. Unendlich viele Leben verhindern nur den Lebensabzug. Die grünen Kreise zeigen die tatsächlichen Trefferradien.

`node --test` führt die Tests mit Node.js 22 aus. Das Spiel selbst benötigt nur `index.html`, `style.css`, `pip.svg` und `js/` auf einem statischen Webserver.

## Veröffentlichung

[GitHub Actions](https://github.com/0xERR0R/neon-cut/actions/workflows/pages.yml) führt bei Pull Requests und Pushes auf `master` alle Tests aus. Nach einem erfolgreichen Build auf `master` veröffentlicht GitHub Pages die Spieldateien automatisch. Bei einem fehlgeschlagenen Test bleibt die bisherige Version online.
