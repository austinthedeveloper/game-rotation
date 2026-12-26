// A run written down as button presses: how many frames each combination was held, then the combination. Played on the same
// level from the same starting point, it comes out the same.
export class Recording {
  readonly run: number[] = [];
  add(mask: number) {
    const { run } = this;
    if (run.length && run[run.length - 1] === mask) run[run.length - 2]++;
    else run.push(1, mask);
  }
}

/** Returns a function that gives the buttons for each frame, and null once it's over. */
export function playBack(run: number[]) {
  let at = 0;
  let used = 0;
  return () => {
    while (at < run.length && used >= run[at]) { at += 2; used = 0; }
    if (at >= run.length) return null;
    used++;
    return run[at + 1];
  };
}
