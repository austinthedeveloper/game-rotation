// Stickers: what there is to earn, and who earned what. To add one, add a line here and a rule below.
export interface Sticker { id: string; icon: string; name: string; how: string }
export const STICKERS = [
  { id: 'first', icon: '🏁', name: 'First across', how: 'Win a race by getting to the end' },
  { id: 'speedy', icon: '⚡', name: 'Speed run', how: 'Finish a race in under 40 seconds' },
  { id: 'photo', icon: '📸', name: 'Photo finish', how: 'Win a round by a whisker' },
  { id: 'buzzer', icon: '⏰', name: 'At the buzzer', how: 'Take the lead for good in the last five seconds' },
  { id: 'runaway', icon: '🚀', name: 'Runaway', how: 'Score at least double anyone else in a round' },
  { id: 'record', icon: '🏆', name: 'Record breaker', how: 'Beat the best score on a level' },
  { id: 'flawless', icon: '💎', name: 'Flawless', how: 'Win a round on a hard level without a retry' },
  { id: 'phoenix', icon: '🔥', name: 'Never say die', how: 'Win a round after three retries or more' },
  { id: 'twins', icon: '👯', name: 'Twins', how: 'Get exactly the same score as someone else' },
  { id: 'hattrick', icon: '🎩', name: 'Hat-trick', how: 'Win three rounds in a row' },
  { id: 'sweep', icon: '🧹', name: 'Clean sweep', how: 'Win every round of a match' },
  { id: 'comeback', icon: '🎢', name: 'Comeback', how: 'Win the match after being last at halfway' },
  { id: 'masher', icon: '🥁', name: 'Button masher', how: 'Press the most buttons in a match' },
  { id: 'cool', icon: '🧊', name: 'Cool head', how: 'Need the fewest retries in a match' },
  { id: 'stubborn', icon: '🥊', name: 'Back for more', how: 'Need the most retries in a match, and keep going' },
  { id: 'marathon', icon: '👟', name: 'Marathon', how: 'Finish a match of 10 rounds or more' },
  { id: 'crowd', icon: '🎉', name: 'Full house', how: 'Finish a match with four people playing' },
  { id: 'sport', icon: '💛', name: 'Good sport', how: 'Finish a match without any other sticker' },
] as const satisfies Sticker[];
export type StickerId = (typeof STICKERS)[number]['id'];
export const stickerFor = (id: StickerId): Sticker => STICKERS.find((s) => s.id === id) ?? STICKERS[0];

/** A sticker for a player, by their place in the list of players. */
export interface Award { player: number; id: StickerId }

const pairUp = (lists: StickerId[][]): Award[] => lists.flatMap((ids, player) => ids.map((id) => ({ player, id })));

export interface RoundPlayer {
  score: number;
  deaths: number;
  /** How long a race took them, or null. */
  time: number | null;
  /** Whether they were in front with five seconds left, or null if the round ended some other way. */
  ledLate: boolean | null;
}

/** Stickers for one round. */
export function roundStickers({ hard = false, race = false, oldBest = 0, players }: { hard?: boolean; race?: boolean; oldBest?: number; players: RoundPlayer[] }) {
  const top = Math.max(...players.map((p) => p.score));
  const winners = players.filter((p) => p.score === top);
  return pairUp(players.map((p) => {
    const ids: StickerId[] = [];
    if (p.score <= 0) return ids;
    if (race && p.time && p.time < 40) ids.push('speedy');
    if (oldBest > 0 && p.score === top && top > oldBest) ids.push('record');
    if (players.length < 2) return ids;
    if (players.some((o) => o !== p && o.score === p.score)) ids.push('twins');
    if (p.score !== top || winners.length > 1) return ids;
    const second = Math.max(...players.filter((o) => o !== p).map((o) => o.score));
    if (race && p.time) ids.push('first');
    if (second >= top * 0.97) ids.push('photo');
    if (!race && second * 2 <= top) ids.push('runaway'); // in a race, finishing at all does that
    if (p.ledLate === false) ids.push('buzzer');
    if (hard && !p.deaths) ids.push('flawless');
    if (p.deaths >= 3) ids.push('phoenix');
    return ids;
  }));
}

export interface MatchPlayer {
  bot: boolean;
  total: number;
  /** Their total half way through. */
  halfway: number;
  deaths: number;
  presses: number;
  /** How many stickers the rounds gave them. */
  earned: number;
}

/** Stickers for a whole match. `history` has the winners of each round. */
export function matchStickers({ history, players }: { history: number[][]; players: MatchPlayer[] }) {
  const people = players.some((p) => !p.bot) ? players.filter((p) => !p.bot) : players; // computers don't compete for these
  const most = (of: (p: MatchPlayer) => number) => {
    const top = Math.max(...people.map(of));
    const those = people.filter((p) => of(p) === top);
    return people.length > 1 && those.length === 1 ? those[0] : null;
  };
  const top = Math.max(...players.map((p) => p.total));
  const last = Math.min(...players.map((p) => p.halfway));
  const masher = most((p) => p.presses);
  const cool = most((p) => -p.deaths);
  const stubborn = most((p) => p.deaths);
  return pairUp(players.map((p, i) => {
    const ids: StickerId[] = [];
    const wins = history.map((winners) => winners.includes(i));
    if (players.length > 1) {
      if (wins.length > 2 && wins.every(Boolean)) ids.push('sweep');
      else if (wins.some((_, r) => wins[r] && wins[r + 1] && wins[r + 2])) ids.push('hattrick');
      const behind = p.halfway === last && players.some((o) => o.halfway > last);
      if (p.total === top && behind) ids.push('comeback');
    }
    if (p === masher) ids.push('masher');
    if (p === cool) ids.push('cool');
    if (p === stubborn && p.deaths > 4) ids.push('stubborn');
    if (history.length >= 10) ids.push('marathon');
    if (players.length === 4 && players.every((o) => !o.bot)) ids.push('crowd');
    if (!ids.length && !p.earned && players.length > 1) ids.push('sport');
    return ids;
  }));
}

/** The stickers earned so far in this browser: how many of each. */
export class StickerBook {
  counts: Partial<Record<StickerId, number>> = {};
  readonly #storage: Pick<Storage, 'getItem' | 'setItem'>;
  readonly #key: string;

  constructor(storage: Pick<Storage, 'getItem' | 'setItem'>, key = 'game-rotation:stickers') {
    this.#storage = storage;
    this.#key = key;
    try { this.counts = (JSON.parse(storage.getItem(key) ?? '{}') ?? {}) as typeof this.counts; } catch { /* start an empty book */ }
  }

  /** Adds a sticker. Returns true if it's the first of its kind. */
  add(id: StickerId) {
    const count = (this.counts[id] ?? 0) + 1;
    this.counts[id] = count;
    try { this.#storage.setItem(this.#key, JSON.stringify(this.counts)); } catch { /* kept until reload */ }
    return count === 1;
  }

  get found() { return STICKERS.filter((s) => this.counts[s.id]).length; }
}
