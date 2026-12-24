// Kirby Super Star
import { byte } from '../helpers.ts';
import type { Level } from '../../shared/level.ts';

const kirby = { rom: 'cca1e67fa230bf4f60154f5ea55d06568229dc5d', group: 'Kirby Super Star', block: ['start', 'select'] } satisfies Partial<Level>;

export default [
  {
    ...kirby, id: 'kirbystar-breeze', title: 'Spring Breeze', goal: 'Y swallows enemies, down copies their power, B jumps and flies',
    setup: ['300 10*(114 6:start) 700'], score: { addr: '00b5', size: 2, order: 'le', scale: 10 }, lives: byte('00b9'),
  },
  {
    ...kirby, id: 'kirbystar-gourmet', title: 'Gourmet Race', goal: 'Eat more than King Dedede on the way to the finish',
    setup: ['300 3*(114 6:start) 200 6:right 60 6:a 200 6:a 150 6:a 200 6:right 40 6:a 200 6:a 200 6:a 100 6:a 420'],
    score: { addr: '00bb', size: 1, scale: 100 }, maxGain: 1000, bot: { move: 'right right right none', press: 'b none none' },
  },
] satisfies Level[];
