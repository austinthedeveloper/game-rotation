// Super Smash TV. There is no way to start in a later room, so everyone begins in Arena 1.
import { byte } from '../helpers.js';

const smash = {
  system: 'genesis', rom: '0459f7c61f152fa0afa98d96ef9fbe4964641f34', block: ['start'], goal: 'Blast everything and grab the prizes. Each button aims differently',
  bot: { move: 'left right up down', press: 'b a y' },
};
const points = (addr) => ({ addr, size: 4, format: 'bcd', order: 'be' });

export default [
  { ...smash, id: 'smashtv-arena', group: 'Super Smash TV', title: 'Arena 1', setup: ['500 2*(6:start 150) 6:start 1000'], score: points('a376'), lives: byte('a37b') },
  {
    ...smash, id: 'smashtv-arena-team', group: 'Super Smash TV: Team', title: 'Arena 1', pads: 2, pairs: true,
    setup: ['500 2*(6:start 150) 6:right 40 6:right 40 6:start 100 6:start 850'],
    seats: [
      { pad: 1, name: 'Red', score: points('a376'), dead: { ...byte('a37b'), in: [0] } },
      { pad: 2, name: 'Blue', score: points('a3a4'), dead: { ...byte('a3a9'), in: [0] } },
    ],
  },
];
