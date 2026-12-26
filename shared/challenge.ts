// Challenge logic shared by the game, the studio and the server.
import { BIT, BUTTONS } from './buttons.ts';
import { parseScript, type Emulator } from './emulator.ts';
import type { Damage, Explore, Finish, LapRace, Level, Rule, Scoring, SetupStep, ValueSpec } from './level.ts';

const hex = (s: string) => parseInt(s, 16);
/** For fields that take one thing or a list of them. */
const listOf = <T>(value: T | T[] | undefined): T[] => (value === undefined ? [] : Array.isArray(value) ? value : [value]);

/** Plays setup steps, usually from power-on. */
export function runSetup(emu: Emulator, steps: SetupStep[], onFrame?: () => void) {
  for (const raw of steps) {
    const step: Exclude<SetupStep, string> = typeof raw === 'string' ? { input: raw } : raw;
    const holds = Object.entries(step.hold ?? {}).map(([a, v]) => [hex(a), v] as const);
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
export function playerButtons({ buttons = {}, block = [] }: Pick<Level, 'buttons' | 'block'>) {
  const moves = BUTTONS.map((name) => [BIT[name], BIT[buttons[name] ?? name]] as const);
  const allowed = ~block.reduce((mask, name) => mask | BIT[name], 0);
  return (held: number) => moves.reduce((mask, [from, to]) => (held & from ? mask | to : mask), 0) & allowed;
}

/** Reads a number from RAM. Digits that aren't digits count as blanks. */
export function readValue(ram: Uint8Array, spec: ValueSpec) {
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
export function findValue(ram: Uint8Array, value: number) {
  const found: ValueSpec[] = [];
  const scan = (bytes: number[], make: (addr: string) => ValueSpec, stride = 1) => {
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
        const be = (s.padStart(size * 2, '0').match(/../g) ?? []).map(hex);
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
export function scoreText(challenge: { finish?: Finish }, points: number) {
  if (!challenge.finish) return points.toLocaleString();
  return points > 1000 ? `${(RACE_BONUS / (points - 1000)).toFixed(1)} s` : `${Math.floor(points / 10)}%`;
}

const ruleMet = (ram: Uint8Array, rule: Rule) => {
  const value = readValue(ram, rule);
  return rule.in ? rule.in.includes(value) : !rule.not.includes(value);
};

/**
 * Turns raw RAM into round points. Only increases count, so points already earned survive
 * a death, a game-over reset, or being put back at the start.
 */
export class ScoreKeeper {
  points = 0;
  deaths = 0;
  wins = 0;
  /** Seconds a race took, or null while it's still going. */
  time: number | null = null;
  readonly #rules: Scoring;
  readonly #scores: ValueSpec[];
  readonly #explored = new Set<string>();
  #frames = 0;
  #start?: number;
  #furthest = 0;
  // what these were on the frame before
  #lastScores: number[] = [];
  #lastDamage: number[] = [];
  #lastOthers: number[] = [];
  #lastLives = 0;

  constructor(rules: Scoring) {
    this.#rules = rules;
    this.#scores = listOf(rules.score);
  }

  #square(ram: Uint8Array, { x, y, area, cell }: Explore) {
    const square = [x, y].filter((spec) => spec !== undefined).map((spec) => Math.floor(readValue(ram, spec) / cell));
    return [area ? readValue(ram, area) : 0, ...square].join();
  }

  /** Whether this player is the closest one to the enemy whose HP is at `addr`. A tie pays both. */
  #closest(ram: Uint8Array, addr: number, near: Damage['near']) {
    if (!near) return true;
    const x = (a: number) => ram[a] * 256 + ram[a + 1];
    const enemy = x(addr + near.offset);
    const away = (player: string) => Math.abs(x(hex(player)) - enemy);
    return near.others.every((other) => away(near.own) <= away(other));
  }

  #distance(ram: Uint8Array, race: LapRace) {
    const [lap, spot, spots] = [race.lap, race.spot, race.spots].map((addr) => ram[hex(addr)]);
    return { total: lap * spots + spot, spots };
  }

  #place(ram: Uint8Array, finish: Finish) {
    return listOf(finish.x).reduce((sum, spec) => sum + readValue(ram, spec), 0);
  }

  /** Call right after a save state is loaded so the jump isn't scored. */
  sync(ram: Uint8Array) {
    const { finish, damage, lives, outlast, explore, race } = this.#rules;
    if (finish) this.#start ??= this.#place(ram, finish);
    this.#lastScores = this.#scores.map((spec) => readValue(ram, spec));
    this.#lastDamage = damage?.addrs.map((a) => ram[hex(a)]) ?? [];
    this.#lastLives = lives ? readValue(ram, lives) : 0;
    this.#lastOthers = outlast?.others.map((a) => ram[hex(a)]) ?? [];
    if (explore) this.#explored.add(this.#square(ram, explore));
    if (race) this.#furthest = this.#distance(ram, race).total;
  }

  /** Call after each frame. Returns 'died' or 'won' when the player should go back to the start, or 'finished' at the end of a race. */
  update(ram: Uint8Array, fps = 60): 'died' | 'won' | 'finished' | null {
    const c = this.#rules;
    this.#frames++;
    if (c.finish) {
      const place = this.#place(ram, c.finish);
      const start = this.#start ?? place;
      if (c.finish.when ? ruleMet(ram, c.finish.when) : place >= c.finish.to) {
        this.time = this.#frames / fps;
        this.points = 1000 + RACE_BONUS / this.time;
        return 'finished';
      }
      const way = Math.floor((1000 * (place - start)) / (c.finish.to - start));
      this.points = Math.max(this.points, Math.min(990, way));
    }
    this.#scores.forEach((spec, i) => {
      const now = readValue(ram, spec);
      const gain = now - this.#lastScores[i];
      if (gain > 0 && gain <= (c.maxGain ?? 100000)) this.points += gain;
      this.#lastScores[i] = now;
    });

    const { damage, outlast } = c;
    damage?.addrs.forEach((a, i) => {
      const now = ram[hex(a)];
      const fell = this.#lastDamage[i] - now;
      if (fell > 0 && this.#closest(ram, hex(a), damage.near)) this.points += fell * damage.scale;
      this.#lastDamage[i] = now;
    });

    if (c.explore) {
      const square = this.#square(ram, c.explore);
      if (!this.#explored.delete(square)) this.points += c.explore.points;
      this.#explored.add(square); // last, so the first one is the longest ago
      const [oldest] = this.#explored;
      if (this.#explored.size > (c.explore.memory ?? Infinity)) this.#explored.delete(oldest);
    }

    if (c.race) {
      const { total, spots } = this.#distance(ram, c.race);
      const gain = total - this.#furthest;
      // a big jump is the lap and stretch being updated at different moments, not driving
      if (gain > 0 && gain < spots / 2) { this.points += gain * c.race.points; this.#furthest = total; }
    }

    outlast?.others.forEach((a, i) => {
      const now = ram[hex(a)];
      if (!now && this.#lastOthers[i] && ram[hex(outlast.own)]) this.points += outlast.points;
      this.#lastOthers[i] = now;
    });

    if (listOf(c.win).some((rule) => ruleMet(ram, rule))) {
      this.wins++;
      this.points += c.winBonus ?? 0;
      return 'won';
    }
    let died = Boolean(c.dead && ruleMet(ram, c.dead));
    if (c.lives) {
      const lives = readValue(ram, c.lives);
      died ||= lives === this.#lastLives - 1;
      this.#lastLives = lives;
    }
    if (died) this.deaths++;
    return died ? 'died' : null;
  }
}
