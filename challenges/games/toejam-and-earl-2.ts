// ToeJam & Earl in Panic on Funkotron. Two players share the screen, and new ground pays: the game's own score barely moves.
import { genesis, word, zero } from '../helpers.ts';
import type { Level } from '../../shared/level.ts';

const funk = {
  ...genesis('0ea0da09183eb01d030515beeb40c1427c6e1f07'), pads: 2,
  goal: 'New ground pays. B jumps, Y throws jars',
} satisfies Partial<Level>;
const ground = (x: string) => ({ x: word(x), cell: 64, points: 50 });
const setup = (n: number) => ['1100 6:start 200 6:start 200 6:start 200', { input: '6:start 700', hold: { '855f': n } }];

const team = (id: string, title: string, n: number): Level => ({
  ...funk, id: `toejam2-${id}-team`, group: 'ToeJam & Earl 2: Team', title, pairs: true, setup: setup(n),
  seats: [{ pad: 1, name: 'ToeJam', explore: ground('8ddc') }, { pad: 2, name: 'Earl', explore: ground('8e5c') }],
  dead: zero('a925'),
});

export default [
  team('funky-forest', 'Funky Forest', 0),
  team('homey-street', 'Homey Street', 1),
  team('lower-funkytown', 'Lower Funkytown', 2),
  team('snowy-street', 'Snowy Street', 3),
  team('slammin-slopes', "Slammin' Slopes", 6),
  team('pesky-place', 'Pesky Place', 8),
] satisfies Level[];
