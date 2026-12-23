// Golden Axe 1 to 3. No score is shown, so hits pay: every enemy sits in its own slot of memory, a fixed distance apart.
import { byte } from '../helpers.js';

// Jump on B and attack on Y, as in the other brawlers here. Magic is on A and X.
const axe = { system: 'genesis', block: ['start'], buttons: { b: 'a', y: 'b', a: 'y', x: 'y' } };
const GOAL = 'Every hit scores';
const TEAM = 'Every hit scores for whoever is closest';
const slots = (first, gap, count = 8) => Array.from({ length: count }, (_, i) => (parseInt(first, 16) + i * gap).toString(16));
const both = (input, hold) => ({ input, pads: [1, 2], ...(hold && { hold }) });

/** Two players on the same side, each paid for the hits they land. The stage restarts once somebody is out of lives. */
const team = (names, xs, lives, damage, offset) => ({
  goal: TEAM, pads: 2, pairs: true,
  seats: names.map((name, i) => ({
    pad: i + 1, name, dead: { ...byte(lives[i]), in: [0] }, damage: { ...damage, near: { own: xs[i], others: [xs[1 - i]], offset } },
  })),
});
/** Two players against each other. */
const duel = (names, hp, scale, dead = hp) => ({
  goal: 'Damage scores. Knock them out for a bonus', pads: 2, pairs: true, winBonus: 1000,
  seats: names.map((name, i) => ({
    pad: i + 1, name, damage: { addrs: [hp[1 - i]], scale }, dead: { ...byte(dead[i]), in: [0] }, win: { ...byte(dead[1 - i]), in: [0] },
  })),
});

// Golden Axe: whoever presses Start at the logo decides between one player and two
const ONE = '564e51f6b7fe5281f281d5fcb66767ab83ecf7b9';
const oneHits = { addrs: slots('d164', 0x80), scale: 25 };
/** The first stage opens with a message box. */
const STORY = '12*(40 6:b) 60';
const oneMenu = ['400', { input: '6:start 120', pads: [2] }];
const one = (id, title, stage) => ({
  ...axe, id: `goldenaxe1-${id}`, rom: ONE, group: 'Golden Axe', title, goal: GOAL,
  setup: ['400 6:start 120 6:start 200', { input: '6:start 480', hold: { fe2d: stage } }, ...(stage ? [] : [STORY])],
  damage: oneHits, lives: byte('fe7c'),
});
const oneTeam = (id, title, stage) => ({
  ...axe, id: `goldenaxe1-${id}-team`, rom: ONE, group: 'Golden Axe: Team', title,
  setup: [...oneMenu, '6:start 200', both('6:start 150'), both('6:b 420', { fe2d: stage }), ...(stage ? [] : [STORY])],
  ...team(['Ax Battler', 'Gilius'], ['d01c', 'd09c'], ['fe7c', 'fe8c'], oneHits, -0x48),
});

// Golden Axe II
const TWO = '31f12a21af018cdf88b3f2170af5389b84fba7e7';
const twoHits = { addrs: slots('0987', 0xa4), scale: 50 };
const two = (id, title, stage) => ({
  ...axe, id: `goldenaxe2-${id}`, rom: TWO, group: 'Golden Axe II', title, goal: GOAL,
  setup: ['1000 6:start 120 6:start 120 6:start 100', { input: '6:start 330', hold: { '07e7': stage } }],
  damage: twoHits, lives: byte('0880'),
});
const twoTeam = (id, title, stage) => ({
  ...axe, id: `goldenaxe2-${id}-team`, rom: TWO, group: 'Golden Axe II: Team', title,
  setup: ['1000 6:start 120 6:down 30 6:start 120 6:start 160', both('6:start 90'), both('6:start 330', { '07e7': stage })],
  ...team(['Ax Battler', 'Tyris'], ['0826', '08ca'], ['0880', '0924'], twoHits, -0x19),
});

// Golden Axe III
const THREE = 'cd9ecc1df4e01d69af9bebcf45bbd944f1b17f9f';
const threeHits = { addrs: slots('cba6', 0x160, 6), scale: 25 };
/** `right` is steps along the map of arenas. */
const threeDuel = (id, title, right) => ({
  ...axe, id: `goldenaxe3-duel-${id}`, rom: THREE, group: 'Golden Axe III: Duel', title: `Kain vs Sarah, ${title}`,
  setup: [
    '1000 6:start 90 6:start 100 6:down 30 6:down 30 6:start 200 6:start 200', { input: '6:start 100', pads: [2] }, '200',
    both('6:start 100'), `300 ${'6:right 30 '.repeat(right)}`, both('6:start 100'), '300',
  ],
  ...duel(['Kain', 'Sarah'], ['c8e7', 'ca47'], 15),
});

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
  {
    ...axe, id: 'goldenaxe1-duel', rom: ONE, group: 'Golden Axe: Duel', title: 'Ax Battler vs Gilius',
    setup: [...oneMenu, '6:down 30 6:down 30 6:start 200', both('6:start 150'), both('6:b 780')],
    ...duel(['Ax Battler', 'Gilius'], ['fe7e', 'fe8e'], 10),
  },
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
    ...axe, id: 'goldenaxe2-duel', rom: TWO, group: 'Golden Axe II: Duel', title: 'Ax Battler vs Tyris',
    setup: ['1000 6:start 120 6:down 30 6:start 120 6:down 30 6:start 100', both('6:start 60'), '300', both('6:start 60'), '360'],
    ...duel(['Ax Battler', 'Tyris'], ['083f', '08e3'], 10, ['083e', '08e2']),
  },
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
  threeDuel('wasteland', 'The Wasteland', 0),
  threeDuel('cavern', 'The Crystal Cavern', 1),
  threeDuel('sky', 'Above the Clouds', 2),
  threeDuel('lakeside', 'The Lakeside', 3),
];
