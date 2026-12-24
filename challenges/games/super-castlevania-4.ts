// Super Castlevania IV. One byte picks the block.
import { byte } from '../helpers.ts';
import type { Level } from '../../shared/level.ts';

const castle = (id: string, title: string, block: number): Level => ({
  id: `castlevania4-${id}`, rom: '684c1dfaff8e5999422c24d48054d96bb12da2f4', group: 'Super Castlevania IV', title,
  goal: 'Whip monsters and candles. B jumps, Y whips', block: ['start', 'select'],
  setup: ['300 4*(114 6:start) 100', { input: '14 6:start 150', hold: { '0086': block } }, '250'],
  score: { addr: '1f40', size: 3, format: 'bcd', order: 'le', scale: 10 }, lives: byte('007c'),
});

export default [
  castle('1-1', 'Block 1-1: The Gates', 0),
  castle('2-1', 'Block 2-1: The Graveyard', 8),
  castle('3-1', 'Block 3-1: The Caves', 12),
  castle('3-2', 'Block 3-2: The Waterfall', 13),
  castle('4-3', 'Block 4-3: The Turning Tunnel', 22),
  castle('6-1', 'Block 6-1: The Ballroom Hall', 26),
  castle('7-1', 'Block 7-1: The Library', 35),
  castle('9-1', 'Block 9-1: The Treasury', 46),
] satisfies Level[];
