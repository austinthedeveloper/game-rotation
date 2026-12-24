// Altered Beast. The round is one byte, held while the game starts. So is each player's form: 0 is a plain fighter and 3 to 6
// are the beasts. It has to be set before they appear, which is when the game loads the body.
import { bcd, byte, genesis, zero } from '../helpers.ts';
import type { Level, Seat, SetupStep } from '../../shared/level.ts';

const score = (addr: string) => bcd(addr, 2, 100);
const beast = {
  ...genesis('38945360d824d2fb9535b4fd7f25b9aa9b32f019', { b: 'a', a: 'b' }),
  goal: 'You start as the beast! Y and A attack, B jumps', bot: { move: 'right left left right none', press: 'y y a b' },
} satisfies Partial<Level>;
const [WOLF, TIGER, BEAR, DRAGON] = [3, 4, 5, 6];
/** Starts the round with everyone transformed. */
const start = (round: number, form: number, pads: number[]): SetupStep[] => {
  const forms = { d02b: form, ...(pads.length > 1 && { d06b: form }) };
  return ['420', { input: '6:start 190', pads, hold: { fe15: round, ...forms } }, { input: '200', hold: forms }, '20'];
};
const solo = (id: string, title: string, round: number, form: number): Level => ({
  ...beast, id: `beast-${id}`, group: 'Altered Beast', title,
  setup: start(round, form, [1]),
  score: score('b123'), lives: byte('b120'),
});
const team = (id: string, title: string, round: number, form: number, colors: string[]): Level => {
  const seat = (pad: number, name: string, total: string, lives: string): Seat => ({ pad, name, score: score(total), dead: zero(lives) });
  return {
    ...beast, id: `beast-${id}-team`, group: 'Altered Beast: Team', title, pads: 2, pairs: true,
    setup: start(round, form, [1, 2]),
    seats: [seat(1, colors[0], 'b123', 'b120'), seat(2, colors[1], 'b129', 'b126')],
  };
};

// each round's own beast, as in the game, and what color each player's is
const rounds: [id: string, title: string, form: number, colors: string[]][] = [
  ['graveyard', 'Graveyard', WOLF, ['Brown', 'Green']],
  ['swamp', 'The Swamp', DRAGON, ['Green', 'Gold']],
  ['cavern', 'The Cavern', BEAR, ['Brown', 'Blue']],
  ['palace', 'The Palace', TIGER, ['Gold', 'Orange']],
  ['city', 'City of the Dead', WOLF, ['Orange', 'Silver']],
];
export default rounds.flatMap(([id, title, form, colors], round) => [solo(id, title, round, form), team(id, title, round, form, colors)]) satisfies Level[];
