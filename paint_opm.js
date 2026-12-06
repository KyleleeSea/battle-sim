'use strict';
// How One Punch Man looks: Saitama's yellow suit and cape, Genos's metal arms, Tatsumaki's green curls,
// the S-Class heroes, the Monster Association, Boros and his crew, plus the Serious Punch and the rest. Visual only.

(() => {
  const V = () => new THREE.Vector3();
  const q1 = V(), q2 = V(), q3 = V(), q4 = V(), q5 = V(), q6 = V(), q7 = V(), q8 = V();
  const wtime = () => (typeof W !== 'undefined' && W ? W.time : performance.now() / 1000);
  const SAITAMA_YELLOW = '#f2cf3a', GLOVE_RED = '#d8262c', CAPE = '#f6f4ee', METAL = '#c9ced6', PSY = '#6af08a';

  // ---------- outfits ----------
  const NAKED = { torso: 'skin', limbs: 'skin', legs: 'skin', hands: 'skin', belt: 'main' };   // boots set per unit (the painter doesn't resolve 'skin' for them)
  Object.assign(LOOK, {
    opm_saitama: { torso: SAITAMA_YELLOW, limbs: SAITAMA_YELLOW, legs: SAITAMA_YELLOW, hands: GLOVE_RED, boot: GLOVE_RED, belt: 'main' },
    opm_genos: { limbs: METAL, hands: '#9aa3ad', legs: '#2b2b30', boot: '#1f1b22', belt: 'dark' },
    opm_tatsumaki: { torso: '#1f1b22', limbs: 'skin', legs: 'skin', boot: '#1f1b22', belt: 'main' },
    opm_mumen: { limbs: '#2b2b30', legs: '#2b2b30', hands: '#3a3a44', boot: '#1f1b22', belt: 'dark' },
    opm_mumenfoot: { limbs: '#2b2b30', legs: '#2b2b30', hands: '#3a3a44', boot: '#1f1b22', belt: 'dark' },
    opm_king: { torso: '#2b2b30', limbs: '#2b2b30', legs: '#3a4a6a', boot: '#f4f4f4' },
    opm_puripuri: { torso: '#f4f4f4', limbs: '#f4f4f4', legs: '#f4f4f4', boot: '#2b2b30', belt: 'main' },
    opm_bang: { torso: '#2a3a5a', limbs: '#2a3a5a', legs: '#2a3a5a', boot: '#1f1b22', belt: 'main' },
    opm_atomic: { torso: '#3a3a44', limbs: '#3a3a44', legs: '#26242c', boot: '#5a4632', belt: 'main' },
    opm_metalbat: { torso: '#1f1f26', limbs: '#1f1f26', legs: '#1f1f26', boot: '#3a2a22' },
    opm_childemperor: { torso: '#f4f4f4', limbs: '#f4f4f4', legs: '#3a4a8a', boot: '#3a2a22' },
    opm_bravegiant: { torso: '#e8eef4', limbs: '#9aa3ad', legs: '#e8eef4', hands: '#5d6570', boot: '#5d6570', belt: 'main', boxy: true },
    opm_zombieman: { limbs: '#3a3a40', legs: '#2b2b30', boot: '#1f1b22' },
    opm_watchdog: { torso: '#f4f4f4', limbs: '#f4f4f4', legs: '#f4f4f4', hands: '#f4f4f4', boot: '#f4f4f4', head: '#f4f4f4' },
    opm_darkshine: { torso: 'skin', limbs: 'skin', legs: '#1f1b22', boot: '#1f1b22', belt: 'main' },
    opm_garou: { torso: '#26242c', limbs: '#26242c', legs: '#26242c', boot: '#1f1b22' },
    opm_boros: { torso: '#d8c070', limbs: 'skin', legs: '#d8c070', boot: '#a88a3a', belt: 'main', noEyes: true },
    opm_darkmatter: { limbs: '#3a3a44', legs: '#3a3a44', hands: 'skin', boot: '#26242c', noEyes: true },
    opm_sonic: { torso: '#2a2433', limbs: '#2a2433', legs: '#2a2433', boot: '#2a2433' },
    opm_kabuto: Object.assign({}, NAKED, { noEyes: true, boot: '#3a2218' }), opm_kabuto2: Object.assign({}, NAKED, { noEyes: true, boot: '#7a1a1a' }),
    opm_deepsea: Object.assign({}, NAKED, { boot: '#2f6a5a' }), opm_vaccine: Object.assign({}, NAKED, { noEyes: true, boot: '#5a2a7a' }), opm_vaccine2: Object.assign({}, NAKED, { noEyes: true, boot: '#5a2a7a' }),
    opm_mosquito: { torso: '#3a2430', limbs: 'skin', legs: '#3a2430', boot: '#3a2430', belt: 'main', noEyes: true },
  });
  Object.assign(SKIN_OF, {
    opm_zombieman: '#e6d6c8', opm_darkshine: '#4a3430', opm_boros: '#5fb4dc', opm_darkmatter: '#86c46e',
    opm_kabuto: '#5a3428', opm_kabuto2: '#b8262c', opm_deepsea: '#4a8a7a', opm_vaccine: '#8a4ab0', opm_vaccine2: '#8a4ab0', opm_mosquito: '#f0c8b8',
  });

  // ---------- shared pieces ----------
  function hair(P, H, f, up, r, S, hex, col, o = {}) {
    P.axes(P.dome, P.at(q1, H, up, (o.lift ?? 1.2) * S, f, -(o.back || 0) * S), r, up, f, (o.rx || 8.6) * S, (o.ry || 7.2) * S, (o.rz || o.rx || 8.6) * S, col(hex));
  }
  // Spikes of hair (or horns) from the head: [forward, up, right, dirForward, dirUp, dirRight, radius, length].
  function spikes(P, H, f, up, r, S, list, c) {
    for (const [a, b, d, df, du, dr, rad, len] of list) P.spike(P.at(q1, H, f, a * S, up, b * S, r, d * S), P.at(q2, f, f, df - 1, up, du, r, dr).normalize(), rad * S, len * S, c);
  }
  const mouth = (P, H, f, up, r, S, w, hex, y = -3.6) => P.axes(P.box, P.at(q1, H, f, 7.4 * S, up, y * S), r, up, f, w * S, 0.5 * S, 0.6 * S, C(hex || PAL.ink));
  // Eyebrows: tilt > 0 frowns.
  function brows(P, H, f, up, r, S, tilt, hex) {
    for (const sd of [-1, 1]) {
      const p = P.at(q1, H, f, 7.4 * S, up, 2.4 * S, r, sd * 2.8 * S);
      P.axes(P.box, p, q2.copy(r).multiplyScalar(1).addScaledVector(up, -sd * tilt).normalize(), q3.copy(up).addScaledVector(r, sd * tilt).normalize(), f, 3.2 * S, 0.7 * S, 0.6 * S, C(hex || PAL.ink));
    }
  }
  // A ring round a limb between joints a and b, from fraction t0 to t1 along it.
  function band(P, a, b, t0, t1, rad, c) {
    P.seg(P.cyl, q1.set(a.x + (b.x - a.x) * t0, a.y + (b.y - a.y) * t0, a.z + (b.z - a.z) * t0), q2.set(a.x + (b.x - a.x) * t1, a.y + (b.y - a.y) * t1, a.z + (b.z - a.z) * t1), rad, c);
  }
  const shoulder = (P, u, f, up, r, S, side) => P.at(q4, u.body.pts[J.CHEST], r, side * 6.4 * S * (u.t.fat || 1), up, -2.2 * S);
  // A cape from the shoulders, swinging out behind when the unit moves.
  function cape(P, u, f, up, r, S, c, len = 30, w = 15) {
    const ch = u.body.pts[J.CHEST], pe = u.P;
    const v = Math.min(1, Math.sqrt((pe.x - pe.px) ** 2 + (pe.z - pe.pz) ** 2) * 1.2), flap = Math.sin(wtime() * 7 + u.id) * 1.2;
    const top = P.at(q5, ch, f, -6.6 * S, up, 1 * S);
    const mid = P.at(q6, top, up, -len * 0.5 * S, f, -(1.5 + v * 5 + flap * 0.5) * S);
    const bot = P.at(q7, top, up, -len * S * (1 - v * 0.25), f, -(3 + v * 14 + flap) * S);
    for (const [a, b] of [[top, mid], [mid, bot]]) {
      const d = q8.set(b.x - a.x, b.y - a.y, b.z - a.z), L = d.length() || 1;
      d.multiplyScalar(1 / L);
      const n = q3.crossVectors(r, d).normalize();
      P.axes(P.box, q2.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), r, d, n, w * S, L + 1 * S, 0.8 * S, c);
    }
  }
  // Tight curls of hair all round the head (Tatsumaki, Puri-Puri).
  function curls(P, H, f, up, r, S, hex, col, n, rad, size) {
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, y = (i % 3 - 1) * 2.2;
      const c = Math.cos(a), s = Math.sin(a);
      if (c > 0.55 && y < 2) continue;   // keep the face clear
      P.ball(P.sph, P.at(q1, H, f, c * rad * S - 0.5 * S, r, s * rad * S, up, (2 + y) * S), size * S, col(hex));
    }
  }

  // ---------- the Hero Association ----------
  HATS.opm_saitama = function (u, H, f, up, r, S, team, col) {
    // Bald, with a shine, and the deadpan face (or the serious one).
    this.ball(this.gsph, this.at(q1, H, up, 6.6 * S, f, 2 * S, r, 2 * S), 1.3 * S, C('#fffaf0'));
    const serious = u.casting > 0 && u.castPose === 'opm_serious';
    if (serious) { brows(this, H, f, up, r, S, 0.35); mouth(this, H, f, up, r, S, 3.6, PAL.ink, -3.8); }
    else if (u.casting > 0 && u.castPose === 'opm_bored') {
      for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, H, f, 7.7 * S, up, -0.1 * S, r, sd * 2.7 * S), r, up, f, 2.6 * S, 0.5 * S, 0.5 * S, C(PAL.ink));   // half-shut eyes
      mouth(this, H, f, up, r, S, 2.4, '#8a5040', -3.6);
    } else mouth(this, H, f, up, r, S, 1.8, '#8a5040');
    cape(this, u, f, up, r, S, col(CAPE), 32, 16);
    // A round black buckle on the team-coloured belt, and a zip down the front of the suit.
    const pe = u.body.pts[J.PELVIS], ch = u.body.pts[J.CHEST];
    this.axes(this.torus, this.at(q1, pe, f, 6.8 * S, up, 1 * S), r, f, up, 2 * S, 2 * S, 2 * S, C('#1f1b22'));
    this.seg(this.cyl, this.at(q1, pe, f, 6.9 * S, up, 3 * S), this.at(q2, ch, f, 7 * S, up, 3 * S), 0.35 * S, C('#c9a020'));
    // Back from the sale: a carrier bag with a leek sticking out.
    if (u.opmBag && u.alive) {
      const h = u.body.pts[J.LHAND], b = this.at(q3, h, up, -6 * S);
      this.axes(this.box, b, r, up, f, 6 * S, 8 * S, 4 * S, C('#f4f4f4'));
      this.seg(this.cyl, this.at(q1, b, up, 2 * S, r, 1 * S), this.at(q2, b, up, 12 * S, r, 3 * S, f, 2 * S), 0.8 * S, C('#5fbf5a'));
      this.seg(this.cyl, h, this.at(q1, b, up, 4 * S), 0.3 * S, C('#d8d8dc'));
    }
  };
  HATS.opm_genos = function (u, H, f, up, r, S, team, col) {
    // Spiky blond hair, black eyes with yellow irises.
    hair(this, H, f, up, r, S, '#f2d16b', col, { ry: 6.4, lift: 1.8 });
    spikes(this, H, f, up, r, S, [[-2, 6, 0, -0.6, 1, 0, 2.2, 6], [1, 7, -3, 0.2, 1, -0.4, 2, 5], [1, 7, 3, 0.2, 1, 0.4, 2, 5], [-5, 4, -4, -1, 0.6, -0.5, 2, 5], [-5, 4, 4, -1, 0.6, 0.5, 2, 5], [5, 5, 0, 1, 0.4, 0, 1.8, 4]], col('#f2d16b'));
    for (const sd of [-1, 1]) this.ball(this.gsph, this.at(q1, H, f, 8.3 * S, up, -0.2 * S, r, sd * 2.7 * S), 0.7 * S, C('#ffd23a'));
    // Metal arm joints, glowing palms, the core in his chest.
    const B = u.body.pts, hot = u.act === 'attack' || u.casting > 0;
    for (const sd of [-1, 1]) {
      const el = B[sd < 0 ? J.LELB : J.RELB], hn = B[sd < 0 ? J.LHAND : J.RHAND], sh = shoulder(this, u, f, up, r, S, sd);
      band(this, sh, el, 0.45, 0.6, 3.3 * S, C('#3a3f4c'));
      band(this, el, hn, 0.55, 0.7, 3 * S, C('#3a3f4c'));
      this.ball(this.gsph, hn, (hot ? 2.4 : 1.4) * S, C(hot ? '#ffb347' : '#ff7a3d'));
    }
    this.ball(this.gsph, this.at(q1, B[J.CHEST], f, 6.9 * S, up, 1 * S), 1.8 * S, C('#ff9a3a'));
    this.axes(this.torus, this.at(q1, B[J.CHEST], f, 6.6 * S, up, 1 * S), r, f, up, 2.6 * S, 2.6 * S, 2.6 * S, C('#3a3f4c'));
  };
  HATS.opm_tatsumaki = function (u, H, f, up, r, S, team, col) {
    // A cloud of green curls, a black dress flaring at the hem (team-coloured trim), and a psychic glow.
    hair(this, H, f, up, r, S, '#3fb85a', col, { ry: 7.6, rx: 8.8 });
    curls(this, H, f, up, r, S, '#3fb85a', col, 14, 8.6, 3.2);
    const pe = u.body.pts[J.PELVIS];
    const hem = this.at(q3, pe, up, -15 * S);
    this.spike(hem, up, 10 * S, 17 * S, col('#1f1b22'));
    this.axes(this.torus, hem, r, up, f, 10 * S, 10 * S, 10 * S, col(team.main));
    for (const sd of [-1, 1]) this.ball(this.gsph, this.at(q1, H, f, 7.9 * S, up, -0.2 * S, r, sd * 2.7 * S), 0.6 * S, C('#9fffb0'));
    if (u.alive) {
      const k = u.casting > 0 || u.act === 'attack' ? 1 : 0.5, t = wtime() * 2 + u.id;
      for (let i = 0; i < 4; i++) {
        const a = t + i * TAU / 4;
        this.ball(this.gsph, this.at(q1, pe, r, Math.cos(a) * 14 * S, f, Math.sin(a) * 14 * S, up, (Math.sin(t * 1.7 + i) * 6) * S), 1.2 * S * k, C(PSY));
      }
      for (const hn of [u.body.pts[J.RHAND], u.body.pts[J.LHAND]]) this.ball(this.gsph, hn, 2 * S * k, C(PSY));
    }
  };
  HATS.opm_mumen = function (u, H, f, up, r, S, team, col) {
    // A green helmet with goggles, a team-coloured jersey, knee and elbow pads.
    this.axes(this.dome, this.at(q1, H, up, 0.6 * S), r, up, f, 9 * S, 8.4 * S, 9 * S, col('#3f8a3a'));
    this.seg(this.cyl, this.at(q1, H, up, 0.2 * S), this.at(q2, H, up, 1.8 * S), 9.3 * S, col('#2f6a2a'));
    for (const sd of [-1, 1]) {
      this.axes(this.torus, this.at(q1, H, f, 7.6 * S, up, 2.8 * S, r, sd * 2.9 * S), r, f, up, 2.4 * S, 2.4 * S, 2.4 * S, C('#5d6570'));
      this.ball(this.gsph, this.at(q1, H, f, 7.9 * S, up, 2.8 * S, r, sd * 2.9 * S), 1.7 * S, C('#9fd8ef'));
      const B = u.body.pts;
      this.ball(this.sph, B[sd < 0 ? J.LKNEE : J.RKNEE], 4.1 * S, C('#b8c0c8'));
      this.ball(this.sph, B[sd < 0 ? J.LELB : J.RELB], 3.6 * S, C('#b8c0c8'));
    }
    mouth(this, H, f, up, r, S, 2.4, '#8a5040', -3.4);
    if (u.key === 'opm_mumenfoot') this.axes(this.box, this.at(q1, H, f, 7.6 * S, up, -1.8 * S, r, 3 * S), r, up, f, 1.6 * S, 1.6 * S, 0.5 * S, C('#ffffff'));   // a plaster
  };
  HATS.opm_king = function (u, H, f, up, r, S, team, col) {
    // Short blond hair, the three scars over his left eye, a team-coloured T-shirt under the jacket.
    hair(this, H, f, up, r, S, '#e8cf8a', col, { ry: 6.2, lift: 1.6 });
    spikes(this, H, f, up, r, S, [[2, 6, -2, 0.6, 1, -0.2, 2, 4], [2, 6.5, 2, 0.6, 1, 0.2, 2, 4], [-1, 7, 0, 0, 1, 0, 2, 4]], col('#e8cf8a'));
    for (let k = 0; k < 3; k++) this.axes(this.box, this.at(q1, H, f, 7.9 * S, up, (1.4 - k * 1.2) * S, r, -2.7 * S), q2.copy(r).addScaledVector(up, 0.7).normalize(), q3.copy(up).addScaledVector(r, -0.7).normalize(), f, 0.45 * S, 4.6 * S, 0.4 * S, C('#a8403a'));
    const ch = u.body.pts[J.CHEST], pe = u.body.pts[J.PELVIS];
    const mid = q5.set((ch.x + pe.x) / 2, (ch.y + pe.y) / 2, (ch.z + pe.z) / 2);
    this.axes(this.box, this.at(q1, mid, f, 6.4 * S, up, 2 * S), r, up, f, 6 * S, 18 * S, 1 * S, col(team.main));
    mouth(this, H, f, up, r, S, 2.2, '#8a5040');
    // The King Engine: his heart, pounding (visible through the shirt when enemies are close).
    if (u.alive && u.opmBeat > (u.t.beat || 2.8) - 0.3) this.ball(this.gsph, this.at(q1, ch, f, 7 * S, r, -2.5 * S), 2.2 * S, C('#ff4d4d'));
  };
  HATS.opm_puripuri = function (u, H, f, up, r, S, team, col) {
    curls(this, H, f, up, r, S, '#1f1b22', col, 10, 7.6, 2.6);
    hair(this, H, f, up, r, S, '#1f1b22', col, { ry: 5.6, lift: 2.2 });
    this.axes(this.box, this.at(q1, H, f, 7.2 * S, up, -3.6 * S), r, up, f, 4.6 * S, 1.8 * S, 1.4 * S, C('#e85a8a'));   // lips
    const B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST], fat = u.t.fat || 1;
    if (u.buff > 0) {
      // Angel Style: the prison uniform is gone.
      const skin = col(PAL.skin);
      this.seg(this.cyl, pe, ch, 7.2 * S * fat, skin);
      this.ball(this.sph, ch, 7.2 * S * fat, skin);
      for (const sd of [-1, 1]) {
        const sh = shoulder(this, u, f, up, r, S, sd), el = B[sd < 0 ? J.LELB : J.RELB], hn = B[sd < 0 ? J.LHAND : J.RHAND];
        this.seg(this.cyl, sh, el, 3.3 * S * Math.sqrt(fat), skin); this.seg(this.cyl, el, hn, 3 * S * Math.sqrt(fat), skin);
        const kn = B[sd < 0 ? J.LKNEE : J.RKNEE], ft = B[sd < 0 ? J.LFOOT : J.RFOOT];
        this.seg(this.cyl, this.at(q3, pe, r, sd * 3.6 * S * fat, up, -1.5 * S), kn, 3.7 * S * Math.sqrt(fat), skin); this.seg(this.cyl, kn, ft, 3.5 * S * Math.sqrt(fat), skin);
      }
      this.ball(this.sph, pe, 6.9 * S * fat, col(team.main));
      if (u.alive) for (let i = 0; i < 3; i++) this.ball(this.gsph, this.at(q1, H, up, (12 + i * 3) * S, r, (i - 1) * 5 * S), 1.3 * S, C('#ff9ad0'));
    } else {
      // Black-and-white prison stripes and a number tag in team colours.
      for (let k = 0; k < 4; k++) {
        const t = 0.15 + k * 0.24, p = q1.set(pe.x + (ch.x - pe.x) * t, pe.y + (ch.y - pe.y) * t, pe.z + (ch.z - pe.z) * t);
        this.seg(this.cyl, this.at(q2, p, up, -1.2 * S), this.at(q3, p, up, 1.2 * S), 7.15 * S * fat, col('#1f1b22'));
      }
      for (const sd of [-1, 1]) for (const t of [0.35, 0.75]) band(this, B[J.PELVIS], B[sd < 0 ? J.LKNEE : J.RKNEE], t - 0.08, t + 0.08, 3.6 * S * Math.sqrt(fat), col('#1f1b22'));
      this.axes(this.box, this.at(q1, ch, f, 7.4 * S * fat, up, -1 * S, r, -2.5 * S), r, up, f, 4.2 * S, 2.6 * S, 0.5 * S, col(team.main));
    }
  };
  HATS.opm_bang = function (u, H, f, up, r, S, team, col) {
    // Silver hair swept back, a white moustache, team-coloured belt and wristbands.
    hair(this, H, f, up, r, S, '#e6e6ea', col, { ry: 6.6, back: 1 });
    spikes(this, H, f, up, r, S, [[-3, 5, 0, -1, 0.5, 0, 3, 7], [-3, 3, -4, -1, 0.3, -0.4, 2.4, 6], [-3, 3, 4, -1, 0.3, 0.4, 2.4, 6]], col('#e6e6ea'));
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, H, f, 7.6 * S, up, -2.6 * S, r, sd * 1.8 * S), q2.copy(r).addScaledVector(up, -sd * 0.4).normalize(), up, f, 3.6 * S, 1.2 * S, 1 * S, C('#f4f4f4'));
    brows(this, H, f, up, r, S, 0.15, '#e6e6ea');
    const B = u.body.pts;
    for (const sd of [-1, 1]) band(this, B[sd < 0 ? J.LELB : J.RELB], B[sd < 0 ? J.LHAND : J.RHAND], 0.6, 0.85, 3 * S, col(team.main));
  };
  HATS.opm_atomic = function (u, H, f, up, r, S, team, col) {
    // Long brown hair tied back, stubble, a team-coloured obi.
    hair(this, H, f, up, r, S, '#5a3a22', col, { ry: 7.4 });
    this.seg(this.cyl, this.at(q1, H, f, -7 * S, up, 3 * S), this.at(q2, H, f, -10 * S, up, -8 * S), 2.2 * S, col('#5a3a22'));
    this.axes(this.box, this.at(q1, H, f, 6.4 * S, up, -5 * S), r, up, f, 6 * S, 2.6 * S, 2.4 * S, C('#4a3a2a'));
    brows(this, H, f, up, r, S, 0.25, '#3a2a1a');
    const ch = u.body.pts[J.CHEST];
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, ch, f, 6.8 * S, up, -2 * S, r, sd * 2 * S), q2.copy(r).addScaledVector(up, sd * 0.8).normalize(), q3.copy(up).addScaledVector(r, -sd * 0.8).normalize(), f, 1.2 * S, 12 * S, 0.6 * S, C('#d8d0c0'));   // kimono collar
  };
  HATS.opm_metalbat = function (u, H, f, up, r, S, team, col) {
    // A black pompadour, a plaster across the nose, a team-coloured headband, a gakuran with gold buttons.
    hair(this, H, f, up, r, S, '#1a1a1e', col, { ry: 6, lift: 1.6 });
    this.axes(this.sph, this.at(q1, H, f, 6 * S, up, 6.5 * S), r, up, f, 6 * S, 4 * S, 7 * S, col('#1a1a1e'));
    this.seg(this.cyl, this.at(q1, H, up, 2.6 * S), this.at(q2, H, up, 4.2 * S), 8.8 * S, col(team.main));
    this.axes(this.box, this.at(q1, H, f, 7.9 * S, up, -1.2 * S), r, up, f, 4 * S, 1.2 * S, 0.5 * S, C('#f4efe4'));
    brows(this, H, f, up, r, S, 0.35);
    const pe = u.body.pts[J.PELVIS], ch = u.body.pts[J.CHEST];
    for (let k = 0; k < 4; k++) { const t = 0.15 + k * 0.25; this.ball(this.sph, q1.set(pe.x + (ch.x - pe.x) * t + f.x * 7 * S, pe.y + (ch.y - pe.y) * t + f.y * 7 * S, pe.z + (ch.z - pe.z) * t + f.z * 7 * S), 0.9 * S, C(PAL.gold)); }
  };
  HATS.opm_childemperor = function (u, H, f, up, r, S, team, col) {
    // Black hair, a team-coloured bow tie, a backpack full of gadgets, and a lollipop.
    hair(this, H, f, up, r, S, '#1a1a1e', col, { ry: 7 });
    spikes(this, H, f, up, r, S, [[5, 5, 0, 1, 0.2, 0, 2.2, 4], [4, 6, -3, 1, 0.4, -0.3, 1.8, 4], [4, 6, 3, 1, 0.4, 0.3, 1.8, 4]], col('#1a1a1e'));
    const ch = u.body.pts[J.CHEST];
    for (const sd of [-1, 1]) this.spike(this.at(q1, ch, f, 7 * S, up, 3 * S), q2.copy(r).multiplyScalar(sd), 1.6 * S, 3 * S, col(team.main));
    const pack = this.at(q3, ch, f, -9 * S, up, -3 * S);
    this.axes(this.box, pack, r, up, f, 11 * S, 13 * S, 6 * S, col('#c9ced6'));
    this.axes(this.box, this.at(q1, pack, f, -3.2 * S), r, up, f, 9 * S, 3 * S, 0.5 * S, col(team.main));
    for (const sd of [-1, 1]) {
      this.seg(this.cyl, this.at(q1, pack, up, 6 * S, r, sd * 4 * S), this.at(q2, pack, up, 14 * S, r, sd * 5 * S), 0.4 * S, C('#5d6570'));
      this.ball(this.gsph, this.at(q1, pack, up, 14.5 * S, r, sd * 5 * S), 1.1 * S, C(sd < 0 ? '#ff4d4d' : '#7fd6ff'));
    }
    const h = u.body.pts[J.LHAND];
    this.seg(this.cyl, h, this.at(q1, h, up, 8 * S), 0.35 * S, C('#f4f4f4'));
    this.ball(this.sph, this.at(q1, h, up, 9.5 * S), 2.2 * S, C('#ff7ab0'));
  };
  HATS.opm_bravegiant = function (u, H, f, up, r, S, team, col) {
    // A visor, antennae, a team-coloured chest plate with Child Emperor in the cockpit window.
    this.axes(this.gsph, this.at(q1, H, f, 6.9 * S, up, 1.4 * S), r, up, f, 5.5 * S, 1.6 * S, 0.4 * S, C(u.alive ? '#7fd6ff' : '#3a4a5a'));
    for (const sd of [-1, 1]) this.spike(this.at(q1, H, up, 6 * S, r, sd * 5 * S), q2.copy(up).addScaledVector(r, sd * 0.4).normalize(), 0.8 * S, 7 * S, C('#ff4d4d'));
    const ch = u.body.pts[J.CHEST];
    this.axes(this.box, this.at(q1, ch, f, 5.8 * S, up, -2 * S), r, up, f, 12 * S, 9 * S, 1 * S, col(team.main));
    this.axes(this.box, this.at(q1, ch, f, 6.4 * S, up, -1 * S), r, up, f, 5 * S, 4 * S, 0.4 * S, C('#9fd8ef'));
    this.ball(this.sph, this.at(q1, ch, f, 6.2 * S, up, -1.5 * S), 1.2 * S, C(PAL.skin));
    for (const sd of [-1, 1]) this.axes(this.box, shoulder(this, u, f, up, r, S, sd), r, up, f, 6 * S, 4 * S, 6 * S, col('#c9ced6'));
  };
  HATS.opm_zombieman = function (u, H, f, up, r, S, team, col) {
    // Messy black hair, scars, a long grey coat over a team-coloured shirt, a cigarette.
    hair(this, H, f, up, r, S, '#1f1b22', col, { ry: 7.4 });
    spikes(this, H, f, up, r, S, [[5, 4, -2, 1, -0.3, -0.3, 1.8, 4], [5, 4, 2, 1, -0.4, 0.3, 1.8, 4], [-3, 6, 0, -1, 0.6, 0, 2.2, 5]], col('#1f1b22'));
    this.axes(this.box, this.at(q1, H, f, 7.7 * S, up, 0.5 * S, r, 3.5 * S), q2.copy(up), r, f, 0.4 * S, 4 * S, 0.4 * S, C('#b06a5a'));
    const tip = this.at(q3, H, f, 10 * S, up, -3.6 * S, r, 1.5 * S);
    this.seg(this.cyl, this.at(q1, H, f, 7.5 * S, up, -3.6 * S, r, 1 * S), tip, 0.4 * S, C('#f4f4f4'));
    this.ball(this.gsph, tip, 0.5 * S, C('#ff7a3d'));
    const B = u.body.pts, ch = B[J.CHEST], pe = B[J.PELVIS];
    const mid = q5.set((ch.x + pe.x) / 2, (ch.y + pe.y) / 2, (ch.z + pe.z) / 2);
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, mid, f, 6 * S, r, sd * 4.6 * S, up, -5 * S), r, up, f, 4 * S, 36 * S, 1.2 * S, col('#4a4a52'));
    this.axes(this.box, this.at(q1, mid, f, -7 * S, up, -5 * S), r, up, f, 14 * S, 36 * S, 1.2 * S, col('#4a4a52'));
  };
  HATS.opm_watchdog = function (u, H, f, up, r, S, team, col) {
    // The dog suit's head: floppy ears, a snout with a black nose, and a team-coloured collar.
    for (const sd of [-1, 1]) this.axes(this.sph, this.at(q1, H, r, sd * 7 * S, up, 3 * S, f, -1 * S), r, up, f, 2 * S, 6 * S, 4 * S, col('#e8e8ea'));
    this.axes(this.sph, this.at(q1, H, f, 7 * S, up, -2 * S), r, up, f, 4.4 * S, 3.4 * S, 4 * S, col('#f4f4f4'));
    this.ball(this.sph, this.at(q1, H, f, 10.8 * S, up, -1.4 * S), 1.4 * S, C('#1f1b22'));
    this.axes(this.torus, this.at(q1, u.body.pts[J.CHEST], up, 4 * S), r, up, f, 5.6 * S, 6 * S, 5.6 * S, col(team.main));
    this.ball(this.sph, this.at(q1, u.body.pts[J.CHEST], up, 2.4 * S, f, 6 * S), 1.2 * S, C(PAL.gold));
  };
  HATS.opm_darkshine = function (u, H, f, up, r, S, team, col) {
    // Bald and shining, all teeth.
    const B = u.body.pts;
    for (const p of [this.at(q1, H, up, 5.5 * S, f, 2.5 * S, r, 2 * S), shoulder(this, u, f, up, r, S, 1), this.at(q2, B[J.CHEST], f, 7 * S, up, 3 * S, r, 3 * S)]) this.ball(this.gsph, p, 1.3 * S, C('#ffffff'));
    this.axes(this.box, this.at(q1, H, f, 7.4 * S, up, -3.4 * S), r, up, f, 5.4 * S, 1.8 * S, 1 * S, C('#f6f2ea'));
    for (const sd of [-1, 1]) {
      this.ball(this.sph, this.at(q1, H, f, 7.2 * S, up, -0.1 * S, r, sd * 2.7 * S), 1.9 * S, C('#f6f2ea'));
      this.ball(this.sph, this.at(q1, H, f, 8.6 * S, up, -0.1 * S, r, sd * 2.7 * S), 0.9 * S, C(PAL.ink));
    }
    brows(this, H, f, up, r, S, 0.3, '#151012');
  };

  // ---------- the Monster Association and the rest ----------
  HATS.opm_garou = function (u, H, f, up, r, S, team, col) {
    // Silver hair in spikes swept back, a hard stare, team-coloured wraps on the forearms.
    hair(this, H, f, up, r, S, '#d8d8e0', col, { ry: 6.4, back: 1 });
    spikes(this, H, f, up, r, S, [[-1, 6, 0, -1, 0.8, 0, 2.6, 8], [-2, 5, -3.5, -1, 0.6, -0.5, 2.2, 7], [-2, 5, 3.5, -1, 0.6, 0.5, 2.2, 7], [-5, 3, 0, -1, 0.2, 0, 2.4, 7], [3, 6, 0, 0.2, 1, 0, 2, 5]], col('#d8d8e0'));
    brows(this, H, f, up, r, S, 0.45);
    const B = u.body.pts;
    for (const sd of [-1, 1]) band(this, B[sd < 0 ? J.LELB : J.RELB], B[sd < 0 ? J.LHAND : J.RHAND], 0.4, 0.85, 3 * S, col(team.main));
    if (u.buff > 0) {
      // Monsterized: dark horns and a purple aura.
      for (const sd of [-1, 1]) this.spike(this.at(q1, H, up, 5 * S, r, sd * 4 * S), q2.copy(up).addScaledVector(r, sd * 0.6).addScaledVector(f, 0.3).normalize(), 1.4 * S, 7 * S, C('#2a2433'));
      if (u.alive && Math.random() < 0.6) this.ball(this.gsph, this.at(q1, B[J.CHEST], r, (Math.random() - 0.5) * 20 * S, up, (Math.random() - 0.3) * 24 * S, f, -3 * S), 1.4 * S, C('#8a5ad8'));
    }
  };
  HATS.opm_boros = function (u, H, f, up, r, S, team, col) {
    // One great eye, a mane of white hair, golden armour with a team-coloured gem.
    this.ball(this.sph, this.at(q1, H, f, 6.2 * S, up, 0.5 * S), 3.4 * S, C('#f6f2ea'));
    this.ball(this.sph, this.at(q1, H, f, 8.8 * S, up, 0.5 * S), 1.5 * S, C(u.alive ? '#c0202a' : PAL.ink));
    hair(this, H, f, up, r, S, '#f2f2f4', col, { ry: 6.4, back: 1.5 });
    spikes(this, H, f, up, r, S, [[-4, 5, 0, -1, 0.3, 0, 3, 12], [-4, 3, -4, -1, 0.1, -0.5, 2.6, 11], [-4, 3, 4, -1, 0.1, 0.5, 2.6, 11], [-3, 7, -2, -0.8, 0.8, -0.3, 2.4, 9], [-3, 7, 2, -0.8, 0.8, 0.3, 2.4, 9], [-6, -1, 0, -1, -0.4, 0, 2.8, 12]], col('#f2f2f4'));
    const B = u.body.pts, ch = B[J.CHEST];
    const burst = u.buff > 0;
    if (!burst) for (const sd of [-1, 1]) {
      const sh = shoulder(this, u, f, up, r, S, sd);
      this.axes(this.dome, this.at(q1, sh, up, 1 * S), r, up, f, 5.5 * S, 4 * S, 5.5 * S, col('#c9a03a'));
      this.spike(this.at(q1, sh, up, 3 * S), q2.copy(up).addScaledVector(r, sd).normalize(), 1.4 * S, 5 * S, col('#c9a03a'));
    }
    this.ball(this.gsph, this.at(q1, ch, f, 7 * S, up, 1 * S), 2 * S, C(team.main));
    this.axes(this.torus, this.at(q1, ch, f, 6.6 * S, up, 1 * S), r, f, up, 2.6 * S, 2.6 * S, 2.6 * S, col('#a88a3a'));
    if (burst && u.alive) {
      // Meteoric Burst: the armour's gone and he's glowing pink.
      for (let i = 0; i < 6; i++) {
        const a = wtime() * 5 + i * TAU / 6;
        this.ball(this.gsph, this.at(q1, ch, r, Math.cos(a) * 12 * S, f, Math.sin(a) * 12 * S, up, ((i % 3) - 1) * 10 * S), 1.6 * S, C(i % 2 ? '#ff8ad8' : '#ffffff'));
      }
    }
  };
  HATS.opm_darkmatter = function (u, H, f, up, r, S, team, col) {
    // A domed green alien head with big black eyes, an antenna, armour in team colours.
    this.axes(this.sph, this.at(q1, H, up, 2 * S), r, up, f, 8.6 * S, 10 * S, 8.6 * S, col(SKIN_OF.opm_darkmatter));
    for (const sd of [-1, 1]) this.axes(this.sph, this.at(q1, H, f, 7 * S, up, 1.5 * S, r, sd * 3.6 * S), r, up, f, 2.4 * S, 3.4 * S, 1.4 * S, C('#151418'));
    this.seg(this.cyl, this.at(q1, H, up, 10 * S), this.at(q2, H, up, 16 * S, f, -2 * S), 0.4 * S, C('#3a3a44'));
    this.ball(this.gsph, this.at(q1, H, up, 16.5 * S, f, -2 * S), 1.2 * S, C('#c0ff6a'));
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q2, shoulder(this, u, f, up, r, S, sd), up, 1.5 * S), r, up, f, 6 * S, 3 * S, 7 * S, col(team.dark));
  };
  HATS.opm_sonic = function (u, H, f, up, r, S, team, col) {
    // Long black hair in a ponytail, purple markings under the eyes, a team-coloured scarf.
    hair(this, H, f, up, r, S, '#151418', col, { ry: 7.4 });
    this.seg(this.cyl, this.at(q1, H, f, -7 * S, up, 4 * S), this.at(q2, H, f, -12 * S, up, -6 * S), 1.8 * S, col('#151418'));
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, H, f, 7.8 * S, up, -1.8 * S, r, sd * 2.8 * S), r, up, f, 0.6 * S, 2.4 * S, 0.4 * S, C('#a85ad8'));
    const ch = u.body.pts[J.CHEST];
    this.axes(this.torus, this.at(q1, ch, up, 3.4 * S), r, up, f, 6.4 * S, 8 * S, 6.4 * S, col(team.main));
    const flap = Math.sin(wtime() * 9 + u.id) * 2;
    this.axes(this.box, this.at(q1, ch, f, -8 * S, up, (1 + flap * 0.3) * S, r, -2 * S), r, up, f, 2.6 * S, 4 * S, 12 * S, col(team.main));
  };
  HATS.opm_kabuto = function (u, H, f, up, r, S, team, col) {
    // A beetle's great horn, compound eyes, mandibles, armour plates on the shoulders.
    this.spike(this.at(q1, H, f, 5 * S, up, 3 * S), q2.copy(f).addScaledVector(up, 1.4).normalize(), 2.6 * S, 15 * S, col('#2a1a14'));
    this.spike(this.at(q1, H, f, 9 * S, up, 14 * S), q2.copy(f).addScaledVector(up, -0.5).normalize(), 1.2 * S, 4 * S, col('#2a1a14'));
    for (const sd of [-1, 1]) {
      this.ball(this.sph, this.at(q1, H, f, 6.5 * S, up, 0.5 * S, r, sd * 4 * S), 2.2 * S, C(u.alive ? '#c02020' : PAL.ink));
      this.spike(this.at(q1, H, f, 6 * S, up, -4 * S, r, sd * 3 * S), q2.copy(f).addScaledVector(r, -sd * 0.5).normalize(), 1 * S, 5 * S, col('#2a1a14'));
      const sh = shoulder(this, u, f, up, r, S, sd);
      this.axes(this.dome, this.at(q2, sh, up, 1 * S), r, up, f, 6 * S, 4.4 * S, 6 * S, col('#3a2218'));
    }
    const ch = u.body.pts[J.CHEST];
    for (let k = 0; k < 3; k++) this.axes(this.box, this.at(q1, ch, f, 6.6 * S, up, (2 - k * 5) * S), r, up, f, 10 * S, 3.6 * S, 1 * S, col('#3a2218'));
  };
  HATS.opm_kabuto2 = function (u, H, f, up, r, S, team, col) {
    HATS.opm_kabuto.call(this, u, H, f, up, r, S, team, col);
    // Carnage Mode: spikes all down the back and arms.
    const B = u.body.pts, ch = B[J.CHEST], pe = B[J.PELVIS];
    for (let k = 0; k < 5; k++) {
      const t = k / 4, p = q3.set(pe.x + (ch.x - pe.x) * t, pe.y + (ch.y - pe.y) * t, pe.z + (ch.z - pe.z) * t);
      this.spike(this.at(q1, p, f, -6 * S), q2.copy(f).negate().addScaledVector(up, 0.6).normalize(), 1.6 * S, 7 * S, col('#2a1a14'));
    }
    for (const sd of [-1, 1]) this.spike(B[sd < 0 ? J.LELB : J.RELB], q2.copy(up).addScaledVector(r, sd).normalize(), 1.4 * S, 6 * S, col('#2a1a14'));
  };
  HATS.opm_deepsea = function (u, H, f, up, r, S, team, col) {
    // Head fins, thick lips, gills, a pale belly.
    this.axes(this.box, this.at(q1, H, up, 7 * S, f, -2 * S), r, up, f, 1 * S, 9 * S, 10 * S, col('#2f6a5a'));
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, H, r, sd * 8 * S, up, 1 * S, f, -1 * S), q2.copy(r).addScaledVector(up, sd * 0.4).normalize(), up, f, 1 * S, 6 * S, 7 * S, col('#2f6a5a'));
    this.axes(this.box, this.at(q1, H, f, 7.4 * S, up, -3.8 * S), r, up, f, 6.4 * S, 2.4 * S, 2.2 * S, C('#e8a0a0'));
    const ch = u.body.pts[J.CHEST], pe = u.body.pts[J.PELVIS];
    const mid = q5.set((ch.x + pe.x) / 2, (ch.y + pe.y) / 2, (ch.z + pe.z) / 2);
    this.axes(this.sph, this.at(q1, mid, f, 3 * S), r, up, f, 6 * S, 14 * S, 5 * S, col('#a8d8c8'));
    for (let k = 0; k < 3; k++) for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, ch, r, sd * 6.5 * S, up, (-1 - k * 2) * S, f, 1 * S), r, up, f, 0.4 * S, 0.6 * S, 4 * S, C('#1f4a40'));
  };
  HATS.opm_vaccine = function (u, H, f, up, r, S, team, col) {
    // Horns sweeping back, glowing yellow eyes, jagged teeth.
    for (const sd of [-1, 1]) {
      this.spike(this.at(q1, H, up, 5 * S, r, sd * 4 * S), q2.copy(up).addScaledVector(f, -0.8).addScaledVector(r, sd * 0.5).normalize(), 2 * S, 10 * S, col('#5a2a7a'));
      this.axes(this.gsph, this.at(q1, H, f, 7.4 * S, up, 1 * S, r, sd * 3 * S), r, up, f, 1.8 * S, 1 * S, 0.6 * S, C(u.alive ? '#ffe14a' : PAL.ink));
    }
    for (let k = -2; k <= 2; k++) this.spike(this.at(q1, H, f, 7.4 * S, up, -2.6 * S, r, k * 1.3 * S), q2.copy(up).negate(), 0.6 * S, 2 * S, C('#f6f2ea'));
    this.axes(this.box, this.at(q1, H, f, 6.6 * S, up, -3 * S), r, up, f, 7 * S, 2 * S, 2 * S, C('#3a1a4a'));
  };
  HATS.opm_mosquito = function (u, H, f, up, r, S, team, col) {
    // Short white hair, compound eyes, antennae, a proboscis, two pairs of wings; red and swollen once she's fed.
    hair(this, H, f, up, r, S, '#f4f0f4', col, { ry: 6.6 });
    for (const sd of [-1, 1]) {
      this.axes(this.sph, this.at(q1, H, f, 6.2 * S, up, 0.6 * S, r, sd * 3.4 * S), r, up, f, 2.4 * S, 3 * S, 2 * S, C(u.buff > 0 ? '#ff3a3a' : '#c02040'));
      this.seg(this.cyl, this.at(q1, H, up, 6 * S, r, sd * 2 * S, f, 3 * S), this.at(q2, H, up, 14 * S, r, sd * 6 * S, f, 7 * S), 0.3 * S, C('#3a2430'));
      this.ball(this.sph, q2, 0.8 * S, C('#3a2430'));
    }
    this.seg(this.cyl, this.at(q1, H, f, 7 * S, up, -2.5 * S), this.at(q2, H, f, 15 * S, up, -4.5 * S), 0.35 * S, C('#3a2430'));
    const B = u.body.pts, ch = B[J.CHEST], pe = B[J.PELVIS];
    if (u.buff > 0) this.axes(this.sph, this.at(q1, pe, f, -4 * S, up, -2 * S), r, up, f, 7 * S, 6 * S, 9 * S, col('#d02030'));
    const flap = Math.sin(wtime() * 60 + u.id) * 0.5;
    for (const sd of [-1, 1]) for (const k of [0, 1]) {
      const root = this.at(q3, ch, f, -6 * S, up, (-1 - k * 4) * S, r, sd * 2 * S);
      const dir = q2.copy(r).multiplyScalar(sd).addScaledVector(up, 0.4 + flap - k * 0.3).addScaledVector(f, -0.4).normalize();
      this.axes(this.puff, this.at(q4, root, dir, (9 - k * 2) * S), dir, q5.crossVectors(dir, f).normalize(), f, (10 - k * 2) * S, (4 - k) * S, 0.3 * S, C('#e8f4ff'));
    }
    this.axes(this.torus, this.at(q1, pe, up, 2 * S), r, up, f, 7 * S, 7 * S, 7 * S, col(team.main));
  };

  // ---------- weapons ----------
  WEAPONS.opm_katana = function (u, side, col, h, d, X, Z, along) {
    if (side !== 'r') return;
    const S = u.S;
    this.seg(this.cyl, along(q1, -5), along(q2, 1), 0.9 * S, C('#1f1b22'));
    this.axes(this.torus, along(q1, 1.5), X, d, Z, 1.8 * S, 1.8 * S, 1.8 * S, C(PAL.gold));
    this.axes(this.box, along(q1, 17), X, d, Z, 0.5 * S, 30 * S, 1.8 * S, col('#e8eef4'));
  };
  WEAPONS.opm_metalbat = function (u, side, col, h, d, X, Z, along) {
    if (side !== 'r') return;
    const S = u.S;
    this.seg(this.cyl, along(q1, -4), along(q2, 4), 1 * S, C('#1f1b22'));
    this.seg(this.cyl, along(q1, 4), along(q2, 26), 2.2 * S, col('#c9d1dc'));
    this.ball(this.sph, along(q1, 26), 2.2 * S, col('#c9d1dc'));
    this.ball(this.sph, along(q1, -4.5), 1.4 * S, C('#1f1b22'));
  };
  WEAPONS.opm_revolver = function (u, side, col, h, d, X, Z, along) {
    if (side !== 'r') return;
    const S = u.S;
    this.axes(this.box, along(q1, 2), X, d, Z, 1.6 * S, 4 * S, 2 * S, col('#3a3a44'));
    this.seg(this.cyl, along(q1, 3), along(q2, 12), 0.8 * S, col('#5d6570'));
    this.seg(this.cyl, this.at(q1, h, d, 4 * S, Z, -1 * S), this.at(q2, h, d, 6 * S, Z, -1 * S), 1.4 * S, col('#5d6570'));
  };
  WEAPONS.opm_blaster = function (u, side, col, h, d, X, Z, along) {
    if (side !== 'r') return;
    const S = u.S;
    this.axes(this.box, along(q1, 6), X, d, Z, 2.4 * S, 14 * S, 3 * S, col('#3a3a44'));
    this.ball(this.gsph, along(q1, 14), 1.4 * S, C('#c0ff6a'));
  };

  // ---------- Mumen Rider's bicycle ----------
  const prevHog = Painter.prototype.hog;
  Painter.prototype.hog = function (u, pe, f, up, r, S, col) {
    if (!u.t.bike) return prevHog.call(this, u, pe, f, up, r, S, col);
    const g = groundH(pe.x, pe.z), fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q7.set(-u.fz, 0, u.fx).normalize(), Y = _Y;
    const R0 = 7.5 * S, frame = col(TEAM[u.team].main), dark = C('#1f1b22'), metal = C('#9aa3ad');
    const fw = q1.set(pe.x + fl.x * 13 * S, g + R0, pe.z + fl.z * 13 * S), bw = q2.set(pe.x - fl.x * 11 * S, g + R0, pe.z - fl.z * 11 * S);
    const spin = (u.phase || 0) * 0.5;
    for (const w of [fw, bw]) {
      this.axes(this.torus, w, fl, rt, q3.set(0, 1, 0), R0, R0, R0, dark);
      for (let k = 0; k < 3; k++) {
        const a = spin + k * PI / 3, c = Math.cos(a), s = Math.sin(a);
        this.seg(this.cyl, q4.set(w.x - fl.x * c * R0, w.y - s * R0, w.z - fl.z * c * R0), q5.set(w.x + fl.x * c * R0, w.y + s * R0, w.z + fl.z * c * R0), 0.2 * S, metal);
      }
    }
    const seat = q3.set(pe.x - fl.x * 3 * S, pe.y - 3 * S, pe.z - fl.z * 3 * S), crank = q4.set(pe.x + fl.x * 1 * S, g + R0, pe.z + fl.z * 1 * S);
    const head = q5.set(pe.x + fl.x * 11 * S, pe.y + 2 * S, pe.z + fl.z * 11 * S);
    this.seg(this.cyl, seat, crank, 0.9 * S, frame);
    this.seg(this.cyl, seat, bw, 0.8 * S, frame);
    this.seg(this.cyl, crank, bw, 0.8 * S, frame);
    this.seg(this.cyl, crank, head, 0.9 * S, frame);
    this.seg(this.cyl, seat, head, 0.9 * S, frame);
    this.seg(this.cyl, head, fw, 0.8 * S, metal);
    this.axes(this.box, q6.set(seat.x, seat.y + 1 * S, seat.z), rt, Y, fl, 3 * S, 1.2 * S, 6 * S, dark);
    this.seg(this.cyl, this.at(q6, head, Y, 3 * S, rt, -6 * S), this.at(q8, head, Y, 3 * S, rt, 6 * S), 0.6 * S, dark);
    this.ball(this.gsph, this.at(q6, head, fl, 2 * S, Y, 1 * S), 1.2 * S, C('#fff6c8'));
  };

  // ---------- whole bodies ----------
  // Sonic's afterimages: a see-through copy of him in his side's colour.
  BODIES.opm_afterimage = function (u, f, up, r, S, team) {
    const B = u.body.pts, c = C(team.light), pe = B[J.PELVIS], ch = B[J.CHEST], hd = B[J.HEAD];
    this.seg(this.ghostC, pe, ch, 6.6 * S, c);
    this.ball(this.ghostS, ch, 6.6 * S, c);
    this.ball(this.ghostS, hd, 8 * S, c);
    for (const sd of [-1, 1]) {
      const kn = B[sd < 0 ? J.LKNEE : J.RKNEE], ft = B[sd < 0 ? J.LFOOT : J.RFOOT], el = B[sd < 0 ? J.LELB : J.RELB], hn = B[sd < 0 ? J.LHAND : J.RHAND];
      this.seg(this.ghostC, this.at(q1, pe, r, sd * 3.6 * S), kn, 3.2 * S, c); this.seg(this.ghostC, kn, ft, 3 * S, c);
      this.seg(this.ghostC, this.at(q1, ch, r, sd * 6.4 * S), el, 2.8 * S, c); this.seg(this.ghostC, el, hn, 2.6 * S, c);
      this.weaponFrame(hn, el);
      this.seg(this.ghostC, hn, this.at(q2, hn, this.wd, 26 * S), 0.8 * S, C('#ffffff'));
    }
    this.seg(this.ghostC, this.at(q1, hd, f, -7 * S, up, 4 * S), this.at(q2, hd, f, -12 * S, up, -6 * S), 1.8 * S, c);
  };
  // One of Mosquito Girl's swarm: body, striped abdomen in team colours, wings, a needle.
  BODIES.opm_mosquitolet = function (u, f, up, r, S, team, col) {
    const B = u.body.pts, c = q1.set((B[J.PELVIS].x + B[J.CHEST].x) / 2, (B[J.PELVIS].y + B[J.CHEST].y) / 2, (B[J.PELVIS].z + B[J.CHEST].z) / 2);
    const fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q7.set(-u.fz, 0, u.fx).normalize(), Y = _Y, k = 3 * S;
    this.axes(this.sph, this.at(q2, c, fl, 2 * k), rt, Y, fl, 1.6 * k, 1.6 * k, 2 * k, col('#3a2430'));
    this.axes(this.sph, this.at(q2, c, fl, -2 * k), rt, Y, fl, 1.4 * k, 1.4 * k, 3 * k, col(u.alive ? TEAM[u.team].main : '#5a5a66'));
    this.ball(this.sph, this.at(q2, c, fl, 4.4 * k, Y, 0.3 * k), 1.2 * k, col('#3a2430'));
    this.seg(this.cyl, this.at(q2, c, fl, 5.2 * k), this.at(q3, c, fl, 9 * k, Y, -1.5 * k), 0.15 * k, C('#3a2430'));
    const flap = u.alive ? Math.sin(wtime() * 80 + u.id) * 0.6 : -0.6;
    for (const sd of [-1, 1]) {
      const dir = q4.copy(rt).multiplyScalar(sd).addScaledVector(Y, 0.5 + flap).normalize();
      this.axes(this.puff, this.at(q5, c, dir, 3 * k, fl, 1 * k), dir, q6.crossVectors(dir, fl).normalize(), fl, 3.4 * k, 0.2 * k, 1.6 * k, C('#e8f4ff'));
      for (const fo of [-1, 0.5, 2]) this.seg(this.cyl, this.at(q5, c, fl, fo * k), this.at(q6, c, fl, fo * k * 1.4, rt, sd * 3 * k, Y, -3.6 * k), 0.12 * k, C('#3a2430'));
    }
  };
  // The Elder Centipede: the head rears up on the humanoid's chest and head, and the rest of it trails behind
  // along the ground, segment after segment, legs rippling.
  const shell = '#5a4a3a', shellLight = '#8a7258', legHex = '#d8a040', CPOOL = Array.from({ length: 18 }, V);
  BODIES.opm_centipede = function (u, f, up, r, S, team, col) {
    const B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST], hd = B[J.HEAD];
    const fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q7.set(-u.fz, 0, u.fx).normalize(), Y = _Y;
    const g = groundH(pe.x, pe.z), t = wtime() * 4 + u.id, moveK = 0.6 + Math.min(1, Math.sqrt((pe.x - pe.px) ** 2 + (pe.z - pe.pz) ** 2) * 0.6);
    // The rearing front: head, chest, pelvis, then down to the ground.
    const segs = CPOOL, n = 14, step = 8.5 * S;
    segs[0].copy(hd); segs[1].copy(ch); segs[2].set((ch.x + pe.x) / 2, (ch.y + pe.y) / 2, (ch.z + pe.z) / 2); segs[3].copy(pe);
    for (let i = 1; i <= n; i++) {
      const drop = Math.min(1, i / 3), wig = Math.sin(t * moveK - i * 0.7) * 3.5 * S * Math.min(1, i / 2);
      segs[3 + i].set(pe.x - fl.x * step * i + rt.x * wig, lerp(pe.y, g + 6 * S, drop), pe.z - fl.z * step * i + rt.z * wig);
    }
    const dark = col(shell), light = col(shellLight), legs = col(legHex);
    for (let i = 1; i < 4 + n; i++) {
      const a = segs[i - 1], b = segs[i], m = q2.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      const d = q3.set(a.x - b.x, a.y - b.y, a.z - b.z), L = d.length() || 1; d.multiplyScalar(1 / L);
      const side = q4.crossVectors(d, Y); if (side.lengthSq() < 1e-4) side.copy(rt); side.normalize();
      const top = q5.crossVectors(side, d).normalize();
      const w = (i < 4 ? 6.4 : 7.4 - i * 0.18) * S;
      this.axes(this.sph, m, side, top, d, w, w * 0.75, L * 0.62, i % 2 ? dark : light);
      this.axes(this.box, this.at(q6, m, top, w * 0.55), side, top, d, w * 1.5, w * 0.25, L * 0.5, dark);
      if (i % 3 === 0) this.ball(this.sph, this.at(q6, m, top, w * 0.75), 1.6 * S, col(team.main));
      // A pair of legs per segment, rippling as it walks.
      const ph = Math.sin(t * 1.5 * moveK - i * 0.9) * 0.5;
      for (const sd of [-1, 1]) {
        const root = this.at(q6, m, side, sd * w * 0.9);
        const foot = q1.set(root.x + side.x * sd * 8 * S + d.x * ph * 4 * S, Math.max(g + 0.5, root.y - 9 * S), root.z + side.z * sd * 8 * S + d.z * ph * 4 * S);
        this.seg(this.cyl, root, foot, 0.7 * S, legs);
      }
    }
    // Head: mandibles, long antennae, small eyes.
    this.ball(this.sph, hd, 7 * S, dark);
    for (const sd of [-1, 1]) {
      this.spike(this.at(q1, hd, f, 5 * S, r, sd * 3 * S, up, -3 * S), q2.copy(f).addScaledVector(r, -sd * 0.6).addScaledVector(up, -0.3).normalize(), 1.4 * S, 8 * S, C('#2a1a14'));
      const sw = Math.sin(t * 0.7 + sd) * 0.3;
      this.seg(this.cyl, this.at(q1, hd, f, 4 * S, up, 5 * S, r, sd * 2 * S), this.at(q2, hd, f, 18 * S, up, 16 * S, r, sd * (10 + sw * 8) * S), 0.4 * S, C('#2a1a14'));
      this.ball(this.gsph, this.at(q1, hd, f, 6 * S, up, 2 * S, r, sd * 3 * S), 1 * S, C(u.alive ? '#ff5a3a' : '#3a2a22'));
    }
  };

  // ---------- projectiles ----------
  PROJ_PAINT.opm_incin = function (p, nx, ny, nz) {
    this.ball(this.gsph, p, 4 + Math.random() * 1.5, C('#ffb347'));
    this.seg(this.gcyl, q1.set(p.x - nx * 22, p.y - ny * 22, p.z - nz * 22), p, 2.4, C('#ff7a3d'));
  };
  PROJ_PAINT.opm_rubble = function (p) {
    const a = wtime() * 5 + p.x * 0.01;
    this.axes(this.box, p, q1.set(Math.cos(a), 0, Math.sin(a)), q2.set(0, Math.cos(a * 0.7), Math.sin(a * 0.7)).normalize(), q3.set(-Math.sin(a), 0, Math.cos(a)), 11, 8, 9, C('#8a847a'));
    this.ball(this.gsph, p, 3, C(PSY));
  };
  PROJ_PAINT.opm_plasma = function (p, nx, ny, nz) {
    this.ball(this.gsph, p, 2, C('#e6ffb0'));
    this.seg(this.gcyl, q1.set(p.x - nx * 18, p.y - ny * 18, p.z - nz * 18), p, 0.9, C('#c0ff6a'));
  };
  PROJ_PAINT.opm_shuriken = function (p) {
    const a = wtime() * 30;
    for (let k = 0; k < 2; k++) {
      const c = Math.cos(a + k * PI / 2), s = Math.sin(a + k * PI / 2);
      this.axes(this.box, p, q1.set(c, 0, s), _Y, q2.set(-s, 0, c), 8, 0.6, 1.6, C('#c9d1dc'));
    }
    this.ball(this.gsph, p, 1.2, C('#d8a8ff'));
  };
  PROJ_PAINT.opm_acid = function (p) { this.ball(this.sph, p, 4.4, C('#7ad83a')); this.ball(this.puff, p, 6.5, C('#c8ff8a')); };
  PROJ_PAINT.opm_vblast = function (p) {
    this.ball(this.gsph, p, 9 + Math.random() * 2, C('#c890ff'));
    this.ball(this.puff, p, 15, C('#8a4ab0'));
  };
  PROJ_PAINT.opm_energy = function (p, nx, ny, nz) {
    this.ball(this.gsph, p, 6, C('#c9f6ff'));
    this.seg(this.gcyl, q1.set(p.x - nx * 30, p.y - ny * 30, p.z - nz * 30), p, 3, C('#7fd6ff'));
  };
  PROJ_PAINT.opm_rocketfist = function (p, nx, ny, nz) {
    const d = q4.set(nx, ny, nz), X = q5.crossVectors(d, _Y); if (X.lengthSq() < 1e-4) X.set(1, 0, 0); X.normalize();
    const Z = q6.crossVectors(X, d).normalize();
    this.axes(this.box, p, X, d, Z, 9, 10, 9, C('#c9ced6'));
    this.seg(this.cyl, p, q1.set(p.x - nx * 14, p.y - ny * 14, p.z - nz * 14), 4, C('#9aa3ad'));
    this.ball(this.gsph, q1.set(p.x - nx * 18, p.y - ny * 18, p.z - nz * 18), 4 + Math.random() * 2, C('#ffb347'));
  };
  PROJ_PAINT.opm_missile = function (p, nx, ny, nz) {
    this.seg(this.cyl, q1.set(p.x - nx * 8, p.y - ny * 8, p.z - nz * 8), p, 1.5, C('#f4f4f4'));
    this.spike(p, q2.set(nx, ny, nz), 1.5, 3, C('#ff4d4d'));
    this.ball(this.gsph, q1.set(p.x - nx * 10, p.y - ny * 10, p.z - nz * 10), 1.8 + Math.random(), C('#ffb347'));
  };

  // ---------- effects ----------
  // The King Engine's heartbeat: a red ring pulsing out from his chest.
  FX_PAINT.opm_heartbeat = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    const p = u.P, k = 1 - fx.life / fx.max, R0 = (u.t.engineR || 160) * (0.15 + 0.85 * k), g = groundH(p.x, p.z) + 3, n = 28;
    const c = C(k < 0.5 ? '#ff4d4d' : '#ff9a9a');
    for (let i = 0; i < n; i++) { const a = i / n * TAU; this.ball(this.gsph, q1.set(p.x + Math.cos(a) * R0, g, p.z + Math.sin(a) * R0), 2.2 * (1 - k * 0.5), c); }
  };
  // A blur of fists in front of the puncher.
  FX_PAINT.opm_fists = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    const ch = u.body.pts[J.CHEST], S = u.S, fl = q8.set(u.fx, 0, u.fz), rt = q7.set(-u.fz, 0, u.fx);
    for (let i = 0; i < 5; i++) {
      const p = q1.set(ch.x + fl.x * (16 + Math.random() * 14) * S + rt.x * (Math.random() - 0.5) * 16 * S, ch.y + (Math.random() - 0.6) * 12 * S, ch.z + fl.z * (16 + Math.random() * 14) * S + rt.z * (Math.random() - 0.5) * 16 * S);
      this.ball(this.ghostS, p, 3.4 * S, C(fx.color || '#ffffff'));
    }
  };
  // The Serious Punch: a column of wind tearing through the sky, and a ring of clouds blown apart.
  FX_PAINT.opm_skysplit = function (fx) {
    // Up and away into the sky, the way the clouds part over A-City.
    const k = 1 - fx.life / fx.max, fade = Math.min(1, fx.life / 1), rise = Math.min(1, k * 4);
    const start = q1.set(fx.x + fx.dx * 140, fx.y + 60, fx.z + fx.dz * 140);
    const end = q2.set(fx.x + fx.dx * 700, fx.y + 3200 * rise + 60, fx.z + fx.dz * 700);
    this.seg(this.gcyl, start, end, 22 * fade + 4, C('#fffbe6'));
    const D = q4.set(end.x - start.x, end.y - start.y, end.z - start.z).normalize(), X = q5.set(-fx.dz, 0, fx.dx);
    const Z = q6.crossVectors(X, D).normalize();
    for (let i = 0; i < 4; i++) {
      const t = 0.3 + i * 0.22, p = q3.set(lerp(start.x, end.x, t), lerp(start.y, end.y, t), lerp(start.z, end.z, t));
      const R0 = (60 + i * 50) * (0.3 + k) * fade;
      this.axes(this.gtorus, p, X, D, Z, R0, R0 * 0.2, R0, C('#ffffff'));
    }
    if (k < 0.15) this.ball(this.flash, q1.set(fx.x + fx.dx * 60, fx.y, fx.z + fx.dz * 60), 120 * (1 - k * 6), C('#fffbe6'));
  };
  // Saitama's off to the shops: a streak of dust toward his own side.
  FX_PAINT.opm_dash = function (fx) {
    const k = 1 - fx.life / fx.max, x1 = fx.x + fx.dx * 600 * k;
    this.seg(this.puff, q1.set(fx.x, 12, fx.z), q2.set(x1, 12, fx.z), 10 * (1 - k) + 2, C('#e8e0d0'));
  };
  FX_PAINT.opm_glow = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    const c = u.body.pts[J.CHEST], k = 1 - fx.life / fx.max, pulse = 0.8 + Math.sin(wtime() * (8 + 20 * k)) * 0.2;
    this.ball(this.flash, c, (16 + 8 * k) * u.S * pulse, C(fx.color || '#ffffff'));
  };
  FX_PAINT.opm_charge = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    const a = u.body.pts[J.LHAND], b = u.body.pts[J.RHAND], k = 1 - fx.life / fx.max;
    const m = q1.set((a.x + b.x) / 2 + u.fx * 6 * u.S, (a.y + b.y) / 2, (a.z + b.z) / 2 + u.fz * 6 * u.S);
    this.ball(this.gsph, m, (2 + 9 * k) * u.S, C('#ffffff'));
    this.ball(this.flash, m, (6 + 20 * k) * u.S, C(fx.color || '#ff8ad8'));
  };
  // Telekinesis: a green ring on the ground, a glow round everyone lifted, a squeeze on the crushed.
  FX_PAINT.opm_tk = function (fx) {
    const k = 1 - fx.life / fx.max, g = groundH(fx.x, fx.z) + 3, n = 30;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + k * 2, R0 = fx.r * (0.7 + k * 0.4), R1 = fx.r * 0.5;
      this.ball(this.gsph, q1.set(fx.x + Math.cos(a) * R0, g, fx.z + Math.sin(a) * R0), 2.4, C(PSY));
      if (i % 2) this.ball(this.gsph, q1.set(fx.x + Math.cos(-a) * R1, g + 40 * k, fx.z + Math.sin(-a) * R1), 1.8, C('#b8ffc8'));
    }
  };
  FX_PAINT.opm_lifted = function (fx) {
    for (const e of fx.list || []) {
      if (!e.alive) continue;
      const c = e.body.pts[J.CHEST];
      this.ball(this.flash, c, 14 * e.S, C(PSY));
    }
  };
  FX_PAINT.opm_barrier = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    const c = u.body.pts[J.PELVIS], fade = Math.min(1, fx.life / 0.4);
    this.ball(this.flash, c, fx.r * 0.55 * fade, C(fx.color || PSY));
    this.axes(this.gtorus, c, _X, _Y, _Z, fx.r * 0.6, fx.r * 0.05, fx.r * 0.6, C(fx.color || PSY));
  };
  FX_PAINT.opm_squeeze = function (fx) {
    const T = fx.T;
    if (!T || !T.alive) return;
    const c = T.body.pts[J.CHEST], k = fx.life / fx.max;
    for (let i = 0; i < 3; i++) this.axes(this.gtorus, q1.set(c.x, c.y + (i - 1) * 10 * T.S, c.z), _X, _Y, _Z, (8 + 10 * k) * T.S, 1.6 * T.S, (8 + 10 * k) * T.S, C(fx.color || PSY));
  };
  FX_PAINT.opm_whirl = function (fx) {
    const u = fx.u;
    if (!u) return;
    const c = u.body.pts[J.CHEST];
    for (const h of [-6, 4]) this.axes(this.gtorus, q1.set(c.x, c.y + h * u.S, c.z), _X, _Y, _Z, fx.r, fx.r * 0.08, fx.r, C(fx.color || '#ffffff'));
  };
  // Flowing Water: sweeping white-blue arcs in front.
  FX_PAINT.opm_flow = function (fx) {
    const k = 1 - fx.life / fx.max, R0 = 30 + 20 * k;
    for (let i = 0; i < 3; i++) {
      const a = -0.9 + i * 0.9 + k * 1.5, c = Math.cos(a), s = Math.sin(a);
      const dx = fx.fx * c - fx.fz * s, dz = fx.fz * c + fx.fx * s;
      this.seg(this.gcyl, q1.set(fx.x + dx * R0 * 0.5, fx.y + (i - 1) * 6, fx.z + dz * R0 * 0.5), q2.set(fx.x + dx * R0, fx.y + (i - 1) * 6 + 4, fx.z + dz * R0), 1.2, C(fx.color || '#bfe9ff'));
    }
  };
  // The Atomic Slash: a cloud of cuts in every direction.
  FX_PAINT.opm_slashes = function (fx) {
    const k = fx.life / fx.max;
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * TAU, b = Math.random() * TAU, R0 = fx.r * (0.3 + Math.random() * 0.7);
      const c = q1.set(fx.x + Math.cos(a) * R0 * 0.6, fx.y + 10 + Math.random() * 40, fx.z + Math.sin(a) * R0 * 0.6);
      const d = q2.set(Math.cos(b), (Math.random() - 0.5) * 1.5, Math.sin(b)).normalize();
      this.seg(this.gcyl, this.at(q3, c, d, -20 * k), this.at(q4, c, d, 20 * k), 0.6, C('#ffffff'));
    }
  };
  FX_PAINT.opm_streak = function (fx) {
    const k = fx.life / fx.max;
    this.seg(this.gcyl, q1.set(fx.x0, fx.y, fx.z0), q2.set(fx.x1, fx.y, fx.z1), 1.5 * k + 0.3, C(fx.color || '#ffffff'));
    this.seg(this.puff, q1, q2, 6 * k, C('#ffffff'));
  };
  // A bead of sweat on whoever King has stared down.
  FX_PAINT.opm_sweat = function (fx) {
    const T = fx.T;
    if (!T || !T.alive) return;
    const h = T.body.pts[J.HEAD], k = (wtime() * 1.5) % 1;
    this.axes(this.gsph, q1.set(h.x + 6 * T.S, h.y + (4 - k * 6) * T.S, h.z), _X, _Y, _Z, 1.4 * T.S, 2.2 * T.S, 1.4 * T.S, C('#9fd8ff'));
  };
  // The Elder Centipede tunnelling: a big moving mound of earth.
  FX_PAINT.opm_mound = function (fx) {
    const u = fx.u;
    if (!u || !u.alive || !u.burrow) return;
    const p = u.P, g = groundH(p.x, p.z), S = u.S;
    this.axes(this.dome, q1.set(p.x, g, p.z), _X, _Y, _Z, 22 * S * 0.6, (8 + Math.sin(wtime() * 9) * 2) * S * 0.6, 22 * S * 0.6, C('#7a5a3a'));
    for (let i = 0; i < 5; i++) this.ball(this.sph, q1.set(p.x + Math.cos(i * 1.3 + wtime() * 3) * 16 * S * 0.6, g + 2, p.z + Math.sin(i * 1.3 + wtime() * 3) * 16 * S * 0.6), 2.4 * S * 0.6, C('#5f4630'));
  };
})();
