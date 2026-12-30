# Pip – Phase 1: Movement and territory capture

## Goal

Players guide Pip, a small robot, with short key presses in a browser. They can capture connected areas in a series of cuts and keep playing while the mosaic animates. Phase 1 focuses on controls, speed and readability. Enemies, lives, scoring, levels and deployment through GitHub Actions come later.

## Field and movement

- The rectangular field has a 2:1 aspect ratio. Its 240 × 120 logical cells form 60 × 30 visible tiles, each 4 × 4 cells. Initially, only a two-tile border is revealed. The interior is hidden.
- Pip starts at the top center of the border, facing down. The starting cell is (120, 4) using zero-based coordinates. Collisions use Pip's logical cell rather than the size of the artwork.
- An arrow key sets the direction until the next valid command or the outer edge. Releasing the key has no effect. Pip keeps moving across revealed territory after a cut and faces the direction of travel. There is no diagonal movement, acceleration, braking or automatic turning.
- Pip reacts immediately from rest. In motion, the last valid command takes effect at the next cell center. Direct reversals are ignored during an open cut and allowed on revealed territory.
- Default speed: 40 cells per second, equivalent to 6 seconds per field width or 3 seconds per field height. One cell takes 25 ms. The simulation processes every crossed cell in order, even at low frame rates. The renderer interpolates along the current segment using elapsed time without cutting corners.

## Cuts and progress

Each cell is `HIDDEN`, `REVEALED` or `TRAIL`. When Pip moves from `REVEALED` to `HIDDEN`, the game records the last safe cell and the affected hidden region. Each hidden cell Pip enters becomes part of the gold trail.

1. If Pip hits the open trail, its cells become hidden again. Pip returns instantly to the last safe cell before the cut and waits for input. Previously captured areas remain intact.
2. When Pip reaches a revealed cell, the trail becomes permanent. An iterative flood fill finds the remaining regions within the area being cut. Only shared edges connect cells; diagonal contact does not count.
3. Keep the largest remaining region hidden and reveal the others. In a tie, keep the region whose first cell appears earliest in row-major order from the top left. If the cut does not split the region, capture only the trail. Leave previously isolated regions alone.
4. Progress starts at 0.0% and measures the permanently revealed share of the originally hidden interior. Exclude the border and open trail. Update the field and percentage immediately after a cut. At 100%, Pip can keep moving until restart.

Region discovery and capture rules are separate. In phase 2, capture will depend on whether a region contains an interior enemy. The cell model also supports future enemies that reclaim territory.

## Presentation

Scale the field to fit the window while preserving its proportions and accounting for display pixel density. The arcade interface has a neon title at the top left, a progress bar and percentage at the top right, a glowing frame and short keyboard hints below the field.

Blue and turquoise tiles, glowing boundaries and a gold trail stand out against a dark blue dotted background. Pip has a white shell, turquoise eyes and a gold antenna. The trail extends to Pip's interpolated position.

New tiles grow from their centers in random order. The entire mosaic takes 400 ms, including staggered starts. Clip the animation to newly captured parts of each tile. A cut through a tile must remain accurate to the cell, and already visible parts must stay in place. New cuts can start and animate independently during the effect. Visual effects never change game rules.

## Controls and debug panel

- `P` pauses or resumes movement and effects. Hiding the tab pauses the game. On return, press `P` to resume without catching up on background time.
- `R` resets the field, progress, Pip, inputs and effects. Debug settings persist for the session.
- `D` toggles a translucent menu with FPS, speed, a logical grid overlay and a self-collision switch. `+` and `−` also change speed. Settings remain active when the menu closes. A visible indicator flags modified rules.
- With self-collision off, Pip may cross the trail. Revisiting a trail cell keeps it in `TRAIL`. Only reaching `REVEALED` ends the cut. The reversal rule still applies.
- Enemy support will add independent switches for contact with Pip and the trail, freezing enemies, enemy types and speed.

## Architecture

Use a static `index.html`, `style.css` and native ES modules under `js/` with relative paths for GitHub Pages. Run locally with a simple HTTP server. No external runtime dependencies or build step. Canvas 2D draws the field; HTML and CSS provide the displays and menu.

| Module | Responsibility |
| --- | --- |
| `main.js` | Initialization, clock and `requestAnimationFrame` |
| `config.js` | Grid dimensions, speed, colors and effect duration |
| `input.js` | Map keys to game commands and prevent game keys from scrolling the page |
| `game.js` | Process commands and coordinate game state, cuts, pause and restart |
| `player.js` | Calculate direction, cell steps and current position |
| `field.js` | Manage cell states, trails, region discovery, capture and progress |
| `effects.js` | Group newly captured cells by tile and time the animations |
| `renderer.js` | Draw the field, effects and Pip from game state |
| `debug.js` | Display metrics and issue debug commands |

Game logic and region discovery run independently of Canvas and the DOM. Rendering reads game state without modifying it. Resizing affects only presentation.

## Phase 1 acceptance checks

**Automated tests under `tests/`:** Equal elapsed time produces the same logical position at different frame rates. Cover edge stops, turning, blocked reversals, self-collision with and without the debug switch, resets, straight and angled cuts, ties, diagonal contact, cuts without a split, isolated regions and percentages.

**Browser:** Tap and release an arrow key. Turn at several speeds and look for visible jumps. Start another cut during the 400 ms mosaic. Cut through part of a tile. Resize, switch tabs, pause and restart during a cut. Close the debug menu and verify that the settings still apply.
