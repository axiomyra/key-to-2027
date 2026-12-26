// Draws the cut-open lock in 3D with three.js. Every shape is made in code.
import * as THREE from 'three';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { G, profile, pinBottom, pinLength } from './lock.js';

const L = G.length, R = G.shear, OUTER = 10, TOP = 17.6, CEIL = 16.4, HOLE = 1.36;
export const NIGHT = new THREE.Color('#06313b'), DAY = new THREE.Color('#bfe8e3');
const lerp = THREE.MathUtils.lerp;

export function createScene(canvas, { pixelRatio = 1, film = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: !film, preserveDrawingBuffer: film });
  renderer.setPixelRatio(pixelRatio);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  if (film) scene.background = new THREE.Color(); // on the page, the page colour shows through
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  const camera = new THREE.PerspectiveCamera(26, 1, 1, 400);

  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.set(-14, 34, 38); sun.target.position.set(9, 4, 0);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -34, right: 24, top: 24, bottom: -24, near: 5, far: 110 });
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3;
  // Metal looks black outside its highlights without some light from every side
  const fill = new THREE.HemisphereLight('#ffffff', '#4d7f86', 0.9);
  scene.add(sun, sun.target, fill);
  const wire = new THREE.MeshBasicMaterial({ color: '#8fd8cf', wireframe: true, transparent: true, opacity: 0.5 });

  const S = THREE.DoubleSide;
  const metal = (color, roughness, extra) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness, side: S, ...extra });
  const paint = color => new THREE.MeshStandardMaterial({ color, metalness: 0, roughness: 0.62, side: S });
  const steel = metal('#aab4ba', 0.32), dark = metal('#59666d', 0.5);
  const brass = metal('#e3ab3f', 0.24), brassIn = metal('#a87722', 0.5);
  const cutBody = paint('#f2553d'), cutPlug = paint('#ffd36b');
  const keyMat = metal('#dfe6ea', 0.22), capMat = new THREE.MeshPhysicalMaterial({ color: '#0fa08f', roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.12 });

  const add = (parent, geo, mat) => {
    const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
  };
  const shape = pts => new THREE.ShapeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))));
  const arc = (r, a, b, n = 48) => Array.from({ length: n + 1 }, (_, i) => {
    const t = a + (b - a) * i / n; return [r * Math.cos(t), r * Math.sin(t)];
  });
  const endFace = (parent, pts, x, mat) => { const g = shape(pts); g.rotateY(-Math.PI / 2); g.translate(x, 0, 0); return add(parent, g, mat); };
  // Back half of a tube lying along x
  const tube = (r, x0, x1) => { const g = new THREE.CylinderGeometry(r, r, x1 - x0, 72, 1, true, Math.PI / 2, Math.PI); g.rotateZ(Math.PI / 2); g.translate((x0 + x1) / 2, 0, 0); return g; };
  // Back half of a hole standing along y
  const hole = (r, x, y0, y1) => { const g = new THREE.CylinderGeometry(r, r, y1 - y0, 32, 1, true, Math.PI / 2, Math.PI); g.translate(x, (y0 + y1) / 2, 0); return g; };
  const plane = (parent, a, b, c, d, mat) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.computeVertexNormals(); return add(parent, g, mat);
  };
  const H = Math.PI / 2;

  // Body: the still part
  const body = new THREE.Group(); scene.add(body);
  const comb = [[0, R + 0.06]];
  G.xs.forEach(x => comb.push([x - HOLE, R + 0.06], [x - HOLE, CEIL], [x + HOLE, CEIL], [x + HOLE, R + 0.06]));
  comb.push([L, R + 0.06], [L, TOP], [0, TOP]);
  add(body, shape(comb), cutBody);
  add(body, shape([[0, -OUTER], [L, -OUTER], [L, -R - 0.06], [0, -R - 0.06]]), cutBody);
  add(body, tube(OUTER, 0, L), steel);
  add(body, tube(R + 0.06, 0, L), dark);
  G.xs.forEach(x => {
    add(body, hole(HOLE, x, R - 0.12, CEIL), dark);
    const cap = new THREE.CircleGeometry(HOLE, 32); cap.rotateX(H); cap.translate(x, CEIL, 0); add(body, cap, dark);
  });
  for (const x of [0, L]) {
    endFace(body, [...arc(OUTER, H, 3 * H), ...arc(R + 0.06, 3 * H, H)], x, steel);
    endFace(body, [[-4.4, 8.9], [0, 8.9], [0, TOP], [-4.4, TOP]], x, steel);
  }
  plane(body, [0, TOP, 0], [L, TOP, 0], [L, TOP, -4.4], [0, TOP, -4.4], steel);
  plane(body, [0, 8.9, -4.4], [L, 8.9, -4.4], [L, TOP, -4.4], [0, TOP, -4.4], steel);

  // Plug: the part that turns with the key
  const plug = new THREE.Group(); scene.add(plug);
  const KT = 2.75, KB = -4.8, KD = -1.2, P = R - 0.03;
  // The plug face is what is left between the holes
  let from = 0;
  [...G.xs, null].forEach(x => {
    const to = x === null ? L : x - HOLE;
    add(plug, shape([[from, KT], [to, KT], [to, P], [from, P]]), cutPlug);
    if (x !== null) from = x + HOLE;
  });
  add(plug, shape([[0, -P], [L, -P], [L, KB], [0, KB]]), cutPlug);
  add(plug, tube(P, 0, L), brass);
  plane(plug, [0, KB, KD], [L, KB, KD], [L, KT, KD], [0, KT, KD], brassIn);
  plane(plug, [0, KT, 0], [L, KT, 0], [L, KT, KD], [0, KT, KD], brassIn);
  plane(plug, [0, KB, 0], [L, KB, 0], [L, KB, KD], [0, KB, KD], brassIn);
  G.xs.forEach(x => add(plug, hole(HOLE, x, KT, P), brassIn));
  const slot = r => [...arc(r, H, 3 * H), [0, KB], [KD, KB], [KD, KT], [0, KT]];
  endFace(plug, slot(P), L, brass);
  endFace(plug, slot(7.7), -0.9, brass);
  endFace(plug, slot(7.7), -0.08, brass);
  add(plug, tube(7.7, -0.9, -0.08), brass);
  add(plug, shape([[-0.9, KT], [-0.08, KT], [-0.08, 7.7], [-0.9, 7.7]]), cutPlug);
  add(plug, shape([[-0.9, -7.7], [-0.08, -7.7], [-0.08, KB], [-0.9, KB]]), cutPlug);

  // Pins and springs
  const drivers = [], keyPins = [], springs = [];
  const helix = new THREE.TubeGeometry(new (class extends THREE.Curve {
    getPoint(t, o = new THREE.Vector3()) { const a = t * Math.PI * 2 * 7; return o.set(Math.cos(a) * 0.92, t, Math.sin(a) * 0.92); }
  })(), 260, 0.018, 8);
  { // keep the wire round when the unit-high spring is stretched to about 6
    const p = helix.attributes.position, c = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const t = Math.floor(i / 9) / 260, a = t * Math.PI * 14;
      c.set(Math.cos(a) * 0.92, t, Math.sin(a) * 0.92);
      p.setXYZ(i, c.x + (p.getX(i) - c.x) * 7, t + (p.getY(i) - t) * 1.2, c.z + (p.getZ(i) - c.z) * 7);
    }
  }
  const v2 = pts => pts.map(p => new THREE.Vector2(p[0], p[1]));
  G.xs.forEach(x => {
    const d = add(scene, new THREE.LatheGeometry(v2([[0, 0], [1.13, 0], [G.pinR, 0.12], [G.pinR, 3.68], [1.13, 3.8], [0, 3.8]]), 40), metal('#c4ced4', 0.2));
    d.position.x = x; drivers.push(d);
    const s = add(scene, helix, metal('#eef3f5', 0.3)); s.position.x = x; springs.push(s);
    const k = add(plug, new THREE.BufferGeometry(), metal('#e9b148', 0.22, { emissive: '#00c79a', emissiveIntensity: 0 }));
    k.position.x = x; keyPins.push(k);
  });
  let lockShown = '';
  function setLock(lock) {
    if (lockShown === lock.join()) return; lockShown = lock.join();
    keyPins.forEach((k, i) => {
      const n = pinLength(lock[i]); k.geometry.dispose();
      k.geometry = new THREE.LatheGeometry(v2([[0, 0], [G.tipR, 0], [G.pinR, 1.2], [G.pinR, n - 0.08], [1.17, n], [0, n]]), 40);
    });
  }

  // Key
  const key = new THREE.Group(); plug.add(key);
  const blade = add(key, new THREE.BufferGeometry(), keyMat);
  {
    const s = new THREE.Shape(), a = -23, b = -4.2, t = 6.6, u = -8.7, r = 4.2;
    s.moveTo(a + r, u); s.lineTo(b - r, u); s.quadraticCurveTo(b, u, b, u + r); s.lineTo(b, t - r); s.quadraticCurveTo(b, t, b - r, t);
    s.lineTo(a + r, t); s.quadraticCurveTo(a, t, a, t - r); s.lineTo(a, u + r); s.quadraticCurveTo(a, u, a + r, u);
    const ring = new THREE.Path(); ring.absellipse(-18.2, -1.05, 2.3, 2.3, 0, Math.PI * 2, true); s.holes.push(ring);
    const g = new THREE.ExtrudeGeometry(s, { depth: 2.2, bevelEnabled: true, bevelSize: 0.35, bevelThickness: 0.35, bevelSegments: 4, curveSegments: 24 });
    g.translate(0, 0, -1.1); add(key, g, capMat);
  }
  const digits = G.xs.map(x => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
    m.position.set(x, -3.12, 0.97); key.add(m); return { c, tex, shown: null };
  });
  function setDigit(o, d) {
    if (o.shown === d) return; o.shown = d;
    const g = o.c.getContext('2d'); g.clearRect(0, 0, 128, 128); g.fillStyle = '#06313b';
    g.font = '800 104px "Rubik Variable", Rubik, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(d, 64, 101); o.tex.needsUpdate = true;
  }
  let keyShown = '';
  function setKey(code) {
    const id = code.map(d => d.toFixed(3)).join();
    if (keyShown === id) return; keyShown = id;
    const s = new THREE.Shape(); s.moveTo(-5, G.bladeBottom); s.lineTo(-5, G.bladeTop);
    for (let x = 0; x <= G.tip + 1e-6; x += 0.05) s.lineTo(x, Math.max(G.bladeBottom + 0.5, profile(code, Math.min(x, G.tip))));
    s.lineTo(G.tip - 0.5, G.bladeBottom);
    blade.geometry.dispose();
    blade.geometry = new THREE.ExtrudeGeometry(s, { depth: 1.9, bevelEnabled: false }); blade.geometry.translate(0, 0, -0.95);
    code.forEach((d, i) => setDigit(digits[i], String(Math.round(d))));
  }

  // The line every pin must stop at
  const line = new THREE.Mesh(new THREE.BoxGeometry(L + 5, 0.13, 0.05), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthTest: false, toneMapped: false }));
  line.position.set(L / 2, R, 1.4); line.renderOrder = 5; scene.add(line);

  const state = {
    key: [2, 0, 2, 6], lock: [2, 0, 2, 7], out: G.out, turn: 0, line: 1, day: 0,
    target: [6, 2.5, 0], yaw: -0.42, pitch: 0.2, width: 50, height: 34,
  };
  const eye = new THREE.Vector3(), at = new THREE.Vector3();

  function draw(s = state) {
    setLock(s.lock); setKey(s.key);
    key.position.x = -s.out; key.visible = s.out < 60;
    plug.rotation.x = s.turn;
    scene.background?.copy(NIGHT).lerp(DAY, s.day);
    sun.intensity = 2.2 * (s.sun ?? 1);
    scene.overrideMaterial = s.wire ? wire : null;
    renderer.shadowMap.enabled = !s.wire;
    scene.environmentIntensity = lerp(0.75, 1.05, s.day);
    line.material.opacity = s.line; line.visible = s.line > 0.01;
    G.xs.forEach((x, i) => {
      const y = s.pins ? s.pins[i] : pinBottom(s.key, x, s.out), top = y + pinLength(s.lock[i]);
      const good = Math.max(0, 1 - Math.abs(top - R) / 0.12);
      keyPins[i].position.y = y; keyPins[i].material.emissiveIntensity = good * 0.75;
      const base = Math.abs(s.turn) > 0.12 ? R : Math.max(top, -10);
      drivers[i].position.y = base; springs[i].position.y = base + 3.8; springs[i].scale.y = CEIL - base - 3.8;
    });
    // Stand far enough back for a box of width x height to fit on any screen
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max(s.height / 2 / tan, s.width / 2 / (tan * camera.aspect));
    at.fromArray(s.target);
    eye.set(Math.sin(s.yaw) * Math.cos(s.pitch), Math.sin(s.pitch), Math.cos(s.yaw) * Math.cos(s.pitch)).multiplyScalar(dist).add(at);
    camera.position.copy(eye); camera.lookAt(at);
    renderer.render(scene, camera);
  }
  function resize(w, h) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  // Where a point of the lock lands on the screen, 0 to 1
  function project(x, y, z = 1.4) { const v = new THREE.Vector3(x, y, z).project(camera); return [(v.x + 1) / 2, (1 - v.y) / 2]; }
  return { state, draw, resize, project, renderer };
}
