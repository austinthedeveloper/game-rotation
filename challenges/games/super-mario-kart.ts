// Super Mario Kart
import { byte, zero } from '../helpers.ts';
import type { Level } from '../../shared/level.ts';

const kart = { rom: '47e103d8398cf5b7cbb42b95df3a3c270691163b', firmware: 'dsp1b', block: ['start', 'select'], bot: { move: 'left right none none none', press: 'a none', always: 'b' } } satisfies Partial<Level>;
const [MARIO, GHOST, DONUT, CHOCO, VANILLA, KOOPA, BOWSER, RAINBOW] = [2, 0, 4, 6, 8, 10, 12, 14]; // scenery
const PLAYERS = ['Mario', 'Luigi'];
const onTrack = (track: number, scenery: number) => ({ '0124': track, '0126': scenery });

// ---------------------------------------------------------------- Races
// No score, so distance pays. The game splits each lap into short stretches to know who's ahead.
// Its lap counter reads 128 on lap 1, and 133 once all five are done.
const driving = (pad: number) => ({
  race: { lap: `1${pad - 1}c1`, spot: `1${pad - 1}c0`, spots: '0148', points: 10 },
  win: { ...byte(`1${pad - 1}c1`), in: [133] },
});
// Always the two-player split screen: with one player, the game fills the bottom half with a map.
const race = (id: string, title: string, track: number, scenery: number): Level => ({
  id: `kart-${id}`, ...kart, group: 'Super Mario Kart', title,
  goal: 'Distance pays 10 a stretch, so keep moving the right way. A uses items',
  winBonus: 1000, winText: 'Finished!', pads: 2, pairs: true, solo: true,
  setup: [
    '600 6:start 180 6:down 40 4*(6:b 60) 140 6:b 400',
    { input: '6:b 120 6:b 200', pads: [2] },
    '6:b 200',
    { input: '6:b 420', hold: onTrack(track, scenery) },
    '150',
  ],
  seats: PLAYERS.map((name, i) => ({ pad: i + 1, name, ...driving(i + 1) })),
});

// ---------------------------------------------------------------- Battle Mode
const BALLOONS = ['0d4c', '0d4e'];
const battle = (course: number, title: string): Level => ({
  id: `kart-battle-${course}`, ...kart, group: 'Super Mario Kart: Battle Mode', title,
  goal: 'Drive over ? tiles for items, A uses them. Pop all three balloons',
  pads: 2, pairs: true, winBonus: 1000, winText: 'Winner!',
  setup: [
    '600 6:start 180 6:down 40 6:b 60 6:down 40 6:down 40 3*(6:b 60) 140 6:b 400',
    { input: '6:b 120 6:b 200', pads: [2] },
    `6:b 200 ${course > 1 ? `6:y 90 ${course - 1}*(6:down 40) ` : ''}6:b 200 6:b 400`,
    { input: '10', hold: Object.fromEntries(BALLOONS.map((addr) => [addr, 3])) }, // the game only fills these in at the first hit
  ],
  seats: PLAYERS.map((name, i) => ({
    pad: i + 1, name, damage: { addrs: [BALLOONS[1 - i]], scale: 250 }, win: zero(BALLOONS[1 - i]),
  })),
});

export default [
  race('mario-1', 'Mario Circuit 1', 0x07, MARIO),
  race('donut-1', 'Donut Plains 1', 0x13, DONUT),
  race('ghost-1', 'Ghost Valley 1', 0x10, GHOST),
  race('bowser-1', 'Bowser Castle 1', 0x11, BOWSER),
  race('choco-1', 'Choco Island 1', 0x12, CHOCO),
  race('koopa-1', 'Koopa Beach 1', 0x0d, KOOPA),
  race('vanilla-1', 'Vanilla Lake 1', 0x0c, VANILLA),
  race('rainbow', 'Rainbow Road', 0x05, RAINBOW),
  battle(1, 'Battle Course 1'),
  battle(2, 'Battle Course 2'),
  battle(3, 'Battle Course 3'),
  battle(4, 'Battle Course 4'),
] satisfies Level[];
