// Tetris Attack. Its scores are small, so they count ten times.
import { byte } from '../helpers.ts';
import type { Level, ValueSpec } from '../../shared/level.ts';

const blocks = {
  rom: '2dc56eab3e70c0910ae47119d8b69f494e6000df', block: ['start', 'select'], bot: { move: 'left right up down', press: 'a' },
  dead: { ...byte('04e4'), in: [1] }, // the stack reached the top
} satisfies Partial<Level>;
const points = (addr: string): ValueSpec => ({ addr, size: 2, order: 'le', scale: 10 });

export default [
  {
    ...blocks, id: 'tetrisattack-endless', group: 'Tetris Attack', title: 'Endless',
    goal: 'A swaps two blocks. Line up three or more. L or R raises the stack', setup: ['300 11*(114 6:start) 200'], score: points('02c2'),
  },
  {
    ...blocks, id: 'tetrisattack-trial', group: 'Tetris Attack: Versus', title: 'Time Trial', pads: 2, pairs: true,
    goal: 'Two minutes to outscore each other. A swaps two blocks, L or R raises the stack',
    setup: ['300 4*(114 6:start) 60 6:down 40 6:a 100 6:a 100', { input: '60 6:a 60 6:a 60 6:a 60 6:a 60 6:a 480', pads: [1, 2] }],
    seats: [{ pad: 1, name: 'Player 1', score: points('030e') }, { pad: 2, name: 'Player 2', score: points('0312') }],
  },
] satisfies Level[];
