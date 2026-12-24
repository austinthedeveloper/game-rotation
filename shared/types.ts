// The level format, and what the server and the pages tell each other.
import type { Button } from './buttons.ts';
import type { SystemId } from './systems.ts';

/** A number in the console's memory. See readValue in challenge.ts. */
export interface ValueSpec {
  /** Hex, counted from the start of the console's work RAM. */
  addr: string;
  /** Bytes, or digits when that's the format. */
  size: number;
  /** `int` is plain binary and the default, `bcd` two decimal digits a byte, `digits` one digit a byte. */
  format?: 'int' | 'bcd' | 'digits';
  /** `le` puts the lowest byte first. The default is highest first. */
  order?: 'le' | 'be';
  /** What to multiply it by. */
  scale?: number;
  /** For digits: the byte that means "0". */
  zero?: number;
  /** Bytes from one digit or byte to the next, such as 2 when a game keeps one digit per 16-bit word. */
  stride?: number;
  /** For digits that start at addr and end at the first non-digit, like text on screen. */
  align?: 'left';
}

/** Met when the number is one of `in`, or none of `not`. */
export type Rule = ValueSpec & ({ in: number[]; not?: never } | { not: number[]; in?: never });

/** Pays `scale` points for each point that bytes such as enemy HP fall. */
export interface Damage {
  addrs: string[];
  scale: number;
  /**
   * When two players fight the same enemies, pays only whoever stands closest: `own` and `others` are the players' two-byte
   * x positions, and `offset` is how far an enemy's x is from its HP byte.
   */
  near?: { own: string; others: string[]; offset: number };
}

/**
 * For games without a score. Pays `points` for each new square of the level reached, `cell` pixels wide. A square only pays once
 * a round, so dying and running back earns nothing.
 */
export interface Explore {
  x: ValueSpec;
  y?: ValueSpec;
  /** A number, such as the act or lap, that makes the same ground count as new. */
  area?: ValueSpec;
  cell: number;
  points: number;
}

/**
 * For lap races. Bytes holding the lap, the stretch of track the player is on and how many stretches a lap has. Pays for each
 * stretch gained past the furthest so far.
 */
export interface LapRace { lap: string; spot: string; spots: string; points: number }

/**
 * A race to the end of a level. Points are how far along the player is, up to 1000, and then more the sooner they finish. That's
 * at `to`, or when `when` is met. No other scoring counts.
 */
export interface Finish {
  /** Where the player is. A list is added up. */
  x: ValueSpec | ValueSpec[];
  to: number;
  when?: Rule;
}

/** Bytes that turn 0 when a player is out. Pays for each rival who goes out before you. */
export interface Outlast { own: string; others: string[]; points: number }

/** How a player earns points, and what counts as dying or winning. */
export interface Scoring {
  /** Several scores all pay. */
  score?: ValueSpec | ValueSpec[];
  lives?: ValueSpec;
  dead?: Rule;
  /** Any of a list counts. */
  win?: Rule | Rule[];
  winBonus?: number;
  /** A bigger jump than this isn't an award, but the display being redrawn. */
  maxGain?: number;
  damage?: Damage;
  explore?: Explore;
  race?: LapRace;
  finish?: Finish;
  outlast?: Outlast;
}

/** Someone's place on a shared screen, with their own scoring. */
export interface Seat extends Scoring {
  /** Which controller they hold, from 1. */
  pad: number;
  name?: string;
}

/** How a computer player behaves. See bot.ts. */
export interface BotStyle { move?: string; press?: string; always?: string }

/**
 * Inputs to play from power-on: a script such as "300 6:start 60", or one with more to it. `hold` forces bytes of memory, by hex
 * address, while it runs, which is how levels are picked. `pads` says which controllers press the buttons, the first if left out.
 */
export type SetupStep = string | { input: string; hold?: Record<string, number>; pads?: number[] };

