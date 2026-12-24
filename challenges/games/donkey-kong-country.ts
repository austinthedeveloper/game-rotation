// Donkey Kong Country 1-3
import { byte, tap } from '../helpers.ts';
import type { Level, Scoring, Seat } from '../../shared/level.ts';

// Bananas are the score. Levels are picked by holding the game's own level number while it loads one.
// "Team" is the games' two-player mode: one screen, two controllers, one Kong each. Tag with Select.
const BANANAS = 'Every banana pays 10';
const TEAM = 'One Kong each: Select tags your partner in. Bananas pay you both';
const kongs = (names: string[], rules: Scoring): Seat[] => names.map((name, i: number) => ({ pad: i + 1, name, ...rules }));

// Team levels start with both Kongs present, so player 2 can be tagged in straight away.
const dkc1Rules: Scoring = { score: { addr: '0529', size: 1, scale: 10 }, lives: byte('0575') };
const dkc1 = (id: string, title: string, level: number, { team = false } = {}): Level => ({
  id: `dkc1-${id}${team ? '-team' : ''}`, rom: 'cd606e77ab2034438e06891cd2d067dad69b4d1a', block: ['start'],
  group: `Donkey Kong Country${team ? ': Team' : ''}`, title, goal: team ? TEAM : BANANAS,
  setup: [
    `${team ? `${tap(10, 'start', 144)} 100 6:down 30 6:down 30 6:start 144 6:start` : tap(12, 'start', 144)} 100 6:b 480`,
    { input: '6:b 800', hold: { '3e': level, ...(team && { '0579': 1 }) } },
  ],
  ...(team ? { pads: 2, seats: kongs(['Donkey', 'Diddy'], dkc1Rules) } : dkc1Rules),
});

const dkc2Rules: Scoring = { score: { addr: '08bc', size: 1, scale: 10 }, lives: byte('08be') };
const dkc2 = (id: string, title: string, level: number, { team = false } = {}): Level => ({
  id: `dkc2-${id}${team ? '-team' : ''}`, rom: '69d0f91bfd05837b44023e33a6699aa28fca19cb', block: ['start'],
  group: `Donkey Kong Country 2${team ? ': Team' : ''}`, title, goal: team ? TEAM : BANANAS,
  setup: [
    `${tap(8, 'start', 144)} 160 ${team ? '6:down 60 ' : ''}6:b 500 6:b 300`,
    { input: '6:b 900', hold: { d3: level, ...(team && { '08c3': 0x40 }) } },
  ],
  ...(team ? { pads: 2, seats: kongs(['Diddy', 'Dixie'], dkc2Rules) } : dkc2Rules),
});

const dkc3Rules: Scoring = { score: { addr: '18cb', size: 1, format: 'bcd', scale: 10 }, lives: byte('05d5') };
/** Getting to the first level takes a visit to Wrinkly's cave, then Funky's for a boat. */
const dkc3 = (id: string, title: string, level: number, { team = false } = {}): Level => ({
  id: `dkc3-${id}${team ? '-team' : ''}`, rom: 'd737e90d91dba8620fd5c2985eb6ff2cda7f23f9', block: ['start'],
  group: `Donkey Kong Country 3${team ? ': Team' : ''}`, title, goal: team ? TEAM : BANANAS,
  setup: [
    ...(team ? [
      `${tap(11, 'start', 144)} 100 6:right 60 6:b 100 6:start 200`, // each player confirms a name
      { input: '6:start 260', pads: [2] },
      `6:b 1500 ${tap(2, 'b', 90)} 1000`,
    ] : [`${tap(11, 'start', 144)} 100 6:b 100 6:start 500 6:b 60 120:left 60 120:up 60 6:b 500`]),
    `300:right 60 6:b 500 ${tap(14, 'b', 90)} 500 300:right+down 200:right 6:b 300 6:b 500 40`,
    { input: '6:b 180', hold: { c0: level } },
    '300',
  ],
  ...(team ? { pads: 2, seats: kongs(['Dixie', 'Kiddy'], dkc3Rules) } : dkc3Rules),
});

const team = { team: true };
export default [
  dkc1('jungle', 'Jungle Hijinxs', 0x16),
  dkc1('ropey', 'Ropey Rampage', 0x0c),
  dkc1('reptile', 'Reptile Rumble', 0x01),
  dkc1('coral', 'Coral Capers', 0xbf),
  dkc1('snow', 'Snow Slopes', 0x24),
  dkc1('forest', 'Forest', 0xa5),
  dkc1('jungle', 'Jungle Hijinxs', 0x16, team),
  dkc1('ropey', 'Ropey Rampage', 0x0c, team),
  dkc1('coral', 'Coral Capers', 0xbf, team),
  dkc2('pirate', 'Pirate Panic', 0x03),
  dkc2('mainbrace', 'Mainbrace Mayhem', 0x0c),
  dkc2('gangplank', 'Gangplank Galley', 0x04),
  dkc2('lockjaw', "Lockjaw's Locker", 0x15),
  dkc2('topsail', 'Topsail Trouble', 0x0b),
  dkc2('lava', 'Lava Caves', 0x07),
  dkc2('pirate', 'Pirate Panic', 0x03, team),
  dkc2('gangplank', 'Gangplank Galley', 0x04, team),
  dkc2('lockjaw', "Lockjaw's Locker", 0x15, team),
  dkc3('limbo', 'Lakeside Limbo', 0x25),
  dkc3('mill', 'The Mill', 0x28),
  dkc3('snow', 'Snowy Hills', 0x2b),
  dkc3('tree', 'Inside the Tree', 0x30),
  dkc3('riverside', 'Riverside', 0x32),
  dkc3('reef', 'Coral Reef', 0x35),
  dkc3('waterfall', 'Waterfall Cliffs', 0x38),
  dkc3('factory', 'Factory Floor', 0x3b),
  dkc3('limbo', 'Lakeside Limbo', 0x25, team),
  dkc3('snow', 'Snowy Hills', 0x2b, team),
  dkc3('riverside', 'Riverside', 0x32, team),
] satisfies Level[];
