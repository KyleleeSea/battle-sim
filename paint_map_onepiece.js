'use strict';
// How the One Piece maps look: Marineford in the Summit War. Visual only; map_onepiece.js has the layout and physics.

(() => {
  const hash = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
  const ICE = ['#d4ecf7', '#c2e2f2', '#e4f3fa', '#b4d8ec'];
  const FROST = '#f3f8fb', ICICLE = '#dcf0fa';
  const MWHITE = '#eef1f4', MBLUE = '#2f6fc0', NAVY = '#24406e', SLATE = '#3e5f86';
  const STONE = ['#ddd7cb', '#d3ccbf', '#e6e1d7', '#cfc8ba'];
  const STEEL = '#7d8a92', STEEL_D = '#5f6b72', STEEL_L = '#9aa6ad';
  const tmpM = new THREE.Matrix4(), tmpP = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpE = new THREE.Euler();
  const setI = (m, i, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, order = 'XYZ') => {
    tmpQ.setFromEuler(tmpE.set(rx, ry, rz, order));
    m.setMatrixAt(i, tmpM.compose(tmpP.set(x, y, z), tmpQ, tmpS.set(sx, sy, sz)));
  };

  // ---------- helpers ----------
  // Fresh geometries for our own instanced kits (the world disposes everything when the map changes).
  function makeGeos() {
    const v = [-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 1, 0, -0.5, 0, -0.5, 0.5, 1, 0, -0.5, 1, 0,
      0.5, 0, 0.5, -0.5, 0, 0.5, -0.5, 1, 0, 0.5, 0, 0.5, -0.5, 1, 0, 0.5, 1, 0,
      -0.5, 0, 0.5, -0.5, 0, -0.5, -0.5, 1, 0, 0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 1, 0];
    const roof = new THREE.BufferGeometry(); roof.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); roof.computeVertexNormals();
    const cone = new THREE.ConeGeometry(1, 1, 8); cone.translate(0, 0.5, 0);
    const pyr = new THREE.ConeGeometry(0.7072, 1, 4); pyr.rotateY(PI / 4); pyr.translate(0, 0.5, 0);
    return {
      box: new THREE.BoxGeometry(1, 1, 1), glow: new THREE.BoxGeometry(1, 1, 1), roof, cone, pyr,
      cyl: new THREE.CylinderGeometry(1, 1, 1, 12), rock: new THREE.DodecahedronGeometry(1, 0),
      sphere: new THREE.SphereGeometry(1, 14, 10), glowBall: new THREE.SphereGeometry(1, 10, 8),
    };
  }
  // Fades a group out while the camera is on the far side of it (behind the HQ, out past a ship), like the AoT walls.
  function fader(grp, mats, tick, outside) {
    for (const m of mats) { m.transparent = true; m.userData.base = m.opacity; }
    let f = 1, shadows = true;
    tick.push((clock, cam) => {
      if (!cam) return;
      const target = outside(cam.position) ? 0.12 : 1;
      if (f === target) return;
      f += (target - f) * 0.15;
      if (Math.abs(target - f) < 0.004) f = target;
      for (const m of mats) { m.opacity = m.userData.base * f; m.depthWrite = f > 0.9; }
      if ((f > 0.9) !== shadows) { shadows = f > 0.9; grp.traverse(o => { if (o.isMesh && o.userData.shadow) o.castShadow = shadows; }); }
    });
  }
  // The same kit as the world's (box, roof, cyl, ...), but with its own materials so the group can fade.
  function fadeKit() {
    const lists = {}, extra = [];
    return {
      add(k, x, y, z, sx, sy, sz, col, rx = 0, ry = 0, rz = 0) { (lists[k] || (lists[k] = [])).push([x, y, z, sx, sy, sz, rx, ry, rz, col]); },
      mesh(m) { extra.push(m); return m; },          // a textured plane (sail, sign) that fades with the group
      flush(g, tick, outside) {
        const G = makeGeos(), grp = new THREE.Group(), mats = [], c = new THREE.Color();
        for (const k in lists) {
          const L = lists[k], glow = k === 'glow' || k === 'glowBall';
          const mat = glow ? new THREE.MeshBasicMaterial({ color: '#ffffff' })
            : new THREE.MeshLambertMaterial({ color: '#ffffff', side: k === 'roof' ? THREE.DoubleSide : THREE.FrontSide });
          const m = new THREE.InstancedMesh(G[k], mat, L.length);
          L.forEach(([x, y, z, sx, sy, sz, rx, ry, rz, col], i) => { setI(m, i, x, y, z, sx, sy, sz, rx, ry, rz); m.setColorAt(i, c.set(col)); });
          if (!glow) { m.castShadow = true; m.receiveShadow = true; m.userData.shadow = true; }
          grp.add(m); mats.push(mat);
        }
        for (const m of extra) { grp.add(m); for (const mt of [].concat(m.material)) if (!mats.includes(mt)) mats.push(mt); }
        g.add(grp);
        fader(grp, mats, tick, outside);
        return grp;
      },
    };
  }
  // Adds parts in a frame that is turned by `yaw` about y and moved to (ox, oy, oz): ships are built bow-first along +x.
  function framed(K, ox, oz, yaw, oy = 0) {
    const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), q = new THREE.Quaternion(), e = new THREE.Euler();
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const f = (k, x, y, z, sx, sy, sz, col, rx = 0, ry = 0, rz = 0) => {
      q.setFromEuler(e.set(rx, ry, rz)).premultiply(qy);
      e.setFromQuaternion(q, 'XYZ');
      K.add(k, ox + x * c + z * s, oy + y, oz - x * s + z * c, sx, sy, sz, col, e.x, e.y, e.z);
    };
    f.at = (x, y, z) => [ox + x * c + z * s, oy + y, oz - x * s + z * c];
    f.yaw = yaw;
    return f;
  }

  // ---------- emblems ----------
  // The Marine seagull: wings in a wide M over a small body.
  function gull(x, cx, cy, s, col) {
    x.fillStyle = col;
    x.beginPath();
    x.moveTo(cx, cy + 0.16 * s);
    x.bezierCurveTo(cx - 0.25 * s, cy - 0.06 * s, cx - 0.55 * s, cy - 0.58 * s, cx - 1.05 * s, cy - 0.36 * s);
    x.bezierCurveTo(cx - 0.64 * s, cy - 0.3 * s, cx - 0.36 * s, cy + 0.04 * s, cx - 0.13 * s, cy + 0.34 * s);
    x.lineTo(cx, cy + 0.52 * s);
    x.lineTo(cx + 0.13 * s, cy + 0.34 * s);
    x.bezierCurveTo(cx + 0.36 * s, cy + 0.04 * s, cx + 0.64 * s, cy - 0.3 * s, cx + 1.05 * s, cy - 0.36 * s);
    x.bezierCurveTo(cx + 0.55 * s, cy - 0.58 * s, cx + 0.25 * s, cy - 0.06 * s, cx, cy + 0.16 * s);
    x.fill();
    x.beginPath(); x.ellipse(cx, cy + 0.04 * s, 0.11 * s, 0.14 * s, 0, 0, TAU); x.fill();
  }
  function marineFlag(api) {
    return api.canvas(256, 160, (x, w, h) => {
      x.fillStyle = '#f7f8fa'; x.fillRect(0, 0, w, h);
      gull(x, w / 2, h * 0.4, 72, MBLUE);
      x.fillStyle = MBLUE; x.font = 'bold 36px Georgia, "Times New Roman", serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('MARINE', w / 2, h * 0.8);
    });
  }
  // Whitebeard's jolly roger: a skull with a crescent moustache, a cross behind it.
  function jollyRoger(x, cx, cy, s, bone, ink) {
    x.fillStyle = bone;
    x.fillRect(cx - 0.12 * s, cy - 0.95 * s, 0.24 * s, 1.9 * s);
    x.fillRect(cx - 0.95 * s, cy - 0.12 * s, 1.9 * s, 0.24 * s);
    x.beginPath(); x.ellipse(cx, cy - 0.12 * s, 0.5 * s, 0.46 * s, 0, 0, TAU); x.fill();
    x.fillRect(cx - 0.28 * s, cy + 0.2 * s, 0.56 * s, 0.3 * s);
    x.fillStyle = ink;
    for (const sd of [-1, 1]) { x.beginPath(); x.ellipse(cx + sd * 0.2 * s, cy - 0.16 * s, 0.13 * s, 0.15 * s, 0, 0, TAU); x.fill(); }
    x.beginPath(); x.moveTo(cx, cy - 0.02 * s); x.lineTo(cx - 0.06 * s, cy + 0.1 * s); x.lineTo(cx + 0.06 * s, cy + 0.1 * s); x.fill();
    for (let i = -2; i <= 2; i++) x.fillRect(cx + i * 0.1 * s - 0.02 * s, cy + 0.36 * s, 0.04 * s, 0.14 * s);
    // The moustache: a crescent with its tips curling up past the cheeks.
    x.beginPath();
    x.moveTo(cx - 0.95 * s, cy - 0.2 * s);
    x.quadraticCurveTo(cx - 0.4 * s, cy + 0.42 * s, cx, cy + 0.22 * s);
    x.quadraticCurveTo(cx + 0.4 * s, cy + 0.42 * s, cx + 0.95 * s, cy - 0.2 * s);
    x.quadraticCurveTo(cx + 0.45 * s, cy + 0.2 * s, cx, cy + 0.12 * s);
    x.quadraticCurveTo(cx - 0.45 * s, cy + 0.2 * s, cx - 0.95 * s, cy - 0.2 * s);
    x.lineWidth = 0.05 * s; x.strokeStyle = ink; x.stroke();
    x.fillStyle = bone; x.fill();
  }
  function whitebeardFlag(api) {
    return api.canvas(256, 160, (x, w, h) => { x.fillStyle = '#141416'; x.fillRect(0, 0, w, h); jollyRoger(x, w / 2, h * 0.5, 68, '#f2efe6', '#141416'); });
  }
  function sailTex(api, kind) {
    return api.canvas(256, 256, (x, w, h) => {
      x.fillStyle = kind === 'marine' ? '#f4f5f6' : '#efe9dc'; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(0,0,0,0.06)'; for (let i = 0; i < w; i += 32) x.fillRect(i, 0, 2, h);
      if (kind === 'marine') {
        gull(x, w / 2, h * 0.4, 86, MBLUE);
        x.fillStyle = MBLUE; x.font = 'bold 44px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('MARINE', w / 2, h * 0.78);
      } else jollyRoger(x, w / 2, h * 0.5, 82, '#141416', '#efe9dc');
    });
  }
  function textTex(api, w, h, draw) { return api.canvas(w, h, draw); }
  const plane = (tex, w, h, opts) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial(Object.assign({ map: tex, side: THREE.DoubleSide }, opts)));

  // Waving flags: each its own small plane, rippled along its length every frame.
  function flags(g, tick, tex, list, fk) {
    const mat = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide });
    const fl = list.map(([x, y, z, w, h, ry, ph]) => {
      const geo = new THREE.PlaneGeometry(w, h, 8, 1); geo.translate(w / 2, -h / 2, 0);
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry || 0; m.castShadow = true;
      if (fk) fk.mesh(m); else g.add(m);
      return { geo, base: Float32Array.from(geo.attributes.position.array), w, ph: ph || 0 };
    });
    tick.push(clock => {
      for (const f of fl) {
        const p = f.geo.attributes.position.array, b = f.base;
        for (let i = 0; i < p.length; i += 3) {
          const u = b[i] / f.w;
          p[i] = b[i] * (1 - 0.05 * u);
          p[i + 2] = Math.sin(b[i] * 0.11 - clock * 5.5 + f.ph) * u * f.w * 0.09;
          p[i + 1] = b[i + 1] - u * u * f.w * 0.04;
        }
        f.geo.attributes.position.needsUpdate = true;
        f.geo.computeVertexNormals();
      }
    });
  }

  // A frozen wave, curling toward +x and running along z: one unit wide, one tall, one long. Scaled per instance.
  function waveGeo() {
    const P = [[-0.5, 0], [-0.32, 0.22], [-0.14, 0.56], [0.04, 0.86], [0.2, 1], [0.34, 0.97], [0.45, 0.84], [0.5, 0.66],
      [0.45, 0.69], [0.37, 0.79], [0.27, 0.8], [0.19, 0.68], [0.17, 0.46], [0.23, 0.2], [0.32, 0]];
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(P.map(([u, v]) => new THREE.Vector2(u, v))), { depth: 1, bevelEnabled: false });
    geo.translate(0, 0, -0.5);
    return geo;
  }
  const iceMat = (o) => new THREE.MeshPhongMaterial(Object.assign({ color: '#6fb4dc', emissive: '#0e3452', emissiveIntensity: 0.25, specular: '#f0faff', shininess: 90, flatShading: true }, o));

  // A small figure for scenery, facing +z: coat, trousers, head, hair. s = 1 is a person.
  function figure(K, x, y, z, s, o) {
    const skin = o.skin || '#e8b892';
    if (o.kneel) {
      K.add('box', x, y + 4 * s, z + 5 * s, 12 * s, 8 * s, 15 * s, o.legs);
      K.add('box', x, y + 18 * s, z + 1 * s, 13 * s, 18 * s, 8 * s, o.coat || skin, 0.25, 0, 0);
      for (const sd of [-1, 1]) K.add('box', x + sd * 7 * s, y + 17 * s, z - 3 * s, 3.5 * s, 14 * s, 3.5 * s, skin, -0.5, 0, 0);
      K.add('box', x, y + 12 * s, z - 5 * s, 10 * s, 3 * s, 3 * s, '#5a5a62');   // seastone cuffs
      K.add('sphere', x, y + 32 * s, z + 3 * s, 5.5 * s, 6 * s, 5.5 * s, skin);
      K.add('sphere', x, y + 34.5 * s, z + 2 * s, 5.8 * s, 4.5 * s, 5.8 * s, o.hair || '#1a1a1e');
      if (o.beads) K.add('cyl', x, y + 25 * s, z + 4 * s, 6 * s, 1.6 * s, 4 * s, o.beads);
      return;
    }
    if (o.sit) {
      K.add('box', x, y + 14 * s, z + 6 * s, 13 * s, 6 * s, 14 * s, o.legs);
      for (const sd of [-1, 1]) K.add('box', x + sd * 3.5 * s, y + 6 * s, z + 12 * s, 5 * s, 14 * s, 5 * s, o.legs);
    } else for (const sd of [-1, 1]) K.add('box', x + sd * 3.2 * s, y + 12 * s, z, 5 * s, 24 * s, 6 * s, o.legs);
    const ty = o.sit ? y + 26 * s : y + 34 * s;
    K.add('box', x, ty, z, 14 * s, 20 * s, 8 * s, o.shirt || o.coat);
    if (o.cape) K.add('box', x, ty - 4 * s, z - 4.5 * s, 17 * s, 30 * s, 2 * s, o.cape);
    for (const sd of [-1, 1]) K.add('box', x + sd * 9 * s, ty - 2 * s, z, 4 * s, 18 * s, 4 * s, o.cape || o.coat);
    K.add('sphere', x, ty + 15 * s, z, 5.5 * s, 6 * s, 5.5 * s, skin);
    if (o.hair) K.add('sphere', x, ty + 18 * s, z - 0.5 * s, (o.afro ? 9 : 5.8) * s, (o.afro ? 7 : 4.5) * s, (o.afro ? 9 : 5.8) * s, o.hair);
    if (o.cap) K.add('cyl', x, ty + 21 * s, z, 6 * s, 3 * s, 6 * s, o.cap);
    if (o.gullHat) K.add('sphere', x, ty + 26 * s, z, 4 * s, 2.5 * s, 7 * s, '#f4f4f2');
  }

  // Gulls (and News Coos) wheeling overhead: n birds circling round points spread about (cx, cz).
  function gulls(g, tick, G, rnd, n, cx0, cz0) {
    const gb = new THREE.InstancedMesh(G.sphere, new THREE.MeshLambertMaterial({ color: '#f6f6f4' }), n);
    const gw = new THREE.InstancedMesh(G.box, new THREE.MeshLambertMaterial({ color: '#e4e6e8' }), n * 2);
    const birds = Array.from({ length: n }, (_, i) => ({ cx: cx0 + (rnd() - 0.5) * 2400, cz: cz0 - 450 + rnd() * 900, r: 160 + rnd() * 320, y: 280 + rnd() * 260, v: (0.14 + rnd() * 0.14) * (i % 2 ? -1 : 1), ph: rnd() * TAU }));
    g.add(gb, gw);
    tick.push(clock => {
      birds.forEach((b, i) => {
        const a = b.ph + clock * b.v, x = b.cx + Math.cos(a) * b.r, z = b.cz + Math.sin(a) * b.r, y = b.y + Math.sin(clock * 0.6 + i) * 18;
        const dx = -Math.sin(a) * Math.sign(b.v), dz = Math.cos(a) * Math.sign(b.v), yaw = Math.atan2(-dz, dx);
        const fl = Math.sin(clock * 6 + i * 1.7) * 0.55, c = Math.cos(yaw), s = Math.sin(yaw);
        setI(gb, i, x, y, z, 7, 3.4, 3.4, 0, yaw, 0);
        for (const sd of [-1, 1]) {
          const lz = sd * 7 * Math.cos(fl), ly = 7 * Math.sin(fl);
          setI(gw, i * 2 + (sd > 0 ? 1 : 0), x + lz * s, y + ly, z + lz * c, 4, 0.6, 14, -sd * fl, yaw, 0, 'YXZ');
        }
      });
      gb.instanceMatrix.needsUpdate = true; gw.instanceMatrix.needsUpdate = true;
    });
  }

  // ---------- Marineford: blocks ----------
  BLOCK_STYLES.op_plaza = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const X0 = x0 - 30, X1 = x1 + 30;
    K.add('box', cx, h / 2, cz, X1 - X0, h, z1 - z0, '#c9c2b4');
    // Flagstones, some white with frost.
    for (let x = X0; x < X1; x += 40) for (let z = z0; z < z1 - 4; z += 40) {
      const v = hash(x, z), w = Math.min(40, X1 - x) - 1.5, d = Math.min(40, z1 - z) - 1.5;
      K.add('box', x + w / 2 + 0.75, h + 0.4, z + d / 2 + 0.75, w, 0.8, d, v < 0.16 ? FROST : STONE[Math.floor(v * 4) % 4]);
    }
    // The sea wall the plaza ends in: coursed stone, a coping, ice and icicles where the bay froze against it.
    K.add('box', cx, h - 1, z1 - 2, X1 - X0, 2.5, 6, '#e8e3d8');
    for (const y of [5, 10.5]) K.add('box', cx, y, z1 + 0.3, X1 - X0, 1.2, 1, '#a8a092');
    for (let x = X0 + 6; x < X1; x += 13) {
      const v = hash(x, z1);
      K.add('cone', x, h - 1.5, z1 + 1.4, 1.8 + v * 1.6, 4 + v * 8, 1.8 + v * 1.6, ICICLE, PI, 0, 0);
      if (v < 0.3) K.add('rock', x, 2, z1 + 4, 8 + v * 12, 5, 6, ICE[Math.floor(v * 13) % 4], v * 3, v * 5, 0);
    }
    for (const xx of [X0, X1]) K.add('box', xx, h / 2, cz, 3, h, z1 - z0, '#a8a092');
  };

  BLOCK_STYLES.op_siegewall = (K, b) => {
    const [b0, b1, z0, z1, h] = b, cz = (z0 + z1) / 2, D = z1 - z0;
    const x0 = b0 <= -840 ? -890 : b0, x1 = b1 >= 840 ? 890 : b1, cx = (x0 + x1) / 2, L = x1 - x0;   // the outer ends run on to the corner
    K.add('box', cx, h / 2, cz, L, h, D, STEEL);
    for (const y of [4, h * 0.42, h - 5]) K.add('box', cx, y, cz, L, 3, D + 1.4, STEEL_D);
    K.add('box', cx, h + 1.2, cz, L + 2, 2.4, D + 3, STEEL_L);
    K.add('box', cx, h + 2.8, cz, L, 0.9, D, FROST);
    for (let x = x0 + 12; x < x1 - 4; x += 24) for (const fz of [z0 - 0.5, z1 + 0.5]) K.add('box', x, h / 2, fz, 1.4, h - 2, 0.8, STEEL_D);
    // Two rows of gun ports on the bay side, cannons run out.
    for (let x = x0 + 24; x < x1 - 12; x += 48) for (const y of [h * 0.26, h * 0.66]) {
      if (Math.abs(x) > 760) continue;
      K.add('box', x, y, z1 + 0.6, 11, 8, 1, '#24282c');
      K.add('cyl', x, y, z1 + 6, 2.4, 12, 2.4, '#2b2e32', PI / 2, 0, 0);
    }
    for (let x = x0 + 4; x < x1; x += 9) {
      const v = hash(x, z1 + h);
      K.add('cone', x, h - 0.5, z1 + 1.2, 1.4 + v, 3 + v * 9, 1.4 + v, ICICLE, PI, 0, 0);
    }
    // Torn edges where the wall broke, facing the breach; snow drifted against the foot of the wall.
    for (const [ex, sd] of [[x0, -1], [x1, 1]]) {
      if (Math.abs(ex) > 760) continue;
      K.add('box', ex + sd * 4, h * 0.7, cz, 10, h * 0.5, D * 0.8, STEEL_D, 0, 0, sd * 0.5);
      K.add('box', ex + sd * 6, h * 0.25, cz + 3, 8, h * 0.3, D * 0.6, STEEL, 0.3, 0, -sd * 0.3);
    }
    for (let x = x0 + 20; x < x1; x += 40) if (Math.abs(x) < 760) K.add('sphere', x, 0, z1 + 6, 22 + hash(x, 3) * 14, 7, 9, FROST);
  };

  BLOCK_STYLES.op_rubble = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0;
    for (let i = 0; i < 5; i++) {
      const u = hash(x0 + i, z0), v = hash(z1 + i, x1);
      K.add('box', x0 + w * u, h * 0.5, z0 + d * v, 18 + u * 10, 2.5, 12 + v * 8, i % 2 ? STEEL : STEEL_D, (u - 0.5) * 0.9, v * 3, (v - 0.5) * 0.9);
    }
    for (let i = 0; i < 4; i++) K.add('rock', x0 + w * hash(i, x0), 3, z0 + d * hash(z0, i), 6 + hash(i, i) * 6, 6, 6, ICE[i % 4], i, i * 2, 0);
    K.add('cyl', x0 + w * 0.5, 3, z0 + d * 0.6, 2.6, 16, 2.6, '#2b2e32', 0.2, 0, PI / 2 - 0.3);
  };

  BLOCK_STYLES.op_scaffoldbase = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    K.add('box', cx, h / 2, cz, w, h, d, '#d2cbbd');
    for (const y of [16, 27]) K.add('box', cx, y, cz, w + 1, 1.4, d + 1, '#bdb5a6');
    K.add('box', cx, h - 0.8, cz, w + 4, 2.4, d + 4, '#e4dfd3');
    // Steps down to the plaza in front.
    for (let k = 0; k < 3; k++) {
      const top = 16 + (h - 16) * (3 - k) / 4;
      K.add('box', cx, (top + 16) / 2, z1 + 4 + k * 8, 84, top - 16, 8, k % 2 ? '#d8d1c3' : '#cfc8ba');
    }
    // Balustrade round the top, open at the stairs.
    for (let x = x0 + 4; x <= x1 - 4; x += 12) for (const pz of [z1 - 2]) if (Math.abs(x - cx) > 46) K.add('box', x, h + 4, pz, 3, 8, 3, '#e8e3d8');
    for (let z = z0 + 30; z <= z1 - 2; z += 12) for (const px of [x0 + 2, x1 - 2]) K.add('box', px, h + 4, z, 3, 8, 3, '#e8e3d8');
    for (const sd of [-1, 1]) K.add('box', cx + sd * (46 + (w / 2 - 50) / 2), h + 8.5, z1 - 2, w / 2 - 50, 2, 4, '#e8e3d8');
    for (const px of [x0 + 2, x1 - 2]) K.add('box', px, h + 8.5, (z0 + 30 + z1) / 2, 4, 2, z1 - z0 - 30, '#e8e3d8');
    // Lamp posts at the corners of the stair.
    for (const sd of [-1, 1]) {
      K.add('cyl', cx + sd * 48, h + 18, z1 - 4, 1.6, 36, 1.6, '#3a3a40');
      K.add('glowBall', cx + sd * 48, h + 38, z1 - 4, 4, 5, 4, '#ffe6b0');
    }
    // The three Admirals in their chairs at the front: Kizaru, Akainu, Aokiji.
    const adm = [
      [-58, { coat: '#f2f0e8', shirt: '#e8c23a', legs: '#e0b830', hair: '#2a2420', cape: '#f2f0e8' }, '#e8c23a'],
      [0, { coat: '#f2f0e8', shirt: '#b8322a', legs: '#a82a24', hair: '#1a1a1e', cap: '#a82a24', cape: '#f2f0e8' }, '#b8322a'],
      [58, { coat: '#f2f0e8', shirt: '#3a6fb8', legs: '#f2f0e8', hair: '#1a1a1e', cape: '#f2f0e8' }, '#3a6fb8'],
    ];
    for (const [dx, o, cush] of adm) {
      const x = cx + dx, z = z1 - 18;
      K.add('box', x, h + 10, z + 4, 22, 3, 18, '#4a3426');
      K.add('box', x, h + 11.8, z + 4, 19, 1.6, 15, cush);
      K.add('box', x, h + 22, z - 6, 22, 24, 3, '#4a3426');
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.add('box', x + sx * 9, h + 4.5, z + 4 + sz * 7, 2.4, 9, 2.4, '#3a2a1e');
      figure(K, x, h + 4, z, 1.15, Object.assign({ sit: true }, o));
    }
    for (let i = 0; i < 10; i++) K.add('box', x0 + w * hash(i, 7), h + 0.6, z0 + 30 + (d - 40) * hash(7, i), 14 + hash(i, 1) * 16, 0.6, 10 + hash(1, i) * 12, FROST);
  };

  BLOCK_STYLES.op_scaffold = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    // Stone core below, a timber frame above, the execution platform on top.
    K.add('box', cx, 46, cz, w, 92, d, '#cfc6b4');
    for (const y of [20, 50, 80]) K.add('box', cx, y, cz, w + 2, 2, d + 2, '#b5ab98');
    K.add('box', cx, 18, z1 + 0.6, 18, 30, 1.2, '#3a3028');
    K.add('box', cx, 120, cz, w - 14, 60, d - 14, '#6a4a32');
    for (const [px, pz] of [[x0 + 3, z0 + 3], [x1 - 3, z0 + 3], [x0 + 3, z1 - 3], [x1 - 3, z1 - 3]]) K.add('box', px, 121, pz, 6, 58, 6, '#4a3424');
    for (const fz of [z1 - 3, z0 + 3]) for (const sd of [-1, 1]) K.add('box', cx, 121, fz, 4, 68, 3, '#4a3424', 0, 0, sd * 0.72);
    for (const fx of [x0 + 3, x1 - 3]) for (const sd of [-1, 1]) K.add('box', fx, 121, cz, 3, 70, 4, '#4a3424', sd * 0.62, 0, 0);
    K.add('box', cx, 93, cz, w + 6, 4, d + 6, '#4a3424');
    // The platform: planks, a railing, the Marine crest on its front.
    K.add('box', cx, h - 3, cz, w + 22, 6, d + 22, '#5a3e2a');
    K.add('box', cx, h + 0.3, cz, w + 20, 0.6, d + 20, '#8a6a48');
    for (let x = x0 - 9; x <= x1 + 9; x += 9.4) for (const pz of [z0 - 9, z1 + 9]) K.add('box', x, h + 6, pz, 2, 12, 2, '#3a2a1e');
    for (let z = z0 - 9; z <= z1 + 9; z += 9.4) for (const px of [x0 - 9, x1 + 9]) K.add('box', px, h + 6, z, 2, 12, 2, '#3a2a1e');
    for (const pz of [z0 - 9, z1 + 9]) K.add('box', cx, h + 12, pz, w + 20, 2, 2, '#3a2a1e');
    for (const px of [x0 - 9, x1 + 9]) K.add('box', px, h + 12, cz, 2, 2, d + 20, '#3a2a1e');
    // On the platform: Ace kneeling in chains, two executioners with their blades crossed above him,
    // Fleet Admiral Sengoku standing behind, and Garp.
    const fz = z1 - 4;
    figure(K, cx, h, fz, 1.25, { kneel: true, legs: '#2a2a30', hair: '#141416', beads: '#c0302a' });
    for (const sd of [-1, 1]) {
      figure(K, cx + sd * 20, h, fz - 2, 1.2, { coat: '#1c1c22', legs: '#1c1c22', hair: '#1c1c22', skin: '#1c1c22' });
      K.add('box', cx + sd * 8, h + 60, fz + 2, 2.2, 56, 0.8, '#e8ecf0', 0, 0, sd * 0.62);
    }
    figure(K, cx + 8, h, z0 + 22, 1.6, { coat: '#f2f0e8', shirt: '#1c2a44', legs: '#1c2a44', hair: '#202020', afro: true, gullHat: true, cape: '#f2f0e8' });
    figure(K, cx - 22, h, z0 + 26, 1.5, { coat: '#f2f0e8', shirt: '#4a6a3a', legs: '#2a2a30', hair: '#d8d8d8', cape: '#f2f0e8' });
  };

  // The frozen swells: the body is drawn in the props (one instanced mesh); here, the frozen spray and icicles.
  BLOCK_STYLES.op_icewave = (K, b) => {
    const [x0, x1, z0, z1, h] = b, d = z1 - z0, cz = (z0 + z1) / 2;
    // Frost along the crest, frozen spray here and there, icicles under the lip.
    K.add('box', (x0 + x1) / 2, h * 0.995, cz + 0.22 * d, x1 - x0 - 4, 1.2, d * 0.12, '#eef8fc');
    for (let x = x0 + 10; x < x1 - 6; x += 9) {
      const v = hash(x, z0);
      if (v < 0.3) K.add('sphere', x, h * 0.98, cz + 0.26 * d, 3 + v * 6, 2 + v * 3, 3 + v * 4, '#f4fbfe');
      K.add('cone', x, h * 0.71, cz + 0.42 * d, 0.8 + v * 0.8, 2 + v * 5, 0.8 + v * 0.8, ICICLE, PI, 0, 0);
    }
  };

  BLOCK_STYLES.op_iceshard = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0;
    K.add('rock', cx, 4, cz, w * 0.6, 8, w * 0.6, ICE[1], 0.2, hash(x0, z0) * 3, 0);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4 + hash(i, x0), r = i ? w * 0.28 : 0, s = i ? 0.55 + hash(x0, i) * 0.4 : 1.2;
      K.add('cone', cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r, w * 0.16 * (1.2 - s * 0.3), h * s, w * 0.16 * (1.2 - s * 0.3), ICE[i % 4], Math.sin(a) * 0.3 * (i ? 1 : 0), 0, -Math.cos(a) * 0.3 * (i ? 1 : 0));
    }
  };

  // A ship frozen into the bay: Whitebeard's allies on the west, a Marine warship on the east.
  function wreck(K, b, marine) {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, L = x1 - x0, D = z1 - z0;
    const dir = marine ? -1 : 1, bowX = dir > 0 ? x1 : x0;
    const hull = marine ? '#e6eaed' : '#6a4a32', band = marine ? '#2f5f9a' : '#3a2a1e', deck = marine ? '#a8835c' : '#9a7a52';
    K.add('box', cx - dir * D * 0.35, (h - 10) / 2, cz, L - D * 0.7, h + 10, D, hull);
    K.add('box', bowX - dir * D * 0.5, (h - 10) / 2, cz, D * 0.707, h + 10, D * 0.707, hull, 0, PI / 4, 0);
    K.add('box', cx - dir * D * 0.35, h * 0.7, cz, L - D * 0.7 + 1, 4, D + 1.2, band);
    K.add('box', cx - dir * D * 0.35, h + 0.4, cz, L - D * 0.7 - 2, 0.8, D - 4, deck);
    for (const sz of [z0 + 1.5, z1 - 1.5]) K.add('box', cx - dir * D * 0.35, h + 3, sz, L - D * 0.7, 6, 2.4, hull);
    // Stern cabin, broken mast with a torn sail, cannons run out, ice packed round the waterline.
    K.add('box', cx - dir * (L / 2 - 16), h + 9, cz, 28, 18, D - 8, hull);
    K.add('box', cx - dir * (L / 2 - 16), h + 18.6, cz, 30, 1.6, D - 6, band);
    K.add('cyl', cx + dir * 6, h + 22, cz, 3.4, 44, 3.4, '#4a3424', 0, 0, dir * 0.1);
    K.add('cone', cx + dir * 8.2, h + 44, cz, 3.2, 7, 3.2, '#4a3424', 0, 0, dir * 0.1);
    K.add('box', cx - dir * 18, h + 3, cz + 4, 3, 3, 52, '#4a3424', 0, 0.5 * dir, 0);
    K.add('box', cx - dir * 16, h + 1.6, cz + 8, 26, 1.2, 30, marine ? '#f4f5f6' : '#e8e0cc', 0, 0.5 * dir, 0.04);
    if (marine) K.add('box', cx - dir * 16, h + 2.3, cz + 8, 6, 0.4, 26, MBLUE, 0, 0.5 * dir, 0.04);
    for (let x = cx - L * 0.3; x < cx + L * 0.25; x += 24) for (const [sz, sd] of [[z0, -1], [z1, 1]]) K.add('cyl', x, h * 0.5, sz + sd * 4, 2, 9, 2, '#2b2e32', PI / 2, 0, 0);
    for (let i = 0; i < 16; i++) {
      const u = i / 16, side = i % 2 ? z0 : z1, v = hash(i, x0);
      K.add('rock', x0 + 8 + u * (L - 16), 2.5, side + (i % 2 ? -3 : 3), 10 + v * 8, 6 + v * 4, 7, ICE[i % 4], v * 3, u * 6, 0);
    }
    for (let x = x0 + 14; x < x1 - 14; x += 10) for (const sz of [z0 - 0.6, z1 + 0.6]) K.add('cone', x, h + 0.5, sz, 1.2, 3 + hash(x, sz) * 6, 1.2, ICICLE, PI, 0, 0);
    for (let i = 0; i < 5; i++) K.add('box', x0 + L * (0.2 + 0.6 * hash(i, 3)), h + 1, z0 + D * (0.2 + 0.6 * hash(3, i)), 14, 0.6, 10, FROST);
    if (marine) {
      // A seagull figurehead on the bow.
      K.add('sphere', bowX + 2, h + 6, cz, 7, 6, 6, '#f4f4f2');
      K.add('cone', bowX + 9, h + 6, cz, 2, 7, 2, '#e8b03a', 0, 0, -PI / 2);
    } else {
      K.add('sphere', bowX - 2, h + 4, cz, 6, 7, 6, '#c9a46a');
    }
  }
  BLOCK_STYLES.op_wreckwb = (K, b) => wreck(K, b, false);
  BLOCK_STYLES.op_wreckmarine = (K, b) => wreck(K, b, true);

  // ---------- Marineford: ships beyond the field ----------
  // Moby Dick: Whitebeard's flagship, its whale-head bow pointing at the plaza, locked in the ice.
  function mobyDick(F, fk, api, tick, g) {
    const HULL = '#ece5d2', DARK = '#7a5a3e', DECK = '#a58058', WOOD = '#5a3e28';
    F('box', -20, 40, 0, 420, 100, 132, HULL);
    F('box', -20, 8, 0, 424, 14, 136, DARK);
    F('box', -20, 88, 0, 426, 8, 138, DARK);
    F('box', -20, 92, 0, 410, 3, 124, DECK);
    F('box', -238, 50, 0, 36, 110, 120, HULL);
    // The bow is a white whale's head: a blunt domed snout over a long jaw, the mouth line running back along each
    // side, small eyes above the corners of the mouth.
    const WHALE = '#e9edf0';
    F('box', 236, 54, 0, 118, 92, 112, WHALE);
    F('sphere', 296, 60, 0, 34, 50, 56, WHALE);
    F('sphere', 236, 98, 0, 62, 22, 56, WHALE);
    F('box', 250, 16, 0, 110, 20, 96, '#dfe4e8');
    F('box', 300, 18, 0, 22, 22, 80, '#dfe4e8');
    for (const sd of [-1, 1]) {
      F('box', 250, 30, sd * 56.4, 130, 4, 1.2, '#2a2228', 0, 0, -0.06);
      F('box', 186, 34, sd * 56.4, 8, 14, 1.2, '#2a2228', 0, 0, 0.5);
      F('sphere', 214, 58, sd * 56.5, 9, 10, 2.4, '#1a1a1e');
      F('sphere', 216, 61, sd * 57.6, 3, 3, 1, '#ffffff');
    }
    F('box', 324, 30, 0, 1.2, 4, 64, '#2a2228');
    F('box', 150, 108, 0, 80, 30, 116, HULL);
    F('box', 150, 124, 0, 82, 3, 118, DARK);
    // Stern castle with windows and lanterns.
    F('box', -190, 128, 0, 120, 72, 128, HULL);
    F('box', -190, 165, 0, 124, 4, 132, DARK);
    for (let i = 0; i < 5; i++) for (const sd of [-1, 1]) F('box', -240 + i * 24, 132, sd * 64.6, 10, 14, 1, '#3a3a48');
    for (const sd of [-1, 1]) F('glowBall', -252, 178, sd * 52, 5, 7, 5, '#ffcf7a');
    for (let i = 0; i < 9; i++) for (const sd of [-1, 1]) F('cyl', -150 + i * 34, 58, sd * 70, 3.4, 14, 3.4, '#2b2e32', PI / 2, 0, 0);
    // Three masts, yards, furled sails, and set sails bearing the jolly roger.
    const masts = [[110, 300], [-10, 370], [-130, 280]];
    const sailM = new THREE.MeshLambertMaterial({ map: sailTex(api, 'wb'), side: THREE.DoubleSide });
    for (const [mx, mh] of masts) {
      F('cyl', mx, 92 + mh / 2, 0, 5.5, mh, 5.5, WOOD);
      F('cyl', mx, 92 + mh * 0.62, 0, 9, 6, 9, WOOD);
      for (const [f, len] of [[0.34, 150], [0.62, 128], [0.86, 92]]) {
        F('box', mx, 92 + mh * f, 0, 4, 4, len, WOOD);
        if (f > 0.8) F('cyl', mx + 2, 90 + mh * f, 0, 5, len * 0.9, 5, '#efe9dc', PI / 2, 0, 0);
      }
      const sw = 120, sh = mh * 0.24;
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh, 6, 3), sailM);
      const pa = sail.geometry.attributes.position;
      for (let i = 0; i < pa.count; i++) { const u = pa.getX(i) / sw * 2; pa.setZ(i, (1 - u * u) * 10); }
      sail.geometry.computeVertexNormals();
      sail.position.set(...F.at(mx + 4, 92 + mh * 0.48, 0));
      sail.rotation.set(0, F.yaw + PI / 2, 0);
      sail.castShadow = true;
      fk.mesh(sail);
    }
    F('cyl', 330, 112, 0, 3, 120, 3, WOOD, 0, 0, -1.2);   // bowsprit
    for (const [mx, mh] of masts) for (const sd of [-1, 1]) F('box', mx - 30, 92 + mh * 0.45, sd * 52, 0.8, mh * 0.9, 0.8, '#3a2a1e', sd * 0.32, 0, 0.18);
    // Scorch where Akainu's magma struck, ice heaped round the hull.
    F('box', -60, 93.6, 20, 120, 1, 70, '#2a2420');
    F('box', 40, 70, 66.6, 90, 30, 1, '#3a302a');
    for (let i = 0; i < 22; i++) {
      const u = (i / 22) * 560 - 290, sd = i % 2 ? -1 : 1, v = hash(i, 33);
      F('rock', u, 6, sd * (72 + v * 14), 26 + v * 20, 16 + v * 14, 18 + v * 8, ICE[i % 4], v * 3, v * 5, 0);
    }
    const flagPos = F.at(-10, 92 + 370, 0);
    flags(g, tick, whitebeardFlag(api), [[flagPos[0], flagPos[1] + 52, flagPos[2], 72, 46, 0.2, 0]], fk);
    F('cyl', -10, 92 + 370 + 26, 0, 1.6, 54, 1.6, WOOD);
  }

  // A Marine warship: white hull with a blue band, sails with the Marine gull. `dog` gives it Vice Admiral Garp's dog head.
  function marineShip(F, fk, api, tick, g, dog) {
    const HULL = '#eef0f2', BAND = '#2f5f9a', DECK = '#a8835c', WOOD = '#4e3a2a';
    F('box', 0, 30, 0, 300, 80, 92, HULL);
    F('box', 166, 30, 0, 66, 80, 66, HULL, 0, PI / 4, 0);
    F('box', 0, 52, 0, 304, 8, 96, BAND);
    F('box', 0, 70.5, 0, 296, 3, 86, DECK);
    F('box', -120, 92, 0, 80, 42, 90, HULL);
    F('box', -120, 114, 0, 84, 3, 94, BAND);
    for (let i = 0; i < 7; i++) for (const sd of [-1, 1]) F('cyl', -100 + i * 34, 38, sd * 50, 3, 12, 3, '#2b2e32', PI / 2, 0, 0);
    const sailM = new THREE.MeshLambertMaterial({ map: sailTex(api, 'marine'), side: THREE.DoubleSide });
    for (const [mx, mh] of [[70, 260], [-40, 230]]) {
      F('cyl', mx, 70 + mh / 2, 0, 4.5, mh, 4.5, WOOD);
      for (const [f, len] of [[0.36, 116], [0.66, 96], [0.9, 64]]) F('box', mx, 70 + mh * f, 0, 3.4, 3.4, len, WOOD);
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(104, mh * 0.27, 6, 2), sailM);
      const pa = sail.geometry.attributes.position;
      for (let i = 0; i < pa.count; i++) { const u = pa.getX(i) / 52; pa.setZ(i, (1 - u * u) * 8); }
      sail.geometry.computeVertexNormals();
      sail.position.set(...F.at(mx + 3, 70 + mh * 0.51, 0));
      sail.rotation.set(0, F.yaw + PI / 2, 0);
      sail.castShadow = true;
      fk.mesh(sail);
      F('cyl', mx + 2, 70 + mh * 0.86, 0, 4, 60, 4, '#f4f5f6', PI / 2, 0, 0);
    }
    if (dog) {
      // Garp's ship: a big white dog's head on the bow, ears flopped, black nose.
      F('sphere', 210, 70, 0, 52, 46, 48, '#f4f2ec');
      F('sphere', 252, 60, 0, 30, 22, 26, '#f4f2ec');
      F('sphere', 278, 64, 0, 9, 8, 10, '#1a1a1e');
      for (const sd of [-1, 1]) {
        F('box', 198, 76, sd * 50, 26, 50, 10, '#e2ddd2', sd * 0.25, 0, 0);
        F('sphere', 240, 86, sd * 22, 5, 6, 4, '#1a1a1e');
      }
      F('cyl', 216, 108, 0, 30, 10, 30, '#2f5f9a');
    } else {
      F('sphere', 206, 58, 0, 18, 14, 14, '#f4f4f2');
      F('cone', 224, 58, 0, 4, 14, 4, '#e8b03a', 0, 0, -PI / 2);
    }
    for (let i = 0; i < 14; i++) {
      const u = (i / 14) * 360 - 170, sd = i % 2 ? -1 : 1, v = hash(i, 51);
      F('rock', u, 5, sd * (50 + v * 10), 20 + v * 14, 12 + v * 8, 14, ICE[i % 4], v * 3, v * 5, 0);
    }
    const fp = F.at(70, 70 + 260, 0);
    F('cyl', 70, 70 + 260 + 24, 0, 1.4, 48, 1.4, WOOD);
    flags(g, tick, marineFlag(api), [[fp[0], fp[1] + 46, fp[2], 60, 38, 0.2, 1.3]], fk);
  }

  // Smaller pirate ships of Whitebeard's allied crews, frozen in where they came up through the bay.
  function pirateShip(F, v) {
    const HULL = ['#6a4a32', '#5a3a2a', '#7a5a3a', '#4a3a3a'][Math.floor(v * 4)], WOOD = '#4a3424';
    F('box', 0, 18, 0, 170, 50, 54, HULL);
    F('box', 98, 18, 0, 38, 50, 38, HULL, 0, PI / 4, 0);
    F('box', 0, 43.5, 0, 166, 2, 48, '#9a7a52');
    F('box', -66, 54, 0, 40, 22, 52, HULL);
    F('cyl', 20, 43 + 70, 0, 3, 140, 3, WOOD);
    F('box', 20, 43 + 90, 0, 2.4, 2.4, 70, WOOD);
    F('box', 22, 43 + 64, 0, 1, 44, 62, '#e8e0cc');
    F('box', 22.5, 43 + 64, 0, 1, 18, 18, '#1a1a1e');
    F('box', 20, 43 + 150, 0, 0.8, 14, 22, '#1a1a1e');
    for (let i = 0; i < 8; i++) F('rock', -80 + i * 24, 4, (i % 2 ? -1 : 1) * 30, 18, 10, 12, ICE[i % 4], i, i * 1.7, 0);
  }

  // ---------- Marineford: props ----------
  DISTRICT_PROPS.op_marineford = (K, g, L, env, rnd, tick, api) => {
    const G = makeGeos();

    // The frozen swells on the field, curling toward the camera.
    const waves = env.blocks.filter(b => b[5] === 'op_icewave');
    if (waves.length) {
      const m = new THREE.InstancedMesh(waveGeo(), iceMat(), waves.length);
      waves.forEach(([x0, x1, z0, z1, h], i) => setI(m, i, (x0 + x1) / 2, 0, (z0 + z1) / 2, z1 - z0, h, x1 - x0, 0, -PI / 2, 0));
      m.castShadow = true; m.receiveShadow = true;
      g.add(m);
    }

    // Whitebeard's two tsunamis, frozen by Aokiji as they broke over the bay: walls of ice curling toward the field.
    for (const sd of [-1, 1]) {
      const list = [[1660, -380, 1400, 780, 560], [1580, 720, 1100, 600, 480], [1700, -1250, 700, 420, 380]];
      const mat = iceMat({ color: '#b2dcf0', transparent: true, opacity: 0.9, emissiveIntensity: 0.3 });
      const m = new THREE.InstancedMesh(waveGeo(), mat, list.length);
      list.forEach(([x, z, len, hgt, dep], i) => setI(m, i, sd * x, -20, z, dep, hgt, len, 0, sd < 0 ? 0 : PI, 0));
      m.castShadow = true; m.userData.shadow = true;
      const fk = fadeKit();
      for (const [x, z, len, hgt, dep] of list) {
        for (let k = 0; k < len / 60; k++) {
          const zz = z - len / 2 + 30 + k * 60, v = hash(zz, x);
          fk.add('cone', sd * (x - dep * 0.42), hgt * 0.72 - 20, zz, 9 + v * 8, 50 + v * 90, 9 + v * 8, ICICLE, PI, 0, 0);
          fk.add('sphere', sd * (x - dep * 0.2), hgt * 0.99 - 22, zz, 34 + v * 24, 9 + v * 8, 44, '#eef8fd');
        }
        for (let k = 0; k < 6; k++) fk.add('rock', sd * (x - dep * 0.2) + sd * hash(k, z) * 120, 10, z - len / 2 + k * len / 5, 80 + hash(z, k) * 60, 50 + hash(k, k) * 50, 70, ICE[k % 4], k, k * 2, 0);
      }
      fk.mesh(m);
      fk.flush(g, tick, p => sd * p.x > 1350);
    }

    // The plaza carries on behind the field up to Marine Headquarters, lined with flags and ranks of Marines.
    K.add('box', 0, 8, -250, 1740, 16, 240, '#c9c2b4');
    for (let x = -870; x < 870; x += 60) for (let z = -370; z < -130; z += 60) {
      const v = hash(x, z);
      K.add('box', x + 30, 16.4, z + 30, 58.5, 0.8, 58.5, v < 0.14 ? FROST : STONE[Math.floor(v * 4) % 4]);
    }
    const troops = { body: [], legs: [], head: [], cap: [] };
    for (let row = 0; row < 4; row++) for (let x = -560; x <= 560; x += 21) {
      if (Math.abs(x) < 150) continue;
      const z = -176 - row * 30, s = 1;
      troops.legs.push([x, 16 + 12, z, 10, 24, 6, '#1f2f4f']);
      troops.body.push([x, 16 + 34, z, 14, 20, 8, '#f2f4f6']);
      troops.head.push([x, 16 + 49, z, 5.5, 6, 5.5, ['#e8c8a8', '#c89a70', '#f0d8c0', '#8a6040'][(x / 21 + row) & 3]]);
      troops.cap.push([x, 16 + 55, z, 6.5, 3, 6.5, '#f4f6f8']);
    }
    for (const [k, list] of Object.entries(troops)) {
      const m = new THREE.InstancedMesh(k === 'head' ? G.sphere : k === 'cap' ? G.cyl : G.box, new THREE.MeshLambertMaterial({ color: '#ffffff' }), list.length);
      const c = new THREE.Color();
      list.forEach(([x, y, z, sx, sy, sz, col], i) => { setI(m, i, x, y, z, sx, sy, sz); m.setColorAt(i, c.set(col)); });
      m.castShadow = true; g.add(m);
      // Muskets shouldered by every third Marine.
      if (k === 'body') list.forEach(([x, y, z], i) => { if (i % 3 === 0) K.add('box', x + 8, y + 10, z, 1.4, 34, 1.4, '#3a2a22'); });
    }
    const mflags = [];
    for (let x = -700; x <= 700; x += 140) {
      if (Math.abs(x) < 60) continue;
      K.add('cyl', x, 16 + 80, -150, 2.2, 160, 2.2, '#c9ccd0');
      K.add('sphere', x, 16 + 161, -150, 3.4, 3.4, 3.4, '#e2b84a');
      mflags.push([x + 2, 16 + 156, -150, 64, 40, 0, x * 0.01]);
    }

    // Marine Headquarters: a white citadel stepped up in castle tiers under slate-blue roofs.
    const KB = fadeKit();
    KB.add('box', 0, 20, -500, 1160, 40, 260, '#cfc9bd');
    for (let k = 0; k < 4; k++) KB.add('box', 0, 16 + k * 6 + 3, -362 - k * 6, 260, 6, 12, '#d8d2c6');
    KB.add('box', 0, 120, -500, 800, 160, 220, MWHITE);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 16; i++) {
      const x = -375 + i * 50;
      if (Math.abs(x) < 130) continue;
      KB.add('box', x, 66 + r * 34, -389.4, 18, 20, 1, '#3b4c60');
    }
    KB.add('box', 0, 70, -389, 90, 60, 2, '#2a3442');
    for (const sd of [-1, 1]) KB.add('cyl', sd * 58, 76, -384, 8, 72, 8, '#e6e8ea');
    KB.add('box', 0, 204, -500, 816, 10, 236, NAVY);
    for (const [hw, y0, y1, d] of [[220, 210, 300, 150], [150, 330, 400, 112], [96, 428, 486, 84]]) {
      KB.add('box', 0, (y0 + y1) / 2, -500, hw * 2, y1 - y0, d, MWHITE);
      for (let i = 0; i < Math.floor(hw / 26); i++) for (const sd of [-1, 1]) KB.add('box', sd * (16 + i * 52), (y0 + y1) / 2, -500 + d / 2 + 0.6, 16, (y1 - y0) * 0.35, 1, '#3b4c60');
      KB.add('pyr', 0, y1, -500, hw * 2 + 70, 34, d + 70, SLATE);
      KB.add('box', 0, y1 + 1, -500, hw * 2 + 72, 3, d + 72, '#2c4466');
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) KB.add('cone', sx * (hw + 30), y1 + 2, -500 + sz * (d / 2 + 30), 5, 18, 5, '#e2b84a', 0, 0, sx * 0.6);
    }
    KB.add('pyr', 0, 486, -500, 230, 90, 150, SLATE);
    for (const sd of [-1, 1]) KB.add('cone', sd * 54, 540, -500, 7, 30, 7, '#e2b84a', 0, 0, sd * 0.5);
    for (const sd of [-1, 1]) {
      KB.add('box', sd * 520, 105, -500, 240, 130, 170, MWHITE);
      KB.add('roof', sd * 520, 170, -500, 250, 46, 180, SLATE);
      for (let i = 0; i < 4; i++) for (let r = 0; r < 2; r++) KB.add('box', sd * (430 + i * 60), 80 + r * 44, -414.4, 16, 20, 1, '#3b4c60');
      KB.add('cyl', sd * 650, 160, -500, 54, 320, 54, MWHITE);
      KB.add('cyl', sd * 650, 322, -500, 60, 10, 60, NAVY);
      KB.add('cone', sd * 650, 326, -500, 66, 110, 66, SLATE);
      for (let r = 0; r < 4; r++) KB.add('box', sd * 650, 90 + r * 56, -445.4, 14, 22, 1, '#3b4c60');
    }
    // The town of Marineford round the plaza's back corners: white houses with blue roofs.
    for (const sd of [-1, 1]) for (let i = 0; i < 9; i++) {
      const x = sd * (600 + (i % 3) * 92), z = -168 - Math.floor(i / 3) * 70, hh = 46 + hash(i, sd) * 44;
      KB.add('box', x, 16 + hh / 2, z, 74, hh, 52, ['#eef1f4', '#e4e8ec', '#f4f2ee'][i % 3]);
      KB.add('roof', x, 16 + hh, z, 80, 22, 58, ['#3e5f86', '#4a6f96', '#355478'][i % 3]);
      for (let k = 0; k < 3; k++) KB.add('box', x - 22 + k * 22, 16 + hh * 0.6, z + 26.6, 8, 10, 1, '#3b4c60');
    }
    // Signs: the gull crest over the main door, the kanji for "Navy" on the keep, "Justice" down the scaffold.
    const crest = plane(textTex(api, 512, 256, (x, w, h) => {
      x.clearRect(0, 0, w, h); gull(x, w / 2, h * 0.38, 150, MBLUE);
      x.fillStyle = MBLUE; x.font = 'bold 74px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('MARINE', w / 2, h * 0.82);
    }), 190, 95, { transparent: true });
    crest.position.set(0, 150, -388.6); KB.mesh(crest);
    const kaigun = plane(textTex(api, 512, 256, (x, w, h) => {
      x.fillStyle = NAVY; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#e2b84a'; x.lineWidth = 10; x.strokeRect(10, 10, w - 20, h - 20);
      x.fillStyle = '#ffffff'; x.font = 'bold 170px "Hiragino Mincho ProN", "Yu Mincho", "MS Mincho", serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('海軍', w / 2, h / 2 + 6);
    }), 180, 90);
    kaigun.position.set(0, 256, -424); KB.mesh(kaigun);
    // Flags on the first tier's roof corners and on the very top of the keep.
    flags(g, tick, marineFlag(api), [[-202, 466, -440, 70, 44, 0, 0.5], [202, 466, -440, 70, 44, 0, 2.1], [2, 676, -500, 80, 50, 0, 1.2]], KB);
    for (const [x, y0, y1, z] of [[-200, 316, 470, -440], [200, 316, 470, -440], [0, 560, 680, -500]]) KB.add('cyl', x, (y0 + y1) / 2, z, 2, y1 - y0, 2, '#c9ccd0');
    KB.flush(g, tick, p => p.z < -150);

    const justice = plane(textTex(api, 512, 192, (x, w, h) => {
      x.fillStyle = '#f4f2ec'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#b8322a'; x.fillRect(0, 0, w, 16); x.fillRect(0, h - 16, w, 16);
      x.fillStyle = '#1a1a1e'; x.font = 'bold 128px "Hiragino Mincho ProN", "Yu Mincho", "MS Mincho", serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('正義', w / 2, h / 2 + 4);
    }), 64, 24);
    justice.position.set(0, 134, -12.2); justice.material.side = THREE.FrontSide; g.add(justice);

    flags(g, tick, marineFlag(api), mflags);

    // The bay round the plaza's sides: siege walls along both arms, Moby Dick and Whitebeard's allies on the west,
    // Marine warships on the east.
    for (const sd of [-1, 1]) {
      K.add('box', sd * 881, 22, -180, 18, 44, 520, STEEL);
      for (const y of [4, 18, 39]) K.add('box', sd * 881, y, -180, 19.4, 3, 520, STEEL_D);
      K.add('box', sd * 881, 45.2, -180, 21, 2.4, 522, STEEL_L);
      for (let z = -430; z < 70; z += 40) {
        K.add('box', sd * 890.6, 28, z, 1, 8, 11, '#24282c');
        K.add('cyl', sd * 896, 28, z, 2.4, 12, 2.4, '#2b2e32', 0, 0, PI / 2);
      }
      K.add('box', sd * 860, 8, -190, 24, 16, 500, '#c9c2b4');
    }
    const KL = fadeKit(), KR = fadeKit();
    mobyDick(framed(KL, -1150, -330, -0.6, -6), KL, api, tick, g);
    pirateShip(framed(KL, -1180, 120, 0.25, -8), 0.2);
    pirateShip(framed(KL, -1300, -60, -0.4, -8), 0.6);
    pirateShip(framed(KL, -1080, 470, 0.5, -8), 0.9);
    marineShip(framed(KR, 1150, -330, -(PI - 0.6), -6), KR, api, tick, g, true);
    marineShip(framed(KR, 1380, -620, -(PI - 0.3), -6), KR, api, tick, g, false);
    marineShip(framed(KR, 1220, 160, PI - 0.25, -6), KR, api, tick, g, false);
    KL.flush(g, tick, p => p.x < -860);
    KR.flush(g, tick, p => p.x > 860);

    // The frozen bay all round: a tiled sheet of cracked, frosted ice under the field, then floes and pressure ridges.
    // Low on the near side so it never hides the fight.
    const bayTex = api.canvas(256, 256, (x, w, h) => {
      const r = (() => { let q = 91; return () => (q = (q * 16807) % 2147483647) / 2147483647; })();
      x.fillStyle = '#97bdd6'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) {
        const px = r() * w, py = r() * h, rx = 4 + r() * 16, ry = 3 + r() * 10, rot = r() * 3;
        x.fillStyle = r() < 0.5 ? `rgba(80,128,166,${0.05 + r() * 0.08})` : `rgba(220,236,246,${0.08 + r() * 0.12})`;
        for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { x.beginPath(); x.ellipse(px + ox, py + oy, rx, ry, rot, 0, TAU); x.fill(); }
      }
      for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(240,248,255,${r() * 0.25})`; x.fillRect(r() * w, r() * h, 1, 1); }
      x.strokeStyle = 'rgba(226,240,250,0.3)'; x.lineWidth = 1;
      for (let i = 0; i < 14; i++) {
        let px = r() * w, py = r() * h; x.beginPath(); x.moveTo(px, py);
        for (let k = 0; k < 4; k++) { px += (r() - 0.5) * 40; py += (r() - 0.5) * 40; x.lineTo(px, py); }
        x.stroke();
      }
    });
    bayTex.wrapS = bayTex.wrapT = THREE.RepeatWrapping; bayTex.repeat.set(30, 30);
    const bay = g.children.find(o => o.isMesh && o.geometry.parameters && o.geometry.parameters.width === 18000);
    if (bay) { bay.material.map = bayTex; bay.material.color.set('#ffffff'); bay.material.needsUpdate = true; }
    const FLOE = ['#93bad4', '#9ac0d8', '#8eb6d0', '#a0c5dc'];
    for (let i = 0; i < 140; i++) {
      const x = (rnd() - 0.5) * 4200, z = -900 + rnd() * 2600, ry = rnd() * 3, s = (z > 620 && Math.abs(x) < 1300 ? 24 : 40) + rnd() * 60;
      if (Math.abs(x) < 900 && z < 680) continue;
      if (z < -100 && Math.abs(x) < 1500) continue;
      if (Math.abs(x) < 760 && z < 1400) continue;   // keep the ice in front of the camera smooth
      const near = z > 620 && Math.abs(x) < 1300;
      K.add('box', x, 1.5, z, s * 1.5, 3, s, FLOE[i % 4], 0, ry, 0);
      // A pressure ridge along some floes' edges: low on the near side.
      if (i % 3 === 0) for (let k = 0; k < 3; k++) K.add('rock', x + Math.cos(ry) * (k - 1) * s * 0.4, 0, z - Math.sin(ry) * (k - 1) * s * 0.4 + s * 0.5, s * 0.22, near ? 6 + rnd() * 8 : 10 + rnd() * 26, s * 0.14, ICE[(i + k) % 4], rnd(), ry, 0);
    }

    // ---------- moving scenery ----------
    // Akainu's magma pools: glowing, bubbling, steaming where they meet the ice, with a warm light.
    const pools = env.pools || [];
    if (pools.length) {
      const per = 9;
      const steam = new THREE.InstancedMesh(G.sphere, new THREE.MeshLambertMaterial({ color: '#f4f6f8', transparent: true, opacity: 0.16, depthWrite: false }), pools.length * per);
      const blobs = new THREE.InstancedMesh(G.glowBall, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }), pools.length * 6);
      for (let i = 0; i < pools.length * 6; i++) blobs.setColorAt(i, new THREE.Color(['#ff7a2a', '#ffb347', '#ff4a1a'][i % 3]));
      g.add(steam, blobs);
      const lights = pools.map(([x, z]) => { const l = new THREE.PointLight('#ff7a3a', 1.1, 240, 1.6); l.position.set(x, 24, z); g.add(l); return l; });
      for (const [x, z, r] of pools) for (let k = 0; k < 10; k++) {
        const a = k / 10 * TAU, v = hash(k, x);
        K.add('rock', x + Math.cos(a) * (r + 6), 1.5, z + Math.sin(a) * (r + 6), 8 + v * 8, 3 + v * 3, 6 + v * 4, '#3a2c28', v, a, 0);
      }
      tick.push(clock => {
        pools.forEach(([x, z, r], i) => {
          for (let k = 0; k < per; k++) {
            const ph = (clock * 0.22 + k / per + i * 0.31) % 1, s = (8 + ph * 26) * (1 - ph * 0.6);
            setI(steam, i * per + k, x + Math.sin(k * 2.3 + clock * 0.5) * r * 0.5 + ph * 30, 6 + ph * 120, z + Math.cos(k * 1.7) * r * 0.5, s, s * 0.8, s);
          }
          for (let k = 0; k < 6; k++) {
            const ph = (clock * 0.9 + k / 6 + i * 0.4) % 1, s = 3 + Math.sin(ph * PI) * 6;
            setI(blobs, i * 6 + k, x + Math.cos(k * 1.9) * r * 0.55, 1 + ph * 3, z + Math.sin(k * 2.7) * r * 0.55, s, s * 0.6, s);
          }
          lights[i].intensity = 1 + Math.sin(clock * 7 + i * 2) * 0.15 + Math.sin(clock * 17 + i) * 0.08;
        });
        steam.instanceMatrix.needsUpdate = true; blobs.instanceMatrix.needsUpdate = true;
      });
    }

    // Akainu's meteor volcano: magma fists raining down on the bay beyond the field, bursting into steam.
    const hits = [[-1160, -250, 11, 0], [-1500, 420, 13, 4.5], [1360, 260, 12, 2.5], [1060, -660, 14, 8], [-700, 1500, 15, 6.5]];
    const trailN = 14, burstN = 10;
    const heads = new THREE.InstancedMesh(G.glowBall, new THREE.MeshBasicMaterial({ color: '#ffb347', fog: false }), hits.length);
    const trail = new THREE.InstancedMesh(G.glowBall, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }), hits.length * trailN);
    const burst = new THREE.InstancedMesh(G.sphere, new THREE.MeshLambertMaterial({ color: '#f2f4f6', transparent: true, opacity: 0.28, depthWrite: false }), hits.length * burstN);
    for (let i = 0; i < hits.length * trailN; i++) trail.setColorAt(i, new THREE.Color(['#ff5a1a', '#ff8a2a', '#c8301a'][i % 3]));
    g.add(heads, trail, burst);
    tick.push(clock => {
      hits.forEach(([x, z, period, off], i) => {
        const t = ((clock + off) % period) / period, fall = 0.18, sx = x + 480, sy = 1150, sz = z - 260;
        const k = Math.min(1, t / fall), hx = sx + (x - sx) * k, hy = sy + (0 - sy) * k, hz = sz + (z - sz) * k;
        const on = t < fall;
        setI(heads, i, hx, hy, hz, on ? 26 : 0.01, on ? 26 : 0.01, on ? 26 : 0.01);
        for (let j = 0; j < trailN; j++) {
          const f = Math.max(0, k - j * 0.025), s = on ? 20 * (1 - j / trailN) : 0.01;
          setI(trail, i * trailN + j, sx + (x - sx) * f, sy + (0 - sy) * f, sz + (z - sz) * f, s, s, s);
        }
        const b = t >= fall ? Math.min(1, (t - fall) / 0.35) : 0, live = t >= fall && b < 1;
        for (let j = 0; j < burstN; j++) {
          const a = j / burstN * TAU, r = 30 + b * 160, s = live ? (30 + b * 90) * (1 - b * 0.6) : 0.01;
          setI(burst, i * burstN + j, x + Math.cos(a) * r, 20 + b * (60 + (j % 3) * 70), z + Math.sin(a) * r, s, s * 0.8, s);
        }
      });
      heads.instanceMatrix.needsUpdate = true; trail.instanceMatrix.needsUpdate = true; burst.instanceMatrix.needsUpdate = true;
    });

    // Cannon fire from the siege walls on the bay's arms and from the Marine warships.
    const guns = [];
    for (const sd of [-1, 1]) for (let z = -410; z < 60; z += 80) if (sd > 0 || z < -300 || z > -60) guns.push([sd * 902, 28, z, sd, 0]);   // not into Moby Dick's face
    for (const [x, z] of [[1080, -280], [1300, -580], [1160, 200]]) guns.push([x - 40, 40, z + 50, 0, 1]);
    const gunN = guns.length, puffN = 4;
    const flash = new THREE.InstancedMesh(G.glowBall, new THREE.MeshBasicMaterial({ color: '#ffd27a' }), gunN);
    const puffs = new THREE.InstancedMesh(G.sphere, new THREE.MeshLambertMaterial({ color: '#e8e6e2', transparent: true, opacity: 0.5, depthWrite: false }), gunN * puffN);
    g.add(flash, puffs);
    tick.push(clock => {
      guns.forEach(([x, y, z, dx, dz], i) => {
        const period = 5 + (i * 7) % 6, t = ((clock + i * 1.37) % period);
        const fs = t < 0.12 ? 9 * (1 - t / 0.12) + 2 : 0.01;
        setI(flash, i, x + dx * 8, y, z + dz * 8, fs, fs, fs);
        for (let j = 0; j < puffN; j++) {
          const a = Math.min(1, t / 2.6), s = t < 2.6 ? (8 + a * 30 + j * 4) * (1 - a * 0.7) : 0.01;
          setI(puffs, i * puffN + j, x + dx * (14 + a * 50 + j * 9), y + a * 40 + j * 5, z + dz * (14 + a * 50 + j * 9) + (j - 1.5) * 6, s, s, s);
        }
      });
      flash.instanceMatrix.needsUpdate = true; puffs.instanceMatrix.needsUpdate = true;
    });

    gulls(g, tick, G, rnd, 18, 0, -50);

  };

  // ---------- Marineford: the ice ----------
  GROUND_PAINT.op_ice = (x, w, h, r) => {
    x.fillStyle = '#9cc2da'; x.fillRect(0, 0, w, h);
    // Clear dark ice over deep water, and white frost, in broad patches; the field's edge fades into the bay round it.
    for (let i = 0; i < 90; i++) {
      x.fillStyle = r() < 0.45 ? `rgba(84,136,178,${0.16 + r() * 0.22})` : `rgba(226,240,248,${0.2 + r() * 0.3})`;
      x.beginPath(); x.ellipse(r() * w, r() * h, 10 + r() * 44, 6 + r() * 24, r() * 3, 0, TAU); x.fill();
    }
    for (const [a, b, c, d] of [[0, 0, 0, 14], [0, h, 0, h - 14], [0, 0, 18, 0], [w, 0, w - 18, 0]]) {
      const gr = x.createLinearGradient(a, b, c, d); gr.addColorStop(0, 'rgba(151,189,214,1)'); gr.addColorStop(1, 'rgba(151,189,214,0)');
      x.fillStyle = gr; x.fillRect(Math.min(a, c), Math.min(b, d), Math.abs(c - a) || w, Math.abs(d - b) || h);
    }
    // Frozen ripples, then cracks: white ridges with a darker hairline beside them.
    x.lineWidth = 1;
    for (let i = 0; i < 46; i++) {
      const cx = r() * w, cy = r() * h, rr = 8 + r() * 26;
      x.strokeStyle = `rgba(255,255,255,${0.25 + r() * 0.3})`;
      x.beginPath(); x.arc(cx, cy, rr, PI * (1.1 + r() * 0.2), PI * (1.7 + r() * 0.2)); x.stroke();
    }
    for (let i = 0; i < 40; i++) {
      let px = r() * w, py = r() * h;
      const pts = [[px, py]];
      for (let k = 0; k < 5; k++) { px += (r() - 0.5) * 50; py += (r() - 0.5) * 30; pts.push([px, py]); }
      for (const [col, lw, o] of [['rgba(60,110,150,0.45)', 1, 1], ['rgba(240,250,255,0.6)', 1.1, 0]]) {
        x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.moveTo(pts[0][0] + o, pts[0][1] + o);
        for (const [a, b] of pts) x.lineTo(a + o, b + o);
        x.stroke();
      }
    }
    // Meltwater and radiating cracks round Akainu's magma pools.
    const M = MAPS.opmarineford, pools = (M && M.env.pools) || [];
    const u = X => (X + FIELD_X + 90) / (FIELD_X * 2 + 180) * w, v = Z => (Z + 90) / (FIELD_Z + 180) * h;
    for (const [px, pz, pr] of pools) {
      const cx = u(px), cy = v(pz), rx = (pr + 26) / (FIELD_X * 2 + 180) * w, ry = (pr + 26) / (FIELD_Z + 180) * h;
      x.fillStyle = 'rgba(70,110,140,0.4)'; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, TAU); x.fill();
      x.fillStyle = 'rgba(40,30,28,0.35)'; x.beginPath(); x.ellipse(cx, cy, rx * 0.8, ry * 0.8, 0, 0, TAU); x.fill();
      x.strokeStyle = 'rgba(50,84,116,0.45)'; x.lineWidth = 1;
      for (let k = 0; k < 9; k++) {
        const a = k / 9 * TAU + r() * 0.5, l = 1.3 + r() * 0.9;
        x.beginPath(); x.moveTo(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry); x.lineTo(cx + Math.cos(a) * rx * l, cy + Math.sin(a) * ry * l); x.stroke();
      }
    }
    // Skid marks from the fighting.
    x.strokeStyle = 'rgba(255,255,255,0.4)'; x.lineWidth = 0.8;
    for (let i = 0; i < 60; i++) { const a = r() * w, b = r() * h, d = r() * TAU; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(d) * 14, b + Math.sin(d) * 6); x.stroke(); }
  };
  // ---------- The Thousand Sunny ----------
  const WOOD = '#c58a4e', WOOD_D = '#9a6234', PLANK = '#d6a46a', CREAM = '#f6e9cc', RAIL = '#e8c890', RAIL_CAP = '#fff2d8';
  // The Straw Hat jolly roger: a skull in a straw hat over crossed bones.
  function strawHatRoger(x, cx, cy, s, bone, ink) {
    x.lineCap = 'round'; x.strokeStyle = bone; x.fillStyle = bone; x.lineWidth = 0.2 * s;
    for (const sd of [-1, 1]) {
      x.beginPath(); x.moveTo(cx - 0.9 * s, cy + sd * -0.55 * s + 0.2 * s); x.lineTo(cx + 0.9 * s, cy + sd * 0.55 * s + 0.2 * s); x.stroke();
      for (const e of [-1, 1]) for (const k of [-1, 1]) { x.beginPath(); x.arc(cx + e * 0.92 * s + k * 0.06 * s, cy + e * sd * 0.55 * s + 0.2 * s + k * 0.09 * s, 0.13 * s, 0, TAU); x.fill(); }
    }
    x.beginPath(); x.ellipse(cx, cy, 0.5 * s, 0.46 * s, 0, 0, TAU); x.fill();
    x.fillRect(cx - 0.27 * s, cy + 0.28 * s, 0.54 * s, 0.26 * s);
    x.fillStyle = ink;
    for (const sd of [-1, 1]) { x.beginPath(); x.ellipse(cx + sd * 0.19 * s, cy + 0.02 * s, 0.13 * s, 0.15 * s, 0, 0, TAU); x.fill(); }
    x.beginPath(); x.moveTo(cx, cy + 0.16 * s); x.lineTo(cx - 0.06 * s, cy + 0.27 * s); x.lineTo(cx + 0.06 * s, cy + 0.27 * s); x.fill();
    for (let i = -2; i <= 2; i++) x.fillRect(cx + i * 0.1 * s - 0.015 * s, cy + 0.38 * s, 0.03 * s, 0.16 * s);
    // The hat: a wide straw brim, the crown, the red band.
    x.fillStyle = '#f2c94c'; x.beginPath(); x.ellipse(cx, cy - 0.3 * s, 0.8 * s, 0.17 * s, 0, 0, TAU); x.fill();
    x.beginPath(); x.ellipse(cx, cy - 0.42 * s, 0.46 * s, 0.32 * s, 0, PI, TAU); x.fill();
    x.fillStyle = '#c8302a'; x.fillRect(cx - 0.45 * s, cy - 0.46 * s, 0.9 * s, 0.12 * s);
    x.strokeStyle = 'rgba(120,80,20,0.6)'; x.lineWidth = 0.025 * s;
    x.beginPath(); x.ellipse(cx, cy - 0.3 * s, 0.8 * s, 0.17 * s, 0, 0, TAU); x.stroke();
  }
  function strawHatFlag(api) {
    return api.canvas(256, 160, (x, w, h) => { x.fillStyle = '#141416'; x.fillRect(0, 0, w, h); strawHatRoger(x, w / 2, h * 0.52, 66, '#f4f2ea', '#141416'); });
  }

  BLOCK_STYLES.op_quarterdeck = (K, b) => sunnyDeck(K, b, 1);
  BLOCK_STYLES.op_foredeck = (K, b) => sunnyDeck(K, b, -1);
  // A raised deck at one end: planked, a balustrade along its edge over the lawn, two stairs down.
  function sunnyDeck(K, b, dir) {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, fx = dir > 0 ? x1 : x0;
    K.add('box', cx, h / 2, cz, x1 - x0, h, z1 - z0, WOOD);
    K.add('box', cx, h - 0.2, cz, x1 - x0, 0.6, z1 - z0, PLANK);
    for (let z = z0 + 14; z < z1; z += 14) K.add('box', cx, h + 0.15, z, x1 - x0, 0.3, 0.9, WOOD_D);
    K.add('box', fx, h / 2, cz, 3, h, z1 - z0, WOOD_D);
    const stairs = [[110, 150], [410, 450]];
    for (let z = z0 + 8; z < z1 - 4; z += 16) if (!stairs.some(([a, c]) => z > a - 6 && z < c + 6)) K.add('box', fx - dir * 3, h + 7, z, 2.4, 14, 2.4, CREAM);
    for (let k = 0; k < stairs.length + 1; k++) {
      const za = k ? stairs[k - 1][1] + 6 : z0 + 4, zb = k < stairs.length ? stairs[k][0] - 6 : z1 - 4;
      K.add('box', fx - dir * 3, h + 14, (za + zb) / 2, 3, 2.4, zb - za, CREAM);
    }
    for (const [a, c] of stairs) for (let st = 0; st < 3; st++) {
      const top = h * (3 - st) / 4;
      K.add('box', fx + dir * (5 + st * 9), top / 2, (a + c) / 2, 9, top, c - a, st % 2 ? PLANK : WOOD);
    }
  }
  // The deckhouses: the galley astern (portholes, a chimney, tangerine trees on its roof terrace) and Franky's workshop
  // forward (a big round window, the ship's wheel, a cannon on the roof).
  function deckhouse(K, b, galley) {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, base = 22, w = x1 - x0, d = z1 - z0;
    const fx = galley ? x1 : x0, dir = galley ? 1 : -1;
    K.add('box', cx, base + (h - base) / 2, cz, w, h - base, d, galley ? CREAM : '#efe2c8');
    K.add('box', cx, h - 2, cz, w + 6, 4, d + 6, WOOD_D);
    K.add('box', cx, base + 3, cz, w + 2, 6, d + 2, WOOD);
    for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) K.add('box', px, (base + h) / 2, pz, 4, h - base, 4, WOOD_D);
    // Front (toward the camera) and the end facing the lawn.
    for (let i = 0; i < 4; i++) {
      const x = x0 + (i + 0.5) * w / 4;
      K.add('cyl', x, base + 40, z1 + 0.8, 7, 1.2, 7, WOOD_D, PI / 2, 0, 0);
      K.add('cyl', x, base + 40, z1 + 1.2, 5.4, 1.2, 5.4, '#7fc4e8', PI / 2, 0, 0);
    }
    K.add('box', fx + dir * 0.8, base + 20, cz + 20, 1.2, 40, 22, galley ? '#3a8a4a' : '#2f6fc0');
    K.add('sphere', fx + dir * 1.6, base + 20, cz + 28, 1.6, 1.6, 1.6, '#e2b84a');
    for (let k = 0; k < 4; k++) K.add('box', cx + (k - 1.5) * (w / 4.5), h + 6, z1 + 1, 3, 12, 3, RAIL_CAP);
    K.add('box', cx, h + 12, z1 + 1, w, 2.4, 3, RAIL_CAP);
    K.add('box', fx + dir, h + 12, cz, 3, 2.4, d, RAIL_CAP);
    if (galley) {
      K.add('cyl', x0 + 30, h + 22, z0 + 30, 7, 44, 7, '#8a8a90');
      K.add('cyl', x0 + 30, h + 45, z0 + 30, 9, 3, 9, '#5a5a60');
      // Nami's tangerine grove on the roof terrace.
      for (const [tx, tz] of [[x0 + 70, z0 + 50], [x0 + 120, z0 + 40], [x0 + 160, z0 + 70]]) mikanTree(K, tx, h, tz, 1);
      // The ship's wheel on the galley's lawn end.
      K.add('cyl', fx + dir * 2, base + 26, cz - 26, 13, 2, 13, WOOD_D, 0, 0, PI / 2);
      for (let k = 0; k < 8; k++) K.add('box', fx + dir * 3, base + 26 + Math.sin(k / 8 * TAU) * 14, cz - 26 + Math.cos(k / 8 * TAU) * 14, 2, 4, 2, WOOD);
    } else {
      K.add('cyl', fx + dir * 0.8, base + 40, cz - 22, 18, 1.4, 18, WOOD_D, 0, 0, PI / 2);
      K.add('cyl', fx + dir * 1.2, base + 40, cz - 22, 15, 1.4, 15, '#7fc4e8', 0, 0, PI / 2);
      K.add('box', fx + dir * 1.4, base + 40, cz - 22, 1, 30, 2, WOOD_D);
      K.add('box', fx + dir * 1.4, base + 40, cz - 22, 1, 2, 30, WOOD_D);
      K.add('box', cx, h + 7, cz, 26, 10, 20, '#3a3a40');
      K.add('cyl', cx + dir * 22, h + 10, cz, 4, 40, 4, '#2b2b30', 0, 0, PI / 2);
      for (let i = 0; i < 5; i++) K.add('cone', x0 + 20 + i * 36, h + 0.5, z0 + 20, 3, 3 + (i % 3) * 3, 3, '#f2c94c');   // Franky's stars
    }
  }
  BLOCK_STYLES.op_galley = (K, b) => deckhouse(K, b, true);
  BLOCK_STYLES.op_workshop = (K, b) => deckhouse(K, b, false);
  function mikanTree(K, x, y, z, s) {
    K.add('cyl', x, y + 9 * s, z, 2.4 * s, 18 * s, 2.4 * s, '#6a4a2a');
    K.add('sphere', x, y + 26 * s, z, 15 * s, 13 * s, 15 * s, '#3f8f3a');
    K.add('sphere', x + 6 * s, y + 32 * s, z - 4 * s, 10 * s, 9 * s, 10 * s, '#4a9f42');
    for (let k = 0; k < 7; k++) K.add('sphere', x + Math.cos(k * 2.3) * 13 * s, y + 22 * s + (k % 3) * 5 * s, z + Math.sin(k * 2.3) * 13 * s, 2.6 * s, 2.6 * s, 2.6 * s, '#ff9a1a');
  }
  function planter(K, b) {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, (h + 22) / 2, cz, x1 - x0, h - 22, z1 - z0, WOOD);
    K.add('box', cx, h - 1, cz, x1 - x0 + 3, 2, z1 - z0 + 3, WOOD_D);
    K.add('box', cx, h - 0.5, cz, x1 - x0 - 4, 1, z1 - z0 - 4, '#5a3a22');
  }
  BLOCK_STYLES.op_mikan = (K, b) => { planter(K, b); mikanTree(K, (b[0] + b[1]) / 2, b[4], (b[2] + b[3]) / 2, 1.3); };
  BLOCK_STYLES.op_garden = (K, b) => {
    planter(K, b);
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    // Usopp's Pop Greens: odd leafy plants, a sunflower, a spiky cactus.
    for (let k = 0; k < 6; k++) K.add('cone', cx + Math.cos(k) * 12, h, cz + Math.sin(k) * 12, 5, 16 + (k % 3) * 8, 3, ['#3f9f3a', '#5abf4a', '#2f8a3a'][k % 3], Math.sin(k) * 0.5, k, Math.cos(k) * 0.5);
    K.add('cyl', cx - 8, h + 16, cz + 6, 1.4, 32, 1.4, '#3f8f3a');
    K.add('cyl', cx - 8, h + 33, cz + 7, 9, 2, 9, '#ffd23a', PI / 2 - 0.3, 0, 0);
    K.add('cyl', cx - 8, h + 33, cz + 7.6, 4, 2.2, 4, '#6a4a2a', PI / 2 - 0.3, 0, 0);
    K.add('cyl', cx + 12, h + 12, cz - 10, 5, 24, 5, '#4aa04a');
    for (let k = 0; k < 6; k++) K.add('cone', cx + 12 + Math.cos(k) * 5, h + 6 + k * 3, cz - 10 + Math.sin(k) * 5, 1, 4, 1, '#e8f0c8', 0, 0, PI / 2 * Math.sign(Math.cos(k)));
  };
  BLOCK_STYLES.op_barrels = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (const [dx, dz] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) {
      K.add('cyl', cx + dx, h / 2, cz + dz, 8.5, h, 8.5, '#a8743e');
      for (const y of [3, h - 3]) K.add('cyl', cx + dx, y, cz + dz, 8.9, 1.4, 8.9, '#5a5a60');
    }
    K.add('cyl', cx, h + 7, cz, 7, 18, 7, '#a8743e', PI / 2, 0.6, 0);
  };
  BLOCK_STYLES.op_mastbench = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('cyl', cx, h / 2, cz, (x1 - x0) / 2, h, (z1 - z0) / 2, WOOD);
    K.add('cyl', cx, h + 0.4, cz, (x1 - x0) / 2 + 1, 1.2, (z1 - z0) / 2 + 1, PLANK);
  };
  BLOCK_STYLES.op_mainmast = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = (x1 - x0) / 2;
    K.add('cyl', cx, h / 2, cz, r * 0.9, h, r * 0.9, '#8a5a32');
    for (let y = 40; y < h - 80; y += 60) K.add('cyl', cx, y, cz, r * 0.95, 3, r * 0.95, '#5a5a60');
    // The crow's nest: the round lookout (Zoro's gym) near the top, windows all round.
    K.add('cyl', cx, h - 60, cz, 52, 46, 52, CREAM);
    K.add('cyl', cx, h - 84, cz, 56, 4, 56, WOOD_D);
    for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; K.add('box', cx + Math.cos(a) * 52.5, h - 58, cz + Math.sin(a) * 52.5, 10, 16, 10, '#7fc4e8', 0, -a, 0); }
    K.add('cone', cx, h - 37, cz, 58, 26, 58, '#c8302a');
    K.add('cyl', cx, h + 26, cz, 2, 70, 2, '#5a3a22');
    // Yards for the sail, braced round toward the bow; the swing hanging from a branch low down.
    for (const y of [258, 452]) K.add('box', cx, y, cz + 24, 400, 6, 6, '#7a4a28', 0, 0.3, 0);
    K.add('box', cx + 26, 132, cz + 24, 54, 5, 5, '#7a4a28');
  };

  DISTRICT_PROPS.op_sunny = (K, g, L, env, rnd, tick, api) => {
    const G = makeGeos();
    // Bulwarks round the deck, with cannons run out and lifebuoys.
    for (const [cx, cz, sx, sz] of [[0, -85, 1620, 10], [0, 645, 1620, 10], [-805, 280, 10, 720], [805, 280, 10, 720]]) {
      K.add('box', cx, 17, cz, sx, 34, sz, RAIL);
      K.add('box', cx, 35, cz, sx + 3, 3, sz + 3, RAIL_CAP);
      K.add('box', cx, 6, cz, sx + 1, 3, sz + 1, WOOD_D);
    }
    for (let x = -690; x <= 690; x += 115) for (const [z, sd] of [[-90, -1], [650, 1]]) {
      if (Math.abs(x) < 60) continue;
      K.add('box', x, 18, z + sd * 0.6, 12, 10, 1, '#3a2a1e');
      K.add('cyl', x, 18, z + sd * 7, 3, 14, 3, '#2b2b30', PI / 2, 0, 0);
    }
    for (const [x, z, sd] of [[-460, 650, 1], [460, 650, 1], [-460, -90, -1], [460, -90, -1], [0, -90, -1]]) {
      K.add('cyl', x, 22, z + sd * 1.5, 9, 3, 9, '#ff7a2a', PI / 2, 0, 0);
      K.add('cyl', x, 22, z + sd * 2, 4.5, 3.2, 4.5, '#ffffff', PI / 2, 0, 0);
    }
    // The hull: planked sides down to the sea, a cream band under the bulwarks, round ends; the lion at the bow.
    K.add('box', 0, -35, 280, 1620, 70, 740, WOOD);
    for (const y of [-12, -34, -54]) for (const z of [-90.6, 650.6]) K.add('box', 0, y, z, 1620, 2.4, 1, WOOD_D);
    for (const z of [-90.8, 650.8]) K.add('box', 0, -4, z, 1620, 6, 1, CREAM);
    // Bow and stern: half-cylinders squashed to the hull's beam, decked over at the bulwarks' height and railed.
    for (const sd of [-1, 1]) {
      const len = sd > 0 ? 200 : 120, t0 = sd > 0 ? 0 : PI;
      const parts = [[new THREE.CylinderGeometry(1, 0.86, 1, 32, 1, false, t0, PI), WOOD, -15, 98, 1],
        [new THREE.CylinderGeometry(1, 1, 1, 32, 1, false, t0, PI), PLANK, 34.6, 1.2, 0.97],
        [new THREE.CylinderGeometry(1, 1, 1, 32, 1, true, t0, PI), RAIL_CAP, 40, 12, 1.0]];
      for (const [geo, col, y, hgt, k] of parts) {
        const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide }));
        m.position.set(sd * 810, y, 280); m.scale.set(len * k, hgt, 370 * k); m.castShadow = m.receiveShadow = true;
        g.add(m);
      }
    }
    // Stern windows and lanterns.
    for (let i = 0; i < 5; i++) {
      const z = 200 + i * 40, r = 0.86 + 0.14 * (64 + 6) / 98, x = -(810 + 120 * r * Math.sqrt(1 - ((z - 280) / (370 * r)) ** 2)) - 0.8;
      K.add('box', x, 6, z, 1.6, 22, 16, '#2a4a6a', 0, Math.atan2(z - 280, 370 * r) * 0.3, 0);
    }
    for (const z of [150, 410]) { K.add('cyl', -905, 50, z, 1.4, 30, 1.4, '#3a3a40'); K.add('glowBall', -905, 68, z, 5, 7, 5, '#ffd27a'); }
    // The Sunny's lion: a round smiling face in a mane of petals, turned a little toward the camera.
    const F = framed(K, 1030, 280, -0.55, 0);
    F('cyl', -40, 40, 0, 26, 90, 26, '#f2c94c', 0, 0, -0.9);
    F('sphere', 0, 96, 0, 30, 62, 62, '#ffd84a');
    for (let k = 0; k < 18; k++) {
      const a = k / 18 * TAU;
      F('cone', -6, 96 + Math.cos(a) * 54, Math.sin(a) * 54, 6, 32, 16, k % 2 ? '#ff9b2a' : '#ffb030', a, 0, 0);
    }
    F('sphere', 26, 86, 0, 10, 18, 26, '#fff0b0');
    F('sphere', 34, 96, 0, 6, 8, 10, '#3a2a24');
    for (const sd of [-1, 1]) {
      F('sphere', 24, 110, sd * 22, 4, 9, 6, '#1a1a1e');
      F('box', 26, 80, sd * 12, 2, 2, 18, '#3a2a24', sd * 0.5, 0, 0);
    }

    // The mainsail with the Straw Hat jolly roger, and the flag on the crow's nest.
    const mast = env.blocks.find(b => b[5] === 'op_mainmast');
    if (mast) {
      const mx = (mast[0] + mast[1]) / 2, mz = (mast[2] + mast[3]) / 2, mh = mast[4];
      const tex = api.canvas(256, 256, (x, w, h) => {
        x.fillStyle = '#f7f5ee'; x.fillRect(0, 0, w, h);
        x.fillStyle = 'rgba(0,0,0,0.05)'; for (let i = 0; i < w; i += 32) x.fillRect(i, 0, 2, h);
        strawHatRoger(x, w / 2, h * 0.54, 84, '#141416', '#f7f5ee');
      });
      const sw = 380, sh = 186;
      const geo = new THREE.PlaneGeometry(sw, sh, 8, 4);
      const base = Float32Array.from(geo.attributes.position.array);
      const sail = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
      sail.position.set(mx, 355, mz + 26); sail.rotation.y = 0.3; sail.castShadow = true;
      g.add(sail);
      tick.push(clock => {
        const p = geo.attributes.position.array;
        for (let i = 0; i < p.length; i += 3) {
          const u = base[i] / (sw / 2), v = base[i + 1] / (sh / 2);
          p[i + 2] = (1 - u * u) * (1 - v * v * 0.5) * (22 + Math.sin(clock * 1.3) * 4);
        }
        geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
      });
      flags(g, tick, strawHatFlag(api), [[mx + 2, mh + 34, mz, 70, 44, 0, 0]]);
      // The swing on its branch, swaying.
      const swing = new THREE.Group(), ropeM = lambert('#d8c8a0');
      for (const sd of [-1, 1]) { const r = new THREE.Mesh(G.box, ropeM); r.scale.set(0.8, 96, 0.8); r.position.set(0, -48, sd * 8); swing.add(r); }
      const seat = new THREE.Mesh(G.box, lambert('#8a5a32')); seat.scale.set(10, 2, 20); seat.position.set(0, -96, 0); swing.add(seat);
      swing.position.set(mx + 44, 130, mz + 24); g.add(swing);
      tick.push(clock => { swing.rotation.z = Math.sin(clock * 1.4) * 0.12; });
    }

    // The sea: a tiled swell scrolling past as she sails east, foam along the waterline and a wake from the bow.
    const seaTex = api.canvas(256, 256, (x, w, h) => {
      const r = (() => { let q = 7; return () => (q = (q * 16807) % 2147483647) / 2147483647; })();
      x.fillStyle = '#1f6fb4'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) {
        const px = r() * w, py = r() * h, l = 10 + r() * 30;
        x.strokeStyle = r() < 0.5 ? 'rgba(120,190,240,0.45)' : 'rgba(20,70,130,0.5)'; x.lineWidth = 1.5 + r() * 2;
        for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { x.beginPath(); x.moveTo(px + ox, py + oy); x.quadraticCurveTo(px + ox + l / 2, py + oy - 4, px + ox + l, py + oy); x.stroke(); }
      }
      for (let i = 0; i < 40; i++) { x.fillStyle = 'rgba(255,255,255,0.5)'; x.fillRect(r() * w, r() * h, 2, 1); }
    });
    seaTex.wrapS = seaTex.wrapT = THREE.RepeatWrapping; seaTex.repeat.set(40, 40);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000), new THREE.MeshPhongMaterial({ map: seaTex, specular: '#bfe6ff', shininess: 40 }));
    sea.rotation.x = -PI / 2; sea.position.set(0, -60, 280); sea.receiveShadow = true;
    g.add(sea);
    const foamM = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, depthWrite: false });
    const strips = [-1, 1].map(sd => { const m = new THREE.Mesh(G.box, foamM); m.position.set(0, -59.5, 280 + sd * 376); g.add(m); return m; });
    const nF = 70, foam = new THREE.InstancedMesh(G.sphere, foamM, nF);
    const fd = Array.from({ length: nF }, (_, i) => ({ side: i % 2 ? 1 : -1, ph: rnd(), v: 0.1 + rnd() * 0.06, j: (rnd() - 0.5) * 30, s: 0.7 + rnd() * 0.6, bow: i < 16 }));
    g.add(foam);
    tick.push(clock => {
      seaTex.offset.set(-clock * 0.05, Math.sin(clock * 0.2) * 0.01);
      strips.forEach((m, i) => m.scale.set(1640, 1, 10 + Math.sin(clock * 2 + i * 2) * 3));
      fd.forEach((f, i) => {
        const ph = (f.ph + clock * f.v) % 1;
        let x, z, s;
        if (f.bow) { x = 1010 - ph * 260; z = 280 + f.side * (60 + ph * 330) + f.j; s = (8 + ph * 14) * f.s; }       // the bow wave peeling off
        else { x = -930 - ph * 1500; z = 280 + f.side * (300 + ph * 520) + f.j * (1 + ph * 3); s = (16 + ph * 30) * (1 - ph * 0.85) * f.s; }   // the wake astern
        setI(foam, i, x, -59, z, s * 1.6, 1, s, 0, f.side * 0.4, 0);
      });
      foam.instanceMatrix.needsUpdate = true;
    });

    gulls(g, tick, G, rnd, 14, 0, 200);

    // A Sea King surfacing astern now and then, looking the ship over, and sinking again.
    const kingN = 12, kingSeg = new THREE.InstancedMesh(G.sphere, lambert('#7a5aa8'), kingN), belly = new THREE.InstancedMesh(G.sphere, lambert('#f2d27a'), kingN);
    const head = new THREE.Group();
    const hd = new THREE.Mesh(G.sphere, lambert('#7a5aa8')); hd.scale.set(70, 46, 50); head.add(hd);
    const jaw = new THREE.Mesh(G.sphere, lambert('#f2d27a')); jaw.scale.set(64, 18, 40); jaw.position.set(14, -30, 0); head.add(jaw);
    for (const sd of [-1, 1]) {
      const eye = new THREE.Mesh(G.sphere, new THREE.MeshBasicMaterial({ color: '#ffe23a' })); eye.scale.set(10, 10, 6); eye.position.set(30, 16, sd * 40); head.add(eye);
      const fin = new THREE.Mesh(G.cone, lambert('#c8302a')); fin.scale.set(16, 60, 6); fin.position.set(-40, 30, sd * 30); fin.rotation.set(sd * 0.5, 0, 0.8); head.add(fin);
    }
    g.add(kingSeg, belly, head);
    tick.push(clock => {
      const T = 26, t = (clock % T) / T, up = t < 0.15 ? t / 0.15 : t < 0.6 ? 1 : t < 0.75 ? 1 - (t - 0.6) / 0.15 : 0;
      const k = smooth(up), bx = -380, bz = -1150, y0 = -200 - 380 * (1 - k);
      // The neck rises out of the sea in a lazy S, the head on top.
      for (let i = 0; i < kingN; i++) {
        const f = i / (kingN - 1), r = 52 - f * 16;
        const x = bx + 170 * (1 - f) + 40 * Math.sin(f * PI * 2 + clock * 0.6), y = y0 + 440 * f, z = bz + Math.sin(f * 3 + clock * 0.4) * 16;
        setI(kingSeg, i, x, y, z, r, r, r); setI(belly, i, x + 8, y - 4, z + r * 0.45, r * 0.8, r * 0.8, r * 0.6);
      }
      head.position.set(bx + 40 * Math.sin(PI * 2 + clock * 0.6) + 10, y0 + 470, bz);
      head.rotation.set(0, PI * 0.15 + Math.sin(clock * 0.5) * 0.3, -0.3 + Math.sin(clock * 0.8) * 0.1);
      kingSeg.instanceMatrix.needsUpdate = true; belly.instanceMatrix.needsUpdate = true;
    });
  };
  const lambert = c => new THREE.MeshLambertMaterial({ color: c });

  // The lawn deck, with planks at the ends and along the bulwarks.
  GROUND_PAINT.op_lawn = (x, w, h, r) => {
    x.fillStyle = PLANK; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(120,70,30,0.5)'; x.lineWidth = 1;
    for (let j = 0; j < h; j += 5) { x.beginPath(); x.moveTo(0, j); x.lineTo(w, j); x.stroke(); }
    const u = X => (X + FIELD_X + 90) / (FIELD_X * 2 + 180) * w, v = Z => (Z + 90) / (FIELD_Z + 180) * h;
    const lx0 = u(-540), lx1 = u(540), lz0 = v(-74), lz1 = v(634);
    for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? '#66b846' : '#70c24e'; x.fillRect(lx0 + (lx1 - lx0) * i / 12, lz0, (lx1 - lx0) / 12 + 1, lz1 - lz0); }
    for (let i = 0; i < 900; i++) { x.fillStyle = r() < 0.5 ? 'rgba(40,110,30,0.35)' : 'rgba(170,230,120,0.35)'; x.fillRect(lx0 + r() * (lx1 - lx0), lz0 + r() * (lz1 - lz0), 1.5, 2.5); }
    for (let i = 0; i < 26; i++) { x.fillStyle = ['#ffffff', '#ffe23a', '#ff8ac8'][i % 3]; x.beginPath(); x.arc(lx0 + r() * (lx1 - lx0), lz0 + r() * (lz1 - lz0), 1.3, 0, TAU); x.fill(); }
    x.strokeStyle = 'rgba(120,70,30,0.8)'; x.lineWidth = 2; x.strokeRect(lx0, lz0, lx1 - lx0, lz1 - lz0);
  };
})();
