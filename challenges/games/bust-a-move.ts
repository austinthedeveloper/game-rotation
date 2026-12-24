// Bust-A-Move
import { byte } from '../helpers.ts';
import type { Level } from '../../shared/level.ts';

const bubbles = { rom: '43b8da73ee83c82b3a70092503f26c73e2333eee', block: ['start', 'select'], bot: { move: 'left right none', press: 'b none' } } satisfies Partial<Level>;
const won = (addr: string) => ({ win: { ...byte(addr), in: [1] } }); // rounds won so far
const versus = '500 6:start 300 6:start 160 10:down 60 6:start 200';

export default [
  {
    ...bubbles, id: 'bustamove-1', group: 'Bust-A-Move', title: 'Round 1', goal: 'Match three bubbles to pop them, and clear the screen',
    setup: ['300 2*(114 6:start) 100 14 6:start 200 6:start 114 6:start 300'],
    score: { addr: '0954', size: 3, format: 'bcd', order: 'le' }, lives: byte('0b04'),
  },
  {
    ...bubbles, id: 'bustamove-computer', group: 'Bust-A-Move', title: 'Against Bubble Buster', goal: 'Pop bubbles to bury the computer. Last one standing wins',
    setup: [`${versus} 6:start 114 6:start 500`], ...won('095c'), winBonus: 1000, winText: 'Winner!', dead: { ...byte('095e'), in: [1] },
  },
  {
    ...bubbles, id: 'bustamove-versus', group: 'Bust-A-Move: Versus', title: 'Last One Standing', goal: 'Pop bubbles to bury your rival. Last one standing wins',
    pads: 2, pairs: true, winBonus: 1000, winText: 'Winner!',
    setup: [`${versus} 10:down 60 6:start 200`, { input: '6:start 200 6:start 300', pads: [1, 2] }],
    seats: [{ pad: 1, name: 'Bub', ...won('095c') }, { pad: 2, name: 'Bob', ...won('095e') }],
  },
] satisfies Level[];
