// The Lion King. No score, so new ground pays. The levels come from a hidden menu.
import { byte } from '../helpers.ts';
import type { Level } from '../../shared/level.ts';

const cub = (id: string, title: string, level: number): Level => ({
  id: `lionking-${id}`, rom: 'e5319132495fd34d03f141962d9d6e3d76fe7b02', group: 'The Lion King', title,
  goal: 'Get as far as you can. B jumps, Y roars, jump on enemies', block: ['start', 'select'],
  setup: [`300 300 6:down 30 6:start 120 6:b 14 6:a 14 6:r 14 6:r 14 6:y 60 ${'6:a 30 '.repeat(level)}6:start 60 6:start 440`],
  explore: { x: { addr: 'b21b', size: 2, order: 'le' }, y: { addr: 'b21f', size: 2, order: 'le' }, cell: 64, points: 50 }, lives: byte('200a'),
});

export default [
  cub('pridelands', 'The Pridelands', 0),
  cub('king', 'Can\'t Wait to Be King', 1),
  cub('graveyard', 'The Elephant Graveyard', 2),
  cub('exile', 'Simba\'s Exile', 4),
  cub('hakuna', 'Hakuna Matata', 5),
] satisfies Level[];
