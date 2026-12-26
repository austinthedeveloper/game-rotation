// The leaderboards and votes, as the lobby and the results use them. The server keeps them: see server/records.ts.
import type { Entry, NewScore, RecordsInfo, Votes } from '../../../shared/api.ts';
import { get, post } from '../ui/api.ts';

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

/** How much likelier votes make a game: doubled for each more up than down, halved for each more down, up to 8 times. */
export const favor = (votes: AllVotes, levels: HasId[]) => 2 ** Math.max(-3, Math.min(3, tally(votes, levels).net));

export class Records {
  #data: RecordsInfo = { boards: {}, votes: {} };
  get votes() { return this.#data.votes; }

  async load() { this.#data = await get('records'); }

  /** Best first. Scores only compare with others from rounds just as long. */
  board(level: string, seconds: number): Entry[] { return this.#data.boards[`${level}:${seconds}`] ?? []; }

  /** Returns the id each score got on the board, or null if it didn't make it. */
  async add(level: string, seconds: number, scores: NewScore[]) {
    const { added, records } = await post('scores', { level, seconds, scores });
    this.#data = records;
    return added;
  }
  /** Offers the buttons pressed for a score that's on a board. The server keeps the best. */
  async record(level: string, seconds: number, entry: string, run: number[]) { await post('ghosts', { level, seconds, entry, run }); }
  async rename(ids: string[], name: string) { this.#data = (await post('names', { ids, name })).records; }
  async vote(level: string, up: number, down: number) { this.#data = (await post('votes', { level, up, down })).records; }
}
