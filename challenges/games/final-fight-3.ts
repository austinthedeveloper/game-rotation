// Final Fight 3. One byte picks the area, counted through the whole game.
import { both, byte, zero } from '../helpers.ts';
import type { Level, ValueSpec } from '../../shared/level.ts';

const game = { rom: '09d542fbb06dcafec26602bdc626bcdaf56b23cb', block: ['start', 'select'] } satisfies Partial<Level>;
const score = (addr: string): ValueSpec => ({ addr, size: 4, format: 'bcd', order: 'le' });

const solo = (id: string, title: string, area: number, goal: string): Level => ({
  ...game, id: `finalfight3-${id}`, group: 'Final Fight 3', title, goal,
  setup: ['300 4*(144 6:start) 100', { input: '44 6:start 260', hold: { '1f03': area } }, '200'],
  score: score('0518'), lives: byte('0515'),
});
const team = (id: string, title: string, area: number, goal: string): Level => ({
  ...game, id: `finalfight3-${id}-team`, group: 'Final Fight 3: Team', title, goal, pads: 2, pairs: true,
  setup: ['300 3*(144 6:start) 200 6:down 40 6:start 200', both('6:start 260', { '1f03': area }), '200'],
  seats: [
    { pad: 1, name: 'Guy', score: score('0518'), dead: zero('0515') },
    { pad: 2, name: 'Haggar', score: score('0618'), dead: zero('0615') },
  ],
});

export default [
  solo('streets', 'City Streets', 1, 'Beat up everyone who walks on'),
  solo('alley', 'Back Alley', 3, 'Clear the alley'),
  solo('diner', 'Hot Dog Stand', 5, 'Brawl past the food stand'),
  solo('bus', 'On the Bus', 9, 'Fight your way down a moving bus'),
  solo('junkyard', 'Junkyard', 11, 'Fight among the wrecked cars'),
  solo('pier', 'Pier at Dusk', 15, 'Clear the pier'),
  solo('chinatown', 'Chinatown at Night', 19, 'Clear the street outside the restaurant'),
  solo('restaurant', 'Restaurant', 21, 'Wreck the dining room'),
  solo('base', 'Gang Hideout', 29, 'Break into the hideout'),
  solo('furnace', 'Furnace Room', 34, 'Watch the heat, and clear the room'),
  team('streets', 'City Streets', 1, 'Beat up everyone who walks on'),
  team('alley', 'Back Alley', 3, 'Clear the alley'),
  team('bus', 'On the Bus', 9, 'Fight your way down a moving bus'),
  team('junkyard', 'Junkyard', 11, 'Fight among the wrecked cars'),
  team('chinatown', 'Chinatown at Night', 19, 'Clear the street outside the restaurant'),
  team('restaurant', 'Restaurant', 21, 'Wreck the dining room'),
] satisfies Level[];
