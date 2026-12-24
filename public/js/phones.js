// The game's end of the phone controllers: which are connected and what they're holding.
const TAP = 50; // ms a press counts for at least, so a quick tap can't slip between two frames

const phones = new Map(); // device id -> { number, mask, since: when each button went down }
let socket = null;
let onChange = () => {};
let told = new Map(); // what each phone was last told, so it's only told news

const send = (message) => { if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message)); };

/** Starts listening. `changed(id, fresh)` runs when a phone comes or goes. */
export function connectPhones(changed) {
  onChange = changed;
  socket = new WebSocket(`ws://${location.host}/phones`);
  socket.onmessage = ({ data }) => {
    const { phone, mask, ping, fresh, gone } = JSON.parse(data);
    if (gone) { phones.delete(`phone${gone}`); told.delete(gone); return onChange(`phone${gone}`, false); }
    if (ping !== undefined) return send({ to: phone, pong: ping });
    const id = `phone${phone}`;
    const old = phones.get(id) ?? { number: phone, mask: 0, since: new Map() };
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
export function tellPhones(playerOf) {
  for (const [id, { number }] of phones) {
    const player = playerOf(id);
    if (told.get(number) === player) continue;
    told.set(number, player);
    send({ to: number, player });
  }
}
