# Game Rotation

A 1-4 player score hunt in the spirit of the Nintendo World Championships. Everyone gets the same piece of the same
SNES or Genesis game on their own emulator. When the clock runs out, the scores are compared and the game changes.

## Set up

1. Install [Node.js](https://nodejs.org) 22.13 or newer.
2. In this folder, run `npm install`.
3. Put your own game files in `games/`: SNES (`.sfc`, `.smc`) or Genesis (`.md`, `.gen`, `.bin`, `.smd`), zipped or not.
   They have to be your own copies: none come with this project.
   Folders inside `games/` are searched too, however deep, so organise them any way you like.
4. Only for Super Mario Kart: put your copy of its chip data in `firmware/`. [firmware/README.md](firmware/README.md) explains.
5. Run `npm start`.

Open http://localhost:4646 (Chrome or Edge recommended). The first launch takes a few minutes to prepare all the levels, but
you can start playing with the ones that are ready.

If something doesn't work, open **Setup** at the bottom of the lobby (http://localhost:4646/setup.html). It checks the install,
your games, the chip data, the browser and your controllers, and says how to fix whatever is wrong. Nothing in `games/`, `firmware/` or `data/` is ever committed.

## Play

- Plug in controllers and press any face button to join, **Select** to leave, **Start** to begin.
- Once you've joined, the d-pad moves around the menus, and the bottom or right button presses things. On a setting, those
  go to the next choice, and the top or left button goes back.
- To pause, hold **Select** and press **Start**, or press **Escape**.
- Keyboard: arrows, `Z X A S` = B A Y X, `Q W` = L R, `Enter` = Start.
- No controller handy? Choose **Use a phone** in an empty seat and scan the code. The phone turns your player color and becomes a
  gamepad, with nothing to install. It has to be on the same Wi-Fi. Slide a thumb between buttons, or press between two for both.
- Any controller works for every game. In Genesis games, Y, B and A are the Genesis A, B and C, moved around where that keeps
  jump on B and attack on Y.
- Try it with computer players: press **Add computer** in the lobby, or open http://localhost:4646/?bots=3
- Untick a game under **Choose games** to leave it out. The browser remembers until you tick it again. The buttons above the list
  show only the games that are in, or only the ones left out.
- With two or more players, some rounds share one screen. They're separate entries in the list, so you can untick them or
  the everyone-gets-a-screen versions:
  - 2 to 4 players: **NBA Jam: One Court**, **Super Bomberman: Battle**, **Super Bomberman 2: Battle** and **Tiny Toon Wacky Sports: Party**. The computer
    plays any empty spots. **Micro Machines 2** and **Mega Bomberman: Battle** have separate levels for 2, 3 and 4 players.
  - **ACME All-Stars: Versus** (soccer and basketball) is 1 on 1, or two on two with exactly 4 players.
  - 1 on 1: **Mortal Kombat 3: Versus**, **Street Fighter II: Versus**, **Super Mario Kart** (alone, you race
    the computer) and **Super Mario Kart: Battle Mode**, **Sonic 2 and 3: Versus**, and
    **Arcade Classics: Versus** (Pong and hockey), **Streets of Rage 2: Versus**, **Sunset Riders: Versus**,
    **Mean Bean Machine: Versus**, **Dashin' Desperadoes**, **Bust-A-Move: Versus**, **Tetris Attack: Versus**, **Uniracers: Versus**,
    **Street Racer: Versus**, **Biker Mice from Mars: Versus**, **Ms. Pac-Man: Versus**, **Mr. Do!: Battle**,
    and **Super Off Road**, **Rock n' Roll Racing** and **Top Gear 2** (alone, you race the computer). Three or four players get two screens at once.
  - Two on the same side, scored separately: **Golden Axe 1, 2 and 3: Team**, **Altered Beast: Team**, and the **: Team** versions of Streets of Rage 2,
    The Hyperstone Heist, Gunstar Heroes, Sunset Riders, Snow Bros, Super Smash TV, World of Illusion, ToeJam & Earl 2,
    Turtles in Time, Contra III, Zombies Ate My Neighbors, Wild Guns, Joe & Mac, Pocky & Rocky, Power Rangers, Final Fight 2 and 3,
    Captain Commando, Knights of the Round, The King of Dragons, Super Double Dragon, Sonic Blast Man II, Battletoads in Battlemaniacs,
    Ms. Pac-Man and Pop'n TwinBee. These also split into two screens.
  - 2 players only: **Super Bomberman: Co-op** and **Donkey Kong Country 1, 2 and 3: Team**, where you play one Kong each and
    Select tags your partner in.
- **Difficulty** limits the match to easy, medium or hard levels. Ratings live in `challenges/difficulty.ts`.
- **Category** limits it to one kind of game, such as racing or platformers. **Multiplayer** means the shared-screen rounds.
  A game can be in several: the list is `challenges/categories.ts`.
- To try one level over and over, open **Test one level** at the bottom of the lobby. A link can pick it for you:
  http://localhost:4646/?level=beast-swamp. Level names for the link are the `id`s in `challenges/games/`.
- `npm start` on another port: set the `PORT` environment variable. Phones use the next port up, or `PHONE_PORT`.

## House rules

Extras that change how a match goes. Each has a switch in the lobby, **Turn all off** gives the plain game, and the browser remembers.

- **Twist rounds**: now and then a round is mirrored, upside down, in a spotlight, has blackouts, or gives everyone one life.
- **Hot potato**: now and then everyone shares one game and passes it on every ten seconds or so. You keep what you score on your turn.
- **Last place picks**: every other round, whoever is behind chooses the next game out of three.
- **Double finale**: the last round is worth twice as much.
- **Vote for favorites**: games with thumbs up come up more often, and ones with thumbs down less.
- **Ghosts**: when you play alone, the record holder's run plays along on a small screen. Only for records set since ghosts were added.
- **Teams**: players 1 and 2 against 3 and 4, with scores added together. This one starts switched off.

Twist and hot potato rounds don't count for the leaderboards. To try one, choose it beside the level under **Test one level**.
[docs/party-rules.md](docs/party-rules.md) has the details.

## Races

Entries ending in **: Race** are the same levels with one goal: get to the end first. Everyone has two minutes. Once someone finishes,
the rest get 15 seconds. Dying puts you back at the last safe spot, not the start. Nobody finishing is fine: whoever got furthest wins.
Pick **Race to the end** under Category to play only these, or untick them to leave them out.

## Leaderboards

Every level keeps its ten best scores, separately for each round length. The top five show after each round, and all of them are under
**Leaderboards** in the lobby. Choose **Add your name** in your seat to play under your initials, or wait to be asked after the match if you make
a board. Each name appears once, with its best score. On a shared screen, scores against the computer don't count, unless you're playing alone.

## Voting on games

After a round, press **up** or **down** on the d-pad to vote on the game you just played. Votes show beside each game under **Choose games**.
**Voted down** there lists the games and single levels with more votes against than for, worst first, and can leave them all out at once. One bad level is listed by itself, not its whole game.
Nothing is removed by votes alone, and anything left out can be ticked again under **Left out**.

Scores and votes are saved in `data/records.json`, and ghosts in `data/ghosts/`. Neither is ever committed.

## Stickers

Rounds and matches hand out stickers, for things like a photo finish, a comeback or the most button presses. The **Sticker book** in the
lobby shows them all. It's one book for everyone who plays in that browser, and computer players don't fill it. Testing one level
doesn't earn any. The list and the rules are in `web/src/rules/awards.ts`.

## What's open to your network

Nothing, until someone chooses **Use a phone**. Then a second server starts that has only the gamepad page, and needs the four-letter
code to connect. It stops with the game, or on **Done** if no phone is connected. Your games and settings can only be reached from this computer.

## Scoring

Best score in a round earns 1000, everyone else a proportional share. Solo, you play against the best score on the level's leaderboard.
Dying puts you back at the start of the level with your points kept.

## Adding games

Drop the file into `games/`, or any folder inside it. A ROM needs at least one *challenge*: a starting point, and where the game keeps its score in memory.

- **Built in** (one file per game or series in `challenges/games/`).
  SNES: Super Mario All-Stars + World, Super R-Type, Super Empire Strikes Back,
  Super Ninja Boy, Final Fight Guy, Gradius III, Zelda: A Link to the Past, Mortal Kombat 3, NBA Jam, Paperboy 2,
  Donkey Kong Country 1-3, Earthworm Jim 1-2, Street Fighter II, Super Bomberman, We're Back!, Buster Busts Loose,
  Tiny Toon Wacky Sports, Super Mario Kart, Bust-A-Move, Contra III, F-Zero, Joe & Mac, Kirby Super Star, The Lion King, Mega Man X,
  Mighty Morphin Power Rangers: The Movie, Pocky & Rocky, Rock n' Roll Racing, Super Bomberman 2, Super Buster Bros.,
  Super Castlevania IV, Super Off Road, Super Punch-Out!!, Teenage Mutant Ninja Turtles IV, Tetris Attack, Uniracers, Wild Guns,
  Zombies Ate My Neighbors, Aero Fighters, Arkanoid: Doh It Again, Battletoads in Battlemaniacs, Biker Mice from Mars, Captain Commando,
  Final Fight 2, Final Fight 3, Knights of the Round, The King of Dragons, Magic Sword, Mr. Do!, Ms. Pac-Man, The Ninja Warriors, Parodius,
  Pop'n TwinBee, Sonic Blast Man II, Street Racer, Super Chase H.Q., Super Double Dragon, Top Gear 2.
  Genesis: Sonic the Hedgehog 1-3, Sonic 3D Blast, Sonic Spinball, Golden Axe 1-3, Altered Beast, Arcade Classics,
  ACME All-Stars, Aladdin, Castle of Illusion, Dashin' Desperadoes, Dynamite Headdy, Gunstar Heroes, Mean Bean Machine, Mega Bomberman,
  Micro Machines 2, Ristar, Rocket Knight Adventures, Snow Bros, Sonic & Knuckles, Streets of Rage 2, Sunset Riders, Super Smash TV,
  The Hyperstone Heist, ToeJam & Earl in Panic on Funkotron, Vectorman, World of Illusion.
  Matched by the checksum of the game inside, zipped or not, so a different region or revision won't match.
- **Your own**: use the studio (http://localhost:4646/studio.html). Play to a starting point, tell it the score you see
  on screen a couple of times, save. These live in `data/custom/`, also not committed.

- **With Claude Code**: ask it to "add challenges for" a game you've put in `games/`. The `add-challenge` skill in
  `.claude/skills/` walks it through finding the levels and the score, and testing them. It's a good guide for people too.

Games without a score pay for something else: damage in the fighting games and Golden Axe, distance in Super Mario Kart,
Top Gear 2, Street Racer and Biker Mice from Mars, new ground
covered in Earthworm Jim, Aladdin, World of Illusion, Dynamite Headdy and ToeJam & Earl. The Sonic games pay for new ground on top of score and rings.

[docs/game-wishlist.md](docs/game-wishlist.md) is a running list of games that would suit this.

## How it works

| Part | Where |
| --- | --- |
| **Used by the server and the pages** | `shared/` |
| Emulators: snes9x and Genesis Plus GX libretro cores in WebAssembly, one of each per player | `emulator.ts` |
| What differs between consoles | `systems.ts` |
| Level format | `level.ts` |
| Score reading, level setup | `challenge.ts` |
| Everything the pages can ask the server for, and the answers | `api.ts` |
| **Levels** | `challenges/` |
| Built-in challenges, one file per game | `games/` |
| Their difficulty, categories and loudness | `difficulty.ts`, `categories.ts`, `volume.ts` |
| Shorthand for writing them | `helpers.ts` |
| **Pages** | `web/src/` |
| One script per page | `game.ts`, `setup.ts`, `studio.ts`, `phone.ts` |
| The lobby: seats, the list of games, leaderboards and stickers | `lobby/` |
| A match: seating, briefing, the round itself, results | `match/` |
| Rotation and points, stickers, special rounds, teams, and where racers restart | `rules/` |
| Who's playing, their names and scores, and the lobby's settings | `party/` |
| Controllers, phones, menus, sound and screens | `devices/` |
| Page building, QR codes, calling the server | `ui/` |
| **Server** | `server.ts`, `server/` |
| Finding games, building starting points | `library.ts`, `games.ts`, `build-state.ts` |
| Leaderboards and votes, and the runs ghosts play | `records.ts`, `ghosts.ts` |
| Phones as controllers | `phones.ts`, `socket.ts` |
| **Tools for mapping a new game** | `scripts/` |
| **Tests, one file per subject** | `test/` |
| The pages, played in a browser with a made-up game and server | `test/pages/` |

Built-in starting points are stored as controller inputs, and replayed on your own ROM to produce the save state.

It's all TypeScript. Node runs the server and the tools straight from their source, and `npm start` has [Vite](https://vite.dev) build the pages
in `web/` into `dist/` first. `shared/` is used by both sides.

| Command | What it does |
| --- | --- |
| `npm start` | Builds the pages and starts the game |
| `npm run dev` | The same for working on it: changes to the pages show up at once, and the server restarts when its own files or a level change. The phone page is the exception: restart to see changes to it |
| `npm run typecheck` | Checks the types, including every field of every level |
| `npm run lint` | Looks for likely mistakes with ESLint |
| `npm test` | Runs every test, in about half a minute: the rules, and the pages in a hidden Chrome or Edge |
| `npm test -- --project rules` | Just the rules, in about a second |
| `npm run check` | Plays the levels, see below |
| `npm run tool scripts/<name>.ts` | Runs one of the tools |

`npm run check` has a bot play every level that changed since it was last checked, and
makes sure that everyone on a shared screen is in control. It also says when a level goes differently than last time, so after a change
to the scoring or the emulator it shows what that affected. `npm run check <id pattern> <folder>` checks just those levels, and saves pictures of them.

Add `?quick` to the game's address to try out a whole match in about half a minute: rounds last five seconds, and no scores, votes or
stickers are kept. It goes with the others: http://localhost:4646/?quick&bots=3. To test saving too, run a second server with its own
port and scores file, set by the environment variables `PORT` and `RECORDS`.

`npm run tool scripts/volume.ts` measures how loud each game is, so they can all be played equally loud.

Both emulator cores are licensed for **non-commercial use only**.

## Plans

[Arcade games](docs/more-systems.md), and [other ideas](docs/party-rules.md#later)
