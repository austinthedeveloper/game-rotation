// Headless helpers for working out where a game's levels and scores live.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import createCore from '../node_modules/romdev-platform-snes/wasm/snes9x_libretro.js';
import { Emulator } from '../public/js/emulator.js';
import builtIn from '../challenges/index.js';
import { Library, readFirmware, readRom } from '../server/library.js';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** @param romName any part of the file's name or folder, or its full path */
export async function boot(romName, pads = 1) {
  const file = new Library().roms().map((r) => r.file).find((f) => f.toLowerCase().includes(romName.toLowerCase()));
  if (!file) throw new Error(`No ROM matching "${romName}"`);
  const emu = await Emulator.create(createCore, {}, readFirmware());
  emu.loadRom(readRom(file), pads);
  return emu;
}

/** The user's games and the built-in challenges they have the ROM for, narrowed by a pattern matched against ids. */
export function challengesFor(pattern = '') {
  const library = new Library();
  const files = new Map(library.roms().map((r) => [r.id, r.file]));
  const list = builtIn.filter((c) => files.has(c.rom) && new RegExp(pattern).test(c.id));
  if (!list.length) throw new Error(`No challenge matches "${pattern}"`);
  return { library, list, fileOf: (c) => files.get(c.rom) };
}

/** Collects screenshots into one contact-sheet PNG. */
export class Sheet {
  constructor(columns = 6) { this.columns = columns; this.shots = []; }
  add(emu) {
    const px = new Uint32Array(256 * 224);
    const sx = emu.width / 256;
    const sy = emu.height > 300 ? 2 : 1;
    for (let y = 0; y < 224; y++) for (let x = 0; x < 256; x++) px[y * 256 + x] = emu.pixels[y * sy * emu.width + x * sx];
    this.shots.push(px);
  }
  save(file) {
    const cols = Math.min(this.columns, this.shots.length);
    const w = cols * 260;
    const h = Math.ceil(this.shots.length / cols) * 228;
    const raw = Buffer.alloc(h * (w * 3 + 1));
    this.shots.forEach((px, i) => {
      const ox = (i % cols) * 260, oy = Math.floor(i / cols) * 228;
      for (let y = 0; y < 224; y++) for (let x = 0; x < 256; x++) {
        const c = px[y * 256 + x], o = (oy + y) * (w * 3 + 1) + 1 + (ox + x) * 3;
        raw[o] = c & 255; raw[o + 1] = (c >> 8) & 255; raw[o + 2] = (c >> 16) & 255;
      }
    });
    const chunk = (type, data) => {
      const body = Buffer.concat([Buffer.from(type), data]);
      const out = Buffer.alloc(body.length + 8);
      out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(zlib.crc32(body), body.length + 4);
      return out;
    };
    const head = Buffer.alloc(13);
    head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
    fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
  }
}
