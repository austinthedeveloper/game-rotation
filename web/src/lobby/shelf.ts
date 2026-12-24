// The bottom of the lobby: the leaderboards, the sticker book, and picking one level to test.
import { RACE_LENGTH, ROUND_LENGTHS } from '../../../shared/api.ts';
import { count } from '../../../shared/text.ts';
import { boardRows, stickerIcon } from '../match/cards.ts';
import { book, party, records } from '../party/party.ts';
import { STICKERS } from '../rules/awards.ts';
import { $, el, fillMenu, option } from '../ui/dom.ts';

/** A menu of the levels that have a leaderboard, and the one that's chosen. */
export function drawBoards() {
  const found = party.library.challenges.flatMap((c) => (c.finish ? [RACE_LENGTH] : ROUND_LENGTHS)
    .filter((s) => records.board(c.id, s).length).map((s) => ({ c, s, key: `${c.id}:${s}` })));
  $('board-count').textContent = found.length ? count(found.length, 'board') : 'None yet';
  $('board-menu').hidden = !found.length;
  fillMenu($('board-level', 'select'), [...Map.groupBy(found, ({ c }) => c.group)].map(([label, list]) => el('optgroup', { label },
    ...list.map(({ c, s, key }) => option(key, `${label}: ${c.title}${c.finish ? '' : `, ${s} seconds`}`)))));
  const at = found.find(({ key }) => key === $('board-level', 'select').value);
  $('board').replaceChildren(...(at ? boardRows(at.c, records.board(at.c.id, at.s)) : [el('li', { textContent: 'Play a round to put the first score up.' })]));
}
$('board-level').onchange = drawBoards;

/** Every sticker there is, with the ones still to earn greyed out. */
export function drawBook() {
  $('found').textContent = `${book.found} of ${STICKERS.length}`;
  $('book').replaceChildren(...STICKERS.map((s) => {
    const n = book.counts[s.id] ?? 0;
    return el('li', { className: n ? '' : 'todo' }, stickerIcon(s), el('div', {}, el('strong', { textContent: n > 1 ? `${s.name} x${n}` : s.name }), el('small', { textContent: s.how })));
  }));
}

/** The level chosen for a test, if there is one. */
export const testLevel = () => party.library.challenges.find((c) => c.id === $('test-level', 'select').value);
const drawTestButton = () => { $('test-play', 'button').disabled = !testLevel(); };
$('test-level').onchange = drawTestButton;

let wanted = new URLSearchParams(location.search).get('level'); // ?level=beast-swamp picks one, the first time
export function drawTestMenu() {
  const groups = Map.groupBy(party.library.challenges.filter((c) => c.ready), (c) => c.group);
  fillMenu($('test-level', 'select'), [...groups].map(([label, list]) => el('optgroup', { label }, ...list.map((c) => option(c.id, `${label}: ${c.title}`)))));
  if (wanted && groups.size) {
    $('test', 'details').open = true;
    $('test-level', 'select').value = wanted;
    wanted = null;
  }
  drawTestButton();
}
