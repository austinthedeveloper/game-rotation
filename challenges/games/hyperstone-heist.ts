// Teenage Mutant Ninja Turtles: The Hyperstone Heist. The score counts enemies beaten.
import { bcd, byte, genesis, zero } from '../helpers.ts';
import type { Level } from '../../shared/level.ts';

const rom = 'f440dfa689f65e782a150c1686ab90d7e5cc6355';
const turtles = { ...genesis(rom), goal: 'Beat up as many Foot soldiers as you can' } satisfies Partial<Level>;
const beaten = (addr: string) => bcd(addr, 2, 100);
const scene = (n: number) => ({ hold: { c025: n } });

const solo = (id: string, title: string, n: number): Level => ({
  ...turtles, id: `tmnthh-${id}`, group: 'The Hyperstone Heist', title,
  setup: ['500 6:start 200 6:start 190', { input: '10 6:start 200 6:start 580', ...scene(n) }],
  score: beaten('c034'), lives: byte('c039'),
});
const team = (id: string, title: string, n: number): Level => ({
  ...turtles, id: `tmnthh-${id}-team`, group: 'The Hyperstone Heist: Team', title, pads: 2, pairs: true,
  setup: [
    '500 6:start 200 6:down 30 6:start 190', { input: '10 6:start 100', ...scene(n) }, { input: '6:start 100', pads: [2], ...scene(n) },
    { input: '6:start 300 6:start 580', ...scene(n) },
  ],
  seats: [
    { pad: 1, name: 'Leonardo', score: beaten('c034'), dead: zero('c039') },
    { pad: 2, name: 'Michelangelo', score: beaten('c036'), dead: zero('c03b') },
  ],
});

export default [
  solo('sewer', 'The Sewer', 0),
  solo('alley', 'The Back Streets', 1),
  solo('ghost-ship', 'The Ghost Ship', 4),
  solo('garden', 'The Garden', 6),
  solo('dojo', 'The Great Hall', 7),
  team('sewer', 'The Sewer', 0),
  team('alley', 'The Back Streets', 1),
  team('ghost-ship', 'The Ghost Ship', 4),
  team('garden', 'The Garden', 6),
] satisfies Level[];
