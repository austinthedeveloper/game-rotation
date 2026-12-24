// Minimal libretro host around the WASM emulator cores listed in systems.ts. Runs in browsers and Node.
// One Emulator = one independent console: usually one per player, or one shared by up to five.
import { BIT, isButton } from './buttons.ts';
import { SYSTEMS, type System, type SystemId } from './systems.ts';

/** The parts of an emulator core that we use. It's C compiled to WebAssembly, so pointers are plain numbers. */
export interface Core {
  HEAPU8: Uint8Array<ArrayBuffer>;
  HEAP16: Int16Array;
  HEAPU16: Uint16Array;
  HEAP32: Int32Array;
  HEAPU32: Uint32Array;
  FS: { writeFile(path: string, bytes: Uint8Array): void };
  addFunction(run: (...args: number[]) => number | void, signature: string): number;
  lengthBytesUTF8(text: string): number;
  stringToUTF8(text: string, ptr: number, size: number): void;
  _malloc(size: number): number;
  _free(ptr: number): void;
  _retro_set_environment(callback: number): void;
  _retro_set_video_refresh(callback: number): void;
  _retro_set_audio_sample(callback: number): void;
  _retro_set_audio_sample_batch(callback: number): void;
  _retro_set_input_poll(callback: number): void;
  _retro_set_input_state(callback: number): void;
  _retro_set_controller_port_device(port: number, device: number): void;
  _retro_init(): void;
  _retro_load_game(info: number): number;
  _retro_unload_game(): void;
  _retro_get_system_av_info(info: number): void;
  _retro_run(): void;
  _retro_reset(): void;
  _retro_get_memory_data(kind: number): number;
  _retro_get_memory_size(kind: number): number;
  _retro_serialize_size(): number;
  _retro_serialize(ptr: number, size: number): number;
  _retro_unserialize(ptr: number, size: number): number;
}
/** What a core's script exports. */
export type CreateCore = (options: { print(): void; printErr(): void; wasmBinary?: Uint8Array }) => Promise<Core>;
/** Chip data some cartridges need, by file name, such as "dsp1b.data.rom". See firmware/README.md. */
export type Firmware = Record<string, Uint8Array>;

const ENV_GET_CAN_DUPE = 3;
const ENV_GET_SYSTEM_DIRECTORY = 9;
const ENV_SET_PIXEL_FORMAT = 10;
const ENV_GET_VARIABLE_UPDATE = 17;
const ENV_GET_SAVE_DIRECTORY = 31;
const MEMORY_WRAM = 2;
const PIXEL_XRGB8888 = 1;
const PIXEL_RGB565 = 2;
const JOYPAD = 1;

export class Emulator {
  readonly system: System;
  /** The buttons held on each controller, see BIT. */
  readonly inputs = [0, 0, 0, 0, 0];
  width = 256;
  height = 224;
  /** The picture as RGBA, tightly packed: width * height. */
  readonly pixels = new Uint32Array(512 * 480);
  /** Leaves `pixels` alone, which is faster. */
  skipVideo = false;
  /** Gets sound as it's made, left and right taking turns. The samples are only valid during the call. */
  onAudio: ((samples: Int16Array) => void) | null = null;
  fps = 60;
  sampleRate = 48000;
  readonly #mod: Core;
  #loaded = false;
  #pixelFormat = 0;
  #romPtr = 0;
  #unswapped?: Uint8Array<ArrayBuffer>;

  /**
   * @param createCore the core's Emscripten factory
   * @param options.wasmBinary the core's bytes, if it can't load them itself
   */
  static async create(
    createCore: CreateCore,
    { system, wasmBinary, firmware = {} }: { system: SystemId; wasmBinary?: Uint8Array; firmware?: Firmware },
  ) {
    const mod = await createCore({ print() {}, printErr() {}, ...(wasmBinary && { wasmBinary }) });
    for (const [name, bytes] of Object.entries(firmware)) mod.FS.writeFile(`/${name}`, bytes);
    return new Emulator(mod, system);
  }

