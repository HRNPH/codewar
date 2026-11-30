# ⚔️ CODE WAR

**Play it live: [hrnph.dev/codewar](https://hrnph.dev/codewar)**

A catapult artillery duel where **your program is your weapon** — Scratch-style
blocks instead of math functions. Built for classroom hot-seat play: student vs
teacher on one screen.

![Blockly blocks fire a catapult across a night battlefield](screenshot.jpg)

## Run it

```bash
python3 -m http.server 8765
```

Then open **http://localhost:8765** — works fully offline (Blockly is bundled
in `vendor/`), so no internet is needed in class.

Any static file server works; even double-clicking `index.html` may work in
most browsers.

## Deploy (GitHub Pages)

This is a plain static site. The repo deploys to
**https://hrnph.dev/codewar** via GitHub Pages (branch `main`, root `/`).

To redeploy, just push to `main` — Pages rebuilds automatically:

```bash
git add -A && git commit -m "update" && git push
```

## How to play

1. **🧱 Build** — drag blocks into the workspace to make a program:
   `aim` → `power` → `fire!`
2. **▶ RUN** — your catapult executes the program. Shots fly with gravity and
   wind; closer hits deal more damage (up to 26 at point-blank).
3. **👋 Pass** — after your program finishes, hand the computer to the next
   player. Each player keeps their own program between turns.
4. **💥 Win** — bring the enemy to **0 HP**. Max **8 shots per program**.
   Craters persist — terrain gets destroyed as you play.

### Buttons

| Button | What it does |
|---|---|
| ▶ RUN | Execute your program |
| ⏭ Skip | End your turn without firing |
| 💡 Example | Load a starter program for the current level |
| 🗑 Clear | Remove all blocks |
| ↻ New Game | Fresh terrain, HP reset, starting player swaps |

## Learning levels (📘 top-right)

Blocks unlock progressively — the teacher changes the level when ready:

1. **Aim & Fire** — sequence: `aim 45°`, `power 75`, `fire!`
2. **Loops** — `repeat N times`, `change aim/power by` → spreads & volleys
3. **Variables** — `set shotPower to distance ÷ 7.5`, wind & distance sensing,
   math operators
4. **Conditions** — `if wind > 0 then … else …` → react to the weather

**Teaching tips**

- Wind changes **every turn** (shown top-center). Level 4 students can write
  programs that adjust to it — Level 1 students must guess and learn.
- The chip under the battlefield shows your live `aim / power / shots used`.
- The log (bottom-left) traces every step — great for debugging: *"why did my
  shot fall short?"*
- Repeat is capped at 20 and shots at 8 per turn, so no one can hang the game.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page layout |
| `style.css` | UI theme (Catppuccin Mocha palette) |
| `blocks.js` | Custom blocks, generators, toolbox levels, examples |
| `game.js` | Physics, rendering, turn flow, sound |
| `sfx/` | Sound effects (see credits) |
| `vendor/` | Blockly 13.5 (offline) |

## Credits

- **Blockly** — Google, Apache-2.0 (vendored, unmodified)
- **UI palette** — [Catppuccin Mocha](https://github.com/catppuccin/catppuccin)
- **Sound effects** — [Mixkit](https://mixkit.co) (free license):
  "Arrow whoosh" (`fire.mp3`), "Explosion hit" (`boom.mp3`),
  "Medieval show fanfare announcement" (`win.mp3`)
