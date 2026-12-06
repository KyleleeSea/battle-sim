'use strict';
// How Star Wars looks: robes and lightsabers, helmets and masks, fur and hoods, droids, walkers and the Rancor,
// blaster bolts, thrown sabers, log traps and X-wings. Visual only (Math.random is fine here).

(() => {
  const V = () => new THREE.Vector3();
  const q1 = V(), q2 = V(), q3 = V(), q4 = V(), q5 = V(), q6 = V(), q7 = V(), q8 = V();
  const s1 = V(), s2 = V(), s3 = V();   // the lightsaber helpers' own scratch vectors
  const wtime = () => (typeof W !== 'undefined' && W ? W.time : performance.now() / 1000);
  const INK = '#151418', BLACK = '#1d1b20';

  // ---------- lightsabers ----------
  // [blade glow, white-hot core]
  const SABERS = { green: ['#3dff5c', '#d8ffde'], blue: ['#3d8bff', '#dce9ff'], red: ['#ff2626', '#ffd8d8'], purple: ['#b84dff', '#f0dcff'], yellow: ['#ffd23d', '#fff6d0'] };
  const JEDI_SABERS = ['blue', 'green', 'blue', 'green', 'yellow', 'blue', 'green', 'blue'];
  const saberOf = u => (u.key === 'sw_jedi' ? JEDI_SABERS[u.id % JEDI_SABERS.length] : u.t.saber || 'blue');
  // A blade from point a along unit vector dir: a white-hot core inside a see-through glow of the blade's colour.
  function blade(P, a, dir, len, S, key) {
    const [glow, core] = SABERS[key] || SABERS.blue;
    s1.set(a.x + dir.x * len, a.y + dir.y * len, a.z + dir.z * len);
    P.seg(P.gcyl, a, s1, 0.7 * S, C(core));
    P.ball(P.gsph, s1, 0.7 * S, C(core));
    P.seg(P.ghostC, a, s1, 1.8 * S, C(glow));
    P.ball(P.ghostS, s1, 1.8 * S, C(glow));
  }
  function hilt(P, a, dir, S, long) {
    P.seg(P.cyl, s2.set(a.x - dir.x * (long ? 6 : 3) * S, a.y - dir.y * (long ? 6 : 3) * S, a.z - dir.z * (long ? 6 : 3) * S), s3.set(a.x + dir.x * 4 * S, a.y + dir.y * 4 * S, a.z + dir.z * 4 * S), 1 * S, C('#a8b0ba'));
    P.seg(P.cyl, s2.set(a.x - dir.x * 1 * S, a.y - dir.y * 1 * S, a.z - dir.z * 1 * S), s3.set(a.x + dir.x * 1.6 * S, a.y + dir.y * 1.6 * S, a.z + dir.z * 1.6 * S), 1.15 * S, C('#2b2b30'));
  }
  // A saber held in a hand, pointing along the forearm (Ventress's curve bends it a little).
  function heldSaber(P, u, hand, elbow, key, len) {
    const S = u.S;
    P.weaponFrame(hand, elbow);
    const d = q7.copy(P.wd);
    if (u.t.saberCurved) d.addScaledVector(P.wz, 0.3).normalize();
    hilt(P, hand, d, S);
    if (u.alive) blade(P, q8.set(hand.x + d.x * 4 * S, hand.y + d.y * 4 * S, hand.z + d.z * 4 * S), d, (len || 30) * S, S, key);
  }
  WEAPONS.sw_saber = function (u, side, col, h, d, X, Z, along) {
    const S = u.S, key = saberOf(u);
    if (u.sw_thrown) return;   // it's in the air
    if (u.t.saberDouble && u.sw_spinT > 0 && u.alive) {
      // Maul's staff spun flat into a wheel of red.
      const a = wtime() * 24, dir = q7.set(Math.cos(a), 0, Math.sin(a));
      hilt(this, h, dir, S, true);
      blade(this, q8.set(h.x + dir.x * 6 * S, h.y, h.z + dir.z * 6 * S), dir, 30 * S, S, key);
      dir.negate();
      blade(this, q8.set(h.x + dir.x * 6 * S, h.y, h.z + dir.z * 6 * S), dir, 30 * S, S, key);
      return;
    }
    if (u.t.saberDouble) {
      hilt(this, h, d, S, true);
      if (!u.alive) return;
      blade(this, along(q8, 4), d, 30 * S, S, key);
      blade(this, along(q8, -6), q7.copy(d).negate(), 30 * S, S, key);
      return;
    }
    heldSaber(this, u, h, u.body.pts[side === 'r' ? J.RELB : J.LELB], key);
  };

  // ---------- blasters and other weapons ----------
  const gun = (P, along, X, d, Z, S, len, body, hex, barrel) => {
    P.axes(P.box, along(q1, 3), X, d, Z, 1.8 * S, body * S, 2.6 * S, C(hex));
    P.seg(P.cyl, along(q1, 3 + body / 2), along(q2, len), (barrel || 0.8) * S, C('#2b2b30'));
  };
  WEAPONS.sw_dl44 = function (u, side, col, h, d, X, Z, along) {
    gun(this, along, X, d, Z, u.S, 16, 8, '#2b2b30', 0.9);
    this.axes(this.box, along(q1, 6), X, d, Z, 2.4 * u.S, 4 * u.S, 1 * u.S, C('#5a5a62'));   // the scope
  };
  WEAPONS.sw_e11 = function (u, side, col, h, d, X, Z, along) {
    gun(this, along, X, d, Z, u.S, 22, 10, '#1d1b20', 0.9);
    for (let k = 0; k < 4; k++) this.seg(this.cyl, along(q1, 9 + k * 2.4), along(q2, 10 + k * 2.4), 1.3 * u.S, C('#3a3a40'));   // cooling fins
  };
  WEAPONS.sw_a280 = function (u, side, col, h, d, X, Z, along) {
    gun(this, along, X, d, Z, u.S, 30, 12, '#3a3a40', 0.8);
    this.axes(this.box, along(q1, -6), X, d, Z, 1.8 * u.S, 8 * u.S, 3 * u.S, C('#4a4038'));
  };
  WEAPONS.sw_ee3 = function (u, side, col, h, d, X, Z, along) {
    gun(this, along, X, d, Z, u.S, 26, 10, '#2b2b30', 1);
    this.axes(this.box, along(q1, -5), X, d, Z, 1.6 * u.S, 6 * u.S, 2.6 * u.S, C('#5a4a3a'));
  };
  WEAPONS.sw_pistol = function (u, side, col, h, d, X, Z, along) { gun(this, along, X, d, Z, u.S, 12, 6, '#3a3a40', 0.7); };
  WEAPONS.sw_bowcaster = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.axes(this.box, along(q1, 6), X, d, Z, 2 * S, 22 * S, 3 * S, C('#6e4b30'));
    this.seg(this.cyl, along(q1, 2), along(q2, 26), 0.9 * S, C('#9aa3ad'));
    // the bow across the front, and its glowing polarizing orbs
    const tip = along(q3, 22);
    for (const sd of [-1, 1]) {
      const end = this.at(q4, tip, Z, sd * 9 * S, d, -3 * S);
      this.seg(this.cyl, tip, end, 0.7 * S, C('#9aa3ad'));
      this.ball(this.gsph, end, 1.2 * S, C(u.act === 'attack' ? '#ffd27a' : '#c08552'));
    }
  };
  WEAPONS.sw_ionblaster = function (u, side, col, h, d, X, Z, along) {
    gun(this, along, X, d, Z, u.S, 26, 10, '#5a4a3a', 1.1);
    this.ball(this.gsph, along(q1, 26), 1.2 * u.S, C('#7fd6ff'));
  };
  WEAPONS.sw_spear = function (u, side, col, h, d, X, Z, along) {
    this.seg(this.cyl, along(q1, -16), along(q2, 26), 1 * u.S, col('#8a6a42'));
    this.spike(along(q1, 26), d, 1.8 * u.S, 7 * u.S, C('#b8b0a0'));
  };
  WEAPONS.sw_gaderffii = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.seg(this.cyl, along(q1, -18), along(q2, 30), 1.1 * S, col('#7a6a52'));
    for (const k of [-6, 8]) this.seg(this.cyl, along(q1, k), along(q2, k + 3), 1.5 * S, C('#5a4a3a'));   // grip wraps
    // the hooked metal head
    const top = along(q3, 30);
    this.spike(top, d, 2 * S, 8 * S, C('#9aa3ad'));
    for (const sd of [-1, 1]) this.spike(this.at(q4, top, Z, sd * 2 * S), this.at(q5, Z, Z, sd, d, -0.6), 1 * S, 5 * S, C('#9aa3ad'));
  };
  WEAPONS.sw_axe = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.seg(this.cyl, along(q1, -10), along(q2, 26), 1.3 * S, col('#5a4632'));
    this.axes(this.box, this.at(q1, h, d, 22 * S, Z, 4 * S), X, d, Z, 1 * S, 10 * S, 8 * S, C('#8a9098'));
    this.ball(this.gsph, this.at(q1, h, d, 22 * S, Z, 8 * S), 0.8 * S, C('#ff8a4a'));   // the vibro-edge
  };

  // ---------- outfits ----------
  Object.assign(LOOK, {
    sw_luke: { torso: BLACK, limbs: BLACK, legs: BLACK, boot: '#121114', belt: 'main' },
    sw_obiwan: { torso: '#e6dcc4', limbs: '#d4c6a6', legs: '#c8b896', boot: '#4a3626', belt: 'main' },
    sw_yoda: { torso: '#c4b08a', limbs: '#b09a74', legs: '#a08a66', boot: '#8aab62', belt: 'main', noEyes: true },
    sw_windu: { torso: '#7a5a3e', limbs: '#5e4430', legs: '#5e4430', boot: '#2b2224', belt: 'main' },
    sw_jedi: { torso: '#d8c8a8', limbs: '#a88a64', legs: '#8a6e50', boot: '#3a2a22', belt: 'main' },
    sw_vader: { torso: BLACK, limbs: BLACK, legs: BLACK, hands: '#141316', head: BLACK, boot: '#111013', belt: 'main', noEyes: true },
    sw_palpatine: { torso: '#151318', limbs: '#151318', legs: '#151318', hands: '#d8cbb4', boot: '#111013', belt: 'main', noEyes: true },
    sw_maul: { torso: '#18161a', limbs: '#18161a', legs: '#18161a', boot: '#111013', belt: 'main', noEyes: true },
    sw_ventress: { torso: '#3a3a44', limbs: '#2b2b33', legs: '#24242a', boot: '#151418', belt: 'main' },
    sw_han: { torso: '#f0ece2', limbs: '#f0ece2', legs: '#2b3550', boot: '#2b2224', belt: 'main' },
    sw_chewie: { torso: 'skin', limbs: 'skin', legs: 'skin', hands: 'skin', boot: '#4a3220', noEyes: true },
    sw_bobafett: { torso: '#5d6b4a', limbs: '#8c8a78', legs: '#8c8a78', hands: '#3a3226', head: '#5d6b4a', boot: '#3a3226', belt: 'main', noEyes: true },
    sw_greedo: { torso: '#6a7a8a', limbs: 'skin', legs: '#4a5258', boot: '#2b2b30', belt: 'main', noEyes: true },
    sw_ewok: { torso: 'skin', limbs: 'skin', legs: 'skin', hands: 'skin', boot: '#5a3a22', noEyes: true },
    sw_wicket: { torso: 'skin', limbs: 'skin', legs: 'skin', hands: 'skin', boot: '#4a3020', noEyes: true },
    sw_jawa: { torso: '#6b4a2e', limbs: '#6b4a2e', legs: '#6b4a2e', hands: '#3a2a1a', head: '#151214', boot: '#3a2a1a', noEyes: true },
    sw_tusken: { torso: '#cbb894', limbs: '#bba884', legs: '#a8946c', hands: '#7a6448', head: '#cbb894', boot: '#6a5638', noEyes: true },
    sw_gamorrean: { torso: '#5a4430', limbs: 'skin', legs: '#4a3826', hands: 'skin', boot: '#3a2a1e', belt: 'main', noEyes: true },
    sw_crumb: { torso: 'skin', limbs: 'skin', legs: 'skin', hands: 'skin', boot: '#8a7a5a', noEyes: true },
    sw_wampa: { torso: 'skin', limbs: 'skin', legs: 'skin', hands: '#d8ccc0', boot: '#e0dcd2', noEyes: true },
    sw_trooper: { torso: '#f2f2f0', limbs: '#f2f2f0', legs: '#f2f2f0', hands: INK, head: '#f2f2f0', boot: '#f2f2f0', belt: 'main', noEyes: true },
    sw_rebel: { torso: '#5e6b4c', limbs: '#5e6b4c', legs: '#5a5248', boot: '#2b2224', belt: 'main' },
    sw_grogu: { torso: '#b8a07a', limbs: '#b8a07a', legs: '#b8a07a', boot: '#9cbf7a', noEyes: true },
    sw_ackbar: { torso: '#e8e6e0', limbs: '#e8e6e0', legs: '#e8e6e0', boot: '#c8c4bc', belt: 'main', noEyes: true },
  });
  Object.assign(SKIN_OF, {
    sw_yoda: '#93b36a', sw_windu: '#6b4229', sw_maul: '#c4231c', sw_ventress: '#e6ded4', sw_palpatine: '#d8cbb4', sw_chewie: '#6e4a2a', sw_greedo: '#5f9a58',
    sw_ewok: '#7a5232', sw_wicket: '#6b4630', sw_gamorrean: '#7f8a4a', sw_crumb: '#b09a7a', sw_wampa: '#f0eee6', sw_grogu: '#9cbf7a', sw_ackbar: '#d9895c',
  });

  // ---------- shared pieces ----------
  function hair(P, H, f, up, r, S, hex, col, o = {}) {
    P.axes(P.dome, P.at(q1, H, up, (o.lift ?? 1.2) * S, f, -(o.back || 0) * S), r, up, f, (o.rx || 8.6) * S, (o.ry || 7.2) * S, (o.rz || o.rx || 8.6) * S, col(hex));
  }
  function beard(P, H, f, up, r, S, hex, col) {
    P.axes(P.sph, P.at(q1, H, f, 5.4 * S, up, -4.4 * S), r, up, f, 5.6 * S, 4.4 * S, 3.8 * S, col(hex));
    P.axes(P.box, P.at(q1, H, f, 7.6 * S, up, -1.8 * S), r, up, f, 4.4 * S, 1.2 * S, 1.2 * S, col(hex));   // moustache
  }
  // A cloak hanging down the back from the shoulders.
  function cloak(P, u, f, up, r, S, hex, col, w = 1, len = 30) {
    const ch = u.body.pts[J.CHEST], pe = u.body.pts[J.PELVIS];
    const mid = q2.set((ch.x + pe.x) / 2, (ch.y + pe.y) / 2, (ch.z + pe.z) / 2);
    P.axes(P.box, P.at(q3, mid, f, -7.4 * S, up, (24 - len) / 2 * S), r, up, f, 15 * w * S, len * S, 1.2 * S, col(hex));
    for (const sd of [-1, 1]) P.ball(P.sph, P.at(q3, ch, r, sd * 6.4 * S, up, -1.4 * S, f, -1 * S), 3.8 * S, col(hex));
  }
  // A strap across the chest from the left shoulder to the right hip (front and back).
  function strap(P, u, f, up, r, S, hex, col, rad = 1.1) {
    const ch = u.body.pts[J.CHEST], pe = u.body.pts[J.PELVIS], fat = Math.sqrt(u.t.fat || 1);
    for (const fb of [1, -1]) P.seg(P.cyl, P.at(q1, ch, f, fb * 7 * S * fat, r, -5 * S, up, 2.5 * S), P.at(q2, pe, f, fb * 6.8 * S * fat, r, 5 * S, up, 0.5 * S), rad * S, col(hex));
  }
  function eyes(P, H, f, up, r, S, hex, rad, spread = 2.8, lift = 0.6, fwd = 7.4, glow) {
    for (const sd of [-1, 1]) P.ball(glow ? P.gsph : P.sph, P.at(q1, H, f, fwd * S, up, lift * S, r, sd * spread * S), rad * S, C(hex));
  }
  function collar(P, u, f, up, r, S, hex, col, rad = 5.6) {
    P.axes(P.torus, P.at(q1, u.body.pts[J.CHEST], up, 4 * S), r, up, f, rad * S, rad * S, rad * S, col(hex));
  }
  // Thin mechanical arms and legs, for droids drawn as whole bodies.
  function thinLimbs(P, u, f, up, r, S, c, rad, footCol) {
    const B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST];
    for (const sd of [-1, 1]) {
      const kn = B[sd < 0 ? J.LKNEE : J.RKNEE], ft = B[sd < 0 ? J.LFOOT : J.RFOOT], el = B[sd < 0 ? J.LELB : J.RELB], hn = B[sd < 0 ? J.LHAND : J.RHAND];
      const hip = P.at(q5, pe, r, sd * 3 * S, up, -1 * S);
      P.seg(P.cyl, hip, kn, rad * 1.2, c); P.ball(P.sph, kn, rad * 1.5, c); P.seg(P.cyl, kn, ft, rad * 1.1, c);
      P.axes(P.box, P.at(q6, ft, f, 1.6 * S, up, 0.4 * S), r, up, f, 3 * S, 1.4 * S, 6 * S, footCol);
      const sh = P.at(q5, ch, r, sd * 5 * S, up, -1.5 * S);
      P.ball(P.sph, sh, rad * 1.6, c);
      P.seg(P.cyl, sh, el, rad, c); P.ball(P.sph, el, rad * 1.4, c); P.seg(P.cyl, el, hn, rad, c); P.ball(P.sph, hn, rad * 1.5, c);
    }
  }
  // A rifle held in the right hand along the forearm (for droids drawn as whole bodies).
  function droidRifle(P, u, len, hex) {
    const B = u.body.pts, S = u.S;
    P.weaponFrame(B[J.RHAND], B[J.RELB]);
    const h = B[J.RHAND], d = P.wd;
    P.axes(P.box, P.at(q1, h, d, 4 * S), P.wx, d, P.wz, 1.8 * S, 10 * S, 2.6 * S, C(hex));
    P.seg(P.cyl, P.at(q1, h, d, 8 * S), P.at(q2, h, d, len * S), 0.8 * S, C('#2b2b30'));
  }

  // ---------- the Jedi ----------
  HATS.sw_luke = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#c9a35e', col, { ry: 6.8, back: 0.6 });
    this.ball(this.sph, u.body.pts[J.RHAND], 3.5 * S, col(INK));   // the black glove over the mechanical hand
  };
  HATS.sw_obiwan = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#a86e3c', col, { ry: 7, back: 0.8 });
    beard(this, H, f, up, r, S, '#a86e3c', col);
    cloak(this, u, f, up, r, S, '#6b4a2e', col);
  };
  HATS.sw_yoda = function (u, H, f, up, r, S, team, col) {
    const skin = col(SKIN_OF.sw_yoda);
    for (const sd of [-1, 1]) {
      // the ears, out to the sides and a little up
      const ax = q3.copy(r).multiplyScalar(sd).addScaledVector(up, 0.3).normalize(), ay = q4.crossVectors(f, ax).normalize().multiplyScalar(sd);
      this.axes(this.sph, this.at(q1, H, r, sd * 10 * S, up, 2.4 * S, f, -1 * S), ax, ay, f, 7 * S, 2.8 * S, 1.3 * S, skin);
      this.ball(this.sph, this.at(q1, H, r, sd * 5.8 * S, up, 3 * S, f, -3.6 * S), 2 * S, C('#ecebe4'));   // white wisps
      this.ball(this.sph, this.at(q1, H, f, 6.4 * S, up, 0.8 * S, r, sd * 3.2 * S), 2.3 * S, C('#d8dcc8'));
      if (u.alive) this.ball(this.sph, this.at(q1, H, f, 8.2 * S, up, 0.8 * S, r, sd * 3.2 * S), 1.1 * S, C('#3a2a1a'));
    }
    this.axes(this.box, this.at(q1, H, f, 7.4 * S, up, 3 * S), r, up, f, 9 * S, 1.2 * S, 2 * S, skin);   // brow
    cloak(this, u, f, up, r, S, '#8a7452', col, 1, 26);
  };
  HATS.sw_windu = function (u, H, f, up, r, S, team, col) {
    this.axes(this.box, this.at(q1, H, f, 7.6 * S, up, 2.6 * S), r, up, f, 7 * S, 0.8 * S, 1 * S, C('#2b1d16'));   // a stern brow
    cloak(this, u, f, up, r, S, '#3a2a20', col);
  };
  const JEDI_HAIR = ['#3a2a22', '#c9a35e', '#151214', '#8a5a33', '#d8d4cc', '#6b4a2e'];
  HATS.sw_jedi = function (u, H, f, up, r, S, team, col) {
    const hx = JEDI_HAIR[u.id % JEDI_HAIR.length];
    hair(this, H, f, up, r, S, hx, col, { ry: 6.8 + (u.id % 3) * 0.4, back: 0.6 });
    if (u.id % 3 === 0) beard(this, H, f, up, r, S, hx, col);
    cloak(this, u, f, up, r, S, '#6b4a2e', col);
  };

  // ---------- the Sith ----------
  HATS.sw_vader = function (u, H, f, up, r, S, team, col) {
    const blk = col('#111013'), gloss = col('#25242b'), ch = u.body.pts[J.CHEST];
    this.axes(this.dome, this.at(q1, H, up, 0.5 * S, f, -0.6 * S), r, up, f, 9.6 * S, 9.4 * S, 10 * S, gloss);
    this.seg(this.cyl, this.at(q1, H, up, 0.6 * S, f, -1.4 * S), this.at(q2, H, up, -6 * S, f, -2.6 * S), 10.4 * S, blk);   // the flared back of the helmet
    this.axes(this.box, this.at(q1, H, f, 6.4 * S, up, -1.5 * S), r, up, f, 10 * S, 9 * S, 4 * S, blk);   // the mask
    for (const sd of [-1, 1]) this.axes(this.sph, this.at(q1, H, f, 8.4 * S, up, 1.2 * S, r, sd * 2.9 * S), r, up, f, 2.4 * S, 1.8 * S, 1.2 * S, C('#3a3f4c'));
    this.spike(this.at(q1, H, f, 8.6 * S, up, -1.2 * S), q2.copy(up).negate(), 2.6 * S, 4.6 * S, col('#3a3d44'));   // the triangular grille
    this.axes(this.box, this.at(q1, H, f, 8.3 * S, up, -5.6 * S), r, up, f, 6 * S, 1.4 * S, 1 * S, col('#2b2b30'));
    for (const sd of [-1, 1]) this.axes(this.dome, this.at(q1, ch, r, sd * 6.6 * S, up, -1.4 * S), r, up, f, 4.4 * S, 3 * S, 4.6 * S, gloss);
    this.axes(this.box, this.at(q1, ch, f, 7 * S, up, -1.4 * S), r, up, f, 6 * S, 4.4 * S, 1 * S, col('#2b2b30'));   // the chest box
    const lights = ['#ff3b30', '#5dff6a', '#3d8bff'];
    for (let k = 0; k < 3; k++) this.ball(this.gsph, this.at(q1, ch, f, 7.6 * S, up, -0.4 * S - k * 1.2 * S, r, -1.5 * S), 0.6 * S, C(u.alive ? lights[k] : '#3a3a40'));
    cloak(this, u, f, up, r, S, '#0e0d10', col, 1.15, 36);
    forceHand(this, u, S);
  };
  HATS.sw_palpatine = function (u, H, f, up, r, S, team, col) {
    const robe = col('#121015');
    this.axes(this.dome, this.at(q1, H, up, 0.6 * S, f, -0.8 * S), r, up, f, 10 * S, 10.5 * S, 10.6 * S, robe);   // the deep hood
    this.seg(this.cyl, this.at(q1, H, up, 1 * S, f, -2 * S), this.at(q2, H, up, -8 * S, f, -3 * S), 9.8 * S, robe);
    this.axes(this.box, this.at(q1, H, f, 7.4 * S, up, 6 * S), r, up, f, 14 * S, 2.6 * S, 4 * S, robe);
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, H, f, 6.6 * S, up, -1 * S, r, sd * 7.4 * S), r, up, f, 2.4 * S, 13 * S, 6 * S, robe);
    eyes(this, H, f, up, r, S, u.alive ? '#ffc23a' : '#5a4a2a', 1.05, 2.6, 0.4, 7.5, true);
    this.axes(this.box, this.at(q1, H, f, 7.6 * S, up, -2.8 * S), r, up, f, 4 * S, 0.6 * S, 0.6 * S, C('#8a6a5a'));   // a thin smile
    cloak(this, u, f, up, r, S, '#121015', col, 1.2, 38);
    if (u.alive && (u.sw_stormT > 0 || (u.casting > 0 && u.castSk && u.castSk.id === 'sw_zap'))) {
      for (const j of [J.LHAND, J.RHAND]) {
        const h = u.body.pts[j];
        for (let i = 0; i < 2; i++) this.ball(this.gsph, q1.set(h.x + (Math.random() - 0.5) * 6 * S, h.y + (Math.random() - 0.5) * 6 * S, h.z + (Math.random() - 0.5) * 6 * S), (0.8 + Math.random()) * S, C(Math.random() < 0.5 ? '#e8f4ff' : '#b8a0ff'));
      }
    }
  };
  HATS.sw_maul = function (u, H, f, up, r, S, team, col) {
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * TAU, c = Math.cos(a), sn = Math.sin(a);
      this.spike(this.at(q1, H, up, 6.2 * S, f, c * 3.4 * S - 0.6 * S, r, sn * 3.4 * S), q2.copy(up).addScaledVector(f, c * 0.35).addScaledVector(r, sn * 0.35), 0.7 * S, 2.8 * S, C('#e8dcc0'));
    }
    const ink = C(INK);
    this.axes(this.box, this.at(q1, H, f, 7.6 * S, up, 1.6 * S), r, up, f, 8 * S, 1.6 * S, 0.8 * S, ink);   // the tattoos
    for (const sd of [-1, 1]) {
      this.axes(this.box, this.at(q1, H, f, 7.5 * S, up, -2.4 * S, r, sd * 3 * S), r, up, f, 1.2 * S, 4.6 * S, 0.8 * S, ink);
      this.axes(this.box, this.at(q1, H, f, 6 * S, up, 3.8 * S, r, sd * 3.4 * S), r, up, f, 1.2 * S, 1 * S, 4 * S, ink);
    }
    this.axes(this.box, this.at(q1, H, f, 7.4 * S, up, -5 * S), r, up, f, 3 * S, 1.6 * S, 0.8 * S, ink);
    eyes(this, H, f, up, r, S, u.alive ? '#ffcc33' : '#5a4a2a', 1, 2.6, 0.2, 7.6, true);
  };
  HATS.sw_ventress = function (u, H, f, up, r, S, team, col) {
    for (let k = -1; k <= 1; k++) this.axes(this.box, this.at(q1, H, up, 7.6 * S, r, k * 2.6 * S, f, 0.5 * S), r, up, f, 0.8 * S, 0.5 * S, 10 * S, C('#5a5a66'));
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, H, f, 7.6 * S, up, -2.6 * S, r, sd * 2.8 * S), r, up, f, 0.6 * S, 3.4 * S, 0.5 * S, C('#5a5a66'));
    heldSaber(this, u, u.body.pts[J.LHAND], u.body.pts[J.LELB], 'red', 26);   // the second blade
  };
  // A glow on the reaching hand while the Force holds someone.
  function forceHand(P, u, S) {
    if (!u.alive || !(u.sw_choke || u.sw_lift)) return;
    const h = u.body.pts[J.RHAND];
    P.ball(P.puff, h, 3.6 * S, C(u.sw_choke ? '#5a1010' : '#9fd8ff'));
  }

  // ---------- scoundrels and bounty hunters ----------
  HATS.sw_han = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#5a3a22', col, { ry: 7.2, back: 0.6 });
    const B = u.body.pts, ch = B[J.CHEST], pe = B[J.PELVIS], mid = q2.set((ch.x + pe.x) / 2, (ch.y + pe.y) / 2, (ch.z + pe.z) / 2);
    const vest = col('#1d1b20');
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q3, mid, f, 5.6 * S, r, sd * 4.4 * S, up, 1.5 * S), r, up, f, 4.6 * S, 19 * S, 3.4 * S, vest);
    this.axes(this.box, this.at(q3, mid, f, -5.6 * S, up, 1.5 * S), r, up, f, 13 * S, 19 * S, 2.4 * S, vest);
    // the Corellian bloodstripes down the trouser legs
    for (const sd of [-1, 1]) {
      const kn = B[sd < 0 ? J.LKNEE : J.RKNEE], ft = B[sd < 0 ? J.LFOOT : J.RFOOT];
      const hip = this.at(q3, pe, r, sd * 6.4 * S, up, -1.5 * S);
      this.seg(this.cyl, hip, this.at(q4, kn, r, sd * 3 * S), 0.8 * S, C('#c0302a'));
      this.seg(this.cyl, this.at(q5, kn, r, sd * 3 * S), this.at(q6, ft, r, sd * 3 * S, up, 3 * S), 0.8 * S, C('#c0302a'));
    }
    this.axes(this.box, this.at(q3, pe, r, 6.6 * S, up, -3 * S), r, up, f, 2 * S, 7 * S, 3.4 * S, C('#3a2a1e'));   // the holster
  };
  HATS.sw_chewie = function (u, H, f, up, r, S, team, col) {
    const fur = col(SKIN_OF.sw_chewie), light = col('#8a6440');
    this.axes(this.sph, this.at(q1, H, up, 2 * S, f, -1.2 * S), r, up, f, 8.8 * S, 8.4 * S, 8.8 * S, fur);   // shaggy top
    this.axes(this.sph, this.at(q1, H, f, 6 * S, up, -2.6 * S), r, up, f, 4.4 * S, 3.6 * S, 3.2 * S, light);   // the muzzle
    this.ball(this.sph, this.at(q1, H, f, 9 * S, up, -1.6 * S), 1.4 * S, C(INK));
    this.axes(this.box, this.at(q1, H, f, 8.4 * S, up, -4.6 * S), r, up, f, 3.4 * S, 0.8 * S, 1 * S, C('#3a2018'));
    eyes(this, H, f, up, r, S, '#1a1210', 1.1, 2.8, 1.6, 7.6);
    for (const sd of [-1, 1]) this.ball(this.sph, this.at(q1, u.body.pts[J.CHEST], r, sd * 6 * S, up, 0.5 * S), 4.4 * S, fur);   // shaggy shoulders
    // the bandolier, in team colour, with its silver ammunition boxes
    strap(this, u, f, up, r, S, team.main, col, 1.5);
    const ch = u.body.pts[J.CHEST], pe = u.body.pts[J.PELVIS], fat = Math.sqrt(u.t.fat || 1);
    for (let k = 1; k <= 4; k++) {
      const t = k / 5, a = this.at(q1, ch, f, 7.4 * S * fat, r, -5 * S, up, 2.5 * S), b = this.at(q2, pe, f, 7.2 * S * fat, r, 5 * S, up, 0.5 * S);
      this.axes(this.box, q3.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t), r, up, f, 2.2 * S, 1.8 * S, 1.4 * S, C('#c9d1dc'));
    }
  };
  HATS.sw_boba = function (u, H, f, up, r, S, team, col) {
    const green = col('#5d6b4a'), dark = C('#151418'), ch = u.body.pts[J.CHEST];
    this.axes(this.dome, this.at(q1, H, up, 0.8 * S), r, up, f, 9 * S, 9 * S, 9.4 * S, green);
    this.axes(this.box, this.at(q1, H, f, 8.4 * S, up, 1.6 * S), r, up, f, 9 * S, 2 * S, 0.8 * S, dark);   // the T visor
    this.axes(this.box, this.at(q1, H, f, 8.4 * S, up, -1.8 * S), r, up, f, 2.2 * S, 5.6 * S, 0.8 * S, dark);
    this.axes(this.box, this.at(q1, H, f, 8 * S, up, 4.4 * S), r, up, f, 8 * S, 1.4 * S, 1 * S, C('#7a2a22'));
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, H, f, 6.6 * S, up, -3.6 * S, r, sd * 4.6 * S), r, up, f, 2 * S, 4.4 * S, 3 * S, C('#8a8a78'));   // cheek plates
    this.seg(this.cyl, this.at(q1, H, r, -8.4 * S, up, 2 * S), this.at(q2, H, r, -8.8 * S, up, 9 * S, f, 1 * S), 0.45 * S, C('#9aa3ad'));   // the rangefinder
    // the jetpack, and its flames when he flies
    const back = this.at(q3, ch, f, -8.6 * S, up, -3 * S);
    for (const sd of [-1, 1]) {
      const a = this.at(q4, back, r, sd * 3 * S, up, -5 * S), b = this.at(q5, back, r, sd * 3 * S, up, 5 * S);
      this.seg(this.cyl, a, b, 2.4 * S, C('#7f939a'));
      if (u.alive && u.sw_jetT > 0) {
        this.ball(this.gsph, this.at(q6, a, up, -2.5 * S), (2 + Math.random()) * S, C('#ffd27a'));
        this.ball(this.gsph, this.at(q6, a, up, -5.5 * S), (1.6 + Math.random()) * S, C('#ff7a3a'));
      }
    }
    this.spike(this.at(q4, back, up, 6 * S), up, 1.5 * S, 6 * S, C('#c9d1dc'));
    // a short cape in team colour over one shoulder
    this.axes(this.box, this.at(q4, ch, f, -6.8 * S, r, -3 * S, up, -6 * S), r, up, f, 7 * S, 16 * S, 1 * S, col(team.main));
    this.axes(this.box, this.at(q4, u.body.pts[J.PELVIS], f, 6.4 * S, up, -5 * S), r, up, f, 8 * S, 10 * S, 0.8 * S, col('#6a5a44'));   // the kama
  };
  HATS.sw_greedo = function (u, H, f, up, r, S, team, col) {
    const skin = col(SKIN_OF.sw_greedo);
    for (const sd of [-1, 1]) {
      this.axes(this.sph, this.at(q1, H, f, 5.4 * S, up, 1.2 * S, r, sd * 4 * S), r, up, f, 3 * S, 3.6 * S, 2.8 * S, C(INK));
      this.seg(this.cyl, this.at(q1, H, r, sd * 6 * S, up, 3 * S), this.at(q2, H, r, sd * 10 * S, up, 7 * S), 0.6 * S, skin);   // antennae
      this.ball(this.sph, q2, 1 * S, skin);
    }
    this.spike(this.at(q1, H, f, 6 * S, up, -2.6 * S), f, 2.2 * S, 6 * S, skin);   // the snout
    for (let k = 0; k < 4; k++) this.spike(this.at(q1, H, up, 7 * S, f, (2 - k * 2) * S), this.at(q2, up, f, -0.3), 0.8 * S, 3 * S, skin);
  };
  BODIES.sw_ig88 = function (u, f, up, r, S, team, col) {
    const B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST], hd = B[J.HEAD];
    const metal = col('#8a9098'), dark = col('#4a5058');
    this.seg(this.cyl, pe, ch, 1.6 * S, dark);
    this.axes(this.box, this.at(q1, ch, up, -3 * S), r, up, f, 9 * S, 9 * S, 5 * S, metal);
    this.axes(this.box, this.at(q1, pe, up, 1 * S), r, up, f, 7 * S, 3 * S, 4 * S, metal);
    // the bandolier (team colour) and its grenades
    const a = this.at(q2, ch, f, 2.9 * S, r, -4.4 * S, up, 0.5 * S), b = this.at(q3, pe, f, 2.4 * S, r, 3.6 * S, up, 1 * S);
    this.seg(this.cyl, a, b, 1 * S, col(team.main));
    for (let k = 1; k <= 3; k++) this.ball(this.sph, q4.set(a.x + (b.x - a.x) * k / 4, a.y + (b.y - a.y) * k / 4, a.z + (b.z - a.z) * k / 4).addScaledVector(f, 1 * S), 1.2 * S, C('#3a4a3a'));
    // the head: a tall cylinder ringed with red sensors
    this.seg(this.cyl, ch, hd, 0.9 * S, dark);
    const hb = this.at(q1, hd, up, -2.5 * S), ht = this.at(q2, hd, up, 7 * S);
    this.seg(this.cyl, hb, ht, 3.4 * S, metal);
    this.seg(this.cyl, ht, this.at(q3, ht, up, 0.8 * S), 3.8 * S, dark);
    for (let k = 0; k < 6; k++) {
      const an = k / 6 * TAU;
      this.ball(this.gsph, this.at(q3, hd, up, 2.4 * S, f, Math.cos(an) * 3.5 * S, r, Math.sin(an) * 3.5 * S), 0.7 * S, C(u.alive ? '#ff3b30' : '#4a2020'));
    }
    thinLimbs(this, u, f, up, r, S, metal, 1.1 * S, dark);
    droidRifle(this, u, 30, '#3a3d44');
  };

  // ---------- Endor, Tatooine, Jabba's palace ----------
  function ewokHead(P, u, H, f, up, r, S, col, hoodHex, bandHex) {
    const skin = col(SKIN_OF[u.key] || '#7a5232');
    P.axes(P.dome, P.at(q1, H, up, 0.4 * S, f, -0.8 * S), r, up, f, 9 * S, 9.6 * S, 9.4 * S, col(hoodHex));   // the leather hood
    P.seg(P.cyl, P.at(q1, H, up, 1 * S, f, -0.6 * S), P.at(q2, H, up, 2.6 * S, f, -0.6 * S), 9.2 * S, col(bandHex));
    for (const sd of [-1, 1]) P.ball(P.sph, P.at(q1, H, up, 7.8 * S, r, sd * 5 * S, f, -1 * S), 2.6 * S, skin);   // ears poking out
    P.axes(P.sph, P.at(q1, H, f, 6.2 * S, up, -2.2 * S), r, up, f, 4 * S, 3 * S, 2.8 * S, col('#a07a52'));
    P.ball(P.sph, P.at(q1, H, f, 8.8 * S, up, -1.2 * S), 1.3 * S, C(INK));
    eyes(P, H, f, up, r, S, INK, 1.6, 3.1, 1.2, 7.3);
  }
  HATS.sw_ewok = function (u, H, f, up, r, S, team, col) { ewokHead(this, u, H, f, up, r, S, col, team.main, '#5a3a22'); };
  HATS.sw_wicket = function (u, H, f, up, r, S, team, col) {
    ewokHead(this, u, H, f, up, r, S, col, '#c8762e', team.main);
    if (u.casting > 0 && u.castSk && u.castSk.id === 'sw_horn') {
      // blowing the horn
      const a = this.at(q3, H, f, 8 * S, up, -2 * S);
      this.seg(this.cyl, a, this.at(q4, a, f, 7 * S, up, 3 * S), 1.4 * S, C('#e8dcc0'));
      this.spike(q4, q5.copy(f).addScaledVector(up, 0.4), 2.4 * S, 3 * S, C('#e8dcc0'));
    }
  };
  HATS.sw_jawa = function (u, H, f, up, r, S, team, col) {
    const robe = col('#6b4a2e');
    this.spike(this.at(q1, H, up, -1.2 * S, f, -1.2 * S), up, 10 * S, 17 * S, robe);   // the pointed hood
    this.axes(this.sph, this.at(q1, H, f, 8.4 * S, up, -0.4 * S), r, up, f, 5.2 * S, 5 * S, 1.6 * S, C('#0c0a0c'));
    eyes(this, H, f, up, r, S, u.alive ? '#ffd23a' : '#4a3a1a', 1.2, 2.2, 0.2, 9.4, true);
    strap(this, u, f, up, r, S, team.main, col, 1.1);
  };
  HATS.sw_tusken = function (u, H, f, up, r, S, team, col) {
    const wrap = col('#cbb894'), band = col('#8a7656');
    for (let k = 0; k < 3; k++) this.axes(this.torus, this.at(q1, H, up, (3.4 - k * 3) * S), r, up, f, 8.4 * S, 8.4 * S, 8.6 * S, band);
    this.spike(this.at(q1, H, up, 7 * S), up, 2 * S, 3 * S, wrap);
    for (const sd of [-1, 1]) {
      // the goggle tubes
      this.seg(this.cyl, this.at(q1, H, f, 5.8 * S, up, 1.2 * S, r, sd * 2.8 * S), this.at(q2, H, f, 9.8 * S, up, 1.2 * S, r, sd * 2.8 * S), 1.6 * S, C('#3a342c'));
      this.ball(this.sph, q2, 1.3 * S, C('#151418'));
    }
    this.seg(this.cyl, this.at(q1, H, f, 6.6 * S, up, -3 * S), this.at(q2, H, f, 9.4 * S, up, -3.8 * S), 1.6 * S, C('#9aa3ad'));   // the breath mask
    this.axes(this.torus, q2, r, f, up, 1.7 * S, 1.7 * S, 1.7 * S, C('#5a5a62'));
    strap(this, u, f, up, r, S, team.main, col, 1.3);
  };
  HATS.sw_gamorrean = function (u, H, f, up, r, S, team, col) {
    const skin = col(SKIN_OF.sw_gamorrean);
    this.seg(this.cyl, this.at(q1, H, f, 5.6 * S, up, -2 * S), this.at(q2, H, f, 10.6 * S, up, -2.4 * S), 3.2 * S, col('#9aa86a'));   // the snout
    for (const sd of [-1, 1]) {
      this.ball(this.sph, this.at(q1, H, f, 10.6 * S, up, -2.2 * S, r, sd * 1.3 * S), 0.9 * S, C('#2b2a20'));
      this.spike(this.at(q1, H, f, 8.4 * S, up, -4.4 * S, r, sd * 2.6 * S), this.at(q2, up, f, 0.3), 0.7 * S, 3.6 * S, C('#f0e8d0'));   // tusks
      this.spike(this.at(q1, H, up, 6 * S, r, sd * 4 * S), this.at(q2, up, r, sd * 0.3), 0.9 * S, 3 * S, C('#d8ccb0'));   // horns
    }
    eyes(this, H, f, up, r, S, '#2b2a20', 1, 2.8, 2, 7.2);
    this.axes(this.dome, this.at(q1, H, up, 2.4 * S, f, -1 * S), r, up, f, 8.4 * S, 6 * S, 8.4 * S, col('#4a3a2a'));   // leather cap
    collar(this, u, f, up, r, S, team.main, col, 6.8);
  };
  HATS.sw_crumb = function (u, H, f, up, r, S, team, col) {
    const skin = col(SKIN_OF.sw_crumb);
    for (const sd of [-1, 1]) {
      this.axes(this.sph, this.at(q1, H, r, sd * 9 * S, up, 3 * S), r, up, f, 5 * S, 4 * S, 1.2 * S, skin);   // the ears
      this.axes(this.sph, this.at(q1, H, r, sd * 9 * S, up, 3 * S, f, 0.6 * S), r, up, f, 3.4 * S, 2.6 * S, 0.8 * S, C('#d89a8a'));
    }
    eyes(this, H, f, up, r, S, u.alive ? '#ff3b30' : '#5a2020', 1.7, 2.8, 1.4, 7.2, true);
    this.axes(this.box, this.at(q1, H, f, 7.6 * S, up, -3 * S), r, up, f, 6 * S, 1.4 * S, 1 * S, C('#f4efe4'));   // the grin
    for (let k = -1; k <= 1; k++) this.spike(this.at(q1, H, up, 7 * S, r, k * 2 * S), up, 1 * S, 3.6 * S, skin);
    collar(this, u, f, up, r, S, team.main, col, 5);
  };

  // ---------- creatures ----------
  HATS.sw_wampa = function (u, H, f, up, r, S, team, col) {
    const fur = col(SKIN_OF.sw_wampa), horn = C('#c8b898');
    for (const sd of [-1, 1]) {
      // horns curling out and forward
      const a = this.at(q1, H, up, 5 * S, r, sd * 5 * S), m = this.at(q2, H, up, 7 * S, r, sd * 10 * S, f, -1 * S);
      this.seg(this.cyl, a, m, 1.6 * S, horn);
      this.spike(m, q3.set(m.x - a.x, m.y - a.y, m.z - a.z).normalize().addScaledVector(f, 1.2).addScaledVector(up, -1).normalize(), 1.4 * S, 6 * S, horn);
      this.spike(this.at(q1, H, f, 7.6 * S, up, -4 * S, r, sd * 2 * S), q3.copy(up).negate(), 0.7 * S, 3 * S, C('#f4efe4'));   // fangs
    }
    this.axes(this.sph, this.at(q1, H, f, 6 * S, up, -2 * S), r, up, f, 4.6 * S, 3.6 * S, 3 * S, C('#c89a96'));   // the face
    eyes(this, H, f, up, r, S, '#2a1a1a', 1, 2.6, 1.4, 7.4);
    this.axes(this.sph, this.at(q1, H, up, 3 * S, f, 3 * S), r, up, f, 7.6 * S, 3 * S, 4 * S, fur);   // the shaggy brow
    collar(this, u, f, up, r, S, team.main, col, 6.6);
  };
  // The Rancor, drawn whole from its ragdoll: hunched, long-armed, with a mouth full of teeth.
  BODIES.sw_rancor = function (u, f, up, r, S, team, col) {
    const B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST], hd = B[J.HEAD];
    const hide = col('#8a6e54'), dark = col('#5e4836'), belly = col('#a88c6c'), claw = C('#e8dcc0');
    const mid = q1.set((pe.x + ch.x) / 2, (pe.y + ch.y) / 2, (pe.z + ch.z) / 2);
    this.axes(this.sph, mid, r, up, f, 10 * S, 14 * S, 9 * S, hide);
    this.axes(this.sph, this.at(q2, mid, f, 3.4 * S), r, up, f, 7 * S, 10 * S, 6 * S, belly);
    this.ball(this.sph, this.at(q2, ch, up, 1 * S, f, -2 * S), 10 * S, hide);
    for (let k = 0; k < 4; k++) this.spike(this.at(q2, ch, up, (6 - k * 4) * S, f, (-8 - k) * S), q3.copy(up).addScaledVector(f, -0.6), 1.4 * S, 3.4 * S, dark);   // spines down the back
    const head = this.at(q2, hd, f, 4 * S, up, -3 * S);
    this.axes(this.sph, head, r, up, f, 6.4 * S, 5.4 * S, 7.6 * S, hide);
    const open = u.act === 'attack' || u.casting > 0 ? 2.4 * S : 0.6 * S;
    const jaw = this.at(q3, head, f, 2 * S, up, -4 * S - open);
    this.axes(this.sph, jaw, r, up, f, 5.6 * S, 2.6 * S, 6.4 * S, dark);
    for (let k = -2; k <= 2; k++) {
      this.spike(this.at(q4, jaw, f, 4 * S, r, k * 1.8 * S, up, 1.2 * S), up, 0.6 * S, 2.4 * S, claw);
      this.spike(this.at(q4, head, f, 6 * S, r, k * 1.8 * S, up, -3.6 * S), q5.copy(up).negate(), 0.6 * S, 2.4 * S, claw);
    }
    for (const sd of [-1, 1]) {
      this.ball(this.sph, this.at(q4, head, f, 5 * S, up, 2.4 * S, r, sd * 3.4 * S), 1 * S, C(u.alive ? '#1a1210' : '#3a3028'));
      this.axes(this.box, this.at(q4, head, f, 4 * S, up, 3.6 * S, r, sd * 3.4 * S), r, up, f, 3 * S, 1.2 * S, 2 * S, dark);   // brows
    }
    // long arms with enormous claws
    for (const sd of [-1, 1]) {
      const el = B[sd < 0 ? J.LELB : J.RELB], hn = B[sd < 0 ? J.LHAND : J.RHAND];
      const sh = this.at(q3, ch, r, sd * 9 * S, up, -1 * S);
      this.seg(this.cyl, sh, el, 4.2 * S, hide); this.ball(this.sph, el, 4 * S, hide);
      this.seg(this.cyl, el, hn, 3.6 * S, hide); this.ball(this.sph, hn, 4.4 * S, dark);
      const d = q4.set(hn.x - el.x, hn.y - el.y, hn.z - el.z).normalize();
      for (const o of [-2, 0, 2]) this.spike(this.at(q5, hn, r, o * S, d, 2 * S), d, 0.9 * S, 6 * S, claw);
      // short thick legs
      const kn = B[sd < 0 ? J.LKNEE : J.RKNEE], ft = B[sd < 0 ? J.LFOOT : J.RFOOT];
      const hip = this.at(q3, pe, r, sd * 6 * S, up, -1 * S);
      this.seg(this.cyl, hip, kn, 4.6 * S, hide); this.ball(this.sph, kn, 4.4 * S, hide);
      this.seg(this.cyl, kn, ft, 3.8 * S, hide); this.ball(this.sph, ft, 4 * S, dark);
      for (const o of [-1.6, 1.6]) this.spike(this.at(q5, ft, f, 3 * S, r, o * S), f, 0.8 * S, 3 * S, claw);
    }
    this.axes(this.torus, this.at(q2, ch, up, 3 * S, f, 3 * S), r, up, f, 7.4 * S, 7.4 * S, 7.4 * S, col(team.main));   // Jabba's collar
  };

  // ---------- droids ----------
  BODIES.sw_b1 = function (u, f, up, r, S, team, col) {
    const B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST], hd = B[J.HEAD];
    const tan = col('#d6c49a'), dark = col('#8a7a5a');
    this.seg(this.cyl, pe, ch, 1.2 * S, dark);
    this.axes(this.box, this.at(q1, pe, up, 1 * S), r, up, f, 7 * S, 3 * S, 4 * S, tan);
    this.axes(this.box, this.at(q1, ch, up, -2.6 * S, f, 0.6 * S), r, up, f, 8.4 * S, 7.6 * S, 3.6 * S, tan);
    this.axes(this.box, this.at(q1, ch, up, -2.6 * S, f, -3.4 * S), r, up, f, 6 * S, 7 * S, 4 * S, dark);   // the backpack
    this.axes(this.box, this.at(q1, ch, up, -2 * S, f, 2.6 * S), r, up, f, 6 * S, 3 * S, 0.6 * S, col(team.main));   // unit markings
    this.seg(this.cyl, this.at(q1, ch, up, 0.5 * S), hd, 0.8 * S, dark);   // the long neck
    const head = this.at(q2, hd, f, 2.6 * S, up, 0.6 * S);
    this.axes(this.sph, head, r, up, f, 2.6 * S, 3 * S, 6.8 * S, tan);
    this.axes(this.box, this.at(q3, head, f, 4.6 * S, up, -0.4 * S), r, up, f, 2.4 * S, 1.6 * S, 3 * S, tan);
    for (const sd of [-1, 1]) this.ball(this.sph, this.at(q3, hd, r, sd * 2.4 * S, up, 1.2 * S, f, -0.6 * S), 1 * S, C('#2b2620'));
    thinLimbs(this, u, f, up, r, S, tan, 1.05 * S, dark);
    droidRifle(this, u, 24, '#3a3a40');
  };
  BODIES.sw_grievous = function (u, f, up, r, S, team, col) {
    const B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST], hd = B[J.HEAD];
    const bone = col('#e8e0cc'), metal = col('#7a7a74'), dark = col('#3a3a38');
    this.seg(this.cyl, pe, ch, 1.4 * S, metal);
    const mid = q1.set((pe.x + ch.x) / 2, (pe.y + ch.y) / 2, (pe.z + ch.z) / 2);
    this.axes(this.sph, this.at(q2, mid, f, 1.6 * S), r, up, f, 3.4 * S, 4.4 * S, 3 * S, col('#56663e'));   // the organ sack
    for (let k = 0; k < 3; k++) this.axes(this.torus, this.at(q2, ch, up, -k * 2.4 * S - 0.4 * S), r, up, f, (5.8 - k * 0.7) * S, (5.8 - k * 0.7) * S, (4.6 - k * 0.5) * S, bone);   // the ribcage
    this.axes(this.box, this.at(q2, ch, f, 3.4 * S, up, 0.4 * S), r, up, f, 8 * S, 3 * S, 2 * S, bone);
    this.axes(this.box, this.at(q2, pe, up, 0.6 * S), r, up, f, 7 * S, 3 * S, 4.4 * S, bone);
    // the cape, in team colour
    this.axes(this.box, this.at(q2, mid, f, -5 * S, up, -2 * S), r, up, f, 13 * S, 30 * S, 1 * S, col(team.main));
    // the skull mask, with yellow reptile eyes
    this.seg(this.cyl, ch, hd, 0.9 * S, metal);
    const head = this.at(q2, hd, f, 1 * S, up, 0.6 * S);
    this.axes(this.sph, head, r, up, f, 4.8 * S, 6 * S, 7.2 * S, bone);
    this.axes(this.box, this.at(q3, head, up, 5 * S, f, -1 * S), r, up, f, 1 * S, 2 * S, 9 * S, bone);   // the crest
    for (const sd of [-1, 1]) {
      this.ball(this.sph, this.at(q3, head, f, 5 * S, up, 1 * S, r, sd * 2.2 * S), 1.6 * S, C('#1a1612'));
      if (u.alive) this.ball(this.gsph, this.at(q3, head, f, 5.9 * S, up, 1 * S, r, sd * 2.2 * S), 0.8 * S, C('#ffd23a'));
    }
    this.axes(this.box, this.at(q3, head, f, 5.6 * S, up, -3.4 * S), r, up, f, 4 * S, 2.2 * S, 1.6 * S, dark);
    thinLimbs(this, u, f, up, r, S, metal, 1.1 * S, dark);
    if (u.sw_trophies) for (let k = 0; k < Math.min(4, u.sw_trophies); k++) this.seg(this.cyl, this.at(q3, pe, r, (k - 1.5) * 2.4 * S, f, 2.6 * S, up, -1 * S), this.at(q4, pe, r, (k - 1.5) * 2.4 * S, f, 2.8 * S, up, -6 * S), 0.8 * S, C('#a8b0ba'));   // the collection
    const cols = ['blue', 'green', 'green', 'blue'];
    if (u.alive && u.sw_spinT > 0) {
      // the whirlwind: two fans of blades turning opposite ways
      for (let k = 0; k < 4; k++) {
        const a = (k < 2 ? 1 : -1) * wtime() * 22 + k * PI, c = this.at(q3, ch, up, k < 2 ? -2 * S : -9 * S);
        const dir = q4.set(Math.cos(a), 0, Math.sin(a)), hub = q5.copy(c).addScaledVector(dir, 9 * S);
        this.seg(this.cyl, c, hub, 1 * S, metal);
        hilt(this, hub, dir, S);
        blade(this, q6.copy(hub).addScaledVector(dir, 4 * S), dir, 28 * S, S, cols[k]);
      }
      return;
    }
    // two sabers in the main hands, and a second pair of arms below them
    for (const sd of [-1, 1]) {
      const hn = B[sd < 0 ? J.LHAND : J.RHAND], el = B[sd < 0 ? J.LELB : J.RELB];
      heldSaber(this, u, hn, el, cols[sd < 0 ? 0 : 1], 28);
      const sh2 = this.at(q3, ch, r, sd * 4 * S, up, -5 * S), h2 = this.at(q4, hn, up, -7 * S, r, sd * 3 * S, f, -3 * S);
      const el2 = q5.set((sh2.x + h2.x) / 2 + r.x * sd * 4 * S, (sh2.y + h2.y) / 2 - 2 * S, (sh2.z + h2.z) / 2 + r.z * sd * 4 * S);
      this.seg(this.cyl, sh2, el2, 1 * S, metal); this.ball(this.sph, el2, 1.4 * S, metal); this.seg(this.cyl, el2, h2, 1 * S, metal);
      heldSaber(this, u, q6.copy(h2), q5, cols[sd < 0 ? 2 : 3], 26);
    }
  };
  // A Droideka: a bronze wheel rolling in, or unfolded on three legs behind its shield.
  BODIES.sw_droideka = function (u, f, up, r, S, team, col) {
    const B = u.body.pts, pe = B[J.PELVIS], g = groundH(pe.x, pe.z);
    const bronze = col('#8a6a44'), dark = col('#3a3028'), Y = _Y;
    const fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q7.set(-u.fz, 0, u.fx).normalize();
    if (u.sw_rolling && u.alive) {
      const c = q1.set(pe.x, g + 10 * S, pe.z), a = -u.phase * 0.9;
      this.ball(this.sph, c, 9.2 * S, bronze);
      this.axes(this.torus, c, fl, rt, Y, 9.8 * S, 9.8 * S, 9.8 * S, dark);
      this.axes(this.torus, this.at(q2, c, rt, 3 * S), fl, rt, Y, 9.2 * S, 9.2 * S, 9.2 * S, col(team.main));
      for (let k = 0; k < 3; k++) {
        const an = a + k * PI / 3, d = q3.set(fl.x * Math.cos(an), Math.sin(an), fl.z * Math.cos(an));
        this.seg(this.cyl, this.at(q4, c, d, -9.4 * S, rt, -4 * S), this.at(q5, c, d, 9.4 * S, rt, -4 * S), 0.9 * S, dark);
      }
      return;
    }
    const ch = B[J.CHEST];
    const head = this.at(q1, ch, up, 1 * S, f, 2 * S);
    this.axes(this.sph, head, r, up, f, 5.2 * S, 4.4 * S, 6.6 * S, bronze);
    this.axes(this.torus, this.at(q2, head, f, -1 * S), r, f, up, 5.6 * S, 5.6 * S, 5.6 * S, col(team.main));
    for (const sd of [-1, 1]) this.ball(this.gsph, this.at(q2, head, f, 6 * S, up, 0.6 * S, r, sd * 1.8 * S), 0.8 * S, C(u.alive ? '#ff3b30' : '#3a2020'));
    const backTop = this.at(q2, head, f, -6 * S, up, 2.5 * S), hipB = this.at(q3, pe, f, -6 * S, up, 1 * S);
    this.seg(this.cyl, head, backTop, 3 * S, bronze);
    this.seg(this.cyl, backTop, hipB, 2.6 * S, bronze);
    this.ball(this.sph, backTop, 3 * S, bronze);
    const rear = q4.set(hipB.x - fl.x * 8 * S, Math.min(hipB.y, g + 1.5 * S), hipB.z - fl.z * 8 * S);
    this.seg(this.cyl, hipB, rear, 1.6 * S, dark); this.ball(this.sph, rear, 2 * S, dark);
    for (const sd of [-1, 1]) {
      const ft = B[sd < 0 ? J.LFOOT : J.RFOOT], hip = this.at(q2, head, r, sd * 4 * S, up, -3 * S);
      const knee = q3.set((hip.x + ft.x) / 2 + rt.x * sd * 4 * S, (hip.y + ft.y) / 2 + 2 * S, (hip.z + ft.z) / 2 + rt.z * sd * 4 * S);
      this.seg(this.cyl, hip, knee, 1.4 * S, dark); this.seg(this.cyl, knee, ft, 1.3 * S, dark); this.ball(this.sph, ft, 1.8 * S, dark);
      // the arms, each ending in twin blasters
      const hn = B[sd < 0 ? J.LHAND : J.RHAND], sh = this.at(q2, head, r, sd * 5 * S, up, -1 * S);
      this.seg(this.cyl, sh, hn, 1.4 * S, bronze);
      this.weaponFrame(hn, sh);
      for (const o of [-0.9, 0.9]) this.seg(this.cyl, this.at(q5, hn, this.wx, o * S), this.at(q6, hn, this.wx, o * S, this.wd, 8 * S), 0.6 * S, C('#2b2b30'));
      if (u.alive && u.act === 'attack' && u.actT > 0.45 && u.actT < 0.65) this.ball(this.gsph, this.at(q5, hn, this.wd, 9 * S), 1.6 * S, C('#ffb0a0'));
    }
    if (u.alive && u.sw_shieldHP > 0) this.ball(this.flash, this.at(q5, pe, up, 5 * S), 21 * S, C(u.sw_shieldHit > 0 ? '#bfe6ff' : '#3a78c8'));
  };
  BODIES.sw_gonk = function (u, f, up, r, S, team, col) {
    const B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST];
    const body = col('#6e6a62'), dark = col('#3e3c38');
    const c = q1.set(pe.x * 0.65 + ch.x * 0.35, pe.y * 0.65 + ch.y * 0.35, pe.z * 0.65 + ch.z * 0.35);
    this.axes(this.box, c, r, up, f, 14 * S, 20 * S, 12 * S, body);
    this.axes(this.box, this.at(q2, c, up, 10.6 * S), r, up, f, 12 * S, 1.4 * S, 10 * S, dark);
    this.axes(this.box, this.at(q2, c, f, 6.2 * S, up, 2 * S), r, up, f, 10 * S, 8 * S, 0.6 * S, col('#8a8678'));
    for (let k = 0; k < 3; k++) this.axes(this.box, this.at(q2, c, f, 6.4 * S, up, (-5 - k * 1.6) * S), r, up, f, 8 * S, 0.6 * S, 0.4 * S, dark);
    this.ball(this.gsph, this.at(q2, c, f, 6.6 * S, up, 7.4 * S, r, 3.4 * S), 0.9 * S, C(u.alive && Math.sin(wtime() * 3 + u.id) > 0 ? '#5dff6a' : '#2a5a2a'));
    this.axes(this.box, this.at(q2, c, up, -3 * S), r, up, f, 14.4 * S, 2 * S, 12.4 * S, col(team.main));
    for (const sd of [-1, 1]) {
      const ft = B[sd < 0 ? J.LFOOT : J.RFOOT], hip = this.at(q2, c, r, sd * 4.4 * S, up, -9 * S);
      this.seg(this.cyl, hip, ft, 1.8 * S, dark);
      this.axes(this.box, this.at(q3, ft, f, 1.4 * S), r, up, f, 4 * S, 1.6 * S, 6 * S, dark);
    }
  };
  // The AT-ST: a cockpit on two long legs whose knees bend backwards.
  BODIES.sw_atst = function (u, f, up, r, S, team, col) {
    const B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST], hd = B[J.HEAD];
    const grey = col('#9aa0a6'), dark = col('#5a6068'), gun = C('#3a3d44'), Y = _Y;
    const fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q7.set(-u.fz, 0, u.fx).normalize();
    const c = q1.set((ch.x + hd.x) / 2, (ch.y + hd.y) / 2, (ch.z + hd.z) / 2);
    this.axes(this.box, c, r, up, f, 13 * S, 8.5 * S, 15 * S, grey);
    this.axes(this.box, this.at(q2, c, f, 8 * S, up, -1 * S), r, up, f, 11 * S, 6 * S, 4 * S, grey);
    this.axes(this.box, this.at(q2, c, f, 10.1 * S, up, 0.4 * S), r, up, f, 9 * S, 1 * S, 0.6 * S, C('#1a1c20'));   // the viewport
    this.seg(this.cyl, this.at(q2, c, up, 4 * S, f, -2 * S), this.at(q3, c, up, 5.2 * S, f, -2 * S), 3 * S, dark);   // the roof hatch
    for (const sd of [-1, 1]) {
      this.seg(this.cyl, this.at(q2, c, f, 8 * S, up, -4 * S, r, sd * 2 * S), this.at(q3, c, f, 16 * S, up, -4.4 * S, r, sd * 2 * S), 0.6 * S, gun);   // chin guns
      this.axes(this.box, this.at(q2, c, r, sd * 7.6 * S, f, 2 * S), r, up, f, 2.4 * S, 2.4 * S, 6 * S, dark);   // side guns
      this.seg(this.cyl, this.at(q2, c, r, sd * 7.6 * S, f, 4 * S), this.at(q3, c, r, sd * 7.6 * S, f, 11 * S), sd < 0 ? 0.5 * S : 0.9 * S, gun);
      this.axes(this.box, this.at(q2, c, r, sd * 6.6 * S, up, 1 * S), r, up, f, 0.4 * S, 1.6 * S, 13 * S, col(team.main));   // team stripes
    }
    const hipBlock = this.at(q2, pe, up, 2 * S);
    this.axes(this.box, hipBlock, r, up, f, 10 * S, 4 * S, 6 * S, dark);
    this.seg(this.cyl, hipBlock, c, 2.2 * S, dark);
    for (const sd of [-1, 1]) {
      const ft = B[sd < 0 ? J.LFOOT : J.RFOOT], hip = this.at(q3, pe, r, sd * 6.5 * S, up, 1 * S);
      const L = Math.sqrt((hip.x - ft.x) ** 2 + (hip.y - ft.y) ** 2 + (hip.z - ft.z) ** 2), half = 16 * S, bend = Math.sqrt(Math.max(0, half * half - L * L / 4));
      const knee = q4.set((hip.x + ft.x) / 2 - fl.x * bend, (hip.y + ft.y) / 2, (hip.z + ft.z) / 2 - fl.z * bend);
      this.seg(this.cyl, hip, knee, 1.9 * S, grey); this.ball(this.sph, knee, 2.4 * S, dark);
      this.seg(this.cyl, knee, ft, 1.6 * S, grey);
      this.seg(this.cyl, this.at(q5, hip, fl, 1.6 * S), this.at(q6, knee, fl, 1.6 * S), 0.6 * S, dark);   // pistons
      this.axes(this.box, this.at(q5, ft, fl, 2 * S, Y, 0.8 * S), rt, Y, fl, 6 * S, 1.6 * S, 9 * S, dark);
      for (const o of [-2, 2]) this.spike(this.at(q5, ft, fl, 6 * S, rt, o * S, Y, 0.6 * S), fl, 0.8 * S, 3 * S, dark);
    }
  };

  // ---------- the Empire and the Alliance ----------
  HATS.sw_trooper = function (u, H, f, up, r, S, team, col) {
    const white = col('#f2f2f0'), blk = C(INK), grey = C('#5a5a62');
    this.axes(this.dome, this.at(q1, H, up, 0.8 * S), r, up, f, 9 * S, 8.6 * S, 9.2 * S, white);
    this.axes(this.box, this.at(q1, H, f, 7.6 * S, up, 2.8 * S), r, up, f, 10 * S, 1.4 * S, 2 * S, white);   // the brow
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, H, f, 8 * S, up, 0.4 * S, r, sd * 2.8 * S), r, up, f, 3.4 * S, 2.2 * S, 1 * S, blk);   // the lenses
    this.axes(this.box, this.at(q1, H, f, 7.8 * S, up, -3.4 * S), r, up, f, 5 * S, 1.4 * S, 1.6 * S, grey);   // the frown
    for (const sd of [-1, 1]) this.seg(this.cyl, this.at(q1, H, f, 7.2 * S, up, -3.4 * S, r, sd * 3.2 * S), this.at(q2, H, f, 6.4 * S, up, -5.4 * S, r, sd * 3.8 * S), 0.9 * S, grey);
    const ch = u.body.pts[J.CHEST];
    this.axes(this.dome, this.at(q1, ch, r, 6.4 * S, up, -1.2 * S), r, up, f, 4.3 * S, 2.6 * S, 4.5 * S, col(team.main));   // the pauldron
    this.axes(this.box, this.at(q1, ch, f, 6.8 * S, up, -3 * S), r, up, f, 8 * S, 0.6 * S, 1 * S, C('#3a3a40'));
  };
  HATS.sw_rebel = function (u, H, f, up, r, S, team, col) {
    this.axes(this.dome, this.at(q1, H, up, 1.2 * S), r, up, f, 9 * S, 7.6 * S, 9 * S, col('#56623f'));
    this.axes(this.box, this.at(q1, H, f, 7.6 * S, up, 2.4 * S), r, up, f, 9 * S, 0.8 * S, 3 * S, col('#44502f'));
    // the camouflage poncho
    const ch = u.body.pts[J.CHEST];
    for (const fb of [1, -1]) this.axes(this.box, this.at(q1, ch, f, fb * 6.6 * S, up, -5 * S), r, up, f, 15 * S, 14 * S, 1.4 * S, col('#4f5a3e'));
    for (let k = 0; k < 3; k++) this.axes(this.box, this.at(q1, ch, f, 7.4 * S, up, (-2 - k * 4) * S, r, ((k * 5) % 9 - 4) * S), r, up, f, 4 * S, 2.4 * S, 0.4 * S, col(k % 2 ? '#3a4430' : '#6a7050'));
  };
  HATS.sw_ackbar = function (u, H, f, up, r, S, team, col) {
    const skin = col(SKIN_OF.sw_ackbar);
    this.axes(this.sph, this.at(q1, H, up, 3 * S, f, -1 * S), r, up, f, 8.4 * S, 11 * S, 9 * S, skin);   // the tall Mon Calamari head
    for (const sd of [-1, 1]) {
      const e = this.at(q1, H, r, sd * 7.4 * S, up, 2 * S, f, 3 * S);
      this.ball(this.sph, e, 3 * S, col('#d8a040'));
      this.ball(this.sph, this.at(q2, e, r, sd * 1.6 * S, f, 2 * S), 1.2 * S, C('#2a1a10'));
    }
    for (let k = -1; k <= 1; k++) this.seg(this.cyl, this.at(q1, H, f, 6 * S, up, -4 * S, r, k * 2 * S), this.at(q2, H, f, 6.6 * S, up, -7.4 * S, r, k * 2.4 * S), 0.7 * S, col('#c07a50'));
    this.axes(this.box, this.at(q1, u.body.pts[J.CHEST], f, 7 * S, r, -3 * S, up, 1 * S), r, up, f, 4 * S, 1.6 * S, 0.6 * S, col(team.main));   // rank bars
  };
  HATS.sw_grogu = function (u, H, f, up, r, S, team, col) {
    const skin = col(SKIN_OF.sw_grogu);
    for (const sd of [-1, 1]) {
      const ax = q3.copy(r).multiplyScalar(sd).addScaledVector(up, 0.25).normalize(), ay = q4.crossVectors(f, ax).normalize().multiplyScalar(sd);
      this.axes(this.sph, this.at(q1, H, r, sd * 11 * S, up, 1.6 * S, f, -1 * S), ax, ay, f, 8 * S, 3.2 * S, 1.4 * S, skin);
      this.axes(this.sph, this.at(q1, H, r, sd * 11 * S, up, 1.6 * S, f, -0.4 * S), ax, ay, f, 6 * S, 2 * S, 1 * S, C('#d89a8a'));
      this.ball(this.sph, this.at(q1, H, f, 6.6 * S, up, 0.8 * S, r, sd * 3.2 * S), 2.4 * S, C('#151214'));
      if (u.alive && !(u.daze > 0 && !(u.casting > 0))) this.ball(this.gsph, this.at(q1, H, f, 8.6 * S, up, 1.8 * S, r, sd * 2.6 * S), 0.6 * S, C('#ffffff'));
    }
    collar(this, u, f, up, r, S, '#cdb48a', col, 7);
    // the hover pram, level whatever he's doing
    const pe = u.body.pts[J.PELVIS], c = q1.set(pe.x, pe.y + 3 * S, pe.z), dn = q2.set(0, -1, 0);
    const fl = q3.set(u.fx, 0, u.fz).normalize(), rt = q4.set(-u.fz, 0, u.fx).normalize();
    this.axes(this.dome, c, rt, dn, fl, 17 * S, 15 * S, 17 * S, col('#c8ccd0'));
    this.axes(this.torus, c, rt, _Y, fl, 17 * S, 17 * S, 17 * S, col(team.main));
    if (u.alive) this.ball(this.gsph, q5.set(c.x, c.y - 15 * S, c.z), (1.5 + Math.random() * 0.5) * S, C('#9fd8ff'));
    if (u.alive && u.casting > 0) this.ball(this.puff, u.body.pts[J.RHAND], 3 * S, C('#9fd8ff'));
  };

  // ---------- overlays: the Force ----------
  OVERLAYS.push(function (u, f, up, r, S) {
    const by = u.sw_held;
    if (!u.alive || !by || !by.alive || !(by.sw_choke === u || (by.sw_lift && by.sw_lift.includes(u)))) return;
    const c = u.body.pts[J.CHEST];
    if (by.sw_choke === u) this.axes(this.gtorus, this.at(q1, u.body.pts[J.HEAD], up, -6 * S), r, up, f, 3.4 * S, 3.4 * S, 3.4 * S, C('#7a1a1a'));
    else this.axes(this.gtorus, c, _X, _Y, _Z, 12 * S, 12 * S, 12 * S, C('#9fd8ff'));
  });
  // Yoda's lift: a glow on his hand while it lasts.
  const baseHat = HATS.sw_yoda;
  HATS.sw_yoda = function (u, H, f, up, r, S, team, col) { baseHat.call(this, u, H, f, up, r, S, team, col); forceHand(this, u, S); };

  // ---------- projectiles ----------
  PROJ_PAINT.sw_bolt = function (p, nx, ny, nz) {
    const hex = p.color || '#ff3b30';
    this.seg(this.gcyl, q1.set(p.x - nx * 16, p.y - ny * 16, p.z - nz * 16), p, 1, C(hex));
    this.ball(this.gsph, p, 1.15, C('#ffffff'));
  };
  PROJ_PAINT.sw_bowcaster = function (p, nx, ny, nz) {
    this.seg(this.gcyl, q1.set(p.x - nx * 20, p.y - ny * 20, p.z - nz * 20), p, 1.8, C(p.color || '#ffa040'));
    this.ball(this.gsph, p, 2, C('#fff2d8'));
  };
  PROJ_PAINT.sw_ion = function (p, nx, ny, nz) {
    const n = q3.set(nx, ny, nz), X = q4.crossVectors(n, _Y);
    if (X.lengthSq() < 1e-4) X.set(1, 0, 0);
    X.normalize();
    const Z = q5.crossVectors(X, n).normalize();
    this.axes(this.gtorus, p, X, n, Z, 3.4, 3.4, 3.4, C('#7fd6ff'));
    this.axes(this.gtorus, q1.set(p.x - nx * 8, p.y - ny * 8, p.z - nz * 8), X, n, Z, 2.6, 2.6, 2.6, C('#bfe9ff'));
    this.ball(this.gsph, p, 1.4, C('#e6f8ff'));
  };
  PROJ_PAINT.sw_rock = function (p) { this.ball(this.sph, p, 3, C('#8a8276')); };
  PROJ_PAINT.sw_log = function (p, nx, ny, nz) {
    // A log lying across its path, rolling.
    const n = q3.set(nx, 0, nz).normalize(), side = q4.set(-n.z, 0, n.x);
    const a = q1.copy(p).addScaledVector(side, -38), b = q2.copy(p).addScaledVector(side, 38);
    this.seg(this.cyl, a, b, 13, C('#6e4a2c'));
    this.axes(this.cyl, a, n, side, _Y, 13.2, 1, 13.2, C('#c8a070'));
    this.axes(this.cyl, b, n, side, _Y, 13.2, 1, 13.2, C('#c8a070'));
    const t = wtime() * 6;
    for (let k = -2; k <= 2; k++) this.axes(this.box, q5.copy(p).addScaledVector(side, k * 14).addScaledVector(n, Math.cos(t + k) * 13).addScaledVector(_Y, Math.sin(t + k) * 13), side, _Y, n, 6, 1.6, 1.6, C('#4a3020'));
  };
  PROJ_PAINT.sw_saber = function (p) {
    const o = p.owner, key = o ? saberOf(o) : 'red', a = wtime() * 26, dir = q3.set(Math.cos(a), 0.12, Math.sin(a)).normalize();
    hilt(this, p, dir, 1);
    blade(this, q4.copy(p).addScaledVector(dir, 4), dir, 28, 1, key);
    if (o && o.t.saberDouble) blade(this, q4.copy(p).addScaledVector(dir, -4), dir.negate(), 28, 1, key);
  };
  PROJ_PAINT.sw_rocket = function (p, nx, ny, nz) {
    const n = q3.set(nx, ny, nz);
    this.seg(this.cyl, q1.set(p.x - nx * 8, p.y - ny * 8, p.z - nz * 8), p, 1.4, C('#c9d1dc'));
    this.spike(p, n, 1.4, 3, C('#c0302a'));
    this.ball(this.gsph, q1.set(p.x - nx * 10, p.y - ny * 10, p.z - nz * 10), 1.8 + Math.random(), C('#ffb347'));
  };
  PROJ_PAINT.sw_grenade = function (p) {
    this.ball(this.sph, p, 2.6, C('#3a4038'));
    this.ball(this.gsph, q1.set(p.x, p.y + 2.2, p.z), 0.8, C(Math.sin(wtime() * 20) > 0 ? '#ff3b30' : '#5a1a1a'));
  };

  // ---------- effects ----------
  // Force push: a ripple in the air, rolling out in front.
  FX_PAINT.sw_push = function (fx) {
    const k = 1 - fx.life / fx.max, F = q2.set(fx.fx, 0, fx.fz), side = q3.set(-fx.fz, 0, fx.fx);
    for (const m of [0.5, 0.85]) {
      const d = fx.r * (0.2 + k * m), s = fx.r * (0.25 + k * 0.4) * m;
      this.axes(this.gtorus, q1.set(fx.x + F.x * d, fx.y, fx.z + F.z * d), side, F, _Y, s, s * 0.6, s, C(m < 0.6 ? '#dff0ff' : '#9fd8ff'));
    }
  };
  // Grogu's hold: a shimmer round whatever is hanging in the air.
  FX_PAINT.sw_hold = function (fx) {
    const T = fx.T;
    if (!T || !T.alive) return;
    const c = T.body.pts[J.CHEST], s = 14 * T.S * (1 + Math.sin(wtime() * 8) * 0.06);
    this.axes(this.gtorus, c, _X, _Y, _Z, s, s, s, C('#9bd06a'));
    const u = fx.u;
    if (u && u.alive) this.ball(this.puff, u.body.pts[J.RHAND], 3, C('#9bd06a'));
  };
  // The X-wing's strafing run: in low over the target, guns blazing, and away.
  FX_PAINT.sw_xwing = function (fx) {
    const k = 1 - fx.life / fx.max, dx = fx.dx, dz = fx.dz, K = 2.6;
    const along = -700 + k * 1500, alt = 230 - Math.sin(Math.min(1, k * 1.2) * PI) * 110;
    const c = q1.set(fx.x + dx * along, groundH(fx.x, fx.z) + alt, fx.z + dz * along);
    const F = q2.set(dx, 0, dz), R_ = q3.set(-dz, 0, dx);
    this.axes(this.box, c, R_, _Y, F, 4 * K, 4 * K, 34 * K, C('#e8e6e0'));
    this.spike(this.at(q4, c, F, 17 * K), F, 2 * K, 8 * K, C('#e8e6e0'));
    this.axes(this.box, this.at(q4, c, F, 4 * K, _Y, 2.4 * K), R_, _Y, F, 3 * K, 2 * K, 8 * K, C('#2b3a5a'));   // the cockpit
    this.ball(this.sph, this.at(q4, c, F, -6 * K, _Y, 3 * K), 1.6 * K, C('#d8d6d0'));   // the astromech
    for (const sy of [-1, 1]) for (const sx of [-1, 1]) {
      const wd = q5.set(R_.x * sx, sy * 0.45, R_.z * sx).normalize(), nrm = q8.crossVectors(F, wd).normalize();
      const tip = this.at(q6, c, wd, 22 * K, F, -6 * K);
      this.axes(this.box, this.at(q7, c, wd, 11 * K, F, -6 * K), wd, nrm, F, 22 * K, 0.8 * K, 9 * K, C('#d8d6d0'));
      this.axes(this.box, this.at(q7, c, wd, 13 * K, F, -5.6 * K), wd, nrm, F, 6 * K, 0.9 * K, 9.2 * K, C('#c0302a'));
      this.seg(this.cyl, this.at(q7, tip, F, -8 * K), this.at(q4, tip, F, 16 * K), 0.6 * K, C('#9aa3ad'));
      this.ball(this.gsph, this.at(q7, c, wd, 5 * K, F, -18 * K), 1.6 * K, C('#ffb0a0'));
      if (k > 0.38 && k < 0.62 && Math.random() < 0.6) this.seg(this.gcyl, this.at(q7, tip, F, 16 * K), this.at(q4, tip, F, 70 * K, _Y, -alt * 0.6), 1.4, C('#ff3b30'));
    }
  };
})();
