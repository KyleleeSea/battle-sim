'use strict';
// How the One Punch Man maps look: City Z's ghost town and the Monster Association's lair under it. Visual only.

(() => {
  const hash = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
  const pick = (list, a, b) => list[Math.floor(hash(a, b) * list.length) % list.length];
  const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  const vrng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const FONT = '"Lilita One", "Arial Black", Impact, sans-serif';
  const CONCRETE = ['#aaa498', '#b7af9f', '#9e988e', '#c1b7a5', '#908b84', '#adb3ad', '#c6bca9', '#a49a8c'];
  const RUBBLE = ['#8e877d', '#a9a194', '#6c665f', '#b8ad9a', '#5a5450'];
  const BACKDROP = ['#a39d92', '#8f8a84', '#7d7974', '#b0a796', '#6c6966', '#999088', '#5a5552', '#86817b', '#a8a49c', '#4e4a47'];
  const GLASS = '#22252c', HOLE = '#0f0e10', SOOT = '#34302d', REBAR = '#6b4232';
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(), V3 = new THREE.Vector3(), C3 = new THREE.Color();
  const setM = (m, i, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, order = 'XYZ') => {
    Q.setFromEuler(E.set(rx, ry, rz, order));
    m.setMatrixAt(i, M4.compose(P3.set(x, y, z), Q, S3.set(sx, sy, sz)));
  };

  // Something with a heading: offsets are (along, up, across) in its own frame, turned by yaw (and pitched about
  // its across axis); flip turns it upside down within height H. Wheels are cylinders across it.
  function frame(K, cx, cz, yaw, y0, pitch, flip, H) {
    const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    return (shape, dx, dy, dz, sx, sy, sz, col, wheel) => {
      const ly = flip ? H - dy : dy, px = dx * cp - ly * sp, py = dx * sp + ly * cp;
      const x = cx + px * c + dz * s, z = cz - px * s + dz * c;
      if (wheel) K.add(shape, x, y0 + py, z, sx, sy, sz, col, 0, yaw + PI / 2, PI / 2);
      else K.add(shape, x, y0 + py, z, sx, sy, sz, col, 0, yaw, pitch);
    };
  }

  // ---------- City Z: block styles ----------
  // A ruined apartment block: concrete floors with rows of windows (some blown out and sooty), balconies on the
  // front, a broken parapet and rebar on the roof, sometimes a hole punched clean through the front.
  BLOCK_STYLES.opm_block = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, v = hash(x0, z0);
    const wall = pick(CONCRETE, x0, z1), trim = shade(wall, 0.8);
    K.add('box', cx, h / 2, cz, w, h, d, wall);
    K.add('box', cx, 1.6, cz, w + 1.4, 3.2, d + 1.4, shade(wall, 0.6));
    const floors = Math.max(1, Math.round(h / 14)), fh = h / floors;
    for (let f = 1; f < floors; f++) K.add('box', cx, f * fh, cz, w + 1.2, 1.3, d + 1.2, trim);
    const win = (x, y, z, sx, sz, k, out) => {
      const r = hash(x * 1.3 + k, z * 0.7 + y);
      if (r < 0.1) return;
      const blown = r > 0.8;
      K.add('box', x, y, z, sx, 7.5, sz, blown ? HOLE : GLASS);
      if (blown) K.add('box', x + out[0] * 0.15, y + 6.6, z + out[1] * 0.15, sx > 1 ? sx + 1.5 : 0.7, 5, sz > 1 ? sz + 1.5 : 0.7, SOOT);
    };
    const nx = Math.max(1, Math.floor(w / 15)), nz = Math.max(1, Math.floor(d / 15));
    for (let f = 0; f < floors; f++) {
      const y = f * fh + fh * 0.55;
      for (let i = 0; i < nx; i++) {
        const x = x0 + (i + 0.5) * w / nx;
        win(x, y, z0 - 0.5, 7, 0.8, f, [0, -1]);
        win(x, y, z1 + 0.5, 7, 0.8, f, [0, 1]);
        if (f > 0 && (i + f) % 2 === 0 && fh > 10) {
          K.add('box', x, f * fh + 0.7, z1 + 1.8, 11, 1, 3.6, trim);
          K.add('box', x, f * fh + 3.1, z1 + 3.4, 11, 4, 0.6, shade(wall, 0.92));
        }
      }
      for (let i = 0; i < nz; i++) {
        const z = z0 + (i + 0.5) * d / nz;
        win(x0 - 0.5, y, z, 0.8, 7, f + 9, [-1, 0]);
        win(x1 + 0.5, y, z, 0.8, 7, f + 9, [1, 0]);
      }
    }
    // The roof: a broken parapet, a caved-in patch, rebar.
    K.add('box', cx, h + 0.15, cz, w - 3, 0.5, d - 3, shade(wall, 0.74));
    for (const [ax, az, len, along] of [[cx, z0 + 1, w, 1], [cx, z1 - 1, w, 1], [x0 + 1, cz, d, 0], [x1 - 1, cz, d, 0]]) {
      const n = Math.max(2, Math.floor(len / 12));
      for (let i = 0; i < n; i++) {
        const r = hash(ax + i * 7, az + len), ph = r < 0.35 ? 0 : 1.5 + (r - 0.35) * 8;
        if (!ph) continue;
        const u = ((i + 0.5) / n - 0.5) * len;
        K.add('box', along ? ax + u : ax, h + ph / 2, along ? az : az + u, along ? len / n - 1 : 2, ph, along ? 2 : len / n - 1, wall);
      }
    }
    K.add('box', cx + (v - 0.5) * w * 0.4, h + 0.45, cz + (hash(z0, x1) - 0.5) * d * 0.4, w * 0.28, 0.5, d * 0.28, '#161416');
    for (let i = 0; i < 5; i++) K.add('cyl', x0 + 4 + (w - 8) * hash(i, x1), h + 4, z0 + 4 + (d - 8) * hash(x0, i), 0.5, 9, 0.5, REBAR, (hash(i, z1) - 0.5) * 0.9, 0, (hash(z1, i) - 0.5) * 0.9);
    // One punch, straight through the front wall: a ragged black hole with cracks running out from it.
    if (v > 0.3 && h > 22) {
      const hx = x0 + w * (0.25 + 0.5 * hash(x1, z1)), hy = h * 0.5, r = Math.min(h, w) * 0.2;
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + v; K.add('box', hx + Math.cos(a) * r * 0.42, hy + Math.sin(a) * r * 0.42, z1 + 1.1, r * 1.1, r * 0.85, 0.8, HOLE, 0, 0, a); }
      for (let i = 0; i < 6; i++) { const a = hash(i, hx) * TAU; K.add('box', hx + Math.cos(a) * r * 1.35, hy + Math.sin(a) * r * 1.35, z1 + 1.3, r * 1.3, 0.7, 0.4, '#3d3936', 0, 0, a); }
      for (let i = 0; i < 4; i++) K.add('rock', hx + (hash(i, z1) - 0.5) * r * 2, 2, z1 + 4 + hash(z1, i) * 6, 4 + i, 3, 4, pick(RUBBLE, i, hx), i, i * 2, 0);
    }
    // Rubble along the foot of the walls.
    const n = Math.floor((w + d) / 16);
    for (let i = 0; i < n; i++) {
      const side = i % 4, u = hash(i, x0 + z0), s = 2 + hash(z0, i) * 4;
      const x = side < 2 ? x0 + u * w : side === 2 ? x0 - 2.5 : x1 + 2.5, z = side < 2 ? (side ? z1 + 2.5 : z0 - 2.5) : z0 + u * d;
      K.add('rock', x, s * 0.35, z, s * 1.3, s * 0.8, s, pick(RUBBLE, i, x0), u * 3, u * 5, 0);
    }
  };

  // A collapsed block: a heap of pancaked floors topped by a broken slab where people stand, slabs leaning against
  // it down to the street on every side, chunks and rebar everywhere.
  BLOCK_STYLES.opm_slump = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const wall = pick(CONCRETE, x1, z0), dark = shade(wall, 0.68);
    K.add('box', cx, (h - 2) / 2, cz, w * 0.92, h - 2, d * 0.92, dark);
    for (let k = 0; k < 3; k++) {
      const y = h - 1.2 - k * (h / 3.2), sc = 1 + k * 0.06;
      K.add('box', cx + (hash(k, x0) - 0.5) * 5, y, cz + (hash(z0, k) - 0.5) * 5, w * sc, 2.4, d * sc, k ? shade(wall, 0.84) : wall,
        (hash(k, z1) - 0.5) * 0.1, hash(x1, k) * 0.24 - 0.12, (hash(k, k + x0) - 0.5) * 0.1);
    }
    for (const [sx, sz, nx, nz, len] of [[x0, cz, -1, 0, d], [x1, cz, 1, 0, d], [cx, z0, 0, -1, w], [cx, z1, 0, 1, w]]) {
      const n = Math.max(1, Math.round(len / 28));
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n - 0.5) * len * 0.92, r = hash(sx + i * 3, sz + len);
        const ang = 0.78 + r * 0.32, L = h / Math.sin(ang) * 0.95, out = Math.cos(ang) * L / 2;
        const x = sx + nx * out + (nz ? u : 0), z = sz + nz * out + (nx ? u : 0), c = r < 0.5 ? wall : shade(wall, 0.8);
        if (nx) K.add('box', x, h / 2 - 1, z, L, 2.6, len / n * 0.8, c, 0, (r - 0.5) * 0.3, -nx * ang);
        else K.add('box', x, h / 2 - 1, z, len / n * 0.8, 2.6, L, c, nz * ang, (r - 0.5) * 0.3, 0);
      }
    }
    for (let i = 0; i < 9; i++) {
      const a = hash(i, x0 * 3 + z0) * TAU, rr = 0.5 + hash(z1, i) * 0.22, s = 3 + hash(i, z1) * 5;
      K.add('rock', cx + Math.cos(a) * w * rr, s * 0.4, cz + Math.sin(a) * d * rr, s * 1.4, s * 0.8, s, pick(RUBBLE, i, z1), a, a * 2, 0);
    }
    for (let i = 0; i < 5; i++) K.add('cyl', x0 + 3 + (w - 6) * hash(i, z0 + 3), h + 3.5, z0 + 3 + (d - 6) * hash(x1 + 3, i), 0.45, 9, 0.45, REBAR, (hash(i, 1) - 0.5) * 1.3, 0, (hash(1, i) - 0.5) * 1.3);
    const pw = Math.min(w, d) * 0.55;
    K.add('box', cx + w * 0.12, h + 0.7, cz - d * 0.1, pw, 1.4, pw * 0.7, wall, 0.07, hash(x0, z1) * 2, 0.06);
  };

  // The toppled tower: concrete floors standing on edge along its length, windows on its sides and on top (the
  // facade that now faces the sky), broken ends showing the dark floors inside, the roof at the crown end.
  const TOWER = '#bdb5a5';
  BLOCK_STYLES.opm_fallen = (K, b) => {
    const [x0, x1, z0, z1, h, , seg = 0] = b, w = x1 - x0, cx = (x0 + x1) / 2;
    const trim = shade(TOWER, 0.8);
    K.add('box', cx, h / 2, (z0 + z1) / 2, w, h, z1 - z0, TOWER);
    for (let z = z0 + 6; z < z1 - 3; z += 14) K.add('box', cx, h / 2, z, w + 1.2, h + 1.2, 1.3, trim);
    const nw = Math.max(2, Math.floor(w / 16));
    for (let z = z0 + 13; z < z1 - 3; z += 14) {
      for (let i = 0; i < nw; i++) {
        const x = x0 + (i + 0.5) * w / nw;
        K.add('box', x, h + 0.35, z, w / nw * 0.55, 0.8, 7, hash(x, z) > 0.78 ? HOLE : GLASS);
      }
      for (const fx of [x0 - 0.4, x1 + 0.4]) for (const fy of [0.3, 0.72]) K.add('box', fx, h * fy, z, 0.8, h * 0.26, 7, hash(fx + fy, z) > 0.75 ? HOLE : GLASS);
    }
    for (const [ez, sd] of [[z0, -1], [z1, 1]]) {
      if (seg === 2 && sd > 0) {
        // The crown: the roof is now an end wall, its parapet a rim; the antenna mast lies out in the road.
        K.add('box', cx, h / 2, ez + 1, w + 3, h + 3, 2, trim);
        K.add('box', cx, h / 2, ez + 2.4, w - 6, h - 6, 1, shade(TOWER, 0.9));
        K.add('cyl', cx + w * 0.18, 2, ez + 28, 0.9, 48, 0.9, '#5a5a60', PI / 2, 0, 0);
        for (const k of [12, 24, 36]) K.add('box', cx + w * 0.18, 2, ez + 4 + k, 14 - k * 0.2, 0.8, 0.8, '#5a5a60');
        K.add('cyl', cx - w * 0.22, h + 5, ez - 8, 5, 12, 5, '#8a8f94', PI / 2, 0, 0);
        continue;
      }
      K.add('box', cx, h / 2, ez + sd * 0.4, w - 3, h - 3, 1, '#121013');
      for (let k = 1; k < 3; k++) K.add('box', cx, h * k / 3, ez + sd * 0.9, w - 2, 1.6, 1.4, shade(TOWER, 0.55));
      for (let i = 0; i < 7; i++) {
        const u = hash(i, ez + 1), s = 5 + hash(ez, i) * 8;
        K.add('box', x0 + w * u, (hash(i * 3, ez) > 0.5 ? h - s * 0.3 : s * 0.4), ez + sd * 1.5, s, s * 0.7, 4, TOWER, hash(i, 2) * 0.6, 0, hash(2, i) * 1.2);
      }
      for (let i = 0; i < 7; i++) K.add('cyl', x0 + 4 + (w - 8) * hash(i * 3, ez), 3 + (h - 6) * hash(ez, i * 3), ez + sd * 5, 0.45, 10, 0.45, REBAR, PI / 2 + (hash(i, 2) - 0.5) * 0.7, 0, (hash(2, i) - 0.5) * 0.7);
      for (let i = 0; i < 5; i++) { const s = 3 + hash(i, ez * 2) * 5; K.add('rock', x0 + w * hash(ez, i * 5), s * 0.35, ez + sd * (4 + hash(i, ez) * 10), s * 1.4, s * 0.8, s, pick(RUBBLE, i, ez), i, i, 0); }
    }
  };

  // Saitama's apartment: four floors of little flats, open corridors along the front with a door and a kitchen
  // window for each, an outside staircase at the east end, a water tank and an aerial on the roof. Untouched.
  // His is the top floor, second door along: the light is on, and his suit and cape are drying over the rail.
  BLOCK_STYLES.opm_home = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const WALL = '#ded6c3', TRIM = '#c2b9a5', RAIL = '#ebe6d8', DOOR = '#7a5a46', WIN = '#46525e';
    const fz = z1 - 9, sx = x1 - 15, mx = (x0 + sx) / 2, mw = sx - x0, floors = 4, fh = (h - 4) / floors;
    K.add('box', mx, h / 2, (z0 + fz) / 2, mw, h, fz - z0, WALL);
    K.add('box', cx, 1, cz, w + 2, 2, z1 - z0 + 2, '#a9a395');
    K.add('box', cx, h - 1, cz, w + 2, 2.4, z1 - z0 + 2, TRIM);
    for (const px of [x0 + 0.8, sx - 0.8]) K.add('box', px, h / 2, (fz + z1) / 2, 1.6, h, z1 - fz, WALL);
    for (let f = 0; f < floors; f++) {
      const y = f * fh;
      if (f > 0) {
        K.add('box', mx, y + 0.8, (fz + z1) / 2, mw, 1.6, z1 - fz, TRIM);
        K.add('box', mx, y + 3.6, z1 - 0.7, mw, 5, 1.4, RAIL);
        K.add('box', mx, y + 6.3, z1 - 0.7, mw + 0.4, 0.6, 1.9, TRIM);
      }
      for (let i = 0; i < 5; i++) {
        const x = x0 + 9 + i * (mw - 18) / 4, home = f === floors - 1 && i === 1;
        K.add('box', x - 3, y + 7, fz + 0.4, 5.6, 9.4, 0.8, DOOR);
        K.add('box', x - 1, y + 7, fz + 0.9, 0.6, 0.8, 0.4, '#d8c8a0');
        K.add(home ? 'glow' : 'box', x + 4.6, y + 9, fz + 0.4, 5, 3.6, 0.8, home ? '#ffd58a' : WIN);
        K.add('box', x + 4.6, y + 4.5, fz + 0.5, 3, 3, 0.8, '#9a968c');
      }
      // The back of each flat: a balcony with a sliding window.
      for (let i = 0; i < 5; i++) {
        const x = x0 + 9 + i * (mw - 18) / 4, home = f === floors - 1 && i === 1;
        K.add(home ? 'glow' : 'box', x, y + 7.5, z0 - 0.4, 12, 9, 0.8, home ? '#ffd58a' : WIN);
        if (f > 0) { K.add('box', x, y + 0.8, z0 - 3, 16, 1.2, 6, TRIM); K.add('box', x, y + 3.4, z0 - 5.7, 16, 4.6, 0.6, RAIL); }
      }
    }
    // Saitama's washing, over the top-floor rail: the yellow suit, the white cape, the red gloves.
    const hx = x0 + 9 + (mw - 18) / 4, ty = (floors - 1) * fh + 6.6;
    K.add('box', hx - 7, ty - 2.6, z1 + 0.3, 5, 6.2, 0.5, '#f0c43a');
    K.add('box', hx + 1, ty - 3.2, z1 + 0.3, 8, 7.4, 0.5, '#f6f3ea');
    for (const g of [7, 9.4]) K.add('box', hx + g, ty - 1.6, z1 + 0.3, 1.8, 3.2, 0.6, '#c8282a');
    // The staircase at the east end: zigzag flights behind a frame.
    K.add('box', x1 - 0.8, h / 2, cz, 1.6, h, z1 - z0, WALL);
    K.add('box', (sx + x1) / 2, h / 2, z0 + 1, x1 - sx, h, 2, WALL);
    for (let f = 0; f < floors; f++) {
      for (const half of [0, 1]) {
        const y = f * fh + (half + 0.5) * fh / 2;
        K.add('box', (sx + x1) / 2, y, (fz + z1) / 2 - 1, x1 - sx - 3, 1.2, 7, TRIM, 0, 0, half ? -0.75 : 0.75);
      }
      if (f > 0) K.add('box', (sx + x1) / 2, f * fh + 3.6, z1 - 0.7, x1 - sx, 5, 1.4, RAIL);
    }
    K.add('box', (sx + x1) / 2, h + 5, z0 + 22, x1 - sx, 10, 30, WALL);
    // Mailboxes and a bicycle by the stairs, a glowing drinks machine at the corner, pot plants by the doors.
    K.add('box', sx - 8, 5, z1 - 3, 10, 7, 2.4, '#8a9096');
    K.add('box', sx + 7, 9, z1 - 3.5, 9, 18, 6, '#c8302c');
    K.add('glow', sx + 7, 11, z1 - 0.4, 7, 9, 0.4, '#e8f4ff');
    K.add('cyl', sx - 18, 3.2, z1 - 2, 3, 0.6, 3, '#2a2a30', PI / 2, 0, 0);
    K.add('cyl', sx - 26, 3.2, z1 - 2, 3, 0.6, 3, '#2a2a30', PI / 2, 0, 0);
    K.add('box', sx - 22, 5, z1 - 2, 8, 0.8, 0.8, '#3a6ab0', 0, 0, 0.2);
    for (let i = 0; i < 5; i += 2) { const x = x0 + 9 + i * (mw - 18) / 4; K.add('cyl', x + 8, 1.8, z1 - 1.5, 1.6, 3.4, 1.6, '#a0603a'); K.add('sphere', x + 8, 5, z1 - 1.5, 2.6, 2.4, 2.6, '#4f7a3a'); }
    // Roof: parapet, water tank on legs, an aerial.
    for (const [px, pz, sxx, szz] of [[cx, z0 + 0.6, w, 1.2], [cx, z1 - 0.6, w, 1.2], [x0 + 0.6, cz, 1.2, z1 - z0], [x1 - 0.6, cz, 1.2, z1 - z0]]) K.add('box', px, h + 1.5, pz, sxx, 3, szz, TRIM);
    K.add('cyl', x0 + 22, h + 13, z0 + 22, 7, 10, 7, '#9aa0a6');
    for (const [lx, lz] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) K.add('box', x0 + 22 + lx, h + 4, z0 + 22 + lz, 1, 8, 1, '#6a6e74');
    K.add('cyl', x0 + 48, h + 12, z0 + 30, 0.5, 24, 0.5, '#5a5a60');
    for (const k of [0, 1, 2]) K.add('box', x0 + 48, h + 18 + k * 2.6, z0 + 30, 10 - k * 2, 0.4, 0.4, '#5a5a60');
  };

  // The supermarket: a long, low store with a red fascia, a glass front half smashed in, its doors jammed open,
  // plant on the roof. The sign and the SALE banner are hung by the props.
  BLOCK_STYLES.opm_market = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h / 2, cz, w, h, d, '#e3ddcf');
    K.add('box', cx, h + 0.15, cz, w - 2, 0.3, d - 2, '#85827c');
    for (const [px, pz, sx, sz] of [[cx, z0, w + 1.2, 1.6], [cx, z1, w + 1.2, 1.6], [x0, cz, 1.6, d], [x1, cz, 1.6, d]]) K.add('box', px, h + 1, pz, sx, 2, sz, '#b9b2a2');
    for (let i = 0; i < 5; i++) K.add('box', x0 + 30 + i * (w - 60) / 4, h + 0.6, z0 + d * 0.3, 18, 0.8, 10, '#9fb8c8');
    K.add('box', cx, h - 4.4, z1 + 0.7, w + 1.4, 8.4, 1.4, '#c62f2b');
    K.add('box', cx, h - 9.2, z1 + 0.7, w + 1.4, 1.2, 1.6, '#f2d23a');
    for (let x = x0 + 6; x < x1 - 20; x += 17) {
      const r = hash(x, z1), mid = Math.abs(x + 8 - cx) < 18;
      if (mid) { K.add('box', x + 8, 8, z1 + 0.4, 15, 16, 0.8, '#101114'); continue; }
      K.add('box', x + 8, 8.6, z1 + 0.4, 15.4, 15.2, 0.8, r < 0.45 ? HOLE : '#53687c');
      K.add('box', x + 16.5, 8.6, z1 + 0.7, 1.2, 15.6, 1.2, '#8f949a');
      if (r < 0.45) for (let k = 0; k < 3; k++) K.add('box', x + 8 + (k - 1) * 4, 0.4, z1 + 3 + k * 1.6, 3, 0.4, 2, '#8fb0c4', 0, k, 0);
    }
    K.add('box', cx, 16.6, z1 + 0.8, w - 8, 1.2, 1.2, '#8f949a');
    for (const sd of [-1, 1]) K.add('box', cx + sd * 13, 8, z1 + 3 + sd * 1.5, 12, 15, 0.6, '#6a8296', 0, sd * 0.5, 0);
    // A torn awning over part of the front.
    for (let i = 0; i < 6; i++) K.add('box', x0 + 26 + i * 6, h - 12, z1 + 4.6, 6, 0.5, 8, i % 2 ? '#f4f0e6' : '#c62f2b', 0.35, 0, 0);
    K.add('box', x0 + 50, h - 15, z1 + 7.4, 10, 0.5, 6, '#c62f2b', 1.1, 0.3, 0.2);
    // Side walls: a loading door, posters; roof: air-conditioning units and vents.
    K.add('box', x0 - 0.5, 10, z0 + d * 0.3, 1, 20, 26, '#8a8e94');
    for (let i = 0; i < 3; i++) K.add('box', x1 + 0.5, 11, z0 + 20 + i * 12, 0.6, 9, 7, ['#f2d23a', '#c62f2b', '#3a8ad8'][i]);
    for (let i = 0; i < 6; i++) K.add('box', x0 + 22 + i * (w - 44) / 5, h + 3, cz + (i % 2 ? -22 : 16), 13, 4.4, 10, '#a8aaa8');
    for (let i = 0; i < 4; i++) K.add('cyl', x0 + 40 + i * 44, h + 2.5, z0 + 14, 2.4, 3.4, 2.4, '#8a8e94');
    K.add('box', cx, 0.5, z1 + 9, w, 1, 16, '#8c877e');
  };

  // Wrecked cars.
  const PAINT = ['#b8b2a6', '#8a2a26', '#2e3d5c', '#dedad0', '#3b4b3b', '#a8862a', '#5a5a62', '#6a7a8a', '#7a4a6a'];
  function car(K, cx, cz, yaw, L, Wd, state, col, y0, pitch) {
    const flip = state === 1, burnt = state === 2, flat = state === 3, H = flat ? 9 : 15;
    const paint = burnt ? '#3a302b' : col, glass = burnt || flat ? '#151315' : '#2a3540', P = frame(K, cx, cz, yaw, y0, pitch, flip, H);
    P('box', 0, 5.2, 0, L, 5.6, Wd, paint);
    if (flat) P('box', -L * 0.06, 8, 0, L * 0.52, 2, Wd * 0.88, shade(paint, 0.8));
    else {
      P('box', -L * 0.06, 10.4, 0, L * 0.5, 4.8, Wd * 0.86, paint);
      P('box', -L * 0.06, 10.1, 0, L * 0.52, 3.2, Wd * 0.88, glass);
      P('box', L * 0.2, 10.1, 0, 0.6, 3.6, Wd * 0.8, burnt ? glass : '#a8b4bc');
    }
    for (const sd of [-1, 1]) {
      P('box', sd * L / 2, 3.6, 0, 1.6, 3, Wd * 0.96, '#2a2a2e');
      for (const s2 of [-1, 1]) P('box', sd * (L / 2 + 0.3), 6.2, s2 * Wd * 0.32, 0.6, 2, 4, sd > 0 ? '#e6e0c8' : '#9a2a24');
      for (const s2 of [-1, 1]) P('cyl', sd * L * 0.31, 3.3, s2 * Wd * 0.47, 3.3, 2.6, 3.3, burnt ? '#2a201c' : '#1d1c1e', true);
    }
    if (burnt) for (let i = 0; i < 3; i++) P('box', (hash(i, cx) - 0.5) * L * 0.7, 8.1, (hash(cz, i) - 0.5) * Wd * 0.6, 6, 0.3, 5, '#6a3a22');
    if (state === 0) P('box', L * 0.1, 5, Wd / 2 + 0.3, L * 0.3, 3.4, 0.5, shade(paint, 0.6));
  }
  BLOCK_STYLES.opm_car = (K, b) => {
    const [x0, x1, z0, z1, , , state = 0, nudge = 0] = b;
    const along = x1 - x0 >= z1 - z0, L = Math.max(x1 - x0, z1 - z0), Wd = Math.min(x1 - x0, z1 - z0);
    car(K, (x0 + x1) / 2, (z0 + z1) / 2, (along ? 0 : PI / 2) + nudge / 100, L * 0.96, Wd * 0.92, state, pick(PAINT, x0, z0), 0, 0);
    for (let i = 0; i < 4; i++) K.add('box', x0 + (x1 - x0) * hash(i, z1), 0.3, z0 - 3 + (z1 - z0 + 6) * hash(x1, i), 2, 0.3, 1.6, '#9fb4c0', 0, i, 0);
  };
  // A car thrown on top of another one.
  BLOCK_STYLES.opm_carpile = (K, b) => {
    const [x0, x1, z0, z1] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, L = (x1 - x0) * 0.92, Wd = (z1 - z0) * 0.8;
    car(K, cx, cz, 0.06, L, Wd, 3, pick(PAINT, x1, z0), 0, 0);
    car(K, cx + 2, cz - 1, -0.42, L * 0.95, Wd, 1, pick(PAINT, x0, z1), 9, 0.2);
  };
  // A city bus lying on its side: the side with the windows faces the sky, its roof faces the camera.
  BLOCK_STYLES.opm_bus = (K, b) => {
    const [x0, x1, z0, z1, h] = b, L = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const CREAM = '#e4dec9', STRIPE = '#2f7a4a';
    K.add('box', cx, h / 2, cz, L, h, d, CREAM);
    K.add('box', cx, h + 0.25, cz - d * 0.3, L - 2, 0.5, d * 0.18, STRIPE);
    K.add('box', cx, h / 2, z1 + 0.3, L - 1, h * 0.3, 0.6, STRIPE);
    for (let x = x0 + 8; x < x1 - 14; x += 11) K.add('box', x + 5, h + 0.35, cz + d * 0.12, 9, 0.6, d * 0.36, hash(x, 1) > 0.7 ? HOLE : GLASS);
    K.add('box', x0 + 26, h + 0.3, cz + d * 0.12, 8, 0.6, d * 0.5, '#3a3a40');
    K.add('box', x1 + 0.5, h * 0.5, cz + d * 0.12, 1, h * 0.8, d * 0.5, '#a8b4bc');
    K.add('box', x1 + 0.7, h * 0.85, cz + d * 0.12, 1.2, 3, d * 0.4, '#2a2a30');
    K.add('box', cx - 10, h / 2, z1 + 1.5, 26, h * 0.55, 3, '#c9c4b4');
    K.add('box', cx, h / 2, z0 - 0.6, L - 6, h - 4, 1.2, '#2a2a2c');
    for (const wx of [x0 + 18, x1 - 22]) for (const wy of [1.6, h - 1.6]) K.add('cyl', wx, wy, z0 - 3.5, 5.4, 3, 5.4, '#1c1b1d');
    for (let i = 0; i < 4; i++) K.add('box', x0 + L * hash(i, 9), 0.3, z1 + 3 + hash(9, i) * 8, 2.4, 0.3, 1.8, '#9fb4c0', 0, i, 0);
  };
  // A crater's rim: a mound of earth with the road's asphalt torn up and tipped back from the blast.
  BLOCK_STYLES.opm_rim = (K, b) => {
    const [x0, x1, z0, z1, h, , ccx = 0, ccz = 0] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const yaw = -Math.atan2(cz - ccz, cx - ccx), c = Math.cos(yaw), s = Math.sin(yaw);
    K.add('rock', cx, h * 0.3, cz, w * 0.62, h * 0.72, d * 0.62, '#5f554b', hash(x0, z0) * 3, hash(z0, x0) * 3, 0);
    for (let i = 0; i < 3; i++) {
      const along = (i - 1) * Math.max(w, d) * 0.3, back = (hash(i, x0) - 0.5) * 6, ls = Math.min(w, d) * 0.7 + 6;
      K.add('box', cx + back * c + along * s, h * 0.5, cz - back * s + along * c, ls, 2.2, Math.max(w, d) * 0.34, i % 2 ? '#3d3b3d' : '#454247', 0, yaw + (hash(i, z1) - 0.5) * 0.4, -0.55 - hash(z0, i) * 0.25);
    }
    for (let i = 0; i < 5; i++) { const sz = 2 + hash(i, z1) * 4; K.add('rock', x0 + w * hash(i, x1), sz * 0.4, z0 + d * hash(x1, i), sz * 1.3, sz * 0.8, sz, pick(RUBBLE, i, x0), i, i, 0); }
  };

  // The dead monster: lying face down along the street, head to the west, a fist-sized hole punched through it.
  const SKIN = '#6c5c7c', SKIN2 = '#5a4a68', BELLY = '#a3938e', SPIKE = '#2a2430', GORE = '#7a1e2a', ICHOR = '#62a83e';
  BLOCK_STYLES.opm_beast = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    // A low core under the great rounded back: overlapping humps of hide, highest at the shoulders, a pale belly.
    K.add('box', cx, h * 0.3, cz, w * 0.94, h * 0.6, d * 0.9, SKIN2);
    for (const [u, sx, top, sz] of [[0.2, 0.32, 1.04, 0.66], [0.48, 0.36, 1.0, 0.64], [0.76, 0.3, 0.9, 0.58]]) K.add('sphere', x0 + w * u, h * 0.2, cz, w * sx, h * (top - 0.2), d * sz, SKIN);
    for (const sd of [-1, 1]) K.add('sphere', cx - w * 0.05, h * 0.16, cz + sd * d * 0.38, w * 0.46, h * 0.28, d * 0.2, BELLY);
    for (let i = 0; i < 7; i++) K.add('box', x0 + w * (0.12 + i * 0.12), h * 0.99 - Math.abs(i - 2) * 1.3, cz, 9, 3.4, d * 0.4, SKIN2);
    for (let i = 0; i < 8; i++) {
      const x = x0 + w * (0.08 + i * 0.12), s = 1 - Math.abs(i - 3.5) / 5;
      K.add('cone', x, h - 3, cz + (i % 2 ? 3 : -3), 4 + s * 3, 8 + s * 10, 4 + s * 3, SPIKE, 0, 0, -0.35);
    }
        // The punch: a black hole through the back with torn flesh round it, and out through the side.
    const hx = cx - w * 0.08;
    K.add('cyl', hx, h + 1.2, cz, 19, 1.4, 17, '#0e080b');
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; K.add('rock', hx + Math.cos(a) * 20, h + 0.6, cz + Math.sin(a) * 18, 5, 3, 4, i % 3 ? GORE : SKIN, a, a, 0); }
    K.add('cyl', hx + 6, h * 0.66, z1 + 4, 12, 1.6, 11, '#0e080b', PI / 2 - 0.75, 0, 0);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; K.add('rock', hx + 6 + Math.cos(a) * 13, h * 0.66 + Math.sin(a) * 8, z1 + 4 - Math.sin(a) * 7.5, 4, 4, 3, GORE, a, a, 0); }
    // Arms flung out along its sides, claws in the road; hind legs folded under it.
    K.add('cyl', x0 + w * 0.3, 7, z1 + 4, 7, w * 0.42, 7, SKIN, 0, 0.12, PI / 2);
    for (let k = 0; k < 3; k++) K.add('cone', x0 + w * 0.06, 4, z1 + 2 + k * 4, 2, 10, 2, '#e8e0cc', 0, 0, PI / 2);
    K.add('cyl', x0 + w * 0.34, 7, z0 - 4, 7, w * 0.4, 7, SKIN, 0, -0.18, PI / 2);
    for (let k = 0; k < 3; k++) K.add('cone', x0 + w * 0.1, 4, z0 - 2 - k * 4, 2, 10, 2, '#e8e0cc', 0, 0, PI / 2);
    for (const sd of [-1, 1]) { K.add('sphere', x1 - w * 0.16, 11, cz + sd * (d * 0.48), 18, 12, 10, SKIN2); K.add('box', x1 - w * 0.02, 4, cz + sd * (d * 0.5 + 4), 18, 7, 8, SKIN); }
  };
  BLOCK_STYLES.opm_beasthead = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx + 4, h * 0.44, cz, w + 8, h * 0.88, d * 0.78, SKIN);
    K.add('sphere', cx, h * 0.6, cz, w * 0.56, h * 0.46, d * 0.44, SKIN);
    // The snout on the ground to the west, jaws hanging open, the tongue lolling out.
    K.add('box', x0 - 6, h * 0.42, cz - 2, 24, h * 0.38, d * 0.56, SKIN);
    K.add('box', x0 - 8, 3, cz + 3, 26, 6, d * 0.5, BELLY, 0, 0.12, 0);
    for (let i = 0; i < 6; i++) for (const sd of [-1, 1]) K.add('cone', x0 - 18 + i * 4.5, h * 0.24, cz - 2 + sd * d * 0.24, 1.4, 5, 1.4, '#ece6d4', PI, 0, 0);
    K.add('box', x0 - 22, 0.8, cz + 10, 22, 1.4, 9, '#b8606e', 0, 0.4, 0);
    // A dead eye, horns swept back, ridges on the skull.
    for (const sd of [-1, 1]) {
      K.add('sphere', x0 + 6, h * 0.66, cz + sd * d * 0.3, 5, 4, 3, '#e8e2b0');
      K.add('box', x0 + 6, h * 0.66, cz + sd * (d * 0.3 + 2.4), 7, 1, 1, '#1a1214', 0, 0, 0.8);
      K.add('box', x0 + 6, h * 0.66, cz + sd * (d * 0.3 + 2.4), 7, 1, 1, '#1a1214', 0, 0, -0.8);
      K.add('cone', cx + 6, h * 0.8, cz + sd * d * 0.22, 4, 26, 4, SPIKE, sd * 0.5, 0, -1.2);
    }
    for (let i = 0; i < 3; i++) K.add('box', cx - 6 + i * 8, h + 0.8, cz, 4, 3, d * 0.3, SKIN2);
  };
  BLOCK_STYLES.opm_beasttail = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cz = (z0 + z1) / 2;
    for (let i = 0; i < 6; i++) {
      const t = i / 6, x = x0 + w * (t + 0.08), s = 1 - t * 0.55, zz = cz + Math.sin(t * 3.4) * 6;
      K.add('sphere', x, h * 0.5 * s + 1, zz, w * 0.13, h * 0.55 * s, d * 0.5 * s, i % 2 ? SKIN2 : SKIN);
      K.add('cone', x, h * s - 1, zz, 3 * s + 1, 8 * s + 2, 3 * s + 1, SPIKE, 0, 0, -0.4);
    }
  };

  // ---------- City Z: props ----------
  const RED = '#c62f2b', YELLOW = '#f2d23a';
  // A text sign painted on a canvas; repainted once the display font has loaded.
  function signTexture(api, cw, ch, paint) {
    const tex = api.canvas(cw, ch, paint);
    if (typeof document !== 'undefined' && document.fonts && document.fonts.load) {
      document.fonts.load('100px "Lilita One"').then(() => {
        const c = tex.image, x = c.getContext('2d');
        x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cw, ch); paint(x, cw, ch); tex.needsUpdate = true;
      }).catch(() => {});
    }
    return tex;
  }
  function textPaint(text, o) {
    return (x, w, h) => {
      if (o.bg) { x.fillStyle = o.bg; x.fillRect(0, 0, w, h); }
      if (o.edge) { x.strokeStyle = o.edge; x.lineWidth = o.edgeW || 14; x.strokeRect(o.edgeW / 2 || 7, o.edgeW / 2 || 7, w - (o.edgeW || 14), h - (o.edgeW || 14)); }
      x.textAlign = 'center'; x.textBaseline = 'middle';
      (Array.isArray(text) ? text : [text]).forEach((t, i, all) => {
        const size = Array.isArray(o.size) ? o.size[i] : o.size, y = all.length === 1 ? h / 2 : h * (i ? 0.78 : 0.38);
        x.font = `${size}px ${FONT}`;
        if (o.stroke) { x.lineJoin = 'round'; x.lineWidth = size * 0.16; x.strokeStyle = o.stroke; x.strokeText(t, w / 2, y + size * 0.05); }
        x.fillStyle = Array.isArray(o.fg) ? o.fg[i] : o.fg; x.fillText(t, w / 2, y + size * 0.05);
      });
    };
  }
  function sign(g, api, text, o, w, h, x, y, z, ry = 0, glow = false) {
    const cw = o.cw || 1024, ch = o.ch || Math.round(cw * h / w);
    const tex = signTexture(api, cw, ch, textPaint(text, o));
    const see = o.bg ? {} : { transparent: true, alphaTest: 0.05 };
    const mat = glow ? new THREE.MeshBasicMaterial(Object.assign({ map: tex, fog: false }, see)) : new THREE.MeshLambertMaterial(Object.assign({ map: tex }, see));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z); m.rotation.y = ry;
    g.add(m);
    return m;
  }

  // The crisp detail painted over the field: worn road markings, cracks, the craters' bowls, the giant footprint,
  // scorch marks, litter, the monster's blood.
  function cityDecals(g, L, api) {
    const WD = FIELD_X * 2 + 180, DP = FIELD_Z + 180, CW = 2048, CH = 1024, r = vrng(23);
    const tex = api.canvas(CW, CH, x => {
      x.clearRect(0, 0, CW, CH);
      x.setTransform(CW / WD, 0, 0, CH / DP, (FIELD_X + 90) * CW / WD, 90 * CH / DP);
      x.lineCap = 'round'; x.lineJoin = 'round';
      const crack = (px, pz, steps, a, wd, dark) => {
        const pts = [[px, pz]];
        for (let k = 0; k < steps; k++) { a += (r() - 0.5) * 0.9; px += Math.cos(a) * (5 + r() * 7); pz += Math.sin(a) * (5 + r() * 7); pts.push([px, pz]); }
        for (const [col, lw, o] of [['rgba(150,140,126,0.35)', wd + 1.2, 0.8], [dark || 'rgba(18,16,16,0.62)', wd, 0]]) {
          x.strokeStyle = col; x.lineWidth = lw; x.beginPath();
          pts.forEach(([qx, qz], i) => (i ? x.lineTo(qx + o, qz + o) : x.moveTo(qx + o, qz + o)));
          x.stroke();
        }
        if (steps > 6 && r() < 0.6) { const [bx, bz] = pts[Math.floor(steps / 2)]; crack(bx, bz, Math.floor(steps / 2), a + (r() < 0.5 ? 1 : -1), wd * 0.6, dark); }
      };
      const nearCrater = (px, pz, pad) => (L.opmCraters || []).some(([cx, cz, cr]) => Math.hypot(px - cx, pz - cz) < cr + pad);
      // The avenue: kerbs, a worn double yellow line, white lane dashes, crossings at the side streets, manholes.
      x.fillStyle = 'rgba(178,170,156,0.85)'; x.fillRect(-900, 204, 1800, 4); x.fillRect(-900, 352, 1800, 4);
      x.fillStyle = 'rgba(200,190,170,0.5)'; x.fillRect(-900, 150, 1800, 3); x.fillRect(-900, 489, 1800, 3);
      x.fillStyle = 'rgba(214,170,60,0.7)';
      for (let px = -900; px < 900; px += 7) if (!nearCrater(px, 280, 12) && r() > 0.14) { x.fillRect(px, 276.6, 7, 2.2); x.fillRect(px, 281.2, 7, 2.2); }
      x.fillStyle = 'rgba(226,222,208,0.6)';
      for (const lz of [243, 317]) for (let px = -900; px < 900; px += 42) if (!nearCrater(px, lz, 10) && r() > 0.1) x.fillRect(px, lz - 1.3, 24, 2.6);
      for (const cxw of [-364, 364]) for (let z = 218; z < 342; z += 11) if (r() > 0.08) x.fillRect(cxw - 22, z, 44, 6);
      for (const cxw of [-364, 364]) for (const zz of [496, 10]) for (let px = cxw - 26; px < cxw + 26; px += 10) x.fillRect(px, zz, 6, 30);
      for (const [mx, mz] of [[-600, 300], [-210, 255], [180, 300], [600, 262], [-364, 530], [430, 172]]) {
        x.fillStyle = 'rgba(30,28,28,0.9)'; x.beginPath(); x.arc(mx, mz, 7, 0, TAU); x.fill();
        x.strokeStyle = 'rgba(120,112,100,0.8)'; x.lineWidth = 1.2; x.beginPath(); x.arc(mx, mz, 6, 0, TAU); x.stroke();
      }
      x.fillStyle = 'rgba(232,228,214,0.55)'; x.font = 'bold 22px sans-serif'; x.textAlign = 'center';
      for (const [sx, sz] of [[-420, 236], [310, 326]]) { x.save(); x.translate(sx, sz); x.rotate(sx < 0 ? PI / 2 : -PI / 2); x.fillText('STOP', 0, 8); x.restore(); }
      // Cracks everywhere, thicker on the roads.
      for (let i = 0; i < 150; i++) crack(-800 + r() * 1600, -80 + r() * 720, 4 + Math.floor(r() * 11), r() * TAU, 0.6 + r() * 1.1);
      // Scorch marks from blasts, oil and skid marks by the wrecks.
      for (let i = 0; i < 16; i++) {
        const sx = -760 + r() * 1520, sz = -40 + r() * 620, sr = 14 + r() * 30;
        const gr = x.createRadialGradient(sx, sz, 0, sx, sz, sr); gr.addColorStop(0, 'rgba(14,12,12,0.7)'); gr.addColorStop(1, 'rgba(14,12,12,0)');
        x.fillStyle = gr; x.beginPath(); x.arc(sx, sz, sr, 0, TAU); x.fill();
      }
      x.strokeStyle = 'rgba(18,16,16,0.45)'; x.lineWidth = 3;
      for (const [sx, sz, len, a] of [[-560, 240, 120, 0.12], [-560, 252, 118, 0.12], [120, 230, 90, -0.2], [120, 242, 92, -0.2], [420, 300, 110, 0.25], [420, 312, 110, 0.25]]) {
        x.beginPath(); x.moveTo(sx, sz); x.quadraticCurveTo(sx + len / 2, sz + Math.sin(a) * len, sx + len, sz + Math.sin(a) * len * 0.6); x.stroke();
      }
      // The craters: dark bowls, the west wall in shadow, debris, cracks running out.
      for (const [cx, cz, cr] of L.opmCraters || []) {
        const gr = x.createRadialGradient(cx, cz, 0, cx, cz, cr * 1.12);
        gr.addColorStop(0, 'rgba(22,19,18,0.96)'); gr.addColorStop(0.5, 'rgba(46,40,36,0.94)'); gr.addColorStop(0.82, 'rgba(96,86,72,0.9)'); gr.addColorStop(1, 'rgba(122,110,92,0)');
        x.fillStyle = gr; x.beginPath(); x.arc(cx, cz, cr * 1.12, 0, TAU); x.fill();
        x.fillStyle = 'rgba(10,8,8,0.35)'; x.beginPath(); x.arc(cx - cr * 0.18, cz, cr * 0.8, PI * 0.5, PI * 1.5); x.arc(cx - cr * 0.02, cz, cr * 0.62, PI * 1.5, PI * 0.5, true); x.fill();
        for (let i = 0; i < cr * 1.6; i++) {
          const a = r() * TAU, dd = cr * (0.2 + r() * 1.5), s = 1 + r() * 3.5;
          x.fillStyle = ['rgba(96,88,76,0.85)', 'rgba(52,46,40,0.9)', 'rgba(118,108,94,0.7)'][i % 3];
          x.fillRect(cx + Math.cos(a) * dd, cz + Math.sin(a) * dd, s * 1.4, s);
        }
        for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + r() * 0.3; crack(cx + Math.cos(a) * cr * 1.05, cz + Math.sin(a) * cr * 1.05, 5 + Math.floor(r() * 9), a, 1.8); }
      }
      // The footprint: a three-toed monster foot pressed into the road (heel to the west), with the asphalt
      // shoved up round its edge and cracks spreading from it.
      if (L.opmFootprint) {
        const [fx, fz] = L.opmFootprint;
        const blob = (bx, bz, rx, rz, a) => { x.beginPath(); x.ellipse(bx, bz, rx, rz, a, 0, TAU); x.fill(); };
        const shape = (grow, col) => {
          x.fillStyle = col;
          blob(fx - 56, fz, 38 + grow, 33 + grow, 0);
          for (const a of [-0.62, 0, 0.62]) {
            const bx = fx - 20 + Math.cos(a) * 46, bz = fz + Math.sin(a) * 46, L = a ? 30 : 36;
            blob(bx, bz, L + grow, 11 + grow, a);
            const tx = bx + Math.cos(a) * (L - 4), tz = bz + Math.sin(a) * (L - 4), px = -Math.sin(a), pz = Math.cos(a);
            x.beginPath(); x.moveTo(tx + px * (8 + grow), tz + pz * (8 + grow));
            x.lineTo(tx + Math.cos(a) * (26 + grow * 1.5), tz + Math.sin(a) * (26 + grow * 1.5));
            x.lineTo(tx - px * (8 + grow), tz - pz * (8 + grow)); x.fill();
          }
        };
        shape(10, 'rgba(118,106,90,0.5)');
        shape(3, 'rgba(66,58,50,0.92)');
        shape(0, 'rgba(26,22,20,0.94)');
        x.fillStyle = 'rgba(56,50,44,0.8)'; blob(fx - 56, fz + 3, 22, 17, 0);
        for (const a of [-0.62, 0, 0.62]) { x.fillStyle = 'rgba(52,46,42,0.7)'; blob(fx - 20 + Math.cos(a) * 44, fz + Math.sin(a) * 44, 16, 5, a); }
        for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; crack(fx - 14 + Math.cos(a) * 92, fz + Math.sin(a) * 58, 5 + Math.floor(r() * 7), a, 1.6); }
      }
      // The monster's blood round the carcass; paper and rubbish blown along the streets.
      for (let i = 0; i < 26; i++) {
        const sx = 400 + r() * 300, sz = 10 + r() * 190, sr = 3 + r() * 9;
        x.fillStyle = r() < 0.6 ? 'rgba(70,104,48,0.42)' : 'rgba(88,30,40,0.45)';
        for (let k = 0; k < 4; k++) { x.beginPath(); x.ellipse(sx + (r() - 0.5) * sr * 3, sz + (r() - 0.5) * sr * 2, sr * (0.5 + r()), sr * (0.3 + r() * 0.6), r() * 3, 0, TAU); x.fill(); }
      }
      for (let i = 0; i < 70; i++) {
        x.save(); x.translate(-800 + r() * 1600, -60 + r() * 680); x.rotate(r() * 3);
        x.fillStyle = ['rgba(214,208,192,0.55)', 'rgba(180,176,166,0.5)', 'rgba(190,84,66,0.45)', 'rgba(84,100,146,0.45)'][i % 4];
        x.fillRect(-3, -2, 5 + r() * 4, 3 + r() * 3); x.restore();
      }
      // Dust banked up along the kerbs.
      for (let i = 0; i < 90; i++) {
        const sx = -800 + r() * 1600, sz = [208, 350, 152, 487][i % 4] + (r() - 0.5) * 8;
        x.fillStyle = 'rgba(150,132,108,0.22)'; x.beginPath(); x.ellipse(sx, sz, 16 + r() * 30, 3 + r() * 4, 0, 0, TAU); x.fill();
      }
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(FIELD_X * 2 + 180, FIELD_Z + 180), new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false }));
    m.rotation.x = -PI / 2; m.position.set(0, 0.6, FIELD_Z / 2); m.receiveShadow = true;
    g.add(m);
  }

  // The streets carry on out of the district: the avenue, the lane at the back, the front street, two side streets.
  function roads(g, api) {
    const base = api.canvas(256, 128, (x, w, h) => {
      const r = vrng(31);
      x.fillStyle = '#46433f'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 1100; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.07})`; x.fillRect(r() * w, r() * h, 2, 2); }
      x.fillStyle = 'rgba(200,160,62,0.65)'; x.fillRect(0, h / 2 - 4, w * 0.62, 2.6); x.fillRect(0, h / 2 + 1.4, w * 0.62, 2.6);
      x.strokeStyle = 'rgba(16,14,14,0.6)'; x.lineWidth = 1.2;
      for (let i = 0; i < 9; i++) { let px = r() * w, py = r() * h; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (r() - 0.5) * 30; py += (r() - 0.5) * 20; x.lineTo(px, py); } x.stroke(); }
      x.fillStyle = 'rgba(160,150,136,0.9)'; x.fillRect(0, 0, w, 5); x.fillRect(0, h - 5, w, 5);
    });
    const strip = (len, wid, x, z, rot) => {
      const t = base.clone(); t.needsUpdate = true; t.wrapS = THREE.RepeatWrapping; t.repeat.set(len / (wid * 2), 1);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, wid), new THREE.MeshLambertMaterial({ map: t }));
      m.rotation.set(-PI / 2, 0, rot); m.position.set(x, 0.2, z); m.receiveShadow = true;
      g.add(m);
    };
    strip(9000, 148, 0, 280, 0);
    strip(9000, 100, 0, -40, 0);
    strip(9000, 150, 0, 571, 0);
    for (const sx of [-364, 364]) { strip(3600, 56, sx, -1890, PI / 2); strip(3600, 56, sx, 2450, PI / 2); }
  }

  // A ruined building outside the field: floors of dark window ribbons on the faces that look at the battle, a
  // broken skyline of stubs, slabs and rebar, sometimes a bite taken out, a hole blown through, or a lean.
  function ruinFacade(K, x0, x1, z0, z1, h, col, faces, rnd) {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h / 2, cz, w, h, d, col);
    const fh = 18, n = Math.floor((h - 8) / fh);
    for (let f = 0; f < n; f++) {
      const y = 10 + f * fh, blown = rnd() < 0.14;
      for (const fc of faces) {
        const alongX = fc === 'z0' || fc === 'z1', len = alongX ? w : d, off = 0.6;
        const px = fc === 'x0' ? x0 - off : fc === 'x1' ? x1 + off : cx, pz = fc === 'z0' ? z0 - off : fc === 'z1' ? z1 + off : cz;
        const seg = blown ? len * 0.45 : len * 0.86, shift = blown ? (rnd() - 0.5) * len * 0.4 : 0;
        K.add('box', alongX ? px + shift : px, y, alongX ? pz : pz + shift, alongX ? seg : 1, 7, alongX ? 1 : seg, blown ? HOLE : '#25262c');
        if (blown) K.add('box', alongX ? px + shift : px, y + 7, alongX ? pz + 0.1 : pz + shift, alongX ? seg * 1.1 : 1, 7, alongX ? 1 : seg * 1.1, SOOT);
      }
    }
    for (let i = 0; i < 4; i++) {
      const s = 6 + rnd() * 16, u = rnd(), v = rnd(), edge = i % 2;
      K.add('box', edge ? x0 + 3 + u * (w - 6) : (u < 0.5 ? x0 + 3 : x1 - 3), h + s / 2 - 1, edge ? (v < 0.5 ? z0 + 3 : z1 - 3) : z0 + 3 + v * (d - 6), edge ? 8 + rnd() * 14 : 5, s, edge ? 5 : 8 + rnd() * 14, col);
    }
    for (let i = 0; i < 3; i++) K.add('cyl', x0 + 4 + rnd() * (w - 8), h + 5, z0 + 4 + rnd() * (d - 8), 0.7, 12, 0.7, REBAR, (rnd() - 0.5) * 0.9, 0, (rnd() - 0.5) * 0.9);
  }
  function ruinBackdrop(K, x0, x1, z0, z1, h, faces, rnd) {
    const w = x1 - x0, d = z1 - z0, col = BACKDROP[Math.floor(rnd() * BACKDROP.length)], kind = rnd();
    if (kind < 0.22 && h > 60) {
      // A bite taken out: one part stands to full height, the rest is broken off low down.
      const cut = 0.4 + rnd() * 0.25, lowH = h * (0.25 + rnd() * 0.3);
      if (rnd() < 0.5) { const xm = x0 + w * cut; ruinFacade(K, x0, xm, z0, z1, h, col, faces, rnd); ruinFacade(K, xm, x1, z0, z1, lowH, col, faces, rnd); }
      else { const zm = z0 + d * cut; ruinFacade(K, x0, x1, z0, zm, h, col, faces, rnd); ruinFacade(K, x0, x1, zm, z1, lowH, col, faces, rnd); }
      return;
    }
    if (kind < 0.34 && h > 80) {
      // Leaning over on its cracked footings.
      const lean = (rnd() < 0.5 ? -1 : 1) * (0.05 + rnd() * 0.08), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const off = Math.sin(lean) * h / 2;
      K.add('box', cx - off, h / 2 - 4, cz, w, h, d, col, 0, 0, lean);
      for (let f = 0; f < Math.floor(h / 18) - 1; f++) {
        const y = 10 + f * 18 - 4;
        K.add('box', cx - Math.sin(lean) * y, Math.cos(lean) * y, z1 + 0.6, w * 0.86 * Math.cos(lean), 7, 1, '#25262c', 0, 0, lean);
      }
      K.add('box', cx - Math.sin(lean) * (h - 4), h - 4, cz, w * 0.6, 10, d * 0.6, col, 0.2, 0.4, lean);
      return;
    }
    ruinFacade(K, x0, x1, z0, z1, kind < 0.44 ? h * 0.4 : h, col, faces, rnd);
    if (kind > 0.8) K.add('box', (x0 + x1) / 2 + (rnd() - 0.5) * w * 0.4, h * (0.3 + rnd() * 0.4), faces.includes('z0') ? z0 - 1.4 : z1 + 1.4, w * 0.3, h * 0.18, 1.6, HOLE);
  }
  // What's left of the houses and shops on the near side: shells of broken walls, heaps of rubble, a shop with
  // its roof fallen in, an empty lot with a wreck in it. All low, so nothing stands between the camera and the fight.
  function lowRuin(K, b, rnd) {
    const [x0, x1, z0, z1] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, col = CONCRETE[Math.floor(rnd() * CONCRETE.length)], k = rnd();
    const heap = (n, s0, s1) => { for (let i = 0; i < n; i++) { const s = s0 + rnd() * (s1 - s0); K.add('rock', x0 + w * (0.15 + rnd() * 0.7), s * 0.3, z0 + d * (0.15 + rnd() * 0.7), s * 1.5, s * 0.7, s * 1.2, RUBBLE[i % RUBBLE.length], rnd() * 3, rnd() * 3, 0); } };
    if (k < 0.38) {
      K.add('box', cx, 0.6, cz, w, 1.2, d, shade(col, 0.6));
      for (const [px, pz, alongX] of [[cx, z0, 1], [cx, z1, 1], [x0, cz, 0], [x1, cz, 0]]) {
        if (rnd() < 0.25) continue;
        const len = alongX ? w : d, segs = 2 + Math.floor(rnd() * 3);
        for (let i = 0; i < segs; i++) {
          const hh = 4 + rnd() * 18, f = ((i + 0.5) / segs - 0.5) * len, l = len / segs * (0.55 + rnd() * 0.4);
          K.add('box', alongX ? px + f : px, hh / 2, alongX ? pz : pz + f, alongX ? l : 2.4, hh, alongX ? 2.4 : l, col);
          if (hh > 12 && rnd() < 0.5) K.add('box', alongX ? px + f : px, hh * 0.6, alongX ? pz - 1.3 : pz, alongX ? 6 : 0.4, 5, alongX ? 0.4 : 6, HOLE);
        }
      }
      heap(4, 4, 9);
    } else if (k < 0.66) {
      heap(7, 5, 13);
      K.add('box', cx, 4, cz, w * 0.5, 2.4, d * 0.4, col, 0.3, rnd() * 3, 0.2);
      for (let i = 0; i < 3; i++) K.add('cyl', x0 + w * rnd(), 7, z0 + d * rnd(), 0.6, 12, 0.6, REBAR, rnd() - 0.5, 0, rnd() - 0.5);
    } else if (k < 0.86) {
      const hh = 12 + rnd() * 10;
      K.add('box', cx, hh / 2, cz, w * 0.9, hh, d * 0.9, col);
      K.add('box', cx, hh * 0.45, z0 + d * 0.05 - 0.6, w * 0.7, hh * 0.6, 1, '#25262c');
      K.add('box', cx, hh + 0.3, cz, w * 0.5, 0.6, d * 0.45, HOLE);
      K.add('box', cx + w * 0.1, hh * 0.6, cz, w * 0.5, 1.6, d * 0.4, shade(col, 0.8), 0.35, 0, 0.25);
    } else {
      car(K, cx, cz, rnd() * PI, 42, 20, Math.floor(rnd() * 4), PAINT[Math.floor(rnd() * PAINT.length)], 0, 0);
      heap(2, 3, 6);
    }
  }
  function backdrop(K, rnd) {
    const avoid = [
      [-380, -220, -280, -60], [540, 1180, -1980, -1320], [-820, -700, -680, -560], [350, 490, -970, -830], [-1560, -1440, -360, -240], [1390, 1510, -580, -460], [-250, -110, -1320, -1180], [1195, 1305, 205, 315], [-1070, -910, -230, -70], [980, 1140, 340, 500],
      [-404, -324, -9000, 9000], [324, 404, -9000, 9000], [-9000, 9000, 196, 364], [-9000, 9000, 486, 656], [-9000, 9000, -100, 24],
    ];
    const overlaps = (a, b) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2];
    const areas = [
      // behind the field, getting taller toward the skyline
      { x0: -2700, x1: 2700, z0: -2000, z1: -104, faces: z => ['z1'], h: (x, z) => 70 + Math.min(1, (-z - 100) / 1500) * 290, grow: z => 1 + Math.min(1.2, -z / 1400) },
      // either side
      { x0: -2700, x1: -836, z0: -104, z1: 690, faces: () => ['x1', 'z1'], h: x => 56 + Math.min(1, (-x - 840) / 1300) * 200, grow: () => 1 },
      { x0: 836, x1: 2700, z0: -104, z1: 690, faces: () => ['x0', 'z1'], h: x => 56 + Math.min(1, (x - 840) / 1300) * 200, grow: () => 1 },
      // in front: only low ruins, so nothing gets between the camera and the fight
      { x0: -2700, x1: 2700, z0: 700, z1: 1300, faces: () => [], h: () => 22, low: true, grow: () => 1 },
      // behind the camera, for anyone who turns round
      { x0: -2700, x1: 2700, z0: 1420, z1: 2600, faces: () => ['z0'], h: () => 110, grow: () => 1.3 },
    ];
    for (const a of areas) {
      for (let z = a.z0; z < a.z1 - 40;) {
        const gz = a.grow(z), d = (a.low ? 44 + rnd() * 40 : 56 + rnd() * 70) * gz;
        for (let x = a.x0; x < a.x1 - 40;) {
          const w = (a.low ? 44 + rnd() * 50 : 56 + rnd() * 90) * gz, b = [x, Math.min(a.x1, x + w), z, Math.min(a.z1, z + d)];
          const cx = (b[0] + b[1]) / 2, cz = (b[2] + b[3]) / 2;
          if (rnd() > 0.12 && !avoid.some(v => overlaps(v, b))) {
            if (a.low) lowRuin(K, b, rnd);
            else ruinBackdrop(K, b[0], b[1], b[2], b[3], a.h(cx, cz) * (0.6 + rnd() * 0.7), a.faces(cz), rnd);
          }
          x += w + (24 + rnd() * 30) * gz;
        }
        z += d + (26 + rnd() * 30) * gz;
      }
    }
    // Landmark wrecks on the skyline: tall towers snapped in half, the top section slumped against the stump.
    for (const [x, z, w, h, lean] of [[-760, -620, 90, 300, 0.32], [420, -900, 110, 380, -0.28], [-1500, -300, 100, 260, 0.4], [1450, -520, 100, 300, -0.35], [-180, -1250, 120, 420, 0.22], [1250, 260, 90, 220, -0.45]]) {
      const col = BACKDROP[Math.floor(hash(x, z) * BACKDROP.length)], h1 = h * 0.55, h2 = h * 0.45, d = w * 0.9;
      ruinFacade(K, x - w / 2, x + w / 2, z - d / 2, z + d / 2, h1, col, ['z1', x < 0 ? 'x1' : 'x0'], rnd);
      const sx = Math.sin(lean) * h2 / 2, cy = h1 + Math.cos(lean) * h2 / 2 - 8;
      K.add('box', x - sx + (lean > 0 ? -w * 0.2 : w * 0.2), cy, z, w * 0.96, h2, d * 0.96, col, 0, 0, lean);
      for (let f = 1; f < h2 / 18; f++) {
        const y = f * 18 - h2 / 2;
        K.add('box', x - sx + (lean > 0 ? -w * 0.2 : w * 0.2) - Math.sin(lean) * y, cy + Math.cos(lean) * y, z + d * 0.48 + 0.8, w * 0.8, 7, 1, '#25262c', 0, 0, lean);
      }
      for (let i = 0; i < 6; i++) K.add('cyl', x + (hash(i, x) - 0.5) * w * 0.8, h1 + 4, z + (hash(z, i) - 0.5) * d * 0.8, 0.9, 16, 0.9, REBAR, (hash(i, 3) - 0.5), 0, (hash(3, i) - 0.5));
    }
    // The two blocks burning out at the edge of town (the fires sit on their roofs).
    ruinFacade(K, -1050, -930, -210, -90, 96, '#9e988e', ['z1', 'x1'], rnd);
    ruinFacade(K, 1000, 1120, 360, 480, 72, '#aaa498', ['x0', 'z1'], rnd);
    // The toppled tower's stump, snapped off and leaning the way it fell.
    K.add('box', -299, 50, -118, 70, 100, 84, TOWER);
    for (let y = 12; y < 96; y += 14) K.add('box', -299, y, -75.4, 60, 7, 1, '#25262c');
    for (let i = 0; i < 8; i++) K.add('box', -334 + hash(i, 5) * 70, 100 + hash(5, i) * 18, -118 + (hash(i, 7) - 0.3) * 80, 8 + hash(i, 9) * 10, 10 + hash(9, i) * 24, 8, TOWER, hash(i, 1) * 0.5, 0, hash(1, i) * 0.5);
    for (let i = 0; i < 8; i++) K.add('cyl', -330 + hash(i, 3) * 62, 104 + hash(3, i) * 10, -80 + hash(i, 4) * 6, 0.7, 16, 0.7, REBAR, 0.9 + hash(4, i) * 0.6, 0, (hash(i, 6) - 0.5) * 0.6);
  }

  // The Hero Association's headquarters on the skyline: a podium, a white tower with blue glass, wings, a crown
  // of top floors with the association's name lit up, an aerial with warning lights.
  function heroHQ(K, g, tick, api, X, Z) {
    const WH = '#e8ebee', GL = '#4f74a0', TR = '#c4c9cf';
    K.add('box', X, 45, Z, 460, 90, 340, TR);
    K.add('box', X, 30, Z + 171, 320, 40, 2, GL);
    K.add('box', X, 90 + 360, Z, 200, 720, 200, WH);
    for (const s of [-1, 1]) {
      K.add('box', X + s * 165, 90 + 230, Z + 10, 110, 460, 140, WH);
      K.add('box', X + s * 165, 90 + 460, Z + 10, 120, 10, 150, TR);
      for (let i = -1; i <= 1; i++) K.add('box', X + s * 165 + i * 30, 320, Z + 81.2, 12, 420, 1.6, GL);
    }
    for (let i = -2; i <= 2; i++) {
      K.add('box', X + i * 36, 450, Z + 101.2, 16, 680, 1.6, GL);
      K.add('box', X + 101.2, 450, Z + i * 36, 1.6, 680, 16, GL);
      K.add('box', X - 101.2, 450, Z + i * 36, 1.6, 680, 16, GL);
    }
    for (let i = 0; i < 70; i++) {
      const fx = Math.floor(hash(i, 1) * 5) - 2, y = 120 + Math.floor(hash(1, i) * 34) * 19;
      K.add('glow', X + fx * 36, y, Z + 103, 14, 8, 0.6, hash(i, i) < 0.5 ? '#ffe7b0' : '#cfe6ff');
    }
    K.add('box', X, 850, Z, 290, 80, 290, WH);
    K.add('box', X, 850, Z, 296, 34, 296, GL);
    K.add('box', X, 812, Z, 300, 6, 300, TR);
    K.add('box', X, 920, Z, 170, 60, 170, TR);
    K.add('cyl', X, 1060, Z, 5, 220, 5, '#8a8f96');
    sign(g, api, 'HERO ASSOCIATION', { fg: '#eaf6ff', stroke: '#2a4a7a', size: 130, cw: 1024 }, 280, 36, X, 850, Z + 149, 0, true);
    // The association's crest over the entrance.
    sign(g, api, 'H', { fg: '#ffffff', bg: '#2a5aa0', edge: '#e8c050', edgeW: 40, size: 200, cw: 256 }, 34, 34, X, 70, Z + 171.6, 0, true);
    const beacon = new THREE.MeshBasicMaterial({ color: '#ff3a2a', fog: false }), geo = new THREE.SphereGeometry(5, 8, 6);
    for (const [bx, by, bz] of [[X, 1172, Z], [X - 145, 892, Z - 145], [X + 145, 892, Z - 145], [X - 145, 892, Z + 145], [X + 145, 892, Z + 145]]) {
      const m = new THREE.Mesh(geo, beacon); m.position.set(bx, by, bz); g.add(m);
    }
    tick.push(clock => beacon.color.set(clock % 1.6 < 0.25 ? '#ff4a32' : '#3a0c0a'));
  }

  // Boros's ship hanging in the sky over the city: a vast dark hull ringed with spikes and lights, tendrils
  // trailing underneath, a glowing eye in its belly.
  function borosShip(g, tick) {
    const ship = new THREE.Group(), hull = new THREE.MeshLambertMaterial({ color: '#2f2939', emissive: '#120e1a' });
    const add = (geo, mat, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); ship.add(m); return m; };
    const sph = new THREE.SphereGeometry(1, 28, 16);
    add(sph, hull, 0, 0, 0, 640, 170, 640);
    add(sph, new THREE.MeshLambertMaterial({ color: '#3b3349', emissive: '#16101e' }), 0, 110, 0, 330, 170, 330);
    add(sph, new THREE.MeshLambertMaterial({ color: '#241f2c', emissive: '#0c0812' }), 0, -110, 0, 300, 150, 300);
    add(new THREE.CylinderGeometry(1, 1, 1, 36), hull, 0, 0, 0, 700, 30, 700);
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#7ff0ff', fog: false });
    const eye = add(new THREE.SphereGeometry(1, 16, 10), eyeMat, 0, -250, 0, 70, 40, 70);
    // Spikes round the rim and on top, tendrils underneath: one instanced mesh of cones.
    const cone = new THREE.ConeGeometry(1, 1, 8); cone.translate(0, 0.5, 0);
    const spikes = new THREE.InstancedMesh(cone, hull, 24 + 12 + 14);
    let k = 0;
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; setM(spikes, k++, Math.cos(a) * 600, 0, Math.sin(a) * 600, 30, 260 + (i % 3) * 60, 30, 0, -a, -PI / 2 - 0.25, 'YXZ'); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + 0.2; setM(spikes, k++, Math.cos(a) * 240, 180, Math.sin(a) * 240, 22, 200 + (i % 2) * 90, 22, 0, -a, -0.5, 'YXZ'); }
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, rr = 120 + (i % 3) * 110; setM(spikes, k++, Math.cos(a) * rr, -140, Math.sin(a) * rr, 16, 200 + (i % 4) * 70, 16, PI + (i % 2 ? 0.12 : -0.12), 0, 0); }
    ship.add(spikes);
    // Lights round the rim, chasing round.
    const n = 48, lights = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }), n);
    for (let i = 0; i < n; i++) { const a = i / n * TAU; setM(lights, i, Math.cos(a) * 655, 4, Math.sin(a) * 655, 13, 9, 13); }
    ship.add(lights);
    ship.position.set(-1150, 780, -2300);
    g.add(ship);
    ship.traverse(o => { o.frustumCulled = false; });
    tick.push(clock => {
      ship.position.y = 780 + Math.sin(clock * 0.23) * 22;
      ship.rotation.y = clock * 0.012;
      ship.rotation.z = Math.sin(clock * 0.17) * 0.02;
      for (let i = 0; i < n; i++) lights.setColorAt(i, C3.setHSL(0.5 + 0.35 * ((i % 2) ? 1 : 0), 0.9, 0.35 + 0.35 * Math.max(0, Math.sin(clock * 3 - i * 0.5))));
      lights.instanceColor.needsUpdate = true;
      eyeMat.color.setHSL(0.5, 0.95, 0.45 + Math.sin(clock * 1.4) * 0.15);
      eye.scale.set(70 + Math.sin(clock * 1.4) * 8, 40, 70 + Math.sin(clock * 1.4) * 8);
    });
  }

  // Power lines: concrete poles along the lane at the back and down both sides, sagging wires with crows on them.
  // One pole on the avenue has snapped; its live wire lies in the road and spits sparks.
  function powerLines(K, g, tick) {
    const POLE = '#8e8a84', WIRE = '#1a1a1e', perches = [];
    const pole = (x, z, alongX) => {
      K.add('cyl', x, 44, z, 1.7, 88, 1.7, POLE);
      for (const y of [82, 72]) K.add('box', x, y, z, alongX ? 2 : 28, 1.6, alongX ? 28 : 2, POLE);
      for (const o of [-11, 0, 11]) K.add('cyl', alongX ? x : x + o, 84.5, alongX ? z + o : z, 0.8, 3, 0.8, '#e8e4dc');
    };
    const wire = (ax, ay, az, bx, by, bz, sag) => {
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, my = (ay + by) / 2 - sag;
      for (const [px, py, pz, qx, qy, qz] of [[ax, ay, az, mx, my, mz], [mx, my, mz, bx, by, bz]]) {
        const dx = qx - px, dy = qy - py, dz = qz - pz, len = Math.hypot(dx, dy, dz);
        V3.set(dx, dy, dz).normalize(); Q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V3); E.setFromQuaternion(Q);
        K.add('cyl', (px + qx) / 2, (py + qy) / 2, (pz + qz) / 2, 0.45, len, 0.45, WIRE, E.x, E.y, E.z);
      }
      return [mx, my, mz];
    };
    // The lane at the back.
    const xs = [];
    for (let x = -780; x <= 780; x += 130) xs.push(x);
    xs.forEach(x => pole(x, -40, false));
    for (let i = 0; i + 1 < xs.length; i++) for (const o of [-11, 0, 11]) {
      const m = wire(xs[i] + o * 0, 86, -40 + o, xs[i + 1], 86, -40 + o, 7);
      if (o === 0 && i % 2 === 0) perches.push(m);
    }
    for (let i = 0; i + 1 < xs.length; i++) wire(xs[i], 72, -40, xs[i + 1], 72, -40, 5);
    // Down both sides of the field.
    for (const sx of [-790, 790]) {
      const zs = [40, 170, 300, 430, 560];
      zs.forEach(z => pole(sx, z, true));
      for (let i = 0; i + 1 < zs.length; i++) for (const o of [-11, 11]) wire(sx + o, 86, zs[i], sx + o, 86, zs[i + 1], 6);
      wire(sx, 86, -40, sx, 86, 40, 6);
    }
    // A transformer on one pole.
    K.add('cyl', -260, 62, -34, 6, 14, 6, '#6a7078');
    // The snapped pole on the avenue: the stump stands at the kerb, the top lies across the road, a wire dangles
    // from the stump to the ground, live.
    K.add('cyl', 236, 26, 202, 1.8, 52, 1.8, POLE);
    for (let i = 0; i < 5; i++) K.add('box', 236 + (hash(i, 3) - 0.5) * 4, 53, 202 + (hash(3, i) - 0.5) * 4, 3, 4, 2, POLE, hash(i, 1), hash(1, i), 0.5);
    K.add('cyl', 236 + 18, 2, 202 + 40, 1.8, 74, 1.8, POLE, PI / 2, 0, -0.42);
    K.add('box', 272, 2, 272, 28, 1.6, 2, POLE, 0, 0.42, 0);
    const tip = [250, 1.4, 268];
    wire(236, 50, 202, 246, 18, 236, 2);
    wire(246, 18, 236, tip[0], tip[1], tip[2], 0);
    // Crows perched on the wires.
    const crow = (x, y, z, ry) => {
      K.add('box', x, y + 3, z, 7, 4, 3.4, '#141216', 0, ry, 0.25);
      K.add('sphere', x + Math.cos(ry) * 3.6, y + 6, z - Math.sin(ry) * 3.6, 2, 2, 2, '#141216');
      K.add('box', x - Math.cos(ry) * 5, y + 1.5, z + Math.sin(ry) * 5, 5, 0.8, 2.4, '#141216', 0, ry, -0.4);
    };
    perches.forEach(([x, y, z], i) => { crow(x - 6, y - 0.4, z, i % 2 ? 0 : PI); if (i % 3 === 0) crow(x + 9, y + 0.4, z, PI); });
    crow(236, 54, 202, 0.6);
    return [{ x: tip[0], y: tip[1] + 1, z: tip[2], min: 0.5, max: 2.2 }, { x: -260, y: 70, z: -34, min: 3, max: 8 }];
  }

  // Sparks: bursts that fly up and bounce off the road, with a blue-white flash that lights the street.
  function sparks(g, tick, sources) {
    const N = 64, mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), N);
    for (let i = 0; i < N; i++) mesh.setColorAt(i, C3.set(i % 3 ? '#bfe6ff' : '#fff0a0'));
    mesh.frustumCulled = false; g.add(mesh);
    const P = Array.from({ length: N }, () => ({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1 }));
    const light = new THREE.PointLight('#9fd6ff', 0, 300, 2); g.add(light);
    const flashMat = new THREE.MeshBasicMaterial({ color: '#e4f6ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const flash = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), flashMat); g.add(flash);
    const timers = sources.map((s, i) => 0.4 + i), fl = sources.map(() => 0);
    let last = 0, next = 0;
    tick.push(clock => {
      const dt = Math.min(0.05, Math.max(0, clock - last)); last = clock;
      let best = -1;
      sources.forEach((s, j) => {
        if ((timers[j] -= dt) <= 0) {
          timers[j] = s.min + Math.random() * (s.max - s.min) * (Math.random() < 0.3 ? 0.15 : 1);
          for (let b = 0, nb = 8 + Math.floor(Math.random() * 12); b < nb; b++) {
            const p = P[next++ % N], a = Math.random() * TAU, sp = 30 + Math.random() * 130;
            Object.assign(p, { x: s.x, y: s.y, z: s.z, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 50 + Math.random() * 170, life: 0.25 + Math.random() * 0.6 });
            p.max = p.life;
          }
          fl[j] = 1;
        }
        fl[j] *= Math.pow(0.002, dt);
        if (best < 0 || fl[j] > fl[best]) best = j;
      });
      P.forEach((p, i) => {
        if (p.life > 0) {
          p.life -= dt; p.vy -= 700 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          if (p.y < 0.6) { p.y = 0.6; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; }
        }
        const s = p.life > 0 ? 0.6 + 1.4 * p.life / p.max : 0.001;
        setM(mesh, i, p.x, p.y, p.z, s, s, s);
      });
      mesh.instanceMatrix.needsUpdate = true;
      const s = sources[best], f = fl[best];
      light.position.set(s.x, s.y + 12, s.z); light.intensity = f * 2.4;
      flash.position.set(s.x, s.y, s.z); flash.scale.setScalar(2 + f * 9); flashMat.opacity = Math.min(0.95, f * 1.2);
    });
  }

  // Street lamps: most dead, heads bent or smashed; one by Saitama's corner still flickers on and off.
  function lamps(K, g, tick) {
    const POST = '#55565c';
    const lamp = (x, z, dir, bent) => {
      K.add('cyl', x, 30, z, 1.2, 60, 1.2, POST, bent ? 0.12 * dir : 0, 0, bent ? 0.1 : 0);
      K.add('box', x, 60, z + dir * 6, 2, 1.4, 12, POST, bent ? 0.4 : 0, 0, 0);
      K.add('box', x, 58.6, z + dir * 11, 5, 2, 7, '#3a3b40', bent ? 0.6 : 0, 0, 0);
    };
    for (const [x, z, dir, bent] of [[-640, 204, 1, 0], [-260, 354, -1, 1], [120, 354, -1, 0], [480, 204, 1, 1], [640, 354, -1, 0], [-520, 354, -1, 1], [300, 489, -1, 0], [-620, 150, 1, 1]]) lamp(x, z, dir, bent);
    // The one that still works, after a fashion.
    const LX = -92, LZ = 198;
    K.add('cyl', LX, 32, LZ, 1.3, 64, 1.3, POST);
    K.add('box', LX, 64, LZ + 7, 2, 1.4, 14, POST);
    K.add('box', LX, 62.4, LZ + 13, 6, 2.4, 8, '#3a3b40');
    const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffe2a8' });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(2.6, 10, 8), bulbMat); bulb.position.set(LX, 60.6, LZ + 13); g.add(bulb);
    const beamMat = new THREE.MeshBasicMaterial({ color: '#ffd89a', transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const beamGeo = new THREE.ConeGeometry(34, 60, 20, 1, true); beamGeo.translate(0, -30, 0);
    const beam = new THREE.Mesh(beamGeo, beamMat); beam.position.set(LX, 60, LZ + 13); g.add(beam);
    const light = new THREE.PointLight('#ffc98a', 1.2, 300, 1.7); light.position.set(LX, 56, LZ + 13); g.add(light);
    let state = 1, until = 0;
    tick.push(clock => {
      if (clock > until || clock < until - 20) {
        const r = Math.random();
        if (state === 1) { state = r < 0.7 ? 2 : 0; until = clock + (state === 2 ? 0.5 + Math.random() * 1.2 : 0.4 + Math.random() * 2.2); }
        else { state = 1; until = clock + 1.2 + Math.random() * 5; }
      }
      const on = state === 1 || (state === 2 && Math.sin(clock * 47) * Math.sin(clock * 13.7) > 0.1);
      const k = on ? 0.88 + Math.sin(clock * 90) * 0.04 : 0.04;
      bulbMat.color.setRGB(1 * k + 0.2 * (1 - k), 0.88 * k + 0.18 * (1 - k), 0.65 * k + 0.16 * (1 - k));
      light.intensity = 1.25 * k; beamMat.opacity = 0.09 * k;
    });
  }

  // Crows wheeling over the ruins.
  function crows(g, tick) {
    const n = 18, mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: '#151317' }), n * 5);
    mesh.frustumCulled = false; g.add(mesh);
    const C = Array.from({ length: n }, (_, i) => ({ cx: -260 + (i % 3) * 200, cz: 60 + (i % 4) * 70, r: 160 + (i * 53) % 320, y: 170 + (i * 37) % 170, w: (0.2 + (i % 5) * 0.05) * (i % 4 ? 1 : -1), ph: i * 1.7 }));
    tick.push(clock => {
      C.forEach((c, i) => {
        const a = c.ph + clock * c.w, sg = Math.sign(c.w), x = c.cx + Math.cos(a) * c.r, z = c.cz + Math.sin(a) * c.r * 0.7;
        const tx = -Math.sin(a) * sg, tz = Math.cos(a) * 0.7 * sg, yaw = Math.atan2(-tz, tx), bank = -sg * 0.3;
        const y = c.y + Math.sin(clock * 0.7 + c.ph) * 14, glide = 0.5 + 0.5 * Math.sin(clock * 0.8 + c.ph), flap = Math.sin(clock * 11 + c.ph) * 0.65 * glide + 0.1;
        setM(mesh, i * 5, x, y, z, 12, 3.2, 3.8, bank, yaw, 0, 'YXZ');
        setM(mesh, i * 5 + 1, x + Math.cos(yaw) * 7, y + 0.8, z - Math.sin(yaw) * 7, 3.6, 3, 3, bank, yaw, 0, 'YXZ');
        setM(mesh, i * 5 + 2, x - Math.cos(yaw) * 8, y + 0.3, z + Math.sin(yaw) * 8, 6, 0.5, 5, bank, yaw, 0, 'YXZ');
        for (const s of [-1, 1]) {
          V3.set(0, 0, s * 7).applyEuler(E.set(s * flap + bank, yaw, 0, 'YXZ'));
          setM(mesh, i * 5 + (s > 0 ? 3 : 4), x + V3.x, y + V3.y, z + V3.z, 7, 0.5, 12, s * flap + bank, yaw, 0, 'YXZ');
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  }

  // Dust: motes drifting east on the wind, low clouds of it rolling down the streets, a few newspapers tumbling along.
  function dust(g, tick) {
    const n = 800, base = new Float32Array(n * 3), pos = new Float32Array(n * 3), r = vrng(41);
    for (let i = 0; i < n; i++) { base[i * 3] = r() * 3200; base[i * 3 + 1] = 3 + r() * r() * 170; base[i * 3 + 2] = -500 + r() * 1400; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#d8c2a0', size: 2.6, transparent: true, opacity: 0.4, depthWrite: false }));
    pts.frustumCulled = false; g.add(pts);
    const m = 10, puff = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshLambertMaterial({ color: '#c8ab88', transparent: true, opacity: 0.12, depthWrite: false }), m * 3);
    puff.frustumCulled = false; g.add(puff);
    const D = Array.from({ length: m }, (_, i) => ({ x: i * 420, z: [280, -40, 571, 280, 170, 430][i % 6] + (r() - 0.5) * 60, s: 50 + r() * 70, v: 22 + r() * 18 }));
    const pn = 7, paper = new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 12), new THREE.MeshLambertMaterial({ color: '#e6e0d0', side: THREE.DoubleSide }), pn);
    paper.frustumCulled = false; g.add(paper);
    const PP = Array.from({ length: pn }, (_, i) => ({ x: i * 330, z: 226 + (i * 47) % 116, v: 36 + (i % 3) * 16, ph: i * 2.1 }));
    tick.push(clock => {
      for (let i = 0; i < n; i++) {
        pos[i * 3] = ((base[i * 3] + clock * (24 + (i % 9) * 6)) % 3200) - 1600;
        pos[i * 3 + 1] = base[i * 3 + 1] + Math.sin(clock * 1.3 + i) * 6;
        pos[i * 3 + 2] = base[i * 3 + 2] + Math.sin(clock * 0.4 + i * 0.7) * 20;
      }
      geo.attributes.position.needsUpdate = true;
      D.forEach((d, i) => {
        const x = ((d.x + clock * d.v) % 4200) - 2100;
        for (let k = 0; k < 3; k++) setM(puff, i * 3 + k, x + (k - 1) * d.s * 0.8, d.s * (0.25 + (k % 2) * 0.15), d.z + (k - 1) * 14, d.s * (k === 1 ? 1.2 : 0.85), d.s * 0.45, d.s * 0.8);
      });
      puff.instanceMatrix.needsUpdate = true;
      PP.forEach((p, i) => {
        const x = ((p.x + clock * p.v) % 2300) - 1150, hop = Math.abs(Math.sin(clock * 1.7 + p.ph));
        setM(paper, i, x, 1.5 + hop * hop * 20, p.z + Math.sin(clock * 0.5 + p.ph) * 26, 1, 1, 1, clock * 3.1 + p.ph, clock * 1.3, clock * 2.2 + p.ph);
      });
      paper.instanceMatrix.needsUpdate = true;
    });
  }

  // The supermarket's sign and its big SALE banner; flags and abandoned trolleys out front; the town sign.
  function signs(K, g, env, api) {
    const mk = (env.blocks || []).find(b => b[5] === 'opm_market');
    if (mk) {
      const [x0, x1, , z1, h] = mk, w = x1 - x0, cx = (x0 + x1) / 2;
      sign(g, api, 'SUPERMARKET', { fg: '#fff6e6', size: 150, cw: 1024 }, w * 0.62, 7.6, cx, h - 4.4, z1 + 1.6);
      sign(g, api, 'SALE!', { fg: RED, bg: YELLOW, edge: RED, edgeW: 28, stroke: '#ffffff', size: 300, cw: 1024 }, 96, 18, cx + w * 0.18, 12, z1 + 3.4);
      for (const dx of [-18, 22]) K.add('box', cx + w * 0.18 + dx * 2.3, 21.7, z1 + 3, 0.5, 1.8, 0.5, '#2a2a30');
      sign(g, api, ['-50%', 'TODAY'], { fg: ['#ffffff', YELLOW], bg: RED, size: [190, 120], cw: 512, ch: 512 }, 16, 16, x0 + 30, 11, z1 + 1.2);
      for (let i = 0; i < 6; i++) {
        const fx = x0 + 18 + i * (w - 36) / 5;
        K.add('cyl', fx, 15, z1 + 9, 0.5, 30, 0.5, '#d8d8d8');
        K.add('box', fx + 3.2, 17, z1 + 9, 6, 22, 0.4, i % 2 ? RED : YELLOW, 0, 0, i === 3 ? 0.25 : 0);
        K.add('box', fx + 3.2, 27.4, z1 + 9, 6.4, 1, 0.5, '#d8d8d8');
      }
      // A big SALE banner laid out across the roof (it's the first thing anyone flying over sees), and trolleys left out front.
      const roof = signTexture(api, 1024, 320, textPaint('SALE', { fg: RED, bg: YELLOW, edge: RED, edgeW: 30, stroke: '#ffffff', size: 260 }));
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.62, w * 0.62 * 0.3), new THREE.MeshLambertMaterial({ map: roof }));
      banner.rotation.set(-PI / 2, 0, -0.04); banner.position.set(cx - w * 0.06, h + 0.45, (mk[2] + z1) / 2 + 8); banner.receiveShadow = true; g.add(banner);
      for (let i = 0; i < 5; i++) {
        const tx = x0 + 20 + hash(i, 4) * (w - 40), tz = z1 + 12 + hash(4, i) * 30, ry = hash(i, 8) * TAU, tip = i === 2;
        const P = frame(K, tx, tz, ry, 0, 0, false, 0);
        if (tip) { P('box', 0, 3, 0, 8, 5.4, 0.5, '#a9b2ba'); P('box', 0, 3, 3, 8, 0.5, 6, '#a9b2ba'); continue; }
        P('box', 0, 6.4, 0, 8, 4.6, 5.4, '#a9b2ba'); P('box', 0, 6.4, 0, 7, 3.6, 4.4, '#5a5e64');
        P('box', -4.6, 8.6, 0, 0.6, 0.6, 5.4, RED); P('box', 0, 2.2, 0, 7, 0.4, 3.6, '#a9b2ba');
        for (const [wx, wz] of [[-3, -2], [3, -2], [-3, 2], [3, 2]]) P('box', wx, 0.8, wz, 1.2, 1.6, 0.6, '#2a2a2e');
      }
    }
    // The town sign at the corner of the field, and an evacuation notice on a barrier.
    for (const px of [-806, -742]) K.add('cyl', px, 22, 600, 1.2, 44, 1.2, '#7a7e84');
    sign(g, api, ['CITY Z', 'EVACUATED  •  MONSTER ZONE'], { fg: ['#ffffff', '#ffe08a'], bg: '#1f6b45', edge: '#ffffff', edgeW: 16, size: [190, 70], cw: 1024, ch: 384 }, 84, 31, -774, 46, 601);
    K.add('box', -774, 46, 600.2, 84, 31, 0.8, '#3a3e44');
    for (const [bx, bz, ry] of [[-364, 600, 0], [364, 600, 0], [-364, -76, 0], [364, -76, 0]]) {
      for (let i = 0; i < 5; i++) K.add('box', bx - 20 + i * 10, 9, bz, 10, 4, 1.2, i % 2 ? '#f4f0e6' : '#d8342a', 0, ry, 0);
      for (const sx of [-24, 24]) K.add('box', bx + sx, 6, bz, 1.4, 12, 6, '#5a5a60');
    }
    sign(g, api, ['KEEP OUT', 'HERO ASSOCIATION'], { fg: ['#1a1a1a', '#1a1a1a'], bg: '#f2d23a', size: [170, 90], cw: 1024, ch: 384 }, 30, 11, 364, 18, 601);
    // Traffic cones knocked about.
    for (const [cx, cz, tip] of [[-372, 210, 0], [-352, 214, 1], [356, 350, 0], [380, 346, 1], [-20, 490, 1], [10, 194, 0]]) {
      K.add('cone', cx, tip ? 2.4 : 0, cz, 3, 10, 3, '#e8682a', tip ? PI / 2 : 0, cx, 0);
      if (!tip) K.add('box', cx, 0.5, cz, 7, 1, 7, '#2a2a2e');
    }
  }

  // Frustum culling: the kit's instanced meshes span the whole map, so never cull them by their origin.
  function noCull(g, tick) {
    let done = false;
    tick.push(() => { if (done) return; done = true; g.traverse(o => { if (o.isInstancedMesh) o.frustumCulled = false; }); });
  }

  DISTRICT_PROPS.opm_cityz = (K, g, L, env, rnd, tick, api) => {
    noCull(g, tick);
    cityDecals(g, L, api);
    roads(g, api);
    backdrop(K, rnd);
    heroHQ(K, g, tick, api, 860, -1650);
    borosShip(g, tick);
    sparks(g, tick, powerLines(K, g, tick));
    lamps(K, g, tick);
    crows(g, tick);
    dust(g, tick);
    signs(K, g, env, api);
  };

  // The field: cracked asphalt streets between paved lots, kerbs and pavements.
  GROUND_PAINT.opm_cityz = (x, w, h, r) => {
    x.save();
    x.setTransform(w / (FIELD_X * 2 + 180), 0, 0, h / (FIELD_Z + 180), (FIELD_X + 90) * w / (FIELD_X * 2 + 180), 90 * h / (FIELD_Z + 180));
    const rect = (x0, x1, z0, z1, c) => { x.fillStyle = c; x.fillRect(x0, z0, x1 - x0, z1 - z0); };
    rect(-900, 900, -100, 700, '#57524c');
    rect(-810, 810, 14, 154, '#67625b'); rect(-810, 810, 356, 492, '#67625b');
    rect(-58, 58, 2, 80, '#757068');
    const tar = '#4a4744';
    rect(-900, 900, -100, 14, tar); rect(-900, 900, 154, 202, tar); rect(-900, 900, 210, 350, tar); rect(-900, 900, 492, 700, tar);
    rect(-392, -336, -100, 700, tar); rect(336, 392, -100, 700, tar);
    rect(-900, 900, 202, 210, '#86807a'); rect(-900, 900, 350, 358, '#86807a');
    x.strokeStyle = 'rgba(40,36,34,0.35)'; x.lineWidth = 1;
    for (const [z0, z1] of [[14, 154], [356, 492]]) {
      for (let px = -810; px < 810; px += 16) { x.beginPath(); x.moveTo(px, z0); x.lineTo(px, z1); x.stroke(); }
      for (let pz = z0; pz < z1; pz += 16) { x.beginPath(); x.moveTo(-810, pz); x.lineTo(810, pz); x.stroke(); }
    }
    x.restore();
    for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,250,240' : '0,0,0'},${r() * 0.08})`; x.fillRect(r() * w, r() * h, 1 + r() * 1.5, 1 + r() * 1.5); }
    for (let i = 0; i < 30; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '120,104,84' : '30,28,26'},${0.08 + r() * 0.1})`; x.beginPath(); x.arc(r() * w, r() * h, 4 + r() * 14, 0, TAU); x.fill(); }
  };

  // ---------- the Monster Association's lair ----------
  const ROCK = ['#3a3340', '#2f2a35', '#443b4b', '#36303c', '#4b4152'];
  const SHROOM = ['#5ff2c8', '#a27aff', '#c8ff6a', '#ff7ad8'];
  // Glowing fungus: a cluster of little caps on stalks.
  function fungus(K, x, y, z, n, s, seed) {
    for (let i = 0; i < n; i++) {
      const a = hash(i, seed) * TAU, rr = hash(seed, i) * 6 * s, hh = (2 + hash(i * 3, seed) * 5) * s, col = SHROOM[Math.floor(hash(seed, i * 7) * SHROOM.length)];
      K.add('cyl', x + Math.cos(a) * rr, y + hh / 2, z + Math.sin(a) * rr, 0.5 * s, hh, 0.5 * s, '#cfc6b8');
      K.add('glowBall', x + Math.cos(a) * rr, y + hh, z + Math.sin(a) * rr, 2 * s, 1 * s, 2 * s, col);
    }
  }
  BLOCK_STYLES.opm_ledge = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h / 2, cz, w, h, d, '#3b3442');
    K.add('box', cx, h - 1.5, cz, w - 2, 3, d - 2, '#4a4152');
    const lumps = Math.ceil((w + d) / 30);
    for (let i = 0; i < lumps; i++) {
      const u = (i + 0.5) / lumps, s = h * (0.35 + hash(i, x0) * 0.3);
      for (const [px, pz, sx, sz] of [[x0 + w * u, z1, s * 1.4, s * 0.6], [x0 + w * u, z0, s * 1.4, s * 0.6], [x0, z0 + d * u, s * 0.6, s * 1.4], [x1, z0 + d * u, s * 0.6, s * 1.4]]) {
        K.add('rock', px, s * 0.55, pz, sx, s, sz, pick(ROCK, px, pz), hash(px, i), hash(i, pz) * 3, 0);
      }
    }
    for (let i = 0; i < 4; i++) fungus(K, x0 + w * hash(i, z0), hash(z1, i) < 0.5 ? h : 0, hash(i, x1) < 0.5 ? z0 - 2 : z1 + 2, 4, 1.1, x0 + i * 13);
    for (let i = 0; i < 3; i++) K.add('cone', x0 + 6 + (w - 12) * hash(i, z0 + 5), h, z0 + 6 + (d - 12) * hash(x0 + 5, i), 3, 6 + hash(i, i) * 6, 3, '#4f4658');
  };
  // Orochi's dais: carved black stone with glowing lines, skulls along its edge, braziers either side.
  BLOCK_STYLES.opm_dais = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h / 2, cz, w, h, d, '#26202c');
    K.add('box', cx, h - 1, cz, w + 3, 2, d + 3, '#3a3242');
    K.add('box', cx, 2, cz, w + 6, 4, d + 6, '#1e1a22');
    for (let i = 0; i < 9; i++) {
      const x = x0 + 10 + i * (w - 20) / 8;
      K.add('box', x, h / 2, z1 + 1.2, 6, h - 4, 2.4, '#322a38');
      if (i % 2) K.add('glow', x, h / 2, z1 + 2.6, 1.2, h - 8, 0.4, '#a27aff');
      K.add('sphere', x, h + 2.4, z1 - 2, 2.6, 2.4, 2.6, '#e8e0cc');
      K.add('box', x, h + 1.8, z1 + 0.4, 2.4, 1, 0.6, '#2a2026');
    }
    K.add('glow', cx, h - 4, z1 + 2.7, w - 12, 0.8, 0.4, '#a27aff');
  };
  // The throne: a towering seat of black bone, horned, its eyes glowing.
  BLOCK_STYLES.opm_throne = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const BONE = '#d8ceb6', DARKB = '#8e826f';
    K.add('box', cx, h / 2, cz, w, h, d, '#3e3548');
    K.add('box', cx, h - 1, cz, w + 2, 2, d + 2, '#5c5068');
    for (let k = 0; k < 3; k++) K.add('box', cx, 24 + (k + 0.5) * (h - 24) / 3, z1 + 4 + (2 - k) * 6, 30, (h - 24) / 3 * (k + 1) / 3 + 2, 6, '#4a4054');
    // The seat and its towering back, built of bone, a ring of violet light behind it.
    K.add('box', cx, h + 7, z0 + 16, 34, 14, 18, DARKB);
    K.add('box', cx, h + 14.5, z0 + 17, 30, 1.4, 15, '#6a2a4a');
    K.add('box', cx, h + 48, z0 + 6, 40, 84, 8, BONE);
    for (let i = 0; i < 6; i++) K.add('cyl', cx + (i - 2.5) * 6.6, h + 48, z0 + 10.4, 1.5, 78, 1.5, DARKB);
    for (const sd of [-1, 1]) {
      K.add('box', cx + sd * 20, h + 14, z0 + 16, 6, 14, 22, BONE);
      K.add('sphere', cx + sd * 20, h + 21, z0 + 26, 4, 4, 4, BONE);
      K.add('cone', cx + sd * 16, h + 88, z0 + 6, 5, 44, 5, BONE, 0, 0, -sd * 0.45);
      K.add('cone', cx + sd * 24, h + 64, z0 + 6, 4, 34, 4, BONE, 0, 0, -sd * 0.95);
      K.add('glowBall', cx + sd * 4.5, h + 84, z0 + 15.5, 2.6, 2, 1, '#ff3a5a');
    }
    K.add('sphere', cx, h + 84, z0 + 9, 13, 14, 8, BONE);
    K.add('box', cx, h + 77, z0 + 15.6, 10, 3, 1, '#2a2026');
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; K.add('glow', cx + Math.cos(a) * 40, h + 52 + Math.sin(a) * 40, z0 + 1.4, 9, 3, 1, '#b48aff', 0, 0, a + PI / 2); }
  };
  // A clump of stalagmites on a rocky mound.
  BLOCK_STYLES.opm_spire = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('rock', cx, h * 0.5, cz, w * 0.6, h * 0.56, d * 0.6, pick(ROCK, x0, z0), hash(x0, z1) * 3, hash(z0, x1) * 3, 0);
    K.add('box', cx, h * 0.45, cz, w * 0.8, h * 0.9, d * 0.8, '#3a3340', 0, hash(x1, z1), 0);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU + hash(i, x0), rr = i ? w * 0.28 : 0, hh = h * (i ? 0.6 + hash(i, z0) * 0.6 : 1.7);
      K.add('cone', cx + Math.cos(a) * rr, h * (i ? 0.6 : 0.8), cz + Math.sin(a) * rr, (i ? 5 : 8) + hash(z1, i) * 3, hh, (i ? 5 : 8) + hash(z1, i) * 3, i % 2 ? '#4f4658' : '#463d4f');
    }
    fungus(K, x1 + 2, 0, cz, 4, 1, x0 + z0);
  };
  // The roof of a building swallowed by the cavern, poking up through the floor.
  BLOCK_STYLES.opm_sunken = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, wall = pick(CONCRETE, x0, z0);
    K.add('box', cx, h / 2, cz, w, h, d, shade(wall, 0.62));
    for (const fz of [z0 - 0.5, z1 + 0.5]) for (let x = x0 + 8; x < x1 - 4; x += 15) K.add('box', x + 3, h * 0.55, fz, 7, 6, 0.8, hash(x, fz) > 0.6 ? '#ffd27a' : '#141218');
    for (const [px, pz, sx, sz] of [[cx, z0 + 1, w, 2], [cx, z1 - 1, w, 2], [x0 + 1, cz, 2, d], [x1 - 1, cz, 2, d]]) K.add('box', px, h + 1.5, pz, sx, 3, sz, shade(wall, 0.5));
    K.add('box', cx + w * 0.2, h + 4, cz, 8, 8, 8, shade(wall, 0.5));
    for (let i = 0; i < Math.ceil((w + d) / 12); i++) {
      const side = i % 4, u = hash(i, x0), s = 4 + hash(z0, i) * 7;
      K.add('rock', side < 2 ? x0 + u * w : side === 2 ? x0 - 2 : x1 + 2, s * 0.3, side < 2 ? (side ? z1 + 2 : z0 - 2) : z0 + u * d, s * 1.5, s * 0.7, s * 1.2, pick(ROCK, i, z1), u * 3, u, 0);
    }
  };

  // Flames that burn green, for braziers.
  function greenFires(g, tick, list) {
    const per = 10, mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }), list.length * per);
    for (let i = 0; i < list.length * per; i++) mesh.setColorAt(i, C3.set(['#7dff9a', '#3ad8a0', '#d8ff7a'][i % 3]));
    mesh.frustumCulled = false; g.add(mesh);
    const lights = list.filter(f => f[3]).map(([x, y, z]) => { const l = new THREE.PointLight('#5affb0', 1, 420, 1.6); l.position.set(x, y + 24, z); g.add(l); return l; });
    tick.push(clock => {
      list.forEach(([x, y, z, , s = 1], i) => {
        for (let k = 0; k < per; k++) {
          const ph = (clock * 1.4 + k / per + i * 0.31) % 1, sc = (9 - ph * 7) * s * (0.8 + 0.3 * Math.sin(clock * 10 + k));
          setM(mesh, i * per + k, x + Math.sin(k * 2.3 + clock) * 5 * s, y + 4 + ph * 34 * s, z + Math.cos(k * 1.9) * 5 * s, sc, sc * 1.5, sc);
        }
      });
      lights.forEach((l, i) => { l.intensity = 0.95 + Math.sin(clock * 9 + i * 2) * 0.2 + Math.sin(clock * 21 + i) * 0.1; });
      mesh.instanceMatrix.needsUpdate = true;
    });
  }

  // Gyoro Gyoro: a giant eye set in the cavern wall over the throne, looking about and blinking.
  function giantEye(g, tick, X, Y, Z, R) {
    const grp = new THREE.Group(); grp.position.set(X, Y, Z); g.add(grp);
    grp.add(new THREE.Mesh(new THREE.SphereGeometry(R, 32, 20), new THREE.MeshLambertMaterial({ color: '#e6dccb', emissive: '#2a1a20' })));
    const look = new THREE.Group(); grp.add(look);
    const disc = (r, col, z) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({ color: col })); m.position.z = z; look.add(m); return m; };
    const iris = disc(R * 0.42, '#c0244a', R * 0.985);
    disc(R * 0.3, '#ff6a3a', R * 0.99);
    disc(R * 0.17, '#0a0408', R * 0.995);
    disc(R * 0.05, '#ffffff', R * 1.0).position.set(R * 0.08, R * 0.09, R * 1.0);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * TAU, v = new THREE.Mesh(new THREE.BoxGeometry(R * 0.5, 1.6, 1.6), new THREE.MeshLambertMaterial({ color: '#b8303a' }));
      v.position.set(Math.cos(a) * R * 0.62, Math.sin(a) * R * 0.62, R * 0.8); v.rotation.z = a; v.lookAt(Math.cos(a) * R * 2, Math.sin(a) * R * 2, R * 0.2); grp.add(v);
    }
    const lidMat = new THREE.MeshLambertMaterial({ color: '#4a3048', side: THREE.DoubleSide });
    const upper = new THREE.Mesh(new THREE.SphereGeometry(R * 1.05, 32, 12, 0, TAU, 0, PI / 2), lidMat), lower = new THREE.Mesh(new THREE.SphereGeometry(R * 1.05, 32, 12, 0, TAU, PI / 2, PI / 2), lidMat);
    grp.add(upper, lower);
    let tx = 0, ty = 0, cx = 0, cy = 0, nextLook = 0, nextBlink = 3;
    tick.push((clock, cam) => {
      if (clock > nextLook || clock < nextLook - 30) {
        nextLook = clock + 0.8 + Math.random() * 2.5;
        if (cam && Math.random() < 0.35) { V3.copy(cam.position).sub(grp.position).normalize(); tx = Math.atan2(V3.x, V3.z); ty = Math.asin(V3.y) * -1; }
        else { tx = (Math.random() - 0.5) * 1.1; ty = (Math.random() - 0.1) * 0.6; }
      }
      cx += (tx - cx) * 0.12; cy += (ty - cy) * 0.12;
      look.rotation.set(cy, cx, 0, 'YXZ');
      if (clock > nextBlink + 0.35 || clock < nextBlink - 30) nextBlink = clock + 2 + Math.random() * 5;
      const bl = clock > nextBlink ? Math.sin((clock - nextBlink) / 0.35 * PI) : 0;
      upper.rotation.x = -0.55 + bl * 1.25; lower.rotation.x = 0.75 - bl * 1.35;
      iris.material.color.setHSL(0.96, 0.7, 0.42 + Math.sin(clock * 2) * 0.05);
    });
  }

  DISTRICT_PROPS.opm_lair = (K, g, L, env, rnd, tick, api) => {
    noCull(g, tick);
    // The cavern walls: heaps of rock all round, taller behind and to the sides, low in front; buildings of the
    // buried city sticking out of them at angles.
    const ring = (x0, x1, z0, z1, s0, s1, n) => {
      for (let i = 0; i < n; i++) {
        const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0), s = s0 + rnd() * (s1 - s0);
        K.add('rock', x, s * 0.35, z, s * (1 + rnd() * 0.6), s * (0.8 + rnd() * 0.9), s, ROCK[i % ROCK.length], rnd() * 3, rnd() * 3, rnd() * 3);
      }
    };
    ring(-2400, 2400, -900, -300, 90, 240, 110);
    ring(-2700, 2700, -1900, -900, 260, 560, 46);
    ring(-2400, -950, -300, 900, 100, 300, 50);
    ring(950, 2400, -300, 900, 100, 300, 50);
    ring(-2400, 2400, 760, 1100, 8, 24, 30);
    ring(-2400, 2400, 1500, 2600, 200, 460, 50);
    for (const [x, y, z, w, h, d, rx, rz] of [[-620, 120, -260, 120, 260, 110, 0.2, 0.35], [520, 90, -300, 140, 220, 120, -0.15, -0.4], [-1040, 80, 260, 120, 240, 120, 0.1, -0.5], [1080, 60, 120, 130, 200, 110, -0.25, 0.45], [200, 160, -420, 110, 280, 100, 0.3, 0.1]]) {
      const col = pick(CONCRETE, x, z);
      K.add('box', x, y, z, w, h, d, shade(col, 0.6), rx, 0, rz);
      for (let f = -2; f <= 2; f++) K.add('box', x - Math.sin(rz) * f * 40, y + Math.cos(rz) * f * 40, z + d / 2 + 1, w * 0.84, 8, 1, f === 1 ? '#ffd27a' : '#141218', rx, 0, rz);
    }
    // Stalactites from the ceiling far overhead, and the ceiling itself.
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshLambertMaterial({ color: '#141018', side: THREE.DoubleSide }));
    ceil.rotation.x = PI / 2; ceil.position.set(0, 1250, 280); g.add(ceil);
    for (let i = 0; i < 90; i++) {
      const a = rnd() * TAU, dd = 900 + rnd() * 2400, x = Math.cos(a) * dd * 1.2, z = 280 + Math.sin(a) * dd, hh = 120 + rnd() * 380;
      K.add('cone', x, 1250, z, 20 + rnd() * 50, hh, 20 + rnd() * 50, ROCK[i % ROCK.length], PI, 0, 0);
    }
    // Fungus round the walls and the field's edge; bones on the floor.
    for (let i = 0; i < 46; i++) {
      const a = rnd() * TAU, x = Math.cos(a) * (800 + rnd() * 300), z = 280 + Math.sin(a) * (420 + rnd() * 240);
      fungus(K, x, 0, z, 5 + Math.floor(rnd() * 5), 1.4 + rnd() * 1.4, i * 17);
    }
    for (let i = 0; i < 40; i++) {
      const x = -700 + rnd() * 1400, z = 10 + rnd() * 540;
      if (groundH(x, z) > 0) continue;
      if (i % 3 === 0) K.add('sphere', x, 2.2, z, 3, 2.6, 3.2, '#ddd4c0');
      else K.add('cyl', x, 0.8, z, 0.9, 10 + rnd() * 10, 0.9, '#d8cfba', PI / 2, rnd() * 3, PI / 2);
    }
    // Cages for the monster cells along the back.
    for (let c = 0; c < 6; c++) {
      const cx = -650 + c * 260 + (c > 2 ? 0 : 0), cz = -110;
      if (Math.abs(cx) < 200) continue;
      K.add('box', cx, 1, cz, 70, 2, 40, '#2a2430'); K.add('box', cx, 61, cz, 70, 2, 40, '#2a2430');
      for (let i = 0; i < 9; i++) K.add('cyl', cx - 32 + i * 8, 31, cz + 19, 0.9, 60, 0.9, '#5a5560');
      K.add('glowBall', cx + (c % 2 ? -12 : 14), 22, cz, 3, 2, 1.5, '#ff4a4a');
      K.add('glowBall', cx + (c % 2 ? -4 : 22), 22, cz, 3, 2, 1.5, '#ff4a4a');
    }
    giantEye(g, tick, 0, 196, -250, 100);
    K.add('rock', 0, 206, -390, 240, 190, 110, '#2f2a35', 0.2, 0.3, 0.1);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; K.add('rock', Math.cos(a) * 118, 196 + Math.sin(a) * 112, -275, 38, 34, 40, ROCK[i % ROCK.length], a, a * 2, 0); }
    for (let i = 0; i < 5; i++) K.add('cyl', -60 + i * 30, 50, -240 - (i % 2) * 20, 9 - (i % 3) * 2, 100, 9 - (i % 3) * 2, '#4a3048', 0, 0, (i - 2) * 0.12);
    greenFires(g, tick, [[-104, 24, 30, 1, 0.9], [104, 24, 30, 1, 0.9], [-760, 0, -30, 0, 1.4], [760, 0, -30, 0, 1.4], [-760, 0, 600, 0, 1.2], [760, 0, 600, 0, 1.2]]);
    for (const [x, y, z, s] of [[-104, 24, 30, 0.9], [104, 24, 30, 0.9], [-760, 0, -30, 1.4], [760, 0, -30, 1.4], [-760, 0, 600, 1.2], [760, 0, 600, 1.2]]) {
      K.add('cyl', x, y + 6 * s, z, 3 * s, 12 * s, 3 * s, '#2a2430');
      K.add('cyl', x, y + 13 * s, z, 8 * s, 3 * s, 8 * s, '#3a3242');
    }
    // Spore pods that pulse with light, spores drifting up, mist along the floor.
    const pods = [];
    for (let i = 0; i < 26; i++) { const a = PI + rnd() * PI; pods.push([Math.cos(a) * (820 + rnd() * 260), 30 + rnd() * 220, 280 + Math.sin(a) * (480 + rnd() * 200), 6 + rnd() * 10]); }
    const pm = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }), pods.length);
    pods.forEach(([x, y, z, s], i) => setM(pm, i, x, y, z, s, s * 1.4, s));
    pm.frustumCulled = false; g.add(pm);
    const n = 600, base = new Float32Array(n * 3), pos = new Float32Array(n * 3), r = vrng(57);
    for (let i = 0; i < n; i++) { base[i * 3] = -1600 + r() * 3200; base[i * 3 + 1] = r() * 600; base[i * 3 + 2] = -500 + r() * 1500; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#8affc8', size: 5, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    pts.frustumCulled = false; g.add(pts);
    const mist = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshLambertMaterial({ color: '#6a4a8a', emissive: '#1a1028', transparent: true, opacity: 0.14, depthWrite: false }), 16);
    mist.frustumCulled = false; g.add(mist);
    const MI = Array.from({ length: 16 }, (_, i) => ({ x: i * 280, z: i % 2 ? -60 + r() * 80 : 600 + r() * 120, s: 90 + r() * 90, v: 8 + r() * 10 }));
    tick.push(clock => {
      pods.forEach((p, i) => pm.setColorAt(i, C3.setHSL([0.45, 0.75, 0.25][i % 3], 0.9, 0.3 + 0.25 * Math.max(0, Math.sin(clock * 1.2 + i * 1.7)))));
      pm.instanceColor.needsUpdate = true;
      for (let i = 0; i < n; i++) {
        pos[i * 3] = base[i * 3] + Math.sin(clock * 0.5 + i) * 18;
        pos[i * 3 + 1] = (base[i * 3 + 1] + clock * (10 + (i % 7) * 3)) % 600;
        pos[i * 3 + 2] = base[i * 3 + 2] + Math.cos(clock * 0.4 + i) * 18;
      }
      geo.attributes.position.needsUpdate = true;
      MI.forEach((m, i) => setM(mist, i, ((m.x + clock * m.v) % 4400) - 2200, m.s * 0.2, m.z, m.s * 1.6, m.s * 0.35, m.s));
      mist.instanceMatrix.needsUpdate = true;
    });
  };

  // The cavern floor: dark rock, cracks with a faint green glow, patches of moss.
  GROUND_PAINT.opm_lair = (x, w, h, r) => {
    x.fillStyle = '#373140'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '70,60,80' : '18,14,22'},${0.25 + r() * 0.3})`; x.beginPath(); x.ellipse(r() * w, r() * h, 3 + r() * 14, 2 + r() * 9, r() * 3, 0, TAU); x.fill(); }
    for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(60,110,70,${0.12 + r() * 0.15})`; x.beginPath(); x.arc(r() * w, r() * h, 3 + r() * 10, 0, TAU); x.fill(); }
    for (let i = 0; i < 46; i++) {
      let px = r() * w, py = r() * h; const pts = [[px, py]];
      for (let k = 0; k < 6; k++) { px += (r() - 0.5) * 30; py += (r() - 0.5) * 18; pts.push([px, py]); }
      for (const [col, lw] of [['rgba(90,255,170,0.12)', 4], ['rgba(10,8,12,0.9)', 1.2], ['rgba(120,255,190,0.35)', 0.5]]) {
        x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); pts.forEach(([a, b], k) => (k ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke();
      }
    }
    const gr = x.createRadialGradient(w / 2, h * 0.16, 0, w / 2, h * 0.16, w * 0.12);
    gr.addColorStop(0, 'rgba(140,90,200,0.3)'); gr.addColorStop(1, 'rgba(140,90,200,0)');
    x.fillStyle = gr; x.fillRect(0, 0, w, h);
  };
})();
