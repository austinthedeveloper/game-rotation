// Phones as controllers: a panel with a code to scan. Opening it is what lets phones in at all.
import { messageOf } from '../../../shared/text.ts';
import { $ } from '../ui/dom.ts';
import { get, post } from '../ui/api.ts';
import { qrImage } from '../ui/qr.ts';

let turn = 0; // which of this computer's addresses the code uses

export async function openPhones() {
  $('phones').hidden = false;
  try {
    const { port, code, addresses } = await post('phones', { on: true });
    const address = addresses.length ? addresses[turn % addresses.length] : undefined;
    $('qr').innerHTML = address ? qrImage(`http://${address}:${port}/#${code}`) : '';
    $('phone-link').textContent = address ? `${address}:${port}` : '';
    $('phone-code').textContent = code;
    say(address ? 'If Windows asks about the firewall, allow it. If the page won\'t open, see Setup.' : 'This computer isn\'t on a network.');
    $('phones-other').hidden = addresses.length < 2;
  } catch (e) {
    for (const id of ['qr', 'phone-link', 'phone-code']) $(id).replaceChildren();
    say(messageOf(e));
    $('phones-other').hidden = true;
  }
  $('phones-done').focus();
}

/** The line at the bottom of the panel. */
export function say(text: string) { $('phone-note').textContent = text; }

$('phones-done').onclick = async () => {
  $('phones').hidden = true;
  $('start').focus();
  const { connected } = await get('phones');
  if (!connected) await post('phones', { on: false }); // nobody came, so shut the door again
};

$('phones-other').onclick = () => { turn++; void openPhones(); };
