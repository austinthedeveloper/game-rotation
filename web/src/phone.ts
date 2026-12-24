// The gamepad page a phone opens. The phone server gives out this and what it imports, and nothing else of the game.
import { BIT, isButton, type Button } from '../../shared/buttons.ts';
import type { FromPhone, ToPhone } from '../../shared/api.ts';
import { $ } from './ui/dom.ts';

const COLORS = ['#f0483e', '#4f7bff', '#ffc527', '#32b66b']; // as in style.css

let code = location.hash.slice(1).toUpperCase();
let socket: WebSocket | null = null;
let player = -1;
let refused = false;

// the same phone gets its place back after a nap or a reload
let id: string | null = null;
try { id = localStorage.getItem('phone-id'); } catch { /* private browsing */ }
id ??= Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
try { localStorage.setItem('phone-id', id); } catch { /* a new id next time */ }

// ------------------------------------------------------------------ connection
const send = (message: FromPhone) => { if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message)); };

const SORRY: Record<NonNullable<ToPhone['sorry']>, string> = {
  code: 'That code didn\'t work. Try again', full: 'Eight phones are connected already', wait: 'Too many wrong codes. Wait a minute',
};

function connect() {
  if (!code) return ask('Join the game');
  refused = false;
  const mine = new WebSocket(`ws://${location.host}/play?code=${encodeURIComponent(code)}&id=${id}`);
  socket = mine;
  let heard = Date.now();
  let hello: ReturnType<typeof setInterval> | undefined;
  mine.onopen = () => {
    $('ask').hidden = true;
    $('pad').hidden = false;
    show();
    sent = 0;
    update();
    hello = setInterval(() => {
      send({ ping: performance.now() });
      if (Date.now() - heard > 4000) $('hint').textContent = 'Waiting for the game. Is it still open?';
    }, 1000);
  };
  mine.onmessage = ({ data }: MessageEvent<string>) => {
    const message = JSON.parse(data) as ToPhone;
    heard = Date.now();
    if (message.sorry) {
      refused = true;
      ask(SORRY[message.sorry]);
    }
    if (message.player !== undefined) { player = message.player; show(); }
    if (message.pong) { $('delay').textContent = `${Math.round(performance.now() - message.pong)} ms`; show(); }
  };
  mine.onclose = () => {
    clearInterval(hello);
    if (socket !== mine || refused) return;
    player = -1;
    show('Reconnecting');
    setTimeout(connect, 800);
  };
}

function ask(title: string) {
  $('pad').hidden = true;
  $('ask').hidden = false;
  $('ask-title').textContent = title;
  document.body.classList.remove('joined');
  document.body.style.removeProperty('--c');
}
$('ask').onsubmit = (e) => { e.preventDefault(); code = $('code', 'input').value.trim().toUpperCase(); location.hash = code; connect(); };

function show(hint?: string) {
  const joined = player >= 0;
  document.body.classList.toggle('joined', joined);
  if (joined) document.body.style.setProperty('--c', COLORS[player]); else document.body.style.removeProperty('--c');
  $('player').textContent = joined ? `P${player + 1}` : '';
  $('hint').textContent = hint ?? (joined ? '' : 'Press any button to join');
}

// ------------------------------------------------------------------ buttons
const touches = new Map<number, { zone: HTMLElement; mask: number }>(); // by finger
let sent = 0;

/** Which of a cluster's four buttons a finger is on: one, or two when it's between them. */
function clusterMask(zone: HTMLElement, x: number, y: number) {
  const box = zone.getBoundingClientRect();
  const dx = x - (box.left + box.width / 2);
  const dy = y - (box.top + box.height / 2);
  if (Math.hypot(dx, dy) < box.width * 0.1) return 0;
  const [up, right, down, left] = zone.id === 'arrows' ? [BIT.up, BIT.right, BIT.down, BIT.left] : [BIT.x, BIT.a, BIT.b, BIT.y];
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI; // 0 is right, 90 is down
  const near = (at: number) => Math.abs(((angle - at + 540) % 360) - 180) < 64; // each reaches past halfway, so neighbours overlap
  return (near(0) ? right : 0) | (near(90) ? down : 0) | (near(180) ? left : 0) | (near(-90) ? up : 0);
}

/** The buttons of each cluster, in the order the page has them. */
const CLUSTERS: [zone: string, buttons: Button[]][] = [['arrows', ['up', 'right', 'down', 'left']], ['face', ['x', 'a', 'b', 'y']]];
/** The bit for a button that stands alone, or 0 for a cluster. */
const keyOf = ({ dataset: { keys = '' } }: HTMLElement) => (isButton(keys) ? BIT[keys] : 0);

function update() {
  let mask = 0;
  for (const t of touches.values()) mask |= t.mask;
  if (mask === sent) return;
  if (mask & ~sent) navigator.vibrate?.(8);
  sent = mask;
  send({ mask });
  for (const [zone, names] of CLUSTERS) {
    $(zone).querySelectorAll('b').forEach((b, i) => b.classList.toggle('held', Boolean(mask & BIT[names[i]])));
  }
  for (const b of document.querySelectorAll<HTMLElement>('[data-keys]')) b.classList.toggle('held', Boolean(mask & keyOf(b)));
}

/** The control for a finger landing here. Between controls it goes to the cluster on that side, since thumbs miss. */
function zoneAt(target: Element, x: number) {
  return target.closest<HTMLElement>('[data-keys]') ?? target.closest<HTMLElement>('.cluster') ?? $(x < innerWidth / 2 ? 'arrows' : 'face');
}
const press = (e: PointerEvent, zone: HTMLElement) => {
  touches.set(e.pointerId, { zone, mask: keyOf(zone) || clusterMask(zone, e.clientX, e.clientY) });
  update();
};
$('pad').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (!(e.target instanceof Element)) return;
  // the words say press anything
  const start = e.target.closest('#who') && player < 0 && document.querySelector<HTMLElement>('[data-keys="start"]');
  press(e, start || zoneAt(e.target, e.clientX));
});
addEventListener('pointermove', (e) => { const t = touches.get(e.pointerId); if (t && !t.zone.dataset.keys) press(e, t.zone); });
for (const type of ['pointerup', 'pointercancel'] as const) addEventListener(type, (e) => { if (touches.delete(e.pointerId)) update(); });
const letGo = () => { touches.clear(); update(); };
addEventListener('blur', letGo);
document.addEventListener('visibilitychange', letGo);
for (const type of ['contextmenu', 'gesturestart', 'touchmove']) addEventListener(type, (e) => { if (!$('pad').hidden) e.preventDefault(); }, { passive: false });

connect();
