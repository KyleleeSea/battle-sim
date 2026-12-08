'use strict';
// How Dragon Ball looks: orange gis and spiky hair (gold when they go Super Saiyan), Saiyan armour and scouters,
// Namekians, the Ginyu Force, Frieza's forms, Cell, Majin Buu, and the ki: Kamehamehas, Destructo Discs, the Spirit Bomb,
// Shenron. Visual only.

(() => {
  const V = () => new THREE.Vector3();
  const q1 = V(), q2 = V(), q3 = V(), q4 = V(), q5 = V(), q6 = V(), q7 = V(), q8 = V();
  const wtime = () => (typeof W !== 'undefined' && W && W.time) || performance.now() / 1000;
  const GI = '#f07a28', GI_BLUE = '#2f4fa8', HAIR = '#1c1a22', GOLD = '#ffe14a', PURPLE_GI = '#4a2f7a', NAMEK = '#6ab04a';
  const PLATE = '#f2efe6', PAD_Y = '#e8b830', PAD_B = '#7a5230', SUIT = '#2a3a8a', SUIT_D = '#2b2a3a', FUR = '#7a4a2a';
  const CELL = '#6ab04a', CELLJR = '#8ac0f0', BUU = '#f6a8c8', WHITE = '#f4f2ec';

  // painter.axes with the frame made right-handed: (r, up, f) is mirrored, which turns a shape inside out
  // (and hides a plate laid over the body). Every shape here is symmetric along Z, so flipping Z is free.
  const _flip = V();
  function ax(P, b, p, X, Y, Z, sx, sy, sz, c) {
    const det = X.x * (Y.y * Z.z - Y.z * Z.y) - X.y * (Y.x * Z.z - Y.z * Z.x) + X.z * (Y.x * Z.y - Y.y * Z.x);
    P.axes(b, p, X, Y, det < 0 ? _flip.set(-Z.x, -Z.y, -Z.z) : Z, sx, sy, sz, c);
  }

  // ---------- outfits ----------
  const ORANGE_GI = { torso: GI, limbs: 'skin', legs: GI, boot: GI_BLUE, belt: 'main' };
  const GOHAN_GI = { torso: PURPLE_GI, limbs: 'skin', legs: PURPLE_GI, boot: '#8a5a3a', belt: 'main' };
  const GINYU = { torso: SUIT_D, limbs: 'skin', legs: SUIT_D, hands: WHITE, boot: WHITE, belt: 'main' };
  const CELL_LOOK = { torso: 'skin', limbs: 'skin', legs: 'skin', hands: '#e0d0ec', head: '#e0d0ec', boot: PLATE, belt: 'main' };
  const TIEN = { torso: '#2f7a4a', limbs: 'skin', legs: '#2f7a4a', boot: '#1f1b22', belt: 'main' };
  Object.assign(LOOK, {
    db_goku: ORANGE_GI, db_gokussj: ORANGE_GI, db_krillin: ORANGE_GI, db_yamcha: ORANGE_GI,
    db_gohan: GOHAN_GI, db_gohan2: GOHAN_GI,
    db_piccolo: { torso: PURPLE_GI, limbs: 'skin', legs: PURPLE_GI, boot: '#8a5a3a', belt: 'main' },
    db_tien: TIEN, db_tienclone: TIEN,
    db_chiaotzu: { torso: '#2e8c7a', limbs: '#2e8c7a', legs: '#f2efe6', boot: '#1f1b22', belt: 'main' },
    db_roshi: { torso: '#f2a03a', limbs: 'skin', legs: '#e8dcb0', boot: '#c9a06a' },
    db_yajirobe: { torso: '#cfd8e0', limbs: '#cfd8e0', legs: '#6a5a4a', boot: '#3a2a22', belt: 'main' },
    db_satan: { torso: WHITE, limbs: 'skin', legs: WHITE, boot: '#1f1b22', belt: 'main' },
    db_a16: { torso: '#5a8a3a', limbs: '#2b2b30', legs: '#2b2b30', hands: '#2b2b30', boot: '#c8a060', belt: 'main' },
    db_bulma: { torso: '#f07ab0', limbs: 'skin', legs: 'skin', boot: '#f4f4f4', belt: 'main' },
    db_raditz: { torso: SUIT_D, limbs: 'skin', legs: SUIT_D, boot: PLATE, belt: 'main' },
    db_nappa: { torso: SUIT_D, limbs: 'skin', legs: '#2b3a6a', boot: PLATE, belt: 'main' },
    db_vegeta: { torso: SUIT, limbs: SUIT, legs: SUIT, hands: WHITE, boot: WHITE, belt: 'main' },
    db_saibaman: { torso: 'skin', limbs: 'skin', legs: 'skin', hands: 'skin', boot: 'skin', belt: 'main', noEyes: true },
    db_oozaru: { torso: 'skin', limbs: 'skin', legs: 'skin', hands: '#5a3420', boot: '#5a3420', belt: 'main', noEyes: true },
    db_frieza: { torso: '#3a3346', limbs: 'skin', legs: 'skin', shin: '#7a4ab0', hands: 'skin', boot: '#7a4ab0', belt: 'main' },
    db_frieza2: { torso: 'skin', limbs: 'skin', legs: 'skin', hands: 'skin', boot: 'skin' },
    db_ginyu: GINYU, db_recoome: GINYU, db_burter: GINYU, db_jeice: GINYU, db_guldo: GINYU,
    db_cell: CELL_LOOK, db_cell2: CELL_LOOK,
    db_celljr: { torso: 'skin', limbs: 'skin', legs: 'skin', hands: 'skin', head: '#e8f0fa', boot: PLATE, belt: 'main' },
    db_buu: { torso: 'skin', limbs: 'skin', legs: WHITE, hands: WHITE, boot: '#e8c040', belt: 'main' },
  });
  Object.assign(SKIN_OF, {
    db_piccolo: NAMEK, db_saibaman: '#5fae3a', db_oozaru: FUR, db_frieza: '#f4f0f8', db_frieza2: '#f4f0f8',
    db_ginyu: '#8a5ab8', db_burter: '#4a6ab8', db_jeice: '#d8504a', db_guldo: '#8ab04a',
    db_cell: CELL, db_cell2: CELL, db_celljr: CELLJR, db_buu: BUU, db_chiaotzu: '#fbf4f0',
  });

  // ---------- shared pieces ----------
  function hair(P, H, f, up, r, S, c, o = {}) {
    ax(P, P.dome, P.at(q1, H, up, (o.lift ?? 1.2) * S, f, -(o.back || 0) * S), r, up, f, (o.rx || 8.7) * S, (o.ry || 7.2) * S, (o.rz || o.rx || 8.7) * S, c);
  }
  // Spikes of hair (or horns) from the head: [forward, up, right, dirForward, dirUp, dirRight, radius, length].
  function spikes(P, H, f, up, r, S, list, c) {
    for (const [a, b, d, df, du, dr, rad, len] of list) P.spike(P.at(q1, H, f, a * S, up, b * S, r, d * S), P.at(q2, f, f, df - 1, up, du, r, dr).normalize(), rad * S, len * S, c);
  }
  const mouth = (P, H, f, up, r, S, w, hex, y = -3.6) => ax(P, P.box, P.at(q1, H, f, 7.4 * S, up, y * S), r, up, f, w * S, 0.5 * S, 0.6 * S, C(hex || PAL.ink));
  // Eyebrows: tilt > 0 frowns.
  function brows(P, H, f, up, r, S, tilt, hex) {
    for (const sd of [-1, 1]) {
      const p = P.at(q1, H, f, 7.4 * S, up, 2.4 * S, r, sd * 2.8 * S);
      ax(P, P.box, p, q2.copy(r).addScaledVector(up, -sd * tilt).normalize(), q3.copy(up).addScaledVector(r, sd * tilt).normalize(), f, 3.2 * S, 0.7 * S, 0.6 * S, C(hex || PAL.ink));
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
    const top = P.at(q5, ch, f, -6.6 * S * (u.t.fat || 1), up, 1 * S);
    const mid = P.at(q6, top, up, -len * 0.5 * S, f, -(1.5 + v * 5 + flap * 0.5) * S);
    const bot = P.at(q7, top, up, -len * S * (1 - v * 0.25), f, -(3 + v * 14 + flap) * S);
    for (const [a, b] of [[top, mid], [mid, bot]]) {
      const d = q8.set(b.x - a.x, b.y - a.y, b.z - a.z), L = d.length() || 1;
      d.multiplyScalar(1 / L);
      const n = q3.crossVectors(r, d).normalize();
      ax(P, P.box, q2.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), r, d, n, w * S * (u.t.fat || 1), L + 1 * S, 0.8 * S, c);
    }
  }
  const eyes = (P, H, f, up, r, S, hex, rad = 0.8, glow = true) => {
    for (const sd of [-1, 1]) P.ball(glow ? P.gsph : P.sph, P.at(q1, H, f, 8 * S, up, -0.1 * S, r, sd * 2.7 * S), rad * S, C(hex));
  };
  // A Saiyan's tail, wrapped round the waist the way they wear it in a fight.
  function wrappedTail(P, u, f, up, r, S, col) {
    const pe = u.body.pts[J.PELVIS], R0 = 7.4 * S * (u.t.fat || 1), c = col(FUR);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU;
      P.ball(P.sph, P.at(q1, pe, f, Math.cos(a) * R0, r, Math.sin(a) * R0, up, (3.4 + Math.sin(a * 2) * 0.4) * S), 1.8 * S, c);
    }
    P.ball(P.sph, P.at(q1, pe, f, -R0 - 1 * S, r, 2 * S, up, 1.5 * S), 2 * S, c);
  }
  // A tail hanging out behind (Frieza, a Great Ape), curling up at the tip and swaying.
  function longTail(P, u, f, up, r, S, c, rad, len, tip) {
    const pe = u.body.pts[J.PELVIS], t = wtime() * 2.4 + u.id, n = 9;
    for (let i = 0; i <= n; i++) {
      const s = i / n, sway = Math.sin(t + s * 3) * len * 0.14 * s;
      const p = P.at(i % 2 ? q5 : q6, pe, f, -(5 + s * len) * S, up, (-2 - s * len * 0.42 + s * s * s * len * 0.55) * S, r, sway * S);
      const R0 = rad * (1 - 0.45 * s) * S, cc = tip && i === n ? tip : c;
      P.ball(P.sph, p, R0, cc);
      if (i) P.seg(P.cyl, i % 2 ? q6 : q5, p, R0, cc);
    }
  }
  // Saiyan battle armour: the chest plate, its lower flaps, and the shoulder pads.
  function armour(P, u, f, up, r, S, col, plate, pad, o = {}) {
    const B = u.body.pts, ch = B[J.CHEST], fat = u.t.fat || 1;
    if (u.armorOff) {
      // Smashed: just a ragged rim left on the chest.
      P.seg(P.cyl, P.at(q1, ch, up, -3 * S), P.at(q2, ch, up, -5 * S), 7.3 * S * fat, col(plate));
      return;
    }
    ax(P, P.sph, P.at(q1, ch, up, -0.6 * S, f, 0.4 * S), r, up, f, 7.9 * S * fat, 8.2 * S, 7.7 * S * fat, col(plate));
    P.seg(P.cyl, P.at(q1, ch, up, -5 * S), P.at(q2, ch, up, -9.5 * S), 7.5 * S * fat, col(o.rim || plate));
    if (!pad) return;
    for (const sd of [-1, 1]) {
      const sh = P.at(q3, ch, r, sd * 8.2 * S * fat, up, 1.4 * S);
      ax(P, P.box, sh, q5.copy(r).addScaledVector(up, -0.5 * sd).normalize(), q6.copy(up).addScaledVector(r, 0.5 * sd).normalize(), f, 7.6 * S, 1.5 * S, 8 * S, col(pad));
    }
  }
  // The Ginyu Force's armour: a white chest plate with a strap over one shoulder.
  function ginyuArmour(P, u, f, up, r, S, col) {
    armour(P, u, f, up, r, S, col, PLATE, null);
    if (u.armorOff) return;
    const ch = u.body.pts[J.CHEST], fat = u.t.fat || 1;
    for (const sd of [-1, 1]) ax(P, P.box, P.at(q1, ch, r, sd * 6.2 * S * fat, up, 5.4 * S), r, up, f, 3.4 * S, 2 * S, 9 * S, col(sd > 0 ? PAD_Y : PLATE));
    ax(P, P.box, P.at(q1, ch, f, 7.6 * S * fat, up, -2 * S), r, up, f, 9 * S * fat, 0.8 * S, 0.6 * S, col('#c8c0b0'));
  }
  // A scouter: earpiece over the left ear, a tinted lens over the left eye. Gone once it has blown up.
  function scouter(P, H, f, up, r, S, lens, col) {
    ax(P, P.box, P.at(q1, H, r, -8.2 * S, up, 0.6 * S), r, up, f, 2 * S, 5 * S, 4 * S, col('#e8e4dc'));
    P.seg(P.cyl, P.at(q1, H, r, -8.3 * S, up, 1.6 * S, f, 1 * S), P.at(q2, H, r, -6.2 * S, f, 7.6 * S, up, 1.6 * S), 0.45 * S, col('#e8e4dc'));
    ax(P, P.puff, P.at(q1, H, f, 8.6 * S, up, 0.4 * S, r, -2.9 * S), r, up, f, 2.8 * S, 2.4 * S, 0.5 * S, C(lens));
    ax(P, P.gsph, P.at(q1, H, f, 8.4 * S, up, 1.4 * S, r, -3.8 * S), r, up, f, 0.5 * S, 0.5 * S, 0.3 * S, C(lens));
  }
  // An orange gi's trimmings: the blue undershirt at the neck and sleeves, wristbands, the school symbol front and back.
  function gi(P, u, f, up, r, S, col, o) {
    const B = u.body.pts, ch = B[J.CHEST], fat = u.t.fat || 1;
    if (o.under) {
      ax(P, P.sph, P.at(q1, ch, f, 4.4 * S * fat, up, 3.2 * S), r, up, f, 3.4 * S, 2.6 * S, 2.6 * S, col(o.under));
      for (const sd of [-1, 1]) band(P, shoulder(P, u, f, up, r, S, sd), B[sd < 0 ? J.LELB : J.RELB], 0, 0.38, 3.5 * S, col(o.under));
    }
    if (o.wrist) for (const sd of [-1, 1]) band(P, B[sd < 0 ? J.LELB : J.RELB], B[sd < 0 ? J.LHAND : J.RHAND], 0.66, 0.94, 3.1 * S, col(o.wrist));
    if (o.kanji) {
      const p = P.at(q3, ch, f, 6.6 * S * fat, up, 0.6 * S, r, -3.2 * S);
      ax(P, P.sph, p, r, up, f, 2.4 * S, 2.4 * S, 0.9 * S, col(WHITE));
      ax(P, P.box, P.at(q1, p, f, 0.8 * S), r, up, f, 1.4 * S, 1.8 * S, 0.3 * S, C(PAL.ink));
      const b = P.at(q3, ch, f, -6.9 * S * fat, up, -1 * S);
      ax(P, P.sph, b, r, up, f, 3.8 * S, 3.8 * S, 0.9 * S, col(WHITE));
      ax(P, P.box, P.at(q1, b, f, -0.8 * S), r, up, f, 2.2 * S, 2.8 * S, 0.3 * S, C(PAL.ink));
    }
  }
  // Ki flaring up all round a fighter: tongues of light and sparks rising.
  function aura(P, u, hex, k, big) {
    if (!u.alive || u.vanished || u.burrow) return;
    const pe = u.body.pts[J.PELVIS], S = u.S * (big ? 1.25 : 1), t = wtime() * 9 + u.id * 1.7, c = C(hex);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + t * 0.12, fl = 0.75 + 0.25 * Math.sin(t + i * 2.3);
      ax(P, P.puff, q1.set(pe.x + Math.cos(a) * 12 * S, pe.y + (5 + 9 * fl) * S, pe.z + Math.sin(a) * 12 * S), _X, _Y, _Z, 3.4 * S * k, 21 * S * fl * k, 3.4 * S * k, c);
    }
    for (let i = 0; i < 3; i++) {
      const ph = (wtime() * 1.6 + i / 3 + u.id * 0.37) % 1, a = i * 2.1 + u.id;
      P.ball(P.gsph, q1.set(pe.x + Math.cos(a) * 12 * S, pe.y - 10 * S + ph * 50 * S, pe.z + Math.sin(a) * 12 * S), 0.9 * S * (1 - ph) * k + 0.1, c);
    }
    if (!big) return;
    // Powering up: stones lift off the ground around his feet.
    const g = groundH(pe.x, pe.z);
    for (let i = 0; i < 5; i++) {
      const ph = (wtime() * 0.7 + i / 5 + u.id * 0.13) % 1, a = i * 1.3 + u.id;
      const s = (1.4 + (i % 2)) * u.S;
      ax(P, P.box, q1.set(pe.x + Math.cos(a) * 20 * u.S, g + s + ph * 40 * u.S, pe.z + Math.sin(a) * 20 * u.S), _X, _Y, _Z, s * 2, s * 1.4, s * 1.8, C('#8a7a6a'));
    }
  }
  // Crackling electricity round a Super Saiyan 2 (or Cell come back).
  function lightning(P, u, hex, n) {
    if (!u.alive) return;
    const c = u.body.pts[J.CHEST], S = u.S;
    for (let i = 0; i < n; i++) {
      if (Math.random() < 0.45) continue;
      let x = c.x + (Math.random() - 0.5) * 22 * S, y = c.y + (Math.random() - 0.6) * 34 * S, z = c.z + (Math.random() - 0.5) * 22 * S;
      for (let k = 0; k < 3; k++) {
        const nx = x + (Math.random() - 0.5) * 8 * S, ny = y + (Math.random() - 0.5) * 8 * S, nz = z + (Math.random() - 0.5) * 8 * S;
        P.seg(P.gcyl, q1.set(x, y, z), q2.set(nx, ny, nz), 0.3 * S, C(hex));
        x = nx; y = ny; z = nz;
      }
    }
  }
  // Where a beam leaves the body (the same spots dragonball.js fires from).
  function spot(u, where, out) {
    const B = u.body.pts, S = u.S;
    if (where === 'head') { const h = B[J.HEAD]; return out.set(h.x + u.fx * 8 * S, h.y - 3 * S, h.z + u.fz * 8 * S); }
    if (where === 'finger') { const h = B[J.RHAND]; return out.set(h.x + u.fx * 4 * S, h.y, h.z + u.fz * 4 * S); }
    if (where === 'chest') { const c = B[J.CHEST]; return out.set(c.x + u.fx * 10 * S, c.y, c.z + u.fz * 10 * S); }
    const a = B[J.LHAND], b = B[J.RHAND];
    return out.set((a.x + b.x) / 2 + u.fx * 5 * S, (a.y + b.y) / 2, (a.z + b.z) / 2 + u.fz * 5 * S);
  }
  // A Dragon Ball: an orange glass ball with red stars.
  function dragonBall(P, p, R0) {
    P.ball(P.sph, p, R0, C('#ffa030'));
    P.ball(P.gsph, q8.set(p.x, p.y + R0 * 0.55, p.z), R0 * 0.32, C('#e0303a'));
  }
  // A Destructo Disc: a flat ring of ki with a serrated, spinning edge.
  function disc(P, p, R0, hex) {
    ax(P, P.gsph, p, _X, _Y, _Z, R0, R0 * 0.08 + 0.4, R0, C('#fff7c0'));
    ax(P, P.gtorus, p, _X, _Y, _Z, R0, R0 * 0.8, R0, C(hex || '#ffe14a'));
    const a0 = wtime() * 25;
    for (let i = 0; i < 10; i++) {
      const a = a0 + i / 10 * TAU;
      P.ball(P.gsph, q8.set(p.x + Math.cos(a) * R0 * 1.12, p.y, p.z + Math.sin(a) * R0 * 1.12), R0 * 0.1 + 0.3, C(hex || '#ffe14a'));
    }
  }
  // Master Roshi's rice cooker (an electric jar), lid off while the wave is going, sealed with a charm after.
  function cooker(P, x, z, sealed, fade = 1) {
    const g = groundH(x, z);
    P.seg(P.cyl, q1.set(x, g, z), q2.set(x, g + 9 * fade, z), 6, C('#f2efe6'));
    P.seg(P.cyl, q1.set(x, g + 9 * fade, z), q2.set(x, g + 10 * fade, z), 6.4, C('#bdb6aa'));
    ax(P, P.box, q1.set(x + 5.6, g + 4 * fade, z), _X, _Y, _Z, 1.4, 3, 3, C('#d84a3a'));
    if (!sealed) return;
    ax(P, P.dome, q1.set(x, g + 10 * fade, z), _X, _Y, _Z, 6, 2.6, 6, C('#e8e4dc'));
    P.ball(P.sph, q1.set(x, g + 13, z), 1.2, C('#5a5a66'));
    ax(P, P.box, q1.set(x, g + 12, z), _X, _Y, _Z, 2.4, 0.6, 14, C('#f6eccc'));
    ax(P, P.box, q1.set(x, g + 12.4, z), _X, _Y, _Z, 0.8, 0.3, 10, C('#c0302a'));
  }

  // ---------- the Z Fighters ----------
  const GOKU_HAIR = [[5, 5, -3, 0.9, -0.5, -0.3, 1.8, 6], [6, 6, 0, 1, -0.3, 0, 2, 6], [5, 5, 3, 0.9, -0.5, 0.4, 1.8, 6],
    [0, 7, 0, 0.1, 1, 0, 2.6, 7], [-2, 7, -3, -0.3, 1, -0.5, 2.4, 7], [-2, 7, 3, -0.3, 1, 0.5, 2.4, 7],
    [0, 3, -7, 0, 0.3, -1, 2.4, 7], [0, 3, 7, 0, 0.3, 1, 2.4, 7], [-3, 5, -6, -0.4, 0.5, -1, 2.4, 8], [-3, 5, 6, -0.4, 0.5, 1, 2.4, 8],
    [-6, 3, 0, -1, 0.2, 0, 3, 9], [-6, 0, -3, -1, -0.2, -0.4, 2.6, 8], [-6, 0, 3, -1, -0.2, 0.4, 2.6, 8], [-5, 6, 0, -0.8, 0.8, 0, 2.6, 8]];
  const SSJ_HAIR = [[3, 6, 0, 0.3, 1, 0, 2.6, 11], [0, 7, -3, -0.1, 1, -0.3, 2.6, 12], [0, 7, 3, -0.1, 1, 0.3, 2.6, 12],
    [-3, 6, -5, -0.4, 1, -0.6, 2.4, 11], [-3, 6, 5, -0.4, 1, 0.6, 2.4, 11], [-5, 4, 0, -0.7, 0.8, 0, 2.8, 11],
    [-6, 1, -4, -0.8, 0.5, -0.5, 2.4, 9], [-6, 1, 4, -0.8, 0.5, 0.5, 2.4, 9], [0, 3, -7, 0, 0.6, -1, 2.2, 7], [0, 3, 7, 0, 0.6, 1, 2.2, 7],
    [6, 5, -2, 1, -0.6, -0.3, 1.5, 5], [6, 5, 2, 1, -0.6, 0.3, 1.5, 5]];
  const SSJ2_EXTRA = [[1, 7, -5, -0.1, 1, -0.6, 2, 12], [1, 7, 5, -0.1, 1, 0.6, 2, 12], [-4, 7, 0, -0.5, 1, 0, 2.4, 13]];
  function superSaiyan(P, u, H, f, up, r, S, col, level, bang) {
    const gold = col(GOLD);
    hair(P, H, f, up, r, S, gold, { ry: 7.4 });
    spikes(P, H, f, up, r, S, SSJ_HAIR, gold);
    if (level > 1) spikes(P, H, f, up, r, S, SSJ2_EXTRA, gold);
    if (bang) spikes(P, H, f, up, r, S, [[6.6, 5, 1.6, 0.6, -1, 0.15, 1.2, 8]], gold);
    brows(P, H, f, up, r, S, 0.35, '#c8a020');
    if (!u.alive) return;
    eyes(P, H, f, up, r, S, '#2fd0c0', 0.8);
    aura(P, u, GOLD, level > 1 ? 0.75 : 0.55);
    if (level > 1) lightning(P, u, '#bff4ff', 3);
  }
  HATS.db_goku = function (u, H, f, up, r, S, team, col) {
    if (u.t.ssj) superSaiyan(this, u, H, f, up, r, S, col, 1);
    else {
      hair(this, H, f, up, r, S, col(HAIR), { ry: 7.4 });
      spikes(this, H, f, up, r, S, GOKU_HAIR, col(HAIR));
      mouth(this, H, f, up, r, S, 2, '#8a5040');
    }
    gi(this, u, f, up, r, S, col, { under: GI_BLUE, wrist: GI_BLUE, kanji: true });
  };
  HATS.db_gohan = function (u, H, f, up, r, S, team, col) {
    // Cell Games Gohan: Piccolo's purple gi, his own Super Saiyan hair with the one bang; at SSJ2, spikier and crackling.
    superSaiyan(this, u, H, f, up, r, S, col, u.t.ssj === 2 ? 2 : 1, true);
    gi(this, u, f, up, r, S, col, { wrist: '#c0302a' });
    // His gi is sleeveless with a white collar.
    const ch = u.body.pts[J.CHEST];
    ax(this, this.box, this.at(q1, ch, f, 4.4 * S, up, 3.4 * S), r, up, f, 6 * S, 1.2 * S, 2.4 * S, col(WHITE));
  };
  HATS.db_piccolo = function (u, H, f, up, r, S, team, col) {
    // The turban, two antennae, pointed ears, a scowl; a heavy white cape on broad shoulder pads; pink muscle on the arms.
    this.seg(this.cyl, this.at(q1, H, up, 1.4 * S), this.at(q2, H, up, 4.6 * S), 8.7 * S, col('#e2ddd2'));
    ax(this, this.sph, this.at(q1, H, up, 5.4 * S, f, -0.4 * S), r, up, f, 8.9 * S, 5.6 * S, 8.9 * S, col(WHITE));
    ax(this, this.sph, this.at(q1, H, up, 10.4 * S, f, -0.4 * S), r, up, f, 4.4 * S, 2.6 * S, 4.4 * S, col('#6a3aa8'));
    for (const sd of [-1, 1]) {
      this.seg(this.cyl, this.at(q1, H, f, 6.6 * S, up, 4.4 * S, r, sd * 2 * S), this.at(q2, H, f, 9.6 * S, up, 12.5 * S, r, sd * 4.4 * S), 0.45 * S, col(NAMEK));
      this.spike(this.at(q1, H, r, sd * 7.6 * S, up, 0.5 * S), q2.copy(r).multiplyScalar(sd).addScaledVector(up, 0.55).addScaledVector(f, -0.35).normalize(), 1.7 * S, 5.4 * S, col(NAMEK));
    }
    brows(this, H, f, up, r, S, 0.45);
    const B = u.body.pts, pink = col('#d87a8a');
    for (const sd of [-1, 1]) {
      const el = B[sd < 0 ? J.LELB : J.RELB], hn = B[sd < 0 ? J.LHAND : J.RHAND];
      band(this, shoulder(this, u, f, up, r, S, sd), el, 0.4, 0.75, 3.2 * S, pink);
      band(this, el, hn, 0.15, 0.45, 2.95 * S, pink);
      band(this, el, hn, 0.68, 0.94, 3.1 * S, col('#c0302a'));
    }
    cape(this, u, f, up, r, S, col(WHITE), 36, 17);
    for (const sd of [-1, 1]) ax(this, this.dome, this.at(q1, shoulder(this, u, f, up, r, S, sd), up, 1.6 * S), r, up, f, 6 * S, 4.4 * S, 6.6 * S, col(WHITE));
  };
  HATS.db_krillin = function (u, H, f, up, r, S, team, col) {
    // Bald, with six incense marks on the forehead.
    this.ball(this.gsph, this.at(q1, H, up, 6.6 * S, f, 2 * S, r, 2 * S), 1.1 * S, C('#fffaf0'));
    for (let i = 0; i < 6; i++) {
      const y = i < 3 ? 4.2 : 5.7, x = (i % 3 - 1) * 2.1, fw = Math.sqrt(Math.max(0, 64 - y * y - x * x)) + 0.1;
      this.ball(this.sph, this.at(q1, H, f, fw * S, up, y * S, r, x * S), 0.5 * S, C('#4a3a32'));
    }
    mouth(this, H, f, up, r, S, 2.2, '#8a5040');
    gi(this, u, f, up, r, S, col, { under: GI_BLUE, wrist: GI_BLUE, kanji: true });
  };
  HATS.db_yamcha = function (u, H, f, up, r, S, team, col) {
    // Short black hair, a scar over one eye and an X on the other cheek.
    hair(this, H, f, up, r, S, col(HAIR), { ry: 6.6 });
    spikes(this, H, f, up, r, S, [[5, 5, -2, 1, -0.4, -0.2, 1.8, 4], [5, 5, 2, 1, -0.4, 0.3, 1.8, 4], [-4, 5, 0, -1, 0.3, 0, 2.6, 6], [-1, 7, -3, -0.3, 1, -0.5, 2, 5], [-1, 7, 3, -0.3, 1, 0.5, 2, 5]], col(HAIR));
    const scar = C('#b0605a');
    ax(this, this.box, this.at(q1, H, f, 7.8 * S, up, 0.4 * S, r, -2.8 * S), up, r, f, 4.6 * S, 0.4 * S, 0.4 * S, scar);
    for (const sd of [-1, 1]) ax(this, this.box, this.at(q1, H, f, 7.4 * S, up, -2.6 * S, r, 3.2 * S), q2.copy(r).addScaledVector(up, sd).normalize(), q3.copy(up).addScaledVector(r, -sd).normalize(), f, 2.8 * S, 0.35 * S, 0.4 * S, scar);
    mouth(this, H, f, up, r, S, 2, '#8a5040');
    gi(this, u, f, up, r, S, col, { under: GI_BLUE, wrist: GI_BLUE, kanji: true });
  };
  HATS.db_tien = function (u, H, f, up, r, S, team, col) {
    // Bald, a third eye in the forehead, red wristbands.
    this.ball(this.gsph, this.at(q1, H, up, 6.6 * S, f, 2 * S, r, 2 * S), 1.1 * S, C('#fffaf0'));
    const p = this.at(q3, H, f, 7.3 * S, up, 3.8 * S);
    ax(this, this.sph, p, r, up, f, 1.3 * S, 1.9 * S, 0.7 * S, C(WHITE));
    this.ball(this.sph, this.at(q1, p, f, 0.5 * S), 0.7 * S, C(PAL.ink));
    brows(this, H, f, up, r, S, 0.3);
    const B = u.body.pts;
    for (const sd of [-1, 1]) band(this, B[sd < 0 ? J.LELB : J.RELB], B[sd < 0 ? J.LHAND : J.RHAND], 0.66, 0.94, 3.1 * S, col('#c0302a'));
    if (u.key === 'db_tienclone' && u.alive && u.dbLife < 1.5) this.ball(this.puff, u.body.pts[J.CHEST], 14 * S * (1.5 - u.dbLife), C('#ffffff'));
  };
  HATS.db_chiaotzu = function (u, H, f, up, r, S, team, col) {
    // A round white face with red cheeks, and one strand of hair.
    for (const sd of [-1, 1]) ax(this, this.sph, this.at(q1, H, f, 7 * S, up, -2.2 * S, r, sd * 4.4 * S), r, up, f, 1.7 * S, 1.5 * S, 0.7 * S, C('#ff7a8a'));
    this.seg(this.cyl, this.at(q1, H, up, 7.6 * S), this.at(q2, H, up, 13 * S, f, 2 * S), 0.35 * S, col(HAIR));
    mouth(this, H, f, up, r, S, 1.6, '#c04a4a');
    if (u.alive && (u.casting > 0 || u.dbLatch)) for (const hn of [u.body.pts[J.RHAND], u.body.pts[J.LHAND]]) this.ball(this.gsph, hn, 2 * S, C('#9fe8ff'));
  };
  HATS.db_roshi = function (u, H, f, up, r, S, team, col) {
    // Bald, sunglasses, a long white beard; the turtle shell on his back; a Hawaiian shirt printed with flowers in his side's colour.
    const B = u.body.pts, ch = B[J.CHEST], pe = B[J.PELVIS];
    if (u.buff > 0) {
      // MAX POWER: the shirt is gone and he's twice the size.
      const skin = col(PAL.skin);
      this.seg(this.cyl, pe, ch, 8.6 * S, skin);
      this.ball(this.sph, ch, 9 * S, skin);
      for (const sd of [-1, 1]) {
        const sh = this.at(q3, ch, r, sd * 8.4 * S, up, -1.6 * S), el = B[sd < 0 ? J.LELB : J.RELB], hn = B[sd < 0 ? J.LHAND : J.RHAND];
        this.ball(this.sph, sh, 5.4 * S, skin);
        this.seg(this.cyl, sh, el, 4.6 * S, skin); this.seg(this.cyl, el, hn, 4 * S, skin);
      }
      this.ball(this.sph, pe, 7.4 * S, col('#e8dcb0'));
    } else {
      for (let i = 0; i < 6; i++) {
        const t = 0.25 + (i % 3) * 0.28, sd = i < 3 ? -1 : 1;
        this.ball(this.sph, q1.set(pe.x + (ch.x - pe.x) * t + f.x * 6.9 * S + r.x * sd * 3 * S, pe.y + (ch.y - pe.y) * t + f.y * 6.9 * S + r.y * sd * 3 * S, pe.z + (ch.z - pe.z) * t + f.z * 6.9 * S + r.z * sd * 3 * S), 1.3 * S, col(i % 2 ? team.main : team.light));
      }
    }
    this.ball(this.gsph, this.at(q1, H, up, 6.6 * S, f, 2 * S, r, 2 * S), 1.1 * S, C('#fffaf0'));
    for (const sd of [-1, 1]) ax(this, this.box, this.at(q1, H, f, 7.8 * S, up, 0.2 * S, r, sd * 2.8 * S), r, up, f, 3.2 * S, 2 * S, 0.6 * S, C('#1f1b22'));
    ax(this, this.box, this.at(q1, H, f, 8 * S, up, 0.6 * S), r, up, f, 8 * S, 0.5 * S, 0.5 * S, C('#1f1b22'));
    for (const sd of [-1, 1]) ax(this, this.box, this.at(q1, H, f, 7.8 * S, up, -2.4 * S, r, sd * 2.2 * S), q2.copy(r).addScaledVector(up, -sd * 0.5).normalize(), q3.copy(up).addScaledVector(r, sd * 0.5).normalize(), f, 3.6 * S, 1.2 * S, 1 * S, C(WHITE));
    ax(this, this.sph, this.at(q1, H, f, 5.8 * S, up, -8 * S), r, up, f, 4.2 * S, 8.5 * S, 3 * S, C(WHITE));
    // The shell.
    const back = this.at(q3, ch, f, -6.6 * S * (u.buff > 0 ? 1.25 : 1), up, -4 * S), bk = q2.copy(f).negate();
    ax(this, this.dome, back, r, bk, up, 10 * S, 5.5 * S, 12 * S, col('#4a8a3a'));
    ax(this, this.torus, back, r, bk, up, 10.4 * S, 4 * S, 12.4 * S, col('#e8d08a'));
    for (const [a, b] of [[0, 2], [-4, -3], [4, -3], [0, -7]]) ax(this, this.sph, this.at(q1, back, bk, 4.4 * S, r, a * S, up, b * S), r, up, bk, 2.4 * S, 2.4 * S, 0.8 * S, col('#2f6a2a'));
  };
  HATS.db_yajirobe = function (u, H, f, up, r, S, team, col) {
    // A shaggy mop of black hair, a round face; a pouch of senzu beans at his hip.
    hair(this, H, f, up, r, S, col(HAIR), { ry: 7.4, rx: 9.2 });
    spikes(this, H, f, up, r, S, [[5, 4, -3, 1, -0.7, -0.2, 2, 4], [6, 4, 0, 1, -0.8, 0, 2, 4], [5, 4, 3, 1, -0.7, 0.2, 2, 4], [-5, 2, -5, -0.6, -0.5, -0.6, 2.4, 5], [-5, 2, 5, -0.6, -0.5, 0.6, 2.4, 5], [-6, 0, 0, -1, -0.6, 0, 2.6, 6], [-1, 7.5, 0, -0.2, 1, 0, 2, 5]], col(HAIR));
    mouth(this, H, f, up, r, S, 2.4, '#8a5040', -4);
    const pe = u.body.pts[J.PELVIS], fat = u.t.fat || 1;
    ax(this, this.sph, this.at(q1, pe, r, 7.6 * S * fat, up, -1 * S, f, 2 * S), r, up, f, 2.4 * S, 3 * S, 2.4 * S, col('#8a6a45'));
    if (u.dbBeans == null || u.dbBeans > 0) this.ball(this.sph, this.at(q1, pe, r, 7.8 * S * fat, up, 2 * S, f, 2 * S), 0.9 * S, C('#7fc04a'));
  };
  HATS.db_satan = function (u, H, f, up, r, S, team, col) {
    // The afro, the moustache, the eyebrows; the champion's belt with its big gold buckle.
    const afro = col('#1f1814');
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * TAU, c = Math.cos(a), s = Math.sin(a);
      if (c > 0.6) continue;
      this.ball(this.sph, this.at(q1, H, f, c * 6.5 * S - 1 * S, r, s * 7.5 * S, up, (5 + (i % 2) * 1.5) * S), 4.2 * S, afro);
    }
    this.ball(this.sph, this.at(q1, H, up, 8 * S, f, -1 * S), 5.4 * S, afro);
    brows(this, H, f, up, r, S, -0.2, '#1f1814');
    for (const sd of [-1, 1]) ax(this, this.box, this.at(q1, H, f, 7.8 * S, up, -2.6 * S, r, sd * 2 * S), q2.copy(r).addScaledVector(up, -sd * 0.35).normalize(), up, f, 3.6 * S, 1.4 * S, 1.2 * S, C('#1f1814'));
    ax(this, this.box, this.at(q1, H, f, 7.2 * S, up, -5 * S), r, up, f, 5 * S, 2.2 * S, 1.6 * S, col(PAL.skin));
    const pe = u.body.pts[J.PELVIS];
    ax(this, this.box, this.at(q1, pe, f, 7.2 * S, up, 1 * S), r, up, f, 6 * S, 4 * S, 1 * S, col(PAL.gold));
    this.ball(this.gsph, this.at(q1, pe, f, 7.9 * S, up, 1 * S), 1.2 * S, C('#fff3a0'));
    if (u.alive && u.casting > 0 && u.castPose === 'db_victory') this.spike(this.at(q1, u.body.pts[J.RHAND], up, 2 * S), up, 0.9 * S, 4 * S, col(PAL.skin));
  };
  HATS.db_a16 = function (u, H, f, up, r, S, team, col) {
    // A red mohawk, a gentle face; green armour on the shoulders. Firing Hell's Flash, his hands come off: cannons.
    spikes(this, H, f, up, r, S, [[5, 6, 0, 0.6, 1, 0, 2.2, 5], [2, 7.5, 0, 0.2, 1, 0, 2.6, 6], [-1.5, 7.8, 0, -0.2, 1, 0, 2.6, 6], [-5, 6, 0, -0.6, 1, 0, 2.4, 5], [-7, 3, 0, -1, 0.6, 0, 2, 4]], col('#d8402a'));
    hair(this, H, f, up, r, S, col('#d8402a'), { rx: 3.2, rz: 8.4, ry: 7.6 });
    if (u.alive) eyes(this, H, f, up, r, S, '#5aa8ff', 0.6);
    for (const sd of [-1, 1]) ax(this, this.dome, this.at(q1, shoulder(this, u, f, up, r, S, sd), up, 1.4 * S), r, up, f, 5.6 * S, 4 * S, 6 * S, col('#5a8a3a'));
    const B = u.body.pts;
    for (const sd of [-1, 1]) band(this, B[sd < 0 ? J.LELB : J.RELB], B[sd < 0 ? J.LHAND : J.RHAND], 0.1, 0.55, 3.1 * S, col('#5a8a3a'));
    if (u.alive && u.casting > 0 && u.castSk && u.castSk.id === 'db_beam') {
      for (const sd of [-1, 1]) {
        const el = B[sd < 0 ? J.LELB : J.RELB], hn = B[sd < 0 ? J.LHAND : J.RHAND];
        band(this, el, hn, 0.6, 1.08, 2.4 * S, C('#5d6570'));
        this.ball(this.gsph, hn, 2.2 * S * (0.8 + Math.random() * 0.4), C('#ffb347'));
      }
    }
  };
  HATS.db_bulma = function (u, H, f, up, r, S, team, col) {
    // Teal hair; the Dragon Radar in her hands while she looks; the Dragon Balls she's found, circling her.
    const teal = col('#3ab8c8');
    hair(this, H, f, up, r, S, teal, { ry: 7.6, rx: 9 });
    ax(this, this.sph, this.at(q1, H, f, -4 * S, up, -2 * S), r, up, f, 8 * S, 7 * S, 5 * S, teal);
    for (const sd of [-1, 1]) ax(this, this.sph, this.at(q1, H, r, sd * 6.6 * S, up, -3 * S, f, 1 * S), r, up, f, 2.6 * S, 5 * S, 4 * S, teal);
    ax(this, this.box, this.at(q1, H, f, 7.8 * S, up, 4.2 * S), r, up, f, 8 * S, 2 * S, 1 * S, teal);
    mouth(this, H, f, up, r, S, 1.8, '#c04a4a');
    if (!u.alive) return;
    const B = u.body.pts;
    if (u.casting > 0 && u.castPose === 'db_radar') {
      const a = B[J.LHAND], b = B[J.RHAND], m = q3.set((a.x + b.x) / 2 + f.x * 2 * S, (a.y + b.y) / 2 + 2 * S, (a.z + b.z) / 2 + f.z * 2 * S);
      ax(this, this.sph, m, r, f, up, 4.4 * S, 1.6 * S, 4.4 * S, C(WHITE));
      ax(this, this.gsph, this.at(q1, m, up, 0.7 * S, f, -0.6 * S), r, f, up, 3.2 * S, 0.8 * S, 3.2 * S, C('#5fe08a'));
      if (Math.sin(wtime() * 12) > 0) this.ball(this.gsph, this.at(q1, m, up, 1.4 * S, r, 1.2 * S, f, -0.6 * S), 0.6 * S, C('#ff4a3a'));
    }
    const n = u.dbBalls || 0, pe = B[J.PELVIS], t = wtime() * 1.6 + u.id;
    for (let i = 0; i < n; i++) {
      const a = t + i / 7 * TAU;
      dragonBall(this, q3.set(pe.x + Math.cos(a) * 16 * S, pe.y + 6 * S + Math.sin(t * 2 + i) * 2 * S, pe.z + Math.sin(a) * 16 * S), 2 * S);
    }
  };

  // ---------- the Saiyans ----------
  HATS.db_raditz = function (u, H, f, up, r, S, team, col) {
    // A mane of black hair right down to the backs of his knees, a headband in his side's colour, a scouter, armour, his tail.
    const black = col(HAIR);
    hair(this, H, f, up, r, S, black, { ry: 7.4, rx: 9 });
    spikes(this, H, f, up, r, S, [[4, 6, -3, 0.6, 1, -0.4, 2.2, 6], [5, 6, 0, 0.6, 1, 0, 2.4, 7], [4, 6, 3, 0.6, 1, 0.4, 2.2, 6], [0, 7, -5, 0, 1, -0.7, 2.4, 7], [0, 7, 5, 0, 1, 0.7, 2.4, 7]], black);
    const pe = u.body.pts[J.PELVIS], kn = u.body.pts[J.LKNEE], sway = Math.sin(wtime() * 3 + u.id) * 2 * S;
    for (let i = 0; i < 7; i++) {
      const t = i / 6, w = (10 - i * 0.7) * S;
      const p = q3.set(H.x + (kn.x - H.x) * t - f.x * (8 + Math.sin(t * PI) * 4) * S + r.x * sway * t, H.y + (kn.y - H.y) * t, H.z + (kn.z - H.z) * t - f.z * (8 + Math.sin(t * PI) * 4) * S + r.z * sway * t);
      ax(this, this.sph, p, r, up, f, w, 7 * S, 4.5 * S, black);
      this.spike(this.at(q1, p, f, -3 * S), q2.copy(f).negate().addScaledVector(up, -0.6).normalize(), 2.2 * S, 6 * S, black);
    }
    this.seg(this.cyl, this.at(q1, H, up, 2.6 * S), this.at(q2, H, up, 4.2 * S), 8.6 * S, col(team.main));
    brows(this, H, f, up, r, S, 0.4);
    scouter(this, H, f, up, r, S, '#5fe08a', col);
    armour(this, u, f, up, r, S, col, PLATE, PAD_B, { rim: '#cfc6b0' });
    const B = u.body.pts;
    for (const sd of [-1, 1]) {
      band(this, B[sd < 0 ? J.LELB : J.RELB], B[sd < 0 ? J.LHAND : J.RHAND], 0.66, 0.94, 3.1 * S, col('#c0302a'));
      band(this, shoulder(this, u, f, up, r, S, sd), B[sd < 0 ? J.LELB : J.RELB], 0.45, 0.65, 3.4 * S, col('#c0302a'));
    }
    wrappedTail(this, u, f, up, r, S, col);
  };
  HATS.db_nappa = function (u, H, f, up, r, S, team, col) {
    // Bald and huge, a black moustache, a red-lensed scouter, armour and his tail.
    this.ball(this.gsph, this.at(q1, H, up, 6.6 * S, f, 2 * S, r, 2 * S), 1.1 * S, C('#fffaf0'));
    brows(this, H, f, up, r, S, 0.45);
    for (const sd of [-1, 1]) ax(this, this.box, this.at(q1, H, f, 7.6 * S, up, -2.8 * S, r, sd * 2.4 * S), q2.copy(r).addScaledVector(up, -sd * 0.7).normalize(), q3.copy(up).addScaledVector(r, sd * 0.7).normalize(), f, 4.6 * S, 1.4 * S, 1.2 * S, C('#1f1814'));
    scouter(this, H, f, up, r, S, '#ff5a4a', col);
    armour(this, u, f, up, r, S, col, PLATE, PAD_B, { rim: '#cfc6b0' });
    const B = u.body.pts;
    for (const sd of [-1, 1]) band(this, B[sd < 0 ? J.LELB : J.RELB], B[sd < 0 ? J.LHAND : J.RHAND], 0.66, 0.94, 3.2 * S, col(PLATE));
    wrappedTail(this, u, f, up, r, S, col);
  };
  HATS.db_saibaman = function (u, H, f, up, r, S, team, col) {
    // A bulbous green head veined with darker ridges, beady red eyes, a wide mouth.
    const skin = col('#5fae3a'), dark = col('#3f7a2a');
    ax(this, this.sph, this.at(q1, H, up, 3 * S, f, -1 * S), r, up, f, 8.6 * S, 8.6 * S, 9.4 * S, skin);
    for (const sd of [-1, 0, 1]) ax(this, this.box, this.at(q1, H, up, 9 * S - Math.abs(sd) * 1.6 * S, r, sd * 4 * S, f, -1 * S), r, up, f, 1 * S, 2 * S, 14 * S, dark);
    for (const sd of [-1, 1]) ax(this, this.gsph, this.at(q1, H, f, 7.6 * S, up, 0.2 * S, r, sd * 3 * S), r, up, f, 1.6 * S, 1.1 * S, 0.6 * S, C(u.alive ? '#ff3a3a' : '#3a2a22'));
    mouth(this, H, f, up, r, S, 4, '#2a1a14', -3.2);
  };
  HATS.db_vegeta = function (u, H, f, up, r, S, team, col) {
    // Black hair straight up like a flame with a sharp widow's peak, a permanent scowl, a scouter (until it blows up),
    // white armour with yellow shoulder pads, white gloves, and his tail.
    const black = col(HAIR);
    hair(this, H, f, up, r, S, black, { ry: 6.8, lift: 1.6 });
    spikes(this, H, f, up, r, S, [[3, 6, 0, 0.25, 1, 0, 2.6, 13], [0, 7, -3, 0, 1, -0.25, 2.6, 13], [0, 7, 3, 0, 1, 0.25, 2.6, 13],
      [-3, 6, -5, -0.2, 1, -0.5, 2.4, 11], [-3, 6, 5, -0.2, 1, 0.5, 2.4, 11], [-5, 5, 0, -0.4, 1, 0, 2.8, 12],
      [-4, 4, -6, -0.3, 0.9, -0.7, 2.2, 9], [-4, 4, 6, -0.3, 0.9, 0.7, 2.2, 9], [7, 4.4, 0, 1, -0.8, 0, 1.6, 4]], black);
    brows(this, H, f, up, r, S, 0.5);
    mouth(this, H, f, up, r, S, 2.2, '#6a3a30', -3.8);
    if (!u.dbScouterGone) scouter(this, H, f, up, r, S, '#5fe08a', col);
    armour(this, u, f, up, r, S, col, PLATE, PAD_Y, { rim: PAD_Y });
    const B = u.body.pts;
    for (const sd of [-1, 1]) this.ball(this.sph, this.at(q1, B[sd < 0 ? J.LFOOT : J.RFOOT], f, 2.4 * S, up, 0.6 * S), 2.6 * S, col(PAD_Y));
    wrappedTail(this, u, f, up, r, S, col);
  };
  HATS.db_oozaru = function (u, H, f, up, r, S, team, col) {
    // A Great Ape: a fanged, red-eyed ape's head, fur bristling, the armour stretched over a chest ten times the size, the tail.
    const fur = col(FUR), muzzle = col('#c8a080');
    ax(this, this.sph, this.at(q1, H, up, 1 * S), r, up, f, 9 * S, 8.6 * S, 8.6 * S, fur);
    ax(this, this.sph, this.at(q1, H, f, 6 * S, up, -3 * S), r, up, f, 5.6 * S, 4.4 * S, 4.6 * S, muzzle);
    ax(this, this.box, this.at(q1, H, f, 6.8 * S, up, 1.8 * S), r, up, f, 10 * S, 1.8 * S, 2.4 * S, col('#5a3420'));
    for (const sd of [-1, 1]) {
      ax(this, this.gsph, this.at(q1, H, f, 7.8 * S, up, 0.2 * S, r, sd * 3 * S), r, up, f, 1.4 * S, 0.9 * S, 0.5 * S, C(u.alive ? '#ff2a2a' : '#3a2a22'));
      this.spike(this.at(q1, H, f, 9.6 * S, up, -4.6 * S, r, sd * 2 * S), q2.copy(up).negate(), 0.7 * S, 2.6 * S, C(WHITE));
      this.spike(this.at(q1, H, f, 9.4 * S, up, -5.6 * S, r, sd * 1.8 * S), up, 0.6 * S, 2 * S, C(WHITE));
      ax(this, this.sph, this.at(q1, H, r, sd * 8.6 * S, up, 1.5 * S), r, up, f, 1.4 * S, 2.6 * S, 2 * S, muzzle);
    }
    spikes(this, H, f, up, r, S, [[-2, 7, -4, -0.3, 1, -0.5, 1.8, 4], [-3, 7, 3, -0.4, 1, 0.4, 1.8, 4], [-6, 4, 0, -1, 0.5, 0, 2, 4], [0, 8, 0, 0, 1, 0, 1.6, 3]], fur);
    armour(this, u, f, up, r, S, col, PLATE, PAD_Y, { rim: PAD_Y });
    longTail(this, u, f, up, r, S, fur, 2.6, 34);
  };

  // ---------- Frieza and the Ginyu Force ----------
  HATS.db_frieza = function (u, H, f, up, r, S, team, col) {
    const purple = col('#8a4ac8'), B = u.body.pts, ch = B[J.CHEST];
    if (!u.t.final) {
      // First form: a purple dome on his head with two black horns, a dark bodice, purple shoulders.
      ax(this, this.dome, this.at(q1, H, up, 1.6 * S, f, -0.6 * S), r, up, f, 8.8 * S, 7.6 * S, 9 * S, purple);
      for (const sd of [-1, 1]) {
        this.spike(this.at(q1, H, r, sd * 7.4 * S, up, 4 * S), q2.copy(r).multiplyScalar(sd).addScaledVector(up, 0.6).normalize(), 1.8 * S, 6 * S, col('#2a2433'));
        this.spike(this.at(q1, H, r, sd * 11.6 * S, up, 7.4 * S), up, 1.3 * S, 5 * S, col('#2a2433'));
        ax(this, this.dome, this.at(q1, shoulder(this, u, f, up, r, S, sd), up, 1.4 * S), r, up, f, 5 * S, 4.4 * S, 5.4 * S, purple);
      }
    } else {
      // Final form: smooth and white, purple gems on the head, chest, shoulders, forearms and shins; his side's colour on the arms.
      ax(this, this.dome, this.at(q1, H, up, 2.6 * S, f, -0.8 * S), r, up, f, 7.6 * S, 5.8 * S, 7.8 * S, purple);
      ax(this, this.sph, this.at(q1, ch, f, 6 * S, up, 0.5 * S), r, up, f, 6.4 * S, 4.6 * S, 2.6 * S, purple);
      for (const sd of [-1, 1]) {
        const sh = shoulder(this, u, f, up, r, S, sd), el = B[sd < 0 ? J.LELB : J.RELB], hn = B[sd < 0 ? J.LHAND : J.RHAND];
        this.ball(this.sph, this.at(q1, sh, up, 1.2 * S), 3 * S, purple);
        band(this, sh, el, 0.4, 0.6, 3.3 * S, col(team.main));
        band(this, el, hn, 0.4, 0.75, 3 * S, purple);
        const kn = B[sd < 0 ? J.LKNEE : J.RKNEE], ft = B[sd < 0 ? J.LFOOT : J.RFOOT];
        band(this, kn, ft, 0.15, 0.6, 3.6 * S, purple);
      }
    }
    for (const sd of [-1, 1]) ax(this, this.box, this.at(q1, H, f, 7.6 * S, up, -0.1 * S, r, sd * 2.8 * S), r, up, f, 1.6 * S, 0.8 * S, 0.5 * S, C(u.alive ? '#c0202a' : PAL.ink));
    mouth(this, H, f, up, r, S, 2, '#2a2433', -3.8);
    longTail(this, u, f, up, r, S, col('#f4f0f8'), 2.4, 26, u.t.final ? null : col('#8a4ac8'));
  };
  HATS.db_ginyu = function (u, H, f, up, r, S, team, col) {
    for (const sd of [-1, 1]) this.spike(this.at(q1, H, up, 6.4 * S, r, sd * 3.4 * S), q2.copy(up).addScaledVector(r, sd * 0.25).normalize(), 1.6 * S, 7 * S, col('#2a2433'));
    brows(this, H, f, up, r, S, 0.3);
    mouth(this, H, f, up, r, S, 2.6, '#2a2433');
    ginyuArmour(this, u, f, up, r, S, col);
  };
  HATS.db_recoome = function (u, H, f, up, r, S, team, col) {
    const red = col('#e0502a');
    hair(this, H, f, up, r, S, red, { ry: 7.4, lift: 1.6 });
    spikes(this, H, f, up, r, S, [[5, 6, 0, 1, 0.7, 0, 2.6, 8], [3, 7, -3, 0.5, 1, -0.4, 2.4, 8], [3, 7, 3, 0.5, 1, 0.4, 2.4, 8], [-2, 7, 0, -0.4, 1, 0, 2.6, 8], [-5, 5, -4, -0.8, 0.6, -0.6, 2.2, 7], [-5, 5, 4, -0.8, 0.6, 0.6, 2.2, 7]], red);
    mouth(this, H, f, up, r, S, 3.2, '#2a2433');
    ginyuArmour(this, u, f, up, r, S, col);
  };
  HATS.db_burter = function (u, H, f, up, r, S, team, col) {
    const blue = col('#3a5aa8');
    for (const [a, b] of [[4, 6.4], [0, 7.6], [-4, 6.6]]) ax(this, this.sph, this.at(q1, H, f, a * S, up, b * S), r, up, f, 3.4 * S, 1.6 * S, 2.6 * S, blue);
    for (const sd of [-1, 1]) ax(this, this.box, this.at(q1, H, f, 7.6 * S, up, -0.1 * S, r, sd * 2.8 * S), r, up, f, 2 * S, 1 * S, 0.5 * S, C(u.alive ? '#e04a3a' : PAL.ink));
    mouth(this, H, f, up, r, S, 2.4, '#1a2a4a');
    ginyuArmour(this, u, f, up, r, S, col);
  };
  HATS.db_jeice = function (u, H, f, up, r, S, team, col) {
    const white = col('#f4f4f8');
    hair(this, H, f, up, r, S, white, { ry: 7.6, rx: 9.2 });
    ax(this, this.sph, this.at(q1, H, f, -3 * S, up, -2 * S), r, up, f, 9 * S, 7 * S, 6 * S, white);
    for (const sd of [-1, 1]) ax(this, this.sph, this.at(q1, H, r, sd * 7 * S, up, -2.5 * S, f, 0.6 * S), r, up, f, 2.4 * S, 5.4 * S, 4 * S, white);
    mouth(this, H, f, up, r, S, 2, '#5a1a1a');
    ginyuArmour(this, u, f, up, r, S, col);
  };
  HATS.db_guldo = function (u, H, f, up, r, S, team, col) {
    // Four eyes: two more above the first two, wide apart.
    const skin = col(SKIN_OF.db_guldo);
    ax(this, this.sph, this.at(q1, H, up, -1 * S), r, up, f, 10 * S, 8 * S, 8.4 * S, skin);
    for (const sd of [-1, 1]) {
      this.ball(this.sph, this.at(q1, H, f, 7.6 * S, up, 0.4 * S, r, sd * 3 * S), 1.5 * S, C(WHITE));
      this.ball(this.sph, this.at(q1, H, f, 8.6 * S, up, 0.4 * S, r, sd * 3 * S), 0.8 * S, C(PAL.ink));
      this.ball(this.sph, this.at(q1, H, f, 6.6 * S, up, 4.4 * S, r, sd * 5.4 * S), 1.3 * S, C(WHITE));
      this.ball(this.sph, this.at(q1, H, f, 7.5 * S, up, 4.4 * S, r, sd * 5.4 * S), 0.7 * S, C(PAL.ink));
    }
    mouth(this, H, f, up, r, S, 4.4, '#2a3a1a', -4.2);
    ginyuArmour(this, u, f, up, r, S, col);
  };

  // ---------- Cell ----------
  function cellBody(P, u, f, up, r, S, col, spotHex, crestHex) {
    const B = u.body.pts, H = B[J.HEAD], ch = B[J.CHEST], pe = B[J.PELVIS], fat = u.t.fat || 1;
    // The crest: a green plate over the skull with two black horns sweeping back, and the purple cheeks.
    ax(P, P.dome, P.at(q1, H, up, 2 * S, f, -2 * S), r, up, f, 8.4 * S, 7.4 * S, 8.6 * S, col(crestHex));
    for (const sd of [-1, 1]) {
      P.spike(P.at(q1, H, up, 4 * S, r, sd * 5.4 * S, f, -1 * S), q2.copy(up).addScaledVector(f, -0.9).addScaledVector(r, sd * 0.35).normalize(), 2.4 * S, 13 * S, col('#1f1b22'));
      ax(P, P.sph, P.at(q1, H, f, 6.4 * S, up, -2.4 * S, r, sd * 4 * S), r, up, f, 1.6 * S, 2 * S, 0.8 * S, col('#a87ac8'));
    }
    P.spike(P.at(q1, H, up, 7 * S, f, -1 * S), q2.copy(up).addScaledVector(f, -1).normalize(), 1.4 * S, 8 * S, col('#1f1b22'));
    for (const sd of [-1, 1]) ax(P, P.box, P.at(q1, H, f, 7.6 * S, up, -0.1 * S, r, sd * 2.8 * S), r, up, f, 1.8 * S, 0.9 * S, 0.5 * S, C(u.alive ? '#d03a8a' : PAL.ink));
    // Spots all over.
    const spotC = col(spotHex);
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4, t = 0.15 + (i % 4) * 0.22, R0 = 7 * S * fat;
      const p = q3.set(pe.x + (ch.x - pe.x) * t, pe.y + (ch.y - pe.y) * t, pe.z + (ch.z - pe.z) * t);
      P.ball(P.sph, P.at(q1, p, f, Math.cos(a) * R0, r, Math.sin(a) * R0), 1.1 * S, spotC);
    }
    for (const sd of [-1, 1]) {
      const kn = B[sd < 0 ? J.LKNEE : J.RKNEE], el = B[sd < 0 ? J.LELB : J.RELB];
      P.ball(P.sph, P.at(q1, kn, f, 3 * S, up, 2 * S), 0.9 * S, spotC);
      P.ball(P.sph, P.at(q1, el, up, 2.6 * S, r, sd * 1.4 * S), 0.8 * S, spotC);
    }
    // The wings on his back.
    for (const sd of [-1, 1]) {
      const root = P.at(q5, ch, f, -6 * S * fat, up, -1 * S, r, sd * 3 * S);
      ax(P, P.sph, P.at(q6, root, up, -4 * S, r, sd * 3 * S, f, -2 * S), q7.copy(r).addScaledVector(up, 0.5 * sd).normalize(), q8.copy(up).addScaledVector(r, -0.5 * sd).normalize(), f, 3.4 * S, 10 * S, 1.6 * S, col('#1f1b22'));
    }
  }
  HATS.db_cell = function (u, H, f, up, r, S, team, col) {
    cellBody(this, u, f, up, r, S, col, '#1f1b22', CELL);
    if (u.key === 'db_cell2' && u.alive) { lightning(this, u, '#bff4ff', 2); aura(this, u, GOLD, 0.45); }
  };
  HATS.db_celljr = function (u, H, f, up, r, S, team, col) {
    cellBody(this, u, f, up, r, S, col, '#2a4a8a', CELLJR);
    mouth(this, H, f, up, r, S, 2, '#2a4a8a');
  };

  // ---------- Majin Buu ----------
  HATS.db_buu = function (u, H, f, up, r, S, team, col) {
    // The antenna, the holes in his head, a black-and-gold vest, the purple cape, an M on his belt.
    const pink = col(BUU), t = wtime() * 2 + u.id;
    for (let i = 0; i < 6; i++) {
      const s = i / 5, p = this.at(i % 2 ? q5 : q6, H, up, (7 + s * 6) * S, f, (-1 - s * s * 9) * S, r, Math.sin(t + s * 2) * s * 1.4 * S);
      this.ball(this.sph, p, (2.4 - s * 1.2) * S, pink);
      if (i) this.seg(this.cyl, i % 2 ? q6 : q5, p, (2.4 - s * 1.2) * S, pink);
    }
    for (const [a, b] of [[3, 5], [-3, 5], [0, 6.6]]) this.ball(this.sph, this.at(q1, H, r, a * S, up, b * S, f, 3.6 * S), 0.7 * S, C('#a85a7a'));
    for (const sd of [-1, 1]) ax(this, this.box, this.at(q1, H, f, 7.7 * S, up, -0.2 * S, r, sd * 2.7 * S), r, up, f, 1.8 * S, 0.5 * S, 0.5 * S, C(PAL.ink));
    ax(this, this.box, this.at(q1, H, f, 7.3 * S, up, -3.4 * S), r, q2.copy(up).addScaledVector(f, 0.3).normalize(), f, 3.6 * S, 1.2 * S, 0.8 * S, C('#5a1a2a'));
    const B = u.body.pts, ch = B[J.CHEST], pe = B[J.PELVIS], fat = u.t.fat || 1;
    // The open vest: black round his chest, gold-trimmed, his pink belly showing down the front.
    ax(this, this.sph, this.at(q3, ch, up, -0.6 * S), r, up, f, 7.4 * S * fat, 7.8 * S, 7.4 * S * fat, col('#1f1b22'));
    for (const sd of [-1, 1]) ax(this, this.sph, this.at(q1, q3, f, 2.6 * S * fat, r, sd * 2.4 * S * fat), r, up, f, 2.6 * S * fat, 7.4 * S, 5.4 * S * fat, col('#e8c040'));
    ax(this, this.sph, this.at(q1, q3, f, 2.8 * S * fat, up, -0.4 * S), r, up, f, 3.6 * S * fat, 7.6 * S, 5.4 * S * fat, pink);
    cape(this, u, f, up, r, S, col('#6a3aa8'), 30, 13);
    ax(this, this.box, this.at(q1, pe, f, 7.4 * S * fat, up, 1 * S), r, up, f, 4.4 * S, 3.4 * S, 0.8 * S, col('#e8c040'));
    for (const a of [-1, 0, 1]) ax(this, this.box, this.at(q1, pe, f, 8 * S * fat, up, 1 * S, r, a * 1.2 * S), r, up, f, 0.5 * S, 2.6 * S, 0.4 * S, C('#1f1b22'));
  };
  // Candy: what Buu left of someone. Wrapped in their side's colour.
  BODIES.db_candy = function (u, f, up, r, S, team, col) {
    const B = u.body.pts, c = q3.set((B[J.PELVIS].x + B[J.CHEST].x) / 2, Math.max((B[J.PELVIS].y + B[J.CHEST].y) / 2, groundH(B[J.PELVIS].x, B[J.PELVIS].z) + 6 * S), (B[J.PELVIS].z + B[J.CHEST].z) / 2);
    const side = q4.set(-u.fz, 0, u.fx).normalize();
    ax(this, this.sph, c, side, _Y, q5.set(u.fx, 0, u.fz).normalize(), 8 * S, 6 * S, 6 * S, col(u.dbWas === 'db_buu' ? BUU : '#8a4a2a'));
    for (const sd of [-1, 1]) {
      const tip = this.at(q6, c, side, sd * 14 * S);
      this.spike(tip, q7.copy(side).multiplyScalar(-sd), 4.4 * S, 6 * S, col(team.main));
      ax(this, this.torus, this.at(q1, c, side, sd * 8.6 * S), _Y, side, q5, 2.2 * S, 2.2 * S, 2.2 * S, col(team.dark));
    }
    if (u.alive) this.ball(this.gsph, this.at(q1, c, _Y, 5 * S, side, 3 * S), 1.2 * S, C('#ffffff'));
  };

  // ---------- weapons ----------
  // Master Roshi's walking stick.
  WEAPONS.db_staff = function (u, side, col, h, d, X, Z, along) {
    if (side !== 'r') return;
    const S = u.S;
    this.seg(this.cyl, along(q1, -5), along(q2, 26), 0.9 * S, col('#9a6a3a'));
    this.ball(this.sph, along(q1, -5.5), 1.8 * S, col('#7a4a22'));
    this.ball(this.sph, along(q1, 26), 1.1 * S, col('#7a4a22'));
  };
  // Yajirobe's katana.
  WEAPONS.db_katana = function (u, side, col, h, d, X, Z, along) {
    if (side !== 'r') return;
    const S = u.S;
    this.seg(this.cyl, along(q1, -5), along(q2, 1), 0.9 * S, C('#3a2a22'));
    ax(this, this.torus, along(q1, 1.5), X, d, Z, 1.8 * S, 1.8 * S, 1.8 * S, C(PAL.gold));
    ax(this, this.box, along(q1, 17), X, d, Z, 0.5 * S, 30 * S, 1.8 * S, col('#e8eef4'));
  };

  // ---------- projectiles ----------
  PROJ_PAINT.db_ki = function (p, nx, ny, nz) {
    const c = C(p.color || '#ffe9a0');
    this.ball(this.gsph, p, 2.6, C('#ffffff'));
    this.ball(this.puff, p, 5, c);
    this.seg(this.gcyl, q1.set(p.x - nx * 14, p.y - ny * 14, p.z - nz * 14), p, 1.4, c);
  };
  PROJ_PAINT.db_bigball = function (p) {
    const c = C(p.color || '#ffe9a0'), k = 0.9 + Math.random() * 0.2;
    this.ball(this.gsph, p, 6.5 * k, C('#ffffff'));
    this.ball(this.puff, p, 13 * k, c);
    this.ball(this.gsph, p, 9 * k, c);
  };
  PROJ_PAINT.db_disc = function (p) { disc(this, p, 11 * (p.size || 1), p.color); };
  PROJ_PAINT.db_spiritbomb = function (p) {
    const R0 = 24 * (p.size || 1), k = 1 + Math.sin(wtime() * 9) * 0.04;
    this.ball(this.gsph, p, R0 * 0.78 * k, C('#e8fbff'));
    this.ball(this.puff, p, R0 * 1.15 * k, C('#7fd6ff'));
    for (let i = 0; i < 6; i++) {
      const a = wtime() * 2 + i * 1.05, b = Math.sin(wtime() * 1.3 + i) * 0.9;
      this.ball(this.gsph, q1.set(p.x + Math.cos(a) * R0 * Math.cos(b), p.y + Math.sin(b) * R0, p.z + Math.sin(a) * R0 * Math.cos(b)), R0 * 0.08, C('#9fe8ff'));
    }
  };
  PROJ_PAINT.db_deathball = function (p) {
    const k = 1 + Math.sin(wtime() * 11) * 0.05;
    this.ball(this.gsph, p, 20 * k, C('#ff5a2a'));
    this.ball(this.gsph, p, 13 * k, C('#ffb070'));
    this.ball(this.puff, p, 30 * k, C('#ff8a4a'));
  };
  PROJ_PAINT.db_fist = function (p, nx, ny, nz) {
    // Android 16's rocket punch: a black fist in a green cuff, a jet of flame behind it.
    const d = q4.set(nx, ny, nz), X = q5.crossVectors(d, _Y); if (X.lengthSq() < 1e-4) X.set(1, 0, 0); X.normalize();
    const Z = q6.crossVectors(X, d).normalize();
    this.ball(this.sph, p, 5, C('#2b2b30'));
    this.seg(this.cyl, p, q1.set(p.x - nx * 12, p.y - ny * 12, p.z - nz * 12), 4.4, C('#5a8a3a'));
    ax(this, this.box, q2.set(p.x - nx * 6, p.y - ny * 6, p.z - nz * 6), X, d, Z, 9, 3, 9, C('#4a7a2a'));
    this.ball(this.gsph, q1.set(p.x - nx * 17, p.y - ny * 17, p.z - nz * 17), 4 + Math.random() * 2, C('#ffb347'));
  };
  PROJ_PAINT.db_tree = function (p, nx, ny, nz) {
    // A tree Guldo tore up and sharpened with his mind, point first.
    this.seg(this.cyl, q1.set(p.x - nx * 30, p.y - ny * 30, p.z - nz * 30), q2.set(p.x + nx * 4, p.y + ny * 4, p.z + nz * 4), 3.6, C('#7a5030'));
    this.spike(q2, q3.set(nx, ny, nz), 3.6, 9, C('#c8a070'));
    this.ball(this.sph, q1.set(p.x - nx * 34, p.y - ny * 34, p.z - nz * 34), 9, C('#4f9a3a'));
  };
  PROJ_PAINT.db_acid = function (p) { this.ball(this.sph, p, 3.6, C('#9be84a')); this.ball(this.puff, p, 5.6, C('#d8ff8a')); };
  PROJ_PAINT.db_hz = function (p) {
    const k = 0.85 + Math.sin(wtime() * 20 + p.x) * 0.15;
    this.ball(this.gsph, p, 4.6 * k, C('#fff3c0'));
    this.ball(this.puff, p, 8 * k, C('#ffe14a'));
  };
  PROJ_PAINT.db_spiritball = function (p, nx, ny, nz) {
    this.ball(this.gsph, p, 5, C('#fffbe0'));
    this.ball(this.puff, p, 9, C('#ffe9a0'));
    this.seg(this.gcyl, q1.set(p.x - nx * 24, p.y - ny * 24, p.z - nz * 24), p, 2.4, C('#ffe9a0'));
  };

  // ---------- effects ----------
  FX_PAINT.db_streak = function (fx) {
    const k = fx.life / fx.max;
    this.seg(this.gcyl, q1.set(fx.x0, fx.y, fx.z0), q2.set(fx.x1, fx.y, fx.z1), 1.6 * k + 0.3, C(fx.color || '#ffffff'));
    this.seg(this.puff, q1, q2, 6 * k, C('#ffffff'));
  };
  FX_PAINT.db_burst = function (fx) {
    const t = fx.life / fx.max, k = 1 - t, c = C(fx.color || '#ffe14a'), R0 = fx.r;
    this.ball(this.gsph, q1.set(fx.x, fx.y, fx.z), R0 * 0.42 * t * t, C('#ffffff'));
    this.ball(this.puff, q1, R0 * (0.35 + 0.75 * k) * Math.min(1, t * 3), c);
    const g = Math.max(groundH(fx.x, fx.z) + 2, fx.y - R0 * 0.4), s = R0 * (0.3 + 1.1 * k);
    ax(this, this.gtorus, q2.set(fx.x, g, fx.z), _X, _Y, _Z, s, s * 0.5 * t, s, c);
  };
  // A charged beam: a fat glowing column with a white-hot core, a ball at the hands and a blast where it lands.
  // The Special Beam Cannon spirals; Death Beams are thin as a needle.
  FX_PAINT.db_beam = function (fx) {
    const t = fx.life / fx.max, k = t > 0.5 ? 1 : t * 2, w = fx.w || 1, a = fx.from, b = fx.end;
    const c = C(fx.color || '#9fe8ff'), white = C('#ffffff');
    // A see-through glow round a solid core, so the white-hot middle shows.
    if (fx.thin) {
      this.seg(this.ghostC, a, b, (1.4 + 2 * k) * w, c);
      this.seg(this.gcyl, a, b, (0.5 + 0.5 * k) * w, white);
      this.ball(this.gsph, b, 4 * w * k, c);
    } else {
      const wob = 1 + Math.sin(wtime() * 60) * 0.06;
      this.seg(this.ghostC, a, b, (6 + 8 * k) * w * wob, c);
      this.seg(this.gcyl, a, b, (2.4 + 3.4 * k) * w, white);
      this.ball(this.ghostS, a, (8 + 6 * k) * w, c);
      this.ball(this.gsph, a, (4 + 3 * k) * w, white);
      this.ball(this.gsph, b, (6 + 8 * k) * w, white);
      this.ball(this.puff, b, (14 + 18 * (1 - t)) * w, c);
    }
    if (!fx.spiral) return;
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    const D = q1.set(dx / L, dy / L, dz / L), X = q2.crossVectors(D, _Y);
    if (X.lengthSq() < 1e-4) X.set(1, 0, 0);
    X.normalize();
    const Y = q3.crossVectors(X, D).normalize(), n = Math.min(110, Math.floor(L / 7)), spin = wtime() * 24, R0 = (4 + 2 * k) * w * 2;
    for (let i = 0; i < n; i++) {
      const s = i / n, ang = s * L * 0.11 + spin, cs = Math.cos(ang) * R0, sn = Math.sin(ang) * R0;
      this.ball(this.gsph, q4.set(a.x + dx * s + X.x * cs + Y.x * sn, a.y + dy * s + X.y * cs + Y.y * sn, a.z + dz * s + X.z * cs + Y.z * sn), 1.2 * w * k + 0.3, c);
    }
  };
  // Charging: a ball of ki growing at the hands (or fingertip, or mouth), motes of light streaming in. Gone if he's knocked down.
  FX_PAINT.db_charge = function (fx) {
    const u = fx.u;
    if (!u || !u.alive || !(u.casting > 0) || (fx.sk && u.castSk !== fx.sk)) return;
    const S = u.S, k = 1 - fx.life / fx.max, sz = fx.size || 1, c = C(fx.color || '#9fe8ff'), fl = 0.85 + Math.random() * 0.3;
    const p = spot(u, fx.spot, q3);
    this.ball(this.gsph, p, (1.2 + 4.4 * k) * S * sz * fl, C('#ffffff'));
    this.ball(this.puff, p, (3 + 9 * k) * S * sz * fl, c);
    for (let i = 0; i < 5; i++) {
      const a = Math.random() * TAU, b = Math.random() * 2 - 1, R0 = (8 + Math.random() * 26) * S, s = Math.sqrt(1 - b * b);
      this.ball(this.gsph, q1.set(p.x + Math.cos(a) * s * R0, p.y + b * R0, p.z + Math.sin(a) * s * R0), 0.6 * S, c);
    }
    if (fx.spot === 'finger' && fx.max > 1) {
      // The Special Beam Cannon crackles the whole time.
      for (let i = 0; i < 2; i++) {
        let x = p.x, y = p.y, z = p.z;
        for (let j = 0; j < 3; j++) {
          const nx = x + (Math.random() - 0.5) * 9 * S, ny = y + (Math.random() - 0.5) * 9 * S, nz = z + (Math.random() - 0.5) * 9 * S;
          this.seg(this.gcyl, q1.set(x, y, z), q2.set(nx, ny, nz), 0.3 * S, c);
          x = nx; y = ny; z = nz;
        }
      }
    }
  };
  // Blinded: stars circling the head.
  FX_PAINT.db_dizzy = function (fx) {
    const T = fx.T;
    if (!T || !T.alive) return;
    const h = T.body.pts[J.HEAD], S = T.S, t = wtime() * 5;
    for (let i = 0; i < 3; i++) {
      const a = t + i / 3 * TAU;
      this.ball(this.gsph, q1.set(h.x + Math.cos(a) * 8 * S, h.y + 11 * S, h.z + Math.sin(a) * 8 * S), 1.4 * S, C(i % 2 ? '#ffffff' : '#ffe14a'));
    }
  };
  // A blur of punches and kicks.
  FX_PAINT.db_hits = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    const ch = u.body.pts[J.CHEST], S = u.S, c = C(fx.color || '#ffffff');
    for (let i = 0; i < 4; i++) {
      const fw = (14 + Math.random() * 16) * S, sd = (Math.random() - 0.5) * 18 * S;
      this.ball(this.ghostS, q1.set(ch.x + u.fx * fw - u.fz * sd, ch.y + (Math.random() - 0.5) * 16 * S, ch.z + u.fz * fw + u.fx * sd), 3 * S, c);
    }
    this.ball(this.gsph, q1.set(ch.x + u.fx * 24 * S, ch.y, ch.z + u.fz * 24 * S), 3.4 * S * fx.life / fx.max, C('#ffffff'));
  };
  // Instant Transmission: there, then not, with a shimmer of vertical lines.
  FX_PAINT.db_it = function (fx) {
    const t = fx.life / fx.max;
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + fx.x * 0.1, R0 = 8 + (1 - t) * 16;
      const x = fx.x + Math.cos(a) * R0, z = fx.z + Math.sin(a) * R0;
      this.seg(this.gcyl, q1.set(x, fx.y - 28 * t, z), q2.set(x, fx.y + 28 * t, z), 0.6, C(i % 2 ? '#ffffff' : '#9fe8ff'));
    }
    this.ball(this.gsph, q1.set(fx.x, fx.y, fx.z), 6 * t, C('#ffffff'));
  };
  FX_PAINT.db_aura = function (fx) {
    const u = fx.u;
    if (!u) return;
    const k = Math.min(1, fx.life / 0.3, (fx.max - fx.life) / 0.25 + 0.3);
    aura(this, u, fx.color || GOLD, k * (fx.big ? 1 : 0.85), fx.big);
  };
  // Majin Buu letting off steam: it shoots out of the holes in his head.
  FX_PAINT.db_steam = function (fx) {
    const u = fx.u;
    if (!u || !u.alive || u.vanished) return;
    const h = u.body.pts[J.HEAD], S = u.S, t = wtime();
    for (let i = 0; i < 6; i++) {
      const ph = (t * 2.2 + i / 6) % 1, sd = (i % 3) - 1;
      this.ball(this.puff, q1.set(h.x - u.fz * sd * (3 + ph * 8) * S, h.y + (6 + ph * 24) * S, h.z + u.fx * sd * (3 + ph * 8) * S), (1.5 + ph * 5) * S, C('#f6f6f6'));
    }
    aura(this, u, '#ff9ad0', 0.5);
  };
  // Lending energy to the Spirit Bomb: motes of light from each donor up to the ball overhead.
  FX_PAINT.db_donate = function (fx) {
    const a = fx.a, u = fx.u;
    if (!a || !u || !a.alive || !u.alive || !u.dbBomb) return;
    const s = a.body.pts[J.HEAD], h = u.body.pts[J.HEAD], P0 = u.dbBomb.power;
    const top = q2.set(h.x, h.y + (40 + Math.min(40, P0)) * u.S, h.z), k = 1 - fx.life / fx.max;
    for (let i = 0; i < 4; i++) {
      const t = (k + i / 4) % 1;
      this.ball(this.gsph, q1.set(lerp(s.x, top.x, t), lerp(s.y + 10 * a.S, top.y, t) + Math.sin(t * PI) * 40, lerp(s.z, top.z, t)), 1.6, C('#bff4ff'));
    }
    this.ball(this.gsph, q1.set(s.x, s.y + 12 * a.S, s.z), 1.6 * a.S, C('#9fe8ff'));
  };
  // A Destructo Disc spinning up over Krillin's raised hand.
  FX_PAINT.db_discup = function (fx) {
    const u = fx.u;
    if (!u || !u.alive || !(u.casting > 0)) return;
    const h = u.body.pts[J.RHAND], S = u.S, k = 1 - fx.life / fx.max;
    disc(this, q3.set(h.x, h.y + 5 * S, h.z), (3 + 9 * k) * S * (fx.size || 1));
  };
  // Solar Flare: a blinding burst of light from the forehead.
  FX_PAINT.db_flare = function (fx) {
    const t = fx.life / fx.max, p = q3.set(fx.x, fx.y, fx.z);
    this.ball(this.gsph, p, 6 + 18 * t, C('#ffffff'));
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU, b = (i % 3 - 1) * 0.5, L = 30 + 150 * (1 - t);
      this.seg(this.gcyl, p, q1.set(p.x + Math.cos(a) * Math.cos(b) * L, p.y + Math.sin(b) * L, p.z + Math.sin(a) * Math.cos(b) * L), 1.4 * t + 0.2, C('#fffbe0'));
    }
  };
  // Tri-Beam: a column of light hammering down, a triangle burnt into the ground.
  FX_PAINT.db_tri = function (fx) {
    const t = fx.life / fx.max, g = fx.y + 1.5, R0 = fx.r, c = C('#ffe14a');
    for (let i = 0; i < 3; i++) {
      const a0 = i / 3 * TAU - PI / 2, a1 = (i + 1) / 3 * TAU - PI / 2;
      this.seg(this.gcyl, q1.set(fx.x + Math.cos(a0) * R0, g, fx.z + Math.sin(a0) * R0), q2.set(fx.x + Math.cos(a1) * R0, g, fx.z + Math.sin(a1) * R0), 1.5 + 3 * t, c);
    }
    if (t > 0.45) {
      const k = (t - 0.45) / 0.55;
      this.seg(this.gcyl, q1.set(fx.x, g, fx.z), q2.set(fx.x, g + 260, fx.z), R0 * 0.55 * k, C('#fff3a0'));
      this.seg(this.gcyl, q1, q2, R0 * 0.25 * k, C('#ffffff'));
    }
    ax(this, this.sph, q1.set(fx.x, g - 0.8, fx.z), _X, _Y, _Z, R0 * 0.8, 1, R0 * 0.8, C('#5a4a3a'));
  };
  // Held by telekinesis: rings of light round the victim.
  FX_PAINT.db_psy = function (fx) {
    const T = fx.T;
    if (!T || !T.alive) return;
    const c = T.body.pts[J.CHEST], S = T.S, ph = wtime() * 3, col = C(fx.color || '#9fe8ff');
    for (let i = 0; i < 3; i++) ax(this, this.gtorus, q1.set(c.x, c.y + (i - 1) * 9 * S + Math.sin(ph + i) * 2 * S, c.z), _X, _Y, _Z, 11 * S, 6 * S, 11 * S, col);
    this.ball(this.puff, c, 13 * S, col);
  };
  // Guldo's time stop: a clock face on the ground, its hands sweeping backwards.
  FX_PAINT.db_timestop = function (fx) {
    const g = groundH(fx.x, fx.z) + 3, R0 = fx.r, n = 40, t = wtime(), fade = Math.min(1, fx.life / 0.3);
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU;
      this.ball(this.gsph, q1.set(fx.x + Math.cos(a) * R0, g, fx.z + Math.sin(a) * R0), (i % 10 ? 1.6 : 3.2) * fade, C(i % 10 ? '#9be84a' : '#ffffff'));
    }
    const a = -t * 0.8, b = -t * 8;
    this.seg(this.gcyl, q1.set(fx.x, g + 1, fx.z), q2.set(fx.x + Math.cos(a) * R0 * 0.5, g + 1, fx.z + Math.sin(a) * R0 * 0.5), 2 * fade, C('#9be84a'));
    this.seg(this.gcyl, q1.set(fx.x, g + 1, fx.z), q2.set(fx.x + Math.cos(b) * R0 * 0.85, g + 1, fx.z + Math.sin(b) * R0 * 0.85), 1.1 * fade, C('#d8ffc0'));
  };
  // Body Change: a crackling beam of light between Ginyu and his victim, the two of them glowing.
  FX_PAINT.db_bodychange = function (fx) {
    const u = fx.u, T = fx.T;
    if (!u || !T || !u.alive || !T.alive) return;
    const a = u.body.pts[J.CHEST], b = T.body.pts[J.CHEST], n = 8;
    let px = a.x, py = a.y, pz = a.z;
    for (let i = 1; i <= n; i++) {
      const s = i / n, j = i < n ? 10 : 0;
      const x = lerp(a.x, b.x, s) + (Math.random() - 0.5) * j, y = lerp(a.y, b.y, s) + (Math.random() - 0.5) * j, z = lerp(a.z, b.z, s) + (Math.random() - 0.5) * j;
      this.seg(this.gcyl, q1.set(px, py, pz), q2.set(x, y, z), 1.6, C(i % 2 ? '#c88aff' : '#ffe14a'));
      px = x; py = y; pz = z;
    }
    this.ball(this.puff, a, 14 * u.S, C('#c88aff'));
    this.ball(this.puff, b, 14 * T.S, C('#ffe14a'));
  };
  // The Evil Containment Wave: a green whirlwind round the victim, sucking it into the rice cooker.
  FX_PAINT.db_mafuba = function (fx) {
    const u = fx.u, T = fx.T;
    if (!u || !u.alive) return;
    const jx = u.P.x + u.fx * 18, jz = u.P.z + u.fz * 18;
    cooker(this, jx, jz, false);
    if (!T || !T.alive) return;
    const k = 1 - fx.life / fx.max, c = T.body.pts[J.CHEST], S = T.S, t = wtime() * 10;
    for (let i = 0; i < 4; i++) {
      const R0 = (22 - k * 10 + i * 2) * S;
      ax(this, this.gtorus, q1.set(c.x, c.y - 18 * S + i * 11 * S + Math.sin(t + i) * 2, c.z), _X, _Y, _Z, R0, R0 * 0.6, R0, C(i % 2 ? '#7fe08a' : '#c8ffd0'));
    }
    const g = groundH(jx, jz) + 10;
    for (let i = 0; i < 10; i++) {
      const s = ((k * 3 + i / 10) % 1), w = Math.sin(s * 9 + t) * 8;
      this.ball(this.gsph, q1.set(lerp(c.x, jx, s) - u.fz * w, lerp(c.y, g, s), lerp(c.z, jz, s) + u.fx * w), 2, C('#7fe08a'));
    }
  };
  FX_PAINT.db_jar = function (fx) { cooker(this, fx.x, fx.z, true); };
  // A senzu bean tossed in an arc.
  FX_PAINT.db_bean = function (fx) {
    const u = fx.u, a = fx.a;
    if (!u || !a) return;
    const k = 1 - fx.life / fx.max, s = u.body.pts[J.RHAND], e = a.body.pts[J.HEAD];
    ax(this, this.sph, q1.set(lerp(s.x, e.x, k), lerp(s.y, e.y, k) + Math.sin(k * PI) * 40, lerp(s.z, e.z, k)), _X, _Y, _Z, 1.6, 2.4, 1.6, C('#7fc04a'));
  };
  FX_PAINT.db_slash = function (fx) {
    const t = fx.life / fx.max, rt = q5.set(-fx.fz, 0, fx.fx);
    for (let i = 0; i < 6; i++) {
      const a0 = -1.2 + i * 0.4, a1 = a0 + 0.4, R0 = 22;
      this.seg(this.gcyl, q1.set(fx.x + fx.fx * Math.cos(a0) * R0 * 0.4 + rt.x * Math.sin(a0) * R0, fx.y + Math.cos(a0) * R0 * 0.6, fx.z + fx.fz * Math.cos(a0) * R0 * 0.4 + rt.z * Math.sin(a0) * R0),
        q2.set(fx.x + fx.fx * Math.cos(a1) * R0 * 0.4 + rt.x * Math.sin(a1) * R0, fx.y + Math.cos(a1) * R0 * 0.6, fx.z + fx.fz * Math.cos(a1) * R0 * 0.4 + rt.z * Math.sin(a1) * R0), 1.4 * t, C('#ffffff'));
    }
  };
  // Shenron: the seven balls glow, a pillar of light, and the Eternal Dragon coils up into the sky.
  FX_PAINT.db_shenron = function (fx) {
    const age = fx.max - fx.life, grow = Math.min(1, age / 1.6), fade = Math.min(1, fx.life / 0.8), k = grow * fade;
    const x = fx.x, z = fx.z, g = groundH(x, z);
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU;
      dragonBall(this, q1.set(x + Math.cos(a) * 16, g + 3, z + Math.sin(a) * 16), 3);
    }
    if (age < 1.6) this.seg(this.gcyl, q1.set(x, g, z), q2.set(x, g + 600 * grow, z), 12 * (1 - grow) + 3, C('#fff3a0'));
    const green = C('#3f9a4a'), belly = C('#d8c070'), n = 40, H0 = 230 * k, t = wtime() * 0.5;
    for (let i = 0; i <= n; i++) {
      const s = i / n, R0 = (58 - 26 * s) * (0.4 + 0.6 * k), a = s * TAU * 1.8 + t;
      const p = (i % 2 ? q3 : q4).set(x + Math.cos(a) * R0, g + 14 + s * H0, z + Math.sin(a) * R0);
      const rad = (11 - 4 * s) * (0.3 + 0.7 * k);
      this.ball(this.sph, p, rad, green);
      if (i) this.seg(this.cyl, i % 2 ? q4 : q3, p, rad * 0.96, green);
      if (i % 3 === 0) this.spike(q5.set(p.x, p.y + rad * 0.7, p.z), _Y, rad * 0.35, rad * 0.9, belly);
    }
    if (k < 0.35) return;
    // The head, at the top of the coil, looking out over the field.
    const aTop = TAU * 1.8 + t, Rt = 32 * (0.4 + 0.6 * k);
    const F = q6.set(Math.cos(aTop), 0, Math.sin(aTop)), Rr = q7.set(-Math.sin(aTop), 0, Math.cos(aTop));
    const hd = q8.set(x + F.x * Rt * 1.4, g + 14 + H0 + 14, z + F.z * Rt * 1.4), hs = 1.4 * k;
    ax(this, this.sph, hd, Rr, _Y, F, 10 * hs, 9 * hs, 14 * hs, green);
    ax(this, this.sph, this.at(q1, hd, F, 13 * hs, _Y, -2 * hs), Rr, _Y, F, 7 * hs, 5 * hs, 9 * hs, green);
    ax(this, this.sph, this.at(q1, hd, F, 12 * hs, _Y, -7 * hs), Rr, _Y, F, 6 * hs, 2 * hs, 8 * hs, belly);
    for (const sd of [-1, 1]) {
      this.ball(this.gsph, this.at(q1, hd, F, 8 * hs, _Y, 5 * hs, Rr, sd * 6 * hs), 2.2 * hs, C('#ff3a3a'));
      this.spike(this.at(q1, hd, F, -4 * hs, _Y, 7 * hs, Rr, sd * 5 * hs), q2.copy(_Y).addScaledVector(F, -0.8).addScaledVector(Rr, sd * 0.4).normalize(), 2 * hs, 16 * hs, belly);
      this.seg(this.gcyl, this.at(q1, hd, F, 18 * hs, Rr, sd * 3 * hs), this.at(q2, hd, F, 30 * hs, Rr, sd * 18 * hs, _Y, -6 * hs + Math.sin(wtime() * 2 + sd) * 4), 0.6 * hs, C('#ffe9a0'));
    }
  };
  // Majin Buu's candy beam: a pink ray from his antenna, sparkles round whoever it hits.
  FX_PAINT.db_candybeam = function (fx) {
    const u = fx.u, T = fx.T;
    if (!u || !T || !u.alive) return;
    const h = u.body.pts[J.HEAD], S = u.S, a = q3.set(h.x - u.fx * 4 * S, h.y + 11 * S, h.z - u.fz * 4 * S), b = T.body.pts[J.CHEST], t = wtime() * 20;
    for (let i = 0; i <= 14; i++) {
      const s = i / 14, w = Math.sin(s * 12 + t) * 4;
      this.ball(this.gsph, q1.set(lerp(a.x, b.x, s), lerp(a.y, b.y, s) + w, lerp(a.z, b.z, s)), 1.8, C(i % 2 ? '#ff7ab0' : '#ffd1e6'));
    }
    this.seg(this.gcyl, a, b, 0.7, C('#ff9ad0'));
    for (let i = 0; i < 5; i++) this.ball(this.gsph, q1.set(b.x + (Math.random() - 0.5) * 24, b.y + (Math.random() - 0.5) * 24, b.z + (Math.random() - 0.5) * 24), 1.2, C(i % 2 ? '#ffffff' : '#ff7ab0'));
  };
  // The Death Ball forming over Frieza's fingertip.
  FX_PAINT.db_dball = function (fx) {
    const u = fx.u;
    if (!u || !u.alive || !(u.casting > 0)) return;
    const k = 1 - fx.life / fx.max, h = u.body.pts[J.HEAD], hn = u.body.pts[J.RHAND], S = u.S;
    const p = q3.set(h.x, h.y + 40 * S * Math.min(1, 0.3 + k), h.z), R0 = 2 + 18 * k;
    this.ball(this.gsph, p, R0, C('#ff5a2a'));
    this.ball(this.gsph, p, R0 * 0.6, C('#ffb070'));
    this.ball(this.puff, p, R0 * 1.4, C('#ff8a4a'));
    this.seg(this.gcyl, hn, p, 0.5, C('#ffb070'));
  };
  // A warning ring where the ground is about to go up.
  FX_PAINT.db_mark = function (fx) {
    const t = fx.life / fx.max, g = groundH(fx.x, fx.z) + 2, n = 20;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + t * 2, R0 = fx.r * (0.4 + 0.6 * t);
      this.ball(this.gsph, q1.set(fx.x + Math.cos(a) * R0, g, fx.z + Math.sin(a) * R0), 2, C('#ffb347'));
    }
  };
  // Giant Storm: the ground erupts in a pillar of light, rocks flying.
  FX_PAINT.db_pillar = function (fx) {
    const t = fx.life / fx.max, k = 1 - t;
    this.seg(this.gcyl, q1.set(fx.x, fx.y, fx.z), q2.set(fx.x, fx.y + 40 + 260 * Math.min(1, k * 3), fx.z), fx.r * 0.7 * t + 2, C('#ffe9a0'));
    this.seg(this.gcyl, q1, q2, fx.r * 0.3 * t + 1, C('#ffffff'));
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785 + fx.x * 0.01, R0 = fx.r * 0.5 * (0.5 + k), rise = k * (160 + (i % 3) * 70) - 220 * k * k;
      ax(this, this.box, q3.set(fx.x + Math.cos(a) * R0, fx.y + Math.max(2, rise), fx.z + Math.sin(a) * R0), _X, _Y, _Z, 5, 4, 5, C('#8a7458'));
    }
  };
  // Piccolo's arm shooting out to grab someone.
  FX_PAINT.db_stretch = function (fx) {
    const u = fx.u, T = fx.T;
    if (!u || !u.alive || !T || !T.alive) return;
    const k = 1 - fx.life / fx.max, ext = Math.min(1, k / 0.42), S = u.S;
    const sh = q3.set(u.body.pts[J.CHEST].x - u.fz * 6.4 * S, u.body.pts[J.CHEST].y - 2 * S, u.body.pts[J.CHEST].z + u.fx * 6.4 * S), c = T.body.pts[J.CHEST];
    const end = q4.set(lerp(sh.x, c.x, ext), lerp(sh.y, c.y, ext), lerp(sh.z, c.z, ext));
    this.seg(this.cyl, sh, end, 2.6 * S, C(NAMEK));
    this.ball(this.sph, end, 3.4 * S, C(NAMEK));
  };
  // The crowd goes wild for Mr. Satan: confetti.
  FX_PAINT.db_cheer = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    const h = u.body.pts[J.HEAD], k = 1 - fx.life / fx.max, S = u.S, cols = ['#ffe14a', '#ff5f5f', '#5fb4ff', '#7fe08a', '#ffffff'];
    for (let i = 0; i < 12; i++) {
      const a = i * 0.52 + u.id, R0 = (6 + k * 26 + (i % 3) * 4) * S;
      ax(this, this.box, q1.set(h.x + Math.cos(a) * R0, h.y + (8 + Math.sin(k * PI + i) * 10 - k * 12) * S, h.z + Math.sin(a) * R0), _X, _Y, _Z, 1.4 * S, 0.4 * S, 1 * S, C(cols[i % 5]));
    }
  };
  // Where Yamcha fell: a crater, and him in it.
  FX_PAINT.db_crater = function (fx) {
    const g = groundH(fx.x, fx.z);
    ax(this, this.sph, q1.set(fx.x, g + 0.2, fx.z), _X, _Y, _Z, 24, 0.6, 24, C('#4a3a2a'));
    ax(this, this.torus, q1.set(fx.x, g + 0.5, fx.z), _X, _Y, _Z, 26, 8, 26, C('#8a7458'));
  };
  // Vegeta's Power Ball: an artificial moon thrown up into the sky.
  FX_PAINT.db_moon = function (fx) {
    const age = fx.max - fx.life, rise = Math.min(1, age / 1.5), fade = Math.min(1, fx.life / 1);
    const p = q1.set(fx.x, fx.y + rise * 220, fx.z);
    this.ball(this.gsph, p, (5 + 17 * rise) * fade, C('#f6f6ff'));
    this.ball(this.puff, p, (9 + 32 * rise) * fade, C('#cfe0ff'));
  };

  // ---------- states worn on the body ----------
  OVERLAYS.push(function (u, f, up, r, S, team, col) {
    if (!u.alive || u.vanished) return;
    // The Spirit Bomb growing over Goku's raised hands.
    if (u.dbBomb && u.casting > 0) {
      const h = u.body.pts[J.HEAD], P0 = u.dbBomb.power, R0 = 24 * (1 + Math.min(1.6, P0 / 40)) * Math.min(1, 0.3 + P0 / 20);
      const p = q3.set(h.x, h.y + (40 + Math.min(40, P0)) * S, h.z), k = 1 + Math.sin(wtime() * 6) * 0.04;
      this.ball(this.gsph, p, R0 * 0.78 * k, C('#e8fbff'));
      this.ball(this.puff, p, R0 * 1.15 * k, C('#7fd6ff'));
      for (const hn of [u.body.pts[J.RHAND], u.body.pts[J.LHAND]]) this.seg(this.gcyl, hn, p, 0.4, C('#bff4ff'));
    }
    // Cell swelling up to explode, flashing as it gets close.
    if (u.dbInflate) {
      const k = Math.min(1, u.dbInflate.t / u.dbInflate.lock), pe = u.body.pts[J.PELVIS];
      const R0 = (9 + 19 * k) * S * (1 + Math.sin(wtime() * (6 + 24 * k)) * 0.04 * k);
      const hot = k > 0.6 && Math.sin(wtime() * (20 + 30 * k)) > 0;
      this.ball(this.sph, pe, R0, col(hot ? '#ffb347' : CELL));
      for (let i = 0; i < 12; i++) {
        const y = 1 - (i + 0.5) / 12 * 2, s = Math.sqrt(1 - y * y), a = i * 2.4;
        this.ball(this.sph, q1.set(pe.x + Math.cos(a) * s * R0, pe.y + y * R0, pe.z + Math.sin(a) * s * R0), (1.2 + k) * S, col('#1f1b22'));
      }
    }
    // Ginyu's in there: his horns on whoever's body he took.
    if (u.dbGinyu) {
      const H = u.body.pts[J.HEAD];
      for (const sd of [-1, 1]) this.spike(this.at(q1, H, up, 6.4 * S, r, sd * 3.4 * S), q2.copy(up).addScaledVector(r, sd * 0.25).normalize(), 1.4 * S, 6 * S, C('#2a2433'));
      this.ball(this.gsph, this.at(q1, H, up, 14 * S), 1.6 * S, C('#c88aff'));
    }
    // About to blow: a Saibaman (or Chiaotzu) glowing on someone's back.
    if (u.dbLatch && u.dbLatch.on && u.dbLatch.t < 0.7) this.ball(this.gsph, u.body.pts[J.CHEST], (3 + Math.random() * 4) * S, C(Math.random() < 0.5 ? '#ffffff' : '#ff5f5f'));
  });
})();
