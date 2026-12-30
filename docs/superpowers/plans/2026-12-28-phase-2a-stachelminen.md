# Neon Cut – Phase 2a: Stachelminen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pip kann Stachelminen trennen, in kleinen Gebieten eliminieren und mit drei Startleben mehrere Level spielen.

**Architecture:** Die bestehende Spieluhr führt Pips Zellbewegung und die kontinuierlichen Flugbahnen der Minen zusammen. Die Gebietssuche entscheidet beim Schnittabschluss anhand der aktuellen Minenpositionen. Die Darstellung liest diesen Zustand und nutzt den vorhandenen Fliesen-Cache.

**Tech Stack:** Native ES-Module, Canvas 2D, HTML/CSS, Node 22 mit `node:test` und `node:assert/strict`, Firefox.

**Spec:** [Freigegebener Entwurf für Phase 2a](../specs/2026-12-28-phase-2a-stachelminen-design.md)

## Global Constraints

- Ausgangspunkt `c5870d4`; statische relative Pfade, keine zusätzlichen Laufzeitabhängigkeiten, kein Build-Schritt. Commits nur auf ausdrücklichen Auftrag.
- 240 × 120 Zellen, 4 × 4 Zellen pro Fliese, Rand 8 Zellen. Für die Simulation sind ganzzahlige Koordinaten Zellmittelpunkte wie bei `position(p)`; Canvas addiert erst beim Zeichnen 0,5. Zeit in ms, Tempo in Zellen/s.
- Pip und Minen haben je 1,4 Zellen Kollisionsradius, die Spur 0,5 Zellen Halbbreite. Ausschließlich Vierer-Nachbarschaft bei der Gebietssuche.
- 80 % des ursprünglichen Innenfelds als Ziel. 400 ms Mosaik, danach 1,5 s Levelmeldung. Trefferanimation 400 ms. Ziel: 60 FPS auf dem bisherigen Testsystem.

## Review Focus

1. Konstante Zufallsquelle: Auch die fünfte Mine muss ohne Endlosschleife einen gültigen Platz finden (1).
2. Geschlossene Ecke und langer Frame: Beide Richtungen wechseln, Restzeit bleibt erhalten (2).
3. Mine auf einer gerade geschlossenen Spur bei deaktivierter Spurkollision: Die letzte Seite entscheidet, keine Mine landet in einer Wand (3).
4. Zwei Minen treffen gleichzeitig beim Schnittabschluss: genau ein verlorenes Leben und kein Flächengewinn (4).
5. Pause, Tabwechsel oder Neustart während einer Explosion: kein heimlicher Zeitfortschritt und kein verspäteter zweiter Treffer (5).

---

**Arbeitsweise:** Vor Beginn `node --test` ausführen (Basis: 13 Tests). Die Testausschnitte verwenden `test`, `assert` und die jeweils genannten Exporte. Pro Aufgabe zuerst den gezielten Test rot sehen, danach die gesamte Suite prüfen. Die Aufgaben 1–3 liefern eigenständig prüfbare Funktionen; Aufgabe 4 verdrahtet sie mit dem Spiel.

### Task 1: Levelwerte und sichere Startpositionen

**Dateien:** Neu `js/levels.js`, `js/enemies.js`, `tests/enemies.test.mjs`; ergänze `js/config.js` um die Kollisionsradien.

**Schnittstellen:** `levelRules(level, playerSpeed=40) → {count,speed}`. `spawnMines(count, player, random=Math.random) → Mine[]` für das frische Feld. `Mine` enthält `x,y` und die Richtungszeichen `sx,sy` (je ±1). Verwendet `createPlayer()` und die Feldmaße aus `config.js`.

- [ ] Levelstaffel und den ungünstigsten Zufallsfall testen:

