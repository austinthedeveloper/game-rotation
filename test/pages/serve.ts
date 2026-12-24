// Builds the pages, into a folder of its own, and serves them while the page tests run. Everything else they ask for is made up
// by game.ts.
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { build, preview } from 'vite';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext { address: string }
}

export default async function serve({ provide }: TestProject) {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dist-'));
  await build({ logLevel: 'error', build: { outDir, minify: false } });
  const server = await preview({ logLevel: 'error', build: { outDir }, preview: { port: 0, host: '127.0.0.1' } });
  provide('address', `http://localhost:${(server.httpServer.address() as AddressInfo).port}`);
  return async () => {
    await server.close();
    fs.rmSync(outDir, { recursive: true });
  };
}
