// Arcade Classics: Centipede, Missile Command and UltraPong
import { byte } from '../helpers.ts';
import type { Level } from '../../shared/level.ts';

const classics = { system: 'genesis', rom: 'ec29aec7848dbcea6678adb4b31deba0a6ecf1e2', block: ['start'], group: 'Arcade Classics' } satisfies Partial<Level>;
const MENU = '900 6:start 120 6:start 120 6:start 200';

/** `faster` is presses of Right on the wave speed. Faster waves also multiply the points. */
const missiles = (id: string, title: string, faster: number): Level => ({
  ...classics, id: `classics-missiles-${id}`, title: `Missile Command: ${title}`, goal: 'Shoot down missiles before they hit the cities',
  setup: [`${MENU} 6:down 20 6:down 20 6:start 200 6:down 20 6:start 200 6:down 20 6:down 20 ${'6:right 20 '.repeat(faster)}6:start 500`],
  score: { addr: '01dc', size: 3, order: 'be' },
  dead: { addr: '2b6c', size: 6, in: [0] }, // one byte for each city
  bot: { move: 'left right up down up', press: 'b a y' },
});

/** `options` are presses on the menu, which starts on the choice of game. */
const pong = (id: string, title: string, options: string): Level => ({
  ...classics, id: `classics-${id}`, group: 'Arcade Classics: Versus', title, goal: 'First to 15. Every point pays 100',
  pads: 2, pairs: true, winBonus: 500, winText: 'You win!', bot: { move: 'up down none', press: 'none' },
  setup: [`${MENU} 6:down 20 6:start 200 ${options} 6:start 200`],
  seats: [['Left', '0007'], ['Right', '0006']].map(([name, points], i) => ({
    pad: i + 1, name, score: { ...byte(points), scale: 100 }, win: { ...byte(points), in: [15] },
  })),
});

export default [
  {
    ...classics, id: 'classics-centipede', title: 'Centipede', goal: 'Shoot the centipede before it reaches you',
    setup: [`${MENU} 60 6:start 200 6:start 300`],
    score: { addr: '022d', size: 3, format: 'bcd', order: 'le' }, lives: byte('0b46'),
    bot: { move: 'left right none', press: 'b' },
  },
  missiles('steady', 'Steady Waves', 1),
  missiles('fast', 'Fast Waves', 3),
  pong('pong', 'Pong', '6:down 20 6:down 20 6:down 20 6:right 30'),
  pong('pong-barriers', 'Pong with Barriers', '6:down 20 6:down 20 6:right 20 6:down 20 6:right 30'),
  pong('hockey', 'Hockey', '6:right 20 6:down 20 6:down 20 6:down 20 6:right 30'),
] satisfies Level[];
