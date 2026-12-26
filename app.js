import { createScene } from './scene.js';
import { G, errors, opens, pinBottom, pack, unpack } from './lock.js';

const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const sent = unpack(location.hash.slice(1));
const lock = sent ? sent.code : [2, 0, 2, 7];
const code = sent ? [0, 0, 0, 0] : [2, 0, 2, 6];
let opened = false, busy = false, yaw = -0.42, pitch = 0.2;

if (sent) {
  $('title').textContent = 'Someone sent you a lock';
  $('intro').textContent = 'Find the four numbers that open it. A pin turns green when its cut is right.';
}

let view;
try { view = createScene($('view'), { pixelRatio: Math.min(devicePixelRatio, 2) }); }
catch { $('stage').textContent = 'This page needs 3D graphics (WebGL), which are turned off in this browser.'; throw new Error('No WebGL'); }
const s = view.state;
s.key = [...code]; s.lock = lock; s.out = calm.matches ? 0 : G.out;
s.pins = G.xs.map(x => pinBottom(s.key, x, s.out));

// Four dials
const names = ['First', 'Second', 'Third', 'Fourth'];
const arrow = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const dials = code.map((_, i) => {
  const el = document.createElement('div'); el.className = 'dial';
  el.innerHTML = `<button tabindex="-1" aria-label="${names[i]} cut deeper">${arrow('M5 15l7-7 7 7')}</button>
    <div role="spinbutton" tabindex="0" aria-label="${names[i]} cut" aria-valuemin="0" aria-valuemax="9"></div>
    <button tabindex="-1" aria-label="${names[i]} cut shallower">${arrow('M5 9l7 7 7-7')}</button>`;
  const [up, spin, down] = el.children;
  up.onclick = () => set(i, code[i] + 1); down.onclick = () => set(i, code[i] - 1);
  spin.onkeydown = e => {
    if (e.key === 'ArrowUp') set(i, code[i] + 1);
    else if (e.key === 'ArrowDown') set(i, code[i] - 1);
    else if (/^[0-9]$/.test(e.key)) { set(i, +e.key); dials[i + 1]?.focus(); }
    else return;
    e.preventDefault();
  };
  $('dials').append(el); return spin;
});

function describe() {
  const e = errors(code, lock), bad = e.map((v, i) => [v, i]).filter(([v]) => Math.abs(v) > 0.02);
  if (!bad.length) return 'All four pins are on the line. Turn the key.';
  if (bad.length === 4) return 'No pin is on the line yet.';
  return bad.map(([v, i]) => `Pin ${i + 1} is too ${v > 0 ? 'high' : 'low'}.`).join(' ');
}
function show(text) { $('status').textContent = text; }
function paintDials() { dials.forEach((d, i) => { d.textContent = code[i]; d.setAttribute('aria-valuenow', code[i]); }); }
function set(i, v) {
  if (busy) return;
  if (opened) close();
  code[i] = (v + 10) % 10; paintDials(); show(describe()); wake();
}
function close() { opened = false; turnTo = 0; document.body.classList.remove('open'); $('turn').textContent = 'Turn the key'; }

let turnTo = 0, shake = 0;
$('turn').onclick = () => {
  if (busy) return;
  if (opened) { close(); show(describe()); return wake(); }
  s.out = 0;
  if (opens(code, lock)) {
    opened = true; turnTo = Math.PI / 2; document.body.classList.add('open'); $('turn').textContent = 'Turn it back';
    show(sent ? `Open. “${sent.message}”` : 'Open. Happy New Year 2027!');
  } else {
    shake = 1; show('It’s stuck. ' + describe());
  }
  wake();
};

// Look around by dragging
let drag = null;
$('stage').onpointerdown = e => { drag = [e.clientX, e.clientY, yaw, pitch]; $('stage').setPointerCapture(e.pointerId); };
$('stage').onpointermove = e => {
  if (!drag) return;
  yaw = Math.max(-1, Math.min(0.9, drag[2] - (e.clientX - drag[0]) * 0.006));
  if (e.pointerType === 'mouse') pitch = Math.max(-0.25, Math.min(0.9, drag[3] + (e.clientY - drag[1]) * 0.005));
  wake();
};
$('stage').onpointerup = $('stage').onpointercancel = () => { drag = null; };

// Draw only while something is moving
let running = false, last = 0;
function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const still = calm.matches; let moving = 0;
  const ease = (from, to, speed) => {
    const v = still ? to : to + (from - to) * Math.exp(-speed * dt);
    if (Math.abs(v - to) < 0.0008) return to; moving = 1; return v;
  };
  s.out = ease(s.out, 0, 3.2);
  s.key = s.key.map((v, i) => ease(v, code[i], 11));
  s.pins = s.pins.map((v, i) => ease(v, pinBottom(s.key, G.xs[i], s.out), 34));
  s.day = ease(s.day, opened ? 1 : 0, 4);
  s.line = ease(s.line, opened ? 0 : 1, 9);
  s.yaw = ease(s.yaw, yaw, 12); s.pitch = ease(s.pitch, pitch, 12);
  const base = ease(s.base ?? 0, turnTo, 7); s.base = base;
  shake = still ? 0 : Math.max(0, shake - dt * 2.4);
  if (shake) moving = 1;
  s.turn = base + Math.abs(Math.sin(shake * 16)) * 0.075 * shake;
  view.draw();
  if (moving) requestAnimationFrame(frame); else running = false;
}

function fit() {
  const { clientWidth: w, clientHeight: h } = $('stage'); if (!w || !h) return;
  view.resize(w, h);
  const wide = w / h > 1.25;
  s.width = wide ? 50 : 29; s.height = 32; s.target = wide ? [1, 3.6, 0] : [8.6, 3.6, 0];
  view.draw();
}
new ResizeObserver(fit).observe($('stage'));

// Make your own lock
$('make').onclick = () => { $('made').textContent = ''; $('own').showModal(); };
$('close').onclick = () => $('own').close();
$('form').onsubmit = async e => {
  e.preventDefault();
  const link = location.origin + location.pathname + '#' + pack([...$('code').value], $('msg').value.trim());
  try { await navigator.clipboard.writeText(link); $('made').textContent = 'Link copied. Send it to your friend.'; }
  catch { $('made').textContent = 'Copy this link: ' + link; $('made').style.overflowWrap = 'anywhere'; }
};
addEventListener('hashchange', () => location.reload());

paintDials(); show(describe());
document.fonts.load('800 104px "Rubik Variable"').finally(() => { fit(); wake(); });
