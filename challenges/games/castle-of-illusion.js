// Castle of Illusion. Setting `f44f` finishes a level on the spot, so later ones are reached by walking from door to door.
import { byte, word } from '../helpers.js';

const FINISH = { f44f: 1 };
const DOOR = '240:right 40 60:up 500';
const BONUSES = '500 6:start 300 6:start 300 6:start 200';

/** `doors` counts the levels finished on the way there. The staircase after the ninth takes longer. */
const level = (id, title, doors) => ({
  system: 'genesis', rom: '4ac3687634a5acc55ac7f156c6de9749158713e4', block: ['start'], buttons: { b: 'a', y: 'b', a: 'y', x: 'y' },
  id: `castle-${id}`, group: 'Castle of Illusion', title, goal: 'Bounce on enemies: press B again in the air. Y throws',
  setup: doors ? [
    '500 7*(6:start 100)', { input: '6:start 500', hold: FINISH }, '6:start 300 6:start 300 6:start 200',
    ...Array.from({ length: doors - 1 }, () => [DOOR, { input: '60', hold: FINISH }, BONUSES]).flat(), DOOR, doors > 8 ? '900' : '60',
  ] : ['500 8*(6:start 100) 500'],
  score: { addr: 'f22c', size: 4, order: 'be' }, explore: { x: word('f33c'), cell: 64, points: 50 }, maxGain: 3000,
  lives: byte('f325'),
});

/** The same stretch as a race to the next part of the level. Only levels scripts/finish.js has finished. */
const dash = ({ score, explore, maxGain, ...rest }) => ({
  ...rest, id: `${rest.id}-race`, group: `${rest.group}: Race`, goal: 'First through the forest wins. B jumps', finish: { x: explore.x, to: 3740 },
});

const forest = level('forest', 'Enchanted Forest', 0);

export default [
  forest, dash(forest),
  level('deep-forest', 'Deep in the Forest', 1),
  level('webs', 'Spider Webs', 3),
  level('toyland', 'Toyland', 5),
  level('toyland-2', 'Toyland, Second Floor', 6),
  level('toy-soldiers', 'Toy Soldiers', 7),
];
