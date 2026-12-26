// Two against two: players 1 and 2, and players 3 and 4.
export const TEAM_SIZE = 2;
export const teamOf = (player: number) => Math.floor(player / TEAM_SIZE);

/** Everyone's score with their partner's added. */
export const pooled = (scores: number[]) => scores.map((_, i) => scores.reduce((sum, s, j) => (teamOf(i) === teamOf(j) ? sum + s : sum), 0));

/** Who shares a screen in a level for two: partners if it's played together, or else opponents, taking turns to meet. */
export function seatTeams<P>(together: boolean, [a, b, c, d]: P[], round = 0): P[][] {
  if (together) return [[a, b], [c, d]];
  return round % 2 ? [[a, d], [b, c]] : [[a, c], [b, d]];
}
