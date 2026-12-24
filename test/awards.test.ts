import { expect, test } from 'vitest';
import { Checkpoints } from '../web/src/rules/checkpoints.ts';
import { STICKERS, StickerBook, matchStickers, roundStickers, type MatchPlayer, type RoundPlayer } from '../web/src/rules/awards.ts';

test('racers go back to the last safe spot, or the one before if it is a trap', () => {
  const c = new Checkpoints('start');
  const play = (frames: number, points: number) => { for (let i = 0; i < frames; i++) c.update(points, () => `at ${points}`); };
  play(100, 100);
  expect(c.restart()).toBe('start'); // not alive for long enough since
  play(400, 100);
  play(400, 200);
  expect(c.restart()).toBe('at 200');
  play(10, 200);
  expect(c.restart()).toBe('at 100');
  play(10, 200);
  expect(c.restart()).toBe('start');
  expect(c.restart()).toBe('start');
});

test('stickers go to whoever earned them', () => {
  const p = (score: number, more?: Partial<RoundPlayer>): RoundPlayer => ({ score, deaths: 0, time: null, ledLate: null, ...more });
  const round = (players: RoundPlayer[], more?: { hard?: boolean; race?: boolean; oldBest?: number }) => roundStickers({ players, ...more }).map(({ player, id }) => `${player} ${id}`);
  expect(round([p(100), p(98)])).toStrictEqual(['0 photo']);
  expect(round([p(100), p(10, { ledLate: true })])).toStrictEqual(['0 runaway']);
  expect(round([p(100, { ledLate: false, deaths: 3 }), p(80, { ledLate: true })])).toStrictEqual(['0 buzzer', '0 phoenix']);
  expect(round([p(50), p(50)])).toStrictEqual(['0 twins', '1 twins']);
  expect(round([p(0), p(0)])).toStrictEqual([]);
  expect(round([p(100), p(70)], { hard: true })).toStrictEqual(['0 flawless']);
  expect(round([p(1800, { time: 37 }), p(600)], { race: true })).toStrictEqual(['0 speedy', '0 first']);
  expect(round([p(120)], { oldBest: 100 })).toStrictEqual(['0 record']);
  expect(round([p(120)])).toStrictEqual([]);

  const m = (total: number, halfway: number, more?: Partial<MatchPlayer>): MatchPlayer => ({ bot: false, total, halfway, deaths: 0, presses: 0, earned: 0, ...more });
  const match = (history: number[][], players: MatchPlayer[]) => matchStickers({ history, players }).map(({ player, id }) => `${player} ${id}`);
  expect(match([[0], [0], [0]], [m(3, 1), m(1, 0)])).toStrictEqual(['0 sweep', '1 sport']);
  expect(match([[1], [0], [0], [0]], [m(3, 0), m(1, 1, { earned: 1 })])).toStrictEqual(['0 hattrick', '0 comeback']);
  expect(match([[1], [0]], [m(2, 1, { deaths: 6, presses: 9 }), m(1, 1, { presses: 5 })])).toStrictEqual(['0 masher', '0 stubborn', '1 cool']);
  expect(match([[]], [m(0, 0)])).toStrictEqual([]); // nothing to be a good sport about on your own
  expect(match([[1]], [m(1, 1, { presses: 5 }), m(2, 1, { bot: true, presses: 500 })])).not.toContain('1 masher');
});

test('the sticker book remembers, and survives nonsense in storage', () => {
  const store = new Map([['game-rotation:stickers', 'not json']]);
  const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } };
  const book = new StickerBook(storage);
  expect(book.add('photo')).toBe(true);
  expect(book.add('photo')).toBe(false);
  expect(new StickerBook(storage).counts.photo).toBe(2);
  expect(new StickerBook(storage).found).toBe(1);
  expect(new Set(STICKERS.map((s) => s.id)).size).toBe(STICKERS.length);
});
