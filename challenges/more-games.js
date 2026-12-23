// Built-in challenges for the platformers, Street Fighter, Bomberman and the Tiny Toon games. Same format as index.js.

/** Presses one button repeatedly: wait `gap` frames, tap, n times over. */
export const tap = (n, button, gap) => Array(n).fill(`${gap} 6:${button}`).join(' ');
const byte = (addr) => ({ addr, size: 1 });

// ---------------------------------------------------------------- Donkey Kong Country 1-3
// Bananas are the score. Levels are picked by holding the game's own level number while it loads one.
// "Team" is the games' two-player mode: one screen, two controllers, one Kong each. Tag with Select.
const BANANAS = 'Every banana pays 10';
const TEAM = 'One Kong each: Select tags your partner in. Bananas pay you both';
const kongs = (names, rules) => names.map((name, i) => ({ pad: i + 1, name, ...rules }));

// Team levels start with both Kongs present, so player 2 can be tagged in straight away.
const dkc1Rules = { score: { addr: '0529', size: 1, scale: 10 }, lives: byte('0575') };
const dkc1 = (id, title, level, { team = false } = {}) => ({
  id: `dkc1-${id}${team ? '-team' : ''}`, rom: 'cd606e77ab2034438e06891cd2d067dad69b4d1a', block: ['start'],
  group: `Donkey Kong Country${team ? ': Team' : ''}`, title, goal: team ? TEAM : BANANAS,
  setup: [
    `${team ? `${tap(10, 'start', 144)} 100 6:down 30 6:down 30 6:start 144 6:start` : tap(12, 'start', 144)} 100 6:b 480`,
    { input: '6:b 800', hold: { '3e': level, ...(team && { '0579': 1 }) } },
  ],
  ...(team ? { pads: 2, seats: kongs(['Donkey', 'Diddy'], dkc1Rules) } : dkc1Rules),
});

const dkc2Rules = { score: { addr: '08bc', size: 1, scale: 10 }, lives: byte('08be') };
const dkc2 = (id, title, level, { team = false } = {}) => ({
  id: `dkc2-${id}${team ? '-team' : ''}`, rom: '69d0f91bfd05837b44023e33a6699aa28fca19cb', block: ['start'],
  group: `Donkey Kong Country 2${team ? ': Team' : ''}`, title, goal: team ? TEAM : BANANAS,
  setup: [
    `${tap(8, 'start', 144)} 160 ${team ? '6:down 60 ' : ''}6:b 500 6:b 300`,
    { input: '6:b 900', hold: { d3: level, ...(team && { '08c3': 0x40 }) } },
  ],
  ...(team ? { pads: 2, seats: kongs(['Diddy', 'Dixie'], dkc2Rules) } : dkc2Rules),
});

