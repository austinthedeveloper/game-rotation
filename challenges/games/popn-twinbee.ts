// Pop'n TwinBee
import { both, zero } from '../helpers.ts';
import type { Level, ValueSpec } from '../../shared/level.ts';

const game = { rom: '04919a4deb715c417acab5e2cc6a4a27d7eccc37', block: ['start', 'select'], title: 'Autumn Woods', goal: 'Shoot everything, and punch the clouds for bells', bot: { move: 'left right up down', press: 'y b' } } satisfies Partial<Level>;
const score = (addr: string): ValueSpec => ({ addr, size: 4, format: 'bcd', order: 'le' });

export default [
  { ...game, id: 'twinbee-woods', group: 'Pop\'n TwinBee', setup: ['300 4*(144 6:start) 60 6:start 440'], score: score('1f08'), dead: zero('0090') },
  {
    ...game, id: 'twinbee-woods-team', group: 'Pop\'n TwinBee: Team', pads: 2, pairs: true,
    setup: ['300 144 6:start 200 6:down 40 6:start 144', both('6:start 144 6:start 144 6:start 300')],
    seats: [{ pad: 1, name: 'TwinBee', score: score('1f08') }, { pad: 2, name: 'WinBee', score: score('1f0c') }],
  },
] satisfies Level[];
