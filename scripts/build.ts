// Prepares levels' starting points, and shows them on one contact sheet. Without a pattern it also deletes starting points
// left over from older versions of a level.
// npm run tool scripts/build.ts [id pattern] [out.png]
import fs from 'node:fs';
import path from 'node:path';
import { build, failed, inParallel, isTool, levels, myLibrary, open, type Job } from './lab.ts';
import { Sheet, shot, type Shot } from './sheet.ts';
import builtIn from '../challenges/index.ts';
import { STATES } from '../server/library.ts';

export async function run(job: Job) {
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
    await inParallel<Job, { shots: Shot[] }>(import.meta.url, ready, (r, { c }) => { if (failed(r)) console.log(`${c.id}: ${r.error}`); else sheet.add(...r.shots); });
    sheet.save(out);
    for (let i = 0; i < ready.length; i += 6) console.log(ready.slice(i, i + 6).map((j) => j.c.id).join(' '));
  }
}
