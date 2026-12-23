# Plan: Genesis and arcade games

Goal: SNES, Genesis and early-90s arcade games in one rotation. **While playing, nobody should be able to tell that the system changed.** Nothing here is built yet, except that `games/` is already searched at any depth.

## What we know

| | SNES (today) | Genesis | Arcade |
|---|---|---|---|
| Emulator | snes9x | Genesis Plus GX | FinalBurn Neo |
| Ready to use? | Yes | Yes: `romdev-core-gpgx`, same family as our SNES package | No: we have to build it |
| Tried in our code? | Yes | Yes: 11 real games start and play at about 9 times full speed or more, one at a time | No |
| Game files | `.sfc`, `.smc` | `.md`, `.gen`, `.bin`, `.smd` | `.zip` sets, kept zipped |
| Frames per second | 60.10 | 59.92 | Differs per game |
| Sound rate | 32040 Hz | 44100 Hz | To be measured |
| Players on one screen | Up to 5 | 2, or more with an adapter in some games | Up to 4, one input each |

Found while testing Genesis:

- It needs the game written to a file with the right ending (`/game.md`). Ours is always `/game.sfc`, which it refuses.
- Its memory comes out with each pair of bytes swapped, and its numbers are stored high byte first. Swap them back once, in the emulator class, so level files use normal Genesis addresses.

Found in the FinalBurn Neo source (libretro's copy):

- It shares a game's main memory the same way our other emulators do, but picks it by name for each family of boards. Some games may expose nothing, so check each one before making levels.
- It has a build target for the web, but the ready-made web packages come with their own player and aren't a drop-in fit.
- Its list includes the games we want: Teenage Mutant Ninja Turtles, Turtles in Time, The Simpsons, X-Men, Sunset Riders, Final Fight, Captain Commando, Knights of the Round, Cadillacs and Dinosaurs, The Punisher, Alien vs. Predator, Vendetta, Golden Axe, NBA Jam and Mortal Kombat 1 and 2.

Both new emulators are for non-commercial use only. FinalBurn Neo also forbids asking for donations on projects that use its source, and asks for its licence text to be included.

## Making the switch invisible

1. **No loading pause.** Load every emulator the match needs before round 1, and the next round's game while the current one is played.
2. **Same picture.** Draw everything in the same 4:3 box. Systems have different resolutions, and today the canvas simply takes the game's size. Leave out upright (vertical) arcade games at first.
3. **Same loudness.** Measure each level's volume when its start state is built, store a correction, and apply it. Fade briefly between rounds.
4. **Same sound path.** Convert every system to one sound rate. Today it is fixed at the SNES rate.
5. **Right speed.** Run each game at its own frame rate instead of the fixed 60.0988.
6. **Same controller feel.** Match buttons by position and purpose: jump and attack stay put where a game allows it. Each game can override the mapping.
7. **Same words.** Goals name the button on the player's controller, never "C" or "Button 2". No system name appears during a match.
8. **No coins.** Arcade levels start after the coin and character screens. Coin and Start are blocked during play, and running out of lives reloads the start, as now.

In the lobby, only add the system to a name when the same game exists twice, such as "Final Fight" and "Final Fight (Arcade)".

## Folders

Any layout works. This one is suggested:

```
games/
  snes/
  genesis/
  arcade/
```

The file ending says which system a game is for. `.bin` is unclear, so check for the word `SEGA` inside the file.

Games can stay zipped. Look inside the zip: one SNES or Genesis file means that system, and a set of chip files means arcade. Recognise a game by the unzipped content, so zipped and unzipped copies count as the same game.

Genesis `.smd` files have a 512-byte header and shuffled bytes. Turn them into the plain form first, so the same game matches in either format.

SNES and Genesis games are recognised by content, so names don't matter. Arcade sets are different: the emulator finds a game by its zip name (`tmnt.zip`), and re-zipping changes the file. Recognise them by the checksums of the files inside, and hand the emulator the name it expects. Say clearly when a set is for another version or a parent set is missing, since this is the most likely thing to go wrong for someone setting up.

## Steps

Each step ends with every existing level still working.

### 1. Make room for more than one system

- Add `systems/`, one small file each: file endings, emulator, frame rate, button mapping, multiplayer hookup, byte order.
- Use it in the places that assume SNES today: `public/js/emulator.js`, `console.js`, `audio.js`, `input.js`, `game.js`, `studio.js`, `server.js`, `server/library.js`, `server/build-state.js` and `scripts/lab.js`.
- Add the picture, loudness, sound and speed work above.

**Done when** all SNES levels score the same as before, without rebuilding their start states.

### 2. Genesis

- Add the emulator package and the `genesis` system.
- Make levels for two or three games, including Golden Axe for two players.
- Teach the `add-challenge` skill about Genesis.

**Done when** a mixed SNES and Genesis match plays with no visible or audible seam.

### 3. Prove arcade works

This is the riskiest part, so do it as a small trial before building on it.

- Build FinalBurn Neo for the web from a fixed version. Only include the boards we need (Konami, Capcom, Sega, Midway) to keep the download small.
- Boot Teenage Mutant Ninja Turtles, read a score from memory, save and load a state, and run four copies at once.

**Done when** all four work at full speed. If not, try MAME 2003-Plus, which is also available for the web.

### 4. Arcade

- Recognise zip sets and explain problems with them.
- Make levels for Turtles, then other four-player beat-'em-ups. Four players share one screen where the game allows it, each with their own score.
- For fewer players, leave the other characters out: these games allow 1 to 4.
- Update the skill and the setup directions, including the version of arcade sets to use.

## Suggested first games

- **Arcade, up to 4 players:** Teenage Mutant Ninja Turtles, Turtles in Time, The Simpsons, X-Men, Captain Commando
- **Arcade, up to 3 players:** Cadillacs and Dinosaurs, Knights of the Round, Alien vs. Predator
- **Arcade, 2 players:** Final Fight, The Punisher
- **Genesis (already in the games folder):** Golden Axe 1 to 3, Altered Beast, Sonic 1 to 3, Sonic Spinball, Sonic 3D Blast, Animaniacs, Arcade Classics

## Still open

- How Genesis games sound, and how fast four run side by side in the browser.
- Speed with four arcade games side by side on the computer used for parties.
- Whether every wanted arcade game exposes its score.
