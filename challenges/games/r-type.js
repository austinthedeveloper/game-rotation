// Super R-Type
import { tap } from '../helpers.js';
import { rtypeAsteroids, rtypeMines } from '../recordings.js';

const rtype = (id, title, goal, extra = []) => ({
  id: `rtype-${id}`, rom: '44b0a3b66756b04ebc5753f78613feadb85d6b74', group: 'Super R-Type', title, goal,
  setup: [`${tap(5, 'start', 110)} 150`, ...extra],
  score: { addr: '16e5', size: 4, format: 'bcd', order: 'be' },
  lives: { addr: '16e1', size: 1 },
});

export default [
  rtype('launch', 'Launch', 'Shoot everything'),
  rtype('asteroids', 'Asteroid Belt', 'Thread the rocks and keep firing', [rtypeAsteroids]),
  rtype('mines', 'Mine Field', 'Weave through and keep firing', [rtypeMines]),
];
