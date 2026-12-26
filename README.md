# The key to 2027

A 3D lock, cut open so you can see inside. The four numbers are how deep the key is cut. `2 0 2 6` jams on one pin. `2 0 2 7` opens it.

**Try it:** https://axiomyra.github.io/key-to-2027/

You can also lock a short message with four numbers of your own and send the link to a friend.

## How it was made

We built it with Claude Code. There is no 3D model file: every shape is made in code with [three.js](https://threejs.org).

These free skills from [CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills) guided the 3D part:

| Skill | Used for |
|---|---|
| `threejs-fundamentals` | Scene, camera and shapes |
| `threejs-materials` | Brass, steel and the coated key |
| `threejs-lighting` | Reflections, fill light and shadows |

To use them, copy the skill folders into `.claude/skills/` in your project. Then ask for what you want. A starting point:

> Build a cut-open pin tumbler lock in three.js. The key has four cuts, each 0 to 9 deep. Work out the pin heights from the real shape of the key, so only the right key lets it turn. Put the lock maths in its own file and test every possible key.

## The files

- `lock.js`: the key shape and pin heights. No drawing.
- `scene.js`: draws the lock.
- `app.js`: the page.
- `vendor/`: three.js and the Rubik font, so nothing loads from other sites.

## How the lock works

Every pin is two pieces, one on top of the other. A deeper cut lets a pin sit lower. The lock turns only when the gap in all four pins is exactly on the white line. Too high or too low, and a pin blocks it.

```js
import { opens } from './lock.js';

opens([2, 0, 2, 6], [2, 0, 2, 7]); // false
opens([2, 0, 2, 7], [2, 0, 2, 7]); // true
```

## Run and test it

It needs a small local server, for example `python -m http.server`. The tests need only Node:

```
node test.js
```

They try all 10,000 keys and check that exactly one opens the lock.

## Limits

This is a simple teaching lock with four pins and round numbers, not a copy of a real product. The message links are for fun: anyone can decode one, so don't put secrets in it.

## Licence

MIT for our code. three.js is MIT and the Rubik font is under the SIL Open Font License; both licences are in `vendor/`. Made by [Axiomyra](https://www.axiomyra.workers.dev). Not connected with Anthropic.
