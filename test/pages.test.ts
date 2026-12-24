import test from 'node:test';
import assert from 'node:assert/strict';
import { nearest } from '../web/src/devices/menu.ts';
import { qr } from '../web/src/ui/qr.ts';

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
