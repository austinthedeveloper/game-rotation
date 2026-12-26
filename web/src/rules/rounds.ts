// What's special about each round: twists, hot potato, and the double finale.
import type { Level } from '../../../shared/level.ts';

export const TWISTS = [
  { id: 'mirror', name: 'Mirrored', how: 'Left is right. Your controller knows, so just go the way you want to go' },
  { id: 'flip', name: 'Upside down', how: 'Down is up, but only on the screen' },
  { id: 'spotlight', name: 'Spotlight', how: 'You only see the middle' },
  { id: 'blackout', name: 'Blackouts', how: 'The lights go out for a second, again and again' },
  { id: 'life', name: 'One life', how: 'No second tries. Your score stops when you do' },
] as const;
export type Twist = (typeof TWISTS)[number];
export type Special = 'twist' | 'potato' | null;

/** The parts of a level that say what can be done with it. */
type Kind = Pick<Level, 'seats' | 'finish' | 'lives' | 'dead'>;

export interface Round<C> {
  level: C;
  special: Special;
  twist?: Twist;
  /** How many times the usual points it pays. */
  worth: number;
}

/** The twists that suit a level. A shared screen has two sides, so it can't be turned around or half hidden. */
export function twistsFor(level: Kind) {
  return TWISTS.filter(({ id }) => id === 'blackout' || (!level.seats && (id !== 'life' || (!level.finish && Boolean(level.lives ?? level.dead)))));
}
/** Whether a level can be played this way. Passing a controller around takes a level for one, without a finish line. */
export const suits = (special: Special, level: Kind) => special !== 'potato' || (!level.seats && !level.finish);

/** Which rounds are special: one in every two or three, but never the first. */
export function planSpecials(count: number, kinds: Exclude<Special, null>[], random = Math.random) {
  const plan = Array<Special>(count).fill(null);
  if (!kinds.length) return plan;
  for (let i = 1 + Math.floor(random() * 2); i < count; i += 2 + Math.floor(random() * 2)) plan[i] = kinds[Math.floor(random() * kinds.length)];
  return plan;
}

export function makeRound<C extends Kind>(level: C, special: Special = null, worth = 1, random = Math.random): Round<C> {
  const twists = twistsFor(level);
  return { level, special, worth, ...(special === 'twist' && { twist: twists[Math.floor(random() * twists.length)] }) };
}

/** Puts levels and specials together. A level that doesn't suit its round is swapped for another from `pool`, if there is one. */
export function makeRounds<C extends Kind & { group: string }>(levels: C[], specials: Special[], pool: C[], lastWorth = 1, random = Math.random) {
  const drawn = [...levels];
  return drawn.map((level, i) => {
    const worth = i === drawn.length - 1 ? lastWorth : 1;
    if (suits(specials[i], level)) return makeRound(level, specials[i], worth, random);
    const others = pool.filter((c) => suits(specials[i], c) && !drawn.includes(c) && c.group !== drawn.at(i + 1)?.group && c.group !== drawn[i - 1]?.group);
    if (!others.length) return makeRound(level, null, worth, random);
    drawn[i] = others[Math.floor(random() * others.length)];
    return makeRound(drawn[i], specials[i], worth, random);
  });
}

/** Whether whoever is last chooses the game for a round: every other one, counting back from the last. */
export const isPicked = (index: number, count: number) => index > 0 && (count - 1 - index) % 2 === 0;

const TURN = 10; // seconds, about

/** Hot potato: how many frames each turn lasts, so that everyone gets the same number of them. */
export function turnLength(frames: number, players: number, fps: number) {
  return frames / (players * Math.max(1, Math.round(frames / (players * TURN * fps))));
}
