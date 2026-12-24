// Golden Axe 1 to 3. No score is shown, so hits pay: every enemy sits in its own slot of memory, a fixed distance apart.
import { ACTION, both, byte, zero } from '../helpers.ts';
import type { Damage, Level } from '../../shared/types.ts';

// Jump on B and attack on Y, as in the other brawlers here. Magic is on A and X.
const axe = { system: 'genesis', block: ['start'], buttons: ACTION } satisfies Partial<Level>;
const GOAL = 'Every hit scores';
const TEAM = 'Every hit scores for whoever is closest';
const slots = (first: string, gap: number, count = 8) => Array.from({ length: count }, (_, i: number) => (parseInt(first, 16) + i * gap).toString(16));

/** Two players on the same side, each paid for the hits they land. The stage restarts once somebody is out of lives. */
const team = (names: string[], xs: string[], lives: string[], damage: Damage, offset: number) => ({
  goal: TEAM, pads: 2, pairs: true,
  seats: names.map((name, i) => ({
    pad: i + 1, name, dead: zero(lives[i]), damage: { ...damage, near: { own: xs[i], others: [xs[1 - i]], offset } },
  })),
});
// Golden Axe: whoever presses Start at the logo decides between one player and two
const ONE = '564e51f6b7fe5281f281d5fcb66767ab83ecf7b9';
const oneHits = { addrs: slots('d164', 0x80), scale: 25 };
/** The first stage opens with a message box. */
const STORY = '12*(40 6:b) 60';
const oneMenu = ['400', { input: '6:start 120', pads: [2] }];
const one = (id: string, title: string, stage: number): Level => ({
  ...axe, id: `goldenaxe1-${id}`, rom: ONE, group: 'Golden Axe', title, goal: GOAL,
  setup: ['400 6:start 120 6:start 200', { input: '6:start 480', hold: { fe2d: stage } }, ...(stage ? [] : [STORY])],
  damage: oneHits, lives: byte('fe7c'),
});
const oneTeam = (id: string, title: string, stage: number): Level => ({
  ...axe, id: `goldenaxe1-${id}-team`, rom: ONE, group: 'Golden Axe: Team', title,
  setup: [...oneMenu, '6:start 200', both('6:start 150'), both('6:b 420', { fe2d: stage }), ...(stage ? [] : [STORY])],
  ...team(['Ax Battler', 'Gilius'], ['d01c', 'd09c'], ['fe7c', 'fe8c'], oneHits, -0x48),
});

// Golden Axe II
const TWO = '31f12a21af018cdf88b3f2170af5389b84fba7e7';
const twoHits = { addrs: slots('0987', 0xa4), scale: 50 };
const two = (id: string, title: string, stage: number): Level => ({
  ...axe, id: `goldenaxe2-${id}`, rom: TWO, group: 'Golden Axe II', title, goal: GOAL,
  setup: ['1000 6:start 120 6:start 120 6:start 100', { input: '6:start 330', hold: { '07e7': stage } }],
  damage: twoHits, lives: byte('0880'),
});
const twoTeam = (id: string, title: string, stage: number): Level => ({
  ...axe, id: `goldenaxe2-${id}-team`, rom: TWO, group: 'Golden Axe II: Team', title,
  setup: ['1000 6:start 120 6:down 30 6:start 120 6:start 160', both('6:start 90'), both('6:start 330', { '07e7': stage })],
  ...team(['Ax Battler', 'Tyris'], ['0826', '08ca'], ['0880', '0924'], twoHits, -0x19),
});

// Golden Axe III
const THREE = 'cd9ecc1df4e01d69af9bebcf45bbd944f1b17f9f';
const threeHits = { addrs: slots('cba6', 0x160, 6), scale: 25 };

export default [
  one('forest', 'The Forest', 0),
  one('hillside', 'The Hillside', 1),
  one('stage-3', 'Stage 3', 2),
  one('stage-4', 'Stage 4', 3),
  one('stage-5', 'Stage 5', 4),
  one('death-adder', 'Death Adder', 7),
  oneTeam('forest', 'The Forest', 0),
  oneTeam('hillside', 'The Hillside', 1),
  oneTeam('stage-3', 'Stage 3', 2),
  oneTeam('stage-5', 'Stage 5', 4),
  two('village', 'The Village', 0),
  two('cave', 'The Cave', 1),
  two('ruins', 'The Ruins', 2),
  two('lava', 'The Lava Field', 3),
  two('gate', 'The Castle Gate', 4),
  two('castle', 'Inside the Castle', 5),
  twoTeam('village', 'The Village', 0),
  twoTeam('cave', 'The Cave', 1),
  twoTeam('ruins', 'The Ruins', 2),
  twoTeam('gate', 'The Castle Gate', 4),
  {
    ...axe, id: 'goldenaxe3-wasteland', rom: THREE, group: 'Golden Axe III', title: 'The Wasteland', goal: GOAL,
    setup: ['1100 6:start 120 6:start 200 6:start 200 5*(60 6:start) 5*(60 6:b) 60'],
    damage: threeHits, lives: byte('c8e0'),
  },
  {
    ...axe, id: 'goldenaxe3-wasteland-team', rom: THREE, group: 'Golden Axe III: Team', title: 'The Wasteland',
    setup: ['1000 6:start 90 6:start 100 6:down 30 6:start 200', both('6:start 100'), '300', both('6:start 100'), '650'],
    ...team(['Kain', 'Sarah'], ['c7fc', 'c95c'], ['c8e0', 'ca40'], threeHits, -0xea),
  },
] satisfies Level[];
