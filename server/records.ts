// The leaderboards and the votes on games, kept in one file so every browser on this computer sees the same ones.
import fs from 'node:fs';
import path from 'node:path';
import type { Entry, RecordsInfo } from '../shared/types.ts';

const KEEP = 10; // places on each board
const LENGTHS = [20, 45, 60, 90, 120]; // the round lengths there are, and how long a race can take

export class Records {
  readonly data: RecordsInfo = { boards: {}, votes: {} };
  readonly #file: string;

  constructor(file: string) {
    this.#file = file;
    if (!fs.existsSync(file)) return;
    try { Object.assign(this.data, JSON.parse(fs.readFileSync(file, 'utf8'))); } catch {
      fs.renameSync(file, `${file}.broken-${Date.now()}`); // start again, but don't lose what was there
    }
  }

  #save() {
    fs.mkdirSync(path.dirname(this.#file), { recursive: true });
    fs.writeFileSync(`${this.#file}.new`, JSON.stringify(this.data));
    fs.renameSync(`${this.#file}.new`, this.#file);
  }

  /** Best first, and each name once. */
  #rank(entries: Entry[]) {
    const seen = new Set<string>();
    return entries.sort((a, b) => b.score - a.score || a.at - b.at).filter((e) => !seen.has(e.name) && seen.add(e.name)).slice(0, KEEP);
  }

  /** Returns the board, and the id each score got on it, or null if it didn't make it. */
  add(level: string, seconds: number, scores: Pick<Entry, 'name' | 'score'>[]) {
    if (!LENGTHS.includes(seconds)) throw new Error('Unknown round length');
    const at = Date.now();
    const entries = scores.map(({ name, score }) => {
      if (!Number.isFinite(score) || score <= 0) throw new Error('A score has to be more than zero');
      return { id: crypto.randomUUID(), name: checkName(name), score, at };
    });
    const key = `${level}:${seconds}`;
    const board = this.#rank([...(this.data.boards[key] ?? []), ...entries]);
    this.data.boards[key] = board;
    this.#save();
    return { board, added: entries.map(({ id }) => (board.some((e) => e.id === id) ? id : null)) };
  }

  /** Puts a name on scores that were saved without one. */
  rename(ids: string[], name: string) {
    checkName(name);
    for (const [key, board] of Object.entries(this.data.boards)) {
      if (!board.some((e) => ids.includes(e.id))) continue;
      this.data.boards[key] = this.#rank(board.map((e) => (ids.includes(e.id) ? { ...e, name } : e)));
    }
    this.#save();
  }

  vote(level: string, up: number, down: number) {
    if (![up, down].every((n) => Number.isInteger(n) && n >= 0 && n <= 4)) throw new Error('Up to four votes at a time');
    const now = this.data.votes[level] ?? { up: 0, down: 0 };
    this.data.votes[level] = { up: now.up + up, down: now.down + down };
    this.#save();
  }
}

function checkName(name: string) {
  if (!/^[A-Z0-9]{1,3}$/.test(name)) throw new Error('A name is one to three letters or numbers');
  return name;
}
