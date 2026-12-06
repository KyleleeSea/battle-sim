'use strict';
// How the Middle-earth maps look: Helm's Deep on a night of storm, and the Pelennor Fields at dawn. Visual only.

(() => {
  const C = c => new THREE.Color(c);
  const UP = new THREE.Vector3(0, 1, 0);
  const tmpM = new THREE.Matrix4(), tmpP = new THREE.Vector3(), tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpE = new THREE.Euler();
  const hsh = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
  const put = (m, i, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => { tmpQ.setFromEuler(tmpE.set(rx, ry, rz)); m.setMatrixAt(i, tmpM.compose(tmpP.set(x, y, z), tmpQ, tmpS.set(sx, sy, sz))); };

  const STONE = ['#8d877b', '#837d71', '#968f82', '#7b766b', '#8a8274'];
  const ROCK = ['#55514a', '#5e5950', '#4d4a44', '#665f55'];
  const DARK = '#6a655b', PAVE = '#7c766c', WOOD = '#4a3828', SLATE = '#363b45', LIT = '#ffb257';
  const stone = (a, b) => STONE[Math.floor(hsh(a, b) * STONE.length) % STONE.length];

  // Torches, fires and banners queued by the block styles, picked up by the district's props.
  const TORCHES = [], BANNERS = [];
  // Height of the terrain at (x, z), from the map's own block list.
  const hAt = (env, x, z) => { let m = 0; for (const b of env.blocks || []) if (x > b[0] && x < b[1] && z > b[2] && z < b[3] && b[4] > m) m = b[4]; return m; };

  // Merlons along one edge of a block ('n' z0, 's' z1, 'w' x0, 'e' x1), wherever the drop beyond it is a real fall.
  // Returns the runs of edge that got them, as [a0, a1] along the edge.
  function merlons(K, env, b, edge, y, opt = {}) {
    const [x0, x1, z0, z1] = b, alongX = edge === 'n' || edge === 's';
    const a0 = alongX ? x0 : z0, a1 = alongX ? x1 : z1, fixed = { n: z0, s: z1, w: x0, e: x1 }[edge], out = edge === 'n' || edge === 'w' ? -1 : 1;
    const step = opt.step || 16, th = opt.th || 5, drop = opt.drop || 30, runs = [];
    let run = null;
    for (let a = a0 + step / 2; a < a1 - 3; a += step) {
      const ox = alongX ? a : fixed + out * 6, oz = alongX ? fixed + out * 6 : a;
      if (y - hAt(env, ox, oz) <= drop) { run = null; continue; }
      const mx = alongX ? a : fixed - out * th / 2, mz = alongX ? fixed - out * th / 2 : a;
      K.add('box', mx, y + 4.5, mz, alongX ? 9 : th, 9, alongX ? th : 9, stone(mx, mz));
      if (run && run[1] >= a - step - 1) run[1] = a; else runs.push(run = [a, a]);
    }
    return runs;
  }
  const ring = (K, x0, x1, z0, z1, y, col) => {
    for (let x = x0 + 4.5; x <= x1 - 4.4; x += Math.max(12, (x1 - x0 - 9) / Math.max(1, Math.round((x1 - x0 - 9) / 14)))) for (const z of [z0 + 2.5, z1 - 2.5]) K.add('box', x, y + 5, z, 9, 10, 5, col || stone(x, z));
    for (let z = z0 + 14; z <= z1 - 14; z += Math.max(12, (z1 - z0 - 28) / Math.max(1, Math.round((z1 - z0 - 28) / 14)))) for (const x of [x0 + 2.5, x1 - 2.5]) K.add('box', x, y + 5, z, 5, 10, 9, col || stone(x, z));
  };

  // ---------- terrain blocks ----------
  // The Hornburg's rock: living rock below, the outer wall of the fortress above, the court paved on top.
  BLOCK_STYLES.lr_hornrock = (K, b, env) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rock = Math.round(h * 0.52);
    K.add('box', cx, rock / 2, cz, w, rock, d, ROCK[0]);
    K.add('box', cx, (rock + h) / 2, cz, w - 1, h - rock, d - 1, '#8b8579');
    K.add('box', cx, h - 0.8, cz, w, 1.6, d, PAVE);
    for (let x = x0 + 44; x < x1 - 10; x += 44) K.add('box', x, h + 0.05, cz, 1.2, 0.2, d - 2, '#5f5a52');
    for (let z = z0 + 40; z < z1 - 10; z += 40) K.add('box', cx, h + 0.05, z, w - 2, 0.2, 1.2, '#5f5a52');
    // Stores stacked against the back of the court: barrels, crates, a cart.
    for (let i = 0; i < 9; i++) {
      const x = x0 + 70 + i * 52 + hsh(i, 31) * 20, z = z0 + 10 + hsh(32, i) * 14;
      if (x > x1 - 50) break;
      if (i % 3 === 1) { K.add('box', x, h + 7, z, 14, 14, 14, '#6a5038', 0, hsh(i, 33), 0); K.add('box', x + 4, h + 19, z + 2, 10, 10, 10, '#5e4630', 0, hsh(i, 34), 0); }
      else for (let k = 0; k < 3; k++) K.add('cyl', x + k * 9, h + 6, z + (k % 2) * 6, 4.5, 12, 4.5, '#5a4030');
    }
    K.add('box', x0 + 40, h + 6, z0 + 22, 30, 4, 16, '#5a4430'); for (const s of [-1, 1]) K.add('cyl', x0 + 32, h + 6, z0 + 22 + s * 9, 6, 1.6, 6, '#3a2c20', Math.PI / 2, 0, 0);
    for (const y of [rock + 9, rock + 20]) { K.add('box', cx, y, z1 - 0.4, w - 1, 1.4, 1.4, DARK); K.add('box', x1 - 0.4, y, cz, 1.4, 1.4, d - 1, DARK); }
    K.add('box', cx, rock + 1, z1, w, 3, 3, '#5f5a51'); K.add('box', x1, rock + 1, cz, 3, 3, d, '#5f5a51');
    // Rough crags along the foot of the two faces that look onto the field.
    for (let i = 0; i < Math.ceil(w / 34); i++) {
      const x = x0 + 17 + i * 34, s = rock * (0.45 + hsh(i, x0) * 0.4);
      if (hAt(env, x, z1 + 8) < rock * 0.6) K.add('rock', x, s * 0.55, z1, s * 1.2, s, s * 0.5, ROCK[i % 4], hsh(i, 1), hsh(i, 2) * 3, 0);
    }
    for (let i = 0; i < Math.ceil(d / 34); i++) {
      const z = z0 + 17 + i * 34, s = rock * (0.45 + hsh(z, i) * 0.4);
      if (hAt(env, x1 + 8, z) < rock * 0.6) K.add('rock', x1, s * 0.55, z, s * 0.5, s, s * 1.2, ROCK[(i + 1) % 4], hsh(3, i), hsh(i, 4) * 3, 0);
    }
    // Battlements where the court looks down a sheer drop; torches and the banners of Rohan along the front.
    for (const [a0, a1] of merlons(K, env, b, 's', h)) {
      for (let x = a0 + 30; x < a1 - 10; x += 70) { K.add('cyl', x, h + 9, z1 - 8, 0.9, 18, 0.9, WOOD); TORCHES.push([x, h + 18, z1 - 8, 1]); }
      const L = a1 - a0;
      if (L > 60) for (const f of L > 100 ? [0.25, 0.75] : [0.5]) BANNERS.push(['rohan', a0 + L * f, h - 3, z1 + 2.5, 24, 42, 0]);
    }
    merlons(K, env, b, 'e', h);
    // Slit windows lit from within, in the wall below the battlements.
    for (let x = x0 + 40; x < x1 - 20; x += 46) if (hAt(env, x, z1 + 8) < rock) K.add(hsh(x, 7) < 0.55 ? 'glow' : 'box', x, h - 14, z1 + 0.6, 3, 9, 1, hsh(x, 7) < 0.55 ? LIT : '#1a1c22');
  };

  // Terraces stepping down from the court: retaining walls of dressed stone.
  BLOCK_STYLES.lr_terrace = (K, b, env) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h / 2, cz, w, h, d, '#7f796d');
    K.add('box', cx, h - 0.8, cz, w - 1, 1.6, d - 1, PAVE);
    for (let y = 10; y < h - 4; y += 11) { K.add('box', cx, y, z1 + 0.3, w, 1.2, 1, DARK); K.add('box', x1 + 0.3, y, cz, 1, 1.2, d, DARK); }
    K.add('box', cx, 4, z1 + 1.5, w, 8, 3, '#5f5a51');
    merlons(K, env, b, 's', h); merlons(K, env, b, 'e', h);
  };

  // A square tower of the gatehouse: battlements, arrow slits, torches by the gate and a banner.
  BLOCK_STYLES.lr_gatetower = (K, b, env) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h / 2, cz, w, h, d, '#8d877b');
    K.add('box', cx, 12, cz, w + 5, 24, d + 5, '#6f6a60');
    for (const y of [40, 64, h - 12]) K.add('box', cx, y, cz, w + 1.6, 2, d + 1.6, DARK);
    K.add('box', cx, h + 1, cz, w + 3, 2, d + 3, '#7a7469');
    ring(K, x0 - 1.5, x1 + 1.5, z0 - 1.5, z1 + 1.5, h + 1);
    for (let y = 30; y < h - 20; y += 26) {
      K.add('box', x1 + 0.5, y, cz, 1, 10, 3, '#16181d');
      K.add('box', cx, y + 13, z1 + 0.5, 3, 10, 1, '#16181d');
    }
    // Torches on the faces that look into the gate passage, and over the ramp.
    const others = (env.blocks || []).filter(o => o !== b && o[5] === 'lr_gatetower');
    for (const o of others) {
      const fz = o[2] >= z1 ? z1 + 3 : o[3] <= z0 ? z0 - 3 : null;
      if (fz === null) continue;
      const ground = hAt(env, cx, fz + (fz > cz ? 6 : -6));
      K.add('box', cx + 8, ground + 30, fz, 2, 2, 6, '#2a2420');
      TORCHES.push([cx + 8, ground + 34, fz + (fz > cz ? 2 : -2), 1.1]);
    }
    if (h > 120) BANNERS.push(['rohan', x1 + 2.5, h - 14, cz, 22, 46, Math.PI / 2]);
  };

  // The causeway up to the gate: a paved road sloping between low parapets on stepped retaining walls.
  BLOCK_STYLES.lr_ramp = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const rise = 8, a = Math.atan2(rise, w), L = Math.sqrt(w * w + rise * rise) + 1.5;
    K.add('box', cx, (h - 3) / 2, cz, w + 0.4, h - 3, d, '#7f796d');
    for (let y = 9; y < h - 6; y += 10) for (const ez of [z0 - 0.3, z1 + 0.3]) K.add('box', cx, y, ez, w + 0.4, 1.2, 1, DARK);
    K.add('box', cx, h - 1.6, cz, L, 3.2, d + 2, '#918a7d', 0, 0, -a);
    for (const ez of [z0 + 2, z1 - 2]) K.add('box', cx, h + 3, ez, L, 6, 4, '#857f73', 0, 0, -a);
    K.add('box', x1 - 0.5, (h - 3) / 2, cz, 1, h - 3, d + 0.6, DARK);
  };

  // The Deeping Wall: battlements on the outer edge, a flagged walk, buttresses on the inner face,
  // torches along the top, and jagged broken ends where the culvert was blown open.
  BLOCK_STYLES.lr_deepingwall = (K, b, env) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const breach = (ez, s) => (env.blocks || []).some(o => o[5] === 'lr_breach' && o[0] < x1 && o[1] > x0 && Math.abs((s > 0 ? o[3] : o[2]) - ez) < 2);
    const brokenA = breach(z0, 1), brokenB = breach(z1, -1);
    K.add('box', cx, h / 2, cz, w, h, d, '#8b8579');
    K.add('box', x1 + 1.5, 6, cz, 4, 12, d, '#6f6a60');
    for (const y of [12, 22, 32]) K.add('box', cx, y, cz, w + 1.2, 1.4, d, '#6d685e');
    K.add('box', cx, h - 0.6, cz, w - 6, 1.4, d, '#9a9488');
    K.add('box', x0 + 1.5, h + 1.5, cz, 3, 3, d, '#7a7469');
    for (let z = z0 + 30; z < z1 - 20; z += 60) if (hAt(env, x0 - 12, z) < 1) K.add('box', x0 - 4, h * 0.45, z, 8, h * 0.9, 12, '#7f796d');
    for (let z = z0 + 8; z < z1 - 4; z += 16) {
      if ((brokenA && z < z0 + 12) || (brokenB && z > z1 - 12)) continue;
      K.add('box', x1 - 2.5, h + 4.5, z, 5, 9, 9, stone(x1, z));
    }
    for (let z = z0 + 40; z < z1 - 20; z += 72) { K.add('cyl', x1 - 8, h + 9, z, 0.9, 18, 0.9, WOOD); TORCHES.push([x1 - 8, h + 18, z, 1]); }
    for (let z = z0 + 120; z < z1 - 60; z += 230) {
      K.add('cyl', cx - 6, h + 34, z, 1.2, 68, 1.2, '#2c2c2c');
      BANNERS.push(['rohanfly', cx - 6, h + 66, z, 34, 20, 0]);
    }
    for (const [ez, s, on] of [[z0, 1, brokenA], [z1, -1, brokenB]]) {
      if (!on) continue;
      K.add('box', cx, h / 2 - 2, ez + s * 0.6, w - 4, h - 6, 1.4, '#4e4a43');
      for (let i = 0; i < 8; i++) {
        const sz = 5 + hsh(i, 2 + ez) * 6;
        K.add('rock', x0 + 3 + (w - 6) * hsh(i, ez), h - 6 + hsh(ez, i) * 8, ez + s * (2 - hsh(i, i + ez) * 7), sz, 4 + hsh(3, i) * 6, sz, stone(i, ez), hsh(i, 4) * 3, hsh(5, i) * 3, 0);
      }
      for (let i = 0; i < 4; i++) K.add('rock', x0 + w * hsh(i, ez + 9), 6 + i * 7, ez + s * 1.5, 7, 6, 5, '#5a554d', i, i * 2, 0);
    }
  };

  // The breach at the culvert: a heap of shattered masonry, still burning from Saruman's blasting fire.
  BLOCK_STYLES.lr_breach = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('rock', cx, h * 0.25, cz, w * 0.5, h * 0.7, d * 0.5, '#5a554d', 0, 0.4, 0);
    const n = Math.round(w * d / 120);
    for (let i = 0; i < n; i++) {
      const u = hsh(x0 + i * 7, z0), v = hsh(z1 + i * 3, x1), s = 3.5 + hsh(i, x0 + z0) * 6, y = Math.max(s * 0.4, h - s * 0.6 - hsh(i, 5) * 3);
      K.add(i % 3 ? 'rock' : 'box', x0 + w * u, y, z0 + d * v, s * 1.3, s, s * 1.1, i % 6 === 0 ? '#3a342c' : stone(i, x0), u * 3, v * 3, u * v * 2);
    }
    for (let i = 0; i < 3; i++) K.add('box', x0 + w * hsh(i, z1), h + 1, z0 + d * hsh(z0, i), 30, 2.6, 3, '#3a2c20', 0, hsh(i, i) * 3, 0.3);
    if (h >= 8) for (let i = 0; i < 3; i++) TORCHES.push([x0 + w * (0.25 + i * 0.25), h - 2, z0 + d * hsh(i, 21), 2 + hsh(i, 22)]);
  };

  // Uruk-hai siege ladders: spoil heaps piled against the wall, a ladder leaning from the foot to the battlements.
  BLOCK_STYLES.lr_ladder = (K, b, env) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('rock', cx, h * 0.48, cz, (x1 - x0) * 0.7, h * 0.52, (z1 - z0) * 0.55, '#4f4a42', 0.2, hsh(cx, cz) * 3, 0);
    K.add('rock', cx + 2, h * 0.3, cz + 7, 7, h * 0.3, 7, stone(cx, cz), 1, 2, 0);
    const wallH = hAt(env, x0 - 6, cz), top = [x0 + 2, wallH + 6], foot = [x1 + 24, 0];
    const dx = top[0] - foot[0], dy = top[1] - foot[1], L = Math.sqrt(dx * dx + dy * dy), a = Math.atan2(-dx, dy);
    for (const s of [-1, 1]) K.add('box', (top[0] + foot[0]) / 2, (top[1] + foot[1]) / 2, cz + s * 9, 2.2, L, 2.2, WOOD, 0, 0, a);
    for (let t = 0.08; t < 0.97; t += 0.11) K.add('box', foot[0] + dx * t, foot[1] + dy * t, cz, 1.6, 1.6, 20, '#5a4430');
    K.add('cyl', x1 + 6, 4, cz - 15, 6, 1.2, 6, '#2a2622', 0.3, 0, 1.2);
  };
  BLOCK_STYLES.lr_ladderfoot = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('rock', cx, h * 0.42, cz, (x1 - x0) * 0.75, h * 0.6, (z1 - z0) * 0.55, '#4a463e', 0.1, hsh(cz, cx) * 3, 0);
    K.add('rock', cx + 5, h * 0.25, cz - 8, 6, h * 0.3, 6, '#3e3a33', 2, 1, 0);
  };

  // Stone stairs up the inner face of the wall.
  BLOCK_STYLES.lr_stair = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    // Treads and nosings on the face, so a flight reads as steps rather than a pair of boxes.
    K.add('box', cx, h / 2, cz, w, h, d, '#857f72');
    K.add('box', cx, h - 0.6, cz, w + 0.4, 1.4, d + 0.4, '#9a9488');
    for (let y = h - 4.5; y > 2; y -= 4.5) K.add('box', x0 - 0.4, y, cz, 1, 1, d + 0.4, '#6a655b');
    for (const ez of [z0 - 0.4, z1 + 0.4]) K.add('box', cx, h / 2, ez, w, h, 1, '#77716a');
  };

  BLOCK_STYLES.lr_rock = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('rock', cx, h * 0.5, cz, (x1 - x0) * 0.58, h * 0.56, (z1 - z0) * 0.58, ROCK[Math.floor(hsh(x0, z0) * 4)], 0.3, hsh(x0, z0) * 3, 0.2);
    K.add('rock', cx + (x1 - x0) * 0.24, h * 0.28, cz - (z1 - z0) * 0.26, (x1 - x0) * 0.3, h * 0.3, (z1 - z0) * 0.3, ROCK[3], 0.5, 1, 0);
  };

  // ---------- the Pelennor Fields: terrain blocks ----------
  const IRON = '#2c2c30', HIDE = ['#6e6862', '#655f5a', '#77706a'];
  // Grond, the Hammer of the Underworld: an iron-shod beam on a wheeled frame, its wolf's head still burning at the gate.
  BLOCK_STYLES.lr_grond = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h - 6, cz, w, 12, d, '#4a3828');
    for (const ex of [x0 + 4, x1 - 4]) K.add('box', ex, h - 14, cz, 6, 10, d, '#3a2c20');
    for (let z = z0 + 12; z < z1 - 4; z += 22) for (const ex of [x0 - 3, x1 + 3]) K.add('cyl', ex, 11, z, 11, 5, 11, '#3a2c20', 0, 0, Math.PI / 2);
    for (const [ex, ez] of [[x0 + 5, z0 + 10], [x1 - 5, z0 + 10], [x0 + 5, z1 - 10], [x1 - 5, z1 - 10]]) K.add('box', ex, h + 26, ez, 4, 52, 4, '#3a2c20');
    for (const ez of [z0 + 10, z1 - 10]) K.add('box', cx, h + 52, ez, w - 6, 4, 4, '#3a2c20');
    K.add('cyl', cx, h + 10, cz - 14, 9, d + 8, 9, IRON, Math.PI / 2, 0, 0);
    for (let z = z0 + 6; z < z1 - 10; z += 20) K.add('cyl', cx, h + 10, z, 10, 3, 10, '#4a4a50', Math.PI / 2, 0, 0);
    // The wolf's head, jaws open, fire in its throat.
    const hz = z0 - 24;
    K.add('box', cx, h + 12, hz, 26, 22, 30, IRON);
    K.add('box', cx, h + 6, hz - 20, 16, 8, 22, IRON, -0.25, 0, 0);
    K.add('box', cx, h + 18, hz - 20, 18, 9, 24, IRON, 0.2, 0, 0);
    for (const s2 of [-1, 1]) { K.add('cone', cx + s2 * 8, h + 22, hz + 6, 5, 14, 5, IRON, 0, 0, s2 * -0.3); K.add('glowBall', cx + s2 * 7, h + 17, hz - 12, 2, 2, 2, '#ff5a1a'); }
    TORCHES.push([cx, h + 10, hz - 26, 2.4], [cx - 6, h + 22, hz, 1.6], [cx + 6, h + 20, hz + 4, 1.4]);
  };

  // A dead mumak lying on its side: a mountain of grey hide, tusks, trunk sprawled, arrows bristling from it.
  BLOCK_STYLES.lr_mumak = (K, b, env) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, v = hsh(x0, z0);
    const hide = HIDE[Math.floor(v * 3)];
    K.add('sphere', cx, h * 0.5, cz, w * 0.58, h * 0.6, d * 0.66, hide);
    K.add('sphere', cx - w * 0.12, h * 0.66, cz, w * 0.4, h * 0.42, d * 0.5, HIDE[(Math.floor(v * 3) + 1) % 3]);
    K.add('sphere', cx - w * 0.36, h * 0.42, cz + d * 0.1, w * 0.24, h * 0.4, d * 0.5, hide);
    for (const f of [-0.25, 0, 0.25]) K.add('cyl', cx + f * w, h * 0.5, cz, d * 0.6, 1.2, h * 0.53, '#5a544f', Math.PI / 2, 0, Math.PI / 2);
    // The head at the east end, ear flat on the ground, tusks up, trunk curled in the mud.
    const hx = x1 + 10;
    K.add('sphere', hx, 26, cz + 4, 30, 26, 26, hide);
    K.add('cyl', hx - 10, 44, cz - 6, 30, 3, 34, '#5f5853', 0.15, 0, 0.5);
    for (const s2 of [-1, 1]) {
      K.add('cone', hx + 22, 18, cz + s2 * 12, 5, 40, 5, '#e6dcc4', 0, s2 * 0.25, -1.0);
      K.add('cone', hx + 52, 34, cz + s2 * 20, 3.6, 30, 3.6, '#e6dcc4', 0, s2 * 0.25, -0.35);
    }
    for (let i = 0; i < 7; i++) K.add('cyl', hx + 28 + i * 9, 5 + Math.max(0, 3 - i) * 4, cz + 16 + Math.sin(i) * 9, 7 - i * 0.6, 11, 7 - i * 0.6, hide, 0, 0, Math.PI / 2 - i * 0.2);
    K.add('cone', x0 - 2, h * 0.45, cz, 3, 22, 3, hide, 0, 0, Math.PI / 2 + 0.4);
    // Arrows and spears stuck in its hide.
    for (let i = 0; i < 14; i++) {
      const u = hsh(i, x0) - 0.5, t = (hsh(z0, i) - 0.5) * 0.8;
      K.add('cyl', cx + u * w, h * (0.86 + (0.16 - t * t) * 0.8), cz + t * d * 0.8, 0.6, 22, 0.6, '#2e261e', t * 1.3, 0, -u * 1.2);
    }
  };
  // Its legs, stiff and sticking out of the belly side: a step up onto the carcass.
  BLOCK_STYLES.lr_mumaklegs = (K, b, env) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, cz = (z0 + z1) / 2;
    const out = hAt(env, (x0 + x1) / 2, z0 - 4) > h ? 1 : -1, root = out > 0 ? z0 - 8 : z1 + 8, len = (z1 - z0) + 22;
    for (const f of [0.18, 0.36, 0.66, 0.84]) {
      const x = x0 + w * f, y = 14 + hsh(f, x0) * 6, t = (hsh(x0, f) - 0.5) * 0.6, L = len * (0.85 + hsh(f, z0) * 0.25);
      const dx = -Math.sin(t) * out, dz = Math.cos(t) * out;
      K.add('cyl', x + dx * L / 2, y, root + dz * L / 2, 13, L, 13, HIDE[1], Math.PI / 2, 0, t);
      K.add('cyl', x + dx * (L + 1), y, root + dz * (L + 1), 15, 5, 15, '#4e4844', Math.PI / 2, 0, t);
    }
    K.add('box', (x0 + x1) / 2, 3, cz, w, 6, z1 - z0, '#3e3a30');
  };
  // Its war-tower, torn off and toppled: planks, posts and the red cloth of Harad.
  BLOCK_STYLES.lr_howdah = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h / 2, cz, w, h, d - 2, '#5a4430', 0, 0, 0.02);
    for (let x = x0 + 8; x < x1; x += 18) K.add('box', x, h / 2, cz, 3, h + 1, d, '#3e2e20');
    K.add('box', cx, h + 0.6, cz, w - 6, 1.4, d - 4, '#6a5038');
    K.add('box', cx - w * 0.2, h * 0.55, z0 - 0.6, w * 0.4, h * 0.7, 1, '#8a2418');
    K.add('box', cx + w * 0.25, h * 0.6, z0 - 0.6, w * 0.25, h * 0.5, 1, '#c8a040');
    for (let i = 0; i < 4; i++) K.add('box', x0 + w * hsh(i, z0), h + 6, z0 + d * hsh(z1, i), 2.4, 18, 2.4, '#3e2e20', hsh(i, 1) - 0.5, 0, hsh(2, i) - 0.5);
  };
  // A burnt-out siege tower of Mordor: charred timber, iron plates, its drawbridge hanging toward the city.
  BLOCK_STYLES.lr_siegetower = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (let k = 0; k < 3; k++) K.add('box', cx, h * (k + 0.5) / 3, cz, w - k * 4, h / 3, d - k * 4, k === 1 ? '#2e2620' : '#3a3028');
    for (let y = 24; y < h; y += 26) K.add('box', cx, y, cz, w + 1, 3, d + 1, '#1e1a16');
    for (const [ex, ez] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) K.add('box', ex, h / 2, ez, 4, h, 4, '#241e18');
    for (let y = 30; y < h - 20; y += 40) K.add('box', x0 - 0.6, y, cz, 1.2, 22, d * 0.6, IRON);
    K.add('box', x0 - 22, h - 26, cz, 40, 3, d - 10, '#3a3028', 0, 0, 0.9);
    for (const ez of [z0 - 2, z1 + 2]) for (const ex of [x0 + 10, x1 - 10]) K.add('cyl', ex, 12, ez, 12, 5, 12, '#241e18', Math.PI / 2, 0, 0);
  };
  // A fire trench: a bank of spoil beside a ditch, burning all along.
  BLOCK_STYLES.lr_trench = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2;
    for (let z = z0 + 10; z < z1 - 4; z += 20) K.add('rock', cx + (hsh(z, x0) - 0.5) * 4, h * 0.45, z, w * 0.7, h * 0.6, 14, hsh(z, 3) < 0.5 ? '#3a3228' : '#443a2e', 0.2, hsh(z, 4) * 3, 0);
    K.add('box', x0 - 12, 0.6, (z0 + z1) / 2, 22, 0.6, d, '#1e1814');
    for (let z = z0 + 12; z < z1 - 6; z += 22) TORCHES.push([x0 - 12 + (hsh(z, 9) - 0.5) * 8, 0, z, 1.6 + hsh(z, 10) * 0.8]);
  };
  BLOCK_STYLES.lr_farmwall = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, along = w > d;
    K.add('box', cx, h / 2 - 1, cz, w, h - 2, d, '#8a8272');
    K.add('box', cx, h - 1.5, cz, w + 1, 3, d + 2, '#9a927f');
    const len = along ? w : d;
    for (let a = 8; a < len - 4; a += 14) K.add('rock', along ? x0 + a : cx + (hsh(a, x0) - 0.5) * d, 3 + hsh(a, z0) * (h - 6), along ? cz + (hsh(a, z0) - 0.5) * d : z0 + a, 5, 3.5, 5, '#7a7262', a, a * 2, 0);
  };
  // A farmhouse of the townlands, burnt and roofless.
  BLOCK_STYLES.lr_farmruin = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h / 2, cz, w, h, d, '#a59c88');
    K.add('box', cx, h * 0.8, cz, w + 0.8, h * 0.4, d + 0.8, '#5a5248');
    for (const ex of [x0 + 3, x1 - 3]) for (let k = 0; k < 4; k++) K.add('box', ex, h + 4 + k * 5, cz, 6, 6, d * (0.8 - k * 0.2), '#a59c88');
    for (let i = 0; i < 4; i++) K.add('box', x0 + w * (0.2 + i * 0.2), h + 2, cz + (hsh(i, x0) - 0.5) * d * 0.6, 3, 3, d * 0.9, '#241c16', hsh(i, 2) - 0.5, 0, hsh(3, i) * 0.4);
    for (const [fx, fz] of [[cx - w * 0.25, z1 + 0.6], [cx + w * 0.25, z1 + 0.6]]) K.add('box', fx, h * 0.45, fz, 9, 13, 1, '#1a1612');
    K.add('box', cx, 12, z1 + 0.6, 12, 24, 1, '#2a2018');
  };
  BLOCK_STYLES.lr_boulder = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('rock', cx, h * 0.5, cz, (x1 - x0) * 0.56, h * 0.55, (z1 - z0) * 0.56, hsh(x0, z0) < 0.5 ? '#bdb6a6' : '#a9a294', hsh(z0, x0), hsh(x0, 1) * 3, 0.3);
    K.add('box', cx - 6, 1, cz + 8, 34, 1.2, 30, '#2a2620', 0, hsh(cx, cz) * 3, 0);
    if (hsh(cx, cz) < 0.5) TORCHES.push([cx + 4, h - 4, cz - 2, 1.6]);
  };

  // ---------- helpers for the props ----------
  function makeGeo(k) {
    switch (k) {
      case 'box': case 'glow': return new THREE.BoxGeometry(1, 1, 1);
      case 'cyl': return new THREE.CylinderGeometry(1, 1, 1, 10);
      case 'cone': { const g = new THREE.ConeGeometry(1, 1, 8); g.translate(0, 0.5, 0); return g; }
      case 'pyr': { const g = new THREE.ConeGeometry(0.7072, 1, 4); g.rotateY(Math.PI / 4); g.translate(0, 0.5, 0); return g; }
      case 'rock': return new THREE.DodecahedronGeometry(1, 0);
      case 'sphere': case 'glowBall': return new THREE.SphereGeometry(1, 12, 8);
      case 'halfcyl': return new THREE.CylinderGeometry(1, 1, 1, 48, 1, false, -Math.PI / 2, Math.PI);   // the half facing +z
      case 'roof': {
        const v = [-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 1, 0, -0.5, 0, -0.5, 0.5, 1, 0, -0.5, 1, 0, 0.5, 0, 0.5, -0.5, 0, 0.5, -0.5, 1, 0, 0.5, 0, 0.5, -0.5, 1, 0, 0.5, 1, 0,
          -0.5, 0, 0.5, -0.5, 0, -0.5, -0.5, 1, 0, 0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 1, 0];
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
      }
      case 'peak': {
        // A craggy mountain: a cone with its rings pushed in and out, faceted.
        const g = new THREE.ConeGeometry(1, 1, 9, 5); g.translate(0, 0.5, 0);
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
          if (y > 0.99) continue;
          const j = hsh(Math.round(x * 1000) + 3, Math.round(z * 1000) + Math.round(y * 100) * 7), k2 = 0.72 + j * 0.56;
          p.setXYZ(i, x * k2, y > 0.01 ? y + (hsh(j, y) - 0.5) * 0.08 : 0, z * k2);
        }
        const n = g.toNonIndexed(); n.computeVertexNormals(); return n;
      }
    }
    return new THREE.BoxGeometry(1, 1, 1);
  }

  // A private instancing kit: the same parts as the shared one, but its meshes fade out together whenever
  // `outside(cameraPosition)` says the camera has swung round behind them.
  function fadeKit(g, tick, outside) {
    const lists = {};
    return {
      add: (k, x, y, z, sx, sy, sz, col, rx = 0, ry = 0, rz = 0) => (lists[k] || (lists[k] = [])).push([x, y, z, sx, sy, sz, rx, ry, rz, col]),
      flush() {
        const mats = [];
        for (const k in lists) {
          const L = lists[k], glow = k === 'glow' || k === 'glowBall';
          const mat = glow ? new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true })
            : new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, side: k === 'roof' ? THREE.DoubleSide : THREE.FrontSide });
          const m = new THREE.InstancedMesh(makeGeo(k), mat, L.length);
          L.forEach(([x, y, z, sx, sy, sz, rx, ry, rz, col], i) => { put(m, i, x, y, z, sx, sy, sz, rx, ry, rz); m.setColorAt(i, C(col)); });
          m.frustumCulled = false;
          if (!glow) m.receiveShadow = true;
          g.add(m); mats.push(mat);
        }
        let fade = 1;
        tick.push((clock, cam) => {
          if (!cam) return;
          const target = outside(cam.position) ? 0.1 : 1;
          if (Math.abs(target - fade) < 0.003) return;
          fade += (target - fade) * 0.15;
          for (const m of mats) { m.opacity = fade; m.depthWrite = fade > 0.9; }
        });
      },
    };
  }

  // Axis-aligned curtain wall with merlons along its top, from (x0, z0) to (x1, z1).
  function curtain(B, x0, z0, x1, z1, y0, h, th) {
    const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0), len = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    B.add('box', cx, y0 + h / 2, cz, alongX ? len : th, h, alongX ? th : len, '#8a8478');
    B.add('box', cx, y0 + h * 0.6, cz, alongX ? len : th + 1, 1.6, alongX ? th + 1 : len, DARK);
    for (let a = 8; a < len - 4; a += 16) {
      const t = a / len, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      for (const e of [-1, 1]) B.add('box', x + (alongX ? 0 : e * (th / 2 - 2)), y0 + h + 4.5, z + (alongX ? e * (th / 2 - 2) : 0), alongX ? 9 : 4, 9, alongX ? 4 : 9, stone(x, z));
    }
  }

  function peak(Kt, x, z, r, h, rot, snow) {
    Kt.add('peak', x, -20, z, r, h, r * (0.8 + hsh(x, z) * 0.4), hsh(x, z) < 0.5 ? '#3b3d45' : '#43444c', 0, rot, 0);
    if (snow) Kt.add('peak', x, h * 0.6 - 20, z, r * 0.42, h * 0.42, r * 0.42 * (0.8 + hsh(x, z) * 0.4), '#cdd2dc', 0, rot + 0.3, 0);
  }

  // ---------- Helm's Deep ----------
  function hornburg(B) {
    // The rock carries on behind the court; the Hornburg stands on it.
    B.add('box', -525, 31, -265, 612, 62, 410, ROCK[0]);
    B.add('box', -525, 63, -265, 608, 2, 406, PAVE);
    for (let i = 0; i < 10; i++) { const z = -80 - i * 42, s = 26 + hsh(i, 3) * 22; B.add('rock', -221, s * 0.7, z, s * 0.7, s * 1.1, s, ROCK[i % 4], hsh(i, 1), hsh(i, 2) * 3, 0); }
    curtain(B, -830, -468, -220, -468, 64, 34, 14);
    curtain(B, -828, -60, -828, -468, 64, 34, 14);
    curtain(B, -226, -62, -226, -100, 64, 34, 12);
    // The great round bastion at the tip of the rock.
    const bx = -300, bz = -160, br = 62, bt = 196;
    B.add('cyl', bx, (64 + bt) / 2, bz, br, bt - 64, br, '#8f897d');
    B.add('cyl', bx, 72, bz, br + 4, 16, br + 4, DARK);
    for (const y of [110, 160, bt - 2]) B.add('cyl', bx, y, bz, br + 1.5, 2.4, br + 1.5, DARK);
    for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2; B.add('box', bx + Math.cos(a) * (br - 3), bt + 5, bz + Math.sin(a) * (br - 3), 11, 10, 6, stone(i, 3), 0, -a - Math.PI / 2, 0); }
    for (let i = 0; i < 7; i++) {
      const a = 0.1 + i * 0.25, x = bx + Math.cos(a) * (br + 0.6), z = bz + Math.sin(a) * (br + 0.6), lit = hsh(i, 9) < 0.5;
      for (const y of [130, 175]) B.add(lit ? 'glow' : 'box', x, y, z, 3, 10, 3, lit ? LIT : '#16181d', 0, -a, 0);
    }
    // The keep: a great stone hall under a steep slate roof, its windows lit.
    B.add('box', -480, 139, -210, 190, 150, 130, '#8d877b');
    B.add('box', -480, 70, -210, 196, 12, 136, DARK);
    for (const y of [140, 190]) B.add('box', -480, y, -210, 191.6, 1.6, 131.6, DARK);
    B.add('roof', -480, 214, -210, 200, 66, 140, SLATE);
    for (let i = 0; i < 6; i++) for (const y of [118, 166, 200]) {
      const lit = hsh(i, y) < 0.55, x = -555 + i * 30;
      B.add(lit ? 'glow' : 'box', x, y, -144.4, 7, 14, 1.2, lit ? LIT : '#16181d');
    }
    B.add('box', -480, 88, -144.4, 26, 48, 1.4, '#3a2a1e');
    for (const x of [-540, -420]) { B.add('box', x, 262, -210, 12, 40, 12, '#77716a'); }
    curtain(B, -362, -168, -385, -168, 64, 40, 14);
    // The tower of the Hornburg, tall above everything.
    const tx = -650, tz = -330, th = 450;
    B.add('box', tx, (64 + th) / 2, tz, 72, th - 64, 72, '#8a8478');
    B.add('box', tx, 76, tz, 82, 24, 82, DARK);
    for (const y of [180, 300, 420, th - 2]) B.add('box', tx, y, tz, 75, 2.5, 75, DARK);
    ring(B, tx - 38, tx + 38, tz - 38, tz + 38, th);
    B.add('pyr', tx, th + 4, tz, 80, 92, 80, SLATE);
    for (let y = 120; y < th - 20; y += 42) for (const [fx, fz, sx, sz] of [[tx, tz + 36.6, 4, 1], [tx + 36.6, tz, 1, 4]]) {
      const lit = hsh(y, fx) < 0.6;
      B.add(lit ? 'glow' : 'box', fx, y, fz, sx, 12, sz, lit ? LIT : '#16181d');
    }
    B.add('cyl', tx, th + 130, tz, 1.6, 90, 1.6, '#2a2a2a');
    curtain(B, -575, -262, -614, -262, 64, 40, 14);
    // Stables and a hall in the court.
    B.add('box', -730, 92, -170, 130, 56, 70, '#7a7266'); B.add('roof', -730, 120, -170, 136, 34, 76, '#4a3a2c');
    B.add('box', -700, 86, -380, 90, 44, 110, '#80786a'); B.add('roof', -700, 108, -380, 116, 30, 96, '#4a3a2c', 0, Math.PI / 2, 0);
  }

  // East of the Hornburg the northern arm of the valley: scree, then crags, then cliffs.
  function northSide(B) {
    const DK = ['#3d3b36', '#38362f', '#423f38', '#34322d'];
    for (let i = 0; i < 30; i++) {
      const s = 6 + hsh(i, 44) * 14;
      B.add('rock', -200 + hsh(i, 41) * 2600, s * 0.4, -78 - hsh(43, i) * 170, s * 1.3, s * 0.8, s, DK[i % 4], i, i * 2, 0);
    }
    // The mountainside rising in rough terraces behind the field.
    for (let r = 0; r < 5; r++) for (let i = 0; i < 16; i++) {
      const hgt = 26 + r * 58 + hsh(i, r + 45) * 30, x = -180 + i * 175 + hsh(r, i + 46) * 90 - r * 30;
      B.add('rock', x, 0, -250 - r * 125 - hsh(i, r + 47) * 40, 120 + hsh(i, r) * 70, hgt, 90 + hsh(r, i) * 40, DK[(i + r) % 4], 0, hsh(i, r + 48) * 3, 0);
    }
    for (let i = 0; i < 16; i++) peak(B, -180 + i * 190 + hsh(i, 49) * 90, -760 - hsh(50, i) * 420, 160 + hsh(i, 51) * 130, 280 + hsh(i, 52) * 360, i, false);
  }

  // The gorge walls west of the Deep, with the mouth of the Glittering Caves.
  function gorge(Lk) {
    for (let i = 0; i < 26; i++) {
      const z = -520 + i * 72, s = 120 + hsh(i, 51) * 140, hgt = 260 + hsh(52, i) * 420;
      if (z > 300 && z < 430) continue;
      Lk.add('rock', -862 - s, hgt * 0.5 - 20, z, s, hgt * 0.62, 70 + hsh(i, 53) * 40, ROCK[i % 4], 0, hsh(i, 54) * 0.6, 0.06);
    }
    for (let i = 0; i < 10; i++) Lk.add('rock', -1300 - hsh(i, 61) * 600, 200, -500 + i * 200, 300, 520 + hsh(62, i) * 300, 220, ROCK[(i + 2) % 4], 0, hsh(i, 63), 0);
    // The caves: a dark mouth in the rock, framed by crags, crystals glinting inside.
    Lk.add('rock', -950, 150, 365, 150, 210, 160, ROCK[1], 0, 0.3, 0);
    Lk.add('box', -870, 46, 365, 16, 92, 84, '#07080a');
    Lk.add('rock', -872, 104, 365, 26, 22, 60, ROCK[2], 0, 0.2, 0.3);
    for (const [z, s] of [[318, 34], [412, 30]]) Lk.add('rock', -868, s * 1.4, z, 22, s * 1.6, s * 0.8, ROCK[3], 0, z, 0);
    for (let i = 0; i < 14; i++) Lk.add('glowBall', -863, 8 + hsh(i, 71) * 70, 330 + hsh(72, i) * 70, 1.5 + hsh(i, 73) * 2, 2 + hsh(i, 74) * 3, 1.5, ['#bfe6ff', '#ffd9a8', '#e6c8ff', '#c8ffe8'][i % 4]);
    TORCHES.push([-856, 52, 318, 1.1], [-856, 52, 412, 1.1]);
  }

  function peaks(B, Lk, Nk, Rk) {
    // The Thrihyrne, the three horns of the mountain behind the Hornburg.
    peak(B, -1000, -1500, 900, 2600, 0.2, true); peak(B, -350, -1700, 820, 2900, 1.1, true); peak(B, 300, -1550, 860, 2500, 2.3, true);
    for (let i = 0; i < 12; i++) peak(B, -5600 + i * 980 + hsh(i, 81) * 300, -2900 - hsh(82, i) * 1600, 900 + hsh(i, 83) * 500, 1500 + hsh(i, 84) * 1200, i, true);
    for (let i = 0; i < 7; i++) peak(Lk, -2300 - hsh(i, 85) * 2400, -1600 + i * 640, 700 + hsh(i, 86) * 400, 1300 + hsh(87, i) * 900, i * 2, true);
    for (let i = 0; i < 9; i++) peak(Nk, -4200 + i * 1050, 3300 + hsh(i, 88) * 1600, 800 + hsh(i, 89) * 400, 1100 + hsh(90, i) * 1000, i * 3, true);
    for (let i = 0; i < 6; i++) peak(Rk, 3600 + hsh(i, 91) * 1600, -1800 + i * 820, 900 + hsh(i, 92) * 500, 700 + hsh(93, i) * 600, i, false);
  }

  // The broken gate, the ram that broke it, the wall running on to the cliff, the stream, and the wreckage of the assault.
  function fieldProps(K, env, rnd) {
    const gate = (env.blocks || []).filter(b => b[5] === 'lr_gatetower');
    if (gate.length === 2) {
      const gx = (gate[0][0] + gate[0][1]) / 2, z0 = Math.min(gate[0][3], gate[1][3]), z1 = Math.max(gate[0][2], gate[1][2]), y = hAt(env, gx - 30, (z0 + z1) / 2);
      K.add('box', gx - 6, y + 2, z0 + 18, 4, 36, 30, '#3a2a1e', 1.35, 0, 0.12);
      K.add('box', gx + 2, y + 30, z1 - 10, 4, 58, 22, '#3a2a1e', 0, 0.5, 0.15);
      for (const z of [z0 + 6, z1 - 6]) K.add('box', gx - 2, y + 30, z, 3, 60, 3, '#2a2622');
    }
    const ramp = (env.blocks || []).filter(b => b[5] === 'lr_ramp');
    if (ramp.length) {
      const r = ramp[1] || ramp[0], cz = (r[2] + r[3]) / 2;
      K.add('cyl', (r[0] + r[1]) / 2 + 4, r[4] + 6, cz - 14, 6, 70, 6, '#3a2c20', 0, 0.2, Math.PI / 2 - 0.23);
      K.add('cone', (r[0] + r[1]) / 2 - 30, r[4] + 10, cz - 21, 8, 14, 8, '#2a2a2e', 0, 0, Math.PI / 2 - 0.23);
    }
    // The Deeping Wall runs on past the end of the field to the cliff.
    const wall = (env.blocks || []).filter(b => b[5] === 'lr_deepingwall').sort((a, b) => b[3] - a[3])[0];
    if (wall) {
      const [x0, x1, , z1, h] = wall, cx = (x0 + x1) / 2, zE = z1 + 150;
      K.add('box', cx, h / 2, (z1 + zE) / 2, x1 - x0, h, zE - z1, '#8b8579');
      for (const y of [12, 22, 32]) K.add('box', cx, y, (z1 + zE) / 2, x1 - x0 + 1.2, 1.4, zE - z1, '#6d685e');
      for (let z = z1 + 8; z < zE - 4; z += 16) K.add('box', x1 - 2.5, h + 4.5, z, 5, 9, 9, stone(x1, z));
      TORCHES.push([x1 - 8, h + 18, z1 + 60, 1]);
      K.add('cyl', x1 - 8, h + 9, z1 + 60, 0.9, 18, 0.9, WOOD);
      K.add('box', cx, h / 2 - 2, zE + 0.6, x1 - x0 - 4, h - 6, 1.4, '#4e4a43');
      for (let i = 0; i < 6; i++) K.add('rock', x0 + 4 + (x1 - x0 - 8) * hsh(i, zE), h - 5 + hsh(zE, i) * 7, zE - hsh(i, 3) * 6, 6 + hsh(i, 4) * 5, 5 + hsh(5, i) * 5, 6, stone(i, zE), i, i * 2, 0);
    }
    // Stones scattered beyond the near edge.
    for (let i = 0; i < 18; i++) { const s = 5 + hsh(i, 14) * 9; K.add('rock', -1100 + i * 120 + hsh(i, 11) * 60, s * 0.4, 700 + hsh(13, i) * 300, s * 1.4, s * 0.8, s, '#3d3b36', hsh(i, 16), hsh(i, 17) * 3, 0); }
    // The Deeping Stream: out of the caves, through the Deep, under the wall where the culvert was, and away down the Coomb.
    const P = [[-1500, 250], [-1100, 300], [-870, 365], [-700, 372], [-560, 352], [-420, 362], [-318, 353], [-240, 353], [-140, 372], [-20, 402],
      [120, 420], [260, 400], [400, 432], [540, 452], [680, 440], [820, 480], [1000, 540], [1300, 600], [1700, 700], [2400, 800]];
    for (let i = 0; i < P.length - 1; i++) {
      const [ax, az] = P[i], [bx, bz] = P[i + 1], dx = bx - ax, dz = bz - az, L = Math.sqrt(dx * dx + dz * dz), ry = Math.atan2(-dz, dx);
      const wide = Math.abs(ax) > 800 ? 30 : 20, mx = (ax + bx) / 2, mz = (az + bz) / 2;
      K.add('box', mx, 0.62, mz, L + 14, 0.3, wide + 10, '#35322a', 0, ry, 0);
      K.add('box', mx, 0.8, mz, L + 12, 0.3, wide, '#232c35', 0, ry, 0);
      K.add('box', mx, 0.92, mz, L * 0.6, 0.2, 1.4, '#3e4c5a', 0, ry, 0);
    }
    // Spears stuck in the mud, dropped shields, a ladder that never reached the wall.
    for (let i = 0; i < 40; i++) {
      const x = -240 + rnd() * 1000, z = 10 + rnd() * 600;
      if (hAt(env, x, z) > 0) continue;
      if (i % 3) K.add('cyl', x, 16, z, 0.8, 34, 0.8, '#3a3026', (rnd() - 0.5) * 0.7, 0, (rnd() - 0.5) * 0.7);
      else K.add('cyl', x, 1.2, z, 7, 1.4, 7, i % 2 ? '#2a2622' : '#3a2e22', (rnd() - 0.5) * 0.3, 0, (rnd() - 0.5) * 0.3);
    }
    for (const [x, z, ry] of [[-150, 600, 0.4], [60, 250, 1.9], [380, 560, 2.6]]) {
      for (const s of [-1, 1]) K.add('box', x + Math.sin(ry) * s * 9, 1.2, z + Math.cos(ry) * s * 9, 60, 2, 2, WOOD, 0, ry, 0);
      for (let k = -24; k <= 24; k += 8) K.add('box', x + Math.cos(ry) * k, 1.2, z - Math.sin(ry) * k, 1.6, 1.6, 20, '#5a4430', 0, ry, 0);
    }
  }

  // A host filling the land beyond the east edge of the field: companies in ranks with pikes that thump in waves,
  // torches here and there, and standards. o: { body: [colours], helm, banner, jit, hosts: standards' banner kind }.
  function host(K, g, tick, o) {
    const spots = [], jit = o.jit || 8;
    for (let ix = 0; ix < 40; ix++) for (let iz = 0; iz < 48; iz++) {
      if (ix % 9 === 8 || iz % 10 === 9) continue;
      spots.push([880 + ix * 34 + (hsh(ix, iz) - 0.5) * jit, -360 + iz * 32 + (hsh(iz, ix) - 0.5) * jit]);
    }
    const n = spots.length, mat = c => new THREE.MeshLambertMaterial({ color: c });
    const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), n);
    const helm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(o.helm), n);
    const pike = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5), mat('#2a241e'), n);
    spots.forEach(([x, z], i) => {
      const k = o.jit > 10 ? 0.8 + hsh(i, 5) * 0.35 : 1;
      put(body, i, x, 14 * k, z, 10, 28 * k, 14);
      body.setColorAt(i, C(o.body[Math.floor(hsh(i, 1) * o.body.length)]));
      put(helm, i, x - 1, 32 * k, z, 8, 8, 9);
      if (hsh(i, 13) < 0.045) TORCHES.push([x - 7, 42, z + 7, 0.9]);
    });
    for (const m of [body, helm, pike]) { m.frustumCulled = false; g.add(m); }
    tick.push(clock => {
      for (let i = 0; i < n; i++) {
        const [x, z] = spots[i], up = Math.max(0, Math.sin(clock * 2.4 - x * 0.006 - z * 0.002)) * 6;
        put(pike, i, x + 4, 46 + up, z - 6, 0.9, 92, 0.9, 0, 0, 0.12);
      }
      pike.instanceMatrix.needsUpdate = true;
    });
    // Standards among the host, and a few planted at the edge of the field.
    for (let i = 0; i < 16; i++) {
      const x = 1040 + (i % 4) * 330 + hsh(i, 2) * 60, z = -240 + Math.floor(i / 4) * 360 + hsh(3, i) * 60;
      K.add('cyl', x, 72, z, 1.8, 144, 1.8, '#1e1a16'); K.add('box', x, 142, z, 2, 2, 30, '#1e1a16');
      BANNERS.push([o.banner, x + 1.5, 141, z, 26, 58, -Math.PI / 2]);
    }
    for (const [x, z] of o.edge || []) {
      K.add('cyl', x, 60, z, 1.6, 120, 1.6, '#1e1a16'); K.add('box', x + (z < 0 ? 0 : 0), 118, z, z < 0 ? 26 : 2, 2, z < 0 ? 2 : 26, '#1e1a16');
      BANNERS.push([o.banner, x + (z < 0 ? 0 : 1.5), 117, z + (z < 0 ? 1.5 : 0), 22, 48, z < 0 ? 0 : -Math.PI / 2]);
    }
  }

  // Flickering flames for every torch and fire, and a few warm lights that move with them.
  function flames(g, tick, list, lightsAt) {
    const n = list.length;
    const core = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }), n);
    const halo = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff6a1a', transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false }), n);
    // Drawn after the fading scenery (which is transparent too), so nothing behind a flame paints over it.
    core.frustumCulled = halo.frustumCulled = false;
    halo.renderOrder = 4; core.renderOrder = 5;
    g.add(halo, core);
    const lights = lightsAt.map(([x, y, z, k]) => { const l = new THREE.PointLight('#ff9448', k, 460, 1.6); l.position.set(x, y, z); g.add(l); return [l, k]; });
    tick.push(clock => {
      for (let i = 0; i < n; i++) {
        const [x, y, z, s] = list[i], f = 1 + Math.sin(clock * 13 + i * 2.1) * 0.16 + Math.sin(clock * 31 + i * 0.7) * 0.1;
        put(core, i, x + Math.sin(clock * 7 + i) * 0.6 * s, y + 3.5 * s * f, z, 2.4 * s * f, 5.2 * s * f, 2.4 * s * f);
        put(halo, i, x, y + 4 * s, z, 5.5 * s * f, 7.5 * s * f, 5.5 * s * f);
      }
      core.instanceMatrix.needsUpdate = halo.instanceMatrix.needsUpdate = true;
      lights.forEach(([l, k], i) => { l.intensity = k * (0.85 + Math.sin(clock * 11 + i * 3) * 0.1 + Math.sin(clock * 23 + i) * 0.06); });
    });
  }

  // Banners on crossbars (hanging) or on poles (flying), rippling in the wind. Each set shares one animated cloth.
  function bannerSet(g, tick, tex, list, phase, fly) {
    if (!list.length) return;
    const geo = fly ? new THREE.PlaneGeometry(1, 1, 8, 2) : new THREE.PlaneGeometry(1, 1, 3, 8);
    geo.translate(fly ? 0.5 : 0, -0.5, 0);
    const pos = geo.attributes.position, base = Float32Array.from(pos.array);
    const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }), list.length);
    list.forEach(([x, y, z, w, h, ry], i) => { tmpQ.setFromAxisAngle(UP, ry); m.setMatrixAt(i, tmpM.compose(tmpP.set(x, y, z), tmpQ, tmpS.set(w, h, w))); });
    m.frustumCulled = false;
    g.add(m);
    tick.push(clock => {
      for (let i = 0; i < pos.count; i++) {
        const bx = base[i * 3], by = base[i * 3 + 1];
        pos.array[i * 3 + 2] = fly ? (Math.sin(clock * 6 + phase - bx * 8) * 0.14 + Math.sin(clock * 2.1 + phase) * 0.06) * bx
          : (Math.sin(clock * 3.1 + phase + by * 5 + bx * 2) * 0.12 + Math.sin(clock * 1.3 + phase) * 0.08) * -by;
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    });
  }
  const rohanTex = api => api.canvas(64, 128, (x, w, h) => {
    x.fillStyle = '#2c5a2a'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#c9a646'; x.fillRect(0, 0, w, 7); x.fillRect(0, h - 7, w, 7); x.fillRect(0, 0, 3, h); x.fillRect(w - 3, 0, 3, h);
    x.fillStyle = x.strokeStyle = '#f1ede2'; x.lineCap = 'round';
    x.save(); x.translate(34, 64);
    x.beginPath(); x.ellipse(0, 0, 14, 7, -0.15, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.moveTo(-9, -4); x.lineTo(-16, -17); x.lineTo(-10, -21); x.lineTo(-3, -6); x.fill();
    x.beginPath(); x.ellipse(-16, -19, 6.5, 3.4, -0.5, 0, Math.PI * 2); x.fill();
    x.lineWidth = 3;
    for (const [ax, ay, bx, by, cx, cy] of [[-9, 4, -18, 10, -23, 5], [-6, 5, -12, 15, -10, 23], [9, 4, 15, 13, 11, 22], [11, 3, 19, 9, 24, 15]]) { x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.lineTo(cx, cy); x.stroke(); }
    x.lineWidth = 3.5; x.beginPath(); x.moveTo(13, -3); x.quadraticCurveTo(23, -7, 25, 9); x.stroke();
    x.lineWidth = 2.5; x.beginPath(); x.moveTo(-11, -15); x.lineTo(-4, -8); x.stroke();
    x.restore();
  });
  const isenTex = api => api.canvas(64, 128, (x, w, h) => {
    x.fillStyle = '#121212'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#ece8de';
    x.beginPath(); x.ellipse(32, 78, 12, 13, 0, 0, Math.PI * 2); x.fill();
    for (const [fx, top] of [[23, 46], [29.5, 39], [36, 41], [42, 49]]) { x.fillRect(fx - 2.6, top, 5.2, 76 - top); x.beginPath(); x.arc(fx, top, 2.6, 0, Math.PI * 2); x.fill(); }
    x.save(); x.translate(21, 84); x.rotate(-0.75); x.fillRect(-2.8, -17, 5.6, 17); x.beginPath(); x.arc(0, -17, 2.8, 0, Math.PI * 2); x.fill(); x.restore();
    x.fillRect(26, 88, 12, 16);
  });

  // Rain driving in from the Coomb.
  function rain(g, tick, rnd) {
    const n = 2800, X0 = -1700, XW = 3400, Z0 = -700, ZW = 2400, H = 1300, LEN = 30, SL = 0.22;
    const base = new Float32Array(n * 4), pos = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) { base[i * 4] = X0 + rnd() * XW; base[i * 4 + 1] = rnd() * H; base[i * 4 + 2] = Z0 + rnd() * ZW; base[i * 4 + 3] = 950 + rnd() * 350; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.LineBasicMaterial({ color: '#a2b2ca', transparent: true, opacity: 0.4, depthWrite: false });
    const lines = new THREE.LineSegments(geo, mat); lines.frustumCulled = false; lines.renderOrder = 3; g.add(lines);
    tick.push(clock => {
      for (let i = 0; i < n; i++) {
        const k = i * 4, y = ((base[k + 1] - clock * base[k + 3]) % H + H) % H, x = base[k] + y * SL, z = base[k + 2], j = i * 6;
        pos[j] = x; pos[j + 1] = y; pos[j + 2] = z; pos[j + 3] = x + LEN * SL; pos[j + 4] = y + LEN; pos[j + 5] = z;
      }
      geo.attributes.position.needsUpdate = true;
    });
    return mat;
  }

  // Storm clouds rolling over, and lightning: a forked bolt over the mountains, the sky and the whole valley lit for an instant.
  function storm(g, tick, rnd, L, rainMat) {
    const flash = new THREE.HemisphereLight('#d4ddff', '#7c84a4', 0); g.add(flash);
    const sky = g.children.find(o => o.isMesh && o.geometry && o.geometry.parameters && o.geometry.parameters.radius === 9000);
    const NC = 64, clouds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), new THREE.MeshLambertMaterial({ color: '#4a505c', emissive: '#000000' }), NC);
    const cd = Array.from({ length: NC }, () => ({ x: rnd() * 14000, y: 1500 + rnd() * 700, z: -5200 + rnd() * 8200, s: 380 + rnd() * 520, v: 10 + rnd() * 14 }));
    clouds.frustumCulled = false; g.add(clouds);
    const NB = 22, bolt = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#e8eeff', fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), NB);
    bolt.frustumCulled = false; bolt.visible = false; bolt.renderOrder = 6; g.add(bolt);
    const fog0 = C(L.horizon), fogFlash = C('#5a6680');
    const seg = (i, a, b, th) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      tmpQ.setFromUnitVectors(UP, tmpV.set(dx / len, dy / len, dz / len));
      bolt.setMatrixAt(i, tmpM.compose(tmpP.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), tmpQ, tmpS.set(th, len + th, th)));
    };
    const buildBolt = k => {
      // Where it strikes: mostly the mountainside just behind the field, sometimes far down the Coomb.
      let sx, sz, bot;
      if (hsh(k, 5.5) < 0.8) { sx = -150 + hsh(k, 1.1) * 850; sz = -140 - hsh(k, 2.2) * 110; bot = 0; }
      else { sx = 2400 + hsh(k, 1.7) * 1800; sz = -1200 + hsh(k, 2.9) * 2600; bot = 0; }
      // A jagged path down from the clouds that ends exactly on the strike point.
      const top = 2300, N = 14, pts = [], D = [[0, 0]];
      for (let j = 1; j <= N; j++) D.push([D[j - 1][0] + (hsh(k + j, 6.1) - 0.5) * 220, D[j - 1][1] + (hsh(j, k + 7.3) - 0.5) * 160]);
      for (let j = 0; j <= N; j++) pts.push([sx + D[j][0] - D[N][0] * j / N, top + (bot - top) * j / N, sz + D[j][1] - D[N][1] * j / N]);
      let i = 0;
      for (let j = 0; j < N; j++) seg(i++, pts[j], pts[j + 1], 15 - j * 0.5);
      let a = pts[8];
      for (let j = 0; j < 7; j++) { const b = [a[0] + (sx > 0 ? -1 : 1) * 110 + (hsh(k, j + 20) - 0.3) * 160, a[1] - 130, a[2] + (hsh(j + 30, k) - 0.5) * 220]; seg(i++, a, b, 8 - j * 0.7); a = b; }
      bolt.count = i; bolt.instanceMatrix.needsUpdate = true;
    };
    let lastK = -1;
    const P = 7.3;
    tick.push(clock => {
      const k = Math.floor(clock / P), t0 = k * P + 0.6 + hsh(k, 9.1) * (P - 1.8), dt = clock - t0;
      let f = 0;
      if (hsh(k, 3.7) > 0.22 && dt >= 0 && dt < 1.2) f = dt < 0.07 ? 1 : dt < 0.13 ? 0.3 : dt < 0.22 ? 0.9 : 0.9 * Math.exp(-(dt - 0.22) * 6);
      if (typeof reducedMotion !== 'undefined' && reducedMotion) f = 0;
      if (f > 0 && k !== lastK) { lastK = k; buildBolt(k); }
      bolt.visible = f > 0.04; bolt.material.opacity = Math.min(1, f * 1.4);
      flash.intensity = f * 0.72;
      if (sky) sky.material.color.setScalar(1 + f * 3);
      const sc = g.parent;
      if (sc && sc.fog) sc.fog.color.copy(fog0).lerp(fogFlash, f * 0.6);
      clouds.material.emissive.setRGB(0.42 * f, 0.47 * f, 0.6 * f);
      rainMat.opacity = 0.4 + f * 0.4;
      for (let i = 0; i < NC; i++) {
        const c = cd[i], x = ((c.x - clock * c.v) % 14000 + 14000) % 14000 - 7000;
        put(clouds, i, x, c.y, c.z, c.s * 1.6, c.s * 0.34, c.s);
      }
      clouds.instanceMatrix.needsUpdate = true;
    });
  }

  DISTRICT_PROPS.lrhelmsdeep = (K, g, L, env, rnd, tick, api) => {
    const back = fadeKit(g, tick, p => p.z < -40), left = fadeKit(g, tick, p => p.x < -780);
    const near = fadeKit(g, tick, p => p.z > 2900), right = fadeKit(g, tick, p => p.x > 2900);
    hornburg(back);
    northSide(back);
    gorge(left);
    peaks(back, left, near, right);
    fieldProps(K, env, rnd);
    host(K, g, tick, { body: ['#24211e', '#2c2824'], helm: '#3a3632', banner: 'isengard', edge: [[840, 70], [840, 300], [840, 530], [320, -100], [620, -110], [60, -90]] });
    // Banners on the bastion, the keep and the tower.
    BANNERS.push(['rohan', -300, 186, -96, 26, 50, 0], ['rohan', -540, 206, -142.5, 24, 46, 0], ['rohan', -420, 206, -142.5, 24, 46, 0], ['rohanfly', -650, 672, -330, 64, 36, 0]);
    TORCHES.push([-262, 210, -105, 1.2], [-338, 210, -103, 1.2], [-480, 120, -141, 1.2]);
    const torches = TORCHES.splice(0), banners = BANNERS.splice(0);
    flames(g, tick, torches, [[-246, 112, 52, 1.3], [-266, 76, 208, 1.0], [-266, 76, 496, 1.0], [-280, 34, 353, 1.5]]);
    const rt = rohanTex(api), it = isenTex(api);
    const sel = kind => banners.filter(b => b[0] === kind).map(b => b.slice(1));
    bannerSet(g, tick, rt, sel('rohan'), 0, false);
    bannerSet(g, tick, rt, sel('rohanfly'), 1.7, true);
    bannerSet(g, tick, it, sel('isengard').filter((b, i) => i % 2 === 0), 0.6, false);
    bannerSet(g, tick, it, sel('isengard').filter((b, i) => i % 2 === 1), 2.9, false);
    storm(g, tick, rnd, L, rain(g, tick, rnd));
    back.flush(); left.flush(); near.flush(); right.flush();
  };

  // Churned mud and puddles: stonier in the Deep behind the wall, wet grass trampled flat in the Coomb, the road down from the ramp.
  GROUND_PAINT.lrmud = (x, w, h, r) => {
    const PX = X => (X + FIELD_X + 90) * w / (FIELD_X * 2 + 180), PY = Z => (Z + 90) * h / (FIELD_Z + 180), TAU2 = Math.PI * 2;
    x.fillStyle = '#48443a'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      x.fillStyle = (r() < 0.5 ? 'rgba(28,24,18,' : 'rgba(112,102,82,') + (0.05 + r() * 0.12) + ')';
      x.beginPath(); x.ellipse(r() * w, r() * h, 2 + r() * 9, 1 + r() * 5, r() * 3, 0, TAU2); x.fill();
    }
    // The Deep: gravel and old flagstones.
    x.fillStyle = 'rgba(118,112,98,0.28)'; x.fillRect(0, 0, PX(-300), h);
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${150 + r() * 40},${144 + r() * 36},${128 + r() * 30},${0.15 + r() * 0.2})`; x.fillRect(r() * PX(-300), r() * h, 2 + r() * 4, 2 + r() * 3); }
    // Trampled grass in the Coomb.
    for (let i = 0; i < 700; i++) {
      const px = PX(-250) + r() * (w - PX(-250)), py = r() * h;
      x.strokeStyle = `rgba(${66 + r() * 20},${82 + r() * 20},${44 + r() * 12},${0.25 + r() * 0.35})`; x.lineWidth = 1;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 3, py - 1.5 - r() * 3); x.stroke();
    }
    // The road down from the ramp, rutted by the siege engines.
    x.fillStyle = 'rgba(98,88,70,0.5)'; x.fillRect(PX(-30), PY(26), w, PY(80) - PY(26));
    x.strokeStyle = 'rgba(40,34,26,0.45)'; x.lineWidth = 1.5;
    for (const z of [38, 66]) { x.beginPath(); x.moveTo(PX(-30), PY(z)); for (let X = -30; X <= FIELD_X + 90; X += 40) x.lineTo(PX(X), PY(z + Math.sin(X * 0.02) * 4)); x.stroke(); }
    // Churned ground below the wall where the assault broke against it.
    const gr = x.createLinearGradient(PX(-258), 0, PX(-120), 0); gr.addColorStop(0, 'rgba(30,26,20,0.5)'); gr.addColorStop(1, 'rgba(30,26,20,0)');
    x.fillStyle = gr; x.fillRect(PX(-258), PY(96), PX(-120) - PX(-258), h);
    // Puddles reflecting the sky.
    for (let i = 0; i < 60; i++) {
      const px = r() * w, py = r() * h, rx = 3 + r() * 9, ry = 1.5 + r() * 4, a = r() * 0.6 - 0.3;
      x.fillStyle = 'rgba(38,46,58,0.85)'; x.beginPath(); x.ellipse(px, py, rx, ry, a, 0, TAU2); x.fill();
      x.strokeStyle = 'rgba(150,170,200,0.35)'; x.lineWidth = 1; x.beginPath(); x.ellipse(px, py - 0.5, rx * 0.7, ry * 0.5, a, Math.PI * 1.1, Math.PI * 1.9); x.stroke();
    }
  };

  // ---------- the Pelennor Fields: props ----------
  const WHITE = ['#e2ded4', '#d8d4ca', '#ece8de', '#cfcabf'];
  // Minas Tirith: seven white circles stepping up the hill, the great prow of rock between them,
  // the citadel and the White Tower on top, Mount Mindolluin behind. Its gate (broken) faces the field at (gx, gz).
  function minasTirith(B, gx, gz) {
    const cx = gx, cz = gz - 900;
    for (let n = 0; n < 7; n++) {
      const r = 900 - n * 110, top = 140 + n * 100;
      B.add('halfcyl', cx, top / 2, cz, r, top, r, WHITE[n % 4]);
      B.add('halfcyl', cx, top - 4, cz, r + 1.5, 8, r + 1.5, '#b9b3a6');
      B.add('halfcyl', cx, top * 0.35, cz, r + 1, 3, r + 1, '#c4beb1');
      // Battlements along the top of each wall.
      const nm = Math.round(r * Math.PI / 26);
      for (let i = 0; i < nm; i++) {
        const a = -Math.PI / 2 + (i + 0.5) * Math.PI / nm;
        B.add('box', cx + Math.sin(a) * (r - 3), top + 5, cz + Math.cos(a) * (r - 3), 10, 10, 5, WHITE[(i + n) % 4], 0, a, 0);
      }
      // Houses crowding the circle behind its wall, white walls and grey-blue roofs, some windows lit.
      if (n < 6) {
        const r0 = r - 110 + 18, r1 = r - 16;
        for (let row = 0; row < 2; row++) {
          const rr = r0 + (r1 - r0) * (row ? 0.72 : 0.28), nh = Math.round(rr * Math.PI / 54);
          for (let i = 0; i < nh; i++) {
            const a = -Math.PI / 2 + (i + 0.3 + hsh(i, n + row) * 0.4) * Math.PI / nh;
            if (Math.abs(a) < 0.14) continue;
            const hh = 24 + hsh(n, i + row * 7) * 34, x = cx + Math.sin(a) * rr, z = cz + Math.cos(a) * rr;
            B.add('box', x, top + hh / 2, z, 34, hh, 30, WHITE[(i + row) % 4], 0, a, 0);
            B.add('roof', x, top + hh, z, 38, 14, 34, hsh(i, n) < 0.5 ? '#5a6272' : '#6a6e78', 0, a + Math.PI / 2, 0);
            if (hsh(i + 3, n + row) < 0.35) B.add('glow', x + Math.sin(a) * 15.2, top + hh * 0.55, z + Math.cos(a) * 15.2, 5, 7, 1, '#ffc46a', 0, a, 0);
          }
        }
      }
    }
    // The prow of rock that splits the city, its keel pointing at the gate.
    B.add('box', cx, 250, cz + 380, 300, 500, 300, '#cfc9bc', 0, Math.PI / 4, 0);
    B.add('box', cx, 380, cz + 220, 230, 760, 230, '#d6d0c3', 0, Math.PI / 4, 0);
    B.add('box', cx, 762, cz + 220, 236, 6, 236, '#b9b3a6', 0, Math.PI / 4, 0);
    // The citadel on the topmost circle, and the White Tower of Ecthelion.
    B.add('box', cx - 40, 780, cz + 40, 150, 80, 110, WHITE[2]);
    B.add('roof', cx - 40, 820, cz + 40, 156, 34, 116, '#8a909c');
    B.add('cyl', cx + 30, 940, cz + 40, 26, 400, 26, '#f2f0ea');
    for (const y of [800, 900, 1000, 1100]) B.add('cyl', cx + 30, y, cz + 40, 28, 4, 28, '#c8c2b6');
    B.add('cyl', cx + 30, 1146, cz + 40, 32, 12, 32, '#e8e4da');
    B.add('cone', cx + 30, 1152, cz + 40, 22, 70, 22, '#c9ccd4');
    B.add('glowBall', cx + 30, 1225, cz + 40, 4, 4, 4, '#fff6dc');
    // The Great Gate, broken: a black void between two towers.
    for (const s of [-1, 1]) {
      const a = s * 0.07, x = cx + Math.sin(a) * 905, z = cz + Math.cos(a) * 905;
      B.add('box', x, 95, z, 40, 190, 40, WHITE[1], 0, a, 0);
      for (let k = 0; k < 3; k++) B.add('box', x + (k - 1) * 14 * Math.cos(a), 195, z - (k - 1) * 14 * Math.sin(a), 9, 10, 9, WHITE[0], 0, a, 0);
    }
    B.add('box', cx, 46, gz + 2, 56, 92, 6, '#0c0a0a');
    B.add('box', cx - 14, 3, gz + 26, 28, 4, 44, '#3a2a1e', 0, 0.3, 0.05);
    B.add('box', cx + 18, 22, gz + 12, 26, 44, 4, '#3a2a1e', 0.2, -0.5, 0.2);
    // Mount Mindolluin behind, and the White Mountains marching west.
    peak(B, cx - 250, cz - 1100, 1500, 3600, 0.4, true);
    for (let i = 0; i < 8; i++) peak(B, cx - 1800 - i * 700 + hsh(i, 5) * 200, cz - 900 - hsh(6, i) * 1600, 900 + hsh(i, 7) * 500, 1800 + hsh(i, 8) * 1200, i, true);
    for (let i = 0; i < 4; i++) peak(B, cx + 1500 + i * 650, cz - 1200 - hsh(i, 9) * 900, 700 + hsh(i, 10) * 300, 1100 + hsh(11, i) * 600, i * 2, true);
  }

  // East: Mordor. The Ephel Duath black against a red glow, siege towers and mumakil standing in the host,
  // and the darkness rolling out of the east.
  function mordor(Rk, g, tick, rnd) {
    for (let i = 0; i < 14; i++) {
      const x = 3600 + hsh(i, 21) * 2400, z = -2400 + i * 420;
      Rk.add('peak', x, -20, z, 500 + hsh(i, 22) * 400, 900 + hsh(23, i) * 900, 600, hsh(i, 24) < 0.5 ? '#1e1a1a' : '#262020', 0, i, 0);
    }
    Rk.add('peak', 6200, -20, 300, 1300, 1900, 1300, '#2a1e1a', 0, 0.3, 0);
    Rk.add('glowBall', 6200, 1880, 300, 140, 60, 140, '#ff5a1a');
    for (const [x, z] of [[1050, -120], [1420, 260], [1150, 640], [1700, -60], [1820, 520]]) {
      Rk.add('box', x, 95, z, 50, 190, 50, '#3a3028'); Rk.add('box', x, 200, z, 56, 20, 56, '#2a2420');
      for (let y = 30; y < 190; y += 34) Rk.add('box', x, y, z, 52, 3, 52, '#1e1a16');
      Rk.add('box', x - 32, 170, z, 30, 3, 40, '#3a3028', 0, 0, 0.6);
    }
    for (const [x, z, ry] of [[1900, 120, 0.3], [2300, 700, -0.2], [2150, -380, 0.6]]) {
      const S = 1.3;
      Rk.add('sphere', x, 150 * S, z, 120 * S, 70 * S, 60 * S, '#5e5852', 0, ry, 0);
      for (const [fx, fz] of [[-60, -30], [-60, 30], [60, -30], [60, 30]]) Rk.add('cyl', x + fx * S * Math.cos(ry) + fz * S * Math.sin(ry), 55 * S, z - fx * S * Math.sin(ry) + fz * S * Math.cos(ry), 18 * S, 110 * S, 18 * S, '#55504a');
      Rk.add('sphere', x + 130 * S * Math.cos(ry), 165 * S, z - 130 * S * Math.sin(ry), 45 * S, 42 * S, 40 * S, '#5e5852');
      Rk.add('box', x, 230 * S, z, 70 * S, 40 * S, 50 * S, '#4a3626', 0, ry, 0);
      Rk.add('box', x, 254 * S, z, 74 * S, 6 * S, 54 * S, '#8a2418', 0, ry, 0);
    }
    // The darkness of Mordor: a churning bank of smoke over the east, lit red from beneath.
    const n = 40, smoke = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), new THREE.MeshLambertMaterial({ color: '#1e1614', emissive: '#2c0a04' }), n);
    const sd = Array.from({ length: n }, () => ({ x: 1800 + rnd() * 6000, y: 900 + rnd() * 1200, z: -3500 + rnd() * 6000, s: 400 + rnd() * 600, ph: rnd() * 6 }));
    smoke.frustumCulled = false; g.add(smoke);
    tick.push(clock => {
      sd.forEach((c, i) => put(smoke, i, c.x - ((clock * 6 + c.ph * 100) % 600), c.y + Math.sin(clock * 0.2 + c.ph) * 40, c.z, c.s * 1.5, c.s * 0.45, c.s));
      smoke.instanceMatrix.needsUpdate = true;
    });
  }

  // The Nazgul on their fell beasts, wheeling over the field.
  function fellBeasts(g, tick) {
    const mat = new THREE.MeshLambertMaterial({ color: '#16131a' }), box = new THREE.BoxGeometry(1, 1, 1), sph = new THREE.SphereGeometry(1, 10, 8);
    const beasts = [0, 1, 2].map(i => {
      const grp = new THREE.Group();
      const part = (geo, x, y, z, sx, sy, sz, parent = grp) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); parent.add(m); return m; };
      part(sph, 0, 0, 0, 30, 12, 12);
      part(box, 38, 8, 0, 34, 6, 6).rotation.z = 0.35;
      part(box, 62, 16, 0, 16, 7, 7);
      part(box, -44, -2, 0, 50, 4, 4).rotation.z = -0.1;
      part(box, 4, 14, 0, 6, 16, 6);
      const wings = [-1, 1].map(s => {
        const pivot = new THREE.Group(); pivot.position.set(4, 4, s * 8); grp.add(pivot);
        part(box, 0, 0, s * 55, 40, 2, 110, pivot);
        part(box, -18, 0, s * 95, 30, 2, 60, pivot);
        return [pivot, s];
      });
      grp.scale.setScalar(1.3); grp.rotation.order = 'YXZ';
      g.add(grp);
      return { grp, wings, r: 900 + i * 260, y: 760 + i * 170, sp: 0.11 + i * 0.03, ph: i * 2.2, cx: -100 + i * 200, cz: 260 - i * 80 };
    });
    tick.push(clock => {
      for (const b of beasts) {
        const a = clock * b.sp + b.ph, x = b.cx + Math.cos(a) * b.r, z = b.cz + Math.sin(a) * b.r * 0.6;
        b.grp.position.set(x, b.y + Math.sin(clock * 0.7 + b.ph) * 40, z);
        b.grp.rotation.set(-0.3, Math.atan2(-Math.cos(a) * 0.6, -Math.sin(a)), 0.06);
        const flap = Math.sin(clock * 2.6 + b.ph) * 0.55;
        for (const [p, s] of b.wings) p.rotation.x = s * flap;
      }
    });
  }

  // The Rohirrim at dawn, drawn up along a ridge to the north-west.
  function rohirrim(K) {
    for (let i = 0; i < 7; i++) K.add('sphere', -1900 + i * 130, -60, 1050 + hsh(i, 31) * 160, 260, 150 + hsh(i, 32) * 40, 180, i % 2 ? '#56603a' : '#4e5834');
    for (let i = 0; i < 46; i++) {
      const x = -1980 + i * 17 + hsh(i, 33) * 6, z = 990 + hsh(34, i) * 40, y = 70 + Math.sin(i * 0.3) * 6;
      K.add('box', x, y + 12, z, 22, 14, 8, ['#5a3e2a', '#2e2a26', '#6a5a4a', '#d8d0c0'][i % 4]);
      K.add('box', x + 8, y + 22, z, 6, 12, 5, '#2e2a26');
      K.add('box', x, y + 26, z, 6, 14, 6, '#3a5a32');
      K.add('cyl', x + 2, y + 44, z, 0.8, 40, 0.8, '#5a4a3a');
      if (i % 9 === 4) BANNERS.push(['rohan', x + 2, y + 70, z, 16, 30, 0]);
    }
  }

  const gondorTex = api => api.canvas(64, 128, (x, w, h) => {
    x.fillStyle = '#17171b'; x.fillRect(0, 0, w, h);
    x.fillStyle = x.strokeStyle = '#eeeae0'; x.lineCap = 'round';
    x.lineWidth = 3.4; x.beginPath(); x.moveTo(32, 108); x.lineTo(32, 46); x.stroke();
    x.lineWidth = 2;
    for (const [a, len, y] of [[-1.1, 18, 80], [1.1, 18, 80], [-0.9, 16, 66], [0.9, 16, 66], [-0.7, 13, 55], [0.7, 13, 55], [-0.45, 9, 47], [0.45, 9, 47]]) {
      x.beginPath(); x.moveTo(32, y); x.lineTo(32 + Math.sin(a) * len, y - Math.cos(a) * len * 0.75); x.stroke();
    }
    x.lineWidth = 1.5; for (const dx of [-9, -4, 4, 9]) { x.beginPath(); x.moveTo(32, 104); x.lineTo(32 + dx, 114); x.stroke(); }
    for (let i = 0; i < 7; i++) { const a = -0.95 + i * 0.317; x.beginPath(); x.arc(32 + Math.sin(a) * 19, 34 - Math.cos(a) * 14, 2, 0, Math.PI * 2); x.fill(); }
  });
  const mordorTex = api => api.canvas(64, 128, (x, w, h) => {
    x.fillStyle = '#1c0c0a'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#b8241a'; x.beginPath(); x.ellipse(32, 58, 21, 11, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#ff8a2a'; x.beginPath(); x.ellipse(32, 58, 14, 7, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#ffd27a'; x.beginPath(); x.ellipse(32, 58, 7, 4, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#1c0c0a'; x.beginPath(); x.ellipse(32, 58, 2.4, 9, 0, 0, Math.PI * 2); x.fill();
  });

  DISTRICT_PROPS.lrpelennor = (K, g, L, env, rnd, tick, api) => {
    const back = fadeKit(g, tick, p => p.z < -40), right = fadeKit(g, tick, p => p.x > 880);
    const grond = (env.blocks || []).find(b => b[5] === 'lr_grond'), gx = grond ? (grond[0] + grond[1]) / 2 : -306;
    minasTirith(back, gx, -110);
    mordor(right, g, tick, rnd);
    host(K, g, tick, { body: ['#2a2420', '#332a22', '#3a3026', '#24201c'], helm: '#2a2a2a', banner: 'mordor', jit: 14, edge: [[840, 90], [840, 330], [840, 540], [460, -110], [740, -100]] });
    rohirrim(K);
    fellBeasts(g, tick);
    // Banners of Gondor on the first wall either side of the gate.
    for (const a of [-0.2, -0.13, 0.13, 0.2]) BANNERS.push(['gondor', gx + Math.sin(a) * 903, 132, -1010 + Math.cos(a) * 903, 26, 60, a]);
    // The road from the gate down to the river, and the wreckage of the battle strewn over the fields.
    for (let i = 0; i < 46; i++) {
      const x = -700 + rnd() * 1450, z = 10 + rnd() * 600;
      if (hAt(env, x, z) > 0) continue;
      if (i % 3) K.add('cyl', x, 16, z, 0.8, 34, 0.8, '#3a3026', (rnd() - 0.5) * 0.8, 0, (rnd() - 0.5) * 0.8);
      else K.add('cyl', x, 1.2, z, 7, 1.4, 7, i % 2 ? '#2a2622' : '#3a2e22', (rnd() - 0.5) * 0.3, 0, (rnd() - 0.5) * 0.3);
    }
    for (let i = 0; i < 8; i++) K.add('box', -2200 + i * 260 + hsh(i, 41) * 60, 5, 1150 + hsh(42, i) * 500, 140 + hsh(i, 43) * 80, 10, 8, '#7a7262', 0, hsh(i, 44) * 3, 0);
    TORCHES.push([gx - 20, 150, -100, 1.3], [gx + 20, 150, -100, 1.3]);
    const torches = TORCHES.splice(0), banners = BANNERS.splice(0);
    flames(g, tick, torches, []);
    const sel = kind => banners.filter(b => b[0] === kind).map(b => b.slice(1));
    bannerSet(g, tick, gondorTex(api), sel('gondor'), 0.4, false);
    bannerSet(g, tick, rohanTex(api), sel('rohan'), 1.1, false);
    bannerSet(g, tick, mordorTex(api), sel('mordor').filter((b, i) => i % 2 === 0), 0.6, false);
    bannerSet(g, tick, mordorTex(api), sel('mordor').filter((b, i) => i % 2 === 1), 2.9, false);
    back.flush(); right.flush();
  };

  // Trampled farmland: the townlands' fields on the city side, scorched craters, the road from the gate.
  GROUND_PAINT.lrpelennor = (x, w, h, r) => {
    const PX = X => (X + FIELD_X + 90) * w / (FIELD_X * 2 + 180), PY = Z => (Z + 90) * h / (FIELD_Z + 180), TAU2 = Math.PI * 2;
    x.fillStyle = '#56583a'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      x.fillStyle = (r() < 0.5 ? 'rgba(40,36,22,' : 'rgba(120,124,76,') + (0.05 + r() * 0.12) + ')';
      x.beginPath(); x.ellipse(r() * w, r() * h, 2 + r() * 9, 1 + r() * 5, r() * 3, 0, TAU2); x.fill();
    }
    // Ploughed fields of the townlands west of the centre.
    for (const [X0, X1, Z0, Z1, a] of [[-800, -500, 330, 650, 0.1], [-460, -150, 470, 650, -0.15], [-800, -620, -80, 280, 0.05], [-560, -330, -80, 120, 0.3]]) {
      x.save(); x.beginPath(); x.rect(PX(X0), PY(Z0), PX(X1) - PX(X0), PY(Z1) - PY(Z0)); x.clip();
      x.fillStyle = 'rgba(96,80,52,0.35)'; x.fillRect(PX(X0), PY(Z0), PX(X1) - PX(X0), PY(Z1) - PY(Z0));
      x.strokeStyle = 'rgba(52,42,28,0.35)'; x.lineWidth = 1;
      for (let k = -40; k < 60; k++) { x.beginPath(); x.moveTo(PX(X0) + k * 4, PY(Z0)); x.lineTo(PX(X0) + k * 4 + (PY(Z1) - PY(Z0)) * a, PY(Z1)); x.stroke(); }
      x.restore();
    }
    // The road from the gate east toward the river.
    x.strokeStyle = 'rgba(150,140,112,0.6)'; x.lineWidth = 7;
    x.beginPath(); x.moveTo(PX(-306), PY(-90)); x.bezierCurveTo(PX(-260), PY(140), PX(200), PY(160), PX(FIELD_X + 90), PY(250)); x.stroke();
    x.strokeStyle = 'rgba(70,62,44,0.4)'; x.lineWidth = 1.2;
    x.beginPath(); x.moveTo(PX(-306), PY(-90)); x.bezierCurveTo(PX(-260), PY(140), PX(200), PY(160), PX(FIELD_X + 90), PY(250)); x.stroke();
    // Scorched craters where the stones and the fire came down.
    for (let i = 0; i < 26; i++) {
      const px = r() * w, py = r() * h, rr = 3 + r() * 8;
      const gr = x.createRadialGradient(px, py, 0, px, py, rr * 1.8); gr.addColorStop(0, 'rgba(22,18,14,0.85)'); gr.addColorStop(0.55, 'rgba(40,30,20,0.55)'); gr.addColorStop(1, 'rgba(40,30,20,0)');
      x.fillStyle = gr; x.beginPath(); x.arc(px, py, rr * 1.8, 0, TAU2); x.fill();
    }
    // Churned ground where the armies met.
    const gr = x.createLinearGradient(PX(-250), 0, PX(250), 0); gr.addColorStop(0, 'rgba(70,56,38,0)'); gr.addColorStop(0.5, 'rgba(70,56,38,0.35)'); gr.addColorStop(1, 'rgba(70,56,38,0)');
    x.fillStyle = gr; x.fillRect(PX(-250), 0, PX(250) - PX(-250), h);
  };
})();
