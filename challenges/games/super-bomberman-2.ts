// Super Bomberman 2. Battle mode, always with four bombers: the computer plays any without a player.
import type { Level, Scoring } from '../../shared/level.ts';

// Not zero while each bomber is in: 4 or 28, by the corner they start from
const IN = ['80a8', '81a8', '82a8', '83a8'];
const bomber = (i: number): Scoring => ({
  outlast: { own: IN[i], others: IN.filter((_, j) => j !== i), points: 250 },
  win: { addr: IN[0], size: 4, stride: 256, in: [4 * 256 ** (3 - i), 28 * 256 ** (3 - i)] }, // only this one is left
});
const COLOURS = ['White', 'Black', 'Red', 'Blue'];
const battle = (stage: number, people: number): Level => ({
  id: `bomberman2-${people}-${stage}`, rom: '14e4d0b3d00fd04f996eea86daa485a35e501853', block: ['start', 'select'], winText: 'Last one standing!',
  group: `Super Bomberman 2${people > 1 ? ': Battle' : ''}`, title: `Stage ${stage}`,
  goal: `Outlast the others.${people === 4 ? '' : ` The computer plays ${people === 3 ? 'the fourth bomber' : 'the rest'}`}`,
  pads: 4, winBonus: 1000,
  setup: [
    '300 3*(114 6:start) 120 6:down 40 6:start 200 6:start 60',
    `${[1, 2, 3, 4].map((p) => (p > 1 ? '6:down 30 ' : '') + (p > people ? '6:right 30 ' : '')).join('')}6:start 120`,
    `3*(6:left 30) 6:start 120 ${'6:right 40 '.repeat(stage - 1)}60 6:start 420`,
  ],
  ...(people > 1 ? {
    dead: { addr: IN[0], size: people, stride: 256, in: [0] }, // no players left, only computers
    seats: COLOURS.slice(0, people).map((name, i) => ({ pad: i + 1, name, ...bomber(i) })),
  } : { ...bomber(0), dead: { addr: IN[0], size: 1, in: [0] } }),
});

export default [1, 2, 3, 4].flatMap((people) => [1, 3, 5].map((stage) => battle(stage, people))) satisfies Level[];
