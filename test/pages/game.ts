// What the page tests share: the real pages in a real browser, with a made-up server, game, controllers, phones and clock.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page, type WebSocketRoute } from 'playwright-core';
import { expect, inject, test as base } from 'vitest';
import type { Check, CustomLevel, ForPhone, FromPhones, LevelInfo, PhonesInfo, Posts } from '../../shared/api.ts';
import type { Button } from '../../shared/buttons.ts';
import { Ghosts } from '../../server/ghosts.ts';
import { Records } from '../../server/records.ts';
import type { RuleId } from '../../web/src/party/house-rules.ts';
import { BAD, coreScript, LEVELS, romsFor, START } from './cartridge.ts';

/** Where each button is on a controller, as browsers number them. */
const PAD: Record<Button, number> = { b: 0, a: 1, y: 2, x: 3, l: 4, r: 5, select: 8, start: 9, up: 12, down: 13, left: 14, right: 15 };
const TAP = 0.05; // seconds a button is held, and then left alone

interface TestPad { index: number; id: string; connected: boolean; mapping: string; axes: number[]; buttons: { pressed: boolean }[] }
declare global {
  var testPads: (TestPad | null)[];
}

/** Uses a browser that's already installed, so there's nothing to download. */
async function openBrowser() {
  const problems: string[] = [];
  for (const channel of ['chrome', 'msedge']) {
    try { return await chromium.launch({ channel }); } catch (e) { problems.push(String(e)); }
  }
  throw new Error(`The page tests need Chrome or Edge.\n${problems.join('\n')}`);
}

export class Game {
  readonly page: Page;
  /** The levels there are. Change them before open(), or with setLevels() after. */
  levels: LevelInfo[] = [LEVELS.meadow, LEVELS.caves, LEVELS.harbor];
  /** What the Setup page is told. */
  checks: Check[] = [];
  /** Ids of the games that won't load. */
  readonly bad = new Set<string>();
  /** Whether the server answers. */
  online = true;
  phonesInfo: PhonesInfo = { on: false, port: 4647, code: 'WXYZ', addresses: ['192.168.1.5', '10.0.0.5'], connected: 0 };
  /** Everything the pages sent the server. */
  readonly sent: { what: string; body: unknown }[] = [];
  /** What the lobby told the phones. */
  readonly told: ForPhone[] = [];
  /** Errors the page ran into. A test that causes some on purpose has to clear them. */
  readonly problems: string[] = [];
  /** The real leaderboards, in a file of their own. */
  readonly records: Records;
  readonly ghosts: Ghosts;
  #phones?: WebSocketRoute;

  constructor(page: Page, folder: string) {
    this.page = page;
    this.records = new Records(path.join(folder, 'records.json'));
    this.ghosts = new Ghosts(path.join(folder, 'ghosts'));
  }

