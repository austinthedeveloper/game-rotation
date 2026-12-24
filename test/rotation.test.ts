import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRotation, roundPoints, places, fits, roundsWon, seatPlayers } from '../web/src/rules/rotation.ts';
import challenges from '../challenges/index.ts';

test('rotation never plays the same game twice in a row and spreads games evenly', () => {
  for (let i = 0; i < 200; i++) {
    const r = buildRotation(challenges, 12);
    assert.equal(r.length, 12);
    const counts: Record<string, number> = {};
    r.forEach((c, j) => { if (j) assert.notEqual(c.group, r[j - 1].group); counts[c.group] = (counts[c.group] ?? 0) + 1; });
    assert.ok(Math.max(...Object.values(counts)) <= 3);
  }
});

test('rotation copes with one game, one challenge, or none', () => {
  assert.equal(buildRotation([{ group: 'a', id: 1 }], 5).length, 5);
  assert.deepEqual(buildRotation([], 5), []);
});

test('round points are proportional to the best score', () => {
  assert.deepEqual(roundPoints([200, 100, 0]), [1000, 500, 0]);
  assert.deepEqual(roundPoints([0, 0]), [0, 0]);
  assert.deepEqual(roundPoints([50], 200), [250]);
  assert.deepEqual(places([5, 9, 5]), [2, 1, 2]);
});

test('rounds won counts a shared win for everyone in it', () => {
  assert.deepEqual(roundsWon([[0], [0, 2], [], [2]], 3), [2, 0, 2]);
});

test('shared challenges only come up with the right number of players', () => {
  const court = { seats: [{}, {}, {}] };
  assert.deepEqual([1, 2, 3, 4].map((n) => fits(court, n)), [false, false, true, false]);
  assert.deepEqual([1, 2, 3, 4].map((n) => fits({ seats: [{}, {}], pairs: true }, n)), [false, true, true, true]);
  assert.ok(fits({ seats: [{}, {}], pairs: true, solo: true }, 1));
  assert.ok(fits({}, 1));
});

test('pairs meet every opponent, and an odd player out sits alone', () => {
  const duel = { seats: [{}, {}], pairs: true };
  assert.deepEqual(seatPlayers({}, ['a', 'b']), [['a'], ['b']]);
  assert.deepEqual(seatPlayers(duel, ['a', 'b'], 5), [['a', 'b']]);
  const met = new Set([0, 1, 2].flatMap((r) => seatPlayers(duel, ['a', 'b', 'c', 'd'], r).map((t) => [...t].sort().join(''))));
  assert.equal(met.size, 6);
  const alone = [0, 1, 2].map((r) => seatPlayers(duel, ['a', 'b', 'c'], r).find((t) => t.length === 1)![0]);
  assert.deepEqual([...alone].sort(), ['a', 'b', 'c']);
});
