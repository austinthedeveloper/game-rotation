// Tiny Toon Wacky Sports Challenge
import { tap } from '../helpers.ts';
import type { Level, ValueSpec } from '../../shared/level.ts';

/** `event` is its place in the hidden event menu. Characters nobody holds are played by the computer. */
const wacky = (id: string, title: string, event: number, goal: string, people = 1): Level => {
  const score = (i: number): ValueSpec => ({ addr: (0x1877 + 2 * i).toString(16), size: 2, format: 'bcd', order: 'le' });
  return {
    id: `wacky-${people}-${id}`, rom: '8443eb248f64511add665f200ea6fb802101039e', block: ['start', 'select'],
    group: `Tiny Toon Wacky Sports${people > 1 ? ': Party' : ''}`, title, goal, ...(people > 1 && { pads: people }),
    setup: [
      `${tap(5, 'start', 144)} 30 6:start 200 6:start 300 6:start 200 30`,
      ...[4, 3, 2].filter((p) => p <= people).map((p) => ({ input: '6:a 30', pads: [p] })),
      `6:a 60${people % 2 ? ' 40 6:start 60' : ''}`, // the game waits on an empty spot until Start
      { input: '400', hold: { '198d': 1 } },
      `${event ? tap(event, 'down', 20) : ''} 60 6:a 500 6:a 130`,
    ],
    ...(people > 1
      ? { seats: ['Buster', 'Babs', 'Plucky', 'Dizzy'].slice(0, people).map((name, i) => ({ pad: i + 1, name, score: score(i) })) }
      : { score: score(0) }),
  };
};

export default [
  ...[1, 2, 3, 4].flatMap((n) => [
    wacky('icecream', 'Ice Cream Throw', 0, 'Throw ice cream at Montana Max, not at the X', n),
    wacky('obstacle-1', 'Obstacle Course 1', 4, 'Race through, grab the goodies, dodge the holes', n),
    wacky('obstacle-3', 'Obstacle Course 3', 6, 'Race through, grab the goodies, dodge the holes', n),
    wacky('ski', 'Skiing', 9, 'Ski through the flags', n),
  ]),
  wacky('birdman', 'Birdman Contest', 8, 'Keep flapping'),
] satisfies Level[];
