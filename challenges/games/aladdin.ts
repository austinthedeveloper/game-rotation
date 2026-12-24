// Aladdin. Later levels come from the pause-screen code that skips a level. Few things score, so new ground pays.
import { byte, genesis, word } from '../helpers.ts';
import type { Level } from '../../shared/level.ts';

const CODE = ['y', 'b', 'b', 'y', 'y', 'b', 'b', 'y'].map((key) => `6:${key} 14`).join(' ');
const SKIP = `6:start 40 ${CODE} 60 6:start 700 6:start 400 6:start 400`;

const level = (id: string, title: string, skips: number): Level => ({
  ...genesis('d21c085b8429edc2c5092cd74ef3c36d01bf987f'),
  id: `aladdin-${id}`, group: 'Aladdin', title, goal: 'New ground pays. B jumps, Y swings the sword, A throws apples',
  setup: ['500 5*(6:start 150) 900', ...Array<string>(skips).fill(SKIP)],
  explore: { x: word('7e42'), y: word('7e44'), cell: 64, points: 50 }, lives: byte('7e3c'),
});

export default [
  level('agrabah', 'Agrabah Market', 0),
  level('desert', 'The Desert', 1),
  level('rooftops', 'Agrabah Rooftops', 2),
  level('dungeon', "Sultan's Dungeon", 3),
  level('cave', 'Cave of Wonders', 4),
  level('escape', 'The Escape', 5),
] satisfies Level[];
