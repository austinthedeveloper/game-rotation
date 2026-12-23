// Mortal Kombat 3
import { tap } from '../helpers.js';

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

export default [
  mk3('sindel', 'Sindel', 1),
  mk3('kano', 'Kano', 3),
  mk3('liu-kang', 'Liu Kang', 4),
  versus('sindel-kano', ['Sindel', 1], ['Kano', 1]),
  versus('jax-liu-kang', ['Jax', 2], ['Liu Kang', 0]),
  versus('liu-kang-cyrax', ['Liu Kang', 4], ['Cyrax', 0]),
];