```js
test('Level 7 behält die Schwierigkeit von Level 6', () => {
  assert.deepEqual([1,2,3,4,5,6,7].map(n => {
    const {count,speed} = levelRules(n); return [count,speed]
  }), [[2,24],[3,24],[3,30],[4,30],[4,36],[5,36],[5,36]])
  assert.equal(levelRules(1,60).speed,36)
})
test('Wiederholte Zufallswerte verhindern keinen sicheren Start', () => {
  const mines = spawnMines(5,createPlayer(),()=>0)
  assert.equal(mines.length,5)
  for (const [i,m] of mines.entries()) {
    assert.ok(m.x>=9.5 && m.x<=229.5 && m.y>=9.5 && m.y<=109.5)
    assert.ok(Math.hypot(m.x-120,m.y-4)>=24)
    for (const n of mines.slice(0,i)) assert.ok(Math.hypot(m.x-n.x,m.y-n.y)>=16)
  }
})
```

- [ ] `node --test tests/enemies.test.mjs` → fehlende Module.
- [ ] Levelwerte als Tabelle mit Obergrenze Level 6 umsetzen. Tempo ist die Länge des Geschwindigkeitsvektors. Für jede Mine höchstens 64 Zufallsversuche, danach systematische Suche auf einem 16-Zellen-Gitter. Für die Platzierung den sichtbaren Radius von zwei Zellen verwenden.
- [ ] `node --test` → alle Tests grün.

### Task 2: Reflexion und kontinuierliche Treffererkennung

**Dateien:** Neu `js/collision.js`, `tests/collision.test.mjs`; erweitere `js/enemies.js`, `tests/enemies.test.mjs`.

**Schnittstellen:** `flight(field,mine,speed,ms) → {end,segments}` ohne Mutation. Ein Segment enthält `from,to` als `[x,y]` und Zeitgrenzen `t0,t1` relativ zum Aufruf. `circleHit(a0,a1,b0,b1,radius)` und `trailHit(a0,a1,from,to,radius)` liefern den frühesten Anteil in `[0,1]` oder `Infinity`. Die zweite Funktion prüft den Abstand zu einer festen Strecke einschließlich ihrer Endpunkte.

- [ ] Tests für Überspringen, Reflexion und offene Spuren anlegen:

```js
test('Kontakt zwischen zwei Bildern', () => {
  assert.ok(Math.abs(circleHit([0,0],[10,0],[5,0],[5,0],2.8)-.22)<1e-8)
  assert.ok(Math.abs(trailHit([0,0],[10,0],[5,-2],[5,2],1.9)-.31)<1e-8)
  assert.equal(trailHit([0,4],[10,4],[5,-2],[5,2],1.9),Infinity)
})
test('Geschlossene Ecke reflektiert beide Achsen mit Restzeit', () => {
  const f=createField(), m={x:10,y:10,sx:-1,sy:-1}
  const {end}=flight(f,m,10*Math.SQRT2,300)
  assert.deepEqual([end.sx,end.sy],[1,1])
  assert.ok(Math.abs(end.x-10.8)<1e-6 && Math.abs(end.y-10.8)<1e-6)
  f.cells[11*240+11]=TRAIL
  const pass=flight(f,{...m,sx:1,sy:1},10*Math.SQRT2,200).end
  assert.ok(Math.abs(pass.x-12)<1e-6 && Math.abs(pass.y-12)<1e-6)
})
```

- [ ] `node --test tests/collision.test.mjs tests/enemies.test.mjs` → fehlende Geometriefunktionen.
- [ ] In `collision.js` relative Kreisbewegung und Kontakt mit der um den Radius erweiterten Strecke berechnen. Anfangsüberlappung zählt bei Anteil 0. Für die wachsende Spur nur bereits gezeichnete Abschnitte heranziehen; den bewegten Endpunkt gesondert prüfen.
- [ ] In `enemies.js` beide Achsen mit `speed / Math.SQRT2` bewegen. Pro Segment nur überstrichene `REVEALED`-Zellen prüfen. Bis zum ersten Wandkontakt vorlaufen, betroffene Achsen umkehren und Restzeit abarbeiten. Bei Geschwindigkeit null ein stationäres Segment liefern. Bei blockierten Gegenrichtungen ohne Zeitfortschritt sicher anhalten. Minen beeinflussen sich nicht.
- [ ] `node --test` → grün; zusätzlich je einen waagerechten und senkrechten Abpraller prüfen: bei Start `(10,10)`, 200 ms und obigem Tempo ergeben `(-1,+1)` bzw. `(+1,-1)` die Endpunkte `(9.8,12)` bzw. `(12,9.8)` innerhalb `1e-6`.

