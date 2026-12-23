// Checks that every player in a shared-screen challenge is really in control of something: presses buttons on one
// controller at a time and looks for a difference on screen.
// node scripts/controllers.js [id pattern] [shard/shards]
import fs from 'node:fs';
import { boot, challengesFor, Sheet } from './lab.js';
import { runSetup } from '../public/js/challenge.js';

const [pattern, shard = '0/1'] = process.argv.slice(2);
const [k, n] = shard.split('/').map(Number);
const { library, list, fileOf } = challengesFor(pattern);
let bad = 0;
const shared = list.filter((c) => c.seats).filter((_, i) => i % n === k);
for (const c of shared) {
  const emu = await boot(fileOf(c), c.pads);
  const state = fs.readFileSync(library.stateFile(c));
  const watch = (pad, tag) => {
    emu.loadState(state);
    if (tag) runSetup(emu, ['6:select 150']); // player 1 hands over, in games where partners take turns leading
    const sheet = new Sheet();
    for (let i = 0; i < 12; i++) {
      runSetup(emu, [pad ? { pads: [pad], input: '12:right 12:down+b 12:left+y 12:up+a' } : '48']);
      sheet.add(emu);
    }
    return sheet.shots;
  };
  const responds = (pad, tag) => {
    const still = watch(null, tag);
    return watch(pad, tag).some((px, i) => px.some((v, j) => v !== still[i][j]));
  };
  const idle = c.seats.filter((s) => !responds(s.pad) && !responds(s.pad, true)).map((s) => `${s.name} (controller ${s.pad})`);
  if (idle.length) { bad++; console.log(`${c.id}: nothing happens for ${idle.join(', ')}`); }
}
console.log(`${shared.length - bad} of ${shared.length} shared-screen challenges respond to every player`);
