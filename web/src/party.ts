// Who's playing and what: shared by the lobby, the rounds and the results.
import { ScoreKeeper } from '../../shared/challenge.ts';
import type { LibraryInfo, Seat } from '../../shared/types.ts';
import { StickerBook, type StickerId } from './awards.ts';
import type { Checkpoints } from './checkpoints.ts';
import type { Console } from './console.ts';
import { el } from './dom.ts';
import { BIT } from '../../shared/buttons.ts';
import { Presses } from './input.ts';
import { Records } from './records.ts';

/** A player's corner of the screen. */
export interface Hud {
  node: HTMLElement;
  /** Under their name: the seat they have, and how often they've had to try again. */
  note: HTMLElement;
  score: HTMLElement;
  /** Big messages over their screen. */
  flash: HTMLElement;
  seatName: string;
  /** What it shows now, so it's only drawn again when that changes. */
  shown: string;
  scoreText: (points: number) => string;
}

export function newHud(seatName = '', scoreText: Hud['scoreText'] = String): Hud {
  return {
    node: el('div', { className: 'hud' }), note: el('small', { textContent: seatName }), score: el('span', { textContent: '0' }),
    flash: el('div', { className: 'flash' }), seatName, shown: '', scoreText,
  };
}

export interface Player {
  /** `keyboard`, or `pad`, `phone` or `bot` and a number. */
  device: string;
  /** Their initials, if they've given them. */
  name?: string;
  /** Their screen and speaker, from their first match on. */
  console?: Console;

  // this match
  total: number;
  /** Their total half way through. */
  halfway: number;
  deaths: number;
  presses: number;
  stickers: StickerId[];
  /** Ids of the scores they've put on leaderboards. */
  entries: string[];

  // this round
  keeper: ScoreKeeper;
  hud: Hud;
  /** Whether they were in front with five seconds left. */
  ledLate: boolean | null;

  // their buttons
  held: number;
  /** What was held on the frame before. */
  pressing: number;
  /** Held since a menu closed, so it's not meant for the game until it's let go. */
  ignored: number;
  /** Holding Select, which might be the start of a pause. */
  choosing: boolean;
  /** Frames left of a tap on Select. */
  tapping: number;
}

export const freshMatch = () => ({ total: 0, halfway: 0, deaths: 0, presses: 0, stickers: [], entries: [] }) satisfies Partial<Player>;
export const freshRound = () => ({ ledLate: null, held: 0, pressing: 0, ignored: 0, choosing: false, tapping: 0 }) satisfies Partial<Player>;

/** One of this round's screens. The player is null in a seat the computer fills. */
export interface Table {
  console: Console;
  seats: (Seat & { player: Player | null; bot: () => number })[];
  /** For races: where to go back to. */
  checkpoints?: Checkpoints<Uint8Array>;
  /** Someone here got to the end of the race. */
  done?: boolean;
}

interface Party {
  players: Player[];
  library: LibraryInfo;
  lobbyOpen: boolean;
  /** Someone is entering their initials. */
  naming: boolean;
  tables: Table[];
  /** Who won each round of this match so far, as lists of player indexes. */
  history: number[][];
}
export const party: Party = { players: [], library: { roms: [], challenges: [], categories: [] }, lobbyOpen: true, naming: false, tables: [], history: [] };
/** ?quick is for trying things out: rounds last five seconds, cards don't stay long, and no scores, votes or stickers are kept. */
export const QUICK = new URLSearchParams(location.search).has('quick');
export const MAX_PLAYERS = 4;
export const COLORS = ['var(--p1)', 'var(--p2)', 'var(--p3)', 'var(--p4)'];
export const LEVELS = ['', 'Easy', 'Medium', 'Hard'];
export const book = new StickerBook(localStorage);
export const records = new Records();
export const RACE = 120; // seconds a race can last
export const presses = new Presses();
export const CONFIRM = BIT.a | BIT.b; // the right and bottom buttons, because controllers disagree on which one is A
export const isBot = (p: Player) => p.device.startsWith('bot');

/** Gives someone a seat, if there's one left. Returns whether there was. */
export function join(device: string, name?: string) {
  if (party.players.length >= MAX_PLAYERS) return false;
  party.players.push({ device, name, ...freshMatch(), ...freshRound(), keeper: new ScoreKeeper({}), hud: newHud() });
  return true;
}
let botCount = 0;
export const addBot = () => join(`bot${botCount++}`);
