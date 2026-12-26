// What goes on the card over the screens: standings, stickers, names and buttons, and how players work it.
import { BIT } from '../../../shared/buttons.ts';
import { scoreText } from '../../../shared/challenge.ts';
import type { Entry } from '../../../shared/api.ts';
import type { Finish } from '../../../shared/level.ts';
import { steer } from '../devices/menu.ts';
import { COLORS, CONFIRM, isBot, party, playerOn, presses, type Player } from '../party/party.ts';
import { stickerFor, type Award, type Sticker } from '../rules/awards.ts';
import { places } from '../rules/rotation.ts';
import { teamOf } from '../rules/teams.ts';
import { $, el } from '../ui/dom.ts';

/** A player's colour and number, the same everywhere they appear. No player means a computer filling a seat. */
export function plate(i: number) {
  const node = el('span', { className: 'plate', textContent: i < 0 ? 'CPU' : `P${i + 1}` });
  if (i >= 0) node.style.setProperty('--c', COLORS[i]);
  return node;
}

/** One cell per round: who won it, the one being played, and those to come. */
export function roundStrip(count: number, current = -1) {
  return el('ol', { className: 'strip', ariaLabel: 'Rounds so far' }, ...Array.from({ length: count }, (_, i) => {
    const winners = party.history.at(i);
    const cell = el('li', { className: i === current && !winners ? 'now' : '' });
    if (winners) {
      cell.className = 'done';
      cell.append(...winners.map((w) => { const s = el('span', { textContent: w + 1 }); s.style.setProperty('--c', COLORS[w]); return s; }));
      if (!winners.length) cell.append(el('span', { textContent: '-' }));
    }
    cell.ariaLabel = `Round ${i + 1}: ${winners ? (winners.map((w) => `Player ${w + 1}`).join(' and ') || 'nobody') : i === current ? 'now' : 'to come'}`;
    return cell;
  }));
}

/** Rows of a leaderboard. `mine` maps an entry's id to the player who just got it. */
export function boardRows(challenge: { finish?: Finish }, entries: Entry[], mine = new Map<string, number>()) {
  const place = places(entries.map((e) => e.score));
  return entries.map((e, i) => {
    const player = mine.get(e.id);
    const li = el('li', { className: player === undefined ? '' : 'mine' }, el('span', { textContent: place[i] }), el('b', { textContent: e.name }), el('span', { textContent: scoreText(challenge, e.score) }));
    if (player !== undefined) li.style.setProperty('--c', COLORS[player]);
    return li;
  });
}

export function stickerIcon({ icon, name }: Sticker) { return el('span', { className: 'sticker', textContent: icon, title: name, ariaHidden: 'true' }); }

export function showCard(...children: (Node | string)[]) {
  $('card').className = 'card';
  $('card').replaceChildren(...children);
  $('card').hidden = false;
}

interface WaitOptions { buttons?: number; tick?: (secondsLeft: number) => void; press?: (p: Player, buttons: number) => void }

/** Resolves when any player presses one of `buttons`, the button is clicked, or time runs out. `tick` gets the seconds left. */
export function waitForContinue(button: HTMLButtonElement, ms = Infinity, { buttons = CONFIRM | BIT.start, tick, press }: WaitOptions = {}) {
  return new Promise<void>((resolve) => {
    const started = performance.now();
    presses.reset();
    const timer = setInterval(() => {
      let hit = false;
      for (const [device, mask] of presses.poll()) {
        const p = party.players.find((o) => o.device === device);
        if (!p || !mask) continue;
        press?.(p, mask);
        if (mask & buttons) hit = true;
      }
      tick?.(Math.max(1, Math.ceil((ms - (performance.now() - started)) / 1000)));
      if (hit || performance.now() - started > ms) done();
    }, 30);
    const done = () => { clearInterval(timer); resolve(); };
    button.onclick = done;
  });
}

/** Lets any player, or just the one, work the buttons on the card. Returns a function that stops it. */
export function steerCard(by?: Player) {
  presses.reset();
  const timer = setInterval(() => {
    for (const [device, mask] of presses.poll()) {
      if (by ? by.device !== device : playerOn(device) < 0) continue;
      if (mask & BIT.start) $('card').querySelector<HTMLElement>('.primary')?.click();
      else steer($('card'), mask);
    }
  }, 30);
  return () => clearInterval(timer);
}

/** Resolves to whichever of these buttons on the card gets pressed, by anyone unless `by` says who. After `ms` it's the one in focus. */
export function choose(buttons: HTMLButtonElement[], { by, ms }: { by?: Player; ms?: number } = {}) {
  buttons[0].focus();
  document.documentElement.classList.add('steering');
  return new Promise<HTMLButtonElement>((resolve) => {
    const stop = steerCard(by);
    const done = (button: HTMLButtonElement) => { stop(); clearTimeout(timer); resolve(button); };
    const timer = ms === undefined ? undefined : setTimeout(() => done(buttons.find((b) => b === document.activeElement) ?? buttons[0]), ms);
    for (const button of buttons) button.onclick = () => done(button);
  });
}

/** A bar that empties while the players wait. */
export function timeBar(ms: number) {
  const bar = el('div', { className: 'timebar' });
  bar.style.animationDuration = `${ms}ms`;
  return bar;
}

// a key that was already down when a card came up shouldn't press its buttons
$('card').addEventListener('keydown', (e) => { if (e.repeat && e.code === 'Enter') e.preventDefault(); });

/** One player's line in the standings. */
export interface Row { player: number; place: number; cells: (string | number)[] }

/** The standings, one row a player. `cells` are the columns after the name, matching `heads`. */
export function board(heads: string[], rows: Row[]) {
  const list = el('ol', {}, ...rows.map(({ player, place, cells }) => {
    const li = el('li', {}, el('span', { className: 'place', textContent: place }),
      el('span', { className: 'who' }, plate(player), el('small', { textContent: [party.teams && `Team ${teamOf(player) + 1}`, isBot(party.players[player]) ? 'Computer' : party.players[player].name].filter(Boolean).join(', ') })),
      ...cells.map((text) => el('span', { textContent: text })));
    li.style.setProperty('--c', COLORS[player]);
    return li;
  }));
  const top = el('div', { className: 'heads' }, ...['', '', ...heads].map((textContent) => el('span', { textContent })));
  const node = el('div', { className: 'board' }, top, list);
  node.style.setProperty('--cells', String(heads.length));
  return { node, list };
}

/** Slides the rows of a board into a new order. `order` has the row numbers, best first. */
export function reorder(list: HTMLElement, order: number[], placeOf: (row: number) => number) {
  const rows = [...list.children];
  const before = rows.map((r) => r.getBoundingClientRect().top);
  list.append(...order.map((i) => rows[i]));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  rows.forEach((row, i) => {
    row.querySelector('.place')?.replaceChildren(String(placeOf(i)));
    const moved = before[i] - row.getBoundingClientRect().top;
    if (moved && !still) row.animate([{ transform: `translateY(${moved}px)` }, { transform: 'none' }], { duration: 450, easing: 'ease-in-out' });
  });
}

/** Stickers with who got them, for a card. */
export function stickerRow(given: (Award & { fresh: boolean })[]) {
  return el('ul', { className: 'stickers' }, ...given.map(({ player, id, fresh }) => {
    const s = stickerFor(id);
    return el('li', {}, stickerIcon(s), el('div', {}, el('strong', {}, plate(player), s.name), el('small', { textContent: fresh ? `New! ${s.how}` : s.how })));
  }));
}
