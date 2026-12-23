// Finds ROMs, pairs them with challenges, and builds the save state each challenge starts from.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { Worker } from 'node:worker_threads';
import builtIn from '../challenges/index.js';
import { CATEGORIES, categoriesOf } from '../challenges/categories.js';
import { ROOT, coreVersion, readFirmware } from './cores.js';
import { findGames, readGame } from './games.js';

const GAMES = path.join(ROOT, 'games');
export const STATES = path.join(ROOT, 'data', 'states');
const CUSTOM = path.join(ROOT, 'data', 'custom');
const MAX_WORKERS = Math.max(2, Math.min(8, os.availableParallelism() - 2)); // leave room for playing meanwhile

export class Library {
  constructor(games = GAMES) {
    this.games = games;
    fs.mkdirSync(games, { recursive: true });
    fs.mkdirSync(STATES, { recursive: true });
    fs.mkdirSync(CUSTOM, { recursive: true });
    this.hashes = new Map(); // file|size|mtime -> { id, system }, or { problem } if it can't be played
    this.failed = new Map(); // state file -> message
    this.queue = [];
    this.pending = new Set();
    this.workers = 0;
  }

  /** Identifies a game by its contents, so zipping or renaming it makes no difference. */
  #identify(file) {
    try {
      const game = readGame(file);
      if (!game) return { problem: /\.zip$/i.test(file) ? 'no SNES or Genesis game inside' : 'not a Genesis game' };
      return { id: crypto.createHash('sha1').update(game.bytes).digest('hex'), system: game.system };
    } catch (e) {
      console.warn(`Skipping ${path.relative(this.games, file)}: ${e.message}`);
      return { problem: e.message };
    }
  }

  /** Every file that could be a game, and what it turned out to be. */
  #scan() {
    return findGames(this.games).map((file) => {
      const { size, mtimeMs } = fs.statSync(file);
      const key = `${file}|${size}|${mtimeMs}`;
      if (!this.hashes.has(key)) this.hashes.set(key, this.#identify(file));
      return { file, ...this.hashes.get(key) };
    });
  }

  /** Files in the games folder that can't be played, and why. */
  skipped() {
    return this.#scan().filter((f) => f.problem).map(({ file, problem }) => ({ name: path.relative(this.games, file), problem }));
  }

  /** Every game in the games folder and the folders inside it. A second copy of the same game is ignored. */
  roms() {
    const found = new Map();
    for (const { file, id, system, problem } of this.#scan()) {
      if (problem) continue;
      const name = path.basename(file).replace(/\.[^.]+$/, '').replace(/\s*\([^)]*\)/g, '');
      if (!found.has(id)) found.set(id, { id, system, file, name });
    }
    return [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  custom() {
    return fs.readdirSync(CUSTOM).filter((f) => f.endsWith('.json')).flatMap((f) => {
      try {
        const challenge = { system: 'snes', ...JSON.parse(fs.readFileSync(path.join(CUSTOM, f), 'utf8')), custom: true };
        return [{ ...challenge, categories: categoriesOf(challenge) }];
      } catch (e) {
        console.warn(`Skipping unreadable challenge data/custom/${f}: ${e.message}`);
        return [];
      }
    });
  }

  stateFile(challenge) {
    if (challenge.custom) return path.join(CUSTOM, `${challenge.id}.state`);
    const key = crypto.createHash('sha1')
      .update(JSON.stringify([challenge.rom, challenge.setup, coreVersion[challenge.system], ...(challenge.pads ? [challenge.pads] : [])])).digest('hex').slice(0, 16);
    return path.join(STATES, `${challenge.id}-${key}.state`);
  }

  /** Everything the client needs. Also starts building any missing start states. */
  list() {
    const roms = this.roms();
    const chips = Object.keys(readFirmware());
    const byId = new Map(roms.map((r) => [r.id, r]));
    const challenges = [...builtIn, ...this.custom()].filter((c) => byId.has(c.rom)).map((c) => {
      const { setup, ...meta } = c;
      if (c.firmware && !chips.some((f) => f.startsWith(c.firmware))) return { ...meta, ready: false, missing: c.firmware };
      if (!coreVersion[c.system]) return { ...meta, ready: false, error: 'the emulator isn\'t installed. Run npm install, then npm start' };
      const file = this.stateFile(c);
      const ready = fs.existsSync(file);
      if (!ready && !c.custom) this.build(c, byId.get(c.rom).file, file);
      return { ...meta, ready, error: this.failed.get(file) };
    });
    return {
      roms: roms.map(({ id, system, name }) => ({ id, system, name, challenges: challenges.filter((c) => c.rom === id).length })),
      challenges,
      categories: CATEGORIES,
    };
  }

  build(challenge, romFile, stateFile) {
    if (this.pending.has(stateFile) || this.failed.has(stateFile)) return;
    this.pending.add(stateFile);
    this.queue.push({ setup: challenge.setup, pads: challenge.pads, romFile, stateFile });
    this.#next();
  }

  #next() {
    if (!this.queue.length || this.workers >= MAX_WORKERS) return;
    const job = this.queue.shift();
    this.workers++;
    const worker = new Worker(new URL('./build-state.js', import.meta.url), { workerData: job });
    worker.on('error', (e) => {
      this.failed.set(job.stateFile, e.message);
      console.error(`Could not build ${path.basename(job.stateFile)}: ${e.message}`);
    });
    worker.on('exit', () => {
      this.pending.delete(job.stateFile);
      this.workers--;
      this.#next();
    });
  }

  find(id) {
    return [...builtIn, ...this.custom()].find((c) => c.id === id);
  }

  saveCustom(input, state) {
    const text = (v, max) => String(v ?? '').trim().slice(0, max);
    const rom = this.roms().find((r) => r.id === input.rom);
    if (!rom) throw new Error('Unknown ROM');
    const checkSpec = (s) => {
      if (!s) return undefined;
      if (!/^[0-9a-f]{1,5}$/i.test(s.addr) || !(s.size >= 1 && s.size <= 8)) throw new Error('Bad memory address');
      return s;
    };
    const challenge = {
      id: `custom-${crypto.randomUUID()}`,
      rom: input.rom,
      system: rom.system,
      group: text(input.group, 60) || 'Custom',
      title: text(input.title, 60) || 'Untitled',
      goal: text(input.goal, 120),
      difficulty: [1, 2, 3].includes(input.difficulty) ? input.difficulty : 2,
      score: checkSpec(input.score),
      lives: checkSpec(input.lives),
    };
    if (!challenge.score) throw new Error('A challenge needs a score address');
    if (!state.length) throw new Error('A challenge needs a starting point');
    fs.writeFileSync(path.join(CUSTOM, `${challenge.id}.state`), state);
    fs.writeFileSync(path.join(CUSTOM, `${challenge.id}.json`), JSON.stringify(challenge, null, 2));
    return challenge;
  }

  deleteCustom(id) {
    if (!/^custom-[0-9a-f-]{36}$/.test(id)) throw new Error('Only custom challenges can be deleted');
    for (const ext of ['json', 'state']) fs.rmSync(path.join(CUSTOM, `${id}.${ext}`), { force: true });
  }
}
