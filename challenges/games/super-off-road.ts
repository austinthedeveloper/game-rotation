// Super Off Road. New stretches of track pay, again on every lap.
import { both, byte } from '../helpers.ts';
import type { Level, Seat } from '../../shared/level.ts';

const truck = (pad: number, name: string, x: string, y: string, lap: string): Seat => ({ pad, name, explore: { x: byte(x), y: byte(y), area: byte(lap), cell: 24, points: 25 } });

export default [
  {
    id: 'offroad-fandango', rom: '1784c53c1b60047337109a5a9bf6a638d77b4219', group: 'Super Off Road', title: 'Fandango',
    goal: 'Hold B to drive, steer with left and right. Y uses nitro', block: ['start', 'select'], pads: 2, pairs: true, solo: true,
    // both enter a name, then skip the shop
    setup: ['300 114 6:start 120 6:start 60 6:start 30', both('6:select 30'), both('3*(6:b 20) 20 6*(6:down 14) 6:b 200 6:down 20 6:down 20 6:right 20 6:b 420')],
    seats: [truck(1, 'Red', '0340', '0341', '04e5'), truck(2, 'Blue', '0344', '0345', '04e6')],
    bot: { move: 'left left none none right', press: 'none', always: 'b' },
  },
] satisfies Level[];
