// Pocky & Rocky. Always the first stage: later ones can't be picked.
import { byte, zero } from '../helpers.ts';
import type { Level, ValueSpec } from '../../shared/level.ts';

const shrine = {
  rom: 'db9d670b6d1915c9f2b26d369b831b1023b33270', title: 'The Haunted Shrine', block: ['start', 'select'], goal: 'Y throws, B swings and knocks shots away, A drops a bomb',
  bot: { move: 'up up up left right down', press: 'y y b none' },
} satisfies Partial<Level>;
const points = (addr: string): ValueSpec => ({ addr, size: 4, format: 'bcd', order: 'le' });

export default [
  {
    ...shrine, id: 'pocky-shrine', group: 'Pocky & Rocky', setup: ['300 5*(114 6:start) 100 5*(114 6:start) 700'],
    score: points('0134'), lives: byte('006a'),
  },
  {
    ...shrine, id: 'pocky-shrine-team', group: 'Pocky & Rocky: Team', pads: 2, pairs: true,
    setup: ['300 5*(114 6:start) 260', { input: '6:start 100 6:start 100 6:start 300', pads: [1, 2] }, '3*(6:start 114) 600'],
    seats: [
      { pad: 1, name: 'Pocky', score: points('0134'), dead: zero('006a') },
      { pad: 2, name: 'Rocky', score: points('0138'), dead: zero('006b') },
    ],
  },
] satisfies Level[];
