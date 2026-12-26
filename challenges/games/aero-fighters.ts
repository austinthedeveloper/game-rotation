// Aero Fighters
import { byte, wordLe } from '../helpers.ts';
import type { Level } from '../../shared/level.ts';

export default [
  {
    id: 'aerofighters-coast', rom: 'aeedb733c7bcd5fb933eb998d9fb3c960335bb4f', group: 'Aero Fighters', title: 'Rocky Coast', goal: 'Shoot everything that flies at you',
    block: ['start', 'select'], setup: ['300 6*(144 6:start) 100 44 6:start 150'],
    score: wordLe('1b7a4', 100), lives: byte('1b78c'), bot: { move: 'left right up down none', press: 'y b' },
  },
] satisfies Level[];
