// Captain Commando. One byte picks the stage, from the character select on.
import { both, zero } from '../helpers.ts';
import type { Level, ValueSpec } from '../../shared/level.ts';

const game = { rom: '9c28b15e170a1975acf0953ff66185a3c5c988ac', block: ['start', 'select'] } satisfies Partial<Level>;
const score: ValueSpec = { addr: '0b54', size: 4, format: 'bcd', order: 'le' };

const solo = (id: string, title: string, stage: number, goal: string): Level => ({
  ...game, id: `commando-${id}`, group: 'Captain Commando', title, goal,
  setup: ['300 4*(144 6:start) 100', { input: '44 6:start 144 6:start 400', hold: { '00ce': stage } }, '250'],
  score, dead: zero('0645'),
});
const team = (id: string, title: string, stage: number, goal: string): Level => ({
  ...game, id: `commando-${id}-team`, group: 'Captain Commando: Team', title, goal, pads: 2, pairs: true,
  setup: [
    '300 3*(144 6:start) 150 6:down 30 6:start 150', { input: '6:right 40', pads: [2] }, both('6:start 500', { '00ce': stage }), '250',
  ],
  seats: [
    { pad: 1, name: 'Mack', score },
    // read off the screen
    { pad: 2, name: 'Ginzu', score: { addr: '1ef2', size: 7, format: 'digits', order: 'be', stride: 2, zero: 0x30 } },
  ],
});

export default [
  solo('wall', 'Stage 1: City Wall', 0, 'Beat up everyone who walks on'),
  solo('museum', 'Stage 2: Museum', 1, 'Clear the museum'),
  solo('old-town', 'Stage 3: Old Town', 2, 'Clear the street at sunset'),
  solo('circus', 'Stage 4: Circus', 3, 'Fight behind the big top'),
  solo('harbor', 'Stage 5: Hoverboards', 4, 'Ride the water and knock everyone off their boards'),
  solo('aquarium', 'Stage 6: Aquarium', 5, 'Fight past the tanks'),
  solo('factory', 'Stage 7: Red Base', 6, 'Storm the base'),
  solo('ship', 'Stage 8: Spaceship', 7, 'Clear the ship'),
  team('wall', 'Stage 1: City Wall', 0, 'Beat up everyone who walks on'),
  team('museum', 'Stage 2: Museum', 1, 'Clear the museum'),
  team('old-town', 'Stage 3: Old Town', 2, 'Clear the street at sunset'),
  team('circus', 'Stage 4: Circus', 3, 'Fight behind the big top'),
  team('harbor', 'Stage 5: Hoverboards', 4, 'Ride the water and knock everyone off their boards'),
  team('aquarium', 'Stage 6: Aquarium', 5, 'Fight past the tanks'),
  team('factory', 'Stage 7: Red Base', 6, 'Storm the base'),
] satisfies Level[];
