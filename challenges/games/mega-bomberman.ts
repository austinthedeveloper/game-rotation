// Mega Bomberman's battles, for up to four. The computer plays any bomber without a player.
import { zero } from '../helpers.ts';
import type { Level, Scoring } from '../../shared/level.ts';

const rom = '01f76e2f719bdae5f21ff0e5a1ac1262c2def279';
const ALIVE = ['a443', 'a483', 'a4c3', 'a503']; // 1 while each bomber is in
const COLOURS = ['White', 'Black', 'Red', 'Green'];
const bomber = (i: number): Scoring => ({
  outlast: { own: ALIVE[i], others: ALIVE.filter((_, j) => j !== i), points: 250 },
  win: { addr: ALIVE[0], size: 4, stride: 64, order: 'be', in: [256 ** (3 - i)] }, // only this one is left
});

const battle = (id: string, title: string, stage: number, people: number): Level => ({
  id: `megabomb-${people}-${id}`, system: 'genesis', rom, block: ['start'], winText: 'Last one standing!',
  group: `Mega Bomberman${people > 1 ? ': Battle' : ''}`, title,
  goal: `Outlast the others.${people === 4 ? '' : ` The computer plays ${people === 3 ? 'the fourth bomber' : 'the rest'}`}`,
  pads: 4, winBonus: 1000, buttons: { y: 'b' }, // bombs are on A, B only sets off some of them
  setup: [
    '900 6:start 1150 6:start 350 6:down 40 6:start 250 3*(6:down 40) 6:start 200 6:start 200',
    `${[1, 2, 3, 4].map((p) => (p > 1 ? '6:right 40 ' : '') + (p > people ? '6:up 40 ' : '')).join('')}6:start 200`,
    `${'6:right 120 '.repeat(stage)}6:start 200 6:start ${stage ? 240 : 180}`,
  ],
  ...(people > 1 ? {
    dead: { addr: ALIVE[0], size: people, stride: 64, in: [0] }, // no players left, only computers
    seats: COLOURS.slice(0, people).map((name, i) => ({ pad: i + 1, name, ...bomber(i) })),
  } : { ...bomber(0), dead: zero(ALIVE[0]) }),
});

export default [
  battle('grass', 'Battle: Stage 1', 0, 1), battle('ice', 'Battle: Stage 2', 1, 1),
  ...[2, 3, 4].flatMap((n) => [battle('grass', 'Stage 1', 0, n), battle('ice', 'Stage 2', 1, n), battle('mine', 'Stage 4', 3, n)]),
] satisfies Level[];
