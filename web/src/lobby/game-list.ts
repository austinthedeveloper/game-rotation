// Which games are in the rotation: the list to tick, and what the menus narrow it down to.
import type { LevelInfo } from '../../../shared/api.ts';
import { CATEGORIES } from '../../../shared/level.ts';
import { count } from '../../../shared/text.ts';
import { party, records } from '../party/party.ts';
import { tally, votedDown, type Tally } from '../party/records.ts';
import { settings } from '../party/settings.ts';
import { fits } from '../rules/rotation.ts';
import { $, el, fillMenu, option } from '../ui/dom.ts';

// Games switched off, by name, and single levels, by id. Remembered in this browser until switched back on.
const OFF_KEY = 'game-rotation:off';
let off = new Set<string>();
try { off = new Set(JSON.parse(localStorage.getItem(OFF_KEY) ?? '[]') as string[]); } catch { /* start with everything on */ }

function setOff(key: string, isOff: boolean) {
  if (isOff) off.add(key); else off.delete(key);
  try { localStorage.setItem(OFF_KEY, JSON.stringify([...off])); } catch { /* still applies until reload */ }
}

const isOn = (c: LevelInfo) => !off.has(c.group) && !off.has(c.id);
const rightDifficulty = (c: LevelInfo) => settings.difficulties.includes(String(c.difficulty));
const rightCategory = (c: LevelInfo) => !settings.category || c.categories.some((name) => name === settings.category);

/** The levels a match can draw from right now. */
export const playable = () => party.library.challenges
  .filter((c) => c.ready && isOn(c) && rightDifficulty(c) && rightCategory(c) && fits(c, party.players.length));
export const everythingOff = () => party.library.challenges.length > 0 && !party.library.challenges.some(isOn);

/** The categories there are games for. */
export function drawCategories() {
  const some = CATEGORIES.filter((name) => party.library.challenges.some((c) => c.categories.includes(name)));
  fillMenu($('category', 'select'), [option('', 'Any'), ...some.map((name) => option(name, name))]);
}

/** What the list shows: all, in (ticked), out (unticked) or down (more votes against than for). */
type Show = 'all' | 'in' | 'out' | 'down';
let show: Show = 'all';
let justChanged = new Set<string>(); // stay listed until the list is changed, so a wrong click is easy to undo
const NOTHING: Record<Show, string> = {
  all: 'Every game here is left out.', in: 'Every game here is left out.', out: 'Nothing is left out.',
  down: 'Nothing has more votes against it than for it. Vote with up and down after a round.',
};
/** The buttons that choose. */
const buttons = [...$('show').querySelectorAll('button')].map((button) => ({ button, which: button.dataset.show as Show }));

/** A line in the list: a game, or one level. The key is what it's switched off by. */
interface Row { key: string; name: string; levels: LevelInfo[]; small: string; votes: Tally; out: boolean }

function listRows() {
  const row = (key: string, name: string, levels: LevelInfo[], small: string): Row => ({ key, name, levels, small, votes: tally(records.votes, levels), out: off.has(key) });
  const groups = [...Map.groupBy(party.library.challenges.filter(rightCategory), (c) => c.group)];
  const games = groups.map(([name, levels]) => row(name, name, levels, levels[0].categories.join(', ')));
  // single levels get a line too, once they're left out or voted down
  const single = groups.filter(([, levels]) => levels.length > 1).flatMap(([, levels]) => levels).map((c) => row(c.id, `${c.group}: ${c.title}`, [c], 'One level'));
  const all = [...games, ...single];
  const lists: Record<Show, Row[]> = {
    all: games,
    in: games.filter((r) => !r.out || justChanged.has(r.key)),
    out: all.filter((r) => r.out || justChanged.has(r.key)),
    down: all.filter((r) => votedDown(records.votes, r.levels)).sort((a, b) => a.votes.net - b.votes.net),
  };
  return { games, lists, left: all.filter((r) => r.out).length };
}

/** How many of a game's levels could come up, or why none can. */
function levelCount(levels: LevelInfo[]) {
  if (levels.some((c) => c.missing)) return 'Needs a chip data file: see Setup';
  const now = levels.filter((c) => fits(c, party.players.length));
  if (!now.length) return party.players.length < 2 ? 'Needs 2 or more players' : `Not for ${party.players.length} players`;
  if (now.every((c) => off.has(c.id))) return 'Every level is off';
  const n = now.filter((c) => rightDifficulty(c) && !off.has(c.id)).length;
  return n ? count(n, 'level') : 'None at this difficulty';
}

/** @param changed runs when something was ticked or unticked */
export function drawGames(changed: () => void) {
  const { games, lists, left } = listRows();
  const listed = lists[show];
  const inRotation = games.filter((r) => !r.out).length;
  const labels: Record<Show, string> = {
    all: `All (${games.length})`, in: `In the rotation (${inRotation})`, out: `Left out (${left})`, down: `Voted down (${lists.down.length})`,
  };
  for (const { button, which } of buttons) {
    button.textContent = labels[which];
    button.ariaPressed = String(which === show);
    button.onclick = () => { show = which; justChanged = new Set(); changed(); };
  }
  $('chosen').textContent = `${inRotation} of ${games.length} in the rotation`;

  const drop = listed.filter((r) => !r.out);
  $('drop').hidden = show !== 'down' || !drop.length;
  $('drop').onclick = () => { for (const r of drop) setOff(r.key, true); changed(); buttons.at(-1)?.button.focus(); };

  const focused = document.activeElement instanceof HTMLElement && document.activeElement.dataset.group;
  const rows = listed.map((r) => gameRow(r, changed));
  if (show === 'all' && !settings.category) {
    rows.push(...party.library.roms.filter((r) => !r.challenges).map((r) => el('li', {}, r.name, el('span', { textContent: 'Needs a challenge' }))));
  }
  if (!listed.length && games.length) rows.push(el('li', {}, el('span', { textContent: NOTHING[show] })));
  $('games').replaceChildren(...rows);
  if (focused) $('games').querySelector<HTMLElement>(`[data-group="${CSS.escape(focused)}"]`)?.focus();
}

function gameRow({ key, name, levels, small, votes, out }: Row, changed: () => void) {
  const box = el('input', { type: 'checkbox', checked: !out });
  box.dataset.group = key;
  box.onchange = () => { setOff(key, !box.checked); justChanged.add(key); changed(); };
  const votesFor = votes.up || votes.down ? el('span', { className: 'tally', textContent: `👍 ${votes.up} 👎 ${votes.down}`, ariaLabel: `${votes.up} up, ${votes.down} down` }) : '';
  return el('li', { className: out ? 'off' : '' }, el('label', {}, box, name, el('small', { textContent: small })), votesFor,
    el('span', { textContent: out ? 'Off' : levelCount(levels) }));
}
