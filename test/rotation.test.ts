import { expect, test } from 'vitest';
import { buildRotation, roundPoints, places, fits, roundsWon, seatPlayers } from '../web/src/rules/rotation.ts';
import challenges from '../challenges/index.ts';

test('rotation never plays the same game twice in a row and spreads games evenly', () => {
  for (let i = 0; i < 200; i++) {
    const r = buildRotation(challenges, 12);
    expect(r.length).toBe(12);
    const counts: Record<string, number> = {};
    r.forEach((c, j) => { if (j) expect(c.group).not.toBe(r[j - 1].group); counts[c.group] = (counts[c.group] ?? 0) + 1; });
    expect(Math.max(...Object.values(counts))).toBeLessThanOrEqual(3);
  }
});

test('rotation copes with one game, one challenge, or none', () => {
  expect(buildRotation([{ group: 'a', id: 1 }], 5).length).toBe(5);
  expect(buildRotation([], 5)).toStrictEqual([]);
});

test('round points are proportional to the best score', () => {
  expect(roundPoints([200, 100, 0])).toStrictEqual([1000, 500, 0]);
  expect(roundPoints([0, 0])).toStrictEqual([0, 0]);
  expect(roundPoints([50], 200)).toStrictEqual([250]);
  expect(places([5, 9, 5])).toStrictEqual([2, 1, 2]);
});

test('rounds won counts a shared win for everyone in it', () => {
  expect(roundsWon([[0], [0, 2], [], [2]], 3)).toStrictEqual([2, 0, 2]);
});

test('shared challenges only come up with the right number of players', () => {
  const court = { seats: [{}, {}, {}] };
  expect([1, 2, 3, 4].map((n) => fits(court, n))).toStrictEqual([false, false, true, false]);
  expect([1, 2, 3, 4].map((n) => fits({ seats: [{}, {}], pairs: true }, n))).toStrictEqual([false, true, true, true]);
  expect(fits({ seats: [{}, {}], pairs: true, solo: true }, 1)).toBe(true);
  expect(fits({}, 1)).toBe(true);
});

test('pairs meet every opponent, and an odd player out sits alone', () => {
  const duel = { seats: [{}, {}], pairs: true };
  expect(seatPlayers({}, ['a', 'b'])).toStrictEqual([['a'], ['b']]);
  expect(seatPlayers(duel, ['a', 'b'], 5)).toStrictEqual([['a', 'b']]);
  const met = new Set([0, 1, 2].flatMap((r) => seatPlayers(duel, ['a', 'b', 'c', 'd'], r).map((t) => [...t].sort().join(''))));
  expect(met.size).toBe(6);
  const alone = [0, 1, 2].map((r) => seatPlayers(duel, ['a', 'b', 'c'], r).find((t) => t.length === 1)![0]);
  expect([...alone].sort()).toStrictEqual(['a', 'b', 'c']);
});
