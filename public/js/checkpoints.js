// Where a player goes back to in a race. Going all the way back to the start would settle it on the first mistake.
const SAFE = 240; // frames to stay alive before a spot counts, so nobody restarts already falling
const STEP = 80; // points, out of 1000 for the whole way
const TRAP = 300; // dying again this soon means the spot is no good

export class Checkpoints {
  constructor(start) {
    this.spots = [{ state: start, points: 0 }];
    this.waiting = null;
    this.frame = 0;
    this.back = -Infinity; // when the player last restarted
  }

  /** Call after each frame with the points so far. `save` makes a save state, and is only called when one is wanted. */
  update(points, save) {
    this.frame++;
    if (this.waiting && this.frame >= this.waiting.safeAt) { this.spots.push(this.waiting); this.waiting = null; }
    if (!this.waiting && points >= this.spots.at(-1).points + STEP) this.waiting = { state: save(), points, safeAt: this.frame + SAFE };
  }

  /** The state to go back to after dying. */
  restart() {
    this.waiting = null;
    if (this.frame - this.back < TRAP && this.spots.length > 1) this.spots.pop();
    this.back = this.frame;
    return this.spots.at(-1).state;
  }
}
