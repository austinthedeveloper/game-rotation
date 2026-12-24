// Super Ninja Boy
import { tap, zero } from '../helpers.ts';
import type { Level } from '../../shared/level.ts';

export default [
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
    dead: zero('1333'), // HP
    win: { addr: '104f', size: 1, in: [1] },
    winBonus: 500,
  },
] satisfies Level[];
