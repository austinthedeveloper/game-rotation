// Knights of the Round. One byte picks the stage.
import { both, byte } from '../helpers.ts';
import type { Level, ValueSpec } from '../../shared/level.ts';

const game = { rom: 'dd0b603b51e9b8d78af67696e0e0ea8f0ab9ccf8', block: ['start', 'select'] } satisfies Partial<Level>;
const score = (addr: string): ValueSpec => ({ addr, size: 4, format: 'bcd', order: 'le' });

const solo = (id: string, title: string, stage: number, goal: string): Level => ({
  ...game, id: `knights-${id}`, group: 'Knights of the Round', title, goal,
  setup: ['300 8*(144 6:start) 100', { input: '44 6:start 144 6:start 350', hold: { '0208': stage } }, '250'],
  score: score('4145'), lives: byte('06ee'), // continues: you start on your last life
});
const team = (id: string, title: string, stage: number, goal: string): Level => ({
  ...game, id: `knights-${id}-team`, group: 'Knights of the Round: Team', title, goal, pads: 2, pairs: true,
  setup: [
    '300 5*(144 6:start) 100 6:down 40 6:start 144', { input: '6:right 30', pads: [2] },
    both('6:start 144 6:start 144 6:start 350', { '0208': stage }), '250',
  ],
  seats: [{ pad: 1, name: 'Arthur', score: score('4145') }, { pad: 2, name: 'Lancelot', score: score('4345') }],
});

export default [
  solo('village', 'Village on Fire', 0, 'Cut down everyone who walks on'),
  solo('desperate', 'A Desperate Fight', 1, 'Cut down everyone who walks on'),
  solo('fort', 'Battle at the Castle Fort', 2, 'Cut down everyone who walks on'),
  solo('tournament', 'The Knight\'s Tournaments', 3, 'Cut down everyone who walks on'),
  solo('expedition', 'The Expedition', 4, 'Cut down everyone who walks on'),
  solo('strange', 'Knights in a Strange Land', 5, 'Cut down everyone who walks on'),
  solo('castle', 'Decisive Battle at the King\'s Castle', 6, 'Cut down everyone who walks on'),
  team('village', 'Village on Fire', 0, 'Cut down everyone who walks on'),
  team('desperate', 'A Desperate Fight', 1, 'Cut down everyone who walks on'),
  team('fort', 'Battle at the Castle Fort', 2, 'Cut down everyone who walks on'),
  team('tournament', 'The Knight\'s Tournaments', 3, 'Cut down everyone who walks on'),
  team('expedition', 'The Expedition', 4, 'Cut down everyone who walks on'),
  team('strange', 'Knights in a Strange Land', 5, 'Cut down everyone who walks on'),
] satisfies Level[];
