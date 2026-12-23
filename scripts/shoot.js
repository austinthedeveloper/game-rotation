// Contact sheet of a ROM being driven by setup steps, plus an optional RAM search.
// node scripts/shoot.js '<json>'
// { rom, out, every, steps: [setup], then: [more steps, captured], find: [values], watch: ["0dbe"] }
import { boot, Sheet } from './lab.js';
import { runSetup, findValue } from '../public/js/challenge.js';

const o = JSON.parse(process.argv[2]);
const emu = await boot(o.rom);
runSetup(emu, o.steps);
const sheet = new Sheet();
let n = 0;
runSetup(emu, o.then ?? ['1'], () => {
  if (n++ % (o.every ?? 60) === 0) {
    sheet.add(emu);
    if (o.watch) console.log(n, o.watch.map((a) => `${a}=${emu.ram[parseInt(a, 16)].toString(16)}`).join(' '));
  }
});
sheet.add(emu);
for (const v of o.find ?? []) console.log(o.out, v, JSON.stringify(findValue(emu.ram, v).slice(0, 25)));
sheet.save(o.out);
