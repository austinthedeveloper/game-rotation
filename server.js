import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { Library } from './server/library.js';
import { ROOT, coreFolder, coreVersion, readFirmware } from './server/cores.js';
import { readGame } from './server/games.js';
import { checkSetup } from './server/setup.js';
import { Phones } from './server/phones.js';
import { Records } from './server/records.js';
import { SYSTEMS } from './public/js/systems.js';

const PORT = Number(process.env.PORT) || 4646;
const PUBLIC = path.join(ROOT, 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm', '.svg': 'image/svg+xml',
};
const library = new Library();
const records = new Records(process.env.RECORDS ?? path.join(ROOT, 'data', 'records.json'));
const phones = new Phones(Number(process.env.PHONE_PORT) || PORT + 1);
const LOCAL = /^(localhost|127\.0\.0\.1)(:\d+)?$/;

const send = (res, status, body, type = 'application/json') => {
  const data = type === 'application/json' ? JSON.stringify(body) : body;
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
  res.end(data);
};

function sendFile(res, base, rel) {
  const file = path.join(base, path.normalize(rel));
  if (!file.startsWith(base + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    return send(res, 404, { error: 'Not found' });
  }
  send(res, 200, fs.readFileSync(file), TYPES[path.extname(file)] ?? 'application/octet-stream');
}

async function readBody(req, limit = 4 * 1024 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    if ((size += c.length) > limit) throw new Error('Request too large');
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

async function handle(req, res) {
  // Local-only server: refuse other hosts (DNS rebinding) and cross-site writes.
  if (!LOCAL.test(req.headers.host ?? '')) return send(res, 403, { error: 'Forbidden' });
  if (req.method !== 'GET' && req.headers.origin !== `http://${req.headers.host}`) return send(res, 403, { error: 'Forbidden' });

  const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const [, area, id, file] = url.split('/');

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
      return rom ? send(res, 200, readGame(rom.file).bytes, 'application/octet-stream') : send(res, 404, { error: 'No such ROM' });
    }
    if (area === 'state') {
      const challenge = library.find(id);
      const state = challenge && library.stateFile(challenge);
      return state && fs.existsSync(state)
        ? send(res, 200, fs.readFileSync(state), 'application/octet-stream')
        : send(res, 404, { error: 'Start state is not ready' });
    }
    if (area === 'core' && Object.hasOwn(SYSTEMS, id)) return sendFile(res, coreFolder(id), file ?? '');
    return sendFile(res, PUBLIC, url === '/' ? 'index.html' : url);
  }
  if (req.method === 'POST' && url === '/api/custom') {
    const { state, ...challenge } = JSON.parse(await readBody(req));
    return send(res, 201, library.saveCustom(challenge, Buffer.from(state ?? '', 'base64')));
  }
  if (req.method === 'POST' && ['/api/scores', '/api/names', '/api/votes'].includes(url)) {
    const { level, seconds, scores, ids, name, up, down } = JSON.parse(await readBody(req));
    if (url !== '/api/names' && !library.find(level)) throw new Error('No such level');
    const added = url === '/api/scores' ? records.add(level, seconds, scores).added : null;
    if (url === '/api/names') records.rename(ids, name);
    if (url === '/api/votes') records.vote(level, up, down);
    return send(res, 200, { added, records: records.data });
  }
  if (req.method === 'POST' && url === '/api/phones') {
    if (JSON.parse(await readBody(req)).on) await phones.open(); else phones.close();
    return send(res, 200, phones.info());
  }
  if (req.method === 'DELETE' && url.startsWith('/api/custom/')) {
    library.deleteCustom(url.slice('/api/custom/'.length));
    return send(res, 200, { ok: true });
  }
  send(res, 405, { error: 'Method not allowed' });
}

const server = http.createServer((req, res) => {
  handle(req, res).catch((e) => { if (!res.headersSent) send(res, 400, { error: e.message }); });
});
server.on('upgrade', (req, socket) => {
  const { host = '', origin } = req.headers;
  if (req.url === '/phones' && LOCAL.test(host) && origin === `http://${host}`) phones.attach(req, socket);
  else socket.destroy();
});
server.listen(PORT, '127.0.0.1', () => {
  const { roms, challenges } = library.list();
  console.log(`Game Rotation: http://localhost:${PORT}`);
  console.log(`${roms.length} ROMs, ${challenges.length} challenges, ${challenges.filter((c) => !c.ready && !c.missing).length} still being prepared`);
  if (!roms.length || Object.values(coreVersion).includes(null)) console.log(`Something's missing. See http://localhost:${PORT}/setup.html`);
});
