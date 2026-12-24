// Sonic 3D Blast and Sonic Spinball
import { byte, long, word } from '../helpers.ts';
import type { Level } from '../../shared/types.ts';

/** Reached with the level select cheat. `down` is the zone's place in its list. */
const blast = (id: string, title: string, down: number): Level => ({
  id: `sonic3d-${id}`, system: 'genesis', rom: '89957568386a5023d198ac2251ded9dfb2ab65e7', block: ['start'], group: 'Sonic 3D Blast', title,
  goal: 'Explore and collect rings',
  setup: [
    `1600 ${['b', 'y', 'right', 'y', 'a', 'up', 'down'].map((b) => `6:${b} 14`).join(' ')} 6:y 60 6:start 200 6:start 200`,
    `${'6:down 16 '.repeat(down)}6:start 450`,
  ],
  score: { ...word('0a56'), scale: 10 },
  explore: { x: word('084e'), y: word('0850'), cell: 128, points: 25 },
  lives: byte('0681'),
  bot: { move: 'right left up down', press: 'b b y none' },
});

/** One pinball table each. Losing the ball drops you back at the first table, so that starts yours over. */
const spinball = (id: string, title: string, table: number): Level => ({
  id: `spinball-${id}`, system: 'genesis', rom: '24bf6342b98c09775089c9f39cfb2f6fbe7806f7', block: ['start'], group: 'Sonic Spinball', title,
  goal: 'Keep Sonic in play. Every bumper scores',
  setup: ['940', { input: '6:start 200', hold: { '75b1': table } }, '120'],
  score: long('5738', 0.01),
  lives: byte('579e'),
  bot: { move: 'left right', press: 'b a y' },
});

export default [
  blast('rusty-ruin', 'Rusty Ruin Zone', 1),
  blast('spring-stadium', 'Spring Stadium Zone', 2),
  blast('diamond-dust', 'Diamond Dust Zone', 3),
  blast('volcano-valley', 'Volcano Valley Zone', 4),
  blast('gene-gadget', 'Gene Gadget Zone', 5),
  spinball('toxic-caves', 'Toxic Caves', 0),
  spinball('lava-powerhouse', 'Lava Powerhouse', 1),
  spinball('machine', 'The Machine', 2),
  spinball('showdown', 'Showdown', 3),
] satisfies Level[];