const dkc3Rules = { score: { addr: '18cb', size: 1, format: 'bcd', scale: 10 }, lives: byte('05d5') };
/** Getting to the first level takes a visit to Wrinkly's cave, then Funky's for a boat. */
const dkc3 = (id, title, level, { team = false } = {}) => ({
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

// ---------------------------------------------------------------- Earthworm Jim 1 and 2
// No score in either, so new ground pays.
const EXPLORE = 'New ground pays, in any direction. Keep moving';
const position = (x, y) => ({
  x: { addr: x, size: 2, order: 'le' }, y: { addr: y, size: 2, order: 'le' }, cell: 32, points: 10,
});

/** `steps` counts back from the last entry in the game's hidden level list; none starts a normal game. */
const ewj1 = (id, title, steps) => ({
  id: `ewj1-${id}`, rom: '3b666f44ea7574caafb9d64cd4d4c74dd3f81a61', block: ['start', 'select'], group: 'Earthworm Jim', title, goal: EXPLORE,
  setup: steps ? [
    `${tap(5, 'start', 144)} 1000 6:start 60 6:left+a 14 6:b 14 6:x 14 6:a 14 6:a 14 6:b 14 6:x 14 6:a 14 6:start 300 6:start 500`,
    `150 ${tap(steps, 'b', 20)} 30 6:start 1000 6:start 1050`,
  ] : [`${tap(5, 'start', 144)} 1000`],
  explore: position('511a', '511c'),
  dead: { addr: '54f5', size: 1, in: [0] }, // the screen fading out, which covers deaths and doors
});

const ewj2 = (id, title, steps, goal = EXPLORE) => ({
  id: `ewj2-${id}`, rom: 'e4446c9f9c541a0d698e00ecbbb553df165a34f6', block: ['start', 'select'], group: 'Earthworm Jim 2', title, goal,
  setup: [
    `${tap(4, 'start', 144)} 900 6:start 60 6:select 14 6:left 14 6:right 14 6:a 14 6:x 14 6:x 14 6:left 14 6:right 200`,
    `${steps ? tap(steps, 'a', 30) : ''} 30 6:start 900`,
  ],
  explore: position('4488', '448a'),
  lives: { addr: '114fc', size: 1 },
});

// ---------------------------------------------------------------- Street Fighter II
// Damage pays. HP reads 255 once someone is knocked out; the copy at x35 holds its last value instead, so it's safe to count.
const FIGHT = 'Damage scores. Knock them out for a bonus';
const sf2 = '7ddcb96e0d9fea94d9370635262ac7c28da85214';
const fighter = (own, theirs) => ({
  damage: { addrs: [`0${theirs}35`], scale: 10 },
  dead: { addr: `0${own}2b`, size: 1, in: [255] },
  win: { addr: `0${theirs}2b`, size: 1, in: [255] },
});
/** `right` is steps along the top row, which starts at Ryu. */
const streetFighter = (id, title, right) => ({
  id: `sf2-${id}`, rom: sf2, block: ['start', 'select'], group: 'Street Fighter II', title, goal: FIGHT,
  setup: [`${tap(4, 'start', 144)} 200 6:start 300 ${'6:right 40 '.repeat(right)}6:b 640`],
  ...fighter('c', 'e'), winBonus: 1000,
});
/** Player 1 picks from Ryu's row, player 2 from Ken's. */
const sf2Versus = (id, [name1, right1], [name2, right2]) => ({
  id: `sf2versus-${id}`, rom: sf2, block: ['start', 'select'], group: 'Street Fighter II: Versus', title: `${name1} vs ${name2}`,
  goal: FIGHT, pads: 2, pairs: true, winBonus: 1000,
  setup: [
    `${tap(4, 'start', 144)} 200 6:down 40 6:start 300 ${'6:right 40 '.repeat(right1)}6:b 60`,
    { input: `${'6:right 40 '.repeat(right2)}6:b 160`, pads: [2] },
    '6:start 420',
  ],
  seats: [{ pad: 1, name: name1, ...fighter('c', 'e') }, { pad: 2, name: name2, ...fighter('e', 'c') }],
});

// ---------------------------------------------------------------- Super Bomberman
const bomberman = '5b99127cb3c60c5ebce11d9b91bd09914ebc53f2';
const bomberScore = (addr) => ({ addr, size: 2, format: 'bcd', order: 'le' });

/** The story mode, from a stage password. With two seats the second player joins in. */
const bomberStory = (id, title, password, { coop = false } = {}) => ({
  id: `bomberman-${id}${coop ? '-coop' : ''}`, rom: bomberman, block: ['start', 'select'],
  group: `Super Bomberman${coop ? ': Co-op' : ''}`, title,
  goal: coop ? 'Clear the stage together. Whoever gets the kill gets the points' : 'Bomb the enemies, then find the exit',
  setup: [
    `${tap(4, 'start', 144)} 200 6:down 40 6:down 40 6:start 200`,
    `${[...password].map((d) => `${tap(Number(d), 'up', 10)} 6:a 14`).join(' ')} 700`,
    ...(coop ? [{ input: '6:start 200', pads: [2] }] : []),
  ],
  ...(coop ? {
    pads: 2,
    dead: { addr: '0d7d', size: 2, stride: 64, in: [0] }, // both players on their last life
    seats: [{ pad: 1, name: 'White', score: bomberScore('0d5c') }, { pad: 2, name: 'Black', score: bomberScore('0d9c') }],
  } : { score: bomberScore('0d5c'), lives: byte('0d7d') }),
});

/** Battle mode, always with four bombers: the computer plays any without a player. */
const ALIVE = ['0d44', '0d84', '0dc4', '0e04']; // 255 while each bomber is in, 0 once they're out
const bomber = (i) => ({
  outlast: { own: ALIVE[i], others: ALIVE.filter((_, j) => j !== i), points: 250 },
  win: { addr: ALIVE[0], size: 4, stride: 64, in: [255 * 256 ** (3 - i)] }, // only this one is left
});
const COLOURS = ['White', 'Black', 'Blue', 'Red'];
const battle = (id, title, stage, people) => ({
  id: `battle-${people}-${id}`, rom: bomberman, block: ['start', 'select'], winText: 'Last one standing!',
  group: `Super Bomberman${people > 1 ? ': Battle' : ''}`, title: `${people > 1 ? '' : 'Battle: '}${title}`,
  goal: `Outlast the others.${people === 4 ? '' : ` The computer plays ${people === 3 ? 'the fourth bomber' : 'the rest'}`}`,
  pads: 4, winBonus: 1000,
  setup: [
    `${tap(4, 'start', 144)} 200 6:down 40 6:start 200 `
      + `${[1, 2, 3, 4].map((p) => (p > 1 ? '6:down 30 ' : '') + (p > people ? '6:right 30 ' : '')).join('')}6:start 200`,
    `6:down 40 ${'6:right 40 '.repeat(stage - 1)}6:start 190`,
  ],
  ...(people > 1 ? {
    dead: { addr: ALIVE[0], size: people, stride: 64, in: [0] }, // no players left, only computers
    seats: COLOURS.slice(0, people).map((name, i) => ({ pad: i + 1, name, ...bomber(i) })),
  } : { ...bomber(0), dead: { addr: ALIVE[0], size: 1, in: [0] } }),
});

// ---------------------------------------------------------------- We're Back!
const wereBack = (id, title, steps, goal = 'Knock out the baddies and grab the pickups') => ({
  id: `wereback-${id}`, rom: '5dfed05ffbdf6565cbfc56becc0a2d432f1a027a', block: ['start', 'select'], group: "We're Back!", title, goal,
  setup: [
    `${tap(6, 'start', 144)} 60 6:left 14 6:right 14 6:left 14 6:right 14 6:select 14 6:a 200`,
    `${tap(steps, 'down', 10)} 20 6:start 500`,
  ],
  score: { addr: 'd6f4', size: 2, format: 'bcd', order: 'le', scale: 100 },
  lives: byte('d6ef'),
});

// ---------------------------------------------------------------- Tiny Toon Adventures: Buster Busts Loose
const buster = (id, title, stage, area) => ({
  id: `buster-${id}`, rom: '04bf92b242ba965c453b6eb13d522afb7db7996b', block: ['start', 'select'], group: 'Buster Busts Loose', title,
  goal: 'Stars pay 100, new ground pays 10. L or R dashes',
  setup: [
    `${tap(5, 'start', 144)} 200 6:start 60`,
    { input: '800', hold: { 68: stage, 94: area } },
    area ? '60 6:start 400' : `60 6:start 200 6:start 200 ${tap(2, 'b', 60)} 60 6:b 400`, // Start skips the chat; one too many pauses
  ],
  score: { addr: '006a', size: 1, scale: 100 },
  explore: { x: { addr: '1902', size: 2, order: 'le' }, cell: 32, points: 10 },
  lives: byte('008e'),
});

// ---------------------------------------------------------------- Tiny Toon Wacky Sports Challenge
/** `event` is its place in the hidden event menu. Characters nobody holds are played by the computer. */
const wacky = (id, title, event, goal, people = 1) => {
  const score = (i) => ({ addr: (0x1877 + 2 * i).toString(16), size: 2, format: 'bcd', order: 'le' });
  return {
    id: `wacky-${people}-${id}`, rom: '8443eb248f64511add665f200ea6fb802101039e', block: ['start', 'select'],
    group: `Tiny Toon Wacky Sports${people > 1 ? ': Party' : ''}`, title, goal, ...(people > 1 && { pads: people }),
    setup: [
      `${tap(5, 'start', 144)} 30 6:start 200 6:start 300 6:start 200 30`,
      ...[4, 3, 2].filter((p) => p <= people).map((p) => ({ input: '6:a 30', pads: [p] })),
      `6:a 60${people % 2 ? ' 40 6:start 60' : ''}`, // the game waits on an empty spot until Start
      { input: '400', hold: { '198d': 1 } },
      `${event ? tap(event, 'down', 20) : ''} 60 6:a 500 6:a 130`,
    ],
    ...(people > 1
      ? { seats: ['Buster', 'Babs', 'Plucky', 'Dizzy'].slice(0, people).map((name, i) => ({ pad: i + 1, name, score: score(i) })) }
      : { score: score(0) }),
  };
};

const team = { team: true };
const coop = { coop: true };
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
  ewj1('junk', 'New Junk City', 0),
  ewj1('lights', 'Who Turned Out the Lights?', 5),
  ewj1('tubes', 'Down the Tubes', 13),
  ewj1('intestinal', 'Intestinal Distress', 19),
  ewj1('heck', 'What the Heck?', 26),
  ewj2('tangerines', 'Anything but Tangerines', 0),
  ewj2('paper', 'Paper Mountains', 2),
  ewj2('meat', 'Meat Kitchen', 4),
  ewj2('soil', "Lorenzo's Soil", 7),
  ewj2('villi', 'The Villi People', 8),
  ewj2('flying', "The Flyin' King", 12),
  streetFighter('ryu', 'Ryu', 0),
  streetFighter('honda', 'E. Honda', 1),
  streetFighter('guile', 'Guile', 3),
  sf2Versus('ryu-ken', ['Ryu', 0], ['Ken', 0]),
  sf2Versus('blanka-chunli', ['Blanka', 2], ['Chun-Li', 1]),
  sf2Versus('guile-dhalsim', ['Guile', 3], ['Dhalsim', 3]),
  bomberStory('1-1', 'Stage 1-1', '5555'),
  bomberStory('2-1', 'Stage 2-1', '0055'),
  bomberStory('4-1', 'Stage 4-1', '6154'),
  battle('normal', 'Normal Zone', 1, 1),
  bomberStory('1-1', 'Stage 1-1', '5555', coop),
  bomberStory('2-1', 'Stage 2-1', '0055', coop),
  ...[2, 3, 4].flatMap((n) => [
    battle('normal', 'Normal Zone', 1, n), battle('bomb', 'Bomb Zone', 3, n), battle('belt', 'Belt Zone', 5, n),
  ]),
  wereBack('manhattan', 'Manhattan', 1),
  wereBack('subway', 'Subway', 3),
  wereBack('parade', 'Thanksgiving Parade', 7),
  wereBack('balloons', 'Balloon Blow-Out', 9),
  wereBack('park', 'Central Park', 11),
  wereBack('zoo', 'Zoo', 13),
  wereBack('circus', 'Outside the Circus', 16),
  buster('school', 'Acme Looniversity', 0, 0),
  buster('west', 'Western Town', 1, 0),
  buster('saloon', 'Saloon', 1, 1),
  buster('mansion', 'Spook Mansion', 2, 0),
  buster('space', 'Space Opera', 5, 0),
  ...[1, 2, 3, 4].flatMap((n) => [
    wacky('icecream', 'Ice Cream Throw', 0, 'Throw ice cream at Montana Max, not at the X', n),
    wacky('obstacle-1', 'Obstacle Course 1', 4, 'Race through, grab the goodies, dodge the holes', n),
    wacky('obstacle-3', 'Obstacle Course 3', 6, 'Race through, grab the goodies, dodge the holes', n),
    wacky('ski', 'Skiing', 9, 'Ski through the flags', n),
  ]),
  wacky('birdman', 'Birdman Contest', 8, 'Keep flapping'),
];
