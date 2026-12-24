// What kind of game each one is, for the filter in the lobby. A game can have several.
// A variant such as "Super Mario Kart: Battle Mode" shares its game's categories unless it has a line of its own.
// Shared-screen levels are also Multiplayer, without having to say so here.
import type { Level } from '../shared/types.ts';

export const CATEGORIES = ['Multiplayer', 'Platformer', 'Racing', 'Race to the end', 'Fighting', 'Beat \'em up', 'Shooter', 'Sports', 'Adventure', 'Arcade', 'Party'] as const;
export type Category = (typeof CATEGORIES)[number];

const games: Record<string, Category[]> = {
  'ACME All-Stars': ['Sports'],
  'Aladdin': ['Platformer'],
  'A Link to the Past': ['Adventure'],
  'Altered Beast': ['Beat \'em up'],
  'Arcade Classics': ['Arcade', 'Shooter'],
  'Arcade Classics: Versus': ['Arcade', 'Sports'],
  'Buster Busts Loose': ['Platformer'],
  'Castle of Illusion': ['Platformer'],
  'Dashin\' Desperadoes': ['Platformer', 'Racing'],
  'Donkey Kong Country 2': ['Platformer'],
  'Donkey Kong Country 3': ['Platformer'],
  'Donkey Kong Country': ['Platformer'],
  'Dynamite Headdy': ['Platformer', 'Shooter'],
  'Earthworm Jim 2': ['Platformer', 'Shooter'],
  'Earthworm Jim': ['Platformer', 'Shooter'],
  'Final Fight Guy': ['Beat \'em up'],
  'Golden Axe': ['Beat \'em up'],
  'Golden Axe II': ['Beat \'em up'],
  'Golden Axe III': ['Beat \'em up'],
  'Gradius III': ['Shooter'],
  'Gunstar Heroes': ['Shooter', 'Platformer'],
  'Mean Bean Machine': ['Party', 'Arcade'],
  'Mega Bomberman': ['Party'],
  'Micro Machines 2': ['Racing', 'Party'],
  'Mortal Kombat 3': ['Fighting'],
  'NBA Jam': ['Sports'],
  'Paperboy 2': ['Arcade'],
  'Ristar': ['Platformer'],
  'Rocket Knight Adventures': ['Platformer'],
  'Snow Bros': ['Arcade', 'Platformer'],
  'Sonic 3D Blast': ['Platformer'],
  'Sonic & Knuckles': ['Platformer'],
  'Sonic Spinball': ['Arcade'],
  'Sonic the Hedgehog 2': ['Platformer'],
  'Sonic the Hedgehog 2: Versus': ['Platformer', 'Racing'],
  'Sonic the Hedgehog 3': ['Platformer'],
  'Sonic the Hedgehog 3: Versus': ['Platformer', 'Racing'],
  'Sonic the Hedgehog': ['Platformer'],
  'Street Fighter II': ['Fighting'],
  'Streets of Rage 2': ['Beat \'em up'],
  'Streets of Rage 2: Versus': ['Beat \'em up', 'Fighting'],
  'Sunset Riders': ['Shooter'],
  'Super Bomberman': ['Party'],
  'Super Empire Strikes Back': ['Platformer', 'Shooter'],
  'Super Mario Bros. 3': ['Platformer'],
  'Super Mario Bros.': ['Platformer'],
  'Super Mario Kart: Battle Mode': ['Racing', 'Party'],
  'Super Mario Kart': ['Racing'],
  'Super Mario World': ['Platformer'],
  'Super Ninja Boy': ['Beat \'em up', 'Adventure'],
  'Super R-Type': ['Shooter'],
  'Super Smash TV': ['Shooter', 'Arcade'],
  'The Hyperstone Heist': ['Beat \'em up'],
  'The Lost Levels': ['Platformer'],
  'Tiny Toon Wacky Sports': ['Sports', 'Party'],
  'ToeJam & Earl 2': ['Platformer', 'Adventure'],
  'Vectorman': ['Platformer', 'Shooter'],
  'We\'re Back!': ['Platformer'],
  'World of Illusion': ['Platformer'],
};

/** The categories of a challenge, in the order the lobby lists them. */
export function categoriesOf({ group, seats, finish }: Pick<Level, 'group' | 'seats' | 'finish'>): Category[] {
  const own = games[group] ?? games[group.split(': ')[0]] ?? [];
  return CATEGORIES.filter((c) => own.includes(c) || (c === 'Multiplayer' && seats) || (c === 'Race to the end' && finish));
}
