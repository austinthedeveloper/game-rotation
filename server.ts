import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import type { ViteDevServer } from 'vite';
import { Library } from './server/library.ts';
import { ROOT, coreFolder, coreVersion, readFirmware } from './server/cores.ts';
import { readGame } from './server/games.ts';
import { PAGES, TYPES } from './server/pages.ts';
import { checkSetup } from './server/setup.ts';
import { Phones } from './server/phones.ts';
import { Ghosts } from './server/ghosts.ts';
import { Records } from './server/records.ts';
import { SYSTEMS } from './shared/systems.ts';
import { messageOf } from './shared/text.ts';
import type { Getters, Posts } from './shared/api.ts';

const PORT = Number(process.env.PORT) || 4646;
/** For working on the pages: Vite serves them from their source, and changes show up at once. */
const DEV = process.argv.includes('--dev');
const library = new Library();
const scores = process.env.RECORDS ?? path.join(ROOT, 'data', 'records.json');
const records = new Records(scores);
const ghosts = new Ghosts(path.join(path.dirname(scores), 'ghosts'));
const phones = new Phones(Number(process.env.PHONE_PORT) || PORT + 1);
const LOCAL = /^(localhost|127\.0\.0\.1)(:\d+)?$/;
const isOneOf = <T extends object>(table: T, key: string): key is Extract<keyof T, string> => Object.hasOwn(table, key);
let vite: ViteDevServer | undefined;

/** Answers to GET /api/ and the name. */
const getters: { [K in keyof Getters]: () => Getters[K] } = {
  library: () => library.list(),
  records: () => records.data,
  setup: () => checkSetup(library, phones.info()),
  phones: () => phones.info(),
  firmware: () => Object.fromEntries(Object.entries(readFirmware()).map(([name, bytes]) => [name, bytes.toString('base64')])),
};

/** Answers to POST /api/ and the name. Any part of the body could be missing. */
const posts: { [K in keyof Posts]: (body: Partial<Posts[K]['body']>) => Posts[K]['answer'] | Promise<Posts[K]['answer']> } = {
  scores({ level = '', seconds = 0, scores = [] }) {
    checkLevel(level);
    const { added } = records.add(level, seconds, scores);
    return { added, records: records.data };
  },
  names({ ids = [], name = '' }) {
    records.rename(ids, name);
    return { records: records.data };
  },
  ghosts({ level = '', seconds = 0, entry = '', run }) {
    const scored = boardOf(level, seconds).find((e) => e.id === entry);
    if (!scored) throw new Error('No such score');
    return { kept: ghosts.keep(level, seconds, checkLevel(level), scored, run) };
  },
  votes({ level = '', up = 0, down = 0 }) {
    checkLevel(level);
    records.vote(level, up, down);
    return { records: records.data };
  },
  async phones({ on = false }) {
    if (on) await phones.open(); else phones.close();
    return phones.info();
  },
  custom: (level) => library.saveCustom(level),
};

/** Returns what identifies the level's starting point. */
function checkLevel(id: string) {
  const level = library.find(id);
  if (!level) throw new Error('No such level');
  return path.basename(library.stateFile(level));
}
const boardOf = (level: string, seconds: number) => records.data.boards[`${level}:${seconds}`] ?? [];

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

async function readBody(req: IncomingMessage, limit = 4 * 1024 * 1024): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req as AsyncIterable<Buffer>) {
    if ((size += c.length) > limit) throw new Error('Request too large');
    chunks.push(c);
  }
  return JSON.parse(Buffer.concat(chunks).toString());
}

async function handle(req: IncomingMessage, res: ServerResponse) {
  // Local-only server: refuse other hosts (DNS rebinding) and cross-site writes.
  if (!LOCAL.test(req.headers.host ?? '')) return send(res, 403, { error: 'Forbidden' });
  if (req.method !== 'GET' && req.headers.origin !== `http://${req.headers.host}`) return send(res, 403, { error: 'Forbidden' });

  const url = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  const [, area, id = '', file = ''] = url.split('/');

  if (req.method === 'GET') {
    if (area === 'api' && isOneOf(getters, id)) return send(res, 200, getters[id]());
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
    if (area === 'ghost') return send(res, 200, ghosts.find(id, Number(file), checkLevel(id), boardOf(id, Number(file))));
    if (area === 'core' && isOneOf(SYSTEMS, id)) return sendFile(res, coreFolder(id), file);
    if (vite) return vite.middlewares(req, res);
    return sendFile(res, PAGES, url === '/' ? 'index.html' : url);
  }
  if (req.method === 'POST' && area === 'api' && isOneOf(posts, id)) {
    const answer = posts[id] as (body: unknown) => unknown; // each checks what it's given
    return send(res, 200, await answer(await readBody(req)));
  }
  if (req.method === 'DELETE' && area === 'api' && id === 'custom') {
    library.deleteCustom(file);
    return send(res, 200, { ok: true });
  }
  send(res, 405, { error: 'Method not allowed' });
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
