# Game Rotation

A 1-4 player score hunt in the spirit of the Nintendo World Championships. Everyone gets the same piece of the same
SNES game on their own emulator. When the clock runs out, the scores are compared and the game changes.

## Set up

1. Install [Node.js](https://nodejs.org) 22 or newer.
2. In this folder, run `npm install`.
3. Put your own SNES game files (`.sfc` or `.smc`) in `games/`. They have to be your own copies: none come with this project.
   Folders inside `games/` are searched too, however deep, so organise them any way you like.
4. Only for Super Mario Kart: put your copy of its chip data in `firmware/`. [firmware/README.md](firmware/README.md) explains.
5. Run `npm start`.

Open http://localhost:4646 (Chrome or Edge recommended). The first launch takes a few minutes to prepare all the levels, but
you can start playing with the ones that are ready. Nothing in `games/`, `firmware/` or `data/` is ever committed.

## Play

- Plug in controllers and press **A** to join, **B** to leave, **Start** to begin. **Escape** pauses.
- Keyboard: arrows, `Z X A S` = B A Y X, `Q W` = L R, `Enter` = Start.
- Try it with computer players: press **Add computer** in the lobby, or open http://localhost:4646/?bots=3
- Untick a game under **In the rotation** to leave it out. The browser remembers until you tick it again.
- With two or more players, some rounds share one screen. They're separate entries in the list, so you can untick them or
  the everyone-gets-a-screen versions:
  - 2 to 4 players: **NBA Jam: One Court**, **Super Bomberman: Battle** and **Tiny Toon Wacky Sports: Party**. The computer
    plays any empty spots.
  - 1 on 1: **Mortal Kombat 3: Versus**, **Street Fighter II: Versus**, **Super Mario Kart: Race** and
    **Super Mario Kart: Battle Mode**. Three or four players get two screens at once.
  - 2 players only: **Super Bomberman: Co-op** and **Donkey Kong Country 1, 2 and 3: Team**, where you play one Kong each and
    Select tags your partner in.
- **Difficulty** limits the match to easy, medium or hard levels. Ratings live in `challenges/difficulty.js`.
- `npm start` on another port: set the `PORT` environment variable.

## Scoring

Best score in a round earns 1000, everyone else a proportional share. Solo, you play against your own best.
Dying puts you back at the start of the level with your points kept.

## Adding games

Drop the file into `games/`, or any folder inside it. A ROM needs at least one *challenge*: a starting point, and where the game keeps its score in memory.

- **Built in** (one file per game in `challenges/games/`): Super Mario All-Stars + World, Super R-Type, Super Empire Strikes Back,
  Super Ninja Boy, Final Fight Guy, Gradius III, Zelda: A Link to the Past, Mortal Kombat 3, NBA Jam, Paperboy 2,
  Donkey Kong Country 1-3, Earthworm Jim 1-2, Street Fighter II, Super Bomberman, We're Back!, Buster Busts Loose,
  Tiny Toon Wacky Sports, Super Mario Kart. Matched by ROM checksum, so a different region or revision won't match.
- **Your own**: use the studio (http://localhost:4646/studio.html). Play to a starting point, tell it the score you see
  on screen a couple of times, save. These live in `data/custom/`, also not committed.

- **With Claude Code**: ask it to "add challenges for" a game you've put in `games/`. The `add-challenge` skill in
  `.claude/skills/` walks it through finding the levels and the score, and testing them. It's a good guide for people too.

Games without a score pay for something else: damage in the fighting games, distance in Super Mario Kart, new ground covered
in Earthworm Jim.

## How it works

| Part | Where |
| --- | --- |
| Emulator: snes9x libretro core in WebAssembly, one per player | `public/js/emulator.js` |
| Challenge format, score reading, level setup | `public/js/challenge.js` |
| Built-in challenges and their difficulty | `challenges/` |
| Rotation and points rules | `public/js/rotation.js` |
| Match flow and lobby | `public/js/game.js` |
| Local server, start-state builder | `server.js`, `server/` |
| Headless tools for mapping a new game | `scripts/` |

Built-in starting points are stored as controller inputs, and replayed on your own ROM to produce the save state.

`npm test` checks the rules. `node scripts/build.js` prepares every level, `node scripts/check.js <output folder>` has a bot
play them, and `node scripts/controllers.js` checks that every player on a shared screen is in control.

The snes9x core is licensed for **non-commercial use only**.

## Plans

[Genesis and arcade games](docs/more-systems.md)
