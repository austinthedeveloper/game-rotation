// Super R-Type
import { bcd, byte, tap } from '../helpers.ts';
import { rtypeAsteroids, rtypeMines } from '../recordings.ts';
import type { Level } from '../../shared/level.ts';

const rtype = (id: string, title: string, goal: string, extra: string[] = []): Level => ({
  id: `rtype-${id}`, rom: '44b0a3b66756b04ebc5753f78613feadb85d6b74', group: 'Super R-Type', title, goal,
  setup: [`${tap(5, 'start', 110)} 150`, ...extra],
  score: bcd('16e5'),
  lives: byte('16e1'),
});

export default [
  rtype('launch', 'Launch', 'Shoot everything'),
  rtype('asteroids', 'Asteroid Belt', 'Thread the rocks and keep firing', [rtypeAsteroids]),
  rtype('mines', 'Mine Field', 'Weave through and keep firing', [rtypeMines]),
] satisfies Level[];
