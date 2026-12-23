// Verifies challenges: from the real start state, a bot plays with the real ScoreKeeper.
// node scripts/check.js <out folder> [id pattern] [shard/shards] [seconds]
// Prints points, deaths and wins, and saves a contact sheet with one row per challenge.
// Run several shards at once to go faster: 0/3, 1/3 and 2/3.
import fs from 'node:fs';
import { boot, challengesFor, Sheet } from './lab.js';
import { ScoreKeeper, playerButtons, readValue } from '../public/js/challenge.js';
import { computerPlayer, seeded } from '../public/js/bot.js';

const [out, filter = '', shard = '0/1', seconds = 45] = process.argv.slice(2);
const [k, n] = shard.split('/').map(Number);
const { library, list: all, fileOf } = challengesFor(filter);
const list = all.filter((_, i) => i % n === k);
const sheet = new Sheet(6);
for (const c of list) {
  const file = library.stateFile(c);
  if (!fs.existsSync(file)) { console.log(`${c.id}: not built yet, run scripts/build.js`); continue; }
  const emu = await boot(fileOf(c), c.pads);
  const state = fs.readFileSync(file);
  emu.loadState(state);
  const seats = c.seats ?? [{ pad: 1 }];
  const keepers = seats.map((s) => new ScoreKeeper({ ...c, ...s }));
  const sync = () => keepers.forEach((k) => k.sync(emu.ram));
  sync();
  const bots = seats.map(({ pad }) => computerPlayer({ ...c.bot, random: seeded(pad) }));
  const pressed = playerButtons(c);
  const frames = seconds * 60;
  const events = [];
  for (let f = 0; f < frames; f++) {
    seats.forEach(({ pad }, i) => { emu.inputs[pad - 1] = pressed(bots[i]()); });
    emu.runFrame();
    const now = keepers.map((k) => k.update(emu.ram));
    if (now.some(Boolean)) { events.push(`${now.join('/')}@${Math.round(f / 60)}s`); emu.loadState(state); sync(); }
    if (f % (frames / 5) === 0) sheet.add(emu);
  }
  sheet.add(emu);
  const shown = seats.map((s) => [s.score ?? c.score ?? []].flat().map((spec) => readValue(emu.ram, spec)).join('+'));
  const all = (key) => keepers.map((k) => k[key]).join('/');
  console.log(`${c.id}: points ${all('points')}, deaths ${all('deaths')}, wins ${all('wins')}, on-screen score now ${shown.join('/')} ${events.join(' ')}`);
}
fs.mkdirSync(out, { recursive: true });
if (list.length) sheet.save(`${out}/check-${k}.png`);
