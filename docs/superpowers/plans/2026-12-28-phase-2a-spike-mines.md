# Neon Cut – Phase 2a: Spike Mines Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pip can separate spike mines, eliminate them in small pockets and play multiple levels starting with three lives.

**Architecture:** The existing game clock coordinates Pip's cell movement with the mines' continuous paths. Region selection uses mine positions at the instant a cut closes. The renderer reads this state and reuses the existing tile cache.

**Tech Stack:** Native ES modules, Canvas 2D, HTML/CSS, Node 22 with `node:test` and `node:assert/strict`, Firefox.

**Spec:** [Approved phase 2a design](../specs/2026-12-28-phase-2a-spike-mines-design.md)

## Global Constraints

- Start from `c5870d4`. Use relative paths for static hosting, no new runtime dependencies and no build step. Commit only when explicitly requested.
- 240 × 120 cells, 4 × 4 cells per tile, 8-cell border. Integer simulation coordinates refer to cell centers, as in `position(p)`. Add 0.5 only when drawing on Canvas. Measure time in ms and speed in cells/s.
- Pip and mines each have a collision radius of 1.4 cells. The trail has a half-width of 0.5 cells. Use only edge neighbors for region searches.
- Target 80% of the original interior. The 400 ms mosaic precedes a 1.5-second level message. Hit effects last 400 ms. Target 60 FPS on the existing test system.

## Review Focus

1. A constant random source must still yield a safe fifth spawn without an infinite loop (1).
2. In a long frame, an inside corner reverses both axes without losing time (2).
3. If trail collision is off and a mine lies on a closing trail, use its last side and keep it out of walls (3).
4. Two simultaneous hits at closure cost exactly one life and award no territory (4).
5. Pausing, switching tabs or restarting during an explosion must not advance hidden time or cause a delayed second hit (5).

---

**Workflow:** Run `node --test` before starting (baseline: 13 tests). The snippets use `test`, `assert` and the named exports. For each task, observe the targeted test fail first, then verify the entire suite. Tasks 1–3 deliver independently testable functions. Task 4 connects them to the game.

### Task 1: Level settings and safe spawns

**Files:** Create `js/levels.js`, `js/enemies.js` and `tests/enemies.test.mjs`. Add collision radii to `js/config.js`.

**Interfaces:** `levelRules(level, playerSpeed=40) → {count,speed}`. `spawnMines(count, player, random=Math.random) → Mine[]` for a fresh field. `Mine` contains `x,y` and direction signs `sx,sy` (each ±1). Use `createPlayer()` and field dimensions from `config.js`.

- [ ] Test progression and the worst-case random source:

```js
test('Level 7 keeps the difficulty of level 6', () => {
  assert.deepEqual([1,2,3,4,5,6,7].map(n => {
    const {count,speed} = levelRules(n); return [count,speed]
  }), [[2,24],[3,24],[3,30],[4,30],[4,36],[5,36],[5,36]])
  assert.equal(levelRules(1,60).speed,36)
})
test('Repeated random values still allow a safe start', () => {
  const mines = spawnMines(5,createPlayer(),()=>0)
  assert.equal(mines.length,5)
  for (const [i,m] of mines.entries()) {
    assert.ok(m.x>=9.5 && m.x<=229.5 && m.y>=9.5 && m.y<=109.5)
    assert.ok(Math.hypot(m.x-120,m.y-4)>=24)
    for (const n of mines.slice(0,i)) assert.ok(Math.hypot(m.x-n.x,m.y-n.y)>=16)
  }
})
```

- [ ] Run `node --test tests/enemies.test.mjs` and confirm the modules are missing.
- [ ] Use a table capped at level 6. Speed is the magnitude of the velocity vector. Try at most 64 random placements per mine, then search a 16-cell grid systematically. Use the visible radius of two cells for placement.
- [ ] Run `node --test` and verify all tests pass.

### Task 2: Reflection and continuous collision detection

**Files:** Create `js/collision.js` and `tests/collision.test.mjs`. Extend `js/enemies.js` and `tests/enemies.test.mjs`.

**Interfaces:** `flight(field,mine,speed,ms) → {end,segments}` without mutation. A segment contains `from,to` as `[x,y]` and times `t0,t1` relative to the call. `circleHit(a0,a1,b0,b1,radius)` and `trailHit(a0,a1,from,to,radius)` return the earliest fraction in `[0,1]` or `Infinity`. The latter checks distance to a fixed segment including its endpoints.

- [ ] Test motion between frames, reflections and open trails:

