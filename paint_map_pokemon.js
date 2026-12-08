'use strict';
// How the Pokémon maps look: the League stadium under the floodlights and the forest route. Visual only;
// map_pokemon.js has the layout and physics. Everything is drawn from primitives and canvas paint.
(() => {
  const hash = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
  const vrng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tmpM = new THREE.Matrix4(), tmpP = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpE = new THREE.Euler();
  const CL = new THREE.Color();
  const FONT = '"Lilita One", "Arial Black", Impact, sans-serif';
  const RED = '#d8382f', BLUE = '#2f62c8', INK = '#1e1e24', CREAM = '#f6f3ea';

  const setI = (m, i, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, order = 'XYZ') => {
    tmpQ.setFromEuler(tmpE.set(rx, ry, rz, order));
    m.setMatrixAt(i, tmpM.compose(tmpP.set(x, y, z), tmpQ, tmpS.set(sx, sy, sz)));
  };
  // An unrotated instance, written straight into the matrix array (thousands of these a frame for the crowd).
  const setA = (m, i, x, y, z, sx, sy, sz) => {
    const a = m.instanceMatrix.array, o = i * 16;
    a[o] = sx; a[o + 1] = 0; a[o + 2] = 0; a[o + 3] = 0;
    a[o + 4] = 0; a[o + 5] = sy; a[o + 6] = 0; a[o + 7] = 0;
    a[o + 8] = 0; a[o + 9] = 0; a[o + 10] = sz; a[o + 11] = 0;
    a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
  };
  const lam = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o));
  const basic = (c, o) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, o));
  const ADD = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
  function inst(g, geo, mat, n, shadow) {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
    m.frustumCulled = false;
    if (shadow) { m.castShadow = true; m.receiveShadow = true; }
    g.add(m);
    return m;
  }
  // Fresh geometries for our own instanced meshes (the world disposes everything when the map changes).
  function makeGeos() {
    const cone = new THREE.ConeGeometry(1, 1, 8); cone.translate(0, 0.5, 0);
    const pyr = new THREE.ConeGeometry(0.7072, 1, 4); pyr.rotateY(PI / 4); pyr.translate(0, 0.5, 0);
    return {
      box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 10), cone, pyr,
      sphere: new THREE.SphereGeometry(1, 12, 9), ball: new THREE.SphereGeometry(1, 8, 6), rock: new THREE.DodecahedronGeometry(1, 0),
    };
  }

  // ---------- canvas helpers ----------
  // A canvas texture, painted again once the display font has loaded (the first map can be built before it arrives).
  function paintTex(api, cw, ch, paint) {
    const tex = api.canvas(cw, ch, paint);
    if (typeof document !== 'undefined' && document.fonts && document.fonts.load) {
      document.fonts.load('100px "Lilita One"').then(() => {
        const x = tex.image.getContext('2d');
        x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cw, ch); paint(x, cw, ch); tex.needsUpdate = true;
      }).catch(() => {});
    }
    return tex;
  }
  // A decal on the ground over x0..x1, z0..z1, painted in world units.
  function groundDecal(g, api, x0, x1, z0, z1, cw, ch, paint, y, opaque) {
    const W0 = x1 - x0, D0 = z1 - z0;
    const tex = paintTex(api, cw, ch, x => { x.setTransform(cw / W0, 0, 0, ch / D0, -x0 * cw / W0, -z0 * ch / D0); paint(x); });
    tex.anisotropy = 4;
    const mat = new THREE.MeshLambertMaterial(opaque ? { map: tex } : { map: tex, transparent: true, depthWrite: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W0, D0), mat);
    m.rotation.x = -PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true;
    m.renderOrder = opaque ? 0 : 1;
    g.add(m);
    return m;
  }
  const fieldDecal = (g, api, paint) => groundDecal(g, api, -FIELD_X - 90, FIELD_X + 90, -90, FIELD_Z + 90, 2048, 1024, paint, 0.6);
  function board(g, tex, w, h, x, y, z, ry, o) {
    o = o || {};
    const opts = { map: tex, side: o.side || THREE.FrontSide };
    if (o.alpha) Object.assign(opts, { transparent: true, alphaTest: 0.04 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), o.glow ? new THREE.MeshBasicMaterial(opts) : new THREE.MeshLambertMaterial(opts));
    m.position.set(x, y, z); m.rotation.y = ry || 0;
    g.add(m);
    return m;
  }
  function rrect(x, x0, y0, w, h, r) {
    x.beginPath();
    x.moveTo(x0 + r, y0); x.lineTo(x0 + w - r, y0); x.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
    x.lineTo(x0 + w, y0 + h - r); x.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h);
    x.lineTo(x0 + r, y0 + h); x.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r);
    x.lineTo(x0, y0 + r); x.quadraticCurveTo(x0, y0, x0 + r, y0); x.closePath();
  }
  // A Poké Ball: red top, white bottom, the black band and the button.
  function pokeBall(x, cx, cy, r, o) {
    o = o || {};
    x.save();
    x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.clip();
    x.fillStyle = o.top || RED; x.fillRect(cx - r, cy - r, r * 2, r);
    x.fillStyle = o.bot || CREAM; x.fillRect(cx - r, cy, r * 2, r);
    if (o.shine !== false) { x.fillStyle = 'rgba(255,255,255,0.28)'; x.beginPath(); x.ellipse(cx - r * 0.42, cy - r * 0.55, r * 0.26, r * 0.14, -0.6, 0, TAU); x.fill(); }
    x.fillStyle = o.ink || INK; x.fillRect(cx - r, cy - r * 0.085, r * 2, r * 0.17);
    x.restore();
    x.fillStyle = o.ink || INK; x.beginPath(); x.arc(cx, cy, r * 0.3, 0, TAU); x.fill();
    x.fillStyle = o.bot || CREAM; x.beginPath(); x.arc(cx, cy, r * 0.19, 0, TAU); x.fill();
    x.strokeStyle = o.ink || INK; x.lineWidth = r * 0.07; x.beginPath(); x.arc(cx, cy, r * 0.965, 0, TAU); x.stroke();
  }
  // Type emblems for banners: a flame, a water drop, a leaf, a lightning bolt.
  function emblem(x, kind, cx, cy, s, col) {
    x.fillStyle = col;
    x.beginPath();
    if (kind === 'fire') {
      x.moveTo(cx, cy - s); x.bezierCurveTo(cx + s * 0.2, cy - s * 0.5, cx + s * 0.75, cy - s * 0.25, cx + s * 0.6, cy + s * 0.35);
      x.bezierCurveTo(cx + s * 0.5, cy + s * 0.85, cx - s * 0.5, cy + s * 0.85, cx - s * 0.6, cy + s * 0.35);
      x.bezierCurveTo(cx - s * 0.7, cy - s * 0.05, cx - s * 0.35, cy - s * 0.15, cx - s * 0.3, cy - s * 0.45);
      x.bezierCurveTo(cx - s * 0.1, cy - s * 0.3, cx - s * 0.05, cy - s * 0.65, cx, cy - s);
    } else if (kind === 'water') {
      x.moveTo(cx, cy - s); x.bezierCurveTo(cx + s * 0.15, cy - s * 0.5, cx + s * 0.62, cy - s * 0.05, cx + s * 0.62, cy + s * 0.35);
      x.arc(cx, cy + s * 0.35, s * 0.62, 0, PI); x.bezierCurveTo(cx - s * 0.62, cy - s * 0.05, cx - s * 0.15, cy - s * 0.5, cx, cy - s);
    } else if (kind === 'grass') {
      x.moveTo(cx - s * 0.6, cy + s * 0.8); x.bezierCurveTo(cx - s * 0.9, cy - s * 0.2, cx - s * 0.1, cy - s * 0.9, cx + s * 0.7, cy - s * 0.85);
      x.bezierCurveTo(cx + s * 0.75, cy - s * 0.05, cx + s * 0.1, cy + s * 0.65, cx - s * 0.6, cy + s * 0.8);
    } else {
      x.moveTo(cx + s * 0.25, cy - s); x.lineTo(cx - s * 0.5, cy + s * 0.12); x.lineTo(cx - s * 0.02, cy + s * 0.12);
      x.lineTo(cx - s * 0.25, cy + s); x.lineTo(cx + s * 0.5, cy - s * 0.18); x.lineTo(cx + s * 0.02, cy - s * 0.18); x.closePath();
    }
    x.fill();
    if (kind === 'grass') { x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = s * 0.07; x.beginPath(); x.moveTo(cx - s * 0.5, cy + s * 0.7); x.quadraticCurveTo(cx, cy - s * 0.1, cx + s * 0.6, cy - s * 0.75); x.stroke(); }
  }
  function label(x, text, cx, cy, size, fill, stroke) {
    x.font = `${size}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (stroke) { x.lineJoin = 'round'; x.lineWidth = size * 0.18; x.strokeStyle = stroke; x.strokeText(text, cx, cy); }
    x.fillStyle = fill; x.fillText(text, cx, cy);
  }

  // Hanging banners that ripple in the breeze: [tex, x, top y, z, w, h, ry, phase].
  function banners(g, tick, list) {
    const mats = new Map();
    const items = list.map(([tex, x, y, z, w, h, ry, ph]) => {
      if (!mats.has(tex)) mats.set(tex, new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
      const geo = new THREE.PlaneGeometry(w, h, 1, 8); geo.translate(0, -h / 2, 0);
      const m = new THREE.Mesh(geo, mats.get(tex)); m.position.set(x, y, z); m.rotation.y = ry || 0; m.castShadow = true;
      g.add(m);
      return { geo, base: Float32Array.from(geo.attributes.position.array), h, ph: ph || 0 };
    });
    tick.push(clock => {
      for (const it of items) {
        const p = it.geo.attributes.position.array, b = it.base;
        for (let i = 0; i < p.length; i += 3) {
          const v = -b[i + 1] / it.h;
          p[i + 2] = Math.sin(clock * 2.1 + it.ph - v * 2.4) * v * it.h * 0.07;
          p[i] = b[i] * (1 - v * 0.04 * Math.sin(clock * 1.3 + it.ph));
        }
        it.geo.attributes.position.needsUpdate = true;
        it.geo.computeVertexNormals();
      }
    });
  }

  // ---------- creatures, drawn from parts in their own frame (x forward, y up, z to the right) ----------
  const BM = new THREE.Matrix4(), PM = new THREE.Matrix4(), PQ = new THREE.Quaternion(), PE = new THREE.Euler(), PV = new THREE.Vector3(), PS = new THREE.Vector3();
  const BQ = new THREE.Quaternion(), BE = new THREE.Euler(), BV = new THREE.Vector3(), BS = new THREE.Vector3();
  const frame = (x, y, z, yaw, bank, pitch, s) => BM.compose(BV.set(x, y, z), BQ.setFromEuler(BE.set(bank, yaw, pitch, 'YZX')), BS.set(s, s, s));
  function part(m, i, ox, oy, oz, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    PM.compose(PV.set(ox, oy, oz), PQ.setFromEuler(PE.set(rx, ry, rz)), PS.set(sx, sy, sz));
    m.setMatrixAt(i, tmpM.multiplyMatrices(BM, PM));
  }
  // Little brown birds with a cream face, a crest and flapping wings, after the first bird you meet on any route.
  // Each: { path(clock) -> [x, y, z, yaw, bank], flap, s, perch }.
  function birds(g, tick, G, list) {
    const n = list.length;
    const M = {
      body: inst(g, G.sphere, lam('#a8743e'), n, true), belly: inst(g, G.sphere, lam('#f0d9a8'), n), head: inst(g, G.sphere, lam('#b07a42'), n),
      face: inst(g, G.sphere, lam('#f4e4c0'), n), beak: inst(g, G.cone, lam('#3a2c22'), n), crest: inst(g, G.cone, lam('#8a5a2c'), n * 2),
      wing: inst(g, G.box, lam('#8f5f31'), n * 2), tail: inst(g, G.box, lam('#6e4524'), n), eye: inst(g, G.ball, basic('#141010'), n * 2),
    };
    tick.push(clock => {
      list.forEach((b, i) => {
        const [x, y, z, yaw, bank] = b.path(clock, i);
        frame(x, y, z, yaw, bank || 0, 0, b.s || 1);
        const f = b.perch ? 0.15 : Math.sin(clock * (b.flap || 11) + i * 1.9) * 0.85 + (b.glide ? 0.2 : 0), hb = b.perch ? Math.sin(clock * 3 + i) * 0.8 : 0;
        part(M.body, i, 0, 0, 0, 9, 7.5, 7.5);
        part(M.belly, i, 2.5, -1.5, 0, 6.5, 5.5, 6);
        part(M.head, i, 8, 4 + hb, 0, 5.6, 5.4, 5.4);
        part(M.face, i, 10.2, 3.6 + hb, 0, 3.6, 3.4, 4.2);
        part(M.beak, i, 13, 4 + hb, 0, 1.3, 3.4, 1.3, 0, 0, -PI / 2);
        for (const sd of [-1, 1]) {
          part(M.crest, i * 2 + (sd > 0 ? 1 : 0), 7 - sd * 0.5, 8.6 + hb, 0, 1.2, 5 + sd, 1.2, 0, 0, 0.5 + sd * 0.25);
          part(M.eye, i * 2 + (sd > 0 ? 1 : 0), 11.4, 5.2 + hb, sd * 2.6, 0.9, 0.9, 0.9);
          const L = b.perch ? 9 : 13, a = b.perch ? 0.1 : f;
          part(M.wing, i * 2 + (sd > 0 ? 1 : 0), b.perch ? -1 : 0, 2 + Math.sin(a) * L / 2, sd * (b.perch ? 6.5 : 4 + Math.cos(a) * L / 2), b.perch ? 12 : 9, 1.2, L, -sd * a, 0, 0);
        }
        part(M.tail, i, -10, 0.5, 0, 8, 1.2, 6, 0, 0, 0.25);
      });
      for (const m of Object.values(M)) m.instanceMatrix.needsUpdate = true;
    });
  }
  // Critters made of a few parts: each is { parts: [[geo, colour, ox, oy, oz, sx, sy, sz, rx, ry, rz], ...],
  // eyes: [[ox, oy, oz, r]], eye colour, pose(clock) -> [x, y, z, yaw, bank, pitch] }.
  function critters(g, tick, G, list, eyeCol) {
    const byGeo = {}, eyes = [];
    list.forEach((c, ci) => {
      for (const p of c.parts) (byGeo[p[0]] || (byGeo[p[0]] = [])).push([ci, p]);
      for (const e of c.eyes || []) eyes.push([ci, e]);
    });
    const meshes = Object.entries(byGeo).map(([k, L]) => {
      const m = inst(g, G[k], lam('#ffffff'), L.length, true);
      L.forEach(([, p], i) => m.setColorAt(i, CL.set(p[1])));
      return [m, L];
    });
    const em = inst(g, G.ball, basic('#ffffff'), eyes.length);
    eyes.forEach(([ci], i) => em.setColorAt(i, CL.set(list[ci].eyeCol || eyeCol || '#fff6a0')));
    const poses = [];
    tick.push(clock => {
      list.forEach((c, i) => { poses[i] = c.pose(clock, i); });
      for (const [m, L] of meshes) {
        L.forEach(([ci, p], i) => {
          const q = poses[ci];
          frame(q[0], q[1], q[2], q[3] || 0, q[4] || 0, q[5] || 0, list[ci].s || 1);
          const w = list[ci].wiggle ? list[ci].wiggle(clock, p, ci) : null;
          part(m, i, p[2], p[3] + (w ? w[0] : 0), p[4] + (w ? w[1] : 0), p[5], p[6], p[7], p[8] || 0, p[9] || 0, (p[10] || 0) + (w ? w[2] || 0 : 0));
        });
        m.instanceMatrix.needsUpdate = true;
      }
      eyes.forEach(([ci, e], i) => {
        const q = poses[ci], blink = ((clock + ci * 1.37) % 4.2) < 0.14 ? 0.12 : 1;
        frame(q[0], q[1], q[2], q[3] || 0, q[4] || 0, q[5] || 0, list[ci].s || 1);
        part(em, i, e[0], e[1], e[2], e[3], e[3] * blink, e[3]);
      });
      em.instanceMatrix.needsUpdate = true;
    });
  }

  // ======================================================================
  // ---------- Pokémon League Stadium ----------
  // ======================================================================
  const BZ = -150, SX = 900, TD = 26, TH = 13, NT = 14, BASE = 12, NEAR = 740;   // stands: front of the back stand, of the side stands, tiers

  // ---------- blocks ----------
  BLOCK_STYLES.pk_trainerbox = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, sd = cx < 0 ? -1 : 1;
    const team = sd < 0 ? RED : BLUE, light = sd < 0 ? '#ff8a7a' : '#8ab4ff';
    K.add('box', cx, h / 2, cz, w, h, d, '#e6e9ef');
    K.add('box', cx, h / 2, cz, w + 1, 3, d + 1, team);
    K.add('box', cx, h + 0.3, cz, w - 6, 0.6, d - 6, '#3a3f4c');
    K.add('box', cx, h + 0.5, cz, w - 14, 0.6, d - 14, team);
    for (const [ax, az, sx, sz] of [[cx, z0 + 3, w - 6, 1.4], [cx, z1 - 3, w - 6, 1.4], [x0 + 3, cz, 1.4, d - 6], [x1 - 3, cz, 1.4, d - 6]]) K.add('box', ax, h + 0.7, az, sx, 0.4, sz, '#ffffff');
    const fx = sd < 0 ? x1 : x0;
    K.add('glow', fx - sd * 0.2, h - 2, cz, 0.6, 1.6, d - 4, light);
    K.add('glow', cx, h - 2, z0 - 0.2, w - 4, 1.6, 0.6, light); K.add('glow', cx, h - 2, z1 + 0.2, w - 4, 1.6, 0.6, light);
    // The trainer's console behind the box, outside the field.
    const kx = sd * 748;
    K.add('box', kx, 13, cz, 16, 26, 34, '#3a3f4c');
    K.add('box', kx - sd * 2, 27, cz, 20, 4, 38, '#2b2f3a', 0, 0, sd * 0.35);
    K.add('glow', kx - sd * 4.5, 28.6, cz, 10, 0.5, 28, sd < 0 ? '#ffb0a0' : '#a8c8ff', 0, 0, sd * 0.35);
    for (const s of [-1, 1]) K.add('glow', kx - sd * 8.2, 20, cz + s * 12, 0.5, 3, 3, s > 0 ? '#7cff9a' : light);
  };
  const ROCK = ['#8f8576', '#a29884', '#7d7466', '#b0a690', '#968b7a'];
  BLOCK_STYLES.pk_boulder = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, v = hash(cx, cz);
    K.add('rock', cx, h * 0.45, cz, w * 0.56, h * 0.58, d * 0.56, ROCK[Math.floor(v * 5)], v * 2, v * 5, 0);
    K.add('rock', cx + w * 0.05, h - 3, cz - d * 0.04, w * 0.4, 4, d * 0.38, ROCK[(Math.floor(v * 5) + 1) % 5], 0, v * 3, 0);
    for (let k = 0; k < 4; k++) {
      const a = k * 1.7 + v * 6, r = 0.5 + hash(k, cx) * 0.12, s = 4 + hash(cz, k) * Math.min(9, h * 0.35);
      K.add('rock', cx + Math.cos(a) * w * r, s * 0.4, cz + Math.sin(a) * d * r, s * 1.2, s * 0.8, s, ROCK[(k + 2) % 5], a, a * 2, 0);
    }
    // A few cracks and a lighter crown where it catches the floodlights.
    K.add('rock', cx - w * 0.12, h * 0.75, cz + d * 0.12, w * 0.24, h * 0.22, d * 0.2, '#c4bba6', v, 1, 0);
  };
  BLOCK_STYLES.pk_spire = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0;
    K.add('cone', cx, 0, cz, w * 0.62, h * 1.02, w * 0.62, '#8a8070', 0, hash(cx, 1) * 3, 0);
    K.add('cone', cx + 2, h * 0.3, cz - 2, w * 0.4, h * 0.5, w * 0.4, '#a29884', 0, 1, 0.08);
    K.add('rock', cx, 5, cz, w * 0.72, 9, w * 0.72, '#7d7466', 0.4, 0.7, 0);
    K.add('rock', cx - w * 0.6, 4, cz + w * 0.3, 7, 6, 6, '#968b7a', 1, 2, 0);
  };
  BLOCK_STYLES.pk_poolrim = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    K.add('box', cx, h / 2, cz, w, h, d, '#eef3f6');
    K.add('box', cx, 3, cz, w + 0.3, 1.6, d + 0.3, '#3d8ed8');
    K.add('box', cx, h + 0.6, cz, w + 3, 1.2, d + 3, '#ffffff');
  };
  BLOCK_STYLES.pk_float = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = (x1 - x0) * 0.56;
    K.add('cyl', cx, h / 2, cz, r, h + 2, r, '#f2f5f7');
    K.add('cyl', cx, h / 2 - 1, cz, r + 1, 3, r + 1, RED);
    K.add('cyl', cx, h + 1.05, cz, r * 0.82, 0.3, r * 0.82, '#3d8ed8');
    K.add('cyl', cx, h + 1.15, cz, r * 0.34, 0.3, r * 0.34, '#ffffff');
  };

  GROUND_PAINT.pk_stadium = (x, w, h, r) => {
    // Turf mown in broad stripes, with a slightly darker band round the edge of the field.
    for (let i = 0; i < 20; i++) { x.fillStyle = i % 2 ? '#58a744' : '#4f9a3c'; x.fillRect(i * w / 20, 0, w / 20 + 1, h); }
    for (let j = 0; j < 8; j++) { x.fillStyle = j % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)'; x.fillRect(0, j * h / 8, w, h / 8 + 1); }
    for (let i = 0; i < 900; i++) { x.fillStyle = r() < 0.5 ? 'rgba(30,70,20,0.12)' : 'rgba(170,220,120,0.1)'; x.fillRect(r() * w, r() * h, 1.5, 1.5); }
    const e = x.createLinearGradient(0, 0, 0, h); e.addColorStop(0, 'rgba(30,60,25,0.35)'); e.addColorStop(0.06, 'rgba(30,60,25,0)'); e.addColorStop(0.94, 'rgba(30,60,25,0)'); e.addColorStop(1, 'rgba(30,60,25,0.35)');
    x.fillStyle = e; x.fillRect(0, 0, w, h);
  };

  // The lines, the Poké Ball circle, the trainer boxes, the gravel under the rock field and the tiles round the pool.
  function stadiumLines(g, api) {
    fieldDecal(g, api, x => {
      const r = vrng(41);
      x.lineCap = 'round'; x.lineJoin = 'round';
      // Gravel under the rock field.
      rrect(x, -238, 4, 476, 144, 40); x.fillStyle = 'rgba(176,152,112,0.96)'; x.fill();
      for (let i = 0; i < 1400; i++) { x.fillStyle = ['rgba(120,100,74,0.6)', 'rgba(214,196,160,0.55)', 'rgba(90,80,66,0.5)'][i % 3]; x.fillRect(-232 + r() * 464, 8 + r() * 136, 1.6 + r() * 2.4, 1.4 + r() * 2); }
      x.strokeStyle = 'rgba(255,255,255,0.75)'; x.lineWidth = 3; rrect(x, -238, 4, 476, 144, 40); x.stroke();
      // Pale tiles round the pool.
      x.fillStyle = '#dfe6ea'; x.fillRect(-228, 424, 456, 136);
      x.strokeStyle = 'rgba(150,168,182,0.7)'; x.lineWidth = 0.8;
      for (let px = -228; px <= 228; px += 12) { x.beginPath(); x.moveTo(px, 424); x.lineTo(px, 560); x.stroke(); }
      for (let pz = 424; pz <= 560; pz += 12) { x.beginPath(); x.moveTo(-228, pz); x.lineTo(228, pz); x.stroke(); }
      x.fillStyle = '#3d8ed8'; x.fillRect(-228, 424, 456, 3); x.fillRect(-228, 557, 456, 3);
      // Trainer boxes at each end, tinted in the team's colour.
      for (const sd of [-1, 1]) {
        const xa = sd < 0 ? -720 : 628;
        x.fillStyle = sd < 0 ? 'rgba(216,56,47,0.32)' : 'rgba(47,98,200,0.32)'; x.fillRect(xa, 226, 92, 108);
        x.strokeStyle = 'rgba(255,255,255,0.92)'; x.lineWidth = 4; x.strokeRect(xa, 226, 92, 108);
        x.strokeRect(sd < 0 ? -720 : 590, 196, 130, 168);
      }
      // The Poké Ball in the centre circle, painted onto the turf.
      x.save(); x.beginPath(); x.arc(0, 280, 98, 0, TAU); x.clip();
      x.fillStyle = 'rgba(214,54,44,0.86)'; x.fillRect(-100, 180, 200, 100);
      x.fillStyle = 'rgba(244,244,238,0.86)'; x.fillRect(-100, 280, 200, 100);
      x.fillStyle = 'rgba(28,28,34,0.9)'; x.fillRect(-100, 272, 200, 16);
      x.restore();
      x.fillStyle = 'rgba(28,28,34,0.92)'; x.beginPath(); x.arc(0, 280, 30, 0, TAU); x.fill();
      x.fillStyle = 'rgba(246,246,242,0.95)'; x.beginPath(); x.arc(0, 280, 19, 0, TAU); x.fill();
      x.strokeStyle = 'rgba(190,190,196,0.9)'; x.lineWidth = 2; x.beginPath(); x.arc(0, 280, 12, 0, TAU); x.stroke();
      // White lines.
      x.strokeStyle = 'rgba(255,255,255,0.93)'; x.lineWidth = 5;
      x.strokeRect(-660, 16, 1320, 528);
      x.beginPath(); x.moveTo(0, 150); x.lineTo(0, 176); x.moveTo(0, 384); x.lineTo(0, 420); x.stroke();
      x.beginPath(); x.arc(0, 280, 104, 0, TAU); x.stroke();
      x.lineWidth = 3; x.beginPath(); x.arc(0, 280, 96, 0, TAU); x.stroke();
      for (const [cx, cz, a0] of [[-660, 16, 0], [660, 16, PI / 2], [660, 544, PI], [-660, 544, PI * 1.5]]) { x.beginPath(); x.arc(cx, cz, 26, a0, a0 + PI / 2); x.stroke(); }
      x.lineWidth = 4;
      for (let px = -550; px <= 550; px += 110) { if (Math.abs(px) < 240) continue; x.beginPath(); x.moveTo(px, 16); x.lineTo(px, 30); x.moveTo(px, 530); x.lineTo(px, 544); x.stroke(); }
      for (const sd of [-1, 1]) { x.beginPath(); x.moveTo(sd * 330, 270); x.lineTo(sd * 330, 290); x.moveTo(sd * 320, 280); x.lineTo(sd * 340, 280); x.stroke(); }
      // "POKéMON LEAGUE" painted down each half, reading toward the trainer at that end.
      for (const sd of [-1, 1]) {
        x.save(); x.translate(sd * 470, 280); x.rotate(sd * PI / 2);
        x.font = `52px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(255,255,255,0.42)';
        x.fillText('POKéMON LEAGUE', 0, 0);
        x.restore();
      }
      // Scuffs and divots from earlier battles.
      for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(92,70,40,${0.15 + r() * 0.2})`; x.beginPath(); x.ellipse(-640 + r() * 1280, 30 + r() * 500, 3 + r() * 9, 2 + r() * 4, r() * 3, 0, TAU); x.fill(); }
    });
    // The running track round the turf, out to the stands.
    groundDecal(g, api, -1300, 1300, -560, 760, 1024, 520, x => {
      x.fillStyle = '#4e525c'; x.fillRect(-1300, -560, 2600, 1320);
      x.fillStyle = '#a9452f'; rrect(x, -SX + 4, BZ + 4, 2 * SX - 8, NEAR - 40 - BZ, 50); x.fill();
      x.strokeStyle = 'rgba(255,255,255,0.75)'; x.lineWidth = 1.6;
      for (let k = 0; k < 4; k++) { const o = 820 + k * 18; rrect(x, -o, -100 - k * 12, 2 * o, 760 + k * 22, 30 + k * 8); x.stroke(); }
    }, 0.25, true);
  }

  // The Cerulean-style pool: tiled floor, water you wade through, floating platforms, fountain jets now and then.
  function stadiumPool(g, tick, api, G) {
    const floorTex = api.canvas(512, 128, (x, w, h) => {
      x.fillStyle = '#5ab4e6'; x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 1;
      for (let i = 0; i <= w; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); }
      for (let j = 0; j <= h; j += 8) { x.beginPath(); x.moveTo(0, j); x.lineTo(w, j); x.stroke(); }
      x.fillStyle = '#1f4f9a'; for (const j of [h * 0.25, h * 0.5, h * 0.75]) x.fillRect(16, j - 2, w - 32, 4);
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 96), lam('#ffffff', { map: floorTex }));
    floor.rotation.x = -PI / 2; floor.position.set(0, 0.7, 492); floor.receiveShadow = true; g.add(floor);
    const rip = api.canvas(256, 256, (x, w, h) => {
      x.fillStyle = '#7fd0f4'; x.fillRect(0, 0, w, h);
      const r = vrng(7);
      x.strokeStyle = 'rgba(255,255,255,0.55)'; x.lineWidth = 2;
      for (let i = 0; i < 46; i++) {
        const cx = r() * w, cy = r() * h, rr = 10 + r() * 26;
        for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { x.beginPath(); x.arc(cx + ox, cy + oy, rr, PI * (1.1 + r() * 0.3), PI * (1.6 + r() * 0.3)); x.stroke(); }
      }
    });
    rip.wrapS = rip.wrapT = THREE.RepeatWrapping; rip.repeat.set(5, 1.2);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(400, 96), new THREE.MeshPhongMaterial({ color: '#59b8ec', map: rip, transparent: true, opacity: 0.62, shininess: 110, specular: '#ffffff', depthWrite: false }));
    water.rotation.x = -PI / 2; water.position.set(0, 6, 492); water.renderOrder = 2; g.add(water);
    // Fountain jets from the middle of the short sides, arcing toward the centre now and then.
    const per = 20, jets = [[-198, 1], [198, -1]];
    const drops = inst(g, G.ball, basic('#d8f4ff', { transparent: true, opacity: 0.8, depthWrite: false }), jets.length * per);
    tick.push(clock => {
      rip.offset.set(clock * 0.03, Math.sin(clock * 0.4) * 0.04);
      jets.forEach(([x0, dir], j) => {
        const t = (clock + j * 3.5) % 9, on = t < 3.2;
        for (let k = 0; k < per; k++) {
          const u = ((clock * 1.6 + k / per) % 1), s = on ? 2.4 - u * 0.8 : 0.001;
          setI(drops, j * per + k, x0 + dir * u * 118, 9 + Math.sin(u * PI) * 46, 492 + Math.sin(k * 2.3) * 1.5, s, s, s);
        }
      });
      drops.instanceMatrix.needsUpdate = true;
    });
  }

  // The stands: three straight stands (behind and both sides) of NT stepped tiers, concrete towers in the back corners,
  // a roof over the back stand, a low wall on the near side. The crowd does the wave.
  function stadiumStands(K, g, tick, api, G) {
    const seatCols = ['#2b3f78', '#33498a'];
    for (let k = 0; k < NT; k++) {
      const top = BASE + TH * k, zc = BZ - TD * k - TD / 2;
      K.add('box', 0, top / 2, zc, 2 * SX, top, TD, seatCols[k % 2]);
      K.add('box', 0, top - 0.6, BZ - TD * k - 1, 2 * SX, 1.4, 2, '#c9ced8');
      for (const sd of [-1, 1]) {
        const xc = sd * (SX + TD * k + TD / 2);
        K.add('box', xc, top / 2, (BZ + NEAR) / 2, TD, top, NEAR - BZ, seatCols[k % 2]);
        K.add('box', sd * (SX + TD * k + 1), top - 0.6, (BZ + NEAR) / 2, 2, 1.4, NEAR - BZ, '#c9ced8');
      }
      // Aisle steps down the rake.
      for (let ax = -720; ax <= 720; ax += 240) K.add('box', ax, top + 0.4, zc, 14, 1.2, TD, '#9aa0ac');
      for (const sd of [-1, 1]) for (let az = 0; az <= 600; az += 200) K.add('box', sd * (SX + TD * k + TD / 2), top + 0.4, az, TD, 1.2, 14, '#9aa0ac');
    }
    const backZ = BZ - TD * NT, sideX = SX + TD * NT, wallH = BASE + TH * NT + 70;
    K.add('box', 0, wallH / 2, backZ - 8, 2 * sideX + 40, wallH, 16, '#3a4152');
    for (const sd of [-1, 1]) {
      K.add('box', sd * (sideX + 8), (wallH - 40) / 2, (BZ + NEAR) / 2, 16, wallH - 40, NEAR - BZ + 16, '#3a4152');
      // The near end of each side stand.
      K.add('box', sd * (SX + TD * NT / 2), (BASE + TH * NT) / 2, NEAR + 6, TD * NT + 16, BASE + TH * NT, 12, '#3a4152');
      // The corner towers, with a tunnel out to the field.
      const cx = sd * (SX + sideX) / 2, cz = (BZ + backZ) / 2, cw = sideX - SX + 30;
      K.add('box', cx + sd * 15, 110, cz - 15, cw, 220, BZ - backZ + 30, '#565b68');
      K.add('box', cx + sd * 15, 221, cz - 15, cw + 6, 3, BZ - backZ + 36, '#c9ced8');
      K.add('box', sd * (SX + 60), 26, BZ + 0.5, 70, 52, 1, '#15171d');
      K.add('box', sd * (SX - 0.5), 26, BZ - 60, 1, 52, 70, '#15171d');
      for (let i = 0; i < 4; i++) K.add('glow', cx + sd * 15 + (i - 1.5) * 70, 190, BZ + 0.6, 30, 10, 0.6, '#ffe8b0');
    }
    // The roof over the back stand, on ribs from the back wall, with lights along its front edge.
    const roofZ0 = backZ - 16, roofZ1 = BZ - 210;
    K.add('box', 0, wallH + 4, (roofZ0 + roofZ1) / 2, 2 * sideX + 60, 8, roofZ1 - roofZ0, '#d9dde4');
    K.add('box', 0, wallH, roofZ1, 2 * sideX + 60, 18, 5, '#2c3550');
    K.add('glow', 0, wallH - 10, roofZ1 + 1, 2 * sideX + 40, 2, 2, '#fff4d8');
    for (let x = -sideX; x <= sideX; x += 186) K.add('box', x, wallH + 12, (roofZ0 + roofZ1) / 2, 8, 12, roofZ1 - roofZ0, '#aab0bc');
    // The near side: a padded wall in the two teams' colours, TV cameras on the track, and four low rows of seats
    // behind the wall (low enough never to hide the field from the camera).
    K.add('box', 0, 9, NEAR - 34, 2 * SX, 18, 10, '#2c3550');
    for (let k = 0; k < 4; k++) K.add('box', 0, (8 + 10 * k) / 2, NEAR - 28 + 24 * k + 12, 2 * SX, 8 + 10 * k, 24, seatCols[k % 2]);
    K.add('box', 0, 26, NEAR - 28 + 96 + 6, 2 * SX + 20, 52, 12, '#3a4152');
    for (const sd of [-1, 1]) {
      K.add('glow', sd * SX / 2, 18.4, NEAR - 39.2, SX - 20, 1.6, 0.6, sd < 0 ? '#ff6a5a' : '#6a9aff');
      const cx = sd * 330, cz = NEAR - 56;
      for (const a of [0, 2.1, 4.2]) K.add('cyl', cx + Math.cos(a) * 5, 9, cz + Math.sin(a) * 5, 0.8, 20, 0.8, '#222', Math.sin(a) * 0.25, 0, Math.cos(a) * 0.25);
      K.add('box', cx, 22, cz, 10, 8, 18, '#2a2c33'); K.add('cyl', cx, 22, cz - 11, 3, 5, 3, '#111', PI / 2, 0, 0);
    }
    // LED ribbon boards along the front of the stands, scrolling ads.
    const ads = ['POKé BALL', 'POTION', 'GREAT BALL', 'RARE CANDY', 'ULTRA BALL', 'SUPER POTION', 'POKéMON LEAGUE', 'FULL HEAL'];
    const ledPaint = (x, w, h) => {
      x.fillStyle = '#0b0e1a'; x.fillRect(0, 0, w, h);
      const step = w / ads.length;
      ads.forEach((t, i) => {
        const cx = step * i + step / 2;
        x.fillStyle = ['#ff5a4a', '#ffd23a', '#5ab4ff', '#7cff9a'][i % 4]; x.font = `22px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillText(t, cx + 10, h / 2 + 1);
        pokeBall(x, cx - x.measureText(t).width / 2 - 14, h / 2, 11, { shine: false });
      });
    };
    const led = paintTex(api, 2048, 32, ledPaint);
    const ledB = paintTex(api, 2048, 32, ledPaint);
    led.wrapS = THREE.RepeatWrapping; ledB.wrapS = THREE.RepeatWrapping;
    led.repeat.set(1.6, 1); ledB.repeat.set(0.8, 1);
    board(g, led, 2 * SX, BASE - 1, 0, BASE / 2, BZ + 0.6, 0, { glow: true });
    board(g, ledB, NEAR - BZ, BASE - 1, -SX + 0.6, BASE / 2, (BZ + NEAR) / 2, PI / 2, { glow: true });
    board(g, ledB, NEAR - BZ, BASE - 1, SX - 0.6, BASE / 2, (BZ + NEAR) / 2, -PI / 2, { glow: true });
    tick.push(clock => { led.offset.x = clock * 0.05; ledB.offset.x = -clock * 0.05; });

    // ---------- the crowd ----------
    const seats = [];
    const r = vrng(77);
    for (let k = 0; k < NT; k++) {
      const y = BASE + TH * k;
      for (let x = -SX + 14; x < SX - 10; x += 23) {
        const m = ((x + 720) % 240 + 240) % 240;
        if (m < 9 || m > 231 || r() < 0.06) continue;
        seats.push([x + (r() - 0.5) * 4, y, BZ - TD * k - TD * 0.55, 0.3 + 0.4 * (x + SX) / (2 * SX), 2, 0, 1]);
      }
      for (const sd of [-1, 1]) {
        for (let z = BZ + 16; z < NEAR - 10; z += 23) {
          const m = ((z % 200) + 200) % 200;
          if (m < 9 || m > 191 || r() < 0.06) continue;
          const u = sd < 0 ? 0.3 * (NEAR - z) / (NEAR - BZ) : 0.7 + 0.3 * (z - BZ) / (NEAR - BZ);
          seats.push([sd * (SX + TD * k + TD * 0.55), y, z + (r() - 0.5) * 4, u, sd < 0 ? 0 : 1, -sd, 0]);
        }
      }
    }
    for (let k = 0; k < 4; k++) for (let x = -SX + 14; x < SX - 10; x += 23) {
      if (r() < 0.08) continue;
      seats.push([x + (r() - 0.5) * 4, 8 + 10 * k, NEAR - 28 + 24 * k + 11, 1 + 0.12 * (SX - x) / (2 * SX), 2, 0, -1]);
    }
    const n = seats.length;
    const shirts = [['#d9483b', '#e8663f', '#c43a2f', '#f4f0ea', '#f2c230', '#b52a22'], ['#3a6fd9', '#2f55b0', '#5a8ff0', '#f4f0ea', '#f2c230', '#1f3f8f'],
      ['#d9483b', '#3a6fd9', '#f2c230', '#f4f0ea', '#4fae5a', '#8a5ac9', '#2a2433', '#ff8fb0']].map(L => L.map(c => new THREE.Color(c)));
    const skins = ['#f3c9a1', '#d9a57a', '#a8714a', '#6b4229', '#f6d6b8'].map(c => new THREE.Color(c));
    const bodies = inst(g, G.box, lam('#ffffff'), n), heads = inst(g, G.ball, lam('#ffffff'), n), arms = inst(g, G.box, lam('#ffffff'), n * 2);
    const capIdx = [], signIdx = [];
    seats.forEach((s, i) => {
      const sh = shirts[s[4]][Math.floor(hash(i, 3) * shirts[s[4]].length)], sk = skins[Math.floor(hash(i, 7) * 5)];
      bodies.setColorAt(i, sh); heads.setColorAt(i, sk); arms.setColorAt(i * 2, sk); arms.setColorAt(i * 2 + 1, sk);
      const v = hash(i, 11);
      if (v < 0.18) capIdx.push(i); else if (v > 0.93) signIdx.push(i);
    });
    const caps = inst(g, G.cyl, lam('#ffffff'), capIdx.length * 2), signs = inst(g, G.box, lam('#ffffff'), signIdx.length);
    capIdx.forEach((i, k) => { caps.setColorAt(k * 2, CL.set(seats[i][4] === 1 ? BLUE : RED)); caps.setColorAt(k * 2 + 1, CL.set('#f6f6f2')); });
    signIdx.forEach((i, k) => signs.setColorAt(k, CL.set(['#ffd23a', '#ffffff', seats[i][4] === 1 ? '#5a8ff0' : seats[i][4] === 0 ? '#ff6a5a' : '#7cff9a'][k % 3])));
    const lift = new Float32Array(n);
    tick.push(clock => {
      const st = typeof W !== 'undefined' ? W.state : 'place';
      const excite = st === 'over' ? 1.6 : st === 'battle' ? 1 : 0.35;
      const wave = (clock % 22) / 12 - 0.06;
      for (let i = 0; i < n; i++) {
        const s = seats[i], d = Math.abs(s[3] - wave), up = d < 0.05 ? 1 - d / 0.05 : 0;
        const cheer = Math.max(0, Math.sin(clock * 6.5 + i * 1.73)) * excite;
        const stand = Math.max(up, st === 'over' ? 0.8 : 0);
        lift[i] = stand;
        const y = s[1] + stand * 8 + cheer * 2.6;
        setA(bodies, i, s[0], y + 9, s[2], 11, 16 + stand * 4, 8);
        setA(heads, i, s[0], y + 22 + stand * 2, s[2], 5.2, 5.8, 5.2);
        const armUp = Math.max(stand, cheer * hash(i, 5) > 0.72 ? 0.7 : 0);
        for (const sd of [-1, 1]) {
          const ax = s[0] + sd * 7.5 * Math.abs(s[6]), az = s[2] + sd * 7.5 * Math.abs(s[5]);
          if (armUp > 0.05) setA(arms, i * 2 + (sd > 0 ? 1 : 0), ax, y + 24 + stand * 2 + armUp * 4, az, 3, 6 + armUp * 10, 3);
          else setA(arms, i * 2 + (sd > 0 ? 1 : 0), ax, y + 9, az, 3, 12, 3);
        }
      }
      capIdx.forEach((i, k) => {
        const s = seats[i], cheer = Math.max(0, Math.sin(clock * 6.5 + i * 1.73)) * excite, y = s[1] + lift[i] * 8 + cheer * 2.6 + 22 + lift[i] * 2;
        setA(caps, k * 2, s[0], y + 4, s[2], 5.6, 3.4, 5.6);
        setA(caps, k * 2 + 1, s[0] + 4 * s[5], y + 2.6, s[2] + 4 * s[6], 4, 1, 4);
      });
      signIdx.forEach((i, k) => {
        const s = seats[i], cheer = Math.max(0, Math.sin(clock * 6.5 + i * 1.73)) * excite, y = s[1] + lift[i] * 8 + cheer * 2.6;
        setA(signs, k, s[0] + s[5] * 2, y + 40 + Math.sin(clock * 4 + i) * 2, s[2] + s[6] * 2, s[5] ? 2 : 22, 13, s[5] ? 22 : 2);
      });
      bodies.instanceMatrix.needsUpdate = true; heads.instanceMatrix.needsUpdate = true; arms.instanceMatrix.needsUpdate = true;
      caps.instanceMatrix.needsUpdate = true; signs.instanceMatrix.needsUpdate = true;
    });
  }

  // Big screens: one on each corner tower, angled at the field, and the scoreboard on the roof, which shows each team's
  // strength as an HP bar.
  function stadiumScreens(K, g, tick, api) {
    const backZ = BZ - TD * NT, sideX = SX + TD * NT, wallH = BASE + TH * NT + 70;
    const hpBar = (x, X, Y, w, f) => {
      x.fillStyle = '#2a2a2a'; rrect(x, X - 4, Y - 4, w + 8, 24, 10); x.fill();
      x.fillStyle = '#f8f8f0'; rrect(x, X, Y, w, 16, 7); x.fill();
      x.fillStyle = f > 0.5 ? '#48d058' : f > 0.2 ? '#f8c030' : '#f04838';
      if (f > 0.005) { rrect(x, X + 2, Y + 2, Math.max(8, (w - 4) * f), 12, 5); x.fill(); }
    };
    const teamState = () => {
      const out = [{ hp: 0, max: 0, n: 0 }, { hp: 0, max: 0, n: 0 }];
      if (typeof W === 'undefined' || !W.units) return out;
      for (const u of W.units) {
        const t = out[u.home === undefined ? u.team : u.home];
        if (!t) continue;
        t.max += u.t.hp; if (u.alive) { t.hp += Math.max(0, u.hp); t.n++; }
      }
      return out;
    };
    const drawBoard = (x, w, h, clock) => {
      const st = typeof W !== 'undefined' ? W.state : 'place', S = teamState();
      x.fillStyle = '#0c1024'; x.fillRect(0, 0, w, h);
      const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(80,120,255,0.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#f2c230'; x.lineWidth = 6; x.strokeRect(5, 5, w - 10, h - 10);
      label(x, 'POKéMON LEAGUE', w / 2, 34, 30, '#ffd23a', '#1a1a40');
      const names = typeof TEAM !== 'undefined' ? [TEAM[0].name, TEAM[1].name] : ['Red', 'Blue'];
      for (let i = 0; i < 2; i++) {
        const X = i ? w / 2 + 24 : 24, bw = w / 2 - 48, t = S[i], f = t.max ? t.hp / t.max : 1;
        x.fillStyle = i ? '#3a6fd9' : '#d9483b'; rrect(x, X, 70, bw, 104, 14); x.fill();
        label(x, names[i].toUpperCase(), X + bw / 2, 96, 28, '#ffffff', 'rgba(0,0,0,0.35)');
        x.font = `18px ${FONT}`; x.textAlign = 'left'; x.fillStyle = '#ffffff'; x.fillText('HP', X + 14, 135);
        hpBar(x, X + 46, 126, bw - 62, f);
        x.textAlign = 'right'; x.fillText(`× ${t.n}`, X + bw - 14, 162);
      }
      const msg = st === 'over' && typeof W !== 'undefined' ? (W.winner === -1 ? 'DRAW!' : `${names[W.winner].toUpperCase()} WINS!`) : st === 'battle' ? 'BATTLE!' : 'GET READY';
      if (st !== 'battle' || (clock % 1.2) < 0.9) label(x, msg, w / 2, h - 30, 34, st === 'over' ? '#7cff9a' : '#ffffff', '#1a1a40');
    };
    const drawCorner = (x, w, h, clock, sd) => {
      x.fillStyle = '#0c1024'; x.fillRect(0, 0, w, h);
      const mode = Math.floor((clock + (sd > 0 ? 5 : 0)) / 6) % 3;
      if (mode === 0) {
        // A Poké Ball spinning, then popping open with a flash.
        const t = clock % 6, open = t > 4 ? Math.min(1, (t - 4) * 2) : 0, sq = Math.abs(Math.cos(t * 2));
        const R = 70;
        x.save(); x.translate(w / 2, h / 2 + 10); x.scale(open ? 1 : 0.35 + sq * 0.65, 1);
        if (open) {
          x.fillStyle = `rgba(255,255,255,${0.8 * open})`; x.beginPath(); x.arc(0, 0, R * (1 + open), 0, TAU); x.fill();
          x.translate(0, -open * 30);
        }
        pokeBall(x, 0, 0, R);
        x.restore();
        label(x, open ? 'GO!' : 'BATTLE!', w / 2, 34, 34, '#ffd23a', '#1a1a40');
      } else if (mode === 1) {
        // Type emblems flashing in turn.
        const kinds = [['fire', '#f0603a'], ['water', '#3d9ae8'], ['grass', '#4fbe5a'], ['electric', '#f8d030']];
        kinds.forEach(([k, c], i) => {
          const on = Math.floor(clock * 2) % 4 === i;
          x.fillStyle = on ? c : 'rgba(255,255,255,0.08)'; rrect(x, 20 + i * (w - 40) / 4, 70, (w - 40) / 4 - 12, 120, 14); x.fill();
          emblem(x, k, 20 + i * (w - 40) / 4 + ((w - 40) / 4 - 12) / 2, 130, 36, on ? '#ffffff' : c);
        });
        label(x, 'WHO WILL WIN?', w / 2, 34, 32, '#ffffff', '#1a1a40');
      } else {
        // The two trainers' colours with VS between them.
        x.fillStyle = '#d9483b'; x.beginPath(); x.moveTo(0, 0); x.lineTo(w * 0.56, 0); x.lineTo(w * 0.44, h); x.lineTo(0, h); x.fill();
        x.fillStyle = '#3a6fd9'; x.beginPath(); x.moveTo(w * 0.56, 0); x.lineTo(w, 0); x.lineTo(w, h); x.lineTo(w * 0.44, h); x.fill();
        const k = 1 + Math.sin(clock * 6) * 0.08;
        x.save(); x.translate(w / 2, h / 2); x.scale(k, k); label(x, 'VS', 0, 0, 90, '#ffd23a', '#1a1a40'); x.restore();
        pokeBall(x, w * 0.2, h / 2, 46); pokeBall(x, w * 0.8, h / 2, 46);
      }
      x.strokeStyle = '#f2c230'; x.lineWidth = 6; x.strokeRect(5, 5, w - 10, h - 10);
    };
    const screens = [];
    const mk = (w, h, cw, ch, x, y, z, ry, draw) => {
      const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      const tex = new THREE.CanvasTexture(c);
      draw(c.getContext('2d'), cw, ch, 0);
      const m = board(g, tex, w, h, x, y, z, ry, { glow: true });
      screens.push({ c, tex, draw, last: -1 });
      K.add('box', x - Math.sin(ry) * 4, y, z - Math.cos(ry) * 4, w + 14, h + 14, 6, '#1d2030', 0, ry, 0);
      return m;
    };
    for (const sd of [-1, 1]) {
      const x = sd * 1090, z = (BZ + backZ) / 2 - 10, ry = Math.atan2(-x, 280 - z);
      mk(300, 168, 512, 288, x, 236 + 100, z, ry, (c, w, h, t) => drawCorner(c, w, h, t, sd));
      for (const o of [-110, 110]) K.add('box', x + Math.cos(ry) * o, 236, z - Math.sin(ry) * o, 10, 40, 10, '#2b2f3a');
    }
    mk(440, 200, 640, 290, 0, wallH + 128, backZ + 30, 0, drawBoard);
    for (const o of [-170, 170]) K.add('box', o, wallH + 20, backZ + 24, 12, 40, 12, '#2b2f3a');
    tick.push(clock => {
      for (const s of screens) {
        if (clock - s.last < 0.15 && clock >= s.last) continue;
        s.last = clock;
        s.draw(s.c.getContext('2d'), s.c.width, s.c.height, clock);
        s.tex.needsUpdate = true;
      }
    });
  }

  // Floodlight towers in the four corners, with a glow round each bank of lamps and faint beams onto the field.
  function stadiumLights(K, g, tick, G) {
    const glowTex = new THREE.CanvasTexture((() => {
      const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
      const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,250,230,1)'); gr.addColorStop(0.25, 'rgba(255,240,200,0.55)'); gr.addColorStop(1, 'rgba(255,230,180,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return c;
    })());
    const towers = [[-1460, -760], [1460, -760], [-1460, 1080], [1460, 1080]];
    const beams = [];
    for (const [tx, tz] of towers) {
      const H = 660, ry = Math.atan2(-tx, 280 - tz);
      K.add('cyl', tx, H / 2, tz, 9, H, 9, '#6a7080');
      for (let k = 0; k < 10; k++) K.add('box', tx, 40 + k * 62, tz, 30, 3, 3, '#7a8090', 0, ry + (k % 2 ? 0.8 : -0.8), 0);
      K.add('box', tx, 6, tz, 50, 12, 50, '#4a4f5c');
      // The lamp bank, tilted toward the field.
      const fx = Math.sin(ry), fz = Math.cos(ry), px = tx + fx * 10, pz = tz + fz * 10;
      K.add('box', px, H + 40, pz, 230, 120, 10, '#2b2f3a', 0, ry, 0);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) {
        const ox = (i - 2.5) * 36, oy = (j - 1) * 34, c = Math.cos(ry), s = Math.sin(ry);
        K.add('glowBall', px + ox * c + fx * 6, H + 40 + oy, pz - ox * s + fz * 6, 13, 13, 5, '#fffbe8');
      }
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#fff2d0', ...ADD, fog: false }));
      sp.position.set(px + fx * 20, H + 40, pz + fz * 20); sp.scale.set(520, 380, 1);
      g.add(sp);
      // A faint beam onto the field.
      const tgt = new THREE.Vector3(tx * 0.25, 0, 280 + (tz > 0 ? 80 : -60)), from = new THREE.Vector3(px, H + 30, pz);
      const len = from.distanceTo(tgt);
      const geo = new THREE.CylinderGeometry(30, 260, len, 20, 1, true); geo.translate(0, -len / 2, 0);
      const mat = new THREE.MeshBasicMaterial({ color: '#fff0c8', ...ADD, opacity: 0.045, side: THREE.DoubleSide, fog: false });
      const beam = new THREE.Mesh(geo, mat);
      beam.position.copy(from);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), tgt.clone().sub(from).normalize());
      g.add(beam); beams.push(mat);
    }
    // Lamp banks along the front of the roof and along the top of the side stands, aimed at the field.
    const backZ = BZ - TD * NT, sideX = SX + TD * NT, wallH = BASE + TH * NT + 70, roofZ1 = BZ - 210;
    const bank = (x, y, z, ry) => {
      const c = Math.cos(ry), s = Math.sin(ry);
      K.add('box', x, y, z, 64, 26, 8, '#2b2f3a', 0, ry, 0);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) K.add('glowBall', x + (i - 1.5) * 14 * c + s * 4.5, y + (j - 0.5) * 11, z - (i - 1.5) * 14 * s + c * 4.5, 5.5, 5.5, 2, '#fffbe8');
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#fff2d0', ...ADD, fog: false }));
      sp.position.set(x + s * 10, y, z + c * 10); sp.scale.set(150, 110, 1); g.add(sp);
    };
    for (let x = -sideX + 60; x <= sideX - 60; x += 150) bank(x, wallH + 26, roofZ1 + 2, 0);
    for (const sd of [-1, 1]) for (let z = -60; z <= 620; z += 170) bank(sd * (sideX - 4), wallH - 40 + 16, z, -sd * PI / 2);
    void backZ;
    tick.push(clock => { beams.forEach((m, i) => { m.opacity = 0.04 + Math.sin(clock * 0.7 + i * 1.3) * 0.008; }); });
  }

  // Banners hanging from the roof: type emblems and Poké Balls.
  function stadiumBanners(g, tick, api) {
    const backZ = BZ - TD * NT, wallH = BASE + TH * NT + 70, roofZ1 = BZ - 210;
    const kinds = [['fire', '#e8582f', '#ffd9b0'], ['water', '#2f7fd8', '#d8f0ff'], ['ball', RED, ''], ['grass', '#3f9e4a', '#e0ffd0'], ['electric', '#f2c230', '#fff8d0']];
    const texs = kinds.map(([k, bg, fg]) => paintTex(api, 128, 192, (x, w, h) => {
      x.fillStyle = k === 'ball' ? '#1e2a5a' : bg; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(0, 0, w, 10); x.fillRect(0, h - 26, w, 4);
      for (let i = 0; i < 5; i++) { x.fillStyle = k === 'ball' ? '#1e2a5a' : bg; x.beginPath(); x.moveTo(i * w / 5, h); x.lineTo((i + 0.5) * w / 5, h - 16); x.lineTo((i + 1) * w / 5, h); x.fill(); }
      if (k === 'ball') pokeBall(x, w / 2, h * 0.44, 46);
      else emblem(x, k, w / 2, h * 0.44, 46, fg);
    }));
    const list = [];
    let i = 0;
    for (let x = -780; x <= 780; x += 195, i++) list.push([texs[i % texs.length], x, wallH - 14, roofZ1 + 4, 70, 106, 0, i * 0.9]);
    for (const sd of [-1, 1]) for (let z = -40; z <= 560; z += 150, i++) list.push([texs[(i * 2) % texs.length], sd * (SX + TD * NT - 2), wallH - 44, z, 56, 86, -sd * PI / 2, i * 1.3]);
    banners(g, tick, list);
    void backZ;
  }

  // A Poké Ball blimp circling high over the stadium.
  function blimp(g, tick, G) {
    const grp = new THREE.Group();
    const top = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 12, 0, TAU, 0, PI / 2), lam(RED));
    const bot = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 12, 0, TAU, PI / 2, PI / 2), lam('#f4f4f0'));
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.012, 1.012, 0.09, 28, 1, true), lam(INK, { side: THREE.DoubleSide }));
    for (const m of [top, bot, band]) { m.scale.set(170, 62, 62); grp.add(m); }
    for (const sd of [-1, 1]) {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 4, 20), lam('#f4f4f0')); btn.rotation.x = PI / 2; btn.position.set(0, 0, sd * 61); grp.add(btn);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(15, 3, 6, 20), lam(INK)); ring.position.set(0, 0, sd * 61.5); grp.add(ring);
    }
    for (const [ry, rz] of [[0, 0], [0, PI / 2]]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(46, 2, 70), lam(RED)); fin.position.set(-150, 0, 0); fin.rotation.set(rz, ry, 0); grp.add(fin);
    }
    const gond = new THREE.Mesh(new THREE.BoxGeometry(50, 14, 18), lam('#3a3f4c')); gond.position.set(10, -66, 0); grp.add(gond);
    const blink = new THREE.Mesh(G.ball, basic('#ff4040')); blink.scale.set(4, 4, 4); blink.position.set(0, 64, 0); grp.add(blink);
    grp.traverse(o => { o.castShadow = false; });
    g.add(grp);
    tick.push(clock => {
      const a = clock * 0.025;
      grp.position.set(Math.cos(a) * 1900, 860 + Math.sin(clock * 0.3) * 12, -500 + Math.sin(a) * 700);
      grp.rotation.y = -a - PI / 2 + Math.atan2(0, 1);
      blink.visible = (clock % 1.4) < 0.25;
    });
  }

  // Fireworks over the back of the stadium; a big show once the battle is won.
  function fireworks(g, tick, G) {
    const slots = [[-700, -1100], [0, -1250], [700, -1100], [-1500, -700], [1500, -700]], per = 34;
    const sparks = inst(g, G.ball, basic('#ffffff', { ...ADD, fog: false }), slots.length * per);
    const trails = inst(g, G.ball, basic('#ffe0a0', { ...ADD, fog: false }), slots.length);
    const pal = ['#ff5a4a', '#ffd23a', '#5ab4ff', '#7cff9a', '#ff8fd8', '#ffffff'];
    const dirs = Array.from({ length: per }, (_, k) => { const y = 1 - (k + 0.5) / per * 2, r = Math.sqrt(1 - y * y), a = k * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
    for (let i = 0; i < slots.length * per; i++) sparks.setColorAt(i, CL.set('#ffffff'));
    let lastCycle = slots.map(() => -1);
    tick.push(clock => {
      const over = typeof W !== 'undefined' && W.state === 'over';
      slots.forEach(([sx, sz], j) => {
        const period = over ? 2.2 + j * 0.3 : 7 + j * 1.7, t = (clock + j * 2.9) % period, cyc = Math.floor((clock + j * 2.9) / period);
        if (cyc !== lastCycle[j]) {
          lastCycle[j] = cyc;
          const c = CL.set(pal[(cyc * 3 + j) % pal.length]);
          for (let k = 0; k < per; k++) sparks.setColorAt(j * per + k, c);
          sparks.instanceColor.needsUpdate = true;
        }
        const peak = 760 + hash(cyc, j) * 260, rise = 1.1;
        if (t < rise) {
          setI(trails, j, sx, 300 + (peak - 300) * (t / rise), sz, 7, 14, 7);
          for (let k = 0; k < per; k++) setI(sparks, j * per + k, 0, -9999, 0, 0.001, 0.001, 0.001);
        } else {
          setI(trails, j, 0, -9999, 0, 0.001, 0.001, 0.001);
          const u = t - rise, R0 = 200 * (1 - Math.exp(-u * 2.2)), fade = Math.max(0, 1 - u / 2.2), s = 7 * fade + 0.001;
          for (let k = 0; k < per; k++) {
            const d = dirs[k];
            setI(sparks, j * per + k, sx + d[0] * R0, peak + d[1] * R0 - u * u * 40, sz + d[2] * R0, s, s, s);
          }
        }
      });
      sparks.instanceMatrix.needsUpdate = true; trails.instanceMatrix.needsUpdate = true;
    });
  }

  DISTRICT_PROPS.pk_stadium = (K, g, L, env, rnd, tick, api) => {
    const G = makeGeos();
    stadiumLines(g, api);
    stadiumPool(g, tick, api, G);
    stadiumStands(K, g, tick, api, G);
    stadiumScreens(K, g, tick, api);
    stadiumLights(K, g, tick, G);
    stadiumBanners(g, tick, api);
    blimp(g, tick, G);
    fireworks(g, tick, G);
    // Mountains on the horizon, dark against the dusk.
    for (const [x, z, s, h] of [[-3200, -5200, 1500, 1100], [-1200, -6000, 1900, 1500], [1400, -5600, 1700, 1250], [3600, -4600, 1400, 900], [-4600, -2600, 1300, 800], [4800, -1800, 1200, 760]]) {
      K.add('cone', x, -20, z, s, h, s, '#3d3456');
      K.add('cone', x, h * 0.72 - 20, z, s * 0.28, h * 0.29, s * 0.28, '#d8d2e8');
    }
  };

  // ======================================================================
  // ---------- Forest Route ----------
  // ======================================================================
  // The route's centre line, point-symmetric about (0, 280): it crosses the pond on the footbridge.
  const ROUTE = [[-960, 412], [-820, 420], [-560, 440], [-330, 380], [-180, 280], [180, 280], [330, 180], [560, 120], [820, 140], [960, 148]];
  // Tall grass: [x, z, half-width, half-depth], point-symmetric.
  const GRASS_RED = [[-360, 298, 92, 46], [-118, 498, 74, 36], [-160, 58, 92, 40], [-620, 72, 84, 50], [-560, 532, 96, 26], [-700, 352, 40, 50]];
  const GRASS = GRASS_RED.concat(GRASS_RED.map(([x, z, a, b]) => [-x, FIELD_Z - z, a, b]));
  const POND = [0, 280, 140, 88];
  function routePath(x, pts, w) {
    x.beginPath(); x.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      x.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
    }
    x.lineWidth = w; x.stroke();
  }

  // ---------- blocks ----------
  const DIRT = '#8d6a40', DIRT_D = '#6e5030', GRASS_TOP = '#62ab45', GRASS_L = '#7cc35a';
  BLOCK_STYLES.pk_ledge = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    K.add('box', cx, (h - 5) / 2, cz, w, h - 5, d, DIRT);
    K.add('box', cx, h - 2.5, cz, w + 1.5, 5, d + 1.5, GRASS_TOP);
    for (const y of [9, 21, 31]) K.add('box', cx, y, cz, w + 0.8, 1.6, d + 0.8, DIRT_D);
    // The ledge lips along the faces that look onto the field: a rounded grassy lip, pebbles at the foot.
    const faces = [];
    if (Math.abs(x0) < FIELD_X) faces.push(['x', x0, -1]);
    if (Math.abs(x1) < FIELD_X) faces.push(['x', x1, 1]);
    if (z0 > 0 && z0 < FIELD_Z) faces.push(['z', z0, -1]);
    if (z1 > 0 && z1 < FIELD_Z) faces.push(['z', z1, 1]);
    for (const [ax, at, sd] of faces) {
      const a0 = ax === 'x' ? Math.max(z0, -20) : Math.max(x0, -FIELD_X - 10), a1 = ax === 'x' ? Math.min(z1, FIELD_Z + 20) : Math.min(x1, FIELD_X + 10), len = a1 - a0, mid = (a0 + a1) / 2;
      if (ax === 'x') {
        K.add('cyl', at, h - 2, mid, 4.5, len, 4.5, GRASS_L, PI / 2, 0, 0);
        K.add('box', at + sd * 1, h * 0.5, mid, 2, h * 0.84, len, '#a07a4a');
      } else {
        K.add('cyl', mid, h - 2, at, 4.5, len, 4.5, GRASS_L, 0, 0, PI / 2);
        K.add('box', mid, h * 0.5, at + sd * 1, len, h * 0.84, 2, '#a07a4a');
      }
      for (let s = a0 + 12; s < a1; s += 22 + hash(s, at) * 20) {
        const v = hash(at, s), r = 3 + v * 5, px = ax === 'x' ? at + sd * (2 + v * 4) : s, pz = ax === 'x' ? s : at + sd * (2 + v * 4);
        K.add('rock', px, r * 0.4, pz, r * 1.3, r, r, ['#9a9284', '#b2aa9a', '#857d70'][Math.floor(v * 3)], v * 3, v * 5, 0);
        // Roots and stones in the face.
        if (v > 0.55) K.add('rock', ax === 'x' ? at + sd * 0.8 : s, 6 + v * 22, ax === 'x' ? s : at + sd * 0.8, 5 + v * 4, 3 + v * 3, 5, '#9a8a70', v, v * 2, 0);
      }
    }
    // Flowers and little tufts on top.
    for (let i = 0; i < Math.floor(w * d / 1400); i++) {
      const px = x0 + 10 + hash(i, x0) * (w - 20), pz = z0 + 10 + hash(z0, i) * (d - 20);
      if (Math.abs(px) > FIELD_X + 60) continue;
      if (i % 3) K.add('sphere', px, h + 1.2, pz, 2.2, 1.6, 2.2, ['#ffffff', '#ffd23a', '#ff8fb0', '#ff6a4a'][i % 4]);
      else K.add('cone', px, h, pz, 3, 7 + hash(i, 3) * 5, 3, '#4c9a38');
    }
  };
  BLOCK_STYLES.pk_steps = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    K.add('box', cx, h / 2, cz, w, h, d, '#a89f8e');
    K.add('box', cx, h - 1, cz, w + 1, 2, d + 1, '#bdb4a2');
    for (let i = 0; i < 4; i++) K.add('box', x0 + (i + 0.5) * w / 4, h + 0.1, cz, w / 4 - 2, 0.4, d - 2, i % 2 ? '#c8bfac' : '#b4ab98');
  };
  const BERRIES = ['#3f6fd8', '#e0393e', '#f07ab0', '#f2d23a'];
  BLOCK_STYLES.pk_berry = (K, b) => {
    const [x0, x1, z0, z1] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, v = hash(cx, cz), berry = BERRIES[Math.floor(v * 4)];
    // Soft soil, the trunk, a round crown hung with berries, a few fallen in the grass.
    K.add('box', cx, 0.6, cz, 40, 1.2, 40, '#5e4228');
    K.add('cyl', cx, 24, cz, 6, 48, 6, '#7a5230');
    K.add('cyl', cx + 8, 42, cz, 2.5, 20, 2.5, '#7a5230', 0, 0, -0.7); K.add('cyl', cx - 8, 44, cz + 3, 2.5, 20, 2.5, '#7a5230', 0.3, 0, 0.7);
    K.add('sphere', cx, 64, cz, 34, 24, 34, '#3f8f3e');
    for (let k = 0; k < 5; k++) { const a = k * 1.26 + v; K.add('sphere', cx + Math.cos(a) * 20, 58 + (k % 2) * 10, cz + Math.sin(a) * 20, 18, 15, 18, k % 2 ? '#4aa046' : '#368536'); }
    K.add('sphere', cx, 80, cz, 20, 12, 20, '#52a84a');
    for (let k = 0; k < 16; k++) {
      const a = k * 2.399 + v * 3, e = 0.15 + (k % 4) * 0.22, rr = 30 + (k % 3) * 3;
      K.add('sphere', cx + Math.cos(a) * rr * Math.cos(e), 60 + Math.sin(e) * 22, cz + Math.sin(a) * rr * Math.cos(e), 3.6, 4, 3.6, berry);
    }
    for (let k = 0; k < 3; k++) K.add('sphere', cx + (hash(k, cx) - 0.5) * 50, 2.5, cz + 16 + hash(cz, k) * 14, 3, 3, 3, berry);
  };
  BLOCK_STYLES.pk_cut = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, v = hash(cx, cz);
    K.add('cyl', cx - 2, 7, cz, 2.2, 14, 2.2, '#6e4a2c', 0, 0, 0.18); K.add('cyl', cx + 2, 7, cz, 2.2, 14, 2.2, '#6e4a2c', 0, 0, -0.18);
    K.add('sphere', cx, 22, cz, w * 0.56, 12, w * 0.56, '#2f7a38');
    K.add('cone', cx, 18, cz, w * 0.5, h - 16, w * 0.5, '#3a8a3e', 0, v * 3, 0);
    K.add('cone', cx, 30, cz, w * 0.36, h - 28, w * 0.36, '#46a046', 0, v * 2, 0);
    K.add('sphere', cx + 3, 34, cz + 4, 5, 4, 5, '#5cb452');
  };
  BLOCK_STYLES.pk_rock = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, v = hash(cx, cz);
    K.add('rock', cx, h * 0.45, cz, w * 0.58, h * 0.6, d * 0.58, ['#9a9488', '#a8a294', '#8c867a'][Math.floor(v * 3)], v * 2, v * 4, 0);
    K.add('rock', cx + w * 0.35, h * 0.2, cz + d * 0.3, w * 0.25, h * 0.3, d * 0.22, '#b2ac9e', v, 2, 0);
    K.add('sphere', cx - w * 0.1, h * 0.9, cz - d * 0.1, w * 0.3, 2.4, d * 0.26, '#5f9a42');
  };
  BLOCK_STYLES.pk_bridge = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cz = (z0 + z1) / 2, d = z1 - z0;
    for (let x = x0 + 4; x < x1; x += 8.4) K.add('box', x, h - 1.4, cz + (hash(x, 1) - 0.5) * 1.5, 7.6, 2.8, d + 4, ['#a8784a', '#9a6c40', '#b4844f'][Math.floor(hash(x, 2) * 3)]);
    for (const zz of [z0 + 3, z1 - 3]) K.add('box', (x0 + x1) / 2, h - 4.4, zz, x1 - x0, 3.2, 3.2, '#6e4a2c');
    for (let x = x0 + 8; x <= x1 - 8; x += 54) for (const zz of [z0 - 1, z1 + 1]) {
      K.add('cyl', x, h + 1, zz, 2, 22, 2, '#6e4a2c');
      K.add('cyl', x, h + 11.5, zz, 2.6, 1.2, 2.6, '#5a3c22');
    }
    for (const zz of [z0 - 1, z1 + 1]) K.add('box', (x0 + x1) / 2, h + 10, zz, x1 - x0 - 12, 2, 2, '#8a5e36');
  };

  GROUND_PAINT.pk_route = (x, w, h, r) => {
    x.fillStyle = '#6aa948'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      x.fillStyle = r() < 0.5 ? `rgba(60,120,40,${0.12 + r() * 0.18})` : `rgba(150,200,90,${0.1 + r() * 0.15})`;
      x.beginPath(); x.ellipse(r() * w, r() * h, 4 + r() * 18, 3 + r() * 10, r() * 3, 0, TAU); x.fill();
    }
    for (let i = 0; i < 1600; i++) { x.fillStyle = r() < 0.5 ? 'rgba(40,90,30,0.25)' : 'rgba(190,230,130,0.22)'; x.fillRect(r() * w, r() * h, 1, 1.6); }
  };

  // The route, the flowers, the tall-grass beds, the pond's muddy shore.
  function forestDecal(g, api) {
    fieldDecal(g, api, x => {
      const r = vrng(53);
      // Patchy darker and lighter grass.
      for (let i = 0; i < 160; i++) {
        x.fillStyle = r() < 0.5 ? `rgba(48,110,36,${0.08 + r() * 0.12})` : `rgba(170,214,110,${0.08 + r() * 0.12})`;
        x.beginPath(); x.ellipse(-800 + r() * 1600, -80 + r() * 720, 20 + r() * 60, 12 + r() * 30, r() * 3, 0, TAU); x.fill();
      }
      // Tall-grass beds: dark, dense.
      for (const [cx, cz, a, b] of GRASS) {
        x.fillStyle = 'rgba(38,92,34,0.85)'; rrect(x, cx - a - 6, cz - b - 6, 2 * a + 12, 2 * b + 12, 18); x.fill();
        x.fillStyle = 'rgba(30,76,28,0.7)'; rrect(x, cx - a, cz - b, 2 * a, 2 * b, 14); x.fill();
      }
      // The pond's shore: mud, then the bed seen through the water.
      const [px, pz, prx, prz] = POND;
      x.fillStyle = '#8a7448'; x.beginPath(); x.ellipse(px, pz, prx + 16, prz + 13, 0, 0, TAU); x.fill();
      x.fillStyle = '#6e5a38'; x.beginPath(); x.ellipse(px, pz, prx + 5, prz + 4, 0, 0, TAU); x.fill();
      x.fillStyle = '#35566a'; x.beginPath(); x.ellipse(px, pz, prx - 4, prz - 4, 0, 0, TAU); x.fill();
      x.fillStyle = '#26404f'; x.beginPath(); x.ellipse(px, pz, prx * 0.6, prz * 0.55, 0, 0, TAU); x.fill();
      // The route: a worn dirt path with soft edges, pebbles, footprints, and the branch to the Pokémon Center.
      x.lineCap = 'round'; x.lineJoin = 'round';
      const branch = [[330, 180], [430, 120], [470, 30], [470, -100]];
      for (const [pts, ww] of [[ROUTE, 1], [branch, 0.62]]) {
        x.strokeStyle = 'rgba(122,96,58,0.55)'; routePath(x, pts, 82 * ww);
        x.strokeStyle = '#c8a26a'; routePath(x, pts, 66 * ww);
        x.strokeStyle = 'rgba(214,184,132,0.8)'; routePath(x, pts, 34 * ww);
      }
      for (let i = 0; i < 900; i++) {
        const t = r(), k = Math.min(ROUTE.length - 2, Math.floor(t * (ROUTE.length - 1))), f = t * (ROUTE.length - 1) - k;
        const ax = ROUTE[k][0] + (ROUTE[k + 1][0] - ROUTE[k][0]) * f, az = ROUTE[k][1] + (ROUTE[k + 1][1] - ROUTE[k][1]) * f;
        x.fillStyle = ['rgba(150,124,86,0.7)', 'rgba(230,210,170,0.6)', 'rgba(120,98,66,0.6)'][i % 3];
        x.fillRect(ax + (r() - 0.5) * 60, az + (r() - 0.5) * 50, 1.5 + r() * 2.5, 1.2 + r() * 2);
      }
      // Flowers in clumps.
      for (let i = 0; i < 90; i++) {
        const cx = -790 + r() * 1580, cz = -80 + r() * 720, col = ['#ffffff', '#ffd23a', '#ff8fb0', '#ff6a4a', '#b8a0ff'][i % 5];
        for (let k = 0; k < 7; k++) { x.fillStyle = col; x.beginPath(); x.arc(cx + (r() - 0.5) * 22, cz + (r() - 0.5) * 16, 1.6 + r() * 1.4, 0, TAU); x.fill(); }
      }
    });
    // The path up to the Pokémon Center's door, and the plaza in front of it.
    groundDecal(g, api, 300, 900, -380, -86, 512, 256, x => {
      x.lineCap = 'round';
      x.fillStyle = 'rgba(200,190,170,0.95)'; rrect(x, 380, -192, 420, 72, 14); x.fill();
      x.strokeStyle = 'rgba(150,140,120,0.6)'; x.lineWidth = 1;
      for (let px = 390; px < 800; px += 14) { x.beginPath(); x.moveTo(px, -192); x.lineTo(px, -120); x.stroke(); }
      x.strokeStyle = '#c8a26a'; x.lineWidth = 40; x.beginPath(); x.moveTo(470, -86); x.lineTo(470, -124); x.stroke();
    }, 0.55);
  }

  // The pond: water you wade through, lily pads, reeds, and a fish that leaps out now and then.
  function forestPond(K, g, tick, api, G) {
    const [px, pz, rx, rz] = POND;
    const rip = api.canvas(256, 256, (x, w, h) => {
      x.fillStyle = '#4f9fd0'; x.fillRect(0, 0, w, h);
      const r = vrng(19);
      x.strokeStyle = 'rgba(255,255,255,0.4)'; x.lineWidth = 1.6;
      for (let i = 0; i < 40; i++) {
        const cx = r() * w, cy = r() * h, rr = 8 + r() * 22;
        for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { x.beginPath(); x.arc(cx + ox, cy + oy, rr, PI * (1.1 + r() * 0.3), PI * (1.6 + r() * 0.3)); x.stroke(); }
      }
    });
    rip.wrapS = rip.wrapT = THREE.RepeatWrapping; rip.repeat.set(3, 2);
    const water = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshPhongMaterial({ color: '#4a9ccc', map: rip, transparent: true, opacity: 0.72, shininess: 100, specular: '#ffffff', depthWrite: false }));
    water.rotation.x = -PI / 2; water.scale.set(rx, rz, 1); water.position.set(px, 4, pz); water.renderOrder = 2; g.add(water);
    // Stones and reeds round the shore (low, so nothing hides the fight).
    const reeds = [];
    for (let i = 0; i < 46; i++) {
      const a = i / 46 * TAU + hash(i, 1) * 0.1, cs = Math.cos(a), sn = Math.sin(a);
      if (Math.abs(sn) < 0.42 && i % 2) continue;                 // leave the banks by the bridge clear
      const ex = px + cs * (rx + 4), ez = pz + sn * (rz + 4);
      if (Math.abs(ez - 280) < 22 && Math.abs(ex) > 100) continue;
      if (i % 3 === 0) K.add('rock', ex + cs * 6, 2, ez + sn * 6, 5 + hash(i, 2) * 5, 3.5, 4 + hash(i, 3) * 4, ['#9a9488', '#b2ac9e', '#857f72'][i % 3], i, i * 2, 0);
      else for (let k = 0; k < 4; k++) reeds.push([ex + (hash(i, k) - 0.5) * 12, ez + (hash(k, i) - 0.5) * 10, 16 + hash(i * k, 5) * 16, i * 0.7 + k]);
    }
    const reedM = inst(g, G.cone, lam('#5a8a3a'), reeds.length, true), tops = inst(g, G.cyl, lam('#6e4a2c'), reeds.length);
    // Lily pads, a few with a flower.
    const pads = [];
    for (let i = 0; i < 16; i++) {
      const a = hash(i, 9) * TAU, d = 0.3 + hash(9, i) * 0.6, x = px + Math.cos(a) * rx * d, z = pz + Math.sin(a) * rz * d;
      if (Math.abs(z - 280) < 26) continue;
      pads.push([x, z, 7 + hash(i, 4) * 6, a, i % 4 === 0]);
    }
    const padGeo = new THREE.CircleGeometry(1, 14, 0.35, TAU - 0.7); padGeo.rotateX(-PI / 2);
    const padM = inst(g, padGeo, lam('#3f8f36', { side: THREE.DoubleSide }), pads.length);
    const flowers = inst(g, G.cone, lam('#ff9ac8'), pads.length);
    // The fish that leaps: an orange body, a yellow fin and tail, a splash ring where it goes back in.
    const fish = new THREE.Group();
    const fb = new THREE.Mesh(G.sphere, lam('#f07a2a')); fb.scale.set(12, 9, 5); fish.add(fb);
    const fbl = new THREE.Mesh(G.sphere, lam('#f6e2c0')); fbl.scale.set(9, 5, 4.6); fbl.position.set(1, -3, 0); fish.add(fbl);
    const ft = new THREE.Mesh(G.cone, lam('#f2c94a')); ft.scale.set(6, 9, 2); ft.rotation.z = PI / 2; ft.position.set(-9, 0, 0); fish.add(ft);
    const fd = new THREE.Mesh(G.cone, lam('#f2c94a')); fd.scale.set(5, 8, 1.4); fd.position.set(0, 7, 0); fish.add(fd);
    for (const sd of [-1, 1]) { const e = new THREE.Mesh(G.ball, basic('#ffffff')); e.scale.set(2.4, 2.4, 1.6); e.position.set(7, 2, sd * 4.2); fish.add(e); const pu = new THREE.Mesh(G.ball, basic('#111')); pu.scale.set(1, 1, 1); pu.position.set(7.8, 2, sd * 5.4); fish.add(pu); }
    fish.visible = false; g.add(fish);
    const ringGeo = new THREE.RingGeometry(0.8, 1, 28); ringGeo.rotateX(-PI / 2);
    const ringMat = basic('#e8f6ff', { transparent: true, opacity: 0.7, depthWrite: false });
    const rings = [0, 1, 2].map(() => { const m = new THREE.Mesh(ringGeo, ringMat.clone()); m.visible = false; m.renderOrder = 3; g.add(m); return m; });
    tick.push(clock => {
      rip.offset.set(clock * 0.012, clock * 0.008);
      reeds.forEach(([x, z, hh, ph], i) => {
        const sw = Math.sin(clock * 1.7 + ph) * 0.12;
        setI(reedM, i, x, 0, z, 1.3, hh, 1.3, sw * 0.5, 0, sw);
        setI(tops, i, x + Math.sin(sw) * hh * 0.82, hh * 0.78, z, 1.6, 6, 1.6, sw * 0.5, 0, sw);
      });
      reedM.instanceMatrix.needsUpdate = true; tops.instanceMatrix.needsUpdate = true;
      pads.forEach(([x, z, s, a, fl], i) => {
        const bob = Math.sin(clock * 1.1 + i) * 0.25;
        setI(padM, i, x + Math.sin(clock * 0.2 + i) * 2, 4.3 + bob, z, s, 1, s, 0, a + Math.sin(clock * 0.15 + i) * 0.3, 0);
        setI(flowers, i, x + Math.sin(clock * 0.2 + i) * 2, fl ? 4.4 + bob : -50, z, 3, 4, 3);
      });
      padM.instanceMatrix.needsUpdate = true; flowers.instanceMatrix.needsUpdate = true;
      // A leap every 7 seconds, somewhere away from the bridge.
      const cyc = Math.floor(clock / 7), t = clock % 7, a = hash(cyc, 3) * TAU, d = 0.35 + hash(3, cyc) * 0.4;
      const sx = px + Math.cos(a) * rx * d, sz = pz + (Math.abs(Math.sin(a)) < 0.3 ? (Math.sin(a) < 0 ? -0.5 : 0.5) : Math.sin(a)) * rz * d, dir = hash(cyc, 8) < 0.5 ? -1 : 1;
      if (t < 1.1) {
        const u = t / 1.1;
        fish.visible = true;
        fish.position.set(sx + dir * (u - 0.5) * 60, 4 + Math.sin(u * PI) * 46, sz);
        fish.rotation.set(0, dir < 0 ? PI : 0, (0.5 - u) * 2.2);
      } else fish.visible = false;
      rings.forEach((m, k) => {
        const tt = t - k * 0.25, at = tt < 1.2 ? 0 : 1, ex = sx + dir * (at ? 30 : -30), u = tt < 1.2 ? tt / 1.2 : (tt - 1.2) / 1.2;
        m.visible = (tt > 0 && tt < 2.4);
        if (!m.visible) return;
        const s = 4 + u * 26;
        m.position.set(ex, 4.6, sz); m.scale.set(s, 1, s); m.material.opacity = 0.7 * (1 - u);
      });
    });
  }

  // Tall grass: tufts of blades that sway in the wind and shake when anyone walks through them.
  function tallGrass(g, tick, G) {
    // One tuft: nine tapering blades round a small clump, dark at the root and bright at the tip.
    const blades = 9, pos = [], col = [];
    for (let i = 0; i < blades; i++) {
      const a = i / blades * TAU + (i % 2) * 0.35, rr = i % 3 === 0 ? 0.02 : 0.14, lean = 0.1 + (i % 4) * 0.05, w = 0.13, hh = 0.72 + ((i * 7) % 4) * 0.1;
      const cx = Math.cos(a) * rr, cz = Math.sin(a) * rr, px = -Math.sin(a) * w, pz = Math.cos(a) * w;
      const mx = cx + Math.cos(a) * lean * 0.45, mz = cz + Math.sin(a) * lean * 0.45, tx = cx + Math.cos(a) * lean, tz = cz + Math.sin(a) * lean;
      pos.push(cx - px, 0, cz - pz, cx + px, 0, cz + pz, mx + px * 0.7, hh * 0.55, mz + pz * 0.7);
      pos.push(cx - px, 0, cz - pz, mx + px * 0.7, hh * 0.55, mz + pz * 0.7, mx - px * 0.7, hh * 0.55, mz - pz * 0.7);
      pos.push(mx - px * 0.7, hh * 0.55, mz - pz * 0.7, mx + px * 0.7, hh * 0.55, mz + pz * 0.7, tx, hh, tz);
      col.push(0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.85, 0.85, 0.85, 0.5, 0.5, 0.5, 0.85, 0.85, 0.85, 0.85, 0.85, 0.85, 0.85, 0.85, 0.85, 0.85, 0.85, 0.85, 1.15, 1.15, 1.1);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    const tufts = [], cells = new Map(), CS = 32;
    const r = vrng(61);
    for (const [cx, cz, a, b] of GRASS) {
      const n = Math.round(a * b * 4 / 120);
      for (let i = 0; i < n; i++) {
        const x = cx - a + r() * 2 * a, z = cz - b + r() * 2 * b;
        const gy = typeof groundH === 'function' ? groundH(x, z) : 0;
        const k = Math.floor(x / CS) * 4096 + Math.floor(z / CS);
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(tufts.length);
        tufts.push({ x, z, y: gy, s: 14 + r() * 6, h: 22 + r() * 8, ry: r() * TAU, ph: r() * TAU, rus: 0, dx: 0, dz: 0 });
      }
    }
    const m = inst(g, geo, lam('#ffffff', { side: THREE.DoubleSide, vertexColors: true }), tufts.length);
    m.receiveShadow = true;
    const cols = ['#45a83e', '#52b848', '#3c9a3c', '#5cc050'];
    tufts.forEach((t, i) => m.setColorAt(i, CL.set(cols[i % 4])));
    let last = 0;
    tick.push(clock => {
      const dt = Math.min(0.1, Math.max(0, clock - last)); last = clock;
      const decay = Math.exp(-dt * 2.2);
      for (const t of tufts) t.rus *= decay;
      if (typeof W !== 'undefined' && W.units) {
        for (const u of W.units) {
          const p = u.body && u.body.pts[J.PELVIS];
          if (!p || p.y - (typeof groundH === 'function' ? groundH(p.x, p.z) : 0) > 40 * (u.S || 1)) continue;
          const vx = p.x - p.px, vz = p.z - p.pz, moving = vx * vx + vz * vz > 0.04, R = 18 * (u.S || 1);
          const c0 = Math.floor((p.x - R) / CS), c1 = Math.floor((p.x + R) / CS), d0 = Math.floor((p.z - R) / CS), d1 = Math.floor((p.z + R) / CS);
          for (let cx = c0; cx <= c1; cx++) for (let cz = d0; cz <= d1; cz++) {
            const L = cells.get(cx * 4096 + cz);
            if (!L) continue;
            for (const i of L) {
              const t = tufts[i], dx = t.x - p.x, dz = t.z - p.z, d2 = dx * dx + dz * dz;
              if (d2 > R * R) continue;
              const d = Math.sqrt(d2) || 1, k = (moving ? 1 : 0.5) * (1 - d / R);
              if (k > t.rus) { t.rus = k; t.dx = dx / d; t.dz = dz / d; }
            }
          }
        }
      }
      for (let i = 0; i < tufts.length; i++) {
        const t = tufts[i];
        const gust = Math.sin(clock * 1.3 + t.x * 0.011 + t.z * 0.006) * 0.12 + Math.sin(clock * 3.1 + t.ph) * 0.04;
        const shake = t.rus * (0.45 + Math.sin(clock * 24 + t.ph) * 0.22);
        setI(m, i, t.x, t.y, t.z, t.s, t.h * (1 - t.rus * 0.25), t.s, t.dz * shake + gust * 0.4, t.ry, -t.dx * shake - gust, 'XZY');
      }
      m.instanceMatrix.needsUpdate = true;
    });
  }

  // The forest round the clearing: round broadleaf trees and stacked conifers, tall behind and at the sides, kept low
  // on the near side. The nearest trees sway.
  function forestTrees(K, g, tick, G, rnd) {
    const spots = [];
    const clear = (x, z) => (x > 300 && x < 940 && z > -430 && z < -80) || (Math.abs(x) < 1250 && z > 640);
    for (let z = -150; z > -2400; z -= 105) for (let x = -2800; x < 2800; x += 105) {
      const jx = x + (rnd() - 0.5) * 80, jz = z + (rnd() - 0.5) * 70;
      if (rnd() < 0.22 || clear(jx, jz)) continue;
      spots.push([jx, jz]);
    }
    for (const sd of [-1, 1]) for (let x = 900; x < 2800; x += 105) for (let z = -150; z < 1800; z += 105) {
      const jx = sd * (x + (rnd() - 0.5) * 70), jz = z + (rnd() - 0.5) * 80;
      if (rnd() < 0.22 || clear(jx, jz)) continue;
      spots.push([jx, jz]);
    }
    const near = [], far = [];
    spots.forEach(([x, z], i) => {
      const s = 0.8 + hash(x, z) * 0.7, pine = hash(z, x) < 0.38;
      const t = { x, z, s, pine, ph: hash(i, 2) * TAU, c: Math.floor(hash(x, i) * 3) };
      if (Math.abs(x) < 1350 && z > -700) near.push(t); else far.push(t);
    });
    const LEAF = ['#2f7d3a', '#3a8f44', '#2a6b34'], PINE = ['#24603a', '#2d7044', '#1f5534'];
    for (const t of far) {
      const { x, z, s } = t;
      K.add('cyl', x, 30 * s, z, 7 * s, 60 * s, 7 * s, '#6e4a2c');
      if (t.pine) for (let k = 0; k < 3; k++) K.add('cone', x, (50 + k * 46) * s, z, (64 - k * 16) * s, (78 - k * 10) * s, (64 - k * 16) * s, PINE[(t.c + k) % 3]);
      else {
        K.add('sphere', x, 110 * s, z, 66 * s, 58 * s, 66 * s, LEAF[t.c]);
        K.add('sphere', x + 30 * s, 92 * s, z + 14 * s, 42 * s, 36 * s, 42 * s, LEAF[(t.c + 1) % 3]);
        K.add('sphere', x - 24 * s, 150 * s, z - 6 * s, 40 * s, 34 * s, 40 * s, LEAF[(t.c + 2) % 3]);
      }
    }
    // Near trees: their own meshes so the crowns can sway.
    const n = near.length;
    const trunks = inst(g, G.cyl, lam('#6e4a2c'), n, true);
    const crowns = inst(g, G.sphere, lam('#ffffff'), n * 3, true), cones = inst(g, G.cone, lam('#ffffff'), n * 3, true);
    near.forEach((t, i) => {
      setI(trunks, i, t.x, 30 * t.s, t.z, 7 * t.s, 60 * t.s, 7 * t.s);
      for (let k = 0; k < 3; k++) {
        crowns.setColorAt(i * 3 + k, CL.set(LEAF[(t.c + k) % 3]));
        cones.setColorAt(i * 3 + k, CL.set(PINE[(t.c + k) % 3]));
      }
    });
    trunks.instanceMatrix.needsUpdate = true;
    tick.push(clock => {
      near.forEach((t, i) => {
        const { x, z, s } = t, sw = Math.sin(clock * 0.9 + t.ph + x * 0.002) * 0.035, sw2 = Math.sin(clock * 0.7 + t.ph * 1.3) * 0.03;
        if (t.pine) {
          for (let k = 0; k < 3; k++) {
            const y = (50 + k * 46) * s;
            setI(cones, i * 3 + k, x + sw * y, y, z + sw2 * y, (64 - k * 16) * s, (78 - k * 10) * s, (64 - k * 16) * s, sw2, 0, -sw);
            setI(crowns, i * 3 + k, 0, -9999, 0, 0.001, 0.001, 0.001);
          }
        } else {
          for (const [k, ox, oy, oz, r, ry2] of [[0, 0, 110, 0, 66, 58], [1, 30, 92, 14, 42, 36], [2, -24, 150, -6, 40, 34]]) {
            setI(crowns, i * 3 + k, x + ox * s + sw * oy * s, oy * s, z + oz * s + sw2 * oy * s, r * s, ry2 * s, r * s, sw2, 0, -sw);
            setI(cones, i * 3 + k, 0, -9999, 0, 0.001, 0.001, 0.001);
          }
        }
      });
      crowns.instanceMatrix.needsUpdate = true; cones.instanceMatrix.needsUpdate = true;
    });
  }

  // The Pokémon Center (red roof, glass doors, the Poké Ball sign) and a Poké Mart beside it, behind the field to the east.
  function pokeCenter(K, g, api) {
    const cx = 480, cz = -262, w = 230, d = 150, h = 62, fz = cz + d / 2;
    K.add('box', cx, h / 2, cz, w, h, d, '#f4f1ea');
    K.add('box', cx, 6, cz, w + 2, 12, d + 2, '#d9d4c8');
    K.add('box', cx, h - 8, cz, w + 1.5, 7, d + 1.5, RED);
    K.add('pyr', cx, h, cz, w + 26, 50, d + 26, RED);
    K.add('box', cx, h + 1, cz, w + 28, 3, d + 28, '#a82a24');
    // The doors: glass, lit from inside, under a little red canopy; windows either side.
    K.add('glow', cx, 17, fz + 0.6, 54, 32, 1, '#bfe8ff');
    K.add('box', cx, 17, fz + 1, 2, 32, 1.5, '#8a96a6');
    K.add('box', cx, 35, fz + 10, 80, 4, 22, RED);
    for (const sd of [-1, 1]) {
      K.add('cyl', cx + sd * 38, 17, fz + 19, 1.6, 34, 1.6, '#c9ced8');
      for (const o of [52, 86]) K.add('glow', cx + sd * o, 28, fz + 0.6, 24, 22, 1, '#ffe8b0');
      K.add('cyl', cx + sd * 70, 20, fz + 60, 1.6, 40, 1.6, '#3a3f4c'); K.add('glowBall', cx + sd * 70, 42, fz + 60, 5, 5, 5, '#fff4d0');
      for (let k = 0; k < 5; k++) K.add('sphere', cx + sd * (34 + k * 16), 4, fz + 16, 7, 6, 6, ['#ff6a8a', '#ffd23a', '#ffffff'][k % 3]);
      K.add('box', cx + sd * 64, 2, fz + 16, 72, 4, 14, '#6e4a2c');
    }
    // The sign: a Poké Ball on the roof, and the name over the doors.
    const ball = paintTex(api, 256, 256, (x, w2, h2) => { x.clearRect(0, 0, w2, h2); pokeBall(x, w2 / 2, h2 / 2, w2 * 0.46); });
    board(g, ball, 64, 64, cx, h + 44, fz + 5, 0, { alpha: true });
    board(g, ball, 64, 64, cx, h + 44, fz + 2, PI, { alpha: true });
    K.add('box', cx, h + 26, fz + 3.5, 5, 36, 1, '#d0d4dc');
    const name = paintTex(api, 512, 96, (x, w2, h2) => {
      x.fillStyle = '#ffffff'; rrect(x, 4, 4, w2 - 8, h2 - 8, 16); x.fill();
      x.strokeStyle = RED; x.lineWidth = 6; rrect(x, 4, 4, w2 - 8, h2 - 8, 16); x.stroke();
      label(x, 'POKéMON CENTER', w2 / 2, h2 / 2 + 3, 56, RED);
    });
    board(g, name, 110, 20.6, cx, h - 12, fz + 1.6, 0);
    // The Poké Mart: smaller, with a blue roof.
    const mx = 724, mz = -250, mw = 130, md = 100, mh = 50, mf = mz + md / 2;
    K.add('box', mx, mh / 2, mz, mw, mh, md, '#f4f1ea');
    K.add('box', mx, 5, mz, mw + 2, 10, md + 2, '#d9d4c8');
    K.add('box', mx, mh - 6, mz, mw + 1.5, 6, md + 1.5, BLUE);
    K.add('pyr', mx, mh, mz, mw + 20, 36, md + 20, BLUE);
    K.add('glow', mx, 18, mf + 0.6, 40, 32, 1, '#bfe8ff');
    for (const sd of [-1, 1]) K.add('glow', mx + sd * 42, 24, mf + 0.6, 22, 18, 1, '#ffe8b0');
    const mart = paintTex(api, 384, 96, (x, w2, h2) => {
      x.fillStyle = BLUE; rrect(x, 4, 4, w2 - 8, h2 - 8, 16); x.fill();
      label(x, 'POKé MART', w2 / 2, h2 / 2 + 3, 58, '#ffffff');
    });
    board(g, mart, 80, 20, mx, mh - 15, mf + 0.8, 0);
  }

  // Wooden route signs where the path leaves the clearing, a "trainer tips" board, fences round the clearing, bushes and
  // flowers on the near side.
  function routeProps(K, g, api, rnd) {
    const sign = (x, z, lines) => {
      for (const sd of [-1, 1]) K.add('box', x + sd * 26, 17, z, 4, 34, 4, '#6e4a2c');
      K.add('box', x, 34, z - 1.2, 66, 30, 3, '#8a5e36');
      const tex = paintTex(api, 256, 116, (c, w, h) => {
        c.fillStyle = '#a8784a'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#5a3c22'; c.lineWidth = 8; c.strokeRect(4, 4, w - 8, h - 8);
        c.fillStyle = 'rgba(80,50,26,0.18)'; for (let j = 14; j < h; j += 18) c.fillRect(8, j, w - 16, 2);
        lines.forEach((t, i) => label(c, t, w / 2, lines.length === 1 ? h / 2 + 2 : h * (i ? 0.7 : 0.34), i ? 28 : 40, '#3a2414'));
      });
      board(g, tex, 62, 28, x, 34, z + 0.6, 0);
    };
    sign(-842, 470, ['ROUTE 2', '← PEWTER CITY']);
    sign(842, 96, ['ROUTE 2', 'VIRIDIAN CITY →']);
    sign(612, -122, ['TRAINER TIPS', 'Walk in tall grass!']);
    // White picket fences round the clearing, out of the way: behind the field, down both sides, along the near side.
    const posts = [];
    for (let x = -800; x <= 800; x += 20) if (!(x > 440 && x < 500)) posts.push([x, -84]);
    for (const sd of [-1, 1]) for (let z = -84; z <= 660; z += 20) if (!(sd < 0 && Math.abs(z - 430) < 40) && !(sd > 0 && Math.abs(z - 140) < 40)) posts.push([sd * 830, z]);
    for (let x = -830; x <= 830; x += 20) posts.push([x, 664]);
    for (const [x, z] of posts) { K.add('box', x, 8, z, 3, 16, 3, '#f4f1ea'); K.add('pyr', x, 16, z, 3, 3, 3, '#f4f1ea'); }
    for (const y of [5, 11]) {
      for (const [a, b] of [[-800, 440], [500, 800]]) K.add('box', (a + b) / 2, y, -84, b - a, 2.4, 1.6, '#e8e4da');
      for (const [a, b] of [[-84, 390], [470, 664]]) K.add('box', -830, y, (a + b) / 2, 1.6, 2.4, b - a, '#e8e4da');
      for (const [a, b] of [[-84, 100], [180, 664]]) K.add('box', 830, y, (a + b) / 2, 1.6, 2.4, b - a, '#e8e4da');
      K.add('box', 0, y, 664, 1660, 2.4, 1.6, '#e8e4da');
    }
    // Bushes and flower beds on the near side, and round the edges.
    for (let i = 0; i < 70; i++) {
      const x = -1200 + rnd() * 2400, z = 690 + rnd() * 600, s = 8 + rnd() * 8;
      K.add('sphere', x, s * 0.6, z, s * 1.4, s, s * 1.3, ['#3a8f44', '#2f7d3a', '#46a04c'][i % 3]);
      if (i % 3 === 0) for (let k = 0; k < 4; k++) K.add('sphere', x + (rnd() - 0.5) * s * 2, s * 1.2 + rnd() * 3, z + (rnd() - 0.5) * s * 1.6, 2.4, 2.4, 2.4, ['#ff6a8a', '#ffd23a', '#ffffff', '#b8a0ff'][(i + k) % 4]);
    }
    // A fallen log behind the field where a caterpillar crawls, and stumps.
    K.add('cyl', -420, 9, -128, 9, 120, 9, '#7a5230', 0, 0, PI / 2);
    K.add('cyl', -360, 9, -128, 8.6, 0.6, 8.6, '#c8a070', 0, 0, PI / 2);
    for (const [x, z] of [[-640, -120], [260, -140], [-160, -170]]) { K.add('cyl', x, 6, z, 10, 12, 10, '#6e4a2c'); K.add('cyl', x, 12.2, z, 9, 0.6, 9, '#c8a070'); }
  }

  // Wild Pokémon round the edges: shapes peering out of the dark under the trees, a caterpillar on the log, a bulb-headed
  // plant creature pottering along the fence, a purple rat dashing past, a cocoon hanging from a branch.
  function wildlife(g, tick, G) {
    const SIL = '#1c2b1d';
    const list = [];
    // Shapes in the shadows behind the fence: ears, round heads, eyes that blink.
    for (const [x, z, kind, yaw] of [[-560, -150, 'mouse', -PI / 2], [-180, -190, 'round', -PI / 2 + 0.3], [170, -160, 'mouse', -PI / 2 - 0.4], [-880, 140, 'round', 0], [900, 420, 'mouse', PI], [-300, -230, 'round', -PI / 2 + 0.1], [880, -60, 'round', PI - 0.4]]) {
      const parts = kind === 'mouse'
        ? [['sphere', SIL, 0, 9, 0, 9, 9, 8], ['sphere', SIL, 3, 19, 0, 8, 7.5, 8], ['cone', SIL, 2, 24, -4.5, 2.6, 13, 2.6, -0.35, 0, 0], ['cone', SIL, 2, 24, 4.5, 2.6, 13, 2.6, 0.35, 0, 0],
          ['box', SIL, -12, 18, 0, 3, 10, 2, 0, 0, 0.7], ['box', SIL, -16, 26, 0, 9, 3, 2, 0, 0, -0.3]]
        : [['sphere', SIL, 0, 11, 0, 11, 11, 11], ['cone', SIL, -3, 19, 0, 3, 7, 3, 0, 0, 0.5], ['sphere', SIL, 6, 6, -6, 3, 3, 3], ['sphere', SIL, 6, 6, 6, 3, 3, 3]];
      const eyes = kind === 'mouse' ? [[9.6, 20, -3, 1.5], [9.6, 20, 3, 1.5]] : [[9.6, 13, -4, 1.7], [9.6, 13, 4, 1.7]];
      list.push({ parts, eyes, pose: (c, i) => [x, Math.max(0, Math.sin(c * 0.5 + i * 2) * 4) - 3, z, yaw + Math.sin(c * 0.3 + i) * 0.3] });
    }
    // The caterpillar on the log: green segments, a red horn, big eyes; it inches along the log and back.
    const cat = [];
    for (let k = 0; k < 5; k++) cat.push(['sphere', k === 4 ? '#6cc054' : '#5cb84a', k * 6.5, 5, 0, 5 - k * 0.2, 5 - k * 0.2, 5 - k * 0.2]);
    cat.push(['sphere', '#f2e6a0', 27, 3.4, 0, 3.6, 3, 4], ['cone', '#e0393e', 26, 9, 0, 1.4, 6, 1.4, 0, 0, 0.5]);
    list.push({ parts: cat, eyes: [[30, 7, -3, 1.6], [30, 7, 3, 1.6]], eyeCol: '#141010',
      pose: c => { const u = (Math.sin(c * 0.16) + 1) / 2; return [-470 + u * 80, 18, -128, Math.cos(c * 0.16) > 0 ? 0 : PI, 0, 0]; },
      wiggle: (c, p) => [p[0] === 'sphere' && p[2] < 27 ? Math.max(0, Math.sin(c * 4 - p[2] * 0.3)) * 2.2 : 0, 0, 0] });
    // The plant creature: a round blue body, a crown of leaves, little feet, red eyes; it waddles along behind the fence.
    list.push({ parts: [['sphere', '#3a4f8c', 0, 9, 0, 8.5, 8, 8.5], ['sphere', '#2e3f72', 0, 2, -4, 3, 2.4, 3.4], ['sphere', '#2e3f72', 0, 2, 4, 3, 2.4, 3.4],
      ['cone', '#3f9a3a', 0, 15, 0, 3, 16, 7, 0, 0, 0.5], ['cone', '#3f9a3a', 0, 15, 0, 3, 16, 7, 0, 0, -0.5], ['cone', '#4cae44', 0, 15, 0, 7, 14, 3, 0.5, 0, 0], ['cone', '#4cae44', 0, 15, 0, 7, 14, 3, -0.5, 0, 0], ['cone', '#58b84c', 0, 16, 0, 3, 17, 3]],
      eyes: [[7.6, 10, -3, 1.4], [7.6, 10, 3, 1.4]], eyeCol: '#ff4a3a',
      pose: c => { const u = Math.sin(c * 0.07); return [-120 + u * 260, Math.abs(Math.sin(c * 5)) * 1.5, -112, Math.cos(c * 0.07) > 0 ? 0 : PI, Math.sin(c * 5) * 0.12, 0]; } });
    // The purple rat: dashes along behind the fence every 15 seconds.
    list.push({ parts: [['sphere', '#8a5ab0', 0, 7, 0, 10, 7, 7], ['sphere', '#f2e2c0', 3, 5, 0, 7, 4.5, 5.5], ['sphere', '#8a5ab0', 9, 9, 0, 6, 5.5, 5.5],
      ['sphere', '#8a5ab0', 7, 15, -3.6, 2.6, 3.4, 1.4], ['sphere', '#8a5ab0', 7, 15, 3.6, 2.6, 3.4, 1.4], ['box', '#7a4aa0', -16, 8, 0, 14, 1.4, 1.4, 0, 0, 0.3], ['box', '#f4f4f0', 14, 6.4, 0, 1.6, 2.4, 3]],
      eyes: [[13.6, 10.5, -2.6, 1.2], [13.6, 10.5, 2.6, 1.2]], eyeCol: '#f8f8f8',
      pose: c => { const t = c % 15, u = Math.min(1, t / 3.5); return [-900 + u * 1800, t < 3.5 ? Math.abs(Math.sin(c * 16)) * 3 : -60, -100, 0, 0, Math.sin(c * 16) * 0.1]; } });
    // A cocoon hanging from a branch at the east edge.
    list.push({ parts: [['sphere', '#e2c23a', 0, -16, 0, 6, 11, 6], ['sphere', '#c9a82e', 0, -8, 0, 5, 4, 5], ['box', '#e8e8e0', 0, -2, 0, 0.4, 8, 0.4]],
      eyes: [[5, -14, -2, 0.9], [5, -14, 2, 0.9]], eyeCol: '#141010',
      pose: c => [936, 172, 262, -PI / 2, Math.sin(c * 0.8) * 0.15, 0] });
    critters(g, tick, G, list, '#fff6a0');
  }
  function cocoonTree(K) {
    K.add('cyl', 990, 60, 262, 9, 120, 9, '#6e4a2c');
    K.add('cyl', 960, 166, 262, 3, 70, 3, '#6e4a2c', 0, 0, PI / 2 - 0.25);
    for (const [ox, oy, oz, r] of [[0, 190, 0, 70], [30, 160, 30, 46], [-30, 230, -10, 44]]) K.add('sphere', 990 + ox, oy, 262 + oz, r, r * 0.85, r, '#2f7d3a');
  }

  // Butterflies over the flowers at the edges of the clearing.
  function butterflies(g, tick, G) {
    const n = 12, wings = inst(g, G.box, lam('#ffffff', { side: THREE.DoubleSide }), n * 2), bodies = inst(g, G.sphere, lam('#3a2a4a'), n);
    const cols = ['#ffffff', '#f6f0ff', '#ffe08a', '#c8b8ff'];
    for (let i = 0; i < n * 2; i++) wings.setColorAt(i, CL.set(cols[Math.floor(i / 2) % 4]));
    const homes = Array.from({ length: n }, (_, i) => [(hash(i, 1) - 0.5) * 1600, i % 2 ? 640 + hash(i, 2) * 80 : -70 - hash(i, 3) * 60, hash(i, 4) * TAU]);
    tick.push(clock => {
      homes.forEach(([hx, hz, ph], i) => {
        const x = hx + Math.sin(clock * 0.31 + ph) * 60 + Math.sin(clock * 0.9 + ph * 2) * 14, z = hz + Math.cos(clock * 0.27 + ph) * 26;
        const y = 26 + Math.sin(clock * 1.3 + ph) * 10 + Math.sin(clock * 3.1 + ph) * 3;
        const vx = 18.6 * Math.cos(clock * 0.31 + ph) + 12.6 * Math.cos(clock * 0.9 + ph * 2), vz = -7 * Math.sin(clock * 0.27 + ph);
        const yaw = Math.atan2(-vz, vx), f = Math.sin(clock * 16 + i) * 0.9;
        frame(x, y, z, yaw, 0, 0, 1);
        part(bodies, i, 0, 0, 0, 3, 1, 1);
        for (const sd of [-1, 1]) part(wings, i * 2 + (sd > 0 ? 1 : 0), 0, Math.sin(f) * 3, sd * Math.cos(f) * 3.4, 6, 0.3, 6.5, -sd * f, 0, 0);
      });
      wings.instanceMatrix.needsUpdate = true; bodies.instanceMatrix.needsUpdate = true;
    });
  }

  // Leaves drifting down out of the trees.
  function leaves(g, tick) {
    const n = 260, base = new Float32Array(n * 3), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), r = vrng(97);
    for (let i = 0; i < n; i++) {
      const side = i % 3, x = side === 0 ? (r() - 0.5) * 2000 : (side === 1 ? -1 : 1) * (820 + r() * 300), z = side === 0 ? -120 - r() * 300 : -100 + r() * 760;
      base[i * 3] = x; base[i * 3 + 1] = r() * 260; base[i * 3 + 2] = z;
      CL.set(['#4f9a3a', '#7cc35a', '#d8c040', '#c8782a'][i % 4]); col[i * 3] = CL.r; col[i * 3 + 1] = CL.g; col[i * 3 + 2] = CL.b;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 5, vertexColors: true })); pts.frustumCulled = false; g.add(pts);
    tick.push(clock => {
      for (let i = 0; i < n; i++) {
        const y = base[i * 3 + 1] - clock * (14 + (i % 5) * 3);
        pos[i * 3] = base[i * 3] + Math.sin(clock * 1.1 + i) * 16;
        pos[i * 3 + 1] = ((y % 260) + 260) % 260;
        pos[i * 3 + 2] = base[i * 3 + 2] + Math.cos(clock * 0.8 + i * 1.3) * 12;
      }
      geo.attributes.position.needsUpdate = true;
    });
  }

  DISTRICT_PROPS.pk_forest = (K, g, L, env, rnd, tick, api) => {
    const G = makeGeos();
    // The ground round the clearing: meadow grass, tiled.
    const grass = api.canvas(256, 256, (x, w, h) => {
      const r = vrng(29);
      x.fillStyle = '#5d9a3e'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 120; i++) { x.fillStyle = r() < 0.5 ? 'rgba(40,100,30,0.2)' : 'rgba(150,200,90,0.16)'; for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { x.beginPath(); x.ellipse(r() * w + ox, r() * h + oy, 6 + r() * 20, 4 + r() * 12, 0, 0, TAU); x.fill(); } }
      for (let i = 0; i < 900; i++) { x.fillStyle = r() < 0.5 ? 'rgba(30,80,20,0.3)' : 'rgba(190,230,130,0.25)'; x.fillRect(r() * w, r() * h, 1, 2); }
    });
    grass.wrapS = grass.wrapT = THREE.RepeatWrapping; grass.repeat.set(60, 60);
    const ground = g.children.find(o => o.isMesh && o.geometry.parameters && o.geometry.parameters.width === 18000);
    if (ground) { ground.material.map = grass; ground.material.color.set('#ffffff'); ground.material.needsUpdate = true; }
    forestDecal(g, api);
    forestPond(K, g, tick, api, G);
    tallGrass(g, tick, G);
    forestTrees(K, g, tick, G, rnd);
    pokeCenter(K, g, api);
    routeProps(K, g, api, rnd);
    wildlife(g, tick, G);
    cocoonTree(K);
    for (const [cx, cz, a, b] of GRASS) { const gh = groundH(cx, cz); if (gh > 0) K.add('box', cx, gh + 0.3, cz, 2 * a + 10, 0.6, 2 * b + 10, '#2f6e2c'); }
    butterflies(g, tick, G);
    leaves(g, tick);
    // Birds: a flock wheeling over the clearing, pairs crossing the sky, two perched on the Pokémon Center's roof.
    const flock = [];
    for (let i = 0; i < 9; i++) {
      const R = 260 + (i % 3) * 60, y = 300 + (i % 4) * 26, ph = i * 0.7, v = 0.16;
      flock.push({ s: 1, path: c => { const a = ph + c * v; return [Math.cos(a) * R * 1.5 - 120, y + Math.sin(c * 0.8 + i) * 12, 160 + Math.sin(a) * R, -a - PI / 2, -0.35]; } });
    }
    for (let i = 0; i < 4; i++) {
      flock.push({ s: 1.1, glide: true, path: c => {
        const per = 26, t = (c + i * 6.5) % per, dir = i % 2 ? 1 : -1, x = -dir * (2200 - t * 170);
        return [x, 380 + i * 30 + Math.sin(c + i) * 8, -400 + i * 260, dir > 0 ? 0 : PI, 0];
      } });
    }
    flock.push({ s: 0.8, perch: true, path: c => [436, 70, -180, -PI / 2 + Math.sin(c * 0.4) * 0.6, 0] });
    flock.push({ s: 0.8, perch: true, path: c => [528, 70, -181, -PI / 2 + Math.sin(c * 0.5 + 1) * 0.6, 0] });
    birds(g, tick, G, flock);
  };
})();
