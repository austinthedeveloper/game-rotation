// What someone plays with.

type Numbered = 'pad' | 'phone' | 'bot';
/** The keyboard, or a controller, phone or computer player and its number. */
export type Device = 'keyboard' | `${Numbered}${number}`;

export const kindOf = (device: Device) => device.replace(/\d+$/, '') as 'keyboard' | Numbered;

export function deviceName(device: Device) {
  const number = Number(/\d+$/.exec(device)?.[0]);
  switch (kindOf(device)) {
    case 'keyboard': return 'Keyboard';
    case 'pad': return `Controller ${number + 1}`; // browsers count from 0
    case 'phone': return `Phone ${number}`;
    case 'bot': return 'Computer';
  }
}
