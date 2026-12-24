// Finds ROMs, pairs them with challenges, and builds the save state each challenge starts from.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { Worker } from 'node:worker_threads';
import builtIn from '../challenges/index.ts';
import { CATEGORIES, categoriesOf } from '../challenges/categories.ts';
import type { BuildJob } from './build-state.ts';
import { ROOT, coreVersion, readFirmware } from './cores.ts';
import { findGames, readGame } from './games.ts';
import type { SystemId } from '../shared/systems.ts';
import type { Challenge, CustomLevel, Difficulty, LevelInfo, LibraryInfo, ValueSpec } from '../shared/types.ts';

/** What an error says, whatever was thrown. */
export const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

const GAMES = path.join(ROOT, 'games');
export const STATES = path.join(ROOT, 'data', 'states');
const CUSTOM = path.join(ROOT, 'data', 'custom');
const MAX_WORKERS = Math.max(2, Math.min(8, os.availableParallelism() - 2)); // leave room for playing meanwhile

/** What a file turned out to be: a game, or a `problem` if it can't be played. */
type Identity = { id: string; system: SystemId; problem?: undefined } | { problem: string };
/** A game in the games folder. The id is the SHA-1 of its contents. */
export interface Rom { id: string; system: SystemId; file: string; name: string }

export class Library {
  readonly games: string;
  readonly #known = new Map<string, Identity>(); // by file, size and date
  readonly #failed = new Map<string, string>(); // state file -> message
  readonly #queue: BuildJob[] = [];
  readonly #pending = new Set<string>();
  #workers = 0;

  constructor(games = GAMES) {
    this.games = games;
    fs.mkdirSync(games, { recursive: true });
    fs.mkdirSync(STATES, { recursive: true });
    fs.mkdirSync(CUSTOM, { recursive: true });
  }

