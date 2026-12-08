'use strict';
// How the Dragon Ball maps look: Planet Namek and the World Martial Arts Tournament. Visual only; map_dragonball.js
// has the layout and physics.

(() => {
  const M4 = new THREE.Matrix4(), V3 = new THREE.Vector3(), QT = new THREE.Quaternion(), S3 = new THREE.Vector3(), EU = new THREE.Euler(), CL = new THREE.Color();
  const CZ = FIELD_Z / 2;
  const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const hash = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
  const setI = (m, i, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, order = 'XYZ') => {
    QT.setFromEuler(EU.set(rx, ry, rz, order));
    m.setMatrixAt(i, M4.compose(V3.set(x, y, z), QT, S3.set(sx, sy, sz)));
  };
  const hide = (m, i) => m.setMatrixAt(i, M4.makeScale(0, 0, 0));

  // ---------- helpers ----------
  // One instanced mesh from a list of [x, y, z, sx, sy, sz, rx, ry, rz, colour].
  function instanced(g, geo, mat, list, shadow = true) {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
    list.forEach(([x, y, z, sx, sy, sz, rx, ry, rz, col], i) => { setI(m, i, x, y, z, sx, sy, sz, rx, ry, rz); m.setColorAt(i, CL.set(col)); });
    if (!list.length) m.count = 0;
    m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false;
    g.add(m);
    return m;
  }
  const item = (x, y, z, sx, sy, sz, col, rx = 0, ry = 0, rz = 0) => [x, y, z, sx, sy, sz, rx, ry, rz, col];
  // A soft round glow for sprites and halos.
  const glowTex = (api, inner, mid, outer) => api.canvas(128, 128, (x, w, h) => {
    const gr = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, inner); gr.addColorStop(0.35, mid); gr.addColorStop(1, outer);
    x.fillStyle = gr; x.fillRect(0, 0, w, h);
  });
  const additive = (map, color, opacity = 1) => new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  // A billboard: a plane that turns to face the camera every frame.
  function billboard(g, tick, mat, x, y, z, s) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    m.position.set(x, y, z); m.scale.set(s, s, 1); m.frustumCulled = false; m.renderOrder = 3;
    g.add(m);
    tick.push((clock, cam) => { if (cam) m.quaternion.copy(cam.quaternion); });
    return m;
  }
  // The meshes the world draws under every map: the big ground plane and the field's own plane.
  const groundPlane = g => g.children.find(o => o.isMesh && o.geometry.parameters && o.geometry.parameters.width === 18000);
  const fieldPlane = g => g.children.find(o => o.isMesh && o.geometry.parameters && o.geometry.parameters.width === FIELD_X * 2 + 180);
  // A tileable texture of gentle ripples, for water.
  function rippleTex(api, base, dark, light, seed) {
    const t = api.canvas(256, 256, (x, w, h) => {
      const r = rng(seed);
      x.fillStyle = base; x.fillRect(0, 0, w, h);
      const wrap = f => { for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) f(ox, oy); };
      for (let i = 0; i < 70; i++) {
        const cx = r() * w, cy = r() * h, rx = 20 + r() * 50, ry = 3 + r() * 6, col = i % 2 ? dark : light;
        wrap((ox, oy) => { x.strokeStyle = col; x.lineWidth = 1.5 + r() * 1.5; x.beginPath(); x.ellipse(cx + ox, cy + oy, rx, ry, 0, PI * 0.1, PI * 0.9); x.stroke(); });
      }
      for (let i = 0; i < 140; i++) { x.fillStyle = `rgba(255,255,255,${0.1 + r() * 0.25})`; x.fillRect(r() * w, r() * h, 2 + r() * 5, 1); }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  // A rock column turned on a lathe from a profile of [radius, height] (unit size), its surface knocked about a little
  // so it reads as weathered rock rather than a turned vase. Banded texture coordinates run up the profile.
  function rockLathe(profile, seed, segs = 18) {
    const geo = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segs);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (x * x + z * z < 1e-8) continue;
      const a = Math.atan2(z, x), k = 1 + 0.06 * Math.sin(a * 3 + seed + y * 6) + 0.04 * Math.sin(a * 5 - seed * 2 + y * 13) + 0.025 * Math.sin(a * 11 + y * 23);
      p.setX(i, x * k); p.setZ(i, z * k);
    }
    geo.computeVertexNormals();
    return geo;
  }
  // Strata: soft horizontal bands up a rock, darker at the foot.
  function strataTex(api, seed) {
    return api.canvas(64, 256, (x, w, h) => {
      const r = rng(seed);
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 3 + Math.floor(r() * 9)) {
        const v = r();
        x.fillStyle = v < 0.45 ? `rgba(120,96,70,${0.08 + r() * 0.16})` : v < 0.7 ? `rgba(255,248,230,${0.1 + r() * 0.2})` : `rgba(90,110,120,${0.06 + r() * 0.1})`;
        x.fillRect(0, y, w, 2 + r() * 6);
      }
      for (let i = 0; i < 40; i++) { x.fillStyle = 'rgba(70,56,44,0.18)'; x.fillRect(r() * w, r() * h, 1, 4 + r() * 16); }
      const gr = x.createLinearGradient(0, h, 0, h * 0.75); gr.addColorStop(0, 'rgba(70,60,50,0.35)'); gr.addColorStop(1, 'rgba(70,60,50,0)');
      x.fillStyle = gr; x.fillRect(0, h * 0.75, w, h * 0.25);
    });
  }

  // =====================================================================================================
  // ---------- Planet Namek ----------
  // =====================================================================================================
  const GRASS = ['#3f9c7c', '#39926f', '#4aa886', '#348a6a'];
  const ROCK = ['#c4ad82', '#b8a176', '#cfbb90', '#aa946c', '#bfb08a'];
  const DOME = ['#f1eee0', '#ebe7d6', '#f5f2e6'];
  const CROWN = ['#6fcca4', '#62c29a', '#7fd6b0', '#58b890'];
  const TRUNK = '#8a7a62', WINDOW = '#2e3a44', NAMEKIAN = '#6fbf4a';
  // Rock shapes, unit size: a spire, a broad mesa, and a mushroom stack with a wide cap.
  const PROFILES = {
    spire: [[0, 0], [1, 0], [0.86, 0.06], [0.72, 0.18], [0.64, 0.36], [0.62, 0.55], [0.66, 0.7], [0.62, 0.82], [0.52, 0.92], [0.36, 0.98], [0.14, 1], [0, 1]],
    mesa: [[0, 0], [1, 0], [0.95, 0.12], [0.9, 0.4], [0.88, 0.7], [0.9, 0.84], [0.84, 0.95], [0.62, 1], [0, 1]],
    mushroom: [[0, 0], [0.8, 0], [0.62, 0.12], [0.5, 0.36], [0.46, 0.6], [0.56, 0.74], [0.88, 0.84], [1, 0.9], [0.9, 0.97], [0.55, 1], [0, 1]],
  };

  // The island the field stands on: a squarish outline round (0, 220), a little ragged. Points [x, z].
  const COAST_AX = 1180, COAST_AZ = 600, COAST_N = 6;
  const coastR = t => {
    const c = Math.cos(t), s = Math.sin(t);
    return 1 / Math.pow(Math.pow(Math.abs(c) / COAST_AX, COAST_N) + Math.pow(Math.abs(s) / COAST_AZ, COAST_N), 1 / COAST_N);
  };
  function namekCoast() {
    const pts = [];
    for (let i = 0; i < 180; i++) {
      const t = i / 180 * TAU, k = 1 + 0.03 * Math.sin(t * 5 + 0.7) + 0.02 * Math.sin(t * 11 + 2.1) + 0.012 * Math.sin(t * 23);
      pts.push([Math.cos(t) * coastR(t) * k, 220 + Math.sin(t) * coastR(t) * k]);
    }
    return pts;
  }
  // The water: the stream down the middle (from a spring pool behind the field, through the lagoon round the islet,
  // to a pool at the front) as one outline, and a pond on each side. Visual only: everyone wades straight through.
  const bump = (z, c, r) => { const t = (z - c) / r; return Math.abs(t) < 1 ? Math.pow(Math.cos(t * PI / 2), 2) : 0; };
  function namekWater() {
    const L = [], R = [];
    for (let z = -250; z <= 750; z += 8) {
      const lag = bump(z, 280, 120), front = bump(z, 690, 80), back = bump(z, -190, 75);
      const ends = Math.min(1, (z + 250) / 40, (750 - z) / 40);
      const hw = (44 + 150 * lag + 110 * front + 70 * back) * Math.sqrt(Math.max(0, ends));
      const cx = 24 * Math.sin((z + 40) * 0.0135) * (1 - lag) * (1 - front) * (1 - back) + 46 * front - 30 * back;
      const kl = 1 + 0.16 * Math.sin(z * 0.021 + 1) + 0.07 * Math.sin(z * 0.05), kr = 1 + 0.16 * Math.sin(z * 0.017 + 4) + 0.07 * Math.sin(z * 0.043 + 2);
      L.push([cx - hw * kl, z]); R.push([cx + hw * kr, z]);
    }
    const stream = L.concat(R.reverse());
    const pond = (cx, cz, rx, rz, rot) => {
      const p = [];
      for (let i = 0; i < 48; i++) {
        const t = i / 48 * TAU, k = 1 + 0.06 * Math.sin(t * 3 + cx) + 0.03 * Math.sin(t * 7);
        const ex = Math.cos(t) * rx * k, ez = Math.sin(t) * rz * k;
        p.push([cx + ex * Math.cos(rot) - ez * Math.sin(rot), cz + ex * Math.sin(rot) + ez * Math.cos(rot)]);
      }
      return p;
    };
    return [stream, pond(-500, 448, 76, 44, 0.15), pond(500, 448, 76, 44, -0.15), pond(-930, -140, 90, 50, 0.4), pond(880, 560, 70, 40, -0.3)];
  }
  // Paints the island's ground for the world rectangle x0..x1, z0..z1 onto a canvas w by h: grass, worn paths round
  // the villages, the beds of the stream and ponds with sandy banks, and a beach round the coast.
  function paintNamekGround(x, w, h, X0, X1, Z0, Z1, r) {
    const kx = w / (X1 - X0), kz = h / (Z1 - Z0), U = v => (v - X0) * kx, V = v => (v - Z0) * kz, k = (kx + kz) / 2;
    const path = pts => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(U(a), V(b)) : x.moveTo(U(a), V(b)))); x.closePath(); };
    x.fillStyle = GRASS[0]; x.fillRect(0, 0, w, h);
    // Broad patches of lighter and darker grass, then blades.
    for (let i = 0; i < 260; i++) {
      x.fillStyle = [`rgba(46,120,96,${0.18 + r() * 0.2})`, `rgba(96,180,140,${0.14 + r() * 0.18})`, `rgba(36,104,84,${0.16 + r() * 0.16})`, `rgba(120,176,130,${0.1 + r() * 0.12})`][i % 4];
      x.beginPath(); x.ellipse(r() * w, r() * h, (20 + r() * 90) * k, (12 + r() * 50) * k, r() * 3, 0, TAU); x.fill();
    }
    const blades = Math.round(w * h / 60);
    for (let i = 0; i < blades; i++) {
      const px = r() * w, py = r() * h, l = (2 + r() * 4) * k;
      x.strokeStyle = r() < 0.5 ? 'rgba(28,90,70,0.45)' : 'rgba(130,206,170,0.35)'; x.lineWidth = Math.max(0.6, 0.8 * k);
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * l * 0.6, py - l); x.stroke();
    }
    // Little flowers: white, yellow and pale blue.
    for (let i = 0; i < blades / 30; i++) { x.fillStyle = ['#f4f6e8', '#f2dc6a', '#b8dcf0', '#f0b8d0'][i % 4]; x.fillRect(r() * w, r() * h, Math.max(1, 1.6 * k), Math.max(1, 1.6 * k)); }
    // Trodden earth round the domes and the paths between them.
    for (const [ax, az, bx, bz] of [[-560, 52, -460, 20], [-560, 52, -620, -120], [-460, 20, -420, -170], [560, 52, 460, 20], [560, 52, 620, -120], [460, 20, 420, -170],
      [-420, -170, -150, -200], [420, -170, 150, -200], [-620, -120, -820, -200], [620, -120, 820, -220]]) {
      x.strokeStyle = 'rgba(150,140,104,0.5)'; x.lineWidth = 16 * k; x.lineCap = 'round';
      x.beginPath(); x.moveTo(U(ax), V(az)); x.quadraticCurveTo(U((ax + bx) / 2 + 30), V((az + bz) / 2 - 20), U(bx), V(bz)); x.stroke();
      x.strokeStyle = 'rgba(176,166,126,0.4)'; x.lineWidth = 7 * k; x.stroke();
    }
    for (const [cx, cz, rr] of [[-560, 52, 52], [-459, 19, 40], [560, 52, 52], [459, 19, 40], [-680, 56, 54], [680, 56, 54], [-356, 152, 66], [356, 152, 66]]) {
      const gr = x.createRadialGradient(U(cx), V(cz), 0, U(cx), V(cz), rr * k);
      gr.addColorStop(0, 'rgba(150,140,108,0.55)'); gr.addColorStop(1, 'rgba(150,140,108,0)');
      x.fillStyle = gr; x.fillRect(U(cx - rr), V(cz - rr), rr * 2 * k, rr * 2 * k);
    }
    // The coast: a beach of pale sand.
    const coast = namekCoast();
    x.save();
    path(coast);
    x.lineJoin = 'round';
    x.strokeStyle = '#d9cfa2'; x.lineWidth = 64 * k; x.stroke();
    x.strokeStyle = '#c4b98a'; x.lineWidth = 22 * k; x.stroke();
    x.restore();
    // Water beds: a sandy bank, then the bed darkening toward the middle.
    for (const poly of namekWater()) {
      x.lineJoin = 'round';
      path(poly); x.strokeStyle = 'rgba(200,190,140,0.9)'; x.lineWidth = 20 * k; x.stroke();
      x.strokeStyle = 'rgba(120,150,120,0.8)'; x.lineWidth = 8 * k; x.stroke();
      path(poly); x.fillStyle = '#3f8f86'; x.fill();
      x.save(); path(poly); x.clip();
      x.strokeStyle = '#2f7470'; x.lineWidth = 36 * k; x.stroke();
      for (let i = 0; i < 120; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '200,210,180' : '30,70,70'},${0.15 + r() * 0.2})`; x.beginPath(); x.arc(r() * w, r() * h, (1 + r() * 3) * k, 0, TAU); x.fill(); }
      x.restore();
    }
  }

  BLOCK_STYLES.db_mesa = (K, b) => {
    // The rock is drawn in the props (one lathe mesh for every rock); here, the grass on top and boulders at the foot.
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    K.add('sphere', cx, h - 1, cz, w * 0.38, 6, d * 0.38, GRASS[1]);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + hash(x0, i), v = hash(i, z0);
      K.add('rock', cx + Math.cos(a) * w * 0.52, 4 + v * 4, cz + Math.sin(a) * d * 0.52, 8 + v * 9, 6 + v * 6, 8 + v * 7, ROCK[i % 5], v * 3, a, 0);
    }
  };
  BLOCK_STYLES.db_stack = BLOCK_STYLES.db_mesa;
  // A rounded rectangle (corner radius r) from y0 to y1: two crossed boxes and a cylinder at each corner.
  function roundRect(K, x0, x1, z0, z1, y0, y1, r, col) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, h = y1 - y0, y = (y0 + y1) / 2;
    K.add('box', cx, y, cz, w - 2 * r, h, d, col);
    K.add('box', cx, y, cz, w, h, d - 2 * r, col);
    for (const px of [x0 + r, x1 - r]) for (const pz of [z0 + r, z1 - r]) K.add('cyl', px, y, pz, r, h, r, col);
  }
  BLOCK_STYLES.db_ledge = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    // It leans on the mesa's inner face: run it back into the rock, and pile rocks on its open face.
    const west = cx < 0, face = west ? x1 : x0, back = west ? -6 : 6;
    roundRect(K, Math.min(x0, x0 + back), Math.max(x1, x1 + back), z0, z1, 0, h - 3, 10, ROCK[3]);
    roundRect(K, x0 + (west ? -4 : 1), x1 + (west ? -1 : 4), z0 + 1, z1 - 1, h - 3, h, 9, ROCK[0]);
    for (let i = 0; i < 5; i++) K.add('rock', face + (west ? -2 : 2) + (hash(i, Math.abs(x0)) - 0.5) * 6, h * (0.2 + 0.6 * hash(z0, i)), z0 + d * (i + 0.5) / 5, 7, h * 0.3, d * 0.16, ROCK[(i + 1) % 5], i, i * 2, 0.2);
    for (let i = 0; i < 3; i++) K.add('sphere', cx + (hash(i, 9) - 0.5) * w * 0.5, h, z0 + d * (0.2 + 0.3 * i), 5, 2.5, 6, GRASS[i % 4]);
  };
  BLOCK_STYLES.db_rock = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, v = hash(x0, z0);
    K.add('rock', cx, h * 0.48, cz, w * 0.56, h * 0.56, d * 0.56, ROCK[Math.floor(v * 5)], v, v * 6, 0.1);
    K.add('rock', cx - w * 0.28, h * 0.22, cz + d * 0.2, w * 0.3, h * 0.3, d * 0.3, ROCK[(Math.floor(v * 5) + 2) % 5], 1, v, 0);
    K.add('rock', cx + w * 0.3, h * 0.18, cz - d * 0.22, w * 0.26, h * 0.24, d * 0.24, ROCK[(Math.floor(v * 5) + 3) % 5], 2, v * 3, 0);
    K.add('sphere', cx, h * 0.98, cz, w * 0.22, 2.5, d * 0.2, GRASS[2]);
  };
  // A Namekian ajisa tree: a thin pale trunk with a round crown on top, a smaller ball on a side branch.
  function ajisa(K, x, z, h, s, v, y0 = 0) {
    const lean = (v - 0.5) * 0.08, cr = 16 * s;
    K.add('cyl', x + lean * h / 2, y0 + (h - cr) / 2, z, 2.4 * s, h - cr, 2.4 * s, TRUNK, 0, 0, -lean);
    K.add('sphere', x + lean * h, y0 + h - cr * 0.55, z, cr, cr * 0.92, cr, CROWN[Math.floor(v * 4)]);
    K.add('sphere', x + lean * h - cr * 0.3, y0 + h - cr * 0.2, z + cr * 0.25, cr * 0.6, cr * 0.5, cr * 0.6, '#b4ecd0');
    if (v > 0.35) {
      const sd = v > 0.65 ? 1 : -1, by = y0 + h * 0.58;
      K.add('cyl', x + sd * 7 * s, by, z, 1.2 * s, 18 * s, 1.2 * s, TRUNK, 0, 0, -sd * 0.9);
      K.add('sphere', x + sd * 15 * s, by + 7 * s, z, 7 * s, 6.5 * s, 7 * s, CROWN[(Math.floor(v * 4) + 1) % 4]);
    }
  }
  BLOCK_STYLES.db_tree = (K, b) => {
    const [x0, x1, z0, z1, h] = b;
    ajisa(K, (x0 + x1) / 2, (z0 + z1) / 2, h + 10, 1.6, hash(Math.abs(x0), z0));
  };
  // A Namekian house: a white dome with round windows and a round door, a little dome beside it.
  function dome(K, x, y, z, r, rot, kids) {
    K.add('sphere', x, y, z, r, r * 1.22, r, DOME[Math.floor(hash(x, z) * 3)]);
    K.add('cyl', x, y + 1, z, r * 1.03, 2, r * 1.03, '#d8d2bc');
    const n = Math.max(4, Math.round(r / 6));
    for (let k = 0; k < n; k++) {
      const a = rot + (k + 0.5) / n * TAU, hy = r * 0.62, hr = r * Math.sqrt(1 - Math.pow(hy / (r * 1.22), 2));
      if (k === 0) {
        K.add('cyl', x + Math.cos(a) * r * 0.98, y + r * 0.22, z + Math.sin(a) * r * 0.98, r * 0.2, 2, r * 0.2, '#5a4a3a', 0, -a, -PI / 2);
        K.add('box', x + Math.cos(a) * r * 0.98, y + r * 0.11, z + Math.sin(a) * r * 0.98, 2, r * 0.22, r * 0.4, '#5a4a3a', 0, -a, 0);
        continue;
      }
      K.add('cyl', x + Math.cos(a) * hr * 0.99, y + hy, z + Math.sin(a) * hr * 0.99, r * 0.11, 1.6, r * 0.11, WINDOW, 0, -a, -PI / 2 + 0.55);
    }
    K.add('cyl', x, y + r * 1.22, z, r * 0.12, 3, r * 0.12, '#d0cab4');
    if (kids) {
      const a = rot + PI * 0.75, s = r * 0.5;
      K.add('sphere', x + Math.cos(a) * r * 1.15, y, z + Math.sin(a) * r * 1.15, s, s * 1.2, s, DOME[1]);
      K.add('cyl', x + Math.cos(a) * (r * 1.15 + s * 0.6), y + s * 0.75, z + Math.sin(a) * (r * 1.15 + s * 0.6), s * 0.16, 1.4, s * 0.16, WINDOW, 0, -a, -PI / 2 + 0.6);
    }
  }
  BLOCK_STYLES.db_dome = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = Math.min(x1 - x0, z1 - z0) * 0.6;
    dome(K, cx, 0, cz, Math.min(r, h / 1.22), cx < 0 ? 0.3 : PI - 0.3, h > 40);
  };
  BLOCK_STYLES.db_islet = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    roundRect(K, x0 + 1, x1 - 1, z0 + 1, z1 - 1, 0, h - 3, 20, '#a89870');
    roundRect(K, x0, x1, z0, z1, h - 3, h - 0.5, 22, GRASS[1]);
    roundRect(K, x0 + 6, x1 - 6, z0 + 6, z1 - 6, h - 0.5, h, 17, GRASS[2]);
    // Rocks round its edge, half in the water.
    for (let i = 0; i < 18; i++) {
      const a = i / 18 * TAU, v = hash(i, 31), ex = Math.cos(a), ez = Math.sin(a), k = 1 / Math.max(Math.abs(ex) / (w / 2), Math.abs(ez) / (d / 2));
      K.add('rock', cx + ex * k, 3 + v * 4, cz + ez * k, 7 + v * 8, 6 + v * 6, 7 + v * 6, ROCK[i % 5], v * 3, a, 0);
    }
    for (const [dx, dz] of [[-40, -30], [42, 28], [-36, 30]]) ajisa(K, cx + dx, cz + dz, 62 + hash(dx, dz) * 30, 0.8, hash(dz, dx), h);
  };
  BLOCK_STYLES.db_spire = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0;
    K.add('sphere', cx, h, cz, w * 0.3, 5, w * 0.28, GRASS[0]);
  };

  // Frieza's spaceship, landed on the island: a great round dome on a skirt of round portholes, standing on short legs,
  // its hatch open with the ramp down. Returns the running lights for the props to blink.
  function friezaShip(K, x, z, R) {
    const HULL = '#e9e6ef', HULL_D = '#c9c4d4', BAND = '#6c6280', PORT = '#2a3346';
    const lights = [], y0 = R * 0.16;
    K.add('sphere', x, y0 + R * 0.28, z, R, R * 0.6, R, HULL);
    K.add('cyl', x, y0 + R * 0.26, z, R * 1.03, R * 0.16, R * 1.03, HULL_D);
    K.add('cyl', x, y0 + R * 0.18, z, R * 1.05, R * 0.04, R * 1.05, BAND);
    K.add('cyl', x, y0 + R * 0.36, z, R * 1.04, R * 0.03, R * 1.04, BAND);
    K.add('sphere', x, y0 + R * 0.14, z, R * 0.94, R * 0.22, R * 0.94, HULL_D);
    // Round portholes all round the skirt, and a second ring on the dome, lit from inside.
    for (let i = 0; i < 28; i++) {
      const a = i / 28 * TAU;
      K.add('cyl', x + Math.cos(a) * R * 1.035, y0 + R * 0.27, z + Math.sin(a) * R * 1.035, R * 0.05, 2, R * 0.05, PORT, 0, -a, -PI / 2);
      lights.push([x + Math.cos(a) * R * 1.05, y0 + R * 0.27, z + Math.sin(a) * R * 1.05, R * 0.03, i]);
    }
    for (let i = 0; i < 16; i++) {
      const a = (i + 0.5) / 16 * TAU, hy = R * 0.3, rr = R * Math.sqrt(1 - Math.pow(hy / (R * 0.6), 2));
      K.add('cyl', x + Math.cos(a) * rr, y0 + R * 0.28 + hy, z + Math.sin(a) * rr, R * 0.035, 2, R * 0.035, PORT, 0, -a, -PI / 2 + 0.9);
    }
    K.add('cyl', x, y0 + R * 0.86, z, R * 0.18, R * 0.06, R * 0.18, HULL_D);
    K.add('sphere', x, y0 + R * 0.9, z, R * 0.12, R * 0.08, R * 0.12, '#8fd8ff');
    // Legs.
    for (let i = 0; i < 6; i++) {
      const a = (i + 0.5) / 6 * TAU, lx = x + Math.cos(a) * R * 0.78, lz = z + Math.sin(a) * R * 0.78;
      K.add('cyl', lx, y0 * 0.5, lz, R * 0.04, y0 + 6, R * 0.04, '#8a849a', Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25);
      K.add('cyl', x + Math.cos(a) * R * 0.86, 2, z + Math.sin(a) * R * 0.86, R * 0.09, 4, R * 0.09, '#9a94a8');
    }
    // The hatch and ramp, facing the field.
    const ha = Math.atan2(CZ - z, -x), hx = x + Math.cos(ha) * R * 0.9, hz = z + Math.sin(ha) * R * 0.9;
    K.add('box', hx, y0 + R * 0.12, hz, R * 0.3, R * 0.18, 4, '#ffe6a8', 0, -ha + PI / 2, 0);
    for (let k = 0; k < 4; k++) K.add('box', hx + Math.cos(ha) * (8 + k * 9), y0 * (1 - (k + 1) / 5) / 2, hz + Math.sin(ha) * (8 + k * 9), R * 0.3, y0 * (1 - (k + 1) / 5), 9, HULL_D, 0, -ha + PI / 2, 0);
    return lights;
  }

  DISTRICT_PROPS.db_namek = (K, g, L, env, rnd, tick, api) => {
    const rockGeo = {
      spire: rockLathe(PROFILES.spire, 1.3), mesa: rockLathe(PROFILES.mesa, 2.1), mushroom: rockLathe(PROFILES.mushroom, 0.4),
    };
    const rocks = { spire: [], mesa: [], mushroom: [] };
    const rock = (kind, x, y, z, rx, h, rz, col, rot) => rocks[kind].push(item(x, y, z, rx, h, rz, col, 0, rot || 0, 0));

    // ----- the island -----
    // Replace the world's ground and field planes with the island: a slab of rock with a beach round it, its top
    // painted with the grass, paths and water beds (sharper than the field's own texture, and with no seam at the field's edge).
    const sea0 = groundPlane(g), fp = fieldPlane(g);
    if (sea0) sea0.visible = false;
    if (fp) fp.visible = false;
    const IX0 = -1300, IX1 = 1300, IZ0 = -420, IZ1 = 860;
    const islandTex = api.canvas(2048, 1024, (x, w, h) => paintNamekGround(x, w, h, IX0, IX1, IZ0, IZ1, rng(77)));
    islandTex.anisotropy = 4;
    const coast = namekCoast();
    const shape = new THREE.Shape(coast.map(([a, b]) => new THREE.Vector2(a, -b)));
    const slab = new THREE.ExtrudeGeometry(shape, { depth: 40, bevelEnabled: false, curveSegments: 1 });
    slab.rotateX(-PI / 2); slab.translate(0, -40, 0);
    const sp = slab.attributes.position, uv = slab.attributes.uv;
    for (let i = 0; i < sp.count; i++) uv.setXY(i, (sp.getX(i) - IX0) / (IX1 - IX0), 1 - (sp.getZ(i) - IZ0) / (IZ1 - IZ0));
    const island = new THREE.Mesh(slab, [new THREE.MeshLambertMaterial({ map: islandTex }), new THREE.MeshLambertMaterial({ color: '#a8987a' })]);
    island.receiveShadow = true;
    g.add(island);

    // The sea all round, and the shallow water on the island, both rippling.
    const seaTex = rippleTex(api, '#2c857e', 'rgba(24,90,88,0.3)', 'rgba(150,220,200,0.22)', 5);
    seaTex.repeat.set(90, 90);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(18000, 18000), new THREE.MeshPhongMaterial({ map: seaTex, color: '#ffffff', specular: '#9fd8c8', shininess: 40 }));
    sea.rotation.x = -PI / 2; sea.position.set(0, -6, CZ); sea.receiveShadow = true;
    g.add(sea);
    const pondTex = rippleTex(api, '#4aa69c', 'rgba(30,104,100,0.35)', 'rgba(190,240,224,0.4)', 9);
    pondTex.repeat.set(1 / 150, 1 / 150);
    const shapes = namekWater().map(p => new THREE.Shape(p.map(([a, b]) => new THREE.Vector2(a, -b))));
    const wgeo = new THREE.ShapeGeometry(shapes, 6); wgeo.rotateX(-PI / 2);
    const water = new THREE.Mesh(wgeo, new THREE.MeshPhongMaterial({ map: pondTex, color: '#ffffff', specular: '#e8fff6', shininess: 80, transparent: true, opacity: 0.74, depthWrite: false }));
    water.position.y = 4.5; water.receiveShadow = true; water.renderOrder = 1;
    g.add(water);
    tick.push(clock => {
      seaTex.offset.set(clock * 0.004, clock * 0.0015);
      pondTex.offset.set(clock * 0.03, Math.sin(clock * 0.2) * 0.05 - clock * 0.012);
    });
    // Reeds and pebbles along the banks of the water on the island.
    const banks = namekWater();
    banks.forEach((poly, pi) => {
      for (let i = 0; i < poly.length; i += 3) {
        const [px, pz] = poly[i], v = hash(i, pi);
        if (Math.abs(px) < FIELD_X + 40 && pz > -40 && pz < FIELD_Z + 40 && v < 0.55) continue;   // keep the field's banks clear
        if (v < 0.35) for (let k = 0; k < 3; k++) K.add('cone', px + (k - 1) * 3, 0, pz + (hash(k, i) - 0.5) * 6, 1.2, 12 + hash(i, k) * 12, 1.2, ['#3f8a5a', '#4f9a62', '#6aa86a'][k], 0, 0, (k - 1) * 0.15);
        else if (v < 0.6) K.add('rock', px, 1.5, pz, 3 + v * 4, 2.5, 3 + v * 3, ROCK[i % 5], v, i, 0);
      }
    });

    // ----- rocks on the field -----
    for (const b of env.blocks) {
      const [x0, x1, z0, z1, h, kind] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, v = hash(x0, z1);
      if (kind === 'db_mesa') rock('mesa', cx, 0, cz, w * 0.56, h, d * 0.56, ROCK[Math.floor(v * 5)], v * 6);
      else if (kind === 'db_stack') rock('mushroom', cx, 0, cz, w * 0.6, h, d * 0.6, ROCK[Math.floor(v * 5)], v * 6);
      else if (kind === 'db_spire') rock('spire', cx, 14, cz, w * 0.62, h - 14, d * 0.62, ROCK[2], 0.6);
    }

    // ----- the island round the field -----
    const inField = (x, z, m) => Math.abs(x) < FIELD_X + 80 + m && z > -60 - m && z < FIELD_Z + 60 + m;
    const onIsland = (x, z, m) => Math.hypot(x, z - 220) < coastR(Math.atan2(z - 220, x)) * 0.94 - m;   // inside the coast by m
    const wet = (x, z) => banks.some(p => {
      let inside = false;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside;
      return inside;
    });
    // Rock formations along the back and sides of the island: tall spires and mesas behind and beside the field.
    const R = rng(311);
    const forms = [
      ['mesa', -980, -150, 150, 300], ['spire', -860, -260, 70, 420], ['mushroom', -720, -280, 90, 260], ['spire', -1020, 60, 60, 340],
      ['mesa', -1010, 340, 110, 220], ['spire', -960, 500, 50, 200],
      ['mesa', 650, -330, 120, 280], ['spire', 1010, 120, 70, 380], ['mushroom', 960, 330, 100, 300], ['spire', 990, 520, 46, 190],
      ['spire', -300, -300, 56, 330], ['mushroom', 250, -310, 80, 240], ['spire', -560, -310, 44, 260],
    ];
    for (const [kind, x, z, r, h] of forms) rock(kind, x, -4, z, r * (0.9 + R() * 0.2), h, r * (0.9 + R() * 0.2), ROCK[Math.floor(R() * 5)], R() * 6);
    // The village behind the field: domes among the trees, and a few Namekians about.
    const domes = [[-640, -110, 40], [-520, -200, 30], [-380, -150, 24], [-750, -230, 34], [-860, -40, 28], [-880, 240, 30],
      [640, -120, 38], [520, -190, 28], [420, -150, 26], [860, 110, 30], [900, 300, 34], [900, 440, 24]];
    for (const [x, z, r] of domes) dome(K, x, 0, z, r, Math.atan2(CZ - z, -x) - PI / 2 - 0.4, r > 29);
    const R2 = rng(97);
    let trees = 0;
    for (let i = 0; i < 400 && trees < 70; i++) {
      const x = (R2() - 0.5) * 2300, z = -340 + R2() * 1120;
      if (inField(x, z, 30) || !onIsland(x, z, 30) || wet(x, z)) continue;
      if (z > FIELD_Z + 60 && Math.abs(x) < 900) continue;            // nothing tall in front of the field
      if (domes.some(([dx, dz, r]) => Math.hypot(x - dx, z - dz) < r + 30) || Math.hypot(x - 940, z + 165) < 240) continue;
      if (forms.some(([, fx, fz, r]) => Math.hypot(x - fx, z - fz) < r + 20)) continue;
      ajisa(K, x, z, 70 + R2() * 90, 1 + R2() * 0.7, R2());
      trees++;
    }
    // Low shrubs and boulders in front of the field, in clumps, so the near side is not bare.
    for (let i = 0; i < 40; i++) {
      const cx = (R2() - 0.5) * 2200, cz = FIELD_Z + 80 + R2() * 180;
      if (!onIsland(cx, cz, 20) || wet(cx, cz)) continue;
      for (let k = 0; k < 4; k++) {
        const x = cx + (R2() - 0.5) * 40, z = cz + (R2() - 0.5) * 26;
        if (k < 2) K.add('sphere', x, 0, z, 7 + R2() * 6, 6 + R2() * 4, 7 + R2() * 6, GRASS[(i + k) % 4]);
        else K.add('rock', x, 1, z, 4 + R2() * 6, 3 + R2() * 3, 4 + R2() * 5, ROCK[(i + k) % 5], R2(), R2() * 6, 0);
      }
    }
    const namekians = [[-600, -60, 0.6], [-575, -70, 2.4], [-420, -110, 1.2], [610, -70, -0.8], [470, -110, 2], [-180, -150, 0.4], [200, -160, 3]];
    for (const [x, z, a] of namekians) {
      const c = Math.cos(a), s = Math.sin(a);
      K.add('box', x, 13, z, 11, 26, 8, '#f2f0e6', 0, -a, 0);                     // white robe
      K.add('box', x, 30, z, 15, 10, 9, '#6a3fa0', 0, -a, 0);                     // purple sash and shoulders
      K.add('sphere', x, 41, z, 5.5, 6.5, 5.5, NAMEKIAN);
      for (const sd of [-1, 1]) K.add('cone', x + s * sd * 2, 46, z + c * sd * 2, 0.6, 7, 0.6, NAMEKIAN, sd * 0.3 * c, 0, -sd * 0.3 * s);
      K.add('sphere', x + c * 4.6, 42, z + s * 4.6, 1.3, 1.6, 1.3, '#5aa83a');
    }

    // Guru's house: a dome high on a lone spire out in the sea, with the Dragon Balls' shrine below it.
    rock('spire', -1500, -14, -1150, 130, 620, 120, ROCK[0], 1.2);
    K.add('sphere', -1500, 590, -1150, 110, 34, 100, GRASS[1]);
    dome(K, -1500, 600, -1150, 48, 0.6, true);
    for (const [dx, dz] of [[-60, 30], [50, -40], [70, 50]]) ajisa(K, -1500 + dx, -1150 + dz, 50, 0.8, hash(dx, dz), 600);

    // ----- the sea -----
    // Islands scattered over the calm water: grass domes with trees, rock spires standing out of the sea.
    const R3 = rng(1234);
    const isles = [];
    for (let i = 0; i < 140 && isles.length < 34; i++) {
      const a = R3() * TAU, d = 1400 + R3() * 3200, x = Math.cos(a) * d * 1.25, z = 220 + Math.sin(a) * d;
      if (z > 1000 && Math.abs(x) < 2600) continue;                      // keep the sea in front of the camera open
      if (isles.some(([ix, iz, ir]) => Math.hypot(x - ix, z - iz) < ir + 300)) continue;
      isles.push([x, z, 120 + R3() * 260]);
    }
    for (const [x, z, r] of isles) {
      const v = R3();
      K.add('sphere', x, -10, z, r, 30 + v * 30, r * (0.7 + R3() * 0.3), GRASS[Math.floor(v * 4)], 0, R3() * 3, 0);
      K.add('cyl', x, -6, z, r * 1.02, 6, r * 0.82, '#d4c99a', 0, 0, 0);
      const n = 1 + Math.floor(R3() * 3);
      for (let k = 0; k < n; k++) {
        const kind = ['spire', 'mesa', 'mushroom', 'spire'][Math.floor(R3() * 4)], rr = r * (0.18 + R3() * 0.25);
        rock(kind, x + (R3() - 0.5) * r, -10, z + (R3() - 0.5) * r * 0.6, rr, kind === 'mesa' ? rr * (1.2 + R3()) : rr * (2.5 + R3() * 3), rr, ROCK[Math.floor(R3() * 5)], R3() * 6);
      }
      for (let k = 0; k < 4; k++) ajisa(K, x + (R3() - 0.5) * r * 1.2, z + (R3() - 0.5) * r * 0.7, 60 + R3() * 70, 1.2 + R3(), R3(), 20);
      if (v < 0.3) dome(K, x + r * 0.3, 18, z, 30, R3() * 6, true);
    }
    // Lone spires standing in the sea.
    for (let i = 0; i < 26; i++) {
      const a = R3() * TAU, d = 1500 + R3() * 3000, x = Math.cos(a) * d * 1.3, z = 220 + Math.sin(a) * d;
      if (z > 1000 && Math.abs(x) < 2600) continue;
      const r = 30 + R3() * 60;
      rock(R3() < 0.7 ? 'spire' : 'mushroom', x, -10, z, r, r * (3 + R3() * 4), r, ROCK[Math.floor(R3() * 5)], R3() * 6);
    }
    // A few clusters of low rocks breaking the water in front of the island.
    for (const [cx, cz] of [[-1000, 960], [-420, 1180], [560, 1100], [1180, 900], [60, 1500]]) {
      for (let k = 0; k < 4; k++) K.add('rock', cx + (R3() - 0.5) * 70, -5, cz + (R3() - 0.5) * 40, 7 + R3() * 12, 4 + R3() * 5, 7 + R3() * 10, ['#9a8a6a', '#8a7a5e', '#a4946e', '#7e7056'][k], R3(), R3() * 6, 0);
    }

    // All the rocks: one lathe mesh per shape, banded with strata.
    const strata = strataTex(api, 5);
    const rockMat = new THREE.MeshLambertMaterial({ map: strata, color: '#ffffff' });
    for (const k in rocks) instanced(g, rockGeo[k], rockMat, rocks[k]);

    // ----- Frieza's ship -----
    const SX = 940, SZ = -165, SR = 135;
    const shipLights = friezaShip(K, SX, SZ, SR);
    const lm = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), shipLights.length + 6);
    shipLights.forEach(([x, y, z, s], i) => setI(lm, i, x, y, z, s, s, s));
    // Red beacons on the legs, and a glow under the ship.
    const beacons = [];
    for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU; beacons.push([SX + Math.cos(a) * SR * 0.86, 8, SZ + Math.sin(a) * SR * 0.86]); setI(lm, shipLights.length + i, beacons[i][0], 8, beacons[i][2], 4, 4, 4); }
    lm.frustumCulled = false; g.add(lm);
    const shipGlow = new THREE.PointLight('#ffd890', 0.8, 420, 1.6); shipGlow.position.set(SX - 80, 40, SZ + 120); g.add(shipGlow);
    const dim = new THREE.Color('#5a4a3a'), lit = new THREE.Color('#ffd27a'), hot = new THREE.Color('#fff4d0'), red = new THREE.Color('#ff3a2a'), off = new THREE.Color('#5a1a14');
    tick.push(clock => {
      // A chase of light running round the portholes, and the leg beacons blinking in turn.
      const run = clock * 9;
      shipLights.forEach((l, i) => {
        const d = ((run - i) % shipLights.length + shipLights.length) % shipLights.length;
        lm.setColorAt(i, d < 3 ? hot : (i % 2 || Math.sin(clock * 0.7 + i) > -0.6) ? lit : dim);
      });
      for (let i = 0; i < 6; i++) lm.setColorAt(shipLights.length + i, Math.floor(clock * 2) % 6 === i || (clock % 1) < 0.12 ? red : off);
      lm.instanceColor.needsUpdate = true;
      shipGlow.intensity = 0.7 + 0.15 * Math.sin(clock * 3);
    });

    // ----- the Dragon Balls -----
    // Namek's seven Dragon Balls, big as boulders, gathered on a flat stone behind the field, glowing and pulsing,
    // each with its stars (one to seven) turned toward the field.
    const DBX = 130, DBZ = -200;
    K.add('cyl', DBX, 2, DBZ, 64, 4, 34, '#b8a882');
    K.add('rock', DBX, 2, DBZ - 34, 40, 12, 14, ROCK[3], 0, 0.2, 0);
    const dbList = [[-44, 6], [-22, -10], [0, 8], [22, -10], [44, 6], [-12, 26], [14, 24]].map(([dx, dz]) => [DBX + dx, 13, DBZ + dz]);
    const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshLambertMaterial({ color: '#ffa630', emissive: '#c85a10', emissiveIntensity: 0.6 }), dbList.length);
    dbList.forEach(([x, y, z], i) => setI(balls, i, x, y, z, 9, 9, 9));
    balls.castShadow = true; balls.frustumCulled = false; g.add(balls);
    const starTex = api.canvas(64, 64, (x, w, h) => {
      x.clearRect(0, 0, w, h); x.fillStyle = '#e0281e';
      x.beginPath();
      for (let k = 0; k < 10; k++) { const a = -PI / 2 + k * PI / 5, rr = k % 2 ? 11 : 26; x.lineTo(w / 2 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr); }
      x.fill();
    });
    const stars = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: starTex, transparent: true, depthWrite: false }), 28);
    let si = 0;
    dbList.forEach(([x, y, z], i) => {
      for (let s = 0; s <= i; s++) {
        const a = (s - i / 2) * 0.34, e = ((s % 2) - 0.5) * 0.3 * (i > 2 ? 1 : 0);
        setI(stars, si++, x + Math.sin(a) * 9.15 * Math.cos(e), y + Math.sin(e) * 9.15, z + Math.cos(a) * 9.15 * Math.cos(e), 3.2, 3.2, 1, -e, a, 0);
      }
    });
    stars.frustumCulled = false; g.add(stars);
    const halo = glowTex(api, 'rgba(255,220,140,0.9)', 'rgba(255,160,60,0.35)', 'rgba(255,120,20,0)');
    const halos = dbList.map(([x, y, z]) => billboard(g, tick, additive(halo, '#ffffff', 0.7), x, y, z, 40));
    tick.push(clock => { halos.forEach((m, i) => { const s = 34 + 10 * Math.sin(clock * 2.2 + i * 0.9); m.scale.set(s, s, 1); m.material.opacity = 0.55 + 0.2 * Math.sin(clock * 2.2 + i * 0.9); }); });

    // ----- the sky -----
    // Namek's three suns, low over the sea beyond the field.
    const sunTex = glowTex(api, 'rgba(255,255,240,1)', 'rgba(255,250,200,0.45)', 'rgba(255,250,200,0)');
    const suns = [[-2900, 820, -6600, 900], [-900, 1200, -7400, 680], [2300, 600, -6300, 560]];
    const sunMeshes = suns.map(([x, y, z, s]) => {
      const core = new THREE.Mesh(new THREE.SphereGeometry(s * 0.16, 20, 14), new THREE.MeshBasicMaterial({ color: '#fffdf0', fog: false }));
      core.position.set(x, y, z); g.add(core);
      return billboard(g, tick, additive(sunTex, '#fffbe0', 0.9), x, y, z, s);
    });
    tick.push(clock => sunMeshes.forEach((m, i) => { const s = suns[i][3] * (1 + 0.04 * Math.sin(clock * 0.8 + i * 2)); m.scale.set(s, s, 1); }));

    // A fight far off over the sea: two auras (Goku's gold, Frieza's violet) streaking about, clashing in bursts of light,
    // blasts that swell up from the horizon, and lightning from the darkened clouds over them.
    kiBattle(g, tick, api);
  };

  function kiBattle(g, tick, api) {
    const C = [1350, 300, -1600];
    const aura = glowTex(api, 'rgba(255,255,255,1)', 'rgba(255,255,255,0.4)', 'rgba(255,255,255,0)');
    const goku = billboard(g, tick, additive(aura, '#ffd84a'), C[0], C[1], C[2], 110);
    const frieza = billboard(g, tick, additive(aura, '#c88cff'), C[0], C[1], C[2], 95);
    const trailN = 16, trail = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), trailN * 2);
    for (let i = 0; i < trailN * 2; i++) trail.setColorAt(i, new THREE.Color(i < trailN ? '#ffcf3a' : '#a86cff'));
    trail.frustumCulled = false; g.add(trail);
    const flash = billboard(g, tick, additive(aura, '#ffffff', 0), C[0], C[1], C[2], 10);
    // Blasts on the horizon: a glowing dome swelling up, then a ring of dust.
    const sites = [[2400, -3400], [900, -3900], [3300, -2100], [-2600, -3600], [-1200, -4300]];
    const blastMat = new THREE.MeshBasicMaterial({ color: '#fff2b0', transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const blasts = sites.map(([x, z]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12, 0, TAU, 0, PI / 2), blastMat.clone()); m.position.set(x, -6, z); m.frustumCulled = false; g.add(m); return m; });
    const dustMat = new THREE.MeshLambertMaterial({ color: '#d8e6d0', transparent: true, opacity: 0.5, depthWrite: false });
    const dust = sites.map(([x, z]) => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.28, 8, 24), dustMat.clone()); m.rotation.x = PI / 2; m.position.set(x, 10, z); g.add(m); return m; });
    // Lightning: a jagged bolt of thin glowing boxes from the storm clouds down to the sea.
    const boltN = 10, bolt = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#e8f4ff', fog: false }), boltN * 2);
    for (let j = 0; j < boltN * 2; j++) hide(bolt, j);
    bolt.frustumCulled = false; g.add(bolt);
    const storm = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: '#3e4f58', transparent: true, opacity: 0.85, fog: false }), 14);
    const R = rng(55);
    for (let i = 0; i < 14; i++) setI(storm, i, 2600 + (R() - 0.5) * 2600, 1300 + R() * 300, -3800 + (R() - 0.5) * 900, 420 + R() * 360, 140 + R() * 90, 300 + R() * 200);
    storm.frustumCulled = false; g.add(storm);
    const stormLight = new THREE.Color('#9fb4c4'), stormDark = new THREE.Color('#3e4f58');
    const path = (t, k) => [C[0] + Math.sin(t * 0.9 + k) * 480 + Math.sin(t * 2.3 + k * 2) * 150, C[1] + Math.sin(t * 1.3 + k * 1.7) * 140 + 80, C[2] + Math.cos(t * 0.7 + k) * 300];
    tick.push(clock => {
      // The fighters circle each other and close in every few seconds.
      const clash = (clock % 5.5) / 5.5, near = clash > 0.8 ? (clash - 0.8) / 0.2 : 0;
      for (const [m, k, i] of [[goku, 0, 0], [frieza, 2.6, 1]]) {
        const p = path(clock, k), q = path(clock, 1.3);
        const x = p[0] + (q[0] - p[0]) * near, y = p[1] + (q[1] - p[1]) * near, z = p[2] + (q[2] - p[2]) * near;
        m.position.set(x, y, z);
        for (let j = 0; j < trailN; j++) {
          const t = clock - j * 0.05, a = path(t, k), b = path(t, 1.3), s = 24 * (1 - j / trailN);
          setI(trail, i * trailN + j, a[0] + (b[0] - a[0]) * near, a[1] + (b[1] - a[1]) * near, a[2] + (b[2] - a[2]) * near, s, s, s);
        }
      }
      trail.instanceMatrix.needsUpdate = true;
      const f = clash < 0.08 ? 1 - clash / 0.08 : 0;
      const fc = path(clock, 1.3); flash.position.set(fc[0], fc[1], fc[2]);
      flash.material.opacity = f; flash.scale.set(80 + f * 380, 80 + f * 380, 1);
      // Blasts, one at a time round the horizon.
      blasts.forEach((m, i) => {
        const t = ((clock + i * 2.9) % 14.5) / 14.5, on = t < 0.3, k = t / 0.3, s = on ? 60 + k * 620 : 0.01;
        m.scale.set(s, s * 0.8, s); m.material.opacity = on ? 0.8 * (1 - k) : 0;
        const d = dust[i], ds = on ? 80 + k * 900 : 0.01; d.scale.set(ds, ds, ds * 0.6); d.material.opacity = on ? 0.45 * (1 - k) : 0;
      });
      // A bolt every few seconds, flickering twice.
      const lt = clock % 4.3, n = Math.floor(clock / 4.3), lightning = lt < 0.08 || (lt > 0.16 && lt < 0.24);
      if (lightning) {
        const r = rng(n * 7919 + 17);
        let x = 2200 + r() * 1000, y = 1350, z = -3700 + r() * 300;
        for (let j = 0; j < boltN; j++) {
          const nx = x + (r() - 0.5) * 160, ny = y - 135 - r() * 20, nz = z + (r() - 0.5) * 60;
          const dx = nx - x, dy = ny - y, dz = nz - z, len = Math.sqrt(dx * dx + dy * dy + dz * dz);
          QT.setFromUnitVectors(V3.set(0, 1, 0), S3.set(dx / len, dy / len, dz / len));
          bolt.setMatrixAt(j, M4.compose(V3.set((x + nx) / 2, (y + ny) / 2, (z + nz) / 2), QT, S3.set(7, len, 7)));
          if (j === 4) { const bx = nx + 120, by = ny - 160, bdx = bx - nx, bdy = by - ny, bl = Math.sqrt(bdx * bdx + bdy * bdy); QT.setFromUnitVectors(V3.set(0, 1, 0), S3.set(bdx / bl, bdy / bl, 0)); bolt.setMatrixAt(boltN + j, M4.compose(V3.set((nx + bx) / 2, (ny + by) / 2, nz), QT, S3.set(4, bl, 4))); }
          x = nx; y = ny; z = nz;
        }
      } else for (let j = 0; j < boltN * 2; j++) hide(bolt, j);
      bolt.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 14; i++) storm.setColorAt(i, lightning && i % 3 === n % 3 ? stormLight : stormDark);
      storm.instanceColor.needsUpdate = true;
    });
  }

  // The field's own plane is hidden under the island on this map, but paint it to match all the same.
  GROUND_PAINT.db_namek = (x, w, h, r) => paintNamekGround(x, w, h, -FIELD_X - 90, FIELD_X + 90, -90, FIELD_Z + 90, r);
  // =====================================================================================================
  // ---------- The World Martial Arts Tournament ----------
  // =====================================================================================================
  const TILE = ['#dcd4c0', '#d2c9b3', '#e4dccb', '#cbc2ab', '#d8cfba'];
  const RING_SIDE = '#c4bba6', RING_DARK = '#9c927e', GROUT = '#8f8673';
  const PILLAR = '#b8312a', WALL = '#f3eee2', JADE = '#3c7a6a', JADE_D = '#2c5e52', GOLD = '#e0b440', STAND = '#cdc4ae', STAND_D = '#b3a990';
  const LANTERN = ['#aaa69a', '#9c988c', '#b4b0a4'];
  const TOURN = () => MAPS.dbtournament.look;
  const ringCell = (x, z) => {
    const L = TOURN(), [X0, X1, Z0, Z1] = L.dbRing;
    if (x <= X0 || x >= X1 || z <= Z0 || z >= Z1) return false;
    for (const [a, b, c, d] of L.dbCorners) if (x > a && x < b && z > c && z < d) return false;
    for (const [cx, cz, r] of L.dbCraters) if ((x - cx) * (x - cx) + (z - cz) * (z - cz) < r * r) return false;
    return true;
  };

  // The ring's blocks: stone sides, and the tiles on top on one grid for the whole ring (a tile cut by a block's edge
  // is cut there, so a crater's edge cuts straight through the tiles).
  BLOCK_STYLES.db_ring = (K, b) => {
    const [x0, x1, z0, z1, h] = b, [RX0, RX1, RZ0, RZ1] = TOURN().dbRing, tw = (RX1 - RX0) / 12, td = (RZ1 - RZ0) / 12;
    K.add('box', (x0 + x1) / 2, h / 2, (z0 + z1) / 2, x1 - x0, h, z1 - z0, RING_SIDE);
    K.add('box', (x0 + x1) / 2, h + 0.05, (z0 + z1) / 2, x1 - x0 - 0.2, 0.3, z1 - z0 - 0.2, GROUT);
    for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) {
      const a = Math.max(x0, RX0 + i * tw + 0.8), c = Math.min(x1, RX0 + (i + 1) * tw - 0.8), e = Math.max(z0, RZ0 + j * td + 0.8), f = Math.min(z1, RZ0 + (j + 1) * td - 0.8);
      if (c - a < 1 || f - e < 1) continue;
      const v = hash(i, j);
      K.add('box', (a + c) / 2, h + 0.3, (e + f) / 2, c - a, 0.8, f - e, TILE[Math.floor(v * 5)]);
    }
  };
  BLOCK_STYLES.db_stairs = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, w = x1 - x0, d = z1 - z0, back = z0 < CZ;
    // Two steps up to the ring's top: the lower one is the block, the upper one sits against the ring.
    const zIn = back ? z1 : z0, sd = back ? -1 : 1;
    K.add('box', cx, h / 2, zIn + sd * d * 0.5, w, h, d, RING_SIDE);
    K.add('box', cx, h + 0.3, zIn + sd * d * 0.5, w - 1.6, 0.8, d - 1.6, TILE[2]);
    K.add('box', cx, 12, zIn + sd * 3, w, 8, 6, RING_DARK);
    K.add('box', cx, 16.3, zIn + sd * 3, w - 1.6, 0.8, 5, TILE[0]);
    for (const ex of [x0 - 3, x1 + 3]) K.add('box', ex, h, zIn + sd * d * 0.5, 6, h * 2, d, RING_DARK);
  };
  // Tiles heaved up by a blast: a slab tipped up on its edge, another broken across it, rubble under them.
  BLOCK_STYLES.db_slab = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, v = hash(x0, z0);
    const along = w > d, L = Math.max(w, d) * 0.92, up = h - 16, lean = 0.35 + v * 0.35, H = up / Math.cos(lean) + 2;
    K.add('rock', cx, 16 + up * 0.25, cz, w * 0.4, up * 0.45, d * 0.4, RING_DARK, v, v * 4, 0);
    // Long side along x: lean about x; along z: lean about z.
    K.add('box', cx, 16 + up / 2, cz, along ? L : 6, H, along ? 6 : L, TILE[Math.floor(v * 5)], along ? lean : 0, 0, along ? 0 : lean);
    K.add('box', cx + (along ? 0 : -6), 16 + up * 0.3, cz + (along ? -6 : 0), along ? L * 0.7 : 5, up * 0.7, along ? 5 : L * 0.7, TILE[(Math.floor(v * 5) + 2) % 5], along ? -0.9 : 0, 0, along ? 0 : -0.9);
    for (let i = 0; i < 4; i++) K.add('rock', x0 + w * hash(i, x0), 17, z0 + d * hash(z0, i), 3 + hash(i, i) * 4, 3, 3 + hash(i, 2) * 3, i % 2 ? RING_SIDE : RING_DARK, i, i * 2, 0);
  };
  BLOCK_STYLES.db_debris = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, v = hash(x1, z1);
    K.add('box', cx, h * 0.45, cz, w * 0.82, h * 0.9, d * 0.8, RING_SIDE, (v - 0.5) * 0.2, v * 2, (hash(v, 1) - 0.5) * 0.25);
    K.add('box', cx, h * 0.9, cz, w * 0.8, 1.2, d * 0.78, TILE[Math.floor(v * 5)], (v - 0.5) * 0.2, v * 2, (hash(v, 1) - 0.5) * 0.25);
    for (let i = 0; i < 5; i++) K.add('rock', x0 - 6 + (w + 12) * hash(i, x0), 2, z0 - 6 + (d + 12) * hash(z0, i), 3 + hash(i, 3) * 5, 3 + hash(3, i) * 2, 3 + hash(i, 4) * 4, i % 2 ? RING_SIDE : RING_DARK, i, i * 2, 0);
  };
  // A stone lantern (toro): foot, post, the lit firebox, a curved cap and a jewel on top.
  BLOCK_STYLES.db_lantern = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0;
    K.add('cyl', cx, 3, cz, w * 0.62, 6, w * 0.62, LANTERN[0]);
    K.add('cyl', cx, 6.5, cz, w * 0.46, 2, w * 0.46, LANTERN[1]);
    K.add('cyl', cx, 15, cz, w * 0.2, 16, w * 0.2, LANTERN[2]);
    K.add('box', cx, 24, cz, w * 0.8, 3, w * 0.8, LANTERN[0]);
    K.add('box', cx, 30, cz, w * 0.62, 9, w * 0.62, LANTERN[1]);
    K.add('glow', cx, 30, cz, w * 0.42, 6, w * 0.64, '#ffd98a');
    K.add('glow', cx, 30, cz, w * 0.64, 6, w * 0.42, '#ffd98a');
    K.add('pyr', cx, 34.5, cz, w * 1.15, 6, w * 1.15, LANTERN[2]);
    K.add('sphere', cx, h - 1.5, cz, 2.6, 3.2, 2.6, LANTERN[0]);
  };

  // A curved temple roof (unit half-width, unit height), concave like a tent with its eaves turned out.
  function templeRoofGeo() {
    const S2 = Math.SQRT2, prof = [[0, -0.06], [S2 * 1.04, -0.06], [S2 * 1.04, 0], [S2 * 0.84, 0.1], [S2 * 0.64, 0.27], [S2 * 0.44, 0.52], [S2 * 0.26, 0.8], [S2 * 0.12, 0.97], [0, 1]];
    const geo = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 4);
    geo.rotateY(PI / 4);
    geo.computeVertexNormals();
    return geo;
  }
  // A roof on posts: adds the roof to `roofs` and its trim and corner tips to K. (x, z) centre, half-sizes hx, hz.
  function roof(K, roofs, x, y, z, hx, hz, h, col) {
    roofs.push(item(x, y, z, hx, h, hz, col || JADE));
    K.add('box', x, y + h * 1.0, z, hx * 0.12 + 8, 5, hz * 0.12 + 4, GOLD);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.add('cone', x + sx * hx * 1.02, y - 2, z + sz * hz * 1.02, 2.4, 14, 2.4, GOLD, sz * 0.7, 0, -sx * 0.7);
  }
  // A pavilion: a stone base, red pillars round white walls, and one or more roofs stacked up.
  function pavilion(K, roofs, x, z, hx, hz, tiers, y0 = 0) {
    let y = y0, sx = hx, sz = hz;
    K.add('box', x, y + 6, z, sx * 2 + 16, 12, sz * 2 + 16, '#d6d0c0');
    y += 12;
    tiers.forEach((th, k) => {
      K.add('box', x, y + th / 2, z, sx * 1.8, th, sz * 1.8, WALL);
      const n = Math.max(2, Math.round(sx / 22));
      for (let i = 0; i <= n; i++) for (const s of [-1, 1]) {
        K.add('cyl', x - sx * 0.95 + i * sx * 1.9 / n, y + th / 2, z + s * sz * 0.95, 3.2, th, 3.2, PILLAR);
      }
      for (let i = 0; i <= Math.max(2, Math.round(sz / 22)); i++) for (const s of [-1, 1]) {
        K.add('cyl', x + s * sx * 0.95, y + th / 2, z - sz * 0.95 + i * sz * 1.9 / Math.max(2, Math.round(sz / 22)), 3.2, th, 3.2, PILLAR);
      }
      K.add('box', x, y + th - 3, z, sx * 1.96, 6, sz * 1.96, PILLAR);
      K.add('box', x, y + th - 7, z, sx * 1.97, 2, sz * 1.97, GOLD);
      const rh = Math.min(sx, sz) * (k === tiers.length - 1 ? 0.75 : 0.42);
      roof(K, roofs, x, y + th, z, sx * 1.22, sz * 1.22, rh);
      y += th + rh * 0.42; sx *= 0.72; sz *= 0.72;
    });
    return y;
  }

  // The crowd: a person per seat [x, y, z, yaw], bobbing as they cheer, with a wave running round the stands.
  // The bobbing is done in the vertex shader (a phase per person), so thousands of people cost one uniform a frame.
  function crowd(g, tick, seats) {
    const U = { value: 0 }, n = seats.length, R = rng(4242);
    const phase = new Float32Array(n);
    for (let i = 0; i < n; i++) phase[i] = R();
    const cheer = seats.map(() => R() < 0.35);
    const armsN = cheer.filter(Boolean).length * 2;
    const armPhase = new Float32Array(armsN);
    const mat = () => {
      const m = new THREE.MeshLambertMaterial({ color: '#ffffff' });
      m.onBeforeCompile = sh => {
        sh.uniforms.uTime = U;
        sh.vertexShader = 'uniform float uTime;\nattribute float aPhase;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec3 seat = instanceMatrix[3].xyz;
  float w = fract((atan(seat.z - 280.0, seat.x) + 3.14159 + uTime * 0.45) / 6.28318);
  float wave = smoothstep(0.0, 0.025, w) * (1.0 - smoothstep(0.025, 0.07, w));
  float hop = max(0.0, sin(uTime * (6.0 + aPhase * 3.0) + aPhase * 6.28318)) * (1.5 + 4.0 * step(0.55, fract(aPhase * 7.0))) + wave * 16.0;
  transformed.y += hop / max(0.001, length(instanceMatrix[1].xyz));
#endif`);
      };
      return m;
    };
    const geo = (base, ph) => { const gg = base.clone(); gg.setAttribute('aPhase', new THREE.InstancedBufferAttribute(ph, 1)); return gg; };
    const body = new THREE.InstancedMesh(geo(new THREE.BoxGeometry(1, 1, 1), phase), mat(), n);
    const head = new THREE.InstancedMesh(geo(new THREE.SphereGeometry(1, 7, 5), phase), mat(), n);
    const SHIRT = ['#d9483b', '#3a6fd9', '#f4b62e', '#ffffff', '#2a2433', '#7be0b8', '#e87a2a', '#9a5ad0', '#4aa84a', '#f08ab0'];
    const SKIN = ['#f3c9a1', '#e0b088', '#c68e62', '#8a5a3a', '#f6d6b8'];
    let a = 0;
    const armsM = armsN ? new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(), armsN) : null;
    seats.forEach(([x, y, z, yaw], i) => {
      const shirt = SHIRT[Math.floor(R() * SHIRT.length)], skin = SKIN[Math.floor(R() * SKIN.length)];
      setI(body, i, x, y + 12, z, 11, 20, 7, 0, yaw, 0); body.setColorAt(i, CL.set(shirt));
      setI(head, i, x, y + 27, z, 5, 5.6, 5, 0, yaw, 0); head.setColorAt(i, CL.set(skin));
      if (cheer[i]) {
        const c = Math.cos(yaw), s = Math.sin(yaw);
        for (const sd of [-1, 1]) {
          setI(armsM, a, x + c * sd * 6.5, y + 28, z - s * sd * 6.5, 3, 13, 3, 0, yaw, sd * 0.35);
          armsM.setColorAt(a, CL.set(R() < 0.25 ? '#e83a2a' : shirt));
          armPhase[a++] = phase[i];
        }
      }
    });
    if (armsM) armsM.geometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(armPhase, 1));
    for (const m of [body, head, armsM]) if (m) { m.frustumCulled = false; m.receiveShadow = true; g.add(m); }
    tick.push(clock => { U.value = clock; });
    // Camera flashes popping in the crowd.
    const fl = 70, flash = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }), fl);
    const fs = Array.from({ length: fl }, () => [seats[Math.floor(R() * n)], 2 + R() * 6, R() * 10]);
    flash.frustumCulled = false; g.add(flash);
    tick.push(clock => {
      fs.forEach(([[x, y, z], period, off], i) => {
        const t = (clock + off) % period, s = t < 0.07 ? 3.5 : 0.001;
        setI(flash, i, x, y + 34, z, s, s, s);
      });
      flash.instanceMatrix.needsUpdate = true;
    });
  }

  // Nobori banners on poles: one mesh for them all, rippling in the wind. list: [x, z, yaw, design].
  function banners(g, tick, api, list, H = 150) {
    const designs = [['#c8322a', '#ffffff', '天下一'], ['#f6f1e4', '#c8322a', '武道会'], ['#f2c12e', '#2a2420', '天下一武道会'], ['#2a5aa8', '#ffffff', '武'], ['#2a2420', '#f2c12e', '天下一']];
    const atlas = api.canvas(64 * designs.length, 256, (x, w, h) => {
      designs.forEach(([bg, fg, text], i) => {
        const x0 = i * 64;
        x.fillStyle = bg; x.fillRect(x0, 0, 64, h);
        x.fillStyle = fg; x.fillRect(x0, 0, 64, 10); x.fillRect(x0 + 4, 14, 3, h - 18); x.fillRect(x0 + 57, 14, 3, h - 18);
        x.font = `bold ${text.length > 3 ? 34 : 46}px "Hiragino Mincho ProN", "Yu Mincho", "MS Mincho", serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
        const n = text.length, step = (h - 40) / n;
        for (let k = 0; k < n; k++) x.fillText(text[k], x0 + 32, 30 + step * (k + 0.5));
      });
    });
    const NX = 4, NY = 6, bw = 26, bh = 96, per = (NX + 1) * (NY + 1);
    const pos = new Float32Array(list.length * per * 3), uvs = new Float32Array(list.length * per * 2), idx = [];
    list.forEach(([, , , d], b) => {
      for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
        const k = b * per + j * (NX + 1) + i;
        uvs[k * 2] = (d + i / NX) / designs.length; uvs[k * 2 + 1] = 1 - j / NY;
        if (i < NX && j < NY) { const a = k, c = k + 1, e = k + NX + 1, f = e + 1; idx.push(a, e, c, c, e, f); }
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: atlas, side: THREE.DoubleSide }));
    mesh.frustumCulled = false; mesh.castShadow = true; g.add(mesh);
    const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshLambertMaterial({ color: '#3a2a22' }), list.length * 2);
    list.forEach(([x, z, yaw], b) => {
      setI(poles, b * 2, x, H / 2, z, 1.6, H, 1.6);
      setI(poles, b * 2 + 1, x + Math.cos(yaw) * bw / 2, H - 2, z - Math.sin(yaw) * bw / 2, 0.9, bw + 2, 0.9, 0, yaw, PI / 2);
    });
    poles.castShadow = true; g.add(poles);
    tick.push(clock => {
      list.forEach(([x, z, yaw], b) => {
        const c = Math.cos(yaw), s = Math.sin(yaw);
        for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
          const k = (b * per + j * (NX + 1) + i) * 3, u = i / NX, v = j / NY;
          const flap = Math.sin(clock * 4.2 + u * 2.6 + v * 1.3 + b * 1.7) * u * 5 + Math.sin(clock * 7 + v * 3 + b) * u * 1.2;
          const ax = u * bw, ay = H - 4 - v * bh;
          pos[k] = x + c * ax + s * flap; pos[k + 1] = ay; pos[k + 2] = z - s * ax + c * flap;
        }
      });
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
    });
  }

  // A palm tree on Papaya Island: a curved trunk and a crown of drooping fronds.
  function palm(K, x, z, h, lean, yaw, v) {
    const n = 7;
    let px = x, py = 0, pz = z;
    for (let i = 0; i < n; i++) {
      const t = (i + 1) / n, nx = x + Math.cos(yaw) * lean * t * t * h, ny = h * t, nz = z + Math.sin(yaw) * lean * t * t * h;
      const dx = nx - px, dy = ny - py, dz = nz - pz, L = Math.sqrt(dx * dx + dy * dy + dz * dz);
      K.add('cyl', (px + nx) / 2, (py + ny) / 2, (pz + nz) / 2, 4.2 - t * 1.6, L + 1, 4.2 - t * 1.6, i % 2 ? '#8a6a48' : '#7a5c3e', Math.atan2(dz, dy), 0, -Math.atan2(dx, Math.sqrt(dy * dy + dz * dz)));
      px = nx; py = ny; pz = nz;
    }
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * TAU + v * 3;
      K.add('box', px + Math.cos(a) * 18, py - 6, pz + Math.sin(a) * 18, 40, 1.2, 9, k % 2 ? '#3f8a3a' : '#4f9a44', Math.sin(a) * 0.5, -a, -Math.cos(a) * 0.5);
    }
    K.add('sphere', px, py - 2, pz, 5, 5, 5, '#6a4a2a');
  }

  // The announcer, by the stairs at the back of the ring: dark suit, blond hair, sunglasses, microphone.
  function announcer(K, x, z) {
    K.add('box', x, 4, z, 30, 8, 22, '#cfc7b4');
    const y = 8;
    for (const sd of [-1, 1]) K.add('box', x + sd * 3.2, y + 12, z, 5, 24, 6, '#22242c');
    K.add('box', x, y + 34, z, 14, 20, 8, '#2a2c36');
    K.add('box', x, y + 40, z + 4.2, 4, 7, 0.6, '#f4f4f2');
    K.add('box', x, y + 38, z + 4.4, 1.6, 6, 0.6, '#c8322a');
    K.add('box', x - 9, y + 34, z, 4, 18, 4, '#2a2c36');
    K.add('box', x + 8, y + 40, z + 6, 4, 4, 14, '#2a2c36', 0.9, 0, 0);
    K.add('sphere', x, y + 49, z, 5.5, 6, 5.5, '#f3c9a1');
    K.add('sphere', x, y + 52.5, z - 0.6, 6.2, 4.2, 6.2, '#f2d04a');
    K.add('box', x, y + 50, z + 5, 9, 2.2, 1, '#111111');
    K.add('cyl', x + 8, y + 47, z + 11, 1.2, 6, 1.2, '#333333', 0.5, 0, 0);
    K.add('sphere', x + 8, y + 50, z + 13, 2, 2.4, 2, '#555555');
  }

  DISTRICT_PROPS.db_tournament = (K, g, L, env, rnd, tick, api) => {
    const roofs = [];
    const [RX0, RX1, RZ0, RZ1] = L.dbRing;
    // ----- the ring -----
    // A lip of darker stone round the top of the ring, and a plinth along its foot (only where the ring still stands).
    for (const [ax, az, bx, bz] of [[RX0, RZ0, RX1, RZ0], [RX0, RZ1, RX1, RZ1], [RX0, RZ0, RX0, RZ1], [RX1, RZ0, RX1, RZ1]]) {
      const along = az === bz, len = along ? bx - ax : bz - az;
      for (let s = 0; s < len; s += 10) {
        const mx = along ? ax + s + 5 : ax, mz = along ? az : az + s + 5;
        if (!ringCell(along ? mx : mx + (mx < 0 ? 4 : -4), along ? mz + (mz < CZ ? 4 : -4) : mz)) continue;
        K.add('box', mx, 15, mz, along ? 10.2 : 3, 3, along ? 3 : 10.2, RING_DARK);
        K.add('box', mx, 1.5, mz, along ? 10.2 : 4, 3, along ? 4 : 10.2, RING_DARK);
      }
    }
    // The craters: earth in the bottom (painted on the lawn), rubble in the pit, a broken rim and cracks running out.
    const R = rng(808);
    for (const [cx, cz, r] of L.dbCraters) {
      for (let i = 0; i < Math.round(r * 0.5); i++) {
        const a = R() * TAU, d = R() * r * 0.85, s = 3 + R() * (r * 0.12);
        K.add('rock', cx + Math.cos(a) * d, s * 0.3, cz + Math.sin(a) * d, s, s * 0.7, s * 0.9, R() < 0.5 ? RING_SIDE : '#8a7a62', R(), R() * 6, 0);
      }
      for (let i = 0; i < Math.round(r * 0.6); i++) {
        const a = i / Math.round(r * 0.6) * TAU + R() * 0.2, d = r + 2 + R() * 10, s = 3 + R() * 5;
        if (!ringCell(cx + Math.cos(a) * (r + 14), cz + Math.sin(a) * (r + 14))) continue;
        K.add('box', cx + Math.cos(a) * d, 16.5, cz + Math.sin(a) * d, s * 2, 1.6 + R() * 2, s, TILE[i % 5], (R() - 0.5) * 0.6, -a, (R() - 0.5) * 0.6);
      }
      for (let i = 0; i < 9; i++) {
        let a = i / 9 * TAU + R() * 0.5, d = r + 1, px = cx + Math.cos(a) * d, pz = cz + Math.sin(a) * d;
        for (let k = 0; k < 4; k++) {
          const l = 10 + R() * 18; a += (R() - 0.5) * 0.9;
          const nx = px + Math.cos(a) * l, nz = pz + Math.sin(a) * l;
          if (ringCell((px + nx) / 2, (pz + nz) / 2) && ringCell(nx, nz)) K.add('box', (px + nx) / 2, 16.75, (pz + nz) / 2, l, 0.3, 1.1 - k * 0.2, '#6a6252', 0, -a, 0);
          px = nx; pz = nz;
        }
      }
    }
    // Jagged broken edges and rubble where the ring's corners were knocked off.
    for (const [a, b, c, d] of L.dbCorners) {
      for (let i = 0; i < 14; i++) K.add('rock', a + (b - a) * R(), 2 + R() * 4, c + (d - c) * R(), 5 + R() * 7, 4 + R() * 5, 5 + R() * 6, i % 2 ? RING_SIDE : RING_DARK, R(), R() * 6, 0);
      for (let i = 0; i < 8; i++) {
        const onX = i % 2, ex = onX ? (a <= RX0 ? b : a) : a + (b - a) * R(), ez = onX ? c + (d - c) * R() : (c <= RZ0 ? d : c);
        K.add('rock', ex, 12 + R() * 4, ez, 5 + R() * 4, 5 + R() * 3, 5 + R() * 4, RING_SIDE, R(), R() * 6, 0);
      }
    }
    // Cracks across the rest of the ring.
    for (let i = 0; i < 26; i++) {
      let px = RX0 + 20 + R() * (RX1 - RX0 - 40), pz = RZ0 + 20 + R() * (RZ1 - RZ0 - 40), a = R() * TAU;
      for (let k = 0; k < 3; k++) {
        const l = 8 + R() * 16; a += (R() - 0.5) * 1.2;
        const nx = px + Math.cos(a) * l, nz = pz + Math.sin(a) * l;
        if (ringCell(px, pz) && ringCell(nx, nz)) K.add('box', (px + nx) / 2, 16.75, (pz + nz) / 2, l, 0.3, 0.8, '#7a7262', 0, -a, 0);
        px = nx; pz = nz;
      }
    }
    announcer(K, 74, -84);

    // ----- the courtyard -----
    // A paved walk round the lawn, then the low wall the crowd leans over.
    const PAVE = ['#d8d2c2', '#cfc8b6', '#e0dacb'];
    for (let x = -880; x < 880; x += 40) for (const [z, d] of [[-92, 36], [660, 40]]) K.add('box', x + 20, 0.6, z, 39, 1.2, d, PAVE[Math.floor(hash(x, z) * 3)]);
    for (let z = -74; z < 680; z += 40) for (const sx of [-1, 1]) K.add('box', sx * 848, 0.6, z + 20, 44, 1.2, 39, PAVE[Math.floor(hash(z, sx) * 3)]);
    // ----- the stands -----
    const seats = [];
    const TIERS = 11, TD = 22, TH = 15;
    // Back stand, either side of the gate.
    for (const [x0, x1] of [[-880, -150], [150, 880]]) {
      K.add('box', (x0 + x1) / 2, 15, -116, x1 - x0, 30, 8, WALL);
      K.add('box', (x0 + x1) / 2, 24, -120.5, x1 - x0, 5, 1, PILLAR);
      for (let t = 0; t < TIERS; t++) {
        const z = -128 - t * TD, top = 30 + t * TH;
        K.add('box', (x0 + x1) / 2, top / 2, z - TD / 2, x1 - x0, top, TD, t % 2 ? STAND : STAND_D);
        for (let x = x0 + 10; x < x1 - 6; x += 17) seats.push([x + (t % 2) * 8, top, z - TD / 2, 0]);
      }
      // A covered gallery along the top: red pillars under a long jade roof.
      const gz = -128 - TIERS * TD - 18, gy = 30 + TIERS * TH;
      K.add('box', (x0 + x1) / 2, gy / 2, gz, x1 - x0, gy, 36, STAND_D);
      for (let x = x0 + 10; x <= x1 - 10; x += 48) K.add('cyl', x, gy + 26, gz, 3.4, 52, 3.4, PILLAR);
      K.add('box', (x0 + x1) / 2, gy + 50, gz, x1 - x0, 5, 40, PILLAR);
      roofs.push(item((x0 + x1) / 2, gy + 52, gz, (x1 - x0) / 2 + 10, 26, 32, JADE));
    }
    // Side stands, facing in across the lawn.
    for (const sd of [-1, 1]) {
      K.add('box', sd * 874, 15, 290, 8, 30, 820, WALL);
      K.add('box', sd * 869.5, 24, 290, 1, 5, 820, PILLAR);
      for (let t = 0; t < TIERS; t++) {
        const x = sd * (886 + t * TD), top = 30 + t * TH;
        K.add('box', x, top / 2, 290, TD, top, 820, t % 2 ? STAND : STAND_D);
        for (let z = -110; z < 690; z += 17) seats.push([x, top, z + (t % 2) * 8, sd > 0 ? -PI / 2 : PI / 2]);
      }
      const gx = sd * (886 + TIERS * TD + 8), gy = 30 + TIERS * TH;
      K.add('box', gx, gy / 2, 290, 30, gy, 820, STAND_D);
      K.add('box', gx + sd * 15.5, gy * 0.6, 290, 1, 6, 820, PILLAR);
      for (let z = -100; z <= 680; z += 52) K.add('cyl', gx, gy + 26, z, 3.4, 52, 3.4, PILLAR);
      K.add('box', gx, gy + 50, 290, 40, 5, 820, PILLAR);
      roofs.push(item(gx, gy + 52, 290, 32, 26, 420, JADE));
    }
    // The front: a low wall with the crowd seated on low steps behind it (kept low so it never hides the fight).
    K.add('box', 0, 7, 692, 1700, 14, 8, WALL);
    K.add('box', 0, 10, 696.5, 1700, 3, 1, PILLAR);
    for (let t = 0; t < 3; t++) {
      const z = 706 + t * 20, top = 4 + t * 6;
      K.add('box', 0, top / 2, z, 1700, top, 20, t % 2 ? STAND : STAND_D);
      for (let x = -840; x < 840; x += 17) seats.push([x + (t % 2) * 8, top - 8, z, PI]);
    }
    crowd(g, tick, seats);

    // ----- the temple -----
    // The great gate in the middle of the back stand: red pillars, the name board, two tiers of jade roof.
    const GZ = -200;
    K.add('box', 0, 10, GZ, 300, 20, 170, '#d6d0c0');
    for (const sx of [-1, 1]) {
      for (const dz of [-60, 60]) K.add('cyl', sx * 96, 20 + 90, GZ + dz, 9, 180, 9, PILLAR);
      K.add('box', sx * 120, 20 + 70, GZ, 40, 140, 100, WALL);
      K.add('box', sx * 120, 20 + 145, GZ, 46, 10, 106, PILLAR);
    }
    K.add('box', 0, 205, GZ, 260, 30, 150, PILLAR);
    K.add('box', 0, 190, GZ + 76, 262, 4, 2, GOLD);
    K.add('box', 0, 222, GZ, 266, 4, 156, GOLD);
    K.add('box', 0, 60, GZ + 30, 150, 80, 4, '#2a1c16');
    roof(K, roofs, 0, 224, GZ, 170, 110, 56);
    K.add('box', 0, 264, GZ, 150, 40, 80, PILLAR);
    roof(K, roofs, 0, 282, GZ, 112, 66, 64);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(170, 40), new THREE.MeshLambertMaterial({ map: api.canvas(512, 120, (x, w, h) => {
      x.fillStyle = '#1e2a3a'; x.fillRect(0, 0, w, h);
      x.strokeStyle = GOLD; x.lineWidth = 8; x.strokeRect(6, 6, w - 12, h - 12);
      x.fillStyle = GOLD; x.font = 'bold 84px "Hiragino Mincho ProN", "Yu Mincho", "MS Mincho", serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('天下一武道会', w / 2, h / 2 + 4);
    }) }));
    board.position.set(0, 196, GZ + 76.5); g.add(board);
    // The main hall behind it, and pagoda towers at the corners of the stands.
    K.add('box', 0, 40, -600, 700, 80, 300, '#cfc8b6');
    K.add('box', 0, 78, -600, 704, 4, 304, PILLAR);
    pavilion(K, roofs, 0, -610, 250, 100, [110, 80, 64], 80);
    for (const sx of [-1, 1]) pavilion(K, roofs, sx * 560, -540, 120, 80, [90, 60], 30);
    for (const sx of [-1, 1]) pavilion(K, roofs, sx * 1030, -240, 70, 70, [120, 70, 56, 44]);
    // Flags on the gate and the hall.
    banners(g, tick, api, [[-150, GZ + 80, 0, 0], [124, GZ + 80, 0, 1]], 150);

    // ----- banners round the lawn -----
    const ban = [];
    for (let x = -700; x <= 700; x += 140) ban.push([x - 13, -78, 0, (Math.abs(x) / 140) % 5]);
    for (const sd of [-1, 1]) for (let z = -10; z <= 610; z += 125) ban.push([sd * 836, z + (sd > 0 ? 13 : -13), sd > 0 ? PI / 2 : -PI / 2, ((z + 10) / 125 + (sd > 0 ? 2 : 0)) % 5]);
    banners(g, tick, api, ban, 150);

    // ----- Papaya Island beyond -----
    const R2 = rng(5150);
    for (let i = 0; i < 400; i++) {
      const a = R2() * TAU, d = 1300 + R2() * 1800, x = Math.cos(a) * d * 1.3, z = CZ + Math.sin(a) * d;
      if (z > 1000 && Math.abs(x) < 1600) continue;
      if (Math.abs(x) < 1250 && z > -800 && z < 860) continue;
      palm(K, x, z, 110 + R2() * 90, 0.15 + R2() * 0.3, R2() * TAU, R2());
    }
    // Rooftops of the town round the stadium.
    for (let i = 0; i < 60; i++) {
      const a = R2() * TAU, d = 1700 + R2() * 1600, x = Math.cos(a) * d * 1.3, z = CZ + Math.sin(a) * d;
      if (z > 900 && Math.abs(x) < 2000) continue;
      const w = 60 + R2() * 80, dd = 50 + R2() * 60, h = 30 + R2() * 40, yaw = R2() * TAU;
      K.add('box', x, h / 2, z, w, h, dd, ['#f2ece0', '#e8e0d0', '#f4e6d0'][i % 3], 0, yaw, 0);
      K.add('roof', x, h, z, w + 8, 22, dd + 8, ['#c4562e', '#3c7a6a', '#b8463a'][i % 3], 0, yaw, 0);
    }

    // All the temple roofs: one mesh.
    instanced(g, templeRoofGeo(), new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true }), roofs);

    // ----- the sky -----
    // A blimp circling the stadium, and gulls wheeling over it from the sea.
    blimp(g, tick, api);
    gulls(g, tick, 16);
  };

  function gulls(g, tick, n) {
    const R = rng(77), body = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshLambertMaterial({ color: '#f6f6f2' }), n);
    const wings = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: '#e2e4e6' }), n * 2);
    const birds = Array.from({ length: n }, (_, i) => ({ cx: (R() - 0.5) * 1600, cz: CZ - 300 + (R() - 0.5) * 900, r: 140 + R() * 260, y: 320 + R() * 260, v: (0.18 + R() * 0.14) * (i % 2 ? -1 : 1), ph: R() * TAU }));
    body.frustumCulled = wings.frustumCulled = false;
    g.add(body, wings);
    tick.push(clock => {
      birds.forEach((b, i) => {
        const a = b.ph + clock * b.v, x = b.cx + Math.cos(a) * b.r, z = b.cz + Math.sin(a) * b.r, y = b.y + Math.sin(clock * 0.6 + i) * 16;
        const yaw = Math.atan2(-Math.cos(a) * Math.sign(b.v), -Math.sin(a) * Math.sign(b.v)), fl = Math.sin(clock * 6 + i * 1.7) * 0.5;
        setI(body, i, x, y, z, 7, 3.2, 3.2, 0, yaw, 0);
        for (const sd of [0, 1]) {
          const s = sd ? 1 : -1, c = Math.cos(yaw), sn = Math.sin(yaw), off = 7 * Math.cos(fl);
          setI(wings, i * 2 + sd, x + sn * s * off, y + 7 * Math.sin(fl), z + c * s * off, 4, 0.6, 14, -s * fl, yaw, 0, 'YXZ');
        }
      });
      body.instanceMatrix.needsUpdate = true; wings.instanceMatrix.needsUpdate = true;
    });
  }

  function blimp(g, tick, api) {
    const tex = api.canvas(512, 128, (x, w, h) => {
      x.fillStyle = '#f2f2ee'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#c8322a'; x.fillRect(0, h * 0.44, w, h * 0.12);
      x.fillStyle = '#2a5aa8'; x.font = 'bold 40px "Arial Rounded MT Bold", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('TENKAICHI BUDOKAI', w * 0.25, h * 0.26); x.fillText('TENKAICHI BUDOKAI', w * 0.75, h * 0.26);
    });
    const grp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), new THREE.MeshLambertMaterial({ map: tex }));
    body.scale.set(150, 46, 46); body.rotation.y = PI / 2; grp.add(body);
    const finM = new THREE.MeshLambertMaterial({ color: '#c8322a' });
    for (const [ry, rz] of [[0, 0], [0, PI / 2]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(4, 50, 30), finM); f.position.set(-126, 0, 0); f.rotation.set(rz, ry, 0); grp.add(f); }
    const gond = new THREE.Mesh(new THREE.BoxGeometry(46, 12, 16), new THREE.MeshLambertMaterial({ color: '#3a3a44' })); gond.position.set(10, -50, 0); grp.add(gond);
    grp.traverse(o => { o.castShadow = true; });
    g.add(grp);
    tick.push(clock => {
      const a = clock * 0.035;
      grp.position.set(Math.cos(a) * 1500, 760 + Math.sin(clock * 0.3) * 20, CZ - 300 + Math.sin(a) * 900);
      grp.rotation.y = -a - PI / 2 + 0.3;
    });
  }

  // The lawn round the ring: mown in broad stripes, worn by fighters' feet near the ring, the earth showing in the
  // craters and the broken corners.
  GROUND_PAINT.db_lawn = (x, w, h, r) => {
    const PW = FIELD_X * 2 + 180, PH = FIELD_Z + 180, kx = w / PW, kz = h / PH, U = v => (v + PW / 2) * kx, V = v => (v + 90) * kz;
    for (let i = 0; i < 24; i++) { x.fillStyle = i % 2 ? '#5c9a44' : '#53903d'; x.fillRect(U(-PW / 2 + i * PW / 24), 0, PW / 24 * kx + 1, h); }
    for (let i = 0; i < 1600; i++) { x.fillStyle = r() < 0.5 ? 'rgba(40,90,30,0.25)' : 'rgba(150,200,110,0.2)'; x.fillRect(r() * w, r() * h, 1, 2); }
    const L = MAPS.dbtournament.look, [X0, X1, Z0, Z1] = L.dbRing;
    // Worn grass round the ring.
    for (let i = 0; i < 90; i++) {
      const side = i % 4, t = r(), px = side < 2 ? X0 + (X1 - X0) * t : side === 2 ? X0 - 10 - r() * 30 : X1 + 10 + r() * 30, pz = side >= 2 ? Z0 + (Z1 - Z0) * t : side === 0 ? Z0 - 8 - r() * 30 : Z1 + 8 + r() * 30;
      x.fillStyle = `rgba(150,130,84,${0.15 + r() * 0.2})`; x.beginPath(); x.ellipse(U(px), V(pz), (6 + r() * 14) * kx, (4 + r() * 10) * kz, r() * 3, 0, TAU); x.fill();
    }
    // Bare earth in the craters and the broken corners.
    for (const [cx, cz, cr] of L.dbCraters) {
      const gr = x.createRadialGradient(U(cx), V(cz), 0, U(cx), V(cz), cr * kx);
      gr.addColorStop(0, '#5a4632'); gr.addColorStop(0.7, '#6e573e'); gr.addColorStop(1, '#7a6448');
      x.fillStyle = gr; x.beginPath(); x.ellipse(U(cx), V(cz), cr * kx * 1.05, cr * kz * 1.05, 0, 0, TAU); x.fill();
    }
    for (const [a, b, c, d] of L.dbCorners) { x.fillStyle = '#6e573e'; x.fillRect(U(a) - 2, V(c) - 2, (b - a) * kx + 4, (d - c) * kz + 4); }
    // Scorch marks and scattered chips of stone on the lawn.
    for (let i = 0; i < 6; i++) {
      const px = (r() - 0.5) * 1300, pz = r() * 560;
      const gr = x.createRadialGradient(U(px), V(pz), 0, U(px), V(pz), (20 + r() * 26) * kx);
      gr.addColorStop(0, 'rgba(50,40,30,0.4)'); gr.addColorStop(1, 'rgba(50,40,30,0)');
      x.fillStyle = gr; x.fillRect(0, 0, w, h);
    }
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(230,224,208,${0.4 + r() * 0.4})`; x.fillRect(U((r() - 0.5) * 900), V(-20 + r() * 600), 1.5, 1.5); }
  };
})();
