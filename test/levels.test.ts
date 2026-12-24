import { expect, test } from 'vitest';
import { parseScript } from '../shared/emulator.ts';
import challenges from '../challenges/index.ts';
import { categoriesOf } from '../challenges/categories.ts';
import { volume } from '../challenges/volume.ts';

test('built-in challenges are well formed', () => {
  expect(new Set(challenges.map((c) => c.id)).size).toBe(challenges.length);
  for (const c of challenges) {
    expect(c.rom).toMatch(/^[0-9a-f]{40}$/);
    expect(c.title && c.group && c.goal && (c.seats ?? [c]).every((s) => s.win || s.damage || s.finish || s.explore || s.outlast || s.race || [s.score].flat().every((spec) => spec?.addr)), c.id).toBeTruthy();
    expect([1, 2, 3], `${c.id} has a difficulty`).toContain(c.difficulty);
    expect(c.lives || c.dead || c.seats || ['NBA Jam', 'Tiny Toon Wacky Sports', 'ACME All-Stars', 'Uniracers', 'Uniracers: Race', 'Kirby Super Star'].includes(c.group), `${c.id} can detect a death`).toBeTruthy(); // nobody dies in sports, races or a walk
    for (const s of c.setup) parseScript(typeof s === 'string' ? s : s.input);
  }
});

test('every built-in game has known categories, and shared screens are multiplayer', () => {
  for (const c of challenges) {
    expect(c.categories.some((name) => name !== 'Multiplayer'), `${c.group} has a category`).toBe(true);
    expect(c.categories.includes('Multiplayer'), c.id).toBe(Boolean(c.seats));
  }
  expect(categoriesOf({ group: 'Super Mario Kart: Battle Mode', seats: [] })).toStrictEqual(['Multiplayer', 'Racing', 'Party']);
  expect(categoriesOf({ group: 'Mortal Kombat 3: Versus', seats: [] })).toStrictEqual(['Multiplayer', 'Fighting']);
  expect(categoriesOf({ group: 'My own game' })).toStrictEqual([]);
});

test('every built-in game has a loudness', () => {
  for (const c of challenges) expect(volume[c.rom] >= 0.3 && volume[c.rom] <= 2.5, c.id).toBe(true);
});
