'use strict';
// How the DC Comics units look: costumes, capes and emblems, Krypto, Starro and the little summons, and every
// ability's effect (heat vision, the Lasso of Truth, constructs, laughing gas, Omega Beams, Boom Tubes). Visual only.

(() => {
  const V = () => new THREE.Vector3();
  const q1 = V(), q2 = V(), q3 = V(), q4 = V(), q5 = V(), q6 = V(), q7 = V(), q8 = V();
  const k1 = V(), k2 = V(), k3 = V(), k4 = V(), k5 = V(), k6 = V();
  const wtime = () => (typeof W !== 'undefined' && W ? W.time : performance.now() / 1000);
  const SUPER_BLUE = '#2a5fd8', SUPER_RED = '#c8202a', GOLD = '#f4c542', YELLOW = '#f2d21e', INK = '#1d1b24', LANTERN = '#2fd84a';

  // ---------- outfits ----------
  Object.assign(LOOK, {
    dc_superman: { torso: SUPER_BLUE, limbs: SUPER_BLUE, thigh: SUPER_BLUE, shin: SUPER_RED, boot: SUPER_RED },
    dc_batman: { torso: '#6e7380', limbs: '#6e7380', legs: '#6e7380', hands: '#2a2a33', boot: '#2a2a33', head: '#2a2a33', noEyes: true },
    dc_wonderwoman: { torso: SUPER_RED, limbs: 'skin', thigh: 'skin', shin: SUPER_RED, boot: SUPER_RED },
    dc_flash: { torso: '#d8202a', limbs: '#d8202a', legs: '#d8202a', hands: '#d8202a', boot: YELLOW, head: '#d8202a', noEyes: true },
    dc_lantern: { torso: '#28a03a', limbs: '#1f1f24', thigh: '#28a03a', shin: '#1f1f24', hands: '#f4f4f4', boot: '#28a03a' },
    dc_chimp: { torso: 'skin', limbs: 'skin', legs: 'skin', hands: '#d8a878', head: 'skin', boot: '#5a3e26' },
    dc_plasticman: { torso: '#d8202a', limbs: '#d8202a', legs: '#d8202a', boot: '#d8202a' },
    dc_swampthing: { torso: 'skin', limbs: 'skin', legs: 'skin', hands: 'skin', head: 'skin', boot: '#3a4a26', noEyes: true },
    dc_zatanna: { torso: INK, limbs: INK, legs: '#4a4252', hands: '#f4f4f4', boot: INK },
    dc_batmite: { torso: '#7a8aa8', limbs: '#7a8aa8', legs: '#7a8aa8', hands: '#3a5ab0', boot: '#3a5ab0', head: '#7a8aa8', noEyes: true },
    dc_joker: { torso: '#6a2a8a', limbs: '#6a2a8a', legs: '#6a2a8a', hands: '#b98ad8', boot: '#2a1a2a', noEyes: true },
    dc_harley: { torso: '#c8202a', limbs: '#1f1b22', thigh: '#1f1b22', shin: '#c8202a', hands: '#1f1b22', boot: '#1f1b22' },
    dc_darkseid: { torso: '#2b3a78', limbs: 'skin', legs: '#2b3a78', hands: '#2b3a78', boot: '#2b3a78', noEyes: true },
    dc_parademon: { torso: '#5a5040', limbs: '#7a6a4a', legs: '#5a5040', hands: '#3a3a30', head: '#7a6a4a', boot: '#3a3a30', noEyes: true },
    dc_kiteman: { torso: '#3a9a4a', limbs: '#3a9a4a', legs: '#2a6a34', hands: '#e8c020', boot: '#5a3e26' },
    dc_condiment: { torso: '#e8c020', limbs: '#d8261e', legs: '#d8261e', hands: '#f4f4f4', boot: '#d8261e' },
    dc_polkadot: { torso: '#f1ede4', limbs: '#f1ede4', legs: '#f1ede4', hands: '#f1ede4', boot: '#f1ede4', head: '#f1ede4', noEyes: true },
    dc_freeze: { torso: '#9aa6b4', limbs: '#9aa6b4', legs: '#9aa6b4', hands: '#5a6a7a', boot: '#5a6a7a', noEyes: true },
    dc_penguin: { torso: INK, limbs: INK, legs: '#2a2a33', hands: '#a8a4b4', boot: INK },
    dc_grundy: { torso: '#3a3a30', limbs: 'skin', legs: '#3a3a30', hands: 'skin', boot: 'skin' },
    dc_kingshark: { torso: 'skin', limbs: 'skin', legs: 'team', hands: 'skin', head: 'skin', boot: 'skin', noEyes: true },
    dc_lobo: { torso: INK, limbs: 'skin', legs: INK, hands: INK, boot: INK },
    dc_ratcatcher: { torso: '#8a8a7a', limbs: '#8a8a7a', legs: '#3a3a40', boot: '#3a2a22' },
    dc_thrall: { legs: '#4a4a56', boot: '#3a2a22' },
  });
  Object.assign(SKIN_OF, {
    dc_chimp: '#6b4a2e', dc_swampthing: '#4a7a34', dc_joker: '#f4f1ea', dc_harley: '#f6efe6', dc_darkseid: '#6a6a72', dc_freeze: '#cfe7f5',
    dc_penguin: '#f0d8c8', dc_grundy: '#d8dccb', dc_kingshark: '#6a7f94', dc_lobo: '#e4e4dc', dc_batmite: '#f3c9a1',
  });

  // ---------- shared pieces ----------
  const chestOf = u => u.body.pts[J.CHEST], pelOf = u => u.body.pts[J.PELVIS];
  function hair(P, H, f, up, r, S, hex, col, o = {}) {
    P.axes(P.dome, P.at(q1, H, up, (o.lift ?? 1.2) * S, f, -(o.back || 0) * S), r, up, f, (o.rx || 8.7) * S, (o.ry || 7.2) * S, (o.rz || o.rx || 8.7) * S, col(hex));
  }
  // A cape from the shoulders to the knees that streams out behind when its wearer moves.
  function cape(P, u, f, up, r, S, hex, hem, col, o = {}) {
    const ch = chestOf(u), pe = pelOf(u);
    const vx = (pe.x - pe.px) / DT, vz = (pe.z - pe.pz) / DT, sp = Math.min(1, Math.sqrt(vx * vx + vz * vz) / 140);
    const t = wtime() * 6 + u.id, sway = Math.sin(t) * (0.6 + sp) * S;
    const top = P.at(k1, ch, f, -6.8 * S, up, 2 * S);
    const mid = P.at(k2, pe, f, (-7.4 - sp * 5) * S, up, -1 * S, r, sway * 0.5);
    const len = o.len || 1;
    const bot = P.at(k3, pe, f, (-8.6 - sp * 16) * S, up, (-17 * len + sp * 8) * S, r, sway);
    const w = (o.w || 6.5) * S, c = col(hex);
    panel(P, top, mid, r, w * 0.85, 0.7 * S, c);
    panel(P, mid, bot, r, w, 0.7 * S, c);
    P.axes(P.cyl, mid, f, r, up, 0.9 * S, w * 1.9, 0.9 * S, c);
    if (hem) panel(P, P.at(k4, bot, up, 1.2 * S), P.at(k5, bot, up, -1.2 * S), r, w * 1.02, 0.9 * S, col(hem));
    if (o.collar) P.axes(P.sph, P.at(k4, ch, f, -4 * S, up, 4 * S), r, up, f, 8 * S, 3 * S, 3 * S, c);
  }
  // A flat slab from a to b, 2w wide along `side` (capes, coat tails, wings).
  function panel(P, a, b, side, w, th, c) {
    const d = q7.set(b.x - a.x, b.y - a.y, b.z - a.z), L = d.length() || 1;
    d.multiplyScalar(1 / L);
    const sd = q6.copy(side).addScaledVector(d, -side.dot(d)).normalize(), n = q8.crossVectors(sd, d).normalize();
    P.axes(P.box, q5.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), sd, d, n, w * 2, L * 1.06, th * 2, c);
  }
  const chestFront = (P, u, f, up, S, lift = 1.5) => P.at(q2, chestOf(u), f, 6.9 * S, up, lift * S);
  // A round chest emblem: a disc with a ring in the team's colour round it.
  function disc(P, c, f, up, r, S, rad, hex, col, team) {
    P.axes(P.sph, c, r, up, f, rad * S, rad * S, 0.7 * S, col(hex));
    if (team) P.axes(P.torus, P.at(q3, c, f, 0.2 * S), r, f, up, (rad + 0.5) * S, (rad + 0.5) * S, (rad + 0.5) * S, col(team.main));
  }
  // A diamond (a box turned 45 degrees in the chest plane).
  function diamond(P, c, f, up, r, S, w, h, hex, col) {
    const a = q4.set(r.x + up.x, r.y + up.y, r.z + up.z).normalize(), b = q5.set(up.x - r.x, up.y - r.y, up.z - r.z).normalize();
    P.axes(P.box, c, a, b, f, w * S, h * S, 0.8 * S, col(hex));
  }
  function bat(P, c, f, up, r, S, k, hex) {
    // The bat: a body and two swept wings.
    const cc = C(hex);
    P.axes(P.sph, c, r, up, f, 0.9 * S * k, 1.6 * S * k, 0.5 * S, cc);
    for (const sd of [-1, 1]) {
      const w = q4.set(r.x * sd * 0.9 + up.x * 0.25, r.y * sd * 0.9 + up.y * 0.25, r.z * sd * 0.9 + up.z * 0.25).normalize();
      const wu = q5.crossVectors(f, w).normalize();
      P.axes(P.box, P.at(q3, c, r, sd * 2.2 * S * k, up, 0.2 * S * k), w, wu, f, 3.6 * S * k, 1.4 * S * k, 0.5 * S, cc);
    }
  }
  function domino(P, H, f, up, r, S, hex) {
    P.axes(P.box, P.at(q1, H, f, 7.4 * S, up, 0.6 * S), r, up, f, 9 * S, 2.6 * S, 1.2 * S, C(hex));
    for (const sd of [-1, 1]) P.ball(P.sph, P.at(q1, H, f, 8 * S, up, 0.6 * S, r, sd * 2.6 * S), 0.9 * S, C('#ffffff'));
  }
  const whiteEyes = (P, H, f, up, r, S, hex = '#ffffff', y = 0.6, spread = 2.7) => {
    for (const sd of [-1, 1]) P.axes(P.sph, P.at(q1, H, f, 7.7 * S, up, y * S, r, sd * spread * S), r, up, f, 1.5 * S, 0.8 * S, 0.5 * S, C(hex));
  };
  const jaw = (P, H, f, up, r, S, col) => P.axes(P.sph, P.at(q1, H, f, 3.2 * S, up, -3.6 * S), r, up, f, 5.6 * S, 4.2 * S, 5.4 * S, col(PAL.skin));
  function cowl(P, H, f, up, r, S, hex, col, ears) {
    P.axes(P.sph, P.at(q1, H, up, 0.6 * S), r, up, f, 8.5 * S, 8.4 * S, 8.5 * S, col(hex));
    jaw(P, H, f, up, r, S, col);
    if (ears) for (const sd of [-1, 1]) P.spike(P.at(q1, H, up, 6.5 * S, r, sd * 4.2 * S), P.at(q2, up, r, sd * 0.12), 1.5 * S, ears * S, col(hex));
  }
  function belt(P, u, f, up, r, S, hex, col, fat = 1) {
    const pe = pelOf(u);
    P.seg(P.cyl, P.at(q1, pe, up, 1 * S), P.at(q2, pe, up, 3.4 * S), 7.2 * S * fat, col(hex));
  }
  function trunks(P, u, f, up, r, S, hex, col) { P.ball(P.sph, pelOf(u), 6.9 * S, col(hex)); }
  // Forearm cuffs (Wonder Woman's bracelets, gloves' flared tops).
  function cuffs(P, u, f, up, r, S, hex, col, k = 0.75, rad = 3.3) {
    for (const sd of [-1, 1]) {
      const e = u.body.pts[sd < 0 ? J.LELB : J.RELB], h = u.body.pts[sd < 0 ? J.LHAND : J.RHAND];
      P.seg(P.cyl, q1.set(e.x + (h.x - e.x) * (k - 0.2), e.y + (h.y - e.y) * (k - 0.2), e.z + (h.z - e.z) * (k - 0.2)), q2.set(e.x + (h.x - e.x) * k, e.y + (h.y - e.y) * k, e.z + (h.z - e.z) * k), rad * S, col(hex));
    }
  }
  function armband(P, u, f, up, r, S, col, hex, side = -1) {
    const ch = chestOf(u), el = u.body.pts[side < 0 ? J.LELB : J.RELB];
    const sh = P.at(q2, ch, r, side * 6.4 * S, up, -2.2 * S);
    P.seg(P.cyl, q3.set(sh.x + (el.x - sh.x) * 0.4, sh.y + (el.y - sh.y) * 0.4, sh.z + (el.z - sh.z) * 0.4), q4.set(sh.x + (el.x - sh.x) * 0.65, sh.y + (el.y - sh.y) * 0.65, sh.z + (el.z - sh.z) * 0.65), 3.5 * S, col(hex));
  }
  // A comic starburst behind a hit.
  function burst(P, c, rad, hex, k) {
    P.ball(P.gsph, c, rad * (0.4 + 0.4 * k), C(hex));
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + k, d = q4.set(Math.cos(a), Math.sin(a) * 0.8, Math.sin(a + 1.3) * 0.6).normalize();
      P.spike(P.at(q3, c, d, rad * 0.3), d, rad * 0.18, rad * (0.6 + 0.6 * k), C(i % 2 ? hex : '#ffffff'));
    }
  }

  // ---------- the Justice League and friends ----------
  HATS.dc_superman = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#151418', col, { ry: 6.4, lift: 1.6 });
    this.spike(this.at(q1, H, f, 7.4 * S, up, 5 * S, r, 1 * S), this.at(q2, up, up, -1, f, 0.6), 0.9 * S, 3 * S, col('#151418'));   // the kiss curl
    trunks(this, u, f, up, r, S, SUPER_RED, col);
    belt(this, u, f, up, r, S, YELLOW, col);
    cape(this, u, f, up, r, S, SUPER_RED, team.main, col, { w: 7, collar: true });
    // The S-shield.
    const c = chestFront(this, u, f, up, S, 1.2);
    diamond(this, c, f, up, r, S, 6.4, 6.4, SUPER_RED, col);
    diamond(this, this.at(q3, c, f, 0.3 * S), f, up, r, S, 4.8, 4.8, YELLOW, col);
    for (const [y, x] of [[1.3, 0.5], [0, 0], [-1.3, -0.5]]) this.axes(this.box, this.at(q3, c, f, 0.75 * S, up, y * S, r, x * S), r, up, f, 2.8 * S, 0.7 * S, 0.3 * S, col(SUPER_RED));
  };
  HATS.dc_batman = function (u, H, f, up, r, S, team, col) {
    cowl(this, H, f, up, r, S, '#2a2a33', col, 5);
    whiteEyes(this, H, f, up, r, S, '#ffffff', 1.2);
    trunks(this, u, f, up, r, S, '#2a2a33', col);
    belt(this, u, f, up, r, S, YELLOW, col);
    for (const sd of [-1, 0, 1]) this.ball(this.sph, this.at(q1, pelOf(u), f, 6.8 * S, up, 2 * S, r, sd * 3.6 * S), 1.3 * S, col('#d8b81a'));
    cape(this, u, f, up, r, S, '#2a2a3a', team.main, col, { w: 7.4, len: 1.15, collar: true });
    cuffs(this, u, f, up, r, S, '#2a2a33', col, 0.55, 3.2);
    const c = chestFront(this, u, f, up, S, 1.5);
    this.axes(this.sph, c, r, up, f, 4.6 * S, 2.6 * S, 0.6 * S, col(YELLOW));
    bat(this, this.at(q2, c, f, 0.5 * S), f, up, r, S, 1, INK);
  };
  HATS.dc_wonderwoman = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#1a1418', col, { ry: 7.6, back: 0.6 });
    this.axes(this.sph, this.at(q1, H, f, -5 * S, up, -6 * S), r, up, f, 7.4 * S, 10 * S, 4 * S, col('#1a1418'));   // long hair
    this.axes(this.box, this.at(q1, H, f, 6.2 * S, up, 4.6 * S), r, up, f, 9 * S, 1.6 * S, 2 * S, col(GOLD));        // tiara
    this.ball(this.sph, this.at(q1, H, f, 7.4 * S, up, 4.8 * S), 1.1 * S, col(SUPER_RED));
    trunks(this, u, f, up, r, S, '#1f3a9a', col);
    belt(this, u, f, up, r, S, GOLD, col);
    cuffs(this, u, f, up, r, S, '#dfe6ee', col, 0.8, 3.4);
    // The golden eagle / double W.
    const c = chestFront(this, u, f, up, S, 2.6);
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q3, c, r, sd * 2.2 * S), q4.set(r.x * sd + up.x * 0.6, r.y * sd + up.y * 0.6, r.z * sd + up.z * 0.6).normalize(), q5.set(up.x - r.x * sd * 0.6, up.y - r.y * sd * 0.6, up.z - r.z * sd * 0.6).normalize(), f, 4.4 * S, 1 * S, 0.6 * S, col(GOLD));
    // The lasso, coiled at her hip.
    this.axes(this.torus, this.at(q1, pelOf(u), r, 7.6 * S, up, 1 * S), up, r, f, 3.4 * S, 3.4 * S, 3.4 * S, C('#ffd166'));
  };
  HATS.dc_flash = function (u, H, f, up, r, S, team, col) {
    cowl(this, H, f, up, r, S, '#d8202a', col, 0);
    whiteEyes(this, H, f, up, r, S, '#ffffff', 1.2);
    for (const sd of [-1, 1]) {
      // The lightning-bolt wings at his ears.
      this.spike(this.at(q1, H, r, sd * 8 * S, up, 1 * S), this.at(q2, r, r, sd, up, 1.1, f, -0.6), 1.1 * S, 6 * S, col(YELLOW));
    }
    belt(this, u, f, up, r, S, YELLOW, col);
    const c = chestFront(this, u, f, up, S, 1.5);
    disc(this, c, f, up, r, S, 3.4, '#ffffff', col, team);
    const z = q4.set(r.x * 0.5 + up.x, r.y * 0.5 + up.y, r.z * 0.5 + up.z).normalize(), zz = q5.crossVectors(f, z).normalize();
    this.axes(this.box, this.at(q3, c, f, 0.5 * S), zz, z, f, 1 * S, 5.6 * S, 0.5 * S, col(YELLOW));
    // A trail of lightning while he runs.
    const pe = pelOf(u), sp = Math.sqrt((pe.x - pe.px) ** 2 + (pe.z - pe.pz) ** 2) / DT;
    if (u.alive && sp > 120) for (let i = 0; i < 3; i++) {
      const a = this.at(q6, pe, f, -(8 + i * 10) * S, up, (Math.random() * 16 - 4) * S, r, (Math.random() - 0.5) * 10 * S);
      this.seg(this.gcyl, a, this.at(q3, a, f, -9 * S, up, (Math.random() - 0.5) * 8 * S), 0.5 * S, C(i % 2 ? '#fff36a' : '#ffd23a'));
    }
  };
  HATS.dc_lantern = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#5a3a22', col, { ry: 6.6, lift: 1.6 });
    this.axes(this.box, this.at(q1, H, f, 7.3 * S, up, 0.8 * S), r, up, f, 9.4 * S, 2.6 * S, 1.2 * S, col('#28a03a'));   // the mask
    for (const sd of [-1, 1]) this.ball(this.sph, this.at(q1, H, f, 8 * S, up, 0.8 * S, r, sd * 2.6 * S), 0.9 * S, C('#ffffff'));
    belt(this, u, f, up, r, S, '#1f1f24', col);
    const c = chestFront(this, u, f, up, S, 1.5);
    disc(this, c, f, up, r, S, 3.4, '#ffffff', col, team);
    this.axes(this.torus, this.at(q3, c, f, 0.5 * S), r, f, up, 1.8 * S, 1.8 * S, 1.8 * S, col('#28a03a'));
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q3, c, f, 0.5 * S, up, sd * 2.2 * S), r, up, f, 3 * S, 0.6 * S, 0.4 * S, col('#28a03a'));
    // The ring, glowing.
    const h = u.body.pts[J.RHAND];
    this.ball(this.gsph, h, 1.6 * S * (u.alive ? 1 + 0.2 * Math.sin(wtime() * 8) : 0.6), C(u.alive ? LANTERN : '#2a5a2a'));
    if (u.alive) this.ball(this.puff, h, 3.6 * S, C(LANTERN));
  };
  HATS.dc_chimp = function (u, H, f, up, r, S, team, col) {
    this.axes(this.sph, this.at(q1, H, f, 5.8 * S, up, -2.4 * S), r, up, f, 5 * S, 3.8 * S, 3.4 * S, col('#d8a878'));   // muzzle
    for (const sd of [-1, 1]) {
      this.axes(this.sph, this.at(q1, H, r, sd * 8 * S, up, 0.4 * S), r, up, f, 1.4 * S, 3 * S, 2.6 * S, col('#d8a878'));   // ears
      this.ball(this.sph, this.at(q1, H, f, 7 * S, up, 1.6 * S, r, sd * 2.6 * S), 1.2 * S, C(PAL.ink));
    }
    // The deerstalker, peaks front and back, flaps tied up.
    this.axes(this.dome, this.at(q1, H, up, 2.8 * S), r, up, f, 8.6 * S, 6.4 * S, 8.6 * S, col('#8a7a5a'));
    for (const sd of [-1, 1]) this.axes(this.sph, this.at(q1, H, up, 3 * S, f, sd * 8.4 * S), r, up, f, 5 * S, 0.8 * S, 3.4 * S, col('#7a6a4a'));
    this.ball(this.sph, this.at(q1, H, up, 9 * S), 1.2 * S, col('#7a6a4a'));
    // A bow tie in team colours.
    const c = chestOf(u);
    for (const sd of [-1, 1]) this.axes(this.sph, this.at(q2, c, f, 6.8 * S, up, 4.4 * S, r, sd * 1.8 * S), r, up, f, 1.8 * S, 1.2 * S, 0.8 * S, col(team.main));
  };
  HATS.dc_plasticman = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#151418', col, { ry: 6.6, lift: 1.8 });
    for (const sd of [-1, 1]) {
      this.axes(this.sph, this.at(q1, H, f, 7.9 * S, up, 0.8 * S, r, sd * 2.9 * S), r, up, f, 2.4 * S, 2.1 * S, 1 * S, C('#f4f4f4'));   // the goggles
      this.ball(this.sph, this.at(q1, H, f, 8.7 * S, up, 0.8 * S, r, sd * 2.9 * S), 0.9 * S, C(INK));
    }
    belt(this, u, f, up, r, S, YELLOW, col);
    for (let k = -2; k <= 2; k++) this.axes(this.box, this.at(q1, pelOf(u), f, 7 * S, up, 2.2 * S, r, k * 2.6 * S), r, up, f, 0.9 * S, 2.6 * S, 0.6 * S, C(INK));
    this.ball(this.sph, this.at(q1, pelOf(u), f, 7.4 * S, up, 2.2 * S), 1.6 * S, col(team.main));   // buckle
    trunks(this, u, f, up, r, S, '#d8202a', col);
  };
  HATS.dc_swampthing = function (u, H, f, up, r, S, team, col) {
    // A craggy, mossy head with a heavy brow and red eyes.
    this.axes(this.box, this.at(q1, H, f, 6.6 * S, up, 2.6 * S), r, up, f, 11 * S, 2.6 * S, 3 * S, col('#3a5a28'));
    for (const sd of [-1, 1]) this.ball(this.gsph, this.at(q1, H, f, 7.4 * S, up, 0.6 * S, r, sd * 2.8 * S), 1.2 * S, C(u.alive ? '#ff3a2a' : '#5a2a2a'));
    this.axes(this.dome, this.at(q1, H, up, 2 * S), r, up, f, 9 * S, 6 * S, 9 * S, col('#5a8a3a'));
    // Roots and vines wound round the limbs.
    const B = u.body.pts;
    for (const [a, b] of [[J.CHEST, J.RELB], [J.CHEST, J.LELB], [J.PELVIS, J.LKNEE], [J.PELVIS, J.RKNEE], [J.RELB, J.RHAND], [J.LELB, J.LHAND]]) {
      const pa = B[a], pb = B[b];
      this.seg(this.cyl, q1.set(pa.x, pa.y, pa.z).addScaledVector(r, 1.4 * S), q2.set(pb.x, pb.y, pb.z).addScaledVector(f, 2 * S), 1.1 * S, col('#5a3e26'));
    }
    // Moss hanging from the shoulders.
    for (const sd of [-1, 1]) this.spike(this.at(q1, chestOf(u), r, sd * 6 * S, up, -1 * S, f, 2 * S), q2.set(0, -1, 0), 2.4 * S, 9 * S, col('#7aa84a'));
    // Flowers in team colours.
    for (const [sd, a] of [[-1, 0], [1, 1], [1, 2.4]]) this.ball(this.sph, this.at(q1, chestOf(u), r, sd * (5 + a) * S, up, (3 - a) * S, f, 4 * S), 1.6 * S, col(team.main));
  };
  HATS.dc_zatanna = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#151418', col, { ry: 7.4, back: 0.4 });
    this.axes(this.sph, this.at(q1, H, f, -5 * S, up, -5 * S), r, up, f, 7.2 * S, 9 * S, 4 * S, col('#151418'));
    // The top hat, with a band in team colours.
    this.seg(this.cyl, this.at(q1, H, up, 6 * S), this.at(q2, H, up, 6.8 * S), 10.5 * S, col(INK));
    this.seg(this.cyl, this.at(q1, H, up, 6.6 * S), this.at(q2, H, up, 15 * S), 6.2 * S, col(INK));
    this.seg(this.cyl, this.at(q1, H, up, 7 * S), this.at(q2, H, up, 8.6 * S), 6.35 * S, col(team.main));
    // White shirt front and a bow tie; the tails of the coat.
    const c = chestOf(u), pe = pelOf(u);
    this.axes(this.box, this.at(q2, c, f, 6.2 * S, up, -1 * S), r, up, f, 4.6 * S, 10 * S, 1 * S, C('#f4f4f4'));
    for (const sd of [-1, 1]) this.axes(this.sph, this.at(q2, c, f, 7 * S, up, 4 * S, r, sd * 1.6 * S), r, up, f, 1.6 * S, 1.1 * S, 0.7 * S, C('#d8202a'));
    for (const sd of [-1, 1]) panel(this, this.at(k1, pe, f, -5 * S, r, sd * 3 * S, up, 2 * S), this.at(k2, pe, f, -7 * S, r, sd * 4 * S, up, -12 * S), r, 3 * S, 0.8 * S, col(INK));
  };
  HATS.dc_batmite = function (u, H, f, up, r, S, team, col) {
    // An oversized cowl with long ears, a big grin, and a cape far too big for him.
    this.axes(this.sph, this.at(q1, H, up, 1 * S), r, up, f, 9.4 * S, 9 * S, 9.4 * S, col('#3a5ab0'));
    jaw(this, H, f, up, r, S, col);
    for (const sd of [-1, 1]) this.spike(this.at(q1, H, up, 6 * S, r, sd * 5 * S), this.at(q2, up, r, sd * 0.35), 2 * S, 10 * S, col('#3a5ab0'));
    whiteEyes(this, H, f, up, r, S, '#ffffff', 1.4, 3);
    for (let k = -2; k <= 2; k++) this.ball(this.sph, this.at(q1, H, f, 8.2 * S - Math.abs(k) * 0.4 * S, up, (-3.6 + Math.abs(k) * 0.5) * S, r, k * 1.3 * S), 0.6 * S, C('#ffffff'));
    belt(this, u, f, up, r, S, YELLOW, col);
    cape(this, u, f, up, r, S, '#3a5ab0', team.main, col, { w: 8, len: 1.2 });
    const c = chestFront(this, u, f, up, S, 1.5);
    this.axes(this.sph, c, r, up, f, 4.4 * S, 2.6 * S, 0.6 * S, col(YELLOW));
    bat(this, this.at(q2, c, f, 0.5 * S), f, up, r, S, 1, INK);
  };

  // ---------- the villains ----------
  HATS.dc_joker = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#3aa83a', col, { ry: 7, lift: 2, back: 0.5 });
    this.axes(this.sph, this.at(q1, H, up, 6 * S, f, -2 * S), r, up, f, 6 * S, 3 * S, 6 * S, col('#3aa83a'));   // the quiff
    // Narrow eyes and that grin.
    for (const sd of [-1, 1]) this.axes(this.sph, this.at(q1, H, f, 7.6 * S, up, 1 * S, r, sd * 2.7 * S), r, up, f, 1.4 * S, 0.6 * S, 0.5 * S, C(INK));
    for (let k = -3; k <= 3; k++) this.ball(this.sph, this.at(q1, H, f, 7.9 * S - Math.abs(k) * 0.35 * S, up, (-3.2 + k * k * 0.18) * S, r, k * 1.2 * S), 0.75 * S, C('#d81e3a'));
    // The green waistcoat, orange shirt and a flower (it squirts) in team colours.
    const c = chestOf(u);
    this.axes(this.box, this.at(q2, c, f, 6 * S, up, -2 * S), r, up, f, 7 * S, 12 * S, 1 * S, col('#3aa83a'));
    this.axes(this.box, this.at(q2, c, f, 6.6 * S, up, 1.6 * S), r, up, f, 2.6 * S, 5 * S, 0.8 * S, col('#f08a24'));
    this.ball(this.sph, this.at(q2, c, f, 6.4 * S, up, 3 * S, r, -4.4 * S), 1.8 * S, col(team.main));
    this.ball(this.sph, this.at(q2, c, f, 7.4 * S, up, 3 * S, r, -4.4 * S), 0.8 * S, C(YELLOW));
    // Coat tails.
    for (const sd of [-1, 1]) panel(this, this.at(k1, pelOf(u), f, -5 * S, r, sd * 3 * S, up, 2 * S), this.at(k2, pelOf(u), f, -6 * S, r, sd * 4 * S, up, -13 * S), r, 3.4 * S, 0.8 * S, col('#6a2a8a'));
  };
  HATS.dc_harley = function (u, H, f, up, r, S, team, col) {
    // The jester cowl: red and black, two floppy points with pom-poms.
    this.axes(this.sph, this.at(q1, H, up, 1 * S, f, -0.6 * S), r, up, f, 8.6 * S, 8.4 * S, 8.6 * S, col('#1f1b22'));
    this.axes(this.dome, this.at(q1, H, up, 1.2 * S, r, 0.6 * S), r, up, f, 8.4 * S, 7.6 * S, 8.4 * S, col('#c8202a'));
    this.axes(this.sph, this.at(q1, H, f, 4 * S, up, -1.2 * S), r, up, f, 5.4 * S, 5.6 * S, 4.8 * S, col(PAL.skin));
    const t = wtime() * 5 + u.id;
    for (const sd of [-1, 1]) {
      const base = this.at(q2, H, up, 6 * S, r, sd * 5 * S);
      const tip = this.at(q3, base, r, sd * 8 * S, up, (-2 + Math.sin(t + sd) * 1.5) * S, f, -2 * S);
      this.seg(this.cyl, base, tip, 2.2 * S, col(sd < 0 ? '#c8202a' : '#1f1b22'));
      this.ball(this.sph, tip, 2.2 * S, col('#f4f4f4'));
    }
    domino(this, H, f, up, r, S, INK);
    this.ball(this.sph, this.at(q1, H, f, 7.8 * S, up, -3 * S), 0.9 * S, C('#d81e3a'));
    // The ruff, and a diamond in team colours.
    this.axes(this.torus, this.at(q1, chestOf(u), up, 4.6 * S), r, up, f, 6 * S, 6 * S, 6 * S, col('#f4f4f4'));
    diamond(this, chestFront(this, u, f, up, S, 0), f, up, r, S, 3.6, 3.6, team.main, col);
  };
  HATS.dc_darkseid = function (u, H, f, up, r, S, team, col) {
    // A face of stone under a blue helm, eyes like coals.
    this.axes(this.box, this.at(q1, H, f, 4 * S, up, -1 * S), r, up, f, 11 * S, 12 * S, 9 * S, col('#6a6a72'));
    this.axes(this.box, this.at(q1, H, f, 7.6 * S, up, 2.8 * S), r, up, f, 11 * S, 2 * S, 2.4 * S, col('#55555c'));
    for (const sd of [-1, 1]) this.ball(this.gsph, this.at(q1, H, f, 8.8 * S, up, 1 * S, r, sd * 2.8 * S), 1.3 * S, C(u.alive ? '#ff3a2a' : '#4a2a2a'));
    this.axes(this.dome, this.at(q1, H, up, 2.6 * S, f, -1 * S), r, up, f, 9.6 * S, 6 * S, 9.6 * S, col('#2b3a78'));
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, H, r, sd * 8 * S, up, -2 * S, f, -1 * S), r, up, f, 2 * S, 10 * S, 8 * S, col('#2b3a78'));
    belt(this, u, f, up, r, S, team.main, col, 1.05);
    cape(this, u, f, up, r, S, '#1d2450', null, col, { w: 7, len: 1.2 });
    // A heavy belt buckle, and the shoulder plates.
    for (const sd of [-1, 1]) this.axes(this.dome, this.at(q1, chestOf(u), r, sd * 7 * S, up, 0.5 * S), r, up, f, 4.6 * S, 3 * S, 4.6 * S, col('#3a4a8a'));
  };
  HATS.dc_parademon = function (u, H, f, up, r, S, team, col) {
    // An insect-like helm, red eyes, and leathery wings.
    this.axes(this.sph, this.at(q1, H, f, 2 * S, up, 0.4 * S), r, up, f, 8 * S, 8.6 * S, 9.6 * S, col('#5a5040'));
    for (const sd of [-1, 1]) this.ball(this.gsph, this.at(q1, H, f, 8.4 * S, up, 1.2 * S, r, sd * 3 * S), 1.4 * S, C(u.alive ? '#ff3a2a' : '#4a2a2a'));
    this.spike(this.at(q1, H, up, 5 * S, f, -2 * S), this.at(q2, up, f, -0.8), 2 * S, 8 * S, col('#3a3a30'));
    const c = chestOf(u), t = wtime() * 10 + u.id, flap = u.alive ? Math.sin(t) * 0.5 : -0.6;
    for (const sd of [-1, 1]) {
      const root = this.at(q2, c, f, -5 * S, r, sd * 3 * S, up, 1 * S);
      const tip = this.at(q3, root, r, sd * 16 * S, up, (6 + flap * 10) * S, f, -6 * S);
      this.seg(this.cyl, root, tip, 0.8 * S, col('#3a3a30'));
      panel(this, root, tip, q4.set(up.x - f.x * 0.3, up.y - f.y * 0.3, up.z - f.z * 0.3).normalize(), 6 * S, 0.5 * S, col('#7a2a2a'));
    }
    // A chest plate in team colours.
    this.axes(this.box, chestFront(this, u, f, up, S, 0), r, up, f, 9 * S, 7 * S, 1.4 * S, col(team.main));
  };
  HATS.dc_kiteman = function (u, H, f, up, r, S, team, col) {
    // A leather flying cap and goggles.
    this.axes(this.dome, this.at(q1, H, up, 1 * S), r, up, f, 8.8 * S, 7.6 * S, 8.8 * S, col('#7a5a3a'));
    for (const sd of [-1, 1]) this.axes(this.sph, this.at(q1, H, f, 7.2 * S, up, 2 * S, r, sd * 2.8 * S), r, up, f, 2 * S, 1.8 * S, 1 * S, C('#9fd8ef'));
    // Yellow chevrons on the green suit.
    const c = chestFront(this, u, f, up, S, 0);
    diamond(this, c, f, up, r, S, 4.4, 4.4, YELLOW, col);
    // The kite over his head like a hang-glider: a big diamond in team colours with a cross of spars, and a tail of bows.
    const ch = chestOf(u), t = wtime() * 4 + u.id;
    const kc = k1.copy(this.at(q2, ch, up, 26 * S, f, -4 * S));
    const A = k2.set(f.x + up.x * 0.45, f.y + up.y * 0.45, f.z + up.z * 0.45).normalize(), Bv = k3.copy(r), n = k4.crossVectors(A, Bv).normalize();
    const d1 = q5.set(A.x + Bv.x, A.y + Bv.y, A.z + Bv.z).normalize(), d2 = q6.set(A.x - Bv.x, A.y - Bv.y, A.z - Bv.z).normalize();
    this.axes(this.box, kc, d1, d2, n, 24 * S, 24 * S, 0.6 * S, col(team.main));
    this.axes(this.box, this.at(q1, kc, n, 0.4 * S), d1, d2, n, 13 * S, 13 * S, 0.6 * S, col(YELLOW));
    this.seg(this.cyl, this.at(q1, kc, A, -17 * S), this.at(q7, kc, A, 17 * S), 0.5 * S, col('#5a3e26'));
    this.seg(this.cyl, this.at(q1, kc, Bv, -17 * S), this.at(q7, kc, Bv, 17 * S), 0.5 * S, col('#5a3e26'));
    for (let k = 1; k <= 5; k++) this.ball(this.sph, this.at(q1, kc, A, -(17 + k * 5) * S, up, -k * 1.5 * S, Bv, Math.sin(t + k) * 3 * S), 1.5 * S, col(k % 2 ? YELLOW : SUPER_RED));
    for (const sd of [-1, 1]) this.seg(this.cyl, u.body.pts[sd < 0 ? J.LHAND : J.RHAND], this.at(q1, kc, Bv, sd * 9 * S, A, -3 * S), 0.3 * S, C('#e8e2d4'));
  };
  HATS.dc_condiment = function (u, H, f, up, r, S, team, col) {
    // A little crown with jewels in team colours, a domino mask, a cape of ketchup red.
    this.seg(this.cyl, this.at(q1, H, up, 5.4 * S), this.at(q2, H, up, 8 * S), 6.4 * S, col(GOLD));
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * TAU;
      this.spike(this.at(q1, H, up, 8 * S, f, Math.cos(a) * 5.6 * S, r, Math.sin(a) * 5.6 * S), up, 1.3 * S, 3 * S, col(GOLD));
    }
    this.ball(this.sph, this.at(q1, H, up, 6.7 * S, f, 6.4 * S), 1.3 * S, col(team.main));
    domino(this, H, f, up, r, S, '#d8261e');
    belt(this, u, f, up, r, S, '#2a8a3a', col, 1.25);
    cape(this, u, f, up, r, S, '#d8261e', team.main, col, { w: 7.4 });
    // A pickle-green waist and mustard-yellow chest; the big C.
    this.axes(this.torus, this.at(q1, chestFront(this, u, f, up, S, 0), f, 0.3 * S), r, f, up, 2.6 * S, 2.6 * S, 2.6 * S, col('#d8261e'));
  };
  const DOTS = ['#e83a3a', '#3a7ae8', '#f2c81e', '#3ac85a', '#e85ab0', '#f08a24'];
  HATS.dc_polkadot = function (u, H, f, up, r, S, team, col) {
    // The white suit, covered in dots (some in team colours), and a hood with round goggles.
    this.axes(this.sph, this.at(q1, H, up, 0.8 * S), r, up, f, 8.5 * S, 8.4 * S, 8.5 * S, col('#f1ede4'));
    for (const sd of [-1, 1]) {
      this.axes(this.torus, this.at(q1, H, f, 7.6 * S, up, 0.8 * S, r, sd * 2.8 * S), r, f, up, 1.8 * S, 1.8 * S, 1.8 * S, C(INK));
      this.ball(this.sph, this.at(q1, H, f, 7.6 * S, up, 0.8 * S, r, sd * 2.8 * S), 1.4 * S, C('#3a3a44'));
    }
    const B = u.body.pts, list = [[J.CHEST, 0, 3, 1], [J.CHEST, 1, -3, -1], [J.PELVIS, 0, 2, -1], [J.CHEST, -1, 0, 1], [J.HEAD, 1, 4, 0], [J.LELB, 0, 0, 0], [J.RELB, 0, 0, 0], [J.LKNEE, 0, 0, 0], [J.RKNEE, 0, 0, 0], [J.HEAD, -1, 3, 0], [J.CHEST, 0, -2, -1.4], [J.PELVIS, -1, 1, 1], [J.CHEST, -1, -3, -1], [J.LHAND, 0, 0, 0], [J.RHAND, 0, 0, 0], [J.PELVIS, 1, -1, 1.5]];
    list.forEach(([j, fw, uy, rs], i) => {
      const p = B[j], d = j === J.CHEST || j === J.PELVIS ? 6.8 : j === J.HEAD ? 7 : 3.2;
      this.ball(this.sph, this.at(q1, p, f, (fw >= 0 ? d : -d) * S, up, uy * S, r, rs * 3 * S), 2.2 * S, col(i % 3 === 0 ? team.main : DOTS[(i + u.id) % DOTS.length]));
    });
  };
  HATS.dc_freeze = function (u, H, f, up, r, S, team, col) {
    // Red goggles, a bald pale-blue head under a glass dome, and the cryo-suit's glowing core.
    for (const sd of [-1, 1]) this.ball(this.gsph, this.at(q1, H, f, 7.4 * S, up, 1 * S, r, sd * 2.7 * S), 1.6 * S, C(u.alive ? '#ff3a2a' : '#5a2a2a'));
    this.axes(this.box, this.at(q1, H, f, 7.2 * S, up, 1 * S), r, up, f, 9.8 * S, 1 * S, 0.6 * S, C(INK));
    this.ball(this.puff, this.at(q1, H, up, 0.8 * S), 11 * S, C('#d6f2ff'));
    this.seg(this.cyl, this.at(q1, H, up, -8.6 * S), this.at(q2, H, up, -10 * S), 9.4 * S, col('#5a6a7a'));
    const c = chestFront(this, u, f, up, S, 0.5);
    this.axes(this.box, c, r, up, f, 10 * S, 9 * S, 1.8 * S, col('#7a8696'));
    this.axes(this.box, this.at(q2, c, f, 0.2 * S), r, up, f, 11 * S, 1.6 * S, 1.6 * S, col(team.main));
    this.ball(this.gsph, this.at(q3, c, f, 1.2 * S, up, 0.6 * S), 2.2 * S, C(u.alive ? '#7fe8ff' : '#3a5a6a'));
    for (const sd of [-1, 1]) this.axes(this.dome, this.at(q1, chestOf(u), r, sd * 7 * S, up, 0.5 * S), r, up, f, 4.6 * S, 3.4 * S, 4.6 * S, col('#7a8696'));
    // The tank on his back.
    this.seg(this.cyl, this.at(q1, chestOf(u), f, -8 * S, up, 4 * S), this.at(q2, pelOf(u), f, -8 * S, up, 2 * S), 3.6 * S, col('#5a6a7a'));
  };
  HATS.dc_penguin = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#2a2224', col, { ry: 5, lift: 1 });
    this.seg(this.cyl, this.at(q1, H, up, 5 * S), this.at(q2, H, up, 5.8 * S), 11 * S, col(INK));
    this.seg(this.cyl, this.at(q1, H, up, 5.6 * S), this.at(q2, H, up, 14 * S), 6.6 * S, col(INK));
    this.seg(this.cyl, this.at(q1, H, up, 6 * S), this.at(q2, H, up, 7.6 * S), 6.75 * S, col(team.main));
    this.spike(this.at(q1, H, f, 7 * S, up, -0.6 * S), f, 1.6 * S, 5.5 * S, col('#e8b8a0'));   // the nose
    this.axes(this.torus, this.at(q1, H, f, 7.6 * S, up, 1.2 * S, r, 2.8 * S), r, f, up, 1.8 * S, 1.8 * S, 1.8 * S, C(GOLD));   // monocle
    this.ball(this.sph, this.at(q1, H, f, 7.8 * S, up, 1.2 * S, r, -2.8 * S), 0.9 * S, C(INK));
    this.seg(this.cyl, this.at(q1, H, f, 7.4 * S, up, -3 * S, r, 1 * S), this.at(q2, H, f, 13 * S, up, -2 * S, r, 4 * S), 0.35 * S, C(INK));   // cigarette holder
    this.ball(this.gsph, this.at(q1, H, f, 13 * S, up, -2 * S, r, 4 * S), 0.6 * S, C('#ff8a3a'));
    const c = chestOf(u), pe = pelOf(u);
    this.axes(this.box, this.at(q2, c, f, 8.4 * S, up, -3 * S), r, up, f, 5 * S, 14 * S, 1 * S, C('#f4f4f4'));
    for (const sd of [-1, 1]) this.axes(this.sph, this.at(q2, c, f, 9.4 * S, up, 3.4 * S, r, sd * 1.6 * S), r, up, f, 1.6 * S, 1.1 * S, 0.7 * S, col(team.main));
    for (const sd of [-1, 1]) panel(this, this.at(k1, pe, f, -6 * S, r, sd * 3 * S, up, 2 * S), this.at(k2, pe, f, -8 * S, r, sd * 4 * S, up, -12 * S), r, 3.6 * S, 0.8 * S, col(INK));
  };
  HATS.dc_grundy = function (u, H, f, up, r, S, team, col) {
    // Wild white hair, sunken eyes, a torn old suit.
    this.axes(this.sph, this.at(q1, H, up, 3 * S, f, -1 * S), r, up, f, 9.6 * S, 7 * S, 9.6 * S, col('#f2f2ea'));
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * PI - PI / 2;
      this.spike(this.at(q1, H, up, 5 * S, r, Math.sin(a) * 6 * S, f, -2 * S), q2.set(r.x * Math.sin(a) - f.x * 0.4 + up.x, r.y * Math.sin(a) - f.y * 0.4 + up.y, r.z * Math.sin(a) - f.z * 0.4 + up.z).normalize(), 2 * S, 6 * S, col('#f2f2ea'));
    }
    for (const sd of [-1, 1]) this.ball(this.sph, this.at(q1, H, f, 7.4 * S, up, 0.8 * S, r, sd * 2.8 * S), 1.5 * S, C('#4a5a3a'));
    this.axes(this.box, this.at(q1, H, f, 7.4 * S, up, 2.8 * S), r, up, f, 9 * S, 1.6 * S, 1.6 * S, col('#b8bcab'));
    // Rags: a torn shirt, a rope belt, and a rag in team colours round the arm.
    this.axes(this.box, chestFront(this, u, f, up, S, -1), r, up, f, 6 * S, 10 * S, 1 * S, col('#c8c0a8'));
    belt(this, u, f, up, r, S, '#7a6a4a', col, 1.2);
    armband(this, u, f, up, r, S, col, team.main, -1);
  };
  HATS.dc_kingshark = function (u, H, f, up, r, S, team, col) {
    // A great white's head on a man's body: snout, rows of teeth, black eyes, and a dorsal fin.
    const sk = '#6a7f94';
    this.axes(this.sph, this.at(q1, H, f, 4 * S, up, 0.4 * S), r, up, f, 9 * S, 8 * S, 13 * S, col(sk));
    this.axes(this.sph, this.at(q1, H, f, 6 * S, up, -3.8 * S), r, up, f, 7.6 * S, 3 * S, 9.6 * S, col('#e8eef2'));   // pale underjaw
    this.axes(this.sph, this.at(q1, H, f, 8.6 * S, up, -2 * S), r, up, f, 6 * S, 1.8 * S, 6 * S, C('#5a1a22'));        // the mouth
    for (let k = -3; k <= 3; k++) this.spike(this.at(q1, H, f, 11 * S - Math.abs(k) * 0.9 * S, up, -0.8 * S, r, k * 1.6 * S), q2.set(0, -1, 0), 0.7 * S, 2.2 * S, C('#ffffff'));
    for (const sd of [-1, 1]) this.ball(this.sph, this.at(q1, H, f, 7 * S, up, 2.4 * S, r, sd * 6.4 * S), 1.2 * S, C(INK));
    this.spike(this.at(q1, chestOf(u), f, -6 * S, up, 2 * S), q2.set(up.x - f.x * 0.7, up.y - f.y * 0.7, up.z - f.z * 0.7).normalize(), 3.6 * S, 12 * S, col(sk));
    this.axes(this.sph, chestFront(this, u, f, up, S, -3), r, up, f, 5.4 * S, 9 * S, 1.6 * S, col('#e8eef2'));   // white belly
  };
  HATS.dc_lobo = function (u, H, f, up, r, S, team, col) {
    // Long black hair, red eyes, a grin, a leather vest and a belt of skulls.
    hair(this, H, f, up, r, S, '#151418', col, { ry: 7.4, back: 0.6 });
    this.axes(this.sph, this.at(q1, H, f, -5 * S, up, -5 * S), r, up, f, 8 * S, 10 * S, 4.4 * S, col('#151418'));
    for (const sd of [-1, 1]) this.ball(this.gsph, this.at(q1, H, f, 7.6 * S, up, 0.6 * S, r, sd * 2.7 * S), 1.1 * S, C(u.alive ? '#ff3a2a' : '#4a2a2a'));
    this.axes(this.box, this.at(q1, H, f, 7.6 * S, up, -3 * S), r, up, f, 6 * S, 1 * S, 1 * S, C('#ffffff'));
    belt(this, u, f, up, r, S, '#2a2a33', col, 1.05);
    for (const sd of [-1, 0, 1]) this.ball(this.sph, this.at(q1, pelOf(u), f, 7.2 * S, up, 2.2 * S, r, sd * 3.4 * S), 1.4 * S, C('#e8e2d4'));
    cuffs(this, u, f, up, r, S, INK, col, 0.85, 3.2);
    armband(this, u, f, up, r, S, col, team.main, 1);
  };
  HATS.dc_ratcatcher = function (u, H, f, up, r, S, team, col) {
    // The hood, night-vision goggles pushed up, a scarf in team colours.
    hair(this, H, f, up, r, S, '#4a3424', col, { ry: 6.6 });
    this.axes(this.sph, this.at(q1, H, f, -2.6 * S, up, -0.6 * S), r, up, f, 9 * S, 9 * S, 8 * S, col('#7a7a6a'));
    for (const sd of [-1, 1]) this.seg(this.cyl, this.at(q1, H, up, 5 * S, r, sd * 2.8 * S, f, 5 * S), this.at(q2, H, up, 5.6 * S, r, sd * 2.8 * S, f, 8.6 * S), 1.5 * S, C('#3a3a44'));
    this.axes(this.torus, this.at(q1, chestOf(u), up, 4.4 * S), r, up, f, 6 * S, 8 * S, 6 * S, col(team.main));
    this.seg(this.cyl, this.at(q1, chestOf(u), up, 3 * S), this.at(q2, pelOf(u), up, 1 * S), 7.3 * S, col('#8a8a7a'));
    // Sebastian, her rat, rides on her shoulder.
    const sh = this.at(q3, chestOf(u), r, 6 * S, up, 3.6 * S);
    this.axes(this.sph, sh, r, up, f, 2.2 * S, 2 * S, 3.4 * S, col('#7a7068'));
    this.ball(this.sph, this.at(q4, sh, f, 3.4 * S, up, 0.4 * S), 1.5 * S, col('#7a7068'));
    this.ball(this.sph, this.at(q4, sh, f, 3.4 * S, up, 1.8 * S, r, 1 * S), 0.8 * S, col('#d8a0a0'));
    this.seg(this.cyl, this.at(q4, sh, f, -3 * S), this.at(q5, sh, f, -6 * S, up, -4 * S), 0.35 * S, col('#d8a0a0'));
  };
  HATS.dc_thrall = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, ['#3a2a22', '#151418', '#6b4a2e', '#d8c07a'][u.id % 4], col);
    starfish(this, this.at(q4, H, f, 7.8 * S, up, 0.4 * S), f, up, r, S * 0.9, col);
  };
  // A small blue starfish with pink spots, over a face.
  function starfish(P, c, f, up, r, S, col) {
    P.axes(P.sph, c, r, up, f, 3.2 * S, 3.2 * S, 1.4 * S, col('#3a6ad8'));
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * TAU + PI / 2, d = q5.set(r.x * Math.cos(a) + up.x * Math.sin(a), r.y * Math.cos(a) + up.y * Math.sin(a), r.z * Math.cos(a) + up.z * Math.sin(a));
      P.spike(P.at(q6, c, d, 2 * S), d, 1.8 * S, 6 * S, col('#3a6ad8'));
      P.ball(P.sph, P.at(q6, c, d, 3.6 * S, f, 0.8 * S), 0.8 * S, C(k % 2 ? '#ff7ac8' : '#f2c81e'));
    }
  }

  // ---------- weapons ----------
  WEAPONS.dc_ww_sword = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.axes(this.box, along(q1, 1), X, d, Z, 1 * S, 2.4 * S, 4.6 * S, col(GOLD));
    this.axes(this.box, along(q1, 14), X, d, Z, 0.5 * S, 22 * S, 2.2 * S, col('#dfe6ee'));
    this.spike(along(q1, 25), d, 1.1 * S, 4 * S, col('#dfe6ee'));
  };
  WEAPONS.dc_mallet = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.seg(this.cyl, along(q1, -6), along(q2, 26), 1 * S, col('#5a3e26'));
    this.axes(this.cyl, along(q1, 28), X, Z, d, 6 * S, 16 * S, 6 * S, col('#c8202a'));
    for (const sd of [-1, 1]) this.axes(this.cyl, this.at(q1, along(q2, 28), Z, sd * 7.2 * S), X, Z, d, 6.2 * S, 1.6 * S, 6.2 * S, col('#1f1b22'));
  };
  WEAPONS.dc_revolver = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.axes(this.box, along(q1, 2), X, d, Z, 1.6 * S, 4 * S, 2.6 * S, col('#2a2a33'));
    this.seg(this.cyl, along(q1, 4), along(q2, 16), 0.9 * S, col('#9aa3ad'));
  };
  WEAPONS.dc_umbrella = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.seg(this.cyl, along(q1, -8), along(q2, 26), 0.6 * S, col(INK));
    this.spike(along(q1, 4), d, 3 * S, 20 * S, col('#2a2a33'));
    this.axes(this.torus, along(q1, -8), X, d, Z, 1.6 * S, 1.6 * S, 1.6 * S, C(GOLD));
  };
  WEAPONS.dc_freezegun = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.seg(this.cyl, along(q1, -8), along(q2, 18), 2.2 * S, col('#7a8696'));
    this.seg(this.cyl, along(q1, 14), along(q2, 24), 1.3 * S, col('#5a6a7a'));
    this.ball(this.gsph, along(q1, 24), 1.4 * S, C(u.act === 'attack' ? '#e6fdff' : '#7fe8ff'));
    this.axes(this.box, along(q1, 2), X, d, Z, 1.6 * S, 6 * S, 3 * S, col('#9aa6b4'));
  };
  // A ketchup bottle in one hand and a mustard bottle in the other.
  WEAPONS.dc_bottles = function (u, side, col, h, d, X, Z, along) {
    const S = u.S, l = u.body.pts[J.LHAND];
    this.axes(this.cyl, along(q1, 3), X, d, Z, 2 * S, 7 * S, 2 * S, col('#d8261e'));
    this.spike(along(q1, 6.5), d, 1.2 * S, 3 * S, col('#f4f4f4'));
    this.axes(this.cyl, this.at(q1, l, d, 3 * S), X, d, Z, 2 * S, 7 * S, 2 * S, col('#f2c81e'));
    this.spike(this.at(q1, l, d, 6.5 * S), d, 1.2 * S, 3 * S, col('#d8261e'));
  };
  WEAPONS.dc_chain = function (u, side, col, h, d, X, Z, along) {
    const S = u.S, t = wtime() * 8 + u.id;
    let p = q1.copy(h);
    for (let k = 1; k <= 6; k++) {
      const n = this.at(q2, h, d, k * 3.4 * S, Z, Math.sin(t + k * 0.8) * k * 0.4 * S, X, Math.cos(t + k) * k * 0.3 * S);
      this.seg(this.cyl, p, n, 0.7 * S, col('#9aa3ad'));
      p = q1.copy(n);
    }
    this.spike(p, d, 1.6 * S, 5 * S, col('#c9d1dc'));
  };
  WEAPONS.dc_wand = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.seg(this.cyl, along(q1, -2), along(q2, 12), 0.5 * S, C(INK));
    this.seg(this.cyl, along(q1, 10), along(q2, 13), 0.55 * S, C('#ffffff'));
    if (u.alive && Math.random() < 0.5) this.ball(this.gsph, along(q1, 13 + Math.random() * 2), 0.8 * S, C(['#ffffff', '#d9b3ff', '#ffe58a'][(Math.random() * 3) | 0]));
  };
  WEAPONS.dc_magnifier = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.seg(this.cyl, along(q1, -2), along(q2, 7), 0.8 * S, col('#5a3e26'));
    this.axes(this.torus, along(q1, 11), d, X, Z, 3.6 * S, 3.6 * S, 3.6 * S, col(GOLD));
    this.axes(this.sph, along(q1, 11), d, X, Z, 3.2 * S, 0.4 * S, 3.2 * S, C('#bfe9ff'));
  };
  WEAPONS.dc_pdstaff = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.seg(this.cyl, along(q1, -14), along(q2, 28), 0.9 * S, col('#3a3a30'));
    this.spike(along(q1, 28), d, 1.6 * S, 6 * S, col('#9aa3ad'));
    this.ball(this.gsph, along(q1, 26), 1.2 * S, C('#ffb347'));
  };
  WEAPONS.dc_ratlight = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.seg(this.cyl, along(q1, -4), along(q2, 10), 0.9 * S, col('#5a4a3a'));
    this.axes(this.cyl, along(q1, 12), X, d, Z, 2.4 * S, 4 * S, 2.4 * S, col('#7a6a4a'));
    this.ball(this.gsph, along(q1, 12), 1.8 * S, C(u.act === 'attack' ? '#fff3b0' : '#ffd166'));
    if (u.alive) this.ball(this.puff, along(q1, 12), 4 * S, C('#ffe58a'));
  };

  // ---------- whole bodies ----------
  const flat = u => [q8.set(u.fx, 0, u.fz).normalize(), q7.set(-u.fz, 0, u.fx).normalize()];
  // Krypto: a white dog with a red cape, flying.
  BODIES.dc_dog = function (u, f, up, r, S, team, col) {
    const pe = u.P, [fl0, rt0] = flat(u), fl = k5.copy(fl0), rt = k6.copy(rt0), Y = _Y, fur = col('#f4f1ea');
    const g = groundH(pe.x, pe.z), c = q1.set(pe.x, u.alive ? Math.max(g + 10 * S, pe.y - 8 * S) : g + 6 * S, pe.z);
    this.axes(this.sph, c, rt, Y, fl, 6.6 * S, 6.4 * S, 11 * S, fur);
    const head = this.at(q2, c, fl, 11 * S, Y, 6 * S);
    this.ball(this.sph, head, 5.6 * S, fur);
    this.axes(this.sph, this.at(q3, head, fl, 5 * S, Y, -1.6 * S), rt, Y, fl, 3 * S, 2.6 * S, 3.6 * S, fur);
    this.ball(this.sph, this.at(q3, head, fl, 8.4 * S, Y, -1 * S), 1.2 * S, C(INK));
    for (const sd of [-1, 1]) {
      this.ball(this.sph, this.at(q3, head, fl, 4 * S, Y, 1.6 * S, rt, sd * 2.4 * S), 0.9 * S, C(INK));
      this.axes(this.sph, this.at(q3, head, rt, sd * 4.6 * S, Y, -1 * S, fl, -1.4 * S), rt, Y, fl, 1.2 * S, 4 * S, 2.4 * S, col('#e2d6c2'));
    }
    const fly = u.alive && u.t.fly;
    [[7, -1], [7, 1], [-7, -1], [-7, 1]].forEach(([fo, sd], i) => {
      const top = this.at(q4, c, fl, fo * S, rt, sd * 3.6 * S, Y, -3 * S);
      const sw = fly ? -4 * S : Math.sin(u.phase * 1.4 + (i % 2 ? PI : 0) + (i > 1 ? PI / 2 : 0)) * 3 * S;
      const paw = this.at(q5, top, Y, -5 * S, fl, fly ? (fo > 0 ? 3 : -4) * S : sw);
      this.seg(this.cyl, top, paw, 2.2 * S, fur);
      this.ball(this.sph, paw, 2.3 * S, fur);
    });
    this.seg(this.cyl, this.at(q4, c, fl, -10 * S, Y, 2 * S), this.at(q5, c, fl, -15 * S, Y, 7 * S), 1 * S, fur);   // tail up
    // The cape, the collar in team colours, and the S on the tag.
    const t = wtime() * 8 + u.id;
    panel(this, this.at(k1, c, fl, 7 * S, Y, 6 * S), this.at(k2, c, fl, -12 * S, Y, (5 + Math.sin(t) * 2) * S), rt, 4.6 * S, 0.8 * S, col(SUPER_RED));
    this.axes(this.torus, this.at(q3, head, fl, -3 * S, Y, -3 * S), rt, fl, Y, 4.6 * S, 4.6 * S, 4.6 * S, col(team.main));
    this.axes(this.torus, this.at(q3, head, fl, -3.2 * S, Y, -3 * S), rt, fl, Y, 4.2 * S, 5 * S, 4.2 * S, col(team.main));
    diamond(this, this.at(q3, head, fl, 0.6 * S, Y, -6.4 * S), fl, Y, rt, S, 2.6, 2.6, YELLOW, col);
  };
  BODIES.dc_rat = function (u, f, up, r, S, team, col) {
    const pe = u.P, [fl0, rt0] = flat(u), fl = k5.copy(fl0), rt = k6.copy(rt0), Y = _Y, g = groundH(pe.x, pe.z), fur = col('#7a7068');
    const c = q1.set(pe.x, g + 7 * S, pe.z);
    this.axes(this.sph, c, rt, Y, fl, 6 * S, 5.4 * S, 10 * S, fur);
    const head = this.at(q2, c, fl, 10 * S, Y, 1 * S);
    this.axes(this.sph, head, rt, Y, fl, 4 * S, 4 * S, 6 * S, fur);
    this.ball(this.sph, this.at(q3, head, fl, 6 * S), 1.2 * S, col('#e8a0a0'));
    for (const sd of [-1, 1]) {
      this.ball(this.sph, this.at(q3, head, fl, 2 * S, Y, 2.6 * S, rt, sd * 2.8 * S), 2.2 * S, col('#c8a0a0'));
      this.ball(this.sph, this.at(q3, head, fl, 3.4 * S, Y, 1.2 * S, rt, sd * 2 * S), 0.8 * S, C(u.alive ? '#ff3a2a' : INK));
    }
    let p = this.at(q3, c, fl, -9 * S);
    for (let k = 1; k <= 4; k++) {
      const n = this.at(q4, p, fl, -4 * S, rt, Math.sin(wtime() * 10 + u.id + k) * 1.4 * S, Y, (k === 1 ? 1 : -0.4) * S);
      this.seg(this.cyl, p, n, (1.1 - k * 0.15) * S, col('#d8a0a0'));
      p = q3.copy(n);
    }
    this.axes(this.torus, this.at(q3, c, fl, 7 * S), rt, fl, Y, 4.2 * S, 4.2 * S, 4.2 * S, col(team.main));
  };
  BODIES.dc_penguin = function (u, f, up, r, S, team, col) {
    const B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST];
    const c = q1.set((pe.x + ch.x) / 2, (pe.y + ch.y) / 2, (pe.z + ch.z) / 2);
    this.axes(this.sph, c, r, up, f, 8 * S, 14 * S, 8 * S, col(INK));
    this.axes(this.sph, this.at(q2, c, f, 3.6 * S, up, -1 * S), r, up, f, 6 * S, 11 * S, 5 * S, col('#f4f4f4'));
    const h = this.at(q2, c, up, 14 * S);
    this.ball(this.sph, h, 6 * S, col(INK));
    this.spike(this.at(q3, h, f, 5 * S, up, -1 * S), f, 1.8 * S, 5 * S, col('#f0a030'));
    for (const sd of [-1, 1]) {
      this.ball(this.sph, this.at(q3, h, f, 5 * S, up, 1.6 * S, r, sd * 2.2 * S), 1 * S, C('#ffffff'));
      const hn = B[sd < 0 ? J.LHAND : J.RHAND];
      this.seg(this.cyl, this.at(q3, c, r, sd * 7 * S, up, 4 * S), hn, 2 * S, col(INK));
      const ft = B[sd < 0 ? J.LFOOT : J.RFOOT];
      this.axes(this.sph, this.at(q3, ft, f, 2 * S), r, up, f, 2.6 * S, 1.2 * S, 4 * S, col('#f0a030'));
    }
    this.axes(this.torus, this.at(q3, h, up, -5 * S), r, up, f, 4.6 * S, 4.6 * S, 4.6 * S, col(team.main));
    // Rocket pack penguins carry a little rocket.
    if (u.owner && u.owner.alive && u.owner.key === 'dc_penguin') this.seg(this.cyl, this.at(q3, c, f, -8 * S, up, 4 * S), this.at(q4, c, f, -8 * S, up, -6 * S), 2.2 * S, col('#9aa3ad'));
  };
  BODIES.dc_teeth = function (u, f, up, r, S0, team, col) {
    const S = S0 * 1.5, pe = u.P, [fl0, rt0] = flat(u), fl = k5.copy(fl0), rt = k6.copy(rt0), Y = _Y, g = groundH(pe.x, pe.z);
    const chatter = u.alive ? Math.abs(Math.sin(wtime() * 30 + u.id)) * 4 * S : 6 * S;
    const c = q1.set(pe.x, g + 8 * S, pe.z);
    this.axes(this.sph, c, rt, Y, fl, 11 * S, 3 * S, 9 * S, col('#e85a6a'));
    this.axes(this.sph, this.at(q2, c, Y, 6 * S + chatter), rt, Y, fl, 11 * S, 3 * S, 9 * S, col('#e85a6a'));
    for (let k = -3; k <= 3; k++) for (const lift of [2.4, 3.6 + chatter / S]) this.axes(this.box, this.at(q2, c, fl, (8 - Math.abs(k) * 0.6) * S, rt, k * 2.6 * S, Y, lift * S), rt, Y, fl, 2.2 * S, 2.6 * S, 1.6 * S, C('#ffffff'));
    for (const sd of [-1, 1]) this.axes(this.sph, this.at(q2, c, rt, sd * 5 * S, Y, -5 * S, fl, Math.sin(u.phase * 2 + sd) * 2 * S), rt, Y, fl, 2.4 * S, 1.6 * S, 4 * S, col('#f4b030'));
    this.seg(this.cyl, this.at(q2, c, fl, -9 * S, Y, 3 * S), this.at(q3, c, fl, -13 * S, Y, 3 * S), 0.8 * S, col(team.main));   // the wind-up key
    this.axes(this.box, this.at(q2, c, fl, -14 * S, Y, 3 * S), rt, Y, fl, 6 * S, 3 * S, 1 * S, col(team.main));
  };
  BODIES.dc_rabbit = function (u, f, up, r, S, team, col) {
    const pe = u.P, [fl0, rt0] = flat(u), fl = k5.copy(fl0), rt = k6.copy(rt0), Y = _Y, g = groundH(pe.x, pe.z), fur = col('#f4f4f4');
    const hop = u.alive ? Math.abs(Math.sin(u.phase)) * 6 * S : 0;
    const c = q1.set(pe.x, g + 9 * S + hop, pe.z);
    this.axes(this.sph, c, rt, Y, fl, 7 * S, 7 * S, 9 * S, fur);
    const head = this.at(q2, c, fl, 8 * S, Y, 6 * S);
    this.ball(this.sph, head, 5 * S, fur);
    for (const sd of [-1, 1]) {
      this.axes(this.sph, this.at(q3, head, Y, 7 * S, rt, sd * 2 * S, fl, -1 * S), rt, Y, fl, 1.6 * S, 6 * S, 1 * S, fur);
      this.ball(this.sph, this.at(q3, head, fl, 4 * S, Y, 1 * S, rt, sd * 2 * S), 0.9 * S, C('#d84a6a'));
    }
    this.ball(this.sph, this.at(q3, head, fl, 5 * S, Y, -1 * S), 0.9 * S, C('#f08aa0'));
    this.ball(this.sph, this.at(q3, c, fl, -9 * S, Y, 1 * S), 2.6 * S, fur);
    this.axes(this.torus, this.at(q3, head, Y, -4 * S), rt, Y, fl, 3 * S, 3 * S, 3 * S, col(team.main));
  };
  // Starro the Conqueror: a blue starfish standing on two arms, three more in the air, one great eye in the middle.
  const STAR = '#2a5fc8', SPOT = ['#e040a0', '#f0c030'];
  // One arm: a flat cone in the body's plane from the middle out to a point, with spots down the front.
  function starArm(P, a, tip, w0, f, col, S, id) {
    const d = q5.set(tip.x - a.x, tip.y - a.y, tip.z - a.z), L = d.length() || 1;
    d.multiplyScalar(1 / L);
    const side = k3.crossVectors(d, f).normalize(), n = k4.crossVectors(side, d).normalize();
    P.axes(P.cone, a, side, d, n, w0, L, 3.6 * S, col(STAR));
    for (let k = 0; k < 3; k++) {
      const t = 0.3 + k * 0.22;
      P.ball(P.sph, q6.set(a.x + d.x * L * t + n.x * 3.4 * S * (1 - t), a.y + d.y * L * t + n.y * 3.4 * S * (1 - t), a.z + d.z * L * t + n.z * 3.4 * S * (1 - t)), (2.4 - k * 0.5) * S, C(SPOT[(k + id) % 2]));
    }
  }
  BODIES.dc_starro = function (u, f, up, r, S, team, col) {
    const B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST], hd = B[J.HEAD];
    const core = k1.set(pe.x * 0.45 + ch.x * 0.55, pe.y * 0.45 + ch.y * 0.55, pe.z * 0.45 + ch.z * 0.55);
    // Five arms: two to stand on, two to grab with, one overhead.
    for (const sd of [-1, 1]) {
      const ft = B[sd < 0 ? J.LFOOT : J.RFOOT], hn = B[sd < 0 ? J.LHAND : J.RHAND];
      starArm(this, k2.copy(this.at(q3, core, r, sd * 4 * S, up, -4 * S)), k5.copy(this.at(q4, ft, up, -3 * S, r, sd * 9 * S)), 12 * S, f, col, S, 0);
      // The upper arms spread out like a star's, and sweep toward the hands when Starro strikes.
      const k = u.act === 'attack' || u.casting > 0 ? Math.sin(Math.min(1, u.act === 'attack' ? u.actT : u.castT / Math.max(0.1, (u.castSk && u.castSk.lock) || 1)) * PI) : 0;
      const tip = k6.copy(this.at(q4, core, r, sd * 31 * S, up, 10 * S));
      tip.lerp(hn, k * 0.8);
      starArm(this, k2.copy(this.at(q3, core, r, sd * 5 * S, up, 3 * S)), tip, 11 * S, f, col, S, 1);
    }
    starArm(this, k2.copy(this.at(q3, core, up, 5 * S)), k5.copy(this.at(q4, hd, up, 20 * S, f, -3 * S)), 11 * S, f, col, S, 0);
    this.axes(this.sph, core, r, up, f, 16 * S, 16 * S, 6 * S, col(STAR));
    // The eye, with a ring in team colours.
    const eye = k2.copy(this.at(q2, core, f, 5 * S));
    this.axes(this.sph, eye, r, up, f, 6.4 * S, 6.4 * S, 2.4 * S, C('#f4f1ea'));
    this.axes(this.sph, this.at(q2, eye, f, 1.4 * S), r, up, f, 3.8 * S, 3.8 * S, 1.6 * S, C(u.alive ? '#3a8ad8' : '#4a4a5a'));
    this.axes(this.sph, this.at(q2, eye, f, 2.6 * S), r, up, f, 1.4 * S, 2.6 * S, 0.8 * S, C(INK));
    this.axes(this.torus, this.at(q2, eye, f, 0.4 * S), r, f, up, 7.4 * S, 7.4 * S, 7.4 * S, col(team.main));
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * TAU;
      this.ball(this.sph, this.at(q2, core, f, 4.4 * S, r, Math.cos(a) * 12 * S, up, Math.sin(a) * 12 * S), 2 * S, C(SPOT[k % 2]));
    }
  };

  // Lobo's Spacehog: a chopper with a skull on the front.
  const prevHog = Painter.prototype.hog;
  Painter.prototype.hog = function (u, pe, f, up, r, S0, col) {
    if (!u.t.dcBike) return prevHog.call(this, u, pe, f, up, r, S0, col);
    const S = S0 * 1.3, g = groundH(pe.x, pe.z), fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q7.set(-u.fz, 0, u.fx).normalize(), Y = _Y;
    const c = q1.set(pe.x, g + 8 * S, pe.z), chrome = col('#c9d1dc'), dark = col('#26242c');
    this.axes(this.box, c, rt, Y, fl, 8 * S, 7 * S, 26 * S, dark);
    this.axes(this.box, this.at(q2, c, Y, 4 * S, fl, 6 * S), rt, Y, fl, 9 * S, 4 * S, 10 * S, col(TEAM[u.home].main));   // the tank
    this.seg(this.cyl, this.at(q2, c, fl, 10 * S, Y, 2 * S), this.at(q3, c, fl, 22 * S, Y, -4 * S), 1 * S, chrome);   // forks
    for (const fo of [22, -14]) this.axes(this.torus, this.at(q2, c, fl, fo * S, Y, -4 * S), Y, rt, fl, 6 * S, 6 * S, 6 * S, dark);
    for (const fo of [22, -14]) this.axes(this.cyl, this.at(q2, c, fl, fo * S, Y, -4 * S), fl, rt, q3.set(0, -1, 0), 2 * S, 3 * S, 2 * S, chrome);
    this.ball(this.sph, this.at(q2, c, fl, 14 * S, Y, 6 * S), 3.4 * S, C('#e8e2d4'));   // skull
    for (const sd of [-1, 1]) {
      this.ball(this.sph, this.at(q3, c, fl, 16.8 * S, Y, 6.6 * S, rt, sd * 1.2 * S), 0.9 * S, C(INK));
      this.seg(this.cyl, this.at(q3, c, fl, -10 * S, Y, -2 * S, rt, sd * 5 * S), this.at(q4, c, fl, -22 * S, Y, 0, rt, sd * 5 * S), 1.2 * S, chrome);   // exhausts
      this.seg(this.cyl, this.at(q3, c, fl, 10 * S, Y, 10 * S), this.at(q4, c, fl, 8 * S, Y, 12 * S, rt, sd * 8 * S), 0.6 * S, chrome);   // handlebars
    }
    if (u.alive && u.chargeT > 0) for (let i = 0; i < 2; i++) this.ball(this.gsph, this.at(q3, c, fl, -24 * S, Y, Math.random() * 2 * S, rt, (i ? 5 : -5) * S), (1.5 + Math.random()) * S, C('#ffb347'));
  };

  // Batman in his smoke still wears his own side's colours, and the smoke hangs round him.
  const baseUnit = Painter.prototype.unit;
  Painter.prototype.unit = function (u) {
    if (u.dcVanish && u.hidden && u.alive) {
      u.hidden = false;
      baseUnit.call(this, u);
      u.hidden = true;
      const c = u.body.pts[J.CHEST];
      for (let i = 0; i < 3; i++) this.ball(this.puff, q1.set(c.x + (Math.random() - 0.5) * 30, c.y + (Math.random() - 0.5) * 30, c.z + (Math.random() - 0.5) * 30), 10 + Math.random() * 8, C('#3a3d48'));
      return;
    }
    baseUnit.call(this, u);
  };

  // ---------- overlays ----------
  OVERLAYS.push(function (u, f, up, r, S, team, col) {
    const B = u.body.pts, t = u.t, now = wtime();
    if (!u.alive) return;
    // Plastic Man's punches stretch across the room.
    if (u.key === 'dc_plasticman' && u.act === 'attack' && u.actT > 0.35 && u.actT < 0.8) {
      const k = Math.sin((u.actT - 0.35) / 0.45 * PI), sh = this.at(q1, B[J.CHEST], r, (u.alt ? -6.4 : 6.4) * S, up, -2.2 * S);
      const T = u.target, reach = t.reach * S * k;
      const end = T && T.alive ? q2.copy(sh).lerp(T.body.pts[J.CHEST], Math.min(1, reach / Math.max(1, sh.distanceTo(T.body.pts[J.CHEST])))) : this.at(q2, sh, f, reach);
      this.seg(this.cyl, sh, end, 2.4 * S, col('#d8202a'));
      this.ball(this.sph, end, 4 * S * (0.6 + k * 0.6), col(PAL.skin));
    }
    // Batman's grapple line.
    if (u.leaping && u.dcGrapple && u.dcGrapple.alive) this.seg(this.cyl, B[J.RHAND], this.at(q1, u.dcGrapple.body.pts[J.HEAD], _Y, 30), 0.35 * S, C('#2a2a33'));
    // The Penguin's umbrella, open, carrying him off.
    if (u.dcUmbrella > now && u.leaping) {
      const h = B[J.RHAND], top = this.at(q1, h, _Y, 22 * S);
      this.seg(this.cyl, h, top, 0.5 * S, C(INK));
      this.axes(this.dome, top, _X, _Y, _Z, 18 * S, 6 * S, 18 * S, C(INK));
      this.axes(this.cyl, this.at(q2, top, _Y, 6 * S), _X, _Y, _Z, 1 * S, 4 * S, 1 * S, C('#9aa3ad'));
      for (let k = 0; k < 3; k++) { const a = now * 30 + k * 2.1; this.axes(this.box, this.at(q2, top, _Y, 8 * S), q3.set(Math.cos(a), 0, Math.sin(a)), _Y, q4.set(-Math.sin(a), 0, Math.cos(a)), 20 * S, 0.4 * S, 1.6 * S, C('#5a5a66')); }
    }
    // A starfish over the face of anyone Starro has taken.
    if (u.dcMark === 'starro' && u.key !== 'dc_thrall' && !t.body) starfish(this, this.at(q4, B[J.HEAD], f, 7.8 * S, up, 0.4 * S), f, up, r, S * 0.9, col);
    // The Anti-Life Equation: eyes burning red, a dark aura.
    if (u.dcMark === 'antilife') {
      const h = B[J.HEAD];
      for (const sd of [-1, 1]) this.ball(this.gsph, this.at(q1, h, f, 7.8 * S, up, 0.4 * S, r, sd * 2.6 * S), 1.2 * S, C('#ff3a2a'));
      if (Math.random() < 0.4) this.ball(this.puff, this.at(q1, B[J.CHEST], up, (Math.random() - 0.3) * 20 * S, r, (Math.random() - 0.5) * 16 * S), 4 * S, C('#3a1a2a'));
    }
    // Kryptonite poisoning.
    if (u.dcKrypto > now) {
      const c = B[J.CHEST];
      this.ball(this.puff, c, 14 * S, C('#5fff5a'));
      if (Math.random() < 0.5) this.ball(this.gsph, q1.set(c.x + (Math.random() - 0.5) * 20 * S, c.y + Math.random() * 16 * S, c.z + (Math.random() - 0.5) * 20 * S), 0.9 * S, C('#9fff8a'));
    }
    // Roots round the legs.
    if (u.dcRooted > now) for (const j of [J.LKNEE, J.RKNEE]) {
      const k = B[j], g = groundH(k.x, k.z);
      for (let i = 0; i < 2; i++) this.seg(this.cyl, q1.set(k.x + (i ? 4 : -4) * S, g, k.z + (i ? -3 : 3) * S), q2.set(k.x, k.y + 4 * S, k.z), 1.2 * S, C(i ? '#5a3e26' : '#4a7a34'));
    }
    // Asleep.
    if (u.dcSleep > now && u.stun > 0) {
      const h = B[J.HEAD], k = (now * 0.8 + u.id * 0.37) % 1;
      this.ball(this.gsph, q1.set(h.x + k * 8 * S, h.y + (8 + k * 18) * S, h.z), (1 + k) * S, C('#d9b3ff'));
    }
  });

  // ---------- projectiles ----------
  const trail = (P, p, nx, ny, nz, len, rad, hex) => P.seg(P.gcyl, q1.set(p.x - nx * len, p.y - ny * len, p.z - nz * len), p, rad, C(hex));
  PROJ_PAINT.dc_batarang = function (p, nx, ny, nz) {
    const a = wtime() * 30, X = q2.set(Math.cos(a), 0, Math.sin(a)), Z = q3.set(-Math.sin(a), 0, Math.cos(a));
    this.axes(this.box, p, X, _Y, Z, 9, 0.8, 2.4, C(INK));
    this.axes(this.box, p, Z, _Y, X, 2.6, 0.9, 3, C(INK));
  };
  PROJ_PAINT.dc_ringbolt = function (p, nx, ny, nz) { this.ball(this.gsph, p, 2.6, C('#c9ffc9')); trail(this, p, nx, ny, nz, 22, 1.4, LANTERN); };
  PROJ_PAINT.dc_zspark = function (p, nx, ny, nz) {
    const a = wtime() * 12;
    this.ball(this.gsph, p, 2.6, C('#ffffff'));
    for (let k = 0; k < 4; k++) this.spike(p, q2.set(Math.cos(a + k * HALF_PI), Math.sin(a + k * HALF_PI), 0.3), 1.2, 5, C(k % 2 ? '#d9b3ff' : '#ffe58a'));
  };
  PROJ_PAINT.dc_jokershot = function (p, nx, ny, nz) { this.ball(this.gsph, p, 1.4, C('#fff3b0')); trail(this, p, nx, ny, nz, 24, 0.4, '#fff7d6'); };
  PROJ_PAINT.dc_umbshot = PROJ_PAINT.dc_jokershot;
  PROJ_PAINT.dc_gascan = function (p) {
    this.axes(this.cyl, p, _X, _Y, _Z, 2.4, 6, 2.4, C('#7a3a9a'));
    this.ball(this.puff, p, 4, C('#7fff5a'));
  };
  PROJ_PAINT.dc_cork = function (p, nx, ny, nz) {
    // A boxing glove on a spring.
    this.ball(this.sph, p, 4.2, C('#d8202a'));
    this.seg(this.cyl, p, q1.set(p.x - nx * 14, p.y - ny * 14, p.z - nz * 14), 0.8, C('#c9d1dc'));
  };
  PROJ_PAINT.dc_kitebomb = function (p) {
    const a = wtime() * 8, d1 = q2.set(Math.cos(a), 1, Math.sin(a)).normalize(), d2 = q3.set(-Math.sin(a), 0, Math.cos(a));
    const n = q4.crossVectors(d1, d2).normalize();
    this.axes(this.box, p, d1, d2, n, 7, 7, 0.6, C('#ff5f3a'));
    this.ball(this.gsph, q1.set(p.x, p.y - 4, p.z), 1, C('#ffd23a'));
  };
  PROJ_PAINT.dc_sauce = function (p, nx, ny, nz) {
    const c = p.mustard ? '#f2c81e' : '#d8261e';
    this.ball(this.sph, p, 3, C(c));
    this.seg(this.cyl, q1.set(p.x - nx * 10, p.y - ny * 10, p.z - nz * 10), p, 1.8, C(c));
  };
  PROJ_PAINT.dc_dot = function (p) {
    const i = Math.abs(Math.round(p.x * 7 + p.z * 3)) % DOTS.length;
    this.ball(this.gsph, p, p.stuck ? 3.4 + Math.sin(wtime() * 30) * 0.8 : 3, C(DOTS[i]));
  };
  PROJ_PAINT.dc_icebeam = function (p, nx, ny, nz) { this.ball(this.gsph, p, 2.4, C('#e6fdff')); trail(this, p, nx, ny, nz, 34, 1.4, '#7fe8ff'); };
  PROJ_PAINT.dc_procket = function (p, nx, ny, nz) {
    // A penguin strapped to a rocket.
    const n = q2.set(nx, ny, nz), side = q3.crossVectors(n, _Y).normalize(), upv = q4.crossVectors(side, n).normalize();
    this.axes(this.sph, p, side, n, upv, 3.4, 6, 3.4, C(INK));
    this.axes(this.sph, this.at(q5, p, upv, 1.4), side, n, upv, 2.4, 4.6, 2.4, C('#f4f4f4'));
    this.spike(this.at(q5, p, n, 5), n, 1, 3, C('#f0a030'));
    this.ball(this.gsph, this.at(q5, p, n, -7), 2 + Math.random(), C('#ffb347'));
  };
  PROJ_PAINT.dc_starfish = function (p, nx, ny, nz) {
    const a = wtime() * 6, rr = q2.set(Math.cos(a), 0, Math.sin(a)), uu = q3.set(0, 1, 0), ff = q4.crossVectors(rr, uu);
    starfish(this, p, ff, uu, rr, 1.1, C);
  };
  PROJ_PAINT.dc_anvil = function (p) {
    this.axes(this.box, p, _X, _Y, _Z, 18, 6, 9, C('#3a3a44'));
    this.axes(this.box, q1.set(p.x, p.y - 6, p.z), _X, _Y, _Z, 9, 7, 7, C('#3a3a44'));
    this.axes(this.box, q1.set(p.x, p.y - 10, p.z), _X, _Y, _Z, 14, 3, 9, C('#3a3a44'));
    this.spike(q1.set(p.x + 9, p.y, p.z), _X, 3, 7, C('#3a3a44'));
  };

  // ---------- ability effects ----------
  FX_PAINT.dc_beam = function (fx) {
    const k = Math.min(1, fx.life / fx.max * 1.5), w = fx.w * (0.5 + 0.5 * k), off = fx.twin ? fx.twin / 2 : 0;
    for (const sd of fx.twin ? [-1, 1] : [0]) {
      const a = q1.set(fx.from.x + fx.rx * off * sd, fx.from.y, fx.from.z + fx.rz * off * sd), b = q2.set(fx.end.x + fx.rx * off * sd, fx.end.y, fx.end.z + fx.rz * off * sd);
      this.seg(this.gcyl, a, b, w, C(fx.color));
      this.seg(this.gcyl, a, b, w * 0.4, C('#ffffff'));
      this.ball(this.gsph, b, w * 2.5, C(fx.color));
    }
  };
  FX_PAINT.dc_breath = function (fx) {
    const age = 1 - fx.life / fx.max;
    for (let i = 0; i < 6; i++) {
      const d = (i / 6 + age * 0.3) * fx.r, sp = d * 0.45;
      this.ball(this.puff, q1.set(fx.x + fx.fx * d + (Math.random() - 0.5) * sp, fx.y - d * 0.2 + (Math.random() - 0.5) * sp * 0.5, fx.z + fx.fz * d + (Math.random() - 0.5) * sp), 4 + d * 0.18, C(i % 2 ? '#e6fdff' : '#9fe0ff'));
    }
  };
  FX_PAINT.dc_burst = function (fx) { burst(this, fx, fx.r, fx.color, 1 - fx.life / fx.max); };
  FX_PAINT.dc_smoke = function (fx) {
    const k = fx.life / fx.max;
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU + fx.x * 0.01, rr = fx.r * (0.3 + 0.5 * ((i * 37) % 10) / 10);
      this.ball(this.puff, q1.set(fx.x + Math.cos(a) * rr, fx.y + 14 + (i % 3) * 10, fx.z + Math.sin(a) * rr), (16 + (i % 3) * 6) * (0.5 + k * 0.6), C(i % 2 ? '#3a3d48' : '#5a5d68'));
    }
  };
  FX_PAINT.dc_krypto = function (fx) {
    const a = fx.a, b = fx.b;
    if (!a || !b || !a.alive || !b.alive) return;
    const h = a.body.pts[J.RHAND];
    this.ball(this.gsph, h, 2.6, C('#5fff5a'));
    this.seg(this.gcyl, h, b.body.pts[J.CHEST], 0.8 * fx.life / fx.max, C('#9fff8a'));
  };
  FX_PAINT.dc_lasso = function (fx) {
    const a = fx.a, b = fx.b;
    if (!a || !b || !a.alive || !b.alive) return;
    const h = a.body.pts[J.RHAND], c = b.body.pts[J.CHEST], age = fx.max - fx.life;
    if (age < 0.35) {
      // Whirled overhead, then thrown.
      const top = this.at(q3, h, _Y, 10);
      const k = age / 0.35, end = q4.set(top.x + (c.x - top.x) * k, top.y + (c.y - top.y) * k, top.z + (c.z - top.z) * k);
      this.seg(this.gcyl, h, end, 0.6, C('#ffd166'));
      this.axes(this.gtorus, end, _X, _Y, _Z, 7, 7, 7, C('#ffd166'));
      return;
    }
    let p = q1.copy(h);
    for (let i = 1; i <= 6; i++) {
      const t = i / 6, sag = Math.sin(t * PI) * 6;
      const n = q2.set(h.x + (c.x - h.x) * t, h.y + (c.y - h.y) * t - sag, h.z + (c.z - h.z) * t);
      this.seg(this.gcyl, p, n, 0.6, C('#ffd166'));
      p = q1.copy(n);
    }
    this.axes(this.gtorus, c, _X, _Y, _Z, 8 * b.S, 8 * b.S, 8 * b.S, C('#ffe8a0'));
  };
  FX_PAINT.dc_ring = function (fx) {
    const k = 1 - fx.life / fx.max, s = fx.r * (0.3 + 0.8 * k);
    this.axes(this.gtorus, fx, _X, _Y, _Z, s, s, s, C(fx.color));
    this.axes(this.gtorus, q1.set(fx.x, fx.y - 14, fx.z), _X, _Y, _Z, s * 0.8, s * 0.8, s * 0.8, C('#ffffff'));
  };
  FX_PAINT.dc_streak = function (fx) {
    const a = fx.a, b = fx.b, k = fx.life / fx.max;
    let p = q1.set(a.x, a.y, a.z);
    for (let i = 1; i <= 6; i++) {
      const t = i / 6, j = i < 6 ? 8 : 0;
      const n = q2.set(a.x + (b.x - a.x) * t + (Math.random() - 0.5) * j, a.y + (b.y - a.y) * t + (Math.random() - 0.5) * j, a.z + (b.z - a.z) * t + (Math.random() - 0.5) * j);
      this.seg(this.gcyl, p, n, (fx.big ? 2.4 : 1.4) * k, C(i % 2 ? '#fff36a' : '#ffd23a'));
      p = q1.copy(n);
    }
    this.seg(this.gcyl, q3.set(a.x, a.y, a.z), q4.set(b.x, b.y, b.z), 3 * k, C('#d8202a'));
  };
  FX_PAINT.dc_tornado = function (fx) {
    // A funnel of dust and a few streaks of yellow lightning, spinning.
    const t = wtime() * 9, k = Math.min(1, fx.life / 0.4, (fx.max - fx.life) / 0.2);
    for (let lv = 0; lv < 5; lv++) {
      const h = lv * 18, rad = (22 + lv * 11) * k;
      for (let i = 0; i < 7; i++) {
        const a = t + i / 7 * TAU + lv * 0.7;
        this.ball(this.puff, q1.set(fx.x + Math.cos(a) * rad, fx.y + 6 + h, fx.z + Math.sin(a) * rad), 5 + lv, C(lv % 2 ? '#d8cdb8' : '#efe6d4'));
      }
    }
    for (let i = 0; i < 2; i++) {
      const a = t * 1.3 + i * PI, h = 10 + ((t * 20 + i * 40) % 70), rad = (22 + h * 0.6) * k;
      const p = q1.set(fx.x + Math.cos(a) * rad, fx.y + h, fx.z + Math.sin(a) * rad);
      this.seg(this.gcyl, p, q2.set(fx.x + Math.cos(a + 0.6) * rad, fx.y + h + 8, fx.z + Math.sin(a + 0.6) * rad), 1, C('#fff36a'));
    }
  };
  FX_PAINT.dc_fist = function (fx) {
    const T = fx.T;
    if (!T) return;
    const k = Math.min(1, (fx.max - fx.life) / 0.3), c = T.body.pts[J.CHEST];
    const p = q1.set(fx.a.x + (c.x - fx.a.x) * k, fx.a.y + (c.y - fx.a.y) * k, fx.a.z + (c.z - fx.a.z) * k);
    const d = q2.set(c.x - fx.a.x, 0, c.z - fx.a.z).normalize(), side = q3.set(-d.z, 0, d.x);
    // A giant green boxing glove (lit, so it reads as a solid shape) with a glow round it.
    this.seg(this.gcyl, fx.a, p, 1.2, C(LANTERN));
    this.axes(this.sph, p, side, _Y, d, 12, 11, 13, C('#3ae85a'));
    this.axes(this.sph, this.at(q4, p, side, -11, d, -2, _Y, 2), side, _Y, d, 4.6, 6, 5, C('#3ae85a'));
    this.axes(this.sph, this.at(q4, p, d, -12), side, _Y, d, 8, 8, 5, C('#2ac84a'));
    for (let i = -1.5; i <= 1.5; i++) this.ball(this.sph, this.at(q4, p, d, 11, _Y, i * 4.6, side, 2), 3.4, C('#7aff8a'));
    this.ball(this.puff, p, 17, C(LANTERN));
  };
  FX_PAINT.dc_dome = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    const k = Math.sin(Math.min(1, (fx.max - fx.life) / fx.max) * PI);
    this.axes(this.flash, q1.set(u.P.x, groundH(u.P.x, u.P.z), u.P.z), _X, _Y, _Z, fx.r * 0.8 * k + 10, fx.r * 0.5 * k + 6, fx.r * 0.8 * k + 10, C(LANTERN));
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; this.ball(this.gsph, q1.set(u.P.x + Math.cos(a) * fx.r * 0.8 * k, groundH(u.P.x, u.P.z) + 3, u.P.z + Math.sin(a) * fx.r * 0.8 * k), 2.4, C('#9fffa8')); }
  };
  FX_PAINT.dc_gun = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    const h = u.body.pts[J.RHAND], d = q2.set(u.fx, 0, u.fz), side = q3.set(-u.fz, 0, u.fx), a = wtime() * 30;
    for (let i = 0; i < 4; i++) {
      const o = this.at(q4, h, side, Math.cos(a + i * HALF_PI) * 2.6, _Y, Math.sin(a + i * HALF_PI) * 2.6);
      this.seg(this.gcyl, o, this.at(q5, o, d, 24), 0.9, C(LANTERN));
    }
    this.axes(this.gsph, this.at(q4, h, d, 2), side, _Y, d, 5, 5, 6, C('#9fffa8'));
  };
  FX_PAINT.dc_clue = function (fx) {
    const T = fx.T;
    if (!T || !T.alive) return;
    const h = T.body.pts[J.HEAD], bob = Math.sin(wtime() * 4) * 2, c = q1.set(h.x, h.y + 22 * T.S + bob, h.z);
    this.axes(this.gtorus, c, this.camX || _X, _Z, _Y, 6, 6, 6, C(GOLD));
    this.billboard(this.qmark, q2.set(c.x, c.y + 14, c.z), 12, C('#ffffff'));
  };
  FX_PAINT.dc_coil = function (fx) {
    const T = fx.T;
    if (!T || !T.alive) return;
    const pe = T.body.pts[J.PELVIS], ch = T.body.pts[J.CHEST], S = T.S;
    for (let i = 0; i < 4; i++) {
      const t = i / 3, c = q1.set(pe.x + (ch.x - pe.x) * t, pe.y + (ch.y - pe.y) * t - 6 * S, pe.z + (ch.z - pe.z) * t);
      this.axes(this.torus, c, _X, _Y, _Z, 9 * S, 14 * S, 9 * S, C('#d8202a'));
    }
    this.ball(this.sph, q1.set(ch.x, ch.y + 6 * S, ch.z), 4 * S, C(PAL.skin));   // his grinning head on top
    this.ball(this.sph, q1.set(ch.x, ch.y + 9 * S, ch.z), 3.6 * S, C('#151418'));
  };
  FX_PAINT.dc_mallet = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    const k = 1 - fx.life / fx.max, h = u.body.pts[J.RHAND], d = q2.set(u.fx, 0, u.fz), side = q3.set(-u.fz, 0, u.fx);
    const swing = k < 0.55 ? -0.4 + k * 2 : 0.7;
    const dir = q4.set(d.x * Math.sin(swing) * 1, Math.cos(swing), d.z * Math.sin(swing)).normalize();
    const head = this.at(q5, h, dir, 40 * u.S);
    this.seg(this.cyl, h, head, 2.4 * u.S, C('#d8202a'));
    this.axes(this.cyl, head, dir, side, q6.crossVectors(dir, side), 12 * u.S, 30 * u.S, 12 * u.S, C('#d8202a'));
  };
  FX_PAINT.dc_roots = function (fx) {
    const age = fx.max - fx.life, grow = Math.min(1, age / 0.3), fade = Math.min(1, fx.life / 0.4), h = 30 * grow * fade;
    if (h < 1) return;
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU + fx.x * 0.01, rr = fx.r * (0.2 + 0.75 * ((i * 53) % 10) / 10);
      const dir = q2.set(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3).normalize();
      this.spike(q1.set(fx.x + Math.cos(a) * rr, fx.y - 2, fx.z + Math.sin(a) * rr), dir, 3, h * (0.7 + (i % 3) * 0.2), C(i % 2 ? '#5a3e26' : '#4a7a34'));
    }
    this.axes(this.sph, q1.set(fx.x, fx.y, fx.z), _X, _Y, _Z, fx.r, 1.5, fx.r, C('#3a5a28'));
  };
  FX_PAINT.dc_spell = function (fx) {
    const k = 1 - fx.life / fx.max, s = fx.r * (0.4 + 0.7 * k);
    this.axes(this.gtorus, q1.set(fx.x, fx.y + 4, fx.z), _X, _Y, _Z, s, s, s, C(fx.color));
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + k * 4;
      this.ball(this.gsph, q1.set(fx.x + Math.cos(a) * s, fx.y + 8 + k * 40, fx.z + Math.sin(a) * s), 2, C(i % 2 ? '#ffffff' : fx.color));
    }
  };
  FX_PAINT.dc_gas = function (fx) {
    const k = Math.min(1, fx.life / 0.8, (fx.max - fx.life) / 0.3), t = wtime();
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + t * 0.4, rr = fx.r * (0.3 + 0.55 * ((i * 41) % 10) / 10);
      this.ball(this.puff, q1.set(fx.x + Math.cos(a) * rr, fx.y + 10 + (i % 3) * 9 + Math.sin(t * 2 + i) * 3, fx.z + Math.sin(a) * rr), (18 + (i % 3) * 5) * k, C(i % 3 ? '#7fff5a' : '#b8ff9a'));
    }
  };
  FX_PAINT.dc_flag = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    const h = u.body.pts[J.LHAND], d = q2.set(u.fx, 0.15, u.fz).normalize(), side = q3.set(-u.fz, 0, u.fx);
    const k = Math.min(1, (fx.max - fx.life) / 0.15), tip = this.at(q4, h, d, 16 * k);
    this.seg(this.cyl, h, tip, 0.4, C('#9aa3ad'));
    this.axes(this.box, this.at(q5, tip, _Y, -3.5), side, _Y, d, 0.4, 7 * k, 12 * k, C('#ffffff'));
    this.axes(this.box, this.at(q5, tip, _Y, -3.5, side, 0.3), side, _Y, d, 0.4, 2.6 * k, 9 * k, C('#d81e3a'));
  };
  FX_PAINT.dc_omega = function (fx) {
    const b = fx.b;
    if (!b) return;
    const a = fx.a, c = b.body.pts[J.CHEST], k = fx.life / fx.max;
    const mx = (a.x + c.x) / 2 + fx.rx * fx.side * 60, my = Math.max(a.y, c.y) + 30, mz = (a.z + c.z) / 2 + fx.rz * fx.side * 60;
    let p = q1.set(a.x, a.y, a.z);
    for (let i = 1; i <= 8; i++) {
      const t = i / 8, u1 = 1 - t;
      const n = q2.set(u1 * u1 * a.x + 2 * u1 * t * mx + t * t * c.x, u1 * u1 * a.y + 2 * u1 * t * my + t * t * c.y, u1 * u1 * a.z + 2 * u1 * t * mz + t * t * c.z);
      this.seg(this.gcyl, p, n, (fx.dark ? 1 : 2.4) * (0.4 + 0.6 * k), C(fx.dark ? '#8a1a2a' : '#ff3a2a'));
      if (!fx.dark) this.seg(this.gcyl, p, n, 0.8, C('#ffd8c8'));
      p = q1.copy(n);
    }
  };
  FX_PAINT.dc_boom = function (fx) {
    const k = Math.sin(Math.min(1, (fx.max - fx.life) / fx.max) * PI), t = wtime() * 4;
    const d = q2.set(Math.cos(t * 0.2), 0, Math.sin(t * 0.2)), side = q3.set(-d.z, 0, d.x);
    this.axes(this.gtorus, q1.set(fx.x, fx.y, fx.z), side, d, _Y, 34 * k, 34 * k, 40 * k, C('#7fd6ff'));
    this.axes(this.gtorus, q1.set(fx.x, fx.y, fx.z), side, d, _Y, 24 * k, 24 * k, 30 * k, C('#ffffff'));
    this.axes(this.flash, q1.set(fx.x, fx.y, fx.z), side, d, _Y, 26 * k, 4, 32 * k, C('#c9f1ff'));
  };
  FX_PAINT.dc_squirt = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    for (const [j, hex] of [[J.RHAND, '#d8261e'], [J.LHAND, '#f2c81e']]) {
      const h = u.body.pts[j];
      for (let i = 0; i < 3; i++) {
        const a = (Math.random() - 0.5) * 0.9, d = q2.set(u.fx * Math.cos(a) - u.fz * Math.sin(a), 0, u.fz * Math.cos(a) + u.fx * Math.sin(a));
        const end = q3.set(h.x + d.x * fx.r * 0.8, groundH(h.x, h.z) + 6, h.z + d.z * fx.r * 0.8);
        this.seg(this.cyl, h, end, 1.4, C(hex));
      }
    }
  };
  FX_PAINT.dc_puddle = function (fx) {
    const k = Math.min(1, fx.life / 1, (fx.max - fx.life) / 0.3);
    this.axes(this.sph, q1.set(fx.x, fx.y + 0.6, fx.z), _X, _Y, _Z, fx.r * k, 0.8, fx.r * 0.7 * k, C('#c81e1e'));
    this.axes(this.sph, q1.set(fx.x + fx.r * 0.3, fx.y + 0.9, fx.z - fx.r * 0.2), _X, _Y, _Z, fx.r * 0.4 * k, 0.8, fx.r * 0.3 * k, C('#e8c020'));
  };
  FX_PAINT.dc_icepatch = function (fx) {
    const k = Math.min(1, fx.life / 0.6, (fx.max - fx.life) / 0.15);
    this.axes(this.sph, q1.set(fx.x, fx.y + 0.8, fx.z), _X, _Y, _Z, fx.r * k, 1, fx.r * k, C('#d6f2ff'));
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU + fx.z * 0.01, rr = fx.r * (0.3 + 0.6 * ((i * 29) % 10) / 10);
      this.spike(q1.set(fx.x + Math.cos(a) * rr, fx.y, fx.z + Math.sin(a) * rr), q2.set(Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4).normalize(), 4 * k, (14 + (i % 3) * 8) * k, C(i % 2 ? '#bfe9ff' : '#ffffff'));
    }
  };
  FX_PAINT.dc_hook = function (fx) {
    const a = fx.a, b = fx.b;
    if (!a || !b || !a.alive || !b.alive) return;
    const h = a.body.pts[J.RHAND], c = b.body.pts[J.CHEST], age = fx.max - fx.life, k = Math.min(1, age / 0.3);
    const end = q3.set(h.x + (c.x - h.x) * k, h.y + (c.y - h.y) * k, h.z + (c.z - h.z) * k);
    let p = q1.copy(h);
    for (let i = 1; i <= 8; i++) {
      const t = i / 8, n = q2.set(h.x + (end.x - h.x) * t, h.y + (end.y - h.y) * t - Math.sin(t * PI) * 4, h.z + (end.z - h.z) * t);
      this.seg(this.cyl, p, n, 0.7, C('#9aa3ad'));
      p = q1.copy(n);
    }
    this.spike(end, q4.set(c.x - h.x, c.y - h.y, c.z - h.z), 2, 6, C('#c9d1dc'));
  };
})();
