// Random-input bot: earns points so on-screen scores can be matched to RAM addresses.
// node scripts/bot.js '{ rom, out, steps, seeds, frames, every, bias: "right+y", jump: "b" }'
// Writes <out>.png (one row per seed) and <out>-<seed>.ram (work RAM at the end of each run).
import fs from 'node:fs';
import { boot, Sheet } from './lab.js';
import { runSetup } from '../public/js/challenge.js';
import { parseScript } from '../public/js/emulator.js';

const o = JSON.parse(process.argv[2]);
const mask = (b) => (b ? parseScript(`1:${b}`)[0][1] : 0);
const emu = await boot(o.rom);
runSetup(emu, o.steps);
const start = emu.saveState();
const sheet = new Sheet(6);
const frames = o.frames ?? 1200;
for (let seed = 1; seed <= (o.seeds ?? 4); seed++) {
  let s = seed * 7919;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  emu.loadState(start);
  let left = 0;
  let input = 0;
  for (let f = 1; f <= frames; f++) {
    if (left-- <= 0) {
      const r = rnd();
      input = r < 0.75 ? mask(o.bias) : r < 0.85 ? mask('left') : 0;
      if (rnd() < 0.55) input |= mask(o.jump);
      left = 6 + Math.floor(rnd() * 28);
    }
    emu.input = o.turbo && f % 8 < 4 ? input & ~mask(o.turbo) : input;
    emu.runFrame();
    if (f % (frames / 6) === 0) sheet.add(emu);
  }
  if (o.dump) fs.writeFileSync(`${o.out}-${seed}.ram`, emu.ram);
}
sheet.save(`${o.out}.png`);
