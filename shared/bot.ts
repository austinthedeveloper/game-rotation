// A computer player that presses buttons at random. Not clever, but it moves, scores and dies like a beginner.
import { BIT, isButton } from './buttons.ts';
import type { BotStyle } from './types.ts';

/**
 * Returns a function that gives the buttons held on each frame.
 *  move, press - words to pick from, "none" included. Repeat one to make it likelier
 *  always      - a button that's never let go, such as a racing game's accelerator
 *  random      - pass a seeded generator to get the same inputs every time
 */
export function computerPlayer({
  move = 'right right right right right left up down', press = 'y y b a none', always = 'none', random = Math.random,
}: BotStyle & { random?: () => number } = {}) {
  const bit = (word: string) => (isButton(word) ? BIT[word] : 0);
  const pick = (words: string) => { const list = words.split(' '); return bit(list[Math.floor(random() * list.length)]); };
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
    return direction | bit(always) | (hold || frame++ % 8 < 4 ? button : 0);
  };
}

/** Repeatable random numbers for tests and tools (mulberry32). */
export function seeded(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}
