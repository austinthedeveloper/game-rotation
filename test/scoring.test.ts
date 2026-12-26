import { expect, test } from 'vitest';
import { readValue, findValue, playerButtons, ScoreKeeper, scoreText } from '../shared/challenge.ts';
import { BIT } from '../shared/buttons.ts';
import type { Scoring } from '../shared/level.ts';

test('findValue finds each encoding and readValue agrees', () => {
  const ram = new Uint8Array(4096);
  ram.set([0x39, 0x30], 100); // 12345 int le
  ram.set([1, 0x23, 0x45], 200); // bcd be
  ram.set([5, 0, 4, 0, 3, 0, 2, 0, 1, 0], 300); // digits le, stride 2
  const found = findValue(ram, 12345);
  for (const [addr, format] of [['0064', 'int'], ['00c8', 'bcd'], ['012c', 'digits']]) {
    expect(found.some((s) => s.addr === addr && s.format === format), `${format} at ${addr}`).toBe(true);
  }
  for (const s of found) expect(readValue(ram, s)).toBe(12345);
});

test('score keeper banks gains across resets, deaths and wins', () => {
  const ram = new Uint8Array(16);
  const k = new ScoreKeeper({ score: { addr: '0', size: 1, scale: 10 }, lives: { addr: '1', size: 1 }, win: { addr: '2', size: 1, in: [1] }, winBonus: 7 });
  ram[1] = 3; k.sync(ram);
  ram[0] = 5; expect(k.update(ram)).toBe(null);
  ram[0] = 0; ram[1] = 2; expect(k.update(ram)).toBe('died');
  ram[1] = 3; k.sync(ram);
  ram[0] = 2; ram[2] = 1; expect(k.update(ram)).toBe('won');
  expect([k.points, k.deaths, k.wins]).toStrictEqual([77, 1, 1]);
});

test('a win rule can fire when a value changes', () => {
  const ram = new Uint8Array(16);
  const k = new ScoreKeeper({ score: { addr: '0', size: 1 }, win: [{ addr: '5', size: 1, in: [8] }, { addr: '4', size: 1, not: [6] }], winBonus: 5 });
  ram[4] = 6; k.sync(ram);
  expect(k.update(ram)).toBe(null);
  ram[4] = 33;
  expect(k.update(ram)).toBe('won');
  expect(k.points).toBe(5);
});

test('left-aligned digits stop at the first blank', () => {
  const ram = Uint8Array.from([3, 9, 6, 9, 1, 9, 0, 9, 5, 9]); // "250", a blank, then leftovers
  expect(readValue(ram, { addr: '0', size: 5, format: 'digits', zero: 1, stride: 2, align: 'left' })).toBe(250);
});

test('several scores all pay', () => {
  const ram = new Uint8Array(16);
  const k = new ScoreKeeper({ score: [{ addr: '0', size: 1, scale: 100 }, { addr: '1', size: 1, scale: 20 }] });
  k.sync(ram);
  ram[0] = 1; ram[1] = 5; k.update(ram);
  expect(k.points).toBe(200);
});

test('damage pays for drops only', () => {
  const ram = new Uint8Array(16);
  const k = new ScoreKeeper({ score: { addr: '0', size: 1 }, damage: { addrs: ['3'], scale: 20 } });
  k.sync(ram);
  ram[3] = 10; k.update(ram);
  ram[3] = 7; k.update(ram);
  k.update(ram);
  expect(k.points).toBe(60);
});

test('exploring pays once for each new square, even after a restart', () => {
  const ram = new Uint8Array(16);
  const k = new ScoreKeeper({ explore: { x: { addr: '0', size: 1 }, y: { addr: '1', size: 1 }, cell: 32, points: 10 } });
  k.sync(ram);
  ram[0] = 31; k.update(ram);
  expect(k.points).toBe(0);
  ram[0] = 32; k.update(ram);
  ram[1] = 40; k.update(ram);
  expect(k.points).toBe(20);
  ram[0] = 0; ram[1] = 0; k.sync(ram);
  ram[0] = 40; k.update(ram);
  expect(k.points).toBe(20);
});

test('with a short memory, another lap pays again but driving in circles doesn\'t', () => {
  const drive = (spots: number[]) => {
    const ram = new Uint8Array(1);
    const k = new ScoreKeeper({ explore: { x: { addr: '0', size: 1 }, cell: 1, points: 10, memory: 3 } });
    k.sync(ram);
    for (const spot of spots) { ram[0] = spot; k.update(ram); }
    return k.points;
  };
  expect(drive([1, 2, 3, 4, 5])).toBe(50);
  expect(drive([1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5])).toBe(110);
  expect(drive([1, 2, 1, 0, 1, 2, 1, 0])).toBe(20);
});

