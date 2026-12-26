// Ms. Pac-Man
import { byte, tap } from '../helpers.ts';
import type { Level, ValueSpec } from '../../shared/level.ts';

const game = { rom: '5cf53b3706560e9b3b3ffb2ea688b7ff95475969', block: ['start', 'select'], goal: 'Eat the dots and dodge the ghosts', bot: { move: 'left up right down', press: 'none' } } satisfies Partial<Level>;
const score = (addr: string): ValueSpec => ({ addr, size: 4, format: 'bcd', order: 'le' });
const press = (n: number, button: 'right' | 'down', gap: number) => (n ? `${tap(n, button, gap)} ` : '');
/** The options menu: two-player type, then maze set (0 arcade, 1 mini, 2 big, 3 strange) and starting level. */
const menu = (type: number, mazes: number, level: number) =>
  `300 144 6:start 200 6:start 120 ${press(type, 'right', 50)}${press(3, 'down', 40)}${press(mazes, 'right', 50)}40 6:down 40 ${press(level - 1, 'right', 40)}60 6:start ${mazes === 2 ? 540 : 380}`;

const solo = (id: string, title: string, mazes: number, level = 1): Level => ({
  ...game, id: `mspacman-${id}`, group: 'Ms. Pac-Man', title, setup: [menu(0, mazes, level)], score: score('02a2'), lives: byte('028c'),
});
const two = (id: string, title: string, type: number, mazes: number, goal: string): Level => ({
  ...game, id: `mspacman-${id}`, group: type === 3 ? 'Ms. Pac-Man: Team' : 'Ms. Pac-Man: Versus', title, goal, pads: 2, pairs: true,
  setup: [menu(type, mazes, 1)], seats: [{ pad: 1, name: 'Ms. Pac-Man', score: score('02a2') }, { pad: 2, name: 'Pac-Man', score: score('02a6') }],
});

export default [
  solo('arcade', 'Arcade Mazes', 0), solo('arcade-7', 'Arcade Mazes, Level 7', 0, 7), solo('mini', 'Mini Mazes', 1), solo('big', 'Big Mazes', 2), solo('strange', 'Strange Mazes', 3),
  two('arcade-versus', 'Arcade Mazes', 2, 0, 'Eat more dots than your rival'), two('big-versus', 'Big Mazes', 2, 2, 'Eat more dots than your rival'),
  two('mini-versus', 'Mini Mazes', 2, 1, 'Eat more dots than your rival'), two('arcade-team', 'Arcade Mazes', 3, 0, 'Clear the maze together'), two('strange-team', 'Strange Mazes', 3, 3, 'Clear the maze together'),
] satisfies Level[];
