// F-Zero. New stretches of track pay, again on every lap. One byte picks the track.
import type { Level, ValueSpec } from '../../shared/level.ts';

const at = (addr: string): ValueSpec => ({ addr, size: 2, order: 'le' });
const track = (id: string, title: string, n: number): Level => ({
  id: `fzero-${id}`, rom: 'd3efd32b68f1fe37a82db9d9929b7ca7cc1a3af4', group: 'F-Zero', title,
  goal: 'Hold B to drive, L and R lean into corners. Hitting the edge drains your power', block: ['start', 'select'],
  setup: ['300 2*(114 6:start) 120 6:down 60 6:start 200 6:start 100', { input: '100 6:start 194 6:start 200', hold: { '0052': 0, '0053': n } }],
  explore: { x: at('0b70'), y: at('0b90'), area: { addr: '1065', size: 1 }, cell: 256, points: 25 }, // the area is the laps left
  dead: { addr: '0c3b', size: 1, in: [8] }, // out of power, or off the track
  bot: { move: 'left right none none none', press: 'none', always: 'b' },
});

export default [
  track('mute-city', 'Mute City', 0),
  track('big-blue', 'Big Blue', 1),
  track('sand-ocean', 'Sand Ocean', 2),
  track('death-wind', 'Death Wind', 3),
  track('silence', 'Silence', 4),
  track('white-land', 'White Land', 8),
] satisfies Level[];
