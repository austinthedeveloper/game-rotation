// Shorthand shared by the game files.

/** Presses one button repeatedly: wait `gap` frames, tap, n times over. */
export const tap = (n, button, gap) => Array(n).fill(`${gap} 6:${button}`).join(' ');

/** A one-byte value at a memory address. */
export const byte = (addr) => ({ addr, size: 1 });

/** A two-byte whole number stored the Genesis way round. */
export const word = (addr) => ({ addr, size: 2, order: 'be' });
