// Measures how loud each game is and rewrites challenges/volume.js, so no game stands out when the rotation moves on.
// Run it after adding a game. Only games you have the ROM for are measured, the rest keep their number.
// node scripts/volume.js
import fs from 'node:fs';
import os from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { boot, challengesFor } from './lab.js';
import { volume as before } from '../challenges/volume.js';
import { playerButtons } from '../public/js/challenge.js';
import { computerPlayer, seeded } from '../public/js/bot.js';

const LEVELS = 4; // per game, spread over its list
const SECONDS = 20;

/** Average loudness (RMS) and highest peak while a bot plays, from 0 to 1. */
async function measure(rom) {
  const { library, list, fileOf } = challengesFor();
  const levels = list.filter((c) => c.rom === rom && fs.existsSync(library.stateFile(c)));
  const step = Math.max(1, levels.length / LEVELS);
  let sum = 0, count = 0, peak = 0;
  for (let i = 0; i < levels.length; i += step) {
    const c = levels[Math.floor(i)];
    const emu = await boot(fileOf(c), c.pads);
    emu.loadState(fs.readFileSync(library.stateFile(c)));
    emu.skipVideo = true;
    emu.onAudio = (samples) => {
      for (const s of samples) { sum += s * s; peak = Math.max(peak, Math.abs(s)); }
      count += samples.length;
    };
    const bot = computerPlayer({ ...c.bot, random: seeded(1) });
    const pressed = playerButtons(c);
    for (let f = 0; f < SECONDS * 60; f++) { emu.inputs[0] = pressed(bot()); emu.runFrame(); }
  }
  return { rom, rms: Math.sqrt(sum / count) / 32768, peak: peak / 32768 };
}

if (!isMainThread) {
  for (const rom of workerData) parentPort.postMessage(await measure(rom));
} else {
  const { list } = challengesFor();
  const names = new Map(list.map((c) => [c.rom, c.group]).reverse());
  const roms = [...names.keys()];
  const workers = Math.min(roms.length, Math.max(1, os.availableParallelism() - 2));
  const found = [];
  await Promise.all(Array.from({ length: workers }, (_, k) => new Promise((resolve, reject) => {
    new Worker(new URL(import.meta.url), { workerData: roms.filter((_, i) => i % workers === k) })
      .on('message', (m) => found.push(m)).on('error', reject).on('exit', resolve);
  })));
  const heard = found.filter((f) => f.rms > 0.001); // a game with no sound to speak of is left alone
  const middle = heard.map((f) => f.rms).sort((a, b) => a - b)[heard.length >> 1];
  const volume = { ...before };
  for (const { rom, rms, peak } of heard) {
    // quiet games are only turned up as far as their loudest moment allows
    volume[rom] = +Math.min(2.5, Math.max(0.3, Math.min(middle / rms, 1 / peak))).toFixed(2);
    console.log(`${names.get(rom)}: loudness ${rms.toFixed(3)}, peak ${peak.toFixed(2)}, volume ${volume[rom]}`);
  }
  const lines = Object.keys(volume).sort((a, b) => (names.get(a) ?? '').localeCompare(names.get(b) ?? ''))
    .map((rom) => `  '${rom}': ${volume[rom]},${names.has(rom) ? ` // ${names.get(rom)}` : ''}\n`);
  fs.writeFileSync(new URL('../challenges/volume.js', import.meta.url),
    `// How much to turn each game up or down, by ROM, so they all sound equally loud. Written by scripts/volume.js.\nexport const volume = {\n${lines.join('')}};\n`);
}
