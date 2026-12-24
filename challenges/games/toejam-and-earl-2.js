// ToeJam & Earl in Panic on Funkotron. Two players share the screen, and new ground pays: the game's own score barely moves.
import { byte, word } from '../helpers.js';

const funk = {
  system: 'genesis', rom: '0ea0da09183eb01d030515beeb40c1427c6e1f07', block: ['start'], buttons: { b: 'a', y: 'b', a: 'y', x: 'y' }, pads: 2,
  goal: 'New ground pays. B jumps, Y throws jars',
};
const ground = (x) => ({ x: word(x), cell: 64, points: 50 });
const setup = (n) => ['1100 6:start 200 6:start 200 6:start 200', { input: '6:start 700', hold: { '855f': n } }];

const team = (id, title, n) => ({
  ...funk, id: `toejam2-${id}-team`, group: 'ToeJam & Earl 2: Team', title, pairs: true, setup: setup(n),
  seats: [{ pad: 1, name: 'ToeJam', explore: ground('8ddc') }, { pad: 2, name: 'Earl', explore: ground('8e5c') }],
  dead: { ...byte('a925'), in: [0] },
});

export default [
  team('funky-forest', 'Funky Forest', 0),
  team('homey-street', 'Homey Street', 1),
  team('lower-funkytown', 'Lower Funkytown', 2),
  team('snowy-street', 'Snowy Street', 3),
  team('slammin-slopes', "Slammin' Slopes", 6),
  team('pesky-place', 'Pesky Place', 8),
];
