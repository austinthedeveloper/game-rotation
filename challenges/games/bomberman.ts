// Super Bomberman
import { byte, tap, zero } from '../helpers.ts';
import type { Level, Scoring, ValueSpec } from '../../shared/types.ts';

const bomberman = '5b99127cb3c60c5ebce11d9b91bd09914ebc53f2';
const bomberScore = (addr: string): ValueSpec => ({ addr, size: 2, format: 'bcd', order: 'le' });

/** The story mode, from a stage password. With two seats the second player joins in. */
const bomberStory = (id: string, title: string, password: string, { coop = false } = {}): Level => ({
  id: `bomberman-${id}${coop ? '-coop' : ''}`, rom: bomberman, block: ['start', 'select'],
  group: `Super Bomberman${coop ? ': Co-op' : ''}`, title,
  goal: coop ? 'Clear the stage together. Whoever gets the kill gets the points' : 'Bomb the enemies, then find the exit',
  setup: [
    `${tap(4, 'start', 144)} 200 6:down 40 6:down 40 6:start 200`,
    `${[...password].map((d) => `${tap(Number(d), 'up', 10)} 6:a 14`).join(' ')} 700`,
    ...(coop ? [{ input: '6:start 200', pads: [2] }] : []),
  ],
  ...(coop ? {
    pads: 2,
    dead: { addr: '0d7d', size: 2, stride: 64, in: [0] }, // both players on their last life
    seats: [{ pad: 1, name: 'White', score: bomberScore('0d5c') }, { pad: 2, name: 'Black', score: bomberScore('0d9c') }],
  } : { score: bomberScore('0d5c'), lives: byte('0d7d') }),
});

/** Battle mode, always with four bombers: the computer plays any without a player. */
const ALIVE = ['0d44', '0d84', '0dc4', '0e04']; // 255 while each bomber is in, 0 once they're out
const bomber = (i: number): Scoring => ({
  outlast: { own: ALIVE[i], others: ALIVE.filter((_, j) => j !== i), points: 250 },
  win: { addr: ALIVE[0], size: 4, stride: 64, in: [255 * 256 ** (3 - i)] }, // only this one is left
});
const COLOURS = ['White', 'Black', 'Blue', 'Red'];
const battle = (id: string, title: string, stage: number, people: number): Level => ({
  id: `battle-${people}-${id}`, rom: bomberman, block: ['start', 'select'], winText: 'Last one standing!',
  group: `Super Bomberman${people > 1 ? ': Battle' : ''}`, title: `${people > 1 ? '' : 'Battle: '}${title}`,
  goal: `Outlast the others.${people === 4 ? '' : ` The computer plays ${people === 3 ? 'the fourth bomber' : 'the rest'}`}`,
  pads: 4, winBonus: 1000,
  setup: [
    `${tap(4, 'start', 144)} 200 6:down 40 6:start 200 `
      + `${[1, 2, 3, 4].map((p) => (p > 1 ? '6:down 30 ' : '') + (p > people ? '6:right 30 ' : '')).join('')}6:start 200`,
    `6:down 40 ${'6:right 40 '.repeat(stage - 1)}6:start 190`,
  ],
  ...(people > 1 ? {
    dead: { addr: ALIVE[0], size: people, stride: 64, in: [0] }, // no players left, only computers
    seats: COLOURS.slice(0, people).map((name, i) => ({ pad: i + 1, name, ...bomber(i) })),
  } : { ...bomber(0), dead: zero(ALIVE[0]) }),
});

const coop = { coop: true };
export default [
  bomberStory('1-1', 'Stage 1-1', '5555'),
  bomberStory('2-1', 'Stage 2-1', '0055'),
  bomberStory('4-1', 'Stage 4-1', '6154'),
  battle('normal', 'Normal Zone', 1, 1),
  bomberStory('1-1', 'Stage 1-1', '5555', coop),
  bomberStory('2-1', 'Stage 2-1', '0055', coop),
  ...[2, 3, 4].flatMap((n) => [
    battle('normal', 'Normal Zone', 1, n), battle('bomb', 'Bomb Zone', 3, n), battle('belt', 'Belt Zone', 5, n),
  ]),
] satisfies Level[];
