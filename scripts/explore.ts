// Plays a ROM headlessly and shows what happened: a contact sheet of screenshots, plus the
// console's memory at each one for scripts/find.ts to search.
//
// npm run tool scripts/explore.ts <a file holding json>, or node --experimental-strip-types scripts/explore.ts '<json>'
//   rom    part of the file name in games/
//   out    where to write: <out>.png and <out>.ram
//   pads   controllers plugged in (default 1)
//   steps  setup steps played first, unseen. Their end point is cached, so trying things from there is quick
//   then   setup steps to watch
//   every  frames between screenshots (default 60)
//   skip   frames of `then` to play before the first screenshot
//   bot    { seconds, move: "right right left up", press: "b y", always: "b", pads: [1, 2], seed }: random play
//          after `then`, see shared/bot.ts
//   watch  ["0dbe"]: prints these bytes at each screenshot
//   cols   screenshots per row (default 6)
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { boot, ROOT, Sheet, shot } from './lab.ts';
import type { BotStyle, SetupStep } from '../shared/types.ts';
import { computerPlayer, seeded } from '../shared/bot.ts';
import { runSetup } from '../shared/challenge.ts';

const arg = process.argv[2] ?? '';
interface Options {
  rom?: string; out?: string; pads?: number; steps?: SetupStep[]; then?: SetupStep[]; every?: number; skip?: number;
  bot?: BotStyle & { seconds: number; pads?: number[]; seed?: number }; watch?: string[]; cols?: number;
}
const o = JSON.parse(arg.trim().startsWith('{') ? arg : fs.readFileSync(arg, 'utf8')) as Options;
const { rom, out, pads = 1, steps = [], then = [], every = 60, skip = 0, bot, watch = [], cols = 6 } = o;
if (!rom || !out) throw new Error('Needs at least "rom" and "out"');

const emu = await boot(rom, pads);
if (steps.length) {
  const cache = path.join(ROOT, 'data', 'lab');
  const file = path.join(cache, `${crypto.createHash('sha1').update(JSON.stringify([rom, pads, steps])).digest('hex')}.state`);
  if (fs.existsSync(file)) emu.loadState(fs.readFileSync(file));
  else {
    emu.skipVideo = true;
    runSetup(emu, steps);
    emu.skipVideo = false;
    fs.mkdirSync(cache, { recursive: true });
    fs.writeFileSync(file, emu.saveState());
  }
}

const sheet = new Sheet(cols);
const memory: Buffer[] = [];
let frame = 0;
function snap() {
  const tile = memory.length;
  sheet.add(shot(emu));
  memory.push(Buffer.from(emu.ram));
  if (watch.length) console.log(`tile ${tile}, frame ${frame}: ${watch.map((a) => `${a}=${emu.ram[parseInt(a, 16)].toString(16).padStart(2, '0')}`).join(' ')}`);
}
runSetup(emu, then, () => { if (++frame > skip && (frame - skip - 1) % every === 0) snap(); });
if (bot) {
  const players = (bot.pads ?? [1]).map((pad) => ({ pad, next: computerPlayer({ ...bot, random: seeded((bot.seed ?? 1) + pad) }) }));
  for (let f = 0; f < bot.seconds * 60; f++) {
    for (const p of players) emu.inputs[p.pad - 1] = p.next();
    emu.runFrame();
    if (++frame > skip && (frame - skip - 1) % every === 0) snap();
  }
}
if (!frame) emu.runFrame();
snap();
sheet.save(`${out}.png`);
fs.writeFileSync(`${out}.ram`, Buffer.concat(memory));
fs.writeFileSync(`${out}.ram.json`, JSON.stringify({ size: memory[0].length }));
console.log(`${memory.length} tiles, numbered from 0 left to right, top to bottom`);
