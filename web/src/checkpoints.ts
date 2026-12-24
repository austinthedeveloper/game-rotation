// Where a player goes back to in a race. Going all the way back to the start would settle it on the first mistake.
const SAFE = 240; // frames to stay alive before a spot counts, so nobody restarts already falling
const STEP = 80; // points, out of 1000 for the whole way
const TRAP = 300; // dying again this soon means the spot is no good

interface Spot<S> { state: S; points: number }

/** `S` is a save state. */
export class Checkpoints<S> {
  readonly #spots: Spot<S>[];
  #waiting: Spot<S> & { safeAt: number } | null = null;
  #frame = 0;
  #back = -Infinity; // when the player last restarted

  constructor(start: S) { this.#spots = [{ state: start, points: 0 }]; }

  get #last() { return this.#spots[this.#spots.length - 1]; }

  /** Call after each frame with the points so far. `save` makes a save state, and is only called when one is wanted. */
  update(points: number, save: () => S) {
    this.#frame++;
    if (this.#waiting && this.#frame >= this.#waiting.safeAt) { this.#spots.push(this.#waiting); this.#waiting = null; }
    if (!this.#waiting && points >= this.#last.points + STEP) this.#waiting = { state: save(), points, safeAt: this.#frame + SAFE };
  }

  /** The state to go back to after dying. */
  restart() {
    this.#waiting = null;
    if (this.#frame - this.#back < TRAP && this.#spots.length > 1) this.#spots.pop();
    this.#back = this.#frame;
    return this.#last.state;
  }
}
