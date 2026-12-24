// Earthworm Jim 1 and 2
import { byte, tap, zero } from '../helpers.ts';
import type { Explore, Level } from '../../shared/level.ts';

// No score in either, so new ground pays.
const EXPLORE = 'New ground pays, in any direction. Keep moving';
const position = (x: string, y: string): Explore => ({
  x: { addr: x, size: 2, order: 'le' }, y: { addr: y, size: 2, order: 'le' }, cell: 32, points: 10,
});

/** `steps` counts back from the last entry in the game's hidden level list; none starts a normal game. */
const ewj1 = (id: string, title: string, steps: number): Level => ({
  id: `ewj1-${id}`, rom: '3b666f44ea7574caafb9d64cd4d4c74dd3f81a61', block: ['start', 'select'], group: 'Earthworm Jim', title, goal: EXPLORE,
  setup: steps ? [
    `${tap(5, 'start', 144)} 1000 6:start 60 6:left+a 14 6:b 14 6:x 14 6:a 14 6:a 14 6:b 14 6:x 14 6:a 14 6:start 300 6:start 500`,
    `150 ${tap(steps, 'b', 20)} 30 6:start 1000 6:start 1050`,
  ] : [`${tap(5, 'start', 144)} 1000`],
  explore: position('511a', '511c'),
  dead: zero('54f5'), // the screen fading out, which covers deaths and doors
});

const ewj2 = (id: string, title: string, steps: number, goal = EXPLORE): Level => ({
  id: `ewj2-${id}`, rom: 'e4446c9f9c541a0d698e00ecbbb553df165a34f6', block: ['start', 'select'], group: 'Earthworm Jim 2', title, goal,
  setup: [
    `${tap(4, 'start', 144)} 900 6:start 60 6:select 14 6:left 14 6:right 14 6:a 14 6:x 14 6:x 14 6:left 14 6:right 200`,
    `${steps ? tap(steps, 'a', 30) : ''} 30 6:start 900`,
  ],
  explore: position('4488', '448a'),
  lives: byte('114fc'),
});

export default [
  ewj1('junk', 'New Junk City', 0),
  ewj1('lights', 'Who Turned Out the Lights?', 5),
  ewj1('tubes', 'Down the Tubes', 13),
  ewj1('intestinal', 'Intestinal Distress', 19),
  ewj1('heck', 'What the Heck?', 26),
  ewj2('tangerines', 'Anything but Tangerines', 0),
  ewj2('paper', 'Paper Mountains', 2),
  ewj2('meat', 'Meat Kitchen', 4),
  ewj2('soil', "Lorenzo's Soil", 7),
  ewj2('villi', 'The Villi People', 8),
  ewj2('flying', "The Flyin' King", 12),
] satisfies Level[];
