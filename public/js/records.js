// The leaderboards and votes, as the lobby and the results use them. The server keeps them: see server/records.js.

/** Votes for a list of levels added up: { up, down, net }. */
export function tally(votes, levels) {
  const up = levels.reduce((sum, c) => sum + (votes[c.id]?.up ?? 0), 0);
  const down = levels.reduce((sum, c) => sum + (votes[c.id]?.down ?? 0), 0);
  return { up, down, net: up - down };
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/** Moves the letter at `at` along the alphabet, wrapping round. */
export function turnLetter(name, at, by) {
  const next = LETTERS[(LETTERS.indexOf(name[at]) + by + LETTERS.length) % LETTERS.length];
  return name.slice(0, at) + next + name.slice(at + 1);
}

/** More against than for. One bad level doesn't condemn its game: that takes two, or a game with only one. */
export function votedDown(votes, levels) {
  const bad = levels.filter((c) => tally(votes, [c]).net < 0).length;
  return tally(votes, levels).net < 0 && bad >= Math.min(2, levels.length);
}

export class Records {
  boards = {};
  votes = {};

  async #post(what, body) {
    const r = await fetch(`/api/${what}`, { method: 'POST', body: JSON.stringify(body) });
    const answer = await r.json();
    if (!r.ok) throw new Error(answer.error);
    Object.assign(this, answer.records);
    return answer;
  }
  async load() { Object.assign(this, await (await fetch('/api/records')).json()); }

  /** Best first. Scores only compare with others from rounds just as long. */
  board(level, seconds) { return this.boards[`${level}:${seconds}`] ?? []; }

  /** Returns the id each score got on the board, or null if it didn't make it. */
  async add(level, seconds, scores) { return (await this.#post('scores', { level, seconds, scores })).added; }
  rename(ids, name) { return this.#post('names', { ids, name }); }
  vote(level, up, down) { return this.#post('votes', { level, up, down }); }
}
