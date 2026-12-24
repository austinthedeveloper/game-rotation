import test from 'node:test';
import assert from 'node:assert/strict';
import { Checkpoints } from '../web/src/rules/checkpoints.ts';
import { STICKERS, StickerBook, matchStickers, roundStickers, type MatchPlayer, type RoundPlayer } from '../web/src/rules/awards.ts';

test('racers go back to the last safe spot, or the one before if it is a trap', () => {
  const c = new Checkpoints('start');
  const play = (frames: number, points: number) => { for (let i = 0; i < frames; i++) c.update(points, () => `at ${points}`); };
  play(100, 100);
  assert.equal(c.restart(), 'start'); // not alive for long enough since
  play(400, 100);
  play(400, 200);
  assert.equal(c.restart(), 'at 200');
  play(10, 200);
  assert.equal(c.restart(), 'at 100');
  play(10, 200);
  assert.equal(c.restart(), 'start');
  assert.equal(c.restart(), 'start');
});

test('stickers go to whoever earned them', () => {
  const p = (score: number, more?: Partial<RoundPlayer>): RoundPlayer => ({ score, deaths: 0, time: null, ledLate: null, ...more });
  const round = (players: RoundPlayer[], more?: { hard?: boolean; race?: boolean; oldBest?: number }) => roundStickers({ players, ...more }).map(({ player, id }) => `${player} ${id}`);
  assert.deepEqual(round([p(100), p(98)]), ['0 photo']);
  assert.deepEqual(round([p(100), p(10, { ledLate: true })]), ['0 runaway']);
  assert.deepEqual(round([p(100, { ledLate: false, deaths: 3 }), p(80, { ledLate: true })]), ['0 buzzer', '0 phoenix']);
  assert.deepEqual(round([p(50), p(50)]), ['0 twins', '1 twins']);
  assert.deepEqual(round([p(0), p(0)]), []);
  assert.deepEqual(round([p(100), p(70)], { hard: true }), ['0 flawless']);
  assert.deepEqual(round([p(1800, { time: 37 }), p(600)], { race: true }), ['0 speedy', '0 first']);
  assert.deepEqual(round([p(120)], { oldBest: 100 }), ['0 record']);
  assert.deepEqual(round([p(120)]), []);

  const m = (total: number, halfway: number, more?: Partial<MatchPlayer>): MatchPlayer => ({ bot: false, total, halfway, deaths: 0, presses: 0, earned: 0, ...more });
  const match = (history: number[][], players: MatchPlayer[]) => matchStickers({ history, players }).map(({ player, id }) => `${player} ${id}`);
  assert.deepEqual(match([[0], [0], [0]], [m(3, 1), m(1, 0)]), ['0 sweep', '1 sport']);
  assert.deepEqual(match([[1], [0], [0], [0]], [m(3, 0), m(1, 1, { earned: 1 })]), ['0 hattrick', '0 comeback']);
  assert.deepEqual(match([[1], [0]], [m(2, 1, { deaths: 6, presses: 9 }), m(1, 1, { presses: 5 })]), ['0 masher', '0 stubborn', '1 cool']);
  assert.deepEqual(match([[]], [m(0, 0)]), []); // nothing to be a good sport about on your own
  assert.ok(!match([[1]], [m(1, 1, { presses: 5 }), m(2, 1, { bot: true, presses: 500 })]).includes('1 masher'));
});

test('the sticker book remembers, and survives nonsense in storage', () => {
  const store = new Map([['game-rotation:stickers', 'not json']]);
  const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } };
  const book = new StickerBook(storage);
  assert.equal(book.add('photo'), true);
  assert.equal(book.add('photo'), false);
  assert.equal(new StickerBook(storage).counts.photo, 2);
  assert.equal(new StickerBook(storage).found, 1);
  assert.equal(new Set(STICKERS.map((s) => s.id)).size, STICKERS.length);
});
