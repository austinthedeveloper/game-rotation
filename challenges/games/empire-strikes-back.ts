// Super Empire Strikes Back
import { byte, tap } from '../helpers.ts';
import type { Level } from '../../shared/types.ts';

/** Inputs that type a password on the game's letter grid, starting from B. Y enters a letter. */
function typePassword(code: string) {
  const grid = ['BCDFGHJ', 'KLMNPQR', 'STVWXYZ'];
  const steps: string[] = [];
  let row = 0;
  let col = 0;
  for (const letter of code) {
    const toRow = grid.findIndex((r) => r.includes(letter));
    const toCol = grid[toRow].indexOf(letter);
    for (; row !== toRow; row += Math.sign(toRow - row)) steps.push(`6:${toRow > row ? 'down' : 'up'} 10`);
    for (; col !== toCol; col += Math.sign(toCol - col)) steps.push(`6:${toCol > col ? 'right' : 'left'} 10`);
    steps.push('6:y 10');
  }
  return steps.join(' ');
}

/**
 * `level` is the game's own level number. A level ends either in a "stage clear" tally that waits for Start, or by
 * cutting straight to a cutscene. Both are caught on their first frame, so neither can interrupt a round.
 */
const empire = (id: string, title: string, password: string, level: number, goal: string): Level => ({
  id: `empire-${id}`, rom: '82bf21e0ba427bcc9c6390bf028dfd76de3c94d3', block: ['start'], group: 'Super Empire Strikes Back', title, goal,
  setup: [`${tap(8, 'start', 110)} 230 6:down 40 6:down 40 6:start 260`, `${typePassword(password)} 6:start 454`],
  score: { addr: '019a', size: 7, format: 'digits', order: 'le', stride: 2 },
  lives: byte('01ac'),
  win: [
    { addr: '01ba', size: 1, in: [8] }, // stage clear tally
    { addr: '01b8', size: 1, not: [level] }, // moved on to a cutscene or another level
  ],
  winBonus: 1000,
});

export default [
  empire('ice-cave', 'Ice Cave', 'WDWDWB', 6, 'Fight through the first ice cave'),
  empire('wampa-cave', 'Wampa Cave', 'NSRSCL', 5, 'Wampas in the second cave'),
  empire('rebel-base', 'Rebel Base', 'BHRDHL', 9, 'Ride a Tauntaun through the base'),
  empire('speeder', 'Snowspeeder', 'LDGLTJ', 21, 'Shoot down the speeder bikes'),
  empire('speeder-3d', 'Battle of Hoth', 'HMGPWJ', 10, 'Destroy probe droids and speeder bikes'),
  empire('at-at', 'Inside the AT-AT', 'LLJFBG', 20, 'Fight through the walker'),
  empire('hoth-base', 'Hoth Base', 'WLJWDN', 7, 'Play as Han in the base'),
  empire('dagobah', 'Dagobah', 'GLTTDJ', 12, 'Slash through the swamp'),
  empire('dagobah-2', 'Dagobah, Part 2', 'GJBHNF', 14, 'Deeper into the swamp'),
  empire('ugnaughts', 'Ugnaught Factory', 'PGPNMG', 19, 'Play as Chewbacca in the factory'),
] satisfies Level[];
