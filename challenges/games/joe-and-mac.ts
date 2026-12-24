// Joe & Mac. One byte picks the stage. With two players the Super Game lets them hit each other.
import { both, byte, zero } from '../helpers.ts';
import type { Level, ValueSpec } from '../../shared/level.ts';

const cavemen = { rom: 'be48f2193ad088b6ea395caeb2d03fa190480418', block: ['start', 'select'], goal: 'Bash dinosaurs and grab the food. B jumps, Y attacks' } satisfies Partial<Level>;
const points = (addr: string): ValueSpec => ({ addr, size: 3, format: 'bcd', order: 'le' });

const solo = (id: string, title: string, stage: number): Level => ({
  ...cavemen, id: `joemac-${id}`, group: 'Joe & Mac', title,
  setup: ['640 6:start 200 6:start 200 60:up 20', { input: '6:b 300', hold: { '0081': stage } }, '20'],
  score: points('081f'), lives: byte('0822'),
});
const team = (id: string, title: string, stage: number): Level => ({
  ...cavemen, id: `joemac-${id}-team`, group: 'Joe & Mac: Team', title, pads: 2, pairs: true, goal: 'Bash dinosaurs and grab the food. You can also hit each other',
  setup: ['640 6:down 30 6:down 30 6:start 200 6:start 200 60:up 20', { input: '60:up 20', pads: [2] }, both('6:b 300', { '0081': stage }), '20'],
  seats: [
    { pad: 1, name: 'Joe', score: points('081f'), dead: zero('0822') },
    { pad: 2, name: 'Mac', score: points('085f'), dead: zero('0862') },
  ],
});
const STAGES: [id: string, title: string, stage: number][] = [
  ['meadow', 'The Meadow', 1], ['forest', 'The Forest', 3], ['ice', 'The Ice Cave', 6], ['volcano', 'The Volcano', 8], ['bones', 'The Boneyard', 10], ['belly', 'The Dinosaur\'s Belly', 12],
];

export default [...STAGES.map((s) => solo(...s)), ...STAGES.map((s) => team(...s))] satisfies Level[];
