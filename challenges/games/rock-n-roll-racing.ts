// Rock n' Roll Racing, split screen. The game counts the stretches of track each car has passed.
import { both, byte, zero } from '../helpers.ts';
import type { Level, Seat } from '../../shared/level.ts';

const car = (pad: number, name: string, passed: string, laps: string): Seat => ({ pad, name, score: { ...byte(passed), scale: 25 }, maxGain: 100, win: zero(laps) });

export default [
  {
    id: 'rocknroll-chem', rom: '66d864dd07f8eae86cf4e1f60f176b405a2ddbe9', group: 'Rock n\' Roll Racing', title: 'Chem VI',
    goal: 'Hold B to drive. Y shoots, L and R use mines and jumps. Four laps', block: ['start', 'select'],
    pads: 2, pairs: true, solo: true, winBonus: 1000, winText: 'Finished!',
    setup: [
      '300 5*(114 6:start) 200 6:down 30 6:down 30 6:b 120 6:down 40 6:b 120 6:b 120',
      both('5*(6:b 120) 6:start 120 6:start 400 6:b 300 6:b 500'),
    ],
    seats: [car(1, 'Red', '0c41', '0ef1'), car(2, 'Blue', '0c42', '0ef2')],
    bot: { move: 'left right none none none none', press: 'none none y', always: 'b' },
  },
] satisfies Level[];
