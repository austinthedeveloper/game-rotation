import test from 'node:test';
import assert from 'node:assert/strict';
import { parseScript } from '../shared/emulator.ts';
import challenges from '../challenges/index.ts';
import { categoriesOf } from '../challenges/categories.ts';
import { volume } from '../challenges/volume.ts';

test('built-in challenges are well formed', () => {
  assert.equal(new Set(challenges.map((c) => c.id)).size, challenges.length);
  for (const c of challenges) {
    assert.match(c.rom, /^[0-9a-f]{40}$/);
    assert.ok(c.title && c.group && c.goal && (c.seats ?? [c]).every((s) => s.win || s.damage || s.finish || s.explore || s.outlast || s.race || [s.score].flat().every((spec) => spec?.addr)), c.id);
    assert.ok([1, 2, 3].includes(c.difficulty), `${c.id} has a difficulty`);
    assert.ok(c.lives || c.dead || c.seats || ['NBA Jam', 'Tiny Toon Wacky Sports', 'ACME All-Stars', 'Uniracers', 'Uniracers: Race', 'Kirby Super Star'].includes(c.group), `${c.id} can detect a death`); // nobody dies in sports, races or a walk
    for (const s of c.setup) parseScript(typeof s === 'string' ? s : s.input);
  }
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
