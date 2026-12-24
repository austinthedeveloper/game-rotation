// Streets of Rage 2. Blaze, Axel and friends, two at once, and a duel.
import { bcd, byte, genesis, zero } from '../helpers.ts';
import type { Level, Rule, Seat } from '../../shared/level.ts';

const rom = '8d084a52092e1f7def5afb70721f7611cea38c70';
// Jump on B and attack on Y. The special, which costs health, is on A.
const streets = genesis(rom);
const GOAL = 'Knock out everyone who gets in the way';
/** Two controllers at the choice of fighter: Axel and Skate. `downs` picks the line on the menu. */
const two = (downs: number) => `500 2*(6:start 200) 6:start 200 ${'6:down 60 '.repeat(downs)}6:start 200 6:start 100`;

const solo = (id: string, title: string, stage: number): Level => ({
  ...streets, id: `sor2-${id}`, group: 'Streets of Rage 2', title, goal: GOAL,
  setup: ['500 2*(6:start 200) 6:start 200 6:start 200', { input: '6:start 420', hold: { fd0f: stage } }],
  score: bcd('ef95'), lives: byte('ef83'),
});
const team = (id: string, title: string, stage: number): Level => ({
  ...streets, id: `sor2-${id}-team`, group: 'Streets of Rage 2: Team', title, goal: GOAL, pads: 2, pairs: true,
  setup: [two(1), { input: '6:right 40 6:start 400', pads: [2], hold: { fd0f: stage } }],
  seats: [
    { pad: 1, name: 'Axel', score: bcd('ef95'), dead: zero('ef83') },
    { pad: 2, name: 'Skate', score: bcd('f095'), dead: zero('f083') },
  ],
});
/** Health is two bytes, and dips below zero on the last blow. */
const beaten = (addr: string): Rule[] => [{ addr, size: 2, order: 'be', in: [0] }, { ...byte(addr), in: [255] }];
const low = (addr: string) => (parseInt(addr, 16) + 1).toString(16);
const fighter = (pad: number, name: string, foe: string): Seat => ({ pad, name, damage: { addrs: [low(foe)], scale: 5 }, win: beaten(foe) });

export default [
  solo('street', 'The Street', 0),
  solo('bridge', 'The Bridge', 1),
  solo('park', 'The Amusement Park', 2),
  solo('stadium', 'The Stadium', 3),
  solo('ship', 'The Ship', 4),
  solo('beach', 'The Beach', 5),
  solo('factory', 'The Factory', 6),
  team('street', 'The Street', 0),
  team('bridge', 'The Bridge', 1),
  team('park', 'The Amusement Park', 2),
  team('ship', 'The Ship', 4),
  team('beach', 'The Beach', 5),
  {
    ...streets, id: 'sor2-duel', group: 'Streets of Rage 2: Versus', title: 'Duel', goal: 'Knock the other fighter out',
    pads: 2, pairs: true, winBonus: 1000, winText: 'Knockout!',
    setup: [two(2), { input: '6:right 40 6:start 300', pads: [2] }, '6:start 300 6:start 340'],
    seats: [fighter(1, 'Axel', 'f080'), fighter(2, 'Skate', 'ef80')],
  },
] satisfies Level[];
