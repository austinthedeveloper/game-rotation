import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test } from 'vitest';
import { Ghosts } from '../server/ghosts.ts';
import { seeded } from '../shared/bot.ts';
import { favor } from '../web/src/party/records.ts';
import { playBack, Recording } from '../web/src/rules/recording.ts';
import { buildRotation, ranks } from '../web/src/rules/rotation.ts';
import { isPicked, makeRounds, planSpecials, suits, turnLength, twistsFor } from '../web/src/rules/rounds.ts';
import { pooled, seatTeams } from '../web/src/rules/teams.ts';
import challenges from '../challenges/index.ts';

test('special rounds come now and then, never first, and only of the kinds that are on', () => {
  for (let seed = 0; seed < 100; seed++) {
    const plan = planSpecials(10, ['twist', 'potato'], seeded(seed));
    expect(plan[0]).toBe(null);
    const at = plan.flatMap((s, i) => (s ? [i] : []));
    expect(at.length).toBeGreaterThanOrEqual(3);
    at.slice(1).forEach((n, i) => expect([2, 3]).toContain(n - at[i]));
    expect(planSpecials(3, ['twist'], seeded(seed)).filter(Boolean)).toStrictEqual(['twist']);
  }
  expect(planSpecials(6, [])).toStrictEqual(Array(6).fill(null));
});

test('every round gets a level that suits it, and the last can be worth more', () => {
  for (let seed = 0; seed < 100; seed++) {
    const random = seeded(seed);
    const levels = buildRotation(challenges, 10, random);
    const rounds = makeRounds(levels, planSpecials(10, ['twist', 'potato'], random), challenges, 2, random);
    rounds.forEach(({ level, special, twist, worth }, i) => {
      expect(suits(special, level)).toBe(true);
      expect(Boolean(twist)).toBe(special === 'twist');
      expect(worth).toBe(i === 9 ? 2 : 1);
      if (i) expect(level.group).not.toBe(rounds[i - 1].level.group);
    });
  }
  const shared = { group: 'a', seats: [{ pad: 1 }, { pad: 2 }] };
  expect(twistsFor(shared).map((t) => t.id)).toStrictEqual(['blackout']);
  expect(makeRounds([shared], ['potato'], [shared])[0].special).toBe(null); // nothing to swap it for
});

test('whoever is last picks every other round, always the final one and never the first', () => {
  const picked = (count: number) => Array.from({ length: count }, (_, i) => i).filter((i) => isPicked(i, count));
  expect([picked(1), picked(3), picked(6)]).toStrictEqual([[], [2], [1, 3, 5]]);
});

test('hot potato turns take about ten seconds, and everyone gets as many', () => {
  for (const seconds of [20, 45, 60, 90]) {
    for (const players of [2, 3, 4]) {
      const turn = turnLength(seconds * 60, players, 60);
      expect((seconds * 60) / turn / players).toBeCloseTo(Math.round((seconds * 60) / turn / players));
      expect(turn / 60).toBeGreaterThanOrEqual(5);
      expect(turn / 60).toBeLessThanOrEqual(15);
    }
  }
});

test('partners share their points and meet both opponents', () => {
  expect(pooled([10, 5, 0, 20])).toStrictEqual([15, 15, 20, 20]);
  expect(ranks([15, 15, 20, 20])).toStrictEqual([2, 2, 1, 1]);
  const four = ['a', 'b', 'c', 'd'];
  expect(seatTeams(true, four)).toStrictEqual([['a', 'b'], ['c', 'd']]);
  expect([seatTeams(false, four, 0), seatTeams(false, four, 1)]).toStrictEqual([[['a', 'c'], ['b', 'd']], [['a', 'd'], ['b', 'c']]]);
});

test('votes make a game likelier, but never certain or impossible', () => {
  const votes = { liked: { up: 9, down: 0 }, hated: { up: 0, down: 9 } };
  const games = ['liked', 'hated', 'new'].map((id) => ({ id, group: id }));
  const random = seeded(1);
  const first = Array.from({ length: 4000 }, () => buildRotation(games, 1, random, (levels) => favor(votes, levels))[0].id);
  const share = (id: string) => first.filter((f) => f === id).length / first.length;
  expect(share('liked')).toBeCloseTo(8 / 9.125, 1);
  expect(share('hated')).toBeGreaterThan(0);
  expect(share('new')).toBeGreaterThan(share('hated') * 3);
});

test('a recording plays back the same buttons, frame by frame', () => {
  const pressed = [0, 0, 5, 5, 5, 0, 1];
  const recording = new Recording();
  pressed.forEach((mask) => recording.add(mask));
  expect(recording.run).toStrictEqual([2, 0, 3, 5, 1, 0, 1, 1]);
  const next = playBack(recording.run);
  expect([...pressed.map(() => next()), next(), next()]).toStrictEqual([...pressed, null, null]);
});

test('the best run on a board is kept, under the name it has now, until its level changes', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'ghosts-'));
  try {
    const ghosts = new Ghosts(path.join(folder, 'ghosts'));
    const entry = (id: string, score: number, name = 'P1') => ({ id, score, name, at: 0 });
    expect(ghosts.find('a', 45, 's1', [])).toBe(null);
    expect(ghosts.keep('a', 45, 's1', entry('x', 50), [3, 1])).toBe(true);
    expect(ghosts.keep('a', 45, 's1', entry('y', 40), [4, 1])).toBe(false);
    expect(ghosts.find('a', 45, 's1', [entry('x', 50, 'AUS')])).toStrictEqual({ name: 'AUS', score: 50, run: [3, 1] });
    expect(ghosts.find('a', 60, 's1', [entry('x', 50)])).toBe(null);
    expect(ghosts.find('a', 45, 's2', [entry('x', 50)])).toBe(null);
    expect(ghosts.keep('a', 45, 's2', entry('y', 40), [4, 1])).toBe(true); // the old one is no use now
    for (const run of [undefined, [], [1], [0, 1], [1, 4096], [1.5, 1], ['1', 1], [99999, 1]]) expect(() => ghosts.keep('a', 45, 's1', entry('z', 99), run)).toThrow();
  } finally { fs.rmSync(folder, { recursive: true }); }
});