```js
test('Contact between frames', () => {
  assert.ok(Math.abs(circleHit([0,0],[10,0],[5,0],[5,0],2.8)-.22)<1e-8)
  assert.ok(Math.abs(trailHit([0,0],[10,0],[5,-2],[5,2],1.9)-.31)<1e-8)
  assert.equal(trailHit([0,4],[10,4],[5,-2],[5,2],1.9),Infinity)
})
test('An inside corner reflects both axes and preserves the remaining time', () => {
  const f=createField(), m={x:10,y:10,sx:-1,sy:-1}
  const {end}=flight(f,m,10*Math.SQRT2,300)
  assert.deepEqual([end.sx,end.sy],[1,1])
  assert.ok(Math.abs(end.x-10.8)<1e-6 && Math.abs(end.y-10.8)<1e-6)
  f.cells[11*240+11]=TRAIL
  const pass=flight(f,{...m,sx:1,sy:1},10*Math.SQRT2,200).end
  assert.ok(Math.abs(pass.x-12)<1e-6 && Math.abs(pass.y-12)<1e-6)
})
```

- [ ] Run `node --test tests/collision.test.mjs tests/enemies.test.mjs` and confirm the geometry functions are missing.
- [ ] In `collision.js`, calculate relative circle motion and contact with a segment expanded by the radius. Initial overlap counts at fraction 0. For a growing trail, consider only the portion already drawn and check the moving endpoint separately.
- [ ] In `enemies.js`, move each axis by `speed / Math.SQRT2` per second. Check only `REVEALED` cells swept by each segment. Advance to the first wall contact, reverse the affected axes and process the remaining time. Return a stationary segment at zero speed. Stop safely if opposite directions are blocked without time advancing. Mines do not affect one another.
- [ ] Run `node --test`. Also test horizontal and vertical bounces: starting at `(10,10)` for 200 ms at the speed above, directions `(-1,+1)` and `(+1,-1)` should end at `(9.8,12)` and `(12,9.8)` respectively, within `1e-6`.

### Task 3: Evaluate regions by mine occupancy

**Files:** `js/field.js`, `js/enemies.js`, `tests/field.test.mjs`.

**Interfaces:** Keep `groups`. Add `resolveParts(parts,occupants,minTiles=16) → {ids,eliminated}`. `parts` contains only affected cell groups. `occupants` lists arrays of mine references in the same order. `assignMines(parts,mines,trail) → Mine[][]` uses rounded centers and the last hidden cell visited outside the trail.

- [ ] Keep the existing size rule isolated until task 4. Test the new selection logic:

```js
test('255 cells eliminate all occupants; 256 protect even one mine',()=>{
  const a=Array.from({length:255},(_,i)=>i), b=Array.from({length:256},(_,i)=>300+i)
  const m={}, n={}, p={}
  assert.deepEqual(resolveParts([a,b],[[m,n],[p]]),{ids:a,eliminated:[m,n]})
  assert.deepEqual(resolveParts([a,b],[[m],[]],1),{ids:b,eliminated:[]})
  assert.deepEqual(resolveParts([a,b],[[m],[n]],1),{ids:[],eliminated:[]})
})
test('A mine on the trail belongs to the last side visited',()=>{
  const m={x:120,y:20,lastHidden:4919}
  assert.deepEqual(assignMines([[4919],[4921]],[m],[4920]),[[m],[]])
})
```

- [ ] Run `node --test tests/field.test.mjs` and confirm the exports are missing.
- [ ] In `field.js`, compare `part.length < minTiles*TILE*TILE`. In `enemies.js`, map cells to groups and ignore unrelated regions. For mines on the trail, choose the last adjacent side. Without history, choose the nearest affected group, breaking ties by lowest cell index. Move overlapping survivors to the nearest free position in their group. Keep them stationary if the region is too narrow.
- [ ] Run `node --test`. Also check a mine at `(200,60)` against the two groups above: both occupant lists should stay empty.

### Task 4: Integrate the game clock, cut closure and hits

**Files:** `js/game.js`, `js/player.js`, `js/field.js`, `tests/game.test.mjs`, `tests/field.test.mjs`.

**Interfaces:** `createGame(random=Math.random)` gains `mines`, `lives`, `hitAt:null|number`, `gameOver:boolean`, `bursts:[]` and the debug values from task 6. Keep the signatures of `command`, `sync` and `tick`. Use `position` and `advance` for Pip's path.

- [ ] Make existing cut tests repeatable with a frozen mine on the left at `(20,40)`. Reset this mine before each `finishLevel` run. For self-contact, first check the hit; add the return after 400 ms in task 5. Replace the old `claim` checks with task 3. Add these integration tests:

```js
test('Simultaneous hits at closure prevent capture',()=>{
  const g=createGame()
  g.mines=[]
  move(g,'down',2675) // (120,111), 25 ms from safety
  // Both mines reach the open trail at x=120 after moving 0.5 cells per axis.
  g.settings.mineSpeed=20*Math.SQRT2
  g.mines=[40,60].map(y=>({x:117.6,y,sx:1,sy:1}))
  tick(g,25)
  assert.equal(g.lives,2); assert.equal(progress(g.field),0)
})
test('Mines wait for input and keep both occupied sides hidden',()=>{
  const g=createGame(), initial=structuredClone(g.mines)
  tick(g,1000); assert.deepEqual(g.mines,initial)
  g.settings.frozen=true
  g.mines=[30,190].map(x=>({x,y:45,sx:1,sy:1}))
  move(g,'down',2700); assert.equal(g.captures[0].ids.length,104)
})
```

