// Built-in challenges, matched to ROMs by SHA-1 (copier headers are ignored).
// Field reference: public/js/challenge.js (runSetup, readValue, ScoreKeeper).
// `block` lists buttons players can't use (Start opens quit/save menus in the Mario games).
// `group` is the game shown to players; the rotation spreads rounds across groups.
import { difficulty } from './difficulty.js';
import { rtypeAsteroids, rtypeMines, gradiusDesert, paperboyFarSide } from './recordings.js';

/** Presses one button repeatedly: wait `gap` frames, tap, n times over. */
const tap = (n, button, gap) => Array(n).fill(`${gap} 6:${button}`).join(' ');

// ---------------------------------------------------------------- Super Mario All-Stars + World
const allStars = 'd245e41a2b590f7d63666b0772cbddfb26f254a2';
const toGameSelect = '220 6:start 200 6:start 200';

const smb1 = (id, name, world, level, areaPointer, goal) => ({
  id: `smb1-${id}`, rom: allStars, block: ['start'], group: 'Super Mario Bros.', title: `World ${name}`, goal,
  setup: [
    `${toGameSelect} 6:start 120 6:start 150`,
    { input: '60 6:start 60', hold: { '075f': world, '0760': level, '075c': level, '0750': areaPointer } },
    '205',
  ],
  score: { addr: '07cf', size: 6, format: 'digits', order: 'be' },
  lives: { addr: '075a', size: 1 },
});

const smw = (id, title, level, goal) => ({
  id: `smw-${id}`, rom: allStars, block: ['start'], group: 'Super Mario World', title, goal,
  setup: [
    `${toGameSelect} 6:left 60 6:start 120 6:start 150 150 6:start 40`,
    { input: '30 6:start 230', hold: { '0109': level } },
  ],
  score: { addr: '0f34', size: 3, format: 'int', order: 'le', scale: 10 },
  dead: { addr: '0071', size: 1, in: [9] }, // death animation; the life counter only drops later
  win: { addr: '0100', size: 1, in: [0x0b, 0x0c, 0x0d, 0x0e] }, // left the level alive
  winBonus: 1000,
});

// ---------------------------------------------------------------- Super R-Type
const rtype = (id, title, goal, extra = []) => ({
  id: `rtype-${id}`, rom: '44b0a3b66756b04ebc5753f78613feadb85d6b74', group: 'Super R-Type', title, goal,
  setup: [`${tap(5, 'start', 110)} 150`, ...extra],
  score: { addr: '16e5', size: 4, format: 'bcd', order: 'be' },
  lives: { addr: '16e1', size: 1 },
});

// ---------------------------------------------------------------- Super Empire Strikes Back
/** Inputs that type a password on the game's letter grid, starting from B. Y enters a letter. */
function typePassword(code) {
  const grid = ['BCDFGHJ', 'KLMNPQR', 'STVWXYZ'];
  const steps = [];
  let row = 0;
  let col = 0;
  for (const letter of code) {
    const toRow = grid.findIndex((r) => r.includes(letter));
    const toCol = grid[toRow].indexOf(letter);
    for (; row !== toRow; row += Math.sign(toRow - row)) steps.push(`6:${toRow > row ? 'down' : 'up'} 10`);
    for (; col !== toCol; col += Math.sign(toCol - col)) steps.push(`6:${toCol > col ? 'right' : 'left'} 10`);
    steps.push('6:y 10');
  }
  return steps.join(' ');
}

/**
 * `level` is the game's own level number. A level ends either in a "stage clear" tally that waits for Start, or by
 * cutting straight to a cutscene. Both are caught on their first frame, so neither can interrupt a round.
 */
