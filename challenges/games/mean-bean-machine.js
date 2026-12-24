// Dr. Robotnik's Mean Bean Machine
import { byte } from '../helpers.js';

const rom = 'aa6b60103fa92bc95fcc824bf1675e411627c8d3';
const beans = {
  system: 'genesis', rom, block: ['start'], winText: 'Buried in beans!', winBonus: 2000, maxGain: 50000,
  bot: { move: 'left right down down none', press: 'b none' },
};
const points = (addr) => ({ addr, size: 4, order: 'be' });
const won = (addr) => ({ ...byte(addr), in: [1] });

const rival = (id, title, n) => ({
  ...beans, id: `meanbean-${id}`, group: 'Mean Bean Machine', title, goal: 'Match four beans to bury your rival',
  setup: ['500 6:start 200 6:start 530 6:start 200 6:start 200', { input: '6:start 500 6:start 40 6:start 40 6:start 130', hold: { '0113': n } }],
  score: points('e00a'), win: { ...byte('e000'), in: [255] }, dead: { ...byte('e040'), in: [255] },
});
export default [
  rival('arms', 'Arms', 3),
  rival('frankly', 'Frankly', 1),
  rival('coconuts', 'Coconuts', 7),
  rival('ffuzzy', 'Sir Ffuzzy-Logik', 10),
  rival('scratch', 'Scratch', 11),
  {
    ...beans, id: 'meanbean-versus', group: 'Mean Bean Machine: Versus', title: 'Head to Head', goal: 'Match four beans to bury the other player',
    pads: 2, pairs: true,
    setup: ['500 6:start 200 6:start 530 6:start 200 6:down 40 6:start 200 6:start 200', { input: '6:start 260', pads: [2] }],
    seats: [
      { pad: 1, name: 'Red', score: points('e00a'), win: won('0128') },
      { pad: 2, name: 'Blue', score: points('e04a'), win: won('0129') },
    ],
  },
];
