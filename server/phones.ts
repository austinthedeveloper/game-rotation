// Phones as controllers. They get a server of their own, open to the local network only once someone asks for it, that has
// nothing on it but the gamepad page. The game's own server stays private to this computer and passes the buttons along.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http, { type IncomingMessage } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { Duplex } from 'node:stream';
import { PAGES, TYPES } from './pages.ts';
import { accept, type Link } from './socket.ts';
import type { FromPhone, FromPhones, PhonesInfo, ToPhone } from '../shared/types.ts';

const LETTERS = 'ACDEFHJKLMNPRTUVWXY'; // none that look alike
const MOST = 8; // phones at once
const QUIET = 3000; // ms without a word before a phone counts as gone. They say hello every second
const GUESSES = 20; // wrong codes a minute

type Interfaces = Record<string, Pick<os.NetworkInterfaceInfo, 'family' | 'address' | 'internal'>[] | undefined>;
/** This computer's addresses on the local network, likeliest first. */
export function addresses(interfaces: Interfaces = os.networkInterfaces()) {
  const home = (a: string) => (a.startsWith('192.168.') ? 0 : a.startsWith('10.') ? 1 : 2);
  const list = Object.values(interfaces).flatMap((list) => list ?? []).filter((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.'));
  return list.map((a) => a.address).sort((a, b) => home(a) - home(b));
}

interface Phone { link: Link<FromPhone, ToPhone>; number: number; mask: number; heard: number }
/** From the game page: news for the phone with this number. */
type ForPhone = ToPhone & { to: number };

export class Phones {
  readonly code = Array.from({ length: 4 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join('');
  readonly #port: number;
  readonly #pages: string;
  #server: http.Server | null = null;
  readonly #phones = new Map<number, Phone>();
  readonly #numbers = new Map<string, number>(); // a phone's own id -> number, so it's the same controller when it comes back
  #hosts: Pick<Link<ForPhone, FromPhones>, 'send'>[] = []; // game pages that are open. The newest one is in charge
  #wrong: number[] = []; // when wrong codes came in

  /** @param pages the folder with the built phone.html */
  constructor(port: number, pages = PAGES) {
    this.#port = port;
    this.#pages = pages;
    const sweep = setInterval(() => {
      for (const p of this.#phones.values()) if (Date.now() - p.heard > QUIET) this.#drop(p);
    }, 500);
    sweep.unref();
  }

  info(): PhonesInfo {
    const at = this.#server?.address();
    return { on: Boolean(this.#server), port: at && typeof at === 'object' ? at.port : this.#port, code: this.code, addresses: addresses(), connected: this.#phones.size };
  }

  /** The page and the files it asks for, by address. Nothing else is served. */
  #files() {
    const page = fs.readFileSync(path.join(this.#pages, 'phone.html'), 'utf8');
    const parts = [...page.matchAll(/(?:src|href)="(\/[\w./-]+)"/g)].map(([, url]) => [url, url] as const);
    return new Map([['/', '/phone.html'], ...parts]);
  }

  async open() {
    if (this.#server) return;
    const files = this.#files();
    const server = http.createServer((req, res) => {
      const file = files.get((req.url ?? '').split('?')[0]);
      if (req.method !== 'GET' || !file) return res.writeHead(404).end();
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)], 'Cache-Control': 'no-cache', 'X-Frame-Options': 'DENY' });
      res.end(fs.readFileSync(path.join(this.#pages, file)));
    });
    server.on('upgrade', (req, socket) => this.#join(req, socket));
    await new Promise<void>((resolve, reject) => {
      server.once('error', (e: NodeJS.ErrnoException) => reject(new Error(e.code === 'EADDRINUSE' ? `Port ${this.#port} is taken. Set PHONE_PORT to another number and restart.` : e.message)));
      server.listen(this.#port, '0.0.0.0', resolve);
    });
    this.#server = server;
  }

  close() {
    for (const p of [...this.#phones.values()]) this.#drop(p);
    this.#server?.close();
    this.#server = null;
  }

  #host(message: FromPhones) { this.#hosts.at(-1)?.send(message); }

  #drop(phone: Phone) {
    if (this.#phones.get(phone.number) !== phone) return;
    this.#phones.delete(phone.number);
    phone.link.close();
    this.#host({ gone: phone.number });
  }

  #join(req: IncomingMessage, socket: Duplex) {
    socket.on('error', () => socket.destroy());
    const url = new URL(req.url ?? '/', 'http://phone');
    if (req.headers.origin !== `http://${req.headers.host}`) return socket.destroy();
    const link = accept<FromPhone, ToPhone>(req, socket);
    if (!link) return;
    const refuse = (sorry: ToPhone['sorry']) => { link.send({ sorry }); link.close(); };
    this.#wrong = this.#wrong.filter((t) => Date.now() - t < 60000);
    if (this.#wrong.length >= GUESSES) return refuse('wait');
    if (url.searchParams.get('code')?.toUpperCase() !== this.code) { this.#wrong.push(Date.now()); return refuse('code'); }
    const id = url.searchParams.get('id') ?? '';
    if (!/^[\w-]{8,64}$/.test(id)) return refuse('code');

    const number = this.#numbers.get(id) ?? this.#numbers.size + 1;
    const back = this.#phones.get(number); // the same phone, before we noticed it had left
    if (!back && this.#phones.size >= MOST) return refuse('full');
    this.#numbers.set(id, number);
    const phone: Phone = { link, number, mask: 0, heard: Date.now() };
    this.#phones.set(phone.number, phone);
    back?.link.close();
    link.onMessage = ({ mask, ping }) => {
      if (this.#phones.get(phone.number) !== phone) return;
      phone.heard = Date.now();
      if (typeof mask === 'number' && Number.isInteger(mask)) { phone.mask = mask & 0xfff; this.#host({ phone: phone.number, mask: phone.mask }); }
      if (typeof ping === 'number' && Number.isFinite(ping)) this.#host({ phone: phone.number, ping });
    };
    link.onClose = () => this.#drop(phone);
    this.#host({ phone: phone.number, mask: 0, fresh: true });
  }

  /** A game page connecting, from this computer. */
  attach(req: IncomingMessage, socket: Duplex) {
    const link = accept<ForPhone, FromPhones>(req, socket);
    if (!link) return;
    const takeOver = () => { for (const p of this.#phones.values()) link.send({ phone: p.number, mask: p.mask, fresh: true }); };
    this.#hosts.push(link);
    takeOver();
    link.onMessage = ({ to, ...message }) => { if (this.#hosts.at(-1) === link) this.#phones.get(to)?.link.send(message); };
    link.onClose = () => {
      const active = this.#hosts.at(-1) === link;
      this.#hosts = this.#hosts.filter((h) => h !== link);
      if (active) for (const p of this.#phones.values()) this.#host({ phone: p.number, mask: p.mask, fresh: true });
    };
  }
}
