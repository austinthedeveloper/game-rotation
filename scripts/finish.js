// Proves races can be finished: plays each one by trying inputs and rewinding, with the real rules, until it gets to the end.
// node scripts/finish.js <out folder> <id pattern> [seconds to try for] [seed]
// Prints the position at the finish (what `finish.to` should be) and saves a contact sheet for each game, one row per race.
import { build, inParallel, isTool, levels, open, sheets, shot } from './lab.js';
import { ScoreKeeper, playerButtons, readValue } from '../public/js/challenge.js';
import { parseScript } from '../public/js/emulator.js';
import { seeded } from '../public/js/bot.js';

const ROW = 8; // screenshots
const mask = (b) => (b ? parseScript(`1:${b}`)[0][1] : 0);
// Where each game keeps how high up the player is, so that upper and lower routes both get explored.
const HEIGHT = { 'smb1-': '0237', 'smw-': '0096', 'sonic1-': 'd00c', 'sonic2-': 'b00c' };
const CELL = 48;
// Signs that a life is already lost, long before the game takes it away.
const DOOMED = { 'smb1-': (ram) => ram[0x0f] === 11 || ram[0xb5] > 1 || ram[0xc1] > 1 };
const weighted = (odds) => Object.entries(odds).flatMap(([keys, n]) => Array(n * 10).fill(mask(keys)));

export async function run({ budget, seed, ...job }) {
  const { c } = job;
  const random = seeded(seed);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const genesis = c.system === 'genesis';
  const moves = weighted(genesis ? { right: 10, 'right+b': 7, left: 1, 'left+b': 1, '': 0.5, down: 1 }
    : { 'right+y': 9, 'right+y+b': 9, 'right+b': 1, 'left+y': 0.6, 'left+y+b': 0.4, '': 0.5 });
  const pressed = playerButtons(c);
  const { emu, state } = await open(job);
  emu.skipVideo = true;
  const place = () => [c.finish.x].flat().reduce((sum, spec) => sum + readValue(emu.ram, spec), 0);
  const height = HEIGHT[Object.keys(HEIGHT).find((p) => c.id.startsWith(p))];
  const tall = () => (height ? readValue(emu.ram, { addr: height, size: genesis ? 2 : height === '0096' ? 2 : 1, order: genesis ? 'be' : 'le' }) : 0);
  const doomed = DOOMED[Object.keys(DOOMED).find((p) => c.id.startsWith(p))] ?? (() => false);
  const from = place();
  const keeper = new ScoreKeeper(c);
  // every place reached so far: the quickest way there, and how often it's been tried from
  const root = { state: emu.saveState(), at: from, frames: 0, tries: 0, inputs: [], before: null };
  const cells = new Map([['start', root]]);
  let end = null;
  let best = from;
  let rounds = 0; // since getting any further
  const started = Date.now();
  while (!end && Date.now() - started < budget * 1000) {
    // mostly from the furthest places, and those tried least
    const list = [...cells.values()].sort((a, b) => b.at - a.at);
    const near = random() < 0.85 ? list.slice(0, 8 + Math.floor(rounds++ / 12)) : list;
    const base = Array.from({ length: 3 }, () => pick(near)).sort((a, b) => a.tries - b.tries)[0];
    base.tries++;
    emu.loadState(base.state);
    keeper.sync(emu.ram);
    let inputs = [];
    let last = base;
    let held = 0;
    let left = 0;
    for (let f = 1; f <= 120; f++) {
      if (left-- <= 0) { held = pressed(pick(moves)); left = 6 + Math.floor(random() * 45); }
      inputs.push(held);
      emu.input = held;
      emu.runFrame();
      const event = keeper.update(emu.ram);
      if (event === 'finished') { end = { at: place(), inputs, before: last }; break; }
      if (event || doomed(emu.ram)) break;
      if (f % 15) continue;
      const at = place();
      const key = `${Math.floor(at / CELL)},${Math.floor(tall() / CELL)}`;
      const old = cells.get(key);
      const frames = last.frames + inputs.length;
      if (old && old.frames <= frames) continue;
      last = { state: emu.saveState(), at, frames, tries: 0, inputs, before: last };
      inputs = [];
      cells.set(key, last);
      if (at > best) { best = at; rounds = 0; }
    }
  }
  const path = [];
  for (let p = end ?? [...cells.values()].sort((a, b) => b.at - a.at)[0]; p; p = p.before) path.unshift(p);
  // play it again from the start, this time to look at
  emu.loadState(state);
  emu.skipVideo = false;
  const replay = new ScoreKeeper(c);
  replay.sync(emu.ram);
  const flat = path.flatMap((p) => p.inputs);
  let event = null;
  const shots = [];
  flat.forEach((held, i) => {
    emu.input = held;
    emu.runFrame();
    event = replay.update(emu.ram) ?? event;
    if (i % Math.ceil(flat.length / (ROW - 1)) === 0) shots.push(shot(emu));
  });
  while (shots.length < ROW) shots.push(shot(emu));
  return { shots, text: `${event === 'finished' ? `finished in ${replay.time.toFixed(1)} s at ${end.at}` : `NOT finished, got to ${best}`} (starts at ${from}, to is ${c.finish.to})` };
}

if (isTool(import.meta.url)) {
  const [out, pattern, budget = 20, seed = 1] = process.argv.slice(2);
  const jobs = await build(levels(pattern, (c) => c.finish));
  const sheet = sheets(out, ROW, 'race-');
  await inParallel(import.meta.url, jobs.map((j) => ({ ...j, budget: Number(budget), seed: Number(seed) })), ({ error, text, shots }, { c }) => {
    console.log(`${c.id}: ${error ?? text}`);
    sheet.add(c.id, shots);
  });
  sheet.done();
}
