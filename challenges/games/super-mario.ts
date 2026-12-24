// Super Mario All-Stars + World
import { byte } from '../helpers.ts';
import type { Finish, Level } from '../../shared/types.ts';

const allStars = 'd245e41a2b590f7d63666b0772cbddfb26f254a2';
const toGameSelect = '220 6:start 200 6:start 200';

const smb1 = (id: string, name: string, world: number, level: number, areaPointer: number, goal: string): Level => ({
  id: `smb1-${id}`, rom: allStars, block: ['start'], group: 'Super Mario Bros.', title: `World ${name}`, goal,
  setup: [
    `${toGameSelect} 6:start 120 6:start 150`,
    { input: '60 6:start 60', hold: { '075f': world, '0760': level, '075c': level, '0750': areaPointer } },
    '205',
  ],
  score: { addr: '07cf', size: 6, format: 'digits', order: 'be' },
  lives: byte('075a'),
});

const smw = (id: string, title: string, level: number, goal: string): Level => ({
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

/** The same level as a race to the flag or the goal tape. `to` is how far right that is. */
const race = (level: Level, to: number, finish: Omit<Finish, 'to'>): Level => {
  const { score, win, winBonus, ...rest } = level;
  return { ...rest, id: `${level.id}-race`, group: `${level.group}: Race`, goal: 'First to the end wins. Hold Y to run, B jumps', finish: { ...finish, to } };
};
const flag: Omit<Finish, 'to'> = { x: [{ addr: '0078', size: 1, scale: 256 }, byte('0219')], when: { addr: '000f', size: 1, in: [4, 5] } };
const tape: Omit<Finish, 'to'> = { x: { addr: '0094', size: 2, order: 'le' }, when: { addr: '1493', size: 1, not: [0] } };

const levels: Level[] = [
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
    lives: byte('075a'),
  },
  {
    id: 'smb3-1-1', rom: allStars, block: ['start'], group: 'Super Mario Bros. 3', title: 'World 1-1',
    goal: 'Get the leaf and rack up points',
    setup: [`${toGameSelect} 6:right 60 6:right 60 6:right 60 6:start 120 6:start 150 6:start 150 6:start 400 8:right 60 8:up 60 6:a 190`],
    score: { addr: '0715', size: 3, format: 'int', order: 'be', scale: 10 },
    lives: byte('0736'),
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
];

// Only levels that scripts/finish.ts has played to the end.
const raceTo = (finish: Omit<Finish, 'to'>, lengths: Record<string, number>) => Object.entries(lengths).map(([id, to]) => race(levels.find((l) => l.id === id)!, to, finish));

export default [
  ...levels,
  ...raceTo(flag, { 'smb1-1-1': 3161, 'smb1-2-1': 3193, 'smb1-3-1': 3193, 'smb1-4-1': 3593, 'smb1-5-1': 3177, 'smb1-6-2': 3449 }),
  ...raceTo(tape, { 'smw-sky': 4825 }),
] satisfies Level[];
