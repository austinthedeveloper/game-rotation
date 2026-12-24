// Tiny Toon Adventures: Buster Busts Loose
import { byte, tap } from '../helpers.ts';
import type { Level } from '../../shared/level.ts';

const buster = (id: string, title: string, stage: number, area: number): Level => ({
  id: `buster-${id}`, rom: '04bf92b242ba965c453b6eb13d522afb7db7996b', block: ['start', 'select'], group: 'Buster Busts Loose', title,
  goal: 'Stars pay 100, new ground pays 10. L or R dashes',
  setup: [
    `${tap(5, 'start', 144)} 200 6:start 60`,
    { input: '800', hold: { 68: stage, 94: area } },
    area ? '60 6:start 400' : `60 6:start 200 6:start 200 ${tap(2, 'b', 60)} 60 6:b 400`, // Start skips the chat; one too many pauses
  ],
  score: { addr: '006a', size: 1, scale: 100 },
  explore: { x: { addr: '1902', size: 2, order: 'le' }, cell: 32, points: 10 },
  lives: byte('008e'),
});

export default [
  buster('school', 'Acme Looniversity', 0, 0),
  buster('west', 'Western Town', 1, 0),
  buster('saloon', 'Saloon', 1, 1),
  buster('mansion', 'Spook Mansion', 2, 0),
  buster('space', 'Space Opera', 5, 0),
] satisfies Level[];