### Task 3: Flächen nach Minenbesetzung bewerten

**Dateien:** `js/field.js`, `js/enemies.js`, `tests/field.test.mjs`.

**Schnittstellen:** Bestehendes `groups` behalten. Neu `resolveParts(parts,occupants,minTiles=16) → {ids,eliminated}`. `parts` enthält nur betroffene Zellgruppen; `occupants` ist eine gleich geordnete Liste von Arrays mit Minenreferenzen. `assignMines(parts,mines,trail) → Mine[][]` verwendet gerundete Mittelpunkte und die jeweils letzte betretene unbekannte Zelle außerhalb der Spur.

- [ ] Die alte Größenregel bis zur Integration in Aufgabe 4 isoliert lassen. Neue Auswahl mit diesen Fällen testen:

```js
test('255 Zellen eliminieren alle Insassen, 256 schützen auch eine einzelne Mine',()=>{
  const a=Array.from({length:255},(_,i)=>i), b=Array.from({length:256},(_,i)=>300+i)
  const m={}, n={}, p={}
  assert.deepEqual(resolveParts([a,b],[[m,n],[p]]),{ids:a,eliminated:[m,n]})
  assert.deepEqual(resolveParts([a,b],[[m],[]],1),{ids:b,eliminated:[]})
  assert.deepEqual(resolveParts([a,b],[[m],[n]],1),{ids:[],eliminated:[]})
})
test('Die zuletzt besuchte Seite entscheidet auf der Spur',()=>{
  const m={x:120,y:20,lastHidden:4919}
  assert.deepEqual(assignMines([[4919],[4921]],[m],[4920]),[[m],[]])
})
```

- [ ] `node --test tests/field.test.mjs` → fehlende Exporte.
- [ ] In `field.js` mit `part.length < minTiles*TILE*TILE` vergleichen. In `enemies.js` Zellen auf Gruppen abbilden, fremde Gebiete ignorieren. Bei Spurlage die letzte angrenzende Seite wählen; bei fehlender Historie die nächstgelegene betroffene Gruppe, bei Gleichstand kleinsten Zellindex. Überlappende Überlebende in ihrer Gruppe an die nächste freie Position versetzen; bei zu engem Gebiet ruhen lassen.
- [ ] `node --test` → grün. Ergänzend eine fremde Mine bei `(200,60)` und obige zwei Gruppen prüfen: beide Insassenlisten bleiben leer.

### Task 4: Spieluhr, Schnittabschluss und Treffer zusammenführen

**Dateien:** `js/game.js`, `js/player.js`, `js/field.js`, `tests/game.test.mjs`, `tests/field.test.mjs`.

**Schnittstellen:** `createGame(random=Math.random)` erhält `mines`, `lives`, `hitAt:null|number`, `gameOver:boolean`, `bursts:[]` und die Debugwerte aus Aufgabe 6. `command`, `sync`, `tick` behalten ihre Aufrufsignaturen. `position` und `advance` bleiben die Quelle für Pips Weg.

- [ ] Bestehende Schnitttests mit einer eingefrorenen Mine links bei `(20,40)` wiederholbar machen. `finishLevel` erhält die Mine vor jedem Durchlauf neu. Bei Selbstkontakt zunächst den Treffer prüfen, den Rückkehrtest in Aufgabe 5 nach 400 ms ergänzen. Die alte `claim`-Prüfung durch Aufgabe 3 ersetzen. Folgende Integrationstests ergänzen:

