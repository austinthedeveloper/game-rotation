// Built-in challenges: every file in games/ is loaded, so adding a game means adding a file there.
//
// Each file exports a list. Field reference: public/js/challenge.js (runSetup, readValue, ScoreKeeper). Besides those:
//   rom       SHA-1 of the ROM, ignoring a copier header (node scripts/roms.js lists yours)
//   group     the game shown to players; the rotation spreads rounds across groups
//   block     buttons players can't use, such as Start where it opens a menu that could quit the level
//   pads      controllers plugged in, when a level needs more than one
//   seats     who sits where on a shared screen: [{ pad, name, ...their own scoring fields }]
//   pairs     a two-seat level that three or four players can play as two separate fights
//   winText   shown on a win, instead of "Cleared!"
//   bot       how computer players behave here, if the usual run-right-and-mash won't do (public/js/bot.js)
//   firmware  chip data the cartridge needs, see firmware/README.md
// Ratings are in difficulty.js.
import fs from 'node:fs';
import { difficulty } from './difficulty.js';

const folder = new URL('./games/', import.meta.url);
const files = fs.readdirSync(folder).filter((f) => f.endsWith('.js')).sort();
const games = await Promise.all(files.map((f) => import(new URL(f, folder))));

export default games.flatMap((g) => g.default).map((c) => ({ ...c, difficulty: difficulty[c.id] }));
