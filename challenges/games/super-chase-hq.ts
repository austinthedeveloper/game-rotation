// Super Chase H.Q.
import type { Level } from '../../shared/level.ts';

export default [
  {
    id: 'chasehq-seaside', rom: 'd962fe88bd6d1bba78386c4f42ec4fd183d8da9b', group: 'Super Chase H.Q.', title: 'Seaside Pursuit',
    goal: 'Hold B to drive. Catch the criminal and ram their car', block: ['start', 'select'],
    setup: ['300 6*(144 6:start) 100 3*(44 6:start 100) 200'],
    score: { addr: '1a5c', size: 5, format: 'digits', order: 'be' },
    bot: { move: 'none left none right', press: 'none', always: 'b' },
  },
] satisfies Level[];
