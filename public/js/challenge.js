// Challenge logic shared by the game, the studio and the server.
import { BIT, BUTTONS, parseScript } from './emulator.js';

const hex = (s) => parseInt(s, 16);

/**
 * Plays setup steps from power-on. A step is an input script string, or
 * { input, hold: { "<hex wram addr>": byte }, pads: [2, 3] }: hold forces RAM values while it runs (level select),
 * pads says which controllers press the buttons (default the first).
 */
export function runSetup(emu, steps, onFrame) {
  for (const raw of steps) {
    const step = typeof raw === 'string' ? { input: raw } : raw;
    const holds = Object.entries(step.hold ?? {}).map(([a, v]) => [hex(a), v]);
    emu.inputs.fill(0);
    for (const [count, mask] of parseScript(step.input)) {
      for (const pad of step.pads ?? [1]) emu.inputs[pad - 1] = mask;
      for (let i = 0; i < count; i++) {
        for (const [a, v] of holds) emu.poke(a, v);
        emu.runFrame();
        onFrame?.();
      }
    }
  }
  emu.inputs.fill(0);
}

/**
 * Returns a function that turns the buttons held on a controller into the ones the game gets.
 * `buttons` moves them, so jumping and attacking feel alike everywhere: { b: 'a' } makes a player's B press the game's A.
 * `block` lists game buttons that never get through.
 */
export function playerButtons({ buttons = {}, block = [] }) {
  const moves = BUTTONS.map((name) => [BIT[name], BIT[buttons[name] ?? name]]);
  const allowed = ~block.reduce((mask, name) => mask | BIT[name], 0);
  return (held) => moves.reduce((mask, [from, to]) => (held & from ? mask | to : mask), 0) & allowed;
}

/**
 * Reads a number from RAM.
 * spec: { addr: hex, size: bytes, format: 'int'|'bcd'|'digits', order: 'le'|'be', scale, zero, stride, align }
 *  int    - plain binary
 *  bcd    - two decimal digits per byte
 *  stride - bytes between digits/bytes, default 1 (2 when a game keeps one digit per 16-bit word)
 *  align  - 'left' for digits that start at addr and end at the first non-digit, like text on screen
 *  digits - one digit per byte; `zero` is the byte that means "0", other non-digits read as blank
 */
export function readValue(ram, spec) {
  const base = hex(spec.addr);
  const stride = spec.stride ?? 1;
  let value = 0;
  for (let i = 0; i < spec.size; i++) {
    const byte = ram[base + stride * (spec.order === 'le' ? spec.size - 1 - i : i)];
    if (spec.format === 'bcd') value = value * 100 + (byte >> 4) * 10 + (byte & 15);
    else if (spec.format === 'digits') {
      const d = byte - (spec.zero ?? 0);
      const isDigit = d >= 0 && d <= 9;
      if (!isDigit && spec.align === 'left') break;
      value = value * 10 + (isDigit ? d : 0);
    } else value = value * 256 + byte;
  }
  return value * (spec.scale ?? 1);
}

/** Finds every place in RAM that could be holding `value` as shown on screen. */
export function findValue(ram, value) {
  const found = [];
  const scan = (bytes, make, stride = 1) => {
    outer: for (let a = 0; a + bytes.length * stride <= ram.length; a++) {
      for (let i = 0; i < bytes.length; i++) if (ram[a + i * stride] !== bytes[i]) continue outer;
      found.push(make(a.toString(16).padStart(4, '0')));
    }
  };
  for (const scale of [1, 10, 100]) {
    if (value % scale || value / scale < 1) continue;
    const v = value / scale;
    const s = String(v);
    for (const size of [2, 3, 4]) {
      if (v < 256 ** size) {
        const le = Array.from({ length: size }, (_, i) => Math.floor(v / 256 ** i) % 256);
        scan(le, (addr) => ({ addr, size, format: 'int', order: 'le', scale }));
        scan([...le].reverse(), (addr) => ({ addr, size, format: 'int', order: 'be', scale }));
      }
      if (s.length <= size * 2) {
        const be = s.padStart(size * 2, '0').match(/../g).map(hex);
        scan(be, (addr) => ({ addr, size, format: 'bcd', order: 'be', scale }));
        scan([...be].reverse(), (addr) => ({ addr, size, format: 'bcd', order: 'le', scale }));
      }
    }
    for (const size of [5, 6, 7]) {
      if (s.length > size) continue;
      const be = s.padStart(size, '0').split('').map(Number);
      for (const stride of [1, 2]) {
        scan(be, (addr) => ({ addr, size, format: 'digits', order: 'be', scale, stride }), stride);
        scan([...be].reverse(), (addr) => ({ addr, size, format: 'digits', order: 'le', scale, stride }), stride);
      }
    }
  }
  return found;
}

const RACE_BONUS = 30000; // finishing in 30 seconds doubles the points for getting there

/** A score as players see it. Races show how far along someone is, then how long they took. */
export function scoreText(challenge, points) {
  if (!challenge.finish) return points.toLocaleString();
  return points > 1000 ? `${(RACE_BONUS / (points - 1000)).toFixed(1)} s` : `${Math.floor(points / 10)}%`;
}

const ruleMet = (ram, rule) => {
  const value = readValue(ram, rule);
  return rule.in ? rule.in.includes(value) : !rule.not.includes(value);
};

