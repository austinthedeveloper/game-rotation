// We're Back!
import { byte, tap } from '../helpers.ts';
import type { Level } from '../../shared/level.ts';

const wereBack = (id: string, title: string, steps: number, goal = 'Knock out the baddies and grab the pickups'): Level => ({
  id: `wereback-${id}`, rom: '5dfed05ffbdf6565cbfc56becc0a2d432f1a027a', block: ['start', 'select'], group: "We're Back!", title, goal,
  setup: [
    `${tap(6, 'start', 144)} 60 6:left 14 6:right 14 6:left 14 6:right 14 6:select 14 6:a 200`,
    `${tap(steps, 'down', 10)} 20 6:start 500`,
  ],
  score: { addr: 'd6f4', size: 2, format: 'bcd', order: 'le', scale: 100 },
  lives: byte('d6ef'),
});

export default [
  wereBack('manhattan', 'Manhattan', 1),
  wereBack('subway', 'Subway', 3),
  wereBack('parade', 'Thanksgiving Parade', 7),
  wereBack('balloons', 'Balloon Blow-Out', 9),
  wereBack('park', 'Central Park', 11),
  wereBack('zoo', 'Zoo', 13),
  wereBack('circus', 'Outside the Circus', 16),
] satisfies Level[];
