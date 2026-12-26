// Arkanoid: Doh It Again. A leftover menu picks the round. Holding 0150 turns it on.
import { byte, tap } from '../helpers.ts';
import type { Level } from '../../shared/level.ts';

const round = (n: number): Level => ({
  id: `arkanoid-${n}`, rom: '6b08e8fa5c17aa3b435bf611aae7db0abb0a878e', block: ['start', 'select'], group: 'Arkanoid', title: `Round ${n}`,
  goal: 'Bounce the ball off your paddle and break every brick',
  setup: ['300 5*(144 6:start)', { input: '44 6:start 144 6:start 1000', hold: { '0150': 0x50 } }, `6:start 400 ${n > 1 ? `${tap(n - 1, 'right', 30)} 30 ` : ''}6:start 260`],
  score: { addr: '1a31', size: 4, format: 'bcd', order: 'le' }, lives: byte('0168'),
  bot: { move: 'left right none', press: 'b' },
});

export default [1, 2, 3, 5, 8, 10].map(round) satisfies Level[];
