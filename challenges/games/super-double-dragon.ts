// Super Double Dragon. One byte picks the part of the game, and parts pour in a whole gang at once.
import { byte, zero } from '../helpers.ts';
import type { Level, ValueSpec } from '../../shared/level.ts';

const game = { rom: '5dcaee58ba92e620055e1cee7f1c84da4e22a61a', block: ['start', 'select'] } satisfies Partial<Level>;
const score = (addr: string): ValueSpec => ({ addr, size: 3, format: 'bcd', order: 'le', scale: 10 });

const solo = (id: string, title: string, part: number, goal: string): Level => ({
  ...game, id: `doubledragon-${id}`, group: 'Super Double Dragon', title, goal,
  setup: ['300 5*(144 6:start) 200 6:start 300', { input: '6:start 260', hold: { '001c': part } }, '60'],
  score: score('00de'), lives: byte('00dc'),
});
const team = (id: string, title: string, part: number, goal: string): Level => ({
  ...game, id: `doubledragon-${id}-team`, group: 'Super Double Dragon: Team', title, goal, pads: 2, pairs: true,
  setup: ['300 5*(144 6:start) 200 6:start 300 6:select 60', { input: '6:start 260', hold: { '001c': part } }, '60'],
  seats: [
    { pad: 1, name: 'Billy', score: score('00de'), dead: zero('00dc') },
    { pad: 2, name: 'Jimmy', score: score('00e1'), dead: zero('00dd') },
  ],
});

export default [
  solo('casino', 'Mission 1: Casino', 16, 'Beat up everyone who walks on'),
  solo('airport', 'Mission 2: Airport', 20, 'Beat up everyone who walks on'),
  solo('runway', 'Mission 2: Runway', 22, 'Beat up everyone who walks on'),
  solo('chinatown', 'Mission 3: Chinatown', 23, 'Beat up everyone who walks on'),
  solo('dojo', 'Mission 3: Dojo', 26, 'Beat up everyone who walks on'),
  solo('truck', 'Mission 4: On the Truck', 28, 'Fight on the back of a moving truck'),
  solo('slums', 'Mission 5: Back Streets', 29, 'Beat up everyone who walks on'),
  solo('forest', 'Mission 6: Forest', 31, 'Beat up everyone who walks on'),
  solo('hideout', 'Mission 7: Hideout', 32, 'Beat up everyone who walks on'),
  team('casino', 'Mission 1: Casino', 16, 'Beat up everyone who walks on'),
  team('airport', 'Mission 2: Airport', 20, 'Beat up everyone who walks on'),
  team('runway', 'Mission 2: Runway', 22, 'Beat up everyone who walks on'),
  team('chinatown', 'Mission 3: Chinatown', 23, 'Beat up everyone who walks on'),
  team('truck', 'Mission 4: On the Truck', 28, 'Fight on the back of a moving truck'),
  team('slums', 'Mission 5: Back Streets', 29, 'Beat up everyone who walks on'),
  team('forest', 'Mission 6: Forest', 31, 'Beat up everyone who walks on'),
] satisfies Level[];
