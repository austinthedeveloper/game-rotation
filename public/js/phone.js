// The gamepad page a phone opens. It's served on its own, so it can't import anything from the game.
const BIT = Object.fromEntries(['b', 'y', 'select', 'start', 'up', 'down', 'left', 'right', 'a', 'x', 'l', 'r'].map((name, i) => [name, 1 << i]));
const COLORS = ['#f0483e', '#4f7bff', '#ffc527', '#32b66b']; // as in style.css
const $ = (id) => document.getElementById(id);

let code = location.hash.slice(1).toUpperCase();
let socket = null;
let player = -1;
let refused = false;

// the same phone gets its place back after a nap or a reload
let id;
try { id = localStorage.getItem('phone-id'); } catch { /* private browsing */ }
id ??= Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
try { localStorage.setItem('phone-id', id); } catch { /* a new id next time */ }

// ------------------------------------------------------------------ connection
const send = (message) => { if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message)); };

function connect() {
  if (!code) return ask('Join the game');
  refused = false;
  const mine = new WebSocket(`ws://${location.host}/play?code=${encodeURIComponent(code)}&id=${id}`);
  socket = mine;
  let heard = Date.now();
  let hello;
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
  mine.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    heard = Date.now();
    if (message.sorry) {
      refused = true;
      ask({ full: 'Eight phones are connected already', wait: 'Too many wrong codes. Wait a minute' }[message.sorry] ?? 'That code didn\'t work. Try again');
    }
    if ('player' in message) { player = message.player; show(); }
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

function ask(title) {
  $('pad').hidden = true;
  $('ask').hidden = false;
  $('ask-title').textContent = title;
  document.body.classList.remove('joined');
  document.body.style.removeProperty('--c');
}
$('ask').onsubmit = (e) => { e.preventDefault(); code = $('code').value.trim().toUpperCase(); location.hash = code; connect(); };

function show(hint) {
  const joined = player >= 0;
  document.body.classList.toggle('joined', joined);
  if (joined) document.body.style.setProperty('--c', COLORS[player]); else document.body.style.removeProperty('--c');
  $('player').textContent = joined ? `P${player + 1}` : '';
  $('hint').textContent = hint ?? (joined ? '' : 'Press any button to join');
}

// ------------------------------------------------------------------ buttons
const touches = new Map(); // finger -> { zone, mask }
let sent = 0;

/** Which of a cluster's four buttons a finger is on: one, or two when it's between them. */
function clusterMask(zone, x, y) {
  const box = zone.getBoundingClientRect();
  const dx = x - (box.left + box.width / 2);
  const dy = y - (box.top + box.height / 2);
  if (Math.hypot(dx, dy) < box.width * 0.1) return 0;
  const [up, right, down, left] = zone.id === 'arrows' ? [BIT.up, BIT.right, BIT.down, BIT.left] : [BIT.x, BIT.a, BIT.b, BIT.y];
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI; // 0 is right, 90 is down
  const near = (at) => Math.abs(((angle - at + 540) % 360) - 180) < 64; // each reaches past halfway, so neighbours overlap
  return (near(0) ? right : 0) | (near(90) ? down : 0) | (near(180) ? left : 0) | (near(-90) ? up : 0);
}

function update() {
  let mask = 0;
  for (const t of touches.values()) mask |= t.mask;
  if (mask === sent) return;
  if (mask & ~sent) navigator.vibrate?.(8);
  sent = mask;
  send({ mask });
  for (const [zone, names] of [['arrows', ['up', 'right', 'down', 'left']], ['face', ['x', 'a', 'b', 'y']]]) {
    $(zone).querySelectorAll('b').forEach((b, i) => b.classList.toggle('held', Boolean(mask & BIT[names[i]])));
  }
  for (const b of document.querySelectorAll('[data-keys]')) b.classList.toggle('held', Boolean(mask & BIT[b.dataset.keys]));
}

/** The control for a finger landing here. Between controls it goes to the cluster on that side, since thumbs miss. */
function zoneAt(target, x) {
  return target.closest('[data-keys]') ?? target.closest('.cluster') ?? $(x < innerWidth / 2 ? 'arrows' : 'face');
}
const press = (e, zone) => {
  touches.set(e.pointerId, { zone, mask: zone.dataset.keys ? BIT[zone.dataset.keys] : clusterMask(zone, e.clientX, e.clientY) });
  update();
};
$('pad').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (e.target.closest('#who') && player < 0) return press(e, document.querySelector('[data-keys="start"]')); // the words say press anything
  press(e, zoneAt(e.target, e.clientX));
});
addEventListener('pointermove', (e) => { const t = touches.get(e.pointerId); if (t && !t.zone.dataset.keys) press(e, t.zone); });
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => { if (touches.delete(e.pointerId)) update(); });
const letGo = () => { touches.clear(); update(); };
addEventListener('blur', letGo);
document.addEventListener('visibilitychange', letGo);
for (const type of ['contextmenu', 'gesturestart', 'touchmove']) addEventListener(type, (e) => { if (!$('pad').hidden) e.preventDefault(); }, { passive: false });

connect();
