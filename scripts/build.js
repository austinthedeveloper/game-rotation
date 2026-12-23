// Prepares every challenge's starting point, and shows them on one contact sheet. Without a pattern it also deletes
// starting points left over from older versions of a challenge.
// node scripts/build.js [id pattern] [out.png]
import fs from 'node:fs';
import path from 'node:path';
import { boot, challengesFor, Sheet } from './lab.js';
import builtIn from '../challenges/index.js';
import { STATES } from '../server/library.js';

const [pattern, out] = process.argv.slice(2);
const { library, list, fileOf } = challengesFor(pattern);
const wanted = new Set(list.map((c) => c.id));
let status;
do {
  await new Promise((r) => { setTimeout(r, 300); });
  status = library.list().challenges.filter((c) => wanted.has(c.id));
} while (status.some((c) => !c.ready && !c.error && !c.missing));
const count = (key) => status.filter((c) => c[key]).length;
console.log(`${count('ready')} ready, ${count('error')} failed, ${count('missing')} waiting for chip data`);
for (const c of status) if (c.error) console.log(`${c.id}: ${c.error}`);

if (!pattern) {
  // levels whose setup has changed get a new file, so clear out the ones nothing uses any more
  const used = new Set(builtIn.map((c) => path.basename(library.stateFile(c))));
  const old = fs.readdirSync(STATES).filter((f) => f.endsWith('.state') && !used.has(f));
  for (const f of old) fs.rmSync(path.join(STATES, f));
  if (old.length) console.log(`Removed ${old.length} out-of-date starting points`);
}

if (out) {
  const sheet = new Sheet(6);
  const ready = new Set(status.filter((c) => c.ready).map((c) => c.id));
  const row = [];
  for (const c of list.filter(({ id }) => ready.has(id))) {
    const emu = await boot(fileOf(c), c.pads);
    emu.loadState(fs.readFileSync(library.stateFile(c)));
    emu.runFrame();
    sheet.add(emu);
    if (row.push(c.id) === 6) console.log(row.splice(0).join(' '));
  }
  if (row.length) console.log(row.join(' '));
  sheet.save(out);
}