const empire = (id, title, password, level, goal) => ({
  id: `empire-${id}`, rom: '82bf21e0ba427bcc9c6390bf028dfd76de3c94d3', block: ['start'], group: 'Super Empire Strikes Back', title, goal,
  setup: [`${tap(8, 'start', 110)} 230 6:down 40 6:down 40 6:start 260`, `${typePassword(password)} 6:start 454`],
  score: { addr: '019a', size: 7, format: 'digits', order: 'le', stride: 2 },
  lives: { addr: '01ac', size: 1 },
  win: [
    { addr: '01ba', size: 1, in: [8] }, // stage clear tally
    { addr: '01b8', size: 1, not: [level] }, // moved on to a cutscene or another level
  ],
  winBonus: 1000,
});

// ---------------------------------------------------------------- Final Fight Guy
/**
 * `stage` and `area` are the game's own numbers. Stages 6 and 7 are the bonus rounds. Some areas (subway train and
 * tracks) freeze unless you walk in from the one before, so try a new one before adding it.
 */
const finalFight = (id, title, stage, area, goal, { haggar = false, winBonus = 5000 } = {}) => ({
  id: `finalfight-${id}`, rom: '67646b258d892d7ecbc660a01d4d19d525971801', block: ['start'], group: 'Final Fight Guy', title, goal,
  setup: [
    `${tap(5, 'start', 144)} 60`,
    { input: '6:start 144 6:start 144 6:start 380', hold: { '8b': stage, '8c': area, '8f': haggar ? 1 : 0 } },
  ],
  score: { addr: '0c92', size: 6, format: 'digits', order: 'be' },
  lives: { addr: '2456', size: 1 },
  win: { addr: '008b', size: 1, not: [stage] },
  winBonus,
});

// ---------------------------------------------------------------- Gradius III
const gradius = (id, title, goal, extra = []) => ({
  id: `gradius-${id}`, rom: '7e62203a4198e9404eb7b076802c09786e5a63f4', block: ['start'], group: 'Gradius III', title, goal,
  setup: [`${tap(6, 'start', 144)} 60 ${tap(4, 'a', 114)} 200`, ...extra],
  score: { addr: '1f44', size: 3, format: 'bcd', order: 'le' },
  lives: { addr: '007c', size: 1 },
});

// ---------------------------------------------------------------- Zelda: A Link to the Past
/** There's no score in this game, so kills and rupees pay. The setup skips the intro and hands over the sword. */
const zelda = (id, title, goal, pickStart, walk) => ({
  id: `zelda-${id}`, rom: '6d4f10a8b10e10dbe624cb23cf03b88bb8252973', block: ['start', 'select'], group: 'A Link to the Past', title, goal,
  setup: [
    `${tap(9, 'start', 144)} 60 6:a 60 6:a 60 6:start 200`,
    { input: `6:a 400 ${pickStart} 6:a 500 ${walk}`, hold: { f3c5: 2, f3c6: 0x15, f359: 1 } },
  ],
  score: [
    { addr: '0cfb', size: 1, scale: 100 }, // enemies defeated
    { addr: 'f360', size: 2, order: 'le', scale: 20 }, // rupees
  ],
  dead: { addr: 'f36d', size: 1, in: [0] }, // hearts
});

// ---------------------------------------------------------------- Mortal Kombat 3
/** No score here either: damage pays, a knockout pays a bonus and restarts the fight. `right` is steps from Shang Tsung. */
const mk3 = (id, title, right) => ({
  id: `mk3-${id}`, rom: '58e4e1259a86faaadbc982176e569cb2038dbac5', block: ['start'], group: 'Mortal Kombat 3', title,
  goal: 'Damage scores. Knock them out for a bonus',
  setup: [`${tap(8, 'start', 144)} 300 ${'6:right 40 '.repeat(right)}6:y 300 6:right 60 6:y 1100 ${tap(2, 'start', 60)} 200`],
  damage: { addrs: ['37f6'], scale: 10 },
  dead: { addr: '3634', size: 1, in: [0] },
  win: { addr: '37f6', size: 1, in: [0] },
  winBonus: 1000,
});

