// ACME All-Stars: soccer and basketball with the Tiny Toons, two teams of three.
import { byte } from '../helpers.ts';
import type { Level, ValueSpec } from '../../shared/level.ts';

const acme = {
  system: 'genesis', rom: 'd64736a69fca430fc6a84a60335add0c765feb71', block: ['start'],
  bot: { move: 'left right right up down', press: 'b a y' },
} satisfies Partial<Level>;
const SPORTS = {
  soccer: { name: 'Soccer', pick: '', pays: 500 },
  basketball: { name: 'Basketball', pick: '6:down 30 ', pays: 250 },
};
type Sport = keyof typeof SPORTS;
const LEFT = 'e02b';
const RIGHT = 'e02d';
const menu = (sport: Sport, mode: number) => `500 2*(6:start 150) 200 6:start 150 6:down 30 ${SPORTS[sport].pick}6:start 100 ${'6:right 40 '.repeat(mode)}6:start 200`;
const points = (sport: Sport, addr: string): ValueSpec => ({ ...byte(addr), scale: SPORTS[sport].pays });

const solo = (sport: Sport): Level => ({
  ...acme, id: `acme-${sport}`, group: 'ACME All-Stars', title: SPORTS[sport].name, goal: 'Outscore the other team',
  setup: [menu(sport, 0), `5*(6:a 60) 6:a 100 6:start 200 6:a 600 ${sport === 'soccer' ? '5*(6:a 100) 600' : '2*(6:a 100) 60'}`], score: points(sport, LEFT),
});
const versus = (sport: Sport): Level => ({
  ...acme, id: `acme-${sport}-versus`, group: 'ACME All-Stars: Versus', title: SPORTS[sport].name, goal: 'Outscore the other team', pads: 2, pairs: true,
  setup: [menu(sport, 1), { input: `${sport === 'soccer' ? 8 : 5}*(6:a 60)`, pads: [1, 2] }, '6:a 100 6:start 200 6:a 600'],
  seats: [{ pad: 1, name: 'Left team', score: points(sport, LEFT) }, { pad: 2, name: 'Right team', score: points(sport, RIGHT) }],
});
/** Two people on each team. */
const doubles = (sport: Sport): Level => ({
  ...versus(sport), id: `acme-${sport}-doubles`, title: `${SPORTS[sport].name}, Two on Two`, pads: 4, pairs: false,
  setup: [menu(sport, 5), { input: '8*(6:a 60) 6:a 100 6:start 200 6:a 700', pads: [1, 2, 3, 4] }],
  seats: [LEFT, LEFT, RIGHT, RIGHT].map((team, i) => ({ pad: i + 1, name: team === LEFT ? 'Left team' : 'Right team', score: points(sport, team) })),
});

export default (Object.keys(SPORTS) as Sport[]).flatMap((sport) => [solo(sport), versus(sport), doubles(sport)]) satisfies Level[];
