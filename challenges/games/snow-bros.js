// Snow Bros. Fifty floors, each a single screen.
import { bcd, byte, genesis, zero } from '../helpers.js';

const rom = '27caf554f48d2e3c9c6745f32dbff231eca66744';
const snow = { ...genesis(rom, { b: 'a', y: 'b' }), goal: 'Cover them in snow, then roll them away' };
const points = (addr) => bcd(addr, 4, 10);
const floor = (n) => ({ input: '6:start 340', hold: { '0055': n - 1 } });

const solo = (n) => ({
  ...snow, id: `snowbros-${n}`, group: 'Snow Bros', title: `Floor ${n}`,
  setup: ['500 6:start 100 6:start 200', floor(n)], score: points('0032'), lives: byte('003b'),
});
const team = (n) => ({
  ...snow, id: `snowbros-${n}-team`, group: 'Snow Bros: Team', title: `Floor ${n}`, pads: 2, pairs: true,
  setup: ['500 6:start 100 6:down 30 6:start 200', floor(n)],
  seats: [
    { pad: 1, name: 'Nick', score: points('0032'), dead: zero('003b') },
    { pad: 2, name: 'Tom', score: points('003c'), dead: zero('0045') },
  ],
});

export default [...[1, 5, 8, 11, 15, 31].map(solo), ...[1, 5, 11, 21, 31].map(team)];
