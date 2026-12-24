// Controller buttons go by their SNES names, whichever console is running.
export const BUTTONS = ['b', 'y', 'select', 'start', 'up', 'down', 'left', 'right', 'a', 'x', 'l', 'r'] as const;
export type Button = (typeof BUTTONS)[number];

/** The bit that stands for each button in a mask of the ones being held. */
export const BIT = Object.fromEntries(BUTTONS.map((name, i) => [name, 1 << i])) as Record<Button, number>;

export const isButton = (name: string): name is Button => name in BIT;
