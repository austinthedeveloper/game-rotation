// Altered Beast. The round is one byte, held while the game starts.
import { byte } from '../helpers.js';

const score = (addr) => ({ addr, size: 2, format: 'bcd', order: 'be', scale: 100 });
const beast = {
  system: 'genesis', rom: '38945360d824d2fb9535b4fd7f25b9aa9b32f019', block: ['start'], buttons: { b: 'a', a: 'b' },
  goal: 'Punch and kick. Blue wolves drop the power-ups', bot: { move: 'right left left right none', press: 'y y a b' },
};
const solo = (id, title, round) => ({
  ...beast, id: `beast-${id}`, group: 'Altered Beast', title,
  setup: ['420', { input: '6:start 190', hold: { fe15: round } }, '290'],
  score: score('b123'), lives: byte('b120'),
});
const team = (id, title, round) => {
  const seat = (pad, name, total, lives) => ({ pad, name, score: score(total), dead: { ...byte(lives), in: [0] } });
  return {
    ...beast, id: `beast-${id}-team`, group: 'Altered Beast: Team', title, pads: 2, pairs: true,
    setup: ['420', { input: '6:start 190', pads: [1, 2], hold: { fe15: round } }, '290'],
    seats: [seat(1, 'Red', 'b123', 'b120'), seat(2, 'Blue', 'b129', 'b126')],
  };
};

const rounds = [['graveyard', 'Graveyard'], ['swamp', 'The Swamp'], ['cavern', 'The Cavern'], ['palace', 'The Palace'], ['city', 'City of the Dead']];
export default rounds.flatMap(([id, title], round) => [solo(id, title, round), team(id, title, round)]);