/** Two players in one fight. `right` moves player 1 from Shang Tsung, `left` moves player 2 from Liu Kang (or Cyrax, if player 1 is on Liu Kang). */
const versus = (id, [name1, right], [name2, left]) => {
  const [hp1, hp2] = ['3634', '37f6'];
  const seat = (pad, name, own, theirs) => ({
    pad, name, damage: { addrs: [theirs], scale: 10 }, dead: { addr: own, size: 1, in: [0] }, win: { addr: theirs, size: 1, in: [0] },
  });
  return {
    id: `versus-${id}`, rom: '58e4e1259a86faaadbc982176e569cb2038dbac5', block: ['start'], group: 'Mortal Kombat 3: Versus',
    title: `${name1} vs ${name2}`, goal: 'Damage scores. Knock them out for a bonus', pads: 2, pairs: true, winBonus: 1000,
    setup: [
      `${tap(8, 'start', 144)} 300 ${'6:right 40 '.repeat(right)}`,
      { input: `6:start 120 ${'6:left 40 '.repeat(left)}6:y 60`, pads: [2] },
      '6:y 1000',
    ],
    seats: [seat(1, name1, hp1, hp2), seat(2, name2, hp2, hp1)],
  };
};

// ---------------------------------------------------------------- NBA Jam
const nbaJam = (id, title, pickTeam) => ({
  id: `nbajam-${id}`, rom: '1405efa8183ff65b645f8453dcb40b6cad5ddc07', block: ['start'], group: 'NBA Jam', title,
  goal: 'Score as many points as you can',
  setup: [`${tap(13, 'start', 144)} 100 6:down 30 6:b 450 ${pickTeam} 6:a 200 6:start 200 6:start 660`],
  score: { addr: '0ca9', size: 1 },
});

/**
 * Everyone on one court. `seats` says which controller each player holds and which team's points they earn.
 * The game numbers its players 1 and 2 on the left team, 3 and 4 on the right.
 */
const LEFT = { score: { addr: '0ca9', size: 1 } };
const RIGHT = { score: { addr: '0caf', size: 1 } };
const court = (id, title, goal, seats, left, pickTeam, load = 842) => ({
  id: `court-${id}`, rom: '1405efa8183ff65b645f8453dcb40b6cad5ddc07', block: ['start'], group: 'NBA Jam: One Court',
  title: `${title}, ${left}`, goal, pads: 4,
  setup: [
    `${tap(13, 'start', 144)} 300 6:down 30 6:b 480 ${pickTeam}`,
    ...seats.filter((s) => s.pad > 1).map((s) => ({ input: '6:start 90', pads: [s.pad] })),
    { input: `6:a 200 6:start 200 6:start ${load}`, pads: seats.map((s) => s.pad) },
  ],
  seats: seats.map((s) => ({ ...s, name: s.name ?? (s.pad < 3 ? left : 'Knicks') })),
});
const courts = ([key, left, pickTeam, teamLoad]) => [
  court(`4-${key}`, '2 on 2', 'Players 1 and 2 against players 3 and 4',
    [{ pad: 1, ...LEFT }, { pad: 2, ...LEFT }, { pad: 3, ...RIGHT }, { pad: 4, ...RIGHT }], left, pickTeam),
  court(`3-${key}`, '2 on 1', 'Player 3 gets a computer teammate',
    [{ pad: 1, ...LEFT }, { pad: 2, ...LEFT }, { pad: 3, ...RIGHT }], left, pickTeam),
  court(`2-${key}`, '1 on 1', 'You each get a computer teammate',
    [{ pad: 1, ...LEFT }, { pad: 3, ...RIGHT }], left, pickTeam),
  court(`team-${key}`, 'Team Up', 'Same team, against the computer',
    [{ pad: 1, ...LEFT }, { pad: 2, ...LEFT }], left, pickTeam, teamLoad),
];

// ---------------------------------------------------------------- Paperboy 2
/** The game keeps two counters, for deliveries and for vandalism. Both are read off the text on screen. */
const paperboy = (id, title, goal, ride) => ({
  id: `paperboy-${id}`, rom: 'dc9e458d9463877802d4440141186bcafea0eba2', block: ['start'], group: 'Paperboy 2', title, goal,
  setup: [`${tap(3, 'start', 144)} 60 6:a 60 6:up 30 6:a 60 ${tap(3, 'a', 114)} 114`, ...ride],
  score: ['0ee2', '0eee'].map((addr) => ({ addr, size: 6, format: 'digits', zero: 1, stride: 2, align: 'left' })),
  lives: { addr: '0da0', size: 1 },
  maxGain: 100, // the counters roll up in tens; anything bigger is the display being redrawn
});

