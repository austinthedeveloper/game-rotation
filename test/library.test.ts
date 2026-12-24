import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { expect, test } from 'vitest';
import challenges from '../challenges/index.ts';
import { Library } from '../server/library.ts';
import { readGame } from '../server/games.ts';
import { checkChips, checkEmulators, checkGames, checkLevels, checkNode, checkSupported } from '../server/setup.ts';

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
    expect(found.length).toBe(2);
    expect(found.some((r) => r.name === 'Deep')).toBe(true);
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
      expect(game.system).toBe('genesis');
      expect(cartridge.equals(game.bytes), file).toBe(true);
    }
    expect(readGame(save('d.zip', zip('Game.sfc', cartridge)))!.system).toBe('snes');
    expect(readGame(save('e.zip', zip('notes.txt', cartridge)))).toBe(null);
    expect(readGame(save('f.bin', Buffer.alloc(2048)))).toBe(null);
    const damaged = zip('Game.md', cartridge);
    damaged.writeUInt32LE(1, damaged.length - 22 - 7 - 46 + 16);
    expect(() => readGame(save('g.zip', damaged))).toThrow(/damaged/);
  } finally {
    fs.rmSync(folder, { recursive: true });
  }
});

test('setup says what is missing and when it is fine', () => {
  expect(['v22.16.0', 'v24.0.0', 'v22.12.0', 'v20.19.0'].map((v) => checkNode(v).status)).toStrictEqual(['ok', 'ok', 'problem', 'problem']);
  expect(checkEmulators({ snes: '1', genesis: '1' }).status).toBe('ok');
  expect(checkEmulators({ snes: '1', genesis: null }).found).toMatch(/Genesis/);

  const kart = challenges.find((c) => c.firmware === 'dsp1b')!;
  const chip = (files: { name: string; size: number }[], roms = [{ id: kart.rom }]) => checkChips({ files, roms, folder: 'firmware' })[0];
  expect(chip([{ name: 'dsp1b.data.rom', size: 2048 }]).status).toBe('ok');
  expect(chip([{ name: 'dsp1b.rom', size: 8192 }]).status).toBe('ok');
  expect(chip([]).status).toBe('problem');
  expect(chip([], []).status).toBe('optional');
  expect(chip([{ name: 'dsp1b.data.rom', size: 8192 }]).found).toMatch(/should be 2,048/);
  expect(chip([{ name: 'DSP1.bin', size: 2048 }]).found).toMatch(/called dsp1b\.data\.rom/);

  type Games = Parameters<typeof checkGames>[0];
  const games = (roms: Games['roms'], skipped: Games['skipped'] = []) => checkGames({ roms, challenges: [{ rom: 'a' }], skipped, folder: 'games' });
  expect(games([]).status).toBe('problem');
  expect(games([{ id: 'a', system: 'snes', name: 'A' }]).found).toBe('Found 1 SNES game');
  expect(games([{ id: 'b', system: 'snes', name: 'B' }]).list?.length).toBe(1);
  expect(games([{ id: 'a', system: 'snes', name: 'A' }], [{ name: 'x.zip', problem: 'damaged zip file' }]).status).toBe('look');

  expect(checkSupported(challenges.map((c) => ({ id: c.rom }))).status).toBe('ok');
  expect(checkSupported([]).status).toBe('optional');
  const level = (more: { ready?: boolean; error?: string; missing?: string }) => ({ group: 'Game', title: 'Level', ready: false, ...more });
  expect([[], [{ ready: true }], [{ ready: false }], [{ error: 'x' }], [{ missing: 'dsp1b' }]].map((c) => checkLevels(c.map(level)).status)).toStrictEqual(['optional', 'ok', 'busy', 'problem', 'optional']);
  expect([checkLevels([level({})]), checkLevels([level({ ready: true }), level({})])].map((c) => c.playable)).toStrictEqual([false, true]);
});

test('files that cannot be played are reported, not hidden', () => {
  const games = fs.mkdtempSync(path.join(os.tmpdir(), 'games-'));
  try {
    fs.writeFileSync(path.join(games, 'good.sfc'), 'one');
    fs.writeFileSync(path.join(games, 'packed.7z'), 'two');
    fs.writeFileSync(path.join(games, 'broken.zip'), 'three');
    fs.writeFileSync(path.join(games, 'other.bin'), 'four');
    const library = new Library(games);
    expect(library.roms().length).toBe(1);
    expect(library.skipped().map((f) => f.name).sort()).toStrictEqual(['broken.zip', 'other.bin', 'packed.7z']);
    expect(library.skipped().every((f) => f.problem)).toBe(true);
  } finally {
    fs.rmSync(games, { recursive: true });
  }
});
