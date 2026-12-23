# Game Rotation

A 1-4 player score hunt in the spirit of the Nintendo World Championships. Everyone gets the same piece of the same
SNES game on their own emulator. When the clock runs out, the scores are compared and the game changes.

## Play

    npm install
    npm start

Open http://localhost:4646 (Chrome or Edge recommended). The first launch takes a few seconds to prepare the levels.

- Plug in controllers and press **A** to join, **B** to leave, **Start** to begin. **Escape** pauses.
- Keyboard: arrows, `Z X A S` = B A Y X, `Q W` = L R, `Enter` = Start.
- Try it with computer players: press **Add computer** in the lobby, or open http://localhost:4646/?bots=3
- Untick a game under **In the rotation** to leave it out. The browser remembers until you tick it again.
- With two or more players, some rounds share one screen: **NBA Jam: One Court** (2 on 2, 2 on 1, 1 on 1 or teaming up) and
  **Mortal Kombat 3: Versus** (1 on 1; three or four players get two fights, and a computer fills an empty spot).
  They're separate entries in the list, so you can untick them or the everyone-gets-a-screen versions.
- **Difficulty** limits the match to easy, medium or hard levels. Ratings live in `challenges/difficulty.js`.
- `npm start` on another port: set the `PORT` environment variable.

## Scoring

Best score in a round earns 1000, everyone else a proportional share. Solo, you play against your own best.
Dying puts you back at the start of the level with your points kept.

## Adding games

Drop `.sfc` / `.smc` files into `games/`. Nothing in there is ever committed.
A ROM needs at least one *challenge*: a starting point, and where the game keeps its score in memory.

- **Built in** (`challenges/index.js`): Super Mario All-Stars + World, Super R-Type, Super Empire Strikes Back,
  Super Ninja Boy, Final Fight Guy, Gradius III, Zelda: A Link to the Past, Mortal Kombat 3, NBA Jam, Paperboy 2. Matched by ROM checksum, so a different region or revision won't match.
- **Your own**: use the studio (http://localhost:4646/studio.html). Play to a starting point, tell it the score you see
  on screen a couple of times, save. These live in `data/custom/`, also not committed.

## How it works

| Part | Where |
| --- | --- |
| Emulator: snes9x libretro core in WebAssembly, one per player | `public/js/emulator.js` |
| Challenge format, score reading, level setup | `public/js/challenge.js` |
| Rotation and points rules | `public/js/rotation.js` |
| Match flow and lobby | `public/js/game.js` |
| Local server, start-state builder | `server.js`, `server/` |
| Headless tools for mapping a new game | `scripts/` |

Built-in starting points are stored as controller inputs, and replayed on your own ROM to produce the save state.

`npm test` checks the rules. `node scripts/check.js <output folder>` has a bot play the built-in challenges.

The snes9x core is licensed for **non-commercial use only**.
