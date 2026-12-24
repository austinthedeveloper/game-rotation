// Who's playing and what: shared by the lobby, the rounds and the results.
import { StickerBook } from './awards.js';
import { BIT } from './emulator.js';
import { Presses } from './input.js';
import { Records } from './records.js';

export const party = {
  players: [], // { device, total, console, keeper, ... }
  library: { roms: [], challenges: [] },
  lobbyOpen: true,
  naming: false, // someone is entering their initials
  tables: [], // this round's screens: { console, seats: [{ pad, player, bot }] }, player is null for a computer stand-in
  history: [], // who won each round of this match so far, as lists of player indexes
};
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
export const isBot = (p) => p.device.startsWith('bot');
let botCount = 0;
export const addBot = () => { if (party.players.length < MAX_PLAYERS) party.players.push({ device: `bot${botCount++}` }); };
