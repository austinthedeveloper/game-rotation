// Phones as controllers. They get a server of their own, open to the local network only once someone asks for it, that has
// nothing on it but the gamepad page. The game's own server stays private to this computer and passes the buttons along.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from './cores.js';
import { accept } from './socket.js';

const PAGES = { '/': ['phone.html', 'text/html'], '/phone.js': ['js/phone.js', 'text/javascript'], '/phone.css': ['phone.css', 'text/css'] };
const LETTERS = 'ACDEFHJKLMNPRTUVWXY'; // none that look alike
const MOST = 8; // phones at once
const QUIET = 3000; // ms without a word before a phone counts as gone. They say hello every second
const GUESSES = 20; // wrong codes a minute

/** This computer's addresses on the local network, likeliest first. */
export function addresses(interfaces = os.networkInterfaces()) {
  const home = (a) => (a.startsWith('192.168.') ? 0 : a.startsWith('10.') ? 1 : 2);
  const list = Object.values(interfaces).flat().filter((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.'));
  return list.map((a) => a.address).sort((a, b) => home(a) - home(b));
}

export class Phones {
  constructor(port) {
    this.port = port;
    this.code = Array.from({ length: 4 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join('');
    this.server = null;
    this.phones = new Map(); // number -> { link, id, mask, heard }
    this.numbers = new Map(); // a phone's own id -> number, so it's the same controller when it comes back
    this.hosts = []; // game pages that are open. The newest one is in charge
    this.wrong = [];
    this.sweep = setInterval(() => {
      for (const p of this.phones.values()) if (Date.now() - p.heard > QUIET) this.#drop(p);
    }, 500);
    this.sweep.unref();
  }

  info() {
    return { on: Boolean(this.server), port: this.port, code: this.code, addresses: addresses(), connected: this.phones.size };
  }

  async open() {
    if (this.server) return;
    const server = http.createServer((req, res) => {
      const [file, type] = PAGES[(req.url ?? '').split('?')[0]] ?? [];
      if (req.method !== 'GET' || !file) return res.writeHead(404).end();
      res.writeHead(200, { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-cache', 'X-Frame-Options': 'DENY' });
      res.end(fs.readFileSync(path.join(ROOT, 'public', file)));
    });
    server.on('upgrade', (req, socket) => this.#join(req, socket));
    await new Promise((resolve, reject) => {
      server.once('error', (e) => reject(new Error(e.code === 'EADDRINUSE' ? `Port ${this.port} is taken. Set PHONE_PORT to another number and restart.` : e.message)));
      server.listen(this.port, '0.0.0.0', resolve);
    });
    this.server = server;
  }

  close() {
    for (const p of [...this.phones.values()]) this.#drop(p);
    this.server?.close();
    this.server = null;
  }

  #host(message) { this.hosts.at(-1)?.send(message); }

  #drop(phone) {
    if (this.phones.get(phone.number) !== phone) return;
    this.phones.delete(phone.number);
    phone.link.close();
    this.#host({ gone: phone.number });
  }

  #join(req, socket) {
    socket.on('error', () => socket.destroy());
    const url = new URL(req.url, 'http://phone');
    if (req.headers.origin !== `http://${req.headers.host}`) return socket.destroy();
    const link = accept(req, socket);
    if (!link) return;
    const refuse = (sorry) => { link.send({ sorry }); link.close(); };
    this.wrong = this.wrong.filter((t) => Date.now() - t < 60000);
    if (this.wrong.length >= GUESSES) return refuse('wait');
    if (url.searchParams.get('code')?.toUpperCase() !== this.code) { this.wrong.push(Date.now()); return refuse('code'); }
    const id = url.searchParams.get('id') ?? '';
    if (!/^[\w-]{8,64}$/.test(id)) return refuse('code');

    const back = this.phones.get(this.numbers.get(id)); // the same phone, before we noticed it had left
    if (!back && this.phones.size >= MOST) return refuse('full');
    if (!this.numbers.has(id)) this.numbers.set(id, this.numbers.size + 1);
    const phone = { link, id, number: this.numbers.get(id), mask: 0, heard: Date.now() };
    this.phones.set(phone.number, phone);
    back?.link.close();
    link.onMessage = ({ mask, ping }) => {
      if (this.phones.get(phone.number) !== phone) return;
      phone.heard = Date.now();
      if (Number.isInteger(mask)) { phone.mask = mask & 0xfff; this.#host({ phone: phone.number, mask: phone.mask }); }
      if (Number.isFinite(ping)) this.#host({ phone: phone.number, ping });
    };
    link.onClose = () => this.#drop(phone);
    this.#host({ phone: phone.number, mask: 0, fresh: true });
  }

  /** A game page connecting, from this computer. */
  attach(req, socket) {
    const link = accept(req, socket);
    if (!link) return;
    const takeOver = () => { for (const p of this.phones.values()) link.send({ phone: p.number, mask: p.mask, fresh: true }); };
    this.hosts.push(link);
    takeOver();
    link.onMessage = ({ to, ...message }) => { if (this.hosts.at(-1) === link) this.phones.get(to)?.link.send(message); };
    link.onClose = () => {
      const active = this.hosts.at(-1) === link;
      this.hosts = this.hosts.filter((h) => h !== link);
      if (active) for (const p of this.phones.values()) this.#host({ phone: p.number, mask: p.mask, fresh: true });
    };
  }
}