  /** Identifies a game by its contents, so zipping or renaming it makes no difference. */
  #identify(file: string): Identity {
    try {
      const game = readGame(file);
      if (!game) return { problem: /\.zip$/i.test(file) ? 'no SNES or Genesis game inside' : 'not a Genesis game' };
      return { id: crypto.createHash('sha1').update(game.bytes).digest('hex'), system: game.system };
    } catch (e) {
      const problem = messageOf(e);
      console.warn(`Skipping ${path.relative(this.games, file)}: ${problem}`);
      return { problem };
    }
  }

  /** Every file that could be a game, and what it turned out to be. */
  #scan() {
    return findGames(this.games).map((file) => {
      const { size, mtimeMs } = fs.statSync(file);
      const key = `${file}|${size}|${mtimeMs}`;
      const identity = this.#known.get(key) ?? this.#identify(file);
      this.#known.set(key, identity);
      return { file, ...identity };
    });
  }

  /** Files in the games folder that can't be played, and why. */
  skipped() {
    return this.#scan().flatMap(({ file, problem }) => (problem === undefined ? [] : [{ name: path.relative(this.games, file), problem }]));
  }

  /** Every game in the games folder and the folders inside it. A second copy of the same game is ignored. */
  roms() {
    const found = new Map<string, Rom>();
    for (const f of this.#scan()) {
      if (f.problem !== undefined) continue;
      const { file, id, system } = f;
      const name = path.basename(file).replace(/\.[^.]+$/, '').replace(/\s*\([^)]*\)/g, '');
      if (!found.has(id)) found.set(id, { id, system, file, name });
    }
    return [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  custom(): Challenge[] {
    return fs.readdirSync(CUSTOM).filter((f) => f.endsWith('.json')).flatMap((f) => {
      try {
        const saved = JSON.parse(fs.readFileSync(path.join(CUSTOM, f), 'utf8')) as Challenge;
        const challenge: Challenge = { ...saved, system: saved.system ?? 'snes', custom: true }; // early ones don't say
        return [{ ...challenge, categories: categoriesOf(challenge) }];
      } catch (e) {
        console.warn(`Skipping unreadable challenge data/custom/${f}: ${messageOf(e)}`);
        return [];
      }
    });
  }

  stateFile(challenge: Challenge) {
    if (challenge.custom) return path.join(CUSTOM, `${challenge.id}.state`);
    const key = crypto.createHash('sha1')
      .update(JSON.stringify([challenge.rom, challenge.setup, coreVersion[challenge.system], ...(challenge.pads ? [challenge.pads] : [])])).digest('hex').slice(0, 16);
    return path.join(STATES, `${challenge.id}-${key}.state`);
  }

  /** Everything the client needs. Also starts building any missing start states. */
  list(): LibraryInfo {
    const roms = this.roms();
    const chips = Object.keys(readFirmware());
    const byId = new Map(roms.map((r) => [r.id, r]));
    const challenges = [...builtIn, ...this.custom()].flatMap((c): LevelInfo[] => {
      const rom = byId.get(c.rom);
      if (!rom) return [];
      const { setup, ...meta } = c;
      const { firmware } = c;
      if (firmware && !chips.some((f) => f.startsWith(firmware))) return [{ ...meta, ready: false, missing: firmware }];
      if (!coreVersion[c.system]) return [{ ...meta, ready: false, error: 'the emulator isn\'t installed. Run npm install, then npm start' }];
      const file = this.stateFile(c);
      const ready = fs.existsSync(file);
      if (!ready && !c.custom) this.#build({ setup, pads: c.pads, romFile: rom.file, stateFile: file });
      return [{ ...meta, ready, error: this.#failed.get(file) }];
    });
    return {
      roms: roms.map(({ id, system, name }) => ({ id, system, name, challenges: challenges.filter((c) => c.rom === id).length })),
      challenges,
      categories: [...CATEGORIES],
    };
  }

  #build(job: BuildJob) {
    if (this.#pending.has(job.stateFile) || this.#failed.has(job.stateFile)) return;
    this.#pending.add(job.stateFile);
    this.#queue.push(job);
    this.#next();
  }

  #next() {
    if (this.#workers >= MAX_WORKERS) return;
    const job = this.#queue.shift();
    if (!job) return;
    this.#workers++;
    const worker = new Worker(new URL('./build-state.ts', import.meta.url), { workerData: job });
    worker.on('error', (e: Error) => {
      this.#failed.set(job.stateFile, e.message);
      console.error(`Could not build ${path.basename(job.stateFile)}: ${e.message}`);
    });
    worker.on('exit', () => {
      this.#pending.delete(job.stateFile);
      this.#workers--;
      this.#next();
    });
  }

  find(id: string) {
    return [...builtIn, ...this.custom()].find((c) => c.id === id);
  }

  saveCustom(input: Partial<CustomLevel>, state: Buffer) {
    const text = (v: string | undefined, max: number) => String(v ?? '').trim().slice(0, max);
    const rom = this.roms().find((r) => r.id === input.rom);
    if (!rom) throw new Error('Unknown ROM');
    const checkSpec = (s?: ValueSpec) => {
      if (!s) return undefined;
      if (!/^[0-9a-f]{1,5}$/i.test(s.addr) || !(s.size >= 1 && s.size <= 8)) throw new Error('Bad memory address');
      return s;
    };
    const challenge: Omit<Challenge, 'setup' | 'categories'> = {
      id: `custom-${crypto.randomUUID()}`,
      rom: rom.id,
      system: rom.system,
      group: text(input.group, 60) || 'Custom',
      title: text(input.title, 60) || 'Untitled',
      goal: text(input.goal, 120),
      difficulty: ([1, 2, 3] as Difficulty[]).find((d) => d === input.difficulty) ?? 2,
      score: checkSpec(input.score),
      lives: checkSpec(input.lives),
    };
    if (!challenge.score) throw new Error('A challenge needs a score address');
    if (!state.length) throw new Error('A challenge needs a starting point');
    fs.writeFileSync(path.join(CUSTOM, `${challenge.id}.state`), state);
    fs.writeFileSync(path.join(CUSTOM, `${challenge.id}.json`), JSON.stringify(challenge, null, 2));
    return challenge;
  }

  deleteCustom(id: string) {
    if (!/^custom-[0-9a-f-]{36}$/.test(id)) throw new Error('Only custom challenges can be deleted');
    for (const ext of ['json', 'state']) fs.rmSync(path.join(CUSTOM, `${id}.${ext}`), { force: true });
  }
}