```js
test('Doppelkontakt im Abschlussmoment verhindert den Schnitt',()=>{
  const g=createGame(); g.mines=[]
  move(g,'down',2675) // (120,111), noch 25 ms bis zur sicheren Zelle
  // Beide erreichen die offene Spur bei x=120 nach 0,5 Zellen pro Achse.
  g.settings.mineSpeed=20*Math.SQRT2
  g.mines=[40,60].map(y=>({x:117.6,y,sx:1,sy:1}))
  tick(g,25)
  assert.equal(g.lives,2); assert.equal(progress(g.field),0)
})
test('Start wartet und beide Seiten bleiben bei Besetzung verdeckt',()=>{
  const g=createGame(), initial=structuredClone(g.mines)
  tick(g,1000); assert.deepEqual(g.mines,initial)
  g.settings.frozen=true
  g.mines=[30,190].map(x=>({x,y:45,sx:1,sy:1}))
  move(g,'down',2700); assert.equal(g.captures[0].ids.length,104)
})
```

- [ ] `node --test tests/game.test.mjs` → fehlender Minenzustand bzw. falscher Trefferablauf.
- [ ] Bis zur jeweils nächsten Zellmitte oder zum Ende des Zeitfensters planen. Minenbahnen aus Aufgabe 2 und Pip im selben Zeitintervall prüfen. Nur bis zum frühesten Ereignis fortschreiben. Bei zeitgleichem Kontakt vor dem Schließen des Schnitts den Treffer verarbeiten. Minen bewegen sich auch bei Randstopp weiter. Während Wartezustand, Treffer und Levelmeldung bleiben sie stehen.
- [ ] Beim ersten Treffer die Bewegung stoppen, `hitAt` auf den Ereigniszeitpunkt setzen und genau ein Leben abziehen. Weitere Kontakte bis zum Ende der Trefferphase unterdrücken. Bei erfolgreichem Abschluss `assignMines` und `resolveParts` aufrufen. `claim` entfernen. Spur und eroberte Zellen als eine Aufnahme an den bestehenden Cache übergeben. Eliminierte Minen sofort entfernen und je eine Explosion mit Koordinaten und Spielzeit vormerken. Niemals pro Bild nachbesetzen.
- [ ] Vergleich mit einem langen Frame und 25-ms-Schritten: identische Flugbahn bis auf `1e-6`, gleicher Trefferzeitpunkt, dieselbe Anzahl Leben. `node --test` → grün.

### Task 5: Leben, Effekte und Spielende

**Dateien:** `js/game.js`, `js/effects.js`, `js/renderer.js`, `js/main.js`, `index.html`, `style.css`, `tests/game.test.mjs`.

**Schnittstellen:** `hitAt` startet den Treffer, `bursts` enthält `{x,y,at,kind:'pip'|'mine'}`. `render(canvas,game)` liest den Zustand. `updateMessage()` priorisiert Game Over, Pause, Treffer, Levelmeldung und Startbereitschaft.

- [ ] Einen Spielverlauf mit dieser reproduzierbaren Kollision testen:

```js
test('Pause, Lebensverlust, Game Over und Neustart',()=>{
  const g=createGame(); g.settings.frozen=true
  g.mines=[{x:120,y:20,sx:1,sy:1}]
  for(const left of [2,1,0]) {
    move(g,'down',350); assert.equal(g.lives,left)
    command(g,'hide'); tick(g,2000); assert.notEqual(g.hitAt,null)
    command(g,'pause'); command(g,'left'); tick(g,400)
    assert.equal(g.gameOver,left===0)
    if(left) assert.deepEqual(position(g.player),[120,7])
  }
  command(g,'restart'); assert.equal(g.lives,3); assert.equal(g.gameOver,false)
  move(g,'down',50); assert.equal(g.player.y,6)
})
```

