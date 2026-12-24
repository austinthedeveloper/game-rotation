// Zombies Ate My Neighbors. One byte picks the level. A victim rescued also scores.
import { byte, zero } from '../helpers.ts';
import type { Level, ValueSpec } from '../../shared/level.ts';

const zombies = { rom: '1be79496d7a38b293d6a5d9fba0e16f3cb37d5ff', block: ['start', 'select'], goal: 'Save the neighbours and squirt the monsters. Y shoots, B changes weapon' } satisfies Partial<Level>;
const points = (addr: string): ValueSpec => ({ addr, size: 2, format: 'bcd', order: 'le' });

const solo = (id: string, title: string, level: number): Level => ({
  ...zombies, id: `zombies-${id}`, group: 'Zombies Ate My Neighbors', title,
  setup: ['300 9*(114 6:start) 100', { input: '14 6:start 300', hold: { '1e7c': level } }, '400'],
  score: points('1e72'), lives: byte('1d4c'),
});
const team = (id: string, title: string, level: number): Level => ({
  ...zombies, id: `zombies-${id}-team`, group: 'Zombies Ate My Neighbors: Team', title, pads: 2, pairs: true,
  setup: ['300 7*(114 6:start) 114 6:start 60', { input: '6:start 300', pads: [1, 2], hold: { '1e7c': level } }, '400'],
  seats: [
    { pad: 1, name: 'Zeke', score: points('1e72'), dead: zero('1d4c') },
    { pad: 2, name: 'Julie', score: points('1e76'), dead: zero('1d4e') },
  ],
});
const LEVELS: [id: string, title: string, level: number][] = [
  ['panic', 'Zombie Panic', 1], ['aisle', 'Terror in Aisle Five', 3], ['hedgemaze', 'Chainsaw Hedgemaze Mayhem', 4], ['pyramid', 'Pyramid of Fear', 6],
  ['toddler', 'Titanic Toddler', 8], ['mall', 'Chopping Mall', 13], ['ants', 'Ants', 16],
];

export default [...LEVELS.map((l) => solo(...l)), ...LEVELS.map((l) => team(...l))] satisfies Level[];