  private constructor(mod: Core, system: SystemId) {
    this.#mod = mod;
    this.system = SYSTEMS[system];

    const dir = this.#cString('/');
    const fn: Core['addFunction'] = (f, sig) => mod.addFunction(f, sig);
    mod._retro_set_environment(fn((cmd, ptr) => {
      switch (cmd & 0xffff) {
        case ENV_GET_CAN_DUPE: mod.HEAPU8[ptr] = 1; return 1;
        case ENV_GET_VARIABLE_UPDATE: mod.HEAPU8[ptr] = 0; return 1;
        case ENV_SET_PIXEL_FORMAT: this.#pixelFormat = mod.HEAP32[ptr >> 2]; return 1;
        case ENV_GET_SYSTEM_DIRECTORY:
        case ENV_GET_SAVE_DIRECTORY: mod.HEAP32[ptr >> 2] = dir; return 1;
        default: return 0; // core falls back to its defaults
      }
    }, 'iii'));
    mod._retro_set_video_refresh(fn((ptr, width, height, pitch) => this.#video(ptr, width, height, pitch), 'viiii'));
    mod._retro_set_audio_sample(fn(() => {}, 'vii'));
    mod._retro_set_audio_sample_batch(fn((ptr, frames) => {
      this.onAudio?.(mod.HEAP16.subarray(ptr >> 1, (ptr >> 1) + frames * 2));
      return frames;
    }, 'iii'));
    mod._retro_set_input_poll(fn(() => {}, 'v'));
    mod._retro_set_input_state(fn((port, _device, _index, id) =>
      (id < 12 ? (this.inputs[port] >> id) & 1 : 0), 'iiiii'));
    mod._retro_init();
  }

  /** The first controller, which is all most games need. */
  get input() { return this.inputs[0]; }
  set input(mask: number) { this.inputs[0] = mask; }

  #cString(s: string) {
    const n = this.#mod.lengthBytesUTF8(s) + 1;
    const p = this.#mod._malloc(n);
    this.#mod.stringToUTF8(s, p, n);
    return p;
  }

  #video(ptr: number, width: number, height: number, pitch: number) {
    if (!ptr || this.skipVideo) return;
    this.width = width;
    this.height = height;
    const out = this.pixels;
    let o = 0;
    if (this.#pixelFormat === PIXEL_XRGB8888) {
      const src = this.#mod.HEAPU32;
      for (let y = 0; y < height; y++) {
        const row = (ptr + y * pitch) >> 2;
        for (let x = 0; x < width; x++) {
          const c = src[row + x];
          out[o++] = 0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff);
        }
      }
    } else {
      const is565 = this.#pixelFormat === PIXEL_RGB565;
      const src = this.#mod.HEAPU16;
      for (let y = 0; y < height; y++) {
        const row = (ptr + y * pitch) >> 1;
        for (let x = 0; x < width; x++) {
          const c = src[row + x];
          const r = is565 ? c >> 11 : (c >> 10) & 31;
          const g = is565 ? (c >> 6) & 31 : (c >> 5) & 31;
          const b = c & 31;
          out[o++] = 0xff000000 | (((b << 3) | (b >> 2)) << 16) | (((g << 3) | (g >> 2)) << 8) | ((r << 3) | (r >> 2));
        }
      }
    }
  }

  /** @param pads how many controllers to plug in; more than two adds a multitap, if the game takes one */
  loadRom(bytes: Uint8Array, pads = 1) {
    const mod = this.#mod;
    this.unload();
    this.#romPtr = mod._malloc(bytes.length);
    mod.HEAPU8.set(bytes, this.#romPtr);
    if (this.system.needsFile) mod.FS.writeFile(this.system.romPath, bytes);
    const path = this.#cString(this.system.romPath);
    const info = mod._malloc(16); // retro_game_info { path, data, size, meta }
    mod.HEAP32.set([path, this.#romPtr, bytes.length, 0], info >> 2);
    const ok = mod._retro_load_game(info);
    mod._free(info);
    mod._free(path);
    if (!ok) {
      mod._free(this.#romPtr);
      this.#romPtr = 0;
      throw new Error('The emulator could not load this ROM');
    }
    this.inputs.fill(0);
    const { port, device, fits } = this.system.multitap;
    const adapter = pads > 2 && fits(bytes);
    for (const i of [0, 1]) mod._retro_set_controller_port_device(i, adapter && i === port ? device : JOYPAD);
    this.#loaded = true;
    this.#readTiming();
  }

  #readTiming() {
    // retro_system_av_info: 5 x 4-byte geometry, padding, then doubles fps + sample_rate
    const p = this.#mod._malloc(64);
    this.#mod._retro_get_system_av_info(p);
    const view = new DataView(this.#mod.HEAPU8.buffer, p, 64);
    this.fps = view.getFloat64(24, true);
    this.sampleRate = view.getFloat64(32, true);
    this.#mod._free(p);
  }

  unload() {
    if (!this.#loaded) return;
    this.#mod._retro_unload_game();
    this.#mod._free(this.#romPtr);
    this.#romPtr = 0;
    this.#loaded = false;
  }

  runFrame() {
    this.#mod._retro_run();
  }

  reset() {
    this.#mod._retro_reset();
  }

  #memory() {
    const ptr = this.#mod._retro_get_memory_data(MEMORY_WRAM);
    return this.#mod.HEAPU8.subarray(ptr, ptr + this.#mod._retro_get_memory_size(MEMORY_WRAM));
  }

  /**
   * The console's work RAM, for reading: SNES 128 KB ($7E0000-$7FFFFF), Genesis 64 KB ($FF0000-$FFFFFF).
   * Read it again each frame, and use poke() to change it.
   */
  get ram() {
    const live = this.#memory();
    if (!this.system.swapped) return live;
    this.#unswapped ??= new Uint8Array(live.length);
    const to = new Uint32Array(this.#unswapped.buffer);
    const from = new Uint32Array(live.buffer, live.byteOffset, to.length);
    for (let i = 0; i < to.length; i++) to[i] = ((from[i] & 0x00ff00ff) << 8) | ((from[i] >>> 8) & 0x00ff00ff);
    return this.#unswapped;
  }

  poke(address: number, value: number) {
    this.#memory()[this.system.swapped ? address ^ 1 : address] = value;
  }

  saveState() {
    const size = this.#mod._retro_serialize_size();
    const p = this.#mod._malloc(size);
    const ok = this.#mod._retro_serialize(p, size);
    const out = this.#mod.HEAPU8.slice(p, p + size);
    this.#mod._free(p);
    if (!ok) throw new Error('Save state failed');
    return out;
  }

  loadState(bytes: Uint8Array) {
    const p = this.#mod._malloc(bytes.length);
    this.#mod.HEAPU8.set(bytes, p);
    const ok = this.#mod._retro_unserialize(p, bytes.length);
    this.#mod._free(p);
    if (!ok) throw new Error('Save state does not match this ROM or emulator version');
  }
}

/** Parses an input script: "300 5:start 60 120:right+b" = [frames, bitmask] steps. "4*(60 6:start)" repeats. */
export function parseScript(text: string): [frames: number, mask: number][] {
  return text.replace(/(\d+)\*\(([^()]*)\)/g, (_, n: string, part: string) => `${part} `.repeat(Number(n))).trim().split(/\s+/).filter(Boolean).map((token) => {
    const [frames, buttons] = token.split(':');
    const count = Number(frames);
    if (!Number.isInteger(count) || count < 1) throw new Error(`Bad input script step "${token}"`);
    let mask = 0;
    for (const name of buttons ? buttons.split('+') : []) {
      if (!isButton(name)) throw new Error(`Unknown button "${name}" in "${token}"`);
      mask |= BIT[name];
    }
    return [count, mask];
  });
}
