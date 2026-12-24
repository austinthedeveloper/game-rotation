// Sonic & Knuckles. Memory is laid out as in Sonic 3 (sonic.ts), and new ground and rings pay here too.
import { byte, long, word } from '../helpers.ts';
import type { Level } from '../../shared/level.ts';

const zoneAndAct = word('fe10');
const zone = (id: string, title: string, n: number): Level => ({
  system: 'genesis', rom: '88d6499d874dcb5721ff58d76fe1b9af811192e3', block: ['start'], id: `sonick-${id}`, group: 'Sonic & Knuckles', title,
  goal: 'Cover new ground, grab rings and bop enemies',
  bot: { move: 'right right right right right right left down', press: 'b b none none' },
  setup: ['500 6:start 200', { input: '6:start 400', hold: { fe10: n } }],
  score: [long('fe26', 10), { ...word('fe20'), scale: 10 }], maxGain: 10000,
  explore: { x: word('b010'), area: zoneAndAct, cell: 256, points: 50 }, dead: { ...byte('b005'), in: [6, 8] },
});

export default [
  zone('mushroom', 'Mushroom Hill Zone', 7),
  zone('flying-battery', 'Flying Battery Zone', 4),
  zone('sandopolis', 'Sandopolis Zone', 8),
  zone('lava-reef', 'Lava Reef Zone', 9),
  zone('sky-sanctuary', 'Sky Sanctuary Zone', 10),
  zone('death-egg', 'Death Egg Zone', 11),
] satisfies Level[];