  static async create(context: BrowserContext, folder: string) {
    const game = new Game(await context.newPage(), folder);
    const { page } = game;
    page.on('pageerror', (e) => game.problems.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') game.problems.push(m.text()); });
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000); // from here time only passes when a test says so
    await page.addInitScript(() => {
      globalThis.testPads = [null, null, null, null];
      Object.defineProperty(navigator, 'getGamepads', { value: () => globalThis.testPads });
    });
    await page.route(/\/(api|rom|state|core|ghost)\//, async (route) => {
      if (!game.online) return route.abort();
      const request = route.request();
      const [, area, what, file = ''] = new URL(request.url()).pathname.split('/');
      if (area === 'rom') return route.fulfill({ body: game.bad.has(what) ? BAD : Buffer.alloc(512) });
      if (area === 'ghost') return route.fulfill({ json: game.ghosts.find(what, Number(file), '', game.records.data.boards[`${what}:${file}`] ?? []) });
      if (area === 'state') return game.levels.some((c) => c.id === what && c.ready) ? route.fulfill({ body: START }) : route.fulfill({ status: 404, json: { error: 'Start state is not ready' } });
      if (area === 'core') return file.endsWith('.js') ? route.fulfill({ contentType: 'text/javascript', body: coreScript(what) }) : route.fulfill({ body: Buffer.alloc(8) });
      if (request.method() === 'GET') return route.fulfill({ json: game.#get(what) });
      const body: unknown = request.method() === 'POST' ? request.postDataJSON() : file;
      game.sent.push({ what, body });
      try { return await route.fulfill({ json: game.#post(what, body) }); } catch (e) { return route.fulfill({ status: 400, json: { error: String(e) } }); }
    });
    await page.routeWebSocket(/\/phones$/, (socket) => {
      game.#phones = socket;
      socket.onMessage((text) => { game.told.push(JSON.parse(String(text)) as ForPhone); });
    });
    return game;
  }

  #get(what: string) {
    switch (what) {
      case 'library': return { roms: romsFor(this.levels), challenges: this.levels };
      case 'records': return this.records.data;
      case 'setup': return this.checks;
      case 'phones': return this.phonesInfo;
      default: return {}; // no chip data
    }
  }

  #post(what: string, sent: unknown): unknown {
    switch (what) {
      case 'scores': {
        const { level, seconds, scores } = sent as Posts['scores']['body'];
        return { added: this.records.add(level, seconds, scores).added, records: this.records.data };
      }
      case 'ghosts': {
        const { level, seconds, entry, run } = sent as Posts['ghosts']['body'];
        return { kept: this.ghosts.keep(level, seconds, '', this.records.data.boards[`${level}:${seconds}`].find((e) => e.id === entry)!, run) };
      }
      case 'names': {
        const { ids, name } = sent as Posts['names']['body'];
        this.records.rename(ids, name);
        return { records: this.records.data };
      }
      case 'votes': {
        const { level, up, down } = sent as Posts['votes']['body'];
        this.records.vote(level, up, down);
        return { records: this.records.data };
      }
      case 'phones':
        this.phonesInfo.on = (sent as Posts['phones']['body']).on;
        return this.phonesInfo;
      default: { // a level from the studio, saved or deleted
        if (typeof sent === 'string') { this.levels = this.levels.filter((c) => c.id !== sent); return { ok: true }; }
        const { state: _, ...level } = sent as CustomLevel;
        const saved: LevelInfo = { id: 'custom-1', system: 'snes', categories: [], custom: true, ready: true, ...level };
        this.levels = [...this.levels, saved];
        return saved;
      }
    }
  }

  /** Goes to a page, with only these house rules on. Null leaves them as they come. */
  async open(address = '/', rules: RuleId[] | null = []) {
    const all: RuleId[] = ['twists', 'potato', 'picks', 'finale', 'votes', 'ghosts', 'teams'];
    if (rules) await this.page.addInitScript((chosen) => { localStorage.setItem('game-rotation:rules', chosen); }, JSON.stringify(Object.fromEntries(all.map((id) => [id, rules.includes(id)]))));
    await this.page.goto(inject('address') + address);
    if (/^\/(\?|$)/.test(address)) await expect.poll(() => this.text('#chosen')).not.toBe(''); // the levels are in
  }

  // ------------------------------------------------------------------ time and buttons
  /** Lets some seconds go by. */
  async pass(seconds: number) { await this.page.clock.runFor(Math.round(seconds * 1000)); }

  async plugIn(index: number, more: Partial<TestPad> = {}) {
    await this.page.evaluate(([index, more]) => {
      globalThis.testPads[index] = {
        index, id: 'Test pad (Vendor: 0000)', connected: true, mapping: 'standard', axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })), ...more,
      };
    }, [index, more] as const);
    await this.pass(TAP);
  }
  async unplug(index: number) {
    await this.page.evaluate((i) => { globalThis.testPads[i] = null; }, index);
    await this.pass(TAP);
  }
  /** Holds down a button on a controller, or lets go of it. */
  async hold(index: number, button: Button, pressed = true) {
    await this.page.evaluate(([i, at, pressed]) => { globalThis.testPads[i]!.buttons[at].pressed = pressed; }, [index, PAD[button], pressed] as const);
    await this.pass(TAP);
  }
  async press(index: number, button: Button, times = 1) {
    for (let i = 0; i < times; i++) { await this.hold(index, button); await this.hold(index, button, false); }
  }
  /** Taps a key. */
  async key(key: string) {
    await this.page.keyboard.down(key);
    await this.pass(TAP);
    await this.page.keyboard.up(key);
    await this.pass(TAP);
  }
  /** Something from a phone, by way of the server. */
  async fromPhone(message: FromPhones) { this.#phones?.send(JSON.stringify(message)); await this.pass(TAP); }

  // ------------------------------------------------------------------ what's on the page
  text(selector: string) { return this.page.locator(selector).innerText(); }
  /** Waits until part of the page says something. */
  async says(selector: string, text: string | RegExp) {
    await expect.poll(() => this.text(selector), { message: selector, timeout: 5000 }).toMatch(typeof text === 'string' ? new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : text);
  }
  visible(selector: string) { return this.page.locator(selector).isVisible(); }
  /** The id, or else the text, of what has the focus. */
  focused() { return this.page.evaluate(() => document.activeElement?.id || document.activeElement?.textContent); }

  // ------------------------------------------------------------------ playing
  /** Joins with this many controllers and starts a match. */
  async start(players: number, { rounds = 3, seconds = 20 } = {}) {
    await this.page.selectOption('#rounds', String(rounds));
    await this.page.selectOption('#seconds', String(seconds));
    for (let i = 0; i < players; i++) { await this.plugIn(i); await this.press(i, 'a'); }
    await this.press(0, 'start');
  }
  /** Skips what a round is about and counts down, to where it's being played. */
  async begin(round = 1) {
    await this.says('#card', new RegExp(`Round ${round} of`, 'i'));
    await this.press(0, 'start');
    await this.pass(2.5);
    await expect.poll(() => this.visible('#card')).toBe(false);
  }
  /** Lets the clock run out. */
  async finish(round = 1, seconds = 20) {
    await this.pass(seconds);
    await this.says('#card h2', `Round ${round} complete`);
  }
}

interface Fixtures { browser: Browser; game: Game }

/** A test with a page of its own. It fails if the page has an error, even one the test didn't look for. */
export const test = base.extend<Fixtures>({
  // eslint-disable-next-line no-empty-pattern -- Vitest insists on one here
  browser: [async ({}, use) => { const browser = await openBrowser(); await use(browser); await browser.close(); }, { scope: 'file' }],
  game: async ({ browser }, use) => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'pages-'));
    const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
    const game = await Game.create(context, folder);
    await use(game);
    await context.close();
    fs.rmSync(folder, { recursive: true });
    expect(game.problems).toStrictEqual([]);
  },
});
export { expect };
