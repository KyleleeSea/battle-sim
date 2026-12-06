'use strict';
// How the Marvel maps look. Manhattan: 42nd Street in the Battle of New York, with stalled cabs and carts in the road,
// shopfronts and Grand Central behind, Avengers Tower and the skyline beyond, the Chitauri portal over it all and
// Bryant Park on the near side. Wakanda: savanna before the Golden City's force field, Outriders pouring out of the
// forest. Visual only.

(() => {
  const tmpM = new THREE.Matrix4(), tmpP = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3();
  const tmpE = new THREE.Euler(), tmpC = new THREE.Color(), tmpV = new THREE.Vector3(), XA = new THREE.Vector3(1, 0, 0), YA = new THREE.Vector3(0, 1, 0);
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const hash = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
  const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const put = (m, i, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, order = 'XYZ') => {
    tmpQ.setFromEuler(tmpE.set(rx, ry, rz, order));
    m.setMatrixAt(i, tmpM.compose(tmpP.set(x, y, z), tmpQ, tmpS.set(sx, sy, sz)));
  };
  // A segment of something long (a Leviathan, a chariot) at p, pointing along the unit tangent t.
  const putAlong = (m, i, p, t, sx, sy, sz, lift = 0) => {
    tmpQ.setFromUnitVectors(XA, t);
    m.setMatrixAt(i, tmpM.compose(tmpP.set(p.x, p.y + lift, p.z), tmpQ, tmpS.set(sx, sy, sz)));
  };
  const basic = (color, extra) => new THREE.MeshBasicMaterial(Object.assign({ color }, extra));
  const additive = (color, opacity, extra) => basic(color, Object.assign({ transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }, extra));
  const lam = (color, extra) => new THREE.MeshLambertMaterial(Object.assign({ color }, extra));
  const inst = (geo, mat, n, g, shadow) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; if (shadow) m.castShadow = true; g.add(m); return m; };
  const BOX = () => new THREE.BoxGeometry(1, 1, 1), BALL = (a = 10, b = 8) => new THREE.SphereGeometry(1, a, b);
  // A closed flight path through the given points, sampled evenly by distance so things move along it at a steady speed.
  function loop(pts, n) {
    const c = new THREE.CatmullRomCurve3(pts.map(p => v3(p[0], p[1], p[2])), true, 'centripetal');
    const P = c.getSpacedPoints(n);
    P.pop();
    return { P, len: c.getLength(), at(s, out) { const N = P.length, f = ((s % 1) + 1) % 1 * N, i = Math.floor(f), k = f - i; return out.copy(P[i % N]).lerp(P[(i + 1) % N], k); } };
  }

  // ---------- vehicles and street furniture ----------
  // Lays a block out along its long axis: u runs along it (positive = the front), v across, so one drawing serves
  // cars parked either way. `dir` flips which end is the front.
  function frame(b, dirOverride) {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ax = x1 - x0 >= z1 - z0;
    const L = ax ? x1 - x0 : z1 - z0, D = ax ? z1 - z0 : x1 - x0;
    const dir = dirOverride || (hash(x0 + 3, z0 + 7) < 0.5 ? 1 : -1);
    const at = (u, v) => (ax ? [cx + u * dir, cz + v] : [cx + v, cz + u * dir]);
    return {
      L, D, h, cx, cz, ax, dir, at,
      // tilt leans the top toward the front.
      box(K, u, y, v, su, sy, sv, col, kind = 'box', tilt = 0) {
        const [x, z] = at(u, v);
        K.add(kind, x, y, z, ax ? su : sv, sy, ax ? sv : su, col, ax ? 0 : tilt * dir, 0, ax ? -tilt * dir : 0);
      },
      wheel(K, u, v, r, w, col) { const [x, z] = at(u, v); K.add('cyl', x, r, z, r, w, r, col, ax ? PI / 2 : 0, 0, ax ? 0 : PI / 2); },
    };
  }
  const CAR_PAINT = ['#c0302a', '#e8e8ea', '#2b2b30', '#3a5ad0', '#8a9098', '#2f6a4a', '#6a2a3a', '#d8d0c0'];
  function car(K, b, paint, o = {}) {
    const f = frame(b), { L, D, h } = f, r = Math.min(5.5, h * 0.24), base = r * 0.9, top = h * 0.58;
    f.box(K, 0, (base + top) / 2, 0, L, top - base, D, paint);
    for (const s of [1, -1]) f.box(K, s * L * 0.5, base + 2.2, 0, 2.4, 4.4, D * 0.94, '#262629');
    const cl = L * (o.cab || 0.5), cu = -L * 0.05;
    f.box(K, cu, (top + h) / 2 - 0.5, 0, cl, h - top - 1, D * 0.84, o.glass || '#34424f');
    f.box(K, cu, h - 0.8, 0, cl * 0.82, 1.6, D * 0.86, paint);
    for (const u of [L * 0.31, -L * 0.31]) for (const v of [D / 2 - 1, -D / 2 + 1]) f.wheel(K, u, v, r, 3.6, '#1a1a1e');
    for (const v of [D * 0.32, -D * 0.32]) {
      f.box(K, L * 0.5 + 0.7, top - 3, v, 1, 2.6, 5, o.dead ? '#3a3a3a' : '#fff2c8', o.dead ? 'box' : 'glow');
      f.box(K, -L * 0.5 - 0.7, top - 3, v, 1, 2.6, 5, o.dead ? '#3a2a2a' : '#ff3a2a', o.dead ? 'box' : 'glow');
    }
    return Object.assign(f, { top, r });
  }
  BLOCK_STYLES.mv_cab = (K, b) => {
    const f = car(K, b, '#f6c21c'), { L, D, h, top } = f;
    f.box(K, -L * 0.05, h + 1.8, 0, 3.2, 3.6, 11, '#fff3c0', 'glow');            // the roof light
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) f.box(K, -L * 0.36 + i * L * 0.09, top - 1.6, s * (D / 2 + 0.3), L * 0.09, 1.6, 0.6, i % 2 ? '#141414' : '#f4f4f4');
  };
  BLOCK_STYLES.mv_car = (K, b) => { car(K, b, CAR_PAINT[Math.floor(hash(b[0], b[2]) * CAR_PAINT.length)]); };
  // Burnt out and still burning (the flames are animated with the props).
  BLOCK_STYLES.mv_wreck = (K, b) => {
    const f = car(K, b, '#2c2826', { glass: '#121214', dead: true }), { L, D, h } = f;
    for (let i = 0; i < 5; i++) f.box(K, (hash(i, b[0]) - 0.5) * L * 0.8, h * 0.45, (i % 2 ? 1 : -1) * (D / 2 + 0.2), 8 + hash(b[2], i) * 10, 5, 0.6, ['#5a3a26', '#1a1614', '#6a4a30'][i % 3]);
    f.box(K, L * 0.36, h * 0.62, 0, L * 0.22, 2, D * 0.9, '#3a302a', 'box', 0.35);   // the bonnet sprung open
  };
  // Upside down: the roof crushed underneath, wheels in the air.
  BLOCK_STYLES.mv_flipped = (K, b) => {
    const f = frame(b), { L, D, h } = f, paint = CAR_PAINT[Math.floor(hash(b[2], b[0]) * CAR_PAINT.length)];
    f.box(K, -L * 0.05, 3, 0, L * 0.46, 6, D * 0.8, '#1e2228');
    f.box(K, 0, 6 + (h - 8) / 2, 0, L, h - 8, D, paint);
    f.box(K, 0, h - 1, 0, L * 0.86, 2, D * 0.8, '#2a2a2e');                         // the underside
    for (const u of [L * 0.31, -L * 0.31]) for (const v of [D / 2 - 3, -D / 2 + 3]) { const [x, z] = f.at(u, v); K.add('cyl', x, h + 1, z, 5.4, 3.6, 5.4, '#1a1a1e', f.ax ? PI / 2 : 0, 0, f.ax ? 0 : PI / 2); }
    f.box(K, 0, h + 0.5, 0, L * 0.7, 1.4, 3, '#4a4a4e');                            // exhaust pipe
  };
  // The crashed bus (red side) or the Daily Bugle's delivery truck (blue side): long, tall, climbed only by giants.
  BLOCK_STYLES.mv_bigrig = (K, b) => {
    const f = frame(b, b[0] < 0 ? 1 : -1), { L, D, h } = f;
    const wheels = us => { for (const u of us) for (const v of [D / 2 - 1.5, -D / 2 + 1.5]) f.wheel(K, u, v, 8, 5, '#1a1a1e'); };
    if (b[0] < 0) {
      f.box(K, 0, 6 + (h - 8) / 2, 0, L, h - 8, D, '#eceff2');
      f.box(K, 0, h - 1.5, 0, L - 4, 3, D - 3, '#d6dade');
      f.box(K, 0, 11, 0, L + 0.4, 6, D + 0.6, '#1f5fae');
      f.box(K, 0, 19, 0, L + 0.3, 1.6, D + 0.5, '#1f5fae');
      // A band of windows down each side, a few smashed.
      const n = 8;
      for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
        const u = -L / 2 + 14 + i * (L - 40) / (n - 1);
        f.box(K, u, 31, s * (D / 2 + 0.3), (L - 40) / n - 3, 16, 0.6, hash(i, s + b[2]) < 0.25 ? '#0e0e10' : '#2c3a48');
      }
      f.box(K, L / 2 + 0.4, 28, 0, 0.8, 24, D - 6, '#2c3a48');                      // windscreen
      f.box(K, L / 2 + 0.6, h - 6, 0, 0.8, 6, D - 12, '#ffb02a', 'glow');          // route sign
      f.box(K, -L / 2 - 0.4, 30, 0, 0.8, 14, D - 10, '#1e2830');
      for (const v of [D * 0.34, -D * 0.34]) f.box(K, L / 2 + 0.8, 12, v, 1, 3, 6, '#fff2c8', 'glow');
      f.box(K, -L * 0.2, h + 2.5, 0, 40, 5, D * 0.6, '#c8ccd0');                     // the air-conditioning pod
      f.box(K, L / 2 - 10, h * 0.55, D / 2 + 0.4, 18, h * 0.5, 0.6, '#5a5a60', 'box', 0.15);   // the crumpled front corner
      wheels([L * 0.33, -L * 0.3]);
    } else {
      const cab = 46;
      f.box(K, L / 2 - cab / 2, 8 + (h * 0.7 - 8) / 2, 0, cab, h * 0.7 - 8, D, '#f2f2f2');
      f.box(K, L / 2 - cab * 0.35, h * 0.545, 0, cab * 0.5, h * 0.29, D + 0.6, '#2c3a48');
      f.box(K, L / 2 + 0.4, h * 0.5, 0, 0.8, h * 0.28, D - 8, '#2c3a48');
      f.box(K, L / 2 + 0.6, 14, 0, 1.2, 8, D - 4, '#2a2a2e');
      f.box(K, -cab / 2, 8 + (h - 8) / 2, 0, L - cab, h - 8, D, '#f4f4f2');         // the box
      f.box(K, -cab / 2, h - 2.8, 0, L - cab + 0.4, 6.4, D + 0.4, '#c8202a');
      f.box(K, -cab / 2, 9, 0, L - cab + 0.4, 2, D + 0.4, '#3a3a3e');
      wheels([L / 2 - 14, -L * 0.15, -L * 0.36]);
    }
  };
  BLOCK_STYLES.mv_hotdog = (K, b) => {
    const f = frame(b), { L, D, h } = f;
    f.box(K, 0, 6 + (h - 8) / 2, 0, L, h - 8, D, '#c9ced4');
    f.box(K, 0, h - 1, 0, L + 1, 2, D + 1, '#9aa0a8');
    f.box(K, 0, 9, 0, L + 0.4, 5, D + 0.4, '#c0302a');
    for (const v of [D / 2, -D / 2]) f.wheel(K, -L * 0.3, v, 5, 2, '#2a2a2e');
    f.box(K, L * 0.35, 3, 0, 2, 6, 2, '#5a5a60');
    for (let i = 0; i < 3; i++) f.box(K, -L * 0.25 + i * 4, h + 3, D * 0.2, 2.2, 6, 2.2, ['#e8c020', '#c0302a', '#f4f4f4'][i]);
    const [x, z] = f.at(L * 0.1, 0);
    K.add('cyl', x, h + 12, z, 0.8, 24, 0.8, '#d0d4d8');
    K.add('cone', x, h + 20, z, 19, 8, 19, '#f2c230');
    K.add('cone', x, h + 22, z, 10, 6.5, 10, '#2a5ab8');
  };
  BLOCK_STYLES.mv_newsstand = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, s = cz < FIELD_Z / 2 ? 1 : -1, zf = s > 0 ? z1 : z0;
    K.add('box', cx, (h - 3) / 2, cz, w, h - 3, d, '#2e5a3e');
    K.add('box', cx, h - 1.5, cz + s * 3, w + 8, 3, d + 10, '#22462f');
    K.add('box', cx, h - 7, zf + s * 0.6, w, 5, 1, '#f2c230');
    K.add('glow', cx, h - 15, zf + s * 0.6, w * 0.7, 9, 1, '#ffe8b8');
    for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) K.add('box', x0 + 4 + i * (w - 8) / 5, 8 + r * 7, zf + s * (1.4 + r * 0.4), 6, 6, 0.6, ['#c0302a', '#f4f4f4', '#2a5ab8', '#e8c020', '#1a1a1a', '#d84a8a'][(i + r * 2) % 6]);
    K.add('box', cx - w * 0.3, 3, zf + s * 4, 10, 6, 6, '#e8e4d8');               // bundled papers
  };
  // A subway entrance: green railings, the green globes, the stairwell caved in with rubble.
  BLOCK_STYLES.mv_subway = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, rail = '#2f5a3a';
    const mouth = cx < 0 ? x1 : x0, back = cx < 0 ? x0 : x1;
    for (const z of [z0 + 1, z1 - 1]) {
      K.add('box', cx, h - 1, z, w, 2, 2, rail);
      K.add('box', cx, h * 0.5, z, w, 1.4, 1.4, rail);
      for (let x = x0 + 2; x <= x1 - 1; x += 9) K.add('box', x, h / 2, z, 1.6, h, 1.6, rail);
    }
    K.add('box', back, h / 2, cz, 2, h, d, rail);
    for (let i = 0; i < 9; i++) K.add('rock', x0 + 6 + hash(i, x0) * (w - 12), 6 + hash(x0, i) * (h - 10), z0 + 6 + hash(i, z0) * (d - 12), 7 + hash(i, i) * 6, 6 + hash(i, 3) * 5, 7, ['#8a8580', '#a09a90', '#6a6660', '#b4ab9c'][i % 4], i, i * 2, 0);
    K.add('box', cx, h - 4, cz, w - 6, 4, d - 6, '#7a756e');
    for (const z of [z0 + 1, z1 - 1]) {
      K.add('cyl', mouth, h + 10, z, 1.4, 20, 1.4, rail);
      K.add('glowBall', mouth, h + 23, z, 4.6, 4.6, 4.6, '#7cf08a');
    }
    K.add('box', mouth, h + 13, cz, 1.6, 6, d - 6, '#141414');
    K.add('box', mouth + (cx < 0 ? 1 : -1), h + 13, cz, 0.4, 2, d * 0.5, '#f4f4f4');
  };
  // A Con Ed steam stack, orange and white.
  BLOCK_STYLES.mv_stack = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = (x1 - x0) / 2;
    K.add('cone', cx, 0, cz, r * 1.9, 9, r * 1.9, '#ff7a1a');
    const n = 5;
    for (let i = 0; i < n; i++) K.add('cyl', cx, 4 + (i + 0.5) * (h - 4) / n, cz, r, (h - 4) / n, r, i % 2 ? '#f4f4f4' : '#ff7a1a');
    K.add('cyl', cx, h, cz, r * 1.1, 2, r * 1.1, '#e86a10');
  };
  BLOCK_STYLES.mv_hydrant = (K, b) => {
    const cx = (b[0] + b[1]) / 2, cz = (b[2] + b[3]) / 2, h = b[4];
    K.add('cyl', cx, 1, cz, 4, 2, 4, '#a82822');
    K.add('cyl', cx, h / 2, cz, 3, h, 3, '#c0302a');
    K.add('sphere', cx, h, cz, 3.2, 2.4, 3.2, '#c0302a');
    K.add('cyl', cx, h * 0.62, cz, 1.4, 9, 1.4, '#a82822', 0, 0, PI / 2);
  };
  BLOCK_STYLES.mv_mailbox = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0;
    K.add('box', cx, 4 + (h - 9) / 2, cz, w, h - 9, w, '#2a4aa0');
    K.add('cyl', cx, h - 5, cz, w / 2, w, w / 2, '#2a4aa0', 0, 0, PI / 2);
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) K.add('box', cx + dx * w * 0.4, 2, cz + dz * w * 0.4, 1.4, 4, 1.4, '#1a1a1e');
    K.add('box', cx, h * 0.55, cz + w / 2 + 0.3, w * 0.6, 3, 0.4, '#f4f4f4');
  };
  BLOCK_STYLES.mv_bin = (K, b) => {
    const cx = (b[0] + b[1]) / 2, cz = (b[2] + b[3]) / 2, h = b[4], r = (b[1] - b[0]) / 2;
    K.add('cyl', cx, h / 2, cz, r, h, r, '#3a5a3c');
    K.add('cyl', cx, h, cz, r * 1.08, 1.4, r * 1.08, '#2a3a2c');
    K.add('box', cx + 1, h + 1.2, cz, 4, 1.2, 5, '#e8e4d8', 0, 0.6, 0.2);
  };
  // Street lamps lean their arm out over the road.
  BLOCK_STYLES.mv_lamp = (K, b) => {
    const cx = (b[0] + b[1]) / 2, cz = (b[2] + b[3]) / 2, h = b[4], s = cz < FIELD_Z / 2 ? 1 : -1;
    K.add('cyl', cx, 6, cz, 4, 12, 4, '#26282c');
    K.add('cyl', cx, h / 2, cz, 2, h, 2, '#2e3034');
    K.add('box', cx, h - 3, cz + s * 26, 2.4, 2.4, 52, '#2e3034');
    K.add('box', cx, h - 5, cz + s * 52, 7, 3.4, 15, '#3a3c40');
    K.add('glow', cx, h - 7, cz + s * 52, 5, 1, 11, '#fff0c8');
  };
  // Traffic signals hang off a mast arm across the road; the walk sign is on the pole.
  BLOCK_STYLES.mv_signal = (K, b) => {
    const cx = (b[0] + b[1]) / 2, cz = (b[2] + b[3]) / 2, h = b[4], s = cz < FIELD_Z / 2 ? 1 : -1;
    K.add('cyl', cx, h / 2, cz, 2.6, h, 2.6, '#2a2c30');
    K.add('box', cx, h - 8, cz + s * 66, 2.6, 2.6, 132, '#2a2c30');
    for (const k of [0.45, 0.9]) {
      const z = cz + s * 132 * k;
      K.add('box', cx, h - 22, z, 6, 22, 6, '#1e1e22');
      ['#3a0e0c', '#4a3a0e', '#0e3a1a'].forEach((c, i) => K.add('box', cx + (cx < 0 ? 3.2 : -3.2), h - 15 - i * 7, z, 0.6, 4.4, 4.4, c));
    }
    K.add('box', cx, h - 2, cz, 30, 5, 0.6, '#1f6a3a');
    K.add('box', cx, h - 2, cz, 0.6, 5, 30, '#1f6a3a');
    K.add('box', cx + (cx < 0 ? 4 : -4), 48, cz, 6, 8, 6, '#1e1e22');
  };
  // A letter of the STARK sign that fell off the tower: steel, lying flat, sunk into heaved asphalt.
  const LETTERS = {
    S: [[0.06, 0.94, 0, 0.2, 0], [0.06, 0.28, 0, 0.58, 0], [0.06, 0.94, 0.4, 0.6, 0], [0.72, 0.94, 0.42, 1, 0], [0.06, 0.94, 0.8, 1, 0]],
    K: [[0.06, 0.3, 0, 1, 0], [0.24, 1, 0.42, 0.62, 1], [0.24, 1, 0.38, 0.58, -1]],
  };
  BLOCK_STYLES.mv_letter = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, th = cx < 0 ? 0.1 : -0.12;
    const c = Math.cos(th), s = Math.sin(th), P = (u, v) => [cx + (u - 0.5) * w * c + (v - 0.5) * d * s, cz - (u - 0.5) * w * s + (v - 0.5) * d * c];
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU, [x, z] = [cx + Math.cos(a) * w * 0.46, cz + Math.sin(a) * d * 0.46];
      K.add('rock', x, 3, z, 10 + hash(i, x0) * 8, 6 + hash(x0, i) * 4, 9, i % 2 ? '#3a3a3f' : '#4c4c52', 0.3, a, 0.2);
    }
    for (const [u0, u1, v0, v1, diag] of LETTERS[cx < 0 ? 'S' : 'K']) {
      if (!diag) {
        const [x, z] = P((u0 + u1) / 2, (v0 + v1) / 2);
        K.add('box', x, h - 4, z, (u1 - u0) * w, 8, (v1 - v0) * d, '#bcc4cc', 0, th, 0);
        K.add('box', x, h - 0.3, z, (u1 - u0) * w - 3, 0.8, (v1 - v0) * d - 3, '#d8dee4', 0, th, 0);
      } else {
        // A diagonal stroke of the K, from the stem out to a corner.
        const [ax, az] = P(u0, (v0 + v1) / 2), [bx, bz] = P(u1, diag > 0 ? 1 : 0), len = Math.hypot(bx - ax, bz - az);
        K.add('box', (ax + bx) / 2, h - 4, (az + bz) / 2, len, 8, (v1 - v0) * d, '#bcc4cc', 0, Math.atan2(-(bz - az), bx - ax), 0);
      }
    }
  };
  // A Chitauri chariot shot down, nose buried in the asphalt.
  BLOCK_STYLES.mv_chariot = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0;
    K.add('box', cx, h * 0.55, cz, w * 0.78, 9, 16, '#3d4250', 0, 0.25, -0.18);
    K.add('box', cx + w * 0.32, h * 0.3, cz - 3, 18, 6, 10, '#2e323c', 0, 0.25, -0.4);
    K.add('cone', cx + w * 0.42, 2, cz - 5, 4, 16, 4, '#6a5a7a', 0, 0, -1.9);
    for (const s of [-1, 1]) {
      K.add('box', cx - w * 0.05, h * 0.62, cz + s * 13, w * 0.5, 2, 10, '#7a6a50', 0, 0.25 + s * 0.3, -0.12);
      K.add('glowBall', cx - w * 0.36, h * 0.85, cz + s * 6 - 6, 4, 4, 4, '#7ad8ff');
    }
    K.add('box', cx - w * 0.1, h + 3, cz, 3, 12, 3, '#2a2c34', 0.3, 0, 0.5);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * TAU;
      K.add('rock', cx + Math.cos(a) * w * 0.55, 3, cz + Math.sin(a) * w * 0.4, 8 + hash(i, 5) * 6, 5 + hash(5, i) * 4, 7, ['#4a4a50', '#8a8580', '#3a3a40'][i % 3], a, a, 0);
    }
    for (let i = 0; i < 4; i++) K.add('box', cx + (hash(i, 9) - 0.5) * w, 1.5, cz + (hash(9, i) - 0.5) * 40, 6, 1.4, 3, '#3d4250', 0, i, 0);
  };
  BLOCK_STYLES.mv_rubble = (K, b) => {
    const [x0, x1, z0, z1, h] = b;
    for (let i = 0; i < 5; i++) {
      const u = hash(x0 + i, z0), v = hash(z1, x1 + i), s = 5 + hash(i, x0) * 6;
      K.add('rock', x0 + (x1 - x0) * u, Math.min(h, s) * 0.6, z0 + (z1 - z0) * v, s * 1.3, Math.min(h, s), s, ['#8a8580', '#a09a90', '#6a6660', '#b4ab9c'][i % 4], u * 3, v * 3, 0);
    }
    K.add('box', (x0 + x1) / 2, h * 0.7, (z0 + z1) / 2, 18, 1, 1, '#5a3a2a', 0.4, 1, 0.5);
  };

  // ---------- the city: textured towers ----------
  // Every tall building shares two window textures (stone with punched windows; a glass curtain wall), so the whole
  // skyline is two meshes. Faces get world-scaled UVs: one cell of the texture is a 20-unit bay by a 22-unit storey.
  const BAY = 20, FLOOR = 22, CELLS = 8;
  const WIN = (() => { const r = rng(4242), s = []; for (let i = 0; i < 64; i++) { const v = r(); s.push(v < 0.2 ? 1 : v < 0.27 ? 2 : v < 0.31 ? 3 : 0); } return s; })();
  function windowTexture(api, glass, glow) {
    const t = api.canvas(256, 256, (x, w, h) => {
      x.fillStyle = glow ? '#000000' : '#ffffff'; x.fillRect(0, 0, w, h);
      for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
        const X = i * 32, Y = j * 32, st = WIN[(j * CELLS + i + (glass ? 17 : 0)) % 64];
        const [wx, wy, ww, wh] = glass ? [X + 1, Y, 30, 25] : [X + 7, Y + 5, 18, 21];
        if (glow) {
          if (st === 1 || st === 2) { x.fillStyle = st === 1 ? (glass ? '#c8a868' : '#e8b860') : '#7a90b0'; x.fillRect(wx, wy, ww, wh); }
          if (st === 3) { x.fillStyle = '#2a1206'; x.fillRect(wx, wy, ww, wh); }
          continue;
        }
        if (st === 1 || st === 2) x.fillStyle = st === 1 ? '#ffe2a0' : '#e6efff';
        else if (st === 3) x.fillStyle = '#121216';
        else { const gr = x.createLinearGradient(0, wy, 0, wy + wh); gr.addColorStop(0, glass ? '#8aa2b6' : '#5a6e82'); gr.addColorStop(1, glass ? '#34465a' : '#262e3a'); x.fillStyle = gr; }
        x.fillRect(wx, wy, ww, wh);
        if (glass) { x.fillStyle = '#d4d8dc'; x.fillRect(X, Y + 25, 32, 7); x.fillRect(X, Y, 1.5, 32); }
        else { x.fillStyle = '#c4c4c4'; x.fillRect(X + 5, Y + 26, 22, 2); x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(X + 7, Y + 5, 18, 1); }
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    return t;
  }
  function towerBuilder() {
    const pos = [], nor = [], uv = [], col = [], c = new THREE.Color();
    const face = (a, b, cc, d, n, u0, u1, v0, v1) => {
      pos.push(...a, ...b, ...cc, ...a, ...cc, ...d);
      for (let k = 0; k < 6; k++) { nor.push(...n); col.push(c.r, c.g, c.b); }
      uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    };
    return {
      box(x0, x1, z0, z1, y0, y1, color, uo = 0, vo = 0) {
        c.set(color);
        const U = BAY * CELLS, V = FLOOR * CELLS, v0 = y0 / V + vo, v1 = y1 / V + vo, W = x1 - x0, D = z1 - z0;
        let u = uo;
        face([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], u, u + W / U, v0, v1); u += W / U;
        face([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], u, u + D / U, v0, v1); u += D / U;
        face([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], u, u + W / U, v0, v1); u += W / U;
        face([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], u, u + D / U, v0, v1);
        const t = 0.5 / 256;
        face([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], t, t, t, t);
      },
      mesh(map, emap) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, emissiveMap: emap, emissive: new THREE.Color('#ffffff'), vertexColors: true }));
        m.receiveShadow = true;
        return m;
      },
    };
  }
  const STONE = ['#d8ccb4', '#c8b8a0', '#b8a890', '#e0d8c8', '#a89880', '#c4c0b8'];
  const BRICK = ['#a0584a', '#8a4a3c', '#b06a50', '#7a4a3e', '#9a6a52'];
  const GLASS = ['#a8c0d0', '#90a8c0', '#b8c8d0', '#7890a8', '#c0c8c8', '#a0b0b8'];
  const SHOP = ['#ffe6b0', '#fff2d8', '#d8ecff', '#ffd0a0', '#f8e0c0'];
  const SIGNS = ['#8a1c22', '#1f4a2e', '#1e2a5a', '#141414', '#c86a12', '#5a1a4a', '#f2c230'];
  const AWN = [['#2f5a3e', '#2f5a3e'], ['#8a2a2a', '#f0e8d8'], ['#2a3a6a', '#2a3a6a'], ['#1e1e22', '#1e1e22'], ['#2f5a3e', '#f0e8d8']];

  // Street level of a building whose face is at zf, facing s (+1: toward +z). Shop windows, a door, a sign, an awning.
  function storefront(K, x0, x1, zf, s, r) {
    const w = x1 - x0, n = Math.max(1, Math.round(w / 72));
    for (let i = 0; i < n; i++) {
      const a = x0 + i * w / n + 3, b = x0 + (i + 1) * w / n - 3, sw = b - a, cx = (a + b) / 2, k = r(), flip = r() < 0.5 ? 1 : -1;
      const broken = k > 0.84, lit = k < 0.64;
      K.add('box', cx, 25, zf + s * 0.4, sw + 2, 50, 0.8, '#2a2624');
      K.add(lit && !broken ? 'glow' : 'box', cx - flip * sw * 0.12, 21, zf + s * 1, sw * 0.66, 28, 1, broken ? '#101012' : lit ? SHOP[Math.floor(r() * SHOP.length)] : '#2a3440');
      if (!broken) for (let q = 1; q < 3; q++) K.add('box', cx - flip * sw * 0.12 - sw * 0.33 + q * sw * 0.22, 21, zf + s * 1.6, 1.2, 28, 0.6, '#1a1a1c');
      K.add('box', cx + flip * sw * 0.35, 17, zf + s * 1, sw * 0.18, 34, 1.2, '#16120f');
      const sc = SIGNS[Math.floor(r() * SIGNS.length)];
      K.add('box', cx, 42, zf + s * 1.6, sw, 9, 2.4, sc);
      const nl = 3 + Math.floor(r() * 5), lc = sc === '#f2c230' ? '#1a1a1a' : '#f4f0e0';
      for (let q = 0; q < nl; q++) K.add('box', cx - nl * 3.4 + q * 6.8 + 3.4, 42, zf + s * 2.9, 4.6, 4.6, 0.4, lc);
      if (r() < 0.55) {
        const [c1, c2] = AWN[Math.floor(r() * AWN.length)], m = Math.max(2, Math.round(sw / 9));
        for (let q = 0; q < m; q++) K.add('box', a + (q + 0.5) * sw / m, 52, zf + s * 7.5, sw / m + 0.2, 1.6, 16, q % 2 ? c2 : c1, s * 0.34, 0, 0);
      }
    }
  }
  // Fire escapes: black iron landings and ladders zig-zagging up a brick face.
  function fireEscape(K, cx, zf, s, y0, y1) {
    const col = '#1c1c1e';
    for (let y = y0, k = 0; y < y1; y += FLOOR * 2, k++) {
      K.add('box', cx, y, zf + s * 6, 46, 1.4, 12, col);
      K.add('box', cx, y + 5, zf + s * 12, 46, 0.8, 0.8, col);
      K.add('box', cx, y + 2.5, zf + s * 12, 46, 0.6, 0.6, col);
      for (const dx of [-23, 0, 23]) K.add('box', cx + dx, y + 2.5, zf + s * 12, 0.8, 5, 0.8, col);
      if (y + FLOOR * 2 < y1) K.add('box', cx + (k % 2 ? 8 : -8), y + FLOOR, zf + s * 8, 1.4, FLOOR * 2.3, 3, col, 0, 0, k % 2 ? 0.75 : -0.75);
    }
  }
  function waterTower(K, x, y, z, s) {
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.add('box', x + dx * 9 * s, y + 8 * s, z + dz * 9 * s, 1.6 * s, 16 * s, 1.6 * s, '#2a2a2c');
    K.add('cyl', x, y + 16 * s + 13 * s, z, 14 * s, 26 * s, 14 * s, '#6a4c34');
    for (const f of [0.3, 0.7]) K.add('cyl', x, y + 16 * s + 26 * s * f, z, 14.3 * s, 1 * s, 14.3 * s, '#2a2a2c');
    K.add('cone', x, y + 42 * s, z, 15 * s, 11 * s, 15 * s, '#4a3a2c');
  }
  function setbackTower(K, x, z, w, d, h, style, r, glass, stone) {
    const tint = style === 'glass' ? GLASS : STONE, col = tint[Math.floor(r() * tint.length)], B = style === 'glass' ? glass : stone;
    const uo = Math.floor(r() * 8) / 8, vo = Math.floor(r() * 8) / 8;
    B.box(x - w / 2, x + w / 2, z - d / 2, z + d / 2, 0, h, col, uo, vo);
    let top = h;
    if (r() < 0.45) {
      const h2 = 80 + r() * 220, k = 0.62 + r() * 0.2;
      B.box(x - w * k / 2, x + w * k / 2, z - d * k / 2, z + d * k / 2, h, h + h2, col, uo, vo);
      top = h + h2;
      if (r() < 0.5) { const h3 = 50 + r() * 100, k3 = k * 0.65; B.box(x - w * k3 / 2, x + w * k3 / 2, z - d * k3 / 2, z + d * k3 / 2, top, top + h3, col, uo, vo); top += h3; }
    }
    K.add('box', x, top + 3, z, w * 0.3, 6, d * 0.3, '#8a8a8e');
    if (r() < 0.3) { K.add('cyl', x, top + 60, z, 2.5, 120, 2.5, '#9a9aa0'); K.add('glowBall', x, top + 122, z, 4, 4, 4, '#ff3a2a'); }
    return top;
  }

  // A small instancing kit for the backdrop (the tall buildings' details), kept apart from the battlefield's kit so
  // the whole skyline can fade out when the camera swings round behind it.
  function backKit() {
    const lists = { box: [], cyl: [], cone: [], sphere: [], rock: [], glow: [], glowBall: [], glowCyl: [] }, mats = [];
    const cone = new THREE.ConeGeometry(1, 1, 8); cone.translate(0, 0.5, 0);
    const geos = { box: BOX(), cyl: new THREE.CylinderGeometry(1, 1, 1, 14), cone, sphere: BALL(14, 10), rock: new THREE.DodecahedronGeometry(1, 0), glow: BOX(), glowBall: BALL(10, 8), glowCyl: new THREE.CylinderGeometry(1, 1, 1, 14, 1, true) };
    return {
      mats,
      add(k, x, y, z, sx, sy, sz, col, rx = 0, ry = 0, rz = 0) { lists[k].push([x, y, z, sx, sy, sz, rx, ry, rz, col]); },
      flush(g) {
        for (const k in lists) {
          const L = lists[k];
          if (!L.length) continue;
          const glow = k === 'glow' || k === 'glowBall' || k === 'glowCyl', mat = glow ? basic('#ffffff') : lam('#ffffff');
          const m = new THREE.InstancedMesh(geos[k], mat, L.length);
          L.forEach(([x, y, z, sx, sy, sz, rx, ry, rz, col], i) => { put(m, i, x, y, z, sx, sy, sz, rx, ry, rz); m.setColorAt(i, tmpC.set(col)); });
          if (!glow) m.receiveShadow = true;
          mats.push(mat); g.add(m);
        }
      },
    };
  }
  // Fades the given materials whenever the camera is where they would hide the battlefield (as the great walls do):
  // by default, behind the north side of the street.
  function fadeBehind(tick, mats, hides = cam => cam.position.z < -40, low = 0.12) {
    for (const m of mats) Object.assign(m.userData, { base: m.opacity, trans: m.transparent, dw: m.depthWrite });
    let fade = 1;
    tick.push((clock, cam) => {
      if (!cam) return;
      const target = hides(cam) ? low : 1;
      if (fade === target) return;
      fade += (target - fade) * 0.15;
      if (Math.abs(fade - target) < 0.01) fade = target;
      for (const m of mats) { const u = m.userData; m.transparent = u.trans || fade < 1; m.opacity = u.base * fade; m.depthWrite = u.dw && fade > 0.9; m.visible = fade > 0.02; }
    });
  }
  // Sets a canvas font as big as `size` but no wider than maxW for the text.
  function fitFont(x, t, size, maxW, font, weight = '') {
    let s = size;
    do { x.font = `${weight} ${s}px ${font}`; s -= 2; } while (x.measureText(t).width > maxW && s > 8);
  }

  // Grand Central Terminal's 42nd Street facade: three great arched windows between paired columns, the clock and the
  // statues of Mercury, Hercules and Minerva on top.
  function grandCentral(K) {
    const zf = -70, stone = '#d9ceb6', trim = '#c2b59a', dark = '#262c36', mull = '#7a8088';
    K.add('box', 0, 95, zf - 80, 330, 190, 160, stone);
    for (const s of [-1, 1]) {
      K.add('box', s * 190, 75, zf - 75, 52, 150, 150, trim);
      K.add('box', s * 190, 60, zf + 0.6, 26, 50, 1.2, dark);
      K.add('box', s * 190, 150, zf + 1, 56, 8, 4, stone);
    }
    K.add('box', 0, 8, zf + 3, 440, 16, 6, '#b4a88e');
    for (const x of [-100, 0, 100]) {
      K.add('box', x, 88, zf + 0.6, 66, 96, 1.2, dark);
      K.add('cyl', x, 136, zf + 0.6, 33, 1.2, 33, dark, PI / 2, 0, 0);
      for (const dx of [-16.5, 0, 16.5]) K.add('box', x + dx, 105, zf + 1.4, 1.6, 128, 0.6, mull);
      for (const y of [64, 96, 128]) K.add('box', x, y, zf + 1.4, 66, 1.6, 0.6, mull);
      K.add('glow', x, 22, zf + 0.8, 44, 40, 1.2, '#ffd890');
      K.add('box', x, 44, zf + 2, 50, 4, 4, trim);
    }
    for (const x of [-150, -50, 50, 150]) for (const dx of [-7, 7]) {
      K.add('cyl', x + dx, 96, zf + 7, 5, 132, 5, '#e8dec8');
      K.add('box', x + dx, 30, zf + 7, 12, 4, 12, trim);
      K.add('box', x + dx, 162, zf + 7, 12, 4, 12, trim);
    }
    K.add('box', 0, 172, zf + 5, 340, 14, 14, trim);
    K.add('box', 0, 184, zf + 2, 330, 10, 8, stone);
    K.add('box', 0, 200, zf - 6, 310, 22, 12, stone);
    for (let i = 0; i < 14; i++) K.add('box', -143 + i * 22, 196, zf + 0.6, 10, 8, 1, '#a89c84');
    // The roof of the main concourse behind, verdigris copper.
    K.add('box', 0, 196, zf - 100, 320, 20, 140, '#7f9e8e');
    K.add('cyl', 0, 186, zf - 100, 60, 300, 60, '#86a596', 0, 0, PI / 2);
    // The clock and the sculpture group.
    K.add('box', 0, 224, zf - 4, 100, 36, 18, stone);
    K.add('cyl', 0, 222, zf + 6, 15, 2, 15, '#c9a84a', PI / 2, 0, 0);
    K.add('cyl', 0, 222, zf + 7, 12.5, 2, 12.5, '#f6edd2', PI / 2, 0, 0);
    K.add('box', 0, 225, zf + 8.4, 1.4, 8, 0.6, '#1e1e1e');
    K.add('box', 3, 222, zf + 8.4, 7, 1.4, 0.6, '#1e1e1e');
    const bronze = '#6f9a8c';
    K.add('box', 0, 258, zf, 8, 26, 7, bronze); K.add('sphere', 0, 274, zf, 4.4, 4.6, 4.4, bronze);
    for (const s of [-1, 1]) K.add('box', s * 7, 266, zf - 1, 12, 2, 6, bronze, 0, 0, s * 0.5);          // Mercury's wings
    for (const s of [-1, 1]) {
      K.add('box', s * 30, 248, zf, 14, 14, 10, bronze, 0, 0, s * 0.3);
      K.add('box', s * 34, 258, zf, 7, 16, 7, bronze, 0, 0, -s * 0.2); K.add('sphere', s * 36, 270, zf, 4, 4.2, 4, bronze);
    }
    K.add('box', 0, 244, zf + 9, 18, 6, 4, bronze);   // the eagle
  }

  // Avengers Tower: a glass shaft, a narrower crown with the big "A" on it, the landing pad, the arc reactor up top.
  // Returns the point the Tesseract beam leaves from.
  const TOWER = { x0: -110, x1: 110, z0: -660, z1: -480 };
  function avengersTower(K, glass, g) {
    const { x0, x1, z0, z1 } = TOWER, zc = (z0 + z1) / 2, fin = '#e6ecf2';
    glass.box(x0, x1, z0, z1, 0, 840, '#c8d8e8', 0.25, 0);
    for (const x of [x0 - 3, x1 + 3]) for (const z of [z1 + 3, z0 - 3]) K.add('box', x, 430, z, 8, 860, 8, fin);
    K.add('box', 0, 420, z1 + 3, 5, 840, 5, fin);
    for (let y = 120; y < 840; y += 120) K.add('box', 0, y, z1 + 1.5, x1 - x0 + 2, 3, 2, '#dfe6ee');
    // The crown: steps back, with a tall slanted blade on the west side.
    glass.box(x0 + 26, x1 - 6, z0 + 24, z1 - 34, 840, 1010, '#d2e2f0', 0.5, 0.25);
    K.add('box', 4, 846, zc, x1 - x0 + 10, 12, z1 - z0 + 8, fin);
    K.add('box', x0 + 22, 990, zc + 10, 12, 380, z1 - z0 - 40, '#dfe6ee', 0, 0, -0.08);
    K.add('box', x0 + 34, 1010, zc + 10, 3, 300, z1 - z0 - 50, '#9ac8e8');
    K.add('box', 10, 1016, zc - 20, x1 - x0 - 20, 12, z1 - z0 - 50, fin);
    // The landing pad cantilevered off the east face, ringed with lights.
    const px = x1 + 70, py = 800, pz = zc + 30;
    K.add('cyl', px, py, pz, 66, 5, 66, '#d8dde2');
    K.add('box', x1 + 18, py - 8, pz, 50, 12, 30, '#b8c0c8');
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; K.add('glowBall', px + Math.cos(a) * 62, py + 3, pz + Math.sin(a) * 62, 2.4, 2.4, 2.4, '#8fd8ff'); }
    K.add('glow', px, py + 2.7, pz, 50, 0.4, 3, '#f4f8ff'); K.add('glow', px, py + 2.7, pz, 3, 0.4, 50, '#f4f8ff');
    // The arc reactor on the roof and the spire.
    const top = v3(10, 1100, zc - 20);
    K.add('cyl', top.x, 1030, top.z, 40, 16, 40, '#dfe6ee');
    K.add('cone', top.x, 1036, top.z, 9, 150, 9, fin);
    // The "A": a ring with the letter breaking out of the top and its crossbar shooting out to the right as an arrow.
    // The legs stay inside the ring; only the apex breaks out of the top and the crossbar out of the right.
    const A = new THREE.Group(), white = basic('#eaf6ff', { fog: false }), haloM = additive('#5ab8ff', 0.22, { fog: false });
    A.add(new THREE.Mesh(new THREE.TorusGeometry(56, 5.5, 8, 40), white));
    const leg = (ax, ay, bx, by, w) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, Math.hypot(bx - ax, by - ay), 4), white); o.position.set((ax + bx) / 2, (ay + by) / 2, 2); o.rotation.z = -Math.atan2(bx - ax, by - ay); A.add(o); };
    leg(-30, -46, 6, 82, 12); leg(36, -44, 6, 82, 19);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(100, 11, 4), white); bar.position.set(32, -4, 2); A.add(bar);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(14, 24, 3), white); tip.rotation.z = -PI / 2; tip.position.set(92, -4, 2); A.add(tip);
    const halo = new THREE.Mesh(new THREE.CircleGeometry(80, 40), haloM); halo.position.z = -1; A.add(halo);
    A.position.set(10, 924, z1 - 32);
    g.add(A);
    return { top, mats: [white, haloM] };
  }

  // The Chrysler Building: a stone shaft, the stainless steel crown of stacked sunburst arches, and the needle.
  function chrysler(K, stone, x, z) {
    const w = 130, steel = '#d4dae2';
    stone.box(x - w / 2, x + w / 2, z - w / 2, z + w / 2, 0, 640, '#e2ded6', 0.125, 0.5);
    K.add('box', x, 560, z, w + 6, 6, w + 6, '#9aa0a8');
    for (let i = 0; i < 6; i++) {
      const s = 1 - i * 0.14, y = 650 + i * 34, r = w * 0.5 * s;
      K.add('box', x, y, z, w * s, 34, w * s, steel);
      for (const [dx, dz, ry] of [[0, r + 0.5, 0], [0, -r - 0.5, 0], [r + 0.5, 0, PI / 2], [-r - 0.5, 0, PI / 2]]) {
        K.add('cyl', x + dx, y + 8, z + dz, r * 0.9, 1, r * 0.9, '#aab2bc', PI / 2, ry, 0);
        for (let k = -2; k <= 2; k++) K.add('glow', x + dx + (ry ? 0 : k * r * 0.3), y + 2 + (2 - Math.abs(k)) * 5, z + dz + (ry ? k * r * 0.3 : 0), ry ? 1.2 : 5, 8, ry ? 5 : 1.2, '#fff0c0');
      }
    }
    K.add('cone', x, 850, z, 12, 230, 12, steel);
    for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) K.add('box', x + dx * (w / 2 + 6), 565, z + dz * (w / 2 + 6), 10, 6, 10, '#b8c0c8', 0, Math.atan2(dz, dx), 0);
  }
  function empireState(K, stone, x, z) {
    stone.box(x - 110, x + 110, z - 80, z + 80, 0, 160, '#d2cabb', 0, 0);
    stone.box(x - 80, x + 80, z - 60, z + 60, 160, 820, '#d8d0c2', 0.25, 0.5);
    stone.box(x - 55, x + 55, z - 45, z + 45, 820, 900, '#d8d0c2', 0.5, 0.5);
    stone.box(x - 32, x + 32, z - 28, z + 28, 900, 960, '#d8d0c2', 0.75, 0.5);
    K.add('cyl', x, 1010, z, 16, 100, 16, '#dcd4c6');
    K.add('cyl', x, 1110, z, 3, 120, 3, '#b8b8bc');
    K.add('glow', x, 1000, z, 34, 60, 34, '#9ab8ff');
  }

  // The dead Leviathan lying across the west end of the street, its head toward the fight, its tail in a building.
  function deadLeviathan(K) {
    const body = [[-890, 300], [-975, 266], [-1060, 218], [-1135, 158], [-1200, 88], [-1255, 12], [-1300, -66], [-1340, -150]];
    const plate = '#7a6c52', hide = '#4e5a5a';
    body.forEach(([x, z], i) => {
      const [nx, nz] = body[Math.min(i + 1, body.length - 1)], [px, pz] = body[Math.max(i - 1, 0)], yaw = Math.atan2(-(nz - pz), nx - px);
      const s = i === 0 ? 1.15 : 1 - i * 0.05, r = 62 * s;
      K.add('sphere', x, r * 0.7, z, r * 1.25, r, r * 0.95, hide, 0, yaw, 0);
      K.add('box', x, r * 1.55, z, r * 1.6, 10, r * 1.4, plate, 0.08 * (i % 2 ? 1 : -1), yaw, 0.1);
      for (const s2 of [-1, 1]) K.add('box', x - Math.sin(yaw) * s2 * r * 0.9, r * 0.9, z - Math.cos(yaw) * s2 * r * 0.9, r * 1.4, r * 0.8, 8, plate, 0, yaw, s2 * 0.3);
      K.add('cone', x, r * 1.6, z, 9 * s, 40 * s, 9 * s, '#3a4040', 0.2, 0, 0.2 * (i % 2 ? 1 : -1));
    });
    // The head: a broad armoured face, the jaw hanging open, rows of teeth.
    const hx = -862, hz = 300;
    K.add('box', hx + 10, 96, hz, 70, 26, 110, plate, 0, -0.33, 0.25);
    K.add('box', hx + 26, 28, hz - 8, 80, 16, 90, hide, 0, -0.33, -0.12);
    for (let i = 0; i < 9; i++) for (const y of [48, 70]) K.add('cone', hx + 40 - i * 2, y, hz - 44 + i * 10 + (y > 50 ? 4 : 0), 3, 14, 3, '#e8e0c8', y > 50 ? PI : 0, 0, 0);
    for (const s of [-1, 1]) K.add('glowBall', hx + 18, 84, hz + s * 36, 5, 5, 5, '#5a8a9a');
    for (let i = 0; i < 12; i++) K.add('rock', -900 - hash(i, 1) * 500, 6, -20 + hash(1, i) * 560, 10 + hash(i, 2) * 16, 8 + hash(2, i) * 8, 12, ['#6a6660', '#8a8580', '#4a4a50'][i % 3], i, i, 0);
  }

  // Police at the east end and along the near side: cars with light bars, sawhorses, an ambulance, a fire engine.
  function policeCar(K, x, z, yaw, lights) {
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, v) => [x + u * c + v * s, z - u * s + v * c];
    const B = (u, y, v, su, sy, sv, col, kind = 'box') => { const [px, pz] = P(u, v); K.add(kind, px, y, pz, su, sy, sv, col, 0, yaw, 0); };
    B(0, 9, 0, 72, 12, 32, '#f2f4f8'); B(0, 9, 0, 72.4, 3, 32.4, '#1f3a8a');
    B(-4, 19, 0, 36, 9, 27, '#34424f'); B(-4, 23.5, 0, 30, 1.6, 28, '#f2f4f8');
    for (const u of [23, -23]) for (const v of [15.5, -15.5]) { const [px, pz] = P(u, v); K.add('cyl', px, 5.5, pz, 5.5, 3.6, 5.5, '#1a1a1e', PI / 2, yaw, 0); }
    B(-4, 26, 0, 4, 2.4, 20, '#2a2a2e');
    lights.push([...P(-4, -6), 27.5, 'red'], [...P(-4, 6), 27.5, 'blue']);
  }
  function sawhorse(K, x, z, yaw) {
    K.add('box', x, 13, z, 40, 4, 2, '#2a4aa8', 0, yaw, 0);
    K.add('box', x, 13, z, 30, 1.4, 2.2, '#f4f4f4', 0, yaw, 0);
    for (const s of [-1, 1]) K.add('box', x + Math.cos(yaw) * s * 16, 7, z - Math.sin(yaw) * s * 16, 2, 14, 10, '#2a4aa8', 0, yaw, 0);
  }

  // ---------- moving scenery ----------
  // Lights that blink, flash or flicker: one instanced mesh, each light with its own pattern, recoloured every frame.
  function blinkers(g, tick, list) {
    if (!list.length) return;
    const m = inst(BALL(8, 6), basic('#ffffff'), list.length, g);
    const base = list.map(l => new THREE.Color(l[4] || { red: '#ff2a2a', blue: '#3a6aff', amber: '#ffb020', hand: '#ff7a1a', haz: '#ffaa30', flick: '#fff0c8' }[l[3]]));
    list.forEach(([x, z, y, kind, c, s = 2.6], i) => { put(m, i, x, y, z, s, s, s); m.setColorAt(i, base[i]); });
    tick.push(clock => {
      list.forEach(([, , , kind], i) => {
        const ph = i * 0.37;
        let k = 1;
        if (kind === 'red' || kind === 'blue') { const t = (clock * 2.2 + (kind === 'red' ? 0 : 0.5) + (i >> 1) * 0.13) % 1; k = (t < 0.18 || (t > 0.26 && t < 0.42)) ? 1 : 0.06; }
        else if (kind === 'amber' || kind === 'haz') k = (clock * (kind === 'amber' ? 1 : 1.5) + ph) % 1 < 0.5 ? 1 : 0.08;
        else if (kind === 'hand') k = (clock * 1.1 + ph) % 1 < 0.6 ? 1 : 0.1;
        else if (kind === 'flick') k = Math.sin(clock * 17 + ph * 9) * Math.sin(clock * 7.3 + ph * 3) > 0.35 ? 0.1 : 1;
        m.setColorAt(i, tmpC.copy(base[i]).multiplyScalar(k));
      });
      m.instanceColor.needsUpdate = true;
    });
  }

  // Neon blade signs and billboards on the shopfronts. The billboards share one canvas of Marvel ads; their vertex
  // colours are rewritten each frame so a few of them flicker like they took a hit.
  function billboards(g, tick, api, spots) {
    const tex = api.canvas(1024, 1024, (x, w, h) => {
      const P = (i, bg, draw) => { const X = (i % 2) * 512, Y = Math.floor(i / 2) * 256; x.save(); x.translate(X, Y); x.fillStyle = bg; x.fillRect(0, 0, 512, 256); draw(); x.restore(); };
      const text = (t, px, py, size, col, font = 'Impact, "Arial Black", sans-serif', maxW = 470) => { fitFont(x, t, size, maxW, font); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = col; x.fillText(t, px, py); };
      P(0, '#f4f2ea', () => { x.fillStyle = '#141414'; x.fillRect(0, 0, 512, 12); x.fillRect(0, 244, 512, 12); text('DAILY BUGLE', 256, 84, 82, '#141414', 'Georgia, "Times New Roman", serif'); x.fillStyle = '#c8202a'; x.fillRect(20, 140, 472, 74); text('SPIDER-MAN: THREAT OR MENACE?', 256, 178, 34, '#ffffff'); });
      P(1, '#16181e', () => { const gr = x.createLinearGradient(0, 0, 512, 0); gr.addColorStop(0, '#9a1a1a'); gr.addColorStop(1, '#d8a03a'); x.fillStyle = gr; x.fillRect(0, 196, 512, 16); text('STARK', 256, 92, 110, '#e8ecf0'); text('INDUSTRIES', 256, 166, 44, '#b8c0c8', 'Arial, sans-serif'); });
      P(2, '#1e6a3a', () => { text('OSCORP', 256, 110, 112, '#f4f8f4'); text('THE FUTURE IS GREEN', 256, 192, 30, '#bfe8c8', 'Arial, sans-serif'); });
      P(3, '#c8202a', () => { x.fillStyle = '#141414'; x.fillRect(0, 170, 512, 86); text('ROXXON', 256, 96, 116, '#ffffff'); text('ENERGY FOR TOMORROW', 256, 212, 30, '#ffffff', 'Arial, sans-serif'); });
      P(4, '#0c0c0e', () => { text('EMERGENCY ALERT', 256, 70, 52, '#ffb020'); text('SEEK SHELTER', 256, 140, 70, '#ffb020'); text('STAY AWAY FROM MIDTOWN', 256, 210, 30, '#ff6a2a'); });
      P(5, '#141414', () => { x.fillStyle = '#c8202a'; x.beginPath(); x.arc(110, 128, 76, 0, TAU); x.fill(); text('P', 110, 132, 100, '#141414'); text('PYM', 330, 100, 96, '#f4f4f4', undefined, 300); text('TECHNOLOGIES', 330, 170, 36, '#c8202a', 'Arial, sans-serif', 300); });
      P(6, '#1a2440', () => { text('HAMMER', 256, 100, 104, '#e8c260'); text('INDUSTRIES', 256, 176, 40, '#e8e0c8', 'Arial, sans-serif'); });
      P(7, '#e8e4dc', () => { x.fillStyle = '#f2c230'; x.fillRect(0, 0, 512, 60); text('DAMAGE CONTROL', 256, 30, 44, '#141414'); text('WE CLEAN UP', 256, 128, 64, '#141414'); text('AFTER THE HEROES', 256, 196, 42, '#3a3a3a'); });
    });
    tex.anisotropy = 4;
    const pos = [], uv = [], col = [], idx = [];
    spots.forEach(([x, y, z, w, h, panel, s], i) => {
      const u0 = (panel % 2) * 0.5, v1 = 1 - Math.floor(panel / 2) * 0.25, v0 = v1 - 0.25, hw = w / 2 * s, n = i * 4;
      pos.push(x - hw, y - h / 2, z, x + hw, y - h / 2, z, x + hw, y + h / 2, z, x - hw, y + h / 2, z);
      uv.push(u0, v0, u0 + 0.5, v0, u0 + 0.5, v1, u0, v1);
      for (let k = 0; k < 4; k++) col.push(1, 1, 1);
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const ca = new THREE.Float32BufferAttribute(col, 3); geo.setAttribute('color', ca); geo.setIndex(idx);
    g.add(new THREE.Mesh(geo, basic('#ffffff', { map: tex, vertexColors: true })));
    tick.push(clock => {
      spots.forEach(([, , , , , panel], i) => {
        let k = 0.92;
        if (panel === 4) k = Math.sin(clock * 3) > -0.2 ? (Math.sin(clock * 41) > -0.85 ? 1 : 0.2) : 0.05;
        else if (i % 3 === 1) k = Math.sin(clock * 13 + i) * Math.sin(clock * 5.1 + i * 2) > 0.55 ? 0.25 : 0.92;
        for (let q = 0; q < 4; q++) ca.setXYZ(i * 4 + q, k, k, k);
      });
      ca.needsUpdate = true;
    });
  }

  // The Daily Bugle's masthead painted on the sides of its truck.
  function truckLogos(g, api, env) {
    const tex = api.canvas(512, 128, (x, w, h) => {
      x.fillStyle = '#f4f4f2'; x.fillRect(0, 0, w, h);
      fitFont(x, 'DAILY BUGLE', 74, w - 40, 'Georgia, "Times New Roman", serif', 'bold'); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#141414'; x.fillText('DAILY BUGLE', w / 2, 58);
      x.fillStyle = '#c8202a'; x.fillRect(30, 104, w - 60, 10);
    });
    const mat = basic('#ffffff', { map: tex });
    for (const b of env.blocks) {
      if (b[5] !== 'mv_bigrig' || b[0] < 0) continue;
      const [x0, x1, z0, z1, h] = b, boxX = (x0 + x1) / 2 + 23, L = x1 - x0 - 50;
      for (const s of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(L, L / 4), mat);
        p.position.set(boxX, h * 0.55, s > 0 ? z1 + 0.4 : z0 - 0.4); p.rotation.y = s > 0 ? 0 : PI;
        g.add(p);
      }
    }
  }

  // The Chitauri portal: a hole in the sky full of stars, ringed by a swirling vortex, with the Tesseract's beam
  // shooting up into it from the roof of the Tower.
  function portal(g, tick, api, from) {
    const C = v3(0, 1700, -3900), R = 1100, grp = new THREE.Group();
    const space = api.canvas(512, 512, (x, w, h) => {
      const gr = x.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
      gr.addColorStop(0, '#0a0c1e'); gr.addColorStop(0.7, '#141a3a'); gr.addColorStop(1, '#3a5a9a');
      x.fillStyle = gr; x.fillRect(0, 0, w, h);
      const r = rng(31);
      for (let i = 0; i < 18; i++) { x.fillStyle = `rgba(${90 + r() * 80},${60 + r() * 60},${160 + r() * 90},0.16)`; x.beginPath(); x.arc(r() * w, r() * h, 30 + r() * 90, 0, TAU); x.fill(); }
      for (let i = 0; i < 420; i++) { x.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; x.fillRect(r() * w, r() * h, r() < 0.1 ? 2.4 : 1.2, r() < 0.1 ? 2.4 : 1.2); }
      // The Chitauri mothership, a dark shape in the void.
      x.fillStyle = 'rgba(6,6,14,0.85)'; x.beginPath(); x.ellipse(w * 0.6, h * 0.42, 70, 26, -0.3, 0, TAU); x.fill();
    });
    const swirl = api.canvas(512, 512, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      x.translate(w / 2, h / 2);
      const r = rng(37);
      for (let i = 0; i < 160; i++) {
        const a0 = r() * TAU, rad = 120 + r() * 130, len = 0.5 + r() * 1.4;
        x.strokeStyle = `rgba(${150 + r() * 105},${200 + r() * 55},255,${0.15 + r() * 0.45})`; x.lineWidth = 1 + r() * 4;
        x.beginPath();
        for (let k = 0; k <= 16; k++) { const a = a0 + len * k / 16, rr = rad - k * 4; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        x.stroke();
      }
    });
    const halo = api.canvas(256, 256, (x, w, h) => {
      const gr = x.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(140,200,255,0.9)'); gr.addColorStop(0.45, 'rgba(90,150,255,0.35)'); gr.addColorStop(1, 'rgba(60,90,200,0)');
      x.fillStyle = gr; x.fillRect(0, 0, w, h);
    });
    const hole = new THREE.Mesh(new THREE.CircleGeometry(R * 0.82, 48), basic('#ffffff', { map: space, fog: false, depthWrite: false, transparent: true }));
    const s1 = new THREE.Mesh(new THREE.PlaneGeometry(R * 2.4, R * 2.4), additive('#ffffff', 0.95, { map: swirl, fog: false, side: THREE.DoubleSide }));
    const s2 = new THREE.Mesh(new THREE.PlaneGeometry(R * 3.2, R * 3.2), additive('#9ac8ff', 0.5, { map: swirl, fog: false, side: THREE.DoubleSide }));
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(R * 3.6, R * 3.6), additive('#ffffff', 0.55, { map: halo, fog: false, side: THREE.DoubleSide }));
    s1.position.z = 2; s2.position.z = 4; glow.position.z = -2;
    grp.add(glow, hole, s1, s2);
    grp.position.copy(C);
    grp.lookAt(0, 500, 2000);
    g.add(grp);
    // The beam.
    const d = tmpV.copy(C).sub(from), len = d.length();
    const beamGeo = new THREE.CylinderGeometry(1, 1, len, 10, 1, true); beamGeo.translate(0, len / 2, 0);
    const core = new THREE.Mesh(beamGeo, additive('#eaf6ff', 0.95, { fog: false, side: THREE.DoubleSide }));
    const outer = new THREE.Mesh(beamGeo, additive('#5ab0ff', 0.35, { fog: false, side: THREE.DoubleSide }));
    for (const o of [core, outer]) { o.position.copy(from); o.quaternion.setFromUnitVectors(YA, d.clone().normalize()); g.add(o); }
    core.scale.set(7, 1, 7); outer.scale.set(26, 1, 26);
    const spark = new THREE.Mesh(BALL(12, 10), additive('#cfeaff', 0.9, { fog: false })); spark.position.copy(from); g.add(spark);
    tick.push(clock => {
      s1.rotation.z = clock * 0.22; s2.rotation.z = -clock * 0.09 + 1;
      const p = 1 + Math.sin(clock * 1.7) * 0.03; s1.scale.set(p, p, 1);
      glow.material.opacity = 0.45 + Math.sin(clock * 2.3) * 0.08;
      const f = 0.8 + Math.sin(clock * 23) * 0.12 + Math.sin(clock * 9) * 0.08;
      core.scale.set(8 * f, 1, 8 * f); outer.scale.set(30 + Math.sin(clock * 5) * 5, 1, 30 + Math.sin(clock * 5) * 5);
      spark.scale.setScalar(9 + Math.sin(clock * 17) * 3);
    });
    return C;
  }

  // Chitauri chariots: flying sleds streaming out of the portal, circling the Tower and strafing the street.
  function chariots(g, tick, C) {
    const paths = [
      { L: loop([[C.x, C.y - 60, C.z], [-900, 1300, -500], [-1900, 420, -260], [-600, 300, -330], [700, 340, -300], [1900, 460, -380], [1000, 1300, -700]], 400), n: 9, speed: 0.012 },
      { L: loop([[600, 700, -560], [0, 760, -110], [-600, 820, -560], [0, 880, -1060]], 300), n: 6, speed: 0.022 },
      { L: loop([[-2400, 260, -420], [-800, 230, -360], [400, 300, -460], [2200, 260, -380], [1200, 520, -900], [-1400, 480, -1000]], 400), n: 7, speed: 0.01 },
    ];
    const N = paths.reduce((s, p) => s + p.n, 0);
    const hull = inst(BOX(), lam('#3a3e4a'), N, g), rider = inst(BOX(), lam('#4a4a52'), N, g), fin = inst(BOX(), lam('#7a6a50'), N, g);
    const jet = inst(BALL(8, 6), additive('#7ad8ff', 0.95), N, g);
    const p = v3(0, 0, 0), q = v3(0, 0, 0), t = v3(0, 0, 0), up = v3(0, 0, 0), side = v3(0, 0, 0), M = new THREE.Matrix4(), rollQ = new THREE.Quaternion();
    tick.push(clock => {
      let i = 0;
      for (const path of paths) for (let k = 0; k < path.n; k++, i++) {
        const s = clock * path.speed + k / path.n;
        path.L.at(s, p); path.L.at(s + 0.002, q);
        t.copy(q).sub(p).normalize();
        side.crossVectors(t, YA).normalize(); up.crossVectors(side, t);
        M.makeBasis(t, up, side); tmpQ.setFromRotationMatrix(M);
        tmpQ.multiply(rollQ.setFromAxisAngle(XA, Math.sin(clock * 1.3 + i) * 0.25));
        hull.setMatrixAt(i, tmpM.compose(p, tmpQ, tmpS.set(40, 5, 12)));
        tmpV.set(-4, 9, 0).applyQuaternion(tmpQ).add(p); rider.setMatrixAt(i, tmpM.compose(tmpV, tmpQ, tmpS.set(6, 14, 7)));
        tmpV.set(-6, 1, 0).applyQuaternion(tmpQ).add(p); fin.setMatrixAt(i, tmpM.compose(tmpV, tmpQ, tmpS.set(18, 1.4, 34)));
        tmpV.set(-22, 0, 0).applyQuaternion(tmpQ).add(p); jet.setMatrixAt(i, tmpM.compose(tmpV, tmpQ, tmpS.set(5 + Math.sin(clock * 30 + i) * 1.5, 4, 4)));
      }
      for (const m of [hull, rider, fin, jet]) m.instanceMatrix.needsUpdate = true;
    });
  }

  // A live Leviathan swimming through the air between the skyscrapers.
  // It dives low behind Grand Central, in front of the Tower, then climbs away round the back of the skyline.
  const LEVI_PATH = [[-2600, 520, -900], [-1500, 420, -520], [-600, 350, -392], [0, 334, -384], [600, 350, -392], [1500, 420, -520], [2600, 520, -900], [1600, 680, -1500], [0, 640, -1450], [-1600, 680, -1500]];
  function leviathan(g, tick) {
    const L = loop(LEVI_PATH, 1600), n = 18, seg = 70;
    const hide = inst(BALL(14, 10), lam('#56625f'), n, g), plate = inst(BOX(), lam('#857656'), n, g), spike = inst(new THREE.ConeGeometry(1, 1, 6), lam('#3a4242'), n, g);
    const head = new THREE.Group(), pm = lam('#857656'), hm = lam('#4e5a58');
    const face = new THREE.Mesh(BOX(), pm); face.scale.set(70, 34, 96); face.position.set(26, 22, 0); face.rotation.z = -0.2; head.add(face);
    const jaw = new THREE.Mesh(BOX(), hm); jaw.scale.set(80, 18, 80); jaw.position.set(30, -30, 0); head.add(jaw);
    const teeth = new THREE.InstancedMesh(new THREE.ConeGeometry(2.5, 12, 4), lam('#e8e0c8'), 16);
    for (let i = 0; i < 16; i++) put(teeth, i, 62, i % 2 ? -14 : -4, -36 + (i >> 1) * 10, 1, 1, 1, i % 2 ? 0 : PI, 0, 0);
    head.add(teeth);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(BALL(8, 6), basic('#9adfff')); e.scale.setScalar(5); e.position.set(40, 30, s * 36); head.add(e); }
    g.add(head);
    const p = v3(0, 0, 0), q = v3(0, 0, 0), t = v3(0, 0, 0), M = new THREE.Matrix4(), side = v3(0, 0, 0), up = v3(0, 0, 0);
    const speed = 105 / L.len;
    tick.push(clock => {
      for (let i = 0; i < n; i++) {
        const s = clock * speed - i * seg / L.len, k = i === 0 ? 1.15 : Math.max(0.3, 1 - Math.max(0, i - 8) * 0.075), wob = Math.sin(clock * 1.2 - i * 0.5) * 18;
        L.at(s, p); L.at(s + 0.001, q); t.copy(q).sub(p).normalize();
        p.y += wob;
        putAlong(hide, i, p, t, 62 * k, 50 * k, 54 * k);
        side.crossVectors(t, YA).normalize(); up.crossVectors(side, t);
        M.makeBasis(t, up, side); tmpQ.setFromRotationMatrix(M);
        tmpV.copy(up).multiplyScalar(44 * k).add(p); plate.setMatrixAt(i, tmpM.compose(tmpV, tmpQ, tmpS.set(74 * k, 9, 76 * k)));
        tmpV.copy(up).multiplyScalar(62 * k).add(p); spike.setMatrixAt(i, tmpM.compose(tmpV, tmpQ, tmpS.set(8 * k, 34 * k, 8 * k)));
        if (i === 0) { head.position.copy(p).addScaledVector(t, 50); head.quaternion.copy(tmpQ); }
      }
      for (const m of [hide, plate, spike]) m.instanceMatrix.needsUpdate = true;
    });
  }
  // Whether a skyscraper footprint would sit in the Leviathan's way.
  const leviClear = (() => {
    let pts = null;
    return (x0, x1, z0, z1) => {
      if (!pts) pts = loop(LEVI_PATH, 400).P;
      return !pts.some(p => p.x > x0 - 130 && p.x < x1 + 130 && p.z > z0 - 130 && p.z < z1 + 130);
    };
  })();

  // A news helicopter circling the battle.
  function helicopter(g, tick) {
    const H = new THREE.Group(), white = lam('#f2f2f4'), blue = lam('#1f4a9a'), dark = lam('#2a2a2e');
    const M = (geo, mat, x, y, z, sx, sy, sz) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); H.add(o); return o; };
    M(BALL(), white, 0, 0, 0, 30, 14, 13); M(BALL(), lam('#2c3a48'), 16, 3, 0, 16, 10, 11); M(BOX(), blue, 0, -4, 0, 46, 3, 26.4);
    M(BOX(), white, -40, 4, 0, 46, 4, 4); M(BOX(), blue, -62, 12, 0, 10, 16, 1.4);
    for (const s of [-1, 1]) M(BOX(), dark, 2, -17, s * 10, 44, 1.6, 1.6);
    const rotor = new THREE.Group(); rotor.position.set(0, 16, 0); H.add(rotor);
    for (const r of [0, PI / 2]) { const b = new THREE.Mesh(BOX(), dark); b.scale.set(120, 0.8, 5); b.rotation.y = r; rotor.add(b); }
    const tail = new THREE.Mesh(BOX(), dark); tail.scale.set(1, 22, 3); tail.position.set(-64, 8, 3); H.add(tail);
    const beacon = new THREE.Mesh(BALL(6, 4), basic('#ff3a2a')); beacon.scale.setScalar(2.5); beacon.position.set(0, -14, 0); H.add(beacon);
    H.scale.setScalar(0.9);
    g.add(H);
    const L = loop([[-1800, 520, -300], [-600, 600, 120], [900, 560, 60], [2000, 620, -500], [800, 700, -1300], [-1200, 640, -1200]], 600);
    const p = v3(0, 0, 0), q = v3(0, 0, 0);
    tick.push(clock => {
      const s = clock * 0.006;
      L.at(s, p); L.at(s + 0.003, q);
      H.position.copy(p);
      H.rotation.set(0, Math.atan2(-(q.z - p.z), q.x - p.x), -0.14, 'YXZ');
      rotor.rotation.y = clock * 22; tail.rotation.z = clock * 30;
      beacon.visible = (clock * 1.4) % 1 < 0.2;
    });
  }

  // Papers fluttering down from smashed offices, glass glittering down a tower face, chunks of facade breaking off.
  function debris(g, tick) {
    const nP = 150, papers = inst(new THREE.PlaneGeometry(1, 1), lam('#f2efe6', { side: THREE.DoubleSide }), nP, g);
    const r = rng(55), P = Array.from({ length: nP }, () => ({ x: (r() - 0.5) * 3000, z: -380 + r() * r() * 900, top: 260 + r() * 340, v: 14 + r() * 18, ph: r() * 100, sp: 1 + r() * 2 }));
    const nG = 70, glass = inst(BOX(), basic('#d8f2ff'), nG, g);
    const G = Array.from({ length: nG }, (_, i) => ({ src: i % 2, x: (r() - 0.5) * 50, z: r() * 30, ph: r(), v: 0.6 + r() * 0.5 }));
    const SRC = [[-520, 390, -66], [470, 430, -66]];
    const nC = 4, chunks = inst(new THREE.DodecahedronGeometry(1, 0), lam('#9a948a'), nC, g, true), dust = inst(BALL(), lam('#b8aea0', { transparent: true, opacity: 0.4, depthWrite: false }), nC * 6, g);
    const CH = [[-560, 330, -70, 7], [640, 380, -70, 9], [-1500, 420, -70, 8], [1460, 360, -70, 11]];
    tick.push(clock => {
      P.forEach((o, i) => {
        const y = o.top - ((clock * o.v + o.ph * 10) % o.top);
        put(papers, i, o.x + Math.sin(clock * 0.7 + o.ph) * 40, y, o.z + Math.cos(clock * 0.5 + o.ph) * 20, 7, 9, 1, clock * o.sp + o.ph, clock * 0.8 + o.ph, Math.sin(clock * 2 + o.ph) * 0.8);
      });
      G.forEach((o, i) => {
        const t = (clock * o.v + o.ph) % 1, [sx, sy, sz] = SRC[o.src];
        put(glass, i, sx + o.x + t * 20, sy - t * t * sy, sz + o.z + t * 50, 1.4, 2.6, 0.3, clock * 6 + i, i, 0);
      });
      CH.forEach(([x, y0, z, per], i) => {
        const t = (clock + i * 2.3) % per, fall = Math.sqrt(2 * y0 / 900);
        if (t < fall) put(chunks, i, x, y0 - 450 * t * t, z + t * 10, 9, 7, 8, t * 4, i, t * 3);
        else put(chunks, i, x, -50, z, 0.01, 0.01, 0.01);
        const dt = t - fall;
        for (let k = 0; k < 6; k++) {
          const on = dt > 0 && dt < 2.4, sz = on ? 14 + dt * 26 : 0.01;
          put(dust, i * 6 + k, x + Math.cos(k) * dt * 22, on ? 8 + dt * 10 : -50, z + 12 + Math.sin(k) * dt * 14, sz, sz * 0.7, sz);
        }
      });
      papers.instanceMatrix.needsUpdate = true; glass.instanceMatrix.needsUpdate = true; chunks.instanceMatrix.needsUpdate = true; dust.instanceMatrix.needsUpdate = true;
    });
  }

  // Steam out of the stacks and the manholes; flames and a thin smoke out of the burning cars.
  function steamAndFire(g, tick, steamSrc, fireSrc) {
    const per = 9, steam = inst(BALL(), lam('#f2f0ec', { transparent: true, opacity: 0.2, depthWrite: false }), Math.max(1, steamSrc.length * per), g);
    const fper = 10, flames = inst(BALL(8, 6), additive('#ffffff', 0.9), Math.max(1, fireSrc.length * fper), g);
    for (let i = 0; i < fireSrc.length * fper; i++) flames.setColorAt(i, new THREE.Color(['#ffb347', '#ff7a2a', '#ffd166'][i % 3]));
    const sper = 8, smoke = inst(BALL(), lam('#3a3632', { transparent: true, opacity: 0.32, depthWrite: false }), Math.max(1, fireSrc.length * sper), g);
    tick.push(clock => {
      steamSrc.forEach(([x, y, z, big], i) => {
        for (let k = 0; k < per; k++) {
          const ph = (clock * 0.3 + k / per + i * 0.31) % 1, s = ((big ? 6 : 4) + ph * (big ? 22 : 15)) * (1 - ph * ph * 0.6);
          put(steam, i * per + k, x + Math.sin(k * 2.3 + clock * 0.6) * 5 + ph * 24, y + ph * (big ? 80 : 50), z - ph * 50, s, s * 0.8, s);
        }
      });
      fireSrc.forEach(([x, y, z, L, D], i) => {
        for (let k = 0; k < fper; k++) {
          const ph = (clock * 1.4 + k / fper + i * 0.37) % 1, s = (10 - ph * 7) * (0.8 + 0.4 * Math.sin(clock * 9 + k));
          put(flames, i * fper + k, x + Math.sin(k * 2.1) * L * 0.3, y + 2 + ph * 26, z + Math.cos(k * 1.7) * D * 0.25, s, s * 1.6, s);
        }
        for (let k = 0; k < sper; k++) {
          const ph = (clock * 0.16 + k / sper + i * 0.5) % 1, s = 10 + ph * 36;
          put(smoke, i * sper + k, x + ph * 50, y + 30 + ph * 240, z - 20 - ph * 260, s, s * 0.8, s);
        }
      });
      steam.instanceMatrix.needsUpdate = true; flames.instanceMatrix.needsUpdate = true; smoke.instanceMatrix.needsUpdate = true;
    });
  }

  // ---------- the street surface ----------
  // One tile of 42nd Street, 480 units long, repeated along x: sidewalks, kerbs, the red bus lane, lane lines.
  const ROAD = { z0: -66, z1: 690, tile: 480 };
  const rz = (z, h) => (z - ROAD.z0) / (ROAD.z1 - ROAD.z0) * h;
  function roadTile(api) {
    const t = api.canvas(512, 1024, (x, w, h) => {
      const r = rng(61), X = u => u / ROAD.tile * w, Z = z => rz(z, h);
      const slabs = (z0, z1) => {
        x.fillStyle = '#8f8b85'; x.fillRect(0, Z(z0), w, Z(z1) - Z(z0));
        for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '40,36,32'},${r() * 0.07})`; x.fillRect(r() * w, Z(z0) + r() * (Z(z1) - Z(z0)), 3 + r() * 8, 3 + r() * 8); }
        x.strokeStyle = 'rgba(50,46,42,0.45)'; x.lineWidth = 1;
        for (let u = 0; u <= ROAD.tile; u += 30) { x.beginPath(); x.moveTo(X(u), Z(z0)); x.lineTo(X(u), Z(z1)); x.stroke(); }
        for (let z = z0; z <= z1; z += 30) { x.beginPath(); x.moveTo(0, Z(z)); x.lineTo(w, Z(z)); x.stroke(); }
        for (let i = 0; i < 10; i++) { x.fillStyle = 'rgba(30,26,22,0.18)'; x.beginPath(); x.arc(r() * w, Z(z0) + r() * (Z(z1) - Z(z0)), 1.5 + r() * 2.5, 0, TAU); x.fill(); }   // old gum
      };
      slabs(-66, 46);
      slabs(514, 690);
      x.fillStyle = '#b8b2a8'; x.fillRect(0, Z(46), w, Z(52) - Z(46)); x.fillRect(0, Z(508), w, Z(514) - Z(508));
      x.fillStyle = '#38383d'; x.fillRect(0, Z(52), w, Z(508) - Z(52));
      for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.09})`; x.fillRect(r() * w, Z(52) + r() * (Z(508) - Z(52)), 2, 2); }
      for (let i = 0; i < 7; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '70,70,76' : '44,44,48'},0.6)`; x.fillRect(r() * w, Z(60 + r() * 400), 30 + r() * 80, 20 + r() * 50); }
      x.strokeStyle = 'rgba(16,16,18,0.7)'; x.lineWidth = 1.4;
      for (let i = 0; i < 14; i++) { let px = r() * w, py = Z(60 + r() * 440); x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += (r() - 0.5) * 40; py += (r() - 0.5) * 30; x.lineTo(px, py); } x.stroke(); }
      x.fillStyle = 'rgba(160,52,40,0.55)'; x.fillRect(0, Z(52), w, Z(160) - Z(52));
      x.font = `bold ${Math.round(Z(110) - Z(80))}px Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(240,240,232,0.8)';
      x.fillText('BUS', X(120), Z(88)); x.fillText('ONLY', X(120), Z(126));
      const line = (z, col, wd, dash) => { x.fillStyle = col; for (let u = 0; u < ROAD.tile; u += dash ? 120 : ROAD.tile) x.fillRect(X(u), Z(z - wd / 2), dash ? X(44) : w, Z(z + wd / 2) - Z(z - wd / 2)); };
      line(160, 'rgba(240,240,232,0.85)', 2.4, false);
      line(277, 'rgba(240,196,50,0.9)', 2.4, false); line(283, 'rgba(240,196,50,0.9)', 2.4, false);
      line(395, 'rgba(240,240,232,0.85)', 2.4, true);
      x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, Z(52), w, 2); x.fillRect(0, Z(507), w, 2);
    });
    t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4;
    return t;
  }
  // Painted once over the battlefield itself: the crosswalk, stop lines, the crater, scorch marks, cracks, glass and papers.
  function roadDetail(api, env) {
    const X0 = -830, X1 = 830;
    return api.canvas(2048, 1024, (x, w, h) => {
      const r = rng(71), X = v => (v - X0) / (X1 - X0) * w, Z = z => rz(z, h), S = v => v / (X1 - X0) * w;
      x.clearRect(0, 0, w, h);
      x.fillStyle = 'rgba(238,238,230,0.86)';
      for (let z = 56; z < 504; z += 26) x.fillRect(X(-44), Z(z), S(88), Z(z + 13) - Z(z));
      x.fillRect(X(56), Z(52), S(6), Z(280) - Z(52)); x.fillRect(X(-62), Z(280), S(6), Z(508) - Z(280));
      x.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.5})`; x.fillRect(X(-70 + r() * 140), Z(52 + r() * 456), 2 + r() * 6, 2 + r() * 5); }
      x.globalCompositeOperation = 'source-over';
      const scorch = (cx, cz, rad, a = 0.75) => {
        const gr = x.createRadialGradient(X(cx), Z(cz), 2, X(cx), Z(cz), S(rad));
        gr.addColorStop(0, `rgba(14,12,10,${a})`); gr.addColorStop(0.6, `rgba(24,20,18,${a * 0.5})`); gr.addColorStop(1, 'rgba(30,26,22,0)');
        x.fillStyle = gr; x.beginPath(); x.ellipse(X(cx), Z(cz), S(rad), Z(cz + rad) - Z(cz), 0, 0, TAU); x.fill();
      };
      const cracks = (cx, cz, n, len) => {
        x.strokeStyle = 'rgba(12,12,14,0.8)'; x.lineWidth = 1.6;
        for (let i = 0; i < n; i++) {
          let a = i / n * TAU + r() * 0.4, px = cx, pz = cz;
          x.beginPath(); x.moveTo(X(px), Z(pz));
          for (let k = 0; k < 5; k++) { a += (r() - 0.5) * 0.7; px += Math.cos(a) * len / 5; pz += Math.sin(a) * len / 5; x.lineTo(X(px), Z(pz)); }
          x.stroke();
        }
      };
      scorch(0, 280, 110, 0.85); cracks(0, 280, 14, 150);
      for (const b of env.blocks) {
        const cx = (b[0] + b[1]) / 2, cz = (b[2] + b[3]) / 2;
        if (b[5] === 'mv_wreck') scorch(cx, cz, 64);
        if (b[5] === 'mv_letter') { scorch(cx, cz, 70, 0.5); cracks(cx, cz, 10, 110); }
        if (b[5] === 'mv_cab' || b[5] === 'mv_car' || b[5] === 'mv_flipped') {
          for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(${200 + r() * 55},${230 + r() * 25},255,${0.5 + r() * 0.5})`; x.fillRect(X(cx + (r() - 0.5) * 110), Z(cz + (r() - 0.5) * 70), 1.5 + r() * 2, 1.5 + r() * 2); }
          if (r() < 0.6) {
            x.strokeStyle = 'rgba(10,10,10,0.5)'; x.lineWidth = 2.4; const dx = (r() < 0.5 ? 1 : -1) * (80 + r() * 90);
            for (const o of [-9, 9]) { x.beginPath(); x.moveTo(X(cx), Z(cz + o)); x.quadraticCurveTo(X(cx + dx * 0.5), Z(cz + o + (r() - 0.5) * 30), X(cx + dx), Z(cz + o + (r() - 0.5) * 40)); x.stroke(); }
          }
        }
      }
      for (const [cx, cz, rad] of [[-420, 300, 50], [360, 120, 44], [560, 470, 40], [-610, 160, 46], [180, 380, 30], [-250, 60, 34]]) scorch(cx, cz, rad, 0.55);
      for (let i = 0; i < 220; i++) {
        const cx = X0 + r() * (X1 - X0), cz = r() < 0.5 ? -60 + r() * 110 : 60 + r() * 600;
        x.fillStyle = `rgba(${200 + r() * 55},${230 + r() * 25},255,${0.4 + r() * 0.5})`; x.fillRect(X(cx), Z(cz), 1.4 + r() * 2.2, 1.4 + r() * 2.2);
      }
      for (let i = 0; i < 90; i++) {
        x.save(); x.translate(X(X0 + r() * (X1 - X0)), Z(-60 + r() * 700)); x.rotate(r() * TAU);
        x.fillStyle = r() < 0.8 ? 'rgba(240,236,224,0.9)' : 'rgba(210,190,150,0.9)'; x.fillRect(-4, -5, 8, 10); x.restore();
      }
      for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(${90 + r() * 60},${86 + r() * 50},${80 + r() * 40},0.9)`; x.beginPath(); x.arc(X(X0 + r() * (X1 - X0)), Z(40 + r() * 480), 1.5 + r() * 4, 0, TAU); x.fill(); }
      for (const [cx, cz] of MANHOLES) {
        x.fillStyle = 'rgba(28,28,30,0.95)'; x.beginPath(); x.ellipse(X(cx), Z(cz), S(10), Z(cz + 10) - Z(cz), 0, 0, TAU); x.fill();
        x.strokeStyle = 'rgba(90,90,96,0.9)'; x.lineWidth = 1.5; x.beginPath(); x.ellipse(X(cx), Z(cz), S(7), Z(cz + 7) - Z(cz), 0, 0, TAU); x.stroke();
      }
    });
  }
  const MANHOLES = [[-246, 172], [402, 388], [-600, 404], [560, 150], [120, 60], [-140, 470]];


  // Bryant Park across the street on the near side: a plaza with a balustrade, terraces of plane trees, the lawn
  // (scorched where a chariot came down). Everything stays low so it never hides the fight.
  function park(K, g, api, r) {
    const PX = 1000, Z0 = 690, Z1 = 4400;
    const tex = api.canvas(1024, 1024, (x, w, h) => {
      const X = v => (v + PX) / (2 * PX) * w, Z = z => (z - Z0) / (Z1 - Z0) * h;
      x.fillStyle = '#a49678'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,250,240' : '60,50,40'},${r() * 0.12})`; x.fillRect(r() * w, r() * h, 2, 2); }
      x.fillStyle = '#9a948a'; x.fillRect(0, 0, w, Z(770));
      x.strokeStyle = 'rgba(50,46,42,0.35)'; x.lineWidth = 1;
      for (let u = -PX; u <= PX; u += 40) { x.beginPath(); x.moveTo(X(u), 0); x.lineTo(X(u), Z(770)); x.stroke(); }
      x.fillStyle = '#5a8a3a'; x.fillRect(X(-700), Z(1010), X(700) - X(-700), Z(1880) - Z(1010));
      for (let u = -700; u < 700; u += 100) { x.fillStyle = 'rgba(120,170,80,0.25)'; x.fillRect(X(u), Z(1010), X(u + 50) - X(u), Z(1880) - Z(1010)); }
      for (const [cx, cz, rad] of [[300, 1400, 110], [-380, 1200, 70], [-120, 1700, 60], [520, 1780, 50]]) {
        const gr = x.createRadialGradient(X(cx), Z(cz), 2, X(cx), Z(cz), X(cx + rad) - X(cx));
        gr.addColorStop(0, 'rgba(30,22,14,0.95)'); gr.addColorStop(0.6, 'rgba(70,52,30,0.7)'); gr.addColorStop(1, 'rgba(90,70,40,0)');
        x.fillStyle = gr; x.beginPath(); x.arc(X(cx), Z(cz), X(cx + rad) - X(cx), 0, TAU); x.fill();
      }
      x.fillStyle = '#9a8e72'; x.fillRect(X(-40), Z(770), X(40) - X(-40), Z(1010) - Z(770));
    });
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(2 * PX, Z1 - Z0), lam('#ffffff', { map: tex }));
    lawn.rotation.x = -PI / 2; lawn.position.set(0, 0.7, (Z0 + Z1) / 2); lawn.receiveShadow = true;
    g.add(lawn);
    // The balustrade along the sidewalk, open at three entrances.
    for (const [a, b] of [[-880, -440], [-400, -46], [46, 400], [440, 880]]) {
      K.add('box', (a + b) / 2, 6, 702, b - a, 12, 6, '#b8b0a2');
      K.add('box', (a + b) / 2, 12.5, 702, b - a + 2, 2, 9, '#cec6b8');
      for (let x = a + 10; x < b; x += 20) K.add('box', x, 6, 702, 3, 10, 3, '#a8a092');
    }
    // Hedges round the lawn.
    for (const [cx, cz, sx, sz] of [[0, 1004, 1400, 8], [0, 1886, 1400, 8], [-704, 1445, 8, 880], [704, 1445, 8, 880]]) {
      if (sx > sz) { K.add('box', cx - 380, 4, cz, sx / 2 - 60, 8, sz, '#365a2a'); K.add('box', cx + 380, 4, cz, sx / 2 - 60, 8, sz, '#365a2a'); }
      else K.add('box', cx, 4, cz, sx, 8, sz, '#365a2a');
    }
    const FOL = ['#4f7a34', '#5a8a3a', '#46702e', '#6a8a3e', '#5e7a30'];
    const tree = (x, z, s, n = 3) => {
      K.add('cyl', x, 17 * s, z, 2.6 * s, 34 * s, 2.6 * s, '#5a4632');
      const c = FOL[Math.floor(r() * FOL.length)];
      K.add('sphere', x, 46 * s, z, 21 * s, 17 * s, 21 * s, c);
      if (n > 1) K.add('sphere', x + 9 * s, 54 * s, z + 4 * s, 14 * s, 12 * s, 14 * s, c);
      if (n > 2) K.add('sphere', x - 8 * s, 52 * s, z - 6 * s, 13 * s, 11 * s, 13 * s, c);
    };
    for (const z of [870, 945]) for (let x = -836; x <= 836; x += 66) if (Math.abs(x) > 60 && Math.abs(Math.abs(x) - 420) > 30) tree(x + (r() - 0.5) * 8, z + (r() - 0.5) * 8, 0.9 + r() * 0.2);
    for (const x of [-800, -862, 800, 862]) for (let z = 1030; z < 1880; z += 72) tree(x, z + (r() - 0.5) * 10, 0.9 + r() * 0.2, 2);
    for (let z = 1980; z < 4300; z += 150) for (let x = -900; x <= 900; x += 150) if (r() < 0.75) tree(x + (r() - 0.5) * 50, z + (r() - 0.5) * 50, 0.9 + r() * 0.3, 2);
    // Lamps, and the green bistro chairs, some of them knocked over.
    for (const [x, z] of [[-60, 790], [60, 790], [-440, 790], [440, 790], [-700, 990], [700, 990], [-700, 1900], [700, 1900]]) {
      K.add('cyl', x, 22, z, 1.4, 44, 1.4, '#22262a'); K.add('glowBall', x, 46, z, 3.6, 3.6, 3.6, '#fff0c8');
    }
    for (let i = 0; i < 16; i++) {
      const x = (r() - 0.5) * 1500, z = 905 + (r() - 0.5) * 40;
      if (Math.abs(x) < 60) continue;
      K.add('cyl', x, 6, z, 4, 1, 4, '#2f5a3a'); K.add('cyl', x, 3, z, 0.8, 6, 0.8, '#2f5a3a');
      for (let k = 0; k < 3; k++) { const a = k * 2.1 + r(), down = r() < 0.25; K.add('box', x + Math.cos(a) * 9, down ? 2 : 5, z + Math.sin(a) * 9, 4, down ? 3 : 10, 4, '#2f5a3a', down ? 1.4 : 0, a, 0); }
    }
    BLOCK_STYLES.mv_chariot(K, [266, 334, 1380, 1424, 14]);
    for (let i = 0; i < 8; i++) K.add('rock', -380 + (r() - 0.5) * 90, 4, 1200 + (r() - 0.5) * 70, 8 + r() * 8, 5 + r() * 4, 8, '#5a4a36', r() * 3, r() * 3, 0);
  }

  // The rest of Midtown south of the street, past the park: blocks of mid-rise buildings, never tall enough to
  // hide the battlefield from the camera.
  function nearCity(BK, stone, glass, r) {
    const put1 = (x0, x1, z0, z1, h) => {
      const style = h > 380 && r() < 0.5 ? 'glass' : h < 240 ? 'brick' : 'stone', tint = style === 'glass' ? GLASS : style === 'brick' ? BRICK : STONE;
      (style === 'glass' ? glass : stone).box(x0, x1, z0, z1, 0, h, tint[Math.floor(r() * tint.length)], Math.floor(r() * 8) / 8, Math.floor(r() * 8) / 8);
      BK.add('box', (x0 + x1) / 2, h + 3, (z0 + z1) / 2, x1 - x0 + 4, 6, z1 - z0 + 4, '#7a7068');
      if (h < 300 && r() < 0.4) waterTower(BK, (x0 + x1) / 2, h + 6, (z0 + z1) / 2, 1.1);
    };
    for (let z = 900; z < 4400; z += 280) for (const side of [-1, 1]) for (let ax = 1100; ax < 4300; ax += 260) {
      const w = 140 + Math.floor(r() * 80), d = 160 + Math.floor(r() * 70), x0 = side > 0 ? ax : -ax - w;
      put1(x0, x0 + w, z, z + d, Math.round(160 + r() * 260 + (z - 900) * 0.06));
    }
  }

  // ---------- Manhattan ----------
  DISTRICT_PROPS.mvmanhattan = (K, g, L, env, rnd, tick, api) => {
    // The street surface, and the detail painted over the battlefield.
    const tile = roadTile(api); tile.repeat.set(8600 / ROAD.tile, 1);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(8600, ROAD.z1 - ROAD.z0), lam('#ffffff', { map: tile }));
    road.rotation.x = -PI / 2; road.position.set(0, 0.8, (ROAD.z0 + ROAD.z1) / 2); road.receiveShadow = true;
    const detail = new THREE.Mesh(new THREE.PlaneGeometry(1660, ROAD.z1 - ROAD.z0), lam('#ffffff', { map: roadDetail(api, env), transparent: true, depthWrite: false }));
    detail.rotation.x = -PI / 2; detail.position.set(0, 1.1, (ROAD.z0 + ROAD.z1) / 2); detail.receiveShadow = true;
    g.add(road, detail);

    const stoneTex = [windowTexture(api, false, false), windowTexture(api, false, true)], glassTex = [windowTexture(api, true, false), windowTexture(api, true, true)];
    const stone = towerBuilder(), glass = towerBuilder(), BK = backKit(), stone2 = towerBuilder(), glass2 = towerBuilder(), BK2 = backKit();
    const lights = [], bills = [];

    // The north side of 42nd Street: a continuous wall of buildings with shops at street level. Lower near Grand
    // Central so it and the Tower show over the roofs; taller further out.
    const r1 = rng(9001);
    for (const side of [-1, 1]) {
      let x = 228;
      while (x < 4300) {
        const w = 96 + Math.floor(r1() * 130), near = x < 700;
        const h = x < 360 ? 150 + Math.floor(r1() * 50) : near ? 190 + Math.floor(r1() * 140) : 260 + Math.floor(r1() * 420);
        const d = 130 + Math.floor(r1() * 90), [x0, x1] = side > 0 ? [x, x + w] : [-x - w, -x], cx = (x0 + x1) / 2, zf = -66, z0 = zf - d;
        const style = h < 270 ? (r1() < 0.65 ? 'brick' : 'stone') : h > 420 && r1() < 0.55 ? 'glass' : 'stone';
        const tint = style === 'brick' ? BRICK : style === 'glass' ? GLASS : STONE, col = tint[Math.floor(r1() * tint.length)];
        K.add('box', cx, 25, (zf + z0) / 2, w, 50, d, '#3a3430');
        (style === 'glass' ? glass : stone).box(x0, x1, z0, zf, 50, h, col, Math.floor(r1() * 8) / 8, Math.floor(r1() * 8) / 8);
        K.add('box', cx, 52, zf + 1, w, 4, 3, '#6a625a');
        BK.add('box', cx, h + 3, (zf + z0) / 2, w + 4, 6, d + 4, style === 'glass' ? '#8a929a' : '#7a7068');
        storefront(K, x0, x1, zf, 1, r1);
        if (style === 'brick' && w > 110) fireEscape(BK, cx + (r1() - 0.5) * w * 0.3, zf, 1, 76, h - 20);
        if (h < 330 && r1() < 0.55) waterTower(BK, x0 + w * (0.25 + r1() * 0.5), h + 6, z0 + d * (0.3 + r1() * 0.4), 1 + r1() * 0.3);
        if (h > 300 && r1() < 0.5) BK.add('box', cx, h + 12, (zf + z0) / 2, w * 0.4, 18, d * 0.4, '#8a8a8e');
        if (x < 1500 && w > 140 && h > 250 && bills.length < 8 && r1() < 0.8) bills.push([cx, 150 + r1() * 50, zf + 2.5, Math.min(w - 20, 170), Math.min(w - 20, 170) / 2, bills.length, 1]);
        else if (r1() < 0.4 && x < 2400) {
          // A neon blade sign sticking out from the face, some of them failing.
          const nx = x0 + 8 + r1() * (w - 16), ny = 80 + r1() * 60, col2 = ['#ff3a6a', '#3ae0ff', '#ff9a2a', '#b05aff', '#5aff8a'][Math.floor(r1() * 5)];
          K.add('box', nx, ny, zf + 10, 3, 54, 16, '#1a1a1e');
          const kind = r1() < 0.35 ? 'flick' : 'steady';
          for (let k = 0; k < 5; k++) for (const s of [-1, 1]) lights.push([nx + s * 1.8, zf + 10, ny - 20 + k * 10, kind, col2, 3.4]);
        }
        x += w;
      }
    }
    // The south side of the street beyond the ends of the battlefield, facing north.
    const r3 = rng(4040);
    for (const side of [-1, 1]) {
      let x = 900;
      while (x < 4300) {
        const w = 100 + Math.floor(r3() * 120), h = 140 + Math.floor(r3() * 240), d = 150, [x0, x1] = side > 0 ? [x, x + w] : [-x - w, -x], zf = 690;
        const style = h < 260 ? 'brick' : 'stone', tint = style === 'brick' ? BRICK : STONE;
        K.add('box', (x0 + x1) / 2, 25, zf + d / 2, w, 50, d, '#3a3430');
        stone2.box(x0, x1, zf, zf + d, 50, h, tint[Math.floor(r3() * tint.length)], Math.floor(r3() * 8) / 8, Math.floor(r3() * 8) / 8);
        BK2.add('box', (x0 + x1) / 2, h + 3, zf + d / 2, w + 4, 6, d + 4, '#7a7068');
        storefront(K, x0, x1, zf, -1, r3);
        if (style === 'brick' && w > 110) fireEscape(BK2, (x0 + x1) / 2, zf, -1, 76, h - 20);
        x += w;
      }
    }
    // The skyline behind, kept clear of the Tower, the Chrysler Building and the Leviathan's route.
    const r2 = rng(777), CHRYS = [1150, -800], ESB = [-1700, 3600];
    for (let i = 0; i < 64; i++) {
      const x = (r2() - 0.5) * 8600, z = -330 - r2() * 2700;
      const w = 110 + r2() * 170, d = 110 + r2() * 150, h = 380 + r2() * 760 + (z < -1500 ? 300 : 0), style = r2() < 0.5 ? 'glass' : 'stone';
      const box = [x - w / 2, x + w / 2, z - d / 2, z + d / 2];
      if (box[1] > -330 && box[0] < 330 && box[3] > -1100 && box[2] < -280) continue;
      if (Math.abs(x - CHRYS[0]) < 260 && Math.abs(z - CHRYS[1]) < 260) continue;
      if (Math.abs(x - ESB[0]) < 360 && Math.abs(z - ESB[1]) < 360) continue;
      if (!leviClear(...box)) continue;
      setbackTower(BK, x, z, w, d, h, style, r2, glass, stone);
    }
    nearCity(BK2, stone2, glass2, rng(5150));
    grandCentral(BK);
    const tower = avengersTower(BK, glass, g);
    chrysler(BK, stone, CHRYS[0], CHRYS[1]);
    empireState(BK, stone, ESB[0], ESB[1]);
    deadLeviathan(K);
    park(K, g, api, rng(6262));

    // The police line at the east end and on the plaza in front of the park.
    for (const [x, z, yaw] of [[880, 120, 0.5], [900, 280, -0.3], [870, 450, 0.4], [-300, 732, 0.12], [262, 736, -0.18], [-700, 730, 0.4], [640, 734, -0.1]]) policeCar(K, x, z, yaw, lights);
    for (let z = 40; z < 540; z += 70) sawhorse(K, 838, z + (z % 3) * 4, PI / 2 + (z % 7) * 0.04);
    for (const x of [-560, -420, -120, 30, 160, 420, 580]) sawhorse(K, x, 664, (x % 5) * 0.05);
    // A fire engine and an ambulance behind the police line.
    K.add('box', 1080, 18, 380, 160, 30, 40, '#b81e22'); K.add('box', 1150, 24, 380, 34, 30, 40, '#c8262a');
    K.add('box', 1060, 38, 380, 150, 4, 10, '#c8ccd0'); K.add('box', 1150, 26, 380, 2, 14, 36, '#2c3a48');
    for (const x of [1030, 1100, 1140]) for (const z of [360, 400]) K.add('cyl', x, 7, z, 7, 4, 7, '#1a1a1e', PI / 2, 0, 0);
    lights.push([1150, 380, 42, 'red'], [1150, 370, 42, 'red'], [1150, 390, 42, 'blue']);
    K.add('box', 1000, 22, 170, 90, 40, 40, '#f2f2f2'); K.add('box', 1000, 22, 170, 90.4, 6, 40.4, '#ff7a1a');
    for (const x of [975, 1025]) for (const z of [152, 188]) K.add('cyl', x, 6, z, 6, 3.6, 6, '#1a1a1e', PI / 2, 0, 0);
    lights.push([1000, 160, 44, 'red'], [1000, 180, 44, 'red']);
    // Abandoned traffic out past the ends of the battlefield.
    const r4 = rng(808);
    for (let i = 0; i < 26; i++) {
      const sx = r4() < 0.5 ? -1 : 1, x = sx * (1250 + r4() * 2600), z = 90 + Math.floor(r4() * 4) * 115 + (r4() - 0.5) * 30;
      if (sx < 0 && x > -1450) continue;
      const cab = r4() < 0.4, x0 = Math.round(x - 38), z0 = Math.round(z - 16);
      car(K, [x0, x0 + 76, z0, z0 + 32, 24], cab ? '#f6c21c' : CAR_PAINT[Math.floor(r4() * CAR_PAINT.length)]);
    }

    // Dynamic bits of the blocks: hazard lights, the flashing signals, steam stacks, burning wrecks.
    const steam = MANHOLES.slice(0, 2).map(([x, z]) => [x, 2, z, false]), fire = [];
    for (const b of env.blocks) {
      const [x0, x1, z0, z1, h, kind] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      if (kind === 'mv_stack') steam.push([cx, h, cz, true]);
      if (kind === 'mv_wreck') fire.push([cx, h * 0.7, cz, x1 - x0, z1 - z0]);
      if ((kind === 'mv_cab' || kind === 'mv_car') && hash(x0, z1) < 0.55) {
        const f = frame(b), top = h * 0.58;
        for (const u of [f.L * 0.5 + 0.9, -f.L * 0.5 - 0.9]) for (const v of [f.D * 0.42, -f.D * 0.42]) { const [x, z] = f.at(u, v); lights.push([x, z, top - 3, 'haz', null, 1.8]); }
      }
      if (kind === 'mv_signal') {
        const s = cz < FIELD_Z / 2 ? 1 : -1, off = cx < 0 ? 3.6 : -3.6;
        for (const k of [0.45, 0.9]) lights.push([cx + off, cz + s * 132 * k, h - 22, 'amber', null, 2.4]);
        lights.push([cx + (cx < 0 ? 7.4 : -7.4), cz, 48, 'hand', null, 2.4]);
      }
      if (kind === 'mv_lamp' && hash(x0, z0) < 0.5) { const s = cz < FIELD_Z / 2 ? 1 : -1; lights.push([cx, cz + s * 52, h - 8, 'flick', '#fff0c8', 3.4]); }
    }
    steamAndFire(g, tick, steam, fire);
    blinkers(g, tick, lights);
    billboards(g, tick, api, bills.concat([[-1260, 300, -64, 220, 110, 6, 1], [1240, 340, -64, 220, 110, 7, 1]]));
    truckLogos(g, api, env);

    const stoneM = stone.mesh(stoneTex[0], stoneTex[1]), glassM = glass.mesh(glassTex[0], glassTex[1]);
    g.add(stoneM, glassM);
    BK.flush(g);
    fadeBehind(tick, [stoneM.material, glassM.material, ...BK.mats, ...tower.mats]);
    // The south side of the street and the blocks either side of the park fade out whenever the camera is over them.
    const stoneN = stone2.mesh(stoneTex[0], stoneTex[1]), glassN = glass2.mesh(glassTex[0], glassTex[1]);
    g.add(stoneN, glassN);
    BK2.flush(g);
    fadeBehind(tick, [stoneN.material, glassN.material, ...BK2.mats], cam => cam.position.z > 650 && Math.abs(cam.position.x) > 950, 0);
    const C = portal(g, tick, api, tower.top);
    chariots(g, tick, C);
    leviathan(g, tick);
    helicopter(g, tick);
    debris(g, tick);
  };


  // ---------- Wakanda ----------
  const GRANITE = ['#9a8a78', '#8a7a6a', '#b0a090', '#a49482'];
  // An earth rampart with sandbags along the top, Wakandan shields propped against the front and spears behind.
  BLOCK_STYLES.mv_berm = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, s = cx < 0 ? 1 : -1, front = cx < 0 ? x1 : x0;
    K.add('box', cx, (h - 2) / 2, cz, w, h - 2, d, '#8a6a44');
    for (const k of [-1, 1]) K.add('box', cx + k * w * 0.5, h * 0.32, cz, 12, h * 0.66, d + 4, '#7a5c3a', 0, 0, k * 0.55);
    for (let z = z0 + 6; z < z1 - 3; z += 11) for (const dx of [-5, 5]) K.add('box', cx + dx, h + 0.5, z + (dx > 0 ? 5 : 0), 9, 4, 10, hash(z, dx) < 0.5 ? '#c8b48a' : '#b8a47a');
    for (let z = z0 + 18; z < z1 - 10; z += 32) {
      K.add('cyl', front + s * 5, h * 0.55, z, 8, 1.6, 8, '#3a2a4a', 0, 0, PI / 2 - s * 0.35);
      K.add('cyl', front + s * 5.6, h * 0.58, z, 3, 1.8, 3, '#c8ccd4', 0, 0, PI / 2 - s * 0.35);
    }
    for (let z = z0 + 12; z < z1; z += 24) K.add('cyl', cx - s * 4, h + 14, z, 0.7, 30, 0.7, '#5a4a3a', 0, 0, -s * 0.3);
  };
  // A kopje: a heap of rounded granite boulders, one balanced on top.
  BLOCK_STYLES.mv_kopje = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    K.add('rock', cx, h * 0.5, cz, w * 0.42, h * 0.5, d * 0.42, GRANITE[0], 0.2, hash(x0, z0) * 3, 0.1);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + hash(i, x0), rr = 0.34 + hash(x0, i) * 0.1, k = 0.24 + hash(i, z0) * 0.12;
      K.add('rock', cx + Math.cos(a) * w * rr, h * k * 0.8, cz + Math.sin(a) * d * rr, w * k, h * k, d * k, GRANITE[i % 4], a, a * 2, 0);
    }
    K.add('sphere', cx + w * 0.08, h * 0.95, cz - d * 0.05, w * 0.22, h * 0.15, d * 0.2, GRANITE[2]);
  };
  // An acacia: a forked trunk under a flat umbrella of leaves.
  BLOCK_STYLES.mv_acacia = (K, b) => {
    const cx = (b[0] + b[1]) / 2, cz = (b[2] + b[3]) / 2, h = b[4], v = hash(cx, cz);
    K.add('cyl', cx, h * 0.35, cz, 4, h * 0.7, 4, '#5a4632');
    for (const k of [-1, 1]) K.add('cyl', cx + k * 9, h * 0.8, cz + k * 3, 2.4, h * 0.42, 2.4, '#5a4632', k * 0.2, 0, -k * 0.6);
    K.add('sphere', cx, h + 6, cz, 50, 9, 42, '#5f7a2c', 0, v * 3, 0);
    K.add('sphere', cx + 24, h + 10, cz + 10, 30, 7, 26, '#6a8a34', 0, v * 2, 0);
    K.add('sphere', cx - 26, h + 8, cz - 8, 28, 7, 24, '#56722a', 0, v, 0);
  };
  BLOCK_STYLES.mv_mound = (K, b) => {
    const cx = (b[0] + b[1]) / 2, cz = (b[2] + b[3]) / 2, h = b[4], r = (b[1] - b[0]) / 2;
    K.add('cone', cx, 0, cz, r * 1.1, h, r * 1.1, '#a0603a');
    K.add('cone', cx + r * 0.5, 0, cz - r * 0.3, r * 0.6, h * 0.75, r * 0.6, '#b0704a');
    K.add('cone', cx - r * 0.4, 0, cz + r * 0.4, r * 0.5, h * 0.55, r * 0.5, '#94583a');
  };
  // A Wakandan dragon flyer brought down nose first, one wing dug into the ground.
  BLOCK_STYLES.mv_flyer = (K, b) => {
    const f = frame(b, b[0] < 0 ? 1 : -1), { L, D, h } = f;
    f.box(K, 0, h * 0.45, 0, L * 0.7, h * 0.7, D * 0.45, '#2a2434', 'box', 0.12);
    f.box(K, L * 0.38, h * 0.3, 0, L * 0.22, h * 0.45, D * 0.3, '#3a3048', 'box', 0.3);
    f.box(K, L * 0.18, h * 0.66, 0, L * 0.2, h * 0.3, D * 0.3, '#7a9ac8');
    f.box(K, -L * 0.1, h * 0.55, D * 0.38, L * 0.5, 2, D * 0.36, '#3a3048', 'box', 0.08);
    f.box(K, -L * 0.15, h * 0.25, -D * 0.4, L * 0.4, 2, D * 0.3, '#3a3048', 'box', -0.3);
    f.box(K, -L * 0.42, h * 0.75, 0, 7, h * 0.7, 2.4, '#c0c4cc');
    f.box(K, -L * 0.36, h * 0.45, 0, 2, 6, D * 0.3, '#7ad8ff', 'glow');
    for (let i = 0; i < 6; i++) { const [x, z] = f.at((hash(i, b[0]) - 0.5) * L * 1.3, (hash(b[2], i) - 0.5) * D * 1.6); K.add('rock', x, 2, z, 5 + hash(i, i) * 5, 3, 5, '#7a5c3a', i, i, 0); }
  };
  // An Outrider dropship crashed on its side, half buried, one end burst open.
  BLOCK_STYLES.mv_pod = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, len = z1 - z0, R = 35, cy = h - R;
    K.add('cyl', cx, cy, (z0 + z1) / 2, R, len, R, '#3c3c44', PI / 2, 0, 0);
    for (let i = 0; i < 6; i++) K.add('cyl', cx, cy, z0 + 14 + i * (len - 28) / 5, R + 2, 6, R + 2, '#26262c', PI / 2, 0, 0);
    K.add('cone', cx, cy, z0, R, 34, R, '#2e2e34', -PI / 2, 0, 0);
    K.add('cyl', cx, cy, z1 + 1, R * 0.82, 3, R * 0.82, '#ff8a2a', PI / 2, 0, 0);
    for (let i = 0; i < 4; i++) K.add('box', cx + (i - 1.5) * 14, cy + 20, z1 + 4, 4, 22, 6, '#26262c', 0.5, 0, (i - 1.5) * 0.4);
    for (let i = 0; i < 18; i++) {
      const t = i / 18, side = i % 2 ? 1 : -1, z = z0 - 20 + t * (len + 40);
      K.add('rock', cx + side * (R + 4 + hash(i, 3) * 10), 4 + hash(3, i) * 5, z, 10 + hash(i, 7) * 8, 7 + hash(7, i) * 6, 10, ['#7a5c3a', '#8a6a44', '#6a4e32'][i % 3], i, i, 0);
    }
  };

  // The force field round Birnin Zana: a vast dome of shimmering hexagons rising behind the battlefield.
  function barrier(g, tick, api) {
    const hex = api.canvas(256, 256, (x, w, h) => {
      x.fillStyle = '#000000'; x.fillRect(0, 0, w, h);
      const sx = 64 / Math.sqrt(3), sy = 128 / 3, r = rng(81);
      for (let j = -1; j < 6; j++) for (let i = -1; i < 6; i++) {
        const cx = i * 64 + (j % 2 ? 32 : 0), cy = j * 64;
        x.beginPath();
        for (let k = 0; k < 6; k++) { const a = PI / 2 + k * PI / 3; x.lineTo(cx + Math.cos(a) * sx, cy + Math.sin(a) * sy); }
        x.closePath();
        x.fillStyle = `rgba(110,150,255,${r() * 0.12})`; x.fill();
        x.strokeStyle = 'rgba(170,205,255,0.8)'; x.lineWidth = 1.8; x.stroke();
      }
    });
    hex.wrapS = hex.wrapT = THREE.RepeatWrapping; hex.repeat.set(70, 26);
    const RB = 4000, mat = additive('#6a86f0', 0.32, { map: hex, side: THREE.DoubleSide, fog: false });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(RB, 72, 30, 0, PI, 0, PI / 2), mat);
    dome.position.set(0, 0, -330 - RB);
    const base = new THREE.Mesh(new THREE.SphereGeometry(RB + 2, 72, 1, 0, PI, PI / 2 - 0.009, 0.009), additive('#a8c4ff', 0.4, { side: THREE.DoubleSide, fog: false }));
    base.position.copy(dome.position);
    g.add(dome, base);
    tick.push(clock => {
      hex.offset.set(clock * 0.004, clock * 0.012);
      mat.opacity = 0.28 + Math.sin(clock * 1.3) * 0.05 + Math.sin(clock * 7.7) * 0.02;
      base.material.opacity = 0.32 + Math.sin(clock * 2.1) * 0.08;
    });
  }
  // Where the dome's ground line is at x (the barrier curves away behind the city).
  const barrierZ = x => -330 - 4000 + Math.sqrt(Math.max(0, 4000 * 4000 - x * x));

  // Birnin Zana: round sandstone towers with bands of windows, thatch-coned or domed tops, gardens on the ledges.
  function goldenCity(BK, stone, r) {
    const tower = (x, z, rad, h) => {
      const body = ['#c9a878', '#b88a5a', '#d8c098', '#a87850', '#c4b090'][Math.floor(r() * 5)];
      BK.add('cyl', x, h / 2, z, rad, h, rad, body);
      for (let y = 34; y < h - 24; y += 30) BK.add('glowCyl', x, y, z, rad + 0.6, 7, rad + 0.6, r() < 0.5 ? '#ffd98a' : '#9fd0ff');
      for (let y = 60; y < h - 40; y += 90) BK.add('cyl', x, y, z, rad + 6, 4, rad + 6, '#8a6a44');
      if (r() < 0.55) { BK.add('cone', x, h, z, rad * 1.2, rad * 1.5, rad * 1.2, '#7a5a32'); BK.add('cyl', x, h + rad * 1.5 + 10, z, 1.4, 22, 1.4, '#c8a84a'); }
      else { BK.add('sphere', x, h, z, rad, rad * 0.75, rad, '#d8b878'); BK.add('glowBall', x, h + rad * 0.75, z, 4, 4, 4, '#9fd0ff'); }
      for (let k = 0; k < 3; k++) { const a = r() * TAU, y = 50 + r() * (h - 80); BK.add('sphere', x + Math.cos(a) * rad, y, z + Math.sin(a) * rad, 12, 8, 12, '#4f7a34'); }
    };
    for (let i = 0; i < 70; i++) {
      const x = (r() - 0.5) * 5200, z = -900 - r() * 2600;
      if (z > barrierZ(x) - 250) continue;
      if (Math.abs(x) < 240 && z > -1800) continue;
      const rad = 34 + r() * 46, h = 200 + r() * 520 + (Math.abs(x) < 1200 ? 200 : 0);
      if (r() < 0.3) stone.box(x - rad, x + rad, z - rad, z + rad, 0, h * 0.8, ['#d8c098', '#c9a878', '#b8a07a'][Math.floor(r() * 3)], Math.floor(r() * 8) / 8, 0);
      else tower(x, z, rad, h);
    }
    // The Royal Palace: a stepped round tower, tallest of all, with a ring of light at the top.
    const px = 0, pz = -1400;
    BK.add('cyl', px, 60, pz, 200, 120, 200, '#c9a878');
    for (let k = 0; k < 6; k++) BK.add('cyl', px, 120 + k * 150 + 75, pz, 110 - k * 13, 150, 110 - k * 13, k % 2 ? '#d8c098' : '#c4a070');
    for (let k = 0; k < 6; k++) BK.add('glowCyl', px, 150 + k * 150, pz, 112 - k * 13, 8, 112 - k * 13, '#ffd98a');
    BK.add('cyl', px, 1030, pz, 70, 14, 70, '#8a6a44');
    BK.add('glowCyl', px, 1040, pz, 60, 6, 60, '#9fd0ff');
    BK.add('cone', px, 1040, pz, 40, 160, 40, '#7a5a32');
    // The mountains round the valley, and the Great Mound.
    for (let i = 0; i < 26; i++) {
      const a = PI * (0.08 + 0.84 * i / 25), d = 4200 + r() * 1400, x = Math.cos(a) * d * 1.3, z = -330 - Math.sin(a) * d * 0.9, h = 700 + r() * 1100;
      BK.add('cone', x, -40, z, 700 + r() * 600, h, 600 + r() * 500, ['#3e5034', '#4a5a3c', '#36462e', '#566248'][i % 4]);
    }
    BK.add('rock', -900, 300, -4600, 1100, 700, 900, '#4e6a4e', 0.1, 0.4, 0);
    BK.add('glowBall', -900, 1000, -4600, 30, 30, 30, '#9fd0ff');
  }

  // Warrior Falls: a gorge in the cliffs with a waterfall pouring into mist.
  function warriorFalls(g, tick, BK, api) {
    const fx = 1900, fz = -1500, wf = 220, hf = 520;
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) BK.add('rock', fx + s * (wf / 2 + 90 + k * 50), hf * (0.5 - k * 0.06), fz + k * 30, 120, hf * (0.56 - k * 0.07), 110, ['#6a6050', '#5a5246', '#7a6e5c'][k % 3], 0.1 * k, k, 0);
    BK.add('box', fx, hf + 10, fz - 60, wf + 360, 40, 160, '#5a7a44');
    const tex = api.canvas(128, 256, (x, w, h) => {
      const r = rng(91);
      x.fillStyle = '#9ac8e8'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.6})`; x.fillRect(r() * w, r() * h, 1 + r() * 3, 20 + r() * 60); }
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 2);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(wf, hf), basic('#ffffff', { map: tex }));
    water.position.set(fx, hf / 2, fz + 20);
    g.add(water);
    const n = 14, mist = inst(BALL(), lam('#ffffff', { transparent: true, opacity: 0.35, depthWrite: false }), n, g);
    tick.push(clock => {
      tex.offset.y = clock * 0.9;
      for (let i = 0; i < n; i++) { const ph = (clock * 0.25 + i / n) % 1, s = 40 + ph * 90; put(mist, i, fx + Math.sin(i * 2.3) * wf * 0.5, 20 + ph * 140, fz + 60 + Math.cos(i) * 30, s, s * 0.7, s); }
      mist.instanceMatrix.needsUpdate = true;
    });
  }

  // Grass tufts everywhere (low enough to wade through), and patches of colour on the ground.
  function savannaGround(g, api, r) {
    const tile = api.canvas(256, 256, (x, w, h) => {
      x.fillStyle = '#9a9258'; x.fillRect(0, 0, w, h);
      // Every blob is drawn wrapped round the edges too, so the tile repeats without seams.
      for (let i = 0; i < 90; i++) {
        x.fillStyle = ['rgba(120,130,70,0.35)', 'rgba(176,160,100,0.3)', 'rgba(100,110,60,0.3)', 'rgba(150,116,80,0.25)'][i % 4];
        const px = r() * w, py = r() * h, rx = 8 + r() * 26, ry = 6 + r() * 18, a = r() * 3;
        for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { x.beginPath(); x.ellipse(px + dx, py + dy, rx, ry, a, 0, TAU); x.fill(); }
      }
      for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '80,70,30' : '220,200,140'},${r() * 0.2})`; x.fillRect(r() * (w - 2), r() * (h - 3), 1.5, 3); }
    });
    tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(40, 40);
    // Laid over the battlefield's own plane too, so there is no seam; the field's marks go on a decal above it.
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000), lam('#ffffff', { map: tile }));
    plane.rotation.x = -PI / 2; plane.position.set(0, 0.5, 0); plane.receiveShadow = true;
    const marks = api.canvas(1024, 512, (x, w, h) => {
      const X = v => (v + 830) / 1660 * w, Z = z => (z + 90) / 740 * h;
      x.clearRect(0, 0, w, h);
      // A worn track the armies have charged along, and the scorched ground round the wrecks.
      for (let i = 0; i < 260; i++) { const u = r() * 1660 - 830, v = 280 + (r() - 0.5) * 120 * (1 - Math.abs(u) / 1200); x.fillStyle = `rgba(${150 + r() * 30},${120 + r() * 20},${80 + r() * 20},${0.12 + r() * 0.15})`; x.beginPath(); x.ellipse(X(u), Z(v), 6 + r() * 16, 3 + r() * 8, 0, 0, TAU); x.fill(); }
      for (const [cx, cz, rad, a] of [[0, 280, 120, 0.85], [-365, 488, 60, 0.7], [365, 72, 60, 0.7], [-150, 120, 40, 0.4], [210, 330, 46, 0.45], [-560, 390, 36, 0.35], [600, 170, 40, 0.4]]) {
        const gr = x.createRadialGradient(X(cx), Z(cz), 2, X(cx), Z(cz), X(cx + rad) - X(cx));
        gr.addColorStop(0, `rgba(36,28,18,${a})`); gr.addColorStop(0.6, `rgba(60,46,28,${a * 0.5})`); gr.addColorStop(1, 'rgba(70,56,36,0)');
        x.fillStyle = gr; x.beginPath(); x.ellipse(X(cx), Z(cz), X(cx + rad) - X(cx), Z(cz + rad) - Z(cz), 0, 0, TAU); x.fill();
      }
      x.strokeStyle = 'rgba(40,30,20,0.6)'; x.lineWidth = 1.5;
      for (let i = 0; i < 12; i++) { let a = i / 12 * TAU, px = 0, pz = 280; x.beginPath(); x.moveTo(X(px), Z(pz)); for (let k = 0; k < 5; k++) { a += (r() - 0.5) * 0.6; px += Math.cos(a) * 30; pz += Math.sin(a) * 30; x.lineTo(X(px), Z(pz)); } x.stroke(); }
    });
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(1660, 740), lam('#ffffff', { map: marks, transparent: true, depthWrite: false }));
    decal.rotation.x = -PI / 2; decal.position.set(0, 0.7, FIELD_Z / 2); decal.receiveShadow = true;
    g.add(plane, decal);
    const n = 2600, tufts = inst(new THREE.ConeGeometry(1, 1, 4), lam('#ffffff'), n, g);
    const cols = ['#9a9a48', '#8a8a3c', '#b4a856', '#7a8a3a', '#a49a4a'].map(c => new THREE.Color(c));
    for (let i = 0; i < n; i++) {
      const x = (r() - 0.5) * 5200, z = -320 + r() * 3000, s = 3 + r() * 4;
      if (z < barrierZ(x) + 10) { put(tufts, i, 0, -50, 0, 0.01, 0.01, 0.01); continue; }
      const k = groundH(x, z) > 0 ? 0.01 : 1;
      put(tufts, i, x, s * 0.5 * k, z, s * 0.7 * k, s * 1.6 * k, s * 0.7 * k, 0, r() * 3, (r() - 0.5) * 0.4);
      tufts.setColorAt(i, cols[i % cols.length]);
    }
  }

  // The forests at both ends, where the Outriders came from; acacias and boulders across the near side.
  function bush(K, r) {
    const FOL = ['#3e5a26', '#4a6a2c', '#36521f', '#55722f'];
    for (const side of [-1, 1]) for (let x = 880; x < 3000; x += 92) for (let z = -300; z < 1300; z += 92) {
      const px = side * (x + r() * 60), pz = z + r() * 60;
      if (pz < barrierZ(px) + 40 || (side > 0 && pz < 150)) continue;   // an open strip in the east for the Outriders
      const h = 70 + r() * 70 + Math.min(60, (x - 880) * 0.1), c = FOL[Math.floor(r() * FOL.length)];
      K.add('cyl', px, h * 0.4, pz, 3.5, h * 0.8, 3.5, '#4a3a28');
      K.add('rock', px, h * 0.85, pz, 30 + r() * 14, 26 + r() * 10, 30 + r() * 14, c, r(), r() * 3, 0);
      K.add('rock', px + 14, h * 0.7, pz + 10, 20 + r() * 8, 16, 20, FOL[(Math.floor(r() * 4) + 1) % 4], r(), r() * 3, 0);
    }
    for (let i = 0; i < 60; i++) {
      const x = (r() - 0.5) * 1700, z = 760 + r() * 3000;
      if (r() < 0.6) BLOCK_STYLES.mv_acacia(K, [x - 6, x + 6, z - 6, z + 6, 56 + r() * 18]);
      else BLOCK_STYLES.mv_kopje(K, [x - 30, x + 30, z - 26, z + 26, 18 + r() * 24]);
    }
  }

  // Outriders streaming out of the east forest and piling against the barrier: hundreds of hunched, six-armed things.
  function outriders(g, tick, r) {
    const n = 160, body = inst(BOX(), lam('#4a4440'), n, g), head = inst(BOX(), lam('#3a3430'), n, g), arms = inst(BOX(), lam('#5a524a'), n * 2, g);
    const O = Array.from({ length: n }, () => ({ z0: -300 + r() * 420, sp: 0.06 + r() * 0.05, ph: r(), s: 0.8 + r() * 0.4 }));
    tick.push(clock => {
      O.forEach((o, i) => {
        const t = (clock * o.sp + o.ph) % 1, x = 2700 - t * 1700, gx = 1000 + (x - 1000) * 0.6;
        const z = o.z0 + (barrierZ(gx) + 60 - o.z0) * Math.min(1, t * 1.3), bob = Math.abs(Math.sin(clock * 9 + i)) * 6;
        const yaw = Math.atan2(-(barrierZ(gx) + 60 - o.z0), -1700) + PI;
        put(body, i, x, (12 + bob) * o.s, z, 22 * o.s, 12 * o.s, 12 * o.s, 0, yaw, 0.5);
        put(head, i, x - 12 * o.s * Math.cos(yaw), (20 + bob) * o.s, z + 12 * o.s * Math.sin(yaw), 9 * o.s, 7 * o.s, 9 * o.s, 0, yaw, 0);
        for (let k = 0; k < 2; k++) put(arms, i * 2 + k, x, (12 + bob) * o.s, z + (k ? 8 : -8) * o.s, 4 * o.s, 18 * o.s, 3 * o.s, Math.sin(clock * 12 + i + k * 3) * 0.9, yaw, 0);
      });
      body.instanceMatrix.needsUpdate = true; head.instanceMatrix.needsUpdate = true; arms.instanceMatrix.needsUpdate = true;
    });
  }

  // Outrider dropships: three standing where they landed in the east forest, and one more always falling out of the
  // sky trailing fire, landing with a burst of dust.
  function dropships(g, tick, BK) {
    for (const [x, z, h] of [[1500, -60, 520], [2200, 420, 600], [1650, 900, 460]]) {
      BK.add('cyl', x, h / 2 - 40, z, 46, h, 46, '#3c3c44');
      for (let y = 30; y < h - 60; y += 70) BK.add('cyl', x, y, z, 49, 8, 49, '#26262c');
      BK.add('cone', x, h - 40, z, 46, 60, 46, '#2e2e34');
      BK.add('glowCyl', x, h - 60, z, 47, 6, 47, '#ff8a2a');
    }
    const ship = new THREE.Group(), hull = lam('#3c3c44');
    const body = new THREE.Mesh(new THREE.CylinderGeometry(46, 46, 420, 14), hull); ship.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(46, 70, 14), lam('#2e2e34')); nose.position.y = -245; nose.rotation.x = PI; ship.add(nose);
    g.add(ship);
    const per = 30, trail = inst(BALL(8, 6), additive('#ffffff', 0.85), per, g), dust = inst(BALL(), lam('#c8b088', { transparent: true, opacity: 0.4, depthWrite: false }), 12, g);
    for (let k = 0; k < per; k++) trail.setColorAt(k, new THREE.Color(['#ffb347', '#ff7a2a', '#ffd166', '#a8a8a8'][k % 4]));
    const spots = [[1750, -40], [2450, -220], [1300, 60], [2850, -100]], P = 16, fall = 4.5;
    tick.push(clock => {
      const cyc = Math.floor(clock / P), t = clock - cyc * P, [x, z] = spots[cyc % spots.length];
      const y = t < fall ? 3400 - (3400 - 170) * (t / fall) ** 1.6 : 170 - Math.max(0, t - 12) * 60;
      ship.position.set(x + (t < fall ? (1 - t / fall) * 400 : 0), y, z);
      ship.rotation.z = t < fall ? 0.12 * (1 - t / fall) : 0;
      ship.visible = t < 15.5;
      for (let k = 0; k < per; k++) {
        const f = k / per, on = t < fall, s = on ? 20 + f * 60 : 0.01;
        put(trail, k, x + (1 - (t - f * 0.8) / fall) * 400, y + 240 + f * 500, z, s, s * 1.4, s);
      }
      for (let k = 0; k < 12; k++) {
        const d = t - fall, on = d > 0 && d < 4, s = on ? 40 + d * 70 : 0.01, a = k / 12 * TAU;
        put(dust, k, x + Math.cos(a) * d * 90, on ? 20 + d * 14 : -100, z + Math.sin(a) * d * 90, s, s * 0.6, s);
      }
      trail.instanceMatrix.needsUpdate = true; dust.instanceMatrix.needsUpdate = true;
    });
  }

  // Wakandan dragon flyers circling over the battle.
  function dragonFlyers(g, tick) {
    const L1 = loop([[-1400, 520, -200], [0, 640, 200], [1400, 560, -300], [600, 700, -900], [-800, 640, -800]], 400);
    const n = 5, hull = inst(BOX(), lam('#2a2434'), n, g), wing = inst(BOX(), lam('#3a3048'), n, g), glow = inst(BALL(8, 6), additive('#7ad8ff', 0.9), n * 2, g);
    const p = v3(0, 0, 0), q = v3(0, 0, 0), t = v3(0, 0, 0), side = v3(0, 0, 0), up = v3(0, 0, 0), M = new THREE.Matrix4();
    tick.push(clock => {
      for (let i = 0; i < n; i++) {
        const s = clock * 0.012 + i / n;
        L1.at(s, p); L1.at(s + 0.002, q); t.copy(q).sub(p).normalize();
        side.crossVectors(t, YA).normalize(); up.crossVectors(side, t); M.makeBasis(t, up, side); tmpQ.setFromRotationMatrix(M);
        hull.setMatrixAt(i, tmpM.compose(p, tmpQ, tmpS.set(46, 8, 12)));
        wing.setMatrixAt(i, tmpM.compose(p, tmpQ, tmpS.set(20, 2, 70)));
        for (const k of [0, 1]) { tmpV.set(-22, 0, k ? 14 : -14).applyQuaternion(tmpQ).add(p); glow.setMatrixAt(i * 2 + k, tmpM.compose(tmpV, tmpQ, tmpS.set(5, 3, 3))); }
      }
      hull.instanceMatrix.needsUpdate = true; wing.instanceMatrix.needsUpdate = true; glow.instanceMatrix.needsUpdate = true;
    });
  }

  DISTRICT_PROPS.mvwakanda = (K, g, L, env, rnd, tick, api) => {
    const r = rng(1966), BK = backKit(), stone = towerBuilder();
    savannaGround(g, api, r);
    bush(K, r);
    barrier(g, tick, api);
    goldenCity(BK, stone, r);
    warriorFalls(g, tick, BK, api);
    dropships(g, tick, BK);
    outriders(g, tick, r);
    dragonFlyers(g, tick);
    const stoneM = stone.mesh(windowTexture(api, false, false), windowTexture(api, false, true));
    g.add(stoneM);
    BK.flush(g);
    fadeBehind(tick, [stoneM.material, ...BK.mats]);
  };
  GROUND_PAINT.mvsavanna = (x, w, h, r) => {
    x.fillStyle = '#9a9258'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i++) { x.fillStyle = ['rgba(120,130,70,0.35)', 'rgba(176,160,100,0.3)', 'rgba(100,110,60,0.3)', 'rgba(150,116,80,0.3)'][i % 4]; x.beginPath(); x.ellipse(20 + r() * (w - 40), 14 + r() * (h - 28), 4 + r() * 14, 3 + r() * 9, r() * 3, 0, TAU); x.fill(); }
    // Scorched earth round the crashed dropship and the downed flyers.
    for (const [u, v, rad] of [[0.5, 0.5, 30], [0.27, 0.78, 16], [0.73, 0.22, 16]]) {
      const gr = x.createRadialGradient(u * w, v * h, 2, u * w, v * h, rad); gr.addColorStop(0, 'rgba(40,30,20,0.8)'); gr.addColorStop(1, 'rgba(60,46,30,0)');
      x.fillStyle = gr; x.beginPath(); x.ellipse(u * w, v * h, rad, rad * 1.4, 0, 0, TAU); x.fill();
    }
  };

  // The battlefield's own texture, under the street overlay: asphalt, sidewalks and lane lines.
  GROUND_PAINT.mvstreet = (x, w, h, r) => {
    const Z = z => (z + 90) / 740 * h;
    x.fillStyle = '#38383d'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#8f8b85'; x.fillRect(0, 0, w, Z(48)); x.fillRect(0, Z(512), w, h - Z(512));
    x.fillStyle = 'rgba(240,196,50,0.9)'; x.fillRect(0, Z(277), w, 1); x.fillRect(0, Z(283), w, 1);
  };
})();
