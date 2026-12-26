// What a player sits at: a screen, a speaker, and an emulator for each console played so far.
import type { Problem } from '../../../shared/api.ts';
import { Emulator, type CreateCore, type Firmware } from '../../../shared/emulator.ts';
import { SYSTEMS, type SystemId } from '../../../shared/systems.ts';
import { get } from '../ui/api.ts';
import { Speaker } from './audio.ts';

const cache = new Map<string, Promise<Uint8Array>>();
function fetchBytes(url: string) {
  const known = cache.get(url);
  if (known) return known;
  const bytes = fetch(url).then(async (r) => {
    if (r.ok) return new Uint8Array(await r.arrayBuffer());
    const { error } = await r.json().catch(() => ({})) as Partial<Problem>;
    throw new Error(error ?? `Could not load ${url}`);
  });
  cache.set(url, bytes);
  bytes.catch(() => cache.delete(url));
  return bytes;
}
export const fetchRom = (id: string) => fetchBytes(`/rom/${id}`);
export const fetchState = (id: string) => fetchBytes(`/state/${id}`);

/** Chip data from the firmware folder, for the few cartridges that need it. */
let firmware: Promise<Firmware> | undefined;
const fetchFirmware = () => (firmware ??= get('firmware').then((files) => Object.fromEntries(
  Object.entries(files).map(([name, text]) => [name, Uint8Array.from(atob(text), (c) => c.charCodeAt(0))]),
)));

async function createEmulator(system: SystemId) {
  const url = `/core/${system}/${SYSTEMS[system].core}`;
  const [core, wasmBinary, firmware] = await Promise.all([
    import(/* @vite-ignore */ `${url}.js`) as Promise<{ default: CreateCore }>, fetchBytes(`${url}.wasm`), fetchFirmware(),
  ]);
  return Emulator.create(core.default, { system, wasmBinary, firmware });
}

export class Console {
  readonly canvas = document.createElement('canvas');
  readonly speaker = new Speaker();
  readonly #ctx = this.canvas.getContext('2d', { alpha: false });
  #image?: ImageData;
  readonly #emulators = new Map<SystemId, Emulator>(); // kept so switching is instant
  readonly #inserted = new Map<Emulator, string>(); // which game is in each
  #emu?: Emulator;

  constructor() { this.canvas.className = 'screen'; }

  /** The emulator being played. */
  get emu() {
    if (!this.#emu) throw new Error('No game has been put in');
    return this.#emu;
  }

  /** Loads the emulator for a system. Do this before play starts: insert() needs it. */
  async prepare(system: SystemId) {
    if (this.#emulators.has(system)) return;
    const emu = await createEmulator(system);
    emu.onAudio = (s) => this.speaker.push(s);
    this.#emulators.set(system, emu);
  }

  insert({ system, rom, pads = 1 }: { system: SystemId; rom: string; pads?: number }, bytes: Uint8Array) {
    const emu = this.#emulators.get(system);
    if (!emu) throw new Error(`The ${system} emulator isn't loaded`);
    const game = `${rom}/${pads}`;
    if (this.#inserted.get(emu) !== game) {
      this.#inserted.delete(emu); // if this one won't load, the last one is gone too
      emu.loadRom(bytes, pads);
      this.#inserted.set(emu, game);
    }
    this.speaker.setRate(emu.sampleRate);
    this.#emu = emu;
  }

  /** @param inputs the buttons held on each controller */
  frame(inputs: number[]) {
    this.emu.inputs.fill(0);
    inputs.forEach((mask, i) => { this.emu.inputs[i] = mask ?? 0; });
    this.emu.runFrame();
  }

  draw() {
    const { width, height, pixels } = this.emu;
    // each emulator has its own pixels, so a change of console needs a new image even at the same size
    if (this.#image?.data.buffer !== pixels.buffer || this.#image.width !== width || this.#image.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      this.#image = new ImageData(new Uint8ClampedArray(pixels.buffer, 0, width * height * 4), width, height);
    }
    this.#ctx?.putImageData(this.#image, 0, 0);
  }

  /** Loads a state and shows its first frame without advancing the game. */
  preview(state: Uint8Array) {
    const { onAudio } = this.emu;
    this.emu.onAudio = null;
    this.emu.loadState(state);
    this.frame([]);
    this.draw();
    this.emu.loadState(state);
    this.emu.onAudio = onAudio;
    this.speaker.clear();
  }
}

/** Calls step() at the console's own frame rate whatever the monitor's refresh rate, then draw() once per repaint. */
export function runLoop(step: () => void, draw: () => void, fps: number) {
  const FRAME = 1000 / fps;
  let last = performance.now();
  let owed = 0;
  let id = requestAnimationFrame(function tick(now) {
    id = requestAnimationFrame(tick);
    owed = Math.min(owed + now - last, FRAME * 4); // after a stall, slow down rather than spiral
    last = now;
    while (owed >= FRAME) { owed -= FRAME; step(); }
    draw();
  });
  return () => cancelAnimationFrame(id);
}
