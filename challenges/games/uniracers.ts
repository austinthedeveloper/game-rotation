// Uniracers. New stretches of track pay. Tricks in the air make you faster.
import { both } from '../helpers.ts';
import type { Level, Scoring, ValueSpec } from '../../shared/level.ts';

const uni = {
  rom: 'cb249cf7301bdd985e6fe4bc4c942bf4f86d7d83', block: ['start', 'select'], goal: 'Hold right and go. B jumps, and flips with L, R or A in the air make you faster',
  winText: 'Finished!', bot: { move: 'right', press: 'none none b l r' },
} satisfies Partial<Level>;
const at = (addr: string): ValueSpec => ({ addr, size: 2, order: 'le' });

/** A tour has five tracks. These run left to right, the others are laps. `end` is the high byte of the finish line, on a short track. */
interface Track { id: string; title: string; tour: number; n: number; end?: number }
const DRAGSTER: Track = { id: 'dragster', title: 'Dragster', tour: 0, n: 0, end: 0x62 };
const TRACKS: Track[] = [DRAGSTER, { id: 'switcher', title: 'Switcher', tour: 0, n: 3 }, { id: 'wario', title: 'Wario Paint', tour: 3, n: 0 }];

const down = (n: number) => '6:down 60 '.repeat(n);
const pick = ({ tour, n }: Track) => `${down(tour)}6:a 120 ${down(n)}6:a 120 6:a 420`;
const rolling = ({ end }: Track, x: string, high: string): Scoring => ({
  explore: { x: at(x), cell: 512, points: 50 }, ...(end && { win: { addr: high, size: 1, in: [end, end + 1] }, winBonus: 500 }),
});
const solo = (t: Track): Level => ({
  ...uni, id: `uniracers-${t.id}`, group: 'Uniracers', title: t.title, setup: ['300 114 6:start 120 6:a 120 6:a 120', pick(t)], ...rolling(t, '0411', '0412'),
});
const versus = (t: Track): Level => ({
  ...uni, id: `uniracers-${t.id}-versus`, group: 'Uniracers: Versus', title: t.title, pads: 2, pairs: true,
  setup: ['300 114 6:start 120 6:down 60 6:down 60 6:a 120 6:a 120', both('6:down 60 6:a 120'), both(pick(t))],
  seats: [{ pad: 1, name: 'Red', ...rolling(t, '0411', '0412') }, { pad: 2, name: 'Green', ...rolling(t, '0413', '0414') }],
});
const race = (t: Track): Level => {
  const { explore: _explore, win: _win, winBonus: _bonus, ...level } = solo(t);
  return { ...level, id: `uniracers-${t.id}-race`, group: 'Uniracers: Race', finish: { x: at('0411'), to: 25000 } };
};

export default [...TRACKS.map(solo), ...TRACKS.map(versus), race(DRAGSTER)] satisfies Level[];
