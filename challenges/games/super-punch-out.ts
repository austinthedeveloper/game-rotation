// Super Punch-Out!! One byte picks the opponent. Start isn't blocked: the scores after a fight wait for it.
import type { Level } from '../../shared/level.ts';

const fight = (id: string, title: string, opponent: number): Level => ({
  id: `punchout-${id}`, rom: '3604c855790f37db567e9b425252625045f86697', group: 'Super Punch-Out!!', title,
  goal: 'Y and B punch, hold up to aim for the face, left and right dodge', block: ['select'],
  setup: [
    '300 4*(114 6:start) 100 6:a 30 6:up 30 6:a 60 6:start 100', { input: '6:a 100 6:start 200', hold: { '0600': opponent } }, '6:start 200 6:start 500',
  ],
  score: { addr: '0b33', size: 5, format: 'digits', order: 'le' },
  dead: { addr: '089d', size: 1, in: [3] }, // knocked down three times
  bot: { move: 'up none none left right', press: 'b y' },
});

export default [
  fight('gabby', 'Gabby Jay', 0),
  fight('bear', 'Bear Hugger', 1),
  fight('piston', 'Piston Hurricane', 2),
  fight('bull', 'Bald Bull', 3),
  fight('dragon', 'Dragon Chan', 5),
  fight('sandman', 'Mr. Sandman', 7),
  fight('clown', 'Mad Clown', 10),
  fight('macho', 'Super Macho Man', 11),
] satisfies Level[];
