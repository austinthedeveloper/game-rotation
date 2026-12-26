// The ghost: the record holder's run, played again on a small screen beside yours.
import type { Ghost as Run, LevelInfo } from '../../../shared/api.ts';
import { ScoreKeeper, scoreText } from '../../../shared/challenge.ts';
import { Console } from '../devices/console.ts';
import { Checkpoints } from '../rules/checkpoints.ts';
import { playBack } from '../rules/recording.ts';
import { el } from '../ui/dom.ts';

let machine: Console | undefined; // kept between rounds, like a player's
/** After a crash, the next ghost gets a new machine. */
export const scrapGhost = () => { machine = undefined; };

export class Ghost {
  readonly node: HTMLElement;
  readonly #level: LevelInfo;
  readonly #state: Uint8Array;
  readonly #console: Console;
  readonly #next: () => number | null;
  readonly #keeper: ScoreKeeper;
  readonly #checkpoints?: Checkpoints<Uint8Array>;
  readonly #score = el('span');
  #done = false;

  static async summon(level: LevelInfo, { name, run }: Run, rom: Uint8Array, state: Uint8Array) {
    machine ??= new Console();
    machine.speaker.setVolume(0);
    await machine.prepare(level.system);
    machine.insert(level, rom);
    machine.preview(state);
    return new Ghost(machine, level, name, run, state);
  }

  private constructor(console: Console, level: LevelInfo, name: string, run: number[], state: Uint8Array) {
    this.#console = console;
    this.#level = level;
    this.#state = state;
    this.#next = playBack(run);
    this.#keeper = new ScoreKeeper(level);
    this.#keeper.sync(console.emu.ram);
    if (level.finish) this.#checkpoints = new Checkpoints(state);
    this.node = el('figure', { className: 'ghost', ariaLabel: `The record, by ${name}` }, console.canvas, el('figcaption', {}, `👻 ${name} `, this.#score));
    this.draw();
  }

  /** One frame, exactly as match/round.ts plays it. */
  step(fps: number) {
    const held = this.#done ? null : this.#next();
    if (held === null) { this.#done = true; return; }
    const { emu } = this.#console;
    this.#console.frame([held]);
    const event = this.#keeper.update(emu.ram, fps);
    if (event === 'finished') this.#done = true;
    else if (event) {
      emu.loadState(this.#checkpoints?.restart() ?? this.#state);
      this.#keeper.sync(emu.ram);
    } else this.#checkpoints?.update(this.#keeper.points, () => emu.saveState());
  }

  draw() {
    this.#console.draw();
    const text = scoreText(this.#level, this.#keeper.points);
    if (this.#score.textContent !== text) this.#score.textContent = text;
  }
}
