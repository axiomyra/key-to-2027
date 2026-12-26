// The lock itself: sizes, key shape and pin heights. No drawing here, so it can be tested on its own.
// Lengths are in drawing units. x runs along the key, y goes up.

export const G = {
  xs: [4, 8.2, 12.4, 16.6], // where the four pins sit
  length: 21,               // length of the lock body
  shear: 6,                 // the line every pin has to stop at
  bladeTop: 2.4, bladeBottom: -4.5,
  step: 0.45,               // each number cuts the key this much deeper
  tip: 20.6,                // end of the key
  rest: -2.4,               // where a pin hangs when there is no key
  pinR: 1.25, tipR: 0.45,
  out: 25,                  // how far the key slides to be fully out
};

const FLAT = 0.55, SLOPE = 1.45, CONE = 1.5;

export const cutY = d => G.bladeTop - d * G.step;

// A longer pin for a deeper cut, so its top lands on the line with the right key.
export const pinLength = d => G.shear - cutY(d);

// Height of the top edge of the key at x, measured on the key.
export function profile(code, x) {
  if (x > G.tip) return -Infinity;
  let y = G.bladeTop;
  code.forEach((d, i) => {
    y = Math.min(y, cutY(d) + Math.max(0, Math.abs(x - G.xs[i]) - FLAT) * SLOPE);
  });
  return Math.min(y, G.bladeTop - Math.max(0, x - (G.tip - 3.7)) * 1.75);
}

// How high the pin at x sits when the key is pulled out by `out`.
export function pinBottom(code, x, out) {
  let y = G.rest;
  for (let k = -25; k <= 25; k++) {
    const dx = (k / 25) * G.pinR;
    const cone = Math.max(0, Math.abs(dx) - G.tipR) * CONE;
    y = Math.max(y, profile(code, x + dx + out) - cone);
  }
  return y;
}

// How far each pin top is from the line. 0 is right, + is too high, - is too low.
export const errors = (code, lock, out = 0) =>
  lock.map((d, i) => pinBottom(code, G.xs[i], out) + pinLength(d) - G.shear);

export const opens = (code, lock) => errors(code, lock).every(e => Math.abs(e) < 0.02);

// Links that carry a lock and a short message. This is a game, not security: anyone can decode it.
const CODE = /^[0-9]{4}$/;
export function pack(code, message) {
  const bytes = new TextEncoder().encode(code.join('') + String(message).slice(0, 80));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function unpack(text) {
  try {
    const raw = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    const s = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(raw, c => c.charCodeAt(0)));
    if (!CODE.test(s.slice(0, 4))) return null;
    return { code: [...s.slice(0, 4)].map(Number), message: s.slice(4, 84) };
  } catch { return null; }
}
