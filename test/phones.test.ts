import test from 'node:test';
import { once } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import type { FromPhones, ToPhone } from '../shared/api.ts';
import { Phones, addresses } from '../server/phones.ts';
import { decode, encode } from '../server/socket.ts';

test('socket messages survive being split up, and odd ones are refused', () => {
  const masked = (text: string) => { const m = [1, 2, 3, 4]; return Buffer.from([0x81, 0x80 | text.length, ...m, ...[...Buffer.from(text)].map((b, i) => b ^ m[i % 4])]); };
  const both = Buffer.concat([masked('{"mask":1}'), masked('{"mask":0}')]);
  for (let cut = 0; cut <= both.length; cut++) {
    const first = decode(both.subarray(0, cut));
    const second = decode(Buffer.concat([first.rest, both.subarray(cut)]));
    assert.deepEqual([...first.messages, ...second.messages].map((m) => m.body.toString()), ['{"mask":1}', '{"mask":0}']);
  }
  assert.throws(() => decode(encode('not masked'))); // browsers always mask
  assert.equal(encode('x'.repeat(200)).readUInt16BE(2), 200);
});

test('phones need the code, keep their number, and reach only the gamepad page', async () => {
  const pages = fs.mkdtempSync(path.join(os.tmpdir(), 'pages-'));
  const files = { 'phone.html': '<link href="/assets/phone.css"><script src="/assets/phone.js"></script>', 'index.html': 'the game', 'assets/phone.css': 'css', 'assets/phone.js': 'js', 'assets/game.js': 'the game' };
  fs.mkdirSync(path.join(pages, 'assets'));
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(pages, name), text);
  const phones = new Phones(0, pages);
  await phones.open();
  const { port, code } = phones.info();
  const base = `127.0.0.1:${port}`;
  // the game's page, listening in
  const seen: FromPhones[] = [];
  const game = http.createServer().on('upgrade', (req, socket) => phones.attach(req, socket)).listen(0, '127.0.0.1');
  await once(game, 'listening');
  const page = new WebSocket(`ws://127.0.0.1:${(game.address() as AddressInfo).port}/phones`);
  page.onmessage = (e: MessageEvent<string>) => { seen.push(JSON.parse(e.data) as FromPhones); };
  await new Promise((r) => { page.onopen = r; });
  const until = async (check: () => boolean) => { for (let i = 0; i < 200 && !check(); i++) await new Promise((r) => setTimeout(r, 10)); assert.ok(check()); };
  const join = (code: string, id: string) => {
    const socket = new WebSocket(`ws://${base}/play?code=${code}&id=${id}`, { headers: { Origin: `http://${base}` } } as unknown as string[]); // Node takes headers here, unlike browsers
    const got: ToPhone[] = [];
    socket.onmessage = (e: MessageEvent<string>) => { got.push(JSON.parse(e.data) as ToPhone); };
    return { socket, got };
  };
  try {
    for (const page of ['/', '/assets/phone.css', '/assets/phone.js']) assert.equal((await fetch(`http://${base}${page}`)).status, 200);
    for (const page of ['/api/library', '/index.html', '/assets/game.js', '/..%2fserver.ts']) assert.equal((await fetch(`http://${base}${page}`)).status, 404);
    const wrong = join('AAAA', 'somebody-else');
    await until(() => wrong.got.some((m) => m.sorry === 'code'));
    assert.equal(phones.info().connected, 0);
    const a = join(code, 'first-phone');
    await until(() => seen.some((m) => m.phone === 1 && m.fresh));
    a.socket.send('{"mask":9}');
    await until(() => seen.some((m) => m.phone === 1 && m.mask === 9));
    a.socket.close();
    await until(() => seen.some((m) => m.gone === 1));
    const b = join(code, 'other-phone');
    await until(() => seen.some((m) => m.phone === 2));
    seen.length = 0;
    const again = join(code, 'first-phone');
    await until(() => seen.some((m) => m.phone === 1 && m.fresh));
    b.socket.close();
    again.socket.close();
  } finally {
    phones.close();
    page.close();
    game.close();
    fs.rmSync(pages, { recursive: true });
  }
});

test('the home network comes first', () => {
  const at = (address: string, internal = false) => [{ family: 'IPv4' as const, address, internal }];
  assert.deepEqual(addresses({ a: at('10.1.2.3'), b: at('127.0.0.1', true), c: at('192.168.1.5'), d: at('169.254.1.1') }), ['192.168.1.5', '10.1.2.3']);
});
