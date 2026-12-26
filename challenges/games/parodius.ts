// Parodius. Its hidden round select makes no difference, so there's only the first round.
import { byte } from '../helpers.ts';
import type { Level } from '../../shared/level.ts';

export default [
  {
    id: 'parodius-space', rom: 'c561db29eb48e814549aa6e967fde7de32e3f922', block: ['start', 'select'], group: 'Parodius', title: 'Starfield',
    goal: 'Hold Y to shoot. Pick up bells and power capsules',
    setup: ['300 3*(144 6:start) 100 6:b 100 6:b 500'],
    score: { addr: '1f48', size: 4, format: 'bcd', order: 'le' }, lives: byte('0098'),
    bot: { move: 'up down left right none', press: 'b', always: 'y' },
  },
] satisfies Level[];
