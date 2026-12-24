import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test } from 'vitest';
import { Records } from '../server/records.ts';
import { tally, turnLetter, votedDown } from '../web/src/party/records.ts';

test('leaderboards keep the ten best, each name once, and names can be put on later', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'records-'));
  const file = path.join(folder, 'data', 'records.json');
  try {
    const records = new Records(file);
    const { added } = records.add('a', 45, [{ name: 'P1', score: 50 }, { name: 'AUS', score: 80 }]);
    expect(records.add('a', 45, [{ name: 'AUS', score: 70 }]).added[0]).toBe(null); // not better than their own
    records.rename([added[0]!], 'ZED');
    expect(records.data.boards['a:45'].map((e) => [e.name, e.score])).toStrictEqual([['AUS', 80], ['ZED', 50]]);
    records.rename([added[0]!], 'AUS'); // the same person after all
    expect(records.data.boards['a:45'].map((e) => e.score)).toStrictEqual([80]);
    records.add('a', 90, Array.from({ length: 12 }, (_, i) => ({ name: `N${i}`, score: i + 1 })));
    expect(records.data.boards['a:90'].map((e) => e.score)).toStrictEqual([12, 11, 10, 9, 8, 7, 6, 5, 4, 3]);
    expect(() => records.add('a', 45, [{ name: '<b>', score: 1 }])).toThrow();
    expect(() => records.add('a', 46, [{ name: 'AUS', score: 1 }])).toThrow();
    records.vote('a', 1, 0);
    records.vote('b', 0, 3);
    expect(() => records.vote('b', 0, 99)).toThrow();
    const again = new Records(file);
    expect(again.data).toStrictEqual(records.data);
    expect(tally(again.data.votes, [{ id: 'a' }, { id: 'b' }, { id: 'c' }])).toStrictEqual({ up: 1, down: 3, net: -2 });
    fs.writeFileSync(file, 'nonsense');
    expect(new Records(file).data).toStrictEqual({ boards: {}, votes: {} });
    expect(fs.readdirSync(path.dirname(file)).filter((f) => f.includes('broken')).length).toBe(1);
  } finally { fs.rmSync(folder, { recursive: true }); }
});

test('one bad level does not condemn its game', () => {
  const votes = { a: { up: 0, down: 3 }, b: { up: 0, down: 1 }, c: { up: 1, down: 0 } };
  const down = (...ids: string[]) => votedDown(votes, ids.map((id) => ({ id })));
  expect([down('a'), down('a', 'c'), down('a', 'b', 'c'), down('c'), down('new')]).toStrictEqual([true, false, true, false, false]);
});

test('letters turn both ways and wrap round', () => {
  expect(turnLetter('AAA', 1, 1)).toBe('ABA');
  expect(turnLetter('AAA', 0, -1)).toBe('9AA');
});