const challenges = [
  smb1('1-1', '1-1', 0, 0, 0x25, 'Coins, bricks and Goombas. You know this one.'),
  smb1('2-1', '2-1', 1, 0, 0x28, 'Stomp everything that moves'),
  smb1('2-2', '2-2', 1, 1, 0x01, 'Grab coins, dodge Bloopers'),
  smb1('3-1', '3-1', 2, 0, 0x24, 'Watch the Paratroopas'),
  smb1('4-1', '4-1', 3, 0, 0x22, 'Lakitu is overhead'),
  smb1('5-1', '5-1', 4, 0, 0x2a, 'Chain stomps for big points'),
  smb1('6-2', '6-2', 5, 1, 0x23, 'Pipes, pipes, pipes'),
  smb1('8-1', '8-1', 7, 0, 0x30, 'The long one. Good luck.'),
  {
    id: 'lost-levels-1-1', rom: allStars, block: ['start'], group: 'The Lost Levels', title: 'World 1-1',
    goal: 'Avoid the poison mushroom',
    setup: [`${toGameSelect} 6:right 60 6:start 120 6:start 150 6:start 420`],
    score: { addr: '07cf', size: 6, format: 'digits', order: 'be' },
    lives: { addr: '075a', size: 1 },
  },
  {
    id: 'smb3-1-1', rom: allStars, block: ['start'], group: 'Super Mario Bros. 3', title: 'World 1-1',
    goal: 'Get the leaf and rack up points',
    setup: [`${toGameSelect} 6:right 60 6:right 60 6:right 60 6:start 120 6:start 150 6:start 150 6:start 400 8:right 60 8:up 60 6:a 190`],
    score: { addr: '0715', size: 3, format: 'int', order: 'be', scale: 10 },
    lives: { addr: '0736', size: 1 },
  },
  smw('plains', 'Shell Plains', 6, 'Kick shells into everything'),
  smw('sky', 'Cloud Fields', 1, 'Bounce on Paratroopas without landing'),
  smw('bridge', 'Butter Bridge', 12, 'Keep moving, watch the gaps'),
  smw('forest', 'Turning Forest', 5, 'Ride the spinning platforms'),
  smw('cave', 'Dark Cave', 9, 'Hit every block you can reach'),
  smw('sea', 'Deep Sea', 10, 'Swim for coins'),
  smw('logs', 'Log Bridge', 15, 'Run the logs, grab the bonuses'),
  smw('hills', 'Football Hills', 16, 'Slide down slopes for combos'),
  smw('rhino', 'Rhino Valley', 34, 'Stomp the Dino-Rhinos'),
  smw('volcano', 'Rocky Slopes', 36, 'Mind the flames'),
  rtype('launch', 'Launch', 'Shoot everything'),
  rtype('asteroids', 'Asteroid Belt', 'Thread the rocks and keep firing', [rtypeAsteroids]),
  rtype('mines', 'Mine Field', 'Weave through and keep firing', [rtypeMines]),
  empire('ice-cave', 'Ice Cave', 'WDWDWB', 6, 'Fight through the first ice cave'),
  empire('wampa-cave', 'Wampa Cave', 'NSRSCL', 5, 'Wampas in the second cave'),
  empire('rebel-base', 'Rebel Base', 'BHRDHL', 9, 'Ride a Tauntaun through the base'),
  empire('speeder', 'Snowspeeder', 'LDGLTJ', 21, 'Shoot down the speeder bikes'),
  empire('speeder-3d', 'Battle of Hoth', 'HMGPWJ', 10, 'Destroy probe droids and speeder bikes'),
  empire('at-at', 'Inside the AT-AT', 'LLJFBG', 20, 'Fight through the walker'),
  empire('hoth-base', 'Hoth Base', 'WLJWDN', 7, 'Play as Han in the base'),
  empire('dagobah', 'Dagobah', 'GLTTDJ', 12, 'Slash through the swamp'),
  empire('dagobah-2', 'Dagobah, Part 2', 'GJBHNF', 14, 'Deeper into the swamp'),
  empire('ugnaughts', 'Ugnaught Factory', 'PGPNMG', 19, 'Play as Chewbacca in the factory'),
  {
    id: 'ninjaboy-brawl', rom: '4a89c391b8eedf50ba3a03500044ab46f0fd7f8f', group: 'Super Ninja Boy', title: 'Forest Brawl',
    goal: 'Punch with Y. Clear the gang, then do it again.',
    setup: [
      `600 6:start 200 6:start 200 ${tap(31, 'a', 94)} 101`,
      '200:down 150:right 150:left 150:right 250:left',
      `${tap(6, 'a', 60)} 60`,
    ],
    score: { addr: '103d', size: 1, scale: 200 }, // knockouts
    damage: { addrs: ['1347', '1351', '135b', '1365', '136f'], scale: 20 }, // enemy HP, 10 each
    dead: { addr: '1333', size: 1, in: [0] }, // HP
    win: { addr: '104f', size: 1, in: [1] },
    winBonus: 500,
  },
  finalFight('slums', 'Slums', 0, 0, 'Beat up everyone who walks on'),
  finalFight('hideout', 'Slums Hideout', 0, 1, 'Fight your way through the warehouse'),
  finalFight('subway', 'Subway Station', 1, 0, 'Play as Haggar on the platform', { haggar: true }),
  finalFight('west-side', 'West Side', 2, 0, 'Clear the street at night'),
  finalFight('bay-area', 'Bay Area', 4, 0, 'Brawl along the waterfront'),
  finalFight('uptown', 'Up Town', 5, 0, 'Fight through the final stage'),
  finalFight('car', 'Bonus: Wreck the Car', 6, 0, 'Smash the car to pieces', { haggar: true, winBonus: 0 }),
  finalFight('glass', 'Bonus: Smash Room', 7, 0, 'Smash everything hanging in your way', { winBonus: 0 }),
  gradius('launch', 'Launch', 'B shoots, A uses the lit power-up'),
  gradius('desert', 'Sand Dunes', 'B shoots, A uses the lit power-up. Watch for sand dragons', [gradiusDesert]),
  zelda('house', "Link's House", 'Kills pay 100, each rupee pays 20', '', '200:down 200 40:down'),
  zelda('sanctuary', 'Sanctuary Grounds', 'Kills pay 100, each rupee pays 20', '6:down 40', '300:down 330:down'),
  mk3('sindel', 'Sindel', 1),
  mk3('kano', 'Kano', 3),
  mk3('liu-kang', 'Liu Kang', 4),
  nbaJam('suns', 'Phoenix Suns', ''),
  nbaJam('bulls', 'Chicago Bulls', '12:right 80 12:up 80'),
  nbaJam('hornets', 'Charlotte Hornets', '12:up 80 12:up 80 12:right 80 12:down 80'),
  ...courts(['suns', 'Suns', '20', 638]),
  ...courts(['nuggets', 'Nuggets', '12:right 80 12:up 80']),
  versus('sindel-kano', ['Sindel', 1], ['Kano', 1]),
  versus('jax-liu-kang', ['Jax', 2], ['Liu Kang', 0]),
  versus('liu-kang-cyrax', ['Liu Kang', 4], ['Cyrax', 0]),
  paperboy('monday', 'Monday Route', 'Deliver papers with A. Breaking things pays too', ['116']),
  paperboy('far-side', 'Far Side of the Street', 'Deliver papers with A. Breaking things pays too', ['6:a 114 6:a', paperboyFarSide]),
];

export default challenges.map((c) => ({ ...c, difficulty: difficulty[c.id] }));
