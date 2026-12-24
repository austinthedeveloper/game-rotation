// Built-in challenges: every file in games/ is loaded, so adding a game means adding a file there.
//
// Each file exports a list of levels. The Level type in shared/level.ts says what every field means, and shared/challenge.ts what
// happens with them. A race to the end of a level (`finish`) has an id ending in -race, and it's rated like the plain level.
// Ratings are in difficulty.ts, kinds of game in categories.ts, and how much to turn each game up or down is in volume.ts.
import fs from 'node:fs';
import { categoriesOf } from './categories.ts';
import { difficulty } from './difficulty.ts';
import { volume } from './volume.ts';
import type { Challenge, Level } from '../shared/level.ts';

const folder = new URL('./games/', import.meta.url);
const files = fs.readdirSync(folder).filter((f) => f.endsWith('.ts')).sort();
const games = await Promise.all(files.map((f) => import(new URL(f, folder).href) as Promise<{ default: Level[] }>));

const challenges: Challenge[] = games.flatMap((g) => g.default)
  .map((c) => ({ system: 'snes', ...c, categories: categoriesOf(c), difficulty: difficulty[c.id.replace(/-race$/, '')], volume: volume[c.rom] }));

export default challenges;
