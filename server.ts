import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import type { ViteDevServer } from 'vite';
import { Library, messageOf } from './server/library.ts';
import { ROOT, coreFolder, coreVersion, readFirmware } from './server/cores.ts';
import { readGame } from './server/games.ts';
import { PAGES, TYPES } from './server/pages.ts';
import { checkSetup } from './server/setup.ts';
import { Phones } from './server/phones.ts';
import { Records } from './server/records.ts';
import { SYSTEMS, type SystemId } from './shared/systems.ts';
import type { CustomLevel, Entry } from './shared/types.ts';

const PORT = Number(process.env.PORT) || 4646;
/** For working on the pages: Vite serves them from their source, and changes show up at once. */
const DEV = process.argv.includes('--dev');
const library = new Library();
const records = new Records(process.env.RECORDS ?? path.join(ROOT, 'data', 'records.json'));
const phones = new Phones(Number(process.env.PHONE_PORT) || PORT + 1);
const LOCAL = /^(localhost|127\.0\.0\.1)(:\d+)?$/;
const isSystem = (id: string): id is SystemId => Object.hasOwn(SYSTEMS, id);
let vite: ViteDevServer | undefined;

function sendBytes(res: ServerResponse, status: number, data: string | Buffer, type = 'application/octet-stream') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
  res.end(data);
}
const send = (res: ServerResponse, status: number, body: unknown) => sendBytes(res, status, JSON.stringify(body), 'application/json');

function sendFile(res: ServerResponse, base: string, rel: string) {
  const file = path.join(base, path.normalize(rel));
  if (!file.startsWith(base + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    return send(res, 404, { error: 'Not found' });
  }
  sendBytes(res, 200, fs.readFileSync(file), TYPES[path.extname(file)]);
}

async function readBody<T>(req: IncomingMessage, limit = 4 * 1024 * 1024): Promise<Partial<T>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req as AsyncIterable<Buffer>) {
    if ((size += c.length) > limit) throw new Error('Request too large');
    chunks.push(c);
  }
  return JSON.parse(Buffer.concat(chunks).toString()) as Partial<T>;
}

async function handle(req: IncomingMessage, res: ServerResponse) {
  // Local-only server: refuse other hosts (DNS rebinding) and cross-site writes.
  if (!LOCAL.test(req.headers.host ?? '')) return send(res, 403, { error: 'Forbidden' });
  if (req.method !== 'GET' && req.headers.origin !== `http://${req.headers.host}`) return send(res, 403, { error: 'Forbidden' });

  const url = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  const [, area, id = '', file = ''] = url.split('/');

  if (req.method === 'GET') {
    if (url === '/api/library') return send(res, 200, library.list());
    if (url === '/api/records') return send(res, 200, records.data);
    if (url === '/api/setup') return send(res, 200, checkSetup(library, phones.info()));
    if (url === '/api/phones') return send(res, 200, phones.info());
    if (url === '/api/firmware') {
      return send(res, 200, Object.fromEntries(Object.entries(readFirmware()).map(([name, bytes]) => [name, bytes.toString('base64')])));
    }
    if (area === 'rom') {
      const rom = library.roms().find((r) => r.id === id);
      const game = rom && readGame(rom.file);
      return game ? sendBytes(res, 200, game.bytes) : send(res, 404, { error: 'No such ROM' });
    }
    if (area === 'state') {
      const challenge = library.find(id);
      const state = challenge && library.stateFile(challenge);
      return state && fs.existsSync(state) ? sendBytes(res, 200, fs.readFileSync(state)) : send(res, 404, { error: 'Start state is not ready' });
    }
    if (area === 'core' && isSystem(id)) return sendFile(res, coreFolder(id), file);
    if (vite) return vite.middlewares(req, res);
    return sendFile(res, PAGES, url === '/' ? 'index.html' : url);
  }
  if (req.method === 'POST' && url === '/api/custom') {
    const { state = '', ...challenge } = await readBody<CustomLevel>(req);
    return send(res, 201, library.saveCustom(challenge, Buffer.from(state, 'base64')));
  }
  if (req.method === 'POST' && url === '/api/scores') {
    const { level = '', seconds = 0, scores = [] } = await readBody<{ level: string; seconds: number; scores: Pick<Entry, 'name' | 'score'>[] }>(req);
    checkLevel(level);
    const { added } = records.add(level, seconds, scores);
    return send(res, 200, { added, records: records.data });
  }
  if (req.method === 'POST' && url === '/api/names') {
    const { ids = [], name = '' } = await readBody<{ ids: string[]; name: string }>(req);
    records.rename(ids, name);
    return send(res, 200, { records: records.data });
  }
  if (req.method === 'POST' && url === '/api/votes') {
    const { level = '', up = 0, down = 0 } = await readBody<{ level: string; up: number; down: number }>(req);
    checkLevel(level);
    records.vote(level, up, down);
    return send(res, 200, { records: records.data });
  }
  if (req.method === 'POST' && url === '/api/phones') {
    if ((await readBody<{ on: boolean }>(req)).on) await phones.open(); else phones.close();
    return send(res, 200, phones.info());
  }
  if (req.method === 'DELETE' && url.startsWith('/api/custom/')) {
    library.deleteCustom(url.slice('/api/custom/'.length));
    return send(res, 200, { ok: true });
  }
  send(res, 405, { error: 'Method not allowed' });
}

function checkLevel(id: string) {
  if (!library.find(id)) throw new Error('No such level');
}

const server = http.createServer((req, res) => {
  handle(req, res).catch((e: unknown) => { if (!res.headersSent) send(res, 400, { error: messageOf(e) }); });
});
server.on('upgrade', (req, socket) => {
  const { host = '', origin } = req.headers;
  if (vite && req.headers['sec-websocket-protocol']?.startsWith('vite-')) return; // Vite listens for its own
  if (req.url === '/phones' && LOCAL.test(host) && origin === `http://${host}`) phones.attach(req, socket);
  else socket.destroy();
});
if (DEV) {
  const { createServer } = await import('vite');
  // 'native' because the usual way writes a temporary file, which `node --watch` takes for a change
  vite = await createServer({ configLoader: 'native', server: { middlewareMode: true, ws: { server } } });
} else if (!fs.existsSync(path.join(PAGES, 'index.html'))) {
  console.error('The pages haven\'t been built yet. Start the game with npm start, which does that first.');
  process.exit(1);
}
server.listen(PORT, '127.0.0.1', () => {
  const { roms, challenges } = library.list();
  console.log(`Game Rotation: http://localhost:${PORT}`);
  console.log(`${roms.length} ROMs, ${challenges.length} challenges, ${challenges.filter((c) => !c.ready && !c.missing).length} still being prepared`);
  if (!roms.length || Object.values(coreVersion).includes(null)) console.log(`Something's missing. See http://localhost:${PORT}/setup.html`);
});
