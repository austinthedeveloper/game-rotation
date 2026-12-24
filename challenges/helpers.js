// Shorthand shared by the game files.

/** Presses one button repeatedly: wait `gap` frames, tap, n times over. */
export const tap = (n, button, gap) => Array(n).fill(`${gap} 6:${button}`).join(' ');

/** A one-byte value at a memory address. */
export const byte = (addr) => ({ addr, size: 1 });

/** A two-byte whole number stored the Genesis way round. */
export const word = (addr) => ({ addr, size: 2, order: 'be' });

/** A four-byte whole number stored the Genesis way round. `scale` turns it into points. */
export const long = (addr, scale) => ({ addr, size: 4, order: 'be', ...(scale && { scale }) });

/** A score kept as two decimal digits a byte, first digits first. */
export const bcd = (addr, size = 4, scale) => ({ addr, size, format: 'bcd', order: 'be', ...(scale && { scale }) });

/** True once a byte is zero: out of lives, or an opponent out of health. For `dead` and `win`. */
export const zero = (addr) => ({ ...byte(addr), in: [0] });

/** A setup step that both players press together. */
export const both = (input, hold) => ({ input, pads: [1, 2], ...(hold && { hold }) });

/** Jump on B and attack on Y, for Genesis games that jump on C and attack on B. What's on A there, often a special, goes on A. */
export const ACTION = { b: 'a', y: 'b', a: 'y', x: 'y' };

/** What Genesis levels start with. Start is blocked because it pauses. */
export const genesis = (rom, buttons = ACTION) => ({ system: 'genesis', rom, block: ['start'], buttons });
