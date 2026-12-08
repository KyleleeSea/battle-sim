'use strict';
// How the Pokémon look: every one drawn from the painter's spheres, boxes, cones and rings, each with something in
// its team's colour (Pikachu's cap, Snorlax's napkin, Voltorb's band, Togepi's triangles, a scarf, a ribbon...),
// plus their moves: Thunderbolt sparks, Hyper Beam, Fire Blast, Sing's notes, Mr. Mime's invisible wall. Visual only.

(() => {
  const V = () => new THREE.Vector3();
  const p1 = V(), p2 = V(), p3 = V(), p4 = V(), p5 = V(), p6 = V(), p7 = V(), p8 = V(), p9 = V(), p10 = V(), p11 = V(), p12 = V();
  const e1 = V(), e2 = V(), e3 = V(), z1 = V(), z2 = V(), z3 = V(), z4 = V(), fl = V(), rt = V(), oX = V(), oY = V(), oZ = V();
  const wtime = () => (typeof W !== 'undefined' && W ? W.time : performance.now() / 1000);
  const INK = PAL.ink;

  // ---------- shared pieces ----------
  const mid = (out, a, b, t = 0.5) => out.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
  const ell = (P, p, X, Y, Z, sx, sy, sz, c) => P.axes(P.sph, p, X, Y, Z, sx, sy, sz, c);
  const asleepNow = u => u.alive && u.pk_sleepUntil > wtime();
  // Flat forward and right, ignoring any lean.
  const flat = u => { fl.set(u.fx, 0, u.fz); if (fl.lengthSq() < 1e-6) fl.set(1, 0, 0); fl.normalize(); rt.set(-fl.z, 0, fl.x); };
  // A flat plank from a to b: `w` wide, `th` thick along `side`.
  function plank(P, a, b, side, w, th, c) {
    const d = z1.set(b.x - a.x, b.y - a.y, b.z - a.z), L = d.length();
    if (L < 1e-4) return;
    d.multiplyScalar(1 / L);
    const s = z2.copy(side).addScaledVector(d, -side.dot(d));
    if (s.lengthSq() < 1e-6) return;
    s.normalize();
    const n = z3.crossVectors(s, d).normalize();
    P.axes(P.box, z4.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), s, d, n, th, L, w, c);
  }
  // Eyes on a face at H: o = { fw, y, sp, rad, white, iris, irisR, pupil, glint, slant, closed }.
  // Asleep they're shut; fainted they're crosses.
  function eyes(P, u, H, f, up, r, S, o) {
    const shut = !u.alive ? 2 : (o.closed || asleepNow(u)) ? 1 : 0, ink = C(INK);
    for (const sd of [-1, 1]) {
      const p = P.at(e1, H, f, o.fw * S, up, o.y * S, r, sd * o.sp * S), R0 = o.rad * S;
      if (shut === 2) {
        for (const k of [-1, 1]) P.axes(P.box, p, e2.copy(r).addScaledVector(up, k).normalize(), e3.copy(up).addScaledVector(r, -k).normalize(), f, R0 * 2.2, R0 * 0.45, R0 * 0.5, ink);
        continue;
      }
      const X = e2.copy(r).addScaledVector(up, sd * (o.slant || 0)).normalize(), Y = e3.crossVectors(f, X).normalize();
      if (shut === 1) { P.axes(P.box, p, X, Y, f, R0 * 2, R0 * 0.4, R0 * 0.5, ink); continue; }
      if (o.white) P.axes(P.sph, p, X, Y, f, R0 * (o.wide || 1), R0, R0 * 0.8, C(o.white));
      const front = P.at(p1, p, f, o.white ? R0 * 0.5 : 0);
      if (o.iris) P.ball(P.sph, front, R0 * (o.irisR || 0.7), C(o.iris));
      P.ball(P.sph, P.at(p2, front, f, o.iris ? R0 * 0.25 : 0), R0 * (o.pupil || (o.white ? 0.45 : 1)), ink);
      if (o.glint) P.ball(P.gsph, P.at(p2, p, f, R0 * 0.85, up, R0 * 0.35, r, -sd * R0 * 0.25), R0 * 0.3, C('#ffffff'));
    }
  }
  // A ring round the neck in team colours, with a knot and two ends hanging behind (a scarf).
  function scarf(P, at, f, up, r, R0, c, ends = true) {
    P.axes(P.torus, at, r, up, f, R0, R0 * 1.3, R0, c);
    if (!ends) return;
    for (const sd of [-1, 1]) P.axes(P.box, P.at(p11, at, f, -R0 * 1.05, up, -R0 * 0.55, r, sd * R0 * 0.25), r, up, f, R0 * 0.3, R0 * 1.0, R0 * 0.12, c);
  }
  // A bow: two puffed loops and a knot.
  function bow(P, at, f, up, r, R0, c) {
    for (const sd of [-1, 1]) P.axes(P.sph, P.at(p11, at, r, sd * R0 * 0.9), r, up, f, R0 * 0.9, R0 * 0.6, R0 * 0.35, c);
    P.ball(P.sph, at, R0 * 0.35, c);
  }
  // Legs with feet: thigh, shin and a foot pointing forward.
  function legs(P, u, f, up, r, S, o, c, footC) {
    const B = u.body.pts, pe = B[J.PELVIS];
    for (const sd of [-1, 1]) {
      const kn = B[sd < 0 ? J.LKNEE : J.RKNEE], ft = B[sd < 0 ? J.LFOOT : J.RFOOT];
      const hip = P.at(p9, pe, r, sd * (o.hip || 3.6) * S, up, -(o.drop || 1.5) * S);
      // Short-legged ones: the thigh is hidden inside the body, so just the shin shows.
      if (!o.short) P.seg(P.cyl, hip, kn, o.thigh * S, c);
      P.ball(P.sph, kn, (o.thigh || o.shin) * S, c);
      P.seg(P.cyl, kn, ft, o.shin * S, c);
      ell(P, P.at(p10, ft, f, (o.toe || 2) * S), r, up, f, o.foot[0] * S, o.foot[1] * S, o.foot[2] * S, footC || c);
    }
  }
  // Arms: full (to the hands) or stubby (to the elbows, with a paw there).
  function arms(P, u, f, up, r, S, o, c, pawC) {
    const B = u.body.pts, ch = B[J.CHEST];
    for (const sd of [-1, 1]) {
      const el = B[sd < 0 ? J.LELB : J.RELB], hn = B[sd < 0 ? J.LHAND : J.RHAND];
      const sh = P.at(p9, ch, r, sd * (o.wide || 6.4) * S, up, -(o.drop || 2.2) * S, f, (o.fw || 0) * S);
      P.seg(P.cyl, sh, el, o.rad * S, c);
      if (o.stub) { P.ball(P.sph, el, (o.paw || o.rad * 1.15) * S, pawC || c); continue; }
      P.ball(P.sph, el, o.rad * S, c);
      P.seg(P.cyl, el, hn, o.rad * 0.92 * S, c);
      P.ball(P.sph, hn, (o.paw || o.rad * 1.1) * S, pawC || c);
    }
  }
  // A chain of balls through points given as [back, up, radius] from `o` along (-fl, up), swaying sideways.
  const CHAIN_LAST = V();
  function chain(P, o, f, up, r, S, pts, c, sway) {
    pts.forEach(([back, h, rad], i) => {
      const p = P.at(p12, o, f, -back * S, up, h * S, r, (sway || 0) * S * i / pts.length);
      P.ball(P.sph, p, rad * S, c);
      if (i) P.seg(P.cyl, CHAIN_LAST, p, rad * S * 0.95, c);
      CHAIN_LAST.copy(p);
    });
    return CHAIN_LAST;
  }

  // ---------- Magikarp ----------
  BODIES.pk_magikarp = function (u, f, up, r, S, team, col) {
    const P = this, B = u.body.pts, pe = B[J.PELVIS];
    const c = P.at(p3, pe, up, -12 * S), red = col('#e8553a'), fin = col('#f2d878'), cream = col('#f6e2c0');
    const RX = 5.5, RY = 13, RZ = 15;
    ell(P, c, r, up, f, RX * S, RY * S, RZ * S, red);
    ell(P, P.at(p4, c, up, -4.5 * S, f, 2 * S), r, up, f, 4.4 * S, 8 * S, 11.5 * S, cream);
    // Scales on both flanks.
    const side = (a, b) => RX * Math.sqrt(Math.max(0, 1 - (a / RZ) ** 2 - (b / RY) ** 2));
    for (const sd of [-1, 1]) for (const [a, b] of [[-3, 3], [-8, 0], [2, -2], [-5, -6], [-1, 8], [-9, 6]]) ell(P, P.at(p4, c, f, a * S, up, b * S, r, sd * side(a, b) * S), r, up, f, 0.8 * S, 2.4 * S, 2.4 * S, col('#f39a6a'));
    // The dorsal crown, the tail and the little fins.
    for (let i = 0; i < 3; i++) P.spike(P.at(p4, c, up, 11.5 * S, f, (4 - i * 4.5) * S), p5.copy(up).addScaledVector(f, -0.5).normalize(), 2 * S, (8 - i * 1.5) * S, fin);
    for (const sd of [-1, 1]) {
      const dir = p5.copy(f).negate().addScaledVector(up, sd * 0.9).normalize(), n = p6.crossVectors(r, dir).normalize();
      P.axes(P.cone, P.at(p4, c, f, -13 * S, up, sd * 1 * S), r, dir, n, 1.2 * S, 12 * S, 6 * S, fin);
      P.axes(P.cone, P.at(p4, c, up, -8 * S, r, sd * 3.4 * S, f, 3 * S), r, p7.copy(up).negate().addScaledVector(f, -0.6).normalize(), f, 0.7 * S, 5 * S, 3 * S, fin);
    }
    // A gaping mouth and its whiskers.
    const m = P.at(p4, c, f, 14.6 * S, up, -0.5 * S);
    P.axes(P.torus, m, r, f, up, 3.4 * S, 3.4 * S, 3.4 * S, col('#fbe8d8'));
    P.ball(P.sph, P.at(p5, m, f, -0.6 * S), 2.6 * S, C('#a8343a'));
    const wig = u.alive ? Math.sin(wtime() * 9 + u.id) * 2 : 0;
    for (const sd of [-1, 1]) {
      const w0 = P.at(p5, m, up, 2.6 * S, r, sd * 2.6 * S);
      const w1 = P.at(p6, w0, r, sd * 6 * S, up, -8 * S + wig * S, f, -2 * S);
      P.seg(P.cyl, w0, w1, 0.8 * S, col('#f2d070'));
    }
    // Big eyes on the sides of its head, staring at nothing.
    for (const sd of [-1, 1]) {
      const e = P.at(p5, c, f, 9 * S, up, 4.5 * S, r, sd * 3.6 * S);
      if (!u.alive) { for (const k of [-1, 1]) P.axes(P.box, P.at(p6, e, r, sd * 1.5 * S), f, p7.copy(up).addScaledVector(f, k).normalize(), r, 4 * S, 0.8 * S, 0.8 * S, C(INK)); continue; }
      P.axes(P.sph, e, r, up, f, 1.6 * S, 3.2 * S, 3.2 * S, C('#ffffff'));
      P.ball(P.sph, P.at(p6, e, r, sd * 1.3 * S), 0.8 * S, C(INK));
    }
    // Team ribbon round the root of its tail.
    P.axes(P.torus, P.at(p4, c, f, -11 * S), r, f, up, 4.2 * S, 8 * S, 9.4 * S, col(team.main));
  };

  // ---------- Voltorb ----------
  BODIES.pk_voltorb = function (u, f, up, r, S, team, col) {
    const P = this, B = u.body.pts, pe = B[J.PELVIS], R0 = 16 * S;
    const c = P.at(p3, pe, up, -8 * S);
    const a = u.alive ? Math.sin(u.phase * 0.5) * 0.25 : 0.4, ca = Math.cos(a), sa = Math.sin(a);
    const Y = p4.copy(up).multiplyScalar(ca).addScaledVector(f, sa), Z = p5.copy(f).multiplyScalar(ca).addScaledVector(up, -sa);
    P.axes(P.dome, c, r, Y, Z, R0, R0, R0, col('#e23a3a'));
    P.axes(P.dome, c, r, p6.copy(Y).negate(), Z, R0, R0, R0, col('#f6f2ea'));
    P.axes(P.torus, c, r, Y, Z, R0 * 1.02, R0 * 0.8, R0 * 1.02, col(team.main));   // the band, in team colours
    // Angry eyes.
    for (const sd of [-1, 1]) {
      const e = P.at(p6, c, Z, R0 * 0.86, Y, R0 * 0.32, r, sd * R0 * 0.36);
      if (!u.alive) { P.axes(P.box, e, r, Y, Z, R0 * 0.3, R0 * 0.08, R0 * 0.1, C(INK)); continue; }
      P.axes(P.sph, e, r, Y, Z, R0 * 0.2, R0 * 0.16, R0 * 0.12, C('#ffffff'));
      P.ball(P.sph, P.at(p7, e, Z, R0 * 0.1, r, -sd * R0 * 0.04), R0 * 0.08, C(INK));
      const bx = p8.copy(r).addScaledVector(Y, -sd * 0.5).normalize(), by = p9.crossVectors(Z, bx).normalize();
      P.axes(P.box, P.at(p7, e, Y, R0 * 0.2, Z, R0 * 0.05), bx, by, Z, R0 * 0.34, R0 * 0.07, R0 * 0.1, C(INK));
    }
    // About to go off: it flashes.
    if (u.alive && (u.act === 'attack' || u.hp < u.t.hp * 0.5)) {
      const k = 0.5 + 0.5 * Math.sin(wtime() * (u.act === 'attack' ? 40 : 10));
      P.ball(P.flash, c, R0 * (1.1 + 0.5 * k), C('#fff6c8'));
    }
  };

  // ---------- Cubone ----------
  BODIES.pk_cubone = function (u, f, up, r, S, team, col) {
    const P = this, B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST], hd = B[J.HEAD];
    const brown = col('#a87a4e'), cream = col('#efe0bc'), bone = col('#ece6d4');
    const c = P.at(p3, pe, up, 3 * S);
    ell(P, c, r, up, f, 9.5 * S, 16 * S, 9 * S, brown);
    ell(P, P.at(p4, c, f, 4 * S, up, -1.5 * S), r, up, f, 7 * S, 11.5 * S, 6 * S, cream);
    legs(P, u, f, up, r, S, { short: true, shin: 3.8, foot: [3.6, 2.4, 5], toe: 2.4 }, brown, cream);
    arms(P, u, f, up, r, S, { rad: 2.6, wide: 8, drop: 6 }, brown);
    P.spike(P.at(p4, pe, f, -7 * S, up, -4 * S), p5.copy(f).negate().addScaledVector(up, -0.3).normalize(), 3.4 * S, 10 * S, brown);
    // Head under its mother's skull.
    const H = P.at(p4, hd, up, -3 * S);
    P.seg(P.cyl, c, H, 5 * S, brown);
    ell(P, H, r, up, f, 8.5 * S, 8 * S, 8 * S, brown);
    P.axes(P.dome, P.at(p5, H, up, -0.5 * S), r, up, f, 9.6 * S, 9.6 * S, 10 * S, bone);
    ell(P, P.at(p5, H, f, 7 * S, up, 0.5 * S), r, up, f, 5.6 * S, 4.4 * S, 5 * S, bone);
    for (const sd of [-1, 1]) {
      ell(P, P.at(p5, H, f, 9.4 * S, up, 2.4 * S, r, sd * 3.3 * S), r, up, f, 2.2 * S, 1.9 * S, 0.9 * S, C('#3a2a22'));
      if (u.alive && !asleepNow(u)) P.ball(P.gsph, P.at(p5, H, f, 10 * S, up, 2.4 * S, r, sd * 3.3 * S), 0.6 * S, C('#ffffff'));
      P.spike(P.at(p5, H, up, 3.4 * S, f, -6.6 * S, r, sd * 3.4 * S), p6.copy(f).negate().addScaledVector(up, 0.5).addScaledVector(r, sd * 0.3).normalize(), 2 * S, 8 * S, bone);
      ell(P, P.at(p5, H, f, 12 * S, up, -0.2 * S, r, sd * 1.1 * S), r, up, f, 0.6 * S, 0.5 * S, 0.3 * S, C('#3a2a22'));
    }
    P.axes(P.box, P.at(p5, H, f, 7 * S, up, -5 * S), r, up, f, 3.4 * S, 0.6 * S, 0.6 * S, C(INK));
    scarf(P, P.at(p5, H, up, -8.5 * S), f, up, r, 6 * S, col(team.main));
    // The bone club (unless it's out as a Bonemerang).
    if (!u.pk_boneOut) {
      const hn = B[J.RHAND], el = B[J.RELB];
      P.weaponFrame(hn, el);
      const a = P.at(p5, hn, P.wd, -4 * S), b = P.at(p6, hn, P.wd, 15 * S);
      P.seg(P.cyl, a, b, 1.5 * S, bone);
      for (const q of [a, b]) for (const sd of [-1, 1]) P.ball(P.sph, P.at(p7, q, P.wx, sd * 1.4 * S), 2 * S, bone);
    }
  };

  // ---------- Togepi ----------
  BODIES.pk_togepi = function (u, f, up, r, S, team, col) {
    const P = this, B = u.body.pts, pe = B[J.PELVIS], hd = B[J.HEAD];
    const shell = col('#f8f6ee'), yel = col('#f8eaa8');
    const c = P.at(p3, pe, up, 1 * S), Rx = 14 * S, Ry = 17 * S;
    for (const sd of [-1, 1]) {
      const kn = B[sd < 0 ? J.LKNEE : J.RKNEE], ft = B[sd < 0 ? J.LFOOT : J.RFOOT];
      P.seg(P.cyl, kn, ft, 3 * S, yel);
      ell(P, P.at(p4, ft, f, 2 * S, up, 1.5 * S), r, up, f, 4 * S, 3 * S, 5 * S, yel);
      const el = B[sd < 0 ? J.LELB : J.RELB];
      P.seg(P.cyl, P.at(p4, c, r, sd * Rx * 0.85, up, 6 * S), el, 2.6 * S, yel);
      P.ball(P.sph, el, 3.2 * S, yel);
    }
    ell(P, c, r, up, f, Rx, Ry, Rx, shell);
    // The jagged rim of the shell.
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU, o = p5.copy(f).multiplyScalar(Math.cos(a)).addScaledVector(r, Math.sin(a));
      P.spike(P.at(p4, c, up, Ry * 0.62, o, Rx * 0.76), p6.copy(up).addScaledVector(o, 0.25).normalize(), 2.8 * S, 5 * S, shell);
    }
    // Triangles round the shell, in team colours.
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + 0.5, n = p5.copy(f).multiplyScalar(Math.cos(a)).addScaledVector(r, Math.sin(a));
      const t = p6.copy(f).multiplyScalar(-Math.sin(a)).addScaledVector(r, Math.cos(a));
      const h = (i % 2 ? 2 : -6) * S, rad = Rx * Math.sqrt(1 - (h / Ry) ** 2);
      P.axes(P.cone, P.at(p4, c, n, rad, up, h), t, i % 2 ? up : p7.copy(up).negate(), n, 3.6 * S, 6 * S, 0.8 * S, col(i % 2 ? team.main : team.light));
    }
    // Head and its crown of spikes.
    const H = P.at(p4, hd, up, -6 * S);
    P.ball(P.sph, H, 10 * S, yel);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU, o = p5.copy(f).multiplyScalar(Math.cos(a) * 0.6 - 0.3).addScaledVector(r, Math.sin(a));
      P.spike(P.at(p6, H, up, 7 * S, o, 3.4 * S), p7.copy(up).addScaledVector(o, 0.5).normalize(), 2 * S, 6 * S, yel);
    }
    eyes(P, u, H, f, up, r, S, { fw: 9.2, y: 1, sp: 3.4, rad: 1.8, glint: true });
    P.axes(P.box, P.at(p5, H, f, 9.6 * S, up, -3.5 * S), r, up, f, 3 * S, 0.7 * S, 0.6 * S, C('#c0504a'));
  };

  // ---------- Psyduck ----------
  BODIES.pk_psyduck = function (u, f, up, r, S, team, col) {
    const P = this, B = u.body.pts, pe = B[J.PELVIS], hd = B[J.HEAD];
    const yel = col('#f5d34e'), cream = col('#f4e6c0');
    const c = P.at(p3, pe, up, 4 * S);
    ell(P, c, r, up, f, 12 * S, 17 * S, 11 * S, yel);
    legs(P, u, f, up, r, S, { short: true, shin: 3.2, foot: [4.4, 1.2, 6.4], toe: 3 }, yel, cream);
    arms(P, u, f, up, r, S, { rad: 2.6, wide: 9, drop: 6, paw: 2.8 }, yel, cream);
    const H = P.at(p4, hd, up, -2 * S);
    ell(P, H, r, up, f, 10.5 * S, 9.5 * S, 10 * S, yel);
    for (let k = -1; k <= 1; k++) P.seg(P.cyl, P.at(p5, H, up, 8.8 * S, r, k * 1.4 * S), P.at(p6, H, up, 15 * S, r, k * 3.4 * S, f, -1 * S), 0.6 * S, C(INK));
    ell(P, P.at(p5, H, f, 9.6 * S, up, -2 * S), r, up, f, 6.6 * S, 1.8 * S, 4.6 * S, cream);
    ell(P, P.at(p5, H, f, 9 * S, up, -3.8 * S), r, up, f, 5.6 * S, 1.4 * S, 4 * S, cream);
    eyes(P, u, H, f, up, r, S, { fw: 8.4, y: 2.6, sp: 4, rad: 2.6, white: '#ffffff', pupil: 0.22 });
    scarf(P, P.at(p5, H, up, -8.6 * S), f, up, r, 7.6 * S, col(team.main));
  };

  // ---------- Farfetch'd ----------
  BODIES.pk_farfetchd = function (u, f, up, r, S, team, col) {
    const P = this, B = u.body.pts, pe = B[J.PELVIS], hd = B[J.HEAD];
    const brown = col('#9a6a42'), light = col('#e6cba0'), beak = col('#f2c23a');
    const c = P.at(p3, pe, up, 5 * S, f, -1 * S);
    ell(P, c, r, up, f, 10 * S, 12.5 * S, 12 * S, brown);
    ell(P, P.at(p4, c, f, 5 * S, up, 1 * S), r, up, f, 7.6 * S, 9.6 * S, 6 * S, light);
    for (const sd of [-1, 1]) P.spike(P.at(p4, c, f, -10 * S, up, 1 * S, r, sd * 2 * S), p5.copy(f).negate().addScaledVector(up, 0.5).addScaledVector(r, sd * 0.3).normalize(), 3 * S, 11 * S, col('#7a5232'));
    legs(P, u, f, up, r, S, { thigh: 1.6, shin: 1.4, foot: [3, 0.9, 4.4], drop: 4 }, beak);
    arms(P, u, f, up, r, S, { rad: 3, wide: 8.5, drop: 4 }, brown);
    for (const sd of [-1, 1]) {
      const hn = B[sd < 0 ? J.LHAND : J.RHAND], el = B[sd < 0 ? J.LELB : J.RELB];
      P.spike(hn, p5.set(hn.x - el.x, hn.y - el.y, hn.z - el.z).normalize(), 2.4 * S, 6.5 * S, col('#7a5232'));
    }
    const H = hd;
    P.seg(P.cyl, P.at(p4, c, up, 9 * S), H, 4.5 * S, brown);
    ell(P, H, r, up, f, 7.5 * S, 7.5 * S, 8 * S, brown);
    ell(P, P.at(p4, H, f, 3.4 * S, up, -1 * S), r, up, f, 5.8 * S, 5 * S, 5.4 * S, light);
    for (const sd of [-1, 1]) {
      const bx = p5.copy(r).addScaledVector(up, sd * 0.25).normalize(), by = p6.crossVectors(f, bx).normalize();
      P.axes(P.box, P.at(p7, H, f, 7 * S, up, 2.8 * S, r, sd * 3.4 * S), bx, by, f, 3.2 * S, 1 * S, 0.8 * S, C(INK));
    }
    ell(P, P.at(p4, H, f, 9 * S, up, -0.8 * S), r, up, f, 2.6 * S, 1.7 * S, 4.8 * S, beak);
    eyes(P, u, H, f, up, r, S, { fw: 6.8, y: 0.8, sp: 3.4, rad: 1.4, glint: true });
    scarf(P, P.at(p4, H, up, -6.5 * S), f, up, r, 5 * S, col(team.main));
    // The leek.
    const hn = B[J.RHAND], el = B[J.RELB];
    P.weaponFrame(hn, el);
    const a = P.at(p5, hn, P.wd, -3 * S), m = P.at(p6, hn, P.wd, 8 * S), b = P.at(p7, hn, P.wd, 19 * S);
    P.seg(P.cyl, a, m, 1.6 * S, col('#f2f6e8'));
    P.seg(P.cyl, m, b, 1.4 * S, col('#5aa83a'));
    for (const sd of [-1, 1]) P.axes(P.sph, P.at(p8, b, P.wd, 3 * S, P.wx, sd * 1.6 * S), P.wx, P.wd, P.wz, 1.2 * S, 5 * S, 0.4 * S, col('#4a9a2e'));
  };

  // ---------- Ditto ----------
  BODIES.pk_ditto = function (u, f, up, r, S, team, col) {
    const P = this, B = u.body.pts, pe = B[J.PELVIS], purple = col('#c49ae0');
    const wob = u.alive ? Math.sin(wtime() * 5 + u.id) * 0.06 : 0;
    const c = P.at(p3, pe, up, -13 * S);
    ell(P, c, r, up, f, 16 * S * (1 + wob), 12 * S * (1 - wob), 14 * S, purple);
    ell(P, P.at(p4, c, up, 9 * S, f, 1 * S), r, up, f, 11 * S, 7 * S, 10 * S, purple);
    for (const sd of [-1, 1]) {
      ell(P, P.at(p4, B[sd < 0 ? J.LFOOT : J.RFOOT], up, 1.5 * S), r, up, f, 6 * S, 2.5 * S, 6 * S, purple);
      // Little pseudopods that wave along with its arms.
      const el = B[sd < 0 ? J.LELB : J.RELB], base = P.at(p4, c, r, sd * 13 * S, up, 5 * S);
      const tip = p5.set(lerp(base.x, el.x, 0.35), lerp(base.y, el.y, 0.35), lerp(base.z, el.z, 0.35)).addScaledVector(r, sd * 4 * S);
      P.seg(P.cyl, base, tip, 3 * S, purple);
      P.ball(P.sph, tip, 3.4 * S, purple);
    }
    const face = P.at(p4, c, up, 4 * S);
    if (u.alive && !asleepNow(u)) for (const sd of [-1, 1]) P.ball(P.sph, P.at(p5, face, f, 13 * S, r, sd * 3.4 * S, up, 1 * S), 1.1 * S, C(INK));
    else eyes(P, u, face, f, up, r, S, { fw: 13, y: 1, sp: 3.4, rad: 1.1 });
    P.axes(P.box, P.at(p5, face, f, 13.2 * S, up, -2.5 * S), r, up, f, 5.6 * S, 0.5 * S, 0.5 * S, C(INK));
    bow(P, P.at(p5, c, up, 16 * S, f, -2 * S), f, up, r, 3 * S, col(team.main));
  };

  // A Ditto that has Transformed: whatever it copied, it never gets the face right.
  OVERLAYS.push(function (u, f, up, r, S) {
    if (!u.t.pk_ditto || u.key === 'pk_ditto' || u.vanished) return;
    const face = this.at(p3, u.body.pts[J.HEAD], f, 10 * S, up, -3 * S);
    this.axes(this.sph, face, r, up, f, 5 * S, 4.2 * S, 1 * S, C('#c49ae0'));
    if (u.alive) for (const sd of [-1, 1]) this.ball(this.sph, this.at(p4, face, f, 0.9 * S, r, sd * 1.8 * S, up, 0.9 * S), 0.65 * S, C(INK));
    this.axes(this.box, this.at(p4, face, f, 0.9 * S, up, -1.5 * S), r, up, f, 3 * S, 0.35 * S, 0.35 * S, C(INK));
  });

  // ---------- Slowpoke ----------
  BODIES.pk_slowpoke = function (u, f, up, r, S, team, col) {
    const P = this, B = u.body.pts, pe = B[J.PELVIS], hd = B[J.HEAD];
    const pink = col('#f0a0b8'), cream = col('#f6e6c8');
    const c = P.at(p3, pe, up, 3 * S);
    ell(P, c, r, up, f, 11 * S, 15 * S, 11 * S, pink);
    legs(P, u, f, up, r, S, { short: true, shin: 4, foot: [4, 2.6, 5], toe: 2.4 }, pink, cream);
    arms(P, u, f, up, r, S, { rad: 3, wide: 9, drop: 7, stub: true, paw: 3.4 }, pink, cream);
    // The tail, all the way along the ground, with its white tip.
    flat(u);
    const g = groundH(pe.x, pe.z), sway = Math.sin(wtime() * 1.2 + u.id) * 4 * S;
    let prev = P.at(p4, pe, f, -9 * S, up, -6 * S);
    for (let i = 1; i <= 6; i++) {
      const p = p5.set(pe.x - fl.x * (9 + i * 6) * S + rt.x * sway * i / 6, Math.max(g + 3 * S, lerp(prev.y, g + 3 * S, 0.6)), pe.z - fl.z * (9 + i * 6) * S + rt.z * sway * i / 6);
      const rad = (3.8 - i * 0.2) * S, tc = i === 6 ? col('#fbf3ee') : pink;
      P.seg(P.cyl, prev, p, rad, tc);
      P.ball(P.sph, p, rad, tc);
      prev = p6.copy(p);
    }
    const H = P.at(p4, hd, up, -4 * S);
    ell(P, H, r, up, f, 9 * S, 8 * S, 9 * S, pink);
    ell(P, P.at(p5, H, f, 7.4 * S, up, -2.2 * S), r, up, f, 5.6 * S, 3.6 * S, 3.8 * S, cream);
    ell(P, P.at(p5, H, f, 9.6 * S, up, -3.4 * S), r, up, f, 3 * S, 1 * S, 1.2 * S, C('#b8546a'));
    for (const sd of [-1, 1]) ell(P, P.at(p5, H, up, 6.4 * S, r, sd * 5 * S), r, up, f, 2.4 * S, 2.2 * S, 1.3 * S, pink);
    eyes(P, u, H, f, up, r, S, { fw: 7, y: 1.8, sp: 4, rad: 2.2, white: '#ffffff', pupil: 0.2 });
    scarf(P, P.at(p5, H, up, -7.6 * S), f, up, r, 7.6 * S, col(team.main), false);
  };

  // ---------- Sudowoodo ----------
  BODIES.pk_sudowoodo = function (u, f, up, r, S, team0, col) {
    const P = this, B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST], hd = B[J.HEAD], team = TEAM[u.home];
    const brown = col('#8a6438'), bark = col('#b08a58'), leaf = col('#4fa83a'), leafL = col('#6cc84a');
    P.seg(P.cyl, pe, ch, 7.5 * S, brown); P.ball(P.sph, ch, 7.5 * S, brown); P.ball(P.sph, pe, 7 * S, brown);
    for (const [a, b] of [[0.2, 2], [0.5, -2], [0.75, 3], [0.35, -4]]) P.ball(P.sph, P.at(p4, mid(p3, pe, ch, a), f, 6.6 * S, r, b * S), 1.8 * S, bark);
    for (const sd of [-1, 1]) P.ball(P.sph, P.at(p4, ch, f, 6 * S, up, 3 * S, r, sd * 2.6 * S), 1.4 * S, col('#e8d040'));
    legs(P, u, f, up, r, S, { thigh: 4, shin: 3.6, foot: [4, 2.4, 5], hip: 4 }, brown, col('#5e4426'));
    arms(P, u, f, up, r, S, { rad: 2.8, wide: 7.5 }, brown, brown);
    // Leaves on its hands (bigger while it's pretending), and a sprout on top.
    const tree = u.pk_tree && u.hidden ? 1.4 : 1;
    for (const sd of [-1, 1]) {
      const hn = B[sd < 0 ? J.LHAND : J.RHAND], el = B[sd < 0 ? J.LELB : J.RELB];
      const d = p5.set(hn.x - el.x, hn.y - el.y, hn.z - el.z).normalize();
      P.ball(P.sph, P.at(p4, hn, d, 3 * S), 3.4 * S * tree, leaf);
      P.ball(P.sph, P.at(p4, hn, d, 1 * S, up, 2.4 * S, r, sd * 2 * S), 3 * S * tree, leafL);
      P.ball(P.sph, P.at(p4, hn, d, 1 * S, up, -2.4 * S, f, 2 * S), 3 * S * tree, leaf);
    }
    P.ball(P.sph, hd, 7.5 * S, brown);
    P.seg(P.cyl, P.at(p4, hd, up, 6 * S), P.at(p5, hd, up, 11 * S), 1 * S, brown);
    P.ball(P.sph, P.at(p4, hd, up, 12 * S), 3 * S, leaf);
    eyes(P, u, hd, f, up, r, S, { fw: 6.8, y: 0.5, sp: 3, rad: 1.6, glint: true });
    P.axes(P.box, P.at(p4, hd, f, 7.2 * S, up, -3 * S), r, up, f, 2.6 * S, 0.5 * S, 0.5 * S, C('#3a2a1a'));
    // A ribbon tied round the trunk, in its real team's colours even while disguised.
    const t = mid(p4, pe, ch, 0.55);
    P.axes(P.torus, t, r, up, f, 7.8 * S, 9 * S, 7.8 * S, col(team.main));
    bow(P, P.at(p5, t, f, 8 * S), f, up, r, 2.2 * S, col(team.main));
  };

  // ---------- Smeargle ----------
  BODIES.pk_smeargle = function (u, f, up, r, S, team, col) {
    const P = this, B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST], hd = B[J.HEAD];
    const cream = col('#efe6c8'), beret = col('#6a4a2a');
    P.seg(P.cyl, pe, ch, 6 * S, cream); P.ball(P.sph, ch, 6 * S, cream); P.ball(P.sph, pe, 6.2 * S, cream);
    for (const [a, b] of [[0.3, 2], [0.6, -2.5], [0.8, 1]]) ell(P, P.at(p4, mid(p3, pe, ch, a), f, -5.8 * S, r, b * S), r, up, f, 1.6 * S, 1.6 * S, 0.6 * S, col('#5a9a3a'));
    legs(P, u, f, up, r, S, { thigh: 2.8, shin: 2.4, foot: [2.8, 1.8, 4] }, cream);
    arms(P, u, f, up, r, S, { rad: 2.1, wide: 6.4 }, cream);
    // Tail, curling up behind, with a team-coloured paint tip.
    const sway = Math.sin(u.phase * 0.7) * 3;
    const tip = chain(P, pe, f, up, r, S, [[6, -2, 1.6], [11, 1, 1.5], [15, 7, 1.4], [16, 14, 1.3], [14, 20, 1.3], [10, 24, 1.3]], cream, sway);
    P.ball(P.sph, P.at(p4, tip, f, 1 * S, up, 1.5 * S), 3.6 * S, col(team.main));
    P.ball(P.sph, P.at(p4, tip, f, 2.4 * S, up, -1.8 * S), 1.6 * S, col(team.main));
    const H = hd;
    P.ball(P.sph, H, 6.5 * S, cream);
    ell(P, P.at(p4, H, f, 6 * S, up, -1.6 * S), r, up, f, 3.6 * S, 3 * S, 5 * S, cream);
    P.ball(P.sph, P.at(p4, H, f, 11 * S, up, -0.8 * S), 1.2 * S, C('#3a2a22'));
    P.axes(P.dome, P.at(p4, H, up, 3.5 * S, f, -1 * S), r, up, f, 7.6 * S, 3.4 * S, 7.6 * S, beret);
    P.spike(P.at(p4, H, up, 5 * S, f, -5 * S), p5.copy(f).negate().addScaledVector(up, -0.6).normalize(), 1.6 * S, 7 * S, beret);
    for (const sd of [-1, 1]) ell(P, P.at(p4, H, up, -1 * S, r, sd * 6 * S, f, -1 * S), r, up, f, 1.4 * S, 4 * S, 2.6 * S, cream);
    eyes(P, u, H, f, up, r, S, { fw: 5.8, y: 1.4, sp: 2.8, rad: 1.1 });
  };

  // ---------- Mimikyu ----------
  BODIES.pk_mimikyu = function (u, f, up, r, S, team, col) {
    const P = this, B = u.body.pts, pe = B[J.PELVIS], hd = B[J.HEAD];
    const cloth = col('#f2d88a'), shadow = C('#231c2c');
    // The rag, from the ground up to the costume's head, with its ragged dark hem.
    const base = P.at(p3, pe, up, -27 * S);
    ell(P, P.at(p4, base, up, 16 * S), r, up, f, 13 * S, 21 * S, 13 * S, cloth);
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU + 0.3, o = p5.copy(f).multiplyScalar(Math.cos(a)).addScaledVector(r, Math.sin(a));
      P.spike(P.at(p4, base, o, 10.6 * S, up, 3 * S), p6.copy(up).negate().addScaledVector(o, 0.5).normalize(), 2.4 * S, 4.4 * S, i % 3 ? cloth : shadow);
    }
    // A shadowy claw reaches out from under the rag to hit.
    if (u.alive && (u.act === 'attack' || u.casting > 0)) {
      const hn = B[J.RHAND];
      P.seg(P.cyl, P.at(p4, base, f, 8 * S, up, 4 * S), hn, 1.8 * S, shadow);
      for (const sd of [-1, 0, 1]) P.spike(hn, p5.set(hn.x - pe.x, 0, hn.z - pe.z).normalize().addScaledVector(r, sd * 0.4).normalize(), 0.8 * S, 5 * S, shadow);
    }
    // The wooden tail, zigzag like Pikachu's.
    const wood = col('#8a6438'), tb = P.at(p4, base, f, -9 * S, up, 10 * S);
    plank(P, tb, P.at(p5, tb, f, -6 * S, up, 7 * S), r, 2.4 * S, 1.4 * S, wood);
    plank(P, P.at(p6, tb, f, -6 * S, up, 7 * S), P.at(p7, tb, f, -3 * S, up, 12 * S), r, 3 * S, 1.4 * S, wood);
    plank(P, P.at(p6, tb, f, -3 * S, up, 12 * S), P.at(p7, tb, f, -11 * S, up, 21 * S), r, 4.4 * S, 1.4 * S, wood);
    // The costume's head: lolling to one side once the disguise is busted.
    const bust = u.pk_busted ? 1 : 0;
    const H = P.at(p4, hd, up, -13 * S - bust * 3 * S, r, bust * 4 * S);
    const tilt = p8.copy(up).addScaledVector(r, -bust * 0.8).normalize(), side = p9.crossVectors(tilt, f).normalize().negate();
    ell(P, H, side, tilt, f, 9 * S, 8.2 * S, 8.6 * S, cloth);
    for (const sd of [-1, 1]) {
      const droop = bust && sd > 0 ? 1 : 0;
      const dir = p5.copy(tilt).addScaledVector(side, sd * 0.5).addScaledVector(tilt, -droop * 1.6).addScaledVector(side, droop * 1.2).normalize();
      const b0 = P.at(p6, H, tilt, 5.5 * S, side, sd * 4.4 * S);
      P.spike(b0, dir, 2.8 * S, 13 * S, cloth);
      P.spike(P.at(p7, b0, dir, 9 * S), dir, 1.1 * S, 4 * S, C(INK));
      if (sd < 0) P.axes(P.torus, P.at(p7, b0, dir, 2.4 * S), side, dir, f, 2.6 * S, 3 * S, 2.6 * S, col(team.main));   // team tag on an ear
    }
    // The scrawled Pikachu face.
    for (const sd of [-1, 1]) {
      P.ball(P.sph, P.at(p5, H, f, 8 * S, tilt, 1.4 * S, side, sd * 3.6 * S), 1.4 * S, C(INK));
      ell(P, P.at(p5, H, f, 7 * S, tilt, -2.6 * S, side, sd * 5.8 * S), side, tilt, f, 2 * S, 2 * S, 0.9 * S, col('#e8443a'));
    }
    P.axes(P.box, P.at(p5, H, f, 8.5 * S, tilt, -2.6 * S), side, tilt, f, 3.8 * S, 0.5 * S, 0.5 * S, C(INK));
    // Two little eyes peering out from under the hem.
    if (u.alive) for (const sd of [-1, 1]) P.ball(P.gsph, P.at(p5, base, f, 11.2 * S, up, 4 * S, r, sd * 1.8 * S), 0.9 * S, C(asleepNow(u) ? '#3a2a4a' : '#e8e0ff'));
  };

  // ---------- Jigglypuff ----------
  BODIES.pk_jigglypuff = function (u, f, up, r, S, team, col) {
    const P = this, B = u.body.pts, pe = B[J.PELVIS], pink = col('#f7b6c8');
    const angry = u.alive && u.pk_angry > wtime() ? 1 : 0, puffUp = 1 + angry * 0.2;
    const c = P.at(p3, pe, up, 4 * S), R0 = 17 * S * puffUp;
    for (const sd of [-1, 1]) {
      const ft = B[sd < 0 ? J.LFOOT : J.RFOOT];
      P.seg(P.cyl, P.at(p4, c, r, sd * 6 * S, up, -R0 * 0.8), ft, 2.6 * S, pink);
      ell(P, P.at(p4, ft, f, 2 * S, up, 0.8 * S), r, up, f, 3.4 * S, 2.2 * S, 4.4 * S, pink);
    }
    P.ball(P.sph, c, R0, pink);
    for (const sd of [-1, 1]) {
      const el = B[sd < 0 ? J.LELB : J.RELB];
      P.seg(P.cyl, P.at(p4, c, r, sd * R0 * 0.85), el, 2.4 * S, pink);
      P.ball(P.sph, el, 2.8 * S, pink);
      // Ears.
      const dir = p5.copy(up).addScaledVector(r, sd * 0.9).normalize();
      const b0 = P.at(p6, c, up, R0 * 0.72, r, sd * R0 * 0.55);
      const n = p7.crossVectors(dir, r).normalize();
      P.axes(P.cone, b0, p8.crossVectors(dir, n).normalize(), dir, n, 4.4 * S, 8.5 * S, 1.6 * S, pink);
      P.axes(P.cone, P.at(p9, b0, f, 1.5 * S, dir, 1.2 * S), p8, dir, n, 2.6 * S, 5.5 * S, 0.7 * S, C('#3a2a3a'));
    }
    // The curl on its forehead, and a bow on it in team colours.
    const curl = P.at(p4, c, up, R0 * 0.9, f, R0 * 0.32);
    P.axes(P.torus, curl, r, f, up, 3.2 * S, 5 * S, 3.2 * S, pink);
    bow(P, P.at(p5, curl, up, 3 * S, f, -2 * S), f, up, r, 3 * S, col(team.main));
    // Big eyes (screwed up and furious when angry), and the marker-microphone.
    if (angry) {
      for (const sd of [-1, 1]) {
        const bx = p5.copy(r).addScaledVector(up, sd * 0.6).normalize(), by = p6.crossVectors(f, bx).normalize();
        P.axes(P.box, P.at(p7, c, f, R0 * 0.92, up, R0 * 0.2, r, sd * R0 * 0.32), bx, by, f, 6 * S, 1.2 * S, 1 * S, C(INK));
        ell(P, P.at(p7, c, f, R0 * 0.82, up, -R0 * 0.2, r, sd * R0 * 0.5), r, up, f, 3 * S, 1.8 * S, 1.2 * S, col('#ff6a7a'));
      }
    } else eyes(P, u, c, f, up, r, S, { fw: R0 / S * 0.86, y: 3, sp: 6, rad: 4.2, white: '#ffffff', iris: '#3ab0b0', irisR: 0.78, pupil: 0.4, glint: true });
    P.axes(P.box, P.at(p5, c, f, R0 * 0.96, up, -R0 * 0.3), r, up, f, (angry ? 5 : 3) * S, (angry ? 2.2 : 0.7) * S, 0.7 * S, C('#a83a5a'));
    const el = B[J.RELB], mic = P.at(p6, el, f, 4 * S, up, 1 * S);
    P.seg(P.cyl, el, mic, 1 * S, C('#3a3a44'));
    P.ball(P.sph, P.at(p7, mic, f, 1.2 * S, up, 1.2 * S), 2.2 * S, C('#2b2b30'));
  };

  // ---------- Wobbuffet ----------
  BODIES.pk_wobbuffet = function (u, f, up, r, S, team, col) {
    const P = this, B = u.body.pts, pe = B[J.PELVIS], blue = col('#4a8fe0');
    const c = P.at(p3, pe, up, 3 * S);
    ell(P, c, r, up, f, 11.5 * S, 26 * S, 9.5 * S, blue);
    arms(P, u, f, up, r, S, { rad: 2.6, wide: 10, drop: -4, fw: 1, paw: 3 }, blue);
    const face = P.at(p4, c, up, 15 * S);
    eyes(P, u, face, f, up, r, S, { fw: 8.6, y: 1.5, sp: 3.4, rad: 1.4, closed: true });
    ell(P, P.at(p5, face, f, 8.8 * S, up, -3.6 * S), r, up, f, 2.2 * S, 1.6 * S, 0.8 * S, col('#d8668a'));
    // The black tail with eyes, which is the real brains of the outfit, with a team ribbon round it.
    const s0 = P.at(p5, c, f, -7 * S, up, -18 * S), s1 = P.at(p6, s0, f, -7 * S, up, -2 * S);
    P.seg(P.cyl, s0, s1, 2.4 * S, C('#1f1b22'));
    P.axes(P.torus, P.at(p7, s0, f, -3.5 * S, up, -1 * S), up, f, r, 2.8 * S, 2.6 * S, 2.8 * S, col(team.main));
    const t = P.at(p7, s1, f, -4 * S, up, 1 * S);
    P.ball(P.sph, t, 5.5 * S, C('#1f1b22'));
    for (const sd of [-1, 1]) {
      P.ball(P.sph, P.at(p8, t, f, -4.6 * S, up, 1.2 * S, r, sd * 2 * S), 1.5 * S, C('#ffffff'));
      if (u.alive) P.ball(P.sph, P.at(p8, t, f, -5.8 * S, up, 1.2 * S, r, sd * 2 * S), 0.7 * S, C(INK));
    }
    for (const sd of [-1, 1]) ell(P, P.at(p8, B[sd < 0 ? J.LFOOT : J.RFOOT], up, 2 * S, f, 1 * S), r, up, f, 3.8 * S, 2.4 * S, 5 * S, col('#3a6fb8'));
  };

  // ---------- Mr. Mime ----------
  BODIES.pk_mrmime = function (u, f, up, r, S, team, col) {
    const P = this, B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST], hd = B[J.HEAD];
    const white = col('#f6eef0'), pad = col('#ef7fa0'), blue = col('#6ea8e8');
    P.seg(P.cyl, pe, ch, 6.5 * S, white); P.ball(P.sph, ch, 6.5 * S, white); P.ball(P.sph, pe, 7 * S, white);
    ell(P, P.at(p4, mid(p3, pe, ch, 0.45), f, 6 * S), r, up, f, 5.4 * S, 6 * S, 1.6 * S, pad);
    for (const sd of [-1, 1]) {
      const kn = B[sd < 0 ? J.LKNEE : J.RKNEE], ft = B[sd < 0 ? J.LFOOT : J.RFOOT];
      const hip = P.at(p4, pe, r, sd * 4 * S, up, -2 * S);
      P.seg(P.cyl, hip, kn, 2.4 * S, white); P.seg(P.cyl, kn, ft, 2.2 * S, white);
      P.ball(P.sph, kn, 3.4 * S, pad);
      ell(P, P.at(p5, ft, f, 2.6 * S), r, up, f, 3 * S, 2.2 * S, 5 * S, blue);
      P.spike(P.at(p5, ft, f, 6 * S, up, 0.5 * S), p6.copy(f).addScaledVector(up, 1.2).normalize(), 1.4 * S, 4 * S, blue);
      const el = B[sd < 0 ? J.LELB : J.RELB], hn = B[sd < 0 ? J.LHAND : J.RHAND];
      const sh = P.at(p4, ch, r, sd * 7 * S, up, -2 * S);
      P.ball(P.sph, sh, 3.6 * S, pad);
      P.seg(P.cyl, sh, el, 2 * S, white); P.ball(P.sph, el, 2.8 * S, pad);
      P.seg(P.cyl, el, hn, 1.9 * S, white);
      // Big gloved hands with pink fingertips.
      P.ball(P.sph, hn, 3.6 * S, white);
      const d = p5.set(hn.x - el.x, hn.y - el.y, hn.z - el.z).normalize();
      for (let k = -1; k <= 1; k++) P.ball(P.sph, P.at(p6, hn, d, 3.6 * S, r, k * 1.6 * S), 1.3 * S, pad);
    }
    P.ball(P.sph, hd, 8 * S, col('#f8d8e0'));
    for (const sd of [-1, 1]) P.spike(P.at(p4, hd, up, 4 * S, r, sd * 5 * S), p5.copy(up).addScaledVector(r, sd * 0.9).normalize(), 3 * S, 8 * S, blue);
    eyes(P, u, hd, f, up, r, S, { fw: 7, y: 1, sp: 3, rad: 1.6, white: '#ffffff', pupil: 0.5 });
    for (const sd of [-1, 1]) P.ball(P.sph, P.at(p4, hd, f, 6.4 * S, up, -2.6 * S, r, sd * 4.6 * S), 1.4 * S, pad);
    P.axes(P.box, P.at(p4, hd, f, 7.6 * S, up, -3.6 * S), r, up, f, 3 * S, 0.6 * S, 0.5 * S, C('#b8404a'));
    // A mime's ruff, in team colours.
    const n = P.at(p4, ch, up, 6 * S);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * TAU, o = p5.copy(f).multiplyScalar(Math.cos(a)).addScaledVector(r, Math.sin(a));
      ell(P, P.at(p6, n, o, 5.5 * S), o, up, p7.crossVectors(o, up), 2 * S, 1.6 * S, 2.6 * S, col(i % 2 ? team.main : team.light));
    }
  };

  // ---------- Pikachu ----------
  BODIES.pk_pikachu = function (u, f, up, r, S, team, col) {
    const P = this, B = u.body.pts, pe = B[J.PELVIS], hd = B[J.HEAD];
    const yel = col('#f7d33b'), brown = col('#7a4a22');
    legs(P, u, f, up, r, S, { short: true, shin: 3.4, foot: [3.6, 2.4, 5], toe: 2.4 }, yel);
    arms(P, u, f, up, r, S, { rad: 2.6, wide: 8, drop: 6, stub: true, paw: 3 }, yel);
    const c = P.at(p3, pe, up, 4 * S);
    ell(P, c, r, up, f, 11 * S, 15 * S, 10 * S, yel);
    for (const k of [0, 1]) P.axes(P.box, P.at(p4, c, f, -9.4 * S, up, (5 - k * 5.5) * S), r, up, f, 9 * S, 1.8 * S, 1.8 * S, brown);
    // The lightning-bolt tail.
    const zig = [[10, 2, 2.6], [16, 10, 3.4], [12, 13, 3.4], [21, 23, 5.4], [16, 26, 5.4], [27, 40, 8]];
    const sw = Math.sin(u.phase * 0.6) * 0.15;
    let prev = P.at(p4, pe, f, -8 * S, up, 2 * S);
    zig.forEach(([b, h, w], i) => {
      const p = P.at(p5, pe, f, -b * S, up, h * S, r, b * sw * S);
      plank(P, prev, p, r, w * S, 1.4 * S, i === 0 ? brown : yel);
      prev = p6.copy(p);
    });
    const H = P.at(p4, hd, up, -4 * S);
    ell(P, H, r, up, f, 11.5 * S, 10 * S, 10 * S, yel);
    for (const sd of [-1, 1]) {
      const base = P.at(p5, H, up, 7 * S, r, sd * 5 * S, f, -1 * S);
      const dir = p6.copy(up).addScaledVector(r, sd * 0.55).addScaledVector(f, -0.15).normalize();
      P.spike(base, dir, 3.2 * S, 17 * S, yel);
      P.spike(P.at(p7, base, dir, 11.5 * S), dir, 1.15 * S, 5.5 * S, C(INK));
      ell(P, P.at(p5, H, f, 7.4 * S, up, -2.6 * S, r, sd * 6.6 * S), r, up, f, 2.6 * S, 2.6 * S, 1.6 * S, col('#e8443a'));
    }
    eyes(P, u, H, f, up, r, S, { fw: 8.8, y: 1.8, sp: 4, rad: 2.1, glint: true });
    P.ball(P.sph, P.at(p5, H, f, 9.9 * S, up, -0.6 * S), 0.6 * S, C(INK));
    P.axes(P.box, P.at(p5, H, f, 9.6 * S, up, -3 * S), r, up, f, 2.4 * S, 0.5 * S, 0.5 * S, C('#8a3a2a'));
    // A trainer's cap, in team colours.
    P.axes(P.dome, P.at(p5, H, up, 5.5 * S, f, -0.5 * S), r, up, f, 8.2 * S, 5 * S, 8.4 * S, col(team.main));
    P.axes(P.box, P.at(p5, H, up, 6 * S, f, 8.4 * S), r, up, f, 8.8 * S, 0.9 * S, 5.4 * S, col(team.main));
    P.axes(P.box, P.at(p5, H, up, 8.2 * S, f, 5.6 * S), r, up, f, 4.4 * S, 2.8 * S, 0.6 * S, C('#ffffff'));
  };

  // ---------- Team Rocket's Meowth balloon ----------
  BODIES.pk_rocket = function (u, f, up, r, S, team, col) {
    const P = this, B = u.body.pts, pe = B[J.PELVIS];
    flat(u);
    const wicker = col('#a8783e'), skin = col('#f3c9a1'), cream = col('#f2e2b8');
    const bk = P.at(p3, pe, up, -8 * S);
    P.axes(P.box, bk, r, up, f, 22 * S, 12 * S, 18 * S, wicker);
    for (const h of [-3, 2]) P.axes(P.box, P.at(p4, bk, up, h * S), r, up, f, 22.4 * S, 1 * S, 18.4 * S, col('#7a5228'));
    P.axes(P.box, P.at(p4, bk, up, 6.5 * S), r, up, f, 23 * S, 2 * S, 19 * S, col(team.main));   // team-coloured rim
    // Jessie, James and Meowth.
    const row = P.at(p4, bk, up, 10 * S);
    const jess = P.at(p5, row, r, -6.5 * S, f, -1 * S), jam = P.at(p6, row, r, 6.5 * S, f, -1 * S), meo = P.at(p7, row, f, 4 * S, up, -1.5 * S);
    P.ball(P.sph, jess, 3.6 * S, skin);
    ell(P, P.at(p8, jess, up, 2 * S, f, -2 * S), r, up, f, 4.2 * S, 3.4 * S, 5 * S, col('#d8407a'));
    P.spike(P.at(p8, jess, f, -4 * S, up, 1 * S), p9.copy(f).negate().addScaledVector(up, -0.9).normalize(), 3.2 * S, 16 * S, col('#d8407a'));
    P.ball(P.sph, jam, 3.6 * S, skin);
    ell(P, P.at(p8, jam, up, 2.4 * S, f, -0.5 * S), r, up, f, 4.2 * S, 2.6 * S, 4.8 * S, col('#7a86d8'));
    P.spike(P.at(p8, jam, up, 1 * S, f, 2 * S, r, 1 * S), p9.copy(f).addScaledVector(up, -0.6).normalize(), 1.4 * S, 5 * S, col('#7a86d8'));
    P.ball(P.sph, meo, 3.6 * S, cream);
    for (const sd of [-1, 1]) P.spike(P.at(p8, meo, up, 2.6 * S, r, sd * 2.2 * S), p9.copy(up).addScaledVector(r, sd * 0.5).normalize(), 1.4 * S, 3.4 * S, cream);
    P.ball(P.gsph, P.at(p8, meo, f, 3 * S, up, 1.8 * S), 0.9 * S, C('#f4c542'));
    for (const q of [jess, jam, meo]) for (const sd of [-1, 1]) P.ball(P.sph, P.at(p8, q, f, 3.3 * S, up, 0.4 * S, r, sd * 1.2 * S), 0.45 * S, C(INK));
    // Jessie's arm, doing the throwing (it reaches toward the skeleton's hand, but stays arm's length).
    const sh = P.at(p8, jess, up, -2 * S, r, 2.4 * S), hn = B[J.RHAND];
    const dv = p9.set(hn.x - sh.x, hn.y - sh.y, hn.z - sh.z), L = dv.length() || 1;
    const hand = P.at(p10, sh, dv, Math.min(L, 9 * S) / L);
    P.seg(P.cyl, sh, hand, 1 * S, C('#f4f4f4'));
    P.ball(P.sph, hand, 1.4 * S, C('#2b2b30'));
    // The balloon: Meowth's face, swaying overhead, on four ropes.
    const sway = u.alive ? Math.sin(wtime() * 1.3 + u.id) * 3 * S : 0;
    const BC = P.at(p8, pe, _Y, 55 * S, rt, sway);
    for (const a of [-1, 1]) for (const b of [-1, 1]) P.seg(P.cyl, P.at(p9, bk, up, 6 * S, r, a * 10 * S, f, b * 8 * S), P.at(p10, BC, _Y, -20 * S, rt, a * 9 * S, fl, b * 9 * S), 0.3 * S, C('#5a4a3a'));
    ell(P, BC, rt, _Y, fl, 24 * S, 22 * S, 24 * S, cream);
    for (const sd of [-1, 1]) {
      const eb = P.at(p9, BC, _Y, 15 * S, rt, sd * 13 * S), dir = p10.copy(_Y).addScaledVector(rt, sd * 0.45).normalize();
      P.spike(eb, dir, 7 * S, 15 * S, cream);
      P.axes(P.cone, P.at(p11, eb, fl, 3 * S, dir, 2 * S), p12.crossVectors(dir, fl).normalize(), dir, fl, 3.6 * S, 9 * S, 1 * S, C('#3a2a22'));
      ell(P, P.at(p11, BC, fl, 21.6 * S, _Y, 2 * S, rt, sd * 8 * S), rt, _Y, fl, 3 * S, 4.6 * S, 1.2 * S, C(INK));
      P.ball(P.gsph, P.at(p11, BC, fl, 22.6 * S, _Y, 3.6 * S, rt, sd * 7.4 * S), 0.9 * S, C('#ffffff'));
      for (const k of [-1, 0, 1]) P.seg(P.cyl, P.at(p11, BC, fl, 21 * S, _Y, (-5 + k * 2) * S, rt, sd * 6 * S), P.at(p12, BC, fl, 18 * S, _Y, (-5 + k * 4) * S, rt, sd * 22 * S), 0.35 * S, C(INK));
    }
    ell(P, P.at(p9, BC, fl, 22.6 * S, _Y, 11 * S), rt, _Y, fl, 5 * S, 5 * S, 1.2 * S, col('#f4c542'));
    P.axes(P.box, P.at(p9, BC, fl, 23.4 * S, _Y, 11 * S), rt, _Y, fl, 2.6 * S, 2.6 * S, 0.6 * S, col(team.dark));
    P.axes(P.box, P.at(p9, BC, fl, 22 * S, _Y, -8 * S), rt, _Y, fl, 8 * S, 0.8 * S, 0.8 * S, C(INK));
  };

  // ---------- Gengar ----------
  BODIES.pk_gengar = function (u, f, up, r, S, team, col) {
    const P = this, B = u.body.pts, pe = B[J.PELVIS];
    const purple = col('#6e4aa6'), dark = col('#573a88');
    const c = P.at(p3, pe, up, 9 * S);
    ell(P, c, r, up, f, 15 * S, 17 * S, 13 * S, purple);
    for (const sd of [-1, 1]) P.spike(P.at(p4, c, up, 12 * S, r, sd * 8 * S), p5.copy(up).addScaledVector(r, sd * 0.55).normalize(), 4.4 * S, 10 * S, purple);
    for (const [h, s] of [[10, 0], [4, -6], [4, 6], [-2, 0], [-8, -5], [-8, 5]]) P.spike(P.at(p4, c, f, -10.5 * S, up, h * S, r, s * S), p5.copy(f).negate().addScaledVector(up, 0.4).addScaledVector(r, s * 0.04).normalize(), 3 * S, 8 * S, dark);
    legs(P, u, f, up, r, S, { short: true, shin: 4.2, foot: [4.4, 2.2, 6], toe: 2.4 }, purple);
    for (const sd of [-1, 1]) {
      const el = B[sd < 0 ? J.LELB : J.RELB], hn = B[sd < 0 ? J.LHAND : J.RHAND];
      P.seg(P.cyl, P.at(p4, c, r, sd * 13 * S, up, 3 * S), el, 3.2 * S, purple);
      P.ball(P.sph, el, 3.2 * S, purple);
      P.seg(P.cyl, el, hn, 2.8 * S, purple);
      P.ball(P.sph, hn, 3.2 * S, purple);
      const d = p5.set(hn.x - el.x, hn.y - el.y, hn.z - el.z).normalize();
      for (let k = -1; k <= 1; k++) P.spike(hn, p6.copy(d).addScaledVector(r, k * 0.5).normalize(), 1.1 * S, 4.4 * S, purple);
    }
    const face = P.at(p4, c, up, 3 * S);
    if (!u.alive || asleepNow(u)) eyes(P, u, face, f, up, r, S, { fw: 12.2, y: 2, sp: 5, rad: 2.2 });
    else for (const sd of [-1, 1]) {
      const X = p5.copy(r).addScaledVector(up, -sd * 0.45).normalize(), Y = p6.crossVectors(f, X).normalize();
      const e = P.at(p7, face, f, 12 * S, up, 2 * S, r, sd * 5 * S);
      P.axes(P.sph, e, X, Y, f, 3.4 * S, 2.1 * S, 1.1 * S, C('#e8303a'));
      P.ball(P.sph, P.at(p8, e, f, 0.9 * S, r, -sd * 0.9 * S), 0.8 * S, C(INK));
    }
    // That grin.
    ell(P, P.at(p5, face, f, 12.4 * S, up, -4 * S), r, up, f, 8.4 * S, 2.5 * S, 1.1 * S, C('#ffffff'));
    for (let k = -2; k <= 2; k++) P.axes(P.box, P.at(p5, face, f, 13.4 * S, up, -4 * S, r, k * 2.7 * S), r, up, f, 0.3 * S, 4 * S, 0.3 * S, C('#c8c0d8'));
    // A bowtie in team colours.
    const bt = P.at(p5, c, f, 10.8 * S, up, -10 * S);
    for (const sd of [-1, 1]) P.axes(P.cone, P.at(p6, bt, r, sd * 3.8 * S), up, p7.copy(r).multiplyScalar(-sd), f, 2.6 * S, 3.8 * S, 0.9 * S, col(team.main));
    P.ball(P.sph, bt, 1.3 * S, col(team.dark));
  };

  // ---------- Onix ----------
  const ONIX = Array.from({ length: 16 }, V);
  BODIES.pk_onix = function (u, f, up, r, S, team, col) {
    const P = this, B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST], hd = B[J.HEAD];
    flat(u);
    const g = groundH(pe.x, pe.z), t = wtime() * 2 + u.id, n = 8, step = 7.5 * S;
    const segs = ONIX;
    segs[0].copy(ch); mid(segs[1], ch, pe); segs[2].copy(pe);
    for (let i = 1; i <= n; i++) {
      const drop = Math.min(1, i / 2.5), wig = Math.sin(t - i * 0.8) * 3 * S * Math.min(1, i / 2);
      segs[2 + i].set(pe.x - fl.x * step * i + rt.x * wig, lerp(pe.y, g + 6 * S, drop), pe.z - fl.z * step * i + rt.z * wig);
    }
    const grey = col('#8f8c86'), light = col('#a8a49c'), dark = col('#77746e');
    for (let i = 0; i < 3 + n; i++) {
      const rad = (i < 4 ? 7 : 7 - (i - 3) * 0.45) * S;
      ell(P, segs[i], rt, _Y, fl, rad * 1.05, rad * 0.95, rad, i % 2 ? light : grey);
      if (i % 3 === 1) P.ball(P.sph, P.at(p4, segs[i], _Y, rad * 0.7, fl, -rad * 0.2), rad * 0.35, dark);
      if (i === 1) P.axes(P.torus, segs[i], rt, _Y, fl, rad * 1.06, rad * 1.6, rad * 1.06, col(team.main));   // a team band
    }
    P.spike(segs[2 + n], p4.copy(fl).negate().addScaledVector(_Y, 0.4).normalize(), 2.4 * S, 6 * S, dark);
    // The head, its horn, its eyes and its jaw.
    ell(P, hd, r, up, f, 7.2 * S, 6 * S, 8.4 * S, grey);
    P.spike(P.at(p4, hd, up, 4.5 * S, f, -1 * S), p5.copy(up).addScaledVector(f, -0.6).normalize(), 2.2 * S, 9 * S, dark);
    ell(P, P.at(p4, hd, f, 5 * S, up, -3 * S), r, up, f, 5.6 * S, 2.6 * S, 5.4 * S, light);
    P.axes(P.box, P.at(p4, hd, f, 8.6 * S, up, -2 * S), r, up, f, 6 * S, 0.6 * S, 0.6 * S, C('#3a3834'));
    eyes(P, u, hd, f, up, r, S, { fw: 7, y: 1.6, sp: 4, rad: 1.6, white: '#1f1d1b', pupil: 0.35, glint: true, slant: 0.2 });
  };

  // ---------- Snorlax ----------
  BODIES.pk_snorlax = function (u, f, up, r, S, team, col) {
    const P = this, B = u.body.pts, pe = B[J.PELVIS], hd = B[J.HEAD];
    const teal = col('#3f7a8a'), cream = col('#efe2c2');
    for (const sd of [-1, 1]) {
      const ft = B[sd < 0 ? J.LFOOT : J.RFOOT];
      ell(P, P.at(p4, ft, f, 3 * S, up, 3 * S), r, up, f, 5.5 * S, 4.4 * S, 6.5 * S, cream);
      ell(P, P.at(p4, ft, f, 9.2 * S, up, 3 * S), r, up, f, 2.8 * S, 2.8 * S, 0.6 * S, col('#8a6a4a'));
      for (let k = -1; k <= 1; k++) P.spike(P.at(p4, ft, f, 8.6 * S, up, 6.6 * S, r, k * 2.2 * S), p5.copy(f).addScaledVector(up, 0.5).normalize(), 0.8 * S, 2.2 * S, C('#ffffff'));
    }
    const c = P.at(p3, pe, up, 0);
    ell(P, c, r, up, f, 18 * S, 22 * S, 15 * S, teal);
    ell(P, P.at(p4, c, f, 6 * S, up, -1 * S), r, up, f, 14.5 * S, 17 * S, 10.5 * S, cream);
    // Big arms out at its sides; the paws follow the skeleton's elbows.
    for (const sd of [-1, 1]) {
      const el = B[sd < 0 ? J.LELB : J.RELB];
      const sh = P.at(p4, c, r, sd * 14 * S, up, 12 * S), paw = P.at(p5, el, r, sd * 9 * S, f, 3 * S);
      P.seg(P.cyl, sh, paw, 5 * S, teal);
      P.ball(P.sph, paw, 5.4 * S, teal);
      for (let k = -1; k <= 1; k++) P.spike(P.at(p6, paw, f, 3.6 * S, r, k * 1.8 * S), p7.copy(f).addScaledVector(up, -0.4).normalize(), 0.9 * S, 2.8 * S, C('#ffffff'));
    }
    const H = P.at(p4, hd, up, -8 * S, f, 1 * S);
    ell(P, H, r, up, f, 11.5 * S, 9 * S, 9.5 * S, teal);
    ell(P, P.at(p5, H, f, 4.6 * S, up, -2 * S), r, up, f, 9 * S, 6 * S, 6 * S, cream);
    for (const sd of [-1, 1]) P.spike(P.at(p5, H, up, 7 * S, r, sd * 6.5 * S), p6.copy(up).addScaledVector(r, sd * 0.4).normalize(), 2.4 * S, 4.4 * S, teal);
    // Eyes: always slits. Asleep, or about to be.
    eyes(P, u, H, f, up, r, S, { fw: 9.4, y: 0.6, sp: 3.8, rad: 1.5, closed: true });
    P.axes(P.box, P.at(p5, H, f, 10 * S, up, -3.6 * S), r, up, f, 6.4 * S, 0.5 * S, 0.5 * S, C(INK));
    for (const sd of [-1, 1]) P.spike(P.at(p5, H, f, 9.8 * S, up, -3.6 * S, r, sd * 2.8 * S), up, 0.6 * S, 1.6 * S, C('#ffffff'));
    // A napkin tucked under its chin, in team colours.
    P.axes(P.torus, P.at(p5, H, up, -6.5 * S), r, up, f, 11 * S, 5 * S, 9.4 * S, col(team.main));
    P.axes(P.cone, P.at(p5, H, f, 8.4 * S, up, -7.6 * S), r, p6.copy(up).negate().addScaledVector(f, 0.3).normalize(), f, 7.5 * S, 9.5 * S, 0.8 * S, col(team.main));
  };

  // ---------- Gyarados ----------
  const GYA = Array.from({ length: 16 }, V);
  BODIES.pk_gyarados = function (u, f, up, r, S, team, col) {
    const P = this, B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST], hd = B[J.HEAD];
    flat(u);
    const g = groundH(pe.x, pe.z), t = wtime() * 2.4 + u.id, n = 12, step = 6.5 * S;
    const blue = col('#3d78c8'), belly = col('#f0e2a8'), fin = col('#f4f4f0');
    const segs = GYA;
    segs[0].copy(ch); segs[1].copy(pe);
    for (let i = 1; i <= n; i++) {
      const drop = Math.min(1, i / 4), wig = Math.sin(t - i * 0.7) * 5 * S * Math.min(1, i / 3);
      segs[1 + i].set(pe.x - fl.x * step * i + rt.x * wig, lerp(pe.y, g + 5 * S, drop) + Math.max(0, Math.sin(t * 0.7 - i * 0.6)) * 3 * S, pe.z - fl.z * step * i + rt.z * wig);
    }
    P.seg(P.cyl, hd, ch, 6.5 * S, blue);
    for (let i = 0; i < 2 + n; i++) {
      const rad = (7 - i * 0.33) * S, p = segs[i];
      if (i) P.seg(P.cyl, segs[i - 1], p, rad, blue);
      P.ball(P.sph, p, rad, blue);
      P.ball(P.sph, P.at(p4, p, fl, rad * 0.3, _Y, -rad * 0.3), rad * 0.82, belly);
      if (i % 2 === 0 && i < n) P.spike(P.at(p4, p, _Y, rad * 0.8), p5.copy(_Y).addScaledVector(fl, -0.5).normalize(), 1.4 * S, 4.4 * S, fin);
    }
    const tail = segs[1 + n];
    for (const sd of [-1, 1]) P.axes(P.sph, P.at(p4, tail, fl, -5 * S, _Y, sd * 3 * S), rt, p5.copy(_Y).multiplyScalar(sd).addScaledVector(fl, -0.8).normalize(), p6.crossVectors(rt, p5).normalize(), 0.8 * S, 7 * S, 3.4 * S, fin);
    // Team band round its neck.
    P.axes(P.torus, mid(p4, hd, ch, 0.6), r, up, f, 7.2 * S, 5 * S, 7.2 * S, col(team.main));
    // The head: crest, barbels, and a mouth that opens to bite and blast.
    const open = u.alive && (u.act === 'attack' || u.casting > 0 || u.pk_recharge > 0) ? 1 : 0.3;
    ell(P, hd, r, up, f, 6.6 * S, 5.4 * S, 8.4 * S, blue);
    ell(P, P.at(p4, hd, f, 6.5 * S, up, -0.2 * S), r, up, f, 5 * S, 2.6 * S, 6 * S, blue);
    ell(P, P.at(p4, hd, f, 5 * S, up, -(3.4 + open * 2.4) * S), r, up, f, 4.6 * S, 1.6 * S, 5.4 * S, belly);
    ell(P, P.at(p4, hd, f, 6 * S, up, -(2.2 + open) * S), r, up, f, 4 * S, (0.6 + open * 1.4) * S, 5 * S, C('#b8303e'));
    for (const sd of [-1, 1]) {
      P.spike(P.at(p4, hd, f, 10.5 * S, up, -2 * S, r, sd * 2.6 * S), p5.copy(up).negate(), 0.8 * S, 2.6 * S, C('#ffffff'));
      P.spike(P.at(p4, hd, f, 9 * S, up, -(4 + open * 2.4) * S, r, sd * 2.4 * S), up, 0.7 * S, 2.2 * S, C('#ffffff'));
      const w0 = P.at(p4, hd, f, 7 * S, up, -1 * S, r, sd * 4.6 * S);
      const w1 = P.at(p5, w0, r, sd * 6 * S, f, -4 * S, up, -3 * S + Math.sin(t * 2 + sd) * 1.5 * S);
      P.seg(P.cyl, w0, w1, 0.7 * S, col('#f2d070'));
      P.seg(P.cyl, w1, P.at(p6, w1, r, sd * 3 * S, f, -6 * S, up, -5 * S), 0.5 * S, col('#f2d070'));
    }
    for (let k = 0; k < 3; k++) P.spike(P.at(p4, hd, up, 4 * S, f, (-1 - k * 2.6) * S), p5.copy(up).multiplyScalar(1.2 - k * 0.2).addScaledVector(f, -0.8).normalize(), 1.8 * S, (9 - k * 2) * S, fin);
    eyes(P, u, hd, f, up, r, S, { fw: 5.6, y: 2.6, sp: 4.4, rad: 1.7, white: '#ffe0a0', iris: '#d82a2a', irisR: 0.6, pupil: 0.3, slant: 0.3 });
    for (const sd of [-1, 1]) {
      const bx = p5.copy(r).addScaledVector(up, -sd * 0.6).normalize(), by = p6.crossVectors(f, bx).normalize();
      P.axes(P.box, P.at(p7, hd, f, 6.4 * S, up, 4.4 * S, r, sd * 4 * S), bx, by, f, 4 * S, 1 * S, 0.8 * S, C('#24406e'));
    }
  };

  // ---------- Charizard ----------
  BODIES.pk_charizard = function (u, f, up, r, S, team, col) {
    const P = this, B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST], hd = B[J.HEAD];
    const orange = col('#e8792e'), cream = col('#f2dca0'), teal = col('#2f8f9a');
    const c = mid(p3, pe, ch, 0.5);
    ell(P, c, r, up, f, 9.5 * S, 14 * S, 9 * S, orange);
    ell(P, P.at(p4, c, f, 3.8 * S, up, -1 * S), r, up, f, 7 * S, 11 * S, 6.4 * S, cream);
    legs(P, u, f, up, r, S, { thigh: 4.6, shin: 3.4, foot: [3.6, 2.2, 5], hip: 5, drop: 2 }, orange);
    for (const sd of [-1, 1]) {
      const ft = B[sd < 0 ? J.LFOOT : J.RFOOT];
      for (let k = -1; k <= 1; k++) P.spike(P.at(p4, ft, f, 6.5 * S, r, k * 1.6 * S), f, 0.7 * S, 2.2 * S, C('#ffffff'));
    }
    arms(P, u, f, up, r, S, { rad: 2.4, wide: 7.4, drop: 2, paw: 2.4 }, orange);
    // Wings.
    const flap = u.leaping || u.pk_toss ? Math.sin(wtime() * 14) * 0.55 : u.alive ? Math.sin(wtime() * 2 + u.id) * 0.12 : -0.5;
    for (const sd of [-1, 1]) {
      const root = P.at(p4, ch, f, -5 * S, up, 1 * S, r, sd * 4 * S);
      const o = p5.copy(r).multiplyScalar(sd).addScaledVector(up, 0.65 + flap).addScaledVector(f, -0.45).normalize();
      const Yv = p6.copy(up).addScaledVector(o, -up.dot(o)).normalize(), Zv = p7.crossVectors(o, Yv).normalize();
      if (Zv.dot(f) < 0) Zv.negate();
      const m = P.at(p8, root, o, 14 * S, Yv, -5 * S);
      P.axes(P.sph, P.at(p9, m, Zv, -0.5 * S), o, Yv, Zv, 14 * S, 9 * S, 0.6 * S, orange);
      P.axes(P.sph, P.at(p9, m, Zv, 0.4 * S), o, Yv, Zv, 13 * S, 8 * S, 0.5 * S, teal);
      const tip = P.at(p9, root, o, 27 * S);
      P.seg(P.cyl, root, tip, 1.6 * S, orange);
      P.spike(tip, o, 0.9 * S, 3 * S, C('#ffffff'));
    }
    // Tail, with the flame on the end (out, when it faints).
    const tip = chain(P, pe, f, up, r, S, [[6, -3, 4.4], [12, -7, 3.8], [18, -9, 3.2], [24, -8, 2.6], [28, -4, 2.2]], orange, Math.sin(u.phase * 0.5) * 4);
    if (u.alive) {
      const fk = 1 + Math.random() * 0.3;
      P.ball(P.gsph, P.at(p4, tip, up, 3 * S), 3.4 * S * fk, C('#ffd166'));
      P.ball(P.gsph, P.at(p4, tip, up, 6 * S), 2.2 * S * fk, C('#f2622e'));
      P.ball(P.puff, P.at(p4, tip, up, 4 * S), 5 * S * fk, C('#ffb347'));
    }
    // Neck and head.
    P.seg(P.cyl, ch, hd, 4 * S, orange);
    ell(P, hd, r, up, f, 5.6 * S, 5.2 * S, 7.6 * S, orange);
    ell(P, P.at(p4, hd, f, 6 * S, up, -1.4 * S), r, up, f, 3.8 * S, 3 * S, 4.6 * S, orange);
    for (const sd of [-1, 1]) {
      P.spike(P.at(p4, hd, up, 3.5 * S, f, -3 * S, r, sd * 2.4 * S), p5.copy(f).negate().addScaledVector(up, 0.5).addScaledVector(r, sd * 0.2).normalize(), 1.4 * S, 7 * S, orange);
      P.ball(P.sph, P.at(p4, hd, f, 10.2 * S, up, -0.6 * S, r, sd * 1 * S), 0.4 * S, C(INK));
    }
    P.axes(P.box, P.at(p4, hd, f, 8 * S, up, -3.2 * S), r, up, f, 4 * S, 0.5 * S, 2 * S, C('#8a2a1a'));
    eyes(P, u, hd, f, up, r, S, { fw: 4.8, y: 2, sp: 3.4, rad: 1.4, white: '#ffffff', iris: '#2a6ab0', irisR: 0.7, pupil: 0.35, slant: 0.25 });
    scarf(P, P.at(p4, ch, up, 4 * S), f, up, r, 5 * S, col(team.main));
  };

  // ---------- Mewtwo ----------
  BODIES.pk_mewtwo = function (u, f, up, r, S, team, col) {
    const P = this, B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST], hd = B[J.HEAD];
    const lav = col('#d6cce0'), purple = col('#9a6ac2');
    P.seg(P.cyl, mid(p3, pe, ch, 0.4), ch, 5.6 * S, lav); P.ball(P.sph, ch, 6.2 * S, lav);
    ell(P, P.at(p4, pe, up, 2 * S), r, up, f, 7 * S, 8 * S, 6.4 * S, purple);
    legs(P, u, f, up, r, S, { thigh: 4.4, shin: 2.8, foot: [2.8, 2, 4.6], hip: 4.4, drop: 3 }, lav);
    arms(P, u, f, up, r, S, { rad: 2, wide: 7, drop: 2, paw: 1.8 }, lav);
    for (const sd of [-1, 1]) {
      const hn = B[sd < 0 ? J.LHAND : J.RHAND], el = B[sd < 0 ? J.LELB : J.RELB];
      const d = p4.set(hn.x - el.x, hn.y - el.y, hn.z - el.z).normalize();
      for (let k = -1; k <= 1; k++) P.ball(P.sph, P.at(p5, hn, d, 2.6 * S, r, k * 1.4 * S), 1.2 * S, lav);
    }
    const tip = chain(P, pe, f, up, r, S, [[5, -3, 3.6], [11, -8, 3.4], [17, -10, 3.1], [22, -7, 2.8], [25, -2, 2.5], [26, 4, 2.3]], purple, Math.sin(wtime() * 1.5 + u.id) * 5);
    P.ball(P.sph, P.at(p4, tip, up, 1.6 * S), 2.8 * S, purple);
    // Head: horns, and the tube from the back of its skull to its shoulders.
    P.seg(P.cyl, ch, hd, 2.6 * S, lav);
    ell(P, hd, r, up, f, 6 * S, 6 * S, 6.6 * S, lav);
    for (const sd of [-1, 1]) P.spike(P.at(p4, hd, up, 4.5 * S, r, sd * 3.4 * S, f, -1 * S), p5.copy(up).addScaledVector(r, sd * 0.5).addScaledVector(f, -0.3).normalize(), 1.6 * S, 4.4 * S, lav);
    P.seg(P.cyl, P.at(p4, hd, f, -5 * S, up, 1 * S), P.at(p5, ch, f, -6 * S, up, 1 * S), 1.6 * S, lav);
    eyes(P, u, hd, f, up, r, S, { fw: 5.4, y: 1, sp: 2.7, rad: 1.4, white: '#ffffff', iris: '#7a3ab0', irisR: 0.75, pupil: 0.3, slant: 0.35 });
    // A team-coloured gem on its chest, and a psychic ring under its feet.
    P.ball(P.gsph, P.at(p4, ch, f, 5.8 * S, up, -1 * S), 1.6 * S, C(team.light));
    if (u.alive) {
      const g = groundH(pe.x, pe.z), k = 0.8 + Math.sin(wtime() * 3 + u.id) * 0.2;
      P.axes(P.gtorus, p4.set(pe.x, g + 2, pe.z), _X, _Y, _Z, 14 * S * k, 3 * S, 14 * S * k, C(team.light));
    }
  };

  // ---------- statuses on anyone ----------
  OVERLAYS.push(function (u, f, up, r, S) {
    if (!u.alive || u.vanished) return;
    const t = wtime();
    // Paralysed: sparks crackling round it.
    if (u.pk_paraUntil > t && Math.random() < 0.6) {
      const c = u.body.pts[J.CHEST];
      for (let i = 0; i < 2; i++) this.ball(this.gsph, p3.set(c.x + (Math.random() - 0.5) * 22 * S, c.y + (Math.random() - 0.5) * 26 * S, c.z + (Math.random() - 0.5) * 22 * S), 1.2 * Math.max(0.6, S), C(Math.random() < 0.5 ? '#ffe14a' : '#ffffff'));
    }
    // Covered in Smeargle's paint.
    if (u.pk_paintT > t) {
      const c = u.body.pts[J.CHEST], cl = C(u.pk_paintCol || '#ff7ab0');
      this.axes(this.sph, this.at(p3, c, f, 6 * S, up, 1 * S, r, 2 * S), r, up, f, 4.6 * S, 3.4 * S, 1.4 * S, cl);
      this.ball(this.sph, this.at(p3, u.body.pts[J.HEAD], f, 6 * S, up, -3 * S, r, -2 * S), 1.8 * S, cl);
    }
  });

  // ---------- projectiles ----------
  PROJ_PAINT.pk_spark = function (p, nx, ny, nz) {
    this.ball(this.gsph, p, 2.4, C('#fff3a0'));
    const j = () => (Math.random() - 0.5) * 6;
    this.seg(this.gcyl, p1.set(p.x - nx * 10 + j(), p.y - ny * 10 + j(), p.z - nz * 10 + j()), p, 0.7, C('#ffe14a'));
    this.seg(this.gcyl, p2.set(p.x - nx * 22 + j(), p.y - ny * 22 + j(), p.z - nz * 22 + j()), p1, 0.5, C('#ffffff'));
  };
  PROJ_PAINT.pk_psy = function (p, nx, ny, nz) {
    const n = oY.set(nx, ny, nz), X = oX.crossVectors(n, _Y);
    if (X.lengthSq() < 1e-4) X.set(1, 0, 0);
    X.normalize();
    const Z = oZ.crossVectors(X, n).normalize();
    for (let i = 0; i < 3; i++) {
      const k = ((wtime() * 3 + i / 3) % 1);
      this.axes(this.gtorus, p1.set(p.x - nx * i * 8, p.y - ny * i * 8, p.z - nz * i * 8), X, n, Z, 4 + k * 4, 4, 4 + k * 4, C(i % 2 ? '#ff9ad8' : '#c9a0ff'));
    }
    this.ball(this.gsph, p, 2.2, C('#ffe0f4'));
  };
  PROJ_PAINT.pk_shadow = function (p) {
    const k = 1 + Math.sin(wtime() * 20) * 0.1, R0 = 8 * k;
    this.ball(this.sph, p, R0, C('#3a2050'));
    this.ball(this.puff, p, R0 * 1.5, C('#8a5ab0'));
    this.ball(this.gsph, p1.set(p.x, p.y + R0 * 0.3, p.z), R0 * 0.35, C('#e0a0ff'));
  };
  PROJ_PAINT.pk_paint = function (p) {
    const hex = p.color || (TEAM[p.team] ? TEAM[p.team].main : '#ff7ab0');
    this.ball(this.sph, p, 3.6, C(hex));
    this.ball(this.sph, p1.set(p.x - p.vx * 0.012, p.y - p.vy * 0.012, p.z - p.vz * 0.012), 2.2, C(hex));
  };
  PROJ_PAINT.pk_fire = function (p, nx, ny, nz) {
    const k = 1 + Math.random() * 0.25;
    this.ball(this.gsph, p, 7 * k, C('#ffd166'));
    this.ball(this.gsph, p1.set(p.x - nx * 9, p.y - ny * 9, p.z - nz * 9), 5 * k, C('#f2622e'));
    this.ball(this.puff, p, 12 * k, C('#ff8a3a'));
  };
  PROJ_PAINT.pk_bone = function (p) {
    const a = wtime() * 22, c = Math.cos(a), s = Math.sin(a), L = 9;
    const A = p1.set(p.x + c * L, p.y + s * L * 0.3, p.z + s * L), Bq = p2.set(p.x - c * L, p.y - s * L * 0.3, p.z - s * L);
    this.seg(this.cyl, A, Bq, 1.2, C('#ece6d4'));
    this.ball(this.sph, A, 2, C('#ece6d4'));
    this.ball(this.sph, Bq, 2, C('#ece6d4'));
  };
  PROJ_PAINT.pk_rock = function (p) {
    const a = wtime() * 6 + p.x * 0.02;
    this.axes(this.sph, p, p1.set(Math.cos(a), 0, Math.sin(a)), _Y, p2.set(-Math.sin(a), 0, Math.cos(a)), 7, 6, 6.4, C('#8f8c86'));
    this.ball(this.sph, p3.set(p.x + 3, p.y + 3, p.z), 3.2, C('#a8a49c'));
  };
  PROJ_PAINT.pk_twister = function (p) {
    const t = wtime() * 9 + p.x * 0.05, g = groundH(p.x, p.z);
    for (let i = 0; i < 7; i++) {
      const h = i * 9, R0 = 5 + i * 3, ox = Math.cos(t + i) * i * 1.2, oz = Math.sin(t + i) * i * 1.2;
      this.axes(this.gtorus, p1.set(p.x + ox, g + 4 + h, p.z + oz), _X, _Y, _Z, R0, 4, R0, C(i % 2 ? '#c8b8ff' : '#9a88f0'));
    }
    this.ball(this.puff, p1.set(p.x, g + 30, p.z), 22, C('#b8a8ff'));
  };
  PROJ_PAINT.pk_bomb = function (p) {
    this.ball(this.sph, p, 4.2, C('#2b2b30'));
    this.axes(this.box, p1.set(p.x, p.y + 4.4, p.z), _X, _Y, _Z, 1.8, 1.8, 1.8, C('#5a5a66'));
    this.ball(this.gsph, p1.set(p.x, p.y + 6.4, p.z), 1 + Math.random(), C('#ffb347'));
  };

  // ---------- effects ----------
  // A 'Z' drawn with three bars, facing along X.
  function zee(P, x, y, z, s, c) {
    P.axes(P.box, p1.set(x, y + s * 0.5, z), _X, _Y, _Z, s, s * 0.18, s * 0.18, c);
    P.axes(P.box, p1.set(x, y - s * 0.5, z), _X, _Y, _Z, s, s * 0.18, s * 0.18, c);
    P.axes(P.box, p1.set(x, y, z), p2.set(0.6, 0.8, 0), p3.set(-0.8, 0.6, 0), _Z, s * 0.18, s * 1.2, s * 0.18, c);
  }
  const awake = u => !u || !u.alive || u.vanished;
  FX_PAINT.pk_zzz = function (fx) {
    const T = fx.T;
    if (awake(T) || !(T.pk_sleepUntil > wtime())) return;
    const h = T.body.pts[J.HEAD], S = Math.max(0.6, T.S);
    for (let i = 0; i < 3; i++) {
      const k = (wtime() * 0.6 + i / 3) % 1;
      zee(this, h.x + (4 + k * 8) * S, h.y + (8 + k * 18) * S, h.z, (2.4 + k * 2.6) * S, C(k < 0.8 ? '#e8f0ff' : '#9fb4e8'));
    }
  };
  FX_PAINT.pk_snore = function (fx) {
    const u = fx.u;
    if (awake(u)) return;
    const k = 1 - fx.life / fx.max, c = u.body.pts[J.CHEST];
    this.axes(this.gtorus, c, _X, _Y, _Z, fx.r * (0.3 + 0.8 * k), 6, fx.r * (0.3 + 0.8 * k), C('#c8d8f0'));
    zee(this, c.x + 20 * u.S, c.y + (20 + k * 20) * u.S, c.z, 8 * u.S * (0.5 + k), C('#ffffff'));
  };
  // Fire Blast: the 大 of flame.
  FX_PAINT.pk_daimonji = function (fx) {
    const k = fx.life / fx.max, s = 26 * (1.4 - k * 0.6), c = C('#ff8a3a'), y = fx.y;
    const arms = [[0, 1.2], [-1.1, 0.35], [1.1, 0.35], [-0.9, -1.1], [0.9, -1.1]];
    for (const [ax, ay] of arms) {
      this.seg(this.gcyl, p1.set(fx.x, y, fx.z), p2.set(fx.x + ax * s, y + ay * s, fx.z), 4 * k + 1, c);
      this.ball(this.gsph, p2, 5 * k + 1, C('#ffd166'));
    }
    this.ball(this.flash, p1.set(fx.x, y, fx.z), 30 * k + 10, C('#ffb347'));
  };
  FX_PAINT.pk_evolve = function (fx) {
    const u = fx.u;
    if (awake(u)) return;
    const k = 1 - fx.life / fx.max, c = u.body.pts[J.CHEST], pulse = 0.6 + 0.4 * Math.abs(Math.sin(wtime() * (6 + k * 20)));
    this.ball(this.flash, c, (18 + 30 * k) * pulse, C('#ffffff'));
    this.ball(this.gsph, c, (5 + 8 * k) * pulse, C('#ffffff'));
    for (let i = 0; i < 3; i++) {
      const h = ((wtime() * 0.8 + i / 3) % 1) * 60;
      this.axes(this.gtorus, p1.set(c.x, c.y - 20 + h, c.z), _X, _Y, _Z, 14 + k * 8, 3, 14 + k * 8, C('#e8f4ff'));
    }
  };
  FX_PAINT.pk_psyglow = function (fx) {
    const u = fx.u;
    if (awake(u)) return;
    const h = u.body.pts[J.HEAD], k = 1 - fx.life / fx.max, pulse = 0.7 + 0.3 * Math.sin(wtime() * 30);
    this.ball(this.flash, h, (14 + 16 * k) * u.S * pulse, C('#7fd6ff'));
    for (const sd of [-1, 1]) this.ball(this.gsph, p1.set(h.x + u.fx * 8 * u.S - u.fz * sd * 3.6 * u.S, h.y + 3 * u.S, h.z + u.fz * 8 * u.S + u.fx * sd * 3.6 * u.S), 1.8 * u.S, C('#c9f6ff'));
  };
  FX_PAINT.pk_psyring = function (fx) {
    const k = 1 - fx.life / fx.max, R0 = fx.r * (0.15 + 0.85 * k), c = C(fx.color || '#7fd6ff');
    for (const h of [-8, 6]) this.axes(this.gtorus, p1.set(fx.x, fx.y + h, fx.z), _X, _Y, _Z, R0, 5 * (1 - k) + 1, R0, c);
    if (k < 0.3) this.ball(this.flash, p1.set(fx.x, fx.y, fx.z), 60 * (1 - k * 3), c);
  };
  FX_PAINT.pk_counter = function (fx) {
    const a = fx.a, b = fx.b;
    if (!a || !b) return;
    const k = fx.life / fx.max, A = a.body.pts[J.CHEST], Bq = b.body.pts[J.CHEST], c = C(fx.mirror ? '#c9f0ff' : '#ffb347');
    this.seg(this.gcyl, A, Bq, 2.6 * k + 0.4, c);
    this.axes(this.gtorus, Bq, _X, _Y, _Z, 16 * (1.2 - k), 3, 16 * (1.2 - k), c);
    this.ball(this.flash, A, 20 * k + 6, c);
  };
  FX_PAINT.pk_bond = function (fx) {
    const a = fx.a, b = fx.b;
    if (!a || !b || !b.alive) return;
    const A = a.body.pts[J.CHEST], Bq = b.body.pts[J.CHEST], k = 1 - fx.life / fx.max;
    for (let i = 0; i < 6; i++) {
      const t = (i / 6 + k) % 1;
      this.ball(this.ghostS, p1.set(lerp(A.x, Bq.x, t), lerp(A.y, Bq.y, t) + Math.sin(t * PI) * 30, lerp(A.z, Bq.z, t)), 4, C('#7a4ab0'));
    }
    this.ball(this.ghostS, Bq, 14 * b.S, C('#5a3a8a'));
  };
  FX_PAINT.pk_twinkle = function (fx) {
    const k = fx.life / fx.max, s = 10 * (0.4 + Math.abs(Math.sin(k * 12))), p = p1.set(fx.x, Math.min(fx.y, 420), fx.z);
    this.axes(this.gsph, p, _X, _Y, _Z, s * 2.2, s * 0.35, s * 0.35, C('#ffffff'));
    this.axes(this.gsph, p, _X, _Y, _Z, s * 0.35, s * 2.2, s * 0.35, C('#ffffff'));
    this.ball(this.flash, p, s * 2.5, C('#fff6c8'));
  };
  FX_PAINT.pk_charge = function (fx) {
    const u = fx.u;
    if (awake(u)) return;
    const k = 1 - fx.life / fx.max, B = u.body.pts, S = u.S;
    let m;
    if (fx.from === 'hands') m = p1.set((B[J.LHAND].x + B[J.RHAND].x) / 2 + u.fx * 6 * S, (B[J.LHAND].y + B[J.RHAND].y) / 2, (B[J.LHAND].z + B[J.RHAND].z) / 2 + u.fz * 6 * S);
    else { const h = B[J.HEAD]; m = p1.set(h.x + u.fx * 10 * S, h.y - 2 * S, h.z + u.fz * 10 * S); }
    this.ball(this.gsph, m, (1.5 + 6 * k) * Math.max(0.7, S * 0.7), C('#ffffff'));
    this.ball(this.flash, m, (5 + 18 * k) * Math.max(0.7, S * 0.7), C(fx.color || '#ffffff'));
  };
  FX_PAINT.pk_cheeks = function (fx) {
    const u = fx.u;
    if (awake(u)) return;
    const h = u.body.pts[J.HEAD], S = u.S, fx_ = u.fx, fz = u.fz;
    for (const sd of [-1, 1]) {
      const c = p1.set(h.x + fx_ * 6.6 * S - fz * sd * 6 * S, h.y - 0.6 * S, h.z + fz * 6.6 * S + fx_ * sd * 6 * S);
      this.ball(this.flash, c, 6 * S, C('#ffe14a'));
      for (let i = 0; i < 2; i++) this.seg(this.gcyl, c, p2.set(c.x + (Math.random() - 0.5) * 16 * S, c.y + (Math.random() - 0.3) * 16 * S, c.z + (Math.random() - 0.5) * 16 * S), 0.5, C('#fff6c8'));
    }
  };
  FX_PAINT.pk_cloud = function (fx) {
    const k = 1 - fx.life / fx.max, g = groundH(fx.x, fx.z), y = g + 240;
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU + k;
      this.ball(this.puff, p1.set(fx.x + Math.cos(a) * fx.r * 0.7, y + Math.sin(a * 2) * 8, fx.z + Math.sin(a) * fx.r * 0.7), 26 + (i % 3) * 6, C(i % 2 ? '#4a4f62' : '#5d6478'));
    }
    this.ball(this.puff, p1.set(fx.x, y + 10, fx.z), 34, C('#3e4354'));
    if (Math.random() < 0.3) this.ball(this.flash, p1.set(fx.x, y, fx.z), 40, C('#cfefff'));
  };
  FX_PAINT.pk_streak = function (fx) {
    const k = fx.life / fx.max;
    this.seg(this.gcyl, p1.set(fx.x0, fx.y, fx.z0), p2.set(fx.x1, fx.y, fx.z1), 1.6 * k + 0.3, C(fx.color || '#ffffff'));
    for (let i = 1; i < 4; i++) this.ball(this.puff, mid(p3, p1, p2, i / 4), 5 * k + 1, C('#ffffff'));
  };
  FX_PAINT.pk_swipes = function (fx) {
    const u = fx.u;
    if (awake(u)) return;
    const c = u.body.pts[J.CHEST], S = u.S, rx = -u.fz, rz = u.fx, cl = C(fx.color || '#ffffff');
    for (let i = -1; i <= 1; i++) {
      const o = 16 * S;
      this.seg(this.gcyl, p1.set(c.x + u.fx * o + rx * (i * 4 - 6) * S, c.y + 8 * S, c.z + u.fz * o + rz * (i * 4 - 6) * S), p2.set(c.x + u.fx * o + rx * (i * 4 + 6) * S, c.y - 8 * S, c.z + u.fz * o + rz * (i * 4 + 6) * S), 0.6 * Math.max(1, S), cl);
    }
  };
  FX_PAINT.pk_firering = function (fx) {
    const g = groundH(fx.x, fx.z), n = 18, t = wtime();
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + t * 1.5, h = 8 + Math.abs(Math.sin(t * 9 + i)) * 14;
      const x = fx.x + Math.cos(a) * fx.r, z = fx.z + Math.sin(a) * fx.r;
      this.ball(this.gsph, p1.set(x, g + h * 0.5, z), 4 + h * 0.2, C(i % 2 ? '#ffd166' : '#f2622e'));
      if (i % 3 === 0) this.ball(this.puff, p1.set(x, g + h, z), 7, C('#ff8a3a'));
    }
  };
  // Yawn: a slow pink bubble drifting over; Hypnosis: rings rolling out toward the target.
  FX_PAINT.pk_yawn = function (fx) {
    const u = fx.u, T = fx.T;
    if (!u || !T) return;
    const k = 1 - fx.life / fx.max, a = u.body.pts[J.HEAD], b = T.body.pts[J.HEAD];
    this.ball(this.ghostS, p1.set(lerp(a.x, b.x, k), lerp(a.y, b.y, k) + Math.sin(k * PI) * 20, lerp(a.z, b.z, k)), 6 + Math.sin(wtime() * 6) * 1, C('#ffb8d8'));
  };
  FX_PAINT.pk_hypno = function (fx) {
    const u = fx.u, T = fx.T;
    if (!u || !T) return;
    const a = u.body.pts[J.HEAD], b = T.body.pts[J.HEAD];
    const d = oY.set(b.x - a.x, b.y - a.y, b.z - a.z), L = d.length() || 1;
    d.multiplyScalar(1 / L);
    const X = oX.crossVectors(d, _Y); if (X.lengthSq() < 1e-4) X.set(1, 0, 0); X.normalize();
    const Z = oZ.crossVectors(X, d).normalize();
    for (let i = 0; i < 4; i++) {
      const t = (wtime() * 1.6 + i / 4) % 1;
      this.axes(this.gtorus, p1.set(a.x + d.x * L * t, a.y + d.y * L * t, a.z + d.z * L * t), X, d, Z, 6 + t * 8, 3, 6 + t * 8, C(i % 2 ? '#c9a0ff' : '#ff9ad8'));
    }
  };
  FX_PAINT.pk_notes = function (fx) {
    const u = fx.u;
    if (awake(u)) return;
    const c = u.P, h = u.body.pts[J.HEAD], k = 1 - fx.life / fx.max, t = wtime();
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + t * 1.2, R0 = 20 + ((t * 0.5 + i / 6) % 1) * (fx.r - 20);
      const p = p1.set(c.x + Math.cos(a) * R0, h.y + 8 + Math.sin(t * 3 + i) * 8, c.z + Math.sin(a) * R0);
      this.ball(this.gsph, p, 2.4, C(i % 2 ? '#ff7ab0' : '#c9a0ff'));
      this.seg(this.gcyl, p2.set(p.x + 2, p.y, p.z), p3.set(p.x + 2, p.y + 8, p.z), 0.45, C(i % 2 ? '#ff7ab0' : '#c9a0ff'));
    }
    const R1 = fx.r * ((t * 0.8) % 1);
    this.axes(this.gtorus, p1.set(c.x, h.y, c.z), _X, _Y, _Z, R1, 1.5, R1, C('#ffc2da'));
  };
  // Jigglypuff's revenge: scribbles on the sleepers' faces (they stay on).
  FX_PAINT.pk_scribble = function (fx) {
    const T = fx.T;
    if (!T || T.vanished) return;
    const h = T.body.pts[J.HEAD], S = Math.max(0.7, T.S), f = oX.set(T.fx, 0, T.fz).normalize(), rr = oZ.set(-T.fz, 0, T.fx), ink = C('#1f1b22');
    const face = p1.set(h.x + f.x * 7.8 * S, h.y, h.z + f.z * 7.8 * S);
    // A curly moustache and a ring round one eye.
    for (const sd of [-1, 1]) {
      this.seg(this.cyl, p2.set(face.x + rr.x * sd * 0.5 * S, face.y - 3 * S, face.z + rr.z * sd * 0.5 * S), p3.set(face.x + rr.x * sd * 4 * S, face.y - 2 * S, face.z + rr.z * sd * 4 * S), 0.4 * S, ink);
      this.seg(this.cyl, p3, p4.set(face.x + rr.x * sd * 5 * S, face.y - 0.5 * S, face.z + rr.z * sd * 5 * S), 0.4 * S, ink);
    }
    this.axes(this.torus, p2.set(face.x + rr.x * 2.8 * S, face.y + 1 * S, face.z + rr.z * 2.8 * S), rr, f, _Y, 2.2 * S, 2.2 * S, 2.2 * S, ink);
  };
  FX_PAINT.pk_drain = function (fx) {
    const a = fx.a, b = fx.b;
    if (!a || !b) return;
    const A = a.body.pts[J.CHEST], Bq = b.body.pts[J.HEAD], k = 1 - fx.life / fx.max;
    for (let i = 0; i < 5; i++) {
      const t = (k + i / 5) % 1;
      this.ball(this.gsph, p1.set(lerp(Bq.x, A.x, t), lerp(Bq.y, A.y, t) + Math.sin(t * PI) * 16, lerp(Bq.z, A.z, t)), 2.6, C(i % 2 ? '#c9a0ff' : '#ff9ad8'));
    }
  };
  FX_PAINT.pk_tk = function (fx) {
    const k = 1 - fx.life / fx.max, g = groundH(fx.x, fx.z) + 3, n = 26, c = C(fx.color || '#ff9ad8');
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + k * 2;
      this.ball(this.gsph, p1.set(fx.x + Math.cos(a) * fx.r, g, fx.z + Math.sin(a) * fx.r), 2.4, c);
    }
    for (const e of fx.list || []) if (e.alive) this.ball(this.flash, e.body.pts[J.CHEST], 14 * e.S, c);
  };
  FX_PAINT.pk_bubble = function (fx) {
    const u = fx.u;
    if (awake(u)) return;
    const c = u.body.pts[J.CHEST], fade = Math.min(1, fx.life / 0.4), cl = C(fx.color || '#c9a0ff');
    this.ball(this.flash, c, fx.r * 0.6 * fade, cl);
    this.axes(this.gtorus, c, _X, _Y, _Z, fx.r * 0.62, fx.r * 0.04, fx.r * 0.62, cl);
  };
  // Mr. Mime's Barrier: a pane you can only just see, catching the light.
  FX_PAINT.pk_wall = function (fx) {
    const g = groundH(fx.x, fx.z), along = oX.set(-fx.nz, 0, fx.nx), n = oZ.set(fx.nx, 0, fx.nz), fade = Math.min(1, fx.life / 0.4, (fx.max - fx.life) / 0.15 + 0.2);
    const c = p1.set(fx.x, g + fx.h / 2, fx.z);
    this.axes(this.ice, c, along, _Y, n, fx.w, fx.h, 2, C('#eaf8ff'));
    const cl = C('#ffffff');
    for (const sd of [-1, 1]) this.seg(this.gcyl, p2.set(fx.x + along.x * sd * fx.w / 2, g, fx.z + along.z * sd * fx.w / 2), p3.set(fx.x + along.x * sd * fx.w / 2, g + fx.h, fx.z + along.z * sd * fx.w / 2), 0.6 * fade, cl);
    this.seg(this.gcyl, p2.set(fx.x - along.x * fx.w / 2, g + fx.h, fx.z - along.z * fx.w / 2), p3.set(fx.x + along.x * fx.w / 2, g + fx.h, fx.z + along.z * fx.w / 2), 0.6 * fade, cl);
    const t = (wtime() * 0.7) % 1;
    this.seg(this.gcyl, p2.set(fx.x + along.x * (t - 0.5) * fx.w, g + 4, fx.z + along.z * (t - 0.5) * fx.w), p3.set(fx.x + along.x * (t - 0.3) * fx.w, g + fx.h - 4, fx.z + along.z * (t - 0.3) * fx.w), 0.5, C('#c9f0ff'));
  };
  FX_PAINT.pk_panes = function (fx) {
    const T = fx.T;
    if (awake(T)) return;
    const c = T.body.pts[J.CHEST], S = Math.max(0.7, T.S), t = wtime() * 1.5 + T.id;
    for (let i = 0; i < 3; i++) {
      const a = t + i * TAU / 3, d = oX.set(Math.cos(a), 0, Math.sin(a));
      this.axes(this.ice, p1.set(c.x + d.x * 14 * S, c.y, c.z + d.z * 14 * S), oZ.set(-d.z, 0, d.x), _Y, d, 12 * S, 16 * S, 1, C('#c9f0ff'));
    }
  };
  FX_PAINT.pk_shadowpool = function (fx) {
    const u = fx.u;
    if (!u || !u.alive || !u.burrow) return;
    const p = u.P, g = groundH(p.x, p.z), S = u.S;
    this.axes(this.sph, p1.set(p.x, g + 0.5, p.z), _X, _Y, _Z, 16 * S, 0.6, 16 * S, C('#1f1430'));
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + wtime() * 4, h = ((wtime() * 1.2 + i / 4) % 1) * 24 * S;
      this.ball(this.ghostS, p1.set(p.x + Math.cos(a) * 8 * S, g + h, p.z + Math.sin(a) * 8 * S), 2.6 * S, C('#7a4ab0'));
    }
    for (const sd of [-1, 1]) this.ball(this.gsph, p1.set(p.x + u.fx * 4 * S - u.fz * sd * 3 * S, g + 1.5, p.z + u.fz * 4 * S + u.fx * sd * 3 * S), 1.4 * S, C('#ff4a5a'));
  };
  FX_PAINT.pk_mound = function (fx) {
    const u = fx.u;
    if (!u || !u.alive || !u.burrow) return;
    const p = u.P, g = groundH(p.x, p.z), S = u.S * 0.6;
    this.axes(this.dome, p1.set(p.x, g, p.z), _X, _Y, _Z, 22 * S, (8 + Math.sin(wtime() * 9) * 2) * S, 22 * S, C('#7a5a3a'));
    for (let i = 0; i < 5; i++) this.ball(this.sph, p1.set(p.x + Math.cos(i * 1.3 + wtime() * 3) * 16 * S, g + 2, p.z + Math.sin(i * 1.3 + wtime() * 3) * 16 * S), 2.4 * S, C('#5f4630'));
  };
  // Bind: Onix's rocks wrapped round its victim.
  FX_PAINT.pk_coils = function (fx) {
    const T = fx.T, u = fx.u;
    if (!T || !T.alive || !u || !u.alive || !u.pk_bind) return;
    const c = T.body.pts[J.CHEST], pe = T.body.pts[J.PELVIS], S = T.S;
    for (let i = 0; i < 3; i++) {
      const q = mid(p1, pe, c, i / 2), R0 = 10 * S + 4;
      for (let k = 0; k < 7; k++) {
        const a = k / 7 * TAU + i * 0.5;
        this.ball(this.sph, p2.set(q.x + Math.cos(a) * R0, q.y + Math.sin(a * 2) * 2, q.z + Math.sin(a) * R0), 4 + S, C(k % 2 ? '#8f8c86' : '#a8a49c'));
      }
    }
  };
  FX_PAINT.pk_aura = function (fx) {
    const u = fx.u;
    if (awake(u)) return;
    const c = u.body.pts[J.CHEST], k = fx.life / fx.max, cl = C(fx.color || '#ffe14a');
    this.ball(this.flash, c, (16 + Math.random() * 6) * Math.max(0.8, u.S) * (0.5 + k * 0.5), cl);
    for (let i = 0; i < 3; i++) this.seg(this.gcyl, c, p1.set(c.x + (Math.random() - 0.5) * 30 * u.S, c.y + (Math.random() - 0.5) * 30 * u.S, c.z + (Math.random() - 0.5) * 30 * u.S), 0.5, cl);
  };
  FX_PAINT.pk_smoke = function (fx) {
    const g = groundH(fx.x, fx.z), fade = Math.min(1, fx.life / 0.8), t = wtime() * 0.6;
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU + t * (i % 2 ? 1 : -1), R0 = fx.r * (0.3 + (i % 3) * 0.3);
      this.ball(this.puff, p1.set(fx.x + Math.cos(a) * R0, g + 14 + (i % 4) * 12, fx.z + Math.sin(a) * R0), (24 + (i % 3) * 8) * fade, C(i % 2 ? '#8a7a9a' : '#a898b8'));
    }
  };
  // Team Rocket's grabber arm, shooting out of the basket.
  FX_PAINT.pk_arm = function (fx) {
    const u = fx.u, T = fx.T;
    if (awake(u) || !T) return;
    const k = Math.min(1, (1 - fx.life / fx.max) * 2.2), a = u.body.pts[J.PELVIS], b = T.body.pts[J.CHEST];
    const end = p1.set(lerp(a.x, b.x, k), lerp(a.y - 6, b.y, k), lerp(a.z, b.z, k));
    this.seg(this.cyl, p2.set(a.x, a.y - 6, a.z), end, 1.4, C('#8a8f98'));
    for (let i = 0; i < 3; i++) {
      const ang = i / 3 * TAU;
      this.spike(end, p3.set(Math.cos(ang) * 0.6, -1, Math.sin(ang) * 0.6).normalize(), 0.9, 5, C('#5d6570'));
    }
  };
  FX_PAINT.pk_goo = function (fx) {
    const u = fx.u;
    if (awake(u)) return;
    const c = u.body.pts[J.PELVIS], k = 1 - fx.life / fx.max;
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + k * 4;
      this.ball(this.puff, p1.set(c.x + Math.cos(a) * 10 * u.S, c.y + Math.sin(k * 9 + i) * 6 * u.S, c.z + Math.sin(a) * 10 * u.S), (5 + k * 6) * u.S, C('#c49ae0'));
    }
  };
  FX_PAINT.pk_brush = function (fx) {
    const u = fx.u;
    if (awake(u)) return;
    const c = u.body.pts[J.CHEST], k = 1 - fx.life / fx.max, cl = C(TEAM[u.home].main);
    for (let i = 0; i < 3; i++) {
      const a = -1 + i + k * 2, rx = -u.fz, rz = u.fx;
      const p = p1.set(c.x + u.fx * 14 * u.S + rx * Math.sin(a) * 12 * u.S, c.y + Math.cos(a) * 10 * u.S, c.z + u.fz * 14 * u.S + rz * Math.sin(a) * 12 * u.S);
      this.ball(this.sph, p, 2 * u.S, cl);
    }
  };
})();
