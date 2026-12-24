// Teenage Mutant Ninja Turtles IV: Turtles in Time. The score counts enemies beaten. One byte picks the scene.
import { byte, zero } from '../helpers.ts';
import type { Level, ValueSpec } from '../../shared/level.ts';

const turtles = { rom: '4f8fc0f45023e0339e501054b253c33f479a001a', block: ['start', 'select'], goal: 'Beat up as many Foot soldiers as you can' } satisfies Partial<Level>;
const beaten = (addr: string): ValueSpec => ({ addr, size: 2, format: 'bcd', order: 'le', scale: 100 });

/** `wait` covers the title card and the turtle's entrance, which are longer in some scenes. */
const solo = (id: string, title: string, scene: number, wait = 520): Level => ({
  ...turtles, id: `tmnt4-${id}`, group: 'Turtles in Time', title,
  setup: ['300 4*(114 6:start) 60', { input: '54 6:start 3*(114 6:start) 100', hold: { '0082': scene } }, String(wait)],
  score: beaten('1a9c'), lives: byte('1aa0'),
});
const team = (id: string, title: string, scene: number, wait = 1100): Level => ({
  ...turtles, id: `tmnt4-${id}-team`, group: 'Turtles in Time: Team', title, pads: 2, pairs: true,
  setup: [
    '300 2*(114 6:start) 160 6:down 40 6:start 120', { input: '6:right 40 6:a 40', pads: [2] }, '6:a 114',
    { input: '3*(6:start 114)', pads: [2], hold: { '0082': scene } }, { input: '3*(6:start 114)', hold: { '0082': scene } }, String(wait),
  ],
  seats: [
    { pad: 1, name: 'Leonardo', score: beaten('1a9c'), dead: zero('1aa0') },
    { pad: 2, name: 'Michelangelo', score: beaten('1adc'), dead: zero('1ae0') },
  ],
});

export default [
  solo('big-apple', 'Big Apple, 3 AM', 0),
  solo('alleycat', 'Alleycat Blues', 1),
  solo('sewer', 'Sewer Surfin\'', 2),
  solo('technodrome', 'The Technodrome', 3, 900),
  solo('dinosaur', 'Prehistoric Turtlesaurus', 4, 800),
  solo('pirates', 'Skull and Crossbones', 5, 900),
  solo('train', 'Bury My Shell at Wounded Knee', 6, 900),
  solo('neon', 'Neon Night Riders', 7),
  solo('starbase', 'Starbase', 8, 900),
  team('big-apple', 'Big Apple, 3 AM', 0),
  team('alleycat', 'Alleycat Blues', 1),
  team('sewer', 'Sewer Surfin\'', 2),
  team('dinosaur', 'Prehistoric Turtlesaurus', 4),
  team('pirates', 'Skull and Crossbones', 5),
  team('train', 'Bury My Shell at Wounded Knee', 6),
] satisfies Level[];
