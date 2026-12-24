// Contra III: The Alien Wars. Stages 2 and 5 are seen from above and start on a menu, so they're left out.
import { byte, zero } from '../helpers.ts';
import type { Level, ValueSpec } from '../../shared/level.ts';

const contra = { rom: '265886e3f665adf2507e7b2f08b6b2ed9d0018b2', block: ['start', 'select'], goal: 'Blast everything. X swaps weapons, A drops a bomb' } satisfies Partial<Level>;
const points = (addr: string): ValueSpec => ({ addr, size: 4, format: 'bcd', order: 'le' });
const menu = '300 114 6:start 100';

const solo = (id: string, title: string, stage: number): Level => ({
  ...contra, id: `contra3-${id}`, group: 'Contra III', title,
  setup: [menu, { input: '14 6:start 300', hold: { '0086': stage } }, '400'],
  score: points('1fa0'), lives: byte('1f8a'),
});
const team = (id: string, title: string, stage: number): Level => ({
  ...contra, id: `contra3-${id}-team`, group: 'Contra III: Team', title, pads: 2, pairs: true,
  setup: [`${menu} 6:down 30`, { input: '14 6:start 300', hold: { '0086': stage } }, '400'],
  seats: [
    { pad: 1, name: 'Blue', score: points('1fa0'), dead: zero('1f8a') },
    { pad: 2, name: 'Red', score: points('1fe0'), dead: zero('1fca') },
  ],
});
const STAGES: [id: string, title: string, stage: number][] = [
  ['city', 'Stage 1: The City', 1], ['factory', 'Stage 3: The Factory', 3], ['highway', 'Stage 4: The Highway', 4], ['lair', 'Stage 6: The Alien Lair', 6],
];

export default [...STAGES.map((s) => solo(...s)), ...STAGES.map((s) => team(...s))] satisfies Level[];
