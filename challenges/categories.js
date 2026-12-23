// What kind of game each one is, for the filter in the lobby. A game can have several.
// A variant such as "Super Mario Kart: Battle Mode" shares its game's categories unless it has a line of its own.
// Shared-screen levels are also Multiplayer, without having to say so here.
export const CATEGORIES = ['Multiplayer', 'Platformer', 'Racing', 'Race to the end', 'Fighting', 'Beat \'em up', 'Shooter', 'Sports', 'Adventure', 'Arcade', 'Party'];

const games = {
  'A Link to the Past': ['Adventure'],
  'Altered Beast': ['Beat \'em up'],
  Animaniacs: ['Platformer'],
  'Arcade Classics': ['Arcade', 'Shooter'],
  'Arcade Classics: Versus': ['Arcade', 'Sports'],
  'Buster Busts Loose': ['Platformer'],
  'Donkey Kong Country': ['Platformer'],
  'Donkey Kong Country 2': ['Platformer'],
  'Donkey Kong Country 3': ['Platformer'],
  'Earthworm Jim': ['Platformer', 'Shooter'],
  'Earthworm Jim 2': ['Platformer', 'Shooter'],
  'Final Fight Guy': ['Beat \'em up'],
  'Golden Axe': ['Beat \'em up'],
  'Golden Axe II': ['Beat \'em up'],
  'Golden Axe III': ['Beat \'em up'],
  'Gradius III': ['Shooter'],
  'Mortal Kombat 3': ['Fighting'],
  'NBA Jam': ['Sports'],
  'Paperboy 2': ['Arcade'],
  'Sonic 3D Blast': ['Platformer'],
  'Sonic Spinball': ['Arcade'],
  'Sonic the Hedgehog': ['Platformer'],
  'Sonic the Hedgehog 2': ['Platformer'],
  'Sonic the Hedgehog 2: Versus': ['Platformer', 'Racing'],
  'Sonic the Hedgehog 3': ['Platformer'],
  'Sonic the Hedgehog 3: Versus': ['Platformer', 'Racing'],
  'Street Fighter II': ['Fighting'],
  'Super Bomberman': ['Party'],
  'Super Empire Strikes Back': ['Platformer', 'Shooter'],
  'Super Mario Bros.': ['Platformer'],
  'Super Mario Bros. 3': ['Platformer'],
  'Super Mario Kart': ['Racing'],
  'Super Mario Kart: Battle Mode': ['Racing', 'Party'],
  'Super Mario World': ['Platformer'],
  'Super Ninja Boy': ['Beat \'em up', 'Adventure'],
  'Super R-Type': ['Shooter'],
  'The Lost Levels': ['Platformer'],
  'Tiny Toon Wacky Sports': ['Sports', 'Party'],
  'We\'re Back!': ['Platformer'],
};

/** The categories of a challenge, in the order the lobby lists them. */
export function categoriesOf({ group, seats, finish }) {
  const own = games[group] ?? games[group.split(': ')[0]] ?? [];
  return CATEGORIES.filter((c) => own.includes(c) || (c === 'Multiplayer' && seats) || (c === 'Race to the end' && finish));
}
