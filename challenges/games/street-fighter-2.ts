// Street Fighter II
import { tap } from '../helpers.ts';
import type { Level, Scoring } from '../../shared/types.ts';

// Damage pays. HP reads 255 once someone is knocked out; the copy at x35 holds its last value instead, so it's safe to count.
const FIGHT = 'Damage scores. Knock them out for a bonus';
const sf2 = '7ddcb96e0d9fea94d9370635262ac7c28da85214';
const fighter = (own: string, theirs: string): Scoring => ({
  damage: { addrs: [`0${theirs}35`], scale: 10 },
  dead: { addr: `0${own}2b`, size: 1, in: [255] },
  win: { addr: `0${theirs}2b`, size: 1, in: [255] },
});
/** `right` is steps along the top row, which starts at Ryu. */
const streetFighter = (id: string, title: string, right: number): Level => ({
  id: `sf2-${id}`, rom: sf2, block: ['start', 'select'], group: 'Street Fighter II', title, goal: FIGHT,
  setup: [`${tap(4, 'start', 144)} 200 6:start 300 ${'6:right 40 '.repeat(right)}6:b 640`],
  ...fighter('c', 'e'), winBonus: 1000,
});
/** Player 1 picks from Ryu's row, player 2 from Ken's. */
const sf2Versus = (id: string, [name1, right1]: [string, number], [name2, right2]: [string, number]): Level => ({
  id: `sf2versus-${id}`, rom: sf2, block: ['start', 'select'], group: 'Street Fighter II: Versus', title: `${name1} vs ${name2}`,
  goal: FIGHT, pads: 2, pairs: true, winBonus: 1000,
  setup: [
    `${tap(4, 'start', 144)} 200 6:down 40 6:start 300 ${'6:right 40 '.repeat(right1)}6:b 60`,
    { input: `${'6:right 40 '.repeat(right2)}6:b 160`, pads: [2] },
    '6:start 420',
  ],
  seats: [{ pad: 1, name: name1, ...fighter('c', 'e') }, { pad: 2, name: name2, ...fighter('e', 'c') }],
});

export default [
  streetFighter('ryu', 'Ryu', 0),
  streetFighter('honda', 'E. Honda', 1),
  streetFighter('guile', 'Guile', 3),
  sf2Versus('ryu-ken', ['Ryu', 0], ['Ken', 0]),
  sf2Versus('blanka-chunli', ['Blanka', 2], ['Chun-Li', 1]),
  sf2Versus('guile-dhalsim', ['Guile', 3], ['Dhalsim', 3]),
] satisfies Level[];
