// Prepares levels' starting points, and shows them on one contact sheet. Without a pattern it also deletes starting points
// left over from older versions of a level.
// node scripts/build.js [id pattern] [out.png]
import fs from 'node:fs';
import path from 'node:path';
import { build, inParallel, isTool, levels, myLibrary, open, Sheet, shot } from './lab.js';
import builtIn from '../challenges/index.js';
import { STATES } from '../server/library.js';

export async function run(job) {
  const { emu } = await open(job);
  emu.runFrame();
  return { shots: [shot(emu)] };
}

if (isTool(import.meta.url)) {
  const [pattern, out] = process.argv.slice(2);
  const jobs = levels(pattern);
  const ready = await build(jobs);
  console.log(`${ready.length} ready, ${jobs.length - ready.length} not`);

  if (!pattern) {
    // levels whose setup has changed get a new file, so clear out the ones nothing uses any more
    const used = new Set(builtIn.map((c) => path.basename(myLibrary().stateFile(c))));
    const old = fs.readdirSync(STATES).filter((f) => f.endsWith('.state') && !used.has(f));
    for (const f of old) fs.rmSync(path.join(STATES, f));
    if (old.length) console.log(`Removed ${old.length} out-of-date starting points`);
  }

  if (out && ready.length) {
    const sheet = new Sheet(6);
    await inParallel(import.meta.url, ready, (r) => sheet.add(...r.shots));
    sheet.save(out);
    for (let i = 0; i < ready.length; i += 6) console.log(ready.slice(i, i + 6).map((j) => j.c.id).join(' '));
  }
}
