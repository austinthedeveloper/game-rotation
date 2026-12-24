// Checks levels for real: builds them, has a bot play each one with the real scoring, and makes sure that every player on a
// shared screen is in control of something.
//
// npm run check                         levels that changed since they were last checked
// npm run check <id pattern> [folder]   these levels, changed or not, with a contact sheet for each game
// npm run check all [folder]            everything
//
// Results are kept in data/checks.json. The bot plays the same way every time, so a level that now goes differently is
// pointed out: after a change to the scoring or the emulator, that shows what it affected.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { build, failed, inParallel, isTool, levels, open, ROOT, type Job } from './lab.ts';
import { sheets, shot, type Shot } from './sheet.ts';
import type { Emulator } from '../shared/emulator.ts';
import type { Challenge, Seat } from '../shared/level.ts';
import { ScoreKeeper, playerButtons, readValue, runSetup } from '../shared/challenge.ts';
import { computerPlayer, seeded } from '../shared/bot.ts';
import { coreVersion } from '../server/cores.ts';

const SECONDS = 40;
const SHOTS = 5; // and one more at the end

function play(c: Challenge, emu: Emulator, state: Uint8Array) {
  const seats: Seat[] = c.seats ?? [{ pad: 1 }];
  const keepers = seats.map((s) => new ScoreKeeper({ ...c, ...s }));
  const sync = () => keepers.forEach((k) => k.sync(emu.ram));
  sync();
  const bots = seats.map(({ pad }) => computerPlayer({ ...c.bot, random: seeded(pad) }));
  const pressed = playerButtons(c);
  const frames = SECONDS * 60;
  const events: string[] = [];
  const shots: Shot[] = [];
  for (let f = 0; f < frames; f++) {
    const wanted = f % (frames / SHOTS) === 0;
    emu.skipVideo = !(wanted || f === frames - 1); // drawing takes a fifth of the time
    seats.forEach(({ pad }, i) => { emu.inputs[pad - 1] = pressed(bots[i]()); });
    emu.runFrame();
    const now = keepers.map((k) => k.update(emu.ram));
    if (now.some(Boolean)) { events.push(`${now.map((e) => e ?? '-').join('/')}@${Math.round(f / 60)}s`); emu.loadState(state); sync(); }
    if (wanted) shots.push(shot(emu));
  }
  shots.push(shot(emu));
  emu.skipVideo = false;
  const all = (key: 'points' | 'deaths' | 'wins') => keepers.map((k) => k[key]);
  const shown = seats.map((s) => [s.score ?? c.score ?? []].flat().map((spec) => readValue(emu.ram, spec)).join('+'));
  return { points: all('points'), deaths: all('deaths'), wins: all('wins'), shown, events, shots };
}

/** The names of players whose controller makes no difference to the picture. */
function idlePlayers(seats: Seat[], emu: Emulator, state: Uint8Array) {
  const PARTS = 12;
  const start = (tag: boolean) => {
    emu.loadState(state);
    if (tag) runSetup(emu, ['6:select 150']); // player 1 hands over, in games where partners take turns leading
  };
  const picture = () => emu.pixels.slice(0, emu.width * emu.height);
  const still = new Map<boolean, Uint32Array[]>(); // what happens when nobody touches anything, with and without a tag
  const untouched = (tag: boolean) => {
    start(tag);
    return Array.from({ length: PARTS }, () => { runSetup(emu, ['48']); return picture(); });
  };
  const responds = (pad: number, tag: boolean) => {
    const befores = still.get(tag) ?? untouched(tag);
    still.set(tag, befores);
    start(tag);
    return befores.some((before) => {
      runSetup(emu, [{ pads: [pad], input: '12:right 12:down+b 12:left+y 12:up+a' }]);
      return Buffer.compare(Buffer.from(before.buffer), Buffer.from(picture().buffer)) !== 0;
    });
  };
  return seats.filter((s) => !responds(s.pad, false) && !responds(s.pad, true)).map((s) => `${s.name} (controller ${s.pad})`);
}

export async function run(job: Job) {
  const { emu, state } = await open(job);
  const result = play(job.c, emu, state);
  return { ...result, idle: job.c.seats ? idlePlayers(job.c.seats, emu, state) : [] };
}

/** Ignores the kind of line endings, which Git may change when switching branches. */
const hash = (...parts: string[]) => parts.reduce((h, p) => h.update(p.replaceAll('\r', '')), crypto.createHash('sha1')).digest('hex');
/** Changes when anything does that could make a level play differently. */
function fingerprints() {
  const engine = ['shared/buttons.ts', 'shared/challenge.ts', 'shared/emulator.ts', 'shared/systems.ts', 'shared/bot.ts', 'server/cores.ts']
    .map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8'));
  const rules = hash(...engine, String(play), String(idlePlayers), JSON.stringify([coreVersion, SECONDS]));
  const sorted = (_: string, v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v);
  return ({ title, goal, group, difficulty, categories, volume, winText, ...plays }: Challenge) => hash(rules, JSON.stringify(plays, sorted));
}

if (isTool(import.meta.url)) {
  const [pattern, folder] = process.argv.slice(2);
  const FILE = path.join(ROOT, 'data', 'checks.json');
  const known = (fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {}) as Record<string, { mark: string | null; result: string }>; // by level
  const mark = fingerprints();
  const all = levels(pattern === 'all' ? '' : pattern);
  const jobs = pattern ? all : all.filter(({ c }) => known[c.id]?.mark !== mark(c));
  const ready = jobs.length ? await build(jobs) : [];
  const sheet = sheets(folder, SHOTS + 1);
  const bad: string[] = [];
  const quiet: string[] = [];
  let different = 0;
  await inParallel<Job, Awaited<ReturnType<typeof run>>>(import.meta.url, ready, (r, { c }) => {
    if (failed(r)) { bad.push(c.id); console.log(`${c.id}: ${r.error}`); return; }
    const { points, deaths, wins, shown, events, shots, idle } = r;
    sheet.add(c.id, shots);
    const result = `points ${points.join('/')}, deaths ${deaths.join('/')}, wins ${wins.join('/')}`;
    const before = known[c.id]?.result;
    if (idle.length) bad.push(c.id);
    if (!points.some((p) => p > 0)) quiet.push(c.id);
    if (before && before !== result) different++;
    console.log(`${c.id}: ${result}, on-screen score now ${shown.join('/')} ${events.join(' ')}`
      + `${before && before !== result ? `\n  DIFFERENT, was ${before}` : ''}${idle.length ? `\n  NOTHING HAPPENS for ${idle.join(', ')}` : ''}`);
    known[c.id] = { mark: idle.length ? null : mark(c), result }; // something wrong gets checked again next time
  });
  sheet.done();
  fs.writeFileSync(FILE, JSON.stringify(known, null, 1));
  console.log(`${ready.length} checked${pattern ? '' : `, ${all.length - jobs.length} unchanged`}, ${different} went differently, ${bad.length + jobs.length - ready.length} with problems${bad.length ? `: ${bad.join(', ')}` : ''}`);
  if (quiet.length) console.log(`The bot never scored in ${quiet.join(', ')}. It may just be stuck, so make sure of the score another way`);
  if (bad.length || ready.length < jobs.length) process.exitCode = 1;
}
