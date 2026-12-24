// Ristar. The game's own password ILOVEU opens a round select.
import { byte, genesis, long, word } from '../helpers.ts';
import type { Level } from '../../shared/types.ts';

const letters = 'down right a right right right a down left left left left a down a down right right right right a down down right right a down a';
const password = letters.split(' ').map((key) => (key === 'a' ? '6:a 20' : `6:${key} 14`)).join(' ');

/** `steps` counts from Round 1-1 along the round select. */
const round = (number: string, planet: string, steps: number): Level => ({
  ...genesis('1d15ff596dd4f3b2c1212a2e0c6e2b72f62c001e', { b: 'a', y: 'b', a: 'y' }),
  id: `ristar-${number}`, group: 'Ristar', title: `${planet} ${number}`, goal: 'Grab enemies with Y to bash them. New ground pays too',
  setup: [
    '700 6:start 200 6:start 200 6:down 40 6:start 240 6:down 60 6:down 60 6:down 60 6:b 100', `${password} 100 6:start 200 6:start 200 6:start 300`,
    `${'6:right 60 '.repeat(steps)}60 6:start 700`,
  ],
  score: long('e574'), explore: { x: word('c020'), cell: 64, points: 20 },
  lives: byte('e578'), maxGain: 5000, bot: { move: 'right right right right left up down', press: 'b b y y none' },
});

export default [
  round('1-1', 'Planet Flora', 0),
  round('1-2', 'Planet Flora', 1),
  round('2-1', 'Planet Undertow', 3),
  round('3-1', 'Planet Scorch', 6),
  round('4-1', 'Planet Sonata', 9),
  round('5-1', 'Planet Freon', 12),
] satisfies Level[];
