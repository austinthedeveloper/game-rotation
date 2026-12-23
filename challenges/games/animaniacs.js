// Animaniacs. The first level is one long puzzle walk with no score, so new ground pays.
import { word } from '../helpers.js';

const TOWER = ['300 6:start 200 6:start 200 6:start 200 6:start 200', '600 6:start 700'];
/** Jumps down from the tower, pushes the crate up to the brick wall and climbs over. */
const OVER_THE_WALL = [
  '40:right 35:right+b 60:right 35:right+b 100:right 30 60:left 60',
  '200:right 10:right+y 30 10:right+y 200:right 200:right 10:right+y 30 10:right+y 200:right 30',
  '30:right+b 30 34:right+b 20:right 60 60:right 30 34:right+b 30:right 60:right 60',
];
const lot = (id, title, setup) => ({
  id: `animaniacs-${id}`, system: 'genesis', rom: 'd1f7af6895e42d158e2342cb417b44fe0bd8dca2', block: ['start'], group: 'Animaniacs', title,
  goal: 'Get as far right as you can. B jumps, Y uses a talent, A swaps Warner', setup,
  explore: { x: word('c008'), cell: 48, points: 50 },
  bot: { move: 'right right right left', press: 'b b y none' },
});

export default [
  lot('tower', 'Water Tower', TOWER),
  lot('lot', 'Studio Lot', [...TOWER, ...OVER_THE_WALL]),
];
