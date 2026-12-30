# Neon Cut – Phase 2a: Spike mines and lives

## Goal

Pip must capture at least 80% of the originally hidden field. Each cut poses two questions: which side can Pip separate from all the mines, and how long will the trail be exposed? Mines move predictably. Even a large cut should not visibly interrupt movement.

The starting point is the [MVP](2026-12-28-pip-mvp-design.md) with level transitions from commit `c5870d4`. The field remains 240 × 120 cells, with 4 × 4 cells per tile. Pip is one tile across and the trail is one cell wide. Enemies on revealed territory, repairs, scoring and special bonuses come later.

## Levels and movement

| Level | Mines | Speed relative to Pip | Cells/s at Pip's default speed of 40 |
| --- | ---: | ---: | ---: |
| 1 | 2 | 60% | 24 |
| 2 | 3 | 60% | 24 |
| 3 | 3 | 75% | 30 |
| 4 | 4 | 75% | 30 |
| 5 | 4 | 90% | 36 |
| 6 and above | 5 | 90% | 36 |

- Each level starts with a fresh field. Pip and all mines wait for the first arrow key. Place mines randomly, fully inside hidden territory. Keep their centers at least four tiles apart and six tiles from Pip. After a limited number of random attempts, search systematically for available positions.
- Each mine starts in one of four random diagonal directions. Speed measures total distance traveled. Each axis has a speed magnitude of speed divided by √2. Reverse the horizontal component at a vertical wall, the vertical component at a horizontal wall, and both at a closed corner. Use the rest of the time step after a bounce.
- Mines pass through one another. Only completed boundaries deflect them. Touching the open trail counts as a hit. New boundaries apply immediately after a cut, even while the mosaic animates.

## Hits and lives

1. A new game starts with three lives. Small Pip icons in the header show how many remain.
2. Use the round mine body and Pip's shell for collisions. Exclude the spikes and antenna. Start with a radius of 1.4 logical cells for each body. Treat the open trail as a continuous line with a half-width of 0.5 cells. Pip is safe on revealed cells.
3. Check motion between frames. Contact between a mine and Pip, contact between a mine and the trail, and self-collision have the same outcome. Multiple simultaneous contacts cost **one** life in total. If a hit occurs exactly as a cut closes, the hit takes priority. A completed cut is safe.
4. On a hit, freeze all movement. The trail flashes red and Pip bursts into gold particles. Clear the trail after 400 ms. Keep captured areas intact. If lives remain, return Pip to the last safe point before the cut. Mines wait at their current positions until the player presses an arrow key. Ignore movement input during the effect.
5. At zero lives, show “Game Over”, the level reached and “Press R to restart” after the effect. `R` always restarts at level 1 with three lives. Pausing and switching tabs also suspend effects and transitions.

## Capture and elimination

Only reassess the region that was connected before the cut. The existing region search uses shared edges. A successful cut reveals the trail. Assign each mine to a region by its center at the instant of closure.

| Remaining region | Result |
| --- | --- |
| No mines | Reveal the entire region regardless of size |
| At least one mine, fewer than 16 tiles | Destroy all mines inside and reveal the region |
| At least one mine, 16 tiles or more | Keep the region hidden and the mines trapped inside |

An area of 16 tiles is **256 logical cells**. Count partial tiles cell by cell, without rounding or multiplying by the number of mines. A region of 255 cells eliminates its mines; 256 keeps them active. If both sides contain mines in regions large enough to survive, Pip gains only the trail. Previously isolated regions remain untouched.

Update territory and mines together. Mine explosions and the 400 ms mosaic run concurrently. At 80% or more, movement stops. Award one extra life, up to five. After the mosaic, show the level completion message for 1.5 seconds and load the next level with the remaining lives.

## Debug panel

`D` opens the existing panel. Alongside FPS, Pip's speed, the grid and self-collision, add:

- Separate mine count and speed controls with a way to restore level defaults. A speed override sets an absolute value in cells per second. Count determines the starting population on the next field. Eliminated mines do not respawn automatically.
- A minimum area in tiles, defaulting to 16. Changes apply to the next cut.
- Freeze mines, toggle Pip–mine and trail–mine collisions independently, enable infinite lives and display hitboxes. Frozen mines still count for hits and territory capture. Infinite lives prevent the deduction but preserve the hit sequence.
- With trail collisions disabled, mines can cross the trail. If a mine's center lies on the trail at closure, assign it to the last adjacent region it crossed. Move an overlapping mine to the nearest valid position in its region. If it cannot move, keep it stationary.

Debug settings survive restarts. Show an indicator when modified rules remain active with the panel closed.

## Architecture

- `js/levels.js` provides mine counts and speed by level. `js/enemies.js` spawns mines and calculates paths with reflections. An injectable random source makes tests reproducible.
- `js/collision.js` checks wall, body and trail contacts along the motion path. `js/game.js` advances Pip and mines to the next event, processes a hit or closure, then applies the remaining time to the new state. All events share one game clock.
- `js/field.js` separates region discovery from capture rules. Replace “keep the largest region” with the table above. Return cells to reveal and mines to remove.
- `js/renderer.js` draws a red mine with a glowing core and eight slowly rotating spikes. The diameter including spikes is one tile. Rotate and reuse a pre-rendered mine sprite. `js/effects.js` manages temporary hit and explosion effects. Keep incremental tile rendering.
- `index.html`, `style.css`, `js/main.js` and `js/debug.js` display lives, messages and settings. Keep static hosting without a build step.

## Acceptance checks

- Automated: levels 1–7, spawn distances, 45° movement, walls and corners, mines passing through one another, fast trail crossings, simultaneous hits, exact cut closure, pause and restart during a hit.
- Regions: a larger empty side, mines on both sides, multiple mines in 255 and 256 cells, unchanged neighboring regions. Use controlled mine positions in existing MVP capture tests.
- Life cycle: three starting lives, return to the start of the cut, game over on the last hit, restart, one bonus per level and a cap of five. Test debug switches independently.
- Firefox: two and five mines, visible hitboxes, rapid turns, tab changes and large cuts. Compare frame times with the MVP, especially during the mosaic. Target smooth 60 FPS on the same test system.
