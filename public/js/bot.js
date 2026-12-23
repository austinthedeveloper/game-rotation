// A computer player that presses buttons at random. Not clever, but it moves, scores and dies like a beginner.
import { BIT } from './emulator.js';

/**
 * Returns a function that gives the buttons held on each frame.
 *  move, press - words to pick from, "none" included. Repeat one to make it likelier
 *  always      - a button that's never let go, such as a racing game's accelerator
 *  random      - pass a seeded generator to get the same inputs every time
 */
export function computerPlayer({
  move = 'right right right right right left up down', press = 'y y b a none', always = 'none', random = Math.random,
} = {}) {
  const pick = (words) => { const list = words.split(' '); return BIT[list[Math.floor(random() * list.length)]] ?? 0; };
  let direction = 0;
  let button = 0;
  let hold = false;
  let left = 0;
  let frame = 0;
  return () => {
    if (left-- <= 0) {
      direction = pick(move);
      button = pick(press);
      hold = random() < 0.4; // otherwise it mashes
      left = 5 + Math.floor(random() * 25);
    }
    return direction | (BIT[always] ?? 0) | (hold || frame++ % 8 < 4 ? button : 0);
  };
}

/** Repeatable random numbers for tests and tools. */
export function seeded(seed) {
  let s = seed * 7919;
  return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
}
