// Asks one player for their initials, arcade style: by d-pad on a controller, or by typing.
import { BIT } from './emulator.js';
import { Presses } from './input.js';
import { turnLetter } from './records.js';

/** Resolves to the name, or null if they'd rather not. `heading` is what to put above it. */
export function askName({ device, heading, name }) {
  const dialog = document.getElementById('namer');
  const input = document.getElementById('namer-name');
  const pad = device !== 'keyboard';
  document.getElementById('namer-heading').replaceChildren(...heading);
  document.getElementById('namer-hint').textContent = pad ? 'Up and down change the letter. A or B moves on, Y goes back, and Start saves.' : 'Type up to three letters, then press Enter.';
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
    document.getElementById('namer-form').onsubmit = (e) => { e.preventDefault(); if (input.value) done(input.value); };
    document.getElementById('namer-skip').onclick = () => done(null);
    dialog.showModal();
    presses.reset();
    if (pad) show(); else input.select();
  });
}