/** What difficulty.ts rates levels as: easy, medium or hard. */
export type Difficulty = 1 | 2 | 3;

/** A level as the files in challenges/games/ write it. */
export interface Level extends Scoring {
  id: string;
  /** SHA-1 of the ROM, ignoring a copier header. `npm run tool scripts/roms.ts` lists yours. */
  rom: string;
  /** SNES if left out. */
  system?: SystemId;
  /** The game shown to players. The rotation spreads rounds across groups. */
  group: string;
  title: string;
  goal: string;
  setup: SetupStep[];
  /** Moves buttons, so jump and attack feel alike in every game: see playerButtons in challenge.ts. */
  buttons?: Partial<Record<Button, Button>>;
  /** Buttons players can't use, such as Start where it opens a menu that could quit the level. */
  block?: Button[];
  /** Controllers plugged in, when a level needs more than one. */
  pads?: number;
  /** Who sits where on a shared screen. */
  seats?: Seat[];
  /** A two-seat level that three or four players can play as two separate fights. */
  pairs?: boolean;
  /** A level for pairs that one player can play too, against the computer. */
  solo?: boolean;
  /** Shown on a win, instead of "Cleared!". */
  winText?: string;
  /** How computer players behave here, if the usual run-right-and-mash won't do. */
  bot?: BotStyle;
  /** Chip data the cartridge needs, see firmware/README.md. */
  firmware?: string;
}

/** A level with everything filled in. */
export interface Challenge extends Level {
  system: SystemId;
  categories: string[];
  difficulty: Difficulty;
  /** How much to turn the game up or down. Levels from the studio don't have one. */
  volume?: number;
  /** Made in the studio. */
  custom?: boolean;
}

/** A level as the pages know it. */
export interface LevelInfo extends Omit<Challenge, 'setup'> {
  /** Its starting point has been prepared. */
  ready: boolean;
  /** Chip data it's waiting for. */
  missing?: string;
  /** Why its starting point couldn't be prepared. */
  error?: string;
}

/** A game the player has. `challenges` is how many levels there are for it. */
export interface RomInfo { id: string; system: SystemId; name: string; challenges: number }

/** The answer from /api/library. */
export interface LibraryInfo { roms: RomInfo[]; challenges: LevelInfo[]; categories: string[] }

/** A level saved in the studio. `state` is its starting point in base64. */
export interface CustomLevel {
  rom: string;
  group: string;
  title: string;
  goal: string;
  difficulty: number;
  score?: ValueSpec;
  lives?: ValueSpec;
  state: string;
}

/** A place on a leaderboard. `at` is when it was set. */
export interface Entry { id: string; name: string; score: number; at: number }
export interface Votes { up: number; down: number }

/** The answer from /api/records. Boards go by "level:seconds" and are sorted best first. Votes go by level. */
export interface RecordsInfo { boards: Record<string, Entry[]>; votes: Record<string, Votes> }

/** The answer from /api/phones. */
export interface PhonesInfo { on: boolean; port: number; code: string; addresses: string[]; connected: number }

export type Status = 'ok' | 'problem' | 'look' | 'optional' | 'busy';

/** One thing the Setup page reports on. The status `look` means it works, but something is off. */
export interface Check {
  id: string;
  title: string;
  status: Status;
  found: string;
  list?: { name: string; note: string; bad?: boolean; missing?: boolean }[];
  steps?: string[];
  /** Tuck the list away until it's asked for. */
  folded?: boolean;
  /** For levels: whether there's anything to play yet. */
  playable?: boolean;
}

/** Phone to phone server. */
export interface FromPhone { mask?: number; ping?: number }
/** Phone server to phone. `player` is -1 for someone who hasn't joined. */
export interface ToPhone { sorry?: 'code' | 'full' | 'wait'; player?: number; pong?: number }
/** Phone server to the game page, about the phone with a certain number. */
export interface FromPhones { phone?: number; mask?: number; ping?: number; fresh?: boolean; gone?: number }
