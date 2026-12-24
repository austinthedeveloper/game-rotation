import test from 'node:test';
import { once } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import { buildRotation, roundPoints, places, fits, roundsWon, seatPlayers } from '../web/src/rotation.ts';
import { readValue, findValue, playerButtons, ScoreKeeper, scoreText } from '../shared/challenge.ts';
import { Checkpoints } from '../web/src/checkpoints.ts';
import { STICKERS, StickerBook, matchStickers, roundStickers, type MatchPlayer, type RoundPlayer } from '../web/src/awards.ts';
import { BIT } from '../shared/buttons.ts';
import { parseScript } from '../shared/emulator.ts';
import type { FromPhones, Scoring, ToPhone } from '../shared/types.ts';
import { nearest } from '../web/src/menu.ts';
import { computerPlayer, seeded } from '../shared/bot.ts';
import challenges from '../challenges/index.ts';
import { categoriesOf } from '../challenges/categories.ts';
import { Library } from '../server/library.ts';
import { readGame } from '../server/games.ts';
import { checkChips, checkEmulators, checkGames, checkLevels, checkNode, checkSupported } from '../server/setup.ts';
import { Records } from '../server/records.ts';
import { tally, turnLetter, votedDown } from '../web/src/records.ts';
import { Phones, addresses } from '../server/phones.ts';
import { decode, encode } from '../server/socket.ts';
import { qr } from '../web/src/qr.ts';
import { volume } from '../challenges/volume.ts';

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
test('the d-pad goes to the closest control in its direction, and stays on the row going sideways', () => {
  const box = (left: number, top: number, width = 100, height = 40) => ({ left, top, right: left + width, bottom: top + height });
  const others = [box(120, 0), box(240, 0), box(0, 60, 340), box(120, 120)];
  const from = box(0, 0);
  assert.equal(nearest(from, others, 1, 0), 0);
  assert.equal(nearest(from, others, 0, 1), 2);
  assert.equal(nearest(from, others, -1, 0), -1);
  assert.equal(nearest(from, others, 0, -1), -1);
  assert.equal(nearest(others[2], [from, others[3]], 0, 1), 1);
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
    assert.ok(c.title && c.group && c.goal && (c.seats ?? [c]).every((s) => s.damage || s.finish || s.explore || s.outlast || s.race || [s.score].flat().every((spec) => spec?.addr)), c.id);
    assert.ok([1, 2, 3].includes(c.difficulty), `${c.id} has a difficulty`);
    assert.ok(c.lives || c.dead || c.seats || ['NBA Jam', 'Tiny Toon Wacky Sports', 'ACME All-Stars'].includes(c.group), `${c.id} can detect a death`); // nobody dies in sports, races or a walk
    for (const s of c.setup) parseScript(typeof s === 'string' ? s : s.input);
  }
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
test('a seeded computer player is repeatable and keeps using all its buttons', () => {
  const play = (seed: number) => { const next = computerPlayer({ random: seeded(seed) }); return Array.from({ length: 6000 }, next); };
  assert.deepEqual(play(1), play(1));
  for (const seed of [1, 2, 3, 4]) {
    const late = play(seed).slice(3000);
    for (const b of ['left', 'right', 'up', 'down', 'y', 'b', 'a'] as const) assert.ok(late.some((m) => m & BIT[b]), `seed ${seed} presses ${b}`);
  }
});
test('games are found in nested folders, once each', () => {
  const games = fs.mkdtempSync(path.join(os.tmpdir(), 'games-'));
  try {
    const add = (name: string, text: string) => {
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
test('zipped games and old Genesis dumps are read into plain cartridges', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'games-'));
  const save = (name: string, bytes: Buffer) => { fs.writeFileSync(path.join(folder, name), bytes); return path.join(folder, name); };
  const zip = (name: string, bytes: Buffer) => {
    const data = zlib.deflateRawSync(bytes), file = Buffer.from(name);
    const local = Buffer.alloc(30), entry = Buffer.alloc(46), end = Buffer.alloc(22);
    local.writeUInt32LE(0x04034b50); local.writeUInt16LE(file.length, 26);
    entry.writeUInt32LE(0x02014b50); entry.writeUInt16LE(8, 10); entry.writeUInt32LE(zlib.crc32(bytes), 16);
    entry.writeUInt32LE(data.length, 20); entry.writeUInt32LE(bytes.length, 24); entry.writeUInt16LE(file.length, 28);
    end.writeUInt32LE(0x06054b50); end.writeUInt16LE(1, 10); end.writeUInt32LE(30 + file.length + data.length, 16);
    return Buffer.concat([local, file, data, entry, file, end]);
  };
  try {
    const cartridge = Buffer.from(Array.from({ length: 0x8000 }, (_, i) => (i * 7) & 255));
    cartridge.write('SEGA GENESIS', 0x100);
    const smd = Buffer.alloc(512 + cartridge.length);
    for (let i = 0; i < cartridge.length / 2; i++) {
      const at = 512 + (i >> 13) * 0x4000 + (i & 0x1fff);
      smd[at] = cartridge[i * 2 + 1];
      smd[at + 0x2000] = cartridge[i * 2];
    }
    for (const file of [save('a.md', cartridge), save('b.smd', smd), save('c.zip', zip('Game.bin', cartridge))]) {
      const game = readGame(file)!;
      assert.equal(game.system, 'genesis');
      assert.ok(cartridge.equals(game.bytes), file);
    }
    assert.equal(readGame(save('d.zip', zip('Game.sfc', cartridge)))!.system, 'snes');
    assert.equal(readGame(save('e.zip', zip('notes.txt', cartridge))), null);
    assert.equal(readGame(save('f.bin', Buffer.alloc(2048))), null);
    const damaged = zip('Game.md', cartridge);
    damaged.writeUInt32LE(1, damaged.length - 22 - 7 - 46 + 16);
    assert.throws(() => readGame(save('g.zip', damaged)), /damaged/);
  } finally {
    fs.rmSync(folder, { recursive: true });
  }
});
test('buttons can be swapped and blocked for a game', () => {
  const pressed = playerButtons({ buttons: { b: 'a', y: 'b' }, block: ['start'] });
  assert.equal(pressed(BIT.b), BIT.a);
  assert.equal(pressed(BIT.y | BIT.left), BIT.b | BIT.left);
  assert.equal(pressed(BIT.start), 0);
});
test('every built-in game has known categories, and shared screens are multiplayer', () => {
  for (const c of challenges) {
    assert.ok(c.categories.some((name) => name !== 'Multiplayer'), `${c.group} has a category`);
    assert.equal(c.categories.includes('Multiplayer'), Boolean(c.seats), c.id);
  }
  assert.deepEqual(categoriesOf({ group: 'Super Mario Kart: Battle Mode', seats: [] }), ['Multiplayer', 'Racing', 'Party']);
  assert.deepEqual(categoriesOf({ group: 'Mortal Kombat 3: Versus', seats: [] }), ['Multiplayer', 'Fighting']);
  assert.deepEqual(categoriesOf({ group: 'My own game' }), []);
});
test('every built-in game has a loudness', () => {
  for (const c of challenges) assert.ok(volume[c.rom] >= 0.3 && volume[c.rom] <= 2.5, c.id);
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
  assert.deepEqual([a.points, b.points], [20, 0]);
  put(12, 590); ram[10] = 14; fight();
  assert.deepEqual([a.points, b.points], [20, 10]);

  const k = new ScoreKeeper({ explore: { x: { addr: '0', size: 2, order: 'be' }, area: { addr: '14', size: 1 }, cell: 100, points: 10 } });
  k.sync(ram); const start = k.points;
  put(0, 400); k.update(ram); assert.equal(k.points, start + 10);
  put(0, 300); k.update(ram); assert.equal(k.points, start + 10);
  ram[0x14] = 1; k.update(ram); assert.equal(k.points, start + 20);
});
test('setup says what is missing and when it is fine', () => {
  assert.deepEqual(['v22.16.0', 'v24.0.0', 'v22.12.0', 'v20.19.0'].map((v) => checkNode(v).status), ['ok', 'ok', 'problem', 'problem']);
  assert.equal(checkEmulators({ snes: '1', genesis: '1' }).status, 'ok');
  assert.match(checkEmulators({ snes: '1', genesis: null }).found, /Genesis/);

  const kart = challenges.find((c) => c.firmware === 'dsp1b')!;
  const chip = (files: { name: string; size: number }[], roms = [{ id: kart.rom }]) => checkChips({ files, roms, folder: 'firmware' })[0];
  assert.equal(chip([{ name: 'dsp1b.data.rom', size: 2048 }]).status, 'ok');
  assert.equal(chip([{ name: 'dsp1b.rom', size: 8192 }]).status, 'ok');
  assert.equal(chip([]).status, 'problem');
  assert.equal(chip([], []).status, 'optional');
  assert.match(chip([{ name: 'dsp1b.data.rom', size: 8192 }]).found, /should be 2,048/);
  assert.match(chip([{ name: 'DSP1.bin', size: 2048 }]).found, /called dsp1b\.data\.rom/);

  type Games = Parameters<typeof checkGames>[0];
  const games = (roms: Games['roms'], skipped: Games['skipped'] = []) => checkGames({ roms, challenges: [{ rom: 'a' }], skipped, folder: 'games' });
  assert.equal(games([]).status, 'problem');
  assert.equal(games([{ id: 'a', system: 'snes', name: 'A' }]).found, 'Found 1 SNES game');
  assert.equal(games([{ id: 'b', system: 'snes', name: 'B' }]).list?.length, 1);
  assert.equal(games([{ id: 'a', system: 'snes', name: 'A' }], [{ name: 'x.zip', problem: 'damaged zip file' }]).status, 'look');

  assert.equal(checkSupported(challenges.map((c) => ({ id: c.rom }))).status, 'ok');
  assert.equal(checkSupported([]).status, 'optional');
  const level = (more: { ready?: boolean; error?: string; missing?: string }) => ({ group: 'Game', title: 'Level', ready: false, ...more });
  assert.deepEqual([[], [{ ready: true }], [{ ready: false }], [{ error: 'x' }], [{ missing: 'dsp1b' }]].map((c) => checkLevels(c.map(level)).status),
    ['optional', 'ok', 'busy', 'problem', 'optional']);
  assert.deepEqual([checkLevels([level({})]), checkLevels([level({ ready: true }), level({})])].map((c) => c.playable), [false, true]);
});
test('files that cannot be played are reported, not hidden', () => {
  const games = fs.mkdtempSync(path.join(os.tmpdir(), 'games-'));
  try {
    fs.writeFileSync(path.join(games, 'good.sfc'), 'one');
    fs.writeFileSync(path.join(games, 'packed.7z'), 'two');
    fs.writeFileSync(path.join(games, 'broken.zip'), 'three');
    fs.writeFileSync(path.join(games, 'other.bin'), 'four');
    const library = new Library(games);
    assert.equal(library.roms().length, 1);
    assert.deepEqual(library.skipped().map((f) => f.name).sort(), ['broken.zip', 'other.bin', 'packed.7z']);
    assert.ok(library.skipped().every((f) => f.problem));
  } finally {
    fs.rmSync(games, { recursive: true });
  }
});
test('a race pays for how far along you are, then for how soon you finish', () => {
  const race: Scoring = { finish: { x: [{ addr: '0000', size: 1, scale: 256 }, { addr: '0001', size: 1 }], to: 1040, when: { addr: '0002', size: 1, in: [4] } } };
  const run = (frames: number) => {
    const ram = new Uint8Array(4);
    ram[1] = 40;
    const k = new ScoreKeeper(race);
    k.sync(ram);
    ram.set([2, 28]); // 540: half way
    assert.equal(k.update(ram), null);
    assert.equal(k.points, 500);
    assert.equal(scoreText(race, k.points), '50%');
    ram.set([0, 40]);
    k.sync(ram); // back at the start after dying
    for (let i = 2; i < frames; i++) k.update(ram);
    assert.equal(k.points, 500);
    ram[2] = 4;
    assert.equal(k.update(ram), 'finished');
    return k;
  };
  const [quick, slow] = [run(1800), run(3600)];
  assert.equal(quick.time, 30);
  assert.equal(scoreText(race, quick.points), '30.0 s');
  assert.ok(quick.points > slow.points && slow.points > 1000);
});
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
test('QR codes read back as what went in', () => {
  // a separate little reader, from the standard: unmask, walk the zigzag, check the correction bytes, unpack
  const text = 'http://192.168.100.200:4647/#ABCD';
  const grid = qr(text);
  const size = grid.length;
  assert.equal(size, 29); // version 3
  const fixed = (r: number, c: number) => (r < 9 && (c < 9 || c >= size - 8)) || (r >= size - 8 && c < 9) || r === 6 || c === 6
    || (Math.abs(r - 22) < 3 && Math.abs(c - 22) < 3);
  let bits = '';
  for (let pair = 0; pair < 14; pair++) {
    const right = size - 1 - pair * 2 - (pair > 10 ? 1 : 0);
    for (let i = 0; i < size; i++) {
      const r = pair % 2 ? i : size - 1 - i;
      for (const c of [right, right - 1]) if (!fixed(r, c)) bits += Number(grid[r][c] !== ((r + c) % 2 === 0));
    }
  }
  const bytes = bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)).slice(0, 70);
  const times = (a: number, b: number) => { let p = 0; for (; b; b >>= 1) { if (b & 1) p ^= a; a = (a << 1) ^ (a > 127 ? 0x11d : 0); } return p; };
  for (let i = 0, root = 1; i < 15; i++, root = times(root, 2)) assert.equal(bytes.reduce((sum, b) => times(sum, root) ^ b, 0), 0);
  const nibbles = bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
  assert.equal(nibbles[0], '4');
  const length = parseInt(nibbles.slice(1, 3), 16);
  assert.equal(Buffer.from(nibbles.slice(3, 3 + length * 2), 'hex').toString(), text);
  assert.equal([0, 1, 2, 3, 4, 5, 7, 8].map((c) => Number(grid[8][c])).join(''), '11101111');
});
test('socket messages survive being split up, and odd ones are refused', () => {
  const masked = (text: string) => { const m = [1, 2, 3, 4]; return Buffer.from([0x81, 0x80 | text.length, ...m, ...[...Buffer.from(text)].map((b, i) => b ^ m[i % 4])]); };
  const both = Buffer.concat([masked('{"mask":1}'), masked('{"mask":0}')]);
  for (let cut = 0; cut <= both.length; cut++) {
    const first = decode(both.subarray(0, cut));
    const second = decode(Buffer.concat([first.rest, both.subarray(cut)]));
    assert.deepEqual([...first.messages, ...second.messages].map((m) => m.body.toString()), ['{"mask":1}', '{"mask":0}']);
  }
  assert.throws(() => decode(encode('not masked'))); // browsers always mask
  assert.equal(encode('x'.repeat(200)).readUInt16BE(2), 200);
});
test('phones need the code, keep their number, and reach only the gamepad page', async () => {
  const pages = fs.mkdtempSync(path.join(os.tmpdir(), 'pages-'));
  const files = { 'phone.html': '<link href="/assets/phone.css"><script src="/assets/phone.js"></script>', 'index.html': 'the game', 'assets/phone.css': 'css', 'assets/phone.js': 'js', 'assets/game.js': 'the game' };
  fs.mkdirSync(path.join(pages, 'assets'));
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(pages, name), text);
  const phones = new Phones(0, pages);
  await phones.open();
  const { port, code } = phones.info();
  const base = `127.0.0.1:${port}`;
  // the game's page, listening in
  const seen: FromPhones[] = [];
  const game = http.createServer().on('upgrade', (req, socket) => phones.attach(req, socket)).listen(0, '127.0.0.1');
  await once(game, 'listening');
  const page = new WebSocket(`ws://127.0.0.1:${(game.address() as AddressInfo).port}/phones`);
  page.onmessage = (e: MessageEvent<string>) => { seen.push(JSON.parse(e.data) as FromPhones); };
  await new Promise((r) => { page.onopen = r; });
  const until = async (check: () => boolean) => { for (let i = 0; i < 200 && !check(); i++) await new Promise((r) => setTimeout(r, 10)); assert.ok(check()); };
  const join = (code: string, id: string) => {
    const socket = new WebSocket(`ws://${base}/play?code=${code}&id=${id}`, { headers: { Origin: `http://${base}` } } as unknown as string[]); // Node takes headers here, unlike browsers
    const got: ToPhone[] = [];
    socket.onmessage = (e: MessageEvent<string>) => { got.push(JSON.parse(e.data) as ToPhone); };
    return { socket, got };
  };
  try {
    for (const page of ['/', '/assets/phone.css', '/assets/phone.js']) assert.equal((await fetch(`http://${base}${page}`)).status, 200);
    for (const page of ['/api/library', '/index.html', '/assets/game.js', '/..%2fserver.ts']) assert.equal((await fetch(`http://${base}${page}`)).status, 404);
    const wrong = join('AAAA', 'somebody-else');
    await until(() => wrong.got.some((m) => m.sorry === 'code'));
    assert.equal(phones.info().connected, 0);
    const a = join(code, 'first-phone');
    await until(() => seen.some((m) => m.phone === 1 && m.fresh));
    a.socket.send('{"mask":9}');
    await until(() => seen.some((m) => m.phone === 1 && m.mask === 9));
    a.socket.close();
    await until(() => seen.some((m) => m.gone === 1));
    const b = join(code, 'other-phone');
    await until(() => seen.some((m) => m.phone === 2));
    seen.length = 0;
    const again = join(code, 'first-phone');
    await until(() => seen.some((m) => m.phone === 1 && m.fresh));
    b.socket.close();
    again.socket.close();
  } finally {
    phones.close();
    page.close();
    game.close();
    fs.rmSync(pages, { recursive: true });
  }
});
test('leaderboards keep the ten best, each name once, and names can be put on later', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'records-'));
  const file = path.join(folder, 'data', 'records.json');
  try {
    const records = new Records(file);
    const { added } = records.add('a', 45, [{ name: 'P1', score: 50 }, { name: 'AUS', score: 80 }]);
    assert.equal(records.add('a', 45, [{ name: 'AUS', score: 70 }]).added[0], null); // not better than their own
    records.rename([added[0]!], 'ZED');
    assert.deepEqual(records.data.boards['a:45'].map((e) => [e.name, e.score]), [['AUS', 80], ['ZED', 50]]);
    records.rename([added[0]!], 'AUS'); // the same person after all
    assert.deepEqual(records.data.boards['a:45'].map((e) => e.score), [80]);
    records.add('a', 90, Array.from({ length: 12 }, (_, i) => ({ name: `N${i}`, score: i + 1 })));
    assert.deepEqual(records.data.boards['a:90'].map((e) => e.score), [12, 11, 10, 9, 8, 7, 6, 5, 4, 3]);
    assert.throws(() => records.add('a', 45, [{ name: '<b>', score: 1 }]));
    assert.throws(() => records.add('a', 46, [{ name: 'AUS', score: 1 }]));
    records.vote('a', 1, 0);
    records.vote('b', 0, 3);
    assert.throws(() => records.vote('b', 0, 99));
    const again = new Records(file);
    assert.deepEqual(again.data, records.data);
    assert.deepEqual(tally(again.data.votes, [{ id: 'a' }, { id: 'b' }, { id: 'c' }]), { up: 1, down: 3, net: -2 });
    fs.writeFileSync(file, 'nonsense');
    assert.deepEqual(new Records(file).data, { boards: {}, votes: {} });
    assert.equal(fs.readdirSync(path.dirname(file)).filter((f) => f.includes('broken')).length, 1);
  } finally { fs.rmSync(folder, { recursive: true }); }
});
test('one bad level does not condemn its game', () => {
  const votes = { a: { up: 0, down: 3 }, b: { up: 0, down: 1 }, c: { up: 1, down: 0 } };
  const down = (...ids: string[]) => votedDown(votes, ids.map((id) => ({ id })));
  assert.deepEqual([down('a'), down('a', 'c'), down('a', 'b', 'c'), down('c'), down('new')], [true, false, true, false, false]);
});
test('letters turn both ways and wrap round', () => {
  assert.equal(turnLetter('AAA', 1, 1), 'ABA');
  assert.equal(turnLetter('AAA', 0, -1), '9AA');
});
test('the home network comes first', () => {
  const at = (address: string, internal = false) => [{ family: 'IPv4' as const, address, internal }];
  assert.deepEqual(addresses({ a: at('10.1.2.3'), b: at('127.0.0.1', true), c: at('192.168.1.5'), d: at('169.254.1.1') }), ['192.168.1.5', '10.1.2.3']);
});
