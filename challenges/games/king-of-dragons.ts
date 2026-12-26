// The King of Dragons. One byte picks the stage.
import { both, byte, zero } from '../helpers.ts';
import type { Level, ValueSpec } from '../../shared/level.ts';

const game = { rom: '792355fb2ce50496b84760e3833662ca1c63cfc5', block: ['start', 'select'] } satisfies Partial<Level>;
const score = (addr: string): ValueSpec => ({ addr, size: 4, format: 'bcd', order: 'le' });

const solo = (id: string, title: string, stage: number, goal: string): Level => ({
  ...game, id: `dragons-${id}`, group: 'The King of Dragons', title, goal,
  setup: ['300 3*(144 6:start) 100', { input: '44 6:start 144 6:start 100', hold: { '0658': stage } }, '300'],
  score: score('0c12'), lives: byte('0bec'),
});
const team = (id: string, title: string, stage: number, goal: string): Level => ({
  ...game, id: `dragons-${id}-team`, group: 'The King of Dragons: Team', title, goal, pads: 2, pairs: true,
  setup: [
    '300 2*(144 6:start) 200 6:down 40 6:start 144', { input: '6:right 30', pads: [2] }, both('6:start 6'), both('100', { '0658': stage }), '540',
  ],
  seats: [
    { pad: 1, name: 'Fighter', score: score('0c12'), dead: zero('0bec') },
    { pad: 2, name: 'Dwarf', score: score('0d12'), dead: zero('0cec') },
  ],
});

export default [
  solo('road', 'Road to Tuner', 0, 'Cut down every monster'),
  solo('old-castle', 'Treasure in an Old Castle', 1, 'Cut down every monster'),
  solo('peak', 'Battle on a Mountain Peak', 2, 'Cut down every monster'),
  solo('hydra', 'Cave of Hydra', 3, 'Cut down every monster'),
  solo('norde', 'To the Norde Isle', 4, 'Clear the skeletons off the ship'),
  solo('giant', 'The Giant in the Shrine', 5, 'Cut down every monster'),
  solo('trent', 'Trent Woods', 6, 'Cut down every monster'),
  solo('castle', 'To the Castle', 7, 'Cut down every monster'),
  solo('fort', 'Battle in the Fort', 10, 'Cut down every monster'),
  solo('cave', 'Golden Limestone Cave', 15, 'Cut down every monster'),
  team('road', 'Road to Tuner', 0, 'Cut down every monster'),
  team('peak', 'Battle on a Mountain Peak', 2, 'Cut down every monster'),
  team('hydra', 'Cave of Hydra', 3, 'Cut down every monster'),
  team('norde', 'To the Norde Isle', 4, 'Clear the skeletons off the ship'),
  team('giant', 'The Giant in the Shrine', 5, 'Cut down every monster'),
  team('castle', 'To the Castle', 7, 'Cut down every monster'),
] satisfies Level[];
