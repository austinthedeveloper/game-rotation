// Altered Beast. The round is one byte, held while the game starts. So is each player's form: 0 is a plain fighter and 3 to 6
// are the beasts. It has to be set before they appear, which is when the game loads the body.
import { byte } from '../helpers.js';

const score = (addr) => ({ addr, size: 2, format: 'bcd', order: 'be', scale: 100 });
const beast = {
  system: 'genesis', rom: '38945360d824d2fb9535b4fd7f25b9aa9b32f019', block: ['start'], buttons: { b: 'a', a: 'b' },
  goal: 'You start as the beast! Y and A attack, B jumps', bot: { move: 'right left left right none', press: 'y y a b' },
};
const [WOLF, TIGER, BEAR, DRAGON] = [3, 4, 5, 6];
/** Starts the round with everyone transformed. */
const start = (round, form, pads) => {
  const forms = { d02b: form, ...(pads.length > 1 && { d06b: form }) };
  return ['420', { input: '6:start 190', pads, hold: { fe15: round, ...forms } }, { input: '200', hold: forms }, '20'];
};
const solo = (id, title, round, form) => ({
  ...beast, id: `beast-${id}`, group: 'Altered Beast', title,
  setup: start(round, form, [1]),
  score: score('b123'), lives: byte('b120'),
});
const team = (id, title, round, form, colors) => {
  const seat = (pad, name, total, lives) => ({ pad, name, score: score(total), dead: { ...byte(lives), in: [0] } });
  return {
    ...beast, id: `beast-${id}-team`, group: 'Altered Beast: Team', title, pads: 2, pairs: true,
    setup: start(round, form, [1, 2]),
    seats: [seat(1, colors[0], 'b123', 'b120'), seat(2, colors[1], 'b129', 'b126')],
  };
};

// each round's own beast, as in the game, and what color each player's is
const rounds = [
  ['graveyard', 'Graveyard', WOLF, ['Brown', 'Green']],
  ['swamp', 'The Swamp', DRAGON, ['Green', 'Gold']],
  ['cavern', 'The Cavern', BEAR, ['Brown', 'Blue']],
  ['palace', 'The Palace', TIGER, ['Gold', 'Orange']],
  ['city', 'City of the Dead', WOLF, ['Orange', 'Silver']],
];
export default rounds.flatMap(([id, title, form, colors], round) => [solo(id, title, round, form), team(id, title, round, form, colors)]);