test('racing pays for distance, not for going backwards or a counter updating late', () => {
  const ram = Uint8Array.from([127, 28, 30]); // just behind the start line, 30 stretches to a lap
  const k = new ScoreKeeper({ race: { lap: '0', spot: '1', spots: '2', points: 10 } });
  k.sync(ram);
  ram[1] = 29; k.update(ram);
  expect(k.points).toBe(10);
  ram[0] = 128; k.update(ram); // the lap ticks over a frame before the stretch does
  ram[1] = 0; k.update(ram);
  expect(k.points).toBe(20);
  ram[0] = 127; ram[1] = 25; k.update(ram);
  ram[0] = 128; ram[1] = 1; k.update(ram);
  expect(k.points).toBe(30);
});

test('outlasting pays only while you are still in', () => {
  const ram = Uint8Array.from([255, 255, 255, 0]);
  const k = new ScoreKeeper({ outlast: { own: '0', others: ['1', '2', '3'], points: 100 } });
  k.sync(ram);
  ram[1] = 0; k.update(ram); k.update(ram);
  expect(k.points).toBe(100);
  ram[0] = 0; k.update(ram);
  ram[2] = 0; k.update(ram);
  expect(k.points).toBe(100);
});

test('buttons can be swapped and blocked for a game', () => {
  const pressed = playerButtons({ buttons: { b: 'a', y: 'b' }, block: ['start'] });
  expect(pressed(BIT.b)).toBe(BIT.a);
  expect(pressed(BIT.y | BIT.left)).toBe(BIT.b | BIT.left);
  expect(pressed(BIT.start)).toBe(0);
});

test('shared damage goes to the closest player, and a new area makes old ground count again', () => {
  const ram = new Uint8Array(32);
  const put = (at: number, v: number) => { ram[at] = v >> 8; ram[at + 1] = v & 255; };
  const seat = (own: string, other: string) => new ScoreKeeper({ damage: { addrs: ['a'], scale: 5, near: { own, others: [other], offset: 2 } } });
  const [a, b] = [seat('0', '2'), seat('2', '0')];
  const fight = () => { a.update(ram); b.update(ram); };
  put(0, 300); put(2, 600); put(12, 350); ram[10] = 20;
  a.sync(ram); b.sync(ram);
  ram[10] = 16; fight();
  expect([a.points, b.points]).toStrictEqual([20, 0]);
  put(12, 590); ram[10] = 14; fight();
  expect([a.points, b.points]).toStrictEqual([20, 10]);

  const k = new ScoreKeeper({ explore: { x: { addr: '0', size: 2, order: 'be' }, area: { addr: '14', size: 1 }, cell: 100, points: 10 } });
  k.sync(ram); const start = k.points;
  put(0, 400); k.update(ram); expect(k.points).toBe(start + 10);
  put(0, 300); k.update(ram); expect(k.points).toBe(start + 10);
  ram[0x14] = 1; k.update(ram); expect(k.points).toBe(start + 20);
});

test('a race pays for how far along you are, then for how soon you finish', () => {
  const race: Scoring = { finish: { x: [{ addr: '0000', size: 1, scale: 256 }, { addr: '0001', size: 1 }], to: 1040, when: { addr: '0002', size: 1, in: [4] } } };
  const run = (frames: number) => {
    const ram = new Uint8Array(4);
    ram[1] = 40;
    const k = new ScoreKeeper(race);
    k.sync(ram);
    ram.set([2, 28]); // 540: half way
    expect(k.update(ram)).toBe(null);
    expect(k.points).toBe(500);
    expect(scoreText(race, k.points)).toBe('50%');
    ram.set([0, 40]);
    k.sync(ram); // back at the start after dying
    for (let i = 2; i < frames; i++) k.update(ram);
    expect(k.points).toBe(500);
    ram[2] = 4;
    expect(k.update(ram)).toBe('finished');
    return k;
  };
  const [quick, slow] = [run(1800), run(3600)];
  expect(quick.time).toBe(30);
  expect(scoreText(race, quick.points)).toBe('30.0 s');
  expect(quick.points).toBeGreaterThan(slow.points);
  expect(slow.points).toBeGreaterThan(1000);
});
