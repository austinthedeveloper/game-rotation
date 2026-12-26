// The best run on each leaderboard, as button presses, for others to play against. One small file each.
import fs from 'node:fs';
import path from 'node:path';
import { RACE_LENGTH, type Entry, type Ghost } from '../shared/api.ts';

const MOST = (RACE_LENGTH + 5) * 61; // frames

interface Saved { entry: string; score: number; run: number[]; start: string }

export class Ghosts {
  readonly #folder: string;
  constructor(folder: string) { this.#folder = folder; }

  #file(level: string, seconds: number) { return path.join(this.#folder, `${level}-${seconds}.json`); }

  #read(level: string, seconds: number, start: string) {
    try {
      const saved = JSON.parse(fs.readFileSync(this.#file(level, seconds), 'utf8')) as Saved;
      return saved.start === start ? saved : null;
    } catch { return null; } // none yet
  }

  /**
   * Keeps a run if its score is the best with one. `start` identifies the level's starting point: a run is no use with another.
   * Returns whether it was kept.
   */
  keep(level: string, seconds: number, start: string, entry: Entry, run: unknown) {
    if (!isRun(run)) throw new Error('Not a recording');
    const old = this.#read(level, seconds, start);
    if (old && old.score >= entry.score) return false;
    fs.mkdirSync(this.#folder, { recursive: true });
    const file = this.#file(level, seconds);
    fs.writeFileSync(`${file}.new`, JSON.stringify({ entry: entry.id, score: entry.score, run, start } satisfies Saved));
    fs.renameSync(`${file}.new`, file);
    return true;
  }

  /** The run to play against, with the name that's on the board now. */
  find(level: string, seconds: number, start: string, board: Entry[]): Ghost | null {
    const saved = this.#read(level, seconds, start);
    const entry = saved && board.find((e) => e.id === saved.entry);
    return entry ? { name: entry.name, score: entry.score, run: saved.run } : null;
  }
}

function isRun(run: unknown): run is number[] {
  if (!Array.isArray(run) || !run.length || run.length % 2 || run.length > MOST * 2) return false;
  let frames = 0;
  return run.every((n: unknown, i) => {
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 0) return false;
    if (i % 2) return n <= 0xfff;
    frames += n;
    return n > 0 && frames <= MOST;
  });
}
