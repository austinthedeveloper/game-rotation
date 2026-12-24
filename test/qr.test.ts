import { expect, test } from 'vitest';
import { qr } from '../web/src/ui/qr.ts';

test('QR codes read back as what went in', () => {
  // a separate little reader, from the standard: unmask, walk the zigzag, check the correction bytes, unpack
  const text = 'http://192.168.100.200:4647/#ABCD';
  const grid = qr(text);
  const size = grid.length;
  expect(size).toBe(29); // version 3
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
  for (let i = 0, root = 1; i < 15; i++, root = times(root, 2)) expect(bytes.reduce((sum, b) => times(sum, root) ^ b, 0)).toBe(0);
  const nibbles = bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
  expect(nibbles[0]).toBe('4');
  const length = parseInt(nibbles.slice(1, 3), 16);
  expect(Buffer.from(nibbles.slice(3, 3 + length * 2), 'hex').toString()).toBe(text);
  expect([0, 1, 2, 3, 4, 5, 7, 8].map((c) => Number(grid[8][c])).join('')).toBe('11101111');
});
