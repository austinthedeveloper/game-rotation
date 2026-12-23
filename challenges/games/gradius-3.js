// Gradius III
import { tap } from '../helpers.js';
import { gradiusDesert } from '../recordings.js';

const gradius = (id, title, goal, extra = []) => ({
  id: `gradius-${id}`, rom: '7e62203a4198e9404eb7b076802c09786e5a63f4', block: ['start'], group: 'Gradius III', title, goal,
  setup: [`${tap(6, 'start', 144)} 60 ${tap(4, 'a', 114)} 200`, ...extra],
  score: { addr: '1f44', size: 3, format: 'bcd', order: 'le' },
  lives: { addr: '007c', size: 1 },
});

export default [
  gradius('launch', 'Launch', 'B shoots, A uses the lit power-up'),
  gradius('desert', 'Sand Dunes', 'B shoots, A uses the lit power-up. Watch for sand dragons', [gradiusDesert]),
];
