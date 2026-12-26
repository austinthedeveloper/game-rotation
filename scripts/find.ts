// Finds where a game keeps a number, from the memory scripts/explore.ts saved.
//
// npm run tool scripts/find.ts <file.ram> 0=0 3=400 5=1200
//   Each pair is tile=what the screen showed there. More tiles, and different values, give fewer false matches.
//   Also: 4=? (changed since the tile before), 4== (same as the tile before). These only work on single bytes.
//
// npm run tool scripts/find.ts <file.ram> lives
//   Bytes that count down from a small number, one at a time and not often, with the tiles where they drop. Record someone who
//   doesn't fight back ("press": "none") for a minute or more, and compare with where the sheet shows them dying.
import fs from 'node:fs';
import { findValue, readValue } from '../shared/challenge.ts';
import type { ValueSpec } from '../shared/level.ts';

const [file, ...pairs] = process.argv.slice(2);
const { size: SIZE } = JSON.parse(fs.readFileSync(`${file}.json`, 'utf8')) as { size: number };
const all = fs.readFileSync(file);
const tile = (i: number) => {
  const ram = all.subarray(i * SIZE, (i + 1) * SIZE);
  if (ram.length !== SIZE) throw new Error(`There is no tile ${i}`);
  return ram;
};

/** At which tiles a byte went down, if that's all it did: by one, several tiles apart, from 9 or less. */
function drops(addr: number) {
  const at: number[] = [];
  let now = tile(0)[addr];
  if (now > 9) return at;
  for (let i = 1; i < all.length / SIZE; i++) {
    const value = all[i * SIZE + addr];
    if (value === now) continue;
    if (value !== now - 1 || i - (at.at(-1) ?? 0) < 4) return [];
    at.push(i);
    now = value;
  }
  return at;
}

if (pairs[0] === 'lives') {
  const same = new Map<string, string[]>();
  for (let a = 0; a < SIZE; a++) {
    const at = drops(a);
    if (!at.length) continue;
    const key = `from ${tile(0)[a]}, at tiles ${at.join(', ')}`;
    same.set(key, [...same.get(key) ?? [], a.toString(16).padStart(4, '0')]);
  }
  // several drops say more than one, and few places more than many
  const best = [...same].sort(([a, x], [b, y]) => b.split(',').length - a.split(',').length || x.length - y.length);
  for (const [key, places] of best.slice(0, 20)) console.log(`${key}: ${places.slice(0, 8).join(' ')}${places.length > 8 ? ` and ${places.length - 8} more` : ''}`);
  process.exit();
}

const clues = pairs.map((p) => {
  const [, i, want] = /^(\d+)=(\d+|\?|=)$/.exec(p) ?? [];
  if (!want) throw new Error(`Bad clue "${p}"`);
  return { ram: tile(+i), before: /\d/.test(want) ? null : tile(+i - 1), want };
});
if (!clues.length) throw new Error('Give at least one clue, like 3=400');

const known = clues.filter((c) => !c.before);
const found: ValueSpec[] = [];
for (let a = 0; a < SIZE; a++) {
  if (clues.every((c) => (c.before ? (c.ram[a] !== c.before[a]) === (c.want === '?') : c.ram[a] === +c.want))) {
    found.push({ addr: a.toString(16).padStart(4, '0'), size: 1 });
  }
}
if (known.length === clues.length) {
  const biggest = known.reduce((a, b) => (+b.want > +a.want ? b : a));
  found.push(...findValue(biggest.ram, +biggest.want).filter((spec) => known.every((c) => readValue(c.ram, spec) === +c.want)));
}
console.log(`${found.length} matches${found.length > 40 ? ', first 40' : ''}`);
for (const spec of found.slice(0, 40)) console.log(JSON.stringify(spec));
