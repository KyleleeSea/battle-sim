'use strict';
// How the East India Company and Walmart look, and their maps: the Supercenter, the parking lot and Fort William. Visual only.

(() => {
  const V = () => new THREE.Vector3();
  const q1 = V(), q2 = V(), q3 = V(), q4 = V(), q5 = V(), q6 = V(), q7 = V(), q8 = V();
  const wtime = () => (typeof W !== 'undefined' && W ? W.time : performance.now() / 1000);
  const COMPANY_RED = '#b8262c', WALMART_BLUE = '#2a6ac0', WALMART_YELLOW = '#ffc220', WIG = '#efece4';

  // ---------- outfits ----------
  const REDCOAT = { torso: COMPANY_RED, limbs: COMPANY_RED, legs: '#efe8da', boot: '#1f1b22', belt: 'main' };
  const CIVIL = { torso: '#3a3346', limbs: '#3a3346', legs: '#2b2b30', boot: '#1f1b22', belt: 'main' };
  const VEST = { torso: '#e8e8ea', limbs: '#e8e8ea', legs: '#3a4a6a', boot: '#2b2b30', belt: 'main' };
  Object.assign(LOOK, {
    redcoat: REDCOAT, sepoy: REDCOAT, clive: REDCOAT,
    eicclerk: { torso: '#5a4a3a', limbs: '#5a4a3a', legs: '#e8dcc0', boot: '#2b2224', belt: 'main' },
    hastings: CIVIL, director: { torso: '#1f1b22', limbs: '#1f1b22', legs: '#1f1b22', boot: '#151418', belt: 'main' }, shareholder: CIVIL,
    teamerchant: { torso: '#6a5a3a', limbs: '#e8dcc0', legs: '#4a3a2a', boot: '#2b2224', belt: 'main' },
    spicetrader: { torso: '#7a3a2a', limbs: '#7a3a2a', legs: '#4a3a2a', boot: '#2b2224', belt: 'main' },
    greeter: VEST, cashier: VEST, manager: { torso: '#7fa8d8', limbs: '#7fa8d8', legs: '#2b2b30', boot: '#1f1b22', belt: 'main' },
    cartpusher: { torso: '#5a6a7a', limbs: '#5a6a7a', legs: '#3a4a6a', boot: '#2b2b30', belt: 'main' },
    security: { torso: '#1f2430', limbs: '#1f2430', legs: '#1f2430', boot: '#151418', belt: 'main' },
    samwalton: { torso: '#f4f4f4', limbs: '#f4f4f4', legs: '#5a5a66', boot: '#3a2a22', belt: 'main' },
    greatvalue: VEST,
  });
  const SHOPPER_TOPS = ['#c0302a', '#2a8a5a', '#8a3ab0', '#e07a2a', '#3a6ad8', '#d84a8a', '#5a5a66'];

  // ---------- shared bits ----------
  function wig(P, H, f, up, r, S, col) {
    P.axes(P.dome, P.at(q1, H, up, 1 * S), r, up, f, 8.8 * S, 7.4 * S, 8.8 * S, col(WIG));
    for (const sd of [-1, 1]) P.ball(P.sph, P.at(q1, H, r, sd * 7.6 * S, up, -1.5 * S, f, -1 * S), 2.6 * S, col(WIG));
    P.ball(P.sph, P.at(q1, H, f, -7.5 * S, up, -3 * S), 2.2 * S, col('#2b2b30'));   // the queue's black ribbon
  }
  function tricorn(P, H, f, up, r, S, col, cockade) {
    const lift = 5.4 * S;
    P.seg(P.cyl, P.at(q1, H, up, lift - 1 * S), P.at(q2, H, up, lift + 3 * S), 7 * S, col('#1d1a1e'));
    for (let k = 0; k < 3; k++) {
      const a = k / 3 * TAU + PI / 6, c = Math.cos(a), sn = Math.sin(a);
      P.axes(P.box, P.at(q1, H, up, lift + 1.4 * S, f, c * 8 * S, r, sn * 8 * S), q3.set(f.x * c + r.x * sn, f.y * c + r.y * sn, f.z * c + r.z * sn), up, q4.set(-f.x * sn + r.x * c, -f.y * sn + r.y * c, -f.z * sn + r.z * c), 2.4 * S, 4 * S, 9 * S, col('#1d1a1e'));
    }
    if (cockade) P.ball(P.sph, P.at(q1, H, up, lift + 1.6 * S, f, 7 * S, r, 3 * S), 1.6 * S, col(cockade));
  }
  function crossbelts(P, u, f, up, r, S, col) {
    const ch = u.body.pts[J.CHEST], pe = u.body.pts[J.PELVIS];
    for (const sd of [-1, 1]) P.seg(P.cyl, P.at(q1, ch, f, 6.6 * S, r, sd * 5 * S, up, 1 * S), P.at(q2, pe, f, 6.4 * S, r, -sd * 4 * S, up, 1 * S), 0.8 * S, C('#f4f0e6'));
  }
  // A Walmart vest over the shirt, front and back, with a little name tag.
  function vest(P, u, f, up, r, S, col, hex, tag) {
    const ch = u.body.pts[J.CHEST], pe = u.body.pts[J.PELVIS];
    const mid = q1.set((ch.x + pe.x) / 2, (ch.y + pe.y) / 2, (ch.z + pe.z) / 2);
    for (const sd of [-1, 1]) P.axes(P.box, P.at(q2, mid, f, sd * 6.4 * S, up, 1 * S), r, up, f, 12.5 * S, 20 * S, 1.2 * S, col(hex));
    if (tag) P.axes(P.box, P.at(q2, ch, f, 7.2 * S, up, -1 * S, r, -3 * S), r, up, f, 3.4 * S, 1.6 * S, 0.4 * S, C('#ffffff'));
    P.ball(P.sph, P.at(q2, ch, f, 7.3 * S, up, -0.5 * S, r, 3 * S), 1.1 * S, C(WALMART_YELLOW));
  }
  function hair(P, H, f, up, r, S, hex, col, ry = 6.6, lift = 1.2) { P.axes(P.dome, P.at(q1, H, up, lift * S), r, up, f, 8.6 * S, ry * S, 8.6 * S, col(hex)); }
  function cap(P, H, f, up, r, S, col, hex, brimHex) {
    P.axes(P.dome, P.at(q1, H, up, 1.6 * S), r, up, f, 8.8 * S, 6.8 * S, 8.8 * S, col(hex));
    P.axes(P.box, P.at(q1, H, up, 2 * S, f, 8.5 * S), r, up, f, 9 * S, 0.8 * S, 5 * S, col(brimHex || hex));
  }

  // ---------- the Company ----------
  HATS.eic_tricorn = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#5a3a22', col);
    tricorn(this, H, f, up, r, S, col, team.main);
    crossbelts(this, u, f, up, r, S, col);
  };
  HATS.eic_sepoy = function (u, H, f, up, r, S, team, col) {
    // A tall wrapped Company headdress with a band in the regiment's colour.
    this.seg(this.cyl, this.at(q1, H, up, 3 * S), this.at(q2, H, up, 10 * S), 8 * S, col('#f4f0e6'));
    this.axes(this.dome, this.at(q1, H, up, 10 * S), r, up, f, 8 * S, 4 * S, 8 * S, col('#f4f0e6'));
    this.seg(this.cyl, this.at(q1, H, up, 4.6 * S), this.at(q2, H, up, 6.4 * S), 8.3 * S, col(team.main));
    this.axes(this.box, this.at(q1, H, f, 7.6 * S, up, -3.6 * S), r, up, f, 5 * S, 1.2 * S, 1 * S, col('#1d1512'));   // moustache
    crossbelts(this, u, f, up, r, S, col);
  };
  HATS.eic_clerk = function (u, H, f, up, r, S, team, col) {
    wig(this, H, f, up, r, S, col);
    for (const sd of [-1, 1]) this.axes(this.torus, this.at(q1, H, f, 7.6 * S, up, 0.2 * S, r, sd * 2.6 * S), r, f, up, 1.8 * S, 1.8 * S, 1.8 * S, C(PAL.ink));
    this.axes(this.box, this.at(q1, u.body.pts[J.LHAND], f, 2 * S), r, up, f, 6 * S, 8 * S, 1.6 * S, col('#6a3a22'));   // the ledger
    this.axes(this.box, this.at(q1, u.body.pts[J.CHEST], f, 6.6 * S, up, 1.5 * S), r, up, f, 3.6 * S, 3 * S, 1 * S, col(team.main));
  };
  HATS.eic_clive = function (u, H, f, up, r, S, team, col) {
    wig(this, H, f, up, r, S, col);
    // A bicorne worn crosswise, gold epaulettes, a sash in team colours.
    this.axes(this.sph, this.at(q1, H, up, 6.4 * S), r, up, f, 13 * S, 4.4 * S, 4 * S, col('#1d1a1e'));
    this.ball(this.sph, this.at(q1, H, up, 7.4 * S, f, 3.4 * S), 1.6 * S, col(team.main));
    const ch = u.body.pts[J.CHEST], pe = u.body.pts[J.PELVIS];
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, ch, r, sd * 7 * S, up, 1.2 * S), r, up, f, 5 * S, 1.6 * S, 5 * S, C(PAL.gold));
    this.seg(this.cyl, this.at(q1, ch, f, 6.8 * S, r, -5 * S, up, 2 * S), this.at(q2, pe, f, 6.6 * S, r, 5 * S, up, 1 * S), 1.4 * S, col(team.main));
  };
  HATS.eic_hastings = function (u, H, f, up, r, S, team, col) {
    wig(this, H, f, up, r, S, col);
    const ch = u.body.pts[J.CHEST];
    this.axes(this.box, this.at(q1, ch, f, 6.6 * S, up, 1.8 * S), r, up, f, 4 * S, 4 * S, 1 * S, C('#f4f0e6'));   // cravat
    this.seg(this.cyl, this.at(q1, ch, f, 6.8 * S, r, -5 * S, up, 2 * S), this.at(q2, u.body.pts[J.PELVIS], f, 6.6 * S, r, 5 * S, up, 1 * S), 1.2 * S, col(team.main));
  };
  HATS.eic_tophat = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#8a8a90', col, 5);
    this.seg(this.cyl, this.at(q1, H, up, 5 * S), this.at(q2, H, up, 5.8 * S), 11 * S, col('#151418'));
    this.seg(this.cyl, this.at(q1, H, up, 5.6 * S), this.at(q2, H, up, 15 * S), 6.6 * S, col('#151418'));
    this.seg(this.cyl, this.at(q1, H, up, 6.2 * S), this.at(q2, H, up, 7.8 * S), 6.7 * S, col(team.main));
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, H, f, 7 * S, up, -2.8 * S, r, sd * 3 * S), r, up, f, 4 * S, 1.2 * S, 1 * S, col('#8a8a90'));   // whiskers
  };
  HATS.eic_merchant = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#6b4a2e', col);
    tricorn(this, H, f, up, r, S, col, null);
    const pe = u.body.pts[J.PELVIS];
    this.axes(this.box, this.at(q1, pe, f, 6.8 * S, up, 2 * S), r, up, f, 11 * S, 16 * S, 0.8 * S, C('#f4efe4'));   // apron
    this.axes(this.box, this.at(q1, u.body.pts[J.CHEST], f, 7 * S, up, 2 * S), r, up, f, 3 * S, 3 * S, 0.6 * S, col(team.main));
  };
  HATS.eic_spice = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#3a2a22', col);
    this.seg(this.cyl, this.at(q1, H, up, 4.6 * S), this.at(q2, H, up, 5.4 * S), 13 * S, col('#5a4632'));
    this.seg(this.cyl, this.at(q1, H, up, 5 * S), this.at(q2, H, up, 9 * S), 7 * S, col('#5a4632'));
    this.seg(this.cyl, this.at(q1, H, up, 5.4 * S), this.at(q2, H, up, 6.6 * S), 7.1 * S, col(team.main));
    const pe = u.body.pts[J.PELVIS];
    this.axes(this.box, this.at(q1, pe, r, 8 * S, up, 1 * S), r, up, f, 3 * S, 7 * S, 6 * S, col('#8a5a2a'));   // the spice satchel
  };

  // ---------- Walmart ----------
  HATS.wm_greeter = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#d8d4cc', col, 5.4);
    for (const sd of [-1, 1]) this.axes(this.torus, this.at(q1, H, f, 7.8 * S, up, 0.2 * S, r, sd * 2.6 * S), r, f, up, 1.8 * S, 1.8 * S, 1.8 * S, C(PAL.ink));
    vest(this, u, f, up, r, S, col, WALMART_BLUE, true);
  };
  HATS.wm_cashier = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, ['#3a2a22', '#6b4a2e', '#d8c07a', '#151214'][u.id % 4], col);
    vest(this, u, f, up, r, S, col, WALMART_BLUE, true);
  };
  HATS.wm_safety = function (u, H, f, up, r, S, team, col) {
    cap(this, H, f, up, r, S, col, WALMART_BLUE);
    vest(this, u, f, up, r, S, col, '#d8f03a', false);
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, u.body.pts[J.CHEST], f, sd * 7 * S, up, -3 * S), r, up, f, 12.8 * S, 1.2 * S, 1.4 * S, C('#e8e8ea'));   // reflective strip
  };
  HATS.wm_shopper = function (u, H, f, up, r, S, team, col) {
    if (u.knockoff) return;
    const top = SHOPPER_TOPS[u.id % SHOPPER_TOPS.length];
    if (u.id % 3 === 0) cap(this, H, f, up, r, S, col, top); else hair(this, H, f, up, r, S, ['#3a2a22', '#d8c07a', '#6b4a2e', '#151214'][u.id % 4], col);
    // A hoodie in some loud colour, over the vest-white shirt, and a team scarf.
    const ch = u.body.pts[J.CHEST], pe = u.body.pts[J.PELVIS];
    const mid = q1.set((ch.x + pe.x) / 2, (ch.y + pe.y) / 2, (ch.z + pe.z) / 2);
    this.seg(this.cyl, pe, ch, 7.3 * S, col(top));
    this.axes(this.torus, this.at(q2, ch, up, 3 * S), r, up, f, 5.8 * S, 6.4 * S, 5.8 * S, col(team.main));
    if (u.id % 2) this.axes(this.box, this.at(q2, u.body.pts[J.LHAND], up, -3 * S), r, up, f, 5 * S, 6 * S, 3 * S, C('#f4f4f4'));   // a shopping bag
  };
  HATS.wm_security = function (u, H, f, up, r, S, team, col) {
    cap(this, H, f, up, r, S, col, '#151820');
    this.ball(this.sph, this.at(q1, H, up, 5.4 * S, f, 8 * S), 1.3 * S, C(PAL.gold));
    this.axes(this.box, this.at(q1, u.body.pts[J.CHEST], f, 7 * S, up, 1 * S, r, -3.4 * S), r, up, f, 2.2 * S, 2.6 * S, 0.5 * S, C(PAL.gold));
    this.axes(this.box, this.at(q1, u.body.pts[J.CHEST], r, 7 * S, up, 1 * S), r, up, f, 1 * S, 3.4 * S, 3.4 * S, col(team.main));
  };
  HATS.wm_manager = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#5a4636', col, 6, 1.6);
    const ch = u.body.pts[J.CHEST];
    this.axes(this.box, this.at(q1, ch, f, 6.9 * S, up, -3 * S), r, up, f, 2 * S, 10 * S, 0.6 * S, col(team.main));   // tie
    this.axes(this.torus, this.at(q1, H, up, 4 * S), r, up, f, 8.6 * S, 8.6 * S, 8.6 * S, C('#2b2b30'));   // headset
    this.seg(this.cyl, this.at(q1, H, r, -8 * S, up, 1 * S), this.at(q2, H, r, -6 * S, f, 6 * S, up, -3 * S), 0.4 * S, C('#2b2b30'));
  };
  HATS.wm_samwalton = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#d8d4cc', col, 5.4);
    cap(this, H, f, up, r, S, col, '#f4f4f4', WALMART_BLUE);
    this.axes(this.box, this.at(q1, H, up, 6 * S, f, 7 * S), r, up, f, 3 * S, 2 * S, 0.4 * S, C(WALMART_BLUE));
    this.axes(this.box, this.at(q1, u.body.pts[J.CHEST], f, 6.9 * S, up, -3 * S), r, up, f, 2 * S, 10 * S, 0.6 * S, col(team.main));
  };

  // ---------- weapons ----------
  WEAPONS.eic_brownbess = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.seg(this.cyl, along(q1, -10), along(q2, 4), 1.9 * S, col('#6e4b30'));
    this.seg(this.cyl, along(q1, 4), along(q2, 38), 0.8 * S, col('#5a5a5a'));
    this.spike(along(q1, 37), d, 0.45 * S, 10 * S, C('#c9d1dc'));   // bayonet
  };
  WEAPONS.eic_sabre = function (u, side, col, h, d, X, Z, along) {
    this.ball(this.sph, along(q1, 1), 1.4 * u.S, C(PAL.gold));
    this.axes(this.box, along(q1, 15), X, d, Z, 0.5 * u.S, 26 * u.S, 1.8 * u.S, col(PAL.steel));
  };
  WEAPONS.eic_cane = function (u, side, col, h, d, X, Z, along) {
    this.seg(this.cyl, along(q1, -14), along(q2, 18), 0.8 * u.S, col('#2b1d16'));
    this.ball(this.sph, along(q1, -14), 1.4 * u.S, C(PAL.gold));
  };
  WEAPONS.eic_umbrella = function (u, side, col, h, d, X, Z, along) {
    this.seg(this.cyl, along(q1, -6), along(q2, 26), 0.6 * u.S, col('#151418'));
    this.spike(along(q1, 6), d, 3 * u.S, 18 * u.S, col('#1f1b22'));
  };
  WEAPONS.eic_quill = function (u, side, col, h, d, X, Z, along) {
    this.spike(along(q1, -2), d, 1.2 * u.S, 12 * u.S, C('#f4f0e6'));
  };
  WEAPONS.wm_scanner = function (u, side, col, h, d, X, Z, along) {
    this.axes(this.box, along(q1, 4), X, d, Z, 2.4 * u.S, 7 * u.S, 3 * u.S, col('#2b2b30'));
    this.ball(this.gsph, along(q1, 8), 1 * u.S, C(u.act === 'attack' ? '#ff4d4d' : '#a83030'));
  };
  WEAPONS.wmtaser = function (u, side, col, h, d, X, Z, along) {
    this.axes(this.box, along(q1, 4), X, d, Z, 2.2 * u.S, 7 * u.S, 2.6 * u.S, col('#e8c020'));
    this.axes(this.box, along(q1, 8.5), X, d, Z, 2.4 * u.S, 1.6 * u.S, 2.8 * u.S, col('#2b2b30'));
  };

  // ---------- whole bodies ----------
  // A war elephant with a howdah, a mahout, and the Company's flag.
  BODIES.eicelephant = function (u, f, up, r, S, team, col) {
    const pe = u.P, g = groundH(pe.x, pe.z), hide = col('#8a8a90'), dark = col('#6e6e76');
    const fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q7.set(-u.fz, 0, u.fx).normalize(), Y = _Y;
    const c = q1.set(pe.x, u.alive ? g + 22 * S : Math.max(g + 10 * S, pe.y - 6 * S), pe.z);
    this.axes(this.sph, c, rt, Y, fl, 11 * S, 10 * S, 16 * S, hide);
    const head = this.at(q2, c, fl, 15 * S, Y, 4 * S);
    this.ball(this.sph, head, 7.5 * S, hide);
    for (const sd of [-1, 1]) {
      this.axes(this.sph, this.at(q3, head, rt, sd * 7 * S, fl, -2 * S), rt, Y, fl, 1.2 * S, 7 * S, 6 * S, dark);   // ears
      this.spike(this.at(q3, head, fl, 5 * S, rt, sd * 3 * S, Y, -4 * S), this.at(q4, fl, Y, 0.2, rt, sd * 0.2), 1.1 * S, 7 * S, C('#f4f0e6'));   // tusks
      this.ball(this.sph, this.at(q3, head, fl, 5.5 * S, Y, 2 * S, rt, sd * 3.4 * S), 0.9 * S, C(PAL.ink));
    }
    // The trunk curls down, swinging.
    let p = this.at(q3, head, fl, 6 * S, Y, -1 * S);
    for (let k = 1; k <= 5; k++) {
      const n = this.at(q4, p, fl, (2.2 - k * 0.3) * S, Y, -3.4 * S, rt, Math.sin(wtime() * 3 + u.id + k * 0.6) * 0.8 * S);
      this.seg(this.cyl, p, n, (2.4 - k * 0.25) * S, hide);
      p = q3.copy(n);
    }
    [[9, -1], [9, 1], [-9, -1], [-9, 1]].forEach(([fo, sd], i) => {
      const top = this.at(q4, c, fl, fo * S, rt, sd * 6 * S, Y, -4 * S);
      const sw = Math.sin(u.phase * 1.2 + (i % 2 ? PI : 0) + (i > 1 ? PI / 2 : 0)) * 4 * S;
      this.seg(this.cyl, top, q5.set(top.x + fl.x * sw, g + 2 * S, top.z + fl.z * sw), 3.4 * S, hide);
      this.ball(this.sph, q5, 3.6 * S, dark);
    });
    this.seg(this.cyl, this.at(q4, c, fl, -15 * S, Y, 3 * S), this.at(q5, c, fl, -19 * S, Y, -6 * S), 0.8 * S, hide);
    // Howdah, its canopy, the flag, the mahout.
    this.axes(this.box, this.at(q4, c, Y, 9 * S), rt, Y, fl, 15 * S, 2 * S, 18 * S, col(team.main));
    this.axes(this.box, this.at(q4, c, Y, 13 * S, fl, -2 * S), rt, Y, fl, 12 * S, 6 * S, 12 * S, col('#c9a04a'));
    this.axes(this.dome, this.at(q4, c, Y, 20 * S, fl, -2 * S), rt, Y, fl, 8 * S, 5 * S, 8 * S, col(team.main));
    const pole = this.at(q5, c, Y, 16 * S, fl, -8 * S);
    this.seg(this.cyl, pole, this.at(q6, pole, Y, 16 * S), 0.35 * S, C('#3a2a22'));
    for (let k = 0; k < 4; k++) this.axes(this.box, this.at(q6, pole, Y, (14 - k * 1.2) * S, fl, -3 * S), rt, Y, fl, 0.3 * S, 1.2 * S, 6 * S, C(k % 2 ? '#f4f0e6' : COMPANY_RED));
    const rider = this.at(q5, head, Y, 9 * S, fl, -3 * S);
    this.seg(this.cyl, q6.copy(rider).addScaledVector(Y, -4 * S), rider, 2.4 * S, col(COMPANY_RED));
    this.ball(this.sph, this.at(q6, rider, Y, 4 * S), 2.6 * S, col(PAL.skin));
    this.axes(this.dome, this.at(q6, rider, Y, 5.5 * S), rt, Y, fl, 2.8 * S, 2.6 * S, 2.8 * S, col('#f4f0e6'));
  };
  // The East Indiaman: hull, three masts with square sails in the Company's red-and-white stripes, gunports.
  BODIES.eicship = function (u, f, up, r, S, team, col) {
    const pe = u.P, g = groundH(pe.x, pe.z), fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q7.set(-u.fz, 0, u.fx).normalize(), Y = _Y;
    const roll = u.alive ? Math.sin(wtime() * 1.2 + u.id) * 0.04 : 0.5;
    const upv = q6.set(rt.x * roll, 1, rt.z * roll).normalize();
    const c = q1.set(pe.x, g + (u.alive ? 9 : 4) * S, pe.z);
    const wood = col('#5a3a22'), dark = col('#2e1e12');
    this.axes(this.box, c, rt, upv, fl, 13 * S, 10 * S, 46 * S, wood);
    this.axes(this.box, this.at(q2, c, upv, -4 * S), rt, upv, fl, 11 * S, 4 * S, 42 * S, dark);
    this.spike(this.at(q2, c, fl, 23 * S, upv, 1 * S), fl, 6 * S, 12 * S, wood);   // the bow
    this.seg(this.cyl, this.at(q2, c, fl, 26 * S, upv, 4 * S), this.at(q3, c, fl, 40 * S, upv, 9 * S), 0.8 * S, wood);   // bowsprit
    this.axes(this.box, this.at(q2, c, fl, -19 * S, upv, 8 * S), rt, upv, fl, 13.5 * S, 8 * S, 10 * S, wood);   // the stern castle
    this.axes(this.box, this.at(q2, c, upv, 5.2 * S), rt, upv, fl, 13.2 * S, 0.8 * S, 46.2 * S, col(team.main));   // painted band
    for (const sd of [-1, 1]) for (let k = -4; k <= 4; k++) this.axes(this.box, this.at(q2, c, rt, sd * 6.6 * S, upv, 1.5 * S, fl, k * 4.4 * S), rt, upv, fl, 0.6 * S, 1.6 * S, 1.8 * S, C('#151210'));
    for (const [mx, h] of [[12, 40], [0, 46], [-12, 36]]) {
      const base = this.at(q2, c, fl, mx * S, upv, 5 * S);
      this.seg(this.cyl, base, this.at(q3, base, upv, h * S), 0.8 * S, dark);
      for (const [yy, w] of [[0.45, 18], [0.75, 14]]) {
        const sc = this.at(q3, base, upv, h * yy * S, fl, 1.5 * S);
        this.axes(this.box, sc, rt, upv, fl, w * S, 9 * S, 0.5 * S, C('#f4efe4'));
        this.axes(this.box, this.at(q4, sc, fl, 0.1 * S), rt, upv, fl, w * S, 1.6 * S, 0.6 * S, C(COMPANY_RED));
        this.seg(this.cyl, this.at(q4, sc, upv, 4.6 * S, rt, -w / 2 * S), this.at(q5, sc, upv, 4.6 * S, rt, w / 2 * S), 0.35 * S, dark);
      }
    }
    // The Company's striped flag off the stern, in team colours for the canton.
    const fp = this.at(q2, c, fl, -24 * S, upv, 12 * S);
    this.seg(this.cyl, fp, this.at(q3, fp, upv, 10 * S), 0.3 * S, dark);
    for (let k = 0; k < 5; k++) this.axes(this.box, this.at(q3, fp, upv, (9 - k * 1.2) * S, fl, -4 * S), rt, upv, fl, 0.3 * S, 1.2 * S, 7 * S, C(k % 2 ? '#f4f0e6' : COMPANY_RED));
    this.axes(this.box, this.at(q3, fp, upv, 8.4 * S, fl, -2 * S), rt, upv, fl, 0.35 * S, 2.4 * S, 3 * S, col(team.main));
    if (!u.alive || u.hp < u.t.hp * 0.3) for (let i = 0; i < 3; i++) this.ball(this.gsph, this.at(q3, c, fl, (Math.random() - 0.5) * 40 * S, upv, (4 + Math.random() * 8) * S), (2 + Math.random() * 3) * S, C(Math.random() < 0.5 ? '#ffb347' : '#f2622e'));
  };
  // The Rollback smiley: a big yellow ball with a grin, little legs and white gloves.
  BODIES.wmsmiley = function (u, f, up, r, S, team, col) {
    const B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST];
    const c = q1.set((pe.x + ch.x) / 2, (pe.y + ch.y) / 2 + 4 * S, (pe.z + ch.z) / 2);
    this.ball(this.sph, c, 15 * S, col('#ffd23a'));
    for (const sd of [-1, 1]) {
      this.axes(this.sph, this.at(q2, c, f, 13.6 * S, up, 4 * S, r, sd * 4.4 * S), r, up, f, 1.8 * S, 3.6 * S, 1 * S, C(PAL.ink));
      const kn = B[sd < 0 ? J.LKNEE : J.RKNEE], ft = B[sd < 0 ? J.LFOOT : J.RFOOT], hn = B[sd < 0 ? J.LHAND : J.RHAND], el = B[sd < 0 ? J.LELB : J.RELB];
      this.seg(this.cyl, this.at(q3, c, up, -12 * S, r, sd * 5 * S), ft, 1.6 * S, col('#2b2b30'));
      this.axes(this.sph, this.at(q4, ft, f, 2 * S), r, up, f, 3 * S, 2 * S, 4.6 * S, col('#2b2b30'));
      this.seg(this.cyl, this.at(q3, c, r, sd * 14 * S), hn, 1.4 * S, col('#2b2b30'));
      this.ball(this.sph, hn, 3.4 * S, C('#ffffff'));
    }
    // The grin: a curve of little dark segments.
    for (let k = -3; k <= 3; k++) {
      const a = k / 3 * 0.9;
      this.ball(this.sph, this.at(q2, c, f, 13.4 * S * Math.cos(a * 0.5), up, (-4 - Math.cos(a) * 3 + 3) * S, r, Math.sin(a) * 9 * S), 1.2 * S, C(PAL.ink));
    }
    this.axes(this.torus, this.at(q2, c, up, -10 * S), r, up, f, 10 * S, 10 * S, 10 * S, col(team.main));
  };
  BODIES.wmforklift = function (u, f, up, r, S, team, col) {
    const pe = u.P, g = groundH(pe.x, pe.z), fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q7.set(-u.fz, 0, u.fx).normalize(), Y = _Y;
    const c = q1.set(pe.x, g + 8 * S, pe.z), yel = col('#f0b020'), dark = col('#2b2b30');
    this.axes(this.box, c, rt, Y, fl, 14 * S, 10 * S, 18 * S, yel);
    this.axes(this.box, this.at(q2, c, fl, -8 * S, Y, 2 * S), rt, Y, fl, 14 * S, 12 * S, 6 * S, dark);   // counterweight
    for (const sd of [-1, 1]) for (const fo of [-6, 6]) this.axes(this.cyl, this.at(q2, c, fl, fo * S, rt, sd * 7.4 * S, Y, -4 * S), fl, rt, q3.set(0, -1, 0), 4 * S, 2.4 * S, 4 * S, dark);
    // The overhead guard and the mast with forks, raised while it's lifting someone.
    for (const sd of [-1, 1]) for (const fo of [-4, 6]) this.seg(this.cyl, this.at(q2, c, rt, sd * 6 * S, fl, fo * S, Y, 5 * S), this.at(q3, c, rt, sd * 6 * S, fl, fo * S, Y, 18 * S), 0.6 * S, dark);
    this.axes(this.box, this.at(q2, c, Y, 18 * S, fl, 1 * S), rt, Y, fl, 13 * S, 0.8 * S, 11 * S, dark);
    const lift = u.casting > 0 ? 14 * S : 2 * S;
    for (const sd of [-1, 1]) {
      this.seg(this.cyl, this.at(q2, c, fl, 10 * S, rt, sd * 4 * S, Y, -6 * S), this.at(q3, c, fl, 10 * S, rt, sd * 4 * S, Y, 22 * S), 0.9 * S, dark);
      this.axes(this.box, this.at(q2, c, fl, 16 * S, rt, sd * 3 * S, Y, -7 * S + lift), rt, Y, fl, 1.4 * S, 0.8 * S, 12 * S, C('#9aa3ad'));
    }
    // The driver, in a hard hat.
    const d = this.at(q2, c, Y, 8 * S, fl, -1 * S);
    this.seg(this.cyl, d, this.at(q3, d, Y, 5 * S), 3 * S, col('#d8f03a'));
    this.ball(this.sph, this.at(q3, d, Y, 8 * S), 2.8 * S, col(PAL.skin));
    this.axes(this.dome, this.at(q3, d, Y, 9 * S), rt, Y, fl, 3.2 * S, 2.4 * S, 3.2 * S, col(team.main));
  };
  // The Walmart truck: a blue cab and a long white trailer with a yellow spark.
  BODIES.wmtruck = function (u, f, up, r, S, team, col) {
    const pe = u.P, g = groundH(pe.x, pe.z), fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q7.set(-u.fz, 0, u.fx).normalize(), Y = _Y;
    const c = q1.set(pe.x, g, pe.z), dark = col('#2b2b30');
    const cab = this.at(q2, c, fl, 22 * S, Y, 11 * S);
    this.axes(this.box, cab, rt, Y, fl, 15 * S, 16 * S, 12 * S, col(WALMART_BLUE));
    this.axes(this.box, this.at(q3, cab, fl, 6.2 * S, Y, 3 * S), rt, Y, fl, 12 * S, 6 * S, 0.4 * S, C('#9fd8ef'));   // windscreen
    for (const sd of [-1, 1]) this.ball(this.gsph, this.at(q3, cab, fl, 6.2 * S, Y, -4 * S, rt, sd * 5.5 * S), 1.2 * S, C('#fff6c8'));
    const tr = this.at(q2, c, fl, -8 * S, Y, 14 * S);
    this.axes(this.box, tr, rt, Y, fl, 15 * S, 20 * S, 44 * S, col('#f4f4f4'));
    for (const sd of [-1, 1]) {
      this.axes(this.box, this.at(q3, tr, rt, sd * 7.6 * S, Y, -6 * S), rt, Y, fl, 0.3 * S, 4 * S, 40 * S, col(WALMART_BLUE));
      for (let k = 0; k < 6; k++) {
        const a = k / 6 * TAU;
        this.axes(this.box, this.at(q3, tr, rt, sd * 7.6 * S, Y, 3 * S + Math.sin(a) * 4 * S, fl, Math.cos(a) * 4 * S), rt, Y, fl, 0.3 * S, 3.6 * S, 1.2 * S, C(WALMART_YELLOW), );
      }
      this.axes(this.box, this.at(q3, tr, rt, sd * 7.7 * S, Y, -2 * S, fl, 10 * S), rt, Y, fl, 0.3 * S, 2 * S, 10 * S, col(team.main));
    }
    for (const fo of [26, 14, -18, -26]) for (const sd of [-1, 1]) this.axes(this.cyl, this.at(q3, c, fl, fo * S, rt, sd * 7.6 * S, Y, 4 * S), fl, rt, q4.set(0, -1, 0), 4 * S, 2.6 * S, 4 * S, dark);
  };
  // Self-checkout: a kiosk with a screen, a scanner glass and the bagging area.
  BODIES.wmkiosk = function (u, f, up, r, S, team, col) {
    const pe = u.P, g = groundH(pe.x, pe.z), fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q7.set(-u.fz, 0, u.fx).normalize(), Y = _Y;
    const c = q1.set(pe.x, g + 14 * S, pe.z);
    this.axes(this.box, c, rt, Y, fl, 14 * S, 28 * S, 12 * S, col('#d8dde4'));
    this.axes(this.box, this.at(q2, c, Y, 18 * S, fl, 1 * S), rt, Y, fl, 12 * S, 9 * S, 1.4 * S, col('#2b2b30'));
    const alarm = u.casting > 0 && Math.sin(wtime() * 20) > 0;
    this.axes(this.box, this.at(q2, c, Y, 18 * S, fl, 1.8 * S), rt, Y, fl, 10.5 * S, 7.5 * S, 0.3 * S, C(alarm ? '#ff4d4d' : '#3f8ad8'));
    this.ball(this.gsph, this.at(q2, c, Y, 26 * S), 1.8 * S, C(alarm ? '#ff4d4d' : '#5fbf5a'));
    this.axes(this.box, this.at(q2, c, Y, 14.5 * S, fl, 4 * S), rt, Y, fl, 12 * S, 1 * S, 6 * S, C('#9fd8ef'));
    this.axes(this.box, this.at(q2, c, rt, 12 * S, Y, 2 * S), rt, Y, fl, 10 * S, 1 * S, 10 * S, col('#9aa3ad'));
    this.axes(this.box, this.at(q2, c, rt, 12 * S, Y, 7 * S), rt, Y, fl, 8 * S, 9 * S, 8 * S, C('#f4f4f4'));   // the bag
    this.axes(this.box, this.at(q2, c, Y, -13 * S), rt, Y, fl, 15 * S, 2 * S, 13 * S, col(team.main));
  };
  // A delivery drone: four rotors and a box hanging underneath.
  BODIES.wmdrone = function (u, f, up, r, S, team, col) {
    const B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST];
    const c = q1.set((pe.x + ch.x) / 2, (pe.y + ch.y) / 2, (pe.z + ch.z) / 2);
    const fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q7.set(-u.fz, 0, u.fx).normalize(), Y = _Y;
    this.axes(this.box, c, rt, Y, fl, 8 * S, 3 * S, 8 * S, col('#f4f4f4'));
    this.axes(this.box, this.at(q2, c, Y, 1.6 * S), rt, Y, fl, 4 * S, 0.6 * S, 4 * S, col(team.main));
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const arm = this.at(q2, c, fl, a * 9 * S, rt, b * 9 * S);
      this.seg(this.cyl, c, arm, 0.7 * S, col('#2b2b30'));
      const ang = wtime() * 40 + a + b;
      this.axes(this.cyl, this.at(q3, arm, Y, 1.4 * S), q4.set(Math.cos(ang), 0, Math.sin(ang)), Y, q5.set(-Math.sin(ang), 0, Math.cos(ang)), 6 * S, 0.3 * S, 0.8 * S, col('#2b2b30'));
    }
    if (u.alive) this.axes(this.box, this.at(q2, c, Y, -6 * S), rt, Y, fl, 6 * S, 5 * S, 6 * S, col('#c8a06a'));
  };

  // Sam Walton's old pickup truck.
  const prevHog = Painter.prototype.hog;
  Painter.prototype.hog = function (u, pe, f, up, r, S, col) {
    if (!u.t.truck) return prevHog.call(this, u, pe, f, up, r, S, col);
    const g = groundH(pe.x, pe.z), fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q7.set(-u.fz, 0, u.fx).normalize(), Y = _Y;
    const c = q1.set(pe.x, g + 8 * S, pe.z), red = col('#b8262c'), dark = col('#2b2b30');
    this.axes(this.box, c, rt, Y, fl, 16 * S, 8 * S, 34 * S, red);
    this.axes(this.box, this.at(q2, c, Y, 7 * S, fl, 2 * S), rt, Y, fl, 15 * S, 8 * S, 11 * S, red);
    this.axes(this.box, this.at(q2, c, Y, 7.5 * S, fl, 7.6 * S), rt, Y, fl, 13 * S, 6 * S, 0.4 * S, C('#9fd8ef'));
    this.axes(this.box, this.at(q2, c, Y, 4.2 * S, fl, -11 * S), rt, Y, fl, 14 * S, 0.6 * S, 12 * S, dark);   // the bed
    this.axes(this.box, this.at(q2, c, Y, 1 * S, fl, 17.2 * S), rt, Y, fl, 15 * S, 3 * S, 0.6 * S, C('#c9d1dc'));   // grille
    for (const fo of [11, -11]) for (const sd of [-1, 1]) this.axes(this.cyl, this.at(q2, c, fl, fo * S, rt, sd * 8.4 * S, Y, -4 * S), fl, rt, q3.set(0, -1, 0), 4 * S, 2.4 * S, 4 * S, dark);
    this.axes(this.box, this.at(q2, c, Y, 2 * S, rt, 8.2 * S), rt, Y, fl, 0.3 * S, 2 * S, 20 * S, col(TEAM[u.team].main));
  };

  // A train of shopping carts in front of the Cart Pusher; a store-brand tag over Great Value knockoffs.
  OVERLAYS.push(function (u, f, up, r, S, team, col) {
    if (u.t.carts && u.alive) {
      const pe = u.P, g = groundH(pe.x, pe.z), fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q7.set(-u.fz, 0, u.fx).normalize(), Y = _Y;
      for (let k = 0; k < 5; k++) {
        const c = q1.set(pe.x + fl.x * (16 + k * 13) * S, g + 8 * S, pe.z + fl.z * (16 + k * 13) * S);
        this.axes(this.box, c, rt, Y, fl, 10 * S, 7 * S, 12 * S, C('#b8c0c8'));
        this.axes(this.box, this.at(q2, c, Y, 3.6 * S), rt, Y, fl, 10.4 * S, 0.6 * S, 12.4 * S, k ? C('#9aa3ad') : col(team.main));
        for (const sd of [-1, 1]) for (const fo of [-4, 4]) this.ball(this.sph, this.at(q2, c, rt, sd * 4 * S, fl, fo * S, Y, -6.5 * S), 1.2 * S, C('#2b2b30'));
      }
    }
    if (u.knockoff && u.alive) {
      const h = u.body.pts[J.HEAD];
      this.axes(this.box, q1.set(h.x, h.y + 18 * u.S, h.z), _X, _Y, _Z, 10 * S, 5 * S, 1 * S, C('#2a6ac0'));
      this.axes(this.box, q1.set(h.x, h.y + 18 * u.S, h.z), _X, _Y, _Z, 8 * S, 1.2 * S, 1.2 * S, C('#ffffff'));
    }
  });

  // ---------- projectiles and effects ----------
  PROJ_PAINT.eicteachest = function (p) {
    const a = wtime() * 6;
    this.axes(this.box, p, q1.set(Math.cos(a), 0, Math.sin(a)), _Y, q2.set(-Math.sin(a), 0, Math.cos(a)), 11, 9, 9, C('#8a5a2a'));
    this.axes(this.box, p, q1, _Y, q2, 11.4, 1.6, 9.4, C('#5a3a1a'));
  };
  PROJ_PAINT.eicpepper = function (p) { this.ball(this.sph, p, 3.4, C('#8a2a1a')); this.ball(this.puff, p, 5, C('#a8452b')); };
  PROJ_PAINT.wmtaser = function (p, nx, ny, nz) { this.seg(this.gcyl, q1.set(p.x - nx * 30, p.y - ny * 30, p.z - nz * 30), p, 0.5, C('#fff36a')); };
  PROJ_PAINT.wmparcel = function (p) {
    this.axes(this.box, p, _X, _Y, _Z, 10, 8, 10, C('#c8a06a'));
    this.axes(this.box, p, _X, _Y, _Z, 10.4, 1.2, 10.4, C('#e8d8a0'));
  };
  PROJ_PAINT.wmreceipt = function (p, nx, ny, nz) {
    const n = q1.set(nx, 0, nz).normalize(), side = q2.set(-n.z, 0, n.x);
    this.axes(this.box, q3.set(p.x - nx * 30, p.y, p.z - nz * 30), side, _Y, n, 6, 0.6, 60, C('#fbfbf7'));
  };
  PROJ_PAINT.eicmusket = function (p, nx, ny, nz) {
    this.ball(this.gsph, p, 1.4, C('#fff3b0'));
    this.seg(this.gcyl, q1.set(p.x - nx * 24, p.y - ny * 24, p.z - nz * 24), p, 0.4, C('#fff7d6'));
  };
  FX_PAINT.stamp = function (fx) {
    const T = fx.T;
    if (!T || !T.alive) return;
    const h = T.body.pts[J.HEAD], k = fx.life / fx.max;
    this.axes(this.box, q1.set(h.x, h.y + 14 * T.S + k * 10, h.z), _X, _Y, _Z, 12, 7, 1, C('#e8c260'));
  };
  FX_PAINT.rewind = function (fx) {
    const T = fx.T;
    if (!T || !T.alive) return;
    const c = T.body.pts[J.CHEST], k = 1 - fx.life / fx.max;
    this.axes(this.gtorus, q1.set(c.x, c.y, c.z), _X, _Y, _Z, 14 * T.S * (0.5 + k), 14 * T.S * (0.5 + k), 14 * T.S * (0.5 + k), C('#7fe08a'));
  };
  FX_PAINT.scroll = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    const h = u.body.pts[J.HEAD], k = Math.min(1, (fx.max - fx.life) / 0.3);
    this.axes(this.box, q1.set(h.x + u.fx * 10, h.y + 14, h.z + u.fz * 10), q2.set(-u.fz, 0, u.fx), _Y, q3.set(u.fx, 0, u.fz), 18, 24 * k, 0.6, C('#f0e2c0'));
    for (const s of [-1, 1]) this.axes(this.cyl, q1.set(h.x + u.fx * 10, h.y + 14 + s * 12 * k, h.z + u.fz * 10), _Y, q2.set(-u.fz, 0, u.fx), q3.set(u.fx, 0, u.fz).negate(), 1.4, 20, 1.4, C('#a8803a'));
  };

  // ---------- maps ----------
  const PRODUCT = ['#d84a3a', '#3a8ad8', '#e8c020', '#5abf5a', '#e07a2a', '#8a5ab0', '#f4f4f4', '#d84a8a'];
  BLOCK_STYLES.wm_shelf = (K, b, env, api) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, L = x1 - x0, D = z1 - z0;
    K.add('box', cx, h / 2, cz, L, h, D * 0.5, '#e8ecf0');
    K.add('box', cx, h - 1, cz, L + 2, 2, D + 2, '#2a6ac0');
    for (let lv = 0; lv < 4; lv++) {
      const y = 6 + lv * 10;
      K.add('box', cx, y - 3.5, cz, L, 1, D, '#c9ced6');
      for (let x = x0 + 4; x < x1 - 4; x += 8) {
        const c = PRODUCT[Math.floor(api.hash(x, y + cz) * PRODUCT.length)], hh = 4 + api.hash(y, x) * 4;
        for (const sd of [-1, 1]) K.add('box', x, y - 3 + hh / 2, cz + sd * D * 0.36, 6.5, hh, D * 0.24, c);
      }
    }
    K.add('box', x0 - 3, h + 10, cz, 2, 20, 2, '#9aa3ad');
    K.add('box', x0 - 3, h + 22, cz, 4, 10, 34, '#2a6ac0');   // aisle sign
    K.add('box', x0 - 3.5, h + 22, cz, 4.4, 4, 22, '#ffffff');
  };
  BLOCK_STYLES.wm_checkout = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h / 2, cz, x1 - x0, h, z1 - z0, '#e8ecf0');
    K.add('box', cx, h - 1, cz, x1 - x0 + 1, 2, z1 - z0 + 1, '#2b2b30');
    K.add('cyl', cx, h + 16, cz, 1, 32, 1, '#9aa3ad');
    K.add('glowBall', cx, h + 33, cz, 3, 3, 3, '#7fd6ff');   // the lane light
    K.add('box', cx, h + 4, cz + 8, 10, 8, 2, '#2b2b30');
  };
  BLOCK_STYLES.wm_display = (K, b, env, api) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (let i = 0; i < 9; i++) {
      const dx = (i % 3 - 1) * 16, dz = (Math.floor(i / 3) - 1) * 16;
      K.add('box', cx + dx, h / 2, cz + dz, 15, h, 15, PRODUCT[i % PRODUCT.length]);
    }
    K.add('cyl', cx, h + 20, cz, 0.8, 40, 0.8, '#9aa3ad');
    K.add('box', cx, h + 40, cz, 34, 14, 2, '#ffc220');   // ROLLBACK sign
    K.add('box', cx, h + 40, cz + 1.2, 26, 4, 0.4, '#2a6ac0');
  };
  BLOCK_STYLES.wm_car = (K, b, env, api) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W_ = x1 - x0, D = z1 - z0;
    const paint = ['#c0302a', '#f4f4f4', '#2b2b30', '#3a6ad8', '#9aa3ad', '#5a8a5a', '#e8c020'][Math.floor(api.hash(cx, cz) * 7)];
    K.add('box', cx, h * 0.4, cz, W_, h * 0.6, D, paint);
    K.add('box', cx - W_ * 0.05, h * 0.8, cz, W_ * 0.55, h * 0.4, D * 0.9, '#6a8aa8');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.add('cyl', cx + sx * W_ * 0.33, 4, cz + sz * D * 0.5, 4, 2, 4, '#1f1b22', PI / 2, 0, 0);
  };
  BLOCK_STYLES.wm_corral = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (const sx of [x0, x1]) K.add('box', sx, h / 2, cz, 1.4, h, z1 - z0, '#9aa3ad');
    for (let z = z0 + 6; z < z1 - 4; z += 9) K.add('box', cx, h * 0.55, z, x1 - x0 - 4, h * 0.6, 7, '#b8c0c8');
    K.add('box', cx, h + 6, z0, x1 - x0 + 2, 6, 1, '#2a6ac0');
  };
  BLOCK_STYLES.wm_bigbox = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h / 2, cz, x1 - x0, h, z1 - z0, '#d8d2c8');
    K.add('box', cx, h - 8, z1 + 0.5, x1 - x0, 16, 1, '#2a6ac0');
    K.add('box', 0, h * 0.62, z1 + 1, 360, 60, 2, '#2a6ac0');
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * TAU;
      K.add('box', 220 + Math.sin(a) * 18, h * 0.62 + Math.cos(a) * 18, z1 + 2.5, 7, 22, 1.4, '#ffc220', 0, 0, -a);
    }
    for (const x of [-120, 120]) K.add('box', x, 34, z1 + 1, 90, 68, 2, '#4a5a6a');   // entrances
    K.add('box', cx, 6, z1 + 22, x1 - x0, 12, 40, '#c9ced6');
  };
  BLOCK_STYLES.eic_fortwall = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, along = x1 - x0 > z1 - z0;
    K.add('box', cx, h / 2, cz, x1 - x0, h, z1 - z0, '#c9a06a');
    K.add('box', cx, h + 0.5, cz, x1 - x0 + 2, 1, z1 - z0 + 2, '#a8804a');
    // Battlements along both edges of the wall walk.
    const len = along ? x1 - x0 : z1 - z0, th = along ? z1 - z0 : x1 - x0;
    for (let s = 6; s < len - 4; s += 14) for (const e of [-1, 1]) {
      const off = e * (th / 2 - 2);
      K.add('box', along ? x0 + s : cx + off, h + 5, along ? cz + off : z0 + s, along ? 8 : 4, 10, along ? 4 : 8, '#bf9660');
    }
  };
  BLOCK_STYLES.eic_bastion = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h / 2, cz, x1 - x0, h, z1 - z0, '#bf9660', 0, PI / 4, 0);
    K.add('cyl', cx, h + 18, cz, 0.8, 36, 0.8, '#3a2a22');
    for (let k = 0; k < 5; k++) K.add('box', cx + 10, h + 32 - k * 2.4, cz, 20, 2.4, 0.4, k % 2 ? '#f4f0e6' : '#b8262c');
  };
  BLOCK_STYLES.eic_godown = (K, b, env, api) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h / 2, cz, x1 - x0, h, z1 - z0, '#e8dcc0');
    K.add('roof', cx, h, cz, x1 - x0 + 6, 18, z1 - z0 + 6, '#8f3d2a');
    for (let x = x0 + 14; x < x1 - 8; x += 22) K.add('box', x, h * 0.4, z1 + 0.6, 10, h * 0.6, 1, '#5a3a22');
  };
  BLOCK_STYLES.eic_crates = (K, b, env, api) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const n = Math.max(1, Math.round(h / 9));
    for (let k = 0; k < n; k++) for (const [dx, dz] of [[-11, -11], [11, -11], [-11, 11], [11, 11]]) {
      K.add('box', cx + dx, k * 9 + 4.5, cz + dz, 21, 9, 21, ['#9a6a3a', '#8a5a2a', '#a8784a'][(k + dx + dz + 60) % 3 | 0]);
    }
  };
  BLOCK_STYLES.eic_river = (K, b) => {
    const [x0, x1, z0, z1] = b;
    K.add('glow', (x0 + x1) / 2, 0.3, (z0 + z1) / 2, x1 - x0 + 3000, 0.4, z1 - z0, '#5a8aa0');
  };
  // Props: store lights and banners; parking-lot lamp posts; the Hooghly's moored Indiamen and palms.
  DISTRICT_PROPS.supercenter = (K, g, L, env, rnd, tick, api) => {
    for (let x = -680; x <= 680; x += 85) for (const z of [80, 280, 480]) K.add('glow', x, 150, z, 50, 2, 10, '#ffffff');
    for (const [x, z, c] of [[-680, -40, '#2a6ac0'], [680, -40, '#2a6ac0']]) K.add('box', x, 90, z, 200, 60, 4, c);
    K.add('box', 0, 110, -80, 1700, 220, 20, '#e8ecf0');      // the back wall
    K.add('box', 0, 180, -68, 260, 50, 2, '#2a6ac0');
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; K.add('box', 170 + Math.sin(a) * 16, 180 + Math.cos(a) * 16, -66, 6, 20, 1.4, '#ffc220', 0, 0, -a); }
    for (const x of [-900, 900]) K.add('box', x, 110, 280, 20, 220, 900, '#e8ecf0');
    for (let i = 0; i < 12; i++) K.add('box', -700 + i * 128, 200, -66, 90, 26, 2, ['#d84a3a', '#5abf5a', '#e8c020'][i % 3]);
  };
  DISTRICT_PROPS.parkinglot = (K, g, L, env, rnd, tick, api) => {
    for (const x of [-430, -235, 0, 235, 430]) for (const z of [80, 480]) {
      K.add('cyl', x, 70, z, 2, 140, 2, '#5a5a66');
      K.add('box', x, 140, z, 30, 3, 8, '#3a3a40');
      K.add('glowBall', x, 137, z, 6, 2, 6, '#fff2c8');
    }
    for (let i = 0; i < 20; i++) {
      const x = (rnd() - 0.5) * 1800, z = 640 + rnd() * 500;
      if (Math.abs(x) < 300) continue;
      K.add('box', x, 9, z, 44, 18, 22, ['#c0302a', '#f4f4f4', '#2b2b30', '#3a6ad8'][i % 4]);
    }
  };
  DISTRICT_PROPS.calcutta = (K, g, L, env, rnd, tick, api) => {
    // Indiamen moored on the river behind the fort.
    for (const [x, z] of [[-500, -260], [-60, -300], [380, -250]]) {
      K.add('box', x, 10, z, 140, 20, 34, '#5a3a22');
      K.add('box', x - 50, 26, z, 30, 16, 34, '#5a3a22');
      for (const [mx, h] of [[30, 120], [-10, 140], [-40, 100]]) {
        K.add('cyl', x + mx, 20 + h / 2, z, 2.4, h, 2.4, '#2e1e12');
        for (const yy of [0.5, 0.8]) K.add('box', x + mx + 3, 20 + h * yy, z, 1.4, 26, 50 - yy * 16, '#f4efe4');
      }
      for (let k = 0; k < 5; k++) K.add('box', x - 70, 70 - k * 3, z, 0.6, 3, 22, k % 2 ? '#f4f0e6' : '#b8262c');
    }
    for (let i = 0; i < 26; i++) {
      const x = (rnd() - 0.5) * 2200, z = rnd() < 0.5 ? -110 - rnd() * 20 : 640 + rnd() * 400;
      if (z > 0 && Math.abs(x) < 400) continue;
      const h = 60 + rnd() * 40;
      K.add('cyl', x, h / 2, z, 2.4, h, 2.4, '#6e4b30', 0, 0, (rnd() - 0.5) * 0.3);
      for (let k = 0; k < 6; k++) K.add('box', x + Math.cos(k) * 12, h + 2, z + Math.sin(k) * 12, 26, 1.6, 6, '#4f8a3a', 0, k, 0.4);
    }
    for (let x = -900; x <= 900; x += 60) K.add('box', x, 4, -116, 50, 8, 10, '#a8906a');   // the ghat steps
  };
  GROUND_PAINT.storetile = (x, w, h, r) => {
    for (let i = 0; i < w; i += 32) for (let j = 0; j < h; j += 32) { x.fillStyle = (i / 32 + j / 32) % 2 ? '#e6eaee' : '#dfe4ea'; x.fillRect(i, j, 32, 32); }
    x.strokeStyle = 'rgba(160,170,180,0.5)'; x.lineWidth = 1;
    for (let i = 0; i <= w; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); }
    for (let j = 0; j <= h; j += 32) { x.beginPath(); x.moveTo(0, j); x.lineTo(w, j); x.stroke(); }
    x.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 60; i++) x.fillRect(r() * w, r() * h, 18, 2);
  };
  GROUND_PAINT.asphalt = (x, w, h, r) => {
    x.fillStyle = '#3e3e44'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.08})`; x.fillRect(r() * w, r() * h, 2, 2); }
    x.strokeStyle = 'rgba(240,240,230,0.75)'; x.lineWidth = 1.5;
    for (const cx of [64, 135, 206, 306, 377, 448]) for (let j = 8; j < h; j += 41) { x.beginPath(); x.moveTo(cx - 12, j); x.lineTo(cx + 12, j); x.stroke(); }
    x.strokeStyle = 'rgba(240,200,60,0.8)'; x.setLineDash([8, 8]);
    x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.stroke(); x.setLineDash([]);
  };
  GROUND_PAINT.dust = (x, w, h, r) => {
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(120,90,50,${0.05 + r() * 0.1})`; x.beginPath(); x.arc(r() * w, r() * h, 2 + r() * 10, 0, TAU); x.fill(); }
    x.fillStyle = 'rgba(150,120,80,0.25)'; x.fillRect(0, h * 0.42, w, h * 0.16);   // the road through the gate
  };
})();
