// Magic Sword. The game lets you pick where in the tower to start.
import { byte, tap } from '../helpers.ts';
import type { Level } from '../../shared/level.ts';

/** `up` presses up the tower from the bottom. */
const sword = (id: string, title: string, up: number, goal: string): Level => ({
  id: `magicsword-${id}`, rom: '0d64ef4149b71d13d287122f58eca9c580fa7d0f', block: ['start', 'select'], group: 'Magic Sword', title, goal,
  setup: [`300 3*(144 6:start) 200 ${up ? `${tap(up, 'up', 34)} 40 ` : ''}6:start 360`],
  score: { addr: '0441', size: 7, format: 'digits', order: 'le' }, dead: { ...byte('06ad'), in: [1] }, // the Continue screen
});

export default [
  sword('village', 'Village', 0, 'Fight your way into the tower'),
  sword('floor-5', 'Floor 5', 1, 'Fight your way up the tower with a friend at your side'),
  sword('floor-9', 'Floor 9', 2, 'Fight your way up the tower with a friend at your side'),
  sword('floor-13', 'Floor 13', 3, 'Fight your way up the tower with a friend at your side'),
  sword('floor-22', 'Floor 22', 4, 'Fight your way up the tower with a friend at your side'),
  sword('floor-26', 'Floor 26', 5, 'Fight your way up the tower with a friend at your side'),
  sword('floor-30', 'Floor 30', 6, 'Fight your way up the tower with a friend at your side'),
  sword('floor-33', 'Floor 33', 7, 'Fight your way up the tower with a friend at your side'),
] satisfies Level[];
