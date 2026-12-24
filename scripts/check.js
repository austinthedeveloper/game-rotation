// Checks levels for real: builds them, has a bot play each one with the real scoring, and makes sure that every player on a
// shared screen is in control of something.
//
// node scripts/check.js                         levels that changed since they were last checked
// node scripts/check.js <id pattern> [folder]   these levels, changed or not, with a contact sheet for each game
// node scripts/check.js all [folder]            everything
//
// Results are kept in data/checks.json. The bot plays the same way every time, so a level that now goes differently is
// pointed out: after a change to the scoring or the emulator, that shows what it affected.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { build, inParallel, isTool, levels, open, ROOT, sheets, shot } from './lab.js';
import { ScoreKeeper, playerButtons, readValue, runSetup } from '../public/js/challenge.js';
import { computerPlayer, seeded } from '../public/js/bot.js';
import { coreVersion } from '../server/cores.js';

const SECONDS = 40;
const SHOTS = 5; // and one more at the end

function play(c, emu, state) {
  const seats = c.seats ?? [{ pad: 1 }];
  const keepers = seats.map((s) => new ScoreKeeper({ ...c, ...s }));
  const sync = () => keepers.forEach((k) => k.sync(emu.ram));
  sync();
  const bots = seats.map(({ pad }) => computerPlayer({ ...c.bot, random: seeded(pad) }));
  const pressed = playerButtons(c);
  const frames = SECONDS * 60;
  const events = [];
  const shots = [];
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
  const all = (key) => keepers.map((k) => k[key]);
  const shown = seats.map((s) => [s.score ?? c.score ?? []].flat().map((spec) => readValue(emu.ram, spec)).join('+'));
  return { points: all('points'), deaths: all('deaths'), wins: all('wins'), shown, events, shots };
}

/** The names of players whose controller makes no difference to the picture. */
function idlePlayers(c, emu, state) {
  const PARTS = 12;
  const start = (tag) => {
    emu.loadState(state);
    if (tag) runSetup(emu, ['6:select 150']); // player 1 hands over, in games where partners take turns leading
  };
  const picture = () => emu.pixels.slice(0, emu.width * emu.height);
  const still = {}; // what happens when nobody touches anything, with and without a tag
  const untouched = (tag) => {
    start(tag);
    return Array.from({ length: PARTS }, () => { runSetup(emu, ['48']); return picture(); });
  };
  const responds = (pad, tag) => {
    still[tag] ??= untouched(tag);
    start(tag);
    return still[tag].some((before) => {
      runSetup(emu, [{ pads: [pad], input: '12:right 12:down+b 12:left+y 12:up+a' }]);
      return Buffer.compare(Buffer.from(before.buffer), Buffer.from(picture().buffer)) !== 0;
    });
  };
  return c.seats.filter((s) => !responds(s.pad, false) && !responds(s.pad, true)).map((s) => `${s.name} (controller ${s.pad})`);
}

export async function run(job) {
  const { emu, state } = await open(job);
  const result = play(job.c, emu, state);
  return { ...result, idle: job.c.seats ? idlePlayers(job.c, emu, state) : [] };
}

/** Ignores the kind of line endings, which Git may change when switching branches. */
const hash = (...parts) => parts.reduce((h, p) => h.update(p.replaceAll('\r', '')), crypto.createHash('sha1')).digest('hex');
/** Changes when anything does that could make a level play differently. */
function fingerprints() {
  const engine = ['public/js/challenge.js', 'public/js/emulator.js', 'public/js/systems.js', 'public/js/bot.js', 'server/cores.js']
    .map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8'));
  const rules = hash(...engine, String(play), String(idlePlayers), JSON.stringify([coreVersion, SECONDS]));
  const sorted = (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v);
  return ({ title, goal, group, difficulty, categories, volume, winText, ...plays }) => hash(rules, JSON.stringify(plays, sorted));
}

if (isTool(import.meta.url)) {
  const [pattern, folder] = process.argv.slice(2);
  const FILE = path.join(ROOT, 'data', 'checks.json');
  const known = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {}; // level -> { mark, result, idle }
  const mark = fingerprints();
  const all = levels(pattern === 'all' ? '' : pattern);
  const jobs = pattern ? all : all.filter(({ c }) => known[c.id]?.mark !== mark(c));
  const ready = jobs.length ? await build(jobs) : [];
  const sheet = sheets(folder, SHOTS + 1);
  const bad = [];
  const quiet = [];
  let different = 0;
  await inParallel(import.meta.url, ready, ({ error, points, deaths, wins, shown, events, shots, idle }, { c }) => {
    if (error) { bad.push(c.id); console.log(`${c.id}: ${error}`); return; }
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
