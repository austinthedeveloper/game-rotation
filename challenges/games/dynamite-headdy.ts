// Dynamite Headdy. A code on the title menu opens a scene select. The score is hidden, so new ground pays.
import { byte, genesis } from '../helpers.ts';
import type { Level } from '../../shared/types.ts';

/** `steps` counts from the opening scene along the scene select. */
const scene = (number: string, act: string, steps: number): Level => ({
  ...genesis('e843decdff262791b1237f1545f5b17c56712d5f'),
  id: `headdy-${number}`, group: 'Dynamite Headdy', title: `${act} ${number}`, goal: 'New ground pays. Y throws your head: grab, hit and swing with it',
  setup: ['500 6:start 200 6:start 200 6:start 100 6:a 20 6:y 20 6:left 20 6:right 20 6:b 60 6:start 200', `${'6:right 40 '.repeat(steps)}6:start 420`],
  explore: { x: { addr: 'b400', size: 2, order: 'be', scale: -1 }, cell: 32, points: 25 }, // how far the picture has scrolled, which counts down
  lives: byte('e8ed'),
});

export default [
  scene('2-1', 'Toys N the Hood', 2),
  scene('2-2', 'Toys N the Hood', 3),
  scene('3-1', 'Down Under', 5),
] satisfies Level[];
