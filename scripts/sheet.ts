// Screenshots of games, collected into contact sheets.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import type { Emulator } from '../shared/emulator.ts';

const TILE = 320; // the widest picture any console makes

/** A screenshot for a Sheet. */
export interface Shot { px: Uint32Array<ArrayBuffer>; width: number }

export function shot(emu: Emulator): Shot {
  const px = new Uint32Array(TILE * 224);
  const sx = emu.width > 400 ? 2 : 1; // high-resolution screens are shown at half size
  const sy = emu.height > 300 ? 2 : 1;
  const width = Math.min(TILE, emu.width / sx);
  for (let y = 0; y < Math.min(224, emu.height / sy); y++) {
    for (let x = 0; x < width; x++) px[y * TILE + x] = emu.pixels[y * sy * emu.width + x * sx];
  }
  return { px, width };
}

/** Collects screenshots into one contact-sheet PNG. */
export class Sheet {
  readonly #columns: number;
  readonly #shots: Uint32Array[] = [];
  #width = 0;

  constructor(columns = 6) { this.#columns = columns; }
  add(...shots: Shot[]) {
    for (const { px, width } of shots) { this.#shots.push(px); this.#width = Math.max(this.#width, width); }
  }
  save(file: string) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const cols = Math.min(this.#columns, this.#shots.length);
    const w = cols * (this.#width + 4);
    const h = Math.ceil(this.#shots.length / cols) * 228;
    const raw = Buffer.alloc(h * (w * 3 + 1));
    this.#shots.forEach((px, i) => {
      const ox = (i % cols) * (this.#width + 4), oy = Math.floor(i / cols) * 228;
      for (let y = 0; y < 224; y++) for (let x = 0; x < this.#width; x++) {
        const c = px[y * TILE + x], o = (oy + y) * (w * 3 + 1) + 1 + (ox + x) * 3;
        raw[o] = c & 255; raw[o + 1] = (c >> 8) & 255; raw[o + 2] = (c >> 16) & 255;
      }
    });
    const chunk = (type: string, data: Buffer) => {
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

/**
 * One contact sheet for each game, a row for each level: `add(id, shots)` in order, then `done()`. Each is saved once the next
 * game starts, named after the start of its ids. Without a folder it does nothing.
 */
export function sheets(folder: string | undefined, columns: number, prefix = '') {
  let game = '';
  let sheet: Sheet | null = null;
  const done = () => { if (sheet && folder) sheet.save(path.join(folder, `${prefix}${game}.png`)); sheet = null; };
  return {
    add(id: string, shots: Shot[]) {
      if (!folder || !shots.length) return;
      const now = id.split('-')[0];
      if (sheet && now !== game) done();
      game = now;
      sheet ??= new Sheet(columns);
      sheet.add(...shots);
    },
    done,
  };
}
