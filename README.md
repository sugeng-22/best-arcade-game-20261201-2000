[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/sugeng-22/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/sugeng-22/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# NEON VOID

A polished neon arcade space shooter. Fly your ship through endless waves of enemies,
chain kills into combo multipliers, grab power-ups, and survive as long as you can.

## How to play

- **Move:** Arrow keys or WASD — or hold the mouse button and steer toward the pointer.
- **Fire:** hold Space, or hold the mouse button.
- **Pause:** P or Esc. **Restart after game over:** R, Space, or click.

## The game

- **Score** sits at the top centre of the screen, with your best score just below it.
- **Lives** are counted in the top-right corner as ship icons; **wave number** in the top-left.
- **Waves:** each wave sends more enemies than the last — Drifters, Weavers, Shooters
  (they fire back) and spinning Asteroids. Clearing a wave pays a bonus and the next
  wave begins.
- **Combo:** kills within 3 seconds of each other build a combo; every 8 combo steps the
  score multiplier grows, up to x5. Taking a hit resets it.
- **Power-ups** drop from destroyed enemies: **S** spread shot, **R** rapid fire,
  **O** shield (absorbs one hit), **+** extra life.
- **Game over** shows your final score, best score and the wave you reached — then press
  R to fly again. Best score is saved in localStorage.
- **Sound:** all effects are synthesized live with WebAudio (oscillators and filtered
  noise) — no audio files, no network requests. The game runs fully offline in a desktop
  browser at 60 fps.

## Screenshot modes

Open the game with `?shot=start|play|action|end&seed=N` to stage a deterministic scene:
title screen, mid-gameplay, heavy action, or game over with a final score.

## Run it

```
node serve.ts        # then open http://localhost:8080
```

## Build

Pure HTML + ES modules + canvas 2D. No libraries, no build step, no network requests.

- `game/index.html` — page shell
- `game/src/main.js` — boot, fixed-step loop, screens
- `game/src/world.js` — rules: ship, waves, enemies, bullets, power-ups, combo
- `game/src/render.js` — neon rendering with pre-rendered glow sprites
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — WebAudio sound effects
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/config.js`, `game/src/random.js` — tuning and seeded RNG
