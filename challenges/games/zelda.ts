// Zelda: A Link to the Past
import { tap, zero } from '../helpers.ts';
import type { Level } from '../../shared/types.ts';

/** There's no score in this game, so kills and rupees pay. The setup skips the intro and hands over the sword. */
const zelda = (id: string, title: string, goal: string, pickStart: string, walk: string): Level => ({
  id: `zelda-${id}`, rom: '6d4f10a8b10e10dbe624cb23cf03b88bb8252973', block: ['start', 'select'], group: 'A Link to the Past', title, goal,
  setup: [
    `${tap(9, 'start', 144)} 60 6:a 60 6:a 60 6:start 200`,
    { input: `6:a 400 ${pickStart} 6:a 500 ${walk}`, hold: { f3c5: 2, f3c6: 0x15, f359: 1 } },
  ],
  score: [
    { addr: '0cfb', size: 1, scale: 100 }, // enemies defeated
    { addr: 'f360', size: 2, order: 'le', scale: 20 }, // rupees
  ],
  dead: zero('f36d'), // hearts
});

export default [
  zelda('house', "Link's House", 'Kills pay 100, each rupee pays 20', '', '200:down 200 40:down'),
  zelda('sanctuary', 'Sanctuary Grounds', 'Kills pay 100, each rupee pays 20', '6:down 40', '300:down 330:down'),
] satisfies Level[];
