// Battletoads in Battlemaniacs
import { both, byte, zero } from '../helpers.ts';
import type { Level, ValueSpec } from '../../shared/level.ts';

const game = { rom: '3041c5c2a88449cf358a57d019930849575f8f6d', block: ['start', 'select'], title: 'Khaos Mountain', goal: 'Punch and kick your way down the mountain' } satisfies Partial<Level>;
/** Only the last four digits. The rest sit elsewhere, and nobody gets there in a round. */
const score = (addr: string): ValueSpec => ({ addr, size: 2, format: 'bcd', order: 'le' });

export default [
  {
    ...game, id: 'battlemaniacs-mountain', group: 'Battletoads in Battlemaniacs',
    setup: ['300 2*(144 6:start) 100 44 6:start 144 6:start 270'],
    score: score('0020'), lives: byte('0028'),
  },
  {
    ...game, id: 'battlemaniacs-mountain-team', group: 'Battletoads in Battlemaniacs: Team', pads: 2, pairs: true,
    setup: ['300 2*(144 6:start) 200 6:down 40 6:start 144', both('6:start 144'), '380'],
    seats: [
      { pad: 1, name: 'Pimple', score: score('0020'), dead: zero('0028') },
      { pad: 2, name: 'Rash', score: score('0022'), dead: zero('002a') },
    ],
  },
] satisfies Level[];
