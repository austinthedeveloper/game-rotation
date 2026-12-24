// Plays a round: runs the games against the clock, passes on the buttons, keeps the scores, and pauses.
import type { LevelInfo } from '../../../shared/api.ts';
import { BIT } from '../../../shared/buttons.ts';
import { playerButtons } from '../../../shared/challenge.ts';
import { messageOf } from '../../../shared/text.ts';
import { runLoop } from '../devices/console.ts';
import { kindOf, type Device } from '../devices/device.ts';
import { readDevices } from '../devices/input.ts';
import { freshRound, isBot, numberOf, party, type Player, type Table } from '../party/party.ts';
import { Checkpoints } from '../rules/checkpoints.ts';
import { $, el } from '../ui/dom.ts';
import { showCard, steerCard } from './cards.ts';

const LAST_CALL = 15; // seconds the others get once someone finishes a race
const LATE = 5; // seconds before the end when being in front is remembered, for a sticker
const PLACES = ['1st', '2nd', '3rd', '4th'];

/** Plays the round. Resolves to false if it was quit. */
export const runRound = (challenge: LevelInfo, state: Uint8Array, seconds: number) => new Round(challenge, state, seconds).play();

class Round {
  readonly #challenge: LevelInfo;
  /** Where the level starts. */
  readonly #state: Uint8Array;
  readonly #fps = party.tables[0].console.emu.fps;
  /** Turns what's held into what the game gets. */
  readonly #pressed: (held: number) => number;
  // not Promise.withResolvers, which is newer than the browsers Setup accepts
  #resolve: (completed: boolean) => void = () => {};
  #reject: (e: Error) => void = () => {};
  #length: number; // in frames
  #frames = 0;
  #finishers = 0;
  #paused = false;
  #stopSteering = () => {};
  #stopLoop = () => {};

  constructor(challenge: LevelInfo, state: Uint8Array, seconds: number) {
    this.#challenge = challenge;
    this.#state = state;
    this.#pressed = playerButtons(challenge);
    this.#length = Math.round(seconds * this.#fps);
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
      const top = topScore();
      for (const p of party.players) p.ledLate = p.keeper.points === top;
    }
    for (const t of party.tables) if (!t.done) this.#runTable(t);
    // nobody has to watch a computer finish
    const racing = party.players.filter((p) => !p.keeper.time);
    if (++this.#frames >= this.#length || (this.#finishers && racing.every(isBot))) this.#end(true);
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
    t.console.frame(inputs);
    let restart = false;
    for (const { player: p } of t.seats) {
      const event = p?.keeper.update(emu.ram, this.#fps);
      if (!p || !event) continue;
      if (event === 'finished') { this.#crossLine(t, p); break; }
      restart = true;
      p.hud.flash(event === 'won' ? this.#winText() : 'Try again');
    }
    if (restart) {
      emu.loadState(t.checkpoints?.restart() ?? this.#state);
      for (const { player: p } of t.seats) p?.keeper.sync(emu.ram);
    } else if (t.checkpoints && !t.done) t.checkpoints.update(t.seats[0].player?.keeper.points ?? 0, () => emu.saveState());
  }

  #winText() {
    const { winText, seats, winBonus = 0 } = this.#challenge;
    return `${winText ?? (seats ? 'Knockout!' : 'Cleared!')} +${winBonus}`;
  }

  /** Someone got to the end of a race: freeze their screen, and hurry the others along. */
  #crossLine(t: Table, p: Player) {
    t.done = true;
    t.console.speaker.clear();
    p.hud.announce(`${PLACES[this.#finishers]} in ${p.keeper.time?.toFixed(1)} s`);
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
    const top = topScore();
    for (const p of party.players) {
      p.hud.draw(p.keeper);
      p.hud.node.classList.toggle('lead', party.players.length > 1 && top > 0 && p.keeper.points === top);
    }
  }
}

const topScore = () => Math.max(...party.players.map((p) => p.keeper.points));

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
