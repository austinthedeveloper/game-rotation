---
name: add-challenge
description: Add or fix challenges (levels) for a SNES or Genesis game in Game Rotation. Use when a ROM has been added to games/, when asked for more levels of a game, a shared-screen or two-player version, or when a level starts in the wrong place, scores wrongly, or counts false deaths.
---

# Add challenges for a game

A challenge is a starting point plus where the game keeps its score in memory. Starting points are stored as controller
inputs and replayed on the user's own ROM, so nothing copyrighted is committed.

Aim for about 3 to 8 varied levels per game, and a shared-screen version if the game has simultaneous multiplayer (not
games where players take turns).

Read first: `Level` in `shared/level.ts` (every field), `challenges/helpers.ts` (shorthand: use it rather than spelling out addresses), the comments in `shared/challenge.ts` (scoring), and the
file in `challenges/games/` closest to the new game:

| Kind of game | Look at |
| --- | --- |
| Platformer with a score or collectables | `super-mario.ts`, `donkey-kong-country.ts` |
| No score at all | `earthworm-jim.ts` (new ground), `super-mario-kart.ts` (distance) |
| Fighting | `street-fighter-2.ts` |
| Party or arena, 2 to 4 players | `bomberman.ts`, `tiny-toon-wacky-sports.ts` |
| Levels reached by password or cheat menu | `empire-strikes-back.ts`, `were-back.ts` |
| Genesis | `sonic.ts`, `golden-axe.ts` (teammates paid for their own hits) |

## Tools

Run from the project root. Write output to a scratch folder, not the project. Look at every contact sheet: numbers alone
have been misleading.

- `npm run tool scripts/roms.ts`: ROM ids, and how many challenges each has.
- `npm run tool scripts/explore.ts <file>`: plays inputs, saves a contact sheet and memory. The file holds the options as JSON, and
  they're listed in the script's header.
- `npm run tool scripts/find.ts <file.ram> 0=0 3=400 5=1200`: finds a number, given what tiles showed.
- `npm run tool scripts/find.ts <file.ram> lives`: finds what counts down when a player who doesn't fight back dies.
- `npm run tool scripts/values.ts <file>`: one screenshot for each value of a byte held while a level loads. Options are in its header.
- `npm run tool scripts/build.ts <pattern> <sheet.png>`: builds starting points and shows each one. A quick first look.
- `npm run check <pattern> <folder>`: builds, has a bot play with the real scoring, and checks that each player on a shared
  screen controls something, if need be after a Select tag. Without arguments it checks only what changed since last time.
- `npm run tool scripts/finish.ts <folder> <pattern> [seconds] [seed]`: proves a race can be finished.
- `npm run tool scripts/volume.ts`: measures how loud each game is. Rewrites `challenges/volume.ts`.
- `npm run tool scripts/pathfind.ts`: plays deep into a level, for a mid-level start. The result goes in `challenges/recordings.ts`.

Input scripts are `frames:buttons` steps at 60 a second. `"300 6:start 60 8*(144 6:start) 120:right+b"` waits 300 frames, taps
Start, waits, taps Start eight more times, then runs right holding B. Holding a button for 6 frames is a reliable tap.

## Steps

1. **Reach a level.** Tap through the menus, with a screenshot every 60 to 120 frames:
   `{"rom":"Mario Kart","out":"<scratch>/a","every":120,"then":["8*(144 6:start) 600"]}`
   Once a stretch works, move it from `then` to `steps`, where it's cached.
