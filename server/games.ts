// Reads game files: works out which console they're for, unzips them, and tidies up old dump formats.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import type { SystemId } from '../shared/systems.ts';

const SNES = /\.(sfc|smc|fig|swc)$/i;
const GENESIS = /\.(md|gen|smd|bin)$/i;
const LARGEST = 16 * 1024 * 1024; // more than any cartridge held

const ARCHIVE = /\.(7z|rar)$/i; // can't be opened, but worth telling the player about

/** Paths of everything that could be a game under a folder, however deep. Folders starting with a dot are skipped. */
export function findGames(folder: string): string[] {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    if (entry.name.startsWith('.')) return [];
    if (entry.isDirectory()) return findGames(full);
    return SNES.test(entry.name) || GENESIS.test(entry.name) || /\.zip$/i.test(entry.name) || ARCHIVE.test(entry.name) ? [full] : [];
  });
}

/** A game, with its bytes in the plain form the emulator wants. */
export interface Game { system: SystemId; bytes: Buffer }

/** Returns null if it isn't a game we can play. */
export function readGame(file: string): Game | null {
  if (ARCHIVE.test(file)) throw new Error('this kind of archive can\'t be opened, so extract the game or zip it instead');
  let name = file;
  let bytes: Buffer = fs.readFileSync(file);
  if (/\.zip$/i.test(file)) {
    const entry = zipEntries(bytes).find((e) => SNES.test(e.name) || GENESIS.test(e.name));
    if (!entry) return null;
    ({ name } = entry);
    bytes = unzip(bytes, entry);
  }
  if (SNES.test(name)) return { system: 'snes', bytes: bytes.length % 1024 === 512 ? bytes.subarray(512) : bytes }; // drop copier header
  const cartridge = plainGenesis(bytes);
  return cartridge && { system: 'genesis', bytes: cartridge };
}

const isGenesis = (b: Buffer) => /^.?SEGA/s.test(b.toString('latin1', 0x100, 0x105)); // .bin and .md can be anything, so look inside

/** SMD files have a 512-byte header, then blocks of 16 KB with the odd bytes first and the even bytes second. */
function plainGenesis(bytes: Buffer) {
  if (isGenesis(bytes)) return bytes;
  if (bytes.length % 1024 !== 512) return null;
  const body = bytes.subarray(512);
  if (isGenesis(body)) return body;
  const out = Buffer.alloc(body.length);
  for (let block = 0; block + 0x4000 <= body.length; block += 0x4000) {
    for (let i = 0; i < 0x2000; i++) {
      out[block + i * 2 + 1] = body[block + i];
      out[block + i * 2] = body[block + 0x2000 + i];
    }
  }
  return isGenesis(out) ? out : null;
}

interface ZipEntry { name: string; encrypted: boolean; method: number; crc: number; packed: number; offset: number }

/** The files listed in a zip's directory, which sits at its end. */
function zipEntries(zip: Buffer) {
  let end = zip.length - 22;
  while (end >= 0 && zip.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error('not a complete zip file');
  const entries: ZipEntry[] = [];
  let at = zip.readUInt32LE(end + 16);
  for (let n = zip.readUInt16LE(end + 10); n > 0; n--) {
    if (zip.readUInt32LE(at) !== 0x02014b50) throw new Error('damaged zip file');
    const nameEnd = at + 46 + zip.readUInt16LE(at + 28);
    entries.push({
      name: zip.toString('utf8', at + 46, nameEnd), encrypted: Boolean(zip.readUInt16LE(at + 8) & 1), method: zip.readUInt16LE(at + 10),
      crc: zip.readUInt32LE(at + 16), packed: zip.readUInt32LE(at + 20), offset: zip.readUInt32LE(at + 42),
    });
    at = nameEnd + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return entries;
}

function unzip(zip: Buffer, { encrypted, method, crc, packed, offset }: ZipEntry) {
  if (encrypted) throw new Error('the zip has a password');
  if (method !== 0 && method !== 8) throw new Error('the zip uses an unusual kind of compression');
  const start = offset + 30 + zip.readUInt16LE(offset + 26) + zip.readUInt16LE(offset + 28);
  const data = zip.subarray(start, start + packed);
  const bytes = method ? zlib.inflateRawSync(data, { maxOutputLength: LARGEST }) : data;
  if (zlib.crc32(bytes) !== crc) throw new Error('damaged zip file');
  return bytes;
}
