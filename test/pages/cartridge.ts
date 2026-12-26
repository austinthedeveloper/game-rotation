// A made-up game for the page tests, so they need no ROMs. It has the shape of an emulator core, and runs in the browser.
//
// For each controller it keeps, 16 bytes apart: points (2 bytes), lives, whether the level is won, and how far along they are.
// A earns a point, X loses a life, Y wins, and holding right moves along.
import type { LevelInfo, RomInfo } from '../../shared/api.ts';
import type { Core } from '../../shared/emulator.ts';
import type { Seat } from '../../shared/level.ts';

const LIVES = 3;
/** How a level starts: everyone at zero with all their lives. */
export const START = Buffer.alloc(64);
for (const at of [0, 16, 32, 48]) START[at + 2] = LIVES;

/** A game this can't load. */
export const BAD = Buffer.alloc(512, 255);

/** Runs in the page, so it can't use anything from outside. `swapped` is for the Genesis: see systems.ts. */
function createCore(swapped: boolean): Core {
  const SIZE = 0x10000, STATE = 64, WIDTH = 64, HEIGHT = 56, PICTURE = SIZE;
  const [B, Y, RIGHT, A, X] = [0, 1, 7, 8, 9];
  const buffer = new ArrayBuffer(8 * 1024 * 1024);
  const bytes = new Uint8Array(buffer), shorts = new Uint16Array(buffer), words = new Int32Array(buffer);
  const callbacks: ((...args: number[]) => unknown)[] = [() => 0];
  let environment = 0, video = 0, held = 0, free = PICTURE + WIDTH * HEIGHT * 2;
  const before = new Map<string, boolean>();
  let loaded = false;
  const at = (address: number) => (swapped ? address ^ 1 : address);
  const add = (address: number, by: number) => { bytes[at(address)] = Math.min(255, bytes[at(address)] + by); };
  const ends = { points: 1, lives: 2, won: 3, along: 4 }; // the second byte of the points is enough
  return {
    HEAPU8: bytes, HEAPU16: shorts, HEAP16: new Int16Array(buffer), HEAP32: words, HEAPU32: new Uint32Array(buffer),
    FS: { writeFile() {} },
    addFunction: (run) => callbacks.push(run) - 1,
    lengthBytesUTF8: (text) => text.length,
    stringToUTF8(text, ptr) { for (let i = 0; i < text.length; i++) bytes[ptr + i] = text.charCodeAt(i); bytes[ptr + text.length] = 0; },
    _malloc(size) { const ptr = free; free += Math.ceil(size / 8) * 8; if (free > bytes.length) free = PICTURE + WIDTH * HEIGHT * 2; return ptr; },
    _free() {},
    _retro_set_environment(callback) { environment = callback; },
    _retro_set_video_refresh(callback) { video = callback; },
    _retro_set_audio_sample() {},
    _retro_set_audio_sample_batch() {},
    _retro_set_input_poll() {},
    _retro_set_input_state(callback) { held = callback; },
    _retro_set_controller_port_device() {},
    _retro_init() { words[PICTURE >> 2] = 2; callbacks[environment](10, PICTURE); }, // 16-bit color
    _retro_load_game(info) { loaded = bytes[words[(info >> 2) + 1]] !== 255; bytes.fill(0, 0, SIZE); return Number(loaded); }, // see BAD
    _retro_unload_game() { loaded = false; },
    _retro_reset() { bytes.fill(0, 0, SIZE); },
    _retro_get_system_av_info(info) { const view = new DataView(buffer, info); view.setFloat64(24, 60, true); view.setFloat64(32, 32000, true); },
    _retro_run() {
      if (!loaded) throw new Error('There is no game in');
      for (let port = 0; port < 4; port++) {
        const base = port * 16;
        const down = (id: number) => Boolean(callbacks[held](port, 1, 0, id));
        const pressed = (id: number) => { const key = `${port}/${id}`, was = before.get(key); before.set(key, down(id)); return down(id) && !was; };
        if (pressed(A)) add(base + ends.points, 1);
        if (pressed(X)) add(base + ends.lives, -1);
        if (pressed(Y)) bytes[at(base + ends.won)] = 1;
        if (down(RIGHT)) add(base + ends.along, 1);
        pressed(B); // does nothing here
      }
      shorts.fill(swapped ? 0x001f : 0x07e0, PICTURE >> 1, (PICTURE >> 1) + WIDTH * HEIGHT); // all blue on a Genesis, all green on a SNES
      callbacks[video](PICTURE, WIDTH, HEIGHT, WIDTH * 2);
    },
    _retro_get_memory_data: () => 0,
    _retro_get_memory_size: () => SIZE,
    _retro_serialize_size: () => STATE,
    _retro_serialize(ptr) { for (let i = 0; i < STATE; i++) bytes[ptr + i] = bytes[at(i)]; return 1; },
    _retro_unserialize(ptr) { for (let i = 0; i < STATE; i++) bytes[at(i)] = bytes[ptr + i]; return 1; },
  };
}
/** The script a page loads as an emulator. */
export const coreScript = (system: string) => `const createCore = ${createCore.toString()};\nexport default async () => createCore(${system === 'genesis'});`;

/** The scoring for whoever holds a controller, counted from 1. */
export function scoringFor(pad: number) {
  const at = (offset: number) => ((pad - 1) * 16 + offset).toString(16).padStart(4, '0');
  return { score: { addr: at(0), size: 2, scale: 10 }, lives: { addr: at(2), size: 1 }, win: { addr: at(3), size: 1, in: [1] }, winBonus: 500 };
}
const seat = (pad: number, name: string): Seat => ({ pad, name, ...scoringFor(pad) });

const level = (id: string, group: string, more: Partial<LevelInfo> = {}): LevelInfo => ({
  id, rom: group.toLowerCase(), system: 'snes', group, title: 'Level 1', goal: 'Press A to score', difficulty: 1, categories: ['Platformer'], ready: true, ...scoringFor(1), ...more,
});

/** One of each kind of level. */
export const LEVELS = {
  meadow: level('meadow', 'Meadow'),
  caves: level('caves', 'Meadow', { title: 'Level 2', difficulty: 3 }),
  harbor: level('harbor', 'Harbor', { system: 'genesis', categories: ['Shooter'] }),
  duel: level('duel', 'Duel', { categories: ['Multiplayer', 'Fighting'], pads: 2, pairs: true, seats: [seat(1, 'Left'), seat(2, 'Right')] }),
  dash: level('dash', 'Dash', { categories: ['Race to the end'], goal: 'Get to the end', score: undefined, win: undefined, finish: { x: { addr: '0004', size: 1 }, to: 200 } }),
};

/** The games these levels are for. */
export function romsFor(levels: LevelInfo[]): RomInfo[] {
  return [...Map.groupBy(levels, (c) => c.rom)].map(([id, all]) => ({ id, system: all[0].system, name: all[0].group, challenges: all.length }));
}