- [ ] Run `node --test tests/game.test.mjs` and confirm missing mine state or incorrect hit behavior.
- [ ] Plan up to the next cell center or the end of the time window. Check mine paths from task 2 and Pip over the same interval. Advance only to the earliest event. Process simultaneous contacts before closing the cut. Mines continue moving when Pip stops at the border, but stop while waiting for input, during hits and during the level message.
- [ ] On first contact, stop movement, set `hitAt` to the event time and deduct one life. Suppress further contacts until the hit phase ends. On successful closure, call `assignMines` and `resolveParts` and remove `claim`. Pass the trail and captured cells to the existing cache as one capture. Remove eliminated mines immediately, recording one explosion per mine with its coordinates and game time. Never replenish the mine count each frame.
- [ ] Compare one long frame with 25 ms steps. Expect identical paths within `1e-6`, the same hit time and the same remaining lives. Run `node --test`.

### Task 5: Lives, effects and game over

**Files:** `js/game.js`, `js/effects.js`, `js/renderer.js`, `js/main.js`, `index.html`, `style.css`, `tests/game.test.mjs`.

**Interfaces:** `hitAt` starts the hit sequence. `bursts` contains `{x,y,at,kind:'pip'|'mine'}`. `render(canvas,game)` reads state. `updateMessage()` prioritizes game over, pause, hit, level message and ready state, in that order.

- [ ] Test a game with a repeatable collision:

```js
test('Pause, life loss, game over and restart',()=>{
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

- [ ] Expect `4,5,5` lives after three successive level completions. Separately, restart while `hitAt !== null`, wait 500 ms and expect three lives and an empty trail. Run `node --test tests/game.test.mjs` to confirm missing transitions.
- [ ] Follow the hit from task 4 with a 400 ms wait. Ignore directions until it ends, then clear the red trail, return Pip to safety and wait for input. At zero lives, allow only restart. Preserve settings and the random source on restart. Award one life per level up to five and carry the new total to the next field.
- [ ] Draw a red mine with eight spikes once per display size, then rotate the sprite using game time. Derive hit and mine particles from effect age. Display up to five small `pip.svg` icons with an accessible life count in the header. Show `Game Over`, the level reached and `Press R to restart`.
- [ ] Run `node --test`. In Firefox, check for two stationary mines and three lives before starting, a red flash and gold particles on a hit, and no leftover effects after restart.

### Task 6: Debug menu and browser acceptance

**Files:** `js/debug.js`, `js/game.js`, `js/input.js`, `js/main.js`, `js/renderer.js`, `index.html`, `style.css`, `README.md`, `tests/game.test.mjs`.

**Interfaces:** Add these defaults to `settings`: `mineCount:null`, `mineSpeed:null`, `minTiles:16`, `frozen:false`, `playerCollision:true`, `trailCollision:true`, `infiniteLives:false`, `showHitboxes:false`. `null` selects the level table. `bindDebug` synchronizes the UI with the same settings object.

- [ ] Test independent collision switches and restart:

```js
test('The trail remains vulnerable even when Pip is protected',()=>{
  const g=createGame(); Object.assign(g.settings,{frozen:true,playerCollision:false,infiniteLives:true})
  g.mines=[{x:120,y:20,sx:1,sy:1}]
  move(g,'down',500); assert.notEqual(g.hitAt,null); assert.equal(g.lives,3)
  Object.assign(g.settings,{mineCount:4,trailCollision:false})
  command(g,'restart'); assert.equal(g.mines.length,4)
  g.mines=[{x:120,y:20,sx:1,sy:1}]
  move(g,'down',500); assert.equal(g.hitAt,null); assert.equal(g.player.y,24)
})
```

- [ ] Run `node --test tests/game.test.mjs` to identify ignored debug settings. Apply switches to contact checks, life deduction and field initialization. An absolute mine speed overrides the level speed.
- [ ] Menu: count 1–10 from the next field, speed 1–80 cells/s, both with a level default, minimum area 0–64 tiles. Add checkboxes for freezing, both collision types, infinite lives and hitboxes. Synchronize the game clock before changes. Indicate changed rules even when the menu is closed. Respect keyboard focus on controls.
- [ ] Run `node --test` and `git diff --check` and expect no errors. Use `python3 -m http.server 8000 --bind 127.0.0.1` or the existing server in Firefox. Verify that mines pass through each other, freezing only stops mines, circles follow the bodies and switches operate independently. Play through a level change, game over and a tab switch during an open cut.
- [ ] At a canvas width of 1536 px, measure four large cuts each with two and five mines. Record closure, the active mosaic and its end separately. Compare against MVP measurements (up to 12 ms at closure, 4 ms at the end) and the 16.7 ms frame budget. Investigate spikes before acceptance.
- [ ] Replace the smaller-area rule in `README.md` and document mines, lives, the 80% target and debug settings.
