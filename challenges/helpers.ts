// Shorthand shared by the game files.
import type { Button } from '../shared/buttons.ts';
import type { Level, Rule, SetupStep, ValueSpec } from '../shared/level.ts';

/** Presses one button repeatedly: wait `gap` frames, tap, n times over. */
export const tap = (n: number, button: Button, gap: number) => Array(n).fill(`${gap} 6:${button}`).join(' ');

/** A one-byte value at a memory address. */
export const byte = (addr: string): ValueSpec => ({ addr, size: 1 });

/** A two-byte whole number stored the Genesis way round. */
export const word = (addr: string): ValueSpec => ({ addr, size: 2, order: 'be' });

/** A four-byte whole number stored the Genesis way round. `scale` turns it into points. */
export const long = (addr: string, scale?: number): ValueSpec => ({ addr, size: 4, order: 'be', ...(scale && { scale }) });

/** A score kept as two decimal digits a byte, first digits first. */
export const bcd = (addr: string, size = 4, scale?: number): ValueSpec => ({ addr, size, format: 'bcd', order: 'be', ...(scale && { scale }) });

/** The same the SNES way round: last digits first. */
export const bcdLe = (addr: string, size = 4, scale?: number): ValueSpec => ({ ...bcd(addr, size, scale), order: 'le' });

/** A two-byte whole number stored the SNES way round. */
export const wordLe = (addr: string, scale?: number): ValueSpec => ({ addr, size: 2, order: 'le', ...(scale && { scale }) });

/** True once a byte is zero: out of lives, or an opponent out of health. For `dead` and `win`. */
export const zero = (addr: string): Rule => ({ ...byte(addr), in: [0] });

/** A setup step that both players press together. */
export const both = (input: string, hold?: Record<string, number>): SetupStep => ({ input, pads: [1, 2], ...(hold && { hold }) });

/** A setup step that only player 2 presses. */
export const second = (input: string): SetupStep => ({ input, pads: [2] });

/** Jump on B and attack on Y, for Genesis games that jump on C and attack on B. What's on A there, often a special, goes on A. */
export const ACTION: Level['buttons'] = { b: 'a', y: 'b', a: 'y', x: 'y' };

/** What Genesis levels start with. Start is blocked because it pauses. */
export const genesis = (rom: string, buttons = ACTION) => ({ system: 'genesis', rom, block: ['start'], buttons }) satisfies Partial<Level>;
