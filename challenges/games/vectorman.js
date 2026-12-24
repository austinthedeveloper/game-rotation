// Vectorman
import { byte, word } from '../helpers.js';

const day = (id, title, n) => ({
  system: 'genesis', rom: '57a64d08028b539dc236a693d383f2e1269a5dd4', block: ['start'], buttons: { b: 'a', y: 'b', a: 'y', x: 'y' },
  id: `vectorman-${id}`, group: 'Vectorman', title, goal: 'Blast robots and TVs. B jumps, and again in the air',
  setup: ['500 6*(6:start 200)', { input: '6:start 400', hold: { '0021': n } }],
  score: { addr: 'e864', size: 4, order: 'be' }, explore: { x: word('e358'), area: byte('0021'), cell: 128, points: 50 }, lives: byte('e87d'),
});

export default [
  day('terraport', 'Terraport', 0),
  day('tidal-surge', 'Tidal Surge', 2),
  day('absolute-zero', 'Absolute Zero', 3),
  day('arctic-ridge', 'Arctic Ridge', 4),
  day('bamboo-mill', 'Bamboo Mill', 5),
  day('death-alley', 'Death Alley', 7),
  day('hydroponic-lab', 'Hydroponic Lab', 8),
];
