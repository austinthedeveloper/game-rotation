// What the server and the pages tell each other.
import type { Challenge, Difficulty, ValueSpec } from './level.ts';
import type { SystemId } from './systems.ts';

/** The round lengths there are, in seconds, and how long a race can last. */
export const ROUND_LENGTHS = [20, 45, 60, 90];
export const RACE_LENGTH = 120;

/** What the pages can get from the game server, at /api/ and the name. */
export interface Getters {
  library: LibraryInfo;
  records: RecordsInfo;
  setup: Check[];
  phones: PhonesInfo;
  /** Chip data in base64, by file name. */
  firmware: Record<string, string>;
}

/** What they can send it, and what it answers. */
export interface Posts {
  /** `added` has the id each score got on the board, or null if it didn't make it. */
  scores: { body: { level: string; seconds: number; scores: NewScore[] }; answer: { added: (string | null)[]; records: RecordsInfo } };
  /** Puts a name on scores that were saved without one. */
  names: { body: { ids: string[]; name: string }; answer: { records: RecordsInfo } };
  /** The buttons pressed for a score that's on a board, to play against. */
  ghosts: { body: { level: string; seconds: number; entry: string; run: number[] }; answer: { kept: boolean } };
  votes: { body: Votes & { level: string }; answer: { records: RecordsInfo } };
  /** Lets phones in, or shuts them out. */
  phones: { body: { on: boolean }; answer: PhonesInfo };
  custom: { body: CustomLevel; answer: SavedLevel };
}

/** What it answers when something went wrong. */
export interface Problem { error: string }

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
export interface LibraryInfo { roms: RomInfo[]; challenges: LevelInfo[] }

/** A level to save, from the studio. `state` is its starting point in base64. */
export interface CustomLevel {
  rom: string;
  group: string;
  title: string;
  goal: string;
  difficulty: Difficulty;
  score?: ValueSpec;
  lives?: ValueSpec;
  state: string;
}

/** A studio level as it's kept in data/custom/. */
export type SavedLevel = Omit<Challenge, 'setup' | 'categories' | 'custom'>;

/** A place on a leaderboard. `at` is when it was set. */
export interface Entry { id: string; name: string; score: number; at: number }
export type NewScore = Pick<Entry, 'name' | 'score'>;
/** The best recorded run on a board, from /ghost/ and the level, and the round length. The run is as rules/recording.ts writes it. */
export interface Ghost { name: string; score: number; run: number[] }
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

// Phones have a server of their own, and talk to it in short messages.

/** Phone to phone server. */
export interface FromPhone { mask?: number; ping?: number }
/** Phone server to phone. `player` is -1 for someone who hasn't joined. */
export interface ToPhone { sorry?: 'code' | 'full' | 'wait'; player?: number; pong?: number }
/** Phone server to the game page, about the phone with a certain number. */
export interface FromPhones { phone?: number; mask?: number; ping?: number; fresh?: boolean; gone?: number }

/** The game page to the phone server: news for the phone with this number. */
export interface ForPhone extends ToPhone { to: number }
