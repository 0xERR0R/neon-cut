# Neon Cut

**[Play in your browser](https://0xerr0r.github.io/neon-cut/)**

Guide Pip through the dark part of the field and return to the blue tiles to complete a cut. Capture **80%** of the field to advance to the next level.

## How to play

Tap an arrow key to start. Pip keeps moving until you turn or reach the edge of the field. You can turn at right angles while drawing a trail, but you can't reverse until you're back on blue tiles.

- **Capture territory.** Every region you cut off that contains no mines becomes yours. If mines remain on both sides, you normally capture just the trail.
- **Trap mines.** Enclose mines in an area smaller than 16 tiles to destroy them and capture the area.
- **Protect your trail.** You lose a life if a mine touches Pip or the open trail, or if Pip crosses the trail. After the explosion, Pip returns to the top center of the field. Nearby enemies move away from the starting point. Press an arrow key to move again.

You start with three lives. Each completed level awards one extra life, up to five. The next level loads automatically with a fresh field. The game ends when you run out of lives.

One purple Rotor patrols the blue tiles in **levels 3–5**. From **level 6** onward, two Rotors start on opposite sides of the field. They bounce off the outer edge and the dark territory. Avoid them while moving across captured ground. Unlike mines, they cannot hit your trail.

From **level 4**, watch for **Rivet**, the orange tracked repair bot. Rivet targets the edge of captured territory. An orange flash warns you before its hydraulic arm turns a tile dark again, reducing your progress. The original border stays intact. Touching Rivet costs one life.

From **level 7**, **Fuse** drives over captured ground at half Pip's normal speed. It looks for the most damaging reachable bomb site, preferring shorter routes in a tie. After an eight-second cooldown, it can plant a bomb if at least 12 of the 25 tiles would be lost. Otherwise it keeps patrolling. A flashing square marks the blast zone for three seconds.

Touching Fuse or letting a blast catch Pip or the open trail costs one life. The explosion destroys mines, Rotors and Rivet, but spares Fuse, pickups and the permanent border. Ghost protects Pip and the trail. Freeze stops the bomber and pauses the countdown. In the debug panel you can adjust the bomb interval and blast size or toggle contact, blast damage and friendly fire separately.

## Bonuses

Every 30 seconds of active play, one bonus appears at a random spot on the field. Pick it up by touching it or capturing its location. Enemies pass through it. After 10 seconds it blinks for 3 more seconds, then disappears. The timer pauses between levels and while waiting for input after a hit.

| Bonus | Effect |
| --- | --- |
| Extra Life | Gain one life, up to five. |
| Turbo | Move twice as fast for 8 seconds. |
| Ghost | Pass through enemies and your own trail for 5 seconds. Mines cannot damage your trail either. |
| Freeze | Stop enemy movement and repairs for 5 seconds. Contact still costs a life. |

After you collect Turbo, Ghost or Freeze, the countdown shows how long the effect lasts. Timed effects expire when the next level starts. Extra lives carry over. To try a specific bonus, press **D**, choose its name and click **Spawn**.

## Controls

| Key | Action |
| --- | --- |
| Arrow keys | Start moving or change direction |
| P | Pause or resume, including after switching tabs |
| R | Restart at level 1 with the current settings |
| D | Toggle the debug panel |
| + / − | Adjust Pip's speed in steps of 5 cells/s (range: 20–80, default: 40) |

## Debug settings

Press **D**, enter a level number and press **Enter** or click **Start** to jump to a fresh field with three lives. Your debug settings carry over. **Freeze enemies** stops all enemies and repairs. Disable **Pip ↔ Rotor** or **Pip ↔ Rivet** to practice without taking hits from that enemy.

Level 1 starts with two mines moving at 60% of Pip's speed. By level 6, five mines move at 90%. Move either mine slider all the way left to restore the level default. Mine count changes apply to the next field, and the minimum area applies to the next cut.

Frozen mines still cause hits. Infinite lives prevent life loss but keep the hit effect and reset. Enable **Show hitboxes** to see the collision circles in green.

## Run locally

From the project directory, start a static server and open [localhost:8000](http://127.0.0.1:8000/):

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Run the tests with Node.js 22:

```sh
node --test
```

## Deployment

[GitHub Actions](https://github.com/0xERR0R/neon-cut/actions/workflows/pages.yml) runs the tests on pull requests targeting `master` and on every push to `master`. Successful builds on `master` publish `index.html`, `style.css`, `pip.svg`, and `js/` to GitHub Pages. If a test fails, the previous version stays online.
