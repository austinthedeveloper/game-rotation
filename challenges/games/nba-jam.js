// NBA Jam
import { tap } from '../helpers.js';

const nbaJam = (id, title, pickTeam) => ({
  id: `nbajam-${id}`, rom: '1405efa8183ff65b645f8453dcb40b6cad5ddc07', block: ['start'], group: 'NBA Jam', title,
  goal: 'Score as many points as you can',
  setup: [`${tap(13, 'start', 144)} 100 6:down 30 6:b 450 ${pickTeam} 6:a 200 6:start 200 6:start 660`],
  score: { addr: '0ca9', size: 1 },
});

/**
 * Everyone on one court. `seats` says which controller each player holds and which team's points they earn.
 * The game numbers its players 1 and 2 on the left team, 3 and 4 on the right.
 */
const LEFT = { score: { addr: '0ca9', size: 1 } };
const RIGHT = { score: { addr: '0caf', size: 1 } };
const court = (id, title, goal, seats, left, pickTeam, load = 842) => ({
  id: `court-${id}`, rom: '1405efa8183ff65b645f8453dcb40b6cad5ddc07', block: ['start'], group: 'NBA Jam: One Court',
  title: `${title}, ${left}`, goal, pads: 4,
  setup: [
    `${tap(13, 'start', 144)} 300 6:down 30 6:b 480 ${pickTeam}`,
    ...seats.filter((s) => s.pad > 1).map((s) => ({ input: '6:start 90', pads: [s.pad] })),
    { input: `6:a 200 6:start 200 6:start ${load}`, pads: seats.map((s) => s.pad) },
  ],
  seats: seats.map((s) => ({ ...s, name: s.name ?? (s.pad < 3 ? left : 'Knicks') })),
});
const courts = ([key, left, pickTeam, teamLoad]) => [
  court(`4-${key}`, '2 on 2', 'Players 1 and 2 against players 3 and 4',
    [{ pad: 1, ...LEFT }, { pad: 2, ...LEFT }, { pad: 3, ...RIGHT }, { pad: 4, ...RIGHT }], left, pickTeam),
  court(`3-${key}`, '2 on 1', 'Player 3 gets a computer teammate',
    [{ pad: 1, ...LEFT }, { pad: 2, ...LEFT }, { pad: 3, ...RIGHT }], left, pickTeam),
  court(`2-${key}`, '1 on 1', 'You each get a computer teammate',
    [{ pad: 1, ...LEFT }, { pad: 3, ...RIGHT }], left, pickTeam),
  court(`team-${key}`, 'Team Up', 'Same team, against the computer',
    [{ pad: 1, ...LEFT }, { pad: 2, ...LEFT }], left, pickTeam, teamLoad),
];

export default [
  nbaJam('suns', 'Phoenix Suns', ''),
  nbaJam('bulls', 'Chicago Bulls', '12:right 80 12:up 80'),
  nbaJam('hornets', 'Charlotte Hornets', '12:up 80 12:up 80 12:right 80 12:down 80'),
  ...courts(['suns', 'Suns', '20', 638]),
  ...courts(['nuggets', 'Nuggets', '12:right 80 12:up 80']),
];
