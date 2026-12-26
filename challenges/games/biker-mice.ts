// Biker Mice from Mars. New stretches of road pay, a square at a time.
import { both } from '../helpers.ts';
import type { Level, Seat } from '../../shared/level.ts';

const bike = (pad: number, x: string, y: string): Seat => ({
  pad, explore: { x: { addr: x, size: 2, order: 'le' }, y: { addr: y, size: 2, order: 'le' }, cell: 128, points: 25 },
});

export default [
  {
    id: 'bikermice-square-town-versus', rom: '3ea3d8b7cf36eba21a9b180a80b645ee0e221bc0', group: 'Biker Mice from Mars: Versus', title: 'Square Town',
    goal: 'Hold B to ride, and shoot with Y', block: ['start', 'select'], pads: 2, pairs: true,
    setup: ['300 2*(144 6:start) 200 6:down 54 6:start 114 6:start 114', both('8*(6:start 174) 6:start 700')],
    seats: [bike(1, '0710', '070e'), bike(2, '0760', '075e')],
    bot: { move: 'none left none left right', press: 'y', always: 'b' },
  },
] satisfies Level[];
