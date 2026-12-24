// Wild Guns. One byte picks the stage. Holding the shot plants your feet and moves only the aim.
import { byte, zero } from '../helpers.ts';
import type { Level, ValueSpec } from '../../shared/level.ts';

const guns = { rom: '1ecf28d5f3d2e84e3cc58ed621cb0fc0dd9d70d0', block: ['start', 'select'], goal: 'Hold Y to aim and shoot. B jumps and rolls, A throws a bomb' } satisfies Partial<Level>;
const points = (addr: string): ValueSpec => ({ addr, size: 3, order: 'le', scale: 10 });

const solo = (id: string, title: string, stage: number): Level => ({
  ...guns, id: `wildguns-${id}`, group: 'Wild Guns', title,
  setup: ['300 10*(114 6:start) 60', { input: '54 6:start 114 6:start 114', hold: { '0200': stage } }, '110'],
  score: points('1fd0'), lives: byte('1fb2'),
});
const team = (id: string, title: string, stage: number): Level => ({
  ...guns, id: `wildguns-${id}-team`, group: 'Wild Guns: Team', title, pads: 2, pairs: true,
  setup: ['300 6*(114 6:start) 60 6:down 40 6:start 200', { input: '6:start 300 6:start 540', pads: [1, 2], hold: { '0200': stage } }],
  seats: [
    { pad: 1, name: 'Clint', score: points('1fd0'), dead: zero('1fb2') },
    { pad: 2, name: 'Annie', score: points('1fd4'), dead: zero('1fb6') },
  ],
});
const STAGES: [id: string, title: string, stage: number][] = [
  ['carson', 'Carson City', 0], ['saloon', 'The Saloon', 1], ['desert', 'The Desert', 4], ['canyon', 'The Canyon', 5], ['depot', 'The Depot', 8], ['armory', 'The Armory', 9], ['mine', 'The Gold Mine', 12],
];

export default [...STAGES.map((s) => solo(...s)), ...STAGES.map((s) => team(...s))] satisfies Level[];
