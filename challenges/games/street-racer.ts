// Street Racer. New stretches of road pay, a square at a time.
import { both, tap } from '../helpers.ts';
import type { Level, Seat } from '../../shared/level.ts';

const kart = (pad: number, x: string, y: string): Seat => ({
  pad, explore: { x: { addr: x, size: 2, order: 'le' }, y: { addr: y, size: 2, order: 'le' }, cell: 512, points: 25 },
});
const P1 = kart(1, '0ba7', '0bc3');
const P2 = kart(2, '0ba9', '0bc5');
const game = {
  rom: '5f7cccebdee92131fa25ec8bb853a35807cd2e8b', block: ['start', 'select'],
  bot: { move: 'none left none right none', press: 'none', always: 'b' },
} satisfies Partial<Level>;

/** `down` steps through the course list. */
const solo = (id: string, title: string, down: number): Level => ({
  ...game, id: `streetracer-${id}`, group: 'Street Racer', title, goal: 'Hold B to drive. L and R throw a punch',
  setup: [`300 4*(144 6:start) 200 6:start 260 6:start 260 6:start 174 6:start 174 6:start 400 6:start 460 ${down ? `${tap(down, 'down', 34)} 40 ` : ''}6:start 560`],
  explore: P1.explore,
});
const versus = (id: string, title: string, down: number): Level => ({
  ...game, id: `streetracer-${id}-versus`, group: 'Street Racer: Versus', title, goal: 'Outdrive your rival. Hold B, and punch with L and R', pads: 2, pairs: true,
  setup: [
    '300 4*(144 6:start) 200 6:down 80 6:start 260 6:down 60 6:start 260 6:start 174', both('6:start 174 6:start 400'),
    `6:start 460 ${down ? `${tap(down, 'down', 34)} 40 ` : ''}6:start 560`,
  ],
  seats: [P1, P2],
});

const COURSES: [string, string, number][] = [
  ['helmut-1', 'Helmut 1', 0], ['sumo-san-1', 'Sumo San 1', 3], ['hodja-1', 'Hodja 1', 5], ['frank-1', 'Frank 1', 7],
  ['suzulu-1', 'Suzulu 1', 9], ['biff-1', 'Biff 1', 12], ['raphael-1', 'Raphael 1', 15], ['surf-1', 'Surf 1', 17],
];
export default [...COURSES.map((c) => solo(...c)), ...COURSES.slice(0, 6).map((c) => versus(...c))] satisfies Level[];
