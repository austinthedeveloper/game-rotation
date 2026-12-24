// Emulators for the server and the tools. The browser's version is in web/src/devices/console.ts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Emulator, type CreateCore, type Firmware } from '../shared/emulator.ts';
import { SYSTEM_IDS, SYSTEMS, type SystemId } from '../shared/systems.ts';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FIRMWARE = path.join(ROOT, 'firmware');
const packageFolder = (system: SystemId) => path.join(ROOT, 'node_modules', SYSTEMS[system].package);

export const coreFolder = (system: SystemId) => path.join(packageFolder(system), 'wasm');

export type CoreVersions = Record<SystemId, string | null>;

/**
 * Part of a starting point's file name: a save state only fits the emulator version that made it. Null if the emulator isn't
 * installed, so the server can still start and say so.
 */
export const coreVersion = Object.fromEntries(SYSTEM_IDS.map((s) => {
  const file = path.join(packageFolder(s), 'package.json');
  return [s, fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as { version: string }).version : null];
})) as CoreVersions;

/** The user's own chip data, by file name. The emulator looks these up itself when a cartridge needs one. */
export function readFirmware(): Record<string, Buffer> {
  if (!fs.existsSync(FIRMWARE)) return {};
  return Object.fromEntries(fs.readdirSync(FIRMWARE).filter((f) => /^(dsp1b|dsp3|st010)(\.data)?\.rom$|^st01[18]\.rom$/.test(f))
    .map((f) => [f, fs.readFileSync(path.join(FIRMWARE, f))]));
}

export async function createEmulator(system: SystemId) {
  const { default: createCore } = await import(pathToFileURL(path.join(coreFolder(system), `${SYSTEMS[system].core}.js`)).href) as { default: CreateCore };
  const firmware: Firmware = readFirmware();
  return Emulator.create(createCore, { system, firmware });
}
