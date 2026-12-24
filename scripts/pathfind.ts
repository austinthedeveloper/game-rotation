// Plays deep into a level by trying random inputs and rewinding on death, then prints the
// winning inputs as a setup script. Gives mid-level starting points without cheating the game.
// npm run tool scripts/pathfind.ts <a file holding json>, with the options below
import fs from 'node:fs';
import { boot, readOptions } from './lab.ts';
import { Sheet, shot } from './sheet.ts';
import { seeded } from '../shared/bot.ts';
import { runSetup, readValue } from '../shared/challenge.ts';
import { BIT, BUTTONS, maskOf } from '../shared/buttons.ts';
import type { SetupStep, ValueSpec } from '../shared/level.ts';

interface Options {
  rom: string;
  /** Where to write: <out>.png and <out>.txt. */
  out: string;
  steps: SetupStep[];
  lives: ValueSpec;
  score: ValueSpec;
  /** Buttons to pick from at random, such as ["up", "down", ""]. */
  choices: string[];
  /** Buttons always held, and tapped quickly. */
  bias?: string;
  turbo?: string;
  /** How far to get, and how long to try for. */
  seconds: number;
  budget?: number;
  seed?: number;
}
const o = readOptions<Options>(process.argv[2]);
const SEG = 60;
const emu = await boot(o.rom);
runSetup(emu, o.steps);
const random = seeded(o.seed ?? 1);
interface Point { state: Uint8Array; inputs: number[]; value?: number }
const start: Point = { state: emu.saveState(), inputs: [] };
const path = [start]; // never empty: the start stays
const last = () => path.at(-1) ?? start;
const startLives = readValue(emu.ram, o.lives);
const choices = o.choices.map((c) => maskOf(c));
const began = Date.now();
const alive = () => readValue(emu.ram, o.lives) === startLives;

function attempt(from: Point) {
  emu.loadState(from.state);
  const inputs: number[] = [];
  let input = 0, left = 0;
  for (let f = 0; f < SEG; f++) {
    if (left-- <= 0) { input = choices[Math.floor(random() * choices.length)]; left = 5 + Math.floor(random() * 25); }
    const m = input | maskOf(o.bias) | (f % 8 < 4 ? maskOf(o.turbo) : 0);
    inputs.push(m);
    emu.input = m;
    emu.runFrame();
  }
  if (!alive()) return null;
  return { state: emu.saveState(), inputs, value: readValue(emu.ram, o.score) };
}

let fails = 0;
let furthest = 0;
while (path.length <= o.seconds && Date.now() - began < (o.budget ?? 45) * 1000) {
  const tries = [0, 1, 2].map(() => attempt(last())).filter((p) => p !== null);
  if (tries.length) {
    path.push(tries.sort((a, b) => b.value - a.value)[0]);
    if (path.length > furthest) { furthest = path.length; fails = 0; }
  } else {
    // dead end: back up further the longer we stay stuck
    fails++;
    path.length = Math.max(1, path.length - Math.min(2 + Math.floor(fails / 3), 12));
  }
}

// run-length encode, then replay from power-on to prove the script is deterministic
const flat = path.flatMap((p) => p.inputs);
const steps: string[] = [];
for (let i = 0; i < flat.length;) {
  let j = i;
  while (j < flat.length && flat[j] === flat[i]) j++;
  const names = BUTTONS.filter((name) => flat[i] & BIT[name]).join('+');
  steps.push(names ? `${j - i}:${names}` : `${j - i}`);
  i = j;
}
const check = await boot(o.rom);
const sheet = new Sheet(8);
runSetup(check, o.steps);
let n = 0;
if (steps.length) runSetup(check, [steps.join(' ')], () => { if (++n % 300 === 0) sheet.add(shot(check)); });
sheet.add(shot(check));
sheet.save(`${o.out}.png`);
fs.writeFileSync(`${o.out}.txt`, steps.join(' '));
const { value = 0 } = last();
const same = readValue(check.ram, o.score) === value && readValue(check.ram, o.lives) === startLives;
console.log(`${o.out.split('/').pop()}: reached ${path.length - 1}s, score ${value}, replay ${same ? 'matches' : 'DIVERGED'}`);
