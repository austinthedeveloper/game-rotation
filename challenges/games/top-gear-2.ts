// Top Gear 2. New stretches of road pay. The top half of the screen is player 1 and the bottom player 2, or a computer driver.
import { both, wordLe } from '../helpers.ts';
import type { Level, Seat } from '../../shared/level.ts';

const car = (pad: number, name: string, addr: string): Seat => ({ pad, name, explore: { x: wordLe(addr), cell: 4, points: 25, memory: 40 } });

const race = (id: string, title: string, country: number): Level => ({
  id: `topgear2-${id}`, rom: '8ac5dab79b319deb525de73f9a51877df7a7ed9f', group: 'Top Gear 2', title,
  goal: 'Hold B to drive, steer with left and right', block: ['start', 'select'], buttons: { b: 'x', x: 'b' }, pads: 2, pairs: true, solo: true,
  setup: ['300 150 6:start 200 6:down 84', both('6:start 174 6:start 174 6:start 174', { '1ce1': country }), both('6:start 174 6:start 900')],
  seats: [car(1, 'Top', '035e'), car(2, 'Bottom', '0360')],
  bot: { move: 'none none left none right', press: 'none', always: 'b' },
});

export default [
  race('auckland', 'Auckland, Australasia', 0), race('loch-ness', 'Loch Ness, Britain', 1), race('banff', 'Banff, Canada', 2), race('abu-simbel', 'Abu Simbel, Egypt', 3),
  race('bavaria', 'Bavaria, Germany', 5), race('athens', 'Athens, Greece', 6), race('hiroshima', 'Hiroshima, Japan', 10), race('las-vegas', 'Las Vegas, United States', 15),
] satisfies Level[];
