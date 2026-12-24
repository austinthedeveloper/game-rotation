// Dashin' Desperadoes: two rivals on a split screen, racing to the same girl.
import { bcd, both, genesis } from '../helpers.ts';
import type { Level } from '../../shared/level.ts';

const rom = '4b04d7f6fc731275d9fcf3b7566674d4987c2154';
// Jump on B, bombs and tricks on Y, dash on A
const dash = { ...genesis(rom, { b: 'b', y: 'a', a: 'y' }), goal: 'Get to the girl first, and trip up your rival' } satisfies Partial<Level>;

const versus = (id: string, title: string, world: number): Level => ({
  ...dash, id: `dashin-${id}`, group: "Dashin' Desperadoes", title, pads: 2, pairs: true,
  setup: ['500 6:start 200 100 6:start 40 6:down 60 6:start 330 6:a 200', both('6:a 850', { d507: world, d509: world - 1 })],
  seats: [{ pad: 1, name: 'Rick', score: bcd('fe17') }, { pad: 2, name: 'Jake', score: bcd('fe1b') }],
});
export default [versus('city', 'World 1', 1), versus('desert', 'World 2', 2), versus('jungle', 'World 4', 4), versus('ruins', 'World 6', 6)] satisfies Level[];
