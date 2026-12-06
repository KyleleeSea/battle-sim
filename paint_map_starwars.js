'use strict';
// How the Star Wars maps look: the forest moon of Endor. Visual only.
(() => {
  const M4 = new THREE.Matrix4(), V3 = new THREE.Vector3(), QT = new THREE.Quaternion(), S3 = new THREE.Vector3(), EU = new THREE.Euler(), CL = new THREE.Color();
  const YUP = new THREE.Vector3(0, 1, 0), CZ = FIELD_Z / 2;
  const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const hsh = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
  const WOOD = ['#8a6a44', '#7a5a38', '#96744a', '#6e5032', '#84623e'];
  const FERNS = ['#4f7a2e', '#5a8a34', '#46702a', '#64923a', '#738a36', '#3e6426'];
  const ROPE = '#c8b48a', POST = '#5a3e26';
  // Endor: where the sun is (relative to the field centre), as in the map's look.sunPos.
  const SUN = new THREE.Vector3(-700, 1600, -300).normalize();

  // ---------- helpers ----------
  // Euler angles (order XYZ) that turn a y-aligned shape (cyl, box) to run along (dx, dy, dz), and its length.
  function aim(dx, dy, dz) {
    const L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    return [Math.acos(clamp(dy / L, -1, 1)), Math.atan2(dz, -dx), L];
  }
  // A cylinder (or box) of thickness t from point a to point b.
  function seg(K, kind, ax, ay, az, bx, by, bz, t, col, t2) {
    const [a, yaw, L] = aim(bx - ax, by - ay, bz - az);
    K.add(kind, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, t, L, t2 || t, col, 0, yaw, a);
  }
  // Euler angles that turn a box's x axis to run along (dx, dy, dz): for planks and beams.
  const flat = (dx, dy, dz) => [0, Math.atan2(-dz, dx), Math.atan2(dy, Math.sqrt(dx * dx + dz * dz))];

  // Like the district kit, but every kind of shape gets its own material, so a whole sector of forest can fade out
  // when the camera swings round behind it.
  function fadeKit(geo, bark) {
    const lists = {};
    return {
      add(k, x, y, z, sx, sy, sz, col, rx = 0, ry = 0, rz = 0) { (lists[k] || (lists[k] = [])).push([x, y, z, sx, sy, sz, rx, ry, rz, col]); },
      flush(g, mats) {
        for (const k in lists) {
          const L = lists[k], glow = k === 'glow' || k === 'glowBall';
          const mat = glow ? new THREE.MeshBasicMaterial({ color: '#ffffff' })
            : new THREE.MeshLambertMaterial({ color: '#ffffff', map: k === 'trunk' ? bark : null, side: k === 'dish' ? THREE.DoubleSide : THREE.FrontSide });
          const m = new THREE.InstancedMesh(geo[k], mat, L.length);
          L.forEach(([x, y, z, sx, sy, sz, rx, ry, rz, col], i) => {
            QT.setFromEuler(EU.set(rx, ry, rz));
            m.setMatrixAt(i, M4.compose(V3.set(x, y, z), QT, S3.set(sx, sy, sz)));
            m.setColorAt(i, CL.set(col));
          });
          if (!glow) { m.castShadow = k !== 'canopy'; m.receiveShadow = true; }
          if (k === 'canopy') mat.userData.canopy = true;
          m.frustumCulled = false;
          g.add(m); mats.push(mat);
        }
      },
    };
  }
  function geometries() {
    const pyr = new THREE.ConeGeometry(0.7072, 1, 4); pyr.rotateY(PI / 4); pyr.translate(0, 0.5, 0);
    const cone = new THREE.ConeGeometry(1, 1, 9); cone.translate(0, 0.5, 0);
    // A redwood: flared at the foot, tapering up into the canopy (unit radius, unit height).
    const trunk = new THREE.LatheGeometry([[1.8, 0], [1.42, 0.006], [1.18, 0.016], [1.06, 0.035], [1, 0.08], [0.93, 0.3], [0.8, 0.6], [0.66, 0.85], [0.5, 1]].map(([r, y]) => new THREE.Vector2(r, y)), 11);
    return {
      box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 10), cone, pyr, rock: new THREE.DodecahedronGeometry(1, 0),
      sphere: new THREE.SphereGeometry(1, 12, 8), glow: new THREE.BoxGeometry(1, 1, 1), glowBall: new THREE.SphereGeometry(1, 8, 6),
      trunk, canopy: new THREE.IcosahedronGeometry(1, 0),
    };
  }
  function barkTexture(api) {
    const t = api.canvas(64, 512, (x, w, h) => {
      const r = rng(41);
      x.fillStyle = '#7d4329'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) { x.fillStyle = r() < 0.55 ? 'rgba(58,24,12,0.45)' : 'rgba(168,104,66,0.32)'; x.fillRect(r() * w, 0, 1 + r() * 3, h); }
      for (let i = 0; i < 26; i++) {
        let px = r() * w; x.strokeStyle = 'rgba(36,16,8,0.6)'; x.lineWidth = 1 + r() * 1.6;
        x.beginPath(); x.moveTo(px, 0); for (let y = 0; y <= h; y += 16) { px += (r() - 0.5) * 3; x.lineTo(px, y); } x.stroke();
      }
      const gr = x.createLinearGradient(0, h * 0.9, 0, h); gr.addColorStop(0, 'rgba(70,92,36,0)'); gr.addColorStop(1, 'rgba(70,92,36,0.75)');
      x.fillStyle = gr; x.fillRect(0, h * 0.9, w, h * 0.1);
    });
    t.wrapS = THREE.RepeatWrapping;
    return t;
  }
  // One fern frond: a leaf strip arching up and out along +x, V-shaped across its rib.
  function frondGeometry() {
    const pos = [], idx = [], n = 5;
    for (let i = 0; i <= n; i++) {
      const t = i / n, y = Math.sin(t * PI * 0.8) * 0.4 - t * t * 0.12, w = Math.sin(PI * Math.min(1, t * 1.1)) * 0.16 + 0.01;
      pos.push(t, y - 0.03, -w, t, y + 0.03, 0, t, y - 0.03, w);
    }
    for (let i = 0; i < n; i++) { const a = i * 3; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  const softDot = (api, inner, outer) => api.canvas(64, 64, (x, w, h) => {
    const gr = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, inner); gr.addColorStop(1, outer); x.fillStyle = gr; x.fillRect(0, 0, w, h);
  });

  // Which of eight sectors round the field (0 = the near side, 2 = east, 4 = behind, 6 = west) a point is in.
  const sectorOf = (x, z) => ((Math.round(Math.atan2(x, z - CZ) / (TAU / 8)) % 8) + 8) % 8;
  // Fades each sector's materials when the camera is out on that side of the field, looking in through it.
  function sectorFader(tick, mats) {
    const f = [1, 1, 1, 1, 1, 1, 1, 1], c = [1, 1, 1, 1, 1, 1, 1, 1];
    for (const list of mats) for (const m of list) m.userData.base = m.opacity;
    tick.push((clock, cam) => {
      if (!cam) return;
      const px = cam.position.x, pz = cam.position.z - CZ, a = Math.atan2(px, pz), out = px * px / 1.6 + pz * pz > 420 * 420;
      // Once the camera rises above the treetops, the crowns on its side of the field hang over the fighting: fade them too.
      const high = clamp((1500 - cam.position.y) / 500, 0, 1);
      for (let s = 0; s < 8; s++) {
        let d = Math.abs(a - s * TAU / 8); d = Math.min(d, TAU - d);
        const tf = out ? clamp((d - 0.75) / 0.45, 0, 1) : 1, tc = d > 1.9 ? 1 : high;
        if (f[s] === tf && c[s] === tc) continue;
        f[s] += (tf - f[s]) * 0.14; if (Math.abs(tf - f[s]) < 0.004) f[s] = tf;
        c[s] += (tc - c[s]) * 0.14; if (Math.abs(tc - c[s]) < 0.004) c[s] = tc;
        for (const m of mats[s]) {
          const k = f[s] * (m.userData.canopy ? c[s] : 1), solid = k >= 0.999;
          m.opacity = m.userData.base * k; m.transparent = !solid || m.userData.base < 1; m.depthWrite = solid;
        }
      }
    });
  }

  // ---------- terrain blocks ----------
  BLOCK_STYLES.sw_trunk = (K, b, env, api) => {
    // Buttress roots round the foot of an in-field redwood (the trunk itself is drawn with the props, so it can fade).
    const [x0, x1, z0, z1] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, s = (x1 - x0) / 2;
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * TAU + hsh(cx, k) * 0.6;
      K.add('cone', cx + Math.cos(a) * s * 1.25, -2, cz + Math.sin(a) * s * 1.25, s * 0.42, s * 1.5, s * 0.3, '#6e3a24', 0, -a, 1.0);
    }
    for (let k = 0; k < 4; k++) {
      const a = k * 1.7 + hsh(cz, k), d = s * (1.5 + hsh(k, cx) * 0.7);
      K.add('rock', cx + Math.cos(a) * d, 2, cz + Math.sin(a) * d, 7 + hsh(a, 1) * 6, 4, 6 + hsh(1, a) * 5, '#4a5a2c', 0, a, 0);
    }
  };
  // The Ewoks' deck round a trunk: planks on beams on log stilts, a rope railing open where the steps come up.
  BLOCK_STYLES.sw_deck = (K, b, env) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W_ = x1 - x0, D = z1 - z0;
    for (let x = x0 + 4; x < x1; x += 8) K.add('box', x, h - 2, cz, 7.4, 4, D, WOOD[Math.floor(hsh(x, cz) * WOOD.length)]);
    for (const z of [z0 + 3, z1 - 3, cz - 34, cz + 34]) K.add('box', cx, h - 6.5, z, W_, 5, 5, '#4e3520');
    for (const x of [x0 + 3, x1 - 3]) K.add('box', x, h - 6.5, cz, 5, 5, D, '#4e3520');
    const posts = [];
    for (const x of [x0 + 5, cx - 40, cx + 40, x1 - 5]) for (const z of [z0 + 5, z1 - 5]) posts.push([x, z]);
    for (const [px, pz] of posts) K.add('cyl', px, (h - 6) / 2, pz, 3.4, h - 6, 3.4, POST);
    for (const z of [z0 + 5, z1 - 5]) for (const [a, c] of [[x0 + 5, cx - 40], [cx + 40, x1 - 5]]) {
      seg(K, 'box', a, 4, z, c, h - 8, z, 2.2, '#4e3520'); seg(K, 'box', a, h - 8, z, c, 4, z, 2.2, '#4e3520');
    }
    const steps = (env.blocks || []).filter(s => s[5] === 'sw_step' && s[2] >= z0 && s[3] <= z1 && (s[1] === x0 || s[0] === x1));
    const rail = (ax, az, bx, bz) => {
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 22));
      for (let i = 0; i <= n; i++) K.add('cyl', ax + (bx - ax) * i / n, h + 7, az + (bz - az) * i / n, 1.3, 14, 1.3, POST);
      seg(K, 'cyl', ax, h + 12, az, bx, h + 12, bz, 0.8, ROPE);
      seg(K, 'cyl', ax, h + 6, az, bx, h + 6, bz, 0.6, ROPE);
    };
    rail(x0 + 1, z0 + 1, x1 - 1, z0 + 1); rail(x0 + 1, z1 - 1, x1 - 1, z1 - 1);
    for (const ex of [x0 + 1, x1 - 1]) {
      const gaps = steps.filter(s => Math.abs((ex < cx ? s[1] : s[0]) - (ex < cx ? x0 : x1)) < 1).map(s => [s[2], s[3]]).sort((p, q) => p[0] - q[0]);
      let z = z0 + 1;
      for (const [g0, g1] of gaps) { if (g0 - z > 6) rail(ex, z, ex, g0); z = g1; }
      if (z1 - 1 - z > 6) rail(ex, z, ex, z1 - 1);
    }
    // A drum, baskets and a torch on the deck.
    K.add('cyl', x0 + 18, h + 6, z1 - 16, 7, 12, 7, '#9a7a4e'); K.add('cyl', x0 + 18, h + 12.2, z1 - 16, 7.2, 0.6, 7.2, '#d8c8a0');
    K.add('cyl', x1 - 16, h + 4, z0 + 14, 6, 8, 6, '#b09060');
    K.add('cyl', x1 - 26, h + 3.5, z0 + 12, 5, 7, 5, '#a08050');
  };
  BLOCK_STYLES.sw_step = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h - 2, cz, x1 - x0, 4, z1 - z0, WOOD[Math.floor(hsh(cx, h) * WOOD.length)]);
    for (const z of [z0 + 3, z1 - 3]) K.add('box', cx, (h - 4) / 2, z, x1 - x0 - 2, h - 4, 4, '#4e3520');
  };
  // The lookout ring higher up the trunk: planks round it on brackets, a rope rail, a ladder up from the deck, a torch.
  BLOCK_STYLES.sw_lookout = (K, b, env) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const tr = (env.blocks || []).find(t => t[5] === 'sw_trunk' && t[0] > x0 && t[1] < x1 && t[2] > z0 && t[3] < z1);
    const s = tr ? (tr[1] - tr[0]) / 2 : 30;
    for (let x = x0 + 3; x < x1; x += 6.5) for (const [za, zb] of [[z0, cz - s], [cz + s, z1]]) K.add('box', x, h - 2, (za + zb) / 2, 6, 4, zb - za, WOOD[Math.floor(hsh(x, za) * WOOD.length)]);
    for (let z = cz - s + 3; z < cz + s; z += 6.5) for (const [xa, xb] of [[x0, cx - s], [cx + s, x1]]) K.add('box', (xa + xb) / 2, h - 2, z, xb - xa, 4, 6, WOOD[Math.floor(hsh(xa, z) * WOOD.length)]);
    for (const [px, pz] of [[x0 + 4, z0 + 4], [x1 - 4, z0 + 4], [x0 + 4, z1 - 4], [x1 - 4, z1 - 4]]) {
      seg(K, 'box', cx + Math.sign(px - cx) * s, h - 30, cz + Math.sign(pz - cz) * s, px, h - 5, pz, 3, '#4e3520');
      K.add('cyl', px, h + 8, pz, 1.4, 16, 1.4, POST);
    }
    for (const [ax, az, bx, bz] of [[x0 + 4, z0 + 4, x1 - 4, z0 + 4], [x1 - 4, z0 + 4, x1 - 4, z1 - 4], [x1 - 4, z1 - 4, x0 + 4, z1 - 4], [x0 + 4, z1 - 4, x0 + 4, z0 + 4]]) seg(K, 'cyl', ax, h + 14, az, bx, h + 14, bz, 0.8, ROPE);
    // Ladder from the deck below.
    for (const sd of [-1, 1]) seg(K, 'cyl', x1 + 6, 30, cz + sd * 7, x1 - 2, h + 2, cz + sd * 7, 1.2, POST);
    for (let k = 1; k < 5; k++) K.add('cyl', x1 + 6 - k * 1.6, 30 + k * (h - 28) / 5, cz, 0.7, 14, 0.7, POST, PI / 2, 0, 0);
    K.add('cyl', x0 + 6, h + 12, cz, 1.2, 24, 1.2, '#3a2a1a'); K.add('glowBall', x0 + 6, h + 26, cz, 3.4, 4.4, 3.4, '#ffb347');
  };
  // A fallen log: bark, moss along the top, pale rings at the cut ends, broken branch stubs and shelf fungus.
  BLOCK_STYLES.sw_log = (K, b) => {
    if (!b[6]) return;
    const [x0, z0, x1, z1, d] = b[6], r = d / 2, dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
    seg(K, 'cyl', x0, r, z0, x1, r, z1, r, '#6a3a24');
    seg(K, 'cyl', x0 + ux * 6, r + 3, z0 + uz * 6, x1 - ux * 10, r + 3, z1 - uz * 10, r * 0.82, '#56692c');
    for (const [ex, ez, sd] of [[x0, z0, -1], [x1, z1, 1]]) seg(K, 'cyl', ex - ux * 0.8 * sd, r, ez - uz * 0.8 * sd, ex + ux * 0.8 * sd, r, ez + uz * 0.8 * sd, r * 0.9, '#b48c5c');
    for (let k = 0; k < 3; k++) {
      const t = 0.25 + k * 0.25, px = x0 + dx * t, pz = z0 + dz * t, sd = k % 2 ? 1 : -1;
      seg(K, 'cyl', px, r * 1.2, pz, px - uz * sd * (r + 12), r * 1.6 + 6, pz + ux * sd * (r + 12), 2.2, '#5a3220');
      K.add('sphere', px + uz * sd * r * 0.95 + ux * 8, r * 0.9, pz - ux * sd * r * 0.95 + uz * 8, 5, 1.4, 4, '#d8b878');
    }
  };
  BLOCK_STYLES.sw_rock = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    K.add('rock', cx, h * 0.5, cz, w * 0.58, h * 0.62, d * 0.6, '#77746a', 0.3, hsh(cx, cz) * 3, 0.1);
    K.add('rock', cx + w * 0.1, h * 0.86, cz - d * 0.05, w * 0.42, h * 0.22, d * 0.42, '#55702e', 0.2, 1.2, 0);
    K.add('rock', cx - w * 0.42, h * 0.25, cz + d * 0.3, w * 0.24, h * 0.3, d * 0.22, '#6a675e', 0.6, 2, 0.2);
  };
  BLOCK_STYLES.sw_stump = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = (x1 - x0) / 2;
    K.add('cyl', cx, h / 2, cz, r * 0.92, h, r * 0.92, '#6e3a24');
    K.add('cyl', cx, h + 0.3, cz, r * 0.86, 0.8, r * 0.86, '#c49a66');
    K.add('cyl', cx, h + 0.6, cz, r * 0.5, 0.6, r * 0.5, '#a87c4c');
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + 0.4; K.add('cone', cx + Math.cos(a) * r * 1.05, -1, cz + Math.sin(a) * r * 1.05, r * 0.3, h * 0.8, r * 0.24, '#6a3622', 0, -a, 0.9); }
  };

  // ---------- Endor scenery ----------
  // Ewok village trees in the forest behind the west end: [x, z, radius]; the platforms round them [tree, height, deck radius];
  // the rope bridges between platforms.
  const VILLAGE = [[-640, -260, 58], [-890, -170, 66], [-780, -520, 74], [-1060, -430, 62], [-560, -720, 64], [-980, -780, 70], [-1250, -150, 56], [-1000, 120, 60], [-1180, 420, 54]];
  const PLATFORMS = [[0, 150, 112], [0, 330, 100], [1, 220, 124], [2, 170, 140], [2, 380, 122], [3, 260, 116], [4, 200, 122], [5, 300, 124], [6, 240, 106], [7, 180, 114], [8, 260, 104]];
  const BRIDGES = [[0, 3], [1, 4], [0, 2], [2, 5], [2, 9], [3, 6], [5, 7], [2, 8], [9, 10]];
  // The speeder-bike chase: a run through the forest behind the field, from the east, past the bunker, through the village.
  const CHASE = [[2100, 900], [1500, 520], [1080, 120], [880, -220], [600, -430], [250, -485], [-100, -470], [-420, -420], [-712, -392], [-975, -300], [-1130, -20], [-1360, 300], [-1700, 640], [-2200, 980]];
  const WALKER_X = 610, WALKER_Z = [-330, -1050];
  const BUNKER_Z = -100, DISH = [0, -660];
  const DEATH_STAR = [2000, 1060, -7000, 640];
  // Ground huts, the fire pit, the log trap and the wrecked walker in the village: no trees on them.
  const RESERVED = [[-1180, -620, 60], [-720, -900, 60], [-1320, 160, 60], [-470, -310, 170], [-900, -440, 60], [-610, -540, 150]];

  // Is (x, z) free for a random forest tree?
  function forestFree(x, z, r, curve) {
    if (x * x + (z - CZ) * (z - CZ) > 3900 * 3900) return false;
    if (Math.abs(x) < 830 + r && z > -130 - r && z < 690 + r) return false;                  // the field
    if (Math.abs(x) < 1500 && z > 640 && z < 1900) return false;                               // keep the near side open for the camera
    if (Math.abs(x) < 470 + r && z < -130 && z > -1150) return false;                         // the Imperial clearing round the bunker
    if (x > 380 && x < 760 + r && z < -130 && z > -1180) return false;                        // where the AT-STs stand and patrol
    if (Math.abs(x - 120) < 560 + r && z <= -1150) return false;                              // the Imperial road
    if (z < -600 && x > (1300 - z) * 0.1 - r && x < (1300 - z) * 0.39 + r) return false;     // the line of sight to the Death Star
    for (const [vx, vz, vr] of VILLAGE) if ((x - vx) ** 2 + (z - vz) ** 2 < (vr + r + 110) ** 2) return false;
    for (const [vx, vz, vr] of RESERVED) if ((x - vx) ** 2 + (z - vz) ** 2 < (vr + r) ** 2) return false;
    for (const p of curve) if ((x - p.x) ** 2 + (z - p.z) ** 2 < (r + 80) ** 2) return false;
    return true;
  }

  DISTRICT_PROPS.swendor = (K, g, L, env, rnd, tick, api) => {
    const geo = geometries(), bark = barkTexture(api);
    const SK = [], SM = [];
    for (let s = 0; s < 8; s++) { SK.push(fadeKit(geo, bark)); SM.push([]); }
    const at = (x, z) => SK[sectorOf(x, z)];
    const chase = new THREE.CatmullRomCurve3(CHASE.map(([x, z]) => new THREE.Vector3(x, 26, z)), false, 'centripetal');
    const chasePts = chase.getSpacedPoints(160);

    // The forest: the Ewoks' trees, then giant redwoods everywhere round the clearing.
    const trees = VILLAGE.map(([x, z, r]) => [x, z, r, 2300]);
    for (let gz = -3000; gz < 2700; gz += 205) for (let gx = -3200; gx < 3200; gx += 205) {
      const x = gx + (rnd() - 0.5) * 170, z = gz + (rnd() - 0.5) * 170, r = 26 + rnd() * rnd() * 74;
      if (forestFree(x, z, r, chasePts)) trees.push([x, z, r, 1700 + rnd() * 900]);
    }
    for (const [x, z, r, H] of trees) {
      const K2 = at(x, z), v = hsh(x, z);
      K2.add('trunk', x, 0, z, r, H, r, ['#ffffff', '#efe2da', '#e2d0c4', '#f6ece2'][Math.floor(v * 4)], 0, v * TAU, 0);
      for (let k = 0; k < 3; k++) {
        const y = H * (0.68 + k * 0.12), cr = r * (3.6 - k * 0.8) + 30, a = v * 9 + k * 2.1;
        K2.add('canopy', x + Math.cos(a) * r * 0.6, y, z + Math.sin(a) * r * 0.6, cr, cr * 0.62, cr, ['#2c4a26', '#355a2c', '#26421f', '#3a5e30'][(k + Math.floor(v * 7)) % 4], 0, a, 0);
      }
    }

    // Ferns everywhere on the forest floor, thick along the edge of the field; small ones in among the fighting.
    const fern = [];
    const clump = (x, z, s, n) => { const a0 = rnd() * TAU; for (let k = 0; k < n; k++) fern.push([x, z, s * (0.75 + rnd() * 0.45), a0 + k / n * TAU + (rnd() - 0.5) * 0.5, 0.1 + rnd() * 0.35]); };
    const clearOf = (x, z, pad) => !trees.some(([tx, tz, r]) => (x - tx) ** 2 + (z - tz) ** 2 < (r * 1.6 + pad) ** 2);
    for (let i = 0; i < 420; i++) {
      // The border round the field.
      const side = Math.floor(rnd() * 4);
      const x = side < 2 ? (side ? 1 : -1) * (742 + rnd() * 90) : -830 + rnd() * 1660, z = side < 2 ? -110 + rnd() * 780 : side === 2 ? -72 - rnd() * 60 : 586 + rnd() * 80;
      if (side === 2 && Math.abs(x) < 110) continue;
      clump(x, z, side === 3 ? 13 + rnd() * 10 : 22 + rnd() * 20, 7);
    }
    for (let i = 0; i < 900; i++) {
      const x = (rnd() - 0.5) * 4400, z = -1500 + rnd() * 3100;
      if (Math.abs(x) < 840 && z > -130 && z < 700) continue;
      if (Math.abs(x) < 360 && z < -60 && z > -760 && rnd() < 0.8) continue;   // trampled round the bunker
      if (!clearOf(x, z, 10)) continue;
      const near = z > 600 && Math.abs(x) < 1200;
      if (near && Math.abs(x) < 520 && rnd() < 0.6) continue;
      clump(x, z, near ? 12 + rnd() * 12 : 26 + rnd() * 34, near ? 6 : 8);
    }
    for (const b of env.blocks) {
      if (b[5] === 'sw_trunk' || b[5] === 'sw_rock' || (b[5] === 'sw_log' && b[6])) {
        const cx = b[6] ? b[6][0] : (b[0] + b[1]) / 2, cz = b[6] ? b[6][1] : (b[2] + b[3]) / 2;
        for (let k = 0; k < (b[5] === 'sw_trunk' ? 5 : 2); k++) { const a = rnd() * TAU, d = (b[1] - b[0]) * 0.7 + 10 + rnd() * 30; clump(cx + Math.cos(a) * d, cz + Math.sin(a) * d, 11 + rnd() * 6, 6); }
      }
    }
    for (let i = 0; i < 26; i++) { const x = (rnd() - 0.5) * 1400, z = 20 + rnd() * 520; if (groundH(x, z) === 0 && Math.abs(z - 280) > 40) clump(x, z, 9 + rnd() * 5, 5); }
    const fm = new THREE.InstancedMesh(frondGeometry(), new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide }), fern.length);
    fern.forEach(([x, z, s, a, tilt], i) => {
      QT.setFromEuler(EU.set(0, a, tilt - 0.15));
      fm.setMatrixAt(i, M4.compose(V3.set(x, groundH(x, z) > 100 ? 0.5 : groundH(x, z) + 0.5, z), QT, S3.set(s, s * (0.8 + hsh(x, a) * 0.5), s)));
      fm.setColorAt(i, CL.set(FERNS[Math.floor(hsh(a, z) * FERNS.length)]));
    });
    fm.receiveShadow = true; fm.frustumCulled = false; g.add(fm);

    // Fallen redwoods and boulders out in the forest; the Empire's stumps round the bunker.
    for (const [x0, z0, x1, z1, d] of [[-1500, 760, -1060, 980, 70], [1180, 700, 1560, 520, 60], [880, -560, 1200, -820, 64], [-1650, -300, -1450, -620, 76], [1450, 180, 1700, -120, 58], [-560, 840, -260, 1010, 44], [420, 900, 760, 820, 40]]) {
      const kk = x0 > -800 && x0 < 800 && z0 > 600 ? K : at((x0 + x1) / 2, (z0 + z1) / 2);
      seg(kk, 'cyl', x0, d / 2, z0, x1, d / 2, z1, d / 2, '#64361f');
      seg(kk, 'cyl', x0, d * 0.62, z0, x1, d * 0.62, z1, d * 0.42, '#55692c');
      kk.add('cyl', x0, d / 2, z0, d / 2 * 0.92, 2, d / 2 * 0.92, '#b48c5c', 0, Math.atan2(z1 - z0, -(x1 - x0)), PI / 2);
    }
    for (let i = 0; i < 40; i++) {
      const x = (rnd() - 0.5) * 3000, z = -900 + rnd() * 2300, s = 10 + rnd() * 26;
      if (Math.abs(x) < 800 && z > -110 && z < 640) continue;
      (z > 600 && Math.abs(x) < 1500 ? K : at(x, z)).add('rock', x, s * 0.3, z, s * 1.3, s * 0.7, s, ['#6e6b62', '#5e6a3a', '#7a766a'][i % 3], rnd(), rnd() * 3, 0);
    }
    for (let i = 0; i < 34; i++) {
      const x = (rnd() - 0.5) * 980, z = -140 - rnd() * 1000, r = 22 + rnd() * 34, h = 14 + rnd() * 18;
      if (Math.abs(x) < 210 && z > -330) continue;                      // the bunker
      if (Math.hypot(x - DISH[0], z - DISH[1]) < 140) continue;
      if (chasePts.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < (r + 40) ** 2)) continue;
      const K2 = at(x, z);
      K2.add('cyl', x, h / 2, z, r, h, r, '#6e3a24'); K2.add('cyl', x, h + 0.3, z, r * 0.92, 0.8, r * 0.92, '#c49a66');
    }
    // Low huckleberry bushes on the near side, where tall trees would hide the battle.
    for (let i = 0; i < 30; i++) {
      const x = (rnd() - 0.5) * 2800, z = 680 + rnd() * 1000, s = 8 + rnd() * 7;
      if (Math.abs(x) < 640 && z > 760) continue;
      for (let k = 0; k < 4; k++) K.add('sphere', x + Math.cos(k * 1.9) * s * 0.8, s * 0.55, z + Math.sin(k * 1.9) * s * 0.8, s, s * 0.7, s, ['#2f5228', '#3a6030', '#35592c'][(i + k) % 3]);
    }

    imperialClearing(SK, SM, g, tick, api, at, rnd);
    ewokVillage(SK, SM, g, tick, at, rnd);
    inFieldTrunks(g, tick, env, bark);
    speederChase(g, tick, chase);
    endorLight(g, tick, api, rnd);
    deathStar(g, tick, api);
    forestFloor(g, api);

    for (let s = 0; s < 8; s++) SK[s].flush(g, SM[s]);
    sectorFader(tick, SM);
  };

  // The redwoods that stand in the field: solid at the foot; above the height of a unit each trunk turns see-through
  // whenever it stands between the camera and somebody fighting behind it.
  function inFieldTrunks(g, tick, env, bark) {
    const lowM = new THREE.MeshLambertMaterial({ color: '#ffffff', map: bark }), list = [];
    for (const b of env.blocks) {
      if (b[5] !== 'sw_trunk') continue;
      const cx = (b[0] + b[1]) / 2, cz = (b[2] + b[3]) / 2, r = (b[1] - b[0]) / 2 * 1.1, H = 2200, cut = 34;
      const prof = [[1.75 * r, 0], [1.42 * r, 0.25 * r], [1.18 * r, 0.6 * r], [1.06 * r, 1.2 * r], [r, 2.4 * r], [0.93 * r, 0.3 * H], [0.8 * r, 0.6 * H], [0.66 * r, 0.85 * H], [0.5 * r, H]];
      const rAt = y => { for (let i = 1; i < prof.length; i++) if (prof[i][1] >= y) { const [r0, y0] = prof[i - 1], [r1, y1] = prof[i]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0); } return 0; };
      const lo = prof.filter(p => p[1] < cut).concat([[rAt(cut), cut]]), hi = [[rAt(cut), cut]].concat(prof.filter(p => p[1] > cut));
      const lathe = pts => new THREE.LatheGeometry(pts.map(([pr, y]) => new THREE.Vector2(pr, y)), 14);
      const low = new THREE.Mesh(lathe(lo), lowM), upM = new THREE.MeshLambertMaterial({ color: '#ffffff', map: bark }), up = new THREE.Mesh(lathe(hi), upM);
      for (const m of [low, up]) { m.position.set(cx, 0, cz); m.rotation.y = hsh(cx, cz) * TAU; m.castShadow = true; m.receiveShadow = true; g.add(m); }
      list.push({ x: cx, z: cz, r, m: upM, f: 1 });
    }
    tick.push((clock, cam) => {
      if (!cam) return;
      const px = cam.position.x, py = cam.position.y, pz = cam.position.z, units = typeof W !== 'undefined' && W.units ? W.units : [];
      for (const t of list) {
        const dx = t.x - px, dz = t.z - pz, dT = Math.sqrt(dx * dx + dz * dz) || 1;
        let hide = py > 1500 || dT < t.r * 3;
        for (let i = 0; i < units.length && !hide; i++) {
          const u = units[i], p = u.body.pts[J.CHEST], ux = p.x - px, uz = p.z - pz, dU = Math.sqrt(ux * ux + uz * uz);
          if (dU < dT) continue;
          // Behind the trunk if the sideways offset at the unit's distance is less than the trunk's width there (plus the unit's).
          const side = Math.abs(ux * dz - uz * dx) / dT;
          if (side < t.r * dU / dT + 14 * u.S) hide = true;
        }
        const tgt = hide ? 0.3 : 1;
        if (t.f === tgt) continue;
        t.f += (tgt - t.f) * 0.18; if (Math.abs(tgt - t.f) < 0.01) t.f = tgt;
        t.m.opacity = t.f; t.m.transparent = t.f < 1; t.m.depthWrite = t.f > 0.95;
      }
    });
  }

  // The shield-generator bunker with its blast door, the dish behind it, floodlights, crates, a parked AT-ST and
  // speeder bikes, and a second AT-ST on patrol.
  function imperialClearing(SK, SM, g, tick, api, at, rnd) {
    const B = SK[4], bm = SM[4], z0 = BUNKER_Z;
    // Earth heaped over the bunker, and its concrete face.
    for (const [x, y, z, sx, sy, sz, c] of [[0, -30, -330, 420, 200, 200, '#4a5030'], [-250, -20, -260, 160, 120, 130, '#444b2c'], [250, -20, -270, 170, 126, 140, '#474d2d']]) B.add('sphere', x, y, z, sx, sy, sz, c);
    for (let k = 0; k < 9; k++) { const a = k / 9 * PI, x = Math.cos(a) * 300, z = -300 - Math.sin(a) * 150; B.add('rock', x, 20, z, 30 + hsh(k, 3) * 30, 26, 30, '#5a5a4a', 0, k, 0); }
    const CON = '#8a8e8b', CON2 = '#7c807d', DARK = '#4a4e4c';
    B.add('box', 0, 60, z0 - 32, 300, 120, 44, CON);
    B.add('box', 0, 131, z0 - 40, 336, 22, 66, CON2);
    B.add('box', 0, 146, z0 - 70, 300, 10, 120, '#6f7371');
    for (const sd of [-1, 1]) {
      B.add('box', sd * 168, 64, z0 - 52, 52, 128, 104, CON2, 0, sd * 0.42, 0);
      B.add('box', sd * 168, 132, z0 - 52, 58, 6, 110, DARK, 0, sd * 0.42, 0);
    }
    for (const y of [26, 52, 96]) for (const sd of [-1, 1]) B.add('box', sd * 104, y, z0 - 9.6, 90, 1.6, 1, DARK);
    B.add('box', 0, 108, z0 - 9.6, 300, 1.6, 1, DARK);
    B.add('box', 0, 50, z0 - 9, 132, 100, 3, '#5c605e');        // the door frame
    B.add('box', 0, 46, z0 - 8, 118, 90, 2, '#26282a');          // the dark opening behind the door
    B.add('box', 0, 2, z0 + 18, 250, 4, 56, '#7a7e7a');         // concrete apron
    B.add('box', 82, 46, z0 - 8.4, 16, 24, 3, '#3a3e40');       // the control panel Han hot-wired
    for (const [x, c] of [[-60, '#5a5e5c'], [0, '#5a5e5c'], [60, '#5a5e5c']]) B.add('box', x, 151, z0 - 70, 22, 8, 22, c);   // vents
    B.add('cyl', -110, 210, z0 - 90, 1.6, 130, 1.6, DARK);
    // The blast door: slides up now and then.
    const doorTex = api.canvas(128, 96, (x, w, h) => {
      x.fillStyle = '#9a9e9b'; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(40,44,46,0.55)'; for (let y = 10; y < h; y += 14) x.fillRect(0, y, w, 2);
      x.fillRect(w / 2 - 1, 0, 2, h);
      x.fillStyle = 'rgba(255,255,255,0.12)'; for (let y = 12; y < h; y += 14) x.fillRect(0, y, w, 1);
    });
    const doorM = new THREE.MeshLambertMaterial({ map: doorTex }), door = new THREE.Mesh(new THREE.BoxGeometry(112, 86, 3), doorM);
    door.position.set(0, 43, z0 - 6); door.castShadow = true; g.add(door); bm.push(doorM);
    // Status lights by the door and on the mast: blink.
    const blink = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 5);
    const blinkAt = [[78, 52, z0 - 6.6, 1.6], [86, 52, z0 - 6.6, 1.6], [78, 44, z0 - 6.6, 1.6], [86, 44, z0 - 6.6, 1.6], [-110, 276, z0 - 90, 3]];
    blinkAt.forEach(([x, y, z, s], i) => { blink.setMatrixAt(i, M4.compose(V3.set(x, y, z), QT.identity(), S3.set(s, s, s))); blink.setColorAt(i, CL.set('#202020')); });
    blink.frustumCulled = false; g.add(blink); bm.push(blink.material);
    tick.push(clock => {
      const t = clock % 26, open = t < 18 ? 0 : t < 20 ? (t - 18) / 2 : t < 23 ? 1 : 1 - (t - 23) / 3;
      door.position.y = 43 + smooth(clamp(open, 0, 1)) * 80;
      blinkAt.forEach((_, i) => blink.setColorAt(i, CL.set(i === 4 ? (Math.sin(clock * 3) > 0 ? '#ff3a2a' : '#401010') : ((Math.floor(clock * 2.3 + i * 1.7) % 3) ? ['#3aff6a', '#ff4a3a', '#ffd23a', '#3aff6a'][i] : '#202020'))));
      blink.instanceColor.needsUpdate = true;
    });
    // Floodlights facing the field, and stacks of Imperial crates.
    for (const sd of [-1, 1]) {
      const K2 = at(sd * 240, -92);
      K2.add('cyl', sd * 240, 60, -92, 2.4, 120, 2.4, DARK);
      K2.add('box', sd * 240, 120, -88, 26, 12, 10, '#3a3e40', -0.5, 0, 0);
      K2.add('glow', sd * 240, 118, -82, 22, 8, 1, '#fff6dc', -0.5, 0, 0);
    }
    for (const [x, z, n] of [[-280, -112, 3], [-312, -150, 2], [286, -118, 2], [250, -150, 3], [-250, -170, 1]]) {
      const K2 = at(x, z);
      for (let k = 0; k < n; k++) {
        K2.add('box', x + (k % 2) * 4, 10 + k * 20, z + (k % 2) * 3, 30, 20, 26, ['#4a4e52', '#5a5e60', '#3e4246'][k % 3], 0, k * 0.3, 0);
        K2.add('box', x + (k % 2) * 4, 10 + k * 20, z + (k % 2) * 3, 31, 3, 27, '#8a8e90', 0, k * 0.3, 0);
      }
    }
    // Two parked speeder bikes and their scout troopers by the bunker.
    for (const [x, z, a] of [[-196, -132, 0.25], [-232, -96, -0.15]]) speederStatic(at(x, z), x, z, a);
    for (const [x, z, a] of [[-150, -78, 2.4], [130, -86, 0.9], [-214, -72, 1.8]]) trooper(at(x, z), x, z, a);

    // The dish: a pylon with splayed legs, and the dish itself slowly turning on top.
    const [dx, dz] = DISH;
    B.add('cyl', dx, 10, dz, 100, 20, 100, '#6f7371');
    B.add('cyl', dx, 110, dz, 30, 200, 30, CON);
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + PI / 4; seg(B, 'box', dx + Math.cos(a) * 90, 18, dz + Math.sin(a) * 90, dx + Math.cos(a) * 22, 190, dz + Math.sin(a) * 22, 12, CON2); }
    B.add('box', dx, 205, dz, 70, 18, 70, DARK);
    const dishM = new THREE.MeshLambertMaterial({ color: '#868c8a', side: THREE.DoubleSide }), metal = new THREE.MeshLambertMaterial({ color: '#6c7270' });
    bm.push(dishM, metal);
    const yaw = new THREE.Group(), tilt = new THREE.Group(); yaw.position.set(dx, 214, dz); yaw.add(tilt); g.add(yaw);
    const R = 520, th = 0.52, rim = R * Math.sin(th), depth = R * (1 - Math.cos(th));
    const dish = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 8, 0, TAU, 0, th), dishM);
    dish.rotation.x = PI; dish.position.y = R; tilt.add(dish);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rim, 7, 6, 48), metal); ring.rotation.x = PI / 2; ring.position.y = depth; tilt.add(ring);
    const horn = new THREE.Mesh(new THREE.CylinderGeometry(6, 14, 250, 10), metal); horn.position.y = 125; tilt.add(horn);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(12, 10, 8), new THREE.MeshBasicMaterial({ color: '#cfe8ff' })); tip.position.y = 256; tilt.add(tip); bm.push(tip.material);
    for (let k = 0; k < 4; k++) {
      const a = k / 4 * TAU, ax = Math.cos(a) * rim * 0.92, az = Math.sin(a) * rim * 0.92, [ra, ry, L] = aim(-ax, 240 - depth, -az);
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, L, 6), metal);
      strut.position.set(ax / 2, (depth + 240) / 2, az / 2); strut.rotation.set(0, ry, ra); tilt.add(strut);
    }
    const yoke = new THREE.Mesh(new THREE.BoxGeometry(60, 30, 40), metal); yoke.position.y = -6; yaw.add(yoke);
    yaw.traverse(o => { if (o.isMesh) o.castShadow = true; });
    tilt.rotation.x = 0.72;
    tick.push(clock => { yaw.rotation.y = Math.sin(clock * 0.07) * 0.55; });

    // The parked AT-ST: only its head moves, scanning the trees.
    const parked = atst(SM[sectorOf(360, -210)]);
    parked.root.position.set(360, -7, -210); parked.root.rotation.y = -0.6; g.add(parked.root);
    tick.push(clock => { parked.head.rotation.y = Math.sin(clock * 0.31) * 0.55 + Math.sin(clock * 0.13) * 0.25; parked.head.rotation.x = Math.sin(clock * 0.2) * 0.06; });
    // The patrol: walks up toward the field and back.
    const walker = atst(SM[sectorOf(WALKER_X, -700)]);
    g.add(walker.root);
    const span = WALKER_Z[0] - WALKER_Z[1], speed = 46, walkT = span / speed, turnT = 4, cyc = (walkT + turnT) * 2;
    tick.push(clock => {
      const t = clock % cyc;
      let z, face, moving = true;
      if (t < walkT) { z = WALKER_Z[1] + t * speed; face = 0; }
      else if (t < walkT + turnT) { z = WALKER_Z[0]; face = PI * smooth((t - walkT) / turnT); moving = false; }
      else if (t < walkT * 2 + turnT) { z = WALKER_Z[0] - (t - walkT - turnT) * speed; face = PI; }
      else { z = WALKER_Z[1]; face = PI + PI * smooth((t - walkT * 2 - turnT) / turnT); moving = false; }
      const ph = clock * (moving ? 2.4 : 1.2);
      walker.root.position.set(WALKER_X, -7 + Math.abs(Math.sin(ph)) * 4, z);
      walker.root.rotation.y = face;
      walker.legs.forEach((lg, i) => {
        const s = Math.sin(ph + i * PI) * (moving ? 0.32 : 0.12), lift = Math.max(0, Math.cos(ph + i * PI)) * (moving ? 0.35 : 0.1);
        lg.hip.rotation.x = s; lg.knee.rotation.x = lift; lg.ankle.rotation.x = -s - lift;
      });
      walker.head.rotation.y = Math.sin(clock * 0.4) * 0.3;
    });
  }

  // An AT-ST walker (facing +z), as separate meshes so the head and legs can move. Its materials go into `mats` so
  // it fades with its sector.
  function atst(mats) {
    const hull = new THREE.MeshLambertMaterial({ color: '#8e9296' }), dark = new THREE.MeshLambertMaterial({ color: '#4c5054' }), glass = new THREE.MeshBasicMaterial({ color: '#15181b' });
    mats.push(hull, dark, glass);
    const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 10);
    const P = (parent, m, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, geo = box) => {
      const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz); o.castShadow = true; parent.add(o); return o;
    };
    const root = new THREE.Group(), head = new THREE.Group();
    head.position.set(0, 202, 0); root.add(head);
    P(head, hull, 0, 0, 0, 60, 42, 66);
    P(head, hull, 0, -7, 37, 54, 28, 24, 0.42);
    P(head, glass, 0, 8, 33.4, 42, 5, 1.2);
    for (const sd of [-1, 1]) P(head, glass, sd * 30.4, 6, 14, 1.2, 4, 18);
    P(head, hull, 0, 22, -4, 12, 6, 12, 0, 0, 0, cyl);
    P(head, dark, 0, -1, -36, 48, 30, 10);
    for (const sd of [-1, 1]) {
      P(head, dark, sd * 37, -4, 6, 12, 14, 18);
      P(head, dark, sd * 37, -4, 26, 2.6, 30, 2.6, PI / 2, 0, 0, cyl);
    }
    P(head, dark, 0, -24, 26, 3, 30, 3, PI / 2, 0, 0, cyl);
    P(head, dark, 0, -24, 10, 16, 8, 14);
    P(root, dark, 0, 176, 0, 44, 18, 30);
    const legs = [];
    for (const sd of [-1, 1]) {
      const hip = new THREE.Group(); hip.position.set(sd * 30, 172, 0); root.add(hip);
      P(hip, dark, 0, 0, 0, 10, 14, 10, 0, 0, PI / 2, cyl);
      P(hip, hull, 0, -32, 15, 9, 71, 13, -Math.atan2(30, 64));
      const knee = new THREE.Group(); knee.position.set(0, -64, 30); hip.add(knee);
      P(knee, dark, 0, 0, 0, 8, 13, 8, 0, 0, PI / 2, cyl);
      P(knee, hull, 0, -43, -19, 8, 94, 11, Math.atan2(38, 86));
      const ankle = new THREE.Group(); ankle.position.set(0, -86, -38); knee.add(ankle);
      P(ankle, dark, 0, 0, 0, 6, 10, 6, 0, 0, PI / 2, cyl);
      P(ankle, dark, 0, -9, 4, 30, 7, 40);
      for (const tx of [-10, 0, 10]) P(ankle, dark, tx, -10, 27, 5, 5, 12);
      legs.push({ hip, knee, ankle });
    }
    root.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
    return { root, head, legs };
  }
  // A speeder bike parked (hovering low), built into a kit; and a scout trooper standing by.
  function speederStatic(K, x, z, a) {
    const fx = Math.sin(a), fz = Math.cos(a), P = (f, y, s, col, sx, sy, sz) => K.add('box', x + fx * f + fz * s, y, z + fz * f - fx * s, sx, sy, sz, col, 0, a, 0);
    P(0, 16, 0, '#7e817a', 8, 7, 46); P(-18, 17, 0, '#4a4c48', 11, 10, 18); P(-4, 22, 0, '#5c5e5a', 6, 4, 14);
    for (const sd of [-1, 1]) { P(40, 15, sd * 3, '#5c5e5a', 1.4, 1.4, 34); P(58, 15, sd * 5, '#4a4c48', 1, 9, 9); }
    K.add('glowBall', x - fx * 28, 17, z - fz * 28, 2.6, 2.6, 2.6, '#ffb070');
  }
  function trooper(K, x, z, a) {
    const fx = Math.cos(a), fz = Math.sin(a), P = (f, y, s, col, d, h, w) => K.add('box', x + fx * f - fz * s, y, z + fz * f + fx * s, d, h, w, col, 0, -a, 0);
    for (const sd of [-1, 1]) P(0, 12, sd * 3.6, '#e6e8e8', 6, 24, 5);
    P(0, 32, 0, '#2a2c2e', 8, 18, 13); P(1.5, 33, 0, '#eceeee', 7, 13, 11);
    for (const sd of [-1, 1]) P(3, 30, sd * 8, '#e6e8e8', 5, 16, 4);
    K.add('sphere', x, 46, z, 6, 6.5, 6, '#eceeee');
    P(5, 45, 0, '#16181a', 2, 3, 8);
    P(8, 31, 0, '#1e2022', 14, 3, 3);
  }

  // The Ewok village: platforms round the trees, huts with glowing windows, rope bridges, Ewoks, torches, and the
  // swinging-log trap over the path with the AT-ST it caught.
  function ewokVillage(SK, SM, g, tick, at, rnd) {
    const plat = PLATFORMS.map(([t, y, R]) => ({ x: VILLAGE[t][0], z: VILLAGE[t][1], r: VILLAGE[t][2], y, R }));
    const flames = [];
    const hoods = ['#a0603a', '#8a5a3a', '#6a4a7a', '#7a6a4a', '#9a4a3a', '#5a6a8a'];
    plat.forEach((p, i) => {
      const K = at(p.x, p.z), { x, z, r, y, R } = p;
      K.add('cyl', x, y - 3, z, R, 6, R, '#7a5a38');
      K.add('cyl', x, y - 7.5, z, R * 0.97, 3, R * 0.97, '#4e3520');
      for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + i; seg(K, 'box', x + Math.cos(a) * r * 0.9, y - 80, z + Math.sin(a) * r * 0.9, x + Math.cos(a) * (R - 6), y - 9, z + Math.sin(a) * (R - 6), 4, '#5a3e26'); }
      const n = Math.round(R / 9);
      for (let k = 0; k < n; k++) {
        const a = k / n * TAU, b = (k + 1) / n * TAU, rr = R - 2;
        K.add('cyl', x + Math.cos(a) * rr, y + 8, z + Math.sin(a) * rr, 1.3, 16, 1.3, POST);
        seg(K, 'cyl', x + Math.cos(a) * rr, y + 14, z + Math.sin(a) * rr, x + Math.cos(b) * rr, y + 14, z + Math.sin(b) * rr, 0.8, ROPE);
      }
      // Huts on the deck, facing outward; glowing windows.
      const huts = R > 115 ? 2 : 1;
      for (let k = 0; k < huts; k++) {
        const a = hsh(i, k) * TAU + k * PI, hr = 24 + hsh(k, i) * 8, d = r + (R - r) * 0.5;
        hut(K, x + Math.cos(a) * d, y, z + Math.sin(a) * d, hr, a);
      }
      // Ewoks, and a torch.
      for (let k = 0; k < 3; k++) {
        const a = hsh(i * 3 + k, 7) * TAU, d = R - 14;
        ewok(K, x + Math.cos(a) * d, y, z + Math.sin(a) * d, a + PI * (k % 2), hoods[(i + k) % hoods.length]);
      }
      const ta = hsh(i, 11) * TAU, tx = x + Math.cos(ta) * (R - 5), tz = z + Math.sin(ta) * (R - 5);
      K.add('cyl', tx, y + 12, tz, 1.3, 24, 1.3, '#3a2a1a'); flames.push([tx, y + 27, tz]);
      // A rope ladder hanging down to the forest floor from the lowest decks.
      if (y < 210) for (const sd of [-1, 1]) { const a = ta + 0.5; seg(K, 'cyl', x + Math.cos(a) * R + sd * 4, y - 4, z + Math.sin(a) * R, x + Math.cos(a) * R + sd * 4, 0, z + Math.sin(a) * R, 0.7, ROPE); }
    });
    for (const [a, b] of BRIDGES) bridge(at((plat[a].x + plat[b].x) / 2, (plat[a].z + plat[b].z) / 2), plat[a], plat[b]);
    // Huts and a fire pit down on the forest floor between the trees.
    const fireAt = [-900, -440];
    const KF = at(fireAt[0], fireAt[1]);
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; KF.add('rock', fireAt[0] + Math.cos(a) * 16, 3, fireAt[1] + Math.sin(a) * 16, 5, 4, 5, '#6a665e', 0, a, 0); }
    flames.push([fireAt[0], 4, fireAt[1], 2.2]);
    for (const [x, z, a] of [[-1180, -620, 0.6], [-720, -900, 1.4], [-1320, 160, -0.4]]) hut(at(x, z), x, 0, z, 30, a);
    // The log trap: two logs hung on ropes from a beam between two trees, swinging; the walker they flattened lies below.
    const trapM = new THREE.MeshLambertMaterial({ color: '#6a3a24' }), ropeM = new THREE.MeshLambertMaterial({ color: ROPE });
    const TX = -470, TZ = -310, ts = sectorOf(TX, TZ); SM[ts].push(trapM, ropeM);
    const trap = at(TX, TZ);
    for (const sd of [-1, 1]) trap.add('cyl', TX + sd * 120, 150, TZ, 9, 300, 9, '#5a3220');
    trap.add('cyl', TX, 296, TZ, 7, 260, 7, '#5a3220', 0, 0, PI / 2);
    const logs = [];
    for (const sd of [-1, 1]) {
      const piv = new THREE.Group(); piv.position.set(TX + sd * 55, 292, TZ); g.add(piv);
      const log = new THREE.Mesh(new THREE.CylinderGeometry(18, 18, 120, 12), trapM); log.rotation.z = PI / 2; log.position.y = -200; log.castShadow = true; piv.add(log);
      for (const o of [-46, 46]) { const rope = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 200, 4), ropeM); rope.position.set(o, -100, 0); piv.add(rope); }
      logs.push([piv, sd]);
    }
    tick.push(clock => { for (const [piv, sd] of logs) piv.rotation.x = Math.sin(clock * 1.1 + (sd > 0 ? 0 : PI)) * 0.42; });
    // The wrecked AT-ST, on its side among the ferns.
    const W2 = at(-560, -520);
    W2.add('box', -560, 32, -520, 62, 44, 70, '#7c8084', 0.2, 0.7, PI / 2.3);
    W2.add('box', -520, 30, -470, 50, 26, 22, '#7c8084', 0.4, 0.9, 1.2);
    for (const [x0, z0, x1, z1] of [[-590, -560, -690, -610], [-600, -500, -700, -470]]) seg(W2, 'box', x0, 14, z0, x1, 6, z1, 9, '#6e7276');
    W2.add('box', -700, 6, -612, 30, 8, 40, '#4c5054', 0, 0.8, 0.4);
    // Flickering torches and the fire.
    const fl = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }), flames.length * 3);
    for (let i = 0; i < flames.length * 3; i++) fl.setColorAt(i, CL.set(['#ffb347', '#ff7a2a', '#ffd166'][i % 3]));
    fl.frustumCulled = false; g.add(fl);
    tick.push(clock => {
      flames.forEach(([x, y, z, s = 1], i) => {
        for (let k = 0; k < 3; k++) {
          const ph = (clock * 1.7 + k / 3 + i * 0.37) % 1, sc = (4.4 - ph * 3) * s * (0.85 + 0.3 * Math.sin(clock * 13 + k + i));
          fl.setMatrixAt(i * 3 + k, M4.compose(V3.set(x + Math.sin(k * 2.1 + i) * 1.4 * s, y + ph * 7 * s, z + Math.cos(k * 1.7) * 1.4 * s), QT.identity(), S3.set(sc, sc * 1.5, sc)));
        }
      });
      fl.instanceMatrix.needsUpdate = true;
    });
  }
  function hut(K, x, y, z, r, face) {
    K.add('cyl', x, y + r * 0.62, z, r, r * 1.24, r, '#8a6a42');
    K.add('cyl', x, y + r * 1.22, z, r * 1.04, 3, r * 1.04, '#5e4128');
    K.add('cone', x, y + r * 1.2, z, r * 1.38, r * 1.25, r * 1.38, '#857246');
    K.add('cone', x, y + r * 2.3, z, r * 0.22, r * 0.45, r * 0.22, '#5e4128');
    const dx = Math.cos(face), dz = Math.sin(face);
    K.add('box', x + dx * r, y + r * 0.45, z + dz * r, 2.4, r * 0.9, r * 0.52, '#2a1a10', 0, -face, 0);
    for (const off of [-1.15, 1.15]) {
      const a = face + off;
      K.add('glow', x + Math.cos(a) * (r + 0.4), y + r * 0.72, z + Math.sin(a) * (r + 0.4), 1.4, r * 0.34, r * 0.38, '#ffc46a', 0, -a, 0);
    }
  }
  function ewok(K, x, y, z, face, hood) {
    const bx = x - Math.cos(face) * 1.4, bz = z - Math.sin(face) * 1.4;
    K.add('cone', x, y, z, 5.6, 16, 5.6, '#6b4a30');
    K.add('sphere', x, y + 17, z, 5, 5, 5, '#7a5636');
    K.add('sphere', bx, y + 18.4, bz, 5.5, 4.8, 5.5, hood);
    K.add('cyl', x + Math.cos(face + 0.8) * 6, y + 13, z + Math.sin(face + 0.8) * 6, 0.6, 28, 0.6, '#8a6a42');
  }
  // A rope bridge between two platforms: planks sagging in a curve, hand ropes either side.
  function bridge(K, p, q) {
    const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d;
    const ax = p.x + ux * (p.R - 4), az = p.z + uz * (p.R - 4), bx = q.x - ux * (q.R - 4), bz = q.z - uz * (q.R - 4);
    const span = Math.hypot(bx - ax, bz - az), n = Math.max(4, Math.round(span / 7)), sag = span * 0.12;
    const pt = t => [ax + (bx - ax) * t, p.y + (q.y - p.y) * t - sag * 4 * t * (1 - t), az + (bz - az) * t];
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n, [x, y, z] = pt(t), [x2, y2, z2] = pt(Math.min(1, t + 0.01)), [rx, ry, rz] = flat(x2 - x, y2 - y, z2 - z);
      K.add('box', x, y - 2, z, 5, 1.6, 22, WOOD[i % WOOD.length], rx, ry, rz);
      for (const sd of [-1, 1]) {
        const ox = -uz * 11 * sd, oz = ux * 11 * sd;
        if (prev) seg(K, 'cyl', prev[0] + ox, prev[1] + 12, prev[2] + oz, x + ox, y + 12, z + oz, 0.7, ROPE);
        if (i % 3 === 0) seg(K, 'cyl', x + ox, y - 1, z + oz, x + ox, y + 12, z + oz, 0.5, ROPE);
      }
      prev = [x, y, z];
    }
  }

  // Two scout troopers on speeder bikes tearing through the forest behind the field, one after the other, now one way,
  // now the other.
  function speederChase(g, tick, curve) {
    const bikes = [0, 1].map(i => speederMesh(g, i));
    const trail = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }), 24);
    for (let i = 0; i < 24; i++) { trail.setColorAt(i, CL.set(i % 12 < 4 ? '#ffd6a0' : '#ff9a50')); trail.setMatrixAt(i, M4.makeScale(0, 0, 0)); }
    trail.frustumCulled = false; g.add(trail);
    const run = 8, period = 22, P = new THREE.Vector3(), T = new THREE.Vector3(), T2 = new THREE.Vector3();
    tick.push(clock => {
      const t = clock % period, back = t >= period / 2, k = (back ? t - period / 2 : t) / run;
      bikes.forEach((b, i) => {
        const u = k - i * 0.035;
        if (u <= 0 || u >= 1) { b.visible = false; for (let j = 0; j < 12; j++) trail.setMatrixAt(i * 12 + j, M4.makeScale(0, 0, 0)); return; }
        const uu = back ? 1 - u : u;
        b.visible = true;
        curve.getPointAt(uu, P); curve.getTangentAt(uu, T); curve.getTangentAt(Math.min(1, Math.max(0, uu + (back ? -0.01 : 0.01))), T2);
        if (back) { T.negate(); T2.negate(); }
        const yaw = Math.atan2(T.x, T.z), turn = Math.atan2(T.x * T2.z - T.z * T2.x, T.x * T2.x + T.z * T2.z);
        b.position.set(P.x + (i ? 14 : 0), 22 + Math.sin(clock * 9 + i) * 1.5, P.z);
        b.rotation.set(0, yaw, clamp(-turn * 14, -0.7, 0.7));
        for (let j = 0; j < 12; j++) {
          const uj = uu - (back ? -1 : 1) * (j + 1) * 0.0022, s = (1 - j / 12) * 3.6;
          if (uj <= 0 || uj >= 1) { trail.setMatrixAt(i * 12 + j, M4.makeScale(0, 0, 0)); continue; }
          curve.getPointAt(uj, T2);
          trail.setMatrixAt(i * 12 + j, M4.compose(V3.set(T2.x + (i ? 14 : 0), 23, T2.z), QT.identity(), S3.set(s, s, s)));
        }
      });
      trail.instanceMatrix.needsUpdate = true;
    });
  }
  function speederMesh(g, i) {
    const grp = new THREE.Group(), box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 8);
    const body = new THREE.MeshLambertMaterial({ color: '#7e817a' }), dark = new THREE.MeshLambertMaterial({ color: '#45474a' }), white = new THREE.MeshLambertMaterial({ color: '#eceeee' }), black = new THREE.MeshLambertMaterial({ color: '#202224' });
    const P = (m, x, y, z, sx, sy, sz, rx = 0, geo = box) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.x = rx; o.castShadow = true; grp.add(o); return o; };
    P(body, 0, 0, 0, 8, 7, 46); P(dark, 0, 1, -18, 11, 10, 18); P(dark, 0, 1, -28, 5, 5, 6, PI / 2, cyl);
    for (const sd of [-1, 1]) { P(dark, sd * 3, -1, 40, 1.4, 34, 1.4, PI / 2, cyl); P(dark, sd * 5, -1, 58, 1, 9, 9); }
    // The scout trooper, leaning over the handlebars.
    P(black, 0, 9, -6, 10, 6, 16); P(white, 0, 15, -2, 11, 12, 8, 0.5); P(white, 0, 23, 3, 9, 9, 9, 0, new THREE.SphereGeometry(0.62, 10, 8));
    P(black, 0, 22, 7.5, 7, 3, 2);
    for (const sd of [-1, 1]) { P(white, sd * 6, 12, 6, 3, 3, 14, 0.4); P(white, sd * 6, 3, -6, 4, 10, 4, 0.8); }
    const glow = new THREE.Mesh(new THREE.SphereGeometry(3.4, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffb070' })); glow.position.set(0, 1, -32); grp.add(glow);
    grp.visible = false; grp.traverse(o => { o.frustumCulled = false; });
    g.add(grp);
    void i;
    return grp;
  }

  // Shafts of sunlight slanting down through the canopy, patches of sun on the floor that come and go as the branches
  // sway, and pollen drifting in the light.
  function endorLight(g, tick, api, rnd) {
    const spots = [[-560, 30, 46], [130, 300, 40], [470, 80, 34], [-60, 120, 30], [-90, -230, 56], [-940, 220, 60], [930, 380, 54], [320, -380, 50], [-430, -560, 64], [1080, -260, 60], [-1250, 620, 70], [-700, 640, 40], [760, -120, 46], [-260, -700, 60]];
    // Each shaft is three soft-edged planes crossed round its axis, so it reads from any side.
    const shaftTex = api.canvas(64, 128, (x, w, h) => {
      const img = x.createImageData(w, h);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const v = 1 - j / h, u = (i + 0.5) / w - 0.5, vert = v < 0.06 ? v / 0.06 * 0.6 : v < 0.2 ? 0.6 + (v - 0.06) / 0.14 * 0.4 : Math.max(0, 1 - (v - 0.2) / 0.8);
        img.data.set([255, 255, 255, Math.round(255 * vert * Math.exp(-u * u * 18))], (j * w + i) * 4);
      }
      x.putImageData(img, 0, 0);
    });
    const shafts = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shaftTex, color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), spots.length * 3);
    const len = 1900, qs = new THREE.Quaternion().setFromUnitVectors(YUP, SUN), qk = new THREE.Quaternion();
    spots.forEach(([x, z, r], i) => {
      for (let k = 0; k < 3; k++) {
        QT.copy(qs).multiply(qk.setFromAxisAngle(YUP, k * PI / 3));
        shafts.setMatrixAt(i * 3 + k, M4.compose(V3.set(x + SUN.x * len / 2, SUN.y * len / 2, z + SUN.z * len / 2), QT, S3.set(r * 2.4, len, 1)));
        shafts.setColorAt(i * 3 + k, CL.setRGB(0.07, 0.065, 0.05));
      }
    });
    shafts.frustumCulled = false; shafts.renderOrder = 5; g.add(shafts);
    // Sun patches on the ground.
    const patchTex = api.canvas(128, 128, (x, w, h) => {
      const r = rng(5);
      for (let k = 0; k < 9; k++) {
        const cx = w / 2 + (r() - 0.5) * w * 0.5, cy = h / 2 + (r() - 0.5) * h * 0.5, rr = w * (0.12 + r() * 0.2);
        const gr = x.createRadialGradient(cx, cy, 0, cx, cy, rr); gr.addColorStop(0, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = gr; x.fillRect(0, 0, w, h);
      }
    });
    const patchList = spots.map(([x, z, r]) => [x, z, r * 2.6]);
    for (let i = 0; i < 22; i++) patchList.push([(rnd() - 0.5) * 1500, rnd() * 620 - 30, 40 + rnd() * 50]);
    const pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-PI / 2);
    const patches = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ map: patchTex, color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), patchList.length);
    patchList.forEach((_, i) => { patches.setColorAt(i, CL.setRGB(0.2, 0.18, 0.12)); patches.setMatrixAt(i, M4.makeScale(0, 0, 0)); });
    patches.frustumCulled = false; patches.renderOrder = 4; g.add(patches);
    // Pollen.
    const n = 900, base = new Float32Array(n * 3), pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { base[i * 3] = (rnd() - 0.5) * 2800; base[i * 3 + 1] = rnd() * 520; base[i * 3 + 2] = -700 + rnd() * 1500; }
    const pgeo = new THREE.BufferGeometry(); pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pollen = new THREE.Points(pgeo, new THREE.PointsMaterial({ map: softDot(api, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)'), color: '#fff2c4', size: 7, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
    pollen.frustumCulled = false; pollen.renderOrder = 6; g.add(pollen);
    tick.push(clock => {
      spots.forEach((_, i) => { const b = 0.075 + 0.035 * Math.sin(clock * 0.37 + i * 1.9) + 0.015 * Math.sin(clock * 1.3 + i); CL.setRGB(b, b * 0.95, b * 0.7); for (let k = 0; k < 3; k++) shafts.setColorAt(i * 3 + k, CL); });
      shafts.instanceColor.needsUpdate = true;
      patchList.forEach(([x, z, r], i) => {
        const s = r * (0.85 + 0.15 * Math.sin(clock * 0.5 + i * 2.3)), b = 0.2 + 0.08 * Math.sin(clock * 0.43 + i * 1.3);
        patches.setMatrixAt(i, M4.compose(V3.set(x + Math.sin(clock * 0.3 + i) * 6, 0.9, z + Math.cos(clock * 0.27 + i) * 6), QT.identity(), S3.set(s * 1.3, 1, s)));
        patches.setColorAt(i, CL.setRGB(b, b * 0.92, b * 0.62));
      });
      patches.instanceMatrix.needsUpdate = true; patches.instanceColor.needsUpdate = true;
      for (let i = 0; i < n; i++) {
        const y = base[i * 3 + 1] + clock * (3 + (i % 5));
        pos[i * 3] = base[i * 3] + Math.sin(clock * 0.21 + i) * 30 + clock * 4;
        pos[i * 3 + 1] = y % 520;
        pos[i * 3 + 2] = base[i * 3 + 2] + Math.cos(clock * 0.17 + i * 1.3) * 30;
        if (pos[i * 3] > 1400) pos[i * 3] -= 2800;
      }
      pgeo.attributes.position.needsUpdate = true;
    });
  }

  // The second Death Star, half built, hanging in the sky beyond the dish.
  function deathStar(g, tick, api) {
    const [x, y, z, R] = DEATH_STAR;
    const tex = api.canvas(1024, 512, (c, w, h) => {
      const r = rng(77);
      c.fillStyle = '#b4bcc4'; c.fillRect(0, 0, w, h);
      for (let j = 0; j < h; j += 12) for (let i = 0; i < w; i += 8 + Math.floor(r() * 26)) { c.fillStyle = `rgba(${r() < 0.5 ? '90,98,108' : '230,236,242'},${0.08 + r() * 0.2})`; c.fillRect(i, j, 6 + r() * 30, 11); }
      c.fillStyle = 'rgba(80,88,98,0.35)'; for (let j = 0; j < h; j += 24) c.fillRect(0, j, w, 1);
      c.fillStyle = '#6a727c'; c.fillRect(0, h / 2 - 3, w, 6);
      // The superlaser dish in the northern hemisphere, facing the field.
      const dx = w * 0.22, dy = h * 0.32, rr = 54;
      const gr = c.createRadialGradient(dx, dy, 0, dx, dy, rr); gr.addColorStop(0, '#d4dae0'); gr.addColorStop(0.15, '#7a828c'); gr.addColorStop(0.85, '#98a0a8'); gr.addColorStop(1, '#6a727c');
      c.fillStyle = gr; c.beginPath(); c.ellipse(dx, dy, rr * 1.18, rr, 0, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(70,78,88,0.5)'; c.lineWidth = 1.5;
      for (const k of [0.4, 0.65, 0.88]) { c.beginPath(); c.ellipse(dx, dy, rr * 1.18 * k, rr * k, 0, 0, TAU); c.stroke(); }
      // The unfinished side: cut away, leaving the bare framework.
      c.globalCompositeOperation = 'destination-out';
      c.beginPath(); c.moveTo(w * 0.36, h);
      for (let j = h; j > h * 0.2; j -= 18) c.lineTo(w * (0.36 + (r() - 0.5) * 0.04 + (h - j) / h * 0.04), j);
      for (let i = w * 0.4; i < w * 0.7; i += 16) c.lineTo(i, h * (0.18 + r() * 0.06));
      for (let j = h * 0.2; j < h; j += 18) c.lineTo(w * (0.7 + (r() - 0.5) * 0.04), j);
      c.closePath(); c.fill();
      c.globalCompositeOperation = 'source-over';
      c.strokeStyle = '#9aa2aa'; c.lineWidth = 2;
      for (let j = h * 0.18; j < h; j += 14) { c.beginPath(); c.moveTo(w * 0.34, j); c.lineTo(w * 0.72, j); c.stroke(); }
      for (let i = w * 0.34; i < w * 0.72; i += 14) { c.beginPath(); c.moveTo(i, h * 0.16); c.lineTo(i, h); c.stroke(); }
      for (let k = 0; k < 40; k++) { c.fillStyle = '#a8b0b8'; c.fillRect(w * (0.36 + r() * 0.34), h * (0.2 + r() * 0.8), 10 + r() * 20, 6 + r() * 10); }
    });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 32), new THREE.MeshLambertMaterial({ map: tex, emissive: '#7a8088', emissiveMap: tex, alphaTest: 0.5, side: THREE.DoubleSide, fog: false }));
    const core = new THREE.Mesh(new THREE.SphereGeometry(R * 0.6, 32, 20), new THREE.MeshLambertMaterial({ color: '#59616b', emissive: '#3a4048', fog: false }));
    const ds = new THREE.Group(); ds.add(core, shell); ds.position.set(x, y, z);
    ds.traverse(o => { o.frustumCulled = false; });
    g.add(ds);
    tick.push(clock => { ds.rotation.y = -0.15 + Math.sin(clock * 0.01) * 0.05; });
  }

  // The forest floor round the field, and the Imperial road from the bunker back through the clearing.
  function forestFloor(g, api) {
    const tile = api.canvas(256, 256, (x, w, h) => {
      const r = rng(31);
      x.fillStyle = '#3a3021'; x.fillRect(0, 0, w, h);
      const blot = (cx, cy, rx, ry, col) => { x.fillStyle = col; for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { x.beginPath(); x.ellipse(cx + ox, cy + oy, rx, ry, 0, 0, TAU); x.fill(); } };
      for (let i = 0; i < 180; i++) blot(r() * w, r() * h, 4 + r() * 16, 3 + r() * 11, ['rgba(24,18,10,0.35)', 'rgba(96,60,34,0.3)', 'rgba(70,84,36,0.32)', 'rgba(58,46,28,0.4)'][i % 4]);
      for (let i = 0; i < 900; i++) { const px = r() * w, py = r() * h, a = r() * TAU, l = 2 + r() * 4; x.strokeStyle = r() < 0.5 ? 'rgba(130,76,42,0.5)' : 'rgba(34,26,16,0.5)'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
    });
    tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(26, 26);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(8400, 8400), new THREE.MeshLambertMaterial({ map: tile }));
    floor.rotation.x = -PI / 2; floor.position.set(0, 0.15, CZ); floor.receiveShadow = true; g.add(floor);
    const roadTex = api.canvas(64, 512, (x, w, h) => {
      const r = rng(9);
      const gr = x.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(110,92,62,0)'); gr.addColorStop(0.25, 'rgba(110,92,62,0.75)'); gr.addColorStop(0.75, 'rgba(110,92,62,0.75)'); gr.addColorStop(1, 'rgba(110,92,62,0)');
      x.fillStyle = gr; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '60,48,30' : '150,130,96'},${0.2 + r() * 0.3})`; x.fillRect(w * (0.2 + r() * 0.6), r() * h, 2, 2); }
      x.fillStyle = 'rgba(70,56,36,0.35)'; for (const c of [0.36, 0.64]) x.fillRect(w * c - 2, 0, 4, h);
    });
    roadTex.wrapT = THREE.RepeatWrapping; roadTex.repeat.set(1, 6);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(130, 2800), new THREE.MeshLambertMaterial({ map: roadTex, transparent: true, depthWrite: false }));
    road.rotation.x = -PI / 2; road.position.set(60, 0.3, -1480); road.rotation.z = -0.05; road.receiveShadow = true; g.add(road);
  }

  // ---------- the field ----------
  GROUND_PAINT.sw_endorfloor = (x, w, h, r) => {
    const PW = FIELD_X * 2 + 180, PH = FIELD_Z + 180, kx = w / PW, kz = h / PH, X = v => (v + PW / 2) * kx, Y = v => (v + 90) * kz;
    x.fillStyle = '#3d3222'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) {
      x.fillStyle = ['rgba(26,20,12,0.3)', 'rgba(96,60,34,0.28)', 'rgba(72,74,38,0.3)', 'rgba(60,48,30,0.35)'][i % 4];
      x.beginPath(); x.ellipse(r() * w, r() * h, 1 + r() * 6, 1 + r() * 4, r() * 3, 0, TAU); x.fill();
    }
    // Moss, thickest round the edges.
    for (let i = 0; i < 70; i++) {
      const edge = r() < 0.6, cx = edge ? (r() < 0.5 ? r() * w * 0.16 : w * (0.84 + r() * 0.16)) : r() * w, cy = r() * h, rr = 6 + r() * 18;
      const gr = x.createRadialGradient(cx, cy, 0, cx, cy, rr); gr.addColorStop(0, 'rgba(84,110,40,0.45)'); gr.addColorStop(1, 'rgba(84,110,40,0)');
      x.fillStyle = gr; x.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
    }
    // Dark earth and roots round the trunks, under the decks and along the logs.
    const blocks = (MAPS.swendor && MAPS.swendor.env.blocks) || [];
    for (const b of blocks) {
      const cx = X((b[0] + b[1]) / 2), cy = Y((b[2] + b[3]) / 2), rr = Math.max((b[1] - b[0]) * kx, (b[3] - b[2]) * kz) * (b[5] === 'sw_trunk' ? 1.6 : 0.8);
      if (b[5] === 'sw_lookout' || b[5] === 'sw_step') continue;
      const gr = x.createRadialGradient(cx, cy, 0, cx, cy, rr); gr.addColorStop(0, 'rgba(22,16,10,0.55)'); gr.addColorStop(1, 'rgba(22,16,10,0)');
      x.fillStyle = gr; x.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
    }
    // The trail worn across the clearing, and the Imperial track back to the bunker.
    const trail = (pts, wd) => {
      for (const [col, lw] of [['rgba(40,30,18,0.25)', wd + 4], ['rgba(112,90,58,0.45)', wd], ['rgba(140,116,80,0.25)', wd * 0.4]]) {
        x.strokeStyle = col; x.lineWidth = lw; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath();
        pts.forEach(([px, pz], i) => (i ? x.lineTo(X(px), Y(pz)) : x.moveTo(X(px), Y(pz)))); x.stroke();
      }
    };
    trail([[-810, 300], [-640, 296], [-470, 318], [-330, 250], [-200, 262], [-80, 292], [0, 280], [80, 268], [200, 298], [330, 310], [470, 242], [640, 264], [810, 260]], 8);
    trail([[0, 280], [-24, 190], [12, 110], [-6, 30], [0, -90]], 6);
    // Fallen needles, cones and leaves.
    for (let i = 0; i < 2600; i++) {
      const px = r() * w, py = r() * h, a = r() * TAU, l = 1 + r() * 2.4;
      x.strokeStyle = ['rgba(150,86,44,0.45)', 'rgba(40,30,18,0.45)', 'rgba(120,120,60,0.35)'][i % 3]; x.lineWidth = 0.7;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
    }
    for (let i = 0; i < 60; i++) { x.fillStyle = 'rgba(92,52,30,0.7)'; x.beginPath(); x.ellipse(r() * w, r() * h, 1.6, 1.1, r() * 3, 0, TAU); x.fill(); }
    // Blend the margin outside the battle area into the forest floor round it.
    const edge = '58,48,33';
    const fade = (x0, y0, x1, y1, gx0, gy0, gx1, gy1) => {
      const gr = x.createLinearGradient(gx0, gy0, gx1, gy1); gr.addColorStop(0, `rgba(${edge},0)`); gr.addColorStop(1, `rgba(${edge},0.9)`);
      x.fillStyle = gr; x.fillRect(x0, y0, x1 - x0, y1 - y0);
    };
    const mx = 90 * kx, mz = 90 * kz;
    fade(0, 0, mx, h, mx, 0, 0, 0); fade(w - mx, 0, w, h, w - mx, 0, w, 0);
    fade(0, 0, w, mz, 0, mz, 0, 0); fade(0, h - mz, w, h, 0, h - mz, 0, h);
  };
  // ---------- Echo Base, Hoth ----------
  const SNOW = ['#eef4f8', '#e4ecf2', '#f6f9fb', '#dfe8ef'];
  // A berm of packed snow: lumps along the top, grey blast shields on the face toward the enemy, lamp posts and a cable.
  BLOCK_STYLES.sw_berm = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, T = x1 - x0, L = z1 - z0;
    K.add('box', cx, (h - 4) / 2, cz, T, h - 4, L, '#e3eaf1');
    const n = Math.max(2, Math.round(L / 13));
    for (let i = 0; i < n; i++) K.add('sphere', cx + (hsh(i, cx) - 0.5) * 3, h * 0.7, z0 + (i + 0.5) * L / n, T * 0.66, h * 0.4, 9.5, SNOW[i % 4]);
    const out = cx < 0 ? 1 : -1, face = cx < 0 ? x1 : x0;
    if (h > 18) for (let z = z0 + 18; z < z1 - 10; z += 34) K.add('box', face + out * 1.6, h * 0.5, z, 2.4, h * 0.72, 22, '#8a9097', 0, 0, -out * 0.2);
    for (let z = z0 + 8; z < z1 - 4; z += 40) { K.add('cyl', cx - out * 4, h + 9, z, 1.2, 18, 1.2, '#4a4e54'); K.add('glowBall', cx - out * 4, h + 19, z, 1.8, 1.8, 1.8, '#ffe2b0'); }
    seg(K, 'cyl', cx - out * 4, h + 15, z0 + 8, cx - out * 4, h + 15, z1 - 8, 0.5, '#2a2c30');
  };
  // A DF.9 anti-infantry turret in a ring of packed snow, its twin barrels toward the enemy.
  BLOCK_STYLES.sw_turret = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = (x1 - x0) / 2, f = cx < 0 ? 1 : -1;
    K.add('cyl', cx, h * 0.3, cz, r, h * 0.6, r, '#dfe6ec');
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; K.add('sphere', cx + Math.cos(a) * r * 0.92, h * 0.58, cz + Math.sin(a) * r * 0.92, 9, 6, 9, SNOW[k % 4]); }
    K.add('cyl', cx, h * 0.64, cz, r * 0.66, h * 0.1, r * 0.66, '#5a6068');
    K.add('box', cx, h * 0.84, cz, r * 1.1, h * 0.32, r * 0.95, '#a2a8ae');
    K.add('box', cx + f * r * 0.56, h * 0.82, cz, r * 0.22, h * 0.26, r * 0.85, '#7a8087', 0, 0, f * 0.3);
    for (const sd of [-1, 1]) K.add('cyl', cx + f * r * 1.15, h * 0.85, cz + sd * 5, 2.2, r * 1.2, 2.2, '#34383e', 0, 0, PI / 2);
    K.add('glowBall', cx - f * r * 0.3, h + 1, cz + r * 0.3, 1.6, 1.6, 1.6, '#ff5a3a');
  };
  BLOCK_STYLES.sw_ice = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    K.add('rock', cx, h * 0.5, cz, w * 0.58, h * 0.62, d * 0.6, '#cbdfec', 0.2, hsh(cx, cz) * 3, 0.1);
    K.add('rock', cx + w * 0.32, h * 0.3, cz - d * 0.25, w * 0.3, h * 0.36, d * 0.3, '#a9c6da', 0.4, 1, 0);
    K.add('sphere', cx - w * 0.08, h * 0.92, cz + d * 0.04, w * 0.42, h * 0.14, d * 0.38, '#f6f9fb');
    K.add('sphere', cx, 1, cz, w * 0.8, 5, d * 0.8, '#f2f6f9');
  };
  // A snowspeeder that came down nose-first in the middle of the field, one engine torn off.
  BLOCK_STYLES.sw_wreck = (K, b) => {
    const [x0, x1, z0, z1] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, a = 0.5;
    const P = (f, y, s, col, sx, sy, sz, rx = 0, rz = 0) => K.add('box', cx + Math.cos(a) * f + Math.sin(a) * s, y, cz - Math.sin(a) * f + Math.cos(a) * s, sx, sy, sz, col, rx, a, rz);
    P(0, 9, 0, '#d6dad6', 64, 11, 34, 0.06, -0.1);
    P(36, 5, 0, '#cfd3cf', 26, 7, 28, 0.04, -0.3);
    P(6, 15, 0, '#26303a', 20, 6, 16, 0, -0.1);
    for (const sd of [-1, 1]) P(10, 14.6, sd * 12, '#d8742a', 40, 1, 4, 0, -0.1);
    P(-14, 9, 20, '#3a3e44', 40, 8, 8, 0.1, -0.12);
    K.add('cyl', cx - 60, 4, cz + 42, 5, 30, 5, '#3a3e44', 0.3, 0, PI / 2 - 0.4);
    K.add('box', cx - 34, 2, cz - 36, 22, 2, 12, '#cfd3cf', 0.3, 1.2, 0.2);
    K.add('sphere', cx + 44, 3, cz - 22, 22, 8, 26, '#f4f8fb');
  };

  // An AT-AT walker (facing +z), as separate meshes so its legs can walk.
  function atat(mats, shadows) {
    const hull = new THREE.MeshLambertMaterial({ color: '#a7abb0' }), dark = new THREE.MeshLambertMaterial({ color: '#676b71' }), glass = new THREE.MeshBasicMaterial({ color: '#15181b' });
    mats.push(hull, dark, glass);
    const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 12);
    const P = (parent, m, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, geo = box) => {
      const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz); o.castShadow = shadows; o.frustumCulled = false; parent.add(o); return o;
    };
    const root = new THREE.Group(), head = new THREE.Group();
    P(root, hull, 0, 405, 0, 120, 104, 300);
    P(root, hull, 0, 468, 0, 94, 30, 268);
    P(root, dark, 0, 346, 0, 100, 16, 280);
    for (const sd of [-1, 1]) { P(root, dark, sd * 61, 410, 0, 3, 70, 240); P(root, hull, sd * 50, 470, 0, 22, 22, 250, 0, 0, sd * 0.6); }
    P(root, dark, 0, 398, 168, 44, 40, 50);
    head.position.set(0, 392, 222); root.add(head);
    P(head, hull, 0, 0, 30, 64, 56, 96);
    P(head, hull, 0, -8, 84, 54, 38, 26, 0.38);
    P(head, glass, 0, 12, 78.6, 46, 6, 1.2);
    for (const sd of [-1, 1]) { P(head, dark, sd * 14, -28, 84, 3.5, 44, 3.5, PI / 2, 0, 0, cyl); P(head, dark, sd * 36, -6, 66, 3, 36, 3, PI / 2, 0, 0, cyl); }
    const legs = [];
    for (const [lx, lz, off] of [[-54, 112, 0], [54, 112, 0.5], [-54, -112, 0.75], [54, -112, 0.25]]) {
      const hip = new THREE.Group(); hip.position.set(lx, 360, lz); root.add(hip);
      P(hip, dark, 0, 0, 0, 34, 32, 48);
      P(hip, hull, 0, -72, 0, 26, 128, 34);
      const knee = new THREE.Group(); knee.position.set(0, -140, 0); hip.add(knee);
      P(knee, dark, 0, 0, 0, 34, 26, 40);
      P(knee, hull, 0, -96, 0, 22, 186, 28);
      const ankle = new THREE.Group(); ankle.position.set(0, -192, 0); knee.add(ankle);
      P(ankle, dark, 0, -8, 0, 16, 16, 16);
      P(ankle, dark, 0, -20, 0, 36, 18, 36, 0, 0, 0, cyl);
      legs.push({ hip, knee, ankle, off });
    }
    root.position.y = -9;
    return { root, head, legs };
  }
  function walkLegs(w, ph, amp) {
    for (const lg of w.legs) {
      const p = ph + lg.off * TAU, sw = Math.sin(p) * amp, lift = Math.max(0, Math.cos(p)) * amp * 1.3;
      lg.hip.rotation.x = sw; lg.knee.rotation.x = lift; lg.ankle.rotation.x = -sw - lift;
    }
  }
  // A T-47 snowspeeder (facing +z).
  function snowspeederMesh(g) {
    const grp = new THREE.Group(), box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 10);
    const white = new THREE.MeshLambertMaterial({ color: '#dcdfdc' }), orange = new THREE.MeshLambertMaterial({ color: '#d8742a' }), dark = new THREE.MeshLambertMaterial({ color: '#3a3e44' }), glass = new THREE.MeshLambertMaterial({ color: '#22303c' });
    const P = (m, x, y, z, sx, sy, sz, rx = 0, geo = box) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.x = rx; o.castShadow = true; o.frustumCulled = false; grp.add(o); return o; };
    P(white, 0, 0, 0, 56, 11, 64); P(white, 0, -1, 46, 46, 7, 34, 0.16); P(glass, 0, 8, 6, 24, 7, 20);
    for (const sd of [-1, 1]) { P(dark, sd * 33, 0, -6, 8, 50, 8, PI / 2, cyl); P(orange, sd * 18, 5.8, 26, 7, 1, 40); P(white, sd * 22, 1, -38, 14, 2, 14); }
    for (const sd of [-1, 1]) { const gl = new THREE.Mesh(new THREE.SphereGeometry(4.6, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffb070' })); gl.position.set(sd * 33, 0, -32); gl.frustumCulled = false; grp.add(gl); }
    g.add(grp);
    return grp;
  }
  function tauntaun(K, x, z, a) {
    const fx = Math.cos(a), fz = Math.sin(a);
    K.add('sphere', x, 34, z, 14, 16, 12, '#d8d2c4', 0, -a, 0.5);
    K.add('box', x + fx * 14, 50, z + fz * 14, 12, 18, 9, '#d8d2c4', 0, -a, -0.6);
    K.add('box', x + fx * 22, 58, z + fz * 22, 16, 9, 9, '#cfc8b8', 0, -a, 0);
    for (const sd of [-1, 1]) { K.add('cyl', x - fz * sd * 6, 12, z + fx * sd * 6, 3, 26, 3, '#c8c0b0'); K.add('cone', x - fx * 8 + fz * sd * 3, 46, z - fz * 8 - fx * sd * 3, 2.4, 10, 2.4, '#b8b0a0', 0, -a, -0.5); }
    K.add('cone', x - fx * 12, 30, z - fz * 12, 5, 22, 5, '#d8d2c4', 0, -a, 2.2);
    K.add('box', x, 44, z, 12, 4, 16, '#6a4a30', 0, -a, 0.4);
  }

  DISTRICT_PROPS.swhoth = (K, g, L, env, rnd, tick, api) => {
    const geo = geometries(), SK = [], SM = [];
    for (let s = 0; s < 8; s++) { SK.push(fadeKit(geo, null)); SM.push([]); }
    const at = (x, z) => SK[sectorOf(x, z)];
    // Mountains all round: snow over grey rock.
    for (let i = 0; i < 52; i++) {
      const a = rnd() * TAU, d = 2900 + rnd() * 1500, x = Math.sin(a) * d * 1.25, z = CZ + Math.cos(a) * d;
      if (z > 900 && Math.abs(x) < 2200) continue;
      const s = 420 + rnd() * 620, hh = 320 + rnd() * 820;
      at(x, z).add('rock', x, hh * 0.3, z, s, hh, s, ['#e9eff5', '#dfe7ef', '#d6e0ea'][i % 3], 0, rnd() * TAU, 0);
      at(x, z).add('rock', x + s * 0.35, hh * 0.25, z + s * 0.2, s * 0.45, hh * 0.6, s * 0.45, '#8e98a2', 0, rnd() * TAU, 0);
    }
    // Echo Base: the ice cliff behind the field with the hangar mouth lit up inside, the mountain above it.
    // The cliff leans back; fz(y) is where its face is at height y.
    const B = SK[4], HX = -380, HZ = -700, fz = y => HZ + 21.6 - 0.12 * y;
    B.add('box', HX + 100, 180, HZ - 30, 1300, 360, 60, '#8d9fb2', -0.12, 0, 0);
    // Strata of grey rock and white snow ledges across the cliff face, snow along the top.
    for (let k = 0; k < 26; k++) {
      const y = 30 + hsh(k, 1) * 300, len = 90 + hsh(k, 2) * 260, x = HX - 520 + hsh(k, 3) * 1240, t = 5 + hsh(k, 4) * 16;
      if (Math.abs(x - HX) < 200 + len / 2 && y < 210) continue;   // not across the hangar mouth
      B.add('box', x, y, fz(y) + 2, len, t, 6, k % 3 ? (k % 2 ? '#7c8896' : '#6e7a88') : '#f2f6f9', -0.12, 0, (hsh(k, 5) - 0.5) * 0.08);
    }
    // A ragged skyline of snow and rock along the top of the cliff, and rubble at either end.
    for (let k = 0; k < 16; k++) {
      const x = HX - 560 + k * 85 + hsh(k, 6) * 40, s = 50 + hsh(k, 7) * 90;
      B.add(k % 4 ? 'sphere' : 'rock', x, 350 + hsh(k, 8) * 30, HZ - 50, s, s * (0.5 + hsh(k, 9) * 0.6), 60, k % 4 ? '#f2f6f9' : '#8a96a4');
    }
    for (const [x, sd] of [[HX - 560, -1], [HX + 760, 1]]) for (let k = 0; k < 4; k++) B.add('rock', x + sd * k * 50, 180 - k * 40, HZ - 20 + k * 20, 120 - k * 18, 200 - k * 40, 90, k % 2 ? '#c8d4df' : '#9aa8b8', 0, k, 0);
    for (const [x, y, z, sx, sy, sz, c] of [[HX + 100, 330, HZ - 460, 900, 560, 380, '#c8d4df'], [HX - 700, 200, HZ - 420, 520, 460, 330, '#bccad7'], [HX + 820, 220, HZ - 430, 560, 480, 340, '#c2cfdb']]) {
      B.add('rock', x, y, z, sx, sy, sz, c);
      B.add('sphere', x, y + sy * 0.55, z, sx * 0.7, sy * 0.25, sz * 0.7, '#eef3f7');
    }
    B.add('box', HX, 86, fz(86) + 3, 320, 172, 8, '#141a22', -0.12, 0, 0);
    for (const y of [40, 100, 150]) B.add('glow', HX, y, fz(y) + 7.6, 290, 3, 1, '#cfe6ff', -0.12, 0, 0);
    for (const sd of [-1, 1]) B.add('box', HX + sd * 186, 94, fz(94) + 9, 52, 188, 16, '#8a9097', -0.12, 0, 0);
    B.add('box', HX, 186, fz(186) + 8, 380, 18, 14, '#8a9097', -0.12, 0, 0);
    for (let z = HZ + 60; z < -90; z += 70) for (const sd of [-1, 1]) {
      const K2 = at(HX + sd * 90, z); K2.add('cyl', HX + sd * 90, 8, z, 1.4, 16, 1.4, '#4a4e54'); K2.add('glowBall', HX + sd * 90, 17, z, 2.4, 2.4, 2.4, sd < 0 ? '#ffb347' : '#7fd6ff');
    }
    // The shield generator, west; the ion cannon, east.
    const K5 = at(-1150, -430);
    K5.add('box', -1150, 20, -430, 160, 40, 160, '#9aa0a6');
    K5.add('cone', -1150, 40, -430, 64, 420, 64, '#b4bac0');
    K5.add('cone', -1150, 470, -430, 120, 60, 120, '#9aa0a6', PI, 0, 0);
    K5.add('cyl', -1150, 470, -430, 18, 40, 18, '#6a7076');
    K5.add('cyl', -1150, 520, -430, 3, 90, 3, '#4a4e54');
    K5.add('glowBall', -1150, 566, -430, 5, 5, 5, '#ff4a3a');
    const K3 = at(1150, -560);
    K3.add('cyl', 1150, 30, -560, 130, 60, 130, '#9aa0a6');
    K3.add('sphere', 1150, 170, -560, 125, 120, 125, '#c4cad0');
    K3.add('cyl', 1150, 170, -560, 127, 14, 127, '#6a7076');
    K3.add('cyl', 1110, 290, -500, 16, 140, 16, '#5a6068', 0.45, 0, 0.3);
    const blast = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff6a3a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    const flash = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffd0a0', transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    for (const m of [blast, flash]) { m.frustumCulled = false; g.add(m); }
    const muzzle = new THREE.Vector3(1084, 350, -466), up = new THREE.Vector3(-0.25, 0.9, 0.36).normalize();
    tick.push(clock => {
      const t = clock % 11;
      if (t < 2.2) {
        const d = t * 2400; blast.visible = true;
        blast.position.copy(muzzle).addScaledVector(up, d);
        blast.quaternion.setFromUnitVectors(YUP, up); blast.scale.set(26, 120, 26);
        flash.visible = t < 0.4; flash.position.copy(muzzle); const fs = 30 + t * 300; flash.scale.set(fs, fs, fs); flash.material.opacity = 0.6 * (1 - t / 0.4);
      } else { blast.visible = false; flash.visible = false; }
    });
    // The AT-AT the snowspeeders tripped, on its side and smoking; three more walking in out of the snow.
    const downed = atat(SM[sectorOf(620, -420)], true);
    // On its side: the body (405 up the walker) ends up 405 along (-cos 0.5, 0, sin 0.5) from the root.
    downed.root.rotation.set(0, 0.5, PI / 2); downed.root.position.set(600 + 405 * Math.cos(0.5), 60, -420 - 405 * Math.sin(0.5)); g.add(downed.root);
    walkLegs(downed, 1, 0.3);
    const walkers = [0, 1, 2].map(() => { const w = atat(SM[4], false); g.add(w.root); return w; });
    tick.push(clock => {
      walkers.forEach((w, i) => {
        const z = -1500 - i * 300, x = 3500 - (((clock * 22 + i * 2300) % 7000) + 7000) % 7000;
        w.root.position.set(x, -9, z); w.root.rotation.y = -PI / 2;
        walkLegs(w, clock * 0.55 + i, 0.16);
        w.head.rotation.y = Math.sin(clock * 0.2 + i) * 0.15;
      });
    });
    // Smoke from the downed walker.
    const smokeSrc = [[600, 70, -420, 1.4], [520, 50, -380, 0.9]];
    const per = 30, smoke = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshLambertMaterial({ color: '#5e6266', transparent: true, opacity: 0.22, depthWrite: false }), smokeSrc.length * per);
    smoke.frustumCulled = false; g.add(smoke);
    tick.push(clock => {
      smokeSrc.forEach(([x, y, z, k], i) => {
        for (let j = 0; j < per; j++) {
          const ph = (clock * 0.07 + j / per + i * 0.3) % 1, s = (24 + ph * 110) * k;
          smoke.setMatrixAt(i * per + j, M4.compose(V3.set(x - ph * ph * 300 * k + Math.sin(j * 3 + clock * 0.5) * 10 * k, y + ph * 700 * k, z + ph * 90 * k), QT.identity(), S3.set(s, s * 0.85, s)));
        }
      });
      smoke.instanceMatrix.needsUpdate = true;
    });
    // Snowspeeders circling the walkers, one sweeping round behind the field; red bolts from their cannons.
    const flights = [[700, 210, -1700, 1500, 330, 0.22, 0], [700, 250, -1750, 1300, 300, 0.25, 2.2], [500, 180, -1700, 1700, 340, 0.19, 4.1], [0, 170, -380, 1000, 260, 0.3, 1]];
    const ships = flights.map(() => snowspeederMesh(g));
    const nb = 18, bolts = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshBasicMaterial({ color: '#ff3a2a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), nb);
    const bl = Array.from({ length: nb }, () => ({ t: 9 }));
    for (let i = 0; i < nb; i++) bolts.setMatrixAt(i, M4.makeScale(0, 0, 0));
    bolts.frustumCulled = false; g.add(bolts);
    let nextBolt = 0, last = 0, bi = 0;
    const pos = (f, t, out) => { const [cx, cy, cz, rx, rz, w, ph] = f, a = t * w + ph; return out.set(cx + Math.cos(a) * rx, cy + Math.sin(a * 2) * 30, cz + Math.sin(a) * rz); };
    const A = new THREE.Vector3(), Bv = new THREE.Vector3();
    tick.push(clock => {
      const dt = clamp(clock - last, 0, 0.1); last = clock;
      ships.forEach((s, i) => {
        const f = flights[i]; pos(f, clock, A); pos(f, clock + 0.05, Bv);
        s.position.copy(A); Bv.sub(A);
        s.rotation.set(0, Math.atan2(Bv.x, Bv.z), 0.5, 'YXZ');
      });
      if (clock > nextBolt) {
        nextBolt = clock + 0.35 + (Math.sin(clock * 7.1) + 1) * 0.3;
        const i = Math.floor((Math.sin(clock * 3.7) + 1) * 2) % ships.length, f = flights[i];
        pos(f, clock, A); pos(f, clock + 0.05, Bv); Bv.sub(A).normalize();
        const b = bl[bi++ % nb]; b.t = 0; b.x = A.x + Bv.x * 60; b.y = A.y; b.z = A.z + Bv.z * 60; b.dx = Bv.x; b.dy = Bv.y - 0.08; b.dz = Bv.z;
      }
      bl.forEach((b, i) => {
        if (b.t > 0.7) { bolts.setMatrixAt(i, M4.makeScale(0, 0, 0)); return; }
        b.t += dt; const d = b.t * 1800;
        V3.set(b.dx, b.dy, b.dz).normalize(); QT.setFromUnitVectors(YUP, V3);
        bolts.setMatrixAt(i, M4.compose(V3.set(b.x + b.dx * d, b.y + b.dy * d, b.z + b.dz * d), QT, S3.set(2.2, 60, 2.2)));
      });
      bolts.instanceMatrix.needsUpdate = true;
    });
    // Rebel kit behind the trenches (outside the field), tauntauns by the hangar, drifts and rocks in the snow.
    for (const sd of [-1, 1]) for (const z of [70, 280, 490]) {
      const x = sd * 780, K2 = at(x, z);
      K2.add('box', x, 14, z, 40, 28, 30, '#7a8a6a'); K2.add('box', x, 29, z, 42, 3, 32, '#5a6a4a');
      K2.add('cyl', x + sd * 34, 12, z + 26, 10, 24, 10, '#8a9097'); K2.add('glow', x + sd * 34, 18, z + 36.5, 8, 6, 1, '#ff9a5a');
    }
    for (const [x, z, a] of [[-560, -470, 0.4], [-620, -430, 1.0], [-520, -520, -0.3]]) tauntaun(at(x, z), x, z, a);
    for (let i = 0; i < 90; i++) {
      const x = (rnd() - 0.5) * 4200, z = -1100 + rnd() * 2900, s = 30 + rnd() * 90;
      if (Math.abs(x) < 820 && z > -110 && z < 660) continue;
      if (Math.abs(x - HX) < 220 && z < -90 && z > HZ) continue;
      const near = z > 600 && Math.abs(x) < 1500;
      (near ? K : at(x, z)).add('sphere', x, 0, z, s * 1.4, near ? s * 0.18 : s * 0.3, s, SNOW[i % 4]);
      if (i % 4 === 0 && !near) at(x, z).add('rock', x + s * 0.3, s * 0.1, z, s * 0.3, s * 0.3, s * 0.25, '#7e8892', rnd(), rnd() * 3, 0);
    }
    for (let i = 0; i < 70; i++) {
      // Drifts along the edge of the field.
      const side = i % 4, x = side < 2 ? (side ? 1 : -1) * (760 + rnd() * 60) : -800 + rnd() * 1600, z = side < 2 ? -80 + rnd() * 720 : side === 2 ? -80 - rnd() * 30 : 600 + rnd() * 40;
      K.add('sphere', x, 0, z, 40 + rnd() * 40, 10 + rnd() * 10, 30 + rnd() * 30, SNOW[i % 4]);
    }
    hothFloor(g, api);
    for (let s = 0; s < 8; s++) SK[s].flush(g, SM[s]);
    sectorFader(tick, SM);
  };
  function hothFloor(g, api) {
    const tile = api.canvas(256, 256, (x, w, h) => {
      const r = rng(23);
      x.fillStyle = '#e9eff5'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) {
        const cx = r() * w, cy = r() * h, rr = 10 + r() * 40;
        for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
          const gr = x.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, rr);
          gr.addColorStop(0, i % 2 ? 'rgba(170,192,214,0.22)' : 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
          x.fillStyle = gr; x.fillRect(cx + ox - rr, cy + oy - rr, rr * 2, rr * 2);
        }
      }
      for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(150,170,190,${r() * 0.25})`; x.fillRect(r() * w, r() * h, 1.5, 1.5); }
    });
    tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(22, 22);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(8400, 8400), new THREE.MeshLambertMaterial({ map: tile }));
    floor.rotation.x = -PI / 2; floor.position.set(0, 0.15, CZ); floor.receiveShadow = true; g.add(floor);
  }
  GROUND_PAINT.sw_hothsnow = (x, w, h, r) => {
    const PW = FIELD_X * 2 + 180, PH = FIELD_Z + 180, kx = w / PW, kz = h / PH, X = v => (v + PW / 2) * kx, Y = v => (v + 90) * kz;
    x.fillStyle = '#edf2f7'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const cx = r() * w, cy = r() * h, rr = 6 + r() * 30;
      const gr = x.createRadialGradient(cx, cy, 0, cx, cy, rr); gr.addColorStop(0, i % 3 ? 'rgba(168,190,212,0.2)' : 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr; x.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
    }
    // Packed, trodden snow along the trench floors behind the berms.
    for (const sd of [-1, 1]) { x.fillStyle = 'rgba(150,164,180,0.32)'; x.fillRect(X(sd < 0 ? -402 : 352), Y(10), 50 * kx, 540 * kz); }
    // Footprint tracks wandering over the snow.
    for (let t = 0; t < 26; t++) {
      let px = r() * w, py = r() * h, a = r() * TAU;
      x.fillStyle = 'rgba(120,138,160,0.32)';
      for (let k = 0; k < 40; k++) { a += (r() - 0.5) * 0.5; px += Math.cos(a) * 3; py += Math.sin(a) * 3; x.fillRect(px + (k % 2 ? 1 : -1) * Math.sin(a), py + (k % 2 ? -1 : 1) * Math.cos(a), 1.4, 1.4); }
    }
    // Blast scorches, and the furrow the snowspeeder ploughed coming down.
    for (let i = 0; i < 8; i++) {
      const cx = X((r() - 0.5) * 1300), cy = Y(30 + r() * 500), rr = 3 + r() * 5;
      const gr = x.createRadialGradient(cx, cy, 0, cx, cy, rr); gr.addColorStop(0, 'rgba(40,40,46,0.6)'); gr.addColorStop(0.6, 'rgba(70,74,82,0.35)'); gr.addColorStop(1, 'rgba(70,74,82,0)');
      x.fillStyle = gr; x.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
    }
    x.strokeStyle = 'rgba(140,156,176,0.45)'; x.lineWidth = 9; x.lineCap = 'round';
    x.beginPath(); x.moveTo(X(-30), Y(300)); x.lineTo(X(-230), Y(420)); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,0.6)'; x.lineWidth = 3; x.beginPath(); x.moveTo(X(-30), Y(300)); x.lineTo(X(-230), Y(420)); x.stroke();
    const edge = '233,239,245';
    const fade = (x0, y0, x1, y1, gx0, gy0, gx1, gy1) => {
      const gr = x.createLinearGradient(gx0, gy0, gx1, gy1); gr.addColorStop(0, `rgba(${edge},0)`); gr.addColorStop(1, `rgba(${edge},0.9)`);
      x.fillStyle = gr; x.fillRect(x0, y0, x1 - x0, y1 - y0);
    };
    const mx = 90 * kx, mz = 90 * kz;
    fade(0, 0, mx, h, mx, 0, 0, 0); fade(w - mx, 0, w, h, w - mx, 0, w, 0);
    fade(0, 0, w, mz, 0, mz, 0, 0); fade(0, h - mz, w, h, 0, h - mz, 0, h);
  };
})();
