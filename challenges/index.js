// Built-in challenges, matched to ROMs by SHA-1 (copier headers are ignored).
// Field reference: public/js/challenge.js (runSetup, readValue, ScoreKeeper).
// `block` lists buttons players can't use (Start opens quit/save menus in the Mario games).
// `group` is the game shown to players; the rotation spreads rounds across groups.
import { rtypeAsteroids, rtypeMines, empireSlopes, empireRidge } from './recordings.js';

/** Presses one button repeatedly: wait `gap` frames, tap, n times over. */
const tap = (n, button, gap) => Array(n).fill(`${gap} 6:${button}`).join(' ');

// ---------------------------------------------------------------- Super Mario All-Stars + World
const allStars = 'd245e41a2b590f7d63666b0772cbddfb26f254a2';
const toGameSelect = '220 6:start 200 6:start 200';

const smb1 = (id, name, world, level, areaPointer, goal) => ({
  id: `smb1-${id}`, rom: allStars, block: ['start'], group: 'Super Mario Bros.', title: `World ${name}`, goal,
  setup: [
    `${toGameSelect} 6:start 120 6:start 150`,
    { input: '60 6:start 60', hold: { '075f': world, '0760': level, '075c': level, '0750': areaPointer } },
    '205',
  ],
  score: { addr: '07cf', size: 6, format: 'digits', order: 'be' },
  lives: { addr: '075a', size: 1 },
});

const smw = (id, title, level, goal) => ({
  id: `smw-${id}`, rom: allStars, block: ['start'], group: 'Super Mario World', title, goal,
  setup: [
    `${toGameSelect} 6:left 60 6:start 120 6:start 150 150 6:start 40`,
    { input: '30 6:start 230', hold: { '0109': level } },
  ],
  score: { addr: '0f34', size: 3, format: 'int', order: 'le', scale: 10 },
  dead: { addr: '0071', size: 1, in: [9] }, // death animation; the life counter only drops later
  win: { addr: '0100', size: 1, in: [0x0b, 0x0c, 0x0d, 0x0e] }, // left the level alive
  winBonus: 1000,
});

// ---------------------------------------------------------------- Super R-Type
const rtype = (id, title, goal, extra = []) => ({
  id: `rtype-${id}`, rom: '44b0a3b66756b04ebc5753f78613feadb85d6b74', group: 'Super R-Type', title, goal,
  setup: [`${tap(5, 'start', 110)} 150`, ...extra],
  score: { addr: '16e5', size: 4, format: 'bcd', order: 'be' },
  lives: { addr: '16e1', size: 1 },
});

// ---------------------------------------------------------------- Super Empire Strikes Back
const empire = (id, title, goal, extra = []) => ({
  id: `empire-${id}`, rom: '82bf21e0ba427bcc9c6390bf028dfd76de3c94d3', group: 'Super Empire Strikes Back', title, goal,
  setup: [`${tap(18, 'start', 110)} 170 6:start 100`, ...extra],
  score: { addr: '019a', size: 7, format: 'digits', order: 'le', stride: 2 },
  lives: { addr: '01ac', size: 1 },
});

export default [
  smb1('1-1', '1-1', 0, 0, 0x25, 'Coins, bricks and Goombas. You know this one.'),
  smb1('2-1', '2-1', 1, 0, 0x28, 'Stomp everything that moves'),
  smb1('2-2', '2-2', 1, 1, 0x01, 'Grab coins, dodge Bloopers'),
  smb1('3-1', '3-1', 2, 0, 0x24, 'Watch the Paratroopas'),
  smb1('4-1', '4-1', 3, 0, 0x22, 'Lakitu is overhead'),
  smb1('5-1', '5-1', 4, 0, 0x2a, 'Chain stomps for big points'),
  smb1('6-2', '6-2', 5, 1, 0x23, 'Pipes, pipes, pipes'),
  smb1('8-1', '8-1', 7, 0, 0x30, 'The long one. Good luck.'),
  {
    id: 'lost-levels-1-1', rom: allStars, block: ['start'], group: 'The Lost Levels', title: 'World 1-1',
    goal: 'Avoid the poison mushroom',
    setup: [`${toGameSelect} 6:right 60 6:start 120 6:start 150 6:start 420`],
    score: { addr: '07cf', size: 6, format: 'digits', order: 'be' },
    lives: { addr: '075a', size: 1 },
  },
  {
    id: 'smb3-1-1', rom: allStars, block: ['start'], group: 'Super Mario Bros. 3', title: 'World 1-1',
    goal: 'Get the leaf and rack up points',
    setup: [`${toGameSelect} 6:right 60 6:right 60 6:right 60 6:start 120 6:start 150 6:start 150 6:start 400 8:right 60 8:up 60 6:a 190`],
    score: { addr: '0715', size: 3, format: 'int', order: 'be', scale: 10 },
    lives: { addr: '0736', size: 1 },
  },
  smw('plains', 'Shell Plains', 6, 'Kick shells into everything'),
  smw('sky', 'Cloud Fields', 1, 'Bounce on Paratroopas without landing'),
  smw('bridge', 'Butter Bridge', 12, 'Keep moving, watch the gaps'),
  smw('forest', 'Turning Forest', 5, 'Ride the spinning platforms'),
  smw('cave', 'Dark Cave', 9, 'Hit every block you can reach'),
  smw('sea', 'Deep Sea', 10, 'Swim for coins'),
  smw('logs', 'Log Bridge', 15, 'Run the logs, grab the bonuses'),
  smw('hills', 'Football Hills', 16, 'Slide down slopes for combos'),
  smw('rhino', 'Rhino Valley', 34, 'Stomp the Dino-Rhinos'),
  smw('volcano', 'Rocky Slopes', 36, 'Mind the flames'),
  rtype('launch', 'Launch', 'Shoot everything'),
  rtype('asteroids', 'Asteroid Belt', 'Thread the rocks and keep firing', [rtypeAsteroids]),
  rtype('mines', 'Mine Field', 'Weave through and keep firing', [rtypeMines]),
  empire('hoth', 'Plains of Hoth', 'Saber anything with teeth'),
  empire('slopes', 'Frozen Slopes', 'Climb and slash', [empireSlopes]),
  empire('ridge', 'Icy Ridge', 'Watch for rolling boulders', [empireRidge]),
  {
    id: 'ninjaboy-brawl', rom: '4a89c391b8eedf50ba3a03500044ab46f0fd7f8f', group: 'Super Ninja Boy', title: 'Forest Brawl',
    goal: 'Punch with Y. Clear the gang, then do it again.',
    setup: [
      `600 6:start 200 6:start 200 ${tap(31, 'a', 94)} 101`,
      '200:down 150:right 150:left 150:right 250:left',
      `${tap(6, 'a', 60)} 60`,
    ],
    score: { addr: '103d', size: 1, scale: 200 }, // knockouts
    damage: { addrs: ['1347', '1351', '135b', '1365', '136f'], scale: 20 }, // enemy HP, 10 each
    dead: { addr: '1333', size: 1, in: [0] }, // HP
    win: { addr: '104f', size: 1, in: [1] },
    winBonus: 500,
  },
];
