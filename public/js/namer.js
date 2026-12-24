// Asks players for their initials, arcade style: by d-pad on a controller, or by typing.
import { plate } from './cards.js';
import { $ } from './dom.js';
import { BIT } from './emulator.js';
import { Presses } from './input.js';
import { party, presses } from './party.js';
import { turnLetter } from './records.js';

/** Resolves to the name, or null if they'd rather not. `heading` is what to put above it. */
function askName({ device, heading, name }) {
  const dialog = $('namer');
  const input = $('namer-name');
  const pad = device !== 'keyboard';
  $('namer-heading').replaceChildren(...heading);
  $('namer-hint').textContent = pad ? 'Up and down change the letter. A or B moves on, Y goes back, and Start saves.' : 'Type up to three letters, then press Enter.';
  input.value = name ?? (pad ? 'AAA' : '');
  return new Promise((resolve) => {
    let at = 0;
    const show = () => { input.focus(); input.setSelectionRange(at, at + 1); };
    const presses = new Presses();
    const press = (mask) => {
      input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '').padEnd(3, 'A');
      if (mask & BIT.start) return done(input.value);
      if (mask & BIT.select) return done(null);
      if (mask & BIT.up) input.value = turnLetter(input.value, at, 1);
      if (mask & BIT.down) input.value = turnLetter(input.value, at, -1);
      if (mask & (BIT.a | BIT.b) && at === 2) return done(input.value);
      if (mask & (BIT.a | BIT.b | BIT.right)) at = Math.min(2, at + 1);
      if (mask & (BIT.y | BIT.x | BIT.left)) at = Math.max(0, at - 1);
      show();
    };
    const timer = pad && setInterval(() => { const mask = presses.poll().get(device); if (mask) press(mask); }, 30);
    const done = (answer) => {
      clearInterval(timer);
      dialog.onclose = null;
      dialog.close();
      resolve(answer);
    };
    dialog.onclose = () => done(null); // Escape
    input.oninput = () => { input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
    $('namer-form').onsubmit = (e) => { e.preventDefault(); if (input.value) done(input.value); };
    $('namer-skip').onclick = () => done(null);
    dialog.showModal();
    presses.reset();
    if (pad) show(); else input.select();
  });
}

export const names = new Map(); // device -> the initials given on it, until the page is closed

/** What to call a player on a leaderboard. */
export const nameOf = (p) => p.name ?? `P${party.players.indexOf(p) + 1}`;

export async function ask(p, heading) {
  party.naming = true;
  const name = await askName({ device: p.device, heading: [plate(party.players.indexOf(p)), heading], name: p.name });
  party.naming = false;
  presses.reset();
  if (name) { p.name = name; names.set(p.device, name); }
  return name;
}