/**
 * Turns raw RAM into round points. Only increases count, so points already earned survive
 * a death, a game-over reset, or being put back at the start.
 *
 * Challenge fields used: score (spec, or a list of specs that all pay), lives (spec), dead / win ({ ...spec, in: [values] } or { ...spec, not: [values] }; win may be a list, any of which counts), winBonus, maxGain,
 * damage ({ addrs: [hex], scale, near }): bytes such as enemy HP that pay `scale` points for each point they fall. When two
 *  players fight the same enemies, near: { own: hex, others: [hex], offset } pays only whoever stands closest: `own` and
 *  `others` are the players' two-byte x positions, and `offset` is how far an enemy's x is from its HP byte.
 * explore ({ x: spec, y: spec, area: spec, cell, points }): for games without a score. Pays `points` for each new square of the
 *  level reached, `cell` pixels wide. A square only pays once a round, so dying and running back earns nothing. `area` is a
 *  number, such as the act or lap, that makes the same ground count as new.
 * race ({ lap: hex, spot: hex, spots: hex, points }): for races. Bytes holding the lap, the stretch of track the player is on and
 *  how many stretches a lap has. Pays for each stretch gained past the furthest so far.
 * finish ({ x: spec or list of specs to add up, to: number, when: rule }): a race to the end of a level. Points are how far along
 *  the player is, up to 1000, and then more the sooner they finish. That's at `to`, or when `when` is met. No other scoring counts.
 * outlast ({ own: hex, others: [hex], points }): bytes that turn 0 when a player is out. Pays for each rival who goes out before you.
 */
export class ScoreKeeper {
  /** Seconds a race took, or null while it's still going. */
  time = null;
  #frames = 0;

  constructor(challenge) {
    this.challenge = challenge;
    this.scores = [challenge.score ?? []].flat();
    this.points = 0;
    this.deaths = 0;
    this.wins = 0;
    this.explored = new Set();
  }

  #square(ram) {
    const { x, y, area, cell } = this.challenge.explore;
    const square = [x, y].filter(Boolean).map((spec) => Math.floor(readValue(ram, spec) / cell));
    return [area ? readValue(ram, area) : 0, ...square].join();
  }

  /** Whether this player is the closest one to the enemy whose HP is at `addr`. A tie pays both. */
  #closest(ram, addr) {
    const { near } = this.challenge.damage;
    if (!near) return true;
    const x = (a) => ram[a] * 256 + ram[a + 1];
    const enemy = x(addr + near.offset);
    const away = (player) => Math.abs(x(hex(player)) - enemy);
    return near.others.every((other) => away(near.own) <= away(other));
  }

  #distance(ram) {
    const [lap, spot, spots] = ['lap', 'spot', 'spots'].map((k) => ram[hex(this.challenge.race[k])]);
    return { total: lap * spots + spot, spots };
  }

  #place(ram) {
    return [this.challenge.finish.x].flat().reduce((sum, spec) => sum + readValue(ram, spec), 0);
  }

  /** Call right after a save state is loaded so the jump isn't scored. */
  sync(ram) {
    if (this.challenge.finish) this.start ??= this.#place(ram);
    this.lastScores = this.scores.map((spec) => readValue(ram, spec));
    this.lastDamage = this.challenge.damage?.addrs.map((a) => ram[hex(a)]);
    this.lastLives = this.challenge.lives ? readValue(ram, this.challenge.lives) : null;
    this.lastOthers = this.challenge.outlast?.others.map((a) => ram[hex(a)]);
    if (this.challenge.explore) this.explored.add(this.#square(ram));
    if (this.challenge.race) this.furthest = this.#distance(ram).total;
  }

  /** Call after each frame. Returns 'died' or 'won' when the player should go back to the start, or 'finished' at the end of a race. */
  update(ram, fps = 60) {
    const c = this.challenge;
    this.#frames++;
    if (c.finish) {
      const place = this.#place(ram);
      if (c.finish.when ? ruleMet(ram, c.finish.when) : place >= c.finish.to) {
        this.time = this.#frames / fps;
        this.points = 1000 + RACE_BONUS / this.time;
        return 'finished';
      }
      const way = Math.floor((1000 * (place - this.start)) / (c.finish.to - this.start));
      this.points = Math.max(this.points, Math.min(990, way));
    }
    this.scores.forEach((spec, i) => {
      const now = readValue(ram, spec);
      const gain = now - this.lastScores[i];
      if (gain > 0 && gain <= (c.maxGain ?? 100000)) this.points += gain;
      this.lastScores[i] = now;
    });

    c.damage?.addrs.forEach((a, i) => {
      const now = ram[hex(a)];
      const fell = this.lastDamage[i] - now;
      if (fell > 0 && this.#closest(ram, hex(a))) this.points += fell * c.damage.scale;
      this.lastDamage[i] = now;
    });

    if (c.explore) {
      const square = this.#square(ram);
      if (!this.explored.has(square)) this.points += c.explore.points;
      this.explored.add(square);
    }

    if (c.race) {
      const { total, spots } = this.#distance(ram);
      const gain = total - this.furthest;
      // a big jump is the lap and stretch being updated at different moments, not driving
      if (gain > 0 && gain < spots / 2) { this.points += gain * c.race.points; this.furthest = total; }
    }

    c.outlast?.others.forEach((a, i) => {
      const now = ram[hex(a)];
      if (!now && this.lastOthers[i] && ram[hex(c.outlast.own)]) this.points += c.outlast.points;
      this.lastOthers[i] = now;
    });

    if (c.win && [c.win].flat().some((rule) => ruleMet(ram, rule))) {
      this.wins++;
      this.points += c.winBonus ?? 0;
      return 'won';
    }
    let died = Boolean(c.dead && ruleMet(ram, c.dead));
    if (c.lives) {
      const lives = readValue(ram, c.lives);
      died ||= lives === this.lastLives - 1;
      this.lastLives = lives;
    }
    if (died) this.deaths++;
    return died ? 'died' : null;
  }
}
