import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { buildRotation, roundPoints, places, fits, seatPlayers } from '../public/js/rotation.js';
import { readValue, findValue, ScoreKeeper } from '../public/js/challenge.js';
import { parseScript, BIT } from '../public/js/emulator.js';
import { computerPlayer, seeded } from '../public/js/bot.js';
import challenges from '../challenges/index.js';
import { Library } from '../server/library.js';

test('rotation never plays the same game twice in a row and spreads games evenly', () => {
  for (let i = 0; i < 200; i++) {
    const r = buildRotation(challenges, 12);
    assert.equal(r.length, 12);
    const counts = {};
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
test('findValue finds each encoding and readValue agrees', () => {
  const ram = new Uint8Array(4096);
  ram.set([0x39, 0x30], 100); // 12345 int le
  ram.set([1, 0x23, 0x45], 200); // bcd be
  ram.set([5, 0, 4, 0, 3, 0, 2, 0, 1, 0], 300); // digits le, stride 2
  const found = findValue(ram, 12345);
  for (const [addr, format] of [['0064', 'int'], ['00c8', 'bcd'], ['012c', 'digits']]) {
    assert.ok(found.some((s) => s.addr === addr && s.format === format), `${format} at ${addr}`);
  }
  for (const s of found) assert.equal(readValue(ram, s), 12345);
});
test('score keeper banks gains across resets, deaths and wins', () => {
  const ram = new Uint8Array(16);
  const k = new ScoreKeeper({ score: { addr: '0', size: 1, scale: 10 }, lives: { addr: '1', size: 1 }, win: { addr: '2', size: 1, in: [1] }, winBonus: 7 });
  ram[1] = 3; k.sync(ram);
  ram[0] = 5; assert.equal(k.update(ram), null);
  ram[0] = 0; ram[1] = 2; assert.equal(k.update(ram), 'died');
  ram[1] = 3; k.sync(ram);
  ram[0] = 2; ram[2] = 1; assert.equal(k.update(ram), 'won');
  assert.deepEqual([k.points, k.deaths, k.wins], [77, 1, 1]);
});
test('a win rule can fire when a value changes', () => {
  const ram = new Uint8Array(16);
  const k = new ScoreKeeper({ score: { addr: '0', size: 1 }, win: [{ addr: '5', size: 1, in: [8] }, { addr: '4', size: 1, not: [6] }], winBonus: 5 });
  ram[4] = 6; k.sync(ram);
  assert.equal(k.update(ram), null);
  ram[4] = 33;
  assert.equal(k.update(ram), 'won');
  assert.equal(k.points, 5);
});
test('left-aligned digits stop at the first blank', () => {
  const ram = Uint8Array.from([3, 9, 6, 9, 1, 9, 0, 9, 5, 9]); // "250", a blank, then leftovers
  assert.equal(readValue(ram, { addr: '0', size: 5, format: 'digits', zero: 1, stride: 2, align: 'left' }), 250);
});
test('several scores all pay', () => {
  const ram = new Uint8Array(16);
  const k = new ScoreKeeper({ score: [{ addr: '0', size: 1, scale: 100 }, { addr: '1', size: 1, scale: 20 }] });
  k.sync(ram);
  ram[0] = 1; ram[1] = 5; k.update(ram);
  assert.equal(k.points, 200);
});
test('damage pays for drops only', () => {
  const ram = new Uint8Array(16);
  const k = new ScoreKeeper({ score: { addr: '0', size: 1 }, damage: { addrs: ['3'], scale: 20 } });
  k.sync(ram);
  ram[3] = 10; k.update(ram);
  ram[3] = 7; k.update(ram);
  k.update(ram);
  assert.equal(k.points, 60);
});
test('exploring pays once for each new square, even after a restart', () => {
  const ram = new Uint8Array(16);
  const k = new ScoreKeeper({ explore: { x: { addr: '0', size: 1 }, y: { addr: '1', size: 1 }, cell: 32, points: 10 } });
  k.sync(ram);
  ram[0] = 31; k.update(ram);
  assert.equal(k.points, 0);
  ram[0] = 32; k.update(ram);
  ram[1] = 40; k.update(ram);
  assert.equal(k.points, 20);
  ram[0] = 0; ram[1] = 0; k.sync(ram);
  ram[0] = 40; k.update(ram);
  assert.equal(k.points, 20);
});
test('racing pays for distance, not for going backwards or a counter updating late', () => {
  const ram = Uint8Array.from([127, 28, 30]); // just behind the start line, 30 stretches to a lap
  const k = new ScoreKeeper({ race: { lap: '0', spot: '1', spots: '2', points: 10 } });
  k.sync(ram);
  ram[1] = 29; k.update(ram);
  assert.equal(k.points, 10);
  ram[0] = 128; k.update(ram); // the lap ticks over a frame before the stretch does
  ram[1] = 0; k.update(ram);
  assert.equal(k.points, 20);
  ram[0] = 127; ram[1] = 25; k.update(ram);
  ram[0] = 128; ram[1] = 1; k.update(ram);
  assert.equal(k.points, 30);
});
test('outlasting pays only while you are still in', () => {
  const ram = Uint8Array.from([255, 255, 255, 0]);
  const k = new ScoreKeeper({ outlast: { own: '0', others: ['1', '2', '3'], points: 100 } });
  k.sync(ram);
  ram[1] = 0; k.update(ram); k.update(ram);
  assert.equal(k.points, 100);
  ram[0] = 0; k.update(ram);
  ram[2] = 0; k.update(ram);
  assert.equal(k.points, 100);
});
test('input scripts parse and reject typos', () => {
  assert.deepEqual(parseScript('10 5:start 3:right+b'), [[10, 0], [5, BIT.start], [3, BIT.right | BIT.b]]);
  assert.deepEqual(parseScript('2*(5 6:b) 9'), [[5, 0], [6, BIT.b], [5, 0], [6, BIT.b], [9, 0]]);
  assert.throws(() => parseScript('5:strat'));
  assert.throws(() => parseScript('x'));
});
test('built-in challenges are well formed', () => {
  assert.equal(new Set(challenges.map((c) => c.id)).size, challenges.length);
  for (const c of challenges) {
    assert.match(c.rom, /^[0-9a-f]{40}$/);
    assert.ok(c.title && c.group && c.goal && (c.seats ?? [c]).every((s) => s.damage || s.explore || s.outlast || s.race || [s.score].flat().every((spec) => spec?.addr)), c.id);
    assert.ok([1, 2, 3].includes(c.difficulty), `${c.id} has a difficulty`);
    assert.ok(c.lives || c.dead || c.seats || ['NBA Jam', 'Tiny Toon Wacky Sports', 'Super Mario Kart'].includes(c.group), `${c.id} can detect a death`); // nobody dies in sports or races
    for (const s of c.setup) parseScript(typeof s === 'string' ? s : s.input);
  }
});

test('shared challenges only come up with the right number of players', () => {
  const court = { seats: [{}, {}, {}] };
  assert.deepEqual([1, 2, 3, 4].map((n) => fits(court, n)), [false, false, true, false]);
  assert.deepEqual([1, 2, 3, 4].map((n) => fits({ seats: [{}, {}], pairs: true }, n)), [false, true, true, true]);
  assert.ok(fits({}, 1));
});
test('pairs meet every opponent, and an odd player out sits alone', () => {
  const duel = { seats: [{}, {}], pairs: true };
  assert.deepEqual(seatPlayers({}, ['a', 'b']), [['a'], ['b']]);
  assert.deepEqual(seatPlayers(duel, ['a', 'b'], 5), [['a', 'b']]);
  const met = new Set([0, 1, 2].flatMap((r) => seatPlayers(duel, ['a', 'b', 'c', 'd'], r).map((t) => [...t].sort().join(''))));
  assert.equal(met.size, 6);
  const alone = [0, 1, 2].map((r) => seatPlayers(duel, ['a', 'b', 'c'], r).find((t) => t.length === 1)[0]);
  assert.deepEqual([...alone].sort(), ['a', 'b', 'c']);
});
test('a seeded computer player is repeatable and keeps using all its buttons', () => {
  const play = (seed) => { const next = computerPlayer({ random: seeded(seed) }); return Array.from({ length: 6000 }, next); };
  assert.deepEqual(play(1), play(1));
  for (const seed of [1, 2, 3, 4]) {
    const late = play(seed).slice(3000);
    for (const b of ['left', 'right', 'up', 'down', 'y', 'b', 'a']) assert.ok(late.some((m) => m & BIT[b]), `seed ${seed} presses ${b}`);
  }
});
test('games are found in nested folders, once each', () => {
  const games = fs.mkdtempSync(path.join(os.tmpdir(), 'games-'));
  try {
    const add = (name, text) => {
      fs.mkdirSync(path.dirname(path.join(games, name)), { recursive: true });
      fs.writeFileSync(path.join(games, name), text);
    };
    add('Top (USA).sfc', 'one');
    add('snes/platformers/a/Deep (USA) (Rev 1).SMC', 'two');
    add('snes/copy/Top again.sfc', 'one');
    add('snes/notes.txt', 'three');
    add('.trash/Gone.sfc', 'four');
    const found = new Library(games).roms();
    assert.equal(found.length, 2);
    assert.ok(found.some((r) => r.name === 'Deep'));
  } finally {
    fs.rmSync(games, { recursive: true });
  }
});
