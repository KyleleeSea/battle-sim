'use strict';
// How the Marvel heroes and villains look: costumes, masks, helmets, shields and hammers, Iron Man's armour, Jeff,
// Cosmo, Doop, M.O.D.O.K. and Arnim Zola, Ghost Rider's bike; and their webs, beams, portals, bands and dust.
// Visual only.

(() => {
  const V = () => new THREE.Vector3();
  const q1 = V(), q2 = V(), q3 = V(), q4 = V(), q5 = V(), q6 = V(), q7 = V(), q8 = V();
  const p1 = V(), p2 = V(), p3 = V(), p4 = V();   // reserved for the helpers below
  const fwd = V(), side = V();                    // a ground-level frame for four-legged and finned bodies
  const wtime = () => (typeof W !== 'undefined' && W ? W.time : performance.now() / 1000);
  const flick = () => Math.random();
  const RED = '#c8202c', BLUE = '#2a4fb8', GOLD = '#e8b83a', STEEL = '#8a9098', INK = '#1a1a1e', WHITE = '#f4f4f4';

  // ---------- outfits ----------
  Object.assign(LOOK, {
    mv_spidey: { torso: RED, limbs: BLUE, hands: RED, legs: BLUE, boot: RED, head: RED, belt: 'main', noEyes: true },
    mv_thor: { torso: '#262a36', limbs: 'skin', legs: '#2b3040', boot: '#c9a04a', belt: 'main' },
    mv_hulk: { torso: 'skin', limbs: 'skin', hands: 'skin', legs: '#6a3aa0', boot: '#6cb84a', belt: 'main' },
    mv_cap: { torso: BLUE, limbs: BLUE, hands: RED, legs: BLUE, boot: RED, belt: 'main', noEyes: true },
    mv_strange: { torso: '#24306a', limbs: '#24306a', hands: '#b8904a', legs: '#2a2a3a', boot: '#3a2a22', belt: 'main' },
    mv_squirrelgirl: { torso: '#7a5434', limbs: '#7a5434', legs: '#2b2b30', boot: '#3a2a22', belt: 'main' },
    mv_howard: { torso: '#3a5aa8', limbs: '#3a5aa8', hands: '#f4f0e6', legs: '#f4f0e6', boot: '#f0a030', head: '#f4f0e6', belt: 'main', noEyes: true },
    mv_throg: { torso: '#262a36', limbs: 'skin', hands: 'skin', legs: 'skin', boot: '#c9a04a', belt: 'main', noEyes: true },
    mv_groot: { torso: 'skin', limbs: 'skin', hands: 'skin', legs: 'skin', boot: '#6a4a2c' },
    mv_ghostrider: { torso: '#1f1b22', limbs: '#1f1b22', hands: '#1f1b22', legs: '#2b2b30', boot: '#1f1b22', head: '#efe6d0', belt: 'main', noEyes: true },
    mv_dazzler: { torso: '#f2f2f8', limbs: '#f2f2f8', legs: '#f2f2f8', boot: '#d8d8e4', belt: 'main' },
    mv_thanos: { torso: '#3a4aa0', limbs: '#3a4aa0', hands: GOLD, legs: '#3a4aa0', boot: GOLD, belt: 'main' },
    mv_doom: { torso: '#2f6a3a', limbs: STEEL, hands: STEEL, legs: STEEL, boot: STEEL, head: STEEL, belt: 'main', noEyes: true },
    mv_doombot: { torso: '#2f6a3a', limbs: '#7a8088', hands: '#7a8088', legs: '#7a8088', boot: '#7a8088', head: '#7a8088', belt: 'main', noEyes: true },
    mv_kingpin: { torso: '#f4f2ec', limbs: '#f4f2ec', legs: '#f4f2ec', boot: '#1f1b22', belt: 'main' },
    mv_aim: { torso: '#e8c020', limbs: '#e8c020', hands: '#2b2b30', legs: '#e8c020', boot: '#2b2b30', head: '#e8c020', belt: 'main', noEyes: true },
    mv_thug: { torso: '#1f1b22', limbs: '#1f1b22', legs: '#1f1b22', boot: '#151418', belt: 'main' },
    mv_babygroot: { torso: 'skin', limbs: 'skin', hands: 'skin', legs: 'skin', boot: '#8a6440', belt: 'main' },
  });
  Object.assign(SKIN_OF, { mv_hulk: '#6cb84a', mv_throg: '#5abf4a', mv_groot: '#7a5a3a', mv_babygroot: '#9a7448', mv_thanos: '#8a5aa8', mv_kingpin: '#f0c8a0' });

  // ---------- shared pieces ----------
  // out = a cos(t) + b sin(t): a direction turned from a toward b.
  const rot = (out, a, b, t) => { const c = Math.cos(t), s = Math.sin(t); return out.set(a.x * c + b.x * s, a.y * c + b.y * s, a.z * c + b.z * s); };
  const mid = (out, a, b, k = 0.5) => out.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k);
  // A flat box from a to b, `w` wide along `side`, `th` thick: capes, sashes, bands.
  function panel(P, a, b, side, w, th, color) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    const Y = p1.set(dx / L, dy / L, dz / L), Z = p2.crossVectors(side, Y);
    if (Z.lengthSq() < 1e-6) Z.set(0, 0, 1);
    Z.normalize();
    const X = p3.crossVectors(Y, Z).normalize();
    P.axes(P.box, p4.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), X, Y, Z, w, L, th, color);
  }
  function hair(P, H, f, up, r, S, hex, col, lift = 1.2, ry = 7.2, back = 0, rx = 8.6) {
    P.axes(P.dome, P.at(q1, H, up, lift * S, f, -back * S), r, up, f, rx * S, ry * S, rx * S, col(hex));
  }
  // A cape from the shoulders, hanging behind and trailing a little when the wearer moves.
  function cape(P, u, f, up, r, S, hex, col, w = 15, len = 30) {
    const ch = u.body.pts[J.CHEST], pe = u.body.pts[J.PELVIS];
    const v = u.alive ? Math.min(1, Math.sqrt((pe.x - pe.px) ** 2 + (pe.z - pe.pz) ** 2) * 1.5) : 0.2;
    const top = P.at(q5, ch, f, -5.5 * S, up, 1.5 * S);
    const bot = P.at(q6, pe, f, -(8 + v * 9) * S, up, -(len - 22 + v * 4) * S);
    panel(P, top, bot, r, w * S, 1 * S, col(hex));
  }
  function armband(P, u, f, up, r, S, col, hex, side = -1) {
    const ch = u.body.pts[J.CHEST], el = u.body.pts[side < 0 ? J.LELB : J.RELB];
    const sh = P.at(q2, ch, r, side * 6.4 * S, up, -2.2 * S);
    P.seg(P.cyl, mid(q3, sh, el, 0.35), mid(q4, sh, el, 0.65), 3.5 * S, col(hex));
  }
  // A five-pointed star flat on a surface: centre c, in the plane of a and b, facing n.
  function star(P, c, a, b, n, R, hex) {
    for (let k = 0; k < 5; k++) {
      const t = k / 5 * TAU, d = q7.set(a.x * Math.sin(t) + b.x * Math.cos(t), a.y * Math.sin(t) + b.y * Math.cos(t), a.z * Math.sin(t) + b.z * Math.cos(t));
      P.spike(q8.copy(c).addScaledVector(n, 0.05), d, R * 0.38, R, C(hex));
    }
    P.ball(P.sph, c, R * 0.42, C(hex));
  }
  // Both eyes: whites and pupils (cartoon characters: Howard, Throg, Jeff, Cosmo, Doop, Baby Groot).
  function eyes(P, c, f, up, r, S, spread, size, alive, look = 0.4) {
    for (const sd of [-1, 1]) {
      const e = P.at(q7, c, r, sd * spread * S);
      P.ball(P.sph, e, size * S, C('#ffffff'));
      if (alive) P.ball(P.sph, P.at(q8, e, f, size * 0.7 * S, up, 0.1 * S, r, sd * -0.1 * S), size * 0.55 * S, C(INK));
      else for (const k of [-1, 1]) P.seg(P.cyl, P.at(q8, e, f, size * S, up, k * size * 0.6 * S, r, -size * 0.6 * S), P.at(p4, e, f, size * S, up, -k * size * 0.6 * S, r, size * 0.6 * S), 0.25 * S, C(INK));
    }
  }
  const team = u => TEAM[u.home];
  const jointCol = (u, hex) => (u.hitFlash > 0 ? C('#ffffff') : C(hex));

  // ---------- the heroes ----------
  HATS.mv_spidey = function (u, H, f, up, r, S, tm, col) {
    // The lenses: big white teardrops with black rims, angled up toward the temples.
    for (const sd of [-1, 1]) {
      const c = this.at(q1, H, f, 6.5 * S, up, 1.3 * S, r, sd * 3.1 * S);
      const a = sd * 0.6, X = rot(q2, r, up, a), Y = rot(q3, up, r, -a);
      this.axes(this.sph, c, X, Y, f, 3.1 * S, 2.1 * S, 1.6 * S, C(INK));
      this.axes(this.sph, this.at(q4, c, f, 0.55 * S), X, Y, f, 2.5 * S, 1.55 * S, 1.3 * S, C('#ffffff'));
    }
    // Web lines on the mask: meridians from the crown down the front, and one ring.
    const web = col('#4a0c12');
    for (const t of [-1.1, -0.5, 0, 0.5, 1.1]) {
      let prev = null;
      for (let k = 0; k <= 4; k++) {
        const el = 1.45 - k * 0.42, ce = Math.cos(el), se = Math.sin(el), ct = Math.cos(t), st = Math.sin(t);
        const p = this.at(k % 2 ? q4 : q5, H, up, se * 8.15 * S, f, ce * ct * 8.15 * S, r, ce * st * 8.15 * S);
        if (prev) this.seg(this.cyl, prev, p, 0.22 * S, web);
        prev = p;
      }
    }
    // The spider on the chest.
    const ch = u.body.pts[J.CHEST], sp = this.at(q1, ch, f, 7 * S, up, -0.5 * S);
    this.axes(this.sph, sp, r, up, f, 1.3 * S, 2.2 * S, 0.8 * S, C(INK));
    for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) {
      const a = this.at(q2, sp, up, (0.9 - k * 0.6) * S, f, 0.3 * S), b = this.at(q3, a, r, sd * 2.6 * S, up, (k < 2 ? 1.4 : -1.4) * S);
      this.seg(this.cyl, a, b, 0.22 * S, C(INK));
    }
    armband(this, u, f, up, r, S, col, tm.main, 1);
  };
  WEAPONS.mv_mjolnir = function (u, side, col, h, d, X, Z, along) {
    if (side !== 'r' || u.mvHammerOut) return;
    const S = u.S;
    this.seg(this.cyl, along(q1, -4), along(q2, 9), 1 * S, col('#6e4b30'));
    this.ball(this.sph, along(q1, -4.5), 1.1 * S, col('#6e4b30'));
    this.axes(this.box, along(q1, 12), Z, d, X, 9 * S, 6 * S, 6 * S, col('#9aa3ad'));
    this.axes(this.box, along(q1, 12), Z, d, X, 9.3 * S, 1.2 * S, 6.3 * S, col('#6e7480'));
    if (u.act === 'attack' || u.casting > 0) this.ball(this.gsph, this.at(q1, along(q2, 12), X, (flick() - 0.5) * 8 * S, Z, (flick() - 0.5) * 8 * S), 0.8 * S, C('#bff6ff'));
  };
  HATS.mv_thor = function (u, H, f, up, r, S, tm, col) {
    const blond = '#f2c84a';
    hair(this, H, f, up, r, S, blond, col, 0.6, 7.6, 1);
    this.axes(this.box, this.at(q1, H, f, -5 * S, up, -5 * S), r, up, f, 13 * S, 12 * S, 4 * S, col(blond));   // long hair down the back
    // The winged helmet.
    this.axes(this.dome, this.at(q1, H, up, 2.4 * S), r, up, f, 8.9 * S, 6.2 * S, 8.9 * S, col('#c9d1dc'));
    for (const sd of [-1, 1]) {
      const base = this.at(q1, H, up, 4 * S, r, sd * 8 * S, f, -1 * S);
      this.axes(this.sph, this.at(q2, base, up, 3 * S, r, sd * 1.4 * S, f, -2 * S), rot(q3, r, up, sd * -0.9), rot(q4, up, r, sd * 0.9), f, 1 * S, 4.6 * S, 2.6 * S, col('#f4f4f4'));
    }
    cape(this, u, f, up, r, S, '#c8202c', col, 15, 34);
    const ch = u.body.pts[J.CHEST];
    for (const [a, b] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) this.axes(this.cyl, this.at(q1, ch, f, 7 * S, r, a * 3.2 * S, up, (b > 0 ? 1 : -3.4) * S), r, f, up, 1.7 * S, 0.8 * S, 1.7 * S, col('#c9d1dc'));
    armband(this, u, f, up, r, S, col, tm.main, -1);
  };
  HATS.mv_hulk = function (u, H, f, up, r, S, tm, col) {
    hair(this, H, f, up, r, S, '#1a1a1e', col, 1.6, 6.6, 0.6);
    for (const [a, b] of [[-0.5, 0.3], [0.2, 0.5], [0.6, -0.2], [-0.1, -0.6]]) this.spike(this.at(q1, H, up, 6 * S, r, a * 5 * S, f, b * 5 * S), q2.copy(up).addScaledVector(r, a).addScaledVector(f, b * 0.5), 1.8 * S, 4 * S, col('#1a1a1e'));
    this.axes(this.box, this.at(q1, H, f, 7.2 * S, up, 2.2 * S), r, up, f, 8 * S, 1.6 * S, 2 * S, col('#3a7a2a'));   // the brow
    this.axes(this.box, this.at(q1, H, f, 7.4 * S, up, -3.6 * S), r, up, f, 4.5 * S, 0.8 * S, 0.8 * S, C('#2a3a22'));  // a scowl
    // Torn purple shorts: ragged hems at the knees.
    for (const sd of [-1, 1]) {
      const kn = u.body.pts[sd < 0 ? J.LKNEE : J.RKNEE];
      for (let k = 0; k < 3; k++) this.spike(this.at(q1, kn, up, 2 * S, r, (k - 1) * 1.4 * S), q2.copy(up).negate(), 1.4 * S, 3 * S, col('#6a3aa0'));
    }
  };
  // Captain America: winged cowl with the A, a star on the chest, stripes, and the shield on his left arm.
  HATS.mv_cap = function (u, H, f, up, r, S, tm, col) {
    this.axes(this.dome, this.at(q1, H, up, 0.6 * S, f, -0.4 * S), r, up, f, 8.5 * S, 8.4 * S, 8.5 * S, col(BLUE));
    this.axes(this.box, this.at(q1, H, f, 7.1 * S, up, 1.6 * S), r, up, f, 9.4 * S, 3.6 * S, 2 * S, col(BLUE));     // the mask over the eyes
    for (const sd of [-1, 1]) {
      this.axes(this.box, this.at(q1, H, f, 8.2 * S, up, 4.6 * S, r, sd * 1.1 * S), rot(q2, r, up, sd * 1.25), rot(q3, up, r, -sd * 1.25), f, 0.6 * S, 3.6 * S, 0.4 * S, C(WHITE));
      const w = this.at(q1, H, r, sd * 8 * S, up, 2.4 * S, f, -0.5 * S);
      this.axes(this.sph, w, rot(q2, f, up, 0.5), rot(q3, up, f, -0.5), r, 3.6 * S, 1.2 * S, 0.6 * S, C(WHITE));
    }
    this.axes(this.box, this.at(q1, H, f, 8.25 * S, up, 4.2 * S), r, up, f, 1.4 * S, 0.5 * S, 0.4 * S, C(WHITE));
    for (const sd of [-1, 1]) { this.ball(this.sph, this.at(q1, H, f, 8 * S, up, 1.5 * S, r, sd * 2.6 * S), 1.1 * S, C('#ffffff')); this.ball(this.sph, this.at(q1, H, f, 8.7 * S, up, 1.5 * S, r, sd * 2.6 * S), 0.6 * S, C(INK)); }
    const ch = u.body.pts[J.CHEST], pe = u.body.pts[J.PELVIS];
    star(this, this.at(q1, ch, f, 7.1 * S, up, -0.5 * S), r, up, f, 2.6 * S, WHITE);
    for (let k = 0; k < 4; k++) this.axes(this.box, this.at(q1, mid(q2, ch, pe, 0.45 + k * 0.13), f, 6.8 * S), r, up, f, 8 * S, 1.6 * S, 0.8 * S, col(k % 2 ? WHITE : RED));
    if (!u.mvShieldOut) {
      const h = u.body.pts[J.LHAND], el = u.body.pts[J.LELB];
      const c = mid(q1, el, h, 0.6).addScaledVector(f, 3 * S).addScaledVector(r, -1.5 * S);
      [[11.5, RED], [9, WHITE], [6.6, RED], [4.4, BLUE]].forEach(([R0, hex], i) => this.axes(this.cyl, q2.copy(c).addScaledVector(f, i * 0.25 * S), r, f, up, R0 * S, 1 * S, R0 * S, col(hex)));
      star(this, q3.copy(c).addScaledVector(f, 1.4 * S), r, up, f, 3.8 * S, WHITE);
    }
  };
  // Doctor Strange: swept hair with grey temples, goatee, the Cloak of Levitation and the Eye of Agamotto.
  HATS.mv_strange = function (u, H, f, up, r, S, tm, col) {
    hair(this, H, f, up, r, S, '#1f1a1a', col, 1.4, 7.4, 0.4);
    for (const sd of [-1, 1]) this.axes(this.sph, this.at(q1, H, r, sd * 7.6 * S, up, 1.4 * S, f, 1 * S), r, up, f, 1.4 * S, 3 * S, 3 * S, col('#c9c9cc'));
    this.axes(this.box, this.at(q1, H, f, 7.4 * S, up, -5 * S), r, up, f, 2.6 * S, 3 * S, 1.4 * S, col('#1f1a1a'));   // goatee
    this.axes(this.box, this.at(q1, H, f, 7.6 * S, up, -2.6 * S), r, up, f, 4 * S, 0.8 * S, 1 * S, col('#1f1a1a'));
    // The high red collar, the cloak, the amulet.
    const ch = u.body.pts[J.CHEST];
    for (const sd of [-1, 1]) panel(this, this.at(q1, ch, r, sd * 6 * S, f, -2 * S, up, 2 * S), this.at(q2, H, r, sd * 8.5 * S, f, -3 * S, up, 4 * S), f, 6 * S, 0.8 * S, col('#b8202c'));
    cape(this, u, f, up, r, S, '#b8202c', col, 17, 36);
    const am = this.at(q1, ch, f, 7.4 * S, up, 1 * S);
    this.axes(this.cyl, am, r, f, up, 2.2 * S, 0.8 * S, 2.2 * S, col(GOLD));
    this.ball(this.gsph, this.at(q2, am, f, 0.6 * S), 1 * S, C(u.alive ? '#7fe08a' : '#3a5a3a'));
    // Spell circles at the hands while he casts.
    if (u.alive && (u.act === 'attack' || (u.casting > 0 && (u.castPose === 'mv_ring' || u.castPose === 'both')))) {
      const a = wtime() * 4;
      for (const j of [J.RHAND, J.LHAND]) {
        const h = u.body.pts[j];
        const c = this.at(q3, h, f, 3 * S);
        this.axes(this.gtorus, c, rot(q4, r, up, a), f, rot(q5, up, r, -a), 6 * S, 6 * S, 6 * S, C('#ffb347'));
        this.axes(this.gtorus, c, rot(q4, r, up, -a), f, rot(q5, up, r, a), 4 * S, 4 * S, 4 * S, C('#ffd98a'));
      }
    }
  };
  // Squirrel Girl: squirrel-ear headband, buck teeth, a huge tail, and Tippy-Toe (with her pink bow) on her shoulder.
  HATS.mv_squirrelgirl = function (u, H, f, up, r, S, tm, col) {
    hair(this, H, f, up, r, S, '#5a3a22', col, 1, 7.6, 1);
    this.axes(this.box, this.at(q1, H, f, -4 * S, up, -4 * S), r, up, f, 12 * S, 10 * S, 3 * S, col('#5a3a22'));
    for (const sd of [-1, 1]) {
      const e = this.at(q1, H, up, 6 * S, r, sd * 4.6 * S);
      this.spike(e, q2.copy(up).addScaledVector(r, sd * 0.35), 2.2 * S, 5 * S, col('#a0663a'));
      this.spike(this.at(q3, e, f, 0.6 * S), q2, 1.2 * S, 3.6 * S, C('#e8a8a0'));
    }
    this.axes(this.box, this.at(q1, H, f, 7.8 * S, up, -3.6 * S), r, up, f, 2.2 * S, 1.6 * S, 0.6 * S, C(WHITE));   // buck teeth
    this.tail(u, u.body.pts[J.PELVIS], f, up, r, S, col);
    // Tippy-Toe.
    const ch = u.body.pts[J.CHEST], sh = this.at(q1, ch, r, 6 * S, up, 1.5 * S);
    this.ball(this.sph, this.at(q2, sh, up, 2.4 * S), 2.4 * S, col('#a0663a'));
    const th = this.at(q3, sh, up, 5.4 * S, f, 1.6 * S);
    this.ball(this.sph, th, 1.8 * S, col('#a0663a'));
    this.ball(this.sph, this.at(q4, th, up, 1.8 * S, r, -0.6 * S), 0.9 * S, C('#ff7ab8'));
    this.ball(this.sph, this.at(q4, th, up, 1.8 * S, r, 0.6 * S), 0.9 * S, C('#ff7ab8'));
    for (let k = 1; k <= 3; k++) this.ball(this.sph, this.at(q4, sh, f, -2.5 * S, up, (2 + k * 1.8) * S, r, 1 * S), (1.3 + k * 0.3) * S, col('#c08552'));
  };
  // Howard the Duck: bill, cigar, a little hat and a red tie.
  HATS.mv_howard = function (u, H, f, up, r, S, tm, col) {
    const bill = col('#f0a030');
    this.axes(this.sph, this.at(q1, H, f, 8 * S, up, -1.8 * S), r, up, f, 4.4 * S, 1.3 * S, 4.6 * S, bill);
    this.axes(this.sph, this.at(q1, H, f, 7.6 * S, up, -3 * S), r, up, f, 3.8 * S, 1 * S, 4 * S, bill);
    eyes(this, this.at(q2, H, f, 6.4 * S, up, 2.4 * S), f, up, r, S, 2.4, 2, u.alive);
    this.seg(this.cyl, this.at(q1, H, up, 6.6 * S), this.at(q2, H, up, 7.4 * S), 9 * S, col('#3a3346'));   // hat brim
    this.seg(this.cyl, this.at(q1, H, up, 7 * S), this.at(q2, H, up, 12 * S), 5.6 * S, col('#3a3346'));
    this.seg(this.cyl, this.at(q1, H, up, 7.6 * S), this.at(q2, H, up, 8.8 * S), 5.7 * S, col(tm.main));
    const cg = this.at(q1, H, f, 9 * S, up, -2.6 * S, r, 3 * S);
    this.seg(this.cyl, cg, this.at(q2, cg, f, 4 * S, r, 1.5 * S), 0.6 * S, col('#7a4a26'));
    this.ball(this.gsph, this.at(q2, cg, f, 4.2 * S, r, 1.6 * S), 0.6 * S, C(Math.sin(wtime() * 3 + u.id) > 0 ? '#ff6a2a' : '#ffb347'));
    const ch = u.body.pts[J.CHEST];
    this.axes(this.box, this.at(q1, ch, f, 6.8 * S, up, -2 * S), r, up, f, 1.8 * S, 8 * S, 0.6 * S, col('#c8202c'));
    this.axes(this.box, this.at(q1, ch, f, 6.6 * S, up, 1.5 * S), r, up, f, 6 * S, 2 * S, 0.5 * S, C(WHITE));
  };
  WEAPONS.mv_blaster = function (u, side, col, h, d, X, Z, along) {
    if (side !== 'r') return;
    const S = u.S;
    this.axes(this.box, along(q1, 3), X, d, Z, 2 * S, 7 * S, 3 * S, col('#5a5f68'));
    this.seg(this.cyl, along(q1, 5), along(q2, 11), 0.9 * S, col('#3a3f48'));
    this.ball(this.gsph, along(q1, 11), (u.act === 'attack' ? 1.3 : 0.8) * S, C('#ff5a5a'));
  };
  // Throg: a frog's head under a little winged helmet, a red cape, and Frogjolnir.
  HATS.mv_throg = function (u, H, f, up, r, S, tm, col) {
    const green = col('#5abf4a');
    this.axes(this.sph, this.at(q1, H, f, 1.5 * S, up, -1 * S), r, up, f, 9.6 * S, 6.4 * S, 9 * S, green);
    this.axes(this.sph, this.at(q1, H, f, 4 * S, up, -3.4 * S), r, up, f, 8.4 * S, 3.2 * S, 7 * S, col('#d8e8a0'));
    for (const sd of [-1, 1]) {
      const e = this.at(q2, H, up, 5 * S, f, 4.5 * S, r, sd * 4.4 * S);
      this.ball(this.sph, e, 3 * S, green);
      this.ball(this.sph, this.at(q3, e, f, 1.6 * S, up, 0.6 * S), 2.2 * S, C('#f8f4c8'));
      if (u.alive) this.ball(this.sph, this.at(q3, e, f, 3.2 * S, up, 0.7 * S), 1.2 * S, C(INK));
    }
    this.axes(this.box, this.at(q1, H, f, 8.6 * S, up, -2 * S), r, up, f, 9 * S, 0.5 * S, 0.5 * S, C('#2a5a2a'));   // the mouth
    this.axes(this.dome, this.at(q1, H, up, 3.6 * S, f, -1.5 * S), r, up, f, 5.6 * S, 4 * S, 5.6 * S, col('#c9d1dc'));
    for (const sd of [-1, 1]) this.axes(this.sph, this.at(q2, H, up, 6.4 * S, r, sd * 5.6 * S, f, -2.6 * S), rot(q3, r, up, sd * -0.9), rot(q4, up, r, sd * 0.9), f, 0.8 * S, 3.4 * S, 2 * S, C(WHITE));
    cape(this, u, f, up, r, S, '#c8202c', col, 14, 30);
    armband(this, u, f, up, r, S, col, tm.main, -1);
  };
  WEAPONS.mv_frogjolnir = function (u, side, col, h, d, X, Z, along) {
    if (side !== 'r' || u.mvHammerOut) return;
    const S = u.S;
    this.seg(this.cyl, along(q1, -3), along(q2, 7), 1.2 * S, col('#6e4b30'));
    this.axes(this.box, along(q1, 9), Z, d, X, 8 * S, 5 * S, 5 * S, col('#9aa3ad'));
  };
  // Groot: bark ridges, twigs and leaves; a team-coloured flower has grown on his head.
  HATS.mv_groot = function (u, H, f, up, r, S, tm, col) {
    const bark = col('#5a3e24'), leaf = col('#6cb84a');
    this.axes(this.box, this.at(q1, H, f, 7.2 * S, up, 2.4 * S), r, up, f, 9 * S, 1.8 * S, 2 * S, bark);   // heavy brow
    for (const [a, b, c] of [[0, 1, 0.2], [0.4, 0.8, -0.3], [-0.5, 0.8, -0.2], [0.2, 0.7, 0.6], [-0.3, 0.9, 0.5]]) {
      const base = this.at(q1, H, up, b * 7.5 * S, r, a * 6 * S, f, c * 5 * S);
      this.spike(base, q2.copy(up).addScaledVector(r, a * 1.4).addScaledVector(f, c), 1 * S, 6 * S, bark);
    }
    for (const [a, c] of [[0.6, 0.1], [-0.7, -0.2], [0.1, -0.7]]) this.axes(this.sph, this.at(q1, H, up, 7.5 * S, r, a * 5 * S, f, c * 5 * S), r, up, f, 2 * S, 0.6 * S, 1.2 * S, leaf);
    const fl = this.at(q1, H, up, 5 * S, r, 6.4 * S, f, 2 * S);
    for (let k = 0; k < 5; k++) { const t = k / 5 * TAU; this.ball(this.sph, this.at(q2, fl, up, Math.cos(t) * 1.6 * S, f, Math.sin(t) * 1.6 * S, r, 0.5 * S), 1.3 * S, col(tm.main)); }
    this.ball(this.sph, this.at(q2, fl, r, 0.9 * S), 1 * S, C('#ffe14a'));
    // Bark grain down the torso and shoulders, and a leafy shoulder.
    const ch = u.body.pts[J.CHEST], pe = u.body.pts[J.PELVIS];
    for (const sd of [-1, 0, 1]) this.seg(this.cyl, this.at(q1, ch, f, 6.5 * S, r, sd * 3 * S, up, 1 * S), this.at(q2, pe, f, 6 * S, r, sd * 2.5 * S), 0.7 * S, bark);
    this.axes(this.sph, this.at(q1, ch, r, 7 * S, up, 2 * S), r, up, f, 2.4 * S, 1 * S, 1.6 * S, leaf);
    armband(this, u, f, up, r, S, col, tm.main, -1);
  };
  HATS.mv_babygroot = function (u, H, f, up, r, S, tm, col) {
    for (const [a, c] of [[0, 0], [0.5, 0.3], [-0.5, 0.2]]) this.axes(this.sph, this.at(q1, H, up, 8.5 * S, r, a * 4 * S, f, c * 4 * S), r, up, f, 2.4 * S, 0.8 * S, 1.4 * S, col('#7fd05a'));
    this.seg(this.cyl, this.at(q1, H, up, 6 * S), this.at(q2, H, up, 9 * S), 0.6 * S, col('#5a3e24'));
  };
  // Ghost Rider: a flaming skull, spiked leather and a chain.
  HATS.mv_ghostrider = function (u, H, f, up, r, S, tm, col) {
    const ink = C(INK);
    for (const sd of [-1, 1]) this.axes(this.sph, this.at(q1, H, f, 6.6 * S, up, 1.4 * S, r, sd * 2.9 * S), r, up, f, 2.2 * S, 2.4 * S, 1.6 * S, ink);
    this.spike(this.at(q1, H, f, 7.6 * S, up, -1.4 * S), q2.copy(up), 0.9 * S, 1.6 * S, ink);
    this.axes(this.box, this.at(q1, H, f, 6.8 * S, up, -4.4 * S), r, up, f, 6 * S, 2.2 * S, 1.6 * S, col('#efe6d0'));
    for (let k = -2; k <= 2; k++) this.axes(this.box, this.at(q1, H, f, 7.7 * S, up, -4.4 * S, r, k * 1.2 * S), r, up, f, 0.15 * S, 2 * S, 0.2 * S, ink);
    if (u.alive) {
      for (const sd of [-1, 1]) this.ball(this.gsph, this.at(q1, H, f, 7.2 * S, up, 1.4 * S, r, sd * 2.9 * S), 0.8 * S, C('#ff8a3d'));
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * TAU + wtime() * 2, rr = (3 + flick() * 4) * S;
        this.ball(this.gsph, this.at(q1, H, up, (6 + flick() * 7) * S, r, Math.cos(a) * rr, f, Math.sin(a) * rr - 2 * S), (1.6 + flick() * 1.6) * S, C(flick() < 0.5 ? '#ffb347' : '#ff6a2a'));
      }
      this.ball(this.gsph, this.at(q1, H, up, 12 * S, f, -3 * S), (1.2 + flick()) * S, C('#ffe08a'));
    }
    const ch = u.body.pts[J.CHEST], pe = u.body.pts[J.PELVIS];
    for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) this.spike(this.at(q1, ch, r, sd * 6.6 * S, up, 1.5 * S, f, (k - 1) * 2 * S), q2.copy(up).addScaledVector(r, sd * 0.6), 0.8 * S, 3 * S, C('#c9d1dc'));
    for (let k = 0; k < 6; k++) this.ball(this.sph, mid(q1, this.at(q3, ch, f, 7 * S, r, 5 * S, up, 2 * S), this.at(q4, pe, f, 6.6 * S, r, -5 * S), k / 5), 0.9 * S, col('#9aa3ad'));
  };
  WEAPONS.mv_chain = function (u, side, col, h, d, X, Z, along) {
    if (side !== 'r') return;
    const S = u.S, att = u.act === 'attack', n = 9;
    let prev = h;
    for (let k = 1; k <= n; k++) {
      const t = k / n, sway = att ? Math.sin(t * 3 + u.actT * 10) * 8 * t : Math.sin(wtime() * 3 + t * 2) * 3 * t;
      const p = k % 2 ? q1 : q2;
      this.at(p, h, d, t * (att ? 50 : 26) * S, _Y, -(att ? 0 : t * t * 14) * S, X, sway * S);
      this.ball(this.sph, p, 0.9 * S, col('#9aa3ad'));
      if (att || u.casting > 0) this.ball(this.gsph, p, 0.7 * S, C(flick() < 0.5 ? '#ffb347' : '#ff6a2a'));
      prev = p;
    }
  };
  // Ghost Rider's Hell Cycle: black and chrome, with burning wheels.
  const prevHog = Painter.prototype.hog;
  Painter.prototype.hog = function (u, pe, f, up, r, S, col) {
    if (!u.t.mvBike) return prevHog.call(this, u, pe, f, up, r, S, col);
    S *= 1.3;
    const g = groundH(pe.x, pe.z), fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q7.set(-u.fz, 0, u.fx).normalize(), Y = _Y;
    const c = q1.set(pe.x, g + 8.5 * S, pe.z), dark = col('#1f1b22'), chrome = col('#c9d1dc');
    this.axes(this.box, c, rt, Y, fl, 6 * S, 7 * S, 20 * S, dark);
    this.axes(this.box, this.at(q2, c, Y, 5 * S, fl, 4 * S), rt, Y, fl, 7 * S, 4 * S, 9 * S, col('#2b2b30'));   // tank
    this.axes(this.box, this.at(q2, c, Y, 5.2 * S, fl, 4 * S), rt, Y, fl, 7.2 * S, 1 * S, 9.2 * S, col(TEAM[u.home].main));
    this.axes(this.box, this.at(q2, c, Y, -2 * S, fl, 1 * S), rt, Y, fl, 5 * S, 5 * S, 8 * S, chrome);   // engine
    for (const sd of [-1, 1]) this.seg(this.cyl, this.at(q2, c, rt, sd * 3 * S, Y, -3 * S, fl, -6 * S), this.at(q3, c, rt, sd * 3.4 * S, Y, -2 * S, fl, -16 * S), 1 * S, chrome);   // exhausts
    this.seg(this.cyl, this.at(q2, c, fl, 10 * S, Y, 2 * S), this.at(q3, c, fl, 16 * S, Y, -6 * S), 1 * S, chrome);   // fork
    this.seg(this.cyl, this.at(q2, c, fl, 10 * S, Y, 10 * S, rt, -7 * S), this.at(q3, c, fl, 10 * S, Y, 10 * S, rt, 7 * S), 0.7 * S, chrome);   // bars
    for (const fo of [16, -13]) {
      const w = this.at(q2, c, fl, fo * S, Y, -4 * S);
      this.axes(this.cyl, w, fl, rt, q3.set(0, -1, 0), 6 * S, 3 * S, 6 * S, dark);
      this.axes(this.gtorus, w, fl, rt, q3.set(0, -1, 0), 6.4 * S, 6.4 * S, 6.4 * S, C(u.alive ? '#ff8a3d' : '#5a3a2a'));
      if (u.alive) for (let i = 0; i < 3; i++) { const a = flick() * TAU; this.ball(this.gsph, this.at(q4, w, fl, Math.cos(a) * 6 * S, Y, Math.sin(a) * 6 * S + 2 * S), (1.4 + flick()) * S, C(flick() < 0.5 ? '#ffb347' : '#ff6a2a')); }
    }
  };
  // Dazzler: big disco hair, a star round one eye, roller skates.
  HATS.mv_dazzler = function (u, H, f, up, r, S, tm, col) {
    const blonde = '#f8dc7a';
    hair(this, H, f, up, r, S, blonde, col, 1, 8.4, 1, 9.6);
    for (const sd of [-1, 1]) this.ball(this.sph, this.at(q1, H, r, sd * 7.6 * S, up, -1 * S, f, -1.5 * S), 4.4 * S, col(blonde));
    this.axes(this.box, this.at(q1, H, f, -4 * S, up, -3 * S), r, up, f, 15 * S, 12 * S, 5 * S, col(blonde));
    star(this, this.at(q1, H, f, 7.7 * S, up, 0.6 * S, r, 2.8 * S), r, up, f, 2.6 * S, '#c9d1dc');
    for (const sd of [-1, 1]) {
      const ft = u.body.pts[sd < 0 ? J.LFOOT : J.RFOOT];
      this.axes(this.box, this.at(q1, ft, _Y, -2.6 * S, f, 1 * S), r, _Y, f, 3.4 * S, 1 * S, 7 * S, col('#c9d1dc'));
      for (const fo of [-2.4, 2.4]) this.ball(this.sph, this.at(q1, ft, _Y, -3.8 * S, f, (1 + fo) * S), 1.3 * S, col('#ff7ab8'));
    }
    if (u.alive && flick() < 0.15) this.ball(this.gsph, this.at(q1, H, up, (8 + flick() * 8) * S, r, (flick() - 0.5) * 16 * S, f, (flick() - 0.5) * 10 * S), 0.7 * S, C(['#ffffff', '#ff9ff0', '#9ff0ff'][Math.floor(flick() * 3)]));
  };

  // ---------- the villains ----------
  // Thanos: the gold helmet, the ridged chin, the chest plate, and the Infinity Gauntlet on his left hand.
  const STONES = ['#ffe14a', '#ff3a3a', '#5f8fff', '#c86bff', '#7fe08a', '#ff9a3a'];
  HATS.mv_thanos = function (u, H, f, up, r, S, tm, col) {
    const gold = col(GOLD);
    this.axes(this.dome, this.at(q1, H, up, 1.6 * S, f, -1 * S), r, up, f, 8.7 * S, 7.6 * S, 8.7 * S, gold);
    this.axes(this.box, this.at(q1, H, up, 7.6 * S, f, -1 * S), r, up, f, 1.6 * S, 3 * S, 13 * S, gold);
    for (const sd of [-1, 1]) {
      this.axes(this.box, this.at(q1, H, r, sd * 8.4 * S, up, -1 * S), r, up, f, 1.4 * S, 8 * S, 6 * S, gold);
      this.spike(this.at(q1, H, r, sd * 8.6 * S, up, 4 * S, f, -2 * S), q2.copy(up).addScaledVector(r, sd * 0.5).addScaledVector(f, -0.4), 1.2 * S, 5 * S, gold);
    }
    for (let k = 0; k < 4; k++) this.axes(this.box, this.at(q1, H, f, 7.5 * S, up, (-3 - k * 1.1) * S), r, up, f, 0.4 * S, 0.5 * S, 0.8 * S, C('#5a3a70'));   // chin ridges
    for (let k = 0; k < 4; k++) this.axes(this.box, this.at(q1, H, f, (7.3 - k * 0.2) * S, up, -6 * S, r, (k - 1.5) * 1.3 * S), r, up, f, 0.5 * S, 1.6 * S, 0.4 * S, C('#5a3a70'));
    const ch = u.body.pts[J.CHEST];
    this.axes(this.box, this.at(q1, ch, f, 6.6 * S, up, 0.5 * S), r, up, f, 11 * S, 7 * S, 2 * S, gold);
    for (const sd of [-1, 1]) this.axes(this.sph, this.at(q1, ch, r, sd * 7 * S, up, 2 * S), r, up, f, 4.5 * S, 2.6 * S, 4.5 * S, gold);
    // The Gauntlet.
    const h = u.body.pts[J.LHAND], el = u.body.pts[J.LELB];
    this.seg(this.cyl, mid(q1, el, h, 0.5), h, 3.6 * S, gold);
    this.ball(this.sph, h, 4.4 * S, gold);
    const snap = u.casting > 0 && u.castPose === 'mv_snap';
    STONES.forEach((hex, i) => {
      const a = (i - 2.5) * 0.5;
      const p = i === 5 ? this.at(q2, h, f, 2 * S, up, -1 * S) : this.at(q2, h, up, 2.6 * S, r, a * 2.6 * S, f, 2.4 * S);
      this.ball(this.gsph, p, (snap ? 1.6 + flick() * 0.6 : 1.05) * S, C(hex));
    });
  };
  // Doctor Doom: a riveted iron mask under a green hood, a green cloak, a gold belt.
  function doomHead(P, u, H, f, up, r, S, col, bot) {
    const ink = C(INK);
    for (const sd of [-1, 1]) {
      P.axes(P.box, P.at(q1, H, f, 7.6 * S, up, 1.4 * S, r, sd * 2.8 * S), r, up, f, 2.8 * S, 0.8 * S, 0.6 * S, bot && u.alive ? C('#ff3a3a') : ink);
      if (bot && u.alive) P.ball(P.gsph, P.at(q1, H, f, 7.9 * S, up, 1.4 * S, r, sd * 2.8 * S), 0.7 * S, C('#ff3a3a'));
    }
    P.axes(P.box, P.at(q1, H, f, 7.4 * S, up, -3.8 * S), r, up, f, 4 * S, 0.6 * S, 0.6 * S, ink);
    P.axes(P.box, P.at(q1, H, f, 7.8 * S, up, -1 * S), r, up, f, 0.8 * S, 3 * S, 0.8 * S, col('#6a7078'));
    for (const sd of [-1, 1]) for (const k of [-1, 1]) P.ball(P.sph, P.at(q1, H, f, 7.3 * S, up, k * 2 * S - 1 * S, r, sd * 5.2 * S), 0.4 * S, C('#c9d1dc'));
    const green = col(bot ? '#2a5a32' : '#2f6a3a');
    P.axes(P.dome, P.at(q1, H, up, 0.4 * S, f, -1.4 * S), r, up, f, 9.6 * S, 9.4 * S, 9.4 * S, green);
    P.axes(P.box, P.at(q1, H, f, -5 * S, up, -4 * S), r, up, f, 16 * S, 10 * S, 4 * S, green);
    cape(P, u, f, up, r, S, bot ? '#2a5a32' : '#2f6a3a', col, 17, 36);
  }
  HATS.mv_doom = function (u, H, f, up, r, S, tm, col) {
    doomHead(this, u, H, f, up, r, S, col, false);
    const pe = u.body.pts[J.PELVIS];
    this.seg(this.cyl, this.at(q1, pe, up, 3 * S), this.at(q2, pe, up, 4.6 * S), 7.2 * S, col(GOLD));
    this.ball(this.sph, this.at(q1, pe, f, 7 * S, up, 3.8 * S), 1.6 * S, col(GOLD));
  };
  HATS.mv_doombot = function (u, H, f, up, r, S, tm, col) { doomHead(this, u, H, f, up, r, S, col, true); };
  // The Kingpin: bald, a purple ascot on the white suit, a diamond-headed cane.
  HATS.mv_kingpin = function (u, H, f, up, r, S, tm, col) {
    this.axes(this.box, this.at(q1, H, f, 7.4 * S, up, 1.8 * S), r, up, f, 6 * S, 0.8 * S, 1 * S, col('#5a4636'));
    const ch = u.body.pts[J.CHEST], fat = u.t.fat || 1;
    this.axes(this.sph, this.at(q1, ch, f, 6.8 * S * fat, up, 0.6 * S), r, up, f, 2.6 * S, 4 * S, 1.6 * S, col('#6a3a8a'));
    for (const sd of [-1, 1]) panel(this, this.at(q1, ch, f, 6.6 * S * fat, r, sd * 1.8 * S, up, 3 * S), this.at(q2, ch, f, 6.9 * S * fat, r, sd * 4.6 * S, up, -6 * S), f, 2 * S, 0.5 * S, col('#d8d4cc'));
    this.ball(this.sph, this.at(q1, ch, f, 7.1 * S * fat, up, -9 * S), 0.8 * S, C(INK));
  };
  WEAPONS.mv_cane = function (u, side, col, h, d, X, Z, along) {
    if (side !== 'r') return;
    const S = u.S;
    this.seg(this.cyl, along(q1, -16), along(q2, 4), 0.8 * S, col('#1f1b22'));
    this.axes(this.sph, along(q1, 5), X, d, Z, 1.8 * S, 2.4 * S, 1.8 * S, C('#d8f4ff'));
  };
  // A.I.M.: the yellow beekeeper hood with its dark visor.
  HATS.mv_aim = function (u, H, f, up, r, S, tm, col) {
    const yel = col('#e8c020');
    this.axes(this.box, this.at(q1, H, up, 1 * S), r, up, f, 17 * S, 17 * S, 17 * S, yel);
    this.axes(this.box, this.at(q1, H, f, 8.6 * S, up, 0.6 * S), r, up, f, 11 * S, 6 * S, 0.6 * S, C('#1a1f24'));
    this.axes(this.box, this.at(q1, H, up, 10 * S), r, up, f, 10 * S, 2 * S, 10 * S, yel);
  };
  WEAPONS.mv_aimgun = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.seg(this.cyl, along(q1, -8), along(q2, 4), 1.8 * S, col('#3a3f48'));
    this.seg(this.cyl, along(q1, 4), along(q2, 24), 1 * S, col('#c9d1dc'));
    this.ball(this.gsph, along(q1, 24), (u.act === 'attack' ? 1.4 : 0.8) * S, C('#ffe14a'));
  };
  HATS.mv_thug = function (u, H, f, up, r, S, tm, col) {
    hair(this, H, f, up, r, S, '#2b2224', col, 2.4, 5.6, 0.6);
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, H, f, 7.8 * S, up, 1 * S, r, sd * 2.6 * S), r, up, f, 3.6 * S, 1.8 * S, 0.6 * S, C(INK));
    this.axes(this.box, this.at(q1, H, f, 8 * S, up, 1.4 * S), r, up, f, 2 * S, 0.5 * S, 0.5 * S, C(INK));
  };

  // ---------- whole bodies ----------
  // Iron Man: red and gold armour, the arc reactor, glowing palms; legs held straight down over the boot jets.
  BODIES.mv_ironman = function (u, f, up, r, S, tm, col) {
    const B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST], hd = B[J.HEAD], red = col('#b8182a'), gold = col(GOLD);
    tm = team(u);
    this.seg(this.cyl, pe, ch, 7 * S, red);
    this.ball(this.sph, ch, 7.3 * S, red);
    this.ball(this.sph, pe, 6.7 * S, red);
    this.axes(this.box, this.at(q1, mid(q2, pe, ch, 0.45), f, 5.4 * S), r, up, f, 7 * S, 11 * S, 2 * S, gold);
    const beaming = u.casting > 0 && u.castPose === 'roar';
    this.ball(this.gsph, this.at(q1, ch, f, 6.9 * S, up, -0.5 * S), (beaming ? 3 + flick() : 2) * S, C(u.alive ? (beaming ? '#ffffff' : '#bff6ff') : '#3a4a50'));
    this.seg(this.cyl, this.at(q1, pe, up, -1 * S), this.at(q2, pe, up, 2.6 * S), 7.2 * S, col(tm.main));
    const firing = u.alive && W.fx && W.fx.some(x => x.kind === 'mv_ray' && x.u === u);
    for (const sd of [-1, 1]) {
      const el = B[sd < 0 ? J.LELB : J.RELB], hn = B[sd < 0 ? J.LHAND : J.RHAND];
      const sh = this.at(q1, ch, r, sd * 6.5 * S, up, -2 * S);
      this.ball(this.sph, sh, 3.9 * S, red);
      this.seg(this.cyl, sh, el, 3.1 * S, gold);
      this.ball(this.sph, el, 3 * S, red);
      this.seg(this.cyl, el, hn, 3.1 * S, red);
      this.ball(this.sph, hn, 3.3 * S, red);
      const dx = hn.x - el.x, dy = hn.y - el.y, dz = hn.z - el.z, L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      const palm = q3.set(hn.x + dx / L * 2.4 * S, hn.y + dy / L * 2.4 * S, hn.z + dz / L * 2.4 * S);
      if (u.alive) this.ball(this.gsph, palm, (sd > 0 && firing ? 2.6 : 1.3) * S, C('#dff8ff'));
    }
    // Legs: straight down from the hips while he flies; a ragdoll's legs once he falls.
    const flying = u.alive && u.stun <= 0 && u.recover > 0.3;
    for (const sd of [-1, 1]) {
      const hip = this.at(q1, pe, r, sd * 3.6 * S, up, -1.5 * S);
      let kn, ft;
      if (flying) {
        const sw = Math.sin(wtime() * 2.5 + u.id + sd) * 1.2 * S;
        kn = this.at(q2, hip, _Y, -13 * S, f, (1.5 * S + sw));
        ft = this.at(q3, kn, _Y, -13 * S, f, -0.5 * S + sw);
      } else { kn = q2.copy(B[sd < 0 ? J.LKNEE : J.RKNEE]); ft = q3.copy(B[sd < 0 ? J.LFOOT : J.RFOOT]); }
      this.seg(this.cyl, hip, kn, 3.6 * S, red);
      this.ball(this.sph, kn, 3.5 * S, gold);
      this.seg(this.cyl, kn, ft, 3.4 * S, red);
      this.ball(this.sph, ft, 3.9 * S, red);
      if (flying) {
        this.ball(this.gsph, this.at(q4, ft, _Y, -3.6 * S), (2.2 + flick() * 0.8) * S, C('#fff6c8'));
        this.spike(this.at(q4, ft, _Y, -3 * S), q5.set(0, -1, 0), 1.8 * S, (6 + flick() * 4) * S, C(flick() < 0.5 ? '#ffb347' : '#ffe08a'));
      }
    }
    // The helmet and its gold faceplate.
    this.ball(this.sph, hd, 8 * S, red);
    this.axes(this.sph, this.at(q1, hd, f, 3.6 * S, up, -0.6 * S), r, up, f, 6.4 * S, 7.2 * S, 5 * S, gold);
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, hd, f, 8.3 * S, up, 1 * S, r, sd * 2.6 * S), r, up, f, 2.6 * S, 0.8 * S, 0.4 * S, C(u.alive ? '#dff8ff' : '#3a4a50'));
    this.axes(this.box, this.at(q1, hd, f, 8.2 * S, up, -3.6 * S), r, up, f, 3.4 * S, 0.4 * S, 0.4 * S, C('#7a5a1a'));
  };
  // Jeff the Land Shark: a chubby little shark on stubby legs, with big eyes and a team-coloured collar.
  // Underground, all you see is his fin cutting through the dirt.
  BODIES.mv_jeff = function (u, f, up, r, S, tm, col) {
    const B = u.body.pts, pe = B[J.PELVIS], g = groundH(pe.x, pe.z);
    tm = team(u);
    const fl = fwd.set(u.fx, 0, u.fz).normalize(), rt = side.set(-u.fz, 0, u.fx).normalize();
    const blue = col('#5a7ec8'), belly = col('#eef2f8');
    if (u.mvSub && u.alive) {
      const c = q1.set(pe.x, g, pe.z);
      this.axes(this.sph, this.at(q2, c, _Y, 0.4 * S), fl, _Y, rt, 12 * S, 1.2 * S, 7 * S, col('#7a5a3a'));
      for (let k = 1; k <= 3; k++) this.ball(this.sph, this.at(q2, c, fl, -k * 6 * S, rt, Math.sin(wtime() * 5 + k) * 2 * S, _Y, 0.5 * S), (2.4 - k * 0.5) * S, col('#8a6a45'));
      this.axes(this.cone, this.at(q2, c, fl, -1 * S), rt, _Y, fl, 1 * S, 9 * S, 5 * S, blue);
      this.ball(this.sph, this.at(q2, c, _Y, 8.6 * S, fl, -1.4 * S), 0.8 * S, col(tm.main));
      return;
    }
    // Drawn a size up from his ragdoll, low on short stubby legs.
    const js = S * 1.45, hipH = (BONES.thigh + BONES.shin) * S * 0.92;
    const A = q6.copy(f).multiplyScalar(0.9).addScaledVector(up, 0.35).normalize();
    const Up = q5.crossVectors(r, A).normalize();
    const c = q1.set(pe.x, Math.max(g + 4 * js, pe.y - hipH + 9 * js), pe.z);
    this.axes(this.sph, c, r, Up, A, 6.4 * js, 6.4 * js, 10.5 * js, blue);
    this.axes(this.sph, this.at(q2, c, Up, -2.2 * js, A, 1.5 * js), r, Up, A, 5.2 * js, 4.6 * js, 9 * js, belly);
    // Face: big eyes, a toothy smile.
    eyes(this, this.at(q2, c, A, 7.4 * js, Up, 2.8 * js), A, Up, r, js, 3.2, 2.2, u.alive);
    const m = this.at(q2, c, A, 9.6 * js, Up, -1.4 * js);
    this.axes(this.sph, m, r, Up, A, 3.4 * js, 1.3 * js, 1.2 * js, C('#8a2a3a'));
    for (let k = -2; k <= 2; k++) this.spike(this.at(q3, m, Up, 0.9 * js, r, k * 1.1 * js, A, 0.4 * js), q4.copy(Up).negate(), 0.42 * js, 1.1 * js, C(WHITE));
    this.spike(this.at(q2, c, Up, 5 * js, A, -2 * js), q3.copy(Up).addScaledVector(A, -0.5), 1.2 * js, 6.5 * js, blue);   // dorsal fin
    const tail = this.at(q2, c, A, -10.5 * js);
    for (const k of [-1, 1]) this.axes(this.sph, this.at(q3, tail, Up, k * 2.6 * js, A, -1.8 * js), r, rot(q4, Up, A, -k * 0.6), A, 0.9 * js, 3.6 * js, 1.8 * js, blue);
    for (const sd of [-1, 1]) {
      this.axes(this.sph, this.at(q2, c, r, sd * 6 * js, Up, -1 * js, A, 2 * js), r, Up, A, 0.9 * js, 1.8 * js, 3.6 * js, blue);
      const hip = this.at(q3, c, r, sd * 3 * js, Up, -4.5 * js);
      const sw = u.alive ? Math.sin(u.phase + (sd < 0 ? 0 : PI)) * 1.8 * js : 0;
      const ft = q4.set(hip.x + fl.x * sw, Math.max(g + 1.2 * js, hip.y - 4 * js), hip.z + fl.z * sw);
      this.seg(this.cyl, hip, ft, 1.9 * js, blue);
      this.axes(this.sph, this.at(q2, ft, fl, 0.8 * js), rt, _Y, fl, 2.1 * js, 1.3 * js, 2.8 * js, blue);
    }
    this.axes(this.torus, this.at(q2, c, A, 1.5 * js), r, A, Up, 6.4 * js, 6.4 * js, 6.4 * js, col(tm.main));
  };
  // Cosmo: a golden-furred dog in a red cosmonaut suit, with a glass helmet and a team-coloured collar.
  BODIES.mv_cosmo = function (u, f, up, r, S, tm, col) {
    S *= 1.2;
    const pe = u.P, g = groundH(pe.x, pe.z), fl = fwd.set(u.fx, 0, u.fz).normalize(), rt = side.set(-u.fz, 0, u.fx).normalize();
    tm = team(u);
    const fur = col('#d0a060'), suit = col('#c8202c'), white = col('#f4f0e6');
    const lift = u.casting > 0 ? 3 * S : 0;
    const c = q1.set(pe.x, u.alive ? g + 12 * S + lift : Math.max(g + 4 * S, pe.y - 10 * S), pe.z);
    this.axes(this.sph, c, rt, _Y, fl, 6 * S, 6 * S, 11 * S, suit);
    this.axes(this.box, this.at(q2, c, _Y, 5.6 * S), rt, _Y, fl, 4 * S, 0.6 * S, 8 * S, white);
    this.axes(this.box, this.at(q2, c, rt, 6 * S), rt, _Y, fl, 0.4 * S, 2.4 * S, 6 * S, C(WHITE));   // CCCP patch
    [[6, -1], [6, 1], [-6, -1], [-6, 1]].forEach(([fo, sd], i) => {
      const top = this.at(q3, c, fl, fo * S, rt, sd * 3.4 * S, _Y, -2 * S);
      const sw = u.alive ? Math.sin(u.phase * 1.6 + (i % 2 ? PI : 0) + (i > 1 ? PI : 0)) * 3 * S : 0;
      const foot = q4.set(top.x + fl.x * sw, g + 1.2 * S, top.z + fl.z * sw);
      this.seg(this.cyl, top, foot, 1.8 * S, suit);
      this.ball(this.sph, foot, 1.8 * S, fur);
    });
    const tl = this.at(q3, c, fl, -10 * S, _Y, 2 * S), wag = Math.sin(wtime() * 12 + u.id) * 3 * S;
    this.seg(this.cyl, tl, this.at(q4, tl, fl, -5 * S, _Y, 4 * S, rt, wag), 1.2 * S, fur);
    const head = this.at(q3, c, fl, 11 * S, _Y, 6 * S);
    this.ball(this.sph, head, 5 * S, fur);
    this.axes(this.sph, this.at(q4, head, fl, 4.4 * S, _Y, -1.4 * S), rt, _Y, fl, 2.6 * S, 2.2 * S, 3.4 * S, white);
    this.ball(this.sph, this.at(q4, head, fl, 7.6 * S, _Y, -0.8 * S), 1 * S, C(INK));
    eyes(this, this.at(q4, head, fl, 3.6 * S, _Y, 1.6 * S), fl, _Y, rt, S, 2, 1.1, u.alive);
    for (const sd of [-1, 1]) this.axes(this.sph, this.at(q4, head, rt, sd * 4 * S, _Y, 2 * S, fl, -1 * S), rt, _Y, fl, 1 * S, 3.4 * S, 2 * S, col('#a87840'));
    this.axes(this.torus, this.at(q4, head, _Y, -4 * S, fl, -1.5 * S), rt, _Y, fl, 4.4 * S, 4.4 * S, 4.4 * S, col(tm.main));
    this.ball(this.puff, head, 7.6 * S, C('#cfefff'));   // the glass helmet
    this.axes(this.torus, this.at(q4, head, _Y, -4.6 * S), rt, _Y, fl, 6.6 * S, 6.6 * S, 6.6 * S, white);
    if (u.casting > 0 && u.alive) this.ball(this.gsph, this.at(q4, head, _Y, 5 * S), (1.4 + flick() * 0.8) * S, C('#7fd6ff'));
  };
  // Doop: a floating green potato with one eye, little arms and a team-coloured badge.
  BODIES.mv_doop = function (u, f, up, r, S, tm, col) {
    const B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST];
    tm = team(u);
    const green = col('#86c84a'), c = mid(q1, pe, ch, 0.5);
    c.y += Math.sin(wtime() * 2.5 + u.id) * 1.2 * S;
    this.axes(this.sph, c, r, up, f, 9 * S, 12 * S, 8.4 * S, green);
    this.axes(this.sph, this.at(q2, c, up, -7 * S), r, up, f, 6 * S, 4 * S, 5.6 * S, col('#76b83c'));
    const e = this.at(q2, c, f, 7 * S, up, 4 * S);
    this.ball(this.sph, e, 3.4 * S, C('#ffffff'));
    if (u.alive) this.ball(this.sph, this.at(q3, e, f, 2.4 * S, up, 0.3 * S), 1.6 * S, C(INK));
    else this.seg(this.cyl, this.at(q3, e, f, 3 * S, r, -2 * S), this.at(q4, e, f, 3 * S, r, 2 * S), 0.4 * S, C(INK));
    this.axes(this.box, this.at(q2, c, f, 7.6 * S, up, -2 * S), r, up, f, 3.6 * S, 0.6 * S, 0.6 * S, C('#3a5a1a'));
    for (const sd of [-1, 1]) {
      const hn = B[sd < 0 ? J.LHAND : J.RHAND], sh = this.at(q2, c, r, sd * 8 * S, up, 1 * S);
      this.seg(this.cyl, sh, hn, 1.2 * S, green);
      this.ball(this.sph, hn, 1.8 * S, green);
      const ft = this.at(q3, c, r, sd * 3 * S, up, -13 * S, f, Math.sin(wtime() * 3 + sd) * 1 * S);
      this.seg(this.cyl, this.at(q4, c, r, sd * 3 * S, up, -9 * S), ft, 1.1 * S, green);
      this.ball(this.sph, ft, 1.5 * S, green);
    }
    this.axes(this.cyl, this.at(q2, c, f, 8.2 * S, up, -5 * S, r, 4 * S), r, f, up, 1.8 * S, 0.6 * S, 1.8 * S, col(tm.main));
    if (u.casting > 0 && u.alive) this.ball(this.puff, this.at(q2, c, f, 9 * S), 5 * S, C('#9fe86a'));
  };
  // M.O.D.O.K.: an enormous head with a scowl and a headband, in a hover chair with tiny arms and legs.
  BODIES.mv_modok = function (u, f, up, r, S, tm, col) {
    const B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST], hd = B[J.HEAD];
    tm = team(u);
    const skin = col('#e8bc94'), chair = col('#d8b020'), dark = col('#3a3f48');
    const seat = this.at(q1, pe, up, 2 * S, f, -2 * S);
    this.axes(this.box, seat, r, up, f, 22 * S, 9 * S, 18 * S, chair);
    this.axes(this.box, this.at(q2, seat, up, -6 * S), r, up, f, 16 * S, 4 * S, 13 * S, dark);
    this.axes(this.box, this.at(q2, seat, up, 3 * S), r, up, f, 22.4 * S, 1.6 * S, 18.4 * S, col(tm.main));
    this.axes(this.box, this.at(q2, seat, up, 7 * S, f, -8 * S), r, up, f, 18 * S, 10 * S, 3 * S, chair);   // the chair back
    if (u.alive) this.ball(this.gsph, this.at(q2, seat, up, -8.6 * S), (2.6 + flick()) * S, C('#9fe8ff'));
    for (const sd of [-1, 1]) {
      this.axes(this.cyl, this.at(q2, seat, r, sd * 11.6 * S, f, 3 * S), r, up, f, 2.8 * S, 5 * S, 2.8 * S, dark);   // side guns
      const hn = B[sd < 0 ? J.LHAND : J.RHAND];
      this.seg(this.cyl, this.at(q2, seat, r, sd * 5 * S, up, 3 * S), hn, 1 * S, chair);
      this.ball(this.sph, hn, 1.4 * S, skin);
      const ft = this.at(q3, seat, r, sd * 2.4 * S, up, -8 * S, f, 4 * S);
      this.seg(this.cyl, this.at(q4, seat, r, sd * 2.4 * S, f, 5 * S), ft, 1 * S, chair);
      this.ball(this.sph, ft, 1.3 * S, chair);
    }
    const c = mid(q2, ch, hd, 0.4);
    this.ball(this.sph, c, 15 * S, skin);
    this.axes(this.torus, this.at(q3, c, up, 3 * S), r, up, f, 15 * S, 15 * S, 15 * S, col('#d8b020'));   // headband
    this.ball(this.gsph, this.at(q3, c, f, 14.6 * S, up, 3 * S), 1.8 * S, C(u.alive ? '#ff4a4a' : '#5a2a2a'));
    this.axes(this.box, this.at(q3, c, f, 13 * S, up, 5.6 * S), r, up, f, 12 * S, 1.6 * S, 3 * S, col('#c89874'));   // the brow
    for (const sd of [-1, 1]) {
      const e = this.at(q3, c, f, 13.4 * S, up, 1 * S, r, sd * 4 * S);
      this.ball(this.sph, e, 1.6 * S, C('#ffffff'));
      if (u.alive) this.ball(this.sph, this.at(q4, e, f, 1.2 * S), 0.8 * S, C(INK));
    }
    const m = this.at(q3, c, f, 13 * S, up, -6 * S);
    this.axes(this.box, m, r, up, f, 9 * S, 2.4 * S, 1.6 * S, C('#5a1a1a'));
    for (let k = -3; k <= 3; k++) this.axes(this.box, this.at(q4, m, f, 0.7 * S, r, k * 1.2 * S), r, up, f, 1 * S, 2.2 * S, 0.3 * S, C(WHITE));
    for (const sd of [-1, 1]) this.axes(this.sph, this.at(q4, c, r, sd * 14.6 * S, up, -1 * S), r, up, f, 1.4 * S, 3 * S, 2 * S, skin);
  };
  // Arnim Zola: a big robot body with his face on a screen in its chest, and the little ESP box where a head should be.
  BODIES.mv_zola = function (u, f, up, r, S, tm, col) {
    const B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST], hd = B[J.HEAD];
    tm = team(u);
    const suit = col('#a8306a'), trim = col('#d8b020'), metal = col('#5a5f68');
    const L = Math.sqrt((ch.x - pe.x) ** 2 + (ch.y - pe.y) ** 2 + (ch.z - pe.z) ** 2);
    const tc = mid(q1, pe, ch, 0.55);
    this.axes(this.box, tc, r, up, f, 17 * S, L + 10 * S, 12 * S, suit);
    this.axes(this.box, this.at(q2, pe, up, 0.5 * S), r, up, f, 15 * S, 3 * S, 12.4 * S, col(tm.main));
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q2, ch, r, sd * 8.6 * S, up, 2 * S), r, up, f, 6 * S, 4 * S, 9 * S, trim);
    // The screen and his face.
    const scr = this.at(q2, ch, f, 6.2 * S, up, -3.5 * S);
    this.axes(this.box, scr, r, up, f, 12 * S, 11 * S, 0.8 * S, col('#2b2f3a'));
    const fc = this.at(q3, scr, f, 0.5 * S);
    this.axes(this.box, fc, r, up, f, 10.4 * S, 9.4 * S, 0.4 * S, C(u.alive ? '#bfe8b0' : '#3a4a3a'));
    if (u.alive) {
      for (const sd of [-1, 1]) {
        this.axes(this.torus, this.at(q4, fc, f, 0.3 * S, up, 1.6 * S, r, sd * 2.4 * S), r, f, up, 1.6 * S, 1.6 * S, 1.6 * S, C(INK));
        this.ball(this.sph, this.at(q4, fc, f, 0.3 * S, up, 1.6 * S, r, sd * 2.4 * S), 0.5 * S, C(INK));
      }
      this.axes(this.box, this.at(q4, fc, f, 0.3 * S, up, -0.4 * S), r, up, f, 0.6 * S, 2 * S, 0.3 * S, C('#7a9a70'));
      this.axes(this.box, this.at(q4, fc, f, 0.3 * S, up, -2.8 * S), r, up, f, 3.6 * S, 0.5 * S, 0.3 * S, C('#5a2a2a'));
      this.axes(this.box, this.at(q4, fc, f, 0.3 * S, up, 3.6 * S), r, up, f, 6 * S, 0.5 * S, 0.3 * S, C('#7a9a70'));   // furrowed brow
    }
    // The ESP box on top.
    this.axes(this.box, hd, r, up, f, 8 * S, 6 * S, 7 * S, metal);
    this.axes(this.box, this.at(q2, hd, f, 3.6 * S), r, up, f, 5 * S, 2 * S, 0.4 * S, C(u.alive ? '#ff5a5a' : '#3a2a2a'));
    this.seg(this.cyl, this.at(q2, hd, up, 3 * S), this.at(q3, hd, up, 9 * S, r, 2 * S), 0.4 * S, metal);
    this.ball(this.gsph, q3, 0.8 * S, C('#9fff7f'));
    for (const sd of [-1, 1]) {
      const el = B[sd < 0 ? J.LELB : J.RELB], hn = B[sd < 0 ? J.LHAND : J.RHAND], kn = B[sd < 0 ? J.LKNEE : J.RKNEE], ft = B[sd < 0 ? J.LFOOT : J.RFOOT];
      const sh = this.at(q2, ch, r, sd * 9 * S, up, -1 * S);
      this.seg(this.cyl, sh, el, 3.6 * S, suit); this.ball(this.sph, el, 3.4 * S, metal);
      this.seg(this.cyl, el, hn, 3.2 * S, suit); this.axes(this.box, hn, r, up, f, 5 * S, 5 * S, 5 * S, metal);
      const hip = this.at(q3, pe, r, sd * 4.4 * S, up, -2 * S);
      this.seg(this.cyl, hip, kn, 4 * S, suit); this.ball(this.sph, kn, 3.8 * S, metal);
      this.seg(this.cyl, kn, ft, 3.8 * S, suit); this.axes(this.box, this.at(q4, ft, f, 1.5 * S), r, up, f, 6 * S, 3.6 * S, 9 * S, metal);
    }
  };

  // ---------- overlays ----------
  OVERLAYS.push(function (u, f, up, r, S, tm, col) {
    if (!u.alive) return;
    // Spider-Man swings on a web-line while he leaps.
    if (u.key === 'mv_spidey' && u.leaping) {
      const h = u.body.pts[J.RHAND], T = u.target;
      const a = T && T.alive ? this.at(q1, T.body.pts[J.HEAD], _Y, 140, f, -30) : this.at(q1, h, f, 80, _Y, 140);
      this.seg(this.gcyl, h, a, 0.4 * S, C('#ffffff'));
    }
    // Hydra's sleeper agents wear the octopus once they've turned.
    if (u.mvHydra) {
      const h = u.body.pts[J.HEAD], c = q1.set(h.x, h.y + 14 * u.S, h.z);
      this.ball(this.gsph, c, 2 * u.S, C('#ff3a3a'));
      for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + wtime(); this.seg(this.gcyl, c, q2.set(c.x + Math.cos(a) * 4 * u.S, c.y - 2.4 * u.S, c.z + Math.sin(a) * 4 * u.S), 0.5 * u.S, C('#ff3a3a')); }
      armband(this, u, f, up, r, S, col, '#c8202c', 1);
    }
  });

  // ---------- projectiles ----------
  PROJ_PAINT.mv_web = function (p, nx, ny, nz) {
    this.ball(this.sph, p, 2.6, C(WHITE));
    this.seg(this.cyl, q1.set(p.x - nx * 16, p.y - ny * 16, p.z - nz * 16), p, 0.5, C('#e8e8ec'));
  };
  PROJ_PAINT.mv_webbomb = function (p) {
    this.ball(this.sph, p, 4.2, C(WHITE));
    for (let k = 0; k < 3; k++) this.axes(this.torus, p, rot(q1, _X, _Y, k), rot(q2, _Y, _Z, k), _Z, 4.8, 4.8, 4.8, C('#d8d8e0'));
  };
  // Mjolnir in flight, head first, crackling.
  PROJ_PAINT.mv_hammer = function (p, nx, ny, nz) {
    const n = q3.set(nx, ny, nz), X = q4.crossVectors(n, _Y);
    if (X.lengthSq() < 1e-4) X.set(1, 0, 0);
    X.normalize();
    const Z = q5.crossVectors(X, n).normalize(), small = p.kind === 'mv_frog' ? 0.6 : 1.15;
    this.axes(this.box, p, Z, n, X, 9 * small, 6 * small, 6 * small, C('#9aa3ad'));
    this.seg(this.cyl, p, q1.set(p.x - nx * 14 * small, p.y - ny * 14 * small, p.z - nz * 14 * small), 1.1 * small, C('#6e4b30'));
    for (let i = 0; i < 2; i++) this.ball(this.gsph, q2.set(p.x + (flick() - 0.5) * 12 * small, p.y + (flick() - 0.5) * 12 * small, p.z + (flick() - 0.5) * 12 * small), 0.8, C('#bff6ff'));
  };
  PROJ_PAINT.mv_frog = PROJ_PAINT.mv_hammer;
  // The shield, spinning flat as it flies.
  PROJ_PAINT.mv_shield = function (p) {
    const a = wtime() * 18, X = q1.set(Math.cos(a), 0, Math.sin(a)), Z = q2.set(-Math.sin(a), 0, Math.cos(a)), Y = q3.set(0.25, 1, 0).normalize();
    [[10, RED], [7.8, WHITE], [5.7, RED], [3.8, BLUE]].forEach(([R0, hex], i) => this.axes(this.cyl, q4.set(p.x, p.y + i * 0.25, p.z), X, Y, Z, R0, 0.9, R0, C(hex)));
    star(this, q5.set(p.x, p.y + 1.2, p.z), X, Z, Y, 3.2, WHITE);
  };
  PROJ_PAINT.mv_missile = function (p, nx, ny, nz) {
    this.seg(this.cyl, q1.set(p.x - nx * 7, p.y - ny * 7, p.z - nz * 7), p, 1.3, C('#e8e8ec'));
    this.spike(p, q2.set(nx, ny, nz), 1.3, 2.6, C(RED));
    this.ball(this.gsph, q1.set(p.x - nx * 8, p.y - ny * 8, p.z - nz * 8), 1.6 + flick(), C('#ffb347'));
  };
  PROJ_PAINT.mv_eldritch = function (p) {
    this.ball(this.gsph, p, 3.2, C('#ffb347'));
    this.axes(this.gtorus, p, rot(q1, _X, _Z, wtime() * 9), _Y, rot(q2, _Z, _X, -wtime() * 9), 5, 5, 5, C('#ffd98a'));
  };
  const bolt = (hex, len, w) => function (p, nx, ny, nz) {
    this.ball(this.gsph, p, w * 1.6, C('#ffffff'));
    this.seg(this.gcyl, q1.set(p.x - nx * len, p.y - ny * len, p.z - nz * len), p, w, C(hex));
  };
  PROJ_PAINT.mv_blaster = bolt('#ff5a5a', 26, 0.9);
  PROJ_PAINT.mv_aimbolt = bolt('#ffe14a', 26, 0.8);
  PROJ_PAINT.mv_caneshot = bolt('#fff3b0', 30, 0.5);
  PROJ_PAINT.mv_light = function (p, nx, ny, nz) {
    const hexes = ['#ffffff', '#ff9ff0', '#9ff0ff', '#fff59f'];
    this.ball(this.gsph, p, 3.2, C('#ffffff'));
    for (let k = 1; k <= 3; k++) this.ball(this.gsph, q1.set(p.x - nx * k * 7, p.y - ny * k * 7 + Math.sin(k + wtime() * 20) * 2, p.z - nz * k * 7), 2.6 - k * 0.5, C(hexes[k]));
  };
  PROJ_PAINT.mv_moon = function (p) {
    this.ball(this.sph, p, 14, C('#8a7a70'));
    this.ball(this.sph, q1.set(p.x + 6, p.y + 5, p.z - 4), 6, C('#6a5a52'));
    for (let i = 0; i < 3; i++) this.ball(this.gsph, q1.set(p.x + (flick() - 0.5) * 16, p.y + 10 + flick() * 20, p.z + (flick() - 0.5) * 16), 4 + flick() * 4, C(flick() < 0.5 ? '#ffb347' : '#f2622e'));
  };
  // Whatever came out of Doop's pocket.
  PROJ_PAINT.mv_junk = function (p) {
    if (p.junk === undefined) p.junk = Math.floor(Math.random() * 4);
    const a = wtime() * 8, X = q1.set(Math.cos(a), Math.sin(a), 0), Y = q2.set(-Math.sin(a), Math.cos(a), 0);
    if (p.junk === 0) { this.axes(this.box, p, X, Y, _Z, 10, 5, 5, C('#3a3f48')); this.axes(this.box, q3.copy(p).addScaledVector(Y, -3.5), X, Y, _Z, 5, 3, 5, C('#3a3f48')); }   // an anvil
    else if (p.junk === 1) { this.axes(this.box, p, X, Y, _Z, 8, 6, 5, C('#c9d1dc')); this.axes(this.box, q3.copy(p).addScaledVector(Y, 3.2), X, Y, _Z, 5, 0.6, 3, C(INK)); }   // a toaster
    else if (p.junk === 2) { this.ball(this.sph, p, 4.4, C('#ffe14a')); this.ball(this.sph, q3.copy(p).addScaledVector(Y, 4.4).addScaledVector(X, 2), 3, C('#ffe14a')); this.ball(this.sph, q3.copy(p).addScaledVector(Y, 4).addScaledVector(X, 4.6), 1.4, C('#f0a030')); }   // a rubber duck
    else { this.seg(this.cyl, q3.copy(p).addScaledVector(X, -6), q4.copy(p).addScaledVector(X, 6), 2.4, C('#7fa6b8')); this.spike(q3.copy(p).addScaledVector(X, 6), X, 3, 4, C('#5f8597')); }   // a fish
  };

  // ---------- effects ----------
  const fromPoint = (out, u, from) => {
    const B = u.body.pts, S = u.S;
    if (from === 'head') { const h = B[J.HEAD]; return out.set(h.x + u.fx * 8 * S, h.y + (u.key === 'mv_modok' ? -4 : 2) * S, h.z + u.fz * 8 * S); }
    if (from === 'chest') { const c = B[J.CHEST]; return out.set(c.x + u.fx * 7 * S, c.y - 2 * S, c.z + u.fz * 7 * S); }
    const h = B[J.RHAND], e = B[J.RELB], dx = h.x - e.x, dy = h.y - e.y, dz = h.z - e.z, L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    return out.set(h.x + dx / L * 3 * S, h.y + dy / L * 3 * S, h.z + dz / L * 3 * S);
  };
  FX_PAINT.mv_ray = function (fx) {
    const u = fx.u, T = fx.T;
    if (!u || !u.alive || !T || !T.body) return;
    const a = fromPoint(q1, u, fx.from), b = T.body.pts[J.CHEST], k = fx.life / fx.max, w = fx.w || 1;
    this.seg(this.gcyl, a, b, (0.9 + k) * w, C(fx.color));
    this.seg(this.gcyl, a, b, 0.4 * w, C('#ffffff'));
    this.ball(this.gsph, a, 2.2 * w, C(fx.color));
    this.ball(this.gsph, b, (2 + k * 2) * w, C(fx.color));
  };
  FX_PAINT.mv_line = function (fx) {
    const u = fx.u, T = fx.T;
    if (!u || !u.alive || !T || !T.alive) return;
    const a = u.body.pts[J.RHAND], b = T.body.pts[J.CHEST];
    if (fx.style === 'branch') {
      this.seg(this.cyl, a, b, 2 * u.S * 0.6, C('#6e4a2c'));
      for (let k = 1; k < 4; k++) this.axes(this.sph, mid(q1, a, b, k / 4), _X, _Y, _Z, 2.4, 0.8, 1.4, C('#6cb84a'));
    } else this.seg(this.gcyl, a, b, 0.45, C('#ffffff'));
  };
  // Webs, roots and the Crimson Bands round whoever is held.
  FX_PAINT.mv_bound = function (fx) {
    const T = fx.T;
    if (!T || !T.alive || T.vanished) return;
    const B = T.body.pts, S = T.S, k = Math.min(1, fx.life / 0.3);
    if (fx.style === 'band') {
      const c = B[J.CHEST], p = B[J.PELVIS];
      for (let i = 0; i < 3; i++) {
        const at = mid(q1, p, c, 0.1 + i * 0.4), a = i * 1.1 + wtime() * 0.5;
        this.axes(this.gtorus, at, rot(q2, _X, _Z, a), rot(q3, _Y, _X, 0.3 * (i - 1)), rot(q4, _Z, _X, -a), 11 * S * k, 11 * S * k, 11 * S * k, C(i % 2 ? '#ff6a6a' : '#ff2a2a'));
      }
      return;
    }
    const web = fx.style === 'web', hex = web ? '#f0f0f4' : '#6e4a2c';
    for (const j of [J.LFOOT, J.RFOOT, J.LKNEE, J.RKNEE]) this.axes(web ? this.torus : this.torus, B[j], _X, _Y, _Z, 4.2 * S, 3 * S, 4.2 * S, C(hex));
    const g = groundH(B[J.PELVIS].x, B[J.PELVIS].z);
    if (web) {
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + T.id; this.seg(this.gcyl, B[i % 2 ? J.LKNEE : J.RKNEE], q1.set(B[J.PELVIS].x + Math.cos(a) * 14 * S, g, B[J.PELVIS].z + Math.sin(a) * 14 * S), 0.4, C('#ffffff')); }
      this.axes(this.torus, B[J.PELVIS], _X, _Y, _Z, 7.6 * S, 4 * S, 7.6 * S, C(hex));
    } else for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + T.id; this.spike(q1.set(B[J.PELVIS].x + Math.cos(a) * 7 * S, g, B[J.PELVIS].z + Math.sin(a) * 7 * S), q2.set(-Math.cos(a) * 0.3, 1, -Math.sin(a) * 0.3), 1.6 * S, 16 * S * k, C(hex)); }
  };
  FX_PAINT.mv_splat = function (fx) {
    const k = Math.min(1, fx.life / 0.5);
    this.axes(this.cyl, q1.set(fx.x, fx.y + 0.4, fx.z), _X, _Y, _Z, fx.r * 0.25 * k, 0.4, fx.r * 0.25 * k, C(WHITE));
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; this.seg(this.gcyl, q1.set(fx.x, fx.y + 0.5, fx.z), q2.set(fx.x + Math.cos(a) * fx.r * k, fx.y + 0.5, fx.z + Math.sin(a) * fx.r * k), 0.6, C('#ffffff')); }
    for (const rr of [0.45, 0.8]) this.axes(this.torus, q1.set(fx.x, fx.y + 0.5, fx.z), _X, _Y, _Z, fx.r * rr * k, 0.3, fx.r * rr * k, C('#e8e8ec'));
  };
  FX_PAINT.mv_crack = function (fx) {
    const k = fx.life / fx.max;
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU + fx.x * 0.01, L = fx.r * (0.6 + ((i * 37) % 10) / 25);
      const d = q3.set(Math.cos(a), 0, Math.sin(a)), s = q4.set(-d.z, 0, d.x);
      this.axes(this.box, q1.set(fx.x + d.x * L * 0.5, fx.y + 0.6, fx.z + d.z * L * 0.5), d, _Y, s, L, 0.6, 2.4 * k + 0.6, C('#3a3026'));
    }
    if (k > 0.8) this.ball(this.flash, q1.set(fx.x, fx.y + 4, fx.z), fx.r * (1 - k) * 4, C('#fff3c4'));
  };
  FX_PAINT.mv_clap = function (fx) {
    const k = 1 - fx.life / fx.max, n = q1.set(fx.fx, 0, fx.fz), s = q2.set(-fx.fz, 0, fx.fx);
    for (let i = 0; i < 3; i++) {
      const d = (k + i * 0.2) * fx.len * 0.8, R0 = 10 + d * 0.45;
      this.axes(this.gtorus, q3.set(fx.x + n.x * d, fx.y, fx.z + n.z * d), s, n, _Y, R0, R0, R0, C(i ? '#e8f4ff' : '#ffffff'));
    }
  };
  FX_PAINT.mv_portal = function (fx) {
    const k = Math.min(1, (fx.max - fx.life) / 0.25, fx.life / 0.25), R0 = fx.r * k, a = wtime() * 6, hex = fx.color || '#ffb347';
    const Y = fx.flat ? _Y : _X, X = fx.flat ? _X : _Z, Z = fx.flat ? _Z : _Y;
    this.axes(this.gtorus, q1.set(fx.x, fx.y, fx.z), X, Y, Z, R0, R0, R0, C(hex));
    this.axes(this.gtorus, q1, X, Y, Z, R0 * 0.85, R0 * 0.85, R0 * 0.85, C('#ffe08a'));
    for (let i = 0; i < 8; i++) {
      const t = a + i / 8 * TAU, c = Math.cos(t) * R0, s = Math.sin(t) * R0;
      this.ball(this.gsph, q2.set(fx.x + X.x * c + Z.x * s, fx.y + X.y * c + Z.y * s, fx.z + X.z * c + Z.z * s), 0.8 + flick() * 1.4, C(flick() < 0.5 ? hex : '#ffffff'));
    }
  };
  // Dust drifting away on the wind.
  FX_PAINT.mv_dust = function (fx) {
    const k = 1 - fx.life / fx.max, S = fx.S || 1;
    for (let i = 0; i < 14; i++) {
      const h = (i * 0.618) % 1, dx = (k * (30 + h * 50) - (fx.fx || 1) * 5) * S, dy = (h * 40 - 14 + k * 20) * S, dz = Math.sin(i * 2.4) * 10 * S * (0.4 + k);
      this.ball(this.puff, q1.set(fx.x + dx, fx.y + dy, fx.z + dz), (2.6 - k * 1.8) * S, C(i % 3 ? '#8a6a4a' : '#5a4632'));
    }
  };
  // The Gauntlet lights up before the snap.
  FX_PAINT.mv_gauntlet = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    const h = u.body.pts[J.LHAND], k = 1 - fx.life / fx.max, S = u.S;
    STONES.forEach((hex, i) => {
      const a = i / 6 * TAU + wtime() * 3;
      this.ball(this.gsph, q1.set(h.x + Math.cos(a) * 9 * S * k, h.y + 6 * S + Math.sin(a * 2) * 2 * S, h.z + Math.sin(a) * 9 * S * k), (1 + k * 1.4) * S, C(hex));
    });
    this.ball(this.flash, q1.set(h.x, h.y + 4 * S, h.z), 10 * S * k, C('#fff3c4'));
  };
  FX_PAINT.mv_flame = function (fx) {
    const k = fx.life / fx.max, g = groundH(fx.x, fx.z);
    for (let i = 0; i < 2; i++) this.ball(this.gsph, q1.set(fx.x + (flick() - 0.5) * 10, g + 2 + flick() * 8 * k, fx.z + (flick() - 0.5) * 10), (2 + flick() * 3) * k + 0.5, C(flick() < 0.5 ? '#ffb347' : '#ff6a2a'));
  };
  FX_PAINT.mv_bubble = function (fx) {
    const T = fx.T;
    if (!T || !T.alive || !(T.ward > 0) || T.vanished) return;
    const c = T.body.pts[J.CHEST];
    this.ball(this.puff, c, 20 * T.S, C('#bfe8ff'));
  };
  FX_PAINT.mv_ring = function (fx) {
    const k = 1 - fx.life / fx.max, R0 = 8 + fx.r * k;
    if (fx.up) this.axes(this.gtorus, q1.set(fx.x, fx.y, fx.z), _X, _Z, _Y, R0, R0, R0, C(fx.color));
    else this.axes(this.gtorus, q1.set(fx.x, fx.y, fx.z), _X, _Y, _Z, R0, R0, R0, C(fx.color));
  };
  FX_PAINT.mv_lift = function (fx) {
    const T = fx.T, u = fx.u;
    if (!T || !T.alive || T.vanished) return;
    const c = T.body.pts[J.CHEST];
    this.ball(this.puff, c, 14 * T.S, C('#7fd6ff'));
    if (u && u.alive) this.seg(this.gcyl, fromPoint(q1, u, 'head'), c, 0.6, C('#9fe8ff'));
  };
  FX_PAINT.mv_roots = function (fx) {
    const k = Math.min(1, (fx.max - fx.life) / 0.3, fx.life / 0.5);
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU + fx.x * 0.02, d = fx.r * (0.3 + ((i * 53) % 10) / 14);
      this.spike(q1.set(fx.x + Math.cos(a) * d, fx.y, fx.z + Math.sin(a) * d), q2.set(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3), 3, 30 * k, C(i % 2 ? '#6e4a2c' : '#5a3e24'));
    }
  };
  // We are Groot: a canopy of branches.
  FX_PAINT.mv_branches = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    const c = u.body.pts[J.CHEST], g = groundH(c.x, c.z), k = Math.min(1, (fx.max - fx.life) / 0.6), R0 = 80 * k;
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * TAU, end = q2.set(c.x + Math.cos(a) * R0, g + 4, c.z + Math.sin(a) * R0);
      const top = q3.set(c.x + Math.cos(a) * R0 * 0.5, c.y + 26 * k, c.z + Math.sin(a) * R0 * 0.5);
      this.seg(this.cyl, c, top, 1.8, C('#6e4a2c'));
      this.seg(this.cyl, top, end, 1.4, C('#6e4a2c'));
      this.axes(this.sph, top, _X, _Y, _Z, 5, 2, 4, C('#6cb84a'));
    }
  };
  FX_PAINT.mv_stare = function (fx) {
    const u = fx.u, T = fx.T;
    if (!u || !u.alive || !T || !T.alive) return;
    const a = u.body.pts[J.HEAD], b = T.body.pts[J.HEAD];
    this.seg(this.gcyl, q1.set(a.x + u.fx * 7 * u.S, a.y + 1.4 * u.S, a.z + u.fz * 7 * u.S), b, 0.8 + flick() * 0.6, C('#ff8a3d'));
    for (let i = 0; i < 3; i++) this.ball(this.gsph, q2.set(b.x + (flick() - 0.5) * 10 * T.S, b.y + flick() * 12 * T.S, b.z + (flick() - 0.5) * 10 * T.S), (1.4 + flick() * 1.6) * T.S, C(flick() < 0.5 ? '#ffb347' : '#ff6a2a'));
  };
  FX_PAINT.mv_whirl = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    const c = u.body.pts[J.CHEST], a = wtime() * 14;
    this.axes(this.gtorus, q1.set(c.x, c.y + 4 * u.S, c.z), _X, _Y, _Z, fx.r * 0.8, fx.r * 0.8, fx.r * 0.8, C('#ff8a3d'));
    for (let i = 0; i < 6; i++) { const t = a + i / 6 * TAU; this.ball(this.gsph, q2.set(c.x + Math.cos(t) * fx.r * 0.8, c.y + 4 * u.S, c.z + Math.sin(t) * fx.r * 0.8), 1.6 + flick() * 1.4, C(flick() < 0.5 ? '#ffb347' : '#ff6a2a')); }
  };
})();
