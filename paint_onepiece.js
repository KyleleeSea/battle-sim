'use strict';
// How the One Piece faction looks: the Straw Hats, the Warlords, Enel's drums, Moria's shadows, Kizaru's light,
// and the Devil Fruit effects (rubber fists, a body in pieces, venom, sand, ghosts). Visual only.

(() => {
  const V = () => new THREE.Vector3();
  const q1 = V(), q2 = V(), q3 = V(), q4 = V(), q5 = V(), q6 = V(), q7 = V(), q8 = V();
  const pv = Array.from({ length: 14 }, V), kq = Array.from({ length: 6 }, V), Z0 = V();
  const wtime = () => (typeof W !== 'undefined' && W ? W.time : performance.now() / 1000);
  const INK = PAL.ink, GOLD = '#f4c542', STRAW = '#e8c766', STEEL = '#d8dee6', BONE = '#f2ecdc', FUR = '#9a6a44';
  const rnd = (a, b) => a + Math.random() * (b - a);
  const mid = (out, a, b) => out.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);

  // ---------- outfits ----------
  Object.assign(LOOK, {
    op_luffy: { torso: '#c8282d', limbs: 'skin', thigh: '#3a5aa8', shin: 'skin', boot: '#b08a5a', belt: 'main' },
    op_luffyg4: { torso: '#c8282d', limbs: '#2a2226', hands: '#2a2226', thigh: '#3a5aa8', shin: '#2a2226', boot: '#2a2226', belt: 'main' },
    op_zoro: { torso: '#f2f2ec', limbs: '#f2f2ec', legs: '#1f2522', boot: '#18181c' },
    op_nami: { torso: '#f6f2ea', limbs: 'skin', legs: 'skin', boot: '#c87a3a' },
    op_mirage: { torso: '#f6f2ea', limbs: 'skin', legs: 'skin', boot: '#c87a3a' },
    op_usopp: { torso: '#8a6a40', limbs: 'skin', legs: '#8a6a40', boot: '#4a3a2a', belt: 'main' },
    op_chopper: { torso: 'skin', limbs: 'skin', legs: 'skin', hands: '#4a3022', boot: '#4a3022', belt: 'main', noEyes: true },
    op_chopperheavy: { torso: 'skin', limbs: 'skin', legs: 'skin', hands: '#4a3022', boot: '#4a3022', belt: 'main', noEyes: true },
    op_choppermonster: { torso: 'skin', limbs: 'skin', legs: 'skin', hands: '#4a3022', boot: '#4a3022', belt: 'main', noEyes: true },
    op_brook: { torso: '#1a1a22', limbs: '#1a1a22', legs: '#1a1a22', hands: 'skin', boot: '#121216', noEyes: true },
    op_foxy: { torso: '#f0ece4', limbs: '#f0ece4', legs: '#4a3a5a', boot: '#2a2224', belt: 'main' },
    op_wapol: { torso: '#e8d8b8', limbs: '#e8d8b8', legs: '#6a4a3a', boot: '#3a2a22', belt: 'main' },
    op_enel: { torso: 'skin', limbs: 'skin', legs: '#f4f4f0', boot: '#f0c8a0', belt: 'main' },
    op_moria: { torso: '#2a2236', limbs: '#2a2236', legs: '#2a2236', boot: '#1a1420', belt: 'main' },
    op_perona: { torso: '#1d1820', limbs: '#1d1820', legs: '#f0e4f0', boot: '#1d1820', belt: 'main' },
    op_magellan: { torso: '#26262c', limbs: '#26262c', legs: '#26262c', boot: '#151418', belt: 'main' },
    op_kizaru: { torso: '#e8c838', limbs: '#e8c838', legs: '#e8c838', boot: '#2a2224' },
    op_ivankov: { torso: '#2a2236', limbs: 'skin', legs: '#2a2236', boot: '#a03a8a', belt: 'main', noEyes: true },
    op_crocodile: { torso: '#2a2a3a', limbs: '#2a2a3a', legs: '#2a2a3a', boot: '#1a1a22' },
    op_marine: { torso: '#f4f4f0', limbs: '#f4f4f0', legs: '#2a3a6a', boot: '#1a1a22' },
    op_zombie: { torso: '#5a4a3a', limbs: 'skin', legs: '#4a3a2a', boot: '#2a2224', belt: 'main' },
  });
  Object.assign(SKIN_OF, {
    op_chopper: FUR, op_chopperheavy: FUR, op_choppermonster: '#8a5a38', op_brook: BONE, op_moria: '#c8bcd8', op_enel: '#f0c8a0',
    op_magellan: '#c8946a', op_zombie: '#9ab07a', op_luffyg4: '#e8b890', op_crocodile: '#e8c0a0',
  });

  // ---------- shared pieces ----------
  function hair(P, H, f, up, r, S, hex, col, o = {}) {
    P.axes(P.dome, P.at(q1, H, up, (o.lift ?? 1.2) * S, f, -(o.back || 0) * S), r, up, f, (o.rx || 8.6) * S, (o.ry || 7.2) * S, (o.rz || o.rx || 8.6) * S, col(hex));
  }
  // A band round the left upper arm.
  function armband(P, u, up, r, S, col, hex) {
    const ch = u.body.pts[J.CHEST], el = u.body.pts[J.LELB];
    const sh = P.at(q2, ch, r, -6.4 * S, up, -2.2 * S);
    P.seg(P.cyl, q3.set(sh.x + (el.x - sh.x) * 0.3, sh.y + (el.y - sh.y) * 0.3, sh.z + (el.z - sh.z) * 0.3),
      q4.set(sh.x + (el.x - sh.x) * 0.6, sh.y + (el.y - sh.y) * 0.6, sh.z + (el.z - sh.z) * 0.6), 3.4 * S, col(hex));
  }
  function cape(P, u, f, up, r, S, col, hex, w = 15, len = 28) {
    const ch = u.body.pts[J.CHEST], pe = u.body.pts[J.PELVIS];
    P.axes(P.box, P.at(q3, mid(q2, ch, pe), f, -7.4 * S, up, (len / 2 - 12) * S), r, up, f, w * S, len * S, 1.2 * S, col(hex));
  }
  function strawHat(P, H, f, up, r, S, col, band, lift = 5.2) {
    P.axes(P.cyl, P.at(q1, H, up, lift * S), r, up, f, 14 * S, 0.9 * S, 14 * S, col(STRAW));
    P.axes(P.cyl, P.at(q1, H, up, (lift + 2.6) * S), r, up, f, 8 * S, 5 * S, 8 * S, col(STRAW));
    P.axes(P.sph, P.at(q1, H, up, (lift + 5.1) * S), r, up, f, 8 * S, 1.6 * S, 8 * S, col(STRAW));
    P.axes(P.cyl, P.at(q1, H, up, (lift + 1.4) * S), r, up, f, 8.3 * S, 1.6 * S, 8.3 * S, col(band));
  }
  function eyes(P, u, H, f, up, r, S, fwd = 7.6, spread = 2.7, size = 1.3, lift = -0.2, hex = INK) {
    for (const sd of [-1, 1]) P.ball(P.sph, P.at(q1, H, f, fwd * S, up, lift * S, r, sd * spread * S), (u.alive ? size : size * 0.5) * S, C(hex));
  }
  // A katana held in one hand, drawn along the forearm.
  function katana(P, h, e, S, handle, guard) {
    P.weaponFrame(h, e);
    const d = P.wd;
    P.seg(P.cyl, P.at(q1, h, d, -4 * S), P.at(q2, h, d, 1 * S), 0.9 * S, C(handle));
    P.ball(P.sph, P.at(q1, h, d, 1.5 * S), 1.5 * S, C(guard));
    P.axes(P.box, P.at(q1, h, d, 16 * S), P.wx, d, P.wz, 0.5 * S, 28 * S, 1.8 * S, C(STEEL));
  }
  // A stretched rubber arm out to whatever is being punched.
  function stretchArm(P, u, f, up, r, S, hex, fistR) {
    if (!u.alive || u.act !== 'attack') return;
    const k = (u.actT - 0.35) / 0.5;
    if (k <= 0 || k >= 1) return;
    const ext = Math.sin(k * PI), side = u.alt ? -1 : 1, ch = u.body.pts[J.CHEST];
    const sh = P.at(q3, ch, r, side * 6.4 * S, up, -2.2 * S);
    const T = u.target, reach = u.t.reach;
    const tgt = T && T.alive && T.body && T.body.pts.length ? T.body.pts[J.CHEST] : P.at(q4, sh, f, reach);
    let dx = tgt.x - sh.x, dy = tgt.y - sh.y, dz = tgt.z - sh.z;
    const L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, len = Math.min(L, reach * 1.25) * ext;
    if (len < 14 * S) return;
    const fist = q5.set(sh.x + dx / L * len, sh.y + dy / L * len, sh.z + dz / L * len);
    P.seg(P.cyl, sh, fist, 2.4 * S, C(hex));
    P.ball(P.sph, fist, fistR * S, C(hex));
  }

  // ---------- a whole person, for bodies that need more than a hat ----------
  function shifted(out, p, d) { return d ? out.set(p.x + d.x, p.y + d.y, p.z + d.z) : out.copy(p); }
  // o: { torso, limbs, legs, thigh, shin, boot, hands, head, skin, belt, ghost (colour), noEyes, pockets, noHand (-1/1), off(part), legPose(side, hip, knee, foot) }
  function person(P, u, f, up, r, S, team, col, o) {
    const B = u.body.pts, off = o.off || (() => null);
    const g = o.ghost ? C(o.ghost) : null, CY = g ? P.ghostC : P.cyl, SP = g ? P.ghostS : P.sph;
    const k = hex => g || col(hex === 'skin' ? (o.skin || PAL.skin) : hex);
    const pe = shifted(pv[0], B[J.PELVIS], off('pelvis')), ch = shifted(pv[1], B[J.CHEST], off('chest')), hd = shifted(pv[2], B[J.HEAD], off('head'));
    P.seg(CY, pe, ch, 7 * S, k(o.torso));
    P.ball(SP, ch, 7 * S, k(o.torso));
    P.ball(SP, pe, 6.6 * S, o.belt ? (g || col(team.main)) : k(o.torso));
    if (o.belt && !g) P.seg(P.cyl, P.at(pv[3], pe, up, -1 * S), P.at(pv[4], pe, up, 3 * S), 7.1 * S, col(team.main));
    for (const side of [-1, 1]) {
      const d = off(side < 0 ? 'lleg' : 'rleg');
      const hip = P.at(pv[5], pe, r, side * 3.6 * S, up, -1.5 * S);
      let knee = shifted(pv[6], B[side < 0 ? J.LKNEE : J.RKNEE], d), foot = shifted(pv[7], B[side < 0 ? J.LFOOT : J.RFOOT], d);
      if (o.legPose) { const lp = o.legPose(side, hip, knee, foot); if (lp) { knee = lp[0]; foot = lp[1]; } }
      P.seg(CY, hip, knee, 3.5 * S, k(o.thigh || o.legs));
      P.ball(SP, knee, 3.5 * S, k(o.thigh || o.legs));
      P.seg(CY, knee, foot, 3.3 * S, k(o.shin || o.legs));
      P.ball(SP, foot, 3.9 * S, o.footHex ? (g || o.footHex(side)) : k(o.boot));
    }
    for (const side of [-1, 1]) {
      const d = off(side < 0 ? 'larm' : 'rarm');
      const sh = P.at(pv[8], d ? B[J.CHEST] : ch, r, side * 6.4 * S, up, -2.2 * S);
      let el, hn;
      if (o.pockets) { el = P.at(pv[10], sh, up, -10 * S, f, -2.5 * S, r, side * 1.5 * S); hn = P.at(pv[11], pe, r, side * 6.8 * S, f, 0.5 * S, up, 1 * S); }
      else { el = shifted(pv[10], B[side < 0 ? J.LELB : J.RELB], d); hn = shifted(pv[11], B[side < 0 ? J.LHAND : J.RHAND], d); }
      if (d) sh.add(d);
      P.ball(SP, sh, 3.4 * S, k(o.limbs));
      P.seg(CY, sh, el, 3.1 * S, k(o.limbs));
      P.ball(SP, el, 3 * S, k(o.limbs));
      if (o.noHand === side) continue;
      P.seg(CY, el, hn, 2.8 * S, k(o.limbs));
      if (!o.pockets) P.ball(SP, hn, 3.3 * S, k(o.hands || 'skin'));
    }
    P.ball(SP, hd, 8 * S, k(o.head || 'skin'));
    if (!o.noEyes && !g) eyes(P, u, hd, f, up, r, S);
    return { pe, ch, hd };
  }
  // Kicking legs (Sanji, Bon Clay): one leg out at the target, a heel raised for Concassé, both legs spinning for Party Table.
  function kickLegs(P, u, f, up, r, S) {
    const att = u.alive && u.act === 'attack' && u.actT > 0.25 && u.actT < 0.9;
    const kside = att ? (u.alt ? -1 : 1) : 0, ext = att ? Math.sin((u.actT - 0.25) / 0.65 * PI) : 0;
    const heel = u.alive && u.leaping && u.op_heel > wtime();
    const spin = u.alive && u.casting > 0 && u.castSk && u.castSk.id === 'op_partytable';
    const swan = u.alive && u.op_dash;
    if (!kside && !heel && !spin && !swan) return null;
    return (side, hip, knee, foot) => {
      if (spin) {
        const a = wtime() * 16 + (side > 0 ? 0 : PI), dir = P.at(kq[0], Z0, f, Math.cos(a), r, Math.sin(a));
        return [P.at(kq[1], hip, dir, 13 * S, up, 2 * S), P.at(kq[2], hip, dir, 26 * S, up, 4 * S)];
      }
      if ((heel || swan) && side === 1) return [P.at(kq[1], hip, up, 12 * S, f, 6 * S), P.at(kq[2], hip, up, swan ? 4 * S : 26 * S, f, swan ? 27 * S : 6 * S)];
      if (side !== kside) return null;
      const tf = P.at(kq[3], hip, f, (6 + 24 * ext) * S, up, (-26 + 30 * ext) * S);
      const ft = kq[2].set(foot.x + (tf.x - foot.x) * ext, foot.y + (tf.y - foot.y) * ext, foot.z + (tf.z - foot.z) * ext);
      const kn = P.at(kq[1], mid(kq[4], hip, ft), up, 4 * S * ext, f, 2 * S);
      return [kn, ft];
    };
  }

  // ---------- the Straw Hats ----------
  HATS.op_luffy = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#1d1a1e', col, { lift: 1.4, ry: 7.2 });
    for (const [a, b] of [[-1, -0.1], [1, -0.1], [-0.7, -0.7], [0.7, -0.7], [0, -1]]) {
      this.spike(this.at(q2, H, r, a * 6.6 * S, f, b * 6.6 * S, up, -0.5 * S), this.at(q3, Z0, r, a, f, b, up, -0.5), 1.6 * S, 4.2 * S, col('#1d1a1e'));
    }
    strawHat(this, H, f, up, r, S, col, team.main);
    this.axes(this.box, this.at(q1, H, f, 7.4 * S, up, -2.6 * S, r, -2.8 * S), r, up, f, 2.4 * S, 0.45 * S, 0.4 * S, col('#8a3a2a'));   // the scar under his eye
    // The open vest: bare chest down the middle, the X scar.
    const ch = u.body.pts[J.CHEST], pe = u.body.pts[J.PELVIS];
    this.axes(this.box, this.at(q4, mid(q3, ch, pe), f, 6.4 * S, up, 2.5 * S), r, up, f, 5 * S, 17 * S, 1.2 * S, col(PAL.skin));
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q4, ch, f, 7.3 * S, up, -1 * S), this.at(q5, Z0, r, 0.7, up, sd * 0.7), this.at(q6, Z0, r, -sd * 0.7, up, 0.7), f, 5.5 * S, 0.5 * S, 0.3 * S, col('#b8584a'));
    stretchArm(this, u, f, up, r, S, PAL.skin, 4.2);
    if (u.alive && u.casting > 0 && u.castSk && u.castSk.id === 'op_gatling') {
      // A blur of fists.
      for (let i = 0; i < 7; i++) {
        const sd = i % 2 ? 1 : -1, sh = this.at(q3, ch, r, sd * 6.4 * S, up, -2 * S);
        const fist = this.at(q4, ch, f, rnd(30, u.t.reach * 1.1) * S, r, rnd(-16, 16) * S, up, rnd(-10, 8) * S);
        this.seg(this.cyl, sh, fist, 2.2 * S, C(PAL.skin));
        this.ball(this.sph, fist, 3.8 * S, C(PAL.skin));
      }
    }
    if (u.alive && u.op_g2 > wtime()) for (let i = 0; i < 3; i++) this.ball(this.puff, this.at(q3, ch, f, rnd(-8, 8) * S, r, rnd(-9, 9) * S, up, rnd(-14, 12) * S), rnd(3, 6) * S, C('#ffd0d8'));
    if (u.alive && u.op_spent > wtime() && Math.random() < 0.3) this.ball(this.puff, this.at(q3, H, up, 10 * S), 3 * S, C('#f4f4f4'));
  };
  HATS.op_luffyg4 = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#1d1a1e', col, { lift: 1, ry: 8 });
    for (const [a, b] of [[-0.8, 0], [0.8, 0], [-0.4, -0.6], [0.4, -0.6], [0, -0.9]]) this.spike(this.at(q2, H, r, a * 6 * S, f, b * 6 * S, up, 4 * S), this.at(q3, Z0, r, a * 0.5, f, b * 0.6 - 0.2, up, 1), 2 * S, 7 * S, col('#1d1a1e'));
    const ch = u.body.pts[J.CHEST];
    // The straw hat hangs on his back.
    const back = this.at(q4, ch, f, -8.6 * S, up, 1 * S);
    this.axes(this.cyl, back, r, f, up, 12 * S, 0.8 * S, 12 * S, col(STRAW));
    this.axes(this.cyl, this.at(q5, back, f, -2.4 * S), r, f, up, 7 * S, 4 * S, 7 * S, col(STRAW));
    this.axes(this.cyl, this.at(q5, back, f, -1.2 * S), r, f, up, 7.2 * S, 1.4 * S, 7.2 * S, col(team.main));
    for (const sd of [-1, 1]) this.ball(this.sph, this.at(q5, ch, r, sd * 8 * S, up, 1 * S), 5 * S, col('#2a2226'));   // Haki shoulders
    if (u.alive) for (let i = 0; i < 2; i++) this.ball(this.puff, this.at(q5, ch, r, (Math.random() < 0.5 ? -1 : 1) * 9 * S, up, rnd(4, 14) * S, f, rnd(-4, 4) * S), rnd(4, 7) * S, C('#f4f4f4'));
    stretchArm(this, u, f, up, r, S, '#2a2226', 7);
    if (u.alive && u.casting > 0 && u.castSk && u.castSk.id === 'op_konggun') {
      // The fist pulled back inside the arm, swelling.
      const k = Math.min(1, u.castT / 0.45);
      this.ball(this.sph, this.at(q5, ch, f, -10 * S, r, 9 * S, up, 2 * S), (5 + 6 * k) * S, col('#2a2226'));
    }
  };
  HATS.op_zoro = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#5aa84a', col, { ry: 6.2, lift: 1.6 });
    for (let k = 0; k < 3; k++) this.ball(this.sph, this.at(q1, H, r, -8.2 * S, up, (-1.5 - k * 1.3) * S, f, -0.5 * S), 0.6 * S, C(GOLD));
    const B = u.body.pts, pe = B[J.PELVIS];
    this.seg(this.cyl, this.at(q1, pe, up, 0.5 * S), this.at(q2, pe, up, 8 * S), 7.5 * S, col('#2f6a3a'));   // the haramaki
    armband(this, u, up, r, S, col, team.main);   // the bandana, tied round his arm
    katana(this, B[J.LHAND], B[J.LELB], S, '#f4f4f0', GOLD);   // Wado Ichimonji
    // The third sword, in his teeth.
    this.seg(this.cyl, this.at(q1, H, f, 8.3 * S, up, -3 * S, r, -6 * S), this.at(q2, H, f, 8.3 * S, up, -3 * S, r, 1 * S), 0.9 * S, C('#2a2a3a'));
    this.axes(this.box, this.at(q1, H, f, 8.3 * S, up, -3 * S, r, 14 * S), r, up, f, 26 * S, 1.8 * S, 0.5 * S, C(STEEL));
    if (u.alive && u.op_asura > wtime()) {
      // Asura: three faces, nine swords.
      for (const sd of [-1, 1]) {
        this.ball(this.ghostS, this.at(q1, H, r, sd * 11 * S, f, -2 * S), 7 * S, C('#3a2a4a'));
        for (const lift of [6, -6]) {
          const sh = this.at(q2, u.body.pts[J.CHEST], r, sd * 9 * S, up, lift * 0.3 * S);
          const hn = this.at(q3, sh, r, sd * 14 * S, up, lift * S, f, 8 * S);
          this.seg(this.ghostC, sh, hn, 2.6 * S, C('#3a2a4a'));
          this.seg(this.ghostC, hn, this.at(q4, hn, f, 26 * S, up, lift * 0.5 * S), 1 * S, C('#c9b0ff'));
        }
      }
    }
  };
  WEAPONS.op_katana = function (u, side, col, h, d, X, Z, along) {
    this.seg(this.cyl, along(q1, -4), along(q2, 1), 0.9 * u.S, C('#8a1a2a'));
    this.ball(this.sph, along(q1, 1.5), 1.5 * u.S, C(GOLD));
    this.axes(this.box, along(q1, 16), X, d, Z, 0.5 * u.S, 28 * u.S, 1.8 * u.S, col(STEEL));
  };
  // Sanji: black suit, hands in his pockets, one eye under his hair, a curly eyebrow, a cigarette.
  BODIES.op_sanji = function (u, f, up, r, S, team0, col) {
    const team = TEAM[u.home], fire = u.alive && u.op_fire > wtime();
    const { ch, hd } = person(this, u, f, up, r, S, team, col, { torso: '#1d1d24', limbs: '#1d1d24', legs: '#1d1d24', boot: '#0e0e12', pockets: true, noEyes: true,
      legPose: kickLegs(this, u, f, up, r, S), shin: fire ? '#ff7a2a' : null });
    const H = q8.copy(hd), C2 = q7.copy(ch);
    this.axes(this.box, this.at(q1, C2, f, 6.6 * S, up, -1 * S), r, up, f, 3.6 * S, 10 * S, 1 * S, col('#5a8ad8'));   // shirt
    this.axes(this.box, this.at(q1, C2, f, 7.2 * S, up, -2 * S), r, up, f, 1.6 * S, 9 * S, 0.6 * S, col(team.main));   // tie
    hair(this, H, f, up, r, S, '#f2d16b', col, { ry: 6.8, lift: 1.4 });
    this.axes(this.sph, this.at(q1, H, f, 6.4 * S, up, 1.2 * S, r, -3 * S), r, up, f, 3.6 * S, 5 * S, 2.2 * S, col('#f2d16b'));   // the fringe over his left eye
    const dazed = u.alive && u.daze > 0;
    this.ball(dazed ? this.gsph : this.sph, this.at(q1, H, f, 7.6 * S, up, -0.2 * S, r, 2.7 * S), (dazed ? 2 : u.alive ? 1.3 : 0.6) * S, C(dazed ? '#ff5fa8' : INK));
    if (dazed) this.billboard(this.hearts, this.at(q1, H, _Y, 16 * S), 10 * S, C('#ffffff'));
    this.axes(this.torus, this.at(q1, H, f, 7.4 * S, up, 2.6 * S, r, 2.7 * S), f, up, r, 1.2 * S, 1.2 * S, 1.2 * S, C('#c9a83a'));   // the curl
    this.ball(this.sph, this.at(q1, H, f, 7 * S, up, -6 * S), 1.4 * S, col('#e8c060'));   // goatee
    const cig = this.at(q2, H, f, 8.6 * S, up, -3.4 * S, r, 1.5 * S);
    this.seg(this.cyl, cig, this.at(q3, cig, f, 4 * S, r, 1 * S), 0.45 * S, C('#f4f4f0'));
    this.ball(this.gsph, this.at(q3, cig, f, 4.2 * S, r, 1.05 * S), 0.6 * S, C('#ff7a3a'));
    if (u.alive && Math.random() < 0.15) this.ball(this.puff, this.at(q3, cig, f, 5 * S, up, rnd(2, 8) * S), rnd(1.5, 3) * S, C('#e8e8ec'));
    if (fire) for (let i = 0; i < 3; i++) {
      const ft = u.body.pts[Math.random() < 0.5 ? J.RFOOT : J.LFOOT];
      this.ball(this.gsph, q3.set(ft.x + rnd(-3, 3) * S, ft.y + rnd(0, 12) * S, ft.z + rnd(-3, 3) * S), rnd(1.5, 3) * S, C(Math.random() < 0.5 ? '#ffd166' : '#f2622e'));
    }
  };
  HATS.op_nami = function (u, H, f, up, r, S, team, col) {
    const hx = '#f08a2a';
    hair(this, H, f, up, r, S, hx, col, { ry: 7.4, lift: 1.4 });
    this.axes(this.sph, this.at(q1, H, f, -5 * S, up, -7 * S), r, up, f, 7.6 * S, 11 * S, 3.4 * S, col(hx));   // long hair down her back
    for (const sd of [-1, 1]) this.axes(this.sph, this.at(q1, H, r, sd * 7 * S, up, -4 * S, f, 1 * S), r, up, f, 2.4 * S, 7 * S, 3 * S, col(hx));
    const B = u.body.pts, ch = B[J.CHEST], pe = B[J.PELVIS];
    this.seg(this.cyl, this.at(q1, ch, up, -7 * S), this.at(q2, ch, up, -1 * S), 7.5 * S, col(team.main));   // top
    this.spike(this.at(q1, pe, up, -8 * S), up, 9.5 * S, 12 * S, col('#e8742a'));   // skirt
    this.ball(this.sph, B[J.LHAND], 3.5 * S, C('#9fd8ef'));   // the Log Pose
    if (u.key === 'op_mirage' && u.alive) this.ball(this.ghostS, ch, 13 * S, C('#ffe8c8'));
  };
  WEAPONS.op_climatact = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    for (let k = 0; k < 3; k++) this.seg(this.cyl, along(q1, -12 + k * 11), along(q2, -2 + k * 11), 1 * S, col('#3a6ad8'));
    for (const k of [-12, -1, 10, 21]) this.ball(this.sph, along(q1, k), 1.6 * S, col('#9fc8f0'));
    if (u.act === 'attack' || u.casting > 0) this.ball(this.gsph, along(q1, 24), 3 * S, C('#ffe14a'));
  };
  HATS.op_usopp = function (u, H, f, up, r, S, team, col) {
    const hx = '#1d1a1e';
    hair(this, H, f, up, r, S, hx, col, { ry: 8, rx: 9.4, lift: 0.8 });
    for (const [a, b] of [[-1, -0.3], [1, -0.3], [-0.6, -0.9], [0.6, -0.9], [0, -1.1]]) this.ball(this.sph, this.at(q1, H, r, a * 7 * S, f, b * 6 * S, up, -2 * S), 4 * S, col(hx));
    this.axes(this.cyl, this.at(q1, H, up, 4.4 * S), r, up, f, 8.9 * S, 2.6 * S, 8.9 * S, col(team.main));   // bandana
    this.ball(this.sph, this.at(q1, H, f, -8.6 * S, up, 3.6 * S), 2 * S, col(team.main));
    for (const sd of [-1, 1]) this.axes(this.cyl, this.at(q1, H, f, 7.4 * S, up, 4.2 * S, r, sd * 3 * S), r, f, up, 2.2 * S, 1.6 * S, 2.2 * S, C('#e8742a'));   // goggles
    this.spike(this.at(q1, H, f, 7 * S, up, -1 * S), f, 1.4 * S, 10 * S, col(PAL.skin));   // the nose
    this.axes(this.box, this.at(q1, u.body.pts[J.PELVIS], r, 8 * S, up, 1 * S), r, up, f, 3 * S, 7 * S, 6 * S, col('#c8a060'));   // satchel
  };
  // Kabuto, the slingshot: held in the left hand like a bow.
  WEAPONS.op_kabuto = function (u, side, col) {
    const B = u.body.pts, S = u.S, h = B[J.LHAND];
    this.weaponFrame(h, B[J.LELB]);
    const d = this.wd, Z = this.wz, wood = col('#7a4a26');
    this.seg(this.cyl, this.at(q1, h, d, -5 * S), this.at(q2, h, d, 2 * S), 1 * S, wood);
    const fork = this.at(q3, h, d, 2 * S);
    for (const sd of [-1, 1]) {
      const tip = this.at(q4, fork, d, 7 * S, Z, sd * 5 * S);
      this.seg(this.cyl, fork, tip, 0.8 * S, wood);
      const pull = u.act === 'attack' && u.actT < 0.8 ? B[J.RHAND] : this.at(q5, fork, d, 3 * S);
      this.seg(this.cyl, tip, pull, 0.3 * S, C('#c0302a'));
    }
  };
  // Chopper: a reindeer in a pink top hat (with a team band), antlers and a blue nose.
  function chopperHead(P, u, H, f, up, r, S, team, col, size, hatScale) {
    const fur = col(SKIN_OF[u.key] || FUR);
    P.ball(P.sph, H, size * S, fur);
    P.axes(P.sph, P.at(q1, H, f, (size - 1.4) * S, up, -2.6 * S), r, up, f, 4.4 * S, 3.4 * S, 3 * S, col('#e8c8a0'));   // muzzle
    P.ball(P.sph, P.at(q1, H, f, (size + 1.2) * S, up, -1.6 * S), 1.7 * S, C('#3a6ad8'));   // the blue nose
    eyes(P, u, H, f, up, r, S, size - 0.6, 3.2, 1.6, 1);
    const hs = hatScale * S, top = P.at(q2, H, up, (size - 1.5) * S, f, -1 * S);
    P.axes(P.cyl, top, r, up, f, 10 * hs, 0.9 * hs, 10 * hs, col('#f07ab0'));
    P.axes(P.cyl, P.at(q3, top, up, 5 * hs), r, up, f, 7 * hs, 10 * hs, 7 * hs, col('#f07ab0'));
    P.axes(P.cyl, P.at(q3, top, up, 1.4 * hs), r, up, f, 7.2 * hs, 1.8 * hs, 7.2 * hs, col(team.main));
    for (const sd of [-1, 1]) P.axes(P.box, P.at(q3, top, up, 5.5 * hs, f, 7.1 * hs), P.at(q4, Z0, r, 0.7, up, sd * 0.7), P.at(q5, Z0, r, -sd * 0.7, up, 0.7), f, 6 * hs, 1.2 * hs, 0.4 * hs, C('#ffffff'));
    // Antlers, out of the hat's sides.
    for (const sd of [-1, 1]) {
      const base = P.at(q3, top, r, sd * 7 * hs, up, 3 * hs);
      const tip = P.at(q4, base, r, sd * 7 * hs, up, 7 * hs);
      P.seg(P.cyl, base, tip, 0.9 * hs, col('#8a5a2a'));
      P.seg(P.cyl, P.at(q5, base, r, sd * 4 * hs, up, 3 * hs), P.at(q6, base, r, sd * 4 * hs, up, 8 * hs, f, 1 * hs), 0.7 * hs, col('#8a5a2a'));
      P.seg(P.cyl, tip, P.at(q5, tip, r, sd * 3 * hs, up, 2 * hs), 0.6 * hs, col('#8a5a2a'));
    }
  }
  HATS.op_chopper = function (u, H, f, up, r, S, team, col) { chopperHead(this, u, H, f, up, r, S, team, col, 10, 1); };
  HATS.op_chopperheavy = function (u, H, f, up, r, S, team, col) {
    chopperHead(this, u, H, f, up, r, S, team, col, 8, 0.5);
    this.ball(this.sph, this.at(q1, u.body.pts[J.CHEST], f, 3 * S, up, 1 * S), 8.5 * S, col('#b8865a'));   // a mane of fur
  };
  HATS.op_choppermonster = function (u, H, f, up, r, S, team, col) {
    chopperHead(this, u, H, f, up, r, S, team, col, 8.5, 0.35);
    const ch = u.body.pts[J.CHEST], pe = u.body.pts[J.PELVIS];
    for (let k = 0; k < 6; k++) {
      const t = k / 5, base = q1.set(ch.x + (pe.x - ch.x) * t, ch.y + (pe.y - ch.y) * t, ch.z + (pe.z - ch.z) * t);
      this.spike(this.at(q2, base, f, -6 * S), this.at(q3, Z0, f, -1, up, 0.5), 2.2 * S, 7 * S, col('#6a4022'));
    }
    if (u.alive) for (const sd of [-1, 1]) this.ball(this.gsph, this.at(q1, H, f, 7.8 * S, up, 1 * S, r, sd * 3.2 * S), 1.2 * S, C('#ff4d4d'));
  };
  // Brook: a skeleton with a magnificent afro, a top hat and a cane sword.
  HATS.op_brook = function (u, H, f, up, r, S, team, col) {
    this.ball(this.sph, this.at(q1, H, up, 5 * S, f, -2.5 * S), 11 * S, col('#121014'));   // the afro
    const top = this.at(q2, H, up, 13 * S, f, -1 * S);
    this.axes(this.cyl, top, r, up, f, 10 * S, 0.8 * S, 10 * S, col('#121014'));
    this.axes(this.cyl, this.at(q3, top, up, 6 * S), r, up, f, 6.5 * S, 12 * S, 6.5 * S, col('#121014'));
    this.axes(this.cyl, this.at(q3, top, up, 1.6 * S), r, up, f, 6.7 * S, 2 * S, 6.7 * S, col(team.main));
    for (const sd of [-1, 1]) this.ball(this.sph, this.at(q1, H, f, 6.6 * S, up, 0.6 * S, r, sd * 3 * S), 2.3 * S, C('#121014'));   // eye sockets
    if (u.alive) for (const sd of [-1, 1]) this.ball(this.gsph, this.at(q1, H, f, 7.8 * S, up, 0.6 * S, r, sd * 3 * S), 0.5 * S, C('#ffffff'));
    this.ball(this.sph, this.at(q1, H, f, 7.6 * S, up, -2 * S), 0.9 * S, C('#121014'));
    this.axes(this.box, this.at(q1, H, f, 7 * S, up, -4.6 * S), r, up, f, 6 * S, 2.4 * S, 1.6 * S, col('#f6f0e2'));   // teeth
    for (const o of [-1.8, 0, 1.8]) this.axes(this.box, this.at(q1, H, f, 7.85 * S, up, -4.6 * S, r, o * S), r, up, f, 0.25 * S, 2.4 * S, 0.2 * S, C('#8a8478'));
    this.axes(this.sph, this.at(q1, u.body.pts[J.CHEST], f, 6.6 * S, up, 1.5 * S), r, up, f, 3 * S, 3 * S, 1.6 * S, C('#e8b830'));   // cravat
    if (u.alive && u.castPose === 'op_violin' && u.casting > 0) {
      const sh = this.at(q3, u.body.pts[J.CHEST], r, -6 * S, up, 1 * S, f, 4 * S);
      this.axes(this.sph, sh, r, up, f, 4 * S, 6 * S, 1.6 * S, C('#8a4a1a'));
      this.seg(this.cyl, this.at(q4, sh, up, 5 * S), this.at(q5, sh, up, 13 * S, f, 3 * S), 0.6 * S, C('#2a1a12'));
    }
  };
  WEAPONS.op_canesword = function (u, side, col, h, d, X, Z, along) {
    this.ball(this.sph, along(q1, -3), 1.6 * u.S, C('#121014'));
    this.seg(this.cyl, along(q1, -3), along(q2, 1), 1 * u.S, C('#121014'));
    this.axes(this.box, along(q1, 15), X, d, Z, 0.4 * u.S, 26 * u.S, 1 * u.S, col(u.casting > 0 && u.castSk && u.castSk.id === 'op_soulsolid' ? '#bfe9ff' : STEEL));
  };

  // ---------- the Grand Line ----------
  // Buggy: a body that comes apart, a red nose, blue hair, a captain's hat.
  BODIES.op_buggy = function (u, f, up, r, S, team0, col) {
    const team = TEAM[u.home], t = wtime();
    const fest = u.alive && u.op_festT > 0, split = u.alive && !fest && t - (u.op_split || -9) < 0.5;
    let off = null;
    if (fest) {
      // The Chop-Chop Festival: every piece flying round in a ring.
      const parts = ['head', 'chest', 'larm', 'rarm', 'lleg', 'rleg'];
      off = part => { const i = parts.indexOf(part === 'pelvis' ? 'chest' : part); if (i < 0) return null; const a = t * 9 + i * TAU / parts.length, R0 = 26 * S; return q6.set(Math.cos(a) * R0, (i % 2 ? 6 : -2) * S + Math.sin(t * 7 + i) * 4 * S, Math.sin(a) * R0); };
    } else if (split) {
      const k = 1 - (t - u.op_split) / 0.5;
      off = part => part === 'head' ? this.at(q6, Z0, up, 12 * S * k) : part === 'chest' ? this.at(q6, Z0, up, 6 * S * k) : part === 'larm' ? this.at(q6, Z0, r, -9 * S * k) : part === 'rarm' ? this.at(q6, Z0, r, 9 * S * k) : null;
    }
    const noHand = u.op_handOff > t ? 1 : 0;
    const { pe, ch, hd } = person(this, u, f, up, r, S, team, col, { torso: '#5a3a7a', limbs: '#5a3a7a', legs: '#f0e8d8', boot: '#3a2a22', head: '#f8f0ea', belt: true, off, noHand });
    const H = q8.copy(hd), C2 = q7.copy(ch);
    this.ball(this.sph, this.at(q1, H, f, 8 * S, up, -1.6 * S), 2.6 * S, C('#e8242a'));   // the nose
    this.axes(this.box, this.at(q1, H, f, 7.2 * S, up, -4.4 * S), r, up, f, 4.4 * S, 1.2 * S, 1 * S, C('#c02a3a'));
    this.axes(this.dome, this.at(q1, H, up, 0.6 * S), r, up, f, 8.7 * S, 7 * S, 8.7 * S, col('#4fa8e0'));
    this.seg(this.cyl, this.at(q1, H, f, -7 * S, up, 1 * S), this.at(q2, H, f, -9 * S, up, -14 * S), 2 * S, col('#4fa8e0'));   // ponytail
    this.axes(this.cyl, this.at(q1, H, up, 5 * S), r, up, f, 12 * S, 0.8 * S, 9 * S, col('#2a2236'));
    this.axes(this.cyl, this.at(q1, H, up, 8 * S), r, up, f, 7.5 * S, 6 * S, 7.5 * S, col('#2a2236'));
    this.axes(this.cyl, this.at(q1, H, up, 6.4 * S), r, up, f, 7.7 * S, 1.6 * S, 7.7 * S, col(team.main));
    this.ball(this.sph, this.at(q1, H, up, 8.5 * S, f, 7.4 * S), 1.8 * S, C('#f4f4f0'));   // jolly roger
    this.axes(this.torus, this.at(q1, C2, up, 4.5 * S), r, up, f, 6.4 * S, 5 * S, 6.4 * S, col('#e8c040'));   // scarf
    if (!noHand) {
      // Knives between the fingers of his left hand too.
      const h = u.body.pts[J.LHAND];
      for (const a of [-0.5, 0, 0.5]) this.axes(this.box, this.at(q1, h, f, 5 * S, r, a * 4 * S, up, 1 * S), r, up, this.at(q2, Z0, f, 1, r, a), 0.4 * S, 1.4 * S, 8 * S, C(STEEL));
    }
  };
  WEAPONS.op_knives = function (u, side, col, h, d, X, Z, along) {
    if (u.op_handOff > wtime()) return;
    for (const a of [-1, 0, 1]) this.axes(this.box, this.at(q1, h, d, 6 * u.S, Z, a * 2.4 * u.S), X, d, Z, 0.4 * u.S, 9 * u.S, 1.4 * u.S, col(STEEL));
  };
  // Mr. 2 Bon Clay: ballet, a big chin, swans on his back.
  BODIES.op_bonclay = function (u, f, up, r, S, team0, col) {
    const team = TEAM[u.home];
    const { ch, hd } = person(this, u, f, up, r, S, team, col, { torso: '#f4eaf0', limbs: '#f4eaf0', legs: '#f2a8c8', boot: '#f4f4f4', belt: true, legPose: kickLegs(this, u, f, up, r, S) });
    const H = q8.copy(hd), C2 = q7.copy(ch);
    hair(this, H, f, up, r, S, '#1d1a1e', col, { ry: 7, lift: 1.6 });
    for (const sd of [-1, 1]) this.ball(this.sph, this.at(q1, H, up, 8 * S, r, sd * 4 * S, f, -2 * S), 3 * S, col('#1d1a1e'));   // buns
    this.axes(this.sph, this.at(q1, H, f, 4.8 * S, up, -7 * S), r, up, f, 4.6 * S, 4 * S, 4.6 * S, col(PAL.skin));   // the chin
    this.axes(this.box, this.at(q1, H, f, 7.4 * S, up, -4 * S), r, up, f, 4 * S, 1.3 * S, 1 * S, C('#3a6ad8'));   // lipstick
    for (const sd of [-1, 1]) {
      // The swans, necks curving up from his shoulders, bow ties in team colours.
      const b = this.at(q1, C2, r, sd * 5 * S, f, -6 * S, up, 2 * S), n1 = this.at(q2, b, up, 9 * S, f, -3 * S), n2 = this.at(q3, n1, up, 6 * S, f, 3 * S);
      this.seg(this.cyl, b, n1, 1.4 * S, col('#ffffff'));
      this.seg(this.cyl, n1, n2, 1.3 * S, col('#ffffff'));
      this.ball(this.sph, n2, 2 * S, col('#ffffff'));
      this.spike(this.at(q4, n2, f, 1.5 * S), f, 0.8 * S, 3 * S, C('#f0a030'));
      this.ball(this.sph, this.at(q4, n1, f, 0.5 * S), 1.6 * S, col(team.main));
    }
  };
  HATS.op_foxy = function (u, H, f, up, r, S, team, col) {
    for (const sd of [-1, 1]) this.axes(this.sph, this.at(q1, H, up, 7 * S, r, sd * 4.4 * S, f, -1 * S), r, up, f, 5.6 * S, 7 * S, 7 * S, col('#e86a2a'));   // the split pompadour
    this.axes(this.sph, this.at(q1, H, f, 4 * S, up, -6 * S), r, up, f, 4.6 * S, 5 * S, 4 * S, col(PAL.skin));   // long chin
    this.spike(this.at(q1, H, f, 7.4 * S, up, -1 * S), f, 1.5 * S, 5 * S, col(PAL.skin));
    this.axes(this.box, this.at(q1, u.body.pts[J.CHEST], f, 6.8 * S, up, 1 * S), r, up, f, 4 * S, 4 * S, 1 * S, col(team.main));
    if (u.alive && u.stun > 0 && u.op_sulk > wtime() - 1.4) this.ball(this.puff, this.at(q2, H, up, 14 * S), 7 * S, C('#5a5a7a'));
  };
  HATS.op_wapol = function (u, H, f, up, r, S, team, col) {
    // A crown with white fur round it, a pale face and an iron jaw.
    this.axes(this.cyl, this.at(q1, H, up, 6 * S), r, up, f, 8 * S, 2.4 * S, 8 * S, col('#f4f0e8'));
    this.axes(this.cyl, this.at(q1, H, up, 9 * S), r, up, f, 6.4 * S, 5 * S, 6.4 * S, col(GOLD));
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; this.spike(this.at(q2, H, up, 11 * S, r, Math.cos(a) * 5.5 * S, f, Math.sin(a) * 5.5 * S), up, 1.2 * S, 4 * S, col(GOLD)); }
    this.axes(this.box, this.at(q1, H, f, 6 * S, up, -5 * S), r, up, f, 12 * S, 6 * S, 7 * S, col('#8a929e'));   // the jaw
    for (let o = -4.5; o <= 4.5; o += 1.8) this.spike(this.at(q2, H, f, 9.6 * S, up, -2.4 * S, r, o * S), this.at(q3, Z0, up, -1, f, 0.2), 0.7 * S, 2 * S, C('#f6f0e2'));
    cape(this, u, f, up, r, S, col, team.main, 17, 30);
    if (u.op_full > wtime()) this.ball(this.sph, this.at(q1, u.body.pts[J.PELVIS], f, 6 * S, up, 5 * S), 9 * S, col('#e8d8b8'));
  };
  // Enel: long earlobes, a white head cloth, and the ring of drums on his back.
  HATS.op_enel = function (u, H, f, up, r, S, team, col) {
    this.axes(this.dome, this.at(q1, H, up, 1 * S), r, up, f, 8.8 * S, 7.4 * S, 8.8 * S, col('#f4f4f0'));
    this.seg(this.cyl, this.at(q1, H, f, -7 * S, up, 1 * S), this.at(q2, H, f, -9 * S, up, -8 * S), 1.6 * S, col('#f4f4f0'));
    for (const sd of [-1, 1]) this.axes(this.sph, this.at(q1, H, r, sd * 8.2 * S, up, -5 * S), r, up, f, 1.6 * S, 4.4 * S, 1.6 * S, col(SKIN_OF.op_enel));
    const ch = u.body.pts[J.CHEST], c = this.at(q3, ch, f, -10 * S, up, 4 * S), R0 = 14 * S;
    for (let k = 0; k < 8; k++) {
      const a0 = k / 8 * TAU, a1 = (k + 1) / 8 * TAU;
      this.seg(this.cyl, this.at(q4, c, r, Math.cos(a0) * R0, up, Math.sin(a0) * R0), this.at(q5, c, r, Math.cos(a1) * R0, up, Math.sin(a1) * R0), 0.9 * S, col('#c9963c'));
    }
    for (let k = 0; k < 4; k++) {
      const a = (k + 0.5) / 4 * TAU, p = this.at(q4, c, r, Math.cos(a) * R0, up, Math.sin(a) * R0);
      this.axes(this.cyl, p, r, f, up, 3.4 * S, 2.6 * S, 3.4 * S, col('#d8482a'));
      this.axes(this.cyl, this.at(q5, p, f, -1.4 * S), r, f, up, 2.4 * S, 0.3 * S, 2.4 * S, col(team.main));
    }
    if (u.alive && Math.random() < 0.25) this.ball(this.gsph, this.at(q4, c, r, rnd(-R0, R0), up, rnd(-R0, R0)), rnd(1, 2) * S, C('#bfeaff'));
  };
  WEAPONS.op_enelstaff = function (u, side, col, h, d, X, Z, along) {
    this.seg(this.cyl, along(q1, -18), along(q2, 26), 1 * u.S, col(GOLD));
    if (u.act === 'attack' || u.casting > 0) this.ball(this.gsph, along(q1, 27), 2.6 * u.S, C('#bfeaff'));
  };
  // Gecko Moria: spiky hair like horns, a grin, a fur collar and a cape.
  HATS.op_moria = function (u, H, f, up, r, S, team, col) {
    const hx = '#3a2a5a';
    hair(this, H, f, up, r, S, hx, col, { ry: 6.4, lift: 1.6 });
    for (const [a, b, c] of [[-0.5, 0.2, 1], [0.5, 0.2, 1], [-0.9, -0.3, 0.6], [0.9, -0.3, 0.6], [0, -0.6, 0.9]]) this.spike(this.at(q1, H, r, a * 6 * S, f, b * 6 * S, up, 5 * S), this.at(q2, Z0, r, a * 0.6, f, b - 0.3, up, c), 2.2 * S, 9 * S, col(hx));
    for (const sd of [-1, 1]) this.spike(this.at(q1, H, r, sd * 7.6 * S, up, 1 * S), this.at(q2, Z0, r, sd, up, 0.6), 1.4 * S, 4 * S, col(SKIN_OF.op_moria));   // pointed ears
    this.axes(this.box, this.at(q1, H, f, 7 * S, up, -3.8 * S), r, up, f, 8 * S, 2.6 * S, 2 * S, C('#f6f0e2'));   // the grin
    for (let o = -3; o <= 3; o += 1.5) this.axes(this.box, this.at(q1, H, f, 8.05 * S, up, -3.8 * S, r, o * S), r, up, f, 0.22 * S, 2.6 * S, 0.2 * S, C('#8a8478'));
    const ch = u.body.pts[J.CHEST];
    for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; this.ball(this.sph, this.at(q1, ch, up, 3 * S, r, Math.cos(a) * 7 * S, f, Math.sin(a) * 6 * S - 1 * S), 3.4 * S, col('#d8c8a8')); }
    cape(this, u, f, up, r, S, col, team.main, 18, 30);
    if (u.alive && u.op_asgard > wtime()) for (let i = 0; i < 3; i++) this.ball(this.ghostS, this.at(q1, ch, f, rnd(-10, 10) * S, r, rnd(-14, 14) * S, up, rnd(-20, 14) * S), rnd(6, 10) * S, C('#2a1a3a'));
  };
  WEAPONS.op_scissors = function (u, side, col, h, d, X, Z, along) {
    const S = u.S, open = u.act === 'attack' ? Math.sin(Math.min(1, u.actT * 2) * PI) * 0.35 : 0.1;
    for (const sd of [-1, 1]) {
      this.axes(this.cyl, this.at(q1, h, Z, sd * 2.2 * S), X, Z, d, 2 * S, 0.6 * S, 2 * S, col('#2a2236'));
      const dir = this.at(q2, Z0, d, 1, Z, sd * open).normalize(), side2 = q3.crossVectors(dir, X).normalize();
      this.axes(this.box, this.at(q4, h, dir, 17 * S, Z, sd * 0.6 * S), X, dir, side2, 0.6 * S, 30 * S, 2.6 * S, col(STEEL));
    }
  };
  // Absalom: a lion's mane and jaw, a white coat, a bazooka arm. Invisible, he's a shimmer in the air.
  BODIES.op_absalom = function (u, f, up, r, S, team0, col) {
    const team = TEAM[u.home], vis = !u.alive || !u.hidden;
    const { ch, hd } = person(this, u, f, up, r, S, team, col, { torso: '#f0ece4', limbs: '#f0ece4', legs: '#e0dcd4', boot: '#3a2a22', ghost: vis ? null : '#dff0ff', noEyes: !vis });
    if (!vis) { if (Math.random() < 0.3) this.ball(this.gsph, q1.set(ch.x + rnd(-8, 8) * S, ch.y + rnd(-14, 14) * S, ch.z + rnd(-8, 8) * S), 0.8 * S, C(team.light)); return; }
    const H = q8.copy(hd), C2 = q7.copy(ch);
    this.ball(this.sph, this.at(q1, H, f, -2 * S, up, 0.5 * S), 10.5 * S, col('#c8925a'));   // mane
    this.axes(this.sph, this.at(q1, H, f, 7 * S, up, -4 * S), r, up, f, 5 * S, 3 * S, 4.4 * S, col('#e8c8a0'));   // jaw
    for (let o = -3; o <= 3; o += 1.5) this.spike(this.at(q2, H, f, 10.6 * S, up, -2.8 * S, r, o * S), this.at(q3, Z0, up, 1, f, 0.2), 0.6 * S, 1.8 * S, C('#f6f0e2'));
    eyes(this, u, H, f, up, r, S, 7.8, 2.7, 1.3, 1.4);
    this.axes(this.box, this.at(q1, C2, f, 7 * S, up, -2 * S), r, up, f, 1.6 * S, 9 * S, 0.6 * S, col(team.main));   // tie
    const h = u.body.pts[J.RHAND], e = u.body.pts[J.RELB];
    this.seg(this.cyl, e, this.at(q2, h, q3.set(h.x - e.x, h.y - e.y, h.z - e.z).normalize(), 6 * S), 3.4 * S, col('#5a5f68'));   // the bazooka
  };
  // Moria's Doppelman: his shadow, standing up on its own.
  BODIES.op_shadow = function (u, f, up, r, S, team0, col) {
    const team = TEAM[u.home];
    const { hd } = person(this, u, f, up, r, S, team, col, { ghost: '#140e1c', noEyes: true });
    if (u.alive) for (const sd of [-1, 1]) this.ball(this.gsph, this.at(q1, hd, f, 7.6 * S, up, 0.5 * S, r, sd * 3 * S), 1.4 * S, C('#c9b0ff'));
    for (const [a, b] of [[-0.5, 0], [0.5, 0], [0, -0.6]]) this.spike(this.at(q1, hd, r, a * 6 * S, f, b * 6 * S, up, 5 * S), this.at(q2, Z0, r, a * 0.6, f, b - 0.3, up, 1), 2 * S, 8 * S, C('#1a1424'));
    this.axes(this.gtorus, q1.set(u.P.x, groundH(u.P.x, u.P.z) + 1, u.P.z), _X, _Y, _Z, 12 * S, 12 * S, 12 * S, C(team.main));
  };
  // Perona: pink twin-drill hair, a little crown, a gothic dress, hollows floating round her.
  HATS.op_perona = function (u, H, f, up, r, S, team, col) {
    const hx = '#f48ac8';
    hair(this, H, f, up, r, S, hx, col, { ry: 7.6, lift: 1.4 });
    for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) this.ball(this.sph, this.at(q1, H, r, sd * (9 + k * 0.6) * S, up, (-2 - k * 3.4) * S, f, -2 * S), (3.4 - k * 0.5) * S, col(hx));
    this.axes(this.cyl, this.at(q1, H, up, 8 * S, f, 1 * S), r, up, f, 3.6 * S, 2 * S, 3.6 * S, col(GOLD));
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU; this.spike(this.at(q2, H, up, 9 * S, f, 1 * S + Math.sin(a) * 3.4 * S, r, Math.cos(a) * 3.4 * S), up, 0.7 * S, 2.2 * S, col(GOLD)); }
    const pe = u.body.pts[J.PELVIS];
    this.spike(this.at(q1, pe, up, -9 * S), up, 10 * S, 12 * S, col('#1d1820'));
    this.axes(this.cyl, this.at(q1, pe, up, -8.6 * S), r, up, f, 10.4 * S, 1.4 * S, 10.4 * S, col('#f48ac8'));
    if (u.alive) for (let k = 0; k < 2; k++) {
      const a = wtime() * 2 + k * PI + u.id, p = this.at(q2, H, r, Math.cos(a) * 16 * S, f, Math.sin(a) * 16 * S, up, (4 + Math.sin(a * 2) * 3) * S);
      this.ball(this.gsph, p, 3 * S, C('#ffffff'));
      for (const sd of [-1, 1]) this.ball(this.sph, this.at(q3, p, f, 2.4 * S, up, 0.6 * S, r, sd * 1 * S), 0.5 * S, C(INK));
    }
  };
  // Magellan: a horned hood, a heavy dark uniform. The Venom Demon: a purple aura.
  HATS.op_magellan = function (u, H, f, up, r, S, team, col) {
    this.axes(this.dome, this.at(q1, H, up, 0.4 * S, f, -0.6 * S), r, up, f, 9.2 * S, 8.4 * S, 9.4 * S, col('#2a2028'));
    for (const sd of [-1, 1]) {
      const b = this.at(q1, H, r, sd * 6 * S, up, 6 * S);
      this.spike(b, this.at(q2, Z0, r, sd * 0.6, up, 1, f, 0.15), 2.2 * S, 7 * S, col('#e8dcc0'));
      this.spike(this.at(q3, b, r, sd * 2.4 * S, up, 5.8 * S, f, 1 * S), this.at(q2, Z0, r, -sd * 0.3, up, 1, f, 0.3), 1.2 * S, 4 * S, col('#e8dcc0'));
    }
    eyes(this, u, H, f, up, r, S, 7.6, 2.8, 1.3, 0.2, u.op_demon > wtime() ? '#c07ae8' : INK);
    const ch = u.body.pts[J.CHEST];
    for (const sd of [-1, 1]) this.axes(this.sph, this.at(q1, ch, r, sd * 7.6 * S, up, 1.6 * S), r, up, f, 4 * S, 1.6 * S, 4 * S, col(team.main));   // epaulettes
    if (u.alive && u.op_demon > wtime()) {
      this.ball(this.ghostS, mid(q1, ch, u.body.pts[J.PELVIS]), 26 * S, C('#7a2aa8'));
      for (let i = 0; i < 2; i++) this.ball(this.gsph, q2.set(ch.x + rnd(-20, 20) * S, ch.y + rnd(-20, 20) * S, ch.z + rnd(-20, 20) * S), rnd(1.5, 3) * S, C('#c07ae8'));
    }
  };
  // Admiral Kizaru: yellow pinstripe suit, sunglasses, the Marine coat of Justice over his shoulders.
  HATS.op_kizaru = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#1d1a1e', col, { ry: 6.8, lift: 1.4 });
    for (const sd of [-1, 1]) this.axes(this.sph, this.at(q1, H, f, 7.6 * S, up, 0.4 * S, r, sd * 2.9 * S), r, up, f, 2.4 * S, 1.6 * S, 0.8 * S, C('#5a4a1a'));
    this.axes(this.box, this.at(q1, H, f, 8 * S, up, 0.8 * S), r, up, f, 7 * S, 0.4 * S, 0.4 * S, C(GOLD));
    const ch = u.body.pts[J.CHEST];
    for (const sd of [-1, 1]) this.ball(this.sph, this.at(q1, ch, r, sd * 7 * S, up, 1 * S), 4.4 * S, col('#f4f4f0'));
    cape(this, u, f, up, r, S, col, '#f4f4f0', 17, 32);
    this.axes(this.box, this.at(q1, ch, f, -8.3 * S, up, -6 * S), r, up, f, 10 * S, 4 * S, 0.6 * S, C('#3a4a8a'));   // JUSTICE
    this.axes(this.box, this.at(q1, ch, f, 6.9 * S, up, -2 * S), r, up, f, 1.6 * S, 9 * S, 0.6 * S, col(team.main));   // tie
    if (u.alive && u.casting > 0 && u.castSk && u.castSk.id === 'op_murakumo') {
      const h = u.body.pts[J.RHAND];
      this.weaponFrame(h, u.body.pts[J.RELB]);
      this.seg(this.gcyl, h, this.at(q2, h, this.wd, 46 * S), 1.6 * S, C('#fff3a0'));
    }
    if (u.alive && u.act === 'attack') this.ball(this.gsph, u.body.pts[J.LHAND], 1.6 * S, C('#fff3a0'));
  };
  // Emporio Ivankov: a giant head, a purple afro, a crown, a cape.
  HATS.op_ivankov = function (u, H, f, up, r, S, team, col) {
    const c = this.at(q8, H, up, 4 * S);
    this.ball(this.sph, c, 12 * S, col(PAL.skin));
    this.ball(this.sph, this.at(q1, c, up, 10 * S, f, -3 * S), 13 * S, col('#8a3ab8'));
    this.axes(this.cyl, this.at(q1, c, up, 21 * S), r, up, f, 5 * S, 4 * S, 5 * S, col(GOLD));
    for (const sd of [-1, 1]) {
      this.axes(this.sph, this.at(q1, c, f, 10.6 * S, up, 2 * S, r, sd * 4 * S), r, up, f, 3 * S, 1.8 * S, 1.2 * S, C('#5fa8e8'));   // eye shadow
      this.ball(this.sph, this.at(q1, c, f, 11.4 * S, up, 1.6 * S, r, sd * 4 * S), (u.alive ? 1.4 : 0.6) * S, C(INK));
    }
    this.axes(this.sph, this.at(q1, c, f, 10.6 * S, up, -5 * S), r, up, f, 4 * S, 2 * S, 1.6 * S, C('#d8243a'));   // lips
    cape(this, u, f, up, r, S, col, team.main, 18, 30);
  };
  // Sir Crocodile: slicked hair, the scar, a cigar, a fur collar and a golden hook.
  HATS.op_crocodile = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#1d1a1e', col, { ry: 6, lift: 1.6, back: 1.4 });
    this.axes(this.box, this.at(q1, H, f, 7.6 * S, up, -1.4 * S), r, up, f, 10 * S, 0.5 * S, 0.4 * S, col('#c89a7a'));   // the stitched scar
    const cig = this.at(q2, H, f, 8 * S, up, -3.6 * S, r, -1.5 * S);
    this.seg(this.cyl, cig, this.at(q3, cig, f, 5 * S, r, -1 * S), 0.8 * S, C('#6a4022'));
    this.ball(this.gsph, this.at(q3, cig, f, 5.2 * S, r, -1.05 * S), 0.9 * S, C('#ff7a3a'));
    if (u.alive && Math.random() < 0.15) this.ball(this.puff, this.at(q3, cig, f, 6 * S, up, rnd(2, 8) * S), rnd(2, 3.5) * S, C('#e8e8ec'));
    const ch = u.body.pts[J.CHEST];
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; this.ball(this.sph, this.at(q1, ch, up, 3 * S, r, Math.cos(a) * 6.6 * S, f, Math.sin(a) * 5.6 * S - 1.4 * S), 3 * S, col('#e0d0b0')); }
    this.axes(this.sph, this.at(q1, ch, f, 6.4 * S, up, 1 * S), r, up, f, 3.2 * S, 3.6 * S, 1.6 * S, col(team.main));   // cravat
    cape(this, u, f, up, r, S, col, '#2a2a3a', 16, 34);
    if (u.alive && u.casting > 0 && u.castSk && (u.castSk.id === 'op_sables' || u.castSk.id === 'op_spada')) for (let i = 0; i < 2; i++) this.ball(this.puff, u.body.pts[J.RHAND], rnd(3, 6) * S, C('#e8c98f'));
  };
  // His golden hook is on the left hand; the right hand dries people out.
  WEAPONS.op_hook = function (u) {
    const B = u.body.pts, S = u.S, h = B[J.LHAND];
    this.weaponFrame(h, B[J.LELB]);
    const d = this.wd, Z = this.wz, g = C(GOLD);
    const a = this.at(q1, h, d, 6 * S), b = this.at(q2, h, d, 11 * S, Z, 2 * S), c = this.at(q3, h, d, 10 * S, Z, 6 * S), e = this.at(q4, h, d, 6 * S, Z, 6.5 * S);
    this.seg(this.cyl, h, a, 1.6 * S, C('#3a3040'));
    this.seg(this.cyl, a, b, 0.9 * S, g); this.seg(this.cyl, b, c, 0.8 * S, g); this.seg(this.cyl, c, e, 0.6 * S, g);
  };
  HATS.op_marine = function (u, H, f, up, r, S, team, col) {
    this.axes(this.dome, this.at(q1, H, up, 2 * S), r, up, f, 8.8 * S, 6 * S, 8.8 * S, col('#f4f4f0'));
    this.axes(this.cyl, this.at(q1, H, up, 2.2 * S, f, 6 * S), r, up, f, 6 * S, 0.6 * S, 5 * S, col('#2a3a6a'));
    this.axes(this.cyl, this.at(q1, H, up, 3 * S), r, up, f, 8.9 * S, 1.2 * S, 8.9 * S, col('#2a3a6a'));
    this.spike(this.at(q1, u.body.pts[J.CHEST], f, 6.6 * S, up, 2 * S), this.at(q2, Z0, up, -1, f, 0.3), 2.6 * S, 6 * S, col(team.main));   // neckerchief
  };
  HATS.op_zombie = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, ['#3a2a22', '#5a4a3a', '#2a2a2a'][u.id % 3], col, { ry: 5.6, lift: 2.2 });
    for (let k = -1; k <= 1; k++) this.axes(this.box, this.at(q1, H, f, 7.6 * S, up, 3 * S, r, k * 2.2 * S), r, up, f, 0.4 * S, 3 * S, 0.3 * S, C('#2a2224'));
    this.axes(this.box, this.at(q1, H, f, 7.7 * S, up, 3 * S), r, up, f, 7 * S, 0.4 * S, 0.3 * S, C('#2a2224'));
    armband(this, u, up, r, S, col, team.main);
  };
  WEAPONS.op_cleaver = function (u, side, col, h, d, X, Z, along) {
    this.seg(this.cyl, along(q1, -3), along(q2, 3), 0.9 * u.S, C('#5a3a22'));
    this.axes(this.box, this.at(q1, h, d, 10 * u.S, Z, 2 * u.S), X, d, Z, 0.6 * u.S, 12 * u.S, 6 * u.S, col('#9aa3ad'));
  };

  // ---------- states that show on anyone: venom, slow motion, despair, sleep, stolen shadows ----------
  OVERLAYS.push(function (u, f, up, r, S) {
    if (!u.alive || u.vanished) return;
    const t = wtime(), H = u.body.pts[J.HEAD], ch = u.body.pts[J.CHEST];
    if (u.op_psn > t && Math.random() < 0.5) this.ball(this.gsph, q1.set(H.x + rnd(-6, 6) * S, H.y + rnd(6, 16) * S, H.z + rnd(-6, 6) * S), rnd(1, 2) * S, C(Math.random() < 0.5 ? '#b05ad8' : '#7fd65a'));
    if (u.op_noro > t) this.axes(this.gtorus, ch, _X, _Y, _Z, 12 * S, 12 * S, 12 * S, C('#ff9ad8'));
    if (u.op_despair > t) {
      this.ball(this.puff, q1.set(H.x, H.y + 14 * S, H.z), 8 * S, C('#3a3a5a'));
      if (Math.random() < 0.4) this.ball(this.gsph, q1.set(H.x + rnd(-6, 6), H.y + rnd(8, 18) * S, H.z + rnd(-6, 6)), 0.8 * S, C('#9fd8ff'));
    }
    if (u.op_sleep > t) for (let k = 0; k < 3; k++) { const a = (t * 0.8 + k / 3) % 1; this.ball(this.gsph, q1.set(H.x + a * 8 * S, H.y + (8 + a * 18) * S, H.z), (0.6 + a) * S, C('#ffffff')); }
    if (u.op_tears > t && Math.random() < 0.5) this.ball(this.puff, this.at(q1, H, f, 8 * S, up, -2 * S), 2.4 * S, C('#ff6a3a'));
    if (u.op_dry > t && Math.random() < 0.3) this.ball(this.puff, q1.set(ch.x + rnd(-6, 6) * S, ch.y, ch.z + rnd(-6, 6) * S), 3 * S, C('#e8c98f'));
    if (u.op_zombie) {
      // Someone else's shadow: stitches and pale glowing eyes.
      this.axes(this.box, this.at(q1, H, f, 7.7 * S, up, 3 * S), r, up, f, 7 * S, 0.5 * S, 0.4 * S, C('#2a2224'));
      for (const sd of [-1, 1]) this.ball(this.gsph, this.at(q1, H, f, 7.9 * S, up, -0.2 * S, r, sd * 2.7 * S), 1.1 * S, C('#c9b0ff'));
      if (Math.random() < 0.3) this.ball(this.puff, q1.set(u.P.x + rnd(-8, 8), groundH(u.P.x, u.P.z) + 3, u.P.z + rnd(-8, 8)), 5 * S, C('#2a2236'));
    }
  });

  // ---------- projectiles ----------
  PROJ_PAINT.op_pellet = function (p) { this.ball(this.sph, p, 2.2, C('#5a5a66')); };
  PROJ_PAINT.op_light = function (p, nx, ny, nz) {
    this.ball(this.gsph, p, 2, C('#fff3a0'));
    this.seg(this.gcyl, q1.set(p.x - nx * 40, p.y - ny * 40, p.z - nz * 40), p, 0.8, C('#ffe14a'));
  };
  PROJ_PAINT.op_lightshot = function (p, nx, ny, nz) {
    this.ball(this.gsph, p, 3.2, C('#fff8c8'));
    this.seg(this.gcyl, q1.set(p.x - nx * 26, p.y - ny * 26, p.z - nz * 26), p, 1.4, C('#ffe14a'));
  };
  PROJ_PAINT.op_firebird = function (p, nx, ny, nz) {
    const n = q1.set(nx, 0, nz).normalize(), s = q2.set(-n.z, 0, n.x), flap = Math.sin(wtime() * 18) * 6;
    this.ball(this.gsph, p, 5, C('#ffb347'));
    for (const sd of [-1, 1]) this.seg(this.gcyl, p, q3.set(p.x + s.x * sd * 14 - n.x * 6, p.y + flap, p.z + s.z * sd * 14 - n.z * 6), 2.2, C('#f2622e'));
    this.seg(this.gcyl, p, q3.set(p.x - n.x * 14, p.y, p.z - n.z * 14), 1.6, C('#ffd166'));
  };
  PROJ_PAINT.op_tabasco = function (p) { this.ball(this.sph, p, 3.6, C('#d8301a')); this.ball(this.puff, p, 5, C('#ff6a3a')); };
  PROJ_PAINT.op_slash = function (p, nx, ny, nz) {
    const n = q1.set(nx, 0, nz).normalize(), s = q2.set(-n.z, 0, n.x);
    this.axes(this.gtorus, p, s, q3.set(0.25, 1, 0).normalize(), n, 16, 3, 9, C('#d8fff0'));
    this.axes(this.gtorus, q4.set(p.x - n.x * 6, p.y, p.z - n.z * 6), s, q3, n, 12, 2, 7, C('#9fe8c0'));
  };
  PROJ_PAINT.op_buggyhand = function (p, nx, ny, nz) {
    this.ball(this.sph, p, 3.4, C('#f8f0ea'));
    this.seg(this.cyl, p, q1.set(p.x - nx * 10, p.y - ny * 10, p.z - nz * 10), 2.6, C('#5a3a7a'));
    for (const a of [-1, 0, 1]) this.spike(q2.set(p.x + a * 1.5, p.y, p.z + a * 1.5), q3.set(nx, ny, nz), 0.6, 9, C(STEEL));
  };
  PROJ_PAINT.op_buggyball = function (p) {
    this.ball(this.sph, p, 10, C('#2a2a30'));
    this.ball(this.sph, q1.set(p.x, p.y + 6, p.z), 3, C('#f4f4f0'));
    this.ball(this.gsph, q1.set(p.x, p.y + 11, p.z), 1.6 + Math.random(), C('#ffb347'));
  };
  PROJ_PAINT.op_bat = function (p, nx, ny, nz) {
    const n = q1.set(nx, 0, nz).normalize(), s = q2.set(-n.z, 0, n.x), flap = Math.sin(wtime() * 30 + p.x) * 4;
    this.ball(this.sph, p, 2.2, C('#1a1424'));
    for (const sd of [-1, 1]) this.seg(this.cyl, p, q3.set(p.x + s.x * sd * 7, p.y + flap, p.z + s.z * sd * 7), 1.4, C('#2a2236'));
  };
  const ghost = (P, p, size, hex) => {
    P.ball(P.gsph, p, size, C(hex));
    P.spike(q1.set(p.x, p.y - size * 0.6, p.z), q2.set(0, -1, 0), size * 0.7, size * 1.4, C(hex));
    for (const sd of [-1, 1]) P.ball(P.sph, q3.set(p.x + sd * size * 0.35, p.y + size * 0.15, p.z + size * 0.8), size * 0.15, C(INK));
  };
  PROJ_PAINT.op_minihollow = function (p) { ghost(this, p, 5, '#ffffff'); };
  PROJ_PAINT.op_negative = function (p) { ghost(this, p, 7, '#e8e0ff'); this.ball(this.puff, p, 9, C('#c9b0ff')); };
  PROJ_PAINT.op_hydra = function (p, nx, ny, nz) {
    this.ball(this.gsph, p, 7, C('#8a3ab0'));
    this.spike(p, q1.set(nx, ny, nz), 3.4, 9, C('#b05ad8'));
    for (let k = 1; k <= 3; k++) this.ball(this.puff, q2.set(p.x - nx * k * 8, p.y - ny * k * 8, p.z - nz * k * 8), 6 - k, C('#6a2a8a'));
  };
  PROJ_PAINT.op_chloro = function (p) { this.ball(this.gsph, p, 6, C('#9ad85a')); this.ball(this.puff, p, 10, C('#c8f08a')); };
  PROJ_PAINT.op_shell = function (p) { this.ball(this.sph, p, 4.4, C('#3a3f4c')); this.ball(this.gsph, q1.set(p.x, p.y, p.z), 2, C('#ffb347')); };

  // ---------- ability effects ----------
  FX_PAINT.op_cut = function (fx) {
    const k = fx.life / fx.max, s = 18 * (1.3 - k * 0.5);
    this.axes(this.gtorus, q1.set(fx.x, fx.y, fx.z), q2.set(fx.fz, 0, -fx.fx), q3.set(0.4, 1, 0.2).normalize(), q4.set(fx.fx, 0, fx.fz), s, s * 0.15, s * 0.6, C(fx.color || '#ffffff'));
  };
  FX_PAINT.op_tornado = function (fx) {
    const k = fx.life / fx.max, t = wtime(), tall = fx.tall || 1;
    for (let i = 0; i < 5; i++) {
      const h = i / 4, R0 = fx.r * (0.35 + h * 0.65), a = t * 9 + i;
      this.axes(this.gtorus, q1.set(fx.x + Math.cos(a) * 6, fx.y + 8 + h * 70 * tall, fx.z + Math.sin(a) * 6), _X, _Y, _Z, R0, R0 * 0.4, R0, C(fx.color));
    }
    if (Math.random() < 0.6 * k) this.ball(this.puff, q1.set(fx.x + rnd(-fx.r, fx.r) * 0.6, fx.y + rnd(5, 60 * tall), fx.z + rnd(-fx.r, fx.r) * 0.6), rnd(5, 10), C(fx.color));
  };
  FX_PAINT.op_cloud = function (fx) {
    const k = Math.min(1, (fx.max - fx.life) / 0.3), R0 = fx.r;
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU;
      this.ball(this.puff, q1.set(fx.x + Math.cos(a) * R0 * 0.6, fx.y + Math.sin(i * 2.3) * 8, fx.z + Math.sin(a) * R0 * 0.6), R0 * 0.45 * k, C('#4a4a5a'));
    }
    if (Math.random() < 0.2) this.ball(this.gsph, q1.set(fx.x + rnd(-R0, R0) * 0.5, fx.y - 6, fx.z + rnd(-R0, R0) * 0.5), 3, C('#fff3a0'));
  };
  FX_PAINT.op_target = function (fx) {
    const k = 1 - fx.life / fx.max;
    this.axes(this.gtorus, q1.set(fx.x, fx.y + 2, fx.z), _X, _Y, _Z, fx.r * (1.2 - k * 0.5), fx.r, fx.r * (1.2 - k * 0.5), C('#bfeaff'));
    this.seg(this.gcyl, q1.set(fx.x, fx.y, fx.z), q2.set(fx.x, fx.y + 600, fx.z), 0.6 + k * 2, C('#dff6ff'));
  };
  FX_PAINT.op_pillar = function (fx) {
    const k = fx.life / fx.max;
    this.seg(this.gcyl, q1.set(fx.x, fx.y, fx.z), q2.set(fx.x, fx.y + 900, fx.z), fx.r * k, C('#bfeaff'));
    this.seg(this.gcyl, q1.set(fx.x, fx.y, fx.z), q2.set(fx.x, fx.y + 900, fx.z), fx.r * k * 0.45, C('#ffffff'));
  };
  FX_PAINT.op_shadowsteal = function (fx) {
    const a = fx.a, b = fx.b;
    if (!a || !b) return;
    const k = 1 - fx.life / fx.max, A = a.body.pts[J.CHEST], Bp = b.body.pts[J.CHEST];
    const from = fx.back ? Bp : A, to = fx.back ? A : Bp;
    for (let i = 0; i < 4; i++) {
      const t = (k + i * 0.08) % 1;
      this.ball(this.puff, q1.set(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t + Math.sin(t * PI) * 40, from.z + (to.z - from.z) * t), 6, C('#1a1424'));
    }
  };
  FX_PAINT.op_kong = function (fx) {
    const k = 1 - fx.life / fx.max;
    this.ball(this.sph, q1.set(fx.x - fx.fx * 10, fx.y, fx.z - fx.fz * 10), 16 * (1 - k * 0.5), C('#2a2226'));
    this.ball(this.flash, q1.set(fx.x, fx.y, fx.z), 30 + k * 50, C('#fff3c4'));
  };
  FX_PAINT.op_palms = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    const ch = u.body.pts[J.CHEST], S = u.S, f = q7.set(u.fx, 0, u.fz), rt = q8.set(-u.fz, 0, u.fx);
    for (const sd of [-1, 1]) {
      const sh = this.at(q1, ch, rt, sd * 6 * S), palm = this.at(q2, ch, f, u.t.reach * 0.9, rt, sd * 5 * S);
      this.seg(this.cyl, sh, palm, 2.4 * S, C(PAL.skin));
      this.axes(this.sph, palm, rt, _Y, f, 4.6 * S, 5.6 * S, 2 * S, C(PAL.skin));
    }
  };
  FX_PAINT.op_boing = function (fx) {
    const T = fx.T;
    if (!T || !T.alive) return;
    const c = T.body.pts[J.CHEST], k = fx.life / fx.max;
    this.axes(this.gtorus, c, _X, _Y, _Z, 10 + (1 - k) * 12, 6, 10 + (1 - k) * 12, C('#ffd23a'));
  };
  FX_PAINT.op_notes = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    const h = u.body.pts[J.HEAD];
    for (let i = 0; i < 4; i++) {
      const a = ((wtime() * 0.7 + i / 4) % 1);
      this.ball(this.gsph, q1.set(h.x + Math.cos(i * 1.7) * a * 70, h.y + 10 + a * 40, h.z + Math.sin(i * 1.7) * a * 70), 2.4, C(i % 2 ? '#c9b0ff' : '#ffffff'));
    }
  };
  FX_PAINT.op_cannon = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    const ch = u.body.pts[J.CHEST], S = u.S, f = q7.set(u.fx, 0, u.fz);
    this.seg(this.cyl, this.at(q1, ch, f, -6 * S, _Y, 6 * S), this.at(q2, ch, f, 22 * S, _Y, 12 * S), 6 * S, C('#2a2a30'));
    this.ball(this.sph, this.at(q1, ch, f, -6 * S, _Y, 6 * S), 6.4 * S, C('#2a2a30'));
  };
  FX_PAINT.op_gas = function (fx) {
    const k = Math.min(1, fx.life / 0.8, (fx.max - fx.life) / 0.3);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + wtime() * 0.5;
      this.ball(this.puff, q1.set(fx.x + Math.cos(a) * fx.r * 0.55, fx.y + 12 + Math.sin(a * 2) * 5, fx.z + Math.sin(a) * fx.r * 0.55), fx.r * 0.5 * k, C(i % 2 ? '#9ad85a' : '#b05ad8'));
    }
  };
  FX_PAINT.op_streak = function (fx) {
    const k = fx.life / fx.max;
    this.seg(this.gcyl, q1.set(fx.x0, fx.y, fx.z0), q2.set(fx.x1, fx.y, fx.z1), 5 * k, C('#fff3a0'));
    this.seg(this.gcyl, q1.set(fx.x0, fx.y, fx.z0), q2.set(fx.x1, fx.y, fx.z1), 2 * k, C('#ffffff'));
  };
  FX_PAINT.op_arc = function (fx) {
    const k = 1 - fx.life / fx.max, s = fx.r * (0.6 + k * 0.5);
    this.axes(this.gtorus, q1.set(fx.x + fx.fx * fx.r * 0.5, fx.y, fx.z + fx.fz * fx.r * 0.5), _X, _Y, _Z, s, s * 0.2, s, C(fx.color || '#ffffff'));
  };
  FX_PAINT.op_wink = function (fx) {
    const k = 1 - fx.life / fx.max, f = q7.set(fx.fx, 0, fx.fz), s = q8.set(-fx.fz, 0, fx.fx);
    for (let i = 0; i < 3; i++) {
      const d = ((k + i / 3) % 1) * fx.r, w = 12 + d * 0.6;
      this.axes(this.gtorus, q1.set(fx.x + f.x * d, fx.y - 10 - d * 0.1, fx.z + f.z * d), s, f, _Y, w, 3, w * 0.7, C(i % 2 ? '#ff8fd0' : '#ffd0ec'));
    }
  };
  FX_PAINT.op_ghost = function (fx) {
    const k = fx.life / fx.max;
    ghost(this, q5.set(fx.x, fx.y + k * 20, fx.z), 6 + (1 - k) * 8, '#ffffff');
  };
  FX_PAINT.op_sandspike = function (fx) {
    const age = fx.max - fx.life, grow = Math.min(1, age / 0.1), fade = Math.min(1, fx.life / 0.35), h = fx.h * grow * fade;
    if (h < 1) return;
    this.spike(q1.set(fx.x, fx.y - 2, fx.z), q2.set(0.15, 1, 0.1).normalize(), 9 * fade, h, C('#d8b878'));
    this.spike(q1.set(fx.x + 5, fx.y - 2, fx.z - 4), q2.set(-0.3, 1, 0.2).normalize(), 5 * fade, h * 0.6, C('#e8c98f'));
    if (Math.random() < 0.3) this.ball(this.puff, q1.set(fx.x, fx.y + 4, fx.z), 7, C('#e8c98f'));
  };
  FX_PAINT.op_drain = function (fx) {
    const a = fx.a, b = fx.b;
    if (!a || !b || !a.alive || !b.alive) return;
    const h = a.body.pts[J.RHAND], c = b.body.pts[J.CHEST];
    for (let i = 0; i < 4; i++) {
      const t = Math.random();
      this.ball(this.puff, q1.set(c.x + (h.x - c.x) * t, c.y + (h.y - c.y) * t, c.z + (h.z - c.z) * t), 3, C('#e8c98f'));
    }
  };
})();
