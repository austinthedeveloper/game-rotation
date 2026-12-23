// Paperboy 2
import { tap } from '../helpers.js';
import { paperboyFarSide } from '../recordings.js';

/** The game keeps two counters, for deliveries and for vandalism. Both are read off the text on screen. */
const paperboy = (id, title, goal, ride) => ({
  id: `paperboy-${id}`, rom: 'dc9e458d9463877802d4440141186bcafea0eba2', block: ['start'], group: 'Paperboy 2', title, goal,
  setup: [`${tap(3, 'start', 144)} 60 6:a 60 6:up 30 6:a 60 ${tap(3, 'a', 114)} 114`, ...ride],
  score: ['0ee2', '0eee'].map((addr) => ({ addr, size: 6, format: 'digits', zero: 1, stride: 2, align: 'left' })),
  lives: { addr: '0da0', size: 1 },
  maxGain: 100, // the counters roll up in tens; anything bigger is the display being redrawn
});

export default [
  paperboy('monday', 'Monday Route', 'Deliver papers with A. Breaking things pays too', ['116']),
  paperboy('far-side', 'Far Side of the Street', 'Deliver papers with A. Breaking things pays too', ['6:a 114 6:a', paperboyFarSide]),
];
