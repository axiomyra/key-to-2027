// Run with: node test.js
import assert from 'node:assert';
import { G, errors, opens, profile, pinBottom, pack, unpack } from './lock.js';

const digits = n => String(n).padStart(4, '0').split('').map(Number);
const lock = [2, 0, 2, 7];

// Try all 10,000 keys: only one may open the lock.
const working = [];
for (let n = 0; n < 10000; n++) if (opens(digits(n), lock)) working.push(n);
assert.deepEqual(working, [2027]);

// Last year's key: three pins right, the last one exactly one step too high.
const e = errors([2, 0, 2, 6], lock);
assert(e.slice(0, 3).every(x => Math.abs(x) < 1e-9));
assert(Math.abs(e[3] - G.step) < 1e-9);

// Any lock opens with its own key, even with the steepest neighbours.
for (const n of [0, 9999, 909, 9090, 1234, 9876]) assert(opens(digits(n), digits(n)), 'key ' + n);

// A pin never sinks into the key while the key slides in.
for (const code of [lock, [9, 0, 9, 0]]) for (let out = 0; out <= G.out; out += 0.1) for (const x of G.xs) {
  const y = pinBottom(code, x, out);
  for (let dx = -G.tipR; dx <= G.tipR; dx += 0.05) assert(y >= profile(code, x + dx + out) - 0.02);
}

// With the key out, every pin hangs down and the lock is blocked.
assert(errors(lock, lock, G.out).every(x => Math.abs(x) > 0.02));

// Links keep the message, and bad links are ignored.
assert.deepEqual(unpack(pack([1, 9, 9, 8], 'Happy New Year 🎉 نیا سال')), { code: [1, 9, 9, 8], message: 'Happy New Year 🎉 نیا سال' });
for (const bad of ['', '%%%', 'abcd', pack(['x', 1, 2, 3], 'hi')]) assert.equal(unpack(bad), null);

console.log('All tests passed. Keys that open 2027: ' + working.join());
