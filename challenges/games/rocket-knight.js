// Rocket Knight Adventures
import { byte, word } from '../helpers.js';

/** `place` counts the game's restart points, which run on through all its stages. */
const start = (id, title, place) => ({
  system: 'genesis', rom: '49634bb09c38fa03549577f977e6afb6cebaac48', block: ['start'], id: `rocketknight-${id}`, group: 'Rocket Knight Adventures', title,
  goal: 'Swing the sword with Y, held for a rocket burst. New ground pays too',
  setup: ['1000 6:start 60 6:start 60 6:start 500', { input: '900', hold: place ? { fb13: place } : {} }, [0, 5].includes(place) ? '320' : '200'],
  score: { addr: 'fb00', size: 4, format: 'bcd', order: 'be', scale: 10 }, explore: { x: word('c006'), area: byte('fb13'), cell: 128, points: 50 },
  dead: { ...byte('fb0d'), in: [0] }, maxGain: 20000,
});

export default [
  start('village', 'The Burning Village', 0),
  start('woods', 'The Broken Woods', 2),
  start('castle', 'Inside the Castle', 3),
  start('cavern', 'The Vine Cavern', 6),
  start('canyon', 'The Canyon', 5),
  start('keep', 'The Castle Keep', 11),
];
