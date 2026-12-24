import test from 'node:test';
import assert from 'node:assert/strict';
import { BIT } from '../shared/buttons.ts';
import { parseScript } from '../shared/emulator.ts';
import { computerPlayer, seeded } from '../shared/bot.ts';

test('input scripts parse and reject typos', () => {
  assert.deepEqual(parseScript('10 5:start 3:right+b'), [[10, 0], [5, BIT.start], [3, BIT.right | BIT.b]]);
  assert.deepEqual(parseScript('2*(5 6:b) 9'), [[5, 0], [6, BIT.b], [5, 0], [6, BIT.b], [9, 0]]);
  assert.throws(() => parseScript('5:strat'));
  assert.throws(() => parseScript('x'));
});

test('a seeded computer player is repeatable and keeps using all its buttons', () => {
  const play = (seed: number) => { const next = computerPlayer({ random: seeded(seed) }); return Array.from({ length: 6000 }, next); };
  assert.deepEqual(play(1), play(1));
  for (const seed of [1, 2, 3, 4]) {
    const late = play(seed).slice(3000);
    for (const b of ['left', 'right', 'up', 'down', 'y', 'b', 'a'] as const) assert.ok(late.some((m) => m & BIT[b]), `seed ${seed} presses ${b}`);
  }
});
