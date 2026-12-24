// Who's playing and what: shared by the lobby, the rounds and the results.
import { BIT } from '../../../shared/buttons.ts';
import { ScoreKeeper } from '../../../shared/challenge.ts';
import type { LibraryInfo } from '../../../shared/api.ts';
import type { Difficulty, Seat } from '../../../shared/level.ts';
import type { Console } from '../devices/console.ts';
import { kindOf, type Device } from '../devices/device.ts';
import { Presses } from '../devices/input.ts';
import { Hud } from '../match/hud.ts';
import { StickerBook, type StickerId } from '../rules/awards.ts';
import type { Checkpoints } from '../rules/checkpoints.ts';
import { Records } from './records.ts';

export interface Player {
  device: Device;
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
export const party: Party = { players: [], library: { roms: [], challenges: [] }, lobbyOpen: true, naming: false, tables: [], history: [] };
export const MAX_PLAYERS = 4;
export const COLORS = ['var(--p1)', 'var(--p2)', 'var(--p3)', 'var(--p4)'];
export const DIFFICULTIES: Record<Difficulty, string> = { 1: 'Easy', 2: 'Medium', 3: 'Hard' };
export const book = new StickerBook(localStorage);
export const records = new Records();
export const presses = new Presses();
export const CONFIRM = BIT.a | BIT.b; // the right and bottom buttons, because controllers disagree on which one is A
export const isBot = (p: Player) => kindOf(p.device) === 'bot';

/** Everyone who isn't a computer player. */
export const people = () => party.players.filter((p) => !isBot(p));
/** A player's place in the list, or -1 for a computer filling a seat. */
export const numberOf = (p: Player | null) => (p ? party.players.indexOf(p) : -1);
/** The same for whoever plays on a device, or -1 for nobody. */
export const playerOn = (device: Device) => party.players.findIndex((p) => p.device === device);

/** Gives someone a seat, if there's one left. Returns whether there was. */
export function join(device: Device, name?: string) {
  if (party.players.length >= MAX_PLAYERS) return false;
  party.players.push({ device, name, ...freshMatch(), ...freshRound(), keeper: new ScoreKeeper({}), hud: new Hud() });
  return true;
}
export function leave(p: Player) { party.players = party.players.filter((o) => o !== p); }
let botCount = 0;
export const addBot = () => join(`bot${botCount++}`);
