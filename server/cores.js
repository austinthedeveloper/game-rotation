// Emulators for the server and the tools. The browser's version is in public/js/console.js.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Emulator } from '../public/js/emulator.js';
import { SYSTEMS } from '../public/js/systems.js';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FIRMWARE = path.join(ROOT, 'firmware');
const packageFolder = (system) => path.join(ROOT, 'node_modules', SYSTEMS[system].package);

export const coreFolder = (system) => path.join(packageFolder(system), 'wasm');

/**
 * Part of a starting point's file name: a save state only fits the emulator version that made it. Null if the emulator isn't
 * installed, so the server can still start and say so.
 */
export const coreVersion = Object.fromEntries(Object.keys(SYSTEMS).map((s) => {
  const file = path.join(packageFolder(s), 'package.json');
  return [s, fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)).version : null];
}));

/** The user's own chip data, by file name. The emulator looks these up itself when a cartridge needs one. */
export function readFirmware() {
  if (!fs.existsSync(FIRMWARE)) return {};
  return Object.fromEntries(fs.readdirSync(FIRMWARE).filter((f) => /^(dsp1b|dsp3|st010)(\.data)?\.rom$|^st01[18]\.rom$/.test(f))
    .map((f) => [f, fs.readFileSync(path.join(FIRMWARE, f))]));
}

export async function createEmulator(system) {
  const { default: createCore } = await import(pathToFileURL(path.join(coreFolder(system), `${SYSTEMS[system].core}.js`)));
  return Emulator.create(createCore, { system, firmware: readFirmware() });
}