2. **Find the level selector.** Usually one byte holding the level number, read while a level loads. Compare memory in two
   levels, or look up the game's memory map or a level-select cheat. Force it with `hold` during the load:
   `{"input":"6:b 420","hold":{"0124":7}}`. Then try a range of values with `values.ts` and look at all of them. If they all look
   the same, start holding the byte a menu earlier or later. Some games need a second
   byte to match (Mario Kart's scenery), and some areas freeze unless entered normally.
3. **Find the score.** Use `bot` to earn some, read it off the sheet, and give `find.ts` at least three tiles with different
   values. If several places match, prefer the lower address, then confirm with `watch`.
4. **Find deaths and wins.** Look for a lives byte that goes 3, 2, 1, with `find.ts <file.ram> lives`. Health looks similar but drops far more often, and
   using it gives false deaths. If lives update late, use an animation or screen-fade byte with `dead`.
5. **Write the file**, `challenges/games/<game>.ts`. It's loaded automatically. End it with `satisfies Level[]`, and give builder
   functions the return type `Level`, so that mistakes show up. Use one builder function per game, then a
   short list. Block Start (and Select) where they open a menu that could quit. End the setup just as the player gets control.
6. **Rate every id** in `challenges/difficulty.ts`, for a beginner or a child. The tests insist on it.
   A new game also needs a line in `challenges/categories.ts`.
7. **Measure the loudness** of a new game with `volume.ts`. The tests insist on this too.
8. **Verify**, all of it:
   - `build.ts` with a sheet: every level starts where its title says, in control, not in a menu or mid-fall.
   - `check.ts`, which saves a sheet for each game. Points should rise, and deaths should match what the sheet shows.
     No points at all can just mean the bot is stuck, so confirm the score some other way.
   - `npm test`, `npm run typecheck` and `npm run lint`. The type check catches a mistyped or missing field.
   - Restart the server and try the level itself: http://localhost:4646/?level=<id> selects it under "Test one level".
   - Open http://localhost:4646/?quick&bots=2 (then 3 and 4) and play a match: `?quick` makes it short and saves nothing. The server only reads
     challenges when it starts.
9. **Update the README**: the built-in list, and the shared-screen list if there's a new one. Never commit a ROM, chip data or
   anything in `data/`.

## Genesis games

- Start each challenge with `...genesis(rom)` from `helpers.ts`. It sets the system, blocks Start and puts jump on B and attack on Y.
- Buttons go by SNES names everywhere, in setups too: `y`, `b`, `a` are the Genesis A, B, C. `buttons` swaps them for the player,
  so that jump is on B and attack on Y. Goals name the player's button, never "C".
- Memory addresses are the last four digits of the usual ones: $FFFE20 is `fe20`.
- Numbers are stored high byte first: `order: 'be'`, or `word()`, `long()` and `bcd()` from `helpers.ts` for the common kinds.
- Never let a system name show up in a title or goal. Players shouldn't notice the console changing.

## Shared screens

- Give it its own `group` ("Game: Versus"), so it can be switched off separately. Never replace the solo version.
- `seats` has one entry per player with their `pad` and scoring. `pairs: true` lets 3 or 4 players split into two screens.
- More than two `pads` plugs in a multitap (on the Genesis, only for games whose header lists it). NBA Jam and Bomberman need one even when fewer people play.
- Teammates without scores of their own: `damage.near` pays whoever stands closest to the enemy that was hit.
- Joining often takes a press from each controller: `{"input":"6:start 90","pads":[2]}`.
- Make sure it's really the two-player mode. Donkey Kong Country looked right and scored both players while controller 2 did
  nothing. In its Team mode player 2 waits for a Select tag. `check.ts` tries that too before it complains.

## Races

A race is a second entry for a level: same setup, `finish` instead of a score, `: Race` on the group and `-race` on the id. See the
builders at the end of `super-mario.ts` and `sonic.ts`.

- It suits levels that run left to right and take a good player under about 50 seconds.
- `finish.x` is the player's position. `finish.when` is a byte that says the level is over, or leave it out to use `to`.
- Run `npm run tool scripts/finish.ts <scratch> '^<id>-race$' 60`. It plays until it reaches the end and prints where that was, for `to`.
  Only keep races it has finished. If it can't, try another seed or more time, a few levels at once.

## When something's off

- **"Could not load this ROM"**: the cartridge probably has an extra chip. See `firmware/README.md`, and add
  `firmware: 'dsp1b'` to the challenge. Never look for chip data or ROMs online: the user has to supply their own.
- **A setup works in `explore.ts` but not built**: check `pads` is the same in both. It changes the timing.
- **Points jump at a restart**: the display is being redrawn. Set `maxGain` just above the biggest real award.
- **A racing game stops paying on the second lap**: `explore` remembers every square, so set `memory` well under a lap (`top-gear-2.ts`).
- **The computer player can't play it**: give the challenge a `bot`, like Mario Kart's, which holds the accelerator.
- **Scrambled graphics after setting a byte**: the game loads that artwork at a certain moment, often when the player appears.
  Hold the byte from before then (`altered-beast.ts`).
- **Titles**: use the name shown in the game. If you can't confirm one, describe the place, and tell the user.
