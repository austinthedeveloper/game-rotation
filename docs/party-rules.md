# House rules, and ideas for later

Things that make a match feel different each time. Each house rule has its own switch in the lobby, and the browser remembers it.
**Turn all off** gives the plain game: same level, same clock, highest score wins.

## The house rules

| Rule | At first | What it does |
| --- | --- | --- |
| Twist rounds | On | Every two or three rounds, a surprise: a mirrored or upside-down picture, a spotlight, blackouts, or one life only |
| Hot potato | On | Some of those rounds are one game that everyone shares, passed on about every ten seconds. Needs two players |
| Last place picks | On | Every other round, and always before the last, whoever is behind chooses the next game out of three |
| Double finale | On | The last round is worth twice as much. Needs two players |
| Vote for favorites | On | Games with more thumbs up come up more often, and ones with thumbs down less often |
| Ghosts | On | Playing alone, the record holder's run plays along beside yours |
| Teams | Off | Players 1 and 2 against 3 and 4, with scores added together. Needs exactly four |

Decisions behind them:

- **Never in the first round.** People should settle in first.
- **Twists and hot potato stay off the leaderboards.** Their scores can't be compared with a normal round's.
- **Shared screens only get blackouts.** Mirroring one would swap the left player with the right, and a spotlight would favor somebody.
- **Mirrored swaps left and right on the controller too**, so pushing right still goes right on the screen.
- **Hot potato turns are equally long**, so they're about ten seconds rather than exactly that, and a different player starts each time.
- **Votes nudge, they don't decide.** The best liked games are 8 times as likely as one without votes, and the least liked an eighth.
  Nothing disappears unless you untick it.
- **In teams, partners sit together in co-op games and opposite each other in versus games.**
- **A ghost is a recording of button presses**, not a video. It's kept with the scores in `data/`, and only from runs since ghosts were added.
  It's thrown away when a level's starting point or the emulator changes, because it wouldn't match any more.

To add a twist, add a line to `TWISTS` in `web/src/rules/rounds.ts`, and its effect in `match/round.ts` or `style.css`.

## Later

- **Arcade games.** See [more-systems.md](more-systems.md). Needs an emulator we'd have to build, and picky ROM sets.
- **6 to 8 players.** Suits an ultrawide screen. Not started.

Decided against: instant replays, and playing online.
