// Mr. Do! One byte picks the scene.
import { bcdLe, byte, zero } from '../helpers.ts';
import type { Level } from '../../shared/level.ts';

const game = { rom: '34cf15e802feafda7ed224b69e1f9f2ca692857a', block: ['start', 'select'], bot: { move: 'left right up down', press: 'b' } } satisfies Partial<Level>;

const scene = (n: number): Level => ({
  ...game, id: `mrdo-${n}`, group: 'Mr. Do!', title: `Scene ${n}`, goal: 'Dig up the cherries. Throw your ball at monsters, or drop apples on them',
  setup: ['300 3*(144 6:start) 100', { input: '44 6:start 144 6:start 300', hold: { '18b4': n - 1 } }],
  score: bcdLe('18b6'), lives: byte('18b2'),
});

export default [
  ...[1, 2, 4, 7, 10].map(scene),
  {
    ...game, id: 'mrdo-battle', group: 'Mr. Do!: Battle', title: 'Battle', goal: 'Out-dig your rival on the same field', pads: 2, pairs: true,
    setup: ['300 3*(144 6:start) 100 6:down 54 6:start 174'],
    seats: [{ pad: 1, score: bcdLe('18b6'), dead: zero('18b2') }, { pad: 2, score: bcdLe('18d6'), dead: zero('18d2') }],
  },
] satisfies Level[];
