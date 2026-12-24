// Sunset Riders. Later stages are reached by telling the game the one before is over.
import { bcd, both, byte, genesis, zero } from '../helpers.ts';
import type { Level, Seat, SetupStep } from '../../shared/level.ts';

const rom = '4ac56c5e8b76db460add4d958fd77899f391a566';
const sunset = genesis(rom);
const GOAL = 'Shoot the outlaws and grab the loot';
const WAITS = [1000, 900];
const skip = (stage: number): SetupStep[] => WAITS.slice(0, stage).flatMap((wait) => [{ input: '30', hold: { b01f: 1 } }, `${wait}`]);

const solo = (id: string, title: string, stage: number): Level => ({
  ...sunset, id: `sunset-${id}`, group: 'Sunset Riders', title, goal: GOAL,
  setup: ['500 6:start 200 6:start 200 6:a 400', ...skip(stage)],
  score: bcd('fb06'), lives: byte('b099'),
});
const team = (id: string, title: string, stage: number): Level => ({
  ...sunset, id: `sunset-${id}-team`, group: 'Sunset Riders: Team', title, goal: GOAL, pads: 2, pairs: true,
  setup: ['500 6:start 200 6:down 30 6:start 200 6:a 100', { input: '6:right 30 6:a 300', pads: [2] }, ...skip(stage)],
  seats: [
    { pad: 1, name: 'Steve', score: bcd('fb06'), lives: byte('b099') },
    { pad: 2, name: 'Billy', score: bcd('fb0c'), lives: byte('b09b') },
  ],
});
const gunman = (pad: number, name: string, foe: string): Seat => ({ pad, name, damage: { addrs: [foe], scale: 50 }, win: zero(foe) });

export default [
  solo('town', 'The Outskirts', 0), solo('train', 'The Train', 1), solo('cliffs', 'The Cliffs', 2),
  team('town', 'The Outskirts', 0), team('train', 'The Train', 1), team('cliffs', 'The Cliffs', 2),
  {
    ...sunset, id: 'sunset-versus', group: 'Sunset Riders: Versus', title: 'Saloon Shootout', goal: 'Shoot the other gunman first',
    pads: 2, pairs: true, winBonus: 1000, winText: 'Quickest draw!',
    setup: ['500 6:start 200 6:down 30 6:down 30 6:start 200', both('6:a 330')],
    seats: [gunman(1, 'Blue', 'b09b'), gunman(2, 'Pink', 'b099')],
  },
] satisfies Level[];
