// Micro Machines 2, all on one screen. Leaving everyone else behind, off the edge, wins the point.
import type { Level } from '../../shared/level.ts';

const rom = 'cb5fb33212592809639b37c2babd72a7953fa102';
const micro = {
  system: 'genesis', rom, block: ['start', 'select'], winText: 'Won the match!', winBonus: 500, goal: 'Race so far ahead that the others fall off the screen',
  bot: { move: 'none none none left right', press: 'b', always: 'b' },
} satisfies Partial<Level>;
const NAMES = ['Red', 'Blue', 'Yellow', 'Green'];
const HELD = ['d781', 'd783', 'd785', 'd787']; // each driver's points
const join = '6:start 200 6:down 60 6:start 200';
const setup = (people: number, course: number) => [
  `500 6:start 200 ${'6:down 30 '.repeat(people - 1)}30 6:start 200 6:start 200 ${join}`,
  ...[2, 3, 4].slice(0, people - 1).map((pad) => ({ input: join, pads: [pad] })),
  `200 ${'6:right 140 '.repeat(course)}6:start 500 6:start 400`,
];
const race = (id: string, title: string, course: number, people: number): Level => ({
  ...micro, id: `micro2-${people}-${id}`, group: 'Micro Machines 2', title, pads: people, setup: setup(people, course),
  seats: NAMES.slice(0, people).map((name, i) => ({
    pad: i + 1, name,
    // two drivers pull one row of eight lights back and forth
    score: people === 2 ? { addr: 'd77f', size: 1, scale: i ? -250 : 250 } : { addr: HELD[i], size: 1, scale: 250 },
    win: people === 2 ? { addr: 'd77f', size: 1, in: [i ? 0 : 8] } : { addr: HELD[i], size: 1, in: people === 3 ? [8, 9, 10] : [12, 13, 14] },
  })),
});

export default [2, 3, 4].flatMap((n) => [
  race('coaster', 'Roller Coaster', 0, n), race('treehouse', 'Tiny Treehouse', 1, n), race('garage', 'Garage Games', 6, n),
]) satisfies Level[];
