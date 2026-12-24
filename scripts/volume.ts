// Measures how loud each game is and rewrites challenges/volume.ts, so no game stands out when the rotation moves on.
// Run it after adding a game. Only games you have the ROM for are measured, the rest keep their number.
// npm run tool scripts/volume.ts
import fs from 'node:fs';
import { build, failed, inParallel, isTool, levels, open, type Job } from './lab.ts';
import { volume as before } from '../challenges/volume.ts';
import { playerButtons } from '../shared/challenge.ts';
import { computerPlayer, seeded } from '../shared/bot.ts';

const LEVELS = 4; // per game, spread over its list
const SECONDS = 20;

interface Loudness { rom: string; rms: number; peak: number }

/** Average loudness (RMS) and highest peak over some levels of one game while a bot plays, from 0 to 1. */
export async function run(jobs: Job[]) {
  let sum = 0, count = 0, peak = 0;
  for (const job of jobs) {
    const { emu } = await open(job);
    emu.skipVideo = true;
    emu.onAudio = (samples) => {
      for (const s of samples) { sum += s * s; peak = Math.max(peak, Math.abs(s)); }
      count += samples.length;
    };
    const bot = computerPlayer({ ...job.c.bot, random: seeded(1) });
    const pressed = playerButtons(job.c);
    for (let f = 0; f < SECONDS * 60; f++) { emu.inputs[0] = pressed(bot()); emu.runFrame(); }
  }
  return { rom: jobs[0].c.rom, rms: Math.sqrt(sum / count) / 32768, peak: peak / 32768 };
}

if (isTool(import.meta.url)) {
  const games = [...Map.groupBy(await build(levels()), (j) => j.c.rom).values()];
  const names = new Map(games.map(([{ c }]) => [c.rom, c.group]));
  const spread = games.map((list) => Array.from({ length: Math.min(LEVELS, list.length) }, (_, i) => list[Math.floor(i * Math.max(1, list.length / LEVELS))]));
  const found: Loudness[] = [];
  await inParallel<Job[], Loudness>(import.meta.url, spread, (r, [{ c }]) => { if (failed(r)) console.log(`${c.group}: ${r.error}`); else found.push(r); });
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
  fs.writeFileSync(new URL('../challenges/volume.ts', import.meta.url),
    `// How much to turn each game up or down, by ROM, so they all sound equally loud. Written by scripts/volume.ts.\nexport const volume: Record<string, number> = {\n${lines.join('')}};\n`);
}
