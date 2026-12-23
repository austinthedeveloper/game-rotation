// Verifies challenges: from the real start state, a bot plays with the real ScoreKeeper.
// node scripts/check.js <out dir> [id filter] [shard/shards]
import fs from 'node:fs';
import { boot, Sheet } from './lab.js';
import { Library } from '../server/library.js';
import { ScoreKeeper, readValue } from '../public/js/challenge.js';
import { BIT } from '../public/js/emulator.js';

const [out, filter = '', shard = '0/1'] = process.argv.slice(2);
const [k, n] = shard.split('/').map(Number);
const lib = new Library();
const roms = lib.roms();
const { default: all } = await import('../challenges/index.js');
const list = all.filter((c) => c.id.includes(filter) && roms.some((r) => r.id === c.rom)).filter((_, i) => i % n === k);
const sheet = new Sheet(6);
for (const c of list) {
  const file = lib.stateFile(c);
  if (!fs.existsSync(file)) { console.log(`${c.id}: NOT BUILT`); continue; }
  const emu = await boot(roms.find((r) => r.id === c.rom).file.split(/[\\/]/).pop());
  const state = fs.readFileSync(file);
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  emu.loadState(state);
  const keeper = new ScoreKeeper(c);
  keeper.sync(emu.ram);
  let input = 0, left = 0;
  for (let f = 0; f < 2700; f++) {
    if (left-- <= 0) {
      const r = rnd();
      input = (r < 0.62 ? BIT.right : r < 0.75 ? BIT.left : r < 0.85 ? BIT.up : r < 0.95 ? BIT.down : 0) | (rnd() < 0.6 ? BIT.b : 0);
      left = 5 + Math.floor(rnd() * 25);
    }
    emu.input = input | (f % 8 < 4 ? BIT.y : 0);
    emu.runFrame();
    if (keeper.update(emu.ram)) { emu.loadState(state); keeper.sync(emu.ram); }
    if (f % 540 === 0) sheet.add(emu);
  }
  sheet.add(emu);
  console.log(`${c.id}: points ${keeper.points}, deaths ${keeper.deaths}, wins ${keeper.wins}, on-screen score now ${readValue(emu.ram, c.score)}`);
}
sheet.save(`${out}/check-${k}.png`);
