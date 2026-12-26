// Pure game rules: which challenge comes next, and how raw scores become round points.
import type { Level } from '../../../shared/level.ts';

/**
 * Picks `count` challenges. Games take turns before repeating; levels don't repeat until all are used.
 * `weigh` makes a game or level likelier than others, going by its levels.
 */
export function buildRotation<C extends { group: string }>(challenges: C[], count: number, random = Math.random, weigh: (levels: C[]) => number = () => 1) {
  /** Picks one, the heavier the likelier. */
  const pick = <T>(list: T[], weight: (one: T) => number) => {
    let left = random() * list.reduce((sum, one) => sum + weight(one), 0);
    return list.find((one) => (left -= weight(one)) < 0) ?? list[list.length - 1];
  };
  const games = [...Map.groupBy(challenges, (c) => c.group)].map(([group, all]) => ({ group, all, left: all, plays: 0 }));
  const rotation: C[] = [];
  if (!games.length) return rotation;
  while (rotation.length < count) {
    const last = rotation.at(-1)?.group;
    const options = games.filter((g) => g.group !== last || games.length === 1);
    const fewest = Math.min(...options.map((g) => g.plays));
    const game = pick(options.filter((g) => g.plays === fewest), (g) => weigh(g.all));
    if (!game.left.length) game.left = game.all;
    const challenge = pick(game.left, (c) => weigh([c]));
    game.left = game.left.filter((c) => c !== challenge);
    game.plays++;
    rotation.push(challenge);
  }
  return rotation;
}

/**
 * Games score on wildly different scales, so the best score in a round earns 1000 and everyone
 * else earns a proportional share. Playing solo, you're measured against your own best.
 */
export function roundPoints(scores: number[], target = 0) {
  const best = Math.max(target, ...scores);
  return scores.map((s) => (best > 0 ? Math.round((1000 * s) / best) : 0));
}

/** 1-based places; ties share a place. */
export function places(totals: number[]) {
  return totals.map((t) => 1 + totals.filter((o) => o > t).length);
}

/** The same without gaps, for teams: partners always tie. */
export function ranks(totals: number[]) {
  return totals.map((t) => 1 + new Set(totals.filter((o) => o > t)).size);
}

/** How many rounds each player won. `history` has the winners of each round; a shared win counts for everyone in it. */
export function roundsWon(history: number[][], count: number) {
  return Array.from({ length: count }, (_, i) => history.filter((winners) => winners.includes(i)).length);
}

/** The parts of a level that say who can play it. */
type Seating = Pick<Level, 'pairs' | 'solo'> & { seats?: unknown[] };

/** Whether a challenge can be played by this many people. Shared-screen ones need the right number of seats. */
export function fits(challenge: Seating, players: number) {
  if (!challenge.seats) return true;
  return challenge.pairs ? players >= (challenge.solo ? 1 : 2) : players === challenge.seats.length;
}

/**
 * Splits players into groups that share a screen. Pairs get a new opponent each round, and an odd
 * player out faces the computer (a table with fewer players than seats).
 */
export function seatPlayers<P>(challenge: Seating, players: P[], round = 0): P[][] {
  if (!challenge.seats) return players.map((p) => [p]);
  if (!challenge.pairs) return [players];
  // round robin: hold the first in place and turn the rest
  const ring = players.length % 2 ? [...players, null] : [...players];
  const rest = ring.slice(1);
  const turn = round % rest.length;
  const order = [ring[0], ...rest.slice(turn), ...rest.slice(0, turn)];
  const tables: P[][] = [];
  for (let i = 0; i < order.length / 2; i++) tables.push([order[i], order[order.length - 1 - i]].filter((p) => p !== null));
  return tables;
}
