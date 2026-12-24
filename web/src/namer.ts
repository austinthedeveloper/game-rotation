// Asks players for their initials, arcade style: by d-pad on a controller, or by typing.
import { plate } from './cards.ts';
import { $ } from './dom.ts';
import { BIT } from '../../shared/buttons.ts';
import { Presses } from './input.ts';
import { party, presses, type Player } from './party.ts';
import { turnLetter } from './records.ts';

/** Resolves to the name, or null if they'd rather not. `heading` is what to put above it. */
function askName({ device, heading, name }: { device: string; heading: (Node | string)[]; name?: string }) {
  const dialog = $('namer', 'dialog');
  const input = $('namer-name', 'input');
  const pad = device !== 'keyboard';
  $('namer-heading').replaceChildren(...heading);
  $('namer-hint').textContent = pad ? 'Up and down change the letter. A or B moves on, Y goes back, and Start saves.' : 'Type up to three letters, then press Enter.';
  input.value = name ?? (pad ? 'AAA' : '');
  return new Promise<string | null>((resolve) => {
    let at = 0;
    const show = () => { input.focus(); input.setSelectionRange(at, at + 1); };
    const presses = new Presses();
    const press = (mask: number) => {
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
    const timer = pad ? setInterval(() => { const mask = presses.poll().get(device); if (mask) press(mask); }, 30) : undefined;
    const done = (answer: string | null) => {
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

export const names = new Map<string, string>(); // device -> the initials given on it, until the page is closed

/** What to call a player on a leaderboard. */
export const nameOf = (p: Player) => p.name ?? `P${party.players.indexOf(p) + 1}`;

export async function ask(p: Player, heading: string) {
  party.naming = true;
  const name = await askName({ device: p.device, heading: [plate(party.players.indexOf(p)), heading], name: p.name });
  party.naming = false;
  presses.reset();
  if (name) { p.name = name; names.set(p.device, name); }
  return name;
}
