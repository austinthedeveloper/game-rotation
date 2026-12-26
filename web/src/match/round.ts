// Plays a round: runs the games against the clock, passes on the buttons, keeps the scores, and pauses.
import type { LevelInfo } from '../../../shared/api.ts';
import { BIT } from '../../../shared/buttons.ts';
import { playerButtons, type ScoreKeeper } from '../../../shared/challenge.ts';
import { messageOf } from '../../../shared/text.ts';
import { runLoop } from '../devices/console.ts';
import { kindOf, type Device } from '../devices/device.ts';
import { readDevices } from '../devices/input.ts';
import { COLORS, freshRound, isBot, numberOf, party, people, roundScores, type Player, type Table } from '../party/party.ts';
import { Checkpoints } from '../rules/checkpoints.ts';
import { turnLength, type Round as Plan, type Twist } from '../rules/rounds.ts';
import { $, el } from '../ui/dom.ts';
import { showCard, steerCard } from './cards.ts';

const LAST_CALL = 15; // seconds the others get once someone finishes a race
const LATE = 5; // seconds before the end when being in front is remembered, for a sticker
const WARNING = 3; // seconds before the controller is passed on that the next player hears
const LIT = 5, DARK = 1; // seconds, in a round with blackouts
const PLACES = ['1st', '2nd', '3rd', '4th'];

/** Plays the round. Resolves to false if it was quit. */
export const runRound = (plan: Plan<LevelInfo>, state: Uint8Array, seconds: number) => new Round(plan, state, seconds).play();

class Round {
  readonly #challenge: LevelInfo;
  readonly #twist?: Twist['id'];
  /** Where the level starts. */
  readonly #state: Uint8Array;
  readonly #fps = party.tables[0].console.emu.fps;
  /** Turns what's held into what the game gets. */
  readonly #pressed: (held: number) => number;
  // not Promise.withResolvers, which is newer than the browsers Setup accepts
  #resolve: (completed: boolean) => void = () => {};
  #reject: (e: Error) => void = () => {};
  #length: number; // in frames
  readonly #turn: number; // the same, for one turn at hot potato
  #frames = 0;
  #finishers = 0;
  #paused = false;
  #stopSteering = () => {};
  #stopLoop = () => {};

  constructor({ level, twist }: Plan<LevelInfo>, state: Uint8Array, seconds: number) {
    this.#challenge = level;
    this.#twist = twist?.id;
    this.#state = state;
    const pressed = playerButtons(level);
    this.#pressed = this.#twist === 'mirror' ? (held) => pressed(swapSides(held)) : pressed;
    this.#length = Math.round(seconds * this.#fps);
    this.#turn = turnLength(this.#length, party.players.length, this.#fps);
  }

