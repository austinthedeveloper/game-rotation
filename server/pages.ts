// Where the built pages are, and what kinds of file they come in.
import path from 'node:path';
import { ROOT } from './cores.ts';

/** `vite build` puts them here. `npm start` does that first. */
export const PAGES = path.join(ROOT, 'dist');

export const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm', '.svg': 'image/svg+xml',
};
