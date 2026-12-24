// Castle of Illusion. Setting `f44f` finishes a level on the spot, so later ones are reached by walking from door to door.
import { byte, genesis, long, word } from '../helpers.ts';
import type { Level, ValueSpec } from '../../shared/types.ts';

const FINISH = { f44f: 1 };
const X = word('f33c'); // where the player is
const DOOR = '240:right 40 60:up 500';
const BONUSES = '500 6:start 300 6:start 300 6:start 200';

/** `doors` counts the levels finished on the way there. The staircase after the ninth takes longer. */
const level = (id: string, title: string, doors: number): Level => ({
  ...genesis('4ac3687634a5acc55ac7f156c6de9749158713e4'),
  id: `castle-${id}`, group: 'Castle of Illusion', title, goal: 'Bounce on enemies: press B again in the air. Y throws',
  setup: doors ? [
    '500 7*(6:start 100)', { input: '6:start 500', hold: FINISH }, '6:start 300 6:start 300 6:start 200',
    ...Array.from({ length: doors - 1 }, () => [DOOR, { input: '60', hold: FINISH }, BONUSES]).flat(), DOOR, doors > 8 ? '900' : '60',
  ] : ['500 8*(6:start 100) 500'],
  score: long('f22c'), explore: { x: X, cell: 64, points: 50 }, maxGain: 3000,
  lives: byte('f325'),
});

/** The same stretch as a race to the next part of the level. Only levels scripts/finish.ts has finished. */
const dash = (act: Level, x: ValueSpec, to: number): Level => {
  const { score, explore, maxGain, ...rest } = act;
  return { ...rest, id: `${act.id}-race`, group: `${act.group}: Race`, goal: 'First through the forest wins. B jumps', finish: { x, to } };
};

const forest = level('forest', 'Enchanted Forest', 0);

export default [
  forest, dash(forest, X, 3740),
  level('deep-forest', 'Deep in the Forest', 1),
  level('webs', 'Spider Webs', 3),
  level('toyland', 'Toyland', 5),
  level('toyland-2', 'Toyland, Second Floor', 6),
  level('toy-soldiers', 'Toy Soldiers', 7),
] satisfies Level[];
