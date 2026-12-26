// Final Fight 2. Only the first stage: nobody has found the byte that picks one.
import { both, byte, zero } from '../helpers.ts';
import type { Level, ValueSpec } from '../../shared/level.ts';

const game = { rom: '462ce5dc82a5411a3698904ea9bab993850a2175', block: ['start', 'select'], title: 'Hong Kong', goal: 'Beat up everyone who walks on' } satisfies Partial<Level>;
const score = (addr: string): ValueSpec => ({ addr, size: 4, format: 'bcd', order: 'le' });

export default [
  {
    ...game, id: 'finalfight2-hong-kong', group: 'Final Fight 2',
    setup: ['300 4*(144 6:start) 100 44 6:start 700'],
    score: score('10a4'), lives: byte('10a2'),
  },
  {
    ...game, id: 'finalfight2-hong-kong-team', group: 'Final Fight 2: Team', pads: 2, pairs: true,
    setup: ['300 3*(144 6:start) 100 6:down 40 6:start 144', { input: '6:right 30', pads: [2] }, both('6:start 144 6:start 600')],
    seats: [
      { pad: 1, name: 'Haggar', score: score('10a4'), dead: zero('10a2') },
      { pad: 2, name: 'Carlos', score: score('115c'), dead: zero('115a') },
    ],
  },
] satisfies Level[];
