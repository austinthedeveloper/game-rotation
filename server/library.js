// Finds ROMs, pairs them with challenges, and builds the save state each challenge starts from.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import builtIn from '../challenges/index.js';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAMES = path.join(ROOT, 'games');
const FIRMWARE = path.join(ROOT, 'firmware');
export const STATES = path.join(ROOT, 'data', 'states');
const CUSTOM = path.join(ROOT, 'data', 'custom');
const CORE_VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules/romdev-platform-snes/package.json'))).version;
const MAX_WORKERS = Math.max(2, Math.min(8, os.availableParallelism() - 2)); // leave room for playing meanwhile

export function readRom(file) {
  const bytes = fs.readFileSync(file);
  return bytes.length % 1024 === 512 ? bytes.subarray(512) : bytes; // drop copier header
}

/** The user's own chip data, by file name. The emulator looks these up itself when a cartridge needs one. */
export function readFirmware() {
  if (!fs.existsSync(FIRMWARE)) return {};
  return Object.fromEntries(fs.readdirSync(FIRMWARE).filter((f) => /^(dsp1b|dsp3|st010)(\.data)?\.rom$|^st01[18]\.rom$/.test(f))
    .map((f) => [f, fs.readFileSync(path.join(FIRMWARE, f))]));
}

/** Paths of all ROMs under a folder, however deep. Folders starting with a dot are skipped. */
function findRoms(folder) {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    if (entry.name.startsWith('.')) return [];
    if (entry.isDirectory()) return findRoms(full);
    return /\.(sfc|smc|fig|swc)$/i.test(entry.name) ? [full] : [];
  });
}

export class Library {
  constructor(games = GAMES) {
    this.games = games;
    fs.mkdirSync(games, { recursive: true });
    fs.mkdirSync(STATES, { recursive: true });
    fs.mkdirSync(CUSTOM, { recursive: true });
    this.hashes = new Map(); // file|size|mtime -> sha1
    this.failed = new Map(); // state file -> message
    this.queue = [];
    this.pending = new Set();
    this.workers = 0;
  }

  /** Every ROM in the games folder and the folders inside it. A second copy of the same ROM is ignored. */
  roms() {
    const found = new Map();
    for (const file of findRoms(this.games)) {
      const { size, mtimeMs } = fs.statSync(file);
      const key = `${file}|${size}|${mtimeMs}`;
      if (!this.hashes.has(key)) this.hashes.set(key, crypto.createHash('sha1').update(readRom(file)).digest('hex'));
      const id = this.hashes.get(key);
      const name = path.basename(file).replace(/\.[^.]+$/, '').replace(/\s*\([^)]*\)/g, '');
      if (!found.has(id)) found.set(id, { id, file, name });
    }
    return [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  custom() {
    return fs.readdirSync(CUSTOM).filter((f) => f.endsWith('.json')).flatMap((f) => {
      try {
        return [{ ...JSON.parse(fs.readFileSync(path.join(CUSTOM, f), 'utf8')), custom: true }];
      } catch (e) {
        console.warn(`Skipping unreadable challenge data/custom/${f}: ${e.message}`);
        return [];
      }
    });
  }

  stateFile(challenge) {
    if (challenge.custom) return path.join(CUSTOM, `${challenge.id}.state`);
    const key = crypto.createHash('sha1')
      .update(JSON.stringify([challenge.rom, challenge.setup, CORE_VERSION, ...(challenge.pads ? [challenge.pads] : [])])).digest('hex').slice(0, 16);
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
      const file = this.stateFile(c);
      const ready = fs.existsSync(file);
      if (!ready && !c.custom) this.build(c, byId.get(c.rom).file, file);
      return { ...meta, ready, error: this.failed.get(file) };
    });
    return {
      roms: roms.map(({ id, name }) => ({ id, name, challenges: challenges.filter((c) => c.rom === id).length })),
      challenges,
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
    if (!this.roms().some((r) => r.id === input.rom)) throw new Error('Unknown ROM');
    const checkSpec = (s) => {
      if (!s) return undefined;
      if (!/^[0-9a-f]{1,5}$/i.test(s.addr) || !(s.size >= 1 && s.size <= 8)) throw new Error('Bad memory address');
      return s;
    };
    const challenge = {
      id: `custom-${crypto.randomUUID()}`,
      rom: input.rom,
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
