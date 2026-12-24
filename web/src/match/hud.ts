// A player's corner of the screen: their name, seat and score, and the messages over their picture.
import type { ScoreKeeper } from '../../../shared/challenge.ts';
import { count } from '../../../shared/text.ts';
import { el } from '../ui/dom.ts';

export class Hud {
  readonly node = el('div', { className: 'hud' });
  /** Big messages over their screen. */
  readonly message = el('div', { className: 'flash' });
  /** Points as the level shows them. */
  readonly scoreText: (points: number) => string;
  readonly #seatName: string;
  readonly #note: HTMLElement; // under their name: the seat they have, and how often they've had to try again
  readonly #score = el('span', { textContent: '0' });
  #shown = ''; // what it shows now, so it's only drawn again when that changes

  constructor(seatName = '', scoreText: (points: number) => string = String) {
    this.#seatName = seatName;
    this.scoreText = scoreText;
    this.#note = el('small', { textContent: seatName });
  }

  /** Fills it in for a player, or for a computer filling a seat, which has no color and no score. */
  assign(plate: HTMLElement, color?: string) {
    this.node.append(el('span', {}, plate, this.#note), this.#score);
    if (color === undefined) this.#score.textContent = '';
    else for (const node of [this.node, this.message]) node.style.setProperty('--c', color);
  }

  draw({ points, deaths }: ScoreKeeper) {
    const now = `${points}/${deaths}`;
    if (this.#shown === now) return;
    this.#shown = now;
    this.#score.textContent = this.scoreText(points);
    this.#note.textContent = [this.#seatName, deaths && count(deaths, 'retry', 'retries')].filter(Boolean).join(', ');
  }

  /** A message that fades. */
  flash(text: string) {
    this.message.textContent = text;
    this.message.classList.remove('on');
    this.message.getBoundingClientRect(); // restarts the animation
    this.message.classList.add('on');
  }

  /** A message that stays for the rest of the round. */
  announce(text: string) {
    this.message.textContent = text;
    this.message.classList.add('stay');
  }
}
