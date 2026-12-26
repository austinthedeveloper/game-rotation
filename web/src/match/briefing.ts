// Before a round: what the game is, what pays, which buttons matter and who sits where.
import type { LevelInfo } from '../../../shared/api.ts';
import { BIT } from '../../../shared/buttons.ts';
import { scoreText } from '../../../shared/challenge.ts';
import { beep } from '../devices/audio.ts';
import { DIFFICULTIES, numberOf, party, records } from '../party/party.ts';
import { boardLength, playLength, QUICK, settings } from '../party/settings.ts';
import { turnLength, type Round } from '../rules/rounds.ts';
import { $, el, wait } from '../ui/dom.ts';
import { plate, showCard, timeBar, waitForContinue } from './cards.ts';

const STAY = QUICK ? 500 : 5000;

export async function showBriefing(round: Round<LevelInfo>, index: number, count: number) {
  const { level: challenge, special } = round;
  const { id, group, title, goal, difficulty } = challenge;
  const skip = el('button', { textContent: 'Skip (Start)' });
  const best = special ? undefined : records.board(id, boardLength(challenge)).at(0);
  const named = new Set<string>(goal.match(/\b[ABXY]\b/g));
  const detail = el('div', { className: 'brief' });
  if (named.size) detail.append(buttonMap(named));
  if (party.players.length > 1) detail.append(seatMap());
  showCard(el('p', { textContent: `Round ${index + 1} of ${count}` }), el('h2', { textContent: group }),
    el('h3', {}, title, el('span', { className: 'level', textContent: DIFFICULTIES[difficulty] })),
    el('p', { className: 'goal', textContent: goal }), ...rulesOf(round), ...(best ? [el('p', { textContent: `To beat: ${scoreText(challenge, best.score)} by ${best.name}` })] : []), detail, timeBar(STAY), skip);
  await waitForContinue(skip, STAY, { buttons: BIT.start }); // not A or B: people mash those
}

/** What's different about this round. */
function rulesOf({ level, special, twist, worth }: Round<LevelInfo>) {
  const line = (name: string, how: string) => el('p', { className: 'twist' }, el('strong', { textContent: name }), how);
  const turn = Math.round(turnLength(playLength(level), party.players.length, 1));
  return [
    ...(twist ? [line(twist.name, twist.how)] : []),
    ...(special === 'potato' ? [line('Hot potato', `One game for everyone. Pass it on every ${turn} seconds, and keep what you score on your turn`)] : []),
    ...(worth > 1 ? [line('Double finale', 'The last round is worth twice as much')] : []),
  ];
}

/** Where the named buttons are, since the letters printed on controllers differ. Keys too, if someone's on the keyboard. */
function buttonMap(named: Set<string>) {
  const keys: Partial<Record<string, string>> = party.players.some((p) => p.device === 'keyboard') ? { B: 'Z', A: 'X', Y: 'A', X: 'S' } : {};
  const map = el('div', { className: 'pad', role: 'img', ariaLabel: `Buttons used: ${[...named].join(', ')}` },
    ...['X', 'Y', 'A', 'B'].map((b) => el('span', { className: `pad-${b}${named.has(b) ? ' used' : ''}`, textContent: b })));
  const hint = [...named].filter((b) => keys[b]).map((b) => `${b} is ${keys[b]}`).join(', ');
  return el('figure', {}, map, el('figcaption', { textContent: hint ? `On the keyboard: ${hint}` : 'By position on your controller' }));
}

/** The screens as they're laid out behind the card, with who is at each. */
function seatMap() {
  const map = el('div', { className: 'seatmap' }, ...party.tables.map((t) => el('div', {}, ...t.seats.map(({ player, name }) =>
    el('span', {}, plate(numberOf(player)), name ?? '')))));
  map.dataset.count = String(party.tables.length);
  return el('figure', {}, map, el('figcaption', { textContent: party.tables[0].shared ? 'Taking turns in this order' : 'Who plays where' }));
}

/** A tone for the match clock. */
export const sayTime = (pitch: number, seconds?: number) => { if (settings.sound !== 'off') beep(pitch, seconds); };

/** Three, two, one. */
export async function countDown() {
  const number = el('div', { className: 'count' });
  showCard(number);
  $('card').classList.add('clear'); // the screens show through, so everyone can find theirs
  for (const n of [3, 2, 1]) { number.textContent = String(n); sayTime(440); await wait(800); }
  sayTime(880, 0.3);
  $('card').hidden = true;
}
