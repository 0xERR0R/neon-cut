# Neon Cut

Steuere Pip durch das dunkle Gebiet und erreiche wieder die blauen Fliesen. Die kleinere abgetrennte Fläche gehört dir. Eine Kollision mit der goldenen Spur setzt Pip zum Beginn des Schnitts zurück.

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
| D | Debug-Menü mit FPS, Tempo, Raster und Selbstkollision |
| + / − | Tempo in Schritten von 5 Zellen/s ändern (20–80, Startwert 40) |

`node --test` führt die Tests mit Node.js 22 aus. Das Spiel selbst benötigt nur `index.html`, `style.css`, `pip.svg` und `js/` auf einem statischen Webserver.
