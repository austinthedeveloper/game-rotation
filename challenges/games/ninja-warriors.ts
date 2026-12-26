// The Ninja Warriors. One byte picks the stage and part. One life.
import { zero } from '../helpers.ts';
import type { Level } from '../../shared/level.ts';

const ninja = (id: string, title: string, part: number, goal: string): Level => ({
  id: `ninjawarriors-${id}`, rom: '18b946459af12a8d35914a5bfb62ac4cf21f9266', block: ['start', 'select'], group: 'The Ninja Warriors', title, goal,
  setup: ['300 3*(144 6:start) 100', { input: '44 6:start 144 6:start 300', hold: { '0802': part } }, '100'],
  score: { addr: '01a0', size: 7, format: 'digits', order: 'le', stride: 2, scale: 10 }, dead: zero('0002'),
});

export default [
  ninja('city', 'City Gates', 2, 'Beat up everyone who walks on'),
  ninja('docks', 'Docks', 4, 'Beat up everyone who walks on'),
  ninja('subway', 'Underground', 8, 'Beat up everyone who walks on'),
  ninja('tower', 'Tower Lobby', 10, 'Beat up everyone who walks on'),
  ninja('rooftop', 'City at Night', 16, 'Beat up everyone who walks on'),
  ninja('mansion', 'Mansion', 20, 'Beat up everyone who walks on'),
  ninja('snow', 'Snowy Woods', 24, 'Beat up everyone who walks on'),
  ninja('lift', 'Cargo Lift', 26, 'Fight off everyone who drops onto the lift'),
  ninja('base', 'Control Room', 31, 'Beat up everyone who walks on'),
] satisfies Level[];
