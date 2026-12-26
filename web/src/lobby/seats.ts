// The lobby's four seats: who's in, and the ways to join.
import { deviceName } from '../devices/device.ts';
import { ask } from '../party/namer.ts';
import { ruleOn } from '../party/house-rules.ts';
import { teamOf } from '../rules/teams.ts';
import { addBot, COLORS, isBot, leave, MAX_PLAYERS, party, type Player } from '../party/party.ts';
import { $, el } from '../ui/dom.ts';
import { openPhones } from './phone-panel.ts';

/** @param changed runs when a button here changed who's playing */
export function drawSeats(changed: () => void) {
  const teams = ruleOn('teams') && party.players.length === MAX_PLAYERS;
  $('slots').replaceChildren(...Array.from({ length: MAX_PLAYERS }, (_, i) => {
    const p = party.players.at(i);
    const li = el('li', { className: p ? 'slot joined' : 'slot' }, el('b', { textContent: i + 1 }),
      el('span', { textContent: p ? `${deviceName(p.device)}${teams ? `, team ${teamOf(i) + 1}` : ''}` : 'Press any button to join' }));
    if (p) {
      li.style.setProperty('--c', COLORS[i]);
      li.append(isBot(p) ? removeButton(p, i, changed) : nameButton(p, i, changed));
    } else if (i === party.players.length) li.append(joinButtons(i, changed));
    return li;
  }));
}

function removeButton(p: Player, i: number, changed: () => void) {
  const button = el('button', { textContent: 'Remove', ariaLabel: `Remove computer player ${i + 1}`, id: `seat-${i}` });
  button.onclick = () => { leave(p); changed(); };
  return button;
}

function nameButton(p: Player, i: number, changed: () => void) {
  const button = el('button', { textContent: p.name ? `Name: ${p.name}` : 'Add your name', id: `seat-${i}` });
  button.onclick = async () => { await ask(p, 'What are your initials?'); changed(); };
  return button;
}

function joinButtons(i: number, changed: () => void) {
  const add = el('button', { textContent: 'Add computer', id: `seat-${i}` });
  add.onclick = () => { addBot(); changed(); };
  const phone = el('button', { textContent: 'Use a phone', id: 'seat-phone' });
  phone.onclick = openPhones;
  return el('div', { className: 'seat-buttons' }, phone, add);
}
