// Plays deep into a level by trying random inputs and rewinding on death, then prints the
// winning inputs as a setup script. Gives mid-level starting points without cheating the game.
// node scripts/pathfind.js '{ rom, steps, lives, score, bias, choices: ["up","down",""], turbo: "y", seconds, seed, out, budget }'
import fs from 'node:fs';
import { boot, Sheet, shot } from './lab.js';
import { runSetup, readValue } from '../public/js/challenge.js';
import { parseScript, BUTTONS } from '../public/js/emulator.js';

const o = JSON.parse(process.argv[2]);
const mask = (b) => (b ? parseScript(`1:${b}`)[0][1] : 0);
const SEG = 60;
const emu = await boot(o.rom);
runSetup(emu, o.steps);
let s = (o.seed ?? 1) * 7919;
const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const path = [{ state: emu.saveState(), inputs: [] }];
const startLives = readValue(emu.ram, o.lives);
const choices = o.choices.map(mask);
const t = Date.now();
const alive = () => readValue(emu.ram, o.lives) === startLives;

function attempt(from) {
  emu.loadState(from.state);
  const inputs = [];
  let input = 0, left = 0;
  for (let f = 0; f < SEG; f++) {
    if (left-- <= 0) { input = choices[Math.floor(rnd() * choices.length)]; left = 5 + Math.floor(rnd() * 25); }
    const m = input | mask(o.bias) | (f % 8 < 4 ? mask(o.turbo) : 0);
    inputs.push(m);
    emu.input = m;
    emu.runFrame();
  }
  if (!alive()) return null;
  return { state: emu.saveState(), inputs, value: readValue(emu.ram, o.score) };
}

let fails = 0;
let furthest = 0;
while (path.length <= o.seconds && Date.now() - t < (o.budget ?? 45) * 1000) {
  const tries = [0, 1, 2].map(() => attempt(path.at(-1))).filter(Boolean);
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
const steps = [];
for (let i = 0; i < flat.length;) {
  let j = i;
  while (j < flat.length && flat[j] === flat[i]) j++;
  const names = BUTTONS.filter((_, b) => flat[i] & (1 << b)).join('+');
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
const same = readValue(check.ram, o.score) === (path.at(-1).value ?? 0) && readValue(check.ram, o.lives) === startLives;
console.log(`${o.out.split('/').pop()}: reached ${path.length - 1}s, score ${path.at(-1).value}, replay ${same ? 'matches' : 'DIVERGED'}`);
