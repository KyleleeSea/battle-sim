'use strict';
// How the Odyssey looks: Odysseus' felt cap and great bow, the household of Ithaca, grey-eyed Athena with her aegis
// and owl, Poseidon's trident, the one-eyed Cyclops, Scylla's six necks, the Charybdis whirlpool, Sirens, shades of
// the dead, and the hounds, boars, pigs, wolves and lions. Visual only.

(() => {
  const V = () => new THREE.Vector3();
  const q1 = V(), q2 = V(), q3 = V(), q4 = V(), q5 = V(), q6 = V(), q7 = V(), q8 = V(), q9 = V(), q10 = V();
  const wtime = () => (typeof W !== 'undefined' && W ? W.time : performance.now() / 1000);
  const BRONZE = '#c9963c', GOLD = '#f4c542', LINEN = '#efe6d2', WOOD = '#7a5232', OLIVE = '#7a6a3a', SANDAL = '#6e4b30', GHOST = '#bcd4ff';
  const mid = (out, a, b) => out.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);

  // ---------- outfits ----------
  const TUNIC = { limbs: 'skin', legs: 'skin', boot: SANDAL, belt: 'dark' };
  Object.assign(LOOK, {
    od_odysseus: { torso: '#b8873a', limbs: 'skin', legs: 'skin', boot: SANDAL, belt: 'main' },
    od_crewman: TUNIC, od_elpenor: TUNIC,
    od_telemachus: { torso: LINEN, limbs: 'skin', legs: 'skin', boot: SANDAL, belt: 'main' },
    od_penelope: { torso: '#3a4a8a', limbs: '#3a4a8a', legs: '#3a4a8a', boot: '#5a4632', belt: 'main' },
    od_eumaeus: { torso: '#7a5a3a', limbs: 'skin', legs: 'skin', boot: '#5a4632', belt: 'main' },
    od_athena: { torso: LINEN, limbs: 'skin', legs: LINEN, boot: BRONZE, belt: 'main' },
    od_aeolus: { torso: '#7f9ab8', limbs: '#7f9ab8', legs: '#7f9ab8', boot: '#e8eef4', belt: 'main' },
    od_calypso: { torso: '#3aa0a8', limbs: 'skin', legs: '#3aa0a8', boot: GOLD, belt: 'main' },
    od_circe: { torso: '#6b2a7a', limbs: 'skin', legs: '#6b2a7a', boot: GOLD, belt: 'main' },
    od_siren: { torso: '#c9a06a', limbs: 'skin', legs: '#b88a52', boot: '#e0a030', belt: 'main' },
    od_polyphemus: { torso: 'skin', limbs: 'skin', legs: 'skin', hands: 'skin', boot: 'skin', belt: 'main', noEyes: true },
    od_laestrygonian: { torso: 'skin', limbs: 'skin', legs: 'skin', hands: 'skin', boot: 'skin', belt: 'main' },
    od_poseidon: { torso: 'skin', limbs: 'skin', legs: '#2a6a8a', boot: BRONZE, belt: 'main' },
    od_lotuseater: { torso: '#f4efe4', limbs: 'skin', legs: '#f4efe4', boot: '#c9a46a', belt: 'main' },
    od_suitor: { torso: '#e8dcc0', limbs: 'skin', legs: 'skin', boot: '#5a4632', belt: 'main' },
    od_antinous: { torso: '#8a2a3a', limbs: 'skin', legs: '#8a2a3a', boot: '#3a2a22', belt: 'main' },
  });
  Object.assign(SKIN_OF, { od_polyphemus: '#c99470', od_laestrygonian: '#9a6a4a', od_poseidon: '#d9b08a', od_siren: '#f3d2b6', od_athena: '#f6d8bf', od_aeolus: '#e8c4a4', od_eumaeus: '#d8a880' });
  const SUITOR_COATS = ['#c0302a', '#2a8a5a', '#8a3ab0', '#e07a2a', '#3a6ad8', '#d84a8a', '#c9a020', '#5a8a9a'];
  const SUITOR_HAIR = ['#2b1d16', '#6b4a2e', '#3a2a22', '#a07a4a', '#151214'];

  // ---------- shared pieces ----------
  function hair(P, H, f, up, r, S, hex, col, o = {}) {
    P.axes(P.dome, P.at(q1, H, up, (o.lift ?? 1.2) * S, f, -(o.back || 0) * S), r, up, f, (o.rx || 8.6) * S, (o.ry || 7.2) * S, (o.rz || o.rx || 8.6) * S, col(hex));
  }
  // Hair down the back, to a length in S.
  function longHair(P, H, f, up, r, S, hex, col, len) {
    hair(P, H, f, up, r, S, hex, col, { back: 0.5 });
    P.axes(P.box, P.at(q1, H, f, -5.6 * S, up, -(len / 2 - 3) * S), r, up, f, 12.5 * S, len * S, 3.4 * S, col(hex));
  }
  // Tight curls all over, the Homeric hero's "hyacinth" hair.
  function curls(P, H, f, up, r, S, hex, col) {
    hair(P, H, f, up, r, S, hex, col, { ry: 7.4 });
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * TAU;
      P.ball(P.sph, P.at(q1, H, r, Math.cos(a) * 7.6 * S, f, Math.sin(a) * 7.6 * S - 0.6 * S, up, 2.6 * S), 2.2 * S, col(hex));
    }
  }
  function beard(P, H, f, up, r, S, hex, col, len = 1) {
    P.axes(P.sph, P.at(q1, H, f, 5.4 * S, up, (-3.8 - len) * S), r, up, f, 6.2 * S, (4 + len * 1.8) * S, 4 * S, col(hex));
    P.axes(P.box, P.at(q1, H, f, 7.5 * S, up, -2.5 * S), r, up, f, 5.4 * S, 1.2 * S, 1.2 * S, col(hex));
  }
  // A cloak (chlamys or himation) down the back, pinned at the shoulder with a gold brooch.
  function cloak(P, u, f, up, r, S, hex, col, len = 26) {
    const ch = u.body.pts[J.CHEST], pe = u.body.pts[J.PELVIS];
    mid(q2, ch, pe);
    P.axes(P.box, P.at(q3, q2, f, -7.4 * S, up, (1 + (26 - len) / 2) * S), r, up, f, 15 * S, len * S, 1.2 * S, col(hex));
    P.ball(P.sph, P.at(q3, ch, r, 5.6 * S, up, 2.4 * S, f, 3 * S), 1.3 * S, C(GOLD));
  }
  // A long skirt from the waist to the ankles; a short one for a man's tunic.
  function skirt(P, u, f, up, r, S, hex, col, rad = 10.5, len = 24) {
    P.spike(P.at(q1, u.body.pts[J.PELVIS], up, -(len - 4) * S), up, rad * S, len * S, col(hex));
  }
  function hem(P, u, f, up, r, S, hex, col) { skirt(P, u, f, up, r, S, hex, col, 8.4, 13); }
  // A bronze cap of a helmet, with a crest in the team's colour.
  function helmet(P, H, f, up, r, S, col, crestHex, tall) {
    P.axes(P.dome, P.at(q1, H, up, 1.4 * S), r, up, f, 9 * S, 8 * S, 9.2 * S, col(BRONZE));
    for (const sd of [-1, 1]) P.axes(P.box, P.at(q1, H, r, sd * 7.4 * S, up, -2 * S, f, 2 * S), r, up, f, 1.4 * S, 6 * S, 5 * S, col(BRONZE));
    if (crestHex) {
      P.axes(P.box, P.at(q1, H, up, (tall ? 12 : 10.5) * S, f, -1 * S), r, up, f, 1.8 * S, (tall ? 7 : 4.6) * S, 15 * S, col(crestHex));
      P.axes(P.box, P.at(q1, H, up, (tall ? 6 : 6) * S, f, -9 * S), r, up, f, 1.6 * S, (tall ? 10 : 7) * S, 2.6 * S, col(crestHex));
    }
  }
  // The pilos: a conical felt cap. Odysseus wears one in every Greek painting of him.
  function pilos(P, H, f, up, r, S, hex, col) {
    P.spike(P.at(q1, H, up, 3 * S, f, -0.6 * S), up, 8.6 * S, 10 * S, col(hex));
    P.seg(P.cyl, P.at(q1, H, up, 2.6 * S, f, -0.6 * S), P.at(q2, H, up, 3.6 * S, f, -0.6 * S), 8.9 * S, col(hex));
  }
  // A wreath of leaves round the head (laurel, ivy or flowers).
  function wreath(P, H, f, up, r, S, hex, n = 9, berry) {
    for (let k = 0; k < n; k++) {
      const a = k / n * TAU;
      P.ball(P.sph, P.at(q1, H, r, Math.cos(a) * 8.4 * S, f, Math.sin(a) * 8.4 * S, up, 3.6 * S), (berry && k % 2 ? 1.4 : 1.8) * S, C(berry && k % 2 ? berry : hex));
    }
  }
  function diadem(P, H, f, up, r, S, hex, col) {
    P.axes(P.torus, P.at(q1, H, up, 3.4 * S), r, up, f, 8.3 * S, 8.3 * S, 8.3 * S, col(hex));
    P.ball(P.sph, P.at(q1, H, up, 3.8 * S, f, 8.2 * S), 1.3 * S, C(GOLD));
  }
  // A held object's frame from a hand: forearm direction d, sideways X, broad axis Z.
  function handFrame(P, u, left) {
    const B = u.body.pts, h = B[left ? J.LHAND : J.RHAND];
    P.weaponFrame(h, B[left ? J.LELB : J.RELB]);
    return h;
  }
  function cup(P, h, d, X, Z, S, hex, col) {
    P.seg(P.cyl, P.at(q1, h, d, 1 * S), P.at(q2, h, d, 3 * S, Z, 0.5 * S), 0.6 * S, col(hex));
    P.seg(P.cyl, P.at(q1, h, d, 3 * S, Z, 0.5 * S), P.at(q2, h, d, 3 * S, Z, 2.2 * S), 3.4 * S, col(hex));
  }
  const casting = (u, id) => u.casting > 0 && u.castSk && u.castSk.id === id;
  // A big ring on the ground as a circle of beads (a torus that size would be far too fat).
  function ring(P, batch, x, y, z, R0, size, hex, n) {
    n = n || Math.max(12, Math.min(48, Math.round(R0 / 9)));
    for (let i = 0; i < n; i++) { const a = i / n * TAU; P.ball(batch, q9.set(x + Math.cos(a) * R0, y, z + Math.sin(a) * R0), size, C(hex)); }
  }

  // ---------- Odysseus and his companions ----------
  HATS.od_odysseus = function (u, H, f, up, r, S, team, col) {
    curls(this, H, f, up, r, S, '#3a2a1e', col);
    beard(this, H, f, up, r, S, '#3a2a1e', col, 1.2);
    pilos(this, H, f, up, r, S, '#c9a46a', col);
    cloak(this, u, f, up, r, S, team.main, col);
    hem(this, u, f, up, r, S, '#8a3a2a', col);
    // Bronze greaves.
    for (const sd of [-1, 1]) {
      const kn = u.body.pts[sd < 0 ? J.LKNEE : J.RKNEE], ft = u.body.pts[sd < 0 ? J.LFOOT : J.RFOOT];
      this.seg(this.cyl, q1.set(kn.x * 0.8 + ft.x * 0.2, kn.y * 0.8 + ft.y * 0.2, kn.z * 0.8 + ft.z * 0.2), q2.set(kn.x * 0.15 + ft.x * 0.85, kn.y * 0.15 + ft.y * 0.85, kn.z * 0.15 + ft.z * 0.85), 3.6 * S, col(BRONZE));
    }
    // The fire-hardened olive stake, its point glowing.
    if (casting(u, 'od_olivestake')) {
      const a = u.body.pts[J.LHAND], b = u.body.pts[J.RHAND], c = mid(q3, a, b);
      this.seg(this.cyl, this.at(q1, c, f, -16 * S), this.at(q2, c, f, 22 * S, up, 2 * S), 2 * S, col(OLIVE));
      this.spike(this.at(q1, c, f, 22 * S, up, 2 * S), f, 2 * S, 5 * S, C('#3a2418'));
      this.ball(this.gsph, this.at(q1, c, f, 26 * S, up, 2 * S), (1.8 + Math.random() * 0.8) * S, C(Math.random() < 0.5 ? '#ffb347' : '#ff6b3a'));
    }
  };
  HATS.od_crew = function (u, H, f, up, r, S, team, col) {
    const v = u.id % 4;
    if (v === 0) pilos(this, H, f, up, r, S, '#b8945a', col);
    else if (v === 1) helmet(this, H, f, up, r, S, col, null);
    else { hair(this, H, f, up, r, S, ['#3a2a22', '#6b4a2e', '#151214'][u.id % 3], col); this.axes(this.torus, this.at(q1, H, up, 3 * S), r, up, f, 8.4 * S, 8.4 * S, 8.4 * S, col(team.dark)); }
    if (u.id % 3) beard(this, H, f, up, r, S, ['#3a2a22', '#6b4a2e', '#2b1d16'][u.id % 3], col, 0.4);
    hem(this, u, f, up, r, S, team.main, col);
  };
  HATS.od_elpenor = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#a07a4a', col, { ry: 6.6 });
    wreath(this, H, f, up, r, S, '#4f8a3a', 10, '#5a2a6a');   // ivy and grapes
    for (const sd of [-1, 1]) this.ball(this.sph, this.at(q1, H, f, 6.6 * S, up, -2.2 * S, r, sd * 4 * S), 1.6 * S, C('#ff9a9a'));   // flushed
    hem(this, u, f, up, r, S, team.main, col);
  };

  // ---------- Ithaca ----------
  HATS.od_telemachus = function (u, H, f, up, r, S, team, col) {
    curls(this, H, f, up, r, S, '#6b4a2e', col);
    this.axes(this.torus, this.at(q1, H, up, 3.2 * S), r, up, f, 8.5 * S, 8.5 * S, 8.5 * S, col(team.main));
    hem(this, u, f, up, r, S, LINEN, col);
    cloak(this, u, f, up, r, S, team.dark, col, 20);
  };
  HATS.od_penelope = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#2b1d16', col);
    this.ball(this.sph, this.at(q1, H, f, -7 * S, up, 1 * S), 3.6 * S, col('#2b1d16'));   // the bun
    // A veil over the head and down the back.
    this.axes(this.dome, this.at(q1, H, up, 1.6 * S, f, -1.4 * S), r, up, f, 9.6 * S, 8.6 * S, 9.6 * S, col('#d8d0e8'));
    this.axes(this.box, this.at(q1, H, f, -7.6 * S, up, -9 * S), r, up, f, 15 * S, 22 * S, 1 * S, col('#d8d0e8'));
    skirt(this, u, f, up, r, S, '#3a4a8a', col);
    this.axes(this.torus, this.at(q1, u.body.pts[J.PELVIS], up, -16 * S), r, up, f, 8.2 * S, 8.2 * S, 8.2 * S, col(team.main));   // the hem's border
    // At her loom: the shroud for Laertes, growing.
    if (casting(u, 'od_weave') || casting(u, 'od_unravel')) {
      const c = this.at(q3, u.body.pts[J.CHEST], f, 14 * S, up, -6 * S);
      for (const sd of [-1, 1]) this.seg(this.cyl, this.at(q1, c, r, sd * 9 * S, up, -20 * S), this.at(q2, c, r, sd * 9 * S, up, 12 * S), 0.8 * S, col(WOOD));
      this.seg(this.cyl, this.at(q1, c, r, -10 * S, up, 11 * S), this.at(q2, c, r, 10 * S, up, 11 * S), 0.8 * S, col(WOOD));
      const k = casting(u, 'od_weave') ? Math.min(1, u.castT / 1) : Math.max(0, 1 - u.castT / 0.8);
      this.axes(this.box, this.at(q1, c, up, 10 * S - k * 9 * S), r, up, f, 17 * S, k * 18 * S + 0.5 * S, 0.4 * S, C('#f4efe4'));
    } else {
      const h = u.body.pts[J.LHAND];
      this.seg(this.cyl, this.at(q1, h, up, -3 * S), this.at(q2, h, up, 6 * S), 0.5 * S, col(WOOD));   // distaff
      this.ball(this.sph, this.at(q1, h, up, 5 * S), 1.8 * S, C('#f4efe4'));
    }
  };
  HATS.od_eumaeus = function (u, H, f, up, r, S, team, col) {
    this.axes(this.dome, this.at(q1, H, up, 1.8 * S), r, up, f, 9 * S, 6.4 * S, 9 * S, col('#6e4b30'));   // leather cap
    beard(this, H, f, up, r, S, '#cfc8bc', col, 1.4);
    hem(this, u, f, up, r, S, '#7a5a3a', col);
    // A goatskin cloak, spotted.
    const ch = u.body.pts[J.CHEST], pe = u.body.pts[J.PELVIS];
    mid(q2, ch, pe);
    this.axes(this.box, this.at(q3, q2, f, -7.4 * S, up, 2 * S), r, up, f, 15 * S, 22 * S, 1.4 * S, col('#8a6a4a'));
    for (const [a, b] of [[-3, 4], [4, 0], [-2, -5]]) this.ball(this.sph, this.at(q3, q2, f, -8.3 * S, up, (2 + b) * S, r, a * S), 1.6 * S, col('#e8dcc0'));
    this.ball(this.sph, this.at(q3, ch, r, 5.6 * S, up, 2.4 * S, f, 3 * S), 1.3 * S, col(team.main));
  };

  // ---------- the gods and immortals ----------
  HATS.od_athena = function (u, H, f, up, r, S, team, col) {
    longHair(this, H, f, up, r, S, '#5a3a22', col, 14);
    // A Corinthian helmet pushed up on her brow, with a tall crest.
    this.axes(this.dome, this.at(q1, H, up, 3.4 * S, f, -0.6 * S), r, up, f, 9.2 * S, 8 * S, 9.4 * S, col(BRONZE));
    this.axes(this.box, this.at(q1, H, up, 6 * S, f, 7.6 * S), r, up, f, 9 * S, 4 * S, 1.6 * S, col(BRONZE));
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, H, up, 6.4 * S, f, 8.2 * S, r, sd * 2.6 * S), r, up, f, 2.4 * S, 1 * S, 0.6 * S, C(PAL.ink));
    this.axes(this.box, this.at(q1, H, up, 15 * S, f, -1 * S), r, up, f, 1.8 * S, 8 * S, 17 * S, col(team.main));
    this.axes(this.box, this.at(q1, H, up, 7 * S, f, -10 * S), r, up, f, 1.6 * S, 14 * S, 3 * S, col(team.main));
    for (const sd of [-1, 1]) this.ball(this.gsph, this.at(q1, H, f, 7.7 * S, up, -0.1 * S, r, sd * 2.7 * S), 0.9 * S, C('#9fb8c8'));   // grey eyes
    skirt(this, u, f, up, r, S, LINEN, col, 11, 25);
    // The aegis: a scaly goatskin cape with the Gorgon's face on the breast.
    const ch = u.body.pts[J.CHEST];
    this.axes(this.sph, this.at(q1, ch, up, 2.4 * S, f, -0.5 * S), r, up, f, 8.4 * S, 5 * S, 8 * S, col('#c9b060'));
    for (let k = 0; k < 8; k++) {
      const a = (k / 7 - 0.5) * PI * 1.3;
      this.spike(this.at(q1, ch, r, Math.sin(a) * 8 * S, f, Math.cos(a) * 6 * S, up, -1 * S), this.at(q2, up, up, -1, r, Math.sin(a) * 0.6, f, Math.cos(a) * 0.4), 1 * S, 3.4 * S, col('#5a7a3a'));   // snakes on the fringe
    }
    const g = this.at(q3, ch, f, 7.4 * S, up, 0.4 * S);
    this.ball(this.sph, g, 2.6 * S, col('#e8d0a8'));
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; this.ball(this.sph, this.at(q1, g, r, Math.cos(a) * 2.8 * S, up, Math.sin(a) * 2.8 * S, f, 0.2 * S), 0.8 * S, col('#5a7a3a')); }
    // Her owl, on the right shoulder.
    const o = this.at(q4, ch, r, 7 * S, up, 5.4 * S, f, -1 * S);
    this.axes(this.sph, o, r, up, f, 2.2 * S, 3 * S, 2.2 * S, col('#8a7a62'));
    const oh = this.at(q5, o, up, 3.4 * S);
    this.ball(this.sph, oh, 2 * S, col('#9a8a72'));
    for (const sd of [-1, 1]) {
      this.ball(this.sph, this.at(q1, oh, f, 1.5 * S, r, sd * 0.9 * S, up, 0.2 * S), 0.8 * S, C('#ffe08a'));
      this.ball(this.sph, this.at(q1, oh, f, 2.1 * S, r, sd * 0.9 * S, up, 0.2 * S), 0.35 * S, C(PAL.ink));
    }
  };
  HATS.od_poseidon = function (u, H, f, up, r, S, team, col) {
    longHair(this, H, f, up, r, S, '#cfe2e6', col, 12);
    beard(this, H, f, up, r, S, '#cfe2e6', col, 2.4);
    // A crown of spikes like breaking waves.
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * TAU;
      this.spike(this.at(q1, H, r, Math.cos(a) * 7.8 * S, f, Math.sin(a) * 7.8 * S, up, 3.4 * S), this.at(q2, up, r, Math.cos(a) * 0.25, f, Math.sin(a) * 0.25), 1.4 * S, 5 * S, col(GOLD));
    }
    this.axes(this.torus, this.at(q1, H, up, 3.4 * S), r, up, f, 8.4 * S, 8.4 * S, 8.4 * S, col(GOLD));
    cloak(this, u, f, up, r, S, team.main, col, 28);
    skirt(this, u, f, up, r, S, '#2a6a8a', col, 10, 22);
    // Sea foam about his feet.
    if (u.alive && Math.random() < 0.4) for (const j of [J.LFOOT, J.RFOOT]) { const p = u.body.pts[j]; this.ball(this.puff, q1.set(p.x + (Math.random() - 0.5) * 10 * S, p.y + 2, p.z + (Math.random() - 0.5) * 10 * S), (2 + Math.random() * 2) * S, C('#e6f6ff')); }
  };
  HATS.od_aeolus = function (u, H, f, up, r, S, team, col) {
    longHair(this, H, f, up, r, S, '#f2f2f6', col, 10);
    beard(this, H, f, up, r, S, '#f2f2f6', col, 2);
    skirt(this, u, f, up, r, S, '#7f9ab8', col, 10, 24);
    // Standing on a cloud.
    const ft = mid(q5, u.body.pts[J.LFOOT], u.body.pts[J.RFOOT]);
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * TAU + wtime() * 0.4;
      this.ball(this.puff, q1.set(ft.x + Math.cos(a) * 9 * S, ft.y - 3 * S + Math.sin(a * 2) * 1.2 * S, ft.z + Math.sin(a) * 9 * S), 6.5 * S, C('#f4f8ff'));
    }
    this.ball(this.sph, q1.set(ft.x, ft.y - 4 * S, ft.z), 8 * S, C('#e8eef8'));
    // The ox-hide bag of winds, tied with a silver cord (and a ribbon in his side's colour).
    const open = casting(u, 'od_bagofwinds');
    const h = open ? mid(q6, u.body.pts[J.LHAND], u.body.pts[J.RHAND]) : u.body.pts[J.LHAND];
    const bag = this.at(q2, h, up, -4 * S, f, open ? 3 * S : 0);
    this.axes(this.sph, bag, r, up, f, 5 * S, 6 * S, 5 * S, col('#8a5a32'));
    this.axes(this.torus, this.at(q1, bag, up, 4.6 * S), r, up, f, 2.4 * S, 2.4 * S, 2.4 * S, C(open ? '#ffffff' : '#c9d1dc'));
    this.ball(this.sph, this.at(q1, bag, up, 5 * S, f, 2.4 * S), 1.2 * S, col(team.main));
    if (open || (u.alive && Math.random() < 0.15)) this.ball(this.puff, this.at(q1, bag, up, 7 * S, f, 3 * S), (3 + Math.random() * 3) * S, C('#ffffff'));
  };
  HATS.od_calypso = function (u, H, f, up, r, S, team, col) {
    longHair(this, H, f, up, r, S, '#1d1a1e', col, 20);
    wreath(this, H, f, up, r, S, '#ffffff', 8, '#ff9ac8');
    skirt(this, u, f, up, r, S, '#3aa0a8', col, 10.5, 24);
    this.axes(this.torus, this.at(q1, u.body.pts[J.PELVIS], up, 2 * S), r, up, f, 7.4 * S, 7.4 * S, 7.4 * S, C(GOLD));   // the golden girdle
    // Her golden shuttle.
    const h = handFrame(this, u, true);
    this.axes(this.box, this.at(q1, h, this.wd, 3 * S), this.wx, this.wd, this.wz, 1 * S, 7 * S, 1.6 * S, col(GOLD));
  };
  HATS.od_circe = function (u, H, f, up, r, S, team, col) {
    longHair(this, H, f, up, r, S, '#e8c060', col, 18);
    // A braid over the shoulder.
    for (let k = 0; k < 5; k++) this.ball(this.sph, this.at(q1, H, r, 6 * S, f, 2 * S, up, (-4 - k * 3) * S), 1.8 * S, col('#d8b050'));
    diadem(this, H, f, up, r, S, GOLD, col);
    skirt(this, u, f, up, r, S, '#6b2a7a', col, 11, 24);
    this.axes(this.box, this.at(q1, u.body.pts[J.CHEST], f, 6.6 * S, up, -3 * S), r, up, f, 2 * S, 10 * S, 0.6 * S, col(team.main));
    // The golden cup of her drugged kykeon.
    const h = handFrame(this, u, true);
    cup(this, h, this.wd, this.wx, this.wz, S, GOLD, col);
    if (u.alive && Math.random() < 0.2) this.ball(this.gsph, this.at(q1, h, this.wd, 3 * S, this.wz, 3.6 * S), 0.9 * S, C('#c9e86a'));
  };

  // ---------- the dead ----------
  // Shades are see-through, legless wisps; Tiresias carries his golden staff.
  BODIES.od_ghost = function (u, f, up, r, S, team, col) {
    const B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST], hd = B[J.HEAD];
    const fade = u.alive ? 1 : 0.6, ghost = C(u.hitFlash > 0 ? '#ffffff' : u.odElpenor ? '#d0e4ff' : GHOST);
    this.seg(this.ghostC, pe, ch, 6.6 * S, ghost);
    this.ball(this.ghostS, ch, 6.8 * S, ghost);
    this.ball(this.ghostS, hd, 7.6 * S * fade, ghost);
    // A tail of mist instead of legs.
    const g = groundH(pe.x, pe.z);
    for (let k = 1; k <= 4; k++) {
      const t = k / 4, w = Math.sin(wtime() * 3 + u.id + k) * 2 * S;
      this.ball(this.ghostS, q1.set(pe.x - u.fx * t * 6 * S + r.x * w, Math.max(g + 3 * S, pe.y - t * 20 * S), pe.z - u.fz * t * 6 * S + r.z * w), (6 - t * 3.5) * S, ghost);
    }
    for (const sd of [-1, 1]) {
      const el = B[sd < 0 ? J.LELB : J.RELB], hn = B[sd < 0 ? J.LHAND : J.RHAND], sh = this.at(q2, ch, r, sd * 6 * S, up, -2 * S);
      this.seg(this.ghostC, sh, el, 2.6 * S, ghost);
      this.seg(this.ghostC, el, hn, 2.3 * S, ghost);
      this.ball(this.ghostS, hn, 2.8 * S, ghost);
    }
    if (!u.alive) return;
    if (u.key === 'od_tiresias') {
      beard(this, hd, f, up, r, S, '#e8f0ff', C, 2.6);
      // Blind white eyes, a fillet in his side's colour, and the golden staff.
      for (const sd of [-1, 1]) this.ball(this.gsph, this.at(q1, hd, f, 7.2 * S, up, 0.4 * S, r, sd * 2.7 * S), 1.3 * S, C('#ffffff'));
      this.axes(this.torus, this.at(q1, hd, up, 2.4 * S), r, up, f, 7.4 * S, 7.4 * S, 7.4 * S, C(team.main));
      const h = B[J.RHAND];
      this.seg(this.cyl, q1.set(h.x, h.y - 26 * S, h.z), q2.set(h.x, h.y + 14 * S, h.z), 0.9 * S, C(GOLD));
      this.ball(this.gsph, q1.set(h.x, h.y + 15 * S, h.z), 1.8 * S, C('#ffe08a'));
    } else {
      // Plain shades: hollow eyes that glow in their side's colour.
      for (const sd of [-1, 1]) this.ball(this.gsph, this.at(q1, hd, f, 7 * S, up, 0.4 * S, r, sd * 2.7 * S), 1.2 * S, C(team.light));
      if (u.odElpenor) { const h = B[J.RHAND]; this.seg(this.cyl, h, this.at(q1, h, up, 3 * S), 2.6 * S, C('#b8845a')); }   // still holding his cup
    }
  };

  // ---------- the monsters ----------
  HATS.od_cyclops = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#4a3422', col, { ry: 6.4, rx: 8.4, back: 3, lift: 2.5 });
    for (let k = 0; k < 6; k++) this.spike(this.at(q1, H, f, -5 * S, up, (5 - k) * S, r, (k - 2.5) * 2.4 * S), this.at(q2, f, f, -1, up, 0.6), 1.6 * S, 5 * S, col('#4a3422'));
    beard(this, H, f, up, r, S, '#4a3422', col, 2.6);
    // One round eye in the middle of his forehead, until the olive stake.
    const e = this.at(q3, H, f, 6.6 * S, up, 1.6 * S);
    this.axes(this.box, this.at(q1, H, f, 7.4 * S, up, 5.4 * S), r, up, f, 9 * S, 1.6 * S, 1.6 * S, col('#3a2a1e'));   // the brow
    if (u.odBlind > 0 || !u.alive) {
      this.ball(this.sph, e, 2.8 * S, C(u.alive ? '#6a1a1a' : '#4a2a2a'));
      if (u.alive && Math.random() < 0.5) this.ball(this.puff, this.at(q1, e, f, 2 * S, up, 2 + Math.random() * 6 * S), (1.5 + Math.random() * 2) * S, C('#8a8580'));
    } else {
      this.ball(this.sph, e, 3.3 * S, C('#f6f0e2'));
      this.ball(this.sph, this.at(q1, e, f, 2.4 * S), 1.7 * S, C('#5a7a2a'));
      this.ball(this.sph, this.at(q1, e, f, 3.3 * S), 0.9 * S, C(PAL.ink));
    }
    this.axes(this.box, this.at(q1, H, f, 7.2 * S, up, -3.2 * S), r, up, f, 6 * S, 1 * S, 1 * S, C('#5a2a22'));   // the mouth
    // The hilltop, held overhead before he throws it.
    if (casting(u, 'od_hilltop') && u.castT < u.castSk.lock * 0.6) {
      const c = this.at(q1, mid(q2, u.body.pts[J.LHAND], u.body.pts[J.RHAND]), up, 9 * S);
      this.ball(this.sph, c, 9 * S, C('#8a7d6a'));
      this.axes(this.dome, this.at(q2, c, up, 5 * S), r, up, f, 8 * S, 4 * S, 8 * S, C('#6a9a4a'));
    }
    // A sheepskin round the waist.
    const pe = u.body.pts[J.PELVIS];
    for (let k = 0; k < 9; k++) {
      const a = k / 9 * TAU;
      this.ball(this.sph, this.at(q1, pe, r, Math.cos(a) * 7.4 * S, f, Math.sin(a) * 6.6 * S, up, -3 * S), 2.8 * S, col('#efe8dc'));
    }
    // His club of green olive wood, as long as a ship's mast. (In the left hand: the right does the grabbing.)
    const h = handFrame(this, u, true), d = this.wd;
    this.seg(this.cyl, this.at(q1, h, d, -6 * S), this.at(q2, h, d, 10 * S), 1.6 * S, col(OLIVE));
    this.seg(this.cyl, this.at(q1, h, d, 10 * S), this.at(q2, h, d, 30 * S), 2.8 * S, col(OLIVE));
    this.ball(this.sph, this.at(q1, h, d, 30 * S), 2.9 * S, col('#6a5a2e'));
    this.ball(this.sph, this.at(q1, h, d, 20 * S, this.wx, 2.6 * S), 1 * S, col('#5a4a26'));
    // An armband in his side's colour.
    const ch = u.body.pts[J.CHEST], el = u.body.pts[J.RELB], sh = this.at(q4, ch, r, 6.4 * S, up, -2.2 * S);
    this.seg(this.cyl, q5.set(sh.x * 0.6 + el.x * 0.4, sh.y * 0.6 + el.y * 0.4, sh.z * 0.6 + el.z * 0.4), q6.set(sh.x * 0.35 + el.x * 0.65, sh.y * 0.35 + el.y * 0.65, sh.z * 0.35 + el.z * 0.65), 3.4 * S, col(team.main));
  };
  HATS.od_laestry = function (u, H, f, up, r, S, team, col) {
    for (let k = 0; k < 9; k++) {
      const a = k / 9 * TAU;
      this.spike(this.at(q1, H, r, Math.cos(a) * 5 * S, f, Math.sin(a) * 5 * S - 1 * S, up, 4 * S), this.at(q2, up, r, Math.cos(a) * 0.8, f, Math.sin(a) * 0.8 - 0.3), 2.2 * S, 7 * S, col('#2b1d16'));
    }
    this.axes(this.box, this.at(q1, H, f, 7.2 * S, up, 2.6 * S), r, up, f, 10 * S, 2.2 * S, 2 * S, col('#7a4a32'));   // heavy brow
    this.axes(this.box, this.at(q1, H, f, 7.3 * S, up, -3.4 * S), r, up, f, 6 * S, 2 * S, 1.6 * S, C('#5a1a1a'));
    for (const sd of [-1, 1]) this.spike(this.at(q1, H, f, 7.6 * S, up, -4 * S, r, sd * 2 * S), up, 0.7 * S, 2.6 * S, C('#f6f0e2'));   // tusks
    // A hide round the waist, and the harpoon.
    skirt(this, u, f, up, r, S, '#6a5a3a', col, 9, 12);
    const h = handFrame(this, u, false), d = this.wd;
    this.seg(this.cyl, this.at(q1, h, d, -20 * S), this.at(q2, h, d, 30 * S), 1 * S, col(WOOD));
    this.spike(this.at(q1, h, d, 30 * S), d, 1.8 * S, 7 * S, C(PAL.steel));
    this.spike(this.at(q1, h, d, 31 * S, this.wz, 1 * S), this.at(q2, d, d, -1, this.wz, 0.8), 0.7 * S, 3 * S, C(PAL.steel));
    // Bone necklace, and a band in his side's colour round the brow.
    this.axes(this.torus, this.at(q1, H, up, 2.4 * S), r, up, f, 8.6 * S, 8.6 * S, 8.6 * S, col(team.main));
  };
  HATS.od_siren = function (u, H, f, up, r, S, team, col) {
    longHair(this, H, f, up, r, S, '#a8442a', col, 16);
    diadem(this, H, f, up, r, S, team.main, col);
    const B = u.body.pts, ch = B[J.CHEST], pe = B[J.PELVIS], beat = Math.sin(wtime() * (casting(u, 'od_sirensong') ? 9 : 3) + u.id) * 0.4;
    // Wings from the shoulder blades.
    for (const sd of [-1, 1]) {
      const root = this.at(q3, ch, r, sd * 4.5 * S, f, -4 * S, up, 2 * S);
      for (let k = 1; k <= 5; k++) {
        const span = k * 4.4 * S, rise = (Math.sin(beat) * 0.8 + 0.5) * span * 0.6;
        const p = this.at(q4, root, r, sd * span, up, rise - k * 0.6 * S, f, -k * 1.6 * S);
        this.axes(this.sph, p, r, up, f, 3.4 * S, (8 - k) * S, 0.9 * S, col(k === 5 ? '#6a4a2a' : k % 2 ? '#c9a06a' : '#b8905a'));
      }
    }
    // A fan of tail feathers, and talons.
    for (let k = -2; k <= 2; k++) this.spike(this.at(q1, pe, f, -5 * S, up, -3 * S), this.at(q2, f, f, -1, up, -0.5, r, k * 0.3), 1.6 * S, 12 * S, col(k % 2 ? '#a07a4a' : '#c9a06a'));
    for (const j of [J.LFOOT, J.RFOOT]) for (const sd of [-1, 0, 1]) this.spike(B[j], this.at(q2, f, r, sd * 0.6, up, -0.2), 0.5 * S, 4 * S, C('#3a2a1e'));
  };
  HATS.od_lotus = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#2b1d16', col, { ry: 6.8 });
    wreath(this, H, f, up, r, S, '#ffb8d8', 8, '#ffe08a');
    // Heavy, contented eyelids.
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, H, f, 7.4 * S, up, 0.6 * S, r, sd * 2.7 * S), r, up, f, 2.8 * S, 1.4 * S, 1 * S, col(PAL.skin));
    skirt(this, u, f, up, r, S, '#f4efe4', col, 9.6, 22);
    this.axes(this.box, this.at(q1, u.body.pts[J.CHEST], f, 6.8 * S, up, -1 * S, r, 2 * S), r, up, f, 2 * S, 12 * S, 0.6 * S, col(team.main));
    if (!(u.act === 'attack' && u.fired)) lotusFlower(this, this.at(q2, u.body.pts[J.RHAND], up, 2 * S), 1.2 * S, f, up, r);
  };
  function lotusFlower(P, c, s, f, up, r) {
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * TAU;
      P.axes(P.sph, P.at(q9, c, r, Math.cos(a) * 1.8 * s, f, Math.sin(a) * 1.8 * s, up, 0.6 * s), r, up, f, 1.4 * s, 0.7 * s, 1.4 * s, C(k % 2 ? '#ffd8ec' : '#ffb8d8'));
    }
    P.ball(P.sph, c, 1 * s, C('#ffe08a'));
  }

  // ---------- the suitors ----------
  HATS.od_suitor = function (u, H, f, up, r, S, team, col) {
    curls(this, H, f, up, r, S, SUITOR_HAIR[u.id % SUITOR_HAIR.length], col);
    if (u.id % 2) wreath(this, H, f, up, r, S, '#5a9a3a', 9);
    // A bright himation slung over one shoulder.
    const ch = u.body.pts[J.CHEST], pe = u.body.pts[J.PELVIS], coat = SUITOR_COATS[u.id % SUITOR_COATS.length];
    this.seg(this.cyl, this.at(q1, ch, r, -2.5 * S, up, 1.5 * S), this.at(q2, pe, r, 2.5 * S, up, -1 * S), 7.4 * S, col(coat));
    hem(this, u, f, up, r, S, coat, col);
    // Tables held up against the arrows.
    if (u.alive && u.odTable > wtime()) {
      const c = this.at(q3, mid(q4, u.body.pts[J.LHAND], u.body.pts[J.RHAND]), f, 4 * S, up, 4 * S);
      this.axes(this.box, c, r, up, f, 22 * S, 18 * S, 1.6 * S, col('#9a6a3a'));
      for (const sd of [-1, 1]) this.seg(this.cyl, this.at(q1, c, r, sd * 8 * S, up, 8 * S), this.at(q2, c, r, sd * 8 * S, up, 8 * S, f, 10 * S), 0.8 * S, col('#7a5232'));
    }
  };
  HATS.od_antinous = function (u, H, f, up, r, S, team, col) {
    curls(this, H, f, up, r, S, '#151214', col);
    diadem(this, H, f, up, r, S, GOLD, col);
    beard(this, H, f, up, r, S, '#151214', col, 0.3);
    cloak(this, u, f, up, r, S, '#4a1e4e', col, 24);
    hem(this, u, f, up, r, S, '#8a2a3a', col);
    const ch = u.body.pts[J.CHEST], pe = u.body.pts[J.PELVIS];
    this.seg(this.cyl, this.at(q1, ch, r, -5 * S, up, 3 * S, f, 1 * S), this.at(q2, pe, r, 5 * S, up, -1 * S, f, 1 * S), 1.4 * S, col(team.main));
    // His golden two-handled cup, always in hand.
    const h = handFrame(this, u, true);
    cup(this, h, this.wd, this.wx, this.wz, S, GOLD, col);
  };

  // ---------- weapons ----------
  // The great bow of Eurytus: a recurve of horn and wood with gold tips, held in the left hand.
  WEAPONS.od_greatbow = function (u) {
    const B = u.body.pts, S = u.S;
    const h = handFrame(this, u, true), d = this.wd, Z = this.wz;
    const drawing = (u.act === 'attack' && u.actT < 0.8) || casting(u, 'od_twelveaxes');
    const nock = drawing ? B[J.RHAND] : this.at(q7, h, d, -2.5 * S);
    const wood = C(u.hitFlash > 0 ? '#ffffff' : '#4a2e1c');
    for (const s of [-1, 1]) {
      const a = this.at(q1, h, Z, s * 7.5 * S, d, 2 * S), b = this.at(q2, h, Z, s * 15 * S, d, 0.6 * S), tip = this.at(q3, h, Z, s * 19 * S, d, 3 * S);
      this.seg(this.cyl, h, a, 1 * S, wood);
      this.seg(this.cyl, a, b, 0.9 * S, wood);
      this.seg(this.cyl, b, tip, 0.7 * S, wood);
      this.ball(this.sph, tip, 0.8 * S, C(GOLD));
      this.seg(this.cyl, b, nock, 0.2 * S, C('#f4efe4'));
    }
    this.ball(this.sph, h, 1.3 * S, C(GOLD));
    if (drawing) {
      this.seg(this.cyl, nock, this.at(q1, h, d, 6 * S), 0.45 * S, C(PAL.wood));
      this.spike(this.at(q1, h, d, 6 * S), d, 0.9 * S, 2.6 * S, C(BRONZE));
    }
  };
  WEAPONS.od_spear = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.seg(this.cyl, along(q1, -26), along(q2, 36), 1 * S, col(WOOD));
    this.axes(this.sph, along(q1, 39), X, d, Z, 0.6 * S, 4.4 * S, 1.8 * S, col(BRONZE));
    this.spike(along(q1, 42), d, 1 * S, 4 * S, col(BRONZE));
    this.spike(along(q1, -26), q3.copy(d).negate(), 0.9 * S, 3.5 * S, col(BRONZE));
  };
  WEAPONS.od_athenaspear = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.seg(this.cyl, along(q1, -30), along(q2, 42), 1 * S, col('#5a3a22'));
    this.axes(this.sph, along(q1, 46), X, d, Z, 0.7 * S, 5.4 * S, 2.2 * S, col(GOLD));
    this.spike(along(q1, 50), d, 1.1 * S, 5 * S, col(GOLD));
  };
  WEAPONS.od_trident = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.seg(this.cyl, along(q1, -30), along(q2, 46), 1.1 * S, col(GOLD));
    this.axes(this.box, along(q1, 46), X, d, Z, 1.2 * S, 1.4 * S, 11 * S, col(GOLD));
    for (const o of [-5, 0, 5]) {
      const base = this.at(q1, h, d, 46 * S, Z, o * S);
      this.seg(this.cyl, base, this.at(q2, base, d, (o ? 8 : 10) * S), 0.8 * S, col(GOLD));
      this.spike(this.at(q2, base, d, (o ? 8 : 10) * S), d, 1.4 * S, 4 * S, col(GOLD));
      if (o) this.spike(this.at(q2, base, d, 7 * S), this.at(q3, d, d, -0.6, Z, -Math.sign(o)), 0.6 * S, 2.4 * S, col(GOLD));
    }
    if (u.alive && (u.act === 'attack' || u.casting > 0)) this.ball(this.gsph, this.at(q1, h, d, 54 * S), 2.2 * S, C('#9fe8ff'));
  };
  // A leaf-bladed bronze sword.
  WEAPONS.od_xiphos = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.seg(this.cyl, along(q1, -3), along(q2, 1), 0.9 * S, col('#3a2a22'));
    this.axes(this.box, along(q1, 1.5), X, d, Z, 1 * S, 1 * S, 6 * S, col(BRONZE));
    this.axes(this.box, along(q1, 8), X, d, Z, 0.5 * S, 12 * S, 2.6 * S, col('#d8b878'));
    this.spike(along(q1, 14), d, 1.4 * S, 4 * S, col('#d8b878'));
  };
  WEAPONS.od_cup = function (u, side, col, h, d, X, Z) {
    if (side === 'r') cup(this, h, d, X, Z, u.S, '#b8845a', col);
  };
  WEAPONS.od_wand = function (u, side, col, h, d, X, Z, along) {
    const S = u.S, hot = u.act === 'attack' && !u.fired;
    this.seg(this.cyl, along(q1, -4), along(q2, 16), 0.5 * S, col(GOLD));
    this.ball(this.gsph, along(q1, 17), (hot ? 2.6 : 1.4) * S, C(hot ? '#e8ff8a' : '#c9e86a'));
  };

  // ---------- four-legged bodies: hounds, wolves, lions, boars, pigs ----------
  const QUAD = {
    od_dog: { len: 12, w: 5.2, h: 5.6, up: 15, coat: '#9a6a3a', dark: '#6e4a28', head: 4.4, snout: 4, ears: 'floppy', tail: 10, collar: true },
    od_wolf: { len: 12, w: 5.4, h: 5.8, up: 15, coat: '#8a8a90', dark: '#5a5a62', head: 4.6, snout: 4.4, ears: 'up', tail: 10, collar: true, bushy: true },
    od_lion: { len: 14, w: 6.6, h: 7, up: 16, coat: '#d8a858', dark: '#a87a3a', head: 5.4, snout: 3.6, ears: 'round', tail: 13, mane: '#8a5a2a', collar: true },
    od_boar: { len: 11, w: 6.2, h: 6.6, up: 12, coat: '#5a4a3e', dark: '#3a2e26', head: 4.6, snout: 4, ears: 'up', tail: 4, tusks: true, bristles: true, collar: true },
    od_pig: { len: 10, w: 7, h: 6.6, up: 12, coat: '#f0b0a8', dark: '#d8908a', head: 5, snout: 2.6, ears: 'pig', tail: 4, curly: true, collar: true },
  };
  function quadruped(P, u, team, col, o) {
    const pe = u.P, S = u.S, g = groundH(pe.x, pe.z), alive = u.alive;
    const fl = q8.set(u.fx, 0, u.fz).normalize(), sideV = q7.set(-u.fz, 0, u.fx).normalize();
    const UP = q10.copy(_Y);
    const hip = 27.6 * S, lift = alive ? Math.max(0, pe.y - g - hip) : 0;
    // Dead: on its side.
    if (!alive) UP.set(sideV.x * 0.85, 0.5, sideV.z * 0.85).normalize();
    const c = q1.set(pe.x, g + (alive ? o.up * S + lift : o.w * S * 0.7), pe.z);
    const coat = col(o.coat), dark = col(o.dark);
    P.axes(P.sph, c, sideV, UP, fl, o.w * S, o.h * S, o.len * S, coat);
    // Legs, trotting.
    const legLen = o.up * S - o.h * S * 0.4;
    [[0.6, -1], [0.6, 1], [-0.6, -1], [-0.6, 1]].forEach(([fo, sd], i) => {
      const top = P.at(q2, c, fl, fo * o.len * S, sideV, sd * o.w * 0.62 * S, UP, -o.h * 0.4 * S);
      const sw = (lift > 2 ? (fo > 0 ? 1 : -1) * 4 : Math.sin(u.phase * 1.6 + (i % 2 ? PI : 0) + (i > 1 ? PI / 2 : 0)) * 3.2) * S;
      const foot = P.at(q3, top, UP, -legLen, fl, sw);
      if (alive && lift < 2 && foot.y < g + 0.8 * S) foot.y = g + 0.8 * S;
      P.seg(P.cyl, top, foot, (o.w * 0.3) * S, coat);
      P.ball(P.sph, foot, (o.w * 0.32) * S, dark);
    });
    // Head, snout, ears.
    const head = P.at(q2, c, fl, o.len * 0.95 * S, UP, o.h * 0.65 * S);
    P.ball(P.sph, head, o.head * S, coat);
    const sn = P.at(q3, head, fl, o.head * 0.9 * S, UP, -o.head * 0.25 * S);
    if (o.curly) {
      P.seg(P.cyl, P.at(q4, head, fl, o.head * 0.7 * S), P.at(q5, head, fl, (o.head + 1.2) * S), 2.2 * S, col(o.dark));
      for (const sd of [-1, 1]) P.ball(P.sph, P.at(q4, head, fl, (o.head + 1.25) * S, sideV, sd * 0.8 * S), 0.5 * S, C('#7a3a3a'));
    } else {
      P.axes(P.sph, sn, sideV, UP, fl, o.head * 0.55 * S, o.head * 0.5 * S, o.snout * 0.7 * S, coat);
      P.ball(P.sph, P.at(q4, sn, fl, o.snout * 0.65 * S, UP, 0.3 * S), 1 * S, C(PAL.ink));
    }
    for (const sd of [-1, 1]) {
      P.ball(P.sph, P.at(q4, head, fl, o.head * 0.7 * S, UP, o.head * 0.35 * S, sideV, sd * o.head * 0.45 * S), (alive ? 0.7 : 0.35) * S, C(PAL.ink));
      const ear = P.at(q5, head, UP, o.head * 0.8 * S, sideV, sd * o.head * 0.5 * S, fl, -0.5 * S);
      if (o.ears === 'floppy') P.axes(P.sph, P.at(q6, ear, UP, -2.6 * S, sideV, sd * 1.2 * S), sideV, UP, fl, 0.9 * S, 3.4 * S, 2 * S, dark);
      else if (o.ears === 'round') P.ball(P.sph, ear, 1.4 * S, dark);
      else if (o.ears === 'pig') P.spike(ear, P.at(q6, UP, fl, 0.8, sideV, sd * 0.4), 1.6 * S, 2.6 * S, dark);
      else P.spike(ear, P.at(q6, UP, sideV, sd * 0.25), 1.3 * S, 3.4 * S, dark);
      if (o.tusks) P.spike(P.at(q6, sn, sideV, sd * 1.6 * S, UP, -0.6 * S), P.at(q9, UP, fl, 0.6, sideV, sd * 0.3), 0.6 * S, 3.2 * S, C('#f6f0e2'));
    }
    if (o.mane) for (let k = 0; k < 10; k++) {
      const a = k / 10 * TAU;
      P.ball(P.sph, P.at(q4, head, fl, -1.6 * S, sideV, Math.cos(a) * o.head * 0.95 * S, UP, Math.sin(a) * o.head * 0.95 * S), o.head * 0.5 * S, col(o.mane));
    }
    if (o.bristles) for (let k = 0; k < 6; k++) P.spike(P.at(q4, c, fl, (k / 5 - 0.4) * o.len * 1.2 * S, UP, o.h * 0.9 * S), UP, 0.9 * S, 3 * S, dark);
    // Tail.
    const tb = P.at(q4, c, fl, -o.len * 0.95 * S, UP, o.h * 0.3 * S);
    if (o.curly) P.axes(P.torus, P.at(q5, tb, fl, -1.2 * S, UP, 1 * S), sideV, fl, UP, 1.2 * S, 1.2 * S, 1.2 * S, coat);
    else {
      const wag = Math.sin(wtime() * (u.act === 'attack' ? 14 : 6) + u.id) * 0.4;
      const tt = P.at(q5, tb, fl, -o.tail * 0.7 * S, UP, o.tail * 0.5 * S, sideV, wag * o.tail * S);
      P.seg(P.cyl, tb, tt, (o.bushy ? 1.8 : o.mane ? 0.7 : 1) * S, coat);
      if (o.mane) P.ball(P.sph, tt, 1.6 * S, col(o.mane));
    }
    // A collar in its side's colour.
    if (o.collar) {
      const n = P.at(q4, c, fl, o.len * 0.72 * S, UP, o.h * 0.45 * S);
      P.axes(P.torus, n, sideV, fl, UP, o.head * 0.85 * S, o.head * 0.85 * S, o.head * 0.85 * S, col(team.main));
    }
  }
  for (const k of Object.keys(QUAD)) BODIES[k] = function (u, f, up, r, S, team, col) { quadruped(this, u, team, col, QUAD[k]); };

  // ---------- Scylla ----------
  // A crag, a dark mass with twelve dangling feet, and six necks, each ending in a hound's head with three rows of teeth.
  BODIES.od_scylla = function (u, f, up, r, S, team, col) {
    const pe = u.P, g = groundH(pe.x, pe.z), alive = u.alive, t = wtime();
    const fl = q8.set(u.fx, 0, u.fz).normalize(), sd = q7.set(-u.fz, 0, u.fx).normalize(), Y = _Y;
    const rock = col('#6a6058'), skin = col('#4a6a5a'), belly = col('#7a9a82'), dark = col('#2e4438');
    P_rock(this, pe.x, g, pe.z, S, rock);
    const body = q1.set(pe.x, g + (alive ? 18 : 9) * S, pe.z);
    this.axes(this.sph, body, sd, Y, fl, 15 * S, (alive ? 11 : 6) * S, 14 * S, skin);
    this.axes(this.sph, this.at(q2, body, fl, 6 * S, Y, -2 * S), sd, Y, fl, 9 * S, 6 * S, 7 * S, belly);
    this.axes(this.torus, this.at(q2, body, Y, -4 * S), sd, Y, fl, 14 * S, 12 * S, 13.5 * S, col(team.main));
    // Twelve feet, dangling.
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * TAU, sw = Math.sin(t * 2 + k * 1.7 + u.id) * 2 * S;
      let p = this.at(q2, body, sd, Math.cos(a) * 12 * S, fl, Math.sin(a) * 11 * S, Y, -5 * S);
      for (let j = 1; j <= 3; j++) {
        const n = this.at(q3, p, sd, Math.cos(a) * 2.2 * S + sw * 0.3, fl, Math.sin(a) * 2.2 * S, Y, -(alive ? 4.4 : 2) * S);
        if (n.y < g + 0.8 * S) n.y = g + 0.8 * S;
        this.seg(this.cyl, p, n, (1.5 - j * 0.3) * S, dark);
        p = q2.copy(n);
      }
    }
    // Six necks. Idle, they sway in a fan in front; striking, they lunge; holding a sailor, each reaches to its victim.
    const bites = u.odBite || [], attacking = u.act === 'attack' && u.actT > 0.35 && u.actT < 0.75;
    for (let i = 0; i < 6; i++) {
      const base = this.at(q2, body, sd, (i - 2.5) * 3.6 * S, Y, 7 * S, fl, 2 * S);
      const held = bites.find(b => b.i === i && b.e.alive);
      let head;
      if (!alive) {
        const a = (i - 2.5) * 0.5;
        head = this.at(q3, base, fl, Math.cos(a) * 34 * S, sd, Math.sin(a) * 34 * S, Y, -6 * S);
        head.y = g + 3 * S;
      } else if (held) {
        const c = held.e.body.pts[J.CHEST];
        head = q3.set(c.x, c.y + 4 * S, c.z);
      } else {
        const a = (i - 2.5) * 0.42 + Math.sin(t * 1.3 + i * 2.1) * 0.08, reach = attacking ? 40 : 24, h = (attacking ? 26 : 40) + (i % 2) * 6;
        const dx = u.fx * Math.cos(a) - u.fz * Math.sin(a), dz = u.fz * Math.cos(a) + u.fx * Math.sin(a);
        head = q3.set(base.x + dx * reach * S, g + (h + Math.sin(t * 2.1 + i) * 2) * S, base.z + dz * reach * S);
      }
      // The neck: a curve up from the body and over to the head.
      const ctrl = q4.set((base.x + head.x) / 2, Math.max(base.y, head.y) + 16 * S, (base.z + head.z) / 2);
      let prev = q5.copy(base);
      for (let k = 1; k <= 8; k++) {
        const s = k / 8, a = (1 - s) * (1 - s), b = 2 * (1 - s) * s, cc = s * s;
        const p = q6.set(a * base.x + b * ctrl.x + cc * head.x, a * base.y + b * ctrl.y + cc * head.y, a * base.z + b * ctrl.z + cc * head.z);
        this.seg(this.cyl, prev, p, (2.4 - s * 0.7) * S, skin);
        prev.copy(p);
      }
      // A hound's head: skull, long snout, jaws open when it bites.
      const hd = q9.set(head.x - ctrl.x, 0, head.z - ctrl.z);
      if (hd.lengthSq() < 1e-4) hd.copy(fl); hd.normalize();
      const hs = q10.set(-hd.z, 0, hd.x);
      this.ball(this.sph, head, 3.6 * S, skin);
      const open = held || attacking ? 1 : 0.3;
      this.axes(this.box, this.at(q5, head, hd, 4 * S, Y, 0.6 * S), hs, Y, hd, 3.6 * S, 1.6 * S, 6 * S, skin);
      this.axes(this.box, this.at(q5, head, hd, 3.6 * S, Y, (-1.4 - open * 1.4) * S), hs, Y, hd, 3.2 * S, 1.2 * S, 5.4 * S, dark);
      for (let row = 0; row < 3; row++) for (const s2 of [-1, 1]) this.spike(this.at(q5, head, hd, (2 + row * 1.6) * S, hs, s2 * 1.2 * S, Y, -0.4 * S), q6.set(0, -1, 0), 0.35 * S, 1.3 * S, C('#f6f0e2'));
      for (const s2 of [-1, 1]) this.ball(this.gsph, this.at(q5, head, hd, 1.8 * S, hs, s2 * 1.9 * S, Y, 1.6 * S), (alive ? 0.8 : 0.3) * S, C(alive ? '#ffe14a' : '#3a3a2a'));
      for (const s2 of [-1, 1]) this.spike(this.at(q5, head, hs, s2 * 2 * S, Y, 2.6 * S, hd, -1 * S), this.at(q6, Y, hd, -0.4, hs, s2 * 0.3), 0.9 * S, 2.6 * S, dark);
    }
  };
  function P_rock(P, x, g, z, S, rock) {
    P.axes(P.sph, q3.set(x, g + 2 * S, z), _X, _Y, _Z, 22 * S, 7 * S, 20 * S, rock);
    for (const [a, b, s] of [[14, 8, 6], [-12, 10, 7], [6, -14, 5], [-8, -10, 6]]) P.axes(P.sph, q3.set(x + a * S, g + s * 0.4 * S, z + b * S), _X, _Y, _Z, s * S, s * 0.9 * S, s * 1.1 * S, rock);
  }

  // ---------- Charybdis ----------
  // Dark water turning round a black eye, foam on the spiral arms, a ring in her side's colour; faster while she drinks.
  BODIES.od_whirl = function (u, f, up, r, S, team, col) {
    const pe = u.P, g = groundH(pe.x, pe.z), t = wtime(), sucking = u.odSuck > 0, alive = u.alive;
    const R0 = 50 * S, spin = t * (sucking ? 5 : 1.6);
    this.axes(this.cyl, q1.set(pe.x, g + 0.5, pe.z), _X, _Y, _Z, R0, 1, R0, C(alive ? '#1f4a6e' : '#3a6a8a'));
    this.axes(this.torus, q1.set(pe.x, g + 1.2, pe.z), _X, _Y, _Z, R0 + 2 * S, 1.5, R0 + 2 * S, col(team.main));
    if (!alive) return;
    for (let k = 0; k < 5; k++) {
      const rr = R0 * (0.9 - k * 0.17);
      this.axes(this.torus, q1.set(pe.x, g + 1 + k * 0.1, pe.z), _X, _Y, _Z, rr, 1.2, rr, C(k % 2 ? '#2f6a94' : '#3f84b4'));
    }
    this.axes(this.cyl, q1.set(pe.x, g + 1.4, pe.z), _X, _Y, _Z, R0 * 0.2, 1, R0 * 0.2, C('#0a1622'));
    // Foam streaks along four spiral arms.
    for (let arm = 0; arm < 4; arm++) for (let k = 0; k < 9; k++) {
      const s = k / 9, a = spin + arm * HALF_PI + s * 3.2, rr = R0 * (0.22 + s * 0.78);
      this.ball(this.puff, q2.set(pe.x + Math.cos(a) * rr, g + 2, pe.z + Math.sin(a) * rr), (1.5 + s * 3) * S * (sucking ? 1.3 : 1), C('#e8f6ff'));
    }
    if (sucking && Math.random() < 0.6) {
      const a = Math.random() * TAU, rr = R0 * (0.4 + Math.random() * 0.8);
      this.ball(this.puff, q2.set(pe.x + Math.cos(a) * rr, g + 4 + Math.random() * 10, pe.z + Math.sin(a) * rr), 4 * S, C('#ffffff'));
    }
  };

  // ---------- projectiles ----------
  PROJ_PAINT.od_song = function (p, nx, ny, nz) {
    const n = q3.set(nx, ny, nz), X = q4.crossVectors(n, _Y);
    if (X.lengthSq() < 1e-4) X.set(1, 0, 0);
    X.normalize();
    const Z = q5.crossVectors(X, n).normalize(), grow = 1 + (0.85 - p.life) * 1.1;
    this.axes(this.gtorus, p, X, n, Z, 7 * grow, 7 * grow, 7 * grow, C('#ffc2e0'));
    this.ball(this.gsph, q1.set(p.x, p.y + 3, p.z), 1.8, C('#fff0f8'));
    this.seg(this.gcyl, q1.set(p.x + 1.6, p.y + 3, p.z), q2.set(p.x + 1.6, p.y + 10, p.z), 0.4, C('#fff0f8'));
  };
  PROJ_PAINT.od_potion = function (p) {
    const a = performance.now() / 120;
    this.ball(this.gsph, p, 3.4, C('#c9e86a'));
    for (let k = 0; k < 3; k++) this.ball(this.gsph, q1.set(p.x + Math.cos(a + k * 2.1) * 5, p.y + Math.sin(a * 1.3 + k) * 2, p.z + Math.sin(a + k * 2.1) * 5), 1.3, C('#f4e08a'));
  };
  PROJ_PAINT.od_lotus = function (p) { lotusFlower(this, p, 1.5, _Z, _Y, _X); };
  PROJ_PAINT.od_gust = function (p, nx, ny, nz) {
    const a = performance.now() / 60;
    this.ball(this.puff, p, 7, C('#f4f8ff'));
    for (let k = 0; k < 3; k++) this.ball(this.puff, q1.set(p.x - nx * k * 6 + Math.cos(a + k) * 4, p.y + Math.sin(a + k) * 4, p.z - nz * k * 6), 4 - k, C('#ffffff'));
  };
  PROJ_PAINT.od_soul = function (p, nx, ny, nz) {
    this.ball(this.gsph, p, 2.8, C('#e6f0ff'));
    for (let k = 1; k <= 3; k++) this.ball(this.ghostS, q1.set(p.x - nx * k * 5, p.y - ny * k * 5, p.z - nz * k * 5), 4 - k, C(GHOST));
  };
  PROJ_PAINT.od_hill = function (p) {
    // A whole hilltop: rock underneath, turf and a little olive tree on top, tumbling.
    const a = performance.now() / 500;
    const X = q1.set(Math.cos(a), 0, Math.sin(a)), Y = q2.set(-Math.sin(a) * 0.3, 1, Math.cos(a) * 0.3).normalize(), Z = q3.crossVectors(X, Y).normalize();
    this.axes(this.sph, p, X, Y, Z, p.r * 1.1, p.r, p.r * 1.05, C('#8a7d6a'));
    this.axes(this.dome, this.at(q4, p, Y, p.r * 0.55), X, Y, Z, p.r * 0.95, p.r * 0.5, p.r * 0.9, C('#6a9a4a'));
    this.seg(this.cyl, this.at(q4, p, Y, p.r * 0.9), this.at(q5, p, Y, p.r * 1.6), 1.2, C(WOOD));
    this.ball(this.sph, this.at(q4, p, Y, p.r * 1.8), 5, C('#5a8a3a'));
  };
  PROJ_PAINT.od_rock = function (p) {
    this.ball(this.sph, p, p.r, C('#7a6e5c'));
    this.ball(this.sph, q1.set(p.x + p.r * 0.5, p.y + p.r * 0.3, p.z), p.r * 0.6, C('#6a5e4c'));
  };
  PROJ_PAINT.od_spear = function (p, nx, ny, nz) {
    const s = p.big || 1, n = q3.set(nx, ny, nz);
    if (p.stuck && p.stuck.unit) n.set(p.vx, p.vy, p.vz).normalize();
    if (!Number.isFinite(n.x) || n.lengthSq() < 1e-6) n.set(0, -1, 0);
    this.seg(this.cyl, q1.set(p.x - n.x * 34 * s, p.y - n.y * 34 * s, p.z - n.z * 34 * s), p, 0.9 * s, C(WOOD));
    this.spike(q1.set(p.x - n.x * 2 * s, p.y - n.y * 2 * s, p.z - n.z * 2 * s), n, 1.4 * s, 5 * s, C(s > 1.2 ? GOLD : BRONZE));
  };
  PROJ_PAINT.od_hoof = function (p) {
    this.ball(this.sph, p, 3, C('#5a3a2a'));
    this.seg(this.cyl, p, q1.set(p.x, p.y + 6, p.z + 2), 1.4, C('#c9a98a'));
  };
  PROJ_PAINT.od_stool = function (p) {
    const a = performance.now() / 90, X = q1.set(Math.cos(a), 0, Math.sin(a)), Y = q2.set(0, Math.cos(a * 0.7), Math.sin(a * 0.7)), Z = q3.crossVectors(X, Y).normalize();
    this.axes(this.box, p, X, Y, Z, 10, 1.6, 8, C('#9a6a3a'));
    for (const [a1, b1] of [[-4, -3], [4, -3], [0, 3]]) this.seg(this.cyl, this.at(q4, p, X, a1, Z, b1), this.at(q5, p, X, a1 * 1.2, Z, b1 * 1.2, Y, -8), 0.7, C('#7a5232'));
  };

  // ---------- ability effects ----------
  // The arrow through twelve axe heads: a gold streak, and the axe heads it passed through.
  FX_PAINT.od_axes = function (fx) {
    const k = fx.life / fx.max, a = q1.set(fx.x, fx.y, fx.z), b = q2.set(fx.x + fx.dx * fx.len, fx.y, fx.z + fx.dz * fx.len);
    this.seg(this.gcyl, a, b, 1.6 * k + 0.4, C('#fff1b0'));
    const side = q3.set(-fx.dz, 0, fx.dx), dir = q4.set(fx.dx, 0, fx.dz);
    for (let i = 0; i < 12; i++) {
      const p = this.at(q5, a, dir, 30 + i * 16, _Y, -3);
      this.axes(this.box, this.at(q6, p, _Y, -9), side, _Y, dir, 0.8, 14, 0.8, C(WOOD));
      this.axes(this.torus, p, _Y, dir, side, 2.4, 2.4, 2.4, C(BRONZE));
      this.axes(this.box, this.at(q6, p, _Y, 4), side, _Y, dir, 6, 6, 0.6, C('#c9d1dc'));
    }
  };
  FX_PAINT.od_thread = function (fx) {
    const a = fx.a, b = fx.b;
    if (!a || !b || !a.alive || !b.alive) return;
    const h = mid(q1, a.body.pts[J.LHAND], a.body.pts[J.RHAND]), c = b.body.pts[J.CHEST];
    this.seg(this.gcyl, h, c, 0.35, C('#d8c8f0'));
    this.ball(this.gsph, c, 2 * b.S * (fx.life / fx.max), C('#e8e0ff'));
  };
  FX_PAINT.od_armour = function (fx) {
    const T = fx.T;
    if (!T || !T.alive) return;
    const c = T.body.pts[J.CHEST], k = 1 - fx.life / fx.max;
    this.axes(this.gtorus, q1.set(c.x, c.y + k * 10, c.z), _X, _Y, _Z, 12 * T.S * (0.6 + k * 0.6), 12 * T.S, 12 * T.S * (0.6 + k * 0.6), C('#e8c260'));
  };
  FX_PAINT.od_aegis = function (fx) {
    const u = fx.u;
    if (!u) return;
    const k = 1 - fx.life / fx.max, p = u.P, g = groundH(p.x, p.z), R0 = fx.r * (0.2 + k * 0.9);
    ring(this, this.gsph, p.x, g + 3, p.z, R0, 3, '#ffe14a');
    // The Gorgon's face, flashing over her head.
    if (u.alive) {
      const h = u.body.pts[J.HEAD], c = q2.set(h.x, h.y + 22 * u.S, h.z);
      this.ball(this.gsph, c, 6 * u.S * (1 - k * 0.5), C('#ffe9b0'));
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + k * 3; this.ball(this.gsph, q3.set(c.x + Math.cos(a) * 8 * u.S, c.y + Math.sin(a) * 8 * u.S, c.z), 1.4 * u.S, C('#7fbf5a')); }
    }
  };
  FX_PAINT.od_wind = function (fx) {
    const k = 1 - fx.life / fx.max;
    for (let i = 0; i < 9; i++) {
      const a = (i / 8 - 0.5) * 1.6, dx = fx.fx * Math.cos(a) - fx.fz * Math.sin(a), dz = fx.fz * Math.cos(a) + fx.fx * Math.sin(a);
      const d0 = fx.r * Math.max(0, k - 0.25), d1 = fx.r * k;
      const y = fx.y + Math.sin(i * 1.7 + k * 6) * 12;
      this.seg(this.gcyl, q2.set(fx.x + dx * d0, y, fx.z + dz * d0), q3.set(fx.x + dx * d1, y + 4, fx.z + dz * d1), 1.2, C('#eef6ff'));
      this.ball(this.puff, q3, 6, C('#ffffff'));
    }
  };
  FX_PAINT.od_quake = function (fx) {
    const k = 1 - fx.life / fx.max, fade = Math.min(1, fx.life / 0.4);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * TAU + i * 0.37, len = fx.r * (0.4 + (i % 3) * 0.2) * Math.min(1, k * 4);
      const dx = Math.cos(a), dz = Math.sin(a);
      this.axes(this.box, q1.set(fx.x + dx * len / 2, fx.y + 0.6, fx.z + dz * len / 2), q2.set(dz, 0, -dx), _Y, q3.set(dx, 0, dz), 3 * fade + 0.5, 1, len, C('#3a2e26'));
    }
    const R0 = fx.r * (0.3 + k * 0.8);
    ring(this, this.puff, fx.x, fx.y + 4, fx.z, R0, 9 * fade + 2, '#cdbb98', 28);
  };
  // A wall of seawater rolling across the field.
  FX_PAINT.od_wave = function (fx) {
    const age = fx.max - fx.life, along = Math.min(fx.len, age * fx.sp), fade = Math.min(1, fx.life / 0.3, age / 0.15);
    const dir = q1.set(fx.dx, 0, fx.dz), side = q2.set(-fx.dz, 0, fx.dx), c = q3.set(fx.x + fx.dx * along, 0, fx.z + fx.dz * along);
    const h = 58 * fade, n = 7;
    for (let i = -n; i <= n; i++) {
      const p = this.at(q4, c, side, i * fx.w / n, dir, -Math.abs(i) * 3);
      const g = groundH(p.x, p.z);
      p.y = g + h / 2;
      this.axes(this.ice, p, side, _Y, dir, fx.w / n + 3, h, 40, C('#2f7fc8'));
      // The curling crest, and foam.
      this.axes(this.sph, q5.set(p.x + dir.x * 14, g + h * 0.92, p.z + dir.z * 14), side, _Y, dir, fx.w / n + 2, 9 * fade, 14, C('#4a9ae0'));
      this.ball(this.puff, q6.set(p.x + dir.x * 22 + (Math.random() - 0.5) * 8, g + h + 2, p.z + dir.z * 22), 7 + Math.random() * 4, C('#f4fbff'));
      if (Math.random() < 0.4) this.ball(this.puff, q6.set(p.x + dir.x * 26, g + 4, p.z + dir.z * 26), 8, C('#ffffff'));
    }
  };
  FX_PAINT.od_spout = function (fx) {
    const k = 1 - fx.life / fx.max, h = 160 * fx.S * Math.sin(Math.min(1, k * 1.4) * PI) * 0.6;
    if (h < 2) return;
    this.axes(this.ice, q1.set(fx.x, fx.y + h / 2, fx.z), _X, _Y, _Z, 24 * fx.S, h, 24 * fx.S, C('#5aa0dc'));
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + k * 4; this.ball(this.puff, q2.set(fx.x + Math.cos(a) * 14 * fx.S, fx.y + h, fx.z + Math.sin(a) * 14 * fx.S), 9 * fx.S, C('#ffffff')); }
  };
  FX_PAINT.od_bolt = function (fx) {
    const a = fx.a, b = fx.b;
    if (!a || !b) return;
    const h = a.body.pts[J.RHAND], c = b.body.pts[J.CHEST];
    this.seg(this.gcyl, q1.set(h.x, h.y + 40 * a.S, h.z), c, 2 * (fx.life / fx.max) + 0.5, C('#e8e4dc'));
  };
  FX_PAINT.od_pit = function (fx) {
    const fade = Math.min(1, fx.life / 0.6, (fx.max - fx.life) / 0.2);
    this.axes(this.cyl, q1.set(fx.x, fx.y + 0.6, fx.z), _X, _Y, _Z, 22 * fade, 1, 22 * fade, C('#5a0a12'));
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; this.ball(this.sph, q2.set(fx.x + Math.cos(a) * 24, fx.y + 1.5, fx.z + Math.sin(a) * 24), 3 * fade, C('#6a6058')); }
  };
  FX_PAINT.od_song = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    const k = 1 - fx.life / fx.max, p = u.P, g = groundH(p.x, p.z);
    for (const o of [0, 0.33, 0.66]) {
      const kk = (k + o) % 1, R0 = fx.r * kk;
      if (R0 > 6) ring(this, this.gsph, p.x, g + 6 + kk * 16, p.z, R0, 2.2 * (1 - kk * 0.5), '#ffc2e0');
    }
  };
  FX_PAINT.od_charm = function (fx) {
    const a = fx.a, b = fx.b;
    if (!a || !b || !a.alive || !b.alive) return;
    const p = a.body.pts[J.CHEST], c = b.body.pts[J.HEAD], k = 1 - fx.life / fx.max;
    for (let i = 0; i < 6; i++) {
      const s = ((i / 6) + k) % 1;
      this.ball(this.gsph, q1.set(p.x + (c.x - p.x) * s, p.y + (c.y - p.y) * s + Math.sin(s * PI) * 30, p.z + (c.z - p.z) * s), 2.2, C('#ff9ac8'));
    }
  };
  FX_PAINT.od_harpoon = function (fx) {
    const u = fx.u, T = fx.T;
    if (!u || !T || !u.alive) return;
    this.seg(this.cyl, u.body.pts[J.RHAND], T.body.pts[J.CHEST], 0.5 * u.S, C('#c9b48a'));
  };

  // ---------- overlays: the Sirens' spell, the lotus, stone, Nobody ----------
  OVERLAYS.push(function (u, f, up, r, S) {
    if (!u.alive) return;
    const now = wtime(), h = u.body.pts[J.HEAD];
    if (u.peace > 0 && u.odSong > now) {
      // Golden notes circling the head of whoever is listening.
      for (let i = 0; i < 3; i++) {
        const a = now * 2.4 + i * 2.1 + u.id, p = q1.set(h.x + Math.cos(a) * 9 * S, h.y + (12 + Math.sin(a * 1.6) * 3) * S, h.z + Math.sin(a) * 9 * S);
        this.ball(this.gsph, p, 1.3 * S, C('#ffd166'));
        this.seg(this.gcyl, q2.set(p.x + 1.2 * S, p.y, p.z), q3.set(p.x + 1.2 * S, p.y + 4 * S, p.z), 0.3 * S, C('#ffd166'));
      }
    }
    if (u.peace > 0 && u.odLotusUntil - 3 > now) lotusFlower(this, q4.set(h.x, h.y + 15 * S, h.z), 1.2 * S, _Z, _Y, _X);
    if (u.frozen > 0 && u.odStoneUntil > now && !BODIES[u.t.body]) {
      // Turned to stone: grey all over, limb by limb.
      const B = u.body.pts, stone = C('#9a958c'), dark = C('#7e7a72');
      this.seg(this.cyl, B[J.PELVIS], B[J.CHEST], 7.6 * S, stone);
      this.ball(this.sph, B[J.CHEST], 7.7 * S, stone);
      this.ball(this.sph, B[J.HEAD], 8.7 * S, stone);
      for (const [a, b, c] of [[J.PELVIS, J.LKNEE, J.LFOOT], [J.PELVIS, J.RKNEE, J.RFOOT], [J.CHEST, J.LELB, J.LHAND], [J.CHEST, J.RELB, J.RHAND]]) {
        this.seg(this.cyl, B[a], B[b], 4 * S, stone); this.seg(this.cyl, B[b], B[c], 3.8 * S, stone); this.ball(this.sph, B[c], 4.2 * S, dark);
      }
    } else if (u.frozen > 0 && u.odStoneUntil > now) {
      const pe = u.body.pts[J.PELVIS];
      this.axes(this.ice, q1.set(pe.x, pe.y, pe.z), _X, _Y, _Z, 30 * S, 50 * S, 30 * S, C('#8a857e'));
    }
    if (u.key === 'od_odysseus' && u.hidden && Math.random() < 0.3) this.ball(this.puff, q1.set(h.x + (Math.random() - 0.5) * 20 * S, h.y - Math.random() * 30 * S, h.z + (Math.random() - 0.5) * 20 * S), 4 * S, C('#d8d2c4'));
  });
})();
