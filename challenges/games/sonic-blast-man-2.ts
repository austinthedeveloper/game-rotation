// Sonic Blast Man II. One byte picks the area.
import { byte } from '../helpers.ts';
import type { Level, ValueSpec } from '../../shared/level.ts';

const game = { rom: '35f07d2fa80ce6f7d11c0cf2e41c768b3e94caf7', block: ['start', 'select'] } satisfies Partial<Level>;
const score = (addr: string): ValueSpec => ({ addr, size: 3, format: 'bcd', order: 'le' });

const solo = (id: string, title: string, area: number, goal: string): Level => ({
  ...game, id: `blastman-${id}`, group: 'Sonic Blast Man II', title, goal,
  setup: ['300 6*(144 6:start) 100', { input: '6:b 300', hold: { '004e': area } }, '300'],
  score: score('0db1'), lives: byte('0d83'), // continues
});
const team = (id: string, title: string, area: number, goal: string): Level => ({
  ...game, id: `blastman-${id}-team`, group: 'Sonic Blast Man II: Team', title, goal, pads: 2, pairs: true,
  setup: ['300 4*(144 6:start) 180 6:down 40 6:start 200 6:b 200', { input: '6:b 300', pads: [2], hold: { '004e': area } }, '300'],
  seats: [{ pad: 1, name: 'Sonic Blast Man', score: score('0db1') }, { pad: 2, name: 'Sonia', score: score('0db5') }],
});

export default [
  solo('street', 'City Street', 0, 'Beat up everyone who walks on'),
  solo('mall', 'Shutters', 1, 'Beat up everyone who walks on'),
  solo('waterfront', 'Waterfront at Night', 4, 'Beat up everyone who walks on'),
  solo('harbor', 'Harbor', 6, 'Beat up everyone who walks on'),
  solo('jungle', 'Jungle', 7, 'Beat up everyone who walks on'),
  solo('cave', 'Cave', 8, 'Beat up everyone who walks on'),
  solo('base', 'Enemy Base', 10, 'Beat up everyone who walks on'),
  team('street', 'City Street', 0, 'Beat up everyone who walks on'),
  team('waterfront', 'Waterfront at Night', 4, 'Beat up everyone who walks on'),
  team('harbor', 'Harbor', 6, 'Beat up everyone who walks on'),
  team('jungle', 'Jungle', 7, 'Beat up everyone who walks on'),
] satisfies Level[];