- [ ] Im vorhandenen Leveltest nach drei Abschlüssen nacheinander `4,5,5` Leben erwarten. Separat während `hitAt !== null` neu starten, 500 ms warten, drei Leben und leere Spur erwarten. `node --test tests/game.test.mjs` → fehlende Zustandsübergänge.
- [ ] Den Trefferstart aus Aufgabe 4 mit einer 400-ms-Wartephase verbinden. Richtungen bis zum Ablauf ignorieren. Rot markierte Spur erst dann löschen, Pip zum sicheren Punkt bringen und Eingabe abwarten. Bei null Leben nur Neustart erlauben. Einstellungen und Zufallsquelle beim Neustart erhalten. Beim Levelabschluss einmalig bis maximal fünf Leben erhöhen; zum neuen Feld mit aktuellem Bestand wechseln.
- [ ] Rote Mine mit acht Spitzen einmal pro Darstellungsgröße in ein Sprite zeichnen, per Spielzeit rotieren. Partikel für Treffer und Minen aus dem Alter des Effekts ableiten. Im Kopfbereich bis zu fünf kleine `pip.svg` mit zugänglicher Lebenszahl zeigen. `Game Over`, erreichtes Level und `R für Neustart` anzeigen.
- [ ] `node --test` → grün. Firefox: vor dem Start zwei ruhende Minen und drei Leben, nach Treffer roter Blitz und goldene Partikel, bei Neustart keine alten Effekte.

### Task 6: Debug-Menü und Browserabnahme

**Dateien:** `js/debug.js`, `js/game.js`, `js/input.js`, `js/main.js`, `js/renderer.js`, `index.html`, `style.css`, `README.md`, `tests/game.test.mjs`.

**Schnittstellen:** `settings` zusätzlich zu den bisherigen Feldern: `mineCount:null`, `mineSpeed:null`, `minTiles:16`, `frozen:false`, `playerCollision:true`, `trailCollision:true`, `infiniteLives:false`, `showHitboxes:false`. `null` verwendet die Leveltabelle. `bindDebug` synchronisiert die UI mit demselben Einstellungsobjekt.

- [ ] Getrennte Trefferkanäle und Neustart prüfen:

```js
test('Die Spur bleibt gefährlich, auch wenn Pip selbst geschützt ist',()=>{
  const g=createGame(); Object.assign(g.settings,{frozen:true,playerCollision:false,infiniteLives:true})
  g.mines=[{x:120,y:20,sx:1,sy:1}]
  move(g,'down',500); assert.notEqual(g.hitAt,null); assert.equal(g.lives,3)
  Object.assign(g.settings,{mineCount:4,trailCollision:false})
  command(g,'restart'); assert.equal(g.mines.length,4)
  g.mines=[{x:120,y:20,sx:1,sy:1}]
  move(g,'down',500); assert.equal(g.hitAt,null); assert.equal(g.player.y,24)
})
```

- [ ] `node --test tests/game.test.mjs` → nicht angewandte Debugwerte. Anschließend die Schalter bei den jeweiligen Kontaktprüfungen, beim Lebensabzug und beim Laden des Felds auswerten. Absolutes Minentempo hat Vorrang vor dem Leveltempo.
- [ ] Menü: Anzahl 1–10 ab nächstem Feld, Tempo 1–80 Zellen/s, beide mit „Levelwert“, Mindestfläche 0–64 Fliesen. Kontrollkästchen für Einfrieren, beide Trefferarten, unbegrenzte Leben und Kollisionskreise. Bei Änderungen zuerst die Spieluhr synchronisieren. Aktive Regeländerungen auch bei geschlossenem Menü anzeigen. Tastaturfokus der Steuerelemente respektieren.
- [ ] `node --test` und `git diff --check` → keine Fehler. Über `python3 -m http.server 8000 --bind 127.0.0.1` oder den bereits laufenden Server mit Firefox prüfen. Minen kreuzen einander ohne Ablenkung, Einfrieren stoppt nur die Minen, Kreise folgen den Körpern, Schalter wirken unabhängig. Levelwechsel, Game Over und Tabwechsel mit offenem Schnitt durchspielen.
- [ ] Bei 1536 px Canvasbreite mit zwei und fünf Minen vier große Schnitte messen: getrennt Schnittbeginn, laufendes Mosaik und Ende. Gegen MVP-Werte (bis 12 ms beim Abschluss, 4 ms am Ende) und 16,7 ms Bildbudget vergleichen. Auffällige Spitzen vor Abnahme untersuchen.
- [ ] In `README.md` die alte kleinere-Fläche-Regel ersetzen und Minen, Leben, 80-%-Ziel sowie die Debug-Einstellungen dokumentieren.
