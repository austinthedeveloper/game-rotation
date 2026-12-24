// World of Illusion. There's no score, so new ground pays.
import { byte, genesis, word, zero } from '../helpers.ts';
import type { Level } from '../../shared/types.ts';

const illusion = {
  ...genesis('adb0a2edebb6f978c3217075a2f29003a8b025c6'),
  goal: 'New ground pays. B jumps, Y swings the magic cape',
} satisfies Partial<Level>;
const ground = (x: string) => ({ x: word(x), area: byte('ffdd'), cell: 32, points: 20 });
const scene = (n: number, frames = 900) => ({ input: `6:start ${frames}`, hold: { ffdb: n } });

const solo = (id: string, title: string, n: number): Level => ({
  ...illusion, id: `worldillusion-${id}`, group: 'World of Illusion', title,
  setup: ['900 6:start 200 6:start 200 6:start 200', scene(n)], explore: ground('a010'), lives: byte('fd53'),
});
const team = (id: string, title: string, n: number): Level => ({
  ...illusion, id: `worldillusion-${id}-team`, group: 'World of Illusion: Team', title, pads: 2, pairs: true,
  setup: ['900 6:start 200 6:start 200 6:start 200 6:a 150 6:right 60 6:a 100 6:a 200', scene(n)],
  seats: [{ pad: 1, name: 'Mickey', explore: ground('a010') }, { pad: 2, name: 'Donald', explore: ground('a090') }],
  dead: zero('fd53'),
});

export default [
  solo('forest', 'The Forest', 1),
  solo('sky', 'Above the Clouds', 2),
  solo('sea', 'Under the Sea', 3),
  solo('library', 'The Library', 4),
  solo('garden', 'The Garden of Cards', 5),
  team('forest', 'The Forest', 1),
  team('sky', 'Above the Clouds', 2),
  team('sea', 'Under the Sea', 3),
  team('library', 'The Library', 4),
  team('garden', 'The Garden of Cards', 5),
] satisfies Level[];
