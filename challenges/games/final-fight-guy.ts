// Final Fight Guy
import { byte, tap } from '../helpers.ts';
import type { Level } from '../../shared/types.ts';

/**
 * `stage` and `area` are the game's own numbers. Stages 6 and 7 are the bonus rounds. Some areas (subway train and
 * tracks) freeze unless you walk in from the one before, so try a new one before adding it.
 */
const finalFight = (id: string, title: string, stage: number, area: number, goal: string, { haggar = false, winBonus = 5000 } = {}): Level => ({
  id: `finalfight-${id}`, rom: '67646b258d892d7ecbc660a01d4d19d525971801', block: ['start'], group: 'Final Fight Guy', title, goal,
  setup: [
    `${tap(5, 'start', 144)} 60`,
    { input: '6:start 144 6:start 144 6:start 380', hold: { '8b': stage, '8c': area, '8f': haggar ? 1 : 0 } },
  ],
  score: { addr: '0c92', size: 6, format: 'digits', order: 'be' },
  lives: byte('2456'),
  win: { addr: '008b', size: 1, not: [stage] },
  winBonus,
});

export default [
  finalFight('slums', 'Slums', 0, 0, 'Beat up everyone who walks on'),
  finalFight('hideout', 'Slums Hideout', 0, 1, 'Fight your way through the warehouse'),
  finalFight('subway', 'Subway Station', 1, 0, 'Play as Haggar on the platform', { haggar: true }),
  finalFight('west-side', 'West Side', 2, 0, 'Clear the street at night'),
  finalFight('bay-area', 'Bay Area', 4, 0, 'Brawl along the waterfront'),
  finalFight('uptown', 'Up Town', 5, 0, 'Fight through the final stage'),
  finalFight('car', 'Bonus: Wreck the Car', 6, 0, 'Smash the car to pieces', { haggar: true, winBonus: 0 }),
  finalFight('glass', 'Bonus: Smash Room', 7, 0, 'Smash everything hanging in your way', { winBonus: 0 }),
] satisfies Level[];
