'use strict';
// The DC maps. Gotham City at night ('dcgotham'): brownstones, tenements with water towers, Gothic stone piles
// with gargoyles, shops, Crime Alley's neon, the skyline with Wayne Tower, Arkham Asylum across the river, the
// Bat-Signal sweeping the clouds, rain, lightning and steam. Metropolis by day ('dcmetropolis'): Centennial Park
// under the Daily Planet's turning globe, Superman's statue in the fountain, Superman overhead, a news chopper
// and the monorail. Visual only.
(() => {
  const hsh = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
  const pickOf = (arr, a, b) => arr[Math.floor(hsh(a, b) * arr.length) % arr.length];
  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const UP = new THREE.Vector3(0, 1, 0), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler();
  const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _d = new THREE.Vector3();

  // Block styles queue neon tubes, text signs and police lights here; the district props turn them into meshes.
  const Q = { neon: [], signs: [], sirens: [], smoke: [] };
  const neon = (x, y, z, sx, sy, sz, col, ch = 0, shape = 'box') => Q.neon.push([x, y, z, sx, sy, sz, col, ch, shape]);
  const sign = o => Q.signs.push(o);

  // A local frame at (x, y, z) turned by yaw ry: parts are placed in its coordinates (forward is +z).
  function frame(K, x, y, z, ry, s = 1) {
    const c = Math.cos(ry), sn = Math.sin(ry);
    return (shape, lx, ly, lz, sx, sy, sz, col, rx = 0, rz = 0, yaw = 0) => {
      _q1.setFromEuler(_e.set(rx, 0, rz, 'XYZ'));
      _q2.setFromAxisAngle(UP, ry + yaw).multiply(_q1);
      _e.setFromQuaternion(_q2, 'XYZ');
      K.add(shape, x + (lx * c + lz * sn) * s, y + ly * s, z + (-lx * sn + lz * c) * s, sx * s, sy * s, sz * s, col, _e.x, _e.y, _e.z);
    };
  }
  // A thin box from point a to point b (cables, braces, stairs).
  function strut(K, shape, ax, ay, az, bx, by, bz, t, col) {
    _d.set(bx - ax, by - ay, bz - az);
    const L = _d.length() || 1;
    _q1.setFromUnitVectors(UP, _d.multiplyScalar(1 / L));
    _e.setFromQuaternion(_q1, 'XYZ');
    K.add(shape, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, t, L, t, col, _e.x, _e.y, _e.z);
  }

  // ---------- palettes ----------
  const BROWN = ['#5d3d2e', '#6b4433', '#553628', '#704a36'], BRICK = ['#6e3226', '#7c3b2b', '#5f2c22', '#843f2e'], GREYS = ['#585550', '#625e58', '#4d4a46'];
  const IRON = '#18191d', STONE = '#5e5c58', STONE_D = '#46443f';
  const LIT = ['#ffcf7a', '#ffdf9e', '#f6b65c', '#ffe7b8'], TV = '#8fb0ff', DARK = '#141923';
  const facadeCol = (x, z) => { const v = hsh(x, z); return v < 0.45 ? pickOf(BROWN, x, 3) : v < 0.82 ? pickOf(BRICK, z, x) : pickOf(GREYS, x, z); };

  // Rows of windows on the faces of the box [x0, x1] x [z0, z1], one row per height in ys.
  // skip(face, a, y) can leave a gap (for a door or a sign).
  function windows(K, x0, x1, z0, z1, ys, opt) {
    const o = Object.assign({ w: 5, h: 6.5, gap: 12, faces: 'nsew', lit: 0.32, sill: '#8a7a66', skip: null, dark: DARK, glass: null }, opt);
    const face = (f, a0, a1, fixed, alongX, out) => {
      const L = a1 - a0, n = Math.max(1, Math.floor(L / o.gap));
      for (let i = 0; i < n; i++) {
        const a = a0 + (i + 0.5) * L / n;
        for (const y of ys) {
          if (o.skip && o.skip(f, a, y)) continue;
          const v = hsh(a * 1.37 + fixed * 0.71, y * 3.1), lit = v < o.lit;
          const col = lit ? (v < o.lit * 0.1 ? TV : LIT[Math.floor(v * 977) % 4]) : o.glass ? o.glass[Math.floor(v * 977) % o.glass.length] : o.dark;
          K.add(lit ? 'glow' : 'box', alongX ? a : fixed + out * 0.45, y, alongX ? fixed + out * 0.45 : a, alongX ? o.w : 1, o.h, alongX ? 1 : o.w, col);
          if (o.sill) K.add('box', alongX ? a : fixed + out * 0.8, y - o.h / 2 - 0.5, alongX ? fixed + out * 0.8 : a, alongX ? o.w + 1.6 : 1.6, 1, alongX ? 1.6 : o.w + 1.6, o.sill);
        }
      }
    };
    if (o.faces.includes('s')) face('s', x0, x1, z1, true, 1);
    if (o.faces.includes('n')) face('n', x0, x1, z0, true, -1);
    if (o.faces.includes('e')) face('e', z0, z1, x1, false, 1);
    if (o.faces.includes('w')) face('w', z0, z1, x0, false, -1);
  }

  // A fire escape on a south (out = 1) or north (out = -1) face: landings under each window row from the
  // second up, zig-zag stairs between them, a ladder from the top landing to the roof.
  function fireEscape(K, xc, zf, out, ys, roof, base = 0, wd = 16) {
    let prev = null, dir = 1;
    for (let i = 0; i < ys.length; i++) {
      const ly = ys[i] - 4.6;
      if (ly < base + 6) continue;
      const zc = zf + out * 3.6;
      K.add('box', xc, ly, zc, wd, 0.7, 7, IRON);
      K.add('box', xc, ly + 3, zf + out * 7, wd, 0.5, 0.5, IRON);
      for (const s of [-1, 1]) K.add('box', xc + s * wd / 2, ly + 1.5, zc, 0.5, 3, 7, IRON);
      for (let k = -2; k <= 2; k++) K.add('box', xc + k * wd / 5, ly + 1.5, zf + out * 7, 0.35, 3, 0.35, IRON);
      const fromY = prev === null ? base + 1 : prev, fromX = prev === null ? xc - dir * wd * 0.15 : xc - dir * (wd / 2 - 2);
      strut(K, 'box', fromX, fromY, zc + out * 1.2, xc + dir * (wd / 2 - 2), ly, zc + out * 1.2, 0.9, IRON);
      prev = ly; dir = -dir;
    }
    if (prev !== null) for (const s of [-1, 1]) K.add('box', xc + wd * 0.3 + s * 1.6, (prev + roof + 3) / 2, zf + out * 1.2, 0.4, roof + 3 - prev, 0.4, IRON);
  }

  // A stone gargoyle hunched on a ledge, leaning out toward yaw ry.
  function gargoyle(K, x, y, z, ry, s = 1) {
    const P = frame(K, x, y, z, ry, s), S = '#6f6b64', D = '#4f4c47';
    P('box', 0, 0.8, 0.6, 6, 1.6, 7, D);
    P('sphere', 0, 3.8, 0.8, 3.4, 3.2, 4.2, S, -0.4);
    P('sphere', 0, 6.1, 2.8, 2.7, 3, 2.9, S, 0.6);
    P('box', 0, 8, 4.7, 2.6, 2.3, 3, S, 0.25);
    P('box', 0, 7.4, 6.5, 1.8, 1.3, 1.8, D, 0.25);
    for (const sd of [-1, 1]) {
      P('cone', sd * 0.9, 9, 4.1, 0.55, 2.4, 0.55, D, -0.6, -sd * 0.35);
      P('box', sd * 2.5, 7.4, 0.2, 0.5, 6.4, 4.6, D, 0.35, sd * 0.35, sd * 0.45);
      P('box', sd * 1.5, 4.3, 4.3, 1, 3.4, 1, S);
    }
  }
  // Batman, crouched on a ledge with his cape drawn round him.
  function batman(K, x, y, z, ry, s) {
    const P = frame(K, x, y, z, ry, s), CAPE = '#0b0b10', SUIT = '#2c2d34';
    P('cone', 0, 0, -0.6, 4.6, 9.4, 3.8, CAPE);
    P('box', 0, 6.8, 0.4, 3, 3.6, 2.4, SUIT, 0.4);
    P('sphere', 0, 9.6, 0.9, 1.5, 1.7, 1.5, CAPE);
    for (const sd of [-1, 1]) { P('cone', sd * 0.7, 10.6, 0.9, 0.35, 1.6, 0.35, CAPE); P('box', sd * 1.4, 1.8, 1.4, 1.2, 3.6, 1.6, SUIT); }
    P('box', 0, 5.2, 1.4, 3.2, 0.7, 2.2, '#c9a23a');
  }

  // ---------- block styles ----------
  const ROOFS = ['#55575d', '#66686d', '#7a7c80', '#4a4642', '#5d5a54', '#6e6a62'];
  // A flat roof: coated tar or gravel with seams, a drain and a coping round the edge.
  function roofTop(K, x0, x1, z0, z1, h, col) {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rc = col || pickOf(ROOFS, x0 * 1.3, z1);
    K.add('box', cx, h - 0.5, cz, w - 0.6, 1, d - 0.6, rc);
    const n = Math.floor(d / 22);
    for (let i = 1; i <= n; i++) K.add('box', cx, h + 0.04, z0 + i * d / (n + 1), w - 4, 0.1, 0.5, '#3a3a3e');
    K.add('cyl', x0 + w * 0.5, h + 0.1, z0 + d * 0.5, 1.4, 0.2, 1.4, '#222226');
  }
  // Rooftop clutter: chimneys on the party walls, a stair bulkhead with a light, skylights, air conditioners,
  // vent pipes, an antenna or a satellite dish.
  function roofClutter(K, b, h) {
    const [x0, x1, z0, z1] = b, w = x1 - x0, d = z1 - z0, v = hsh(x1, z1), u = hsh(z0, x1);
    const bx = x0 + w * (0.25 + v * 0.5), bz = z0 + d * 0.3;
    for (const [cx, cz] of [[x0 + 5, z0 + 6], [x1 - 5, z0 + d * (0.4 + u * 0.3)]]) {
      K.add('box', cx, h + 4.5, cz, 4.4, 9, 6, '#5a3428'); K.add('box', cx, h + 9.3, cz, 5.4, 1, 7, '#3a2a24');
      for (const s of [-1, 1]) K.add('cyl', cx, h + 10.5, cz + s * 1.6, 0.9, 1.6, 0.9, '#6a4a3a');
    }
    if (v > 0.3) {
      K.add('box', bx, h + 4.5, bz, 10, 9, 10, '#4a4644'); K.add('box', bx, h + 9.3, bz, 11, 0.8, 11, '#2e2c2a');
      K.add('box', bx, h + 3.6, bz + 5.1, 4.4, 7, 0.4, '#2a221e'); K.add('glowBall', bx, h + 8, bz + 5.6, 0.8, 0.8, 0.8, '#ffd890');
    }
    for (let i = 0; i < 2; i++) {
      const sx = x0 + w * (0.3 + i * 0.35), sz = z0 + d * (0.62 + (u - 0.5) * 0.2);
      if (hsh(i, x0) < 0.7) { K.add('box', sx, h + 1, sz, 9, 2, 7, '#7a7c80'); K.add('pyr', sx, h + 2, sz, 9, 3, 7, hsh(sx, i) < 0.5 ? '#8a7a52' : '#3e4a5a'); }
    }
    if (v < 0.65) { K.add('box', x1 - 10, h + 2.2, z1 - 12, 9, 4.4, 7, '#8a8e94'); K.add('cyl', x1 - 10, h + 4.5, z1 - 12, 2.6, 0.5, 2.6, '#3a3c40'); }
    for (let i = 0; i < 3; i++) K.add('cyl', x0 + w * (0.2 + 0.25 * i), h + 2, z1 - 6 - i * 3, 0.7, 4, 0.7, '#3a3c40');
    if (v > 0.68) { K.add('cyl', x1 - 6, h + 10, z1 - 22, 0.35, 20, 0.35, '#3a3c40'); for (const k of [0, 1, 2]) K.add('box', x1 - 6, h + 13 + k * 3, z1 - 22, 8 - k * 2, 0.35, 0.35, '#3a3c40'); }
    else if (u > 0.6) { K.add('sphere', x0 + w * 0.7, h + 4, z0 + 10, 3.2, 3.2, 1, '#c8c8c4', 0.6, 0.4, 0); K.add('cyl', x0 + w * 0.7, h + 1.5, z0 + 10, 0.4, 3, 0.4, '#3a3c40'); }
  }
  function parapet(K, x0, x1, z0, z1, h, col, t = 1.4) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h + 1.1, z0 + t / 2, x1 - x0, 2.2, t, col); K.add('box', cx, h + 1.1, z1 - t / 2, x1 - x0, 2.2, t, col);
    K.add('box', x0 + t / 2, h + 1.1, cz, t, 2.2, z1 - z0, col); K.add('box', x1 - t / 2, h + 1.1, cz, t, 2.2, z1 - z0, col);
    const c = '#8c867a', y = h + 2.4;
    K.add('box', cx, y, z0 + t / 2, x1 - x0 + 0.4, 0.5, t + 0.6, c); K.add('box', cx, y, z1 - t / 2, x1 - x0 + 0.4, 0.5, t + 0.6, c);
    K.add('box', x0 + t / 2, y, cz, t + 0.6, 0.5, z1 - z0, c); K.add('box', x1 - t / 2, y, cz, t + 0.6, 0.5, z1 - z0, c);
  }

  const ALLEY_SIGNS = {
    alleyE: [{ text: 'HOTEL', col: '#ff3b3b', v: true, y: 15, h: 20, w: 6, ch: 2, at: 0.82 }, { text: 'BAR', col: '#36d8ff', v: true, y: 13, h: 12, w: 5, ch: 0, at: 0.38 }],
    alleyW: [{ text: 'PAWN', col: '#ffd23a', v: true, y: 14, h: 16, w: 5.5, ch: 1, at: 0.7 }, { text: 'EAT', col: '#ff4fd8', v: true, y: 13, h: 11, w: 5, ch: 0, at: 0.3 }],
    alleyE2: [{ text: 'CLUB', col: '#b878ff', v: true, y: 14, h: 16, w: 5.5, ch: 0, at: 0.78 }],
    alleyW2: [{ text: 'JAZZ', col: '#3ad0ff', v: true, y: 14, h: 16, w: 5.5, ch: 1, at: 0.66 }, { text: 'OPEN', col: '#ff4040', v: true, y: 12, h: 12, w: 4.5, ch: 0, at: 0.3 }],
  };
  BLOCK_STYLES.dc_brownstone = (K, b) => {
    const [x0, x1, z0, z1, h, , hint] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, v = hsh(x0, z0);
    const wall = facadeCol(x0, z0), trim = v < 0.5 ? '#9a8a74' : '#7a6c5c';
    K.add('box', cx, (h - 1) / 2, cz, w, h - 1, d, wall);
    roofTop(K, x0, x1, z0, z1, h);
    K.add('box', cx, 2.4, cz, w + 0.8, 4.8, d + 0.8, '#3a2c26');
    K.add('box', cx, h - 2.2, cz, w + 2.6, 2.2, d + 2.6, trim);
    K.add('box', cx, h - 3.9, cz, w + 1.4, 0.9, d + 1.4, trim);
    K.add('box', cx, 12.6, cz, w + 0.6, 0.8, d + 0.6, trim);
    parapet(K, x0, x1, z0, z1, h, wall);
    const ys = [7.5, 18.5], door = x0 + w * (v < 0.5 ? 0.28 : 0.72), esc = x0 + w * (v < 0.5 ? 0.72 : 0.28);
    const corner = hint === 'corner';
    windows(K, x0, x1, z0, z1, ys, { skip: (f, a, y) => (f === 's' && y < 10 && (Math.abs(a - door) < 7 || corner)) || (corner && y < 10 && (f === 'e' || f === 'w')) });
    // Stoop and front door on the avenue side.
    K.add('box', door, 6.6, z1 + 0.5, 6.4, 9.6, 1, '#2a1a14');
    K.add('glow', door, 12, z1 + 0.6, 5.4, 1.6, 1, '#ffd890');
    K.add('box', door, 1.5, z1 + 6, 9, 3, 6, '#4a3a30'); K.add('box', door, 0.8, z1 + 10, 9, 1.6, 3, '#4a3a30');
    for (const s of [-1, 1]) strut(K, 'box', door + s * 4.6, 6, z1 + 1, door + s * 4.6, 2.6, z1 + 11, 0.5, IRON);
    fireEscape(K, esc, z1, 1, ys, h);
    roofClutter(K, b, h);
    if (corner) {
      // A corner bodega: lit shop windows on both street faces, an awning and a neon sign.
      const side = cx < 0 ? x1 : x0, out = cx < 0 ? 1 : -1, s = cx < 0 ? { text: 'LIQUOR', col: '#ff5ad0' } : { text: 'CAFE', col: '#ffcc55' };
      for (let i = 0; i < 3; i++) K.add('glow', x0 + w * (0.2 + i * 0.3), 6.5, z1 + 0.5, w * 0.22, 7.5, 1, i === 1 ? '#ffe2b0' : '#ffd08a');
      for (let i = 0; i < 3; i++) K.add('glow', side + out * 0.5, 6.5, z0 + d * (0.25 + i * 0.25), 1, 7.5, d * 0.18, '#ffd08a');
      sign({ text: s.text, col: s.col, x: cx, y: 15.6, z: z1 + 1.2, w: w * 0.55, h: 5, ry: 0, ch: 1 });
      sign({ text: s.text, col: s.col, x: side + out * 1.2, y: 15.6, z: cz, w: d * 0.5, h: 5, ry: out * PI / 2, ch: 1 });
      neon(cx, 11.4, z1 + 1, w * 0.9, 0.5, 0.5, s.col, 1);
    }
    for (const a of ALLEY_SIGNS[hint] || []) {
      // Blade signs sticking out into the alley, readable from the avenue.
      const east = hint.startsWith('alleyE'), wx = east ? x1 + 4.5 : x0 - 4.5, z = z0 + d * a.at;
      K.add('box', east ? x1 + 1.5 : x0 - 1.5, a.y + a.h / 2 - 1, z, 3, 0.6, 0.6, IRON);
      K.add('box', wx, a.y, z, a.w + 1, a.h + 1, 0.8, '#15151a');
      sign({ text: a.text, col: a.col, x: wx, y: a.y, z: z + 0.5, w: a.w, h: a.h, ry: 0, ch: a.ch, vertical: a.v });
      sign({ text: a.text, col: a.col, x: wx, y: a.y, z: z - 0.5, w: a.w, h: a.h, ry: PI, ch: a.ch, vertical: a.v });
    }
    if (hint === 'alleyE' || hint === 'alleyE2') {
      // Strings of bulbs zig-zagging across the alley overhead, and a red EXIT light.
      const xa = x1, xb = x1 + (hint === 'alleyE' ? 60 : 54);
      for (let k = 0; k < 4; k++) {
        const za = z0 + 14 + k * 24, zb = za + 12;
        for (let i = 0; i <= 10; i++) { const t = i / 10; neon(xa + (xb - xa) * t, 24 - Math.sin(t * PI) * 4, za + (zb - za) * t, 1.1, 1.1, 1.1, '#ffd890', 3 + (i % 2), 'ball'); }
      }
      K.add('box', xa + 0.5, 6, z0 + 30, 1, 10, 6, '#2a2420'); neon(xa + 1, 12, z0 + 30, 0.5, 1.6, 4, '#ff2a2a', 0);
      neon(xa + 1, 9.5, z0 + 64, 0.5, 0.6, 14, hint === 'alleyE' ? '#ff4fa8' : '#3ad0ff', 1);
    }
    if (hint === 'alleyW') sign({ text: 'HA HA HA', col: '#62e05a', x: x0 + w * 0.5, y: 7, z: z1 + 1.3, w: w * 0.8, h: 6.5, ry: 0, ch: 0, paint: '#7a2a9a' });
  };

  BLOCK_STYLES.dc_podium = (K, b) => {
    const [x0, x1, z0, z1, h, , hint] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const wall = '#4a3a34';
    K.add('box', cx, (h - 1) / 2, cz, w, h - 1, d, wall);
    roofTop(K, x0, x1, z0, z1, h, '#4e4c4a');
    K.add('box', cx, h - 1.6, cz, w + 2, 2, d + 2, '#7a6c5c');
    parapet(K, x0, x1, z0, z1, h, wall);
    // A row of shop windows and a hotel entrance under a canopy on the avenue side.
    for (let i = 0; i < 4; i++) K.add('glow', x0 + w * (0.14 + i * 0.24), 7, z1 + 0.5, w * 0.17, 8, 1, i === 1 ? '#ffe6b8' : '#ffcf88');
    K.add('box', cx, 13.4, z1 + 6, 22, 1, 12, '#5a1a22');
    for (const s of [-1, 1]) K.add('cyl', cx + s * 10, 6.7, z1 + 11.4, 0.5, 13.4, 0.5, '#c9a23a');
    for (let i = 0; i < 9; i++) neon(cx - 10 + i * 2.5, 12.6, z1 + 11.9, 0.9, 0.9, 0.9, '#ffe2a0', 3 + (i % 2), 'ball');
    windows(K, x0, x1, z0, z1, [17.5], { faces: 'nsew', lit: 0.4 });
    windows(K, x0, x1, z0, z1, [7.5], { faces: 'new', lit: 0.25 });
    if (hint === 'hotel' || hint === 'hotel2') sign({ text: hint === 'hotel' ? 'HOTEL' : 'ROOMS', col: hint === 'hotel' ? '#ff4040' : '#4ab8ff', x: cx, y: 15.8, z: z1 + 12.2, w: 18, h: 3.6, ry: 0, ch: hint === 'hotel' ? 2 : 0 });
  };

  BLOCK_STYLES.dc_tenement = (K, b) => {
    const [x0, x1, z0, z1, h, , hint] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const wall = pickOf(BRICK, x0, 5), trim = '#8a7a66';
    K.add('box', cx, (h - 1) / 2, cz, w, h - 1, d, wall);
    roofTop(K, x0, x1, z0, z1, h);
    K.add('box', cx, h - 2.4, cz, w + 3.4, 2.6, d + 3.4, trim);
    K.add('box', cx, h - 4.4, cz, w + 1.8, 1, d + 1.8, trim);
    K.add('box', cx, 25, cz, w + 1, 1, d + 1, trim);
    parapet(K, x0, x1, z0, z1, h, wall, 1.6);
    K.add('box', x0 + 12, h + 5, z0 + 12, 12, 10, 12, '#4a4644'); K.add('box', x0 + 12, h + 4, z0 + 18.2, 5, 8, 0.4, '#2a221e'); K.add('glowBall', x0 + 12, h + 9, z0 + 18.8, 0.8, 0.8, 0.8, '#ffd890');
    for (const [cx2, cz2] of [[x1 - 6, z0 + 8], [x1 - 6, z0 + 20]]) { K.add('box', cx2, h + 5, cz2, 4.4, 10, 5, '#5a3428'); K.add('box', cx2, h + 10.4, cz2, 5.4, 1, 6, '#3a2a24'); }
    const ys = [29, 36.5, 43.5];
    windows(K, x0, x1, z0, z1, ys, { gap: 11, lit: 0.36 });
    fireEscape(K, x0 + w * 0.3, z1, 1, ys, h, 24, 18);
    fireEscape(K, x0 + w * 0.7, z0, -1, ys, h, 24, 18);
    for (const [px, pz, ry] of [[x0, z0, -3 * PI / 4], [x1, z0, 3 * PI / 4], [x0, z1, -PI / 4], [x1, z1, PI / 4]]) gargoyle(K, px, h - 1, pz, ry, 0.95);
    // The old hotel's rooftop sign on a steel frame along the front edge.
    const text = hint === 'hotel' ? 'HOTEL' : 'ROOMS', col = hint === 'hotel' ? '#ff3b3b' : '#4ab8ff';
    for (const s of [-1, 1]) { K.add('box', cx + s * 16, h + 6, z1 - 4, 0.8, 12, 0.8, IRON); strut(K, 'box', cx + s * 16, h, z1 - 10, cx + s * 16, h + 11, z1 - 4, 0.6, IRON); }
    K.add('box', cx, h + 11.6, z1 - 4, 34, 0.6, 0.6, IRON);
    sign({ text, col, x: cx, y: h + 7.5, z: z1 - 3.4, w: 32, h: 8, ry: 0, ch: hint === 'hotel' ? 2 : 1, frame: true });
    sign({ text, col, x: cx, y: h + 7.5, z: z1 - 4.6, w: 32, h: 8, ry: PI, ch: hint === 'hotel' ? 2 : 1, frame: true });
  };

  BLOCK_STYLES.dc_watertower = (K, b, env) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = (x1 - x0) / 2;
    let base = 0;
    for (const o of env.blocks) if (o !== b && o[4] < h && cx > o[0] && cx < o[1] && cz > o[2] && cz < o[3]) base = Math.max(base, o[4]);
    const legH = (h - base) * 0.4, top = h - 4, t0 = base + legH, rr = r * 0.9;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.add('cyl', cx + sx * r * 0.66, base + legH / 2, cz + sz * r * 0.66, 1.1, legH, 1.1, '#2a2724');
    for (const [ax, az, bx, bz] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
      strut(K, 'box', cx + ax * r * 0.66, base + 1, cz + az * r * 0.66, cx + bx * r * 0.66, t0 - 1, cz + bz * r * 0.66, 0.5, '#2a2724');
      strut(K, 'box', cx + bx * r * 0.66, base + 1, cz + bz * r * 0.66, cx + ax * r * 0.66, t0 - 1, cz + az * r * 0.66, 0.5, '#2a2724');
    }
    K.add('cyl', cx, t0, cz, r * 1.02, 1, r * 1.02, '#3a322a');
    K.add('cyl', cx, (t0 + top) / 2 + 0.5, cz, rr, top - t0, rr, '#6b4a30');
    for (const f of [0.2, 0.5, 0.8]) K.add('cyl', cx, t0 + 0.5 + (top - t0) * f, cz, rr + 0.3, 0.7, rr + 0.3, '#2b2622');
    K.add('cone', cx, top + 0.5, cz, rr + 1, h - top + 2.5, rr + 1, '#4a3a2c');
    K.add('sphere', cx, h + 3.2, cz, 1, 1, 1, '#2b2622');
    for (const s of [-1, 1]) K.add('box', cx + s * 1.5, (t0 + h) / 2, cz + rr + 0.4, 0.4, h - t0, 0.4, IRON);
  };

  // Gothic stone: buttresses, lancet windows, pinnacles and gargoyles. 'church' gets a rose window.
  BLOCK_STYLES.dc_gothic = (K, b) => {
    const [x0, x1, z0, z1, h, , hint] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, (h - 1) / 2, cz, w, h - 1, d, STONE);
    K.add('box', cx, h - 0.5, cz, w - 1, 1, d - 1, '#34332f');
    K.add('box', cx, h - 2, cz, w + 2.4, 2, d + 2.4, STONE_D);
    // Crenellated parapet.
    for (let a = x0 + 2; a < x1; a += 5) for (const z of [z0 + 0.8, z1 - 0.8]) K.add('box', a, h + 1.6, z, 3, 3.2, 1.6, STONE);
    for (let a = z0 + 2; a < z1; a += 5) for (const x of [x0 + 0.8, x1 - 0.8]) K.add('box', x, h + 1.6, a, 1.6, 3.2, 3, STONE);
    const lancet = (x, y, z, alongX, col) => {
      K.add('glow', x, y, z, alongX ? 3.4 : 0.8, 9, alongX ? 0.8 : 3.4, col);
      K.add('pyr', x, y + 4.5, z, alongX ? 3.4 : 0.8, 2.6, alongX ? 0.8 : 3.4, col);
    };
    const nx = Math.floor(w / 10), nz = Math.floor(d / 10), glass = hint === 'church' ? ['#c24a5a', '#4a6ad0', '#d8a040', '#5ab07a'] : ['#e8b868', '#d8a050'];
    for (let i = 0; i <= nx; i++) {
      const x = x0 + i * w / nx;
      for (const [z, o] of [[z0, -1], [z1, 1]]) {
        K.add('box', x, 20 + (h - 22) / 2, z + o * 1.4, 2.4, h - 22, 2.8, STONE_D);
        K.add('pyr', x, h - 2, z + o * 1.4, 2.4, 3, 2.8, STONE_D);
        if (i < nx && !(hint === 'church' && o > 0 && Math.abs(x + w / nx / 2 - cx) < 9)) lancet(x + w / nx / 2, 29, z + o * 0.45, true, glass[(i + (o > 0 ? 0 : 1)) % glass.length]);
      }
    }
    for (let i = 0; i < nz; i++) for (const [x, o] of [[x0, -1], [x1, 1]]) lancet(x + o * 0.45, 29, z0 + (i + 0.5) * d / nz, false, glass[i % glass.length]);
    for (const [px, pz, ry] of [[x0, z0, -3 * PI / 4], [x1, z0, 3 * PI / 4], [x0, z1, -PI / 4], [x1, z1, PI / 4]]) {
      K.add('box', px, h + 4, pz, 3.4, 8, 3.4, STONE_D);
      K.add('pyr', px, h + 8, pz, 3.6, 9, 3.6, STONE_D);
      gargoyle(K, px + Math.sin(ry) * 2.5, h - 3, pz + Math.cos(ry) * 2.5, ry, 1);
    }
    if (hint === 'church') {
      K.add('cyl', cx, 31, z1 + 0.6, 8, 1, 8, STONE_D, PI / 2, 0, 0);
      K.add('glowBall', cx, 31, z1 + 0.9, 6.6, 6.6, 0.8, '#b84a7a');
      for (let k = 0; k < 8; k++) K.add('box', cx, 31, z1 + 1.3, 0.6, 13, 0.4, STONE_D, 0, 0, k * PI / 8);
      K.add('glowBall', cx, 31, z1 + 1.4, 1.6, 1.6, 0.4, '#ffd27a');
    }
  };
  BLOCK_STYLES.dc_steps = (K, b) => {
    const [x0, x1, z0, z1, h, , hint] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, (h - 1) / 2, cz, w, h - 1, d, STONE_D);
    K.add('box', cx, h - 0.5, cz, w - 0.6, 1, d - 0.6, '#55534e');
    K.add('box', cx, h - 1.5, cz, w + 1.6, 1.6, d + 1.6, STONE);
    for (let k = 0; k < 4; k++) { const hh = h - k * 5; K.add('box', cx, hh / 2, z1 + 1.5 + k * 3, w * 0.46, hh, 3, k % 2 ? '#5a5853' : '#64625c'); }
    // Balustrade round the terrace, and lamps on the newel posts.
    for (const z of [z0 + 0.8, z1 - 0.8]) for (let a = x0 + 2; a <= x1 - 2; a += 4) if (z < z0 + 2 || Math.abs(a - cx) > w * 0.24) K.add('box', a, h + 1.6, z, 1.2, 3.2, 1.2, STONE);
    for (const x of [x0 + 0.8, x1 - 0.8]) for (let a = z0 + 2; a <= z1 - 2; a += 4) K.add('box', x, h + 1.6, a, 1.2, 3.2, 1.2, STONE);
    for (const s of [-1, 1]) { K.add('box', cx + s * w * 0.25, h + 2.5, z1 - 1, 2.6, 5, 2.6, STONE); K.add('glowBall', cx + s * w * 0.25, h + 6.5, z1 - 1, 2, 2, 2, '#ffe2a8'); }
    for (const [i, x] of [[0, x0 + w * 0.12], [1, x1 - w * 0.12]]) K.add('glow', x, 8, z1 + 0.5, 6, 12, 1, i ? '#ffd27a' : '#e8b060');
    if (hint === 'bank') sign({ text: 'GOTHAM NATIONAL BANK', col: '#f0d898', x: cx, y: 14.5, z: z1 + 0.7, w: w * 0.9, h: 4, ry: 0, ch: 0, carved: true });
  };

  const SHOPS = {
    pawn: { text: 'PAWN', col: '#ffd23a', awn: ['#2a4a8a', '#d8d0c0'] },
    deli: { text: 'DELI', col: '#ff5a4a', awn: ['#2f6a3a', '#e0dacc'] },
    burger: { text: 'BIG BELLY BURGER', col: '#ffcc33', awn: ['#c8282a', '#f2d040'] },
    bibbo: { text: "ACE O' CLUBS", col: '#5aff7a', awn: ['#1e5a2e', '#e8e2d6'] },
    bar: { text: 'BAR', col: '#36d8ff', awn: ['#5a1a22', '#3a1016'] },
    diner: { text: 'GOTHAM DINER', col: '#ff4fa8', awn: ['#c8202a', '#e8e2d6'] },
    iceberg: { text: 'ICEBERG LOUNGE', col: '#7fe8ff', awn: ['#1a2a4a', '#24385e'] },
    pizza: { text: 'PIZZA', col: '#ff8a2a', awn: ['#2f7a3a', '#e8e2d6'] },
    chinese: { text: 'CHOP SUEY', col: '#ff3a3a', awn: ['#b81e28', '#d8b038'] },
    tattoo: { text: 'TATTOO', col: '#6aff6a', awn: ['#1a1a1a', '#5a1a6a'] },
    records: { text: 'RECORDS', col: '#c77dff', awn: ['#3a1a5a', '#d8d0e8'] },
    laundry: { text: 'LAUNDROMAT', col: '#9ad8ff', awn: ['#2a5a8a', '#e8e2d6'] },
  };
  const SHOP_WALL = ['#3f4c55', '#5a3b36', '#4b4a3c', '#3b3f4f', '#5c4a3a', '#2f4a45'];
  const DAY_WALL = ['#b9a58a', '#c8b89c', '#a8806a', '#d0c4ac'], GLASS = ['#7f9fc2', '#8aaccc', '#6f90b4', '#9ab8d4'];
  // A shop or diner, one or two storeys, with a shop front on both street sides. By day the windows are glass
  // and the signs are painted boards instead of neon.
  function shop(K, b, day) {
    const [x0, x1, z0, z1, h, , hint] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const s = SHOPS[hint] || SHOPS.deli, wall = pickOf(day ? DAY_WALL : SHOP_WALL, x0, z1), v = hsh(x1, z0);
    K.add('box', cx, (h - 1) / 2, cz, w, h - 1, d, wall);
    roofTop(K, x0, x1, z0, z1, h);
    K.add('box', cx, h - 1.4, cz, w + 1.6, 1.6, d + 1.6, '#2a2a2e');
    parapet(K, x0, x1, z0, z1, h, wall);
    if (h >= 20) windows(K, x0, x1, z0, z1, [h - 5.5], day ? { lit: 0, glass: GLASS, gap: 11, sill: '#e8e2d4' } : { lit: 0.42, gap: 11 });
    windows(K, x0, x1, z0, z1, [7], day ? { faces: 'ew', lit: 0, glass: GLASS, gap: 16 } : { faces: 'ew', lit: 0.2, gap: 16 });
    for (const [zf, out] of [[z1, 1], [z0, -1]]) {
      // Display windows with mullions, a door, an awning, a neon sign over it.
      const n = Math.max(1, Math.floor((w - 12) / 20)), span = w - 14;
      for (let i = 0; i < n; i++) {
        const wx = x0 + 12 + (i + 0.5) * span / n;
        K.add(day ? 'box' : 'glow', wx, 6, zf + out * 0.5, span / n - 3, 8, 1, day ? GLASS[(i + 2) % 4] : (i + out) % 3 ? '#ffd796' : '#ffe8c0');
        K.add('box', wx, 6, zf + out * 0.9, 0.6, 8, 0.6, '#1a1a1e');
        K.add('box', wx, 1.3, zf + out * 0.7, span / n - 2, 2.6, 1, '#2a2a2e');
      }
      K.add('box', x0 + 6, 5.5, zf + out * 0.5, 5.5, 11, 1, '#22201e');
      const sw = 5, ns = Math.floor((w - 4) / sw);
      for (let i = 0; i < ns; i++) {
        const ax = x0 + 2 + (i + 0.5) * (w - 4) / ns, col = s.awn[i % 2];
        K.add('box', ax, 11.6, zf + out * 3.8, (w - 4) / ns, 0.5, 8, col, out * 0.42, 0, 0);
        K.add('box', ax, 9.4, zf + out * 7.4, (w - 4) / ns, 1.6, 0.4, col);
      }
      if (day) sign({ text: s.text, col: '#ffffff', bg: s.awn[0], x: cx, y: 15.4, z: zf + out * 1.1, w: Math.min(w - 8, 10 + s.text.length * 4.2), h: 5.4, ry: out > 0 ? 0 : PI, carved: true });
      else sign({ text: s.text, col: s.col, x: cx, y: 15, z: zf + out * 1.1, w: Math.min(w - 10, 8 + s.text.length * 4.6), h: 5, ry: out > 0 ? 0 : PI, ch: v < 0.3 ? 2 : v < 0.6 ? 1 : 0 });
    }
    roofClutter(K, b, h);
  }
  BLOCK_STYLES.dc_shop = (K, b) => shop(K, b, false);

  // ---------- vehicles ----------
  // A sedan in a local frame; the block's long side is its length. Wrecks are turned a little and dented.
  function car(K, b, paint, opt = {}) {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, L = x1 - x0, W = z1 - z0;
    const yaw = opt.yaw || 0, P = frame(K, cx, 0, cz, yaw + PI / 2), front = hsh(cx, cz) < 0.5 ? 1 : -1;
    P('box', 0, 5.4, 0, W, 5.6, L, paint);
    P('box', 0, 10.6, -front * L * 0.04, W * 0.84, 4.8, L * 0.5, '#1b2230');
    P('box', 0, 13.2, -front * L * 0.04, W * 0.8, 0.7, L * 0.44, opt.roof || paint);
    P('box', 0, 3, 0, W + 0.6, 1.2, L + 0.8, '#1a1a1c');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P('cyl', sx * W * 0.46, 3, sz * L * 0.32, 3, 2, 3, '#121214', 0, PI / 2);
    for (const sx of [-1, 1]) {
      P('glowBall', sx * W * 0.32, 5.6, front * L / 2, 1.3, 1, 0.5, '#fff2c8');
      P('glow', sx * W * 0.34, 5.6, -front * L / 2, 2.4, 1.2, 0.5, '#ff2a1a');
    }
    if (opt.stripe) P('box', 0, 6, 0, W + 0.4, 1.4, L * 0.98, opt.stripe);
    if (opt.wreck) {
      P('box', 0, 7.8, front * L * 0.36, W * 0.9, 1, L * 0.24, paint, front * -0.35);
      for (let i = 0; i < 7; i++) K.add('glow', cx + (hsh(i, cx) - 0.5) * 40, 0.6, cz + (hsh(cz, i) - 0.5) * 30, 1.2, 0.3, 0.8, '#b8c8d8');
      Q.smoke.push([cx + Math.sin(yaw + PI / 2) * front * L * 0.36, 9, cz + Math.cos(yaw + PI / 2) * front * L * 0.36]);
    }
    return { P, front, L, W };
  }
  BLOCK_STYLES.dc_car = (K, b) => car(K, b, pickOf(['#2a2d38', '#5a1e1e', '#3a3f3a', '#1e2a40', '#6a6a70', '#4a3a2a'], b[0], b[2]));
  BLOCK_STYLES.dc_taxi = (K, b) => {
    const { P, L, W } = car(K, b, '#e3b11c', { yaw: 0.32, wreck: true, stripe: '#1a1a1a' });
    P('box', 0, 14.6, 0, W * 0.3, 2, L * 0.16, '#fff0a0'); P('glow', 0, 14.6, 0, W * 0.32, 1.4, L * 0.14, '#fff0a0');
  };
  BLOCK_STYLES.dc_cruiser = (K, b) => {
    const { P, L, W } = car(K, b, '#16181e', { yaw: -0.38, wreck: true, roof: '#e8e8e8' });
    for (const sx of [-1, 1]) P('box', sx * (W / 2 + 0.2), 5.6, 0, 0.4, 4, L * 0.36, '#e8e8e8');
    P('box', 0, 14, -L * 0.04, W * 0.7, 1.2, 4, '#202024');
    const [x0, x1, z0, z1] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, yaw = -0.38 + PI / 2;
    for (const sx of [-1, 1]) Q.sirens.push([cx + Math.cos(yaw) * sx * W * 0.22, 15, cz - Math.sin(yaw) * sx * W * 0.22, sx < 0 ? 'r' : 'b']);
  };
  BLOCK_STYLES.dc_van = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, L = x1 - x0, W = z1 - z0;
    K.add('box', cx - L * 0.08, 13, cz, L * 0.84, 20, W, '#1c2840');
    K.add('box', cx + L * 0.38, 8.5, cz, L * 0.2, 11, W, '#1c2840');
    K.add('box', cx + L * 0.36, 15.4, cz, L * 0.12, 6, W * 0.9, '#1b2230');
    K.add('box', cx - L * 0.08, 13, cz, L * 0.84 + 0.4, 3, W + 0.4, '#e8e8e8');
    K.add('box', cx, 3, cz, L + 0.6, 1.2, W + 0.6, '#1a1a1c');
    for (const fx of [-0.36, 0.32]) for (const s of [-1, 1]) K.add('cyl', cx + fx * L, 4, cz + s * W * 0.48, 4, 2, 4, '#121214', PI / 2, 0, 0);
    K.add('box', cx + L * 0.2, 23.6, cz, 4, 1.2, W * 0.7, '#202024');
    for (const s of [-1, 1]) Q.sirens.push([cx + L * 0.2, 24.6, cz + s * W * 0.22, s < 0 ? 'r' : 'b']);
    for (const s of [-1, 1]) K.add('glowBall', cx + L / 2, 7, cz + s * W * 0.34, 0.5, 1.2, 1.4, '#fff2c8');
    for (const z of [z0 - 0.3, z1 + 0.3]) sign({ text: 'GCPD', col: '#f2f2f2', x: cx - L * 0.1, y: 17, z, w: 26, h: 5, ry: z > cz ? 0 : PI, ch: 0, carved: true });
  };
  // A city bus: Gotham Transit's green by night (lit windows, bound for Arkham), Metropolis blue by day.
  function bus(K, b, day) {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, L = x1 - x0, W = z1 - z0;
    const livery = day ? '#2a5ab8' : '#2f6a4a';
    K.add('box', cx, 14, cz, L, 22, W, day ? '#eceae4' : '#d6d0be');
    K.add('box', cx, 6.5, cz, L + 0.3, 3.4, W + 0.3, livery);
    K.add('box', cx, 24.6, cz, L * 0.3, 2, W * 0.6, '#9a968a');
    for (let i = 0; i < 8; i++) for (const z of [z0 - 0.3, z1 + 0.3]) K.add(day ? 'box' : 'glow', x0 + 10 + i * (L - 20) / 7.5, 15.5, z, (L - 20) / 9, 7, 0.6, day ? '#3a4a5c' : i % 3 ? '#ffe6b0' : '#fff2d0');
    K.add(day ? 'box' : 'glow', x0 - 0.3, 14, cz, 0.6, 9, W * 0.8, day ? '#3a4a5c' : '#ffe6b0');
    K.add('box', cx, 3, cz, L + 0.6, 1.4, W + 0.6, '#1a1a1c');
    for (const fx of [-0.34, 0.3]) for (const s of [-1, 1]) K.add('cyl', cx + fx * L, 4, cz + s * W * 0.48, 4, 2, 4, '#121214', PI / 2, 0, 0);
    for (const s of [-1, 1]) K.add('glowBall', x0 - 0.2, 6, cz + s * W * 0.36, 0.5, 1.4, 1.4, '#fff2c8');
    sign({ text: day ? 'DAILY PLANET' : 'ARKHAM', col: '#ffb030', x: x0 - 0.5, y: 21.5, z: cz, w: 18, h: 3.4, ry: -PI / 2, ch: 0 });
    for (const z of [z0 - 0.5, z1 + 0.5]) sign({ text: day ? 'METRO TRANSIT' : 'GOTHAM TRANSIT', col: livery, x: cx, y: 9.4, z, w: 40, h: 3, ry: z > cz ? 0 : PI, ch: 0, carved: true });
  }
  BLOCK_STYLES.dc_bus = (K, b) => bus(K, b, false);
  BLOCK_STYLES.dc_newsstand = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, out = cz > 225 ? -1 : 1;
    K.add('box', cx, (h - 3) / 2, cz, w, h - 3, d, '#2c4a32');
    K.add('box', cx, h - 1.5, cz + out * 2, w + 4, 1.2, d + 6, '#1f3524');
    K.add('glow', cx, 10, cz + out * (d / 2 + 0.4), w * 0.8, 7, 0.6, '#ffe2a8');
    for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) K.add('box', x0 + 3 + i * (w - 6) / 5, 4 + j * 3.4, cz + out * (d / 2 + 1.2), 3.6, 2.8, 0.6, ['#e8e2d6', '#d84a3a', '#3a8ad8', '#e8c020'][(i + j) % 4]);
    sign({ text: 'GOTHAM GAZETTE', col: '#f0f0e8', x: cx, y: h - 4.4, z: cz + out * (d / 2 + 0.5), w: w - 2, h: 3, ry: out > 0 ? 0 : PI, ch: 0, carved: true });
  };
  BLOCK_STYLES.dc_dumpster = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h / 2 - 0.5, cz, x1 - x0, h - 1, z1 - z0, '#2e4a36');
    K.add('box', cx, h, cz - 1, x1 - x0 + 1, 0.8, z1 - z0, '#24382a', -0.25, 0, 0);
    for (let i = 0; i < 3; i++) K.add('sphere', cx + (i - 1) * 7, 2.6, z1 + 3.4, 3.4, 2.8, 3, '#141416');
  };
  BLOCK_STYLES.dc_steampipe = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (let k = 0; k < 5; k++) K.add('cyl', cx, k * h / 5 + h / 10, cz, 4, h / 5, 4, k % 2 ? '#f2f0ea' : '#ff6a1a');
    K.add('cyl', cx, h + 0.3, cz, 4.4, 0.6, 4.4, '#ff6a1a');
    Q.smoke.push([cx, h, cz, 1]);
  };

  // ---------- the street ----------
  const SIDEWALKS = [
    [-800, -84, 126, 140], [84, 800, 126, 140], [-800, -84, 10, 22], [84, 800, 10, 22], [-84, -72, 10, 140], [72, 84, 10, 140],
    [-800, -84, 312, 324], [84, 800, 312, 324], [-800, -84, 418, 430], [84, 800, 418, 430], [-84, -72, 312, 430], [72, 84, 312, 430],
  ];
  const VENTS = [[0, 226], [-470, 178], [-160, 288], [330, 282], [592, 196], [-612, 548], [250, 560], [-382, 96], [387, 104], [-700, 260], [702, 236], [60, -20]];
  const MANHOLES = [[-560, 230], [-330, 160], [130, 300], [470, 190], [-120, 520], [420, 560], [-250, -20], [-40, 380]];
  const LAMPS = [];
  for (const s of [-1, 1]) {
    for (const a of [120, 240, 360, 480, 600, 720]) LAMPS.push([s * a, 134, s], [s * (a + 60), 318, s]);
    for (const a of [150, 390, 630]) LAMPS.push([s * a, 424, s]);
    for (const a of [210, 450, 690]) LAMPS.push([s * a, 16, s]);
  }

  function inBlock(env, x, z, pad = 0) {
    for (const b of env.blocks || []) if (x > b[0] - pad && x < b[1] + pad && z > b[2] - pad && z < b[3] + pad) return true;
    return false;
  }

  // An iron lamp post: a fluted pole, a curled arm and a lantern; lightZ is where its light pool falls.
  function lamp(K, x, z, ry, pools) {
    K.add('cyl', x, 2, z, 2, 4, 2, IRON);
    K.add('cyl', x, 22, z, 0.8, 40, 0.8, '#202228');
    K.add('box', x, 41.4, z, 1.6, 2, 1.6, IRON);
    const P = frame(K, x, 0, z, ry);
    P('box', 0, 42.5, 3, 0.6, 0.6, 7, IRON);
    P('box', 0, 40.4, 6.2, 3.4, 4.4, 3.4, '#1c1d22');
    P('glowBall', 0, 39.6, 6.2, 2.3, 2.6, 2.3, '#ffd88e');
    P('cone', 0, 42.6, 6.2, 2.8, 2, 2.8, IRON);
    pools.push([x + Math.sin(ry) * 8, z + Math.cos(ry) * 8, 26, '#6e5630', 0.7]);
  }
  function trafficLight(K, x, z, armDir) {
    K.add('cyl', x, 20, z, 1, 40, 1, '#2a2c30');
    K.add('box', x + armDir * 14, 38, z, 28, 1, 1, '#2a2c30');
    for (const [dx, face] of [[armDir * 26, 1], [0, -1]]) {
      const bx = x + dx, by = dx ? 34 : 28;
      K.add('box', bx, by, z, 3.6, 10, 3.6, '#1a1a1c');
      [['#ff3020', 3], ['#3a2a10', 0], ['#1a3a20', -3]].forEach(([c, oy], i) => K.add(i === 0 ? 'glowBall' : 'sphere', bx, by + oy, z + face * 1.9, 1.1, 1.1, 0.5, c));
    }
  }

  // Puddles, light pools and neon reflections: flat translucent discs over the wet asphalt.
  function puddles(g, list, api) {
    // A soft, ragged blob, tinted per puddle.
    const tex = api.canvas(128, 128, (x, w, h) => {
      const r = seeded(19);
      for (let i = 0; i < 7; i++) {
        const px = w * (0.3 + r() * 0.4), py = h * (0.3 + r() * 0.4), rad = w * (0.14 + r() * 0.16);
        const gr = x.createRadialGradient(px, py, 0, px, py, rad); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = gr; x.fillRect(0, 0, w, h);
      }
    });
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: tex, color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false }), list.length);
    const e = new THREE.Euler(-PI / 2, 0, 0);
    list.forEach(([x, z, r, col, sq, rot], i) => {
      _q1.setFromEuler(e.set(-PI / 2, 0, rot || 0));
      m.setMatrixAt(i, _m.compose(_p.set(x, 0.7 + i * 0.002, z), _q1, _s.set(r, r * (sq || 0.6), 1)));
      m.setColorAt(i, new THREE.Color(col));
    });
    m.frustumCulled = false; m.renderOrder = -1;
    g.add(m);
  }

  // ---------- text signs ----------
  const texCache = {};
  function signTexture(api, o) {
    const key = [o.text, o.col, o.vertical, o.carved, o.paint, o.frame, o.bg, Math.round(o.w / o.h * 4)].join('|');
    if (texCache[key] && texCache[key].image) return texCache[key];
    const vert = !!o.vertical, aspect = o.w / o.h;
    const cw = vert ? 128 : Math.min(1024, Math.max(256, 2 ** Math.ceil(Math.log2(128 * aspect)))), ch = vert ? Math.min(1024, 2 ** Math.ceil(Math.log2(128 / aspect))) : 128;
    const t = api.canvas(cw, ch, (x, w, h) => {
      x.textAlign = 'center'; x.textBaseline = 'middle';
      if (o.frame) { x.fillStyle = 'rgba(20,20,26,0.85)'; x.fillRect(0, h * 0.08, w, h * 0.84); }
      if (o.bg) { x.fillStyle = o.bg; x.fillRect(0, 0, w, h); x.strokeStyle = '#d8d8d0'; x.lineWidth = 6; x.strokeRect(3, 3, w - 6, h - 6); }
      const n = vert ? o.text.length : 1, fs = vert ? Math.min(w * 0.78, h / n * 0.86) : Math.min(h * 0.72, w / (o.text.length * 0.66));
      x.font = `bold ${Math.floor(fs)}px "Futura", "Trebuchet MS", "Arial Black", sans-serif`;
      const put = (dx, dy) => { if (vert) for (let i = 0; i < n; i++) x.fillText(o.text[i], w / 2 + dx, h * (i + 0.5) / n + dy); else x.fillText(o.text, w / 2 + dx, h / 2 + dy); };
      if (o.carved) { x.fillStyle = o.col; put(0, 0); return; }
      if (o.paint) {
        // Spray paint: a ragged outline, drips.
        x.font = `italic bold ${Math.floor(fs)}px "Marker Felt", "Comic Sans MS", sans-serif`;
        x.strokeStyle = o.paint; x.lineWidth = fs * 0.14; x.strokeText(o.text, w / 2, h / 2);
        x.fillStyle = o.col; put(0, 0);
        for (let i = 0; i < 9; i++) { x.fillRect(w * (0.15 + i * 0.08), h * 0.6, 2, h * (0.12 + hsh(i, 3) * 0.25)); }
        return;
      }
      x.shadowColor = o.col; x.shadowBlur = fs * 0.35; x.fillStyle = o.col; put(0, 0); put(0, 0);
      x.shadowBlur = fs * 0.08; x.fillStyle = 'rgba(255,255,255,0.75)'; x.lineWidth = Math.max(1, fs * 0.04); x.strokeStyle = 'rgba(255,255,255,0.8)';
      if (vert) for (let i = 0; i < n; i++) x.strokeText(o.text[i], w / 2, h * (i + 0.5) / n); else x.strokeText(o.text, w / 2, h / 2);
    });
    texCache[key] = t;
    return t;
  }
  function buildSigns(g, api, list) {
    const out = [];
    for (const o of list) {
      const mat = new THREE.MeshBasicMaterial({ map: signTexture(api, o), transparent: true, depthWrite: false, fog: o.fog !== false });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), mat);
      m.position.set(o.x, o.y, o.z); m.rotation.y = o.ry || 0;
      g.add(m);
      if (!o.carved && !o.paint) out.push([mat, o.ch || 0, hsh(o.x, o.z)]);
    }
    return out;
  }

  // ---------- neon, sirens and flicker ----------
  // Channels: 0 steady, 1 buzzing, 2 failing, 3 and 4 chase each other (bulb strings).
  const calm = () => typeof reducedMotion !== 'undefined' && reducedMotion;
  const flicker = (ch, t, seed) => {
    if (calm()) return ch === 3 ? (Math.floor(t * 0.5) % 2 ? 1 : 0.6) : ch === 4 ? (Math.floor(t * 0.5) % 2 ? 0.6 : 1) : 1;
    if (ch === 1) return Math.sin(t * 2.1 + seed * 9) + Math.sin(t * 3.7 + seed * 5) > 1.55 ? 0.3 : 1;
    if (ch === 2) return Math.sin(t * 0.8 + seed * 7) > 0.2 && hsh(Math.floor(t * 11), seed) < 0.45 ? 0.08 : 1;
    if (ch === 3) return Math.floor(t * 3) % 2 ? 1 : 0.25;
    if (ch === 4) return Math.floor(t * 3) % 2 ? 0.25 : 1;
    return 1;
  };
  function buildNeon(g, list) {
    const groups = {};
    for (const n of list) (groups[n[7] + n[8]] = groups[n[7] + n[8]] || []).push(n);
    const out = [];
    for (const k in groups) {
      const L = groups[k], ball = L[0][8] === 'ball';
      const m = new THREE.InstancedMesh(ball ? new THREE.SphereGeometry(1, 8, 6) : new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), L.length);
      L.forEach(([x, y, z, sx, sy, sz, col], i) => { _q1.identity(); m.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q1, _s.set(sx, sy, sz))); m.setColorAt(i, new THREE.Color(col)); });
      m.frustumCulled = false; g.add(m);
      out.push([m.material, L[0][7]]);
    }
    return out;
  }

  // ---------- the city beyond the field ----------
  // One merged mesh of boxes wrapped in a window texture: lit windows glow through the emissive map.
  function cityTextures(api) {
    const C = 8, R = 16, N = 256, cw = N / C, chh = N / R, r = seeded(77), cells = [];
    for (let i = 0; i < C * R; i++) cells.push(r());
    const face = api.canvas(N, N, x => {
      x.fillStyle = '#a19c96'; x.fillRect(0, 0, N, N);
      x.fillStyle = 'rgba(0,0,0,0.14)'; for (let j = 0; j < R; j++) x.fillRect(0, j * chh + chh - 2, N, 2);
      x.fillStyle = '#1e2129'; for (let i = 0; i < C; i++) for (let j = 0; j < R; j++) x.fillRect(i * cw + 8, j * chh + 4, cw - 16, chh - 7);
    });
    const lit = api.canvas(N, N, x => {
      x.fillStyle = '#000000'; x.fillRect(0, 0, N, N);
      for (let i = 0; i < C; i++) for (let j = 0; j < R; j++) {
        const v = cells[j * C + i];
        if (v > 0.36) continue;
        x.fillStyle = v < 0.03 ? '#7f9cff' : v < 0.12 ? '#ffd27a' : v < 0.24 ? '#e2a85a' : '#7a5a34';
        x.fillRect(i * cw + 8, j * chh + 4, cw - 16, chh - 7);
      }
    });
    for (const t of [face, lit]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    return { face, lit };
  }
  function cityMesh(g, list, tex) {
    const tmpl = new THREE.BoxGeometry(1, 1, 1), tp = tmpl.attributes.position.array, tn = tmpl.attributes.normal.array, tu = tmpl.attributes.uv.array, ti = tmpl.index.array;
    const pos = [], nor = [], uv = [], col = [], idx = [], c = new THREE.Color();
    for (const [x, z, w, d, h, colour, sx, sy, y0 = 0] of list) {
      const base = pos.length / 3, ou = Math.floor(hsh(x, z) * 8) / 8, ov = Math.floor(hsh(z, x) * 16) / 16;
      c.set(colour);
      for (let v = 0; v < 24; v++) {
        pos.push(x + tp[v * 3] * w, y0 + (tp[v * 3 + 1] + 0.5) * h, z + tp[v * 3 + 2] * d);
        nor.push(tn[v * 3], tn[v * 3 + 1], tn[v * 3 + 2]);
        const f = Math.floor(v / 4);
        if (f === 2 || f === 3) uv.push(0.004, 0.004);
        else {
          const um = Math.max(1, Math.round((f < 2 ? d : w) / sx)) / 8, vm = Math.max(1, Math.round(h / sy)) / 16;
          uv.push(ou + tu[v * 2] * um, ov + tu[v * 2 + 1] * vm);
        }
        col.push(c.r, c.g, c.b);
      }
      for (let i = 0; i < ti.length; i++) idx.push(base + ti[i]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    const m = new THREE.Mesh(geo, tex.lit ? new THREE.MeshLambertMaterial({ map: tex.face, emissiveMap: tex.lit, emissive: new THREE.Color('#ffffff'), vertexColors: true }) : new THREE.MeshLambertMaterial({ map: tex.face, vertexColors: true }));
    m.frustumCulled = false;
    g.add(m);
  }

  const TINTS = ['#6a6460', '#5e5a58', '#726a62', '#5a5f68', '#6b5b52', '#4f5560', '#7a7068', '#5a524c'];
  // Places that stay clear of the generated city: the field and its streets, the river, the landmarks.
  const KEEP = [
    [-835, 835, -84, 655], [-2700, 2700, -84, 20], [-2700, 2700, 120, 330], [-2700, 2700, 424, 655],
    [-9000, 9000, -1300, -690], [-95, 95, -700, -84], [-70, 70, -1900, -1300],
    [-350, -90, -420, -220], [-440, -322, -180, -84], [290, 575, -640, -290], [1420, 2180, -680, -120], [430, 690, -2280, -2020],
  ];
  function cityList(rnd, warn, keep = KEEP, tints = TINTS, innerZ0 = -700) {
    const out = [], clear = (x0, x1, z0, z1) => !keep.some(k => x0 < k[1] && x1 > k[0] && z0 < k[3] && z1 > k[2]);
    const fill = (X0, X1, Z0, Z1, cell, gap, height, sx, sy) => {
      for (let gz = Z0; gz < Z1; gz += cell) for (let gx = X0; gx < X1; gx += cell) {
        const w = cell - gap - rnd() * cell * 0.25, d = cell - gap - rnd() * cell * 0.25;
        const x = gx + gap / 2 + w / 2 + rnd() * (cell - gap - w), z = gz + gap / 2 + d / 2 + rnd() * (cell - gap - d);
        if (!clear(x - w / 2, x + w / 2, z - d / 2, z + d / 2) || rnd() < 0.06) continue;
        const h = height(x, z);
        out.push([x, z, w, d, h, tints[Math.floor(rnd() * tints.length)], sx, sy]);
        if (h > 260 && rnd() < 0.5) out.push([x, z, w * 0.7, d * 0.7, h * (0.12 + rnd() * 0.2), tints[Math.floor(rnd() * tints.length)], sx, sy, h]);
        if (h > 500) warn.push([x, h * 1.0 + 4, z]);
      }
    };
    // The district round the field: low buildings in front, mid-rise behind and at the sides.
    // The near side and the flanks stay low, so a camera swung down low or round the side still sees the fight.
    fill(-2700, 2700, innerZ0, 2600, 112, 16, (x, z) => {
      if (z > 600) return 16 + rnd() * 22 + Math.max(0, z - 1800) * 0.04;
      if (z < -80) return 46 + rnd() * 70 + (-z - 90) * 0.24 * (0.5 + rnd());
      return 46 + rnd() * 50 + (Math.abs(x) - 830) * 0.05 * (0.5 + rnd());
    }, 12, 14);
    // Downtown across the river, and the skyline all round.
    fill(-2700, 2700, -5000, -1300, 230, 46, (x, z) => (220 + rnd() * 300 + (-z - 1300) * 0.16 * (0.5 + rnd())) * (rnd() < 0.08 ? 1.6 : 1), 20, 24);
    for (const [X0, X1, Z0, Z1] of [[-6000, -2700, -5000, -700], [2700, 6000, -5000, -700]]) fill(X0, X1, Z0, Z1, 300, 70, () => 180 + rnd() * 420, 26, 30);
    for (const [X0, X1, Z0, Z1] of [[-6000, -2700, -700, 5000], [2700, 6000, -700, 5000], [-2700, 2700, 2600, 5000]]) {
      fill(X0, X1, Z0, Z1, 260, 60, (x, z) => 40 + rnd() * 60 + Math.max(0, Math.hypot(x, z - 280) - 3000) * 0.06, 14, 16);
    }
    return out;
  }

  // ---------- landmarks ----------
  function gcpd(K, city, signs) {
    // Gotham Central: an art deco block with a stepped central tower; the Bat-Signal stands on top.
    const cx = -220, cz = -320;
    city.push([cx, cz, 250, 170, 150, '#6e6a62', 12, 14], [cx, cz, 110, 110, 60, '#77726a', 12, 14, 150]);
    for (let i = 0; i < 11; i++) K.add('box', cx - 115 + i * 23, 75, cz + 86, 4, 150, 3, '#8a857c');
    K.add('box', cx, 152, cz, 254, 4, 174, '#8a857c');
    K.add('box', cx, 212, cz, 114, 4, 114, '#8a857c');
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.add('pyr', cx + x * 50, 214, cz + z * 50, 10, 14, 10, '#8a857c');
    K.add('box', cx, 14, cz + 86, 46, 28, 2, '#2a2620');
    K.add('glow', cx, 14, cz + 87, 40, 24, 1, '#ffd890');
    for (const s of [-1, 1]) { K.add('cyl', cx + s * 30, 12, cz + 92, 1.2, 24, 1.2, IRON); K.add('glowBall', cx + s * 30, 26, cz + 92, 3.4, 4, 3.4, '#5a8aff'); }
    for (let k = 0; k < 5; k++) K.add('box', cx, 1 + k * 1.2, cz + 92 + k * 3, 70, 2.4 + k * 0, 3, '#5a5650');
    signs.push({ text: 'GOTHAM CITY POLICE', col: '#f2e6c0', x: cx, y: 40, z: cz + 88, w: 120, h: 12, ry: 0, carved: true });
    gargoyle(K, cx + 57, 214, cz + 57, PI / 4, 2.4); gargoyle(K, cx - 57, 214, cz + 57, -PI / 4, 2.4);
    batman(K, cx + 57 + 2, 214 + 20, cz + 57 + 2, PI / 4, 2.6);
    return { x: cx - 14, y: 214, z: cz - 10 };
  }
  function monarch(K, signs, neonL) {
    // The Monarch Theatre at the end of Crime Alley: a marquee ringed with bulbs, a tall blade sign.
    const cx = -382, z1 = -82;
    K.add('box', cx, 34, z1 - 46, 104, 68, 92, '#6a4a3e');
    K.add('box', cx, 69, z1 - 46, 108, 3, 96, '#8a6a52');
    K.add('box', cx, 31, z1 + 9, 96, 12, 18, '#2a1a1e');
    K.add('glow', cx, 24.6, z1 + 9, 92, 0.6, 16, '#ffe2a8');
    for (let i = 0; i < 4; i++) K.add('glow', cx - 33 + i * 22, 10, z1 + 0.6, 16, 18, 1, '#ffcf88');
    for (let i = 0; i < 4; i++) K.add('glow', cx - 46 + (i < 2 ? i * 6 : 80 + (i - 2) * 6), 10, z1 + 0.6, 4, 16, 1, '#f04a4a');
    for (let i = 0; i <= 32; i++) neonL.push([cx - 48 + i * 3, 37.4, z1 + 18.3, 1, 1, 1, '#ffe8a8', 3 + (i % 2), 'ball'], [cx - 48 + i * 3, 24.8, z1 + 18.3, 1, 1, 1, '#ffe8a8', 4 - (i % 2), 'ball']);
    signs.push({ text: 'THE MARK OF ZORRO', col: '#1a1a1a', x: cx, y: 31, z: z1 + 18.3, w: 84, h: 7, ry: 0, carved: true });
    K.add('glow', cx, 31, z1 + 18.2, 90, 10, 0.4, '#fff0d0');
    K.add('box', cx, 64, z1 + 4, 16, 64, 4, '#2a1a1e');
    for (let i = 0; i <= 20; i++) for (const s of [-1, 1]) neonL.push([cx + s * 8.6, 34 + i * 3.1, z1 + 4, 0.9, 0.9, 3.6, '#ffd890', 3 + ((i + (s > 0 ? 1 : 0)) % 2), 'ball']);
    signs.push({ text: 'MONARCH', col: '#ff3a5a', x: cx, y: 64, z: z1 + 6.2, w: 12, h: 56, ry: 0, ch: 0, vertical: true });
  }
  function cathedral(K) {
    const cx = 432, z1 = -330, S = '#4c4a46', D = '#3a3835';
    K.add('box', cx, 70, z1 - 140, 130, 140, 260, S);
    K.add('roof', cx, 140, z1 - 150, 250, 60, 130, '#2e2e32', 0, PI / 2, 0);
    for (const s of [-1, 1]) {
      const tx = cx + s * 46;
      K.add('box', tx, 125, z1 - 26, 48, 250, 50, S);
      K.add('pyr', tx, 250, z1 - 26, 40, 110, 42, D);
      for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { K.add('box', tx + px * 22, 262, z1 - 26 + pz * 23, 5, 24, 5, D); K.add('pyr', tx + px * 22, 274, z1 - 26 + pz * 23, 6, 18, 6, D); }
      for (let k = 0; k < 3; k++) K.add('glow', tx, 150 + k * 30, z1 - 0.4, 7, 20, 1, k === 2 ? '#3a3020' : '#d8a050');
      gargoyle(K, tx + 24, 232, z1 - 2, PI / 4 * s, 2.6); gargoyle(K, tx - 24, 232, z1 - 2, -PI / 4 * s, 2.6);
    }
    K.add('cyl', cx, 160, z1 + 0.6, 30, 2, 30, D, PI / 2, 0, 0);
    K.add('glowBall', cx, 160, z1 + 1.2, 25, 25, 1, '#a8406a');
    for (let k = 0; k < 12; k++) K.add('box', cx, 160, z1 + 2, 1.4, 50, 0.6, D, 0, 0, k * PI / 12);
    K.add('glowBall', cx, 160, z1 + 2.2, 6, 6, 0.6, '#ffcf6a');
    K.add('box', cx, 40, z1 + 1, 40, 80, 2, D);
    K.add('glow', cx, 34, z1 + 2, 30, 64, 0.6, '#5a3a20');
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { K.add('box', cx + s * 66, 70, z1 - 30 - i * 26, 6, 140, 8, D); K.add('glow', cx + s * 65.4, 80, z1 - 43 - i * 26, 0.6, 40, 8, i % 2 ? '#c24a5a' : '#4a6ad0'); }
  }
  function arkham(K, signs) {
    // Arkham Asylum on its island across the river: a Gothic pile with a central tower, a wall and guard towers.
    const cx = -1240, cz = -1010, S = '#5a5a54', D = '#3a3a36', SL = '#2a2c34', GL = '#a8e8a0';
    K.add('box', cx, 7, cz, 700, 14, 380, '#2a2b28');
    for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; K.add('rock', cx + Math.cos(a) * 350, 6, cz + Math.sin(a) * 190, 30 + hsh(i, 1) * 30, 14 + hsh(i, 2) * 12, 26, '#262722', 0, a, 0); }
    K.add('box', cx, 64, cz - 30, 300, 100, 90, S);
    K.add('roof', cx, 114, cz - 30, 304, 40, 94, SL);
    for (const s of [-1, 1]) { K.add('box', cx + s * 190, 50, cz - 10, 90, 72, 170, S); K.add('roof', cx + s * 190, 86, cz - 10, 174, 30, 94, SL, 0, PI / 2, 0); }
    K.add('box', cx, 130, cz - 30, 70, 232, 70, S);
    K.add('pyr', cx, 246, cz - 30, 74, 70, 74, SL);
    K.add('glowBall', cx, 196, cz + 6, 12, 12, 1, '#e8f0c0');
    for (let i = 0; i < 12; i++) for (let f = 0; f < 3; f++) K.add('glow', cx - 140 + i * 25.5, 34 + f * 26, cz + 15.6, 6, 10, 1, hsh(i, f) < 0.45 ? GL : '#1a2018');
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) K.add('glow', cx + s * 190 - 30 + i * 12, 44, cz + 75.6, 5, 9, 1, hsh(i, s) < 0.4 ? GL : '#1a2018');
    for (const [x0, x1, z0, z1] of [[-320, 320, 150, 160], [-320, 320, -160, -150], [-320, -310, -160, 160], [310, 320, -160, 160]]) {
      if (z0 === 150) { K.add('box', cx - 180, 27, cz + 155, 280, 26, 10, D); K.add('box', cx + 180, 27, cz + 155, 280, 26, 10, D); continue; }
      K.add('box', cx + (x0 + x1) / 2, 27, cz + (z0 + z1) / 2, x1 - x0, 26, z1 - z0, D);
    }
    for (const s of [-1, 1]) { K.add('box', cx + s * 40, 40, cz + 155, 14, 52, 14, D); }
    K.add('box', cx, 58, cz + 155, 94, 8, 10, D);
    signs.push({ text: 'ARKHAM ASYLUM', col: '#d8e8c8', x: cx, y: 58, z: cz + 161, w: 80, h: 7, ry: 0, carved: true });
    const towers = [];
    for (const [x, z] of [[-315, -155], [315, -155], [-315, 155], [315, 155]]) {
      K.add('cyl', cx + x, 50, cz + z, 14, 72, 14, D); K.add('cone', cx + x, 86, cz + z, 18, 26, 18, SL);
      towers.push([cx + x, 92, cz + z]);
    }
    return towers;
  }
  function bridge(K) {
    // A suspension bridge carrying the cross street over the river.
    const x = 0, za = -690, zb = -1310, t1 = -830, t2 = -1170, deck = 46, top = 250, C = '#5a5e66';
    K.add('box', x, deck, (za + zb) / 2, 56, 7, za - zb, '#3a3c42');
    for (const s of [-1, 1]) K.add('box', x + s * 27, deck + 4, (za + zb) / 2, 1.4, 3, za - zb, C);
    for (const tz of [t1, t2]) {
      for (const s of [-1, 1]) K.add('box', x + s * 30, top / 2, tz, 9, top, 12, C);
      for (const y of [deck + 50, top - 30]) K.add('box', x, y, tz, 66, 8, 10, C);
      for (const s of [-1, 1]) K.add('glowBall', x + s * 30, top + 3, tz, 2.6, 2.6, 2.6, '#ff2a2a');
    }
    const cable = z => {
      if (z > t1) return deck + 8 + (top - deck - 8) * (za - z) / (za - t1);
      if (z < t2) return deck + 8 + (top - deck - 8) * (z - zb) / (t2 - zb);
      const u = (z - (t1 + t2) / 2) / ((t1 - t2) / 2);
      return deck + 14 + (top - deck - 14) * u * u;
    };
    for (const s of [-1, 1]) {
      let pz = za, py = cable(za);
      for (let z = za - 20; z >= zb; z -= 20) {
        const y = cable(z);
        strut(K, 'box', x + s * 30, py, pz, x + s * 30, y, z, 1.6, '#8a8e96');
        if (y - deck > 14) K.add('box', x + s * 30, (deck + y) / 2, z, 0.5, y - deck, 0.5, '#6a6e76');
        pz = z; py = y;
      }
      for (let z = za; z >= zb; z -= 31) K.add('glowBall', x + s * 27, deck + 9, z, 1.6, 1.6, 1.6, '#ffd890');
      for (let z = za - 15; z >= zb; z -= 62) K.add('glowBall', x + s * 30, cable(z) + 1, z, 1.2, 1.2, 1.2, '#fff2d0');
    }
    for (const z of [-695, -1295]) K.add('box', 0, 4, z, 18000, 10, 12, '#34363a');
  }
  function wayneTower(K, city, signs) {
    const cx = 560, cz = -2150;
    city.push([cx, cz, 210, 210, 950, '#5d6b86', 20, 24], [cx, cz, 168, 168, 380, '#617090', 20, 24, 950], [cx, cz, 120, 120, 300, '#66769a', 20, 24, 1330]);
    K.add('box', cx, 1640, cz, 96, 20, 96, '#7a88a8');
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
      K.add('glow', cx - 40 + i * 16, 1700, cz + s * 49, 3, 120, 1, '#bfe0ff');
      K.add('glow', cx + s * 49, 1700, cz - 40 + i * 16, 1, 120, 3, '#bfe0ff');
    }
    K.add('pyr', cx, 1650, cz, 92, 150, 92, '#8a96b4');
    K.add('cyl', cx, 1880, cz, 2.4, 180, 2.4, '#9aa4bc');
    signs.push({ text: 'WAYNE ENTERPRISES', col: '#e8f0ff', x: cx, y: 1260, z: cz + 106, w: 200, h: 20, ry: 0, ch: 0, carved: true });
    return [cx, 1972, cz];
  }
  function aceChemicals(K, signs) {
    const cx = 1780, cz = -400, ry = -1.0;
    K.add('box', cx, 40, cz, 300, 80, 160, '#4a4a46');
    K.add('box', cx - 60, 70, cz - 40, 120, 60, 60, '#55554e');
    for (let i = 0; i < 3; i++) { K.add('cyl', cx - 120 + i * 80, 50, cz + 130, 34, 100, 34, '#7a7a72'); K.add('cone', cx - 120 + i * 80, 100, cz + 130, 36, 12, 36, '#5a5a54'); }
    for (const s of [-1, 1]) { K.add('cyl', cx + 90 + s * 30, 150, cz - 40, 9, 300, 9, '#5a4a44'); K.add('glowBall', cx + 90 + s * 30, 302, cz - 40, 3, 3, 3, '#ff2a2a'); }
    for (const s of [-1, 1]) K.add('box', cx + s * 120, 120, cz + 80, 3, 80, 3, IRON);
    K.add('box', cx, 150, cz + 80, 250, 3, 3, IRON);
    signs.push({ text: 'ACE CHEMICALS', col: '#ff3030', x: cx, y: 120, z: cz + 82, w: 240, h: 40, ry: 0, ch: 1 });
    signs.push({ text: 'ACE CHEMICALS', col: '#ff3030', x: cx, y: 120, z: cz + 78, w: 240, h: 40, ry: PI, ch: 1 });
    return [[cx + 60, 300, cz - 40], [cx + 120, 300, cz - 40]];
  }

  // ---------- moving scenery ----------
  function batPath(x, cx, cy, s) {
    const P = [[0, -14], [7, -34], [12, -16], [24, -20], [58, -40], [100, 0], [76, 6], [54, 18], [30, 26], [0, 42]];
    const C = [null, null, null, [18, -20], [34, -42], [90, -34], [86, -8], [64, -2], [42, 8], [14, 18]];
    const X = u => cx + u * s / 100, Y = v => cy + v * s / 100;
    x.beginPath(); x.moveTo(X(0), Y(-14));
    for (let k = 1; k < P.length; k++) C[k] ? x.quadraticCurveTo(X(C[k][0]), Y(C[k][1]), X(P[k][0]), Y(P[k][1])) : x.lineTo(X(P[k][0]), Y(P[k][1]));
    for (let k = P.length - 1; k >= 1; k--) C[k] ? x.quadraticCurveTo(X(-C[k][0]), Y(C[k][1]), X(-P[k - 1][0]), Y(P[k - 1][1])) : x.lineTo(X(-P[k - 1][0]), Y(P[k - 1][1]));
    x.closePath();
  }
  function batSignal(g, tick, api, src) {
    const emblemTex = api.canvas(512, 256, (x, w, h) => {
      x.save(); x.translate(w / 2, h / 2); x.scale(1, h / w);
      const gr = x.createRadialGradient(0, 0, 0, 0, 0, w / 2);
      gr.addColorStop(0, 'rgba(255,250,214,0.95)'); gr.addColorStop(0.6, 'rgba(255,238,170,0.88)'); gr.addColorStop(0.78, 'rgba(255,222,140,0.4)'); gr.addColorStop(1, 'rgba(255,210,120,0)');
      x.fillStyle = gr; x.beginPath(); x.arc(0, 0, w / 2, 0, TAU); x.fill(); x.restore();
      x.fillStyle = 'rgba(10,10,16,0.92)'; batPath(x, w / 2, h / 2 + 4, w * 0.3); x.fill();
    });
    const haloTex = api.canvas(256, 128, (x, w, h) => {
      x.save(); x.translate(w / 2, h / 2); x.scale(1, h / w);
      const gr = x.createRadialGradient(0, 0, 0, 0, 0, w / 2);
      gr.addColorStop(0, 'rgba(255,236,190,0.3)'); gr.addColorStop(1, 'rgba(255,220,160,0)');
      x.fillStyle = gr; x.beginPath(); x.arc(0, 0, w / 2, 0, TAU); x.fill(); x.restore();
    });
    const emblem = new THREE.Mesh(new THREE.PlaneGeometry(600, 300), new THREE.MeshBasicMaterial({ map: emblemTex, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(1500, 750), new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    const beamGeo = new THREE.CylinderGeometry(1, 0.05, 1, 28, 1, true); beamGeo.translate(0, 0.5, 0);
    const beamMat = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const beam = new THREE.Mesh(beamGeo, beamMat('#fff0c0')), core = new THREE.Mesh(beamGeo, beamMat('#fff6dc'));
    core.material.opacity = 0.14;
    const head = new THREE.Group();
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(15, 13, 26, 18), api.lambert('#3a3c42')); drum.rotation.x = PI / 2; head.add(drum);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(13, 20), new THREE.MeshBasicMaterial({ color: '#fff4d0' })); lens.position.z = 13.2; head.add(lens);
    const yoke = new THREE.Mesh(new THREE.BoxGeometry(4, 26, 4), api.lambert('#2a2c30')); yoke.position.y = -14; head.add(yoke);
    head.position.set(src.x, src.y + 26, src.z);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(8, 12, 12, 10), api.lambert('#2a2c30')); stand.position.set(src.x, src.y + 6, src.z);
    for (const o of [emblem, halo, beam, core]) { o.frustumCulled = false; g.add(o); }
    beam.renderOrder = core.renderOrder = 8; halo.renderOrder = 9; emblem.renderOrder = 10;
    // The low cloud bank over downtown that the signal lands on.
    const r = seeded(43), n = 46, bank = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshLambertMaterial({ color: '#3a3c4c', emissive: '#1c1a24', transparent: true, opacity: 0.55, depthWrite: false }), n);
    for (let i = 0; i < n; i++) { const sc = 260 + r() * 300; _q1.identity(); bank.setMatrixAt(i, _m.compose(_p.set(-3400 + r() * 6800, 640 + r() * 160, -1560 - r() * 500), _q1, _s.set(sc * 1.8, sc * 0.45, sc))); }
    bank.frustumCulled = false; g.add(bank);
    g.add(head, stand);
    const T = new THREE.Vector3(), S = head.position;
    tick.push(clock => {
      T.set(src.x + 700 * Math.sin(clock * 0.07), 660 + 30 * Math.sin(clock * 0.21), -1380 + 120 * Math.sin(clock * 0.05 + 1.3));
      _d.copy(T).sub(S); const L = _d.length(); _d.multiplyScalar(1 / L);
      _q1.setFromUnitVectors(UP, _d);
      beam.quaternion.copy(_q1); beam.position.copy(S); beam.scale.set(170, L - 20, 170);
      core.quaternion.copy(_q1); core.position.copy(S); core.scale.set(70, L - 20, 70);
      head.lookAt(T);
      emblem.position.copy(T); emblem.lookAt(S);
      halo.position.copy(T).addScaledVector(_d, 30); halo.lookAt(S);
    });
  }

  // Rain fills a box round the point the camera looks at (drops stay put in the world and wrap round the box),
  // so it reads as rain close up and never as a grey slab from far away.
  function rain(g, tick, rnd, blocks) {
    const n = 2600, BW = 2200, BD = 2200, base = new Float32Array(n * 3), pos = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) { base[i * 3] = rnd() * BW; base[i * 3 + 1] = rnd() * 1000; base[i * 3 + 2] = rnd() * BD; }
    const wrap = (v, W) => ((v % W) + W) % W - W / 2;
    let cx = 0, cz = 280;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#b4c2dc', transparent: true, opacity: 0.42, depthWrite: false }));
    lines.frustumCulled = false; g.add(lines);
    const m = 900, splash = new Float32Array(m * 3), sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.BufferAttribute(splash, 3));
    const pts = new THREE.Points(sgeo, new THREE.PointsMaterial({ color: '#c8d4ea', size: 2.6, transparent: true, opacity: 0.7, depthWrite: false }));
    pts.frustumCulled = false; g.add(pts);
    const roofs = blocks || [];
    const top = (x, z) => { let h = 0; for (const b of roofs) if (x > b[0] && x < b[1] && z > b[2] && z < b[3] && b[4] > h) h = b[4]; return h; };
    const cache = new Float32Array(m * 3), cyc = new Int32Array(m).fill(-1);
    tick.push((clock, cam) => {
      const H = 1000, wind = 0.2;
      if (cam) {
        // Centre the box between the camera and the field, nearer the camera when it is far out.
        _d.set(0, 0, -1).applyQuaternion(cam.quaternion);
        const k = cam.position.y > 1 && _d.y < -0.05 ? Math.min(cam.position.y / -_d.y, 1600) : 900;
        cx = cam.position.x + _d.x * k; cz = cam.position.z + _d.z * k;
      }
      for (let i = 0; i < n; i++) {
        const y = ((base[i * 3 + 1] - clock * 1050 * (0.9 + (i % 5) * 0.05)) % H + H) % H;
        const x = cx + wrap(base[i * 3] + (H - y) * wind - cx, BW), z = cz + wrap(base[i * 3 + 2] - cz, BD);
        pos[i * 6] = x; pos[i * 6 + 1] = y; pos[i * 6 + 2] = z;
        pos[i * 6 + 3] = x + 24 * wind; pos[i * 6 + 4] = y - 24; pos[i * 6 + 5] = z;
      }
      geo.attributes.position.needsUpdate = true;
      for (let i = 0; i < m; i++) {
        const t = clock * 2.2 + i / m * 7, c = Math.floor(t), ph = t - c;
        if (cyc[i] !== c) {
          cyc[i] = c;
          const x = -800 + hsh(i, c) * 1600, z = -60 + hsh(c, i * 1.7) * 700;
          cache[i * 3] = x; cache[i * 3 + 1] = top(x, z) + 1; cache[i * 3 + 2] = z;
        }
        const on = ph < 0.25;
        splash[i * 3] = cache[i * 3]; splash[i * 3 + 1] = on ? cache[i * 3 + 1] + ph * 6 : -50; splash[i * 3 + 2] = cache[i * 3 + 2];
      }
      sgeo.attributes.position.needsUpdate = true;
    });
  }

  function lightning(g, tick, look) {
    const reduce = typeof reducedMotion !== 'undefined' && reducedMotion;
    const hemi = new THREE.HemisphereLight('#cfd8ff', '#4a5070', 0); g.add(hemi);
    const segs = 22, bolt = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#eef2ff', transparent: true, opacity: 0, fog: false, depthWrite: false }), segs);
    bolt.frustumCulled = false; g.add(bolt);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(8600, 16, 10), new THREE.MeshBasicMaterial({ color: '#7d88b8', transparent: true, opacity: 0, side: THREE.BackSide, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.frustumCulled = false; g.add(glow);
    const baseFog = new THREE.Color(look.horizon), flashFog = new THREE.Color('#8890b0');
    let cur = -1, big = false;
    const shape = n => {
      // A jagged main channel from the clouds to the skyline, and one fork.
      const bx = (hsh(n, 1.3) - 0.5) * 6000, bz = -2600 - hsh(n, 2.9) * 2200, y0 = 1350, y1 = 120, main = 15;
      let px = bx, py = y0, pz = bz, k = 0, fork = null;
      const seg = (ax, ay, az, cx, cy, cz) => {
        _d.set(cx - ax, cy - ay, cz - az); const L = _d.length(); _q1.setFromUnitVectors(UP, _d.multiplyScalar(1 / L));
        bolt.setMatrixAt(k++, _m.compose(_p.set((ax + cx) / 2, (ay + cy) / 2, (az + cz) / 2), _q1, _s.set(k < main + 1 ? 26 : 14, L, 26)));
      };
      for (let i = 1; i <= main; i++) {
        const nx = bx + (hsh(n, i) - 0.5) * 360 + (i % 2 ? 50 : -50), ny = y0 - (y0 - y1) * i / main, nz = bz + (hsh(i, n) - 0.5) * 200;
        seg(px, py, pz, nx, ny, nz);
        if (i === 5) fork = [nx, ny, nz];
        px = nx; py = ny; pz = nz;
      }
      let [fx, fy, fz] = fork;
      while (k < segs) { const nx = fx + 90 + hsh(k, n) * 120, ny = fy - 110, nz = fz + (hsh(n, k) - 0.5) * 80; seg(fx, fy, fz, nx, ny, nz); fx = nx; fy = ny; fz = nz; }
      bolt.instanceMatrix.needsUpdate = true;
    };
    tick.push(clock => {
      const P = 10, n = Math.floor(clock / P), t = clock - (n * P + 1.5 + hsh(n, 3.1) * 6);
      if (n !== cur) { cur = n; big = hsh(n, 8.7) > 0.25 || n % 3 === 1; shape(n); }
      let f = 0;
      if (t >= 0 && t < 1.4) f = t < 0.07 ? 1 : t < 0.15 ? 0.15 : t < 0.24 ? 0.85 : 0.85 * Math.exp(-(t - 0.24) * 5);
      if (!big) f *= 0.45;
      bolt.visible = big && f > 0.02; bolt.material.opacity = Math.min(1, f * 1.4);
      hemi.intensity = f * (reduce ? 0.18 : 1.0);
      glow.visible = !reduce && f > 0.01; glow.material.opacity = f * 0.32;
      const fog = g.parent && g.parent.fog;
      if (fog) fog.color.copy(baseFog).lerp(flashFog, reduce ? 0 : f * 0.55);
    });
  }

  function steam(g, tick, vents) {
    const per = 14, mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshLambertMaterial({ color: '#c9ced8', emissive: '#30343e', transparent: true, opacity: 0.15, depthWrite: false }), vents.length * per);
    vents.forEach(([, , , dark], i) => { for (let k = 0; k < per; k++) mesh.setColorAt(i * per + k, new THREE.Color(dark ? '#55575c' : '#ffffff')); });
    mesh.frustumCulled = false; g.add(mesh);
    tick.push(clock => {
      vents.forEach(([x, y, z, dark, big], i) => {
        const sc = big || 1;
        for (let k = 0; k < per; k++) {
          const ph = (clock * (dark ? 0.22 : 0.32) + k / per + i * 0.173) % 1, s = (4 + ph * 24) * sc * (ph > 0.75 ? (1 - ph) * 4 : 1);
          _q1.identity();
          mesh.setMatrixAt(i * per + k, _m.compose(_p.set(x + ph * 40 * sc + Math.sin(k * 2.3 + clock) * 4, y + 2 + ph * 120 * sc, z + Math.cos(k * 1.7) * 5 - ph * 10), _q1, _s.set(s, s * 0.8, s)));
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  }

  // ---------- the district ----------
  DISTRICT_PROPS.dcgotham = (K, g, look, env, rnd, tick, api) => {
    for (const k in texCache) delete texCache[k];
    const pools = [], signs = Q.signs.splice(0), neonL = Q.neon.splice(0), sirens = Q.sirens.splice(0), smoke = Q.smoke.splice(0);
    // Sidewalks and kerbs.
    for (const [x0, x1, z0, z1] of SIDEWALKS) {
      K.add('box', (x0 + x1) / 2, 0.5, (z0 + z1) / 2, x1 - x0, 1, z1 - z0, '#3e4146');
      if (z1 - z0 < 20) for (const z of [z0, z1]) K.add('box', (x0 + x1) / 2, 0.6, z, x1 - x0, 1.2, 1, '#55585e');
    }
    for (const z of [-73, 627]) { K.add('box', 0, 0.5, z, 5400, 1, 14, '#3e4146'); K.add('box', 0, 0.6, z + (z < 0 ? 7 : -7), 5400, 1.2, 1, '#55585e'); }
    // The streets carry on past the field: kerbs, lane lines, lamps and parked cars out to the edge of town.
    const cr = seeded(57);
    for (const sd of [-1, 1]) {
      const xm = sd * 1765, L = 1870;
      for (const [z0, z1] of [[8, 20], [120, 132], [318, 330], [412, 424]]) { K.add('box', xm, 0.5, (z0 + z1) / 2, L, 1, z1 - z0, '#3e4146'); for (const z of [z0, z1]) K.add('box', xm, 0.6, z, L, 1.2, 1, '#55585e'); }
      K.add('box', sd * 829, 0.5, 285, 12, 1, 740, '#3e4146');
      for (const z of [223, 229, 525]) K.add('box', xm, 0.15, z, L, 0.2, 2.4, '#8a7430');
      for (let x = 860; x < 2700; x += 44) for (const z of [176, 274]) K.add('box', sd * (x + 11), 0.15, z, 22, 0.2, 2.4, '#7a7a76');
      for (let x = 900; x < 2700; x += 150) { lamp(K, sd * x, 126, 0, pools); lamp(K, sd * (x + 75), 324, PI, pools); lamp(K, sd * x, 418, 0, pools); }
      for (let x = 880; x < 2650; x += 60) for (const z of [146, 302, 440, 640]) {
        if (cr() < 0.45) continue;
        const col = pickOf(['#2a2d38', '#5a1e1e', '#3a3f3a', '#1e2a40', '#6a6a70', '#e3b11c'], x, z), cx = sd * (x + cr() * 10);
        K.add('box', cx, 5.4, z, 44, 5.6, 20, col); K.add('box', cx, 10.6, z, 22, 4.8, 17, '#1b2230'); K.add('box', cx, 3, z, 45, 1.2, 21, '#1a1a1c');
        K.add('glow', cx - sd * 22, 5.6, z, 0.5, 1.2, 14, '#ff2a1a');
      }
    }
    // Lamps, traffic lights, hydrants, manholes, the steam pipe's barricades.
    for (const [x, z, s] of LAMPS) if (!inBlock(env, x, z, 3)) lamp(K, x, z, z < 200 && z > 50 ? 0 : z > 300 && z < 400 ? PI : z > 400 ? 0 : PI, pools);
    for (const x of [-760, -540, -320, -100, 120, 340, 560, 780]) lamp(K, x, -76, 0, pools);
    for (let z = -150; z > -690; z -= 120) { lamp(K, -88, z, PI / 2, pools); lamp(K, 88, z - 60, -PI / 2, pools); }
    trafficLight(K, -78, 136, 1); trafficLight(K, 78, 316, -1); trafficLight(K, 78, 136, 1); trafficLight(K, -78, 316, -1);
    for (const [x, z] of [[-200, 136], [260, 136], [-480, 318], [400, 424], [-620, 424], [640, 318]]) {
      if (inBlock(env, x, z, 2)) continue;
      K.add('cyl', x, 3.5, z, 1.8, 7, 1.8, '#b82a22'); K.add('sphere', x, 7.2, z, 1.8, 1.6, 1.8, '#b82a22'); K.add('cyl', x, 4.5, z, 2.6, 1, 0.8, '#b82a22', PI / 2, 0, 0);
    }
    for (const [x, z] of VENTS.concat(MANHOLES)) {
      if (inBlock(env, x, z, 4)) continue;
      K.add('cyl', x, 0.75, z, 7, 0.5, 7, '#2a2b2e'); K.add('cyl', x, 0.95, z, 5.6, 0.3, 5.6, '#3a3b3f');
    }
    for (const [x, z] of [[-24, 214], [24, 238], [-20, 240], [22, 212]]) {
      K.add('box', x, 6, z, 14, 2.4, 1, '#ff7a1a'); K.add('box', x, 6, z + 0.1, 4, 2.6, 1.1, '#f2f0ea');
      for (const s of [-1, 1]) strut(K, 'box', x + s * 6, 7, z, x + s * 7, 0, z + 3, 0.8, '#d8d4cc');
    }
    // Phone booth, mailbox and trash cans on the corners; a bus-stop sign.
    K.add('box', -96, 11, 316, 8, 22, 8, '#2a3a5a'); K.add('glow', -96, 14, 320.2, 6, 12, 0.4, '#e8f0ff');
    K.add('box', 96, 4.5, 134, 6, 9, 5, '#2a4a9a'); K.add('cyl', 96, 9, 134, 3, 2, 2.5, '#2a4a9a', 0, 0, PI / 2);
    for (const [x, z] of [[-150, 318], [210, 318], [-420, 134], [480, 134], [-260, 424], [300, 424]]) if (!inBlock(env, x, z, 3)) K.add('cyl', x, 4, z, 2.8, 8, 2.8, '#3a3e3a');
    K.add('cyl', 350, 16, 424, 0.6, 32, 0.6, '#5a5e66'); K.add('box', 350, 30, 424, 0.6, 6, 8, '#2f6a4a');
    // Puddles across the streets, warm pools under the lamps, neon smeared on the wet asphalt.
    const r = seeded(31);
    for (let i = 0; i < 70; i++) {
      const x = -790 + r() * 1580, z = -55 + r() * 670, rad = 8 + r() * 22;
      if (inBlock(env, x, z, rad * 0.6)) continue;
      pools.push([x, z, rad, r() < 0.5 ? '#2e3c56' : '#34445e', 0.3 + r() * 0.35, r() * PI]);
    }
    pools.push([-382, 100, 26, '#6a2050', 1.4, 0], [-382, 60, 18, '#2a4a60', 1.2, 0], [387, 90, 26, '#1e4a66', 1.4, 0], [387, 50, 16, '#4a2a6a', 1.1, 0]);
    pools.push([-277, 210, 34, '#3a1830', 0.7, 0.4], [-246, 236, 28, '#18284a', 0.7, 0.4]);
    for (const [x0, x1, z0, z1, , kind, hint] of env.blocks) if (kind === 'dc_shop') {
      const s = SHOPS[hint] || SHOPS.deli, c = new THREE.Color(s.col).multiplyScalar(0.35).getStyle();
      pools.push([(x0 + x1) / 2, z1 + 16, (x1 - x0) * 0.4, c, 0.3, 0], [(x0 + x1) / 2, z0 - 16, (x1 - x0) * 0.4, c, 0.3, 0]);
    }
    pools.push([-382, -40, 40, '#4a3a20', 0.6, 0]);
    puddles(g, pools, api);

    // The city beyond the field.
    const city = [], warn = [], farSigns = [];
    const sigSrc = gcpd(K, city, farSigns);
    monarch(K, farSigns, neonL);
    cathedral(K);
    const towers = arkham(K, farSigns);
    bridge(K);
    warn.push(wayneTower(K, city, farSigns));
    const stacks = aceChemicals(K, farSigns);
    farSigns.push({ text: 'I BELIEVE IN HARVEY DENT', col: '#f4f4f0', x: 190, y: 0, z: -95, w: 92, h: 22, ry: 0, carved: true, bg: '#1e3a6a' });
    const landmarks = city.splice(0);
    city.push(...cityList(r, warn));
    // Rooftop water towers, antennas and spires on the city round about.
    for (const [x, z, w, d, h, , , , y0] of city) {
      if (y0) continue;
      const v = hsh(x, z);
      if (h < 170 && v < 0.3 && Math.abs(x) < 2700 && z > -1300) {
        const rr = Math.min(w, d) * 0.14, tx = x + w * 0.2, tz = z - d * 0.15;
        for (const [sx, sz] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) K.add('cyl', tx + sx * rr * 0.6, h + 5, tz + sz * rr * 0.6, 0.8, 10, 0.8, '#2a2724');
        K.add('cyl', tx, h + 10 + rr * 0.8, tz, rr, rr * 1.6, rr, '#5a4030'); K.add('cone', tx, h + 10 + rr * 1.6, tz, rr * 1.05, rr * 0.5, rr * 1.05, '#3a2e24');
      } else if (h > 420 && v < 0.35) {
        K.add('pyr', x, h, z, w * 0.5, h * 0.18, d * 0.5, '#5a5e68');
        K.add('cyl', x, h + h * 0.18 + 30, z, 1.4, 60, 1.4, '#7a7e86');
      } else if (v > 0.85) K.add('cyl', x, h + 15, z, 0.8, 30, 0.8, '#5a5e66');
    }
    // The Harvey Dent billboard on whatever roof stands behind the back lane at x = 190.
    const under = city.filter(c => !c[8] && Math.abs(c[0] - 190) < c[2] / 2 && c[1] - c[3] / 2 < -96 && c[1] + c[3] / 2 > -96).reduce((m, c) => Math.max(m, c[4]), 30);
    const bb = farSigns.find(o => o.bg); bb.y = under + 26; bb.z = -96;
    for (const s of [-1, 1]) K.add('box', 190 + s * 36, (under + 14) / 2, -98, 2, under + 14, 2, IRON);
    K.add('box', 190, under + 26, -97.4, 96, 26, 1, '#222');
    for (const s of [-1, 0, 1]) { K.add('box', 190 + s * 30, under + 41, -92, 0.6, 3, 4, IRON); K.add('glowBall', 190 + s * 30, under + 40, -89, 1.6, 1.2, 1.6, '#fff2d0'); }
    cityMesh(g, city.concat(landmarks), cityTextures(api));

    // The river, black and rippling, with the city's lights smeared on it.
    const water = api.canvas(512, 128, (x, w, h) => {
      x.fillStyle = '#0b1018'; x.fillRect(0, 0, w, h);
      const rr = seeded(5);
      for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${90 + rr() * 60},${110 + rr() * 50},${150 + rr() * 60},${0.05 + rr() * 0.12})`; x.fillRect(rr() * w, rr() * h, 10 + rr() * 50, 1); }
      for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,${190 + rr() * 50},120,${0.1 + rr() * 0.2})`; x.fillRect(rr() * w, rr() * h, 2 + rr() * 6, 1); }
    });
    water.wrapS = water.wrapT = THREE.RepeatWrapping; water.repeat.set(36, 2);
    const river = new THREE.Mesh(new THREE.PlaneGeometry(18000, 600), new THREE.MeshBasicMaterial({ map: water }));
    river.rotation.x = -PI / 2; river.position.set(0, 1.2, -995); g.add(river);
    tick.push(clock => { water.offset.x = clock * 0.02; water.offset.y = Math.sin(clock * 0.3) * 0.02; });

    // Text signs, neon and the police lights.
    const flick = buildSigns(g, api, signs.concat(farSigns));
    const tubes = buildNeon(g, neonL);
    const sirenMats = {};
    for (const side of ['r', 'b']) {
      const L = sirens.filter(s => s[3] === side);
      const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: side === 'r' ? '#ff2a2a' : '#3a6aff' }), Math.max(1, L.length));
      L.forEach(([x, y, z], i) => { _q1.identity(); m.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q1, _s.set(1.8, 1.4, 1.8))); });
      m.frustumCulled = false; g.add(m); sirenMats[side] = m;
    }
    const warnM = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff2a1a', fog: false }), warn.length);
    warn.forEach(([x, y, z], i) => { _q1.identity(); warnM.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q1, _s.set(6, 6, 6))); });
    warnM.frustumCulled = false; g.add(warnM);
    // A few coloured lights: Crime Alley's neon, the second alley, the marquee, the wrecked cruiser's lights.
    const alley = new THREE.PointLight('#ff3a9a', 1.3, 230, 1.6); alley.position.set(-382, 34, 84);
    const alley2 = new THREE.PointLight('#38c8ff', 1.1, 220, 1.6); alley2.position.set(387, 34, 84);
    const marquee = new THREE.PointLight('#ffcf88', 1.2, 240, 1.5); marquee.position.set(-382, 30, -50);
    const siren = new THREE.PointLight('#ff2a2a', 1.6, 300, 1.6); siren.position.set(-277, 26, 210);
    g.add(alley, alley2, marquee, siren);
    tick.push(clock => {
      for (const [mat, ch, seed] of flick) mat.color.setScalar(flicker(ch, clock, seed));
      for (const [mat, ch] of tubes) mat.color.setScalar(flicker(ch, clock, ch * 0.37));
      const ph = Math.floor(clock * (calm() ? 1 : 7)) % 4, red = ph < 2;
      sirenMats.r.visible = red && ph !== 1; sirenMats.b.visible = !red && ph !== 3;
      siren.color.set(red ? '#ff2a2a' : '#2a5aff'); siren.intensity = (ph % 2 ? 0.3 : 1.7);
      alley.intensity = 1.3 * (0.75 + 0.25 * flicker(1, clock, 0.2));
      warnM.visible = Math.floor(clock * 0.9) % 2 === 0;
    });

    // Weather and moving scenery.
    const vents = VENTS.filter(([x, z]) => !inBlock(env, x, z, 4)).map(([x, z]) => [x, 0, z, 0, 1]);
    for (const s of smoke) vents.push(s[3] ? [s[0], s[1], s[2], 0, 1.8] : [s[0], s[1], s[2], 1, 0.6]);
    for (const [x, y, z] of stacks) vents.push([x, y, z, 1, 4]);
    steam(g, tick, vents);
    batSignal(g, tick, api, sigSrc);
    // Arkham's searchlights.
    const geo = new THREE.ConeGeometry(70, 1400, 16, 1, true); geo.translate(0, -700, 0);
    const mat = new THREE.MeshBasicMaterial({ color: '#dff0e0', transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const beams = towers.slice(0, 3).map(([x, y, z], i) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.frustumCulled = false; g.add(m); return [m, i * 2.1]; });
    tick.push(clock => { for (const [m, ph] of beams) m.rotation.set(PI + 0.7 + Math.sin(clock * 0.27 + ph) * 0.35, 0, Math.sin(clock * 0.19 + ph) * 0.9); });
    rain(g, tick, r, env.blocks);
    lightning(g, tick, look);
  };

  // ---------- the street surface ----------
  GROUND_PAINT.dcwetstreet = (x, w, h, r) => {
    const X = v => (v + 810) * w / 1620, Z = v => (v + 90) * h / 740;
    const rect = (x0, x1, z0, z1) => x.fillRect(X(x0), Z(z0), X(x1) - X(x0), Z(z1) - Z(z0));
    x.fillStyle = '#2f333a'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.07})`; x.fillRect(r() * w, r() * h, 1.5, 1.5); }
    for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(12,14,18,${0.18 + r() * 0.2})`; x.fillRect(r() * w, r() * h, 6 + r() * 26, 3 + r() * 10); }
    x.fillStyle = '#3a3d42';
    for (const [x0, x1, z0, z1] of SIDEWALKS) rect(x0, x1, z0, z1);
    // Lane markings: a double yellow line down the avenue, white lanes, a dashed centre on the front street.
    x.fillStyle = 'rgba(226,180,60,0.85)';
    for (const [a, b] of [[-810, -96], [96, 810]]) { rect(a, b, 222, 224.5); rect(a, b, 227.5, 230); rect(a, b, 523, 526); }
    x.fillStyle = 'rgba(230,230,224,0.7)';
    for (let a = -800; a < 800; a += 44) if (Math.abs(a) > 110) { rect(a, a + 22, 175, 177.5); rect(a, a + 22, 273, 275.5); }
    // Crosswalks and stop lines at the intersection.
    for (const s of [-1, 1]) {
      for (let z = 146; z < 306; z += 11) rect(s > 0 ? 70 : -92, s > 0 ? 92 : -70, z, z + 6);
      for (let a = -66; a < 66; a += 11) { rect(a, a + 6, 128, 146); rect(a, a + 6, 304, 322); }
      rect(s > 0 ? 100 : -103, s > 0 ? 103 : -100, 146, 306);
    }
    // Skid marks to the wrecked cruiser.
    x.strokeStyle = 'rgba(8,8,10,0.6)'; x.lineWidth = 1.6;
    for (const dz of [-6, 6]) { x.beginPath(); x.moveTo(X(-470), Z(170 + dz)); x.quadraticCurveTo(X(-360), Z(178 + dz), X(-300), Z(206 + dz)); x.stroke(); }
    // The wet sheen: soft bluish streaks, and light from the lamps smeared toward the viewer.
    for (let i = 0; i < 90; i++) {
      const px = r() * w, py = r() * h, rad = 6 + r() * 22;
      const gr = x.createRadialGradient(px, py, 0, px, py, rad); gr.addColorStop(0, `rgba(120,140,180,${0.06 + r() * 0.08})`); gr.addColorStop(1, 'rgba(120,140,180,0)');
      x.fillStyle = gr; x.fillRect(px - rad, py - rad, rad * 2, rad * 2);
    }
    for (const [lx, lz] of LAMPS) {
      const px = X(lx), py = Z(lz + (lz < 200 && lz > 50 ? 8 : -8));
      x.save(); x.translate(px, py); x.scale(1, 2.6);
      const gr = x.createRadialGradient(0, 0, 0, 0, 0, 7); gr.addColorStop(0, 'rgba(255,200,120,0.22)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
      x.fillStyle = gr; x.fillRect(-7, -7, 14, 14); x.restore();
    }
  };
  // =================== Metropolis: Centennial Park, under the Daily Planet ===================
  const LIME = '#d9d1bf', LIME_D = '#bdb4a0', BRONZE = '#9a7a44', PAVE = '#ddd5c4';

  BLOCK_STYLES.dcm_terrace = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, (h - 0.8) / 2, cz, w, h - 0.8, d, '#c9c1ae');
    K.add('box', cx, h - 0.4, cz, w - 0.6, 0.8, d - 0.6, PAVE);
    for (let x = x0 + 30; x < x1; x += 30) K.add('box', x, h + 0.04, cz, 0.6, 0.1, d - 2, '#bdb5a4');
    K.add('box', cx, h + 0.3, z1 - 0.6, w + 1, 0.6, 1.4, '#ece6d8');
    // A balustrade along the back, flagpoles flying the city's banners, globe lamps along the front.
    for (let x = x0 + 3; x < x1; x += 5) K.add('box', x, h + 2, z0 + 1.5, 1.4, 4, 1.4, '#e0d8c6');
    K.add('box', cx, h + 4.2, z0 + 1.5, w, 0.8, 2.2, '#ece6d8');
    for (let i = 0; i < 9; i++) {
      const x = x0 + 40 + i * (w - 80) / 8;
      K.add('cyl', x, h + 1, z0 + 9, 2.4, 2, 2.4, '#b8b0a0'); K.add('cyl', x, h + 30, z0 + 9, 0.6, 60, 0.6, '#d0d0d0');
      K.add('box', x + 7.5, h + 52, z0 + 9, 15, 9, 0.4, ['#2a5ab8', '#c8202a', '#e8c020'][i % 3]); K.add('sphere', x, h + 60.6, z0 + 9, 1, 1, 1, '#d8b04a');
    }
    for (const x of [x0 + 20, -150, 150, x1 - 20]) { K.add('cyl', x, h + 14, z1 - 6, 0.9, 28, 0.9, '#3a3a3e'); K.add('sphere', x, h + 29, z1 - 6, 3, 3, 3, '#f4f0e0'); }
    for (const x of [-300, 300]) { K.add('box', x, h + 3, cz, 40, 6, 14, '#bdb5a4'); K.add('sphere', x - 12, h + 9, cz, 6, 5, 6, '#4f8a3a'); K.add('sphere', x + 10, h + 9, cz, 7, 6, 6, '#5a9a42'); }
  };
  BLOCK_STYLES.dcm_step = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2;
    K.add('box', cx, h / 2, (z0 + z1) / 2, w, h, d, '#d2cab8');
    K.add('box', cx, h * 0.25, z1 - d * 0.25, w, h * 0.5, d * 0.5, '#c6bea9');
    for (const z of [z0 + d * 0.5, z1]) K.add('box', cx, (z === z1 ? h * 0.5 : h) + 0.05, z - 0.3, w, 0.1, 0.6, '#ece6d8');
  };
  BLOCK_STYLES.dcm_office = (K, b) => {
    const [x0, x1, z0, z1, h, , hint] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, (h - 1) / 2, cz, w, h - 1, d, LIME);
    roofTop(K, x0, x1, z0, z1, h, '#b8b2a6');
    K.add('box', cx, 2, cz, w + 0.8, 4, d + 0.8, LIME_D);
    K.add('box', cx, h - 1.8, cz, w + 2.4, 2.2, d + 2.4, '#ece6d8');
    K.add('box', cx, 13.2, cz, w + 0.6, 1, d + 0.6, BRONZE);
    parapet(K, x0, x1, z0, z1, h, LIME);
    windows(K, x0, x1, z0, z1, [7.5, 19], { w: 7.5, h: 8.5, gap: 11, lit: 0, glass: GLASS, sill: BRONZE });
    for (let x = x0 + 5.5; x < x1; x += 11) K.add('box', x, h / 2, z1 + 0.7, 1.6, h - 4, 1.2, '#ece6d8');
    K.add('box', cx, 12, z1 + 5, 22, 0.8, 10, BRONZE); K.add('box', cx, 5.5, z1 + 0.6, 12, 11, 1, '#5a7898');
    // A roof terrace: parasols, tables, planters.
    for (let i = 0; i < 3; i++) {
      const tx = x0 + w * (0.25 + i * 0.25), tz = z0 + d * 0.62;
      K.add('cyl', tx, h + 5, tz, 0.4, 10, 0.4, '#e8e8e8'); K.add('cone', tx, h + 8.5, tz, 7, 3, 7, ['#c8282a', '#2a5ab8', '#f2d040'][i]);
      K.add('cyl', tx, h + 2.6, tz, 3, 0.5, 3, '#e8e8e8');
    }
    for (let x = x0 + 6; x < x1 - 4; x += 14) { K.add('box', x, h + 1.6, z1 - 4, 8, 3.2, 3, '#8a7a66'); K.add('sphere', x, h + 4, z1 - 4, 4, 2.6, 2, '#4f8a3a'); }
    if (hint === 'planet') sign({ text: 'WGBS-TV', col: '#1e3a8a', x: cx, y: 22, z: z1 + 1.4, w: 30, h: 6, ry: 0, carved: true, bg: '#ece6d8' });
    if (hint === 'star') sign({ text: 'S.T.A.R. LABS', col: '#1a1a1a', x: cx, y: 22, z: z1 + 1.4, w: 40, h: 6, ry: 0, carved: true, bg: '#ece6d8' });
  };
  BLOCK_STYLES.dcm_kiosk = (K, b) => {
    // A Metro entrance: a glass pavilion in green ironwork with a barrel roof; the stairs go down at the back.
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, G = '#2e5a3a';
    K.add('box', cx, 1, cz, w, 2, d, '#8a8478');
    for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) K.add('box', px, (h - 4) / 2, pz, 2, h - 4, 2, G);
    for (const z of [z0 + 0.5, z1 - 0.5]) K.add('box', cx, (h - 4) / 2 + 1, z, w - 2, h - 6, 0.6, '#b8d0e4');
    for (const x of [x0 + 0.5, x1 - 0.5]) K.add('box', x, (h - 4) / 2 + 1, cz, 0.6, h - 6, d - 2, '#b8d0e4');
    K.add('box', cx, h - 4, cz, w + 2, 1.2, d + 2, G);
    K.add('cyl', cx, h - 3.4, cz, d / 2 + 1, w + 2, 4.5, G, 0, 0, PI / 2);
    for (const z of [z0 - 0.6, z1 + 0.6]) sign({ text: 'METRO', col: '#ffffff', bg: '#2e5a3a', x: cx, y: h - 7, z, w: 20, h: 4.4, ry: z > cz ? 0 : PI, carved: true });
    for (const s of [-1, 1]) { K.add('cyl', cx + s * (w / 2 + 3), 9, z1 + 3, 0.6, 18, 0.6, G); K.add('sphere', cx + s * (w / 2 + 3), 19, z1 + 3, 2.4, 2.4, 2.4, '#f2f0e0'); }
  };
  BLOCK_STYLES.dcm_shop = (K, b) => shop(K, b, true);
  BLOCK_STYLES.dcm_planter = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h / 2, cz, w, h, d, '#c4bcaa');
    K.add('box', cx, h - 0.6, cz, w - 3, 0.8, d - 3, '#4a3a2a');
    K.add('box', cx, h + 0.3, cz, w + 1, 0.6, d + 1, '#ddd5c4');
    for (const s of [-1, 1]) {
      const tx = cx + s * w * 0.25;
      K.add('cyl', tx, h + 10, cz, 1.2, 20, 1.2, '#6a4a30');
      K.add('sphere', tx, h + 24, cz, 11, 10, 11, '#4f8a3a'); K.add('sphere', tx + 5, h + 20, cz + 3, 7, 6, 7, '#5f9a48'); K.add('sphere', tx - 5, h + 21, cz - 3, 7, 7, 7, '#47803a');
    }
    for (let i = 0; i < 8; i++) K.add('sphere', x0 + 3 + i * (w - 6) / 7, h + 1, cz + (i % 2 ? 3 : -3), 1.6, 1.2, 1.6, ['#e8405a', '#f2d040', '#ffffff', '#c86ad8'][i % 4]);
    for (const z of [z0 - 5, z1 + 5]) { K.add('box', cx, 3.4, z, w * 0.6, 0.8, 4, '#7a5a3a'); K.add('box', cx, 5.6, z + (z < cz ? -1.8 : 1.8), w * 0.6, 3, 0.6, '#7a5a3a'); for (const s of [-1, 1]) K.add('box', cx + s * w * 0.27, 1.6, z, 0.8, 3.2, 3.4, '#2a2a2e'); }
  };
  BLOCK_STYLES.dcm_fountain = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = (x1 - x0) / 2;
    K.add('cyl', cx, 1.5, cz, r + 9, 3, r + 9, '#c4bcaa');
    K.add('cyl', cx, h / 2, cz, r, h, r, '#d2cab8');
    K.add('cyl', cx, h + 0.4, cz, r + 1.4, 0.8, r + 1.4, '#ece6d8');
    K.add('cyl', cx, h - 1.6, cz, r - 1.5, 0.6, r - 1.5, '#4a9ad0');
    K.add('cyl', cx, h - 1.2, cz, r - 8, 0.4, r - 8, '#7cc0e8');
  };
  BLOCK_STYLES.dcm_statue = (K, b) => {
    // Superman in bronze, hands on hips, cape streaming, on a granite pedestal in the fountain.
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, base = 24, S = (h - base) / 48, BR = '#a3854a', BD = '#7a6236';
    K.add('box', cx, (base + 8) / 2, cz, 18, base - 8, 18, '#d8d0bc');
    K.add('box', cx, base - 0.5, cz, 20, 1, 20, '#ece6d8');
    sign({ text: 'SUPERMAN', col: '#5a4a2a', x: cx, y: base - 7, z: z1 + 0.2, w: 15, h: 2.6, ry: 0, carved: true });
    const P = frame(K, cx, base, cz, 0, S);
    for (const sd of [-1, 1]) {
      P('box', sd * 2.8, 11, 0, 4.2, 22, 4.6, BR, 0, sd * 0.1);
      P('box', sd * 3.4, 1, 1, 4.4, 2.2, 6.4, BD);
      strut(K, 'box', cx + sd * 6.6 * S, base + 37 * S, cz, cx + sd * 10.5 * S, base + 29 * S, cz - 1 * S, 2.8 * S, BR);
      strut(K, 'box', cx + sd * 10.5 * S, base + 29 * S, cz - 1 * S, cx + sd * 6.4 * S, base + 23.5 * S, cz + 0.5 * S, 2.6 * S, BR);
      P('sphere', sd * 6.2, 23.5, 0.5, 1.8, 1.8, 1.8, BR);
    }
    P('box', 0, 29, 0, 11, 14, 6.4, BR);
    P('box', 0, 35, 0, 13, 6, 7, BR);
    P('box', 0, 22.6, 0, 11.4, 1.8, 6.8, BD);
    P('box', 0, 33.2, 3.4, 4, 4, 0.8, BD, 0, PI / 4);
    P('box', 0, 39.2, 0, 4, 2, 4, BR);
    P('sphere', 0, 42.6, 0.3, 3.3, 4, 3.6, BR);
    P('box', 0, 45.4, -0.2, 6.4, 1.6, 6.6, BD);
    P('box', 0, 20, -5.2, 14, 32, 1.2, BD, -0.28, 0, 0);
    P('box', 5.6, 16, -6.4, 7, 26, 1, BD, -0.4, -0.2, 0.5);
  };
  BLOCK_STYLES.dcm_car = (K, b) => car(K, b, pickOf(['#c8282a', '#2a5ab8', '#f2f2f2', '#e3b11c', '#2a2d38', '#5a8a5a', '#9aa3ad'], b[0], b[2]));
  BLOCK_STYLES.dcm_bus = (K, b) => bus(K, b, true);
  BLOCK_STYLES.dcm_van = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, L = x1 - x0, W = z1 - z0;
    K.add('box', cx - L * 0.08, 11.5, cz, L * 0.84, 17, W, '#f2f2f2');
    K.add('box', cx + L * 0.38, 8.5, cz, L * 0.2, 11, W, '#f2f2f2');
    K.add('box', cx + L * 0.36, 15.4, cz, L * 0.12, 6, W * 0.9, '#3a4a5c');
    K.add('box', cx - L * 0.08, 7, cz, L * 0.84 + 0.4, 2.4, W + 0.4, '#2a5ab8');
    K.add('box', cx, 3, cz, L + 0.6, 1.2, W + 0.6, '#1a1a1c');
    for (const fx of [-0.36, 0.32]) for (const s of [-1, 1]) K.add('cyl', cx + fx * L, 4, cz + s * W * 0.48, 4, 2, 4, '#121214', PI / 2, 0, 0);
    K.add('cyl', cx - L * 0.2, 22, cz, 1, 4, 1, '#c8c8c8'); K.add('sphere', cx - L * 0.2, 25, cz, 8, 8, 2, '#e8e8e8', 0.7, 0.5, 0);
    K.add('cyl', cx + L * 0.05, 30, cz, 0.6, 20, 0.6, '#c8c8c8');
    for (const z of [z0 - 0.3, z1 + 0.3]) sign({ text: 'WGBS NEWS', col: '#2a5ab8', x: cx - L * 0.1, y: 14, z, w: 34, h: 5, ry: z > cz ? 0 : PI, carved: true });
  };

  // The Daily Planet: an art deco tower straight behind the plaza, the golden globe turning on its roof.
  function dailyPlanet(K, city, signs, g, tick, api) {
    const cx = 0, cz = -340, C = '#d8d0bc';
    city.push([cx, cz, 240, 200, 200, C, 12, 14], [cx, cz, 170, 150, 110, C, 12, 14, 200], [cx, cz, 120, 110, 60, C, 12, 14, 310]);
    for (let i = 0; i < 9; i++) K.add('box', cx - 112 + i * 28, 100, cz + 101, 4, 200, 3, '#ece6d8');
    for (let i = 0; i < 7; i++) K.add('box', cx - 72 + i * 24, 255, cz + 76, 3.4, 110, 3, '#ece6d8');
    for (const [y, w, d] of [[201, 246, 206], [311, 176, 156], [371, 126, 116]]) K.add('box', cx, y, cz, w, 3, d, '#ece6d8');
    K.add('box', cx, 18, cz + 101, 60, 36, 2, '#3a3428'); K.add('box', cx, 18, cz + 102.4, 54, 30, 0.6, '#6a8aa8');
    for (let k = 0; k < 4; k++) K.add('box', cx, 1 + k * 1.5, cz + 106 + k * 3.5, 90, 2 + k * 0, 3.5, '#c4bcaa');
    K.add('cyl', cx, 384, cz, 30, 18, 30, '#c9c1ae'); K.add('cyl', cx, 395, cz, 36, 4, 36, '#ece6d8');
    signs.push({ text: 'DAILY PLANET', col: '#1a1a1a', x: cx, y: 290, z: cz + 76.4, w: 150, h: 18, ry: 0, carved: true, bg: '#ece6d8' });
    signs.push({ text: 'THE DAILY PLANET', col: '#2a2418', x: cx, y: 44, z: cz + 101.6, w: 110, h: 9, ry: 0, carved: true });
    const tex = api.canvas(256, 128, (x, w, h) => {
      x.fillStyle = '#d6aa3e'; x.fillRect(0, 0, w, h);
      const r = seeded(23); x.fillStyle = '#b8862a';
      for (let i = 0; i < 16; i++) { x.beginPath(); x.ellipse(r() * w, h * (0.2 + r() * 0.6), 10 + r() * 26, 6 + r() * 16, r() * 3, 0, TAU); x.fill(); }
      x.strokeStyle = 'rgba(120,80,20,0.6)'; x.lineWidth = 1.5;
      for (let i = 1; i < 8; i++) { x.beginPath(); x.moveTo(i * w / 8, 0); x.lineTo(i * w / 8, h); x.stroke(); }
      for (let j = 1; j < 4; j++) { x.beginPath(); x.moveTo(0, j * h / 4); x.lineTo(w, j * h / 4); x.stroke(); }
    });
    const globe = new THREE.Mesh(new THREE.SphereGeometry(48, 32, 20), new THREE.MeshLambertMaterial({ map: tex, emissive: '#3a2a08' }));
    globe.position.set(cx, 446, cz);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(64, 2.6, 8, 48), api.lambert('#c89a38'));
    ring.position.copy(globe.position); ring.rotation.set(PI / 2 - 0.35, 0, 0.2);
    g.add(globe, ring);
    for (const s of [-1, 1]) K.add('box', cx + s * 20, 420, cz, 3, 42, 3, '#c9c1ae');
    tick.push(clock => { globe.rotation.y = clock * 0.35; });
    return globe.position;
  }
  function lexCorp(K, city, signs) {
    const cx = 1100, cz = -1500;
    city.push([cx, cz, 200, 200, 1150, '#4a5868', 20, 24], [cx, cz, 150, 150, 200, '#4f5e70', 20, 24, 1150]);
    K.add('pyr', cx, 1350, cz, 150, 260, 150, '#3a4656');
    K.add('cyl', cx, 1660, cz, 2, 100, 2, '#9aa4b0');
    signs.push({ text: 'LEXCORP', col: '#1a8a3a', x: cx, y: 1260, z: cz + 76, w: 130, h: 26, ry: 0, carved: true, bg: '#e8eef2' });
    return [cx, 1712, cz];
  }
  function starLabs(K) {
    const cx = -1300, cz = -720;
    K.add('box', cx, 40, cz, 340, 80, 220, '#e8e6e0');
    for (let i = 0; i < 12; i++) K.add('box', cx - 160 + i * 29, 40, cz + 110.6, 18, 60, 1, '#6f90b4');
    K.add('sphere', cx, 80, cz, 110, 90, 110, '#f2f2f0');
    K.add('box', cx, 130, cz + 60, 20, 40, 8, '#c8c8c8', 0.8, 0, 0);
    K.add('sphere', cx, 120, cz, 112, 6, 112, '#c8202a');
  }

  // The monorail on its viaduct along the boulevard behind the plaza, a train gliding along it.
  function monorail(K, g, tick, api) {
    const z = -150, y = 74, C = '#d8d4cc';
    K.add('box', 0, y, z, 7000, 6, 10, C);
    for (let x = -3400; x <= 3400; x += 140) { K.add('box', x, y / 2, z, 8, y, 8, '#c4c0b8'); K.add('box', x, y - 6, z, 16, 6, 12, C); }
    const train = new THREE.Group(), body = api.lambert('#f2f2f2'), stripe = api.lambert('#c8202a'), glass = api.lambert('#3a4a5c');
    for (let i = 0; i < 4; i++) {
      const car = new THREE.Mesh(new THREE.BoxGeometry(70, 16, 14), body); car.position.set(i * 74, 0, 0); train.add(car);
      const s = new THREE.Mesh(new THREE.BoxGeometry(70.4, 2, 14.4), stripe); s.position.set(i * 74, -3, 0); train.add(s);
      const w = new THREE.Mesh(new THREE.BoxGeometry(60, 5, 14.6), glass); w.position.set(i * 74, 3, 0); train.add(w);
    }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(8, 12, 8), body); nose.scale.set(1.6, 1, 0.9); nose.position.set(3 * 74 + 36, 0, 0); train.add(nose);
    g.add(train);
    tick.push(clock => { train.position.set(((clock * 160) % 7000) - 3500, y + 11, z); });
  }
  // Superman, circling the Daily Planet's globe.
  function superman(g, tick, api, centre) {
    const man = new THREE.Group(), red = api.lambert('#c8202a'), blue = api.lambert('#2a4ab8'), skin = api.lambert('#f0c8a0'), dark = api.lambert('#1a1a2a');
    const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); man.add(m); return m; };
    const box = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.SphereGeometry(1, 10, 8);
    add(box, blue, 0, 0, 0, 6, 5, 16);
    add(box, red, 0, -0.5, 5, 6.2, 5.2, 1.4);
    for (const s of [-1, 1]) { add(box, blue, s * 1.6, -0.5, -13, 2.4, 2.4, 12); add(box, red, s * 1.6, -0.5, -19.5, 2.6, 2.8, 3); }
    add(box, blue, 1.8, 0.5, 13, 2, 2, 12); add(ball, red, 1.8, 0.5, 19.5, 1.6, 1.6, 1.6);
    add(ball, skin, 0, 1.4, 10.5, 2.6, 2.8, 2.8); add(ball, dark, 0, 2.6, 10.2, 2.6, 1.2, 2.6);
    const cape = add(box, red, 0, 3.4, -10, 9, 0.5, 22);
    g.add(man);
    const trail = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.45, depthWrite: false }), 16);
    trail.frustumCulled = false; g.add(trail);
    const path = t => _p.set(centre.x + Math.sin(t * 0.32) * 330, centre.y - 40 + Math.sin(t * 0.7) * 50, centre.z + Math.cos(t * 0.32) * 260);
    const nx = new THREE.Vector3();
    tick.push(clock => {
      path(clock + 0.05); nx.copy(_p); path(clock);
      man.position.copy(_p); man.lookAt(nx); man.scale.setScalar(2.2);
      cape.rotation.x = Math.sin(clock * 9) * 0.08;
      for (let k = 0; k < 16; k++) {
        path(clock - (k + 1) * 0.06); const s = 7 * (1 - k / 16);
        _q1.identity(); trail.setMatrixAt(k, _m.compose(_p, _q1, _s.set(s, s, s)));
      }
      trail.instanceMatrix.needsUpdate = true;
    });
  }
  // A news helicopter circling over the boulevard.
  function chopper(g, tick, api) {
    const heli = new THREE.Group(), body = api.lambert('#2a5ab8'), white = api.lambert('#f2f2f2'), dark = api.lambert('#2a2a30');
    const m = (geo, mat, x, y, z, sx, sy, sz) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); heli.add(o); return o; };
    const box = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.SphereGeometry(1, 12, 8);
    m(ball, body, 0, 0, 0, 14, 9, 8); m(ball, api.lambert('#3a4a5c'), 8, 1.5, 0, 7, 6, 6.6);
    m(box, white, -18, 1.5, 0, 26, 2.4, 2); m(box, white, -30, 5, 0, 3, 8, 0.8);
    for (const s of [-1, 1]) m(box, dark, 0, -9, s * 5, 22, 1, 1);
    const rotor = m(box, dark, 0, 7, 0, 46, 0.4, 2.4), rotor2 = m(box, dark, 0, 7, 0, 2.4, 0.4, 46), tail = m(box, dark, -30, 5, 1.2, 1, 12, 1);
    g.add(heli);
    tick.push(clock => {
      const a = clock * 0.16;
      heli.position.set(Math.sin(a) * 900, 300 + Math.sin(clock * 0.5) * 16, -420 + Math.cos(a) * 320);
      heli.rotation.set(0, a + PI, 0.12);
      rotor.rotation.y = rotor2.rotation.y = clock * 30; tail.rotation.z = clock * 40;
    });
  }
  function jets(g, tick, cx, cz, top) {
    const n = 12, per = 8, m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshLambertMaterial({ color: '#d8f0ff', emissive: '#2a4a5a', transparent: true, opacity: 0.6, depthWrite: false }), n * per);
    m.frustumCulled = false; g.add(m);
    tick.push(clock => {
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU;
        for (let k = 0; k < per; k++) {
          const t = ((clock * 0.9 + k / per) % 1), r = 12 + t * 24, y = top + 8 + t * 22 - t * t * 30;
          _q1.identity(); m.setMatrixAt(i * per + k, _m.compose(_p.set(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r), _q1, _s.set(1.6, 1.6, 1.6)));
        }
      }
      m.instanceMatrix.needsUpdate = true;
    });
  }

  const METRO_TINTS = ['#c8c2b8', '#aab2bc', '#98a8b8', '#c4b8a4', '#8a9cb0', '#b8ae9c', '#d4cec4', '#7f92a8'];
  const METRO_KEEP = [
    [-835, 835, -84, 655], [-2700, 2700, -210, 20], [-2700, 2700, 430, 655], [-130, 130, -450, -230],
    [980, 1220, -1620, -1380], [-1480, -1120, -840, -600],
  ];
  function dayTextures(api) {
    const C = 8, R = 16, N = 256, cw = N / C, chh = N / R, r = seeded(91);
    const face = api.canvas(N, N, x => {
      x.fillStyle = '#dedad2'; x.fillRect(0, 0, N, N);
      x.fillStyle = 'rgba(0,0,0,0.08)'; for (let j = 0; j < R; j++) x.fillRect(0, j * chh + chh - 2, N, 2);
      for (let i = 0; i < C; i++) for (let j = 0; j < R; j++) {
        const gr = x.createLinearGradient(0, j * chh, 0, j * chh + chh);
        const v = r(); gr.addColorStop(0, v < 0.5 ? '#9ab8d8' : '#86a6c8'); gr.addColorStop(1, '#5f7fa4');
        x.fillStyle = gr; x.fillRect(i * cw + 6, j * chh + 3, cw - 12, chh - 5);
      }
    });
    face.wrapS = face.wrapT = THREE.RepeatWrapping;
    face.image.getContext('2d').fillStyle = '#8f8b84'; face.image.getContext('2d').fillRect(0, N - 5, 5, 5);
    return { face, lit: null };
  }

  DISTRICT_PROPS.dcmetropolis = (K, g, look, env, rnd, tick, api) => {
    for (const k in texCache) delete texCache[k];
    const signs = Q.signs.splice(0), neonL = Q.neon.splice(0); Q.sirens.length = 0; Q.smoke.length = 0;
    const pools = [];
    // Main Street's kerbs, the boulevard behind, lamps along both.
    for (const [z0, z1] of [[430, 444], [620, 634], [-84, -72], [8, 20]]) { K.add('box', 0, 0.5, (z0 + z1) / 2, 5400, 1, z1 - z0, '#cfc8b8'); for (const z of [z0, z1]) K.add('box', 0, 0.6, z, 5400, 1.2, 1, '#e4ded2'); }
    for (const sd of [-1, 1]) K.add('box', sd * 829, 0.5, 285, 12, 1, 740, '#cfc8b8');
    const lampAt = (x, z) => { K.add('cyl', x, 2, z, 2, 4, 2, '#2a2a30'); K.add('cyl', x, 22, z, 0.8, 40, 0.8, '#3a3a40'); K.add('box', x, 41, z, 6, 1, 1.4, '#3a3a40'); for (const s of [-1, 1]) K.add('sphere', x + s * 3, 42.4, z, 2, 2.2, 2, '#f4f0e0'); };
    for (let x = -2600; x <= 2600; x += 140) { if (Math.abs(x) > 100) lampAt(x, 437); lampAt(x + 70, 627); lampAt(x + 35, -78); }
    for (const sd of [-1, 1]) for (const z of [160, 260, 400]) if (!inBlock(env, sd * 470, z, 4)) lampAt(sd * 470, z);
    // Daily Planet newspaper boxes, a hot dog cart, benches round the fountain, pigeons.
    for (const [x, z] of [[-110, 436], [110, 436], [-96, 140], [96, 140], [-640, 436], [640, 436]]) { K.add('box', x, 4.5, z, 5, 9, 5, '#c8202a'); K.add('box', x, 7.5, z + 2.6, 4, 2.6, 0.4, '#f2f2f2'); }
    K.add('box', -200, 6, 420, 18, 8, 9, '#d8d8d8'); K.add('cyl', -200, 16, 420, 0.6, 20, 0.6, '#c8c8c8'); K.add('cone', -200, 24, 420, 14, 5, 14, '#f2d040');
    for (const s of [-1, 1]) K.add('cyl', -200 + s * 7, 2.6, 420 + 4.5, 2.6, 1, 2.6, '#1a1a1c', PI / 2, 0, 0);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + PI / 8, x = Math.cos(a) * 70, z = 280 + Math.sin(a) * 70;
      K.add('box', x, 3.4, z, 18, 0.8, 5, '#7a5a3a', 0, -a + PI / 2, 0); K.add('box', x + Math.cos(a) * 2.4, 5.8, z + Math.sin(a) * 2.4, 18, 3.4, 0.7, '#7a5a3a', 0, -a + PI / 2, 0);
    }
    const pr = seeded(61);
    for (let i = 0; i < 26; i++) { const a = pr() * TAU, d = 62 + pr() * 40, x = Math.cos(a) * d, z = 280 + Math.sin(a) * d * 0.9; K.add('sphere', x, 1.6, z, 1.6, 1.4, 2.2, pr() < 0.3 ? '#e8e8e8' : '#7a7e86', 0, a, 0); K.add('sphere', x + Math.cos(a) * 1.6, 2.8, z + Math.sin(a) * 1.6, 0.9, 0.9, 0.9, '#5a5e66'); }
    // Street trees along the boulevard and Main Street's far side.
    for (let x = -2550; x <= 2550; x += 100) for (const z of [-90, 645]) {
      K.add('cyl', x, 9, z, 1.2, 18, 1.2, '#6a4a30'); K.add('sphere', x, 24, z, 11, 10, 11, '#4f8a3a'); K.add('sphere', x + 4, 20, z + 3, 7, 6, 7, '#5f9a48');
    }
    // The city: the Daily Planet, LexCorp, S.T.A.R. Labs, the skyline in glass and limestone.
    const city = [], warn = [], farSigns = [];
    const globe = dailyPlanet(K, city, farSigns, g, tick, api);
    warn.push(lexCorp(K, city, farSigns));
    starLabs(K);
    const landmarks = city.splice(0);
    city.push(...cityList(seeded(37), warn, METRO_KEEP, METRO_TINTS, -1300));
    for (const [x, z, w, d, h, , , , y0] of city) {
      if (y0) continue;
      const v = hsh(x, z);
      if (h > 380 && v < 0.4) { K.add('pyr', x, h, z, w * 0.55, h * 0.16, d * 0.55, '#c8c4bc'); K.add('cyl', x, h + h * 0.16 + 24, z, 1.2, 48, 1.2, '#d0d0d0'); }
      else if (h < 200 && v < 0.45) { K.add('box', x - w * 0.18, h + 3, z - d * 0.1, w * 0.3, 6, d * 0.3, '#9a968e'); K.add('box', x + w * 0.22, h + 2, z + d * 0.18, 8, 4, 6, '#b8bcc2'); if (v < 0.15) K.add('box', x, h + 0.6, z + d * 0.25, w * 0.6, 1.2, d * 0.2, '#6f9a58'); }
    }
    cityMesh(g, city.concat(landmarks), dayTextures(api));
    buildSigns(g, api, signs.concat(farSigns));
    if (neonL.length) buildNeon(g, neonL);
    monorail(K, g, tick, api);
    superman(g, tick, api, globe);
    chopper(g, tick, api);
    jets(g, tick, 0, 280, 24);
  };

  GROUND_PAINT.dcplaza = (x, w, h, r) => {
    const X = v => (v + 810) * w / 1620, Z = v => (v + 90) * h / 740;
    const rect = (x0, x1, z0, z1) => x.fillRect(X(x0), Z(z0), X(x1) - X(x0), Z(z1) - Z(z0));
    // Granite paving with a grid of joints.
    x.fillStyle = '#bfb7a5'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 5) for (let j = 0; j < Z(430); j += 5) { x.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '90,80,60'},${r() * 0.08})`; x.fillRect(i, j, 5, 5); }
    x.fillStyle = 'rgba(120,110,90,0.35)';
    for (let i = 0; i < w; i += 5) x.fillRect(i, 0, 0.6, Z(430));
    for (let j = 0; j < Z(430); j += 5) x.fillRect(0, j, w, 0.6);
    // Bands of darker stone crossing at the fountain, and rings round it.
    x.fillStyle = 'rgba(150,130,100,0.45)'; rect(-12, 12, 120, 430); rect(-810, 810, 274, 286);
    x.strokeStyle = 'rgba(140,120,90,0.55)'; x.lineWidth = 2.4;
    for (const rad of [70, 98, 128]) { x.beginPath(); x.ellipse(X(0), Z(280), rad * w / 1620, rad * h / 740, 0, 0, TAU); x.stroke(); }
    x.fillStyle = 'rgba(170,60,50,0.35)';
    for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; x.beginPath(); x.arc(X(Math.cos(a) * 113), Z(280 + Math.sin(a) * 113), 2, 0, TAU); x.fill(); }
    // The boulevard behind, Main Street in front: asphalt with lane lines and crossings.
    x.fillStyle = '#55555a'; rect(-810, 810, -90, 12); rect(-810, 810, 438, 650);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.08})`; const zz = r() < 0.3 ? -90 + r() * 100 : 438 + r() * 212; x.fillRect(X(-810 + r() * 1620), Z(zz), 1.5, 1.5); }
    x.fillStyle = 'rgba(232,190,60,0.9)'; rect(-810, 810, 536, 538.5); rect(-810, 810, 541.5, 544);
    x.fillStyle = 'rgba(240,240,236,0.85)';
    for (let a = -800; a < 800; a += 44) { rect(a, a + 22, 488, 490.5); rect(a, a + 22, 592, 594.5); rect(a, a + 22, -40, -37.5); }
    for (const cx of [-110, 110]) for (let z = 446; z < 620; z += 11) rect(cx - 12, cx + 12, z, z + 6);
    x.fillStyle = '#cfc8b8'; rect(-810, 810, 430, 444);
  };
})();
