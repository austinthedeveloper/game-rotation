// Gradius III
import { bcdLe, byte, tap } from '../helpers.ts';
import { gradiusDesert } from '../recordings.ts';
import type { Level } from '../../shared/level.ts';

const gradius = (id: string, title: string, goal: string, extra: string[] = []): Level => ({
  id: `gradius-${id}`, rom: '7e62203a4198e9404eb7b076802c09786e5a63f4', block: ['start'], group: 'Gradius III', title, goal,
  setup: [`${tap(6, 'start', 144)} 60 ${tap(4, 'a', 114)} 200`, ...extra],
  score: bcdLe('1f44', 3),
  lives: byte('007c'),
});

export default [
  gradius('launch', 'Launch', 'B shoots, A uses the lit power-up'),
  gradius('desert', 'Sand Dunes', 'B shoots, A uses the lit power-up. Watch for sand dragons', [gradiusDesert]),
] satisfies Level[];
