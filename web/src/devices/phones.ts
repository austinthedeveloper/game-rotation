// The game's end of the phone controllers: which are connected and what they're holding.
import type { ForPhone, FromPhones } from '../../../shared/api.ts';
import type { Device } from './device.ts';

const TAP = 50; // ms a press counts for at least, so a quick tap can't slip between two frames

interface Phone { number: number; mask: number; since: Map<number, number> } // since: when each button went down
type Changed = (id: Device, here: boolean) => void;
const phones = new Map<Device, Phone>();
let socket: WebSocket | null = null;
let onChange: Changed = () => {};
let told = new Map<number, number>(); // what each phone was last told, so it's only told news

const send = (message: ForPhone) => { if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message)); };

/** Starts listening. `changed(id, here)` runs when a phone comes or goes. */
export function connectPhones(changed: Changed) {
  onChange = changed;
  socket = new WebSocket(`ws://${location.host}/phones`);
  socket.onmessage = ({ data }: MessageEvent<string>) => {
    const { phone, mask = 0, ping, fresh, gone } = JSON.parse(data) as FromPhones;
    if (gone) { phones.delete(`phone${gone}`); told.delete(gone); return onChange(`phone${gone}`, false); }
    if (phone === undefined) return;
    if (ping !== undefined) return send({ to: phone, pong: ping });
    const id: Device = `phone${phone}`;
    const old: Phone = phones.get(id) ?? { number: phone, mask: 0, since: new Map() };
    for (let bit = 1; bit <= mask; bit <<= 1) if (mask & bit & ~old.mask) old.since.set(bit, performance.now());
    old.mask = mask;
    phones.set(id, old);
    if (fresh) { told.delete(phone); onChange(id, true); }
  };
  socket.onclose = () => {
    const lost = [...phones.keys()];
    phones.clear();
    told = new Map();
    for (const id of lost) onChange(id, false);
    setTimeout(() => connectPhones(changed), 1500);
  };
}

/** Device id -> buttons held, for each phone. */
export function readPhones() {
  const now = performance.now();
  return new Map([...phones].map(([id, { mask, since }]) => {
    for (const [bit, at] of since) if (now - at < TAP) mask |= bit;
    return [id, mask];
  }));
}

/** Tells each phone which player it is. `playerOf(id)` gives the index, or -1. */
export function tellPhones(playerOf: (id: Device) => number) {
  for (const [id, { number }] of phones) {
    const player = playerOf(id);
    if (told.get(number) === player) continue;
    told.set(number, player);
    send({ to: number, player });
  }
}
