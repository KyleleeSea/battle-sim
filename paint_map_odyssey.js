'use strict';
// How the Odyssey's maps look. The Island of the Cyclops: Polyphemus's cliff with the cave mouth and its door-stone
// (all of it fades when the camera swings round behind), the wine-dark sea rolling onto the beach, Odysseus's black
// ship drawn up in the cove, sheep that scatter from the fighting, goats on the cliff, gulls, and a storm out at sea.
// Visual only.
(() => {
  // ---------- helpers ----------
  const hash = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const vnoise = (x, z) => {
    const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
    const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const fbm = (x, z) => vnoise(x, z) * 0.5 + vnoise(x * 2.03 + 5.3, z * 2.03 + 1.7) * 0.3 + vnoise(x * 4.1 + 9.1, z * 4.1 + 3.3) * 0.2;
  const C = c => new THREE.Color(c);
  const lam = (color, extra) => new THREE.MeshLambertMaterial(Object.assign({ color }, extra));
  const M4 = new THREE.Matrix4(), V3 = new THREE.Vector3(), Q = new THREE.Quaternion(), S3 = new THREE.Vector3(), E = new THREE.Euler();
  const UP = new THREE.Vector3(0, 1, 0);
  const turnTo = (a, b, max) => a + clamp(((b - a + PI) % TAU + TAU) % TAU - PI, -max, max);

  // A small instancing kit of our own, like the district's, for things that need their own materials: whatever
  // stands on the cliff (so it can fade with it) and the parts of the ship (in the ship's own frame).
  function miniKit() {
    const cone = new THREE.ConeGeometry(1, 1, 8); cone.translate(0, 0.5, 0);
    const geos = { box: new THREE.BoxGeometry(1, 1, 1), rock: new THREE.DodecahedronGeometry(1, 0), cyl: new THREE.CylinderGeometry(1, 1, 1, 8), cone, sphere: new THREE.SphereGeometry(1, 10, 8) };
    const lists = { box: [], rock: [], cyl: [], cone: [], sphere: [] };
    return {
      add: (k, x, y, z, sx, sy, sz, col, rx = 0, ry = 0, rz = 0) => lists[k].push([x, y, z, sx, sy, sz, rx, ry, rz, col]),
      // A cylinder from point a to point b.
      rod(a, b, r, col) {
        V3.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        const L = V3.length(); Q.setFromUnitVectors(UP, V3.normalize()); E.setFromQuaternion(Q);
        lists.cyl.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r, L, r, E.x, E.y, E.z, col]);
      },
      flush(g, mats) {
        for (const k in lists) {
          const L = lists[k];
          if (!L.length) continue;
          const mat = lam('#ffffff'), m = new THREE.InstancedMesh(geos[k], mat, L.length);
          L.forEach(([x, y, z, sx, sy, sz, rx, ry, rz, col], i) => {
            Q.setFromEuler(E.set(rx, ry, rz));
            m.setMatrixAt(i, M4.compose(V3.set(x, y, z), Q, S3.set(sx, sy, sz)));
            m.setColorAt(i, C(col));
          });
          m.castShadow = true; m.receiveShadow = true;
          g.add(m);
          if (mats) mats.push(mat);
        }
      },
    };
  }

  // ---------- the island: coastline, land heights and soil ----------
  // The shore, land inside. The field plane (x -810..810, z -90..650) sits well inside it; the sea comes round the
  // east side and the front, with a cove behind the east end of the cliff where the ship is drawn up.
  const COAST = [[-7000, -7000], [480, -7000], [540, -1400], [600, -800], [650, -600], [640, -470], [620, -380],
    [700, -315], [790, -250], [870, -190], [940, -120], [960, -10], [930, 130], [905, 280], [925, 430], [915, 580], [870, 690], [780, 735], [600, 728],
    [300, 732], [0, 726], [-300, 734], [-600, 728], [-880, 745], [-1200, 800], [-1700, 960], [-2400, 1250], [-3400, 1500], [-7000, 1600]];
  function coastDist(x, z) {
    let best = 1e18, inside = false;
    for (let i = 0, j = COAST.length - 1; i < COAST.length; j = i++) {
      const ax = COAST[j][0], az = COAST[j][1], bx = COAST[i][0], bz = COAST[i][1];
      if ((az > z) !== (bz > z) && x < ax + (z - az) * (bx - ax) / (bz - az)) inside = !inside;
      const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
      const ex = ax + dx * t - x, ez = az + dz * t - z, d = ex * ex + ez * ez;
      if (d < best) best = d;
    }
    return inside ? Math.sqrt(best) : -Math.sqrt(best);
  }
  const offField = (x, z) => { const dx = Math.max(0, Math.abs(x) - 810), dz = Math.max(0, -90 - z, z - 650); return Math.sqrt(dx * dx + dz * dz); };
  // Signed distance to the shore (+ inland), the coastline roughened away from the field.
  const landD = (x, z) => coastDist(x, z) + (fbm(x / 230, z / 230) - 0.5) * 90 * sstep(0, 300, offField(x, z));
  const SEA = -4;
  // Ground height: flat round the field, olive-covered hills to the west, the mountain far behind the cliff, the
  // beach shelving into the sea.
  function landH(x, z, d) {
    let h = 0;
    if (x < -840) h += 240 * sstep(-860, -2200, x) * (0.45 + 0.7 * fbm(x / 540 + 3, z / 540)) * sstep(30, 450, d);
    if (z < -640) h += 1200 * sstep(-640, -2900, z) * (0.4 + 0.75 * fbm(x / 820 + 7, z / 820)) * sstep(30, 700, d);
    if (d < 70) h = Math.min(h, d >= 0 ? SEA + d * 0.058 : Math.max(-48, SEA + d * 0.12));
    return h;
  }
  const groundAt = (x, z) => landH(x, z, landD(x, z));
  const SOIL = { grass: C('#a59d60'), grass2: C('#8e8c50'), dry: C('#bba872'), dirt: C('#96815f'), rock: C('#a69e8e'), sand: C('#d3c29e'), wet: C('#a8987a'), scrub: C('#68723f'), bed: C('#6e6a52') };
  function soil(x, z, h, d, out) {
    const n = fbm(x / 170, z / 170), m = vnoise(x / 52 + 11, z / 52 + 5);
    out.copy(SOIL.grass).lerp(SOIL.grass2, sstep(0.38, 0.72, n)).lerp(SOIL.dry, sstep(0.55, 0.92, m) * 0.55);
    // The yard below the cliff, trampled bare by the flocks going in and out of the cave.
    out.lerp(SOIL.dirt, sstep(150, -60, z) * (1 - sstep(560, 820, Math.abs(x))) * (0.55 + 0.25 * m));
    if (h > 20) out.lerp(SOIL.scrub, sstep(20, 150, h) * (0.35 + 0.5 * n)).lerp(SOIL.rock, sstep(0.58, 0.8, m) * sstep(50, 260, h));
    if (h > 380) out.lerp(SOIL.rock, sstep(380, 950, h) * 0.8);
    out.lerp(SOIL.sand, 1 - sstep(60, 250 + 70 * n, d));
    if (d < 24) out.lerp(SOIL.wet, sstep(24, 0, d) * 0.85);
    if (d < -6) out.copy(SOIL.bed);
    return out;
  }

  function terrain(g) {
    const X0 = -6020, X1 = 1280, Z0 = -6020, Z1 = 2120, S = 70;
    const nx = Math.round((X1 - X0) / S) + 1, nz = Math.round((Z1 - Z0) / S) + 1;
    const pos = new Float32Array(nx * nz * 3), cols = new Float32Array(nx * nz * 3), idx = [], c = new THREE.Color();
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = X0 + i * S, z = Z0 + j * S, d = landD(x, z), h = landH(x, z, d), k = (j * nx + i) * 3;
      pos[k] = x; pos[k + 1] = Math.abs(x) < 850 && z > -130 && z < 690 ? Math.min(h, 0) - 0.3 : h; pos[k + 2] = z;
      soil(x, z, h, d, c);
      cols[k] = c.r; cols[k + 1] = c.g; cols[k + 2] = c.b;
    }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, cc = a + nx, e = cc + 1; idx.push(a, cc, b, b, cc, e); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, lam('#ffffff', { vertexColors: true }));
    m.receiveShadow = true;
    g.add(m);
  }

  // ---------- the wine-dark sea ----------
  const STORM = [3600, -2300];
  const SEACOL = { deep: C('#271f4c'), shallow: C('#2c5c6c'), crest: C('#4c5996'), foam: C('#eef1f2') };
  function seaSurface(g, tick) {
    // Near the island a grid of its own, rolling: long swells from the storm in the north-east, white caps out
    // where it is rough, and lines of surf running up onto the beaches. Beyond it, flat sea out to the horizon
    // (a frame round the grid, so the flat sea never shows through the troughs of the waves).
    const X0 = -2600, X1 = 5200, Z0 = -4400, Z1 = 2600, S = 60, farMat = lam(SEACOL.deep), BIG = 20000, IN = 120;
    for (const [x0, x1, z0, z1] of [[-BIG, BIG, -BIG, Z0 + IN], [-BIG, BIG, Z1 - IN, BIG], [-BIG, X0 + IN, Z0 + IN, Z1 - IN], [X1 - IN, BIG, Z0 + IN, Z1 - IN]]) {
      const far = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), farMat);
      far.rotation.x = -PI / 2; far.position.set((x0 + x1) / 2, SEA - 1.5, (z0 + z1) / 2);
      g.add(far);
    }
    const nx = Math.round((X1 - X0) / S) + 1, nz = Math.round((Z1 - Z0) / S) + 1, n = nx * nz;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), idx = [];
    const act = [], ax = [], az = [], ad = [], amp = [], rough = [];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = X0 + i * S, z = Z0 + j * S, k = j * nx + i;
      pos[k * 3] = x; pos[k * 3 + 1] = SEA - 0.9; pos[k * 3 + 2] = z;
      col[k * 3] = SEACOL.deep.r; col[k * 3 + 1] = SEACOL.deep.g; col[k * 3 + 2] = SEACOL.deep.b;
      const d = landD(x, z);
      if (landH(x, z, d) > SEA + 3.5) continue;   // under dry land: never seen
      const fade = sstep(0, 800, Math.min(x - X0, X1 - x, z - Z0, Z1 - z));
      const r = 1 - sstep(500, 2800, Math.hypot(x - STORM[0], z - STORM[1]));
      act.push(k); ax.push(x); az.push(z); ad.push(-d);
      amp.push((1.0 + 1.8 * sstep(100, 1400, -d) + 7 * r) * fade); rough.push(r * fade);
    }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, e = c + 1; idx.push(a, c, b, b, c, e); }
    const geo = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(pos, 3), ca = new THREE.BufferAttribute(col, 3);
    pa.setUsage(THREE.DynamicDrawUsage); ca.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', pa); geo.setAttribute('color', ca); geo.setIndex(idx); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, lam('#ffffff', { vertexColors: true }));
    mesh.receiveShadow = true; mesh.frustumCulled = false;
    g.add(mesh);
    const ACT = Int32Array.from(act), AX = Float32Array.from(ax), AZ = Float32Array.from(az), AD = Float32Array.from(ad), AMP = Float32Array.from(amp), RO = Float32Array.from(rough);
    const D = SEACOL.deep, Sh = SEACOL.shallow, Cr = SEACOL.crest, F = SEACOL.foam;
    tick.push(clock => {
      const t = clock;
      for (let q = 0; q < ACT.length; q++) {
        const x = AX[q], z = AZ[q], d = AD[q], A = AMP[q];
        const w = 0.55 * Math.sin(-0.0111 * x + 0.0148 * z - 0.9 * t) + 0.3 * Math.sin(-0.0091 * x + 0.028 * z - 1.25 * t + 1.3) + 0.15 * Math.sin(-0.035 * x + 0.0156 * z - 1.6 * t + 2.1);
        let y = SEA + A * w, foam = 0;
        if (d < 240) {
          // Breakers rolling in to the shore, and the swash at the water's edge.
          const band = Math.sin(d * 0.03 + t * 1.5 + Math.sin(x * 0.003 + z * 0.002) * 1.5), near = 1 - d / 240;
          foam = sstep(0.78, 0.98, band) * near * 0.9 + sstep(40, 0, d) * (0.5 + 0.3 * Math.sin(t * 1.5 + d * 0.03));
          y += sstep(0.4, 1, band) * near * 0.8;
        }
        if (RO[q] > 0.15) foam = Math.max(foam, sstep(0.62, 0.95, w) * RO[q]);
        const sh = sstep(0, 320, d), cr = Math.max(0, w) * 0.4;
        let r = Sh.r + (D.r - Sh.r) * sh, gg = Sh.g + (D.g - Sh.g) * sh, b = Sh.b + (D.b - Sh.b) * sh;
        r += (Cr.r - r) * cr; gg += (Cr.g - gg) * cr; b += (Cr.b - b) * cr;
        r += (F.r - r) * foam; gg += (F.g - gg) * foam; b += (F.b - b) * foam;
        const k = ACT[q] * 3;
        pos[k + 1] = y; col[k] = r; col[k + 1] = gg; col[k + 2] = b;
      }
      pa.needsUpdate = true; ca.needsUpdate = true;
    });
  }

  // ---------- Polyphemus's cliff and the cave ----------
  // The foot of the cliff runs along the back of the field and bends round at the east end into the headland over
  // the cove. The cave mouth is in the middle (x = 0), its door-stone rolled aside to the east.
  const RIDGE = [[-2700, -100], [-2100, -135], [-1500, -160], [-950, -156], [-540, -170], [-270, -200], [0, -214], [270, -200], [405, -192],
    [482, -218], [548, -272], [594, -352], [618, -444], [628, -548]];
  const RIDGE_CURVE = new THREE.CatmullRomCurve3(RIDGE.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const CAVE = { a: 132, b: 222 };   // half-width and height of the mouth
  const STRATA = ['#cfc3a8', '#b8a684', '#a89a82', '#cdb796', '#a09482', '#c0ae8e', '#d8cbae'].map(C);
  const CLIFF = { damp: C('#7a7062'), soot: C('#3a3029'), shrub: C('#5f6a3a'), shrub2: C('#748048'), rock: C('#aaa290'), lip: C('#b9ae98') };
  function cliffColour(u, y, k, e, FR, out) {
    if (k < FR) {
      // Bedding planes: bands of limestone that wander a little, each a slightly different stone.
      const band = Math.floor((y + 40 * vnoise(u / 220, 2.2)) / 64);
      out.copy(STRATA[Math.floor(hash(band, 7.31) * STRATA.length)]);
      if (vnoise(u / 34, 9.1) > 0.74) out.multiplyScalar(0.88);   // dark streaks where the rain runs down
      out.lerp(CLIFF.damp, sstep(80, 0, y) * 0.5);
      if (y > 70 && vnoise(u / 90, y / 70) > 0.76) out.lerp(CLIFF.shrub, 0.6);   // bushes rooted in the cracks
      if (e < 1.7) out.lerp(CLIFF.soot, sstep(1.7, 1.0, e) * (y > 120 ? 0.85 : 0.55));                  // smoke-blackened round the mouth
    } else if (k === FR) out.copy(CLIFF.lip);
    else {
      out.copy(CLIFF.shrub).lerp(CLIFF.shrub2, sstep(0.4, 0.7, fbm(u / 120, k * 1.7)));
      out.lerp(CLIFF.rock, sstep(0.56, 0.74, vnoise(u / 45, k * 3.1)));
    }
    return out;
  }
  function cliff(g, tick, K, rnd) {
    const curve = RIDGE_CURVE, len = curve.getLength(), N = Math.round(len / 40), P = curve.getSpacedPoints(N);
    const FR = 11;
    const TOP = [[64, 1.025, 9], [132, 1.06, 18], [240, 1.03, 24], [360, 0.8, 30], [470, 0.42, 26], [560, 0.07, 10], [610, -0.05, 0]];
    const R = FR + 1 + TOP.length, NV = (N + 1) * R;
    const vx = new Float32Array(NV), vy = new Float32Array(NV), vz = new Float32Array(NV), ve = new Float32Array(NV), vd = new Float32Array(NV), vin = new Uint8Array(NV);
    for (let i = 0; i <= N; i++) {
      const p = P[i], t = curve.getTangentAt(i / N), tl = Math.hypot(t.x, t.z), tx = t.x / tl, tz = t.z / tl, nx = -tz, nz = tx, u = i / N * len;
      const H = (465 + 100 * (vnoise(u / 340, 1.7) - 0.5) + 56 * (vnoise(u / 110, 4.2) - 0.5)) * sstep(0, 900, u) * Math.pow(1 - sstep(len - 470, len - 4, u), 0.8);
      const bs = 1 - 0.5 * sstep(330, 560, p.x);
      for (let k = 0; k < R; k++) {
        let b, y, disp = 0;
        if (k <= FR) {
          const f = k / FR;
          y = H * f; b = 3 + 34 * Math.pow(f, 1.7);
          disp = ((fbm(u / 120, y / 110) - 0.5) * 70 + (vnoise(u / 44 + 3, y / 40) - 0.5) * 12) * (k === 0 ? 0.4 : 1);
        } else {
          const [tb, tf, ta] = TOP[k - FR - 1];
          b = 37 + (tb - 37) * bs; y = H * tf + (fbm(u / 90 + 5, tb / 90) - 0.5) * ta * 2;
        }
        // The cave mouth: vertices inside the arch are pulled onto its rim, and the rock round it is set back
        // into a smoke-blackened alcove.
        let lat = 0, inside = 0, e = 9;
        if (k <= FR && Math.abs(p.x) < 420) {
          e = (p.x / CAVE.a) ** 2 + (y / CAVE.b) ** 2;
          if (e < 1) { inside = 1; if (e > 1e-6) { const f = 1 / Math.sqrt(e); lat = p.x * f - p.x; y *= f; } }
          const ee = Math.max(e, 1);
          b += 70 * sstep(1.9, 1.0, ee);
          disp *= 0.3 + 0.7 * sstep(1.0, 1.6, ee);
          if (inside) e = 1;
        }
        const id = i * R + k;
        vx[id] = p.x + tx * lat + nx * (disp - b); vz[id] = p.z + tz * lat + nz * (disp - b); vy[id] = y; ve[id] = e; vd[id] = disp; vin[id] = inside;
      }
    }
    const pos = new Float32Array(NV * 3), cols = new Float32Array(NV * 3), idx = [], c = new THREE.Color();
    for (let i = 0; i <= N; i++) for (let k = 0; k < R; k++) {
      const id = i * R + k;
      pos[id * 3] = vx[id]; pos[id * 3 + 1] = vy[id]; pos[id * 3 + 2] = vz[id];
      cliffColour(i / N * len, vy[id], k, ve[id], FR, c);
      if (k < FR) c.multiplyScalar(0.8 + 0.32 * sstep(-30, 30, vd[id]));   // hollows in shadow, buttresses catching the light
      cols[id * 3] = c.r; cols[id * 3 + 1] = c.g; cols[id * 3 + 2] = c.b;
    }
    for (let i = 0; i < N; i++) for (let k = 0; k < R - 1; k++) {
      const A = i * R + k, B = (i + 1) * R + k, Cc = (i + 1) * R + k + 1, Dd = i * R + k + 1;
      if (!(vin[A] && vin[B] && vin[Cc])) idx.push(A, B, Cc);
      if (!(vin[A] && vin[Cc] && vin[Dd])) idx.push(A, Cc, Dd);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const rockMat = lam('#ffffff', { vertexColors: true, side: THREE.DoubleSide });
    const rock = new THREE.Mesh(geo, rockMat);
    rock.castShadow = true; rock.receiveShadow = true;
    const grp = new THREE.Group(), mats = [rockMat];
    grp.add(rock);

    // Inside the cave: a dark tunnel, the hearth burning deep inside, its glow on the walls and out over the yard.
    const z0 = -270, depth = 330;
    const caveMat = lam('#3e2e22', { side: THREE.BackSide }), capMat = lam('#21160e'), floorMat = lam('#5c4834');
    const tun = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 22, 6, true), caveMat);
    tun.rotation.x = PI / 2; tun.scale.set(CAVE.a + 8, depth, CAVE.b + 10); tun.position.set(0, 0, z0 - depth / 2);
    const cap = new THREE.Mesh(new THREE.CircleGeometry(1, 22), capMat);
    cap.scale.set(CAVE.a + 8, CAVE.b + 10, 1); cap.position.set(0, 0, z0 - depth + 2);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(CAVE.a * 2 + 10, depth), floorMat);
    floor.rotation.x = -PI / 2; floor.position.set(0, 0.8, z0 - depth / 2); floor.receiveShadow = true;
    grp.add(tun, cap, floor);
    mats.push(caveMat, capMat, floorMat);
    const fireLight = new THREE.PointLight('#ff9348', 1.5, 700, 1.3);
    fireLight.position.set(0, 60, -430);
    grp.add(fireLight);
    const flames = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }), 14);
    for (let i = 0; i < 14; i++) flames.setColorAt(i, C(['#ffb347', '#ff7a2a', '#ffd166'][i % 3]));
    grp.add(flames);
    // Inside, by the fire: the Cyclops's milk pails and cheese baskets, a cauldron, his bed of fleeces.
    K.add('cyl', -40, 16, -470, 22, 32, 22, '#2b2622'); K.add('cyl', -40, 33, -470, 18, 2, 18, '#f0ebde');
    for (const [x, z] of [[-110, -400], [-100, -440], [-115, -480], [95, -390], [110, -430]]) { K.add('cyl', x, 7, z, 8, 14, 8, '#6a4e32'); K.add('cyl', x, 14.5, z, 7, 1, 7, '#efe9da'); }
    K.add('box', 80, 2, -520, 90, 4, 50, '#d8cfbe'); K.add('rock', 80, 6, -520, 40, 6, 22, '#cfc6b2');
    for (let i = 0; i < 8; i++) K.add('box', -80 + i * 20, 1.5, -470 + (i % 2) * 8, 24, 3, 4, '#3a2a1e', 0, i * 0.7, 0);

    // The door-stone, rolled aside: a boulder twenty-two wagons couldn't shift, and the ruts it has worn in the yard.
    const bg = new THREE.IcosahedronGeometry(1, 1), bp = bg.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      V3.fromBufferAttribute(bp, i);
      const f = 0.84 + 0.3 * vnoise(V3.x * 1.7 + 4, V3.y * 1.7 + V3.z * 1.3 + 2);
      bp.setXYZ(i, V3.x * f, V3.y * f * 0.94, V3.z * f);
    }
    bg.computeVertexNormals();
    const stoneMat = lam('#a2988a');
    const stone = new THREE.Mesh(bg, stoneMat);
    stone.scale.set(98, 94, 86); stone.position.set(238, 78, -158); stone.rotation.set(0.25, 0.7, 0.1);
    stone.castShadow = true; stone.receiveShadow = true;
    grp.add(stone);
    mats.push(stoneMat);
    for (const off of [-22, 22]) for (let k = 0; k < 12; k++) {
      const a = 0.25 + k / 11 * 1.05, x = 150 * Math.cos(a) + 12, z = -300 + 160 * Math.sin(a) + off * 0.3;
      K.add('box', x + off * Math.cos(a), 0.4, z + off * Math.sin(a) * 0.4, 22, 0.8, 4, '#6e5c44', 0, -a - PI / 2, 0);
    }

    // On top of the cliff: Polyphemus's goats, scrub and umbrella pines. They fade with the cliff.
    const top = miniKit();
    for (let q = 0; q < 26; q++) {
      const i = 4 + Math.floor(rnd() * (N - 8)), id = i * R + FR + 1 + Math.floor(rnd() * 2);
      const x = vx[id], y = vy[id], z = vz[id];
      if (y < 60) continue;
      if (q < 9) goat(top, x, y, z, rnd() * TAU, rnd);
      else if (q < 18) { for (let k = 0; k < 3; k++) top.add('rock', x + (rnd() - 0.5) * 30, y + 4, z + (rnd() - 0.5) * 30, 10 + rnd() * 8, 7 + rnd() * 5, 10 + rnd() * 8, ['#5f6a3a', '#6d7742', '#56602f'][k]); }
      else pine(top, x, y, z, 0.7 + rnd() * 0.4, rnd);
    }
    // Ivy and bushes clinging round the cave mouth, and rocks fallen round its rim.
    for (let k = 0; k < 18; k++) {
      const a = k / 17 * PI, x = Math.cos(a) * (CAVE.a + 14), y = Math.sin(a) * (CAVE.b + 12);
      top.add('rock', x, y, -214 - 3 - 70 + 8 + (y > 100 ? -10 : 0), 14 + hash(k, 1) * 10, 12 + hash(k, 2) * 8, 10, k % 3 ? '#8d8473' : '#4e5a32', hash(k, 3), hash(k, 4) * 3, 0);
    }
    top.flush(grp, mats);
    g.add(grp);

    // Fade the whole cliff (and the cave, the door-stone, the goats) when the camera goes round behind it.
    let fade = 1;
    tick.push((clock, cam) => {
      for (let i = 0; i < 14; i++) {
        const ph = (clock * 1.4 + i / 14) % 1, s = (16 - ph * 11) * (0.8 + 0.4 * Math.sin(clock * 9 + i));
        flames.setMatrixAt(i, M4.compose(V3.set(Math.sin(i * 2.1) * 20, 6 + ph * 44, -470 + Math.cos(i * 1.7) * 16), Q.identity(), S3.set(s, s * 1.5, s)));
      }
      flames.instanceMatrix.needsUpdate = true;
      fireLight.intensity = 1.35 + Math.sin(clock * 11) * 0.25 + Math.sin(clock * 23 + 1) * 0.12;
      if (!cam) return;
      const behind = cam.position.z < -160 && cam.position.x < 660;
      const want = behind ? 0.12 : 1;
      if (Math.abs(fade - want) < 0.003) return;
      fade += (want - fade) * 0.15;
      if (Math.abs(fade - want) < 0.003) fade = want;
      for (const m of mats) { m.transparent = fade < 0.995; m.opacity = fade; m.depthWrite = fade > 0.9; }
      rock.castShadow = stone.castShadow = fade > 0.9;
    });
    return { N, R, vx, vy, vz };
  }

  // ---------- trees, goats and sheep ----------
  const OLIVE_LEAF = ['#7f8c5e', '#6d7b51', '#8d9a6c', '#76845a'];
  // A gnarled olive: a twisted trunk in leaning pieces, a few limbs, a loose silvery-green crown.
  function olive(K, x, y, z, s) {
    const v = hash(x, z), lean = (v - 0.5) * 0.5, lz = (hash(z, x) - 0.5) * 0.5;
    K.add('cyl', x, y + 11 * s, z, 6.5 * s, 23 * s, 6 * s, '#5b4d41', lz * 0.4, v * 6, -lean * 0.4);
    K.add('cyl', x + lean * 9 * s, y + 29 * s, z + lz * 9 * s, 5 * s, 20 * s, 4.4 * s, '#66584b', lz * 0.9, v * 4, -lean * 0.9);
    const hx = x + lean * 15 * s, hz = z + lz * 15 * s;
    for (let k = 0; k < 3; k++) {
      const a = v * 6 + k * 2.1;
      K.add('cyl', hx + Math.cos(a) * 8 * s, y + 42 * s, hz + Math.sin(a) * 8 * s, 2.4 * s, 18 * s, 2.4 * s, '#5e5044', Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8);
    }
    for (let k = 0; k < 7; k++) {
      const a = v * 5 + k * 0.9, r = (8 + hash(k, x) * 15) * s, f = 0.8 + hash(z, k) * 0.4;
      K.add('rock', hx + Math.cos(a) * r, y + (47 + hash(x, k) * 18) * s, hz + Math.sin(a) * r, 16 * s * f, 10 * s * f, 15 * s * f, OLIVE_LEAF[k % 4], hash(k, 1), hash(k, 2) * 3, hash(k, 3));
    }
  }
  // A Mediterranean umbrella pine.
  function pine(K, x, y, z, s, rnd) {
    const lean = (rnd() - 0.5) * 0.2;
    K.add('cyl', x, y + 62 * s, z, 4.5 * s, 124 * s, 4.5 * s, '#6a4e3a', 0, 0, lean);
    for (let k = 0; k < 4; k++) {
      const a = k * 1.6 + rnd(), r = k ? 22 * s : 0;
      K.add('sphere', x - lean * 62 * s + Math.cos(a) * r, y + (124 + (k ? -4 : 8)) * s, z + Math.sin(a) * r, 40 * s, 12 * s, 36 * s, ['#3f5a32', '#4a6538', '#38522c', '#45603a'][k]);
    }
  }
  function goat(K, x, y, z, a, rnd) {
    const coat = ['#3a302a', '#8a6a4a', '#e8e0d0', '#5a4636', '#c9b8a0'][Math.floor(rnd() * 5)], ca = Math.cos(a), sa = Math.sin(a);
    K.add('box', x, y + 11, z, 15, 8, 7, coat, 0, -a, 0);
    K.add('box', x + ca * 9, y + 16, z + sa * 9, 6, 6, 5, coat, 0, -a, -0.4);
    for (const s of [-1, 1]) K.add('cone', x + ca * 9 - sa * s * 1.5, y + 18, z + sa * 9 + ca * s * 1.5, 0.9, 7, 0.9, '#d8ccb4', s * 0.3 * ca, 0, 0.6);
    for (const [f, sd] of [[5, 2.5], [5, -2.5], [-5, 2.5], [-5, -2.5]]) K.add('box', x + ca * f - sa * sd, y + 4, z + sa * f + ca * sd, 1.8, 8, 1.8, '#2a2420');
  }

  // Sheep: in the pens, in the yard and up on the hills. They graze and wander, and bolt from anyone who comes near.
  function flock(g, tick, rnd) {
    const herd = [];
    const add = (reg, n, o = {}) => {
      for (let i = 0; i < n; i++) {
        herd.push({ reg, x: reg[0] + rnd() * (reg[1] - reg[0]), z: reg[2] + rnd() * (reg[3] - reg[2]), a: rnd() * TAU, tx: 0, tz: 0, walk: false, t: rnd() * 5,
          ph: rnd() * TAU, s: (o.s || 1) * (0.9 + rnd() * 0.2), hill: !!o.hill, black: !o.s && rnd() < 0.1, y: 0, moved: true });
      }
    };
    add([-462, -318, 40, 114], 7); add([318, 462, 40, 114], 6);
    add([340, 440, 60, 100], 1, { s: 1.45 });   // the great ram, leader of the flock
    add([-330, 110, -175, -78], 7);
    add([-1550, -1000, 120, 560], 10, { hill: true }); add([-2100, -1500, -40, 320], 8, { hill: true });
    const n = herd.length;
    const body = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 7), lam('#ffffff'), n);
    const head = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), lam('#ffffff'), n);
    const legs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lam('#2e2824'), n * 4);
    const horn = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.38, 5, 8, PI * 1.5), lam('#cdbf9f'), n * 2);
    herd.forEach((s, i) => {
      body.setColorAt(i, C(s.black ? '#3a3430' : ['#efe9dc', '#e6dece', '#dcd2bf', '#f2ede2'][i % 4]));
      head.setColorAt(i, C(s.black || i % 3 ? '#2e2a27' : '#d9ccb4'));
    });
    for (const m of [body, head, legs, horn]) { m.castShadow = true; g.add(m); }
    let last = null;
    const legOff = [[6, 4, 0], [6, -4, PI], [-6, 4, PI], [-6, -4, 0]];
    tick.push(clock => {
      const dt = last === null ? 0 : clamp(clock - last, 0, 0.1);
      last = clock;
      const units = typeof W !== 'undefined' && W.units ? W.units : [];
      herd.forEach((s, i) => {
        let fx = 0, fz = 0, scared = false;
        if (!s.hill) for (const u of units) {
          if (!u.alive || !u.P) continue;
          const dx = s.x - u.P.x, dz = s.z - u.P.z, d2 = dx * dx + dz * dz, R0 = 70 + 25 * u.S;
          if (d2 < R0 * R0) { fx += dx / (d2 + 1); fz += dz / (d2 + 1); scared = true; }
        }
        let speed = 0;
        if (scared) { s.a = turnTo(s.a, Math.atan2(fz, fx), 9 * dt); speed = 80; s.walk = false; s.t = 0.5 + Math.random(); }
        else {
          s.t -= dt;
          if (!s.walk) {
            if (s.t <= 0) { s.walk = true; s.t = 7; s.tx = s.reg[0] + Math.random() * (s.reg[1] - s.reg[0]); s.tz = s.reg[2] + Math.random() * (s.reg[3] - s.reg[2]); }
          } else {
            const dx = s.tx - s.x, dz = s.tz - s.z;
            s.a = turnTo(s.a, Math.atan2(dz, dx), 2.5 * dt); speed = 10 * s.s;
            if (dx * dx + dz * dz < 40 || s.t <= 0) { s.walk = false; s.t = 2 + Math.random() * 7; }
          }
        }
        if (speed) {
          s.x += Math.cos(s.a) * speed * dt; s.z += Math.sin(s.a) * speed * dt; s.moved = true;
          const [x0, x1, z0, z1] = s.reg, cx = clamp(s.x, x0, x1), cz = clamp(s.z, z0, z1);
          if (cx !== s.x || cz !== s.z) { s.x = cx; s.z = cz; if (scared) s.a += (Math.random() - 0.5) * 2; }
          s.ph += speed * dt * 0.4;
        }
        if (s.moved) { s.y = s.hill ? groundAt(s.x, s.z) : 0; s.moved = false; }
        const S = s.s, ca = Math.cos(s.a), sa = Math.sin(s.a), yaw = -s.a, graze = !speed, bob = speed ? Math.abs(Math.sin(s.ph)) * 1.2 : 0;
        const by = s.y + 10 * S + bob;
        Q.setFromEuler(E.set(0, yaw, 0, 'YXZ'));
        body.setMatrixAt(i, M4.compose(V3.set(s.x, by, s.z), Q, S3.set(11 * S, 8 * S, 7.5 * S)));
        const hy = graze ? s.y + (4.5 + Math.abs(Math.sin(clock * 3 + i)) * 1.2) * S : by + 3.5 * S, hf = (graze ? 12.5 : 11) * S;
        Q.setFromEuler(E.set(0, yaw, graze ? -0.6 : 0, 'YXZ'));
        head.setMatrixAt(i, M4.compose(V3.set(s.x + ca * hf, hy, s.z + sa * hf), Q, S3.set(4.8 * S, 4.2 * S, 3.8 * S)));
        for (let k = 0; k < 2; k++) {
          const sd = k ? 1 : -1, big = s.s > 1.3 ? 1 : 0.01;
          Q.setFromEuler(E.set(0, yaw + sd * 1.2, 0, 'YXZ'));
          horn.setMatrixAt(i * 2 + k, M4.compose(V3.set(s.x + ca * (hf - 1.5 * S) - sa * sd * 3 * S, hy + 1.5 * S, s.z + sa * (hf - 1.5 * S) + ca * sd * 3 * S), Q, S3.set(2.6 * S * big, 2.6 * S * big, 2.6 * S * big)));
        }
        legOff.forEach(([f, sd, p], k) => {
          const sw = speed ? Math.sin(s.ph * 2 + p) * 0.55 : 0;
          Q.setFromEuler(E.set(0, yaw, sw, 'YXZ'));
          legs.setMatrixAt(i * 4 + k, M4.compose(V3.set(s.x + ca * f * S - sa * sd * S, s.y + 4 * S, s.z + sa * f * S + ca * sd * S), Q, S3.set(1.8 * S, 8 * S, 1.8 * S)));
        });
      });
      for (const m of [body, head, legs, horn]) m.instanceMatrix.needsUpdate = true;
    });
  }

  // ---------- Odysseus's black ship ----------
  // A fifty-oared ship drawn up stern-first on the beach in the cove: black with pitch, red-cheeked, an eye painted
  // on the bow, the oars run out onto the sand, the sail half-filled by the wind off the sea.
  function blackShip(g, tick) {
    const grp = new THREE.Group();
    grp.position.set(770, SEA + 1, -240); grp.rotation.y = Math.atan2(0.8, 0.6);   // bow to the north-east, out to sea
    const L = 236, B = 32, N = 28, J = 4;
    const hw = t => B / 2 * Math.pow(Math.sin(PI * (0.03 + 0.94 * t)), 0.6);
    const sheer = t => 21 + 40 * sstep(0.16, 0, t) + 12 * sstep(0.8, 1, t);
    const keel = t => 9 * sstep(0.14, 0, t) + 4 * sstep(0.86, 1, t);
    const pos = [], cols = [], idx = [], black = C('#1d1a1b'), red = C('#9a3020'), pitch = C('#2c2622');
    for (let i = 0; i <= N; i++) {
      const t = i / N, x = -L / 2 + t * L, w = hw(t), s = sheer(t), k = keel(t);
      for (let j = -J; j <= J; j++) {
        const a = j / J * PI / 2, c = t > 0.76 && Math.abs(j) >= J - 1 ? red : Math.abs(j) === J ? pitch : black;
        pos.push(x, k + (s - k) * (1 - Math.cos(a)), w * Math.sin(a));
        cols.push(c.r, c.g, c.b);
      }
    }
    const MJ = 2 * J + 1;
    for (let i = 0; i < N; i++) for (let j = 0; j < MJ - 1; j++) { const a = i * MJ + j, b = a + MJ; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const hull = new THREE.Mesh(geo, lam('#ffffff', { vertexColors: true, side: THREE.DoubleSide }));
    hull.castShadow = true; hull.receiveShadow = true;
    grp.add(hull);

    const k = miniKit(), WOOD = '#4a3626', DARK = '#2a201a', ROPE = '#8a7a5a';
    // Stern and bow posts, the curling stern ornament, the bronze ram.
    k.add('box', -L / 2 + 1, 34, 0, 4, 52, 2 * hw(0) + 1, DARK);
    k.add('box', L / 2 - 1, 18, 0, 4, 30, 2 * hw(1) + 1, DARK);
    let px = -L / 2 + 1, py = 60;
    for (let q = 0; q < 8; q++) {
      const a = PI * 0.55 - q * 0.42, nx2 = px + Math.cos(a) * 7, ny2 = py + Math.sin(a) * 7;
      k.add('box', (px + nx2) / 2, (py + ny2) / 2, 0, 8, 3.4 - q * 0.2, 3.6, q % 2 ? DARK : '#3a2c22', 0, 0, a);
      px = nx2; py = ny2;
    }
    for (let q = 0; q < 3; q++) k.add('box', L / 2 - 2 + q * 2.5, 34 + q * 6, 0, 3.4, 9, 3, DARK, 0, 0, -0.35);
    k.add('cone', L / 2 - 6, 4, 0, 5, 28, 5, '#b08a40', 0, 0, -PI / 2);
    // Inside: rowing benches, the gangway, small decks fore and aft.
    for (let q = 0; q < 10; q++) { const t = 0.2 + q * 0.065; k.add('box', -L / 2 + t * L, 0.58 * sheer(t), 0, 3, 1.6, 1.8 * hw(t), WOOD); }
    k.add('box', 0, 6, 0, L * 0.7, 1.2, 4.5, WOOD);
    k.add('box', -L / 2 + 20, 23, 0, 26, 1.6, 1.7 * hw(0.1), WOOD);
    k.add('box', L / 2 - 22, 24, 0, 24, 1.6, 1.7 * hw(0.9), WOOD);
    // Mast, yard, rigging.
    const xm = -L / 2 + 0.52 * L;
    k.add('cyl', xm, 84, 0, 2.4, 156, 2.4, '#5a4230');
    k.add('box', xm, 161, 0, 5, 6, 5, DARK);
    k.add('cyl', xm + 1, 150, 0, 1.5, 106, 1.5, '#5a4230', PI / 2, 0, 0);
    k.rod([xm, 160, 0], [L / 2 - 4, 40, 0], 0.5, ROPE);
    k.rod([xm, 160, 0], [-L / 2 + 6, 62, 0], 0.5, ROPE);
    for (const s of [-1, 1]) {
      k.rod([xm, 158, 0], [xm - 8, sheer(0.5), s * hw(0.48)], 0.4, ROPE);
      k.rod([xm + 1, 150, s * 52], [xm + 30, sheer(0.62) + 1, s * hw(0.62)], 0.35, ROPE);     // sheets down to the gunwale
    }
    // Oars run out on both sides, blades resting on the sand and in the shallows; the two steering oars aft.
    for (const s of [-1, 1]) {
      for (let q = 0; q < 11; q++) {
        const t = 0.25 + q * 0.053, x = -L / 2 + t * L, a = [x, sheer(t) - 3, s * hw(t)], b = [x - 12, 2, s * (hw(t) + 52)];
        k.rod(a, b, 1.1, '#7a5a3a');
        V3.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); Q.setFromUnitVectors(UP, V3); E.setFromQuaternion(Q);
        k.add('box', b[0] - V3.x * 5, b[1] - V3.y * 5, b[2] - V3.z * 5, 5, 13, 0.8, '#8a6a46', E.x, E.y, E.z);
      }
      const a = [-L / 2 + 24, 36, s * (hw(0.1) + 1)], b = [-L / 2 - 10, 1, s * (hw(0.1) + 16)];
      k.rod(a, b, 1.8, '#5a4230');
      V3.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); Q.setFromUnitVectors(UP, V3); E.setFromQuaternion(Q);
      k.add('box', b[0] - V3.x * 9, b[1] - V3.y * 9, b[2] - V3.z * 9, 9, 22, 1.4, '#6a4c32', E.x, E.y, E.z);
    }
    // The painted eye on each cheek of the bow, so the ship can see its way over the sea.
    const te = 0.9, xe = -L / 2 + te * L, slope = (hw(te + 0.02) - hw(te - 0.02)) / (0.04 * L);
    for (const s of [-1, 1]) {
      const ry = Math.atan2(-slope, s), nx = Math.sin(ry), nz = Math.cos(ry), z = s * hw(te) * 0.93;
      k.add('sphere', xe + nx * 0.6, 17, z + nz * 0.6, 7.5, 4.2, 0.8, '#f2ece0', 0, ry, 0);
      k.add('sphere', xe + nx * 1.0, 17, z + nz * 1.0, 3.2, 3.2, 0.9, '#8a2a1a', 0, ry, 0);
      k.add('sphere', xe + nx * 1.4, 17, z + nz * 1.4, 1.8, 1.8, 0.9, '#111111', 0, ry, 0);
    }
    // A plank down from the stern to the sand.
    k.add('box', -L / 2 - 21, 16.5, 2, 44, 1.2, 8, WOOD, 0, 0, 0.62);
    k.flush(grp);

    // The sail, billowing in the wind off the sea.
    const sailTex = new THREE.CanvasTexture((() => {
      const c = document.createElement('canvas'); c.width = 128; c.height = 96;
      const x = c.getContext('2d');
      x.fillStyle = '#efe4c8'; x.fillRect(0, 0, 128, 96);
      x.fillStyle = 'rgba(150,120,80,0.25)'; for (let i = 8; i < 128; i += 16) x.fillRect(i, 0, 1.5, 96);
      x.fillStyle = 'rgba(150,120,80,0.2)'; for (let j = 12; j < 96; j += 18) x.fillRect(0, j, 128, 1);
      x.fillStyle = '#8a2a20'; x.fillRect(0, 66, 128, 10);
      x.fillStyle = '#2a201a'; x.fillRect(0, 0, 128, 4); x.fillRect(0, 92, 128, 4);
      return c;
    })());
    const sgeo = new THREE.PlaneGeometry(96, 72, 12, 8), sp = sgeo.attributes.position, base = Float32Array.from(sp.array);
    const sail = new THREE.Mesh(sgeo, lam('#ffffff', { map: sailTex, side: THREE.DoubleSide }));
    sail.rotation.y = PI / 2; sail.position.set(xm + 2.5, 150 - 37, 0); sail.castShadow = true;
    grp.add(sail);
    g.add(grp);
    tick.push(clock => {
      const A = 11 + 2.5 * Math.sin(clock * 1.1);
      for (let i = 0; i < sp.count; i++) {
        const u = (base[i * 3] + 48) / 96, vn = (base[i * 3 + 1] + 36) / 72;
        sp.setZ(i, -(A + 1.3 * Math.sin(clock * 2.7 + u * 5 + vn * 3)) * Math.sin(PI * u) * (1 - vn * vn));
      }
      sp.needsUpdate = true;
      sgeo.computeVertexNormals();
    });
  }

  // ---------- out at sea: the island of goats with the rest of the fleet, the storm, the gulls ----------
  function goatIsland(K) {
    for (const [x, z, sx, sy, sz, c] of [[2900, -1500, 720, 110, 430, '#8c8a56'], [2700, -1640, 430, 170, 300, '#7c7c4c'], [3150, -1380, 300, 80, 240, '#9a9070']]) K.add('sphere', x, -30, z, sx, sy, sz, c);
    for (let i = 0; i < 40; i++) {
      const a = hash(i, 9) * TAU, r = Math.sqrt(hash(9, i)) * 0.8, x = 2850 + Math.cos(a) * 560 * r, z = -1520 + Math.sin(a) * 320 * r;
      K.add('cone', x, 40 + (1 - r) * 90, z, 24, 70, 24, ['#4a6232', '#56703a', '#3e5a2c'][i % 3]);
    }
    // The other eleven ships, drawn up along its shore.
    for (let i = 0; i < 11; i++) {
      const x = 2240 + i * 46 + (i % 2) * 10, z = -1290 - (i % 3) * 30 - Math.abs(i - 5) * 18, ry = 0.9 + (i % 3) * 0.08;
      K.add('box', x, 4, z, 80, 11, 13, '#1d1a1b', 0, ry, 0);
      K.add('cyl', x, 34, z, 1.6, 56, 1.6, '#4a3626');
      K.add('box', x - Math.cos(ry) * 30, 22, z + Math.sin(ry) * 30, 6, 30, 6, '#2a201a', 0, ry, 0.5);
    }
  }

  function storm(g, tick) {
    const [cx, cz] = STORM, n = 48;
    const cloudMat = lam('#ffffff', { emissive: '#000000' });
    const clouds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), cloudMat, n);
    for (let i = 0; i < n; i++) {
      const a = hash(i, 3) * TAU, r = Math.sqrt(hash(3, i)), s = 170 + hash(i, 5) * 260;
      clouds.setMatrixAt(i, M4.compose(V3.set(cx + Math.cos(a) * 1400 * r, 820 + hash(i, 7) * 520 + (1 - r) * 300, cz + Math.sin(a) * 520 * r), Q.identity(), S3.set(s * 1.3, s * 0.62, s)));
      clouds.setColorAt(i, C(['#3a3a4a', '#2e2e3e', '#47465a', '#34344a'][i % 4]));
    }
    g.add(clouds);
    // Grey curtains of rain under it.
    const rainMat = new THREE.MeshLambertMaterial({ color: '#3e4250', transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide });
    const rainGeo = new THREE.CylinderGeometry(1, 1.25, 1, 14, 1, true);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(rainGeo, rainMat), r = 160 + hash(i, 11) * 180;
      m.scale.set(r, 900, r * 0.7); m.position.set(cx - 1100 + i * 440 + hash(i, 12) * 120, 430, cz + (hash(12, i) - 0.5) * 500); m.rotation.z = 0.12;
      g.add(m);
    }
    // Lightning: a forked bolt down to the sea every few seconds; the clouds light up and the flash reaches the island.
    const SEG = 16, boxG = new THREE.BoxGeometry(1, 1, 1);
    const bolts = new THREE.InstancedMesh(boxG, new THREE.MeshBasicMaterial({ color: '#f6f8ff', fog: false }), SEG);
    const glow = new THREE.InstancedMesh(boxG, new THREE.MeshBasicMaterial({ color: '#a8b8ff', fog: false, transparent: true, opacity: 0.3, depthWrite: false }), SEG);
    bolts.frustumCulled = glow.frustumCulled = false;
    M4.makeScale(0, 0, 0);
    for (let i = 0; i < SEG; i++) { bolts.setMatrixAt(i, M4); glow.setMatrixAt(i, M4); }
    g.add(bolts, glow);
    const flash = new THREE.DirectionalLight('#c8d2ff', 0);
    flash.position.set(cx * 0.4, 1500, cz * 0.4); flash.target.position.set(0, 0, FIELD_Z / 2);
    g.add(flash, flash.target);
    let shown = -1;
    const PER = 6.5;
    tick.push(clock => {
      const nIdx = Math.floor(clock / PER), off = 0.5 + hash(nIdx, 1.3) * (PER - 2), lt = clock - nIdx * PER - off;
      let f = 0;
      if (lt > 0 && lt < 0.55) f = (lt < 0.08 ? 1 : lt < 0.16 ? 0.25 : lt < 0.24 ? 0.85 : Math.max(0, 0.6 - (lt - 0.24) * 2)) * (0.6 + 0.4 * hash(nIdx, 2.7));
      cloudMat.emissive.setRGB(0.5 * f, 0.52 * f, 0.66 * f);
      flash.intensity = 0.55 * f;
      const want = f > 0.2 ? nIdx : -1;
      if (want === shown) return;
      shown = want;
      if (want < 0) { for (let i = 0; i < SEG; i++) { bolts.setMatrixAt(i, M4.makeScale(0, 0, 0)); glow.setMatrixAt(i, M4); } bolts.instanceMatrix.needsUpdate = glow.instanceMatrix.needsUpdate = true; return; }
      // A new bolt: a jagged path from the cloud base to the sea, with one fork.
      let x = cx + (hash(nIdx, 4.1) - 0.5) * 1800, y = 840, z = cz + (hash(nIdx, 5.3) - 0.5) * 500, i = 0, fx = 0, fy = 0, fz = 0;
      const seg = (ax, ay, az, bx, by, bz, w) => {
        V3.set(bx - ax, by - ay, bz - az); const L = V3.length(); Q.setFromUnitVectors(UP, V3.normalize());
        V3.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
        glow.setMatrixAt(i, M4.compose(V3, Q, S3.set(w * 4, L, w * 4)));
        bolts.setMatrixAt(i++, M4.compose(V3, Q, S3.set(w, L, w)));
      };
      for (let k = 0; k < 11; k++) {
        const nx = x + (hash(nIdx * 13 + k, 1) - 0.5) * 160, ny = y - 840 / 11, nz = z + (hash(k, nIdx * 7) - 0.5) * 80;
        seg(x, y, z, nx, ny, nz, 13);
        if (k === 3) { fx = nx; fy = ny; fz = nz; }
        x = nx; y = ny; z = nz;
      }
      for (let k = 0; k < 4; k++) { const nx = fx + 70 + hash(k, nIdx) * 60, ny = fy - 70, nz = fz + 20; seg(fx, fy, fz, nx, ny, nz, 7); fx = nx; fy = ny; fz = nz; }
      M4.makeScale(0, 0, 0);
      while (i < SEG) { glow.setMatrixAt(i, M4); bolts.setMatrixAt(i++, M4); }
      bolts.instanceMatrix.needsUpdate = glow.instanceMatrix.needsUpdate = true;
    });
  }

  function gulls(g, tick, rnd) {
    const spots = [[790, -260, 170, 260], [820, -200, 240, 200], [-150, 820, 150, 300], [380, 860, 190, 260], [1080, 260, 200, 320], [-300, -260, 600, 220],
      [2700, -1500, 260, 300], [-900, 950, 180, 240], [60, 260, 420, 380], [1000, -500, 210, 280], [520, 760, 160, 180], [-650, -230, 560, 260], [1300, 600, 250, 400], [-1400, 1100, 200, 300]];
    const n = spots.length, body = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), lam('#f4f4f0'), n), wing = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lam('#e8eaea'), n * 2);
    const G = spots.map(([x, z, y, r]) => ({ x, z, y, r, w: (0.18 + rnd() * 0.2) * (rnd() < 0.5 ? -1 : 1), p: rnd() * TAU, f: rnd() * 10 }));
    g.add(body, wing);
    tick.push(clock => {
      G.forEach((q, i) => {
        const a = q.p + clock * q.w, x = q.x + Math.cos(a) * q.r, z = q.z + Math.sin(a) * q.r, y = q.y + Math.sin(clock * 0.4 + q.p) * 18;
        const vx = -Math.sin(a) * Math.sign(q.w), vz = Math.cos(a) * Math.sign(q.w), yaw = Math.atan2(-vz, vx);
        const flapping = Math.sin(clock * 0.5 + q.f) > 0.2, ph = flapping ? Math.sin(clock * 10 + q.f) * 0.55 : 0.12;
        Q.setFromEuler(E.set(0, yaw, 0, 'YXZ'));
        body.setMatrixAt(i, M4.compose(V3.set(x, y, z), Q, S3.set(6, 2.4, 2.4)));
        for (let k = 0; k < 2; k++) {
          const sd = k ? 1 : -1, lx = 0, ly = Math.sin(ph) * 8, lz = sd * Math.cos(ph) * 8;
          const wx = x + lx * Math.cos(yaw) + lz * Math.sin(yaw), wz = z - lx * Math.sin(yaw) + lz * Math.cos(yaw);
          Q.setFromEuler(E.set(-sd * ph, yaw, 0, 'YXZ'));
          wing.setMatrixAt(i * 2 + k, M4.compose(V3.set(wx, y + ly, wz), Q, S3.set(4, 0.5, 16)));
        }
      });
      body.instanceMatrix.needsUpdate = true; wing.instanceMatrix.needsUpdate = true;
    });
  }

  // Smoke drifting from the cave mouth up the cliff face, and from the crew's fire on the beach.
  function smoke(g, tick) {
    const src = [[0, 180, -262, 0.9], [690, 8, -105, 0.45]], per = 16;
    const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshLambertMaterial({ color: '#d6d0c6', transparent: true, opacity: 0.2, depthWrite: false }), src.length * per);
    mesh.frustumCulled = false;
    g.add(mesh);
    tick.push(clock => {
      src.forEach(([x, y, z, s], i) => {
        for (let k = 0; k < per; k++) {
          const ph = (clock * 0.06 + k / per + i * 0.3) % 1, r = (16 + ph * 70) * s;
          mesh.setMatrixAt(i * per + k, M4.compose(V3.set(x - ph * ph * 220 * s + Math.sin(k * 3 + clock * 0.5) * 10, y + ph * 520 * s, z + ph * 90 * s), Q.identity(), S3.set(r, r * 0.85, r)));
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  }

  // ---------- the field's terrain blocks ----------
  const STONES = ['#a0968a', '#8f8678', '#b2a898', '#978c7c', '#a89c88'];
  const ROCKS = ['#b2a896', '#a39886', '#bcb3a0', '#9a907e'];
  // Dry-stone walls: courses of flat stones laid without mortar, a coping of rough stones on top.
  BLOCK_STYLES.od_pen = (K, b) => {
    const [x0, x1, z0, z1, h] = b, along = x1 - x0 >= z1 - z0, len = along ? x1 - x0 : z1 - z0, th = along ? z1 - z0 : x1 - x0;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, a0 = along ? x0 : z0;
    K.add('box', cx, h * 0.45, cz, along ? len : th * 0.8, h * 0.9, along ? th * 0.8 : len, '#8a8172');
    const ch = (h - 2) / 3;
    for (let c = 0; c < 3; c++) {
      let s = (c % 2) * 5 - 2;
      while (s < len - 1) {
        const sl = Math.min(8 + hash(s + c * 7, x0 + z0) * 9, len - Math.max(s, 0)), a = a0 + Math.max(s, 0) + sl / 2, v = hash(a, c + z0);
        const sx = along ? sl - 0.8 : th + (v - 0.5) * 2, sz = along ? th + (v - 0.5) * 2 : sl - 0.8;
        K.add('box', along ? a : cx, c * ch + ch / 2, along ? cz : a, sx, ch - 0.5, sz, STONES[Math.floor(v * STONES.length)], 0, (v - 0.5) * 0.12, (hash(c, a) - 0.5) * 0.1);
        s = Math.max(s, 0) + sl;
      }
    }
    for (let s = 4; s < len; s += 8.5) {
      const a = a0 + s, v = hash(a, z1 + x1);
      K.add('rock', along ? a : cx + (v - 0.5) * 3, h - 1, along ? cz + (v - 0.5) * 3 : a, 5, 3.4, 4.6, STONES[Math.floor(v * 5) % STONES.length], v, v * 3, 0);
    }
  };
  // Wicker racks loaded with cheeses.
  BLOCK_STYLES.od_rack = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, L = x1 - x0, D = z1 - z0;
    for (const px of [x0 + 2, cx, x1 - 2]) for (const pz of [z0 + 2, z1 - 2]) K.add('cyl', px, h / 2, pz, 1.4, h, 1.4, '#6a4e32');
    for (const y of [7, 15.5, h - 0.8]) {
      K.add('box', cx, y, cz, L, 1.4, D, '#b89660');
      for (let x = x0 + 3; x < x1 - 1; x += 5) K.add('box', x, y + 0.2, cz, 0.9, 1.7, D + 0.6, '#8f7040');
      for (let x = x0 + 6; x < x1 - 4; x += 9) for (const dz of [-D / 4, D / 4]) {
        const v = hash(x, y + dz);
        if (v < 0.18) continue;
        K.add('cyl', x, y + 2.6, cz + dz, 3.6 + v, 3.4, 3.6 + v, v < 0.6 ? '#f2e6b4' : '#e0c27a');
      }
    }
    for (const dx of [-L / 3, L / 3]) K.add('cyl', cx + dx, h + 4, cz, 6, 8, 6, '#a88850');   // baskets of curds on top
  };
  // A limestone outcrop: weathered blocks round its sides, tufts of thyme on top.
  BLOCK_STYLES.od_rock = (K, b, env) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    let base = 0;
    for (const o of env.blocks) if (o !== b && o[5] === 'od_rock' && o[4] < h && o[0] <= x0 && o[1] >= x1 && o[2] <= z0 && o[3] >= z1) base = Math.max(base, o[4]);
    K.add('box', cx, (h + base) / 2, cz, w - 8, h - base, d - 8, '#b3a892');
    K.add('box', cx, h - 1.4, cz, w - 3, 2.8, d - 3, '#c4baa4');
    const per = (w + d) * 2, n = Math.ceil(per / 24);
    for (let i = 0; i < n; i++) {
      const p = (i + hash(i, x0) * 0.6) / n * per, s = (h - base) * (0.42 + hash(x0, i) * 0.22);
      let x, z;
      if (p < w) { x = x0 + p; z = z0 + 5; } else if (p < w + d) { x = x1 - 5; z = z0 + p - w; } else if (p < 2 * w + d) { x = x1 - (p - w - d); z = z1 - 5; } else { x = x0 + 5; z = z1 - (p - 2 * w - d); }
      K.add('rock', x, base + s * 0.8, z, s * 0.95, s * 0.95, s * 0.85, ROCKS[Math.floor(hash(i, z0) * ROCKS.length)], hash(i, 1) * 0.6, hash(i, 2) * 3, hash(i, 3) * 0.4);
    }
    // The weathered top: slabs of slightly different stone, cracks between them, lichen, thyme, loose stones.
    for (let i = 0; i < 4; i++) {
      const sx = (w - 14) * (0.3 + hash(i, x1) * 0.3), sz = (d - 14) * (0.3 + hash(x1, i) * 0.3);
      K.add('box', x0 + 7 + sx / 2 + hash(i, 3.3) * (w - 14 - sx), h - 0.6, z0 + 7 + sz / 2 + hash(3.3, i) * (d - 14 - sz), sx, 1.6, sz, ['#bdb39d', '#aea590', '#c8bfa9', '#b5ad98'][i], 0, (hash(i, z1) - 0.5) * 0.3, 0);
    }
    for (let i = 0; i < 3; i++) K.add('box', cx + (hash(i, 8) - 0.5) * w * 0.5, h + 0.25, cz + (hash(8, i) - 0.5) * d * 0.5, w * (0.25 + hash(i, 9) * 0.3), 0.4, 1.1, '#8a8070', 0, hash(i, 10) * 3, 0);
    for (let i = 0; i < Math.ceil(w * d / 1500); i++) {
      const x = x0 + 10 + hash(i, z1) * (w - 20), z = z0 + 10 + hash(z1, i) * (d - 20), v = hash(i, 7);
      if (v < 0.35) K.add('cyl', x, h + 0.3, z, 3 + v * 8, 0.4, 2.5 + v * 7, v < 0.15 ? '#c9b860' : '#9aa080');
      else if (v < 0.75) K.add('cone', x, h, z, 3 + hash(i, i) * 3, 4 + hash(i, 5) * 4, 3 + hash(5, i) * 3, v < 0.5 ? '#8a7a9a' : '#7a8048');
      else K.add('rock', x, h + 1, z, 3 + v * 3, 2, 3 + v * 2, ROCKS[i % 4], v, v * 5, 0);
    }
  };
  BLOCK_STYLES.od_boulder = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, v = hash(cx, cz);
    const c = i => ROCKS[Math.floor(hash(cx + i, cz) * ROCKS.length)];
    K.add('rock', cx, h * 0.47, cz, w * 0.55, h * 0.57, d * 0.55, c(0), v * 1.5, v * 6, 0.25);
    K.add('rock', cx + w * 0.24, h * 0.26, cz - d * 0.2, w * 0.3, h * 0.32, d * 0.3, c(1), 0.6, v * 4, 0.3);
    K.add('rock', cx - w * 0.22, h * 0.22, cz + d * 0.24, w * 0.26, h * 0.26, d * 0.27, c(2), 0.2, v * 9, 0.5);
    if (w > 70) {
      // The great stone: split by its fall, earth thrown up round it, chips scattered.
      K.add('box', cx + w * 0.05, h * 0.62, cz + d * 0.47, w * 0.45, 2, 1.4, '#5a5248', 0, 0, 0.35);
      K.add('cyl', cx, 0.6, cz, w * 0.78, 0.6, d * 0.82, '#8a7656');
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * TAU + v, r = 0.62 + hash(i, 4) * 0.25, s = 4 + hash(i, 8) * 6;
        K.add('rock', cx + Math.cos(a) * w * r, s * 0.4, cz + Math.sin(a) * d * r, s, s * 0.7, s, c(i), i, i * 2, 0);
      }
    }
  };
  BLOCK_STYLES.od_olive = (K, b) => olive(K, (b[0] + b[1]) / 2, 0, (b[2] + b[3]) / 2, 1);

  // ---------- the island's props ----------
  DISTRICT_PROPS.od_cyclops = (K, g, L, env, rnd, tick) => {
    g.traverse(o => { if (o.isDirectionalLight && o.castShadow) o.shadow.normalBias = 1.6; });   // no shadow acne on the cliff
    terrain(g);
    seaSurface(g, tick);
    cliff(g, tick, K, rnd);
    blackShip(g, tick);
    goatIsland(K);
    storm(g, tick);
    flock(g, tick, rnd);
    gulls(g, tick, rnd);
    smoke(g, tick);

    // Wicker hurdles propped open at the pen gates, straw in the pens.
    for (const s of [-1, 1]) {
      K.add('box', s * 418, 9, 150, 2, 16, 34, '#9a7a48', 0, s * 0.5, 0);
      for (let k = 0; k < 6; k++) K.add('box', s * 418, 2 + k * 2.8, 150, 2.6, 0.9, 34, '#7a5a32', 0, s * 0.5, 0);
      for (let k = 0; k < 10; k++) K.add('box', s * (330 + hash(k, s) * 130), 0.5, 45 + hash(s, k) * 70, 18, 0.6, 10, '#c8b070', 0, hash(k, k) * 3, 0);
    }
    // Olive groves and cypresses on the hills to the west.
    for (let i = 0, tries = 0; i < 80 && tries < 900; tries++) {
      const x = -2400 + rnd() * 1540, z = -60 + rnd() * 1000, d = landD(x, z);
      if (x > -870 || d < 110) continue;
      const y = landH(x, z, d);
      if (rnd() < 0.12) { K.add('cone', x, y, z, 11, 90 + rnd() * 40, 11, '#2f4a2a'); K.add('cone', x, y + 30, z, 8, 90, 8, '#36532e'); }
      else olive(K, x, y - 1, z, 0.8 + rnd() * 0.5);
      i++;
    }
    // Umbrella pines and oaks round the yard below the cliff.
    for (const [x, z, s] of [[-640, -150, 1.15], [-470, -175, 0.95], [-820, -140, 1.05], [400, -170, 1.0], [-1000, -130, 1.2], [-1180, -120, 0.9]]) pine(K, x, 0, z, s, rnd);
    // Rocks fallen from the cliff along its foot (but not in front of the cave), scree on the hills, rocks in the surf.
    const len = RIDGE_CURVE.getLength();
    for (let i = 0; i < 90; i++) {
      const u = rnd(), p = RIDGE_CURVE.getPointAt(u), t = RIDGE_CURVE.getTangentAt(u);
      if (Math.abs(p.x) < 175 || (p.x > 130 && p.x < 345) || u * len < 300) continue;
      const out = 6 + rnd() * 50, x = p.x - t.z * out, z = p.z + t.x * out, s = 8 + rnd() * 26;
      if (Math.hypot(x - 770, z - 240 * -1) < 175) continue;
      K.add('rock', x, s * 0.35 + groundAt(x, z) * 0.9, z, s * 1.3, s * 0.8, s, ROCKS[i % 4], rnd() * 3, rnd() * 3, 0);
    }
    for (let i = 0; i < 40; i++) {
      const x = -2300 + rnd() * 1400, z = -100 + rnd() * 1000, d = landD(x, z);
      if (x > -860 || d < 40) continue;
      const s = 6 + rnd() * 20;
      K.add('rock', x, landH(x, z, d) + s * 0.25, z, s * 1.3, s * 0.7, s, ROCKS[i % 4], rnd() * 3, rnd() * 3, 0);
    }
    for (let i = 0, tries = 0; i < 26 && tries < 400; tries++) {
      const x = -900 + rnd() * 2000, z = -500 + rnd() * 1400, d = landD(x, z);
      if (d > -25 || d < -170 || Math.hypot(x - 770, z + 240) < 190) continue;
      const s = 10 + rnd() * 30;
      K.add('rock', x, SEA + s * 0.25, z, s * 1.4, s * 0.8, s * 1.1, ['#7a7466', '#6a6458', '#8a8272'][i % 3], rnd() * 3, rnd() * 3, 0);
      i++;
    }
    // By the cave: the Cyclops's club (a green olive trunk the size of a ship's mast), a stack of firewood,
    // milk pails and curd baskets set out by the cheese racks.
    K.add('cyl', -610, 7, -98, 7, 230, 6.5, '#6a5a40', 0, 0.06, PI / 2);
    K.add('cyl', -497, 7, -96, 7.5, 6, 7.5, '#c9b48a', 0, 0.06, PI / 2);
    for (let r = 0; r < 4; r++) for (let k = 0; k < 6 - r; k++) K.add('cyl', -205 + (hash(r, k) - 0.5) * 6, 5 + r * 8.5, -140 + k * 9 + r * 4.5, 4.2, 70, 4.2, ['#7a5a3a', '#6a4a2e', '#8a6a46'][(r + k) % 3], PI / 2, 0, 0.1);
    for (const [x, z] of [[-150, -78], [-128, -92], [-168, -96], [150, -82], [170, -96], [126, -100]]) { K.add('cyl', x, 6, z, 6, 12, 6, '#6a4e32'); K.add('cyl', x, 12.3, z, 5.2, 0.6, 5.2, '#f2ede0'); }
    // The crew's camp by the ship: amphorae of Maron's wine, the wineskin, a coil of rope, a cooking fire.
    for (let i = 0; i < 7; i++) {
      const x = 650 + (i % 4) * 14, z = -86 - Math.floor(i / 4) * 14, tilt = i === 6 ? 1.3 : 0;
      K.add('sphere', x, 13, z, 6, 10, 6, '#b0603a', tilt, 0, 0); K.add('cyl', x, 24, z, 2.2, 6, 2.2, '#a0563a', tilt, 0, 0);
      K.add('cone', x, 0, z, 3, 5, 3, '#9a5034');
    }
    K.add('sphere', 724, 6, -92, 9, 6, 7, '#4a3020');
    K.add('cyl', 744, 2, -120, 9, 3, 9, '#9a8a62');
    for (let k = 0; k < 7; k++) K.add('rock', 690 + Math.cos(k) * 11, 2, -105 + Math.sin(k) * 11, 4, 3, 4, '#6a6458');
    K.add('glowBall', 690, 3, -105, 7, 3, 7, '#ff8a3a');
  };

  // ---------- the field ----------
  // The same soil as the island round it, so the field melts into the land, then the yard's details on top.
  GROUND_PAINT.od_island = (x, w, h, r) => {
    const img = x.createImageData(w, h), D = img.data, c = new THREE.Color();
    for (let j = 0; j < h; j += 2) for (let i = 0; i < w; i += 2) {
      const wx = -810 + (i + 1) / w * 1620, wz = -90 + (j + 1) / h * 740;
      soil(wx, wz, 0, landD(wx, wz), c);
      const R0 = c.r * 255, G0 = c.g * 255, B0 = c.b * 255;
      for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const k = ((j + b) * w + i + a) * 4; D[k] = R0; D[k + 1] = G0; D[k + 2] = B0; D[k + 3] = 255; }
    }
    x.putImageData(img, 0, 0);
    const X = wx => (wx + 810) / 1620 * w, Y = wz => (wz + 90) / 740 * h, sx = w / 1620;
    // Grass and darker clumps of thyme in the meadow.
    for (let i = 0; i < 2200; i++) {
      const px = r() * w, py = Y(40) + r() * (Y(520) - Y(40));
      x.fillStyle = r() < 0.5 ? 'rgba(80,90,40,0.22)' : 'rgba(200,190,120,0.18)'; x.fillRect(px, py, 1, 1.6);
    }
    for (let i = 0; i < 80; i++) { x.fillStyle = 'rgba(85,95,48,0.22)'; x.beginPath(); x.arc(r() * w, Y(60) + r() * (Y(480) - Y(60)), 2 + r() * 6, 0, TAU); x.fill(); }
    // Sheep tracks from the cave out to the pens and down across the field.
    x.lineCap = 'round';
    const track = (pts, wd) => {
      for (const [st, lw] of [['rgba(150,128,94,0.32)', wd], ['rgba(170,150,112,0.22)', wd * 0.45]]) {
        x.strokeStyle = st; x.lineWidth = lw; x.beginPath(); x.moveTo(X(pts[0][0]), Y(pts[0][1]));
        for (let k = 1; k < pts.length - 1; k += 2) x.quadraticCurveTo(X(pts[k][0]), Y(pts[k][1]), X(pts[k + 1][0]), Y(pts[k + 1][1]));
        x.stroke();
      }
    };
    for (const s of [-1, 1]) {
      track([[0, -90], [s * 120, 40], [s * 260, 120], [s * 330, 150], [s * 390, 136]], 7);
      track([[s * 390, 150], [s * 420, 260], [s * 250, 330], [s * 120, 450], [s * 160, 560]], 4);
    }
    // The Cyclops's footprints, out of the cave and across the yard.
    x.fillStyle = 'rgba(70,56,40,0.32)';
    for (let k = 0; k < 9; k++) {
      const t = k / 8, wx = 30 + t * 340 + Math.sin(t * 3) * 40, wz = -50 + t * 300, sd = k % 2 ? 1 : -1, a = Math.atan2(300, 340);
      x.save(); x.translate(X(wx - Math.sin(a) * 14 * sd), Y(wz + Math.cos(a) * 14 * sd)); x.rotate(-a + PI / 2);
      x.beginPath(); x.ellipse(0, 0, 15 * sx, 6.5 * sx, 0, 0, TAU); x.fill(); x.restore();
    }
    // Ash from the fire swept out of the cave mouth.
    for (let i = 0; i < 30; i++) { x.fillStyle = `rgba(50,42,36,${0.1 + r() * 0.15})`; x.beginPath(); x.arc(X((r() - 0.5) * 220), Y(-90 + r() * 50), 2 + r() * 5, 0, TAU); x.fill(); }
    // Wild flowers: yellow, white, purple thyme, red poppies.
    for (let i = 0; i < 600; i++) {
      const wz = 60 + r() * 440;
      x.fillStyle = ['#e8cc4a', '#f2eee0', '#a07ab8', '#c8402a', '#e8cc4a'][i % 5];
      x.fillRect(r() * w, Y(wz), 1.2, 1.2);
    }
    // Pebbles everywhere, more of them on the beach; a line of seaweed and shells where the tide reached.
    for (let i = 0; i < 900; i++) {
      const wz = r() < 0.55 ? 470 + r() * 180 : -90 + r() * 560;
      x.fillStyle = `rgba(${120 + r() * 60},${112 + r() * 50},${96 + r() * 40},0.6)`;
      x.fillRect(r() * w, Y(wz), 1 + r(), 1 + r());
    }
    x.strokeStyle = 'rgba(70,72,40,0.45)'; x.lineWidth = 1.2;
    x.beginPath();
    for (let px = 0; px <= w; px += 4) { const py = Y(632 + Math.sin(px * 0.11) * 6 + Math.sin(px * 0.031) * 8); px ? x.lineTo(px, py) : x.moveTo(px, py); }
    x.stroke();
    x.fillStyle = 'rgba(250,245,235,0.8)';
    for (let i = 0; i < 60; i++) x.fillRect(r() * w, Y(600 + r() * 50), 1, 1);
  };

  // ---------- the hall of Odysseus on Ithaca ----------
  const BRONZE = '#b8903a', TWOOD = '#6a4a30', DWOOD = '#4a3020';
  // The frescoes: a dado of veined stone, a band of running spirals, dolphins in a blue sea, rosettes, a red
  // frieze; on the back wall a pair of griffins guarding the high seat.
  function fresco(api, griffins) {
    return api.canvas(1024, 256, (x, w, h) => {
      x.fillStyle = '#e9d9b6'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#c99c7c'; x.fillRect(0, h * 0.72, w, h * 0.28);
      x.strokeStyle = 'rgba(120,70,50,0.45)'; x.lineWidth = 1.5;
      for (let i = 0; i < 40; i++) { const y0 = h * 0.74 + hash(i, 1) * h * 0.24; x.beginPath(); x.moveTo(hash(i, 2) * w, y0); x.bezierCurveTo(hash(i, 3) * w, y0 + 10, hash(i, 4) * w, y0 - 12, hash(i, 5) * w, y0 + 6); x.stroke(); }
      x.fillStyle = '#7a2a20'; x.fillRect(0, h * 0.70, w, 5); x.fillRect(0, h * 0.56, w, 5);
      x.fillStyle = '#d8b060'; x.fillRect(0, h * 0.58, w, h * 0.12);
      x.strokeStyle = '#2a4a7a'; x.lineWidth = 3;
      for (let i = 0; i < w; i += 32) { x.beginPath(); x.arc(i + 16, h * 0.64, 9, 0, PI * 1.6); x.stroke(); }
      x.fillStyle = '#9ec4d8'; x.fillRect(0, h * 0.14, w, h * 0.42);
      x.fillStyle = '#7a2a20'; x.fillRect(0, 0, w, h * 0.12);
      x.fillStyle = '#f2e8d0'; for (let i = 8; i < w; i += 16) { x.beginPath(); x.arc(i, h * 0.06, 3, 0, TAU); x.fill(); }
      const dolphin = (cx, cy, s, dir) => {
        x.save(); x.translate(cx, cy); x.scale(dir * s, s);
        x.fillStyle = '#2a4a7a'; x.beginPath(); x.ellipse(0, 0, 30, 9, -0.15, 0, TAU); x.fill();
        x.fillStyle = '#e8c860'; x.beginPath(); x.ellipse(2, 4, 22, 3.5, -0.15, 0, TAU); x.fill();
        x.fillStyle = '#2a4a7a'; x.beginPath(); x.moveTo(-26, 2); x.lineTo(-42, -10); x.lineTo(-38, 4); x.lineTo(-44, 14); x.closePath(); x.fill();
        x.beginPath(); x.moveTo(0, -8); x.lineTo(-8, -20); x.lineTo(8, -8); x.closePath(); x.fill();
        x.fillStyle = '#111'; x.beginPath(); x.arc(22, -3, 1.6, 0, TAU); x.fill();
        x.restore();
      };
      const griffin = (cx, cy, dir) => {
        x.save(); x.translate(cx, cy); x.scale(dir, 1);
        x.fillStyle = '#e8d090'; x.strokeStyle = '#5a3a20'; x.lineWidth = 2;
        for (const lx of [-26, -14, 14, 24]) { x.fillRect(lx, 22, 6, 24); x.strokeRect(lx, 22, 6, 24); }
        x.beginPath(); x.ellipse(0, 16, 32, 13, 0, 0, TAU); x.fill(); x.stroke();
        x.beginPath(); x.moveTo(-30, 12); x.quadraticCurveTo(-52, 6, -50, 30); x.stroke();                       // the lion's tail
        x.beginPath(); x.moveTo(4, 6); x.lineTo(-12, -40); x.lineTo(2, -46); x.lineTo(16, -40); x.lineTo(22, 4); x.closePath(); x.fill(); x.stroke();   // the wing
        x.strokeStyle = '#2a4a7a'; for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(-6 + k * 6, -36 + k); x.lineTo(2 + k * 5, 0); x.stroke(); }
        x.strokeStyle = '#5a3a20'; x.fillStyle = '#e8d090';
        x.beginPath(); x.moveTo(26, 8); x.lineTo(34, -8); x.lineTo(42, -6); x.lineTo(36, 10); x.closePath(); x.fill(); x.stroke(); // the neck
        x.beginPath(); x.arc(40, -10, 7, 0, TAU); x.fill(); x.stroke();
        x.fillStyle = '#c8903a'; x.beginPath(); x.moveTo(46, -12); x.lineTo(56, -6); x.lineTo(46, -6); x.closePath(); x.fill();   // the beak
        x.fillStyle = '#2a4a7a'; for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(36 - k * 4, -18 - k * 3, 2.5, 0, TAU); x.fill(); }  // crest
        x.fillStyle = '#111'; x.beginPath(); x.arc(42, -11, 1.5, 0, TAU); x.fill();
        x.restore();
      };
      for (let i = 0; i < 9; i++) {
        const cx = 50 + i * 112 + hash(i, 6) * 20;
        if (griffins && cx > w * 0.32 && cx < w * 0.68) continue;
        if (i % 3 === 1) { x.fillStyle = '#f2e8d0'; for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; x.beginPath(); x.ellipse(cx + Math.cos(a) * 12, h * 0.35 + Math.sin(a) * 12, 6, 3.5, a, 0, TAU); x.fill(); } x.fillStyle = '#c8603a'; x.beginPath(); x.arc(cx, h * 0.35, 6, 0, TAU); x.fill(); }
        else dolphin(cx, h * (0.27 + hash(i, 7) * 0.18), 0.85, i % 2 ? 1 : -1);
      }
      if (griffins) { griffin(w * 0.40, h * 0.32, 1); griffin(w * 0.60, h * 0.32, -1); }
    });
  }
  // One of the hall's walls, with a fresco on its inner face; it fades when the camera is outside it.
  function hallWall(g, tick, x0, x1, z0, z1, h, nx, nz, tex, decorate) {
    const grp = new THREE.Group(), plaster = lam('#d6c4a0'), stone = lam('#8a7a64'), beam = lam(DWOOD), mats = [plaster, stone, beam];
    const box = new THREE.BoxGeometry(1, 1, 1), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    const B = (m, x, y, z, sx, sy, sz) => { const o = new THREE.Mesh(box, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; o.receiveShadow = true; grp.add(o); };
    B(plaster, cx, h / 2, cz, w, h, d);
    B(stone, cx, 15, cz, w + 3, 30, d + 3);
    B(beam, cx, h + 6, cz, w + 8, 12, d + 8);
    if (tex) {
      const fm = lam('#ffffff', { map: tex }), along = w > d;
      const pl = new THREE.Mesh(new THREE.PlaneGeometry((along ? w : d) - 20, h - 46), fm);
      pl.position.set(cx + nx * (w / 2 + 0.6) * (along ? 0 : 1), 30 + (h - 46) / 2 + 4, cz + nz * (d / 2 + 0.6) * (along ? 1 : 0));
      pl.rotation.y = Math.atan2(nx, nz);
      grp.add(pl); mats.push(fm);
    }
    if (decorate) { const k = miniKit(); decorate(k); k.flush(grp, mats); }
    g.add(grp);
    let fade = 1;
    tick.push((clock, cam) => {
      if (!cam) return;
      const out = (cam.position.x - cx) * nx + (cam.position.z - cz) * nz < 0, want = out ? 0.1 : 1;
      if (Math.abs(fade - want) < 0.003) return;
      fade += (want - fade) * 0.15;
      if (Math.abs(fade - want) < 0.003) fade = want;
      for (const m of mats) { m.transparent = fade < 0.995; m.opacity = fade; m.depthWrite = fade > 0.9; }
      grp.traverse(o => { if (o.isMesh) o.castShadow = fade > 0.9; });
    });
    return () => fade;
  }

  BLOCK_STYLES.od_hearth = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = (x1 - x0) / 2;
    K.add('cyl', cx, h / 2, cz, r, h, r, '#cdb592');
    K.add('cyl', cx, h - 1.2, cz, r + 0.8, 2.4, r + 0.8, '#8a2a20');
    K.add('cyl', cx, 1.5, cz, r + 1.5, 3, r + 1.5, '#7a6a58');
    for (let k = 0; k < 28; k++) { const a = k / 28 * TAU; K.add('box', cx + Math.cos(a) * (r + 0.5), h * 0.5, cz + Math.sin(a) * (r + 0.5), 7, 5, 1, k % 2 ? '#d8a040' : '#2a4a7a', 0, -a + PI / 2, 0); }
    K.add('cyl', cx, h + 0.4, cz, r * 0.66, 0.8, r * 0.66, '#3a3430');
    for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + 0.3; K.add('cyl', cx + Math.cos(a) * 10, h + 3, cz + Math.sin(a) * 10, 2.6, 30, 2.6, k % 2 ? '#3a2418' : '#5a3a24', 0, -a, PI / 2 - 0.25); }
    K.add('glowBall', cx, h + 2, cz, 20, 3, 20, '#ff7a2a');
  };
  BLOCK_STYLES.od_hearth2 = () => {};   // the rest of the round hearth's footprint
  // A Minoan column: tapering downward, red, with a black cushion capital.
  BLOCK_STYLES.od_column = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = (x1 - x0) / 2;
    K.add('cyl', cx, 2.5, cz, r + 5, 5, r + 5, '#9a8c78');
    for (let k = 0; k < 4; k++) K.add('cyl', cx, 5 + (h - 26) * (k + 0.5) / 4, cz, r * (0.78 + k * 0.08), (h - 26) / 4 + 0.5, r * (0.78 + k * 0.08), '#a8302a');
    K.add('sphere', cx, h - 14, cz, r + 6, 8, r + 6, '#2a2422');
    K.add('box', cx, h - 4, cz, 2 * r + 14, 8, 2 * r + 14, '#2a2422');
    K.add('box', cx, h + 4, cz, 2 * r + 8, 8, 60, DWOOD);   // a stub of the roof beam it carried
  };
  BLOCK_STYLES.od_table = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, L = x1 - x0, D = z1 - z0;
    K.add('box', cx, h - 1.5, cz, L, 3, D, TWOOD);
    for (const lx of [x0 + 5, cx, x1 - 5]) for (const lz of [z0 + 4, z1 - 4]) K.add('box', lx, (h - 3) / 2, lz, 3, h - 3, 3, DWOOD);
    // The feast: bread, meat, cheese, fruit, cups and a mixing bowl of wine.
    for (let x = x0 + 8; x < x1 - 6; x += 11) {
      const v = hash(x, cz), z = cz + (hash(cz, x) - 0.5) * (D - 10);
      if (v < 0.25) K.add('sphere', x, h + 2.5, z, 4.5, 2.6, 3.5, '#c8904a');
      else if (v < 0.45) { K.add('cyl', x, h + 0.6, z, 6, 1.2, 6, '#a07a4a'); K.add('box', x, h + 3, z, 6, 3.5, 4, '#8a3a2a'); }
      else if (v < 0.6) { K.add('cyl', x, h + 1.5, z, 1.2, 3, 1.2, BRONZE); K.add('cyl', x, h + 3.5, z, 3.2, 1.2, 3.2, BRONZE); }
      else if (v < 0.72) for (let k = 0; k < 4; k++) K.add('sphere', x + (k % 2) * 2, h + 1.6 + (k > 1 ? 1.6 : 0), z + (k % 2 ? 1 : -1), 1.6, 1.6, 1.6, '#5a2a5a');
      else if (v < 0.8) K.add('cyl', x, h + 2, z, 4, 4, 4, '#efe2b0');
    }
    K.add('sphere', cx, h + 6, cz, 9, 6, 9, '#a85a30'); K.add('cyl', cx, h + 11, cz, 8, 1, 8, '#4a1a28');   // the krater
  };
  BLOCK_STYLES.od_bench = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h - 1.5, cz, x1 - x0, 3, z1 - z0, TWOOD);
    for (const lx of [x0 + 4, cx, x1 - 4]) K.add('box', lx, (h - 3) / 2, cz, 2.5, h - 3, z1 - z0 - 3, DWOOD);
    for (let x = x0 + 14; x < x1 - 10; x += 36) K.add('box', x + hash(x, cz) * 6, h + 0.8, cz, 22, 1.6, z1 - z0 + 3, ['#efe8d8', '#e2d8c4', '#5a4a3a'][Math.floor(hash(cz, x) * 3)]);   // fleeces
  };
  // A table kicked over on its side for a shield: the top standing on edge, legs in the air, the feast on the floor.
  BLOCK_STYLES.od_tipped = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, L = x1 - x0, out = cz < 280 ? 1 : -1;
    K.add('box', cx, h / 2, cz, L, h, 3, TWOOD, 0.06 * out, 0, 0);
    for (const lx of [x0 + 5, cx, x1 - 5]) for (const ly of [5, h - 5]) K.add('box', lx, ly, cz + out * 9, 3, 3, 18, DWOOD);
    for (let i = 0; i < 7; i++) {
      const x = x0 + hash(i, cz) * L, z = cz - out * (8 + hash(cz, i) * 26);
      K.add(i % 3 ? 'sphere' : 'cyl', x, 1.5, z, 3.5, i % 3 ? 2.4 : 1.4, 3.5, ['#c8904a', BRONZE, '#8a3a2a', '#5a2a5a'][i % 4], i % 3 ? 0 : PI / 2, i, 0);
    }
    K.add('cyl', cx + L * 0.2, 0.3, cz - out * 22, 16, 0.4, 9, '#5a1a24');   // spilt wine
  };
  // One of the twelve axes: the haft planted in the trench, a double bronze head, the ring the arrow must pass.
  BLOCK_STYLES.od_axe = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('cyl', cx, h / 2 - 2, cz, 1.6, h - 4, 1.6, '#7a5a3a');
    K.add('cyl', cx, h - 3, cz, 2.6, 7, 2.6, BRONZE);
    for (const s of [-1, 1]) K.add('sphere', cx, h - 3, cz + s * 7, 0.9, 8, 6, BRONZE);
    K.add('cyl', cx, h - 12, cz, 3, 0.8, 3, '#2a2420', 0, 0, PI / 2);
    K.add('cyl', cx, h - 12, cz, 2, 1.2, 2, '#e8d8b6', 0, 0, PI / 2);
  };
  // Odysseus's high seat on its dais: inlaid with ivory, gold and blue, a fleece thrown over it, a footstool.
  BLOCK_STYLES.od_dais = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h / 2, cz, x1 - x0, h, z1 - z0, '#a8987e');
    K.add('box', cx, h / 4, z1 + 6, x1 - x0 - 20, h / 2, 12, '#9a8a70');
    const y = h, tz = cz - 4;
    K.add('box', cx, y + 10, tz, 30, 4, 22, '#e8d8a8');
    for (const sx of [-1, 1]) { K.add('box', cx + sx * 14, y + 5, tz, 3, 10, 20, '#c8a860'); K.add('box', cx + sx * 15, y + 17, tz, 3, 3, 20, '#e8d8a8'); }
    K.add('box', cx, y + 30, tz - 10, 30, 40, 4, '#e8d8a8');
    K.add('sphere', cx, y + 50, tz - 10, 16, 10, 2.5, '#e8d8a8');
    K.add('box', cx, y + 32, tz - 7.8, 22, 4, 0.6, '#2a4a7a'); K.add('box', cx, y + 22, tz - 7.8, 22, 2, 0.6, BRONZE);
    K.add('box', cx, y + 12.6, tz + 2, 26, 1.6, 24, '#efe8d8');
    K.add('box', cx, y + 2.5, tz + 18, 18, 5, 10, '#c8a860');
  };

  DISTRICT_PROPS.od_ithaca = (K, g, L, env, rnd, tick, api) => {
    // The walls, painted inside; the near wall is low so the hall can be watched over it.
    // Figure-of-eight shields of oxhide hung on the side walls, spears racked below them, torches in sconces.
    const torches = [];
    const sideWall = s => k => {
      for (let i = 0; i < 5; i++) {
        const z = 20 + i * 135, x = s * 836, hide = ['#8a6a4a', '#e8dcc8', '#5a3a28', '#c8b090'][i % 4];
        for (const dy of [9, -9]) k.add('sphere', x, 128 + dy, z, 2.4, 13, 11, hide);
        k.add('sphere', x - s * 1.5, 128, z, 1.5, 3, 3, BRONZE);
        for (let q = 0; q < 3; q++) k.add('cyl', x - s * 3, 50, z + 30 + q * 8, 1, 100, 1, '#6a4a2a', 0, 0, s * 0.12);
        if (i < 4) { const tz = z + 68; k.add('box', x - s * 4, 96, tz, 6, 4, 6, '#2a2420'); k.add('cyl', x - s * 6, 104, tz, 1.8, 14, 1.8, '#5a3a22', 0, 0, -s * 0.3); torches.push([x - s * 9, 113, tz, 5, s]); }
      }
    };
    // Plaster floor out to the walls, under the painted field.
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1680, 770), lam('#b9a27c'));
    floor.rotation.x = -PI / 2; floor.position.set(0, 0.25, 290); floor.receiveShadow = true;
    g.add(floor);
    hallWall(g, tick, -870, 870, -112, -80, 210, 0, 1, fresco(api, true));
    const fadeW = hallWall(g, tick, -870, -838, -112, 690, 210, 1, 0, fresco(api, false), sideWall(-1));
    const fadeE = hallWall(g, tick, 838, 870, -112, 690, 210, -1, 0, fresco(api, false), sideWall(1));
    for (const [x0, x1] of [[-870, -76], [76, 870]]) { K.add('box', (x0 + x1) / 2, 14, 674, x1 - x0, 28, 30, '#d6c4a0'); K.add('box', (x0 + x1) / 2, 2.5, 674, x1 - x0 + 3, 5, 33, '#8a7a64'); }
    for (const s of [-1, 1]) { K.add('box', s * 80, 18, 674, 14, 36, 34, '#d6c4a0'); K.add('box', s * 80, 37, 674, 18, 4, 38, DWOOD); }
    K.add('box', 0, 2, 674, 140, 4, 34, '#b8a888');   // the threshold
    // Odysseus's great bow, strung at last, leaning by the door, and his quiver.
    for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.32; K.add('cyl', 100 + Math.sin(a) * 26, 36 + Math.cos(a) * 30 - 30 + k * 0.1, 650, 1.6, 15, 1.6, '#5a3a22', 0, 0, -a * 1.3); }
    K.add('cyl', 100, 33, 651, 0.3, 58, 0.3, '#e8e0c8');
    K.add('cyl', 120, 16, 652, 4, 30, 4, '#6a4a2a', 0.15, 0, 0.1);
    // Bronze braziers either side of the high seat; storage jars and a loom at the back.
    for (const s of [-1, 1]) {
      const bx = s * 150, bz = -50;
      for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; K.add('cyl', bx + Math.cos(a) * 9, 18, bz + Math.sin(a) * 9, 1.4, 38, 1.4, BRONZE, Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25); }
      K.add('sphere', bx, 38, bz, 15, 7, 15, BRONZE); K.add('cyl', bx, 42, bz, 12, 1, 12, '#3a2a22');
      torches.push([bx, 48, bz, 10, 0]);
    }
    for (let i = 0; i < 6; i++) { const x = -700 + i * 26, z = -60 + (i % 2) * 14; K.add('sphere', x, 22, z, 11, 20, 11, '#b0603a'); K.add('cyl', x, 44, z, 5, 8, 5, '#a0563a'); }
    for (const sx of [560, 640]) K.add('box', sx, 90, -70, 6, 180, 6, TWOOD);
    K.add('box', 600, 176, -70, 92, 6, 6, TWOOD); K.add('box', 600, 110, -71, 74, 120, 1, '#efe6d0');   // Penelope's loom and the shroud
    for (let k = 0; k < 18; k++) K.add('sphere', 566 + k * 3.8, 44 + (k % 3) * 2, -66, 1.6, 4, 1.6, '#6a5a4a');      // loom weights
    // Roof beams over the back of the hall (the rest is cut away so the fight can be seen).
    for (let x = -780; x <= 780; x += 130) K.add('box', x, 214, -40, 14, 14, 150, DWOOD);
    // Outside the door: the paved court with the altar of Zeus, and old Argos
    // lying by the gate. Beyond: the palace roofs and the town, a few windows lit, dark cypresses.
    const pave = api.canvas(128, 128, (x, w, h) => {
      x.fillStyle = '#3a3029'; x.fillRect(0, 0, w, h);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const v = hash(i, j); x.fillStyle = `rgb(${92 + v * 26},${80 + v * 22},${66 + v * 18})`; x.fillRect(i * 32 + (j % 2) * 16 + 2, j * 32 + 2, 28, 28); x.fillRect(i * 32 + (j % 2) * 16 + 2 - 128, j * 32 + 2, 28, 28); }
    });
    pave.wrapS = pave.wrapT = THREE.RepeatWrapping; pave.repeat.set(3000 / 96, 900 / 96);
    const court = new THREE.Mesh(new THREE.PlaneGeometry(3000, 900), lam('#ffffff', { map: pave }));
    court.rotation.x = -PI / 2; court.position.set(0, 0.2, 690 + 450); court.receiveShadow = true;
    g.add(court);
    for (let k = 0; k < 3; k++) K.add('box', 0, 6 + k * 12, 980, 90 - k * 22, 12, 70 - k * 18, '#b8a888');
    K.add('glowBall', 0, 44, 980, 12, 6, 12, '#ff9a40'); torches.push([0, 40, 980, 9, 0]);
    K.add('box', 230, 6, 790, 60, 12, 40, '#4a3a28');   // the dung heap where Argos lies
    K.add('box', 226, 15, 790, 26, 9, 10, '#6a4a2a'); K.add('sphere', 242, 19, 790, 6, 5.5, 5, '#6a4a2a'); K.add('box', 249, 18, 790, 6, 3, 3.5, '#5a3a22');
    K.add('box', 212, 13, 795, 14, 2, 2, '#6a4a2a', 0, 0.4, 0);
    for (let i = 0; i < 46; i++) {
      const a = rnd() * TAU, d = 1100 + rnd() * 1300, x = Math.cos(a) * d * 1.3, z = 280 + Math.sin(a) * d;
      if (z > 600 && Math.abs(x) < 1000) continue;
      const w = 90 + rnd() * 120, dd = 70 + rnd() * 90, hh = 40 + rnd() * 90, ry = rnd() * 0.4;
      K.add('box', x, hh / 2, z, w, hh, dd, ['#8a7a62', '#7e6e58', '#958468'][i % 3], 0, ry, 0);
      K.add('box', x, hh + 2, z, w + 8, 4, dd + 8, '#4a3428', 0, ry, 0);
      for (let k = 0; k < 3; k++) if (rnd() < 0.4) K.add('glow', x + (k - 1) * w * 0.25, hh * 0.55, z + dd / 2 + 0.6, 7, 10, 1, '#ffc46a', 0, ry, 0);
      if (rnd() < 0.5) K.add('cone', x + w * 0.7, 0, z + dd * 0.6, 12, 110, 12, '#1a2416');
    }

    // The fire on the hearth and in the braziers and torches, light thrown on the floor, smoke rising out of the hall.
    const fl = [[0, 14, 280, 26, 0]].concat(torches), per = 8;
    const flames = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }), fl.length * per * 2);
    for (let i = 0; i < fl.length * per * 2; i++) flames.setColorAt(i, C(['#ffb347', '#ff7a2a', '#ffd166'][i % 3]));
    flames.frustumCulled = false;
    g.add(flames);
    const hearthLight = new THREE.PointLight('#ff9a50', 2.2, 1100, 1.2); hearthLight.position.set(0, 70, 280);
    const backLight = new THREE.PointLight('#ff9a50', 1.0, 600, 1.4); backLight.position.set(0, 80, -30);
    g.add(hearthLight, backLight);
    const glowTex = api.canvas(128, 128, (x, w, h) => {
      const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr; x.fillRect(0, 0, w, h);
    });
    const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, color: '#ff8a3a', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), glowMat);
    pool.rotation.x = -PI / 2; pool.position.set(0, 0.8, 280);
    g.add(pool);
    const smk = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshLambertMaterial({ color: '#8a8078', transparent: true, opacity: 0.22, depthWrite: false }), 18);
    smk.frustumCulled = false;
    g.add(smk);
    tick.push(clock => {
      let i = 0;
      const fW = fadeW(), fE = fadeE();
      fl.forEach(([x, y, z, s, side], j) => {
        if ((side < 0 && fW < 0.9) || (side > 0 && fE < 0.9)) return;
        const n = j ? per : per * 2;
        for (let k = 0; k < n; k++) {
          const ph = (clock * 1.5 + k / n + j * 0.37) % 1, sc = s * (0.55 - ph * 0.4) * (0.8 + 0.4 * Math.sin(clock * 9 + k));
          flames.setMatrixAt(i++, M4.compose(V3.set(x + Math.sin(k * 2.1 + j) * s * 0.6, y + 2 + ph * s * 1.8, z + Math.cos(k * 1.7 + j) * s * 0.5), Q.identity(), S3.set(sc, sc * 1.5, sc)));
        }
      });
      M4.makeScale(0, 0, 0);
      while (i < fl.length * per * 2) flames.setMatrixAt(i++, M4);
      flames.instanceMatrix.needsUpdate = true;
      const f = 0.5 + Math.sin(clock * 11) * 0.06 + Math.sin(clock * 23 + 1) * 0.04;
      glowMat.opacity = f * 0.55; hearthLight.intensity = 2.2 * (f / 0.5); backLight.intensity = 1.0 + Math.sin(clock * 13) * 0.1;
      for (let k = 0; k < 18; k++) {
        const ph = (clock * 0.07 + k / 18) % 1, r = 14 + ph * 70;
        smk.setMatrixAt(k, M4.compose(V3.set(Math.sin(k * 3 + clock * 0.4) * 12 + ph * ph * 120, 40 + ph * 640, 280 - ph * 60), Q.identity(), S3.set(r, r * 0.85, r)));
      }
      smk.instanceMatrix.needsUpdate = true;
    });
  };

  // The hall's floor: painted plaster in squares of zigzags, waves, circles and dots, worn by feet and stained
  // with wine; an octopus before the high seat; the trench of the axes; soot round the hearth.
  GROUND_PAINT.od_hallfloor = (x, w, h, r) => {
    x.save();
    x.setTransform(w / 1620, 0, 0, h / 740, 810 * w / 1620, 90 * h / 740);   // draw in world units (x, z)
    x.fillStyle = '#c9b18a'; x.fillRect(-810, -90, 1620, 740);
    const S = 64, cols = ['#a8432a', '#3a5a8a', '#c8903a', '#2a2420'];
    for (let gx = -832; gx < 810; gx += S) for (let gz = -96; gz < 650; gz += S) {
      const v = hash(gx, gz), c = cols[Math.floor(hash(gz, gx) * 4)];
      x.fillStyle = (gx / S + gz / S) % 2 ? 'rgba(200,170,120,0.25)' : 'rgba(230,210,170,0.2)'; x.fillRect(gx, gz, S, S);
      x.strokeStyle = c; x.fillStyle = c; x.globalAlpha = 0.6; x.lineWidth = 3;
      const cx = gx + S / 2, cz = gz + S / 2;
      if (v < 0.25) { x.beginPath(); for (let k = 0; k < 5; k++) x.lineTo(gx + 6 + k * 13, cz + (k % 2 ? -12 : 12)); x.stroke(); }
      else if (v < 0.5) for (const rr of [8, 16, 24]) { x.beginPath(); x.arc(cx, cz, rr, 0, TAU); x.stroke(); }
      else if (v < 0.7) { for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { x.beginPath(); x.arc(gx + 14 + a * 18, gz + 14 + b * 18, 3.5, 0, TAU); x.fill(); } }
      else { x.beginPath(); for (let k = 0; k <= 12; k++) x.lineTo(gx + 4 + k * 4.7, cz + Math.sin(k * 1.1) * 10); x.stroke(); }
      x.globalAlpha = 1;
    }
    x.strokeStyle = 'rgba(120,50,36,0.7)'; x.lineWidth = 3;
    for (let gx = -832; gx < 810; gx += S) { x.beginPath(); x.moveTo(gx, -90); x.lineTo(gx, 650); x.stroke(); }
    for (let gz = -96; gz < 650; gz += S) { x.beginPath(); x.moveTo(-810, gz); x.lineTo(810, gz); x.stroke(); }
    // The octopus before the high seat.
    x.fillStyle = 'rgba(168,52,36,0.85)'; x.strokeStyle = 'rgba(168,52,36,0.85)'; x.lineWidth = 6;
    x.beginPath(); x.ellipse(0, 20, 22, 28, 0, 0, TAU); x.fill();
    for (let k = 0; k < 8; k++) { const a = PI * 0.15 + k / 7 * PI * 0.7; x.beginPath(); x.moveTo(Math.cos(a) * 14, 34); x.bezierCurveTo(Math.cos(a) * 60, 40 + Math.sin(a) * 40, Math.cos(a) * 80 + 20, 90, Math.cos(a) * 70, 110 + (k % 2) * 10); x.stroke(); }
    x.fillStyle = '#f2e8d0'; for (const s of [-1, 1]) { x.beginPath(); x.arc(s * 8, 14, 4, 0, TAU); x.fill(); }
    // Soot and ash round the hearth, a worn path from the door, rushes strewn under the tables.
    const sg = x.createRadialGradient(0, 280, 50, 0, 280, 150);
    sg.addColorStop(0, 'rgba(40,30,24,0.5)'); sg.addColorStop(1, 'rgba(40,30,24,0)');
    x.fillStyle = sg; x.fillRect(-160, 120, 320, 320);
    x.fillStyle = 'rgba(240,225,190,0.25)'; x.fillRect(-60, 560, 120, 100);
    for (let i = 0; i < 500; i++) {
      const side = r() < 0.5 ? -1 : 1, px = side * (220 + r() * 400), pz = r() < 0.5 ? 40 + r() * 100 : 430 + r() * 100;
      x.strokeStyle = `rgba(${170 + r() * 40},${150 + r() * 30},80,0.5)`; x.lineWidth = 1.5;
      const a = r() * PI; x.beginPath(); x.moveTo(px, pz); x.lineTo(px + Math.cos(a) * 10, pz + Math.sin(a) * 10); x.stroke();
    }
    // The trench the axes stand in.
    x.fillStyle = 'rgba(60,44,32,0.75)'; x.fillRect(-350, 522, 700, 16);
    x.fillStyle = 'rgba(120,96,70,0.6)'; x.fillRect(-352, 518, 704, 4); x.fillRect(-352, 538, 704, 4);
    // Wine spilt in the feasting, bones and crusts thrown on the floor.
    for (let i = 0; i < 22; i++) { x.fillStyle = `rgba(90,20,36,${0.25 + r() * 0.3})`; x.beginPath(); x.ellipse((r() - 0.5) * 1400, r() * 560, 6 + r() * 16, 4 + r() * 10, r() * 3, 0, TAU); x.fill(); }
    for (let i = 0; i < 90; i++) { x.fillStyle = r() < 0.5 ? 'rgba(240,232,214,0.85)' : 'rgba(170,120,70,0.8)'; x.save(); x.translate((r() - 0.5) * 1400, r() * 560); x.rotate(r() * PI); x.fillRect(-4, -1, 8, 2); x.restore(); }
    x.restore();
  };
})();
