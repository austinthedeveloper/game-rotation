// What goes on the card over the screens: standings, stickers, names and buttons, and how players work it.
import { STICKERS } from './awards.js';
import { scoreText } from './challenge.js';
import { $, el } from './dom.js';
import { BIT } from './emulator.js';
import { steer } from './menu.js';
import { COLORS, CONFIRM, isBot, party, presses } from './party.js';
import { places } from './rotation.js';

/** A player's colour and number, the same everywhere they appear. No player means a computer filling a seat. */
export function plate(i) {
  const node = el('span', { className: 'plate', textContent: i < 0 ? 'CPU' : `P${i + 1}` });
  if (i >= 0) node.style.setProperty('--c', COLORS[i]);
  return node;
}

/** One cell per round: who won it, the one being played, and those to come. */
export function roundStrip(count, current = -1) {
  return el('ol', { className: 'strip', ariaLabel: 'Rounds so far' }, ...Array.from({ length: count }, (_, i) => {
    const winners = party.history[i];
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
export function boardRows(challenge, entries, mine = new Map()) {
  const place = places(entries.map((e) => e.score));
  return entries.map((e, i) => {
    const li = el('li', { className: mine.has(e.id) ? 'mine' : '' }, el('span', { textContent: place[i] }), el('b', { textContent: e.name }), el('span', { textContent: scoreText(challenge, e.score) }));
    if (mine.has(e.id)) li.style.setProperty('--c', COLORS[mine.get(e.id)]);
    return li;
  });
}

export function stickerIcon({ icon, name }) { return el('span', { className: 'sticker', textContent: icon, title: name, ariaHidden: 'true' }); }
const stickerFor = (id) => STICKERS.find((s) => s.id === id);

export function showCard(...children) {
  $('card').className = 'card';
  $('card').replaceChildren(...children);
  $('card').hidden = false;
}

/** Resolves when any player presses one of `buttons`, the button is clicked, or time runs out. `tick` gets the seconds left. */
export function waitForContinue(button, ms = Infinity, { buttons = CONFIRM | BIT.start, tick, press } = {}) {
  return new Promise((resolve) => {
    const started = performance.now();
    presses.reset();
    const timer = setInterval(() => {
      const pressed = [...presses.poll()].filter(([d, m]) => m && party.players.some((p) => p.device === d));
      for (const [d, m] of pressed) press?.(party.players.find((p) => p.device === d), m);
      const hit = pressed.some(([, m]) => m & buttons);
      tick?.(Math.max(1, Math.ceil((ms - (performance.now() - started)) / 1000)));
      if (hit || performance.now() - started > ms) done();
    }, 30);
    const done = () => { clearInterval(timer); resolve(); };
    button.onclick = done;
  });
}

/** Lets any player work the buttons on the card. Returns a function that stops it. */
export function steerCard() {
  presses.reset();
  const timer = setInterval(() => {
    for (const [device, mask] of presses.poll()) {
      if (!party.players.some((p) => p.device === device)) continue;
      if (mask & BIT.start) $('card').querySelector('.primary').click();
      else steer($('card'), mask);
    }
  }, 30);
  return () => clearInterval(timer);
}

/** Resolves to whichever of these buttons on the card gets pressed. */
export function choose(...buttons) {
  buttons[0].focus();
  document.documentElement.classList.add('steering');
  return new Promise((resolve) => {
    const stop = steerCard();
    for (const button of buttons) button.onclick = () => { stop(); resolve(button); };
  });
}

/** A bar that empties while the players wait. */
export function timeBar(ms) {
  const bar = el('div', { className: 'timebar' });
  bar.style.animationDuration = `${ms}ms`;
  return bar;
}

// a key that was already down when a card came up shouldn't press its buttons
$('card').addEventListener('keydown', (e) => { if (e.repeat && e.code === 'Enter') e.preventDefault(); });

/** The standings, one row a player. `cells` are the columns after the name, matching `heads`. */
export function board(heads, rows) {
  const list = el('ol', {}, ...rows.map(({ player, place, cells }) => {
    const li = el('li', {}, el('span', { className: 'place', textContent: place }),
      el('span', { className: 'who' }, plate(player), el('small', { textContent: isBot(party.players[player]) ? 'Computer' : party.players[player].name ?? '' })),
      ...cells.map((text) => el('span', { textContent: text })));
    li.style.setProperty('--c', COLORS[player]);
    return li;
  }));
  const top = el('div', { className: 'heads' }, ...['', '', ...heads].map((textContent) => el('span', { textContent })));
  const node = el('div', { className: 'board' }, top, list);
  node.style.setProperty('--cells', heads.length);
  return node;
}

/** Slides the rows of a board into a new order. `order` has the row numbers, best first. */
export function reorder(list, order, placeOf) {
  const rows = [...list.children];
  const before = rows.map((r) => r.getBoundingClientRect().top);
  list.append(...order.map((i) => rows[i]));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  rows.forEach((row, i) => {
    row.querySelector('.place').textContent = placeOf(i);
    const moved = before[i] - row.getBoundingClientRect().top;
    if (moved && !still) row.animate([{ transform: `translateY(${moved}px)` }, { transform: 'none' }], { duration: 450, easing: 'ease-in-out' });
  });
}

/** Stickers with who got them, for a card. */
export function stickerRow(given) {
  return el('ul', { className: 'stickers' }, ...given.map(({ player, id, fresh }) => {
    const s = stickerFor(id);
    return el('li', {}, stickerIcon(s), el('div', {}, el('strong', {}, plate(player), s.name), el('small', { textContent: fresh ? `New! ${s.how}` : s.how })));
  }));
}
