// The leaderboards and votes, as the lobby and the results use them. The server keeps them: see server/records.ts.
import type { Entry, RecordsInfo, Votes } from '../../shared/types.ts';
import { api } from './dom.ts';

type AllVotes = Record<string, Votes>;
interface HasId { id: string }
export type Tally = ReturnType<typeof tally>;

/** Votes for a list of levels added up: { up, down, net }. */
export function tally(votes: AllVotes, levels: HasId[]) {
  const up = levels.reduce((sum, c) => sum + (votes[c.id]?.up ?? 0), 0);
  const down = levels.reduce((sum, c) => sum + (votes[c.id]?.down ?? 0), 0);
  return { up, down, net: up - down };
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/** Moves the letter at `at` along the alphabet, wrapping round. */
export function turnLetter(name: string, at: number, by: number) {
  const next = LETTERS[(LETTERS.indexOf(name[at]) + by + LETTERS.length) % LETTERS.length];
  return name.slice(0, at) + next + name.slice(at + 1);
}

/** More against than for. One bad level doesn't condemn its game: that takes two, or a game with only one. */
export function votedDown(votes: AllVotes, levels: HasId[]) {
  const bad = levels.filter((c) => tally(votes, [c]).net < 0).length;
  return tally(votes, levels).net < 0 && bad >= Math.min(2, levels.length);
}

export class Records {
  #data: RecordsInfo = { boards: {}, votes: {} };
  get votes() { return this.#data.votes; }

  async #post<T>(what: string, body: unknown) {
    const answer = await api<T & { records: RecordsInfo }>(what, 'POST', body);
    this.#data = answer.records;
    return answer;
  }
  async load() { this.#data = await api<RecordsInfo>('records'); }

  /** Best first. Scores only compare with others from rounds just as long. */
  board(level: string, seconds: number): Entry[] { return this.#data.boards[`${level}:${seconds}`] ?? []; }

  /** Returns the id each score got on the board, or null if it didn't make it. */
  async add(level: string, seconds: number, scores: Pick<Entry, 'name' | 'score'>[]) {
    return (await this.#post<{ added: (string | null)[] }>('scores', { level, seconds, scores })).added;
  }
  rename(ids: string[], name: string) { return this.#post('names', { ids, name }); }
  vote(level: string, up: number, down: number) { return this.#post('votes', { level, up, down }); }
}
