// Gunstar Heroes. The first four stages can be picked from the menu.
import { bcd, both, genesis, word } from '../helpers.ts';
import type { Level } from '../../shared/types.ts';

const rom = '7721e302555f16e3242ad4a47ed87a1de1882122';
// Jump on B and shoot on Y. A changes weapon.
const gunstar = { ...genesis(rom), goal: 'Shoot everything that moves' } satisfies Partial<Level>;
const out = (addr: string) => ({ ...word(addr), in: [0] });
const pick = (stage: number) => `${'6:right 40 '.repeat(stage)}200 6:a 250 6:a ${stage === 3 ? 350 : 700}`;

const solo = (id: string, title: string, stage: number): Level => ({
  ...gunstar, id: `gunstar-${id}`, group: 'Gunstar Heroes', title,
  setup: ['500 6:start 250 6:start 60 6:start 250 2*(6:a 200)', pick(stage)],
  score: bcd('a465'), dead: out('a424'),
});
const team = (id: string, title: string, stage: number): Level => ({
  ...gunstar, id: `gunstar-${id}-team`, group: 'Gunstar Heroes: Team', title, pads: 2, pairs: true,
  setup: ['500 6:start 250 6:start 60 6:down 40 6:start 250', both('2*(6:a 200)'), pick(stage)],
  seats: [
    { pad: 1, name: 'Red', score: bcd('a465'), dead: out('a424') },
    { pad: 2, name: 'Blue', score: bcd('a665'), dead: out('a624') },
  ],
});
const STAGES: [id: string, title: string, stage: number][] = [['forest', 'The Ancient Ruins', 0], ['mine', 'The Mine', 1], ['airship', 'The Flying Battleship', 2], ['fortress', 'The Strange Fortress', 3]];

export default [...STAGES.map((s) => solo(...s)), ...STAGES.map((s) => team(...s))] satisfies Level[];
