// Mighty Morphin Power Rangers: The Movie. One byte picks the area.
import { byte, zero } from '../helpers.ts';
import type { Level, ValueSpec } from '../../shared/level.ts';

const rangers = { rom: '82fbe365bc96fe3f03c3eb12e1620910b15f01f9', block: ['start'], goal: 'Beat up the Putties. Select morphs once the power bar is full' } satisfies Partial<Level>;
const points = (addr: string): ValueSpec => ({ addr, size: 3, format: 'bcd', order: 'le' });
const start = (area: number) => ['300 5*(114 6:start) 60', { input: '54 6:start 114 6:start 250', hold: { '0390': area } }];

const solo = (id: string, title: string, area: number): Level => ({
  ...rangers, id: `rangers-${id}`, group: 'Power Rangers', title, setup: [...start(area), '300'], score: points('0610'), lives: byte('060a'),
});
const team = (id: string, title: string, area: number): Level => ({
  ...rangers, id: `rangers-${id}-team`, group: 'Power Rangers: Team', title, pads: 2, pairs: true,
  setup: [...start(area), '250', { input: '6:start 60 6:start 200', pads: [2] }],
  seats: [
    { pad: 1, name: 'Player 1', score: points('0610'), dead: zero('060a') },
    { pad: 2, name: 'Player 2', score: points('0630'), dead: zero('060e') },
  ],
});

export default [
  solo('street', 'The Street', 1),
  solo('market', 'The Market', 2),
  solo('harbour', 'The Harbour', 6),
  solo('snow', 'The Snowfield', 8),
  team('street', 'The Street', 1),
  team('market', 'The Market', 2),
  team('snow', 'The Snowfield', 8),
] satisfies Level[];
