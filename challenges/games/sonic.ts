// Sonic the Hedgehog 1 to 3. The zone and act are two bytes, held while the game starts a level.
// Enemies are few, so new ground and rings pay as well as the score on screen.
import { both, byte, long, word, zero } from '../helpers.ts';
import type { Level, Scoring, Seat } from '../../shared/level.ts';

const GOAL = 'Cover new ground, grab rings and bop enemies';
const sonic = { system: 'genesis', block: ['start'], bot: { move: 'right right right right right right left down', press: 'b b none none' } } satisfies Partial<Level>;
const zoneAndAct = word('fe10');
const score = (addr: string) => long(addr, 10);
const rings = (addr: string) => ({ ...word(addr), scale: 10 });
const ground = (x: string, area = zoneAndAct) => ({ x: word(x), area, cell: 256, points: 50 });
const run = (x: string, state: string): Scoring => ({
  score: [score('fe26'), rings('fe20')], maxGain: 10000, explore: ground(x), dead: { ...byte(state), in: [6, 8] },
});

const sonic1 = (id: string, title: string, zone: number): Level => ({
  ...sonic, id: `sonic1-${id}`, rom: '6ddb7de1e17e7f6cdb88927bd906352030daa194', group: 'Sonic the Hedgehog', title,
  setup: ['700', { input: '6:start 60', hold: { fe10: zone, fe11: 0 } }, '260'],
  goal: GOAL, ...run('d008', 'd024'),
});

const sonic2 = (id: string, title: string, zone: number): Level => ({
  ...sonic, id: `sonic2-${id}`, rom: '9e1834a8b1fcffdbba206ce0d0c963c7ad52e463', group: 'Sonic the Hedgehog 2', title,
  setup: ['900', { input: '6:start 150', hold: { fe10: zone, fe11: 0 } }, '200'],
  goal: GOAL, ...run('b008', 'b024'),
});

const sonic3 = (id: string, title: string, zone: number, act = 0): Level => ({
  ...sonic, id: `sonic3-${id}`, rom: '75e9c4705259d84112b3e697a6c00a0813d47d71', group: 'Sonic the Hedgehog 3', title,
  setup: ['700 6:start 170 6:left 60', { input: '6:start 100', hold: { fe10: zone, fe11: act } }, '330'],
  goal: GOAL, ...run('b010', 'b005'),
});

// On a split screen a fall only costs time. The race starts over once somebody is out of lives.
const race = { ...sonic, pads: 2, pairs: true } satisfies Partial<Level>;

/** Sonic 2's own race mode. `steps` picks the zone from its menu, a two by two grid. */
const versus = (id: string, title: string, steps: string) => {
  const seat = (pad: number, name: string, x: string, total: string, ringCount: string, lives: string): Seat => ({
    pad, name, score: [score(total), rings(ringCount)], explore: ground(x), dead: zero(lives),
  });
  return {
    ...race, id: `sonic2versus-${id}`, rom: '9e1834a8b1fcffdbba206ce0d0c963c7ad52e463', group: 'Sonic the Hedgehog 2: Versus', title,
    goal: 'Get ahead: new ground and rings score', maxGain: 10000,
    setup: [`900 6:down 40 6:start 240 ${steps}6:start 300`],
    seats: [seat(1, 'Sonic', 'b008', 'fe26', 'fe20', 'fe12'), seat(2, 'Tails', 'b048', 'fed6', 'fed0', 'fec6')],
  };
};

/** Sonic 3's five-lap races. A lap makes the same ground count again. */
const competition = (id: string, title: string, zone: number) => {
  const seat = (pad: number, x: string, lap: string): Seat => ({ pad, name: `Sonic ${pad}`, explore: { x: word(x), area: byte(lap), cell: 128, points: 25 } });
  return {
    ...race, id: `sonic3versus-${id}`, rom: '75e9c4705259d84112b3e697a6c00a0813d47d71', group: 'Sonic the Hedgehog 3: Versus', title,
    goal: 'Race for laps. Every stretch of track scores',
    setup: [
      '700 6:down 40 6:start 240 6:start 200',
      { input: '6:start 120', pads: [2] },
      both('6:start 60'),
      { input: '120', hold: { fe10: zone, fe11: 0 } },
      '200',
    ],
    seats: [seat(1, 'b010', 'fedc'), seat(2, 'b05a', 'fedd')],
  };
};

/** The same act as a race to the signpost, `to` pixels along: 160 past where the camera stops. Only acts scripts/finish.ts has finished. */
const dash = (act: Level, to: number): Level => {
  const { score, explore, maxGain, ...rest } = act;
  if (!explore) throw new Error(`${act.id} doesn't say where the player is`);
  return { ...rest, id: `${act.id}-race`, group: `${act.group}: Race`, goal: `First to the signpost wins. ${act.id.startsWith('sonic1') ? 'B jumps' : 'B jumps. Hold down and tap B to rev up'}`, finish: { x: explore.x, to } };
};

export default [
  sonic1('green-hill', 'Green Hill Zone', 0),
  sonic1('marble', 'Marble Zone', 2),
  sonic1('spring-yard', 'Spring Yard Zone', 4),
  sonic1('labyrinth', 'Labyrinth Zone', 1),
  sonic1('star-light', 'Star Light Zone', 3),
  sonic1('scrap-brain', 'Scrap Brain Zone', 5),
  sonic2('emerald-hill', 'Emerald Hill Zone', 0),
  sonic2('chemical-plant', 'Chemical Plant Zone', 13),
  sonic2('aquatic-ruin', 'Aquatic Ruin Zone', 15),
  sonic2('casino-night', 'Casino Night Zone', 12),
  sonic2('hill-top', 'Hill Top Zone', 7),
  sonic2('mystic-cave', 'Mystic Cave Zone', 11),
  sonic2('oil-ocean', 'Oil Ocean Zone', 10),
  sonic3('angel-island', 'Angel Island Zone', 0, 1),
  sonic3('hydrocity', 'Hydrocity Zone', 1),
  sonic3('marble-garden', 'Marble Garden Zone', 2),
  sonic3('carnival-night', 'Carnival Night Zone', 3),
  sonic3('icecap', 'IceCap Zone', 5),
  sonic3('launch-base', 'Launch Base Zone', 6),
  dash(sonic1('green-hill', 'Green Hill Zone', 0), 9567),
  dash(sonic2('emerald-hill', 'Emerald Hill Zone', 0), 10816),
  dash(sonic2('aquatic-ruin', 'Aquatic Ruin Zone', 15), 10592),
  versus('emerald-hill', 'Emerald Hill Zone', ''),
  versus('mystic-cave', 'Mystic Cave Zone', '6:right 30 '),
  versus('casino-night', 'Casino Night Zone', '6:down 30 '),
  competition('azure-lake', 'Azure Lake', 14),
  competition('balloon-park', 'Balloon Park', 15),
  competition('desert-palace', 'Desert Palace', 16),
  competition('chrome-gadget', 'Chrome Gadget', 17),
  competition('endless-mine', 'Endless Mine', 18),
] satisfies Level[];
