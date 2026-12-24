import { expect, test } from 'vitest';
import { nearest } from '../web/src/devices/menu.ts';

test('the d-pad goes to the closest control in its direction, and stays on the row going sideways', () => {
  const box = (left: number, top: number, width = 100, height = 40) => ({ left, top, right: left + width, bottom: top + height });
  const others = [box(120, 0), box(240, 0), box(0, 60, 340), box(120, 120)];
  const from = box(0, 0);
  expect(nearest(from, others, 1, 0)).toBe(0);
  expect(nearest(from, others, 0, 1)).toBe(2);
  expect(nearest(from, others, -1, 0)).toBe(-1);
  expect(nearest(from, others, 0, -1)).toBe(-1);
  expect(nearest(others[2], [from, others[3]], 0, 1)).toBe(1);
});