  play() {
    const done = new Promise<boolean>((resolve, reject) => { this.#resolve = resolve; this.#reject = reject; });
    if (this.#challenge.finish) for (const t of party.tables) t.checkpoints = new Checkpoints(this.#state);
    for (const p of party.players) Object.assign(p, freshRound());
    addEventListener('keydown', this.#onKey);
    this.#stopLoop = runLoop(() => {
      if (this.#paused || this.#frames >= this.#length) return;
      try { this.#step(); } catch (e) {
        this.#reject(e instanceof Error ? e : new Error(messageOf(e))); // first, because #end() resolves
        this.#end(false);
      }
    }, () => this.#draw(), this.#fps);
    return done;
  }

  #end(completed: boolean) {
    this.#stopLoop();
    this.#stopSteering();
    removeEventListener('keydown', this.#onKey);
    this.#resolve(completed);
  }

  /** One frame of every game. */
  #step() {
    if (this.#readButtons()) return;
    if (this.#frames === this.#length - Math.round(LATE * this.#fps) && !this.#challenge.finish) {
      const scores = roundScores();
      const top = Math.max(...scores);
      party.players.forEach((p, i) => { p.ledLate = scores[i] === top; });
    }
    for (const t of party.tables) if (!t.done) { if (t.shared) this.#runShared(t, t.shared); else this.#runTable(t); }
    party.ghost?.step(this.#fps);
    // nobody has to watch a computer finish
    const racing = party.players.filter((p) => !p.keeper.time);
    const out = this.#twist === 'life' && party.tables.every((t) => t.done || (people().length > 0 && t.seats.every(({ player }) => !player || isBot(player))));
    if (++this.#frames >= this.#length || (this.#finishers && racing.every(isBot)) || out) this.#end(true);
  }

  /** Reads what everyone's holding. Returns true if that paused the game instead. */
  #readButtons() {
    const devices = readDevices();
    const missing = party.players.find((p) => !isBot(p) && !devices.has(p.device));
    if (missing) {
      const phone = kindOf(missing.device) === 'phone';
      this.#pause(`Player ${numberOf(missing) + 1} ${phone ? 'lost connection' : 'unplugged'}`,
        phone ? 'Wake the phone and go back to its controller page, then resume.' : 'Reconnect the controller, press a button on it, then resume.');
      return true;
    }
    for (const p of party.players) {
      if (isBot(p)) continue;
      p.held = heldBy(p, devices);
      if (!p.choosing || !(p.held & BIT.start)) continue;
      p.choosing = false;
      this.#pause('Paused', `Player ${numberOf(p) + 1} stopped the clock.`);
      return true;
    }
    return false;
  }

  /** One frame on one screen. */
  #runTable(t: Table) {
    const { emu } = t.console;
    const inputs: number[] = [];
    for (const { player: p, pad, bot } of t.seats) {
      const held = !p || isBot(p) ? bot() : p.held;
      inputs[pad - 1] = this.#pressed(held);
      if (p && held & ~p.pressing) p.presses++;
      if (p) p.pressing = held;
    }
    t.recording?.add(inputs[0]);
    t.console.frame(inputs);
    let restart = false;
    for (const { player: p } of t.seats) {
      const event = p?.keeper.update(emu.ram, this.#fps);
      if (!p || !event) continue;
      if (event === 'finished') { this.#crossLine(t, p); break; }
      if (event === 'died' && this.#twist === 'life') { this.#stop(t, p, 'Out'); return; }
      restart = true;
      p.hud.flash(event === 'won' ? this.#winText() : 'Try again');
    }
    if (restart) {
      emu.loadState(t.checkpoints?.restart() ?? this.#state);
      for (const { player: p } of t.seats) p?.keeper.sync(emu.ram);
    } else if (t.checkpoints && !t.done) t.checkpoints.update(t.seats[0].player?.keeper.points ?? 0, () => emu.saveState());
  }

  /** One frame of a game that everyone shares, played by whoever's turn it is. They keep the points it gives them. */
  #runShared(t: Table, keeper: ScoreKeeper) {
    const { emu } = t.console;
    const turn = Math.floor(this.#frames / this.#turn);
    const { player: p, bot } = t.seats[turn % t.seats.length];
    const next = t.seats[(turn + 1) % t.seats.length].player;
    if (!p) return;
    if (turn > Math.floor((this.#frames - 1) / this.#turn)) {
      if (turn) p.hud.flash(`P${numberOf(p) + 1}, go!`);
      t.node?.style.setProperty('--c', COLORS[numberOf(p)]);
      for (const { player } of t.seats) player?.hud.node.classList.toggle('waiting', player !== p);
    }
    const change = Math.round((turn + 1) * this.#turn);
    if (next && change < this.#length && this.#frames === change - Math.round(WARNING * this.#fps)) next.hud.flash(`P${numberOf(next) + 1}, get ready`);
    const held = isBot(p) ? bot() : p.held;
    if (held & ~p.pressing) p.presses++;
    p.pressing = held;
    t.console.frame([this.#pressed(held)]);
    const before = keeper.points;
    const event = keeper.update(emu.ram, this.#fps);
    p.keeper.points += keeper.points - before;
    if (!event) return;
    if (event === 'died') p.keeper.deaths++;
    p.hud.flash(event === 'won' ? this.#winText() : 'Try again');
    emu.loadState(this.#state);
    keeper.sync(emu.ram);
  }

  /** Freezes a screen for the rest of the round. */
  #stop(t: Table, p: Player, message: string) {
    t.done = true;
    t.console.speaker.clear();
    p.hud.announce(message);
  }

  #winText() {
    const { winText, seats, winBonus = 0 } = this.#challenge;
    return `${winText ?? (seats ? 'Knockout!' : 'Cleared!')} +${winBonus}`;
  }

  /** Someone got to the end of a race: freeze their screen, and hurry the others along. */
  #crossLine(t: Table, p: Player) {
    this.#stop(t, p, `${PLACES[this.#finishers]} in ${p.keeper.time?.toFixed(1)} s`);
    if (this.#finishers++) return;
    this.#length = Math.min(this.#length, this.#frames + Math.round(LAST_CALL * this.#fps));
    for (const o of party.players) if (!o.keeper.time) o.hud.flash(`${LAST_CALL} seconds left!`);
  }

  readonly #onKey = (e: KeyboardEvent) => {
    if (e.code !== 'Escape' || e.repeat) return;
    if (this.#paused) this.#resume(); else this.#pause('Paused', 'The clock has stopped.');
  };

  #pause(heading: string, detail: string) {
    this.#paused = true;
    const resume = el('button', { className: 'primary', textContent: 'Resume' });
    const quit = el('button', { textContent: 'Quit to lobby' });
    resume.onclick = () => this.#resume();
    quit.onclick = () => this.#end(false);
    showCard(el('h2', { textContent: heading }), el('p', { textContent: detail }), el('div', { className: 'actions' }, resume, quit));
    resume.focus();
    document.documentElement.classList.add('steering');
    this.#stopSteering = steerCard();
  }

  #resume() {
    this.#stopSteering();
    const devices = readDevices();
    for (const p of party.players) p.ignored = devices.get(p.device) ?? 0; // what's held is for the menu, not the game
    this.#paused = false;
    $('card').hidden = true;
  }

  #draw() {
    const left = Math.ceil((this.#length - this.#frames) / this.#fps);
    if ($('clock').textContent !== String(left)) {
      $('clock').textContent = String(left);
      $('clock').classList.toggle('low', left <= 10);
    }
    for (const t of party.tables) t.console.draw();
    party.ghost?.draw();
    if (this.#twist === 'blackout') $('screens').classList.toggle('dark', (this.#frames / this.#fps) % (LIT + DARK) >= LIT);
    const scores = roundScores();
    const top = Math.max(...scores);
    for (const [i, p] of party.players.entries()) {
      p.hud.draw(p.keeper);
      p.hud.node.classList.toggle('lead', party.players.length > 1 && top > 0 && scores[i] === top);
    }
  }
}

/** For a mirrored picture. */
const swapSides = (held: number) => (held & ~(BIT.left | BIT.right)) | (held & BIT.left ? BIT.right : 0) | (held & BIT.right ? BIT.left : 0);

/**
 * What a player's buttons mean to the game. Select waits until it's let go, then counts as a tap, because holding it might be
 * the start of a pause.
 */
function heldBy(p: Player, devices: Map<Device, number>) {
  const all = devices.get(p.device) ?? 0;
  p.ignored &= all;
  const held = all & ~p.ignored;
  if (held & BIT.select) p.choosing = true;
  else if (p.choosing) { p.choosing = false; p.tapping = 6; }
  return (held & ~BIT.select) | (p.tapping > 0 && p.tapping-- ? BIT.select : 0);
}
