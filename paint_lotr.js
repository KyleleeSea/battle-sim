'use strict';
// How Middle-earth looks: wizards' hats and robes, elven cloaks, dwarven beards, black Nazgûl robes, a horned Balrog,
// Treebeard's bark, Shelob, a Mûmak with its war-tower, Old Man Willow, a Fell Beast, horses, a warg and a rabbit sled.
// Visual only: Math.random is fine here.

(() => {
  const V = () => new THREE.Vector3();
  const q1 = V(), q2 = V(), q3 = V(), q4 = V(), q5 = V(), q6 = V(), q7 = V(), q8 = V(), q9 = V(), q10 = V();
  const wtime = () => (typeof W !== 'undefined' && W ? W.time : performance.now() / 1000);
  const GREY = '#8d8d94', WHITE = '#f2f0ea', GOLD = '#e8c050', BLACK = '#151418', BARK = '#6a5236';

  // ---------- outfits ----------
  const ROBE = hex => ({ torso: hex, limbs: hex, legs: hex, boot: '#3a3030', belt: 'main' });
  Object.assign(LOOK, {
    lr_gandalf: ROBE('#8d8d94'),
    lr_saruman: ROBE('#e9e6dc'),
    lr_radagast: ROBE('#7a5a36'),
    lr_aragorn: { torso: '#4a4034', limbs: '#3a3a2e', legs: '#3a3428', boot: '#2b2224', belt: 'main' },
    lr_legolas: { torso: '#7a8650', limbs: '#5f6a40', legs: '#4a4a3a', boot: '#5a4632', belt: 'main' },
    lr_gimli: { torso: '#7d838c', limbs: '#6a4a32', legs: '#5a4030', boot: '#2b2224', belt: 'main' },
    lr_frodo: { torso: '#efe6d2', limbs: '#efe6d2', legs: '#7a5a3a', boot: '#d9a77a' },
    lr_hobbit: { torso: '#efe6d2', limbs: '#efe6d2', legs: '#6a5a3a', boot: '#d9a77a' },
    lr_eowyn: { torso: '#8a8e92', limbs: '#5a6a4a', legs: '#3a3a30', boot: '#3a2a22', belt: 'main' },
    lr_rohirrim: { torso: '#7a7e82', limbs: '#4a5a3a', legs: '#4a3a2a', boot: '#2b2224', belt: 'main' },
    lr_bombadil: { torso: '#2a5ad8', limbs: '#2a5ad8', legs: '#6a4a2a', boot: '#f4d020' },
    lr_glorfindel: { torso: '#f4f0e0', limbs: '#efe8d0', legs: '#e8e0c8', boot: '#c9a04a', belt: 'main' },
    lr_beorn: { torso: '#5a3a22', limbs: 'skin', legs: '#3a2a1e', boot: '#2b2224', belt: 'main' },
    lr_treebeard: { torso: 'skin', limbs: 'skin', legs: 'skin', hands: 'skin', head: 'skin', boot: '#4a3a24', belt: 'main', noEyes: true },
    lr_gollum: { torso: 'skin', limbs: 'skin', legs: 'skin', hands: 'skin', boot: 'skin', belt: 'main', noEyes: true },
    lr_uruk: { torso: '#26262c', limbs: 'skin', legs: '#2e2a2a', boot: '#1c1a1e', belt: 'main' },
    lr_berserker: { torso: 'skin', limbs: 'skin', legs: '#2e2a2a', boot: '#1c1a1e', belt: 'main' },
    lr_orc: { torso: '#4a3e34', limbs: 'skin', legs: '#3a322c', boot: '#2b2224', belt: 'main' },
    lr_gothmog: { torso: '#3a3430', limbs: '#3a3430', legs: '#2e2a26', boot: '#1c1a1e', belt: 'main' },
    lr_mouth: { torso: BLACK, limbs: BLACK, legs: BLACK, hands: '#2b2b30', boot: BLACK, belt: 'main', noEyes: true },
    lr_nazgul: { torso: BLACK, limbs: BLACK, legs: BLACK, hands: '#4f5560', boot: BLACK, head: BLACK, noEyes: true },
    lr_wkfoot: { torso: BLACK, limbs: BLACK, legs: BLACK, hands: '#4f5560', boot: BLACK, head: BLACK, noEyes: true },
    lr_wight: { torso: '#9aa2ac', limbs: '#9aa2ac', legs: '#7a828c', boot: '#5a626c', noEyes: true },
    lr_balrog: { torso: '#2b1b16', limbs: '#2b1b16', legs: '#2b1b16', hands: '#3a2218', head: '#2b1b16', boot: '#1a100c', belt: 'main', noEyes: true },
  });
  Object.assign(SKIN_OF, { lr_treebeard: BARK, lr_gollum: '#cfc7a8', lr_uruk: '#5a4636', lr_berserker: '#5a4636', lr_orc: '#7a8a66', lr_gothmog: '#c8b8a0', lr_wight: '#d8e0e8',
    lr_balrog: '#2b1b16', lr_beorn: '#d9a982', lr_bombadil: '#f0b090' });
  // Gandalf the White: the same man in white, with no hat.
  const WHITE_LOOK = ROBE('#f6f4ee');

  // ---------- shared bits ----------
  // A long robe: a cone from the ankles up to the chest, following the body as it leans or falls.
  function robe(P, u, up, S, hex, col, flare) {
    const pe = u.body.pts[J.PELVIS];
    P.spike(P.at(q1, pe, up, -25 * S), up, 9.6 * S * (flare || 1), 36 * S, col(hex));
  }
  function cape(P, u, f, up, r, S, hex, col, len) {
    const ch = u.body.pts[J.CHEST], sway = Math.sin(u.phase * 0.5) * 1.5 * S;
    P.axes(P.box, P.at(q1, ch, f, -6.6 * S - sway * 0.3, up, -(len || 14) * S * 0.5 + 2 * S), r, up, f, 13 * S, (len || 14) * S + 6 * S, 1 * S, col(hex));
  }
  function beard(P, H, f, up, r, S, hex, col, len, wide) {
    const w = wide || 1;
    P.axes(P.sph, P.at(q1, H, f, 6 * S, up, -4.5 * S), r, up, f, 5.5 * S * w, 5 * S, 3.6 * S, col(hex));
    P.axes(P.box, P.at(q1, H, f, 6.4 * S, up, -(5 + len * 0.5) * S), r, up, f, 7 * S * w, len * S, 2.4 * S, col(hex));
    P.spike(P.at(q1, H, f, 6.4 * S, up, -(4 + len) * S), q2.copy(up).negate(), 3.6 * S * w, 4 * S, col(hex));
  }
  function hairLong(P, H, f, up, r, S, hex, col, len) {
    P.axes(P.dome, P.at(q1, H, up, 1 * S, f, -0.6 * S), r, up, f, 8.8 * S, 7.6 * S, 8.8 * S, col(hex));
    P.axes(P.box, P.at(q1, H, f, -5.6 * S, up, -len * 0.5 * S + 2 * S), r, up, f, 13 * S, len * S, 3 * S, col(hex));
  }
  function wizardHat(P, H, f, up, r, S, hex, col, band) {
    P.seg(P.cyl, P.at(q1, H, up, 4.8 * S), P.at(q2, H, up, 5.8 * S), 15 * S, col(hex));
    P.seg(P.cyl, P.at(q1, H, up, 5.6 * S), P.at(q2, H, up, 7.4 * S), 7.4 * S, col(band));
    P.spike(P.at(q1, H, up, 5.6 * S), P.at(q2, up, up, 0, f, -0.32), 7.4 * S, 20 * S, col(hex));
  }
  const ears = (P, H, f, up, r, S, col) => { for (const sd of [-1, 1]) P.spike(P.at(q1, H, r, sd * 7.4 * S, up, 0.6 * S, f, -0.4 * S), P.at(q2, r, r, sd, up, 0.9, f, -0.3), 1.2 * S, 4.4 * S, col); };
  const eyes = (P, H, f, up, r, S, hex, rad, glow) => { for (const sd of [-1, 1]) P.ball(glow ? P.gsph : P.sph, P.at(q1, H, f, 7.4 * S, up, 0.4 * S, r, sd * 2.8 * S), (rad || 1.3) * S, C(hex)); };
  function staffIn(P, u, hand, elbow, S, hex, topHex, glow, len) {
    P.weaponFrame(hand, elbow);
    const d = P.wd;
    P.seg(P.cyl, P.at(q1, hand, d, -14 * S), P.at(q2, hand, d, (len || 24) * S), 1.15 * S, C(hex));
    if (topHex) P.ball(glow ? P.gsph : P.sph, P.at(q1, hand, d, (len || 24) * S + 2 * S), 2.6 * S, C(topHex));
  }
  // Bare hairy hobbit feet.
  const hobbitFeet = (P, u, f, up, r, S, col) => { for (const j of [J.LFOOT, J.RFOOT]) P.axes(P.sph, P.at(q1, u.body.pts[j], f, 2.6 * S, up, -0.6 * S), r, up, f, 3.4 * S, 2.2 * S, 5.4 * S, col('#c98e62')); };
  function curls(P, H, f, up, r, S, hex, col) {
    P.axes(P.dome, P.at(q1, H, up, 1.4 * S), r, up, f, 8.6 * S, 7 * S, 8.6 * S, col(hex));
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * TAU, c = Math.cos(a), s = Math.sin(a);
      P.ball(P.sph, P.at(q1, H, r, c * 6.8 * S, f, s * 6.8 * S - 0.8 * S, up, 3.4 * S + (k % 2) * 1.4 * S), 2.6 * S, col(hex));
    }
  }

  // ---------- the Free Peoples ----------
  HATS.lr_gandalf = function (u, H, f, up, r, S, team, col) {
    const white = u.lrWhite;
    robe(this, u, up, S, white ? '#f6f4ee' : GREY, col);
    if (white) hairLong(this, H, f, up, r, S, '#f4f4f4', col, 12);
    else { hairLong(this, H, f, up, r, S, '#c8c8cc', col, 10); wizardHat(this, H, f, up, r, S, '#7d7d84', col, team.main); }
    beard(this, H, f, up, r, S, white ? '#ffffff' : '#d4d4d8', col, 14);
    // A scarf in his side's colour; the staff in his left hand.
    this.axes(this.torus, this.at(q1, u.body.pts[J.CHEST], up, 4 * S), r, up, f, 6.6 * S, 6.6 * S, 6.6 * S, col(team.main));
    staffIn(this, u, u.body.pts[J.LHAND], u.body.pts[J.LELB], S, white ? '#f4f4f4' : '#6e5038', white ? '#ffffff' : '#c8d8e8', white || u.casting > 0, 26);
  };
  HATS.lr_aragorn = function (u, H, f, up, r, S, team, col) {
    hairLong(this, H, f, up, r, S, '#2e2018', col, 8);
    this.axes(this.box, this.at(q1, H, f, 6.8 * S, up, -3.4 * S), r, up, f, 7.4 * S, 3.2 * S, 2.6 * S, col('#3a2a20'));   // stubble
    cape(this, u, f, up, r, S, team.dark, col, 22);
    this.axes(this.box, this.at(q1, u.body.pts[J.CHEST], f, 6.8 * S, up, 2 * S), r, up, f, 2 * S, 2.4 * S, 0.6 * S, C('#e8e8f0'));   // the Evenstar
  };
  HATS.lr_legolas = function (u, H, f, up, r, S, team, col) {
    hairLong(this, H, f, up, r, S, '#f0c850', col, 14);
    ears(this, H, f, up, r, S, col(PAL.skin));
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, H, f, 5.6 * S, up, 3 * S, r, sd * 4.4 * S), r, up, f, 2 * S, 7 * S, 1.6 * S, col('#f0c850'));   // braids
    cape(this, u, f, up, r, S, team.main, col, 18);
    // Quiver on his back.
    const ch = u.body.pts[J.CHEST], top = this.at(q2, ch, f, -7.6 * S, r, 3 * S, up, 8 * S);
    this.seg(this.cyl, this.at(q1, ch, f, -7.6 * S, r, -2 * S, up, -10 * S), top, 2.2 * S, col('#6a4a2e'));
    for (const o of [-1, 0, 1]) this.seg(this.cyl, top, this.at(q1, top, up, 5 * S, r, o * 1 * S), 0.4 * S, C(WHITE));
  };
  HATS.lr_gimli = function (u, H, f, up, r, S, team, col) {
    this.axes(this.dome, this.at(q1, H, up, 1.4 * S), r, up, f, 9.2 * S, 8.4 * S, 9.2 * S, col('#9aa0a8'));
    this.seg(this.cyl, this.at(q1, H, up, 0.8 * S), this.at(q2, H, up, 3 * S), 9.4 * S, col(GOLD));
    this.axes(this.box, this.at(q1, H, f, 8.6 * S, up, 1.4 * S), r, up, f, 1.4 * S, 6 * S, 1.2 * S, col('#9aa0a8'));   // nose guard
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, H, r, sd * 8 * S, up, -2 * S, f, 2 * S), r, up, f, 1.2 * S, 7 * S, 5 * S, col('#9aa0a8'));   // cheek guards
    beard(this, H, f, up, r, S, '#b4552a', col, 14, 1.35);
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, H, f, 6 * S, up, -18 * S, r, sd * 3 * S), r, up, f, 1.6 * S, 6 * S, 1.6 * S, col('#8a3c1c'));   // braid ends
    cape(this, u, f, up, r, S, team.main, col, 12);
  };
  HATS.lr_frodo = function (u, H, f, up, r, S, team, col) {
    curls(this, H, f, up, r, S, '#3a2618', col);
    hobbitFeet(this, u, f, up, r, S, col);
    cape(this, u, f, up, r, S, team.main, col, 18);
    this.axes(this.box, this.at(q1, u.body.pts[J.CHEST], f, 6.8 * S, up, -2 * S), r, up, f, 11 * S, 10 * S, 0.8 * S, col('#5a6a4a'));   // waistcoat
    // The Ring on its chain.
    this.axes(this.torus, this.at(q1, u.body.pts[J.CHEST], f, 7.8 * S, up, 1 * S), r, f, up, 1.4 * S, 1.4 * S, 1.4 * S, C(PAL.gold));
  };
  const HOBBIT_HAIR = ['#6a4a2a', '#b8682e', '#d8b060', '#3a2618'], HOBBIT_VEST = ['#c8a040', '#8a3a2a', '#4a6a8a', '#6a8a4a'];
  HATS.lr_hobbit = function (u, H, f, up, r, S, team, col) {
    curls(this, H, f, up, r, S, HOBBIT_HAIR[u.id % 4], col);
    hobbitFeet(this, u, f, up, r, S, col);
    this.axes(this.box, this.at(q1, u.body.pts[J.CHEST], f, 6.8 * S, up, -2 * S), r, up, f, 11 * S, 10 * S, 0.8 * S, col(HOBBIT_VEST[(u.id >> 1) % 4]));
    this.axes(this.torus, this.at(q1, u.body.pts[J.CHEST], up, 4 * S), r, up, f, 6.4 * S, 6.4 * S, 6.4 * S, col(team.main));   // scarf
    if (u.act !== 'attack' || u.actT < 0.6) this.ball(this.sph, u.body.pts[J.RHAND], 2.6 * S, C('#9a9088'));   // a stone ready
  };
  HATS.lr_eowyn = function (u, H, f, up, r, S, team, col) {
    hairLong(this, H, f, up, r, S, '#f0c040', col, 18);
    cape(this, u, f, up, r, S, team.main, col, 20);
  };
  HATS.lr_rohirrim = function (u, H, f, up, r, S, team, col) {
    this.axes(this.dome, this.at(q1, H, up, 1.4 * S), r, up, f, 9 * S, 8.6 * S, 9 * S, col('#a8aeb6'));
    this.axes(this.box, this.at(q1, H, f, 8.6 * S, up, 0.6 * S), r, up, f, 1.4 * S, 6 * S, 1.2 * S, col('#a8aeb6'));
    this.seg(this.cyl, this.at(q1, H, up, 1 * S), this.at(q2, H, up, 2.6 * S), 9.3 * S, col(GOLD));
    // The white horse-tail crest.
    this.seg(this.cyl, this.at(q1, H, up, 9 * S), this.at(q2, H, up, 6 * S, f, -10 * S), 1.6 * S, col('#f4f0e6'));
    this.seg(this.cyl, this.at(q1, H, up, 6 * S, f, -10 * S), this.at(q2, H, up, -6 * S, f, -13 * S), 1.3 * S, col('#f4f0e6'));
    cape(this, u, f, up, r, S, team.main, col, 18);
  };
  HATS.lr_bombadil = function (u, H, f, up, r, S, team, col) {
    beard(this, H, f, up, r, S, '#7a4a2a', col, 7);
    // A battered tall hat with a team band and a long blue feather.
    this.seg(this.cyl, this.at(q1, H, up, 4.6 * S), this.at(q2, H, up, 5.6 * S), 12 * S, col('#5a3a24'));
    this.seg(this.cyl, this.at(q1, H, up, 5.4 * S), this.at(q2, H, up, 14 * S, f, -1 * S), 6.6 * S, col('#5a3a24'));
    this.seg(this.cyl, this.at(q1, H, up, 5.8 * S), this.at(q2, H, up, 7.6 * S), 6.8 * S, col(team.main));
    const sway = Math.sin(wtime() * 3 + u.id) * 2 * S;
    this.seg(this.cyl, this.at(q1, H, up, 7 * S, r, 6 * S), this.at(q2, H, up, 22 * S, r, 9 * S + sway, f, -6 * S), 0.9 * S, C('#3a7ae8'));
    this.ball(this.sph, this.at(q1, H, up, 22 * S, r, 9 * S + sway, f, -6 * S), 1.6 * S, C('#3a7ae8'));
    for (const sd of [-1, 1]) this.ball(this.sph, this.at(q1, H, f, 7 * S, up, -1.4 * S, r, sd * 4 * S), 1.8 * S, C('#ff8a7a'));   // rosy cheeks
  };
  HATS.lr_glorfindel = function (u, H, f, up, r, S, team, col) {
    hairLong(this, H, f, up, r, S, '#f4c838', col, 16);
    ears(this, H, f, up, r, S, col(PAL.skin));
    this.axes(this.torus, this.at(q1, H, up, 3.6 * S), r, up, f, 8.4 * S, 8.4 * S, 8.4 * S, C(GOLD));   // circlet
    cape(this, u, f, up, r, S, team.main, col, 20);
    if (u.alive) {
      // His light: a halo behind the head and a glimmer about him.
      const s = (11 + Math.sin(wtime() * 4) * 1) * S;
      this.axes(this.gtorus, this.at(q1, H, f, -5 * S, up, 1 * S), r, f, up, s, s, s, C('#fff2b0'));
      if (Math.random() < 0.5) this.ball(this.gsph, this.at(q1, u.body.pts[J.CHEST], f, (Math.random() - 0.5) * 24 * S, r, (Math.random() - 0.5) * 24 * S, up, (Math.random() - 0.3) * 24 * S), 0.9 * S, C('#fff6d0'));
    }
  };
  HATS.lr_beorn = function (u, H, f, up, r, S, team, col) {
    this.axes(this.dome, this.at(q1, H, up, 1 * S), r, up, f, 9.6 * S, 8.6 * S, 9.6 * S, col('#1c1612'));
    for (let k = 0; k < 5; k++) this.ball(this.sph, this.at(q1, H, f, -4 * S, r, (k - 2) * 3.4 * S, up, -1 * S - (k % 2) * 2 * S), 3.4 * S, col('#1c1612'));
    beard(this, H, f, up, r, S, '#1c1612', col, 11, 1.25);
    // A bearskin over the shoulders.
    this.axes(this.dome, this.at(q1, u.body.pts[J.CHEST], up, 3 * S, f, -1 * S), r, up, f, 11 * S, 6 * S, 9 * S, col('#3a2a1e'));
  };
  HATS.lr_treebeard = function (u, H, f, up, r, S, team, col) {
    // Bark ridges, a crown of leaves and twigs, a long mossy beard, and deep amber eyes.
    for (const o of [[0, 9, -1, 8], [6, 6, -3, 6], [-6, 6, -3, 6], [3, 11, 2, 6], [-4, 10, 3, 5]]) this.ball(this.sph, this.at(q1, H, r, o[0] * S, up, o[1] * S, f, o[2] * S), o[3] * S, col(o[3] > 6 ? '#4f7a32' : '#6a9a3a'));
    for (const sd of [-1, 1]) this.spike(this.at(q1, H, up, 10 * S, r, sd * 4 * S), this.at(q2, up, up, 1, r, sd * 0.6), 0.8 * S, 9 * S, col(BARK));
    for (let k = -2; k <= 2; k++) this.seg(this.cyl, this.at(q1, H, f, 6.4 * S, up, -3 * S, r, k * 1.6 * S), this.at(q2, H, f, 7 * S, up, -(12 + Math.abs(k) * -1.5) * S, r, k * 2 * S), 0.9 * S, col(k % 2 ? '#5a7a3a' : '#7a6a4a'));
    eyes(this, H, f, up, r, S, u.alive ? '#f0b040' : '#5a4a2a', 1.5, u.alive);
    this.axes(this.box, this.at(q1, H, f, 7.2 * S, up, 2.8 * S), r, up, f, 9 * S, 1.6 * S, 1.6 * S, col('#4a3a24'));   // brow
    // Twiggy fingers.
    for (const j of [J.LHAND, J.RHAND]) for (let k = -1; k <= 1; k++) this.spike(u.body.pts[j], this.at(q2, f, f, 1, r, k * 0.5, up, -0.3), 0.6 * S, 5 * S, col(BARK));
  };
  HATS.lr_radagast = function (u, H, f, up, r, S, team, col) {
    robe(this, u, up, S, '#7a5a36', col);
    hairLong(this, H, f, up, r, S, '#9a8a70', col, 9);
    beard(this, H, f, up, r, S, '#9a8a70', col, 10);
    // A floppy brown hat with a bird's nest under it, and the streak down the side of his face.
    this.seg(this.cyl, this.at(q1, H, up, 4.6 * S), this.at(q2, H, up, 5.4 * S), 14 * S, col('#5a4026'));
    this.spike(this.at(q1, H, up, 5 * S), this.at(q2, up, up, 0.4, f, -0.5, r, 0.4), 7 * S, 16 * S, col('#5a4026'));
    this.ball(this.sph, this.at(q1, H, up, 7 * S, r, -6 * S), 2.6 * S, col('#8a6a3a'));
    this.ball(this.sph, this.at(q1, H, up, 9 * S, r, -6 * S), 1.4 * S, C('#5a8ad8'));   // the bird
    this.axes(this.box, this.at(q1, H, r, 7.6 * S, up, 0 * S, f, 2 * S), r, up, f, 0.6 * S, 7 * S, 1.6 * S, C('#f4f4ec'));
    this.axes(this.torus, this.at(q1, u.body.pts[J.CHEST], up, 4 * S), r, up, f, 6.6 * S, 6.6 * S, 6.6 * S, col(team.main));
  };

  // ---------- the Shadow ----------
  HATS.lr_gollum = function (u, H, f, up, r, S, team, col) {
    // Huge pale eyes, a few strands of hair, big ears, a loincloth in his side's colour (the belt).
    for (const sd of [-1, 1]) {
      this.ball(this.sph, this.at(q1, H, f, 6.6 * S, up, 1 * S, r, sd * 3.2 * S), 2.8 * S, C('#e8f0f4'));
      this.ball(this.sph, this.at(q1, H, f, 8.8 * S, up, 1 * S, r, sd * 3.2 * S), 1.5 * S, C(u.alive ? '#5aa8d8' : '#3a4a5a'));
      this.spike(this.at(q1, H, r, sd * 7.6 * S, up, 1 * S), this.at(q2, r, r, sd, up, 0.4), 2 * S, 4.4 * S, col('#cfc7a8'));
    }
    for (let k = -2; k <= 2; k++) this.seg(this.cyl, this.at(q1, H, up, 7.8 * S, r, k * 1.6 * S), this.at(q2, H, up, 5 * S, r, k * 3 * S, f, -6 * S), 0.25 * S, C('#3a3a30'));
  };
  HATS.lr_saruman = function (u, H, f, up, r, S, team, col) {
    robe(this, u, up, S, '#ebe8de', col);
    hairLong(this, H, f, up, r, S, '#ffffff', col, 16);
    beard(this, H, f, up, r, S, '#ffffff', col, 18, 1.15);
    // A sash in his side's colour, robe trim of Many Colours.
    const ch = u.body.pts[J.CHEST], pe = u.body.pts[J.PELVIS];
    this.seg(this.cyl, this.at(q1, ch, f, 6.8 * S, r, -5 * S, up, 2 * S), this.at(q2, pe, f, 6.6 * S, r, 5 * S, up, 1 * S), 1.4 * S, col(team.main));
  };
  HATS.lr_uruk = function (u, H, f, up, r, S, team, col) {
    this.axes(this.dome, this.at(q1, H, up, 1.2 * S), r, up, f, 9 * S, 8 * S, 9 * S, col('#2b2b30'));
    this.axes(this.box, this.at(q1, H, f, 8 * S, up, 2.4 * S), r, up, f, 9 * S, 2.6 * S, 1.4 * S, col('#2b2b30'));   // brow plate
    whiteHand(this, H, f, up, r, S);
    eyes(this, H, f, up, r, S, '#e8a030', 1);
    for (const sd of [-1, 1]) this.spike(this.at(q1, H, f, 7 * S, up, -4 * S, r, sd * 2 * S), up, 0.6 * S, 2.6 * S, C(WHITE));   // tusks
  };
  // The White Hand of Saruman, painted across the face: a palm over the mouth and fingers up over the eyes.
  function whiteHand(P, H, f, up, r, S) {
    P.axes(P.box, P.at(q1, H, f, 7.9 * S, up, -2.4 * S), r, up, f, 5 * S, 4 * S, 0.6 * S, C('#ffffff'));
    for (let k = 0; k < 4; k++) P.axes(P.box, P.at(q1, H, f, 7.6 * S, up, 1.6 * S, r, (k - 1.5) * 1.5 * S), r, up, f, 1 * S, 5 * S, 0.6 * S, C('#ffffff'));
    P.axes(P.box, P.at(q1, H, f, 7.8 * S, up, -1 * S, r, 3.6 * S), r, up, f, 1 * S, 3 * S, 0.6 * S, C('#ffffff'));
  }
  HATS.lr_berserker = function (u, H, f, up, r, S, team, col) {
    // Bald and bare-chested, the White Hand on his face, a pack of blasting fire on his back.
    whiteHand(this, H, f, up, r, S);
    eyes(this, H, f, up, r, S, '#e8a030', 1);
    const ch = u.body.pts[J.CHEST];
    this.axes(this.box, this.at(q1, ch, f, -8 * S, up, -3 * S), r, up, f, 10 * S, 12 * S, 6 * S, col('#3a2e24'));
    this.axes(this.box, this.at(q1, ch, f, -11.2 * S, up, -3 * S), r, up, f, 6 * S, 6 * S, 0.6 * S, col(team.main));
    this.seg(this.cyl, this.at(q1, ch, r, -6 * S, up, 2 * S), this.at(q2, u.body.pts[J.PELVIS], r, 6 * S), 1 * S, col('#2b2224'));
  };
  HATS.lr_orc = function (u, H, f, up, r, S, team, col) {
    const v = u.id % 3;
    if (v === 0) this.axes(this.dome, this.at(q1, H, up, 1.6 * S), r, up, f, 8.8 * S, 6.8 * S, 8.8 * S, col('#5a4a3a'));
    else if (v === 1) { this.axes(this.dome, this.at(q1, H, up, 1.6 * S), r, up, f, 8.8 * S, 7 * S, 8.8 * S, col('#6a5a4a')); this.spike(this.at(q1, H, up, 7.6 * S), up, 1.6 * S, 5 * S, col('#4a3e34')); }
    else for (let k = -1; k <= 1; k++) this.seg(this.cyl, this.at(q1, H, up, 6 * S, r, k * 3 * S), this.at(q2, H, up, 9 * S, r, k * 4 * S, f, -4 * S), 0.5 * S, C('#1c1612'));   // lank hair
    eyes(this, H, f, up, r, S, '#e8d040', 1.1);
    this.ball(this.sph, this.at(q1, H, r, (v - 1) * 3 * S, up, 3 * S, f, 5 * S), 2.6 * S, col('#6a7a56'));   // a lump
    for (const sd of [-1, 1]) {
      this.spike(this.at(q1, H, f, 6.6 * S, up, -4.4 * S, r, sd * 2.2 * S), up, 0.7 * S, 3 * S, C('#e8e0c0'));   // fangs
      this.spike(this.at(q1, H, r, sd * 7.4 * S, up, 1 * S), this.at(q2, r, r, sd, up, 0.3, f, -0.4), 1.6 * S, 4.6 * S, col('#7a8a66'));   // ears
    }
    this.axes(this.box, this.at(q1, u.body.pts[J.CHEST], f, 6.4 * S, up, 1 * S, r, 2 * S), r, up, f, 4 * S, 4 * S, 1 * S, col(team.main));   // a rag of colour
  };
  HATS.lr_gothmog = function (u, H, f, up, r, S, team, col) {
    // Bald, pale and swollen down one side, with a drooping eye.
    this.ball(this.sph, this.at(q1, H, r, 4 * S, up, 1 * S, f, 2 * S), 6.4 * S, col('#d8c8b0'));
    this.ball(this.sph, this.at(q1, H, r, 3 * S, up, -3 * S, f, 3 * S), 4.4 * S, col('#c8a890'));
    this.ball(this.sph, this.at(q1, H, f, 7.4 * S, up, 1 * S, r, -3 * S), 1.4 * S, C('#e8d040'));
    this.ball(this.sph, this.at(q1, H, f, 8.6 * S, up, -2 * S, r, 4.6 * S), 1 * S, C('#6a2a2a'));
    this.axes(this.box, this.at(q1, H, f, 7 * S, up, -5 * S), r, up, f, 5 * S, 1.6 * S, 1.6 * S, C('#3a1a1a'));
    // Spiked pauldrons and a tattered banner in his side's colour.
    const ch = u.body.pts[J.CHEST];
    for (const sd of [-1, 1]) { this.axes(this.dome, this.at(q1, ch, r, sd * 7 * S, up, 1 * S), r, up, f, 5 * S, 3.4 * S, 5 * S, col('#3a3430')); this.spike(this.at(q1, ch, r, sd * 8 * S, up, 3 * S), up, 1.2 * S, 5 * S, col('#2b2b30')); }
    const pole = this.at(q2, ch, f, -7 * S, r, -4 * S);
    this.seg(this.cyl, pole, this.at(q3, pole, up, 26 * S), 0.5 * S, C('#2b2224'));
    this.axes(this.box, this.at(q3, pole, up, 20 * S, f, -4 * S), r, up, f, 0.4 * S, 10 * S, 8 * S, col(team.main));
  };
  HATS.lr_mouth = function (u, H, f, up, r, S, team, col) {
    // A tall black helm that hides the eyes; below it, only the mouth.
    this.seg(this.cyl, this.at(q1, H, up, -2 * S), this.at(q2, H, up, 13 * S, f, -2 * S), 8.8 * S, col('#1c1a20'));
    this.axes(this.box, this.at(q1, H, f, 6 * S, up, 2 * S), r, up, f, 10 * S, 5 * S, 4 * S, col('#2b2b30'));
    for (let k = -2; k <= 2; k++) this.spike(this.at(q1, H, up, 12 * S, r, k * 2.6 * S, f, -2 * S), this.at(q2, up, up, 1, r, k * 0.15), 1 * S, 6 * S, col('#3a3a40'));
    this.axes(this.box, this.at(q1, H, f, 7.8 * S, up, -3.4 * S), r, up, f, 6.6 * S, 3.4 * S, 1 * S, C('#5a1018'));
    for (let k = 0; k < 6; k++) for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, H, f, 8.3 * S, up, -3.4 * S + sd * 1.1 * S, r, (k - 2.5) * 1.05 * S), r, up, f, 0.8 * S, 1.2 * S, 0.4 * S, C('#e8e0c8'));
    this.axes(this.box, this.at(q1, u.body.pts[J.CHEST], f, 7 * S, up, 2 * S), r, up, f, 4 * S, 4 * S, 0.6 * S, col(team.main));   // the badge of his side
    cape(this, u, f, up, r, S, '#2b0a10', col, 18);
  };
  function wraithHood(P, u, H, f, up, r, S, team, col, crown) {
    robe(P, u, up, S, BLACK, col, 1.05);
    P.axes(P.sph, P.at(q1, H, up, 1 * S, f, -1.4 * S), r, up, f, 9.4 * S, 10.4 * S, 9.4 * S, col('#1c1a20'));
    P.spike(P.at(q1, H, up, 5 * S, f, -3 * S), P.at(q2, up, up, 1, f, -0.6), 6 * S, 9 * S, col('#1c1a20'));
    P.axes(P.sph, P.at(q1, H, f, 4.6 * S, up, -0.6 * S), r, up, f, 6 * S, 6.6 * S, 3 * S, C('#050506'));   // nothing inside the hood
    if (crown) {
      P.seg(P.cyl, P.at(q1, H, up, 4 * S), P.at(q2, H, up, 6.6 * S), 9.4 * S, col('#4f5560'));
      for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; P.spike(P.at(q1, H, up, 6 * S, r, Math.cos(a) * 8.4 * S, f, Math.sin(a) * 8.4 * S), up, 1.2 * S, 8 * S, col('#4f5560')); }
      if (u.alive) eyes(P, H, f, up, r, S, '#ff9a3a', 1.1, true);
    } else if (u.alive) eyes(P, H, f, up, r, S, '#7a7a8a', 0.7, true);
    P.axes(P.box, P.at(q1, u.body.pts[J.CHEST], f, 7 * S, up, -1 * S), r, up, f, 2.4 * S, 10 * S, 0.6 * S, col(team.main));   // a clasp-band of his side
  }
  HATS.lr_ringwraith = function (u, H, f, up, r, S, team, col) { wraithHood(this, u, H, f, up, r, S, team, col, false); };
  HATS.lr_witchking = function (u, H, f, up, r, S, team, col) { wraithHood(this, u, H, f, up, r, S, team, col, true); };
  HATS.lr_wight = function (u, H, f, up, r, S, team, col) {
    robe(this, u, up, S, '#8a929c', col);
    // A skull-pale face, hollow glowing eyes, a gold circlet with a stone of his side's colour, chains of gold.
    this.axes(this.box, this.at(q1, H, f, 7 * S, up, -3.4 * S), r, up, f, 5 * S, 2 * S, 1 * S, C('#3a4250'));
    if (u.alive) eyes(this, H, f, up, r, S, '#bfe2ff', 1.2, true);
    hairLong(this, H, f, up, r, S, '#c8d0d8', col, 12);
    this.axes(this.torus, this.at(q1, H, up, 3 * S), r, up, f, 8.6 * S, 8.6 * S, 8.6 * S, C(GOLD));
    this.ball(this.gsph, this.at(q1, H, up, 3.4 * S, f, 8.6 * S), 1.6 * S, C(team.main));
    const ch = u.body.pts[J.CHEST];
    this.axes(this.torus, this.at(q1, ch, up, 2 * S), r, up, f, 7.4 * S, 7.4 * S, 7.4 * S, C(GOLD));
    if (u.alive && Math.random() < 0.3) this.ball(this.puff, this.at(q1, ch, f, (Math.random() - 0.5) * 20 * S, r, (Math.random() - 0.5) * 20 * S, up, -18 * S), 5 * S, C('#d8e8f4'));
  };
  HATS.lr_balrog = function (u, H, f, up, r, S, team, col) {
    // Great horns, eyes like coals, a mane of flame.
    for (const sd of [-1, 1]) {
      const base = this.at(q3, H, r, sd * 6 * S, up, 5 * S);
      const mid = this.at(q4, base, r, sd * 6 * S, up, 4 * S, f, -2 * S);
      this.seg(this.cyl, base, mid, 1.8 * S, col('#2b2018'));
      this.spike(mid, this.at(q5, f, f, 1, up, 0.5, r, sd * 0.3), 1.6 * S, 9 * S, col('#3a2a20'));
    }
    if (u.alive) {
      eyes(this, H, f, up, r, S, '#ffb030', 1.5, true);
      this.axes(this.gsph, this.at(q1, H, f, 7.2 * S, up, -3.4 * S), r, up, f, 4 * S, 1.4 * S, 1 * S, C('#ff7a1a'));
      const t = wtime();
      for (let k = 0; k < 7; k++) {
        const a = k / 7 * PI - PI / 2, fl = Math.sin(t * 9 + k * 1.7) * 2 * S;
        this.ball(this.gsph, this.at(q1, H, f, -4 * S + Math.cos(k) * 2 * S, r, Math.sin(a) * 6 * S, up, 6 * S + Math.cos(a) * 3 * S + fl), (3 + (k % 3)) * S, C(k % 2 ? '#ff7a1a' : '#ffc040'));
      }
      const ch = u.body.pts[J.CHEST];
      for (let k = 0; k < 4; k++) this.ball(this.gsph, this.at(q1, ch, f, 6.6 * S, r, (k - 1.5) * 2.6 * S, up, (k % 2 ? 2 : -3) * S), 1.1 * S, C('#ff8a2a'));   // cracks of fire
    }
  };

  // ---------- weapons ----------
  const blade = (P, u, along, X, d, Z, col, len, w, hex, hilt) => {
    const S = u.S;
    P.seg(P.cyl, along(q1, -4), along(q2, 1), 0.9 * S, col(hilt || PAL.leather));
    P.axes(P.box, along(q1, 1.5), X, d, Z, 1.2 * S, 1.2 * S, 8 * S, col(PAL.bronze));
    P.axes(P.box, along(q1, 2 + len / 2), X, d, Z, 0.6 * S, len * S, w * S, col(hex || PAL.steel));
  };
  WEAPONS.lr_glamdring = function (u, side, col, h, d, X, Z, along) { blade(this, u, along, X, d, Z, col, 26, 2.6, '#dfe8f4'); };
  WEAPONS.lr_anduril = function (u, side, col, h, d, X, Z, along) {
    blade(this, u, along, X, d, Z, col, 30, 2.8, '#eef4fa');
    this.axes(this.box, along(q1, 14), X, d, Z, 0.7 * u.S, 18 * u.S, 0.7 * u.S, C('#c9a04a'));   // runes
  };
  WEAPONS.lr_rohansword = function (u, side, col, h, d, X, Z, along) { blade(this, u, along, X, d, Z, col, 24, 2.6, PAL.steel, '#3a5a2a'); };
  WEAPONS.lr_elfblade = function (u, side, col, h, d, X, Z, along) {
    blade(this, u, along, X, d, Z, col, 28, 2.2, '#f4f8ff', '#e8c050');
    if (u.alive) this.seg(this.gcyl, along(q1, 4), along(q2, 30), 0.4 * u.S, C('#fff6d0'));
  };
  WEAPONS.lr_urukblade = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.seg(this.cyl, along(q1, -4), along(q2, 2), 1 * S, col('#2b2224'));
    this.axes(this.box, along(q1, 13), X, d, Z, 0.8 * S, 22 * S, 3.6 * S, col('#7a7e86'));
    this.spike(this.at(q1, h, d, 24 * S, Z, 1.6 * S), this.at(q2, d, Z, 0.6), 1.6 * S, 4 * S, col('#7a7e86'));
  };
  WEAPONS.lr_cleaver = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.seg(this.cyl, along(q1, -3), along(q2, 3), 1 * S, col('#3a2a20'));
    this.axes(this.box, this.at(q1, h, d, 11 * S, Z, 1.4 * S), X, d, Z, 0.8 * S, 16 * S, 5.4 * S, col('#6a6058'));
    for (let k = 0; k < 3; k++) this.spike(this.at(q1, h, d, (6 + k * 5) * S, Z, 4.2 * S), Z, 0.8 * S, 2 * S, col('#6a6058'));
  };
  WEAPONS.lr_morgulsword = function (u, side, col, h, d, X, Z, along) {
    blade(this, u, along, X, d, Z, col, 24, 2.2, '#b8c8c0', '#1c1a20');
    if (u.alive) this.seg(this.gcyl, along(q1, 4), along(q2, 26), 0.35 * u.S, C('#a8e0c8'));
  };
  WEAPONS.lr_ghostblade = function (u, side, col, h, d, X, Z, along) { this.axes(this.ghostC, along(q1, 14), X, d, Z, 0.6 * u.S, 24 * u.S, 2.4 * u.S, C('#b8ffcc')); };
  WEAPONS.lr_sting = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    blade(this, u, along, X, d, Z, col, 15, 2, '#e8f0f8');
    // Sting glows blue when orcs are near.
    if (u.alive && typeof W !== 'undefined' && W.units && W.units.some(e => e.alive && e.team !== u.team && e.t.lrOrc && (e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2 < 360 * 360)) {
      this.seg(this.gcyl, along(q1, 3), along(q2, 17), 1.2 * S, C('#5ab0ff'));
      this.ball(this.puff, along(q1, 10), 5 * S, C('#5ab0ff'));
    }
  };
  WEAPONS.lr_dwarfaxe = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.seg(this.cyl, along(q1, -8), along(q2, 22), 1.3 * S, col('#5a3a22'));
    for (const sd of [-1, 1]) this.axes(this.box, this.at(q1, h, d, 18 * S, Z, sd * 4 * S), X, d, Z, 0.9 * S, 9 * S, 6 * S, col(PAL.steel));
    this.axes(this.box, along(q1, 18), X, d, Z, 1.6 * S, 3 * S, 2 * S, col(GOLD));
  };
  WEAPONS.lr_elvenbow = function (u, side, col) {
    // A long Galadhrim bow in the left hand, the string drawn back to the right while shooting.
    const B = u.body.pts, S = u.S, h = B[J.LHAND];
    this.weaponFrame(h, B[J.LELB]);
    const d = this.wd, Z = this.wz;
    const drawing = u.act === 'attack' && u.actT < 0.8, nock = drawing ? B[J.RHAND] : this.at(q3, h, d, -3 * S);
    for (const s of [-1, 1]) {
      const mid = this.at(q1, h, Z, s * 9 * S, d, 1.4 * S), tip = this.at(q2, h, Z, s * 17 * S, d, -3 * S);
      this.seg(this.cyl, h, mid, 0.85 * S, col('#d8c08a'));
      this.seg(this.cyl, mid, tip, 0.7 * S, col('#d8c08a'));
      this.seg(this.cyl, tip, nock, 0.2 * S, C('#f4efe4'));
    }
    if (drawing) this.seg(this.cyl, nock, this.at(q1, h, d, 5 * S), 0.45 * S, col(PAL.wood));
  };
  WEAPONS.lr_torch = function (u, side, col, h, d, X, Z, along) {
    if (side !== 'r') return;
    this.seg(this.cyl, along(q1, -6), along(q2, 14), 1.1 * u.S, col('#5a3a22'));
    if (u.alive) for (let k = 0; k < 3; k++) this.ball(this.gsph, this.at(q1, h, d, (15 + k * 2.4) * u.S, Z, (Math.random() - 0.5) * 2 * u.S), (2.6 - k * 0.6 + Math.random()) * u.S, C(k ? '#ffc040' : '#ff7a1a'));
  };
  WEAPONS.lr_brownstaff = function (u, side, col, h, d, X, Z, along) {
    this.seg(this.cyl, along(q1, -16), along(q2, 26), 1.2 * u.S, col('#6a4a2a'));
    this.ball(this.sph, along(q1, 27), 2.4 * u.S, col('#4a6a2a'));
  };
  WEAPONS.lr_orthancstaff = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.seg(this.cyl, along(q1, -16), along(q2, 28), 1.1 * S, col('#1c1a20'));
    for (const sd of [-1, 1]) this.seg(this.cyl, along(q1, 26), this.at(q2, h, d, 33 * S, Z, sd * 3 * S), 0.7 * S, col('#1c1a20'));
    const casting = u.act === 'attack' && !u.fired;
    this.ball(this.gsph, along(q1, 31), (casting ? 3.6 : 2.4) * S, C(casting ? '#ff8a3a' : '#e8e4ff'));
  };
  WEAPONS.lr_morgulflail = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.seg(this.cyl, along(q1, -4), along(q2, 12), 1.2 * S, col('#2b2b30'));
    const swing = u.act === 'attack' ? Math.sin(u.actT * TAU) : Math.sin(wtime() * 2 + u.id) * 0.3;
    const ball = this.at(q3, h, d, 22 * S, X, swing * 8 * S, Z, -4 * S);
    this.seg(this.cyl, along(q1, 12), ball, 0.4 * S, C('#5a5f68'));
    this.ball(this.sph, ball, 4.4 * S, col('#3a3f48'));
    for (const v of [X, Z, d]) for (const sd of [-1, 1]) this.spike(this.at(q1, ball, v, sd * 3.6 * S), q2.copy(v).multiplyScalar(sd), 1.2 * S, 3.2 * S, C('#8a9098'));
  };
  WEAPONS.lr_flamesword = function (u, side, col, h, d, X, Z, along) {
    const S = u.S;
    this.seg(this.cyl, along(q1, -4), along(q2, 2), 1 * S, col('#1a100c'));
    this.axes(this.box, along(q1, 2), X, d, Z, 1.6 * S, 1.6 * S, 9 * S, col('#2b1810'));
    this.axes(this.box, along(q1, 18), X, d, Z, 0.8 * S, 32 * S, 3.6 * S, col('#3a2018'));
    if (u.alive) {
      // A blade wrapped in flame, flickering.
      const fl = 1 + Math.random() * 0.12;
      this.axes(this.gsph, along(q1, 19), X, d, Z, 2.6 * S * fl, 18 * S, 4.4 * S * fl, C('#ff7a1a'));
      this.axes(this.gsph, along(q1, 19), X, d, Z, 1.4 * S, 16 * S, 2.4 * S, C('#ffd060'));
      for (let k = 0; k < 3; k++) this.ball(this.gsph, this.at(q1, h, d, (8 + Math.random() * 26) * S, Z, (Math.random() - 0.5) * 6 * S, this.u, Math.random() * 4 * S), (0.8 + Math.random()) * S, C('#ffc040'));
    }
    // The whip in the other hand, trailing fire.
    const lh = u.body.pts[J.LHAND];
    let p = q3.copy(lh);
    for (let k = 1; k <= 6; k++) {
      const n = this.at(q4, lh, this.u, -k * 4.6 * S, this.f, Math.sin(wtime() * 3 + k * 0.7) * 3 * S + k * 1.2 * S, this.r, -k * 1.4 * S);
      this.seg(this.cyl, p, n, (0.7 - k * 0.06) * S, col('#2b1810'));
      if (u.alive && k % 2) this.ball(this.gsph, n, 1.3 * S, C('#ff8a2a'));
      p = q3.copy(n);
    }
  };

  // ---------- mounts ----------
  // Horses (white Asfaloth, black horses for the Nazgûl and the Mouth of Sauron, brown for Rohan), a warg, a rabbit sled.
  const baseHog = Painter.prototype.hog;
  Painter.prototype.hog = function (u, pe, f, up, r, S, col) {
    const t = u.t;
    if (t.lrHorse) return horse(this, u, pe, f, up, r, S, col, t.lrHorse);
    if (t.lrWarg) return warg(this, u, pe, f, up, r, S, col);
    if (t.lrSled) return sled(this, u, pe, f, up, r, S, col);
    return baseHog.call(this, u, pe, f, up, r, S, col);
  };
  function horse(P, u, pe, f, up, r, S, col, coat) {
    const dark = coat === '#151418' || coat === '#1c1a20', mane = col(dark ? '#0a0a0c' : coat === '#f2efe8' ? '#e8e4d8' : '#2e1e12'), hide = col(coat);
    const c = P.at(q1, pe, up, -9 * S);
    P.axes(P.sph, c, r, up, f, 7 * S, 7.5 * S, 17 * S, hide);
    P.axes(P.box, P.at(q2, c, up, 6.6 * S), r, up, f, 12 * S, 2 * S, 11 * S, col(TEAM[u.home].main));   // saddle-cloth of his side
    const nk = P.at(q2, c, f, 12 * S, up, 3 * S), hd = P.at(q3, c, f, 20 * S, up, 13 * S);
    P.seg(P.cyl, nk, hd, 3.8 * S, hide);
    P.seg(P.cyl, P.at(q4, nk, up, 3 * S, f, -1 * S), P.at(q5, hd, up, 2.5 * S, f, -1 * S), 1.4 * S, mane);
    const head = P.at(q4, hd, f, 3 * S, up, 1 * S);
    P.axes(P.sph, head, r, up, f, 3.4 * S, 3.4 * S, 6.5 * S, hide);
    P.ball(P.sph, P.at(q5, head, f, 5.5 * S, up, -1 * S), 2.4 * S, dark ? col('#2b2b30') : mane);
    for (const sd of [-1, 1]) {
      P.spike(P.at(q5, head, up, 2.8 * S, r, sd * 1.6 * S, f, -2 * S), up, 0.8 * S, 3 * S, hide);
      P.ball(dark ? P.gsph : P.sph, P.at(q5, head, f, 1 * S, up, 1.2 * S, r, sd * 3 * S), 0.8 * S, C(dark && u.alive ? '#ff5a2a' : PAL.ink));
    }
    [[11, -1], [11, 1], [-11, -1], [-11, 1]].forEach(([fo, sd], i) => {
      const top = P.at(q5, c, f, fo * S, r, sd * 4.5 * S, up, -4 * S);
      const sw = Math.sin(u.phase * 1.3 + (i % 2 ? 0.6 : 0) + (i > 1 ? PI : 0)) * 6 * S;
      const foot = P.at(q6, top, up, -16 * S, f, sw), knee = P.at(q7, top, up, -8 * S, f, sw * 0.4 + (fo > 0 ? 1 : -1) * 1.5 * S);
      P.seg(P.cyl, top, knee, 2 * S, hide); P.seg(P.cyl, knee, foot, 1.7 * S, hide); P.ball(P.sph, foot, 1.9 * S, col('#2b2224'));
    });
    P.seg(P.cyl, P.at(q5, c, f, -16 * S, up, 3 * S), P.at(q6, c, f, -22 * S, up, -9 * S, r, Math.sin(u.phase) * 2 * S), 1.8 * S, mane);
  }
  function warg(P, u, pe, f, up, r, S, col) {
    const fur = col('#5a5550'), dark = col('#3a3632');
    const c = P.at(q1, pe, up, -10 * S);
    P.axes(P.sph, c, r, up, f, 7.6 * S, 7.4 * S, 16 * S, fur);
    P.axes(P.sph, P.at(q2, c, up, 4 * S, f, 6 * S), r, up, f, 7 * S, 6 * S, 7 * S, dark);   // hackles
    const head = P.at(q2, c, f, 17 * S, up, 5 * S);
    P.ball(P.sph, head, 5.4 * S, fur);
    P.axes(P.sph, P.at(q3, head, f, 5.6 * S, up, -1.4 * S), r, up, f, 2.6 * S, 2.4 * S, 5 * S, dark);
    for (const sd of [-1, 1]) {
      P.spike(P.at(q3, head, up, 4 * S, r, sd * 3 * S, f, -1 * S), up, 1.6 * S, 4 * S, dark);
      P.ball(P.gsph, P.at(q3, head, f, 4 * S, up, 1.6 * S, r, sd * 2.4 * S), 0.8 * S, C(u.alive ? '#ffd040' : PAL.ink));
      P.spike(P.at(q3, head, f, 8 * S, up, -3.2 * S, r, sd * 1.2 * S), q4.copy(up).negate(), 0.5 * S, 2 * S, C(WHITE));
    }
    [[10, -1], [10, 1], [-10, -1], [-10, 1]].forEach(([fo, sd], i) => {
      const top = P.at(q5, c, f, fo * S, r, sd * 4.6 * S, up, -3 * S);
      const sw = Math.sin(u.phase * 1.4 + (i % 2 ? 0 : PI) + (i > 1 ? 0.8 : 0)) * 6 * S;
      const foot = P.at(q6, top, up, -15 * S, f, sw);
      P.seg(P.cyl, top, foot, 2 * S, fur); P.ball(P.sph, foot, 2 * S, dark);
    });
    P.axes(P.box, P.at(q2, c, up, 7 * S), r, up, f, 10 * S, 1.4 * S, 9 * S, col(TEAM[u.home].main));
    P.seg(P.cyl, P.at(q5, c, f, -15 * S, up, 2 * S), P.at(q6, c, f, -24 * S, up, 4 * S, r, Math.sin(u.phase) * 3 * S), 2 * S, fur);
  }
  function sled(P, u, pe, f, up, r, S, col) {
    const g = groundH(pe.x, pe.z), fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q9.set(-u.fz, 0, u.fx).normalize(), Y = _Y;
    const c = q1.set(pe.x, g + 5 * S, pe.z), wood = col('#7a5a36');
    P.axes(P.box, c, rt, Y, fl, 16 * S, 2 * S, 22 * S, wood);
    for (const sd of [-1, 1]) {
      P.seg(P.cyl, P.at(q2, c, rt, sd * 8 * S, Y, -4 * S, fl, -10 * S), P.at(q3, c, rt, sd * 8 * S, Y, -4 * S, fl, 12 * S), 0.8 * S, col('#5a4026'));
      P.seg(P.cyl, P.at(q2, c, rt, sd * 8 * S, Y, -4 * S, fl, 12 * S), P.at(q3, c, rt, sd * 8 * S, Y, 2 * S, fl, 16 * S), 0.8 * S, col('#5a4026'));
    }
    P.axes(P.box, P.at(q2, c, Y, 2 * S, fl, -6 * S), rt, Y, fl, 15 * S, 2 * S, 6 * S, col(TEAM[u.home].main));
    // The Rhosgobel rabbits, bounding along in pairs.
    for (let k = 0; k < 6; k++) {
      const row = Math.floor(k / 2), sd = k % 2 ? 1 : -1, hop = Math.abs(Math.sin(u.phase * 1.6 + row)) * 4 * S;
      const b = P.at(q2, c, fl, (24 + row * 9) * S, rt, sd * 5 * S, Y, -1 * S + hop);
      P.seg(P.cyl, P.at(q3, c, fl, 12 * S, Y, -1 * S), b, 0.25 * S, C('#4a3a2a'));
      P.axes(P.sph, b, rt, Y, fl, 2.6 * S, 2.6 * S, 3.6 * S, col('#a8987a'));
      P.ball(P.sph, P.at(q3, b, fl, 3.4 * S, Y, 1.6 * S), 1.9 * S, col('#a8987a'));
      for (const e of [-1, 1]) P.axes(P.sph, P.at(q4, b, fl, 3 * S, Y, 4.6 * S, rt, e * 0.8 * S), rt, Y, fl, 0.5 * S, 2.6 * S, 0.9 * S, col('#a8987a'));
      P.ball(P.sph, P.at(q3, b, fl, -3.4 * S, Y, 0.6 * S), 1 * S, C(WHITE));
    }
  }

  // ---------- whole bodies ----------
  // Bodies drawn around the pelvis: they follow it up and down (knocked into the air) but sit on the ground when standing.
  const lift = (u, g, hipFrac, S) => Math.max(g + 4 * S, u.P.y - (27.6 - hipFrac) * S);
  // Beorn as a great black bear.
  BODIES.lr_bear = function (u, f, up, r, S, team, col) {
    const pe = u.P, g = groundH(pe.x, pe.z), fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q9.set(-u.fz, 0, u.fx).normalize(), Y = _Y;
    const fur = col('#2a1e18'), dark = col('#1a120e');
    const rear = u.alive && (u.act === 'attack' || u.casting > 0) ? Math.sin(Math.min(1, u.act === 'attack' ? u.actT : 0.6) * PI) * 0.7 : 0;
    const c = q1.set(pe.x, lift(u, g, 13, S) + rear * 6 * S, pe.z);
    const fw = q10.copy(fl).multiplyScalar(Math.cos(rear)).addScaledVector(Y, Math.sin(rear)).normalize();   // body axis, rearing up
    const upv = q7.crossVectors(rt, fw).normalize();
    this.axes(this.sph, c, rt, upv, fw, 10 * S, 9.6 * S, 16 * S, fur);
    this.axes(this.sph, this.at(q2, c, fw, 8 * S, upv, 3 * S), rt, upv, fw, 10 * S, 9 * S, 8 * S, fur);   // the shoulder hump
    const head = this.at(q2, c, fw, 18 * S, upv, 3 * S);
    this.ball(this.sph, head, 6.4 * S, fur);
    this.axes(this.sph, this.at(q3, head, fw, 5.4 * S, upv, -1.4 * S), rt, upv, fw, 3 * S, 2.8 * S, 4 * S, col('#5a4030'));
    this.ball(this.sph, this.at(q3, head, fw, 9 * S, upv, -1 * S), 1.2 * S, C(PAL.ink));
    for (const sd of [-1, 1]) {
      this.ball(this.sph, this.at(q3, head, upv, 5 * S, rt, sd * 4 * S, fw, -1 * S), 2 * S, fur);
      this.ball(this.sph, this.at(q3, head, fw, 4.6 * S, upv, 2 * S, rt, sd * 2.6 * S), 0.8 * S, C(u.alive ? '#e8b040' : PAL.ink));
    }
    if (u.alive && (u.act === 'attack' || u.casting > 0)) this.axes(this.box, this.at(q3, head, fw, 7 * S, upv, -3.6 * S), rt, upv, fw, 3 * S, 1.4 * S, 2 * S, C('#8a2a2a'));   // jaws open
    [[10, -1], [10, 1], [-10, -1], [-10, 1]].forEach(([fo, sd], i) => {
      const top = this.at(q4, c, fw, fo * S, rt, sd * 6 * S, upv, -4 * S);
      const front = fo > 0, sw = Math.sin(u.phase * 1.2 + (i % 2 ? PI : 0) + (i > 1 ? PI / 2 : 0)) * 5 * S;
      const foot = front && rear > 0.2 ? this.at(q5, top, fw, 8 * S, upv, -4 * S, rt, sd * 2 * S) : q5.set(top.x + fl.x * sw, g + 2.6 * S, top.z + fl.z * sw);
      this.seg(this.cyl, top, foot, 3.6 * S, fur);
      this.axes(this.sph, foot, rt, Y, fl, 3.6 * S, 2.4 * S, 4.6 * S, dark);
      if (front) for (let k = -1; k <= 1; k++) this.spike(this.at(q6, foot, fl, 3.6 * S, rt, k * 1.4 * S), fl, 0.5 * S, 2.4 * S, C('#e8e0c8'));
    });
    this.ball(this.sph, this.at(q4, c, fw, -15 * S, upv, 2 * S), 2.4 * S, fur);
    this.axes(this.torus, this.at(q4, head, fw, -5 * S), rt, fw, upv, 6.6 * S, 6.6 * S, 6.6 * S, col(team.main));   // a collar of his side
  };
  // The Witch-king on his Fell Beast: leathery wings, a long neck, a hooked beak, the crowned rider.
  BODIES.lr_fellbeast = function (u, f, up, r, S, team, col) {
    const pe = u.P, g = groundH(pe.x, pe.z), fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q9.set(-u.fz, 0, u.fx).normalize(), Y = _Y;
    const t = wtime(), skin = col('#2e2a30'), wing = col('#3a3238'), dark = col('#1c1a20');
    const hover = u.alive ? (u.leaping ? 0 : 6 + Math.sin(t * 3 + u.id) * 2) : -14;
    const c = q1.set(pe.x, Math.max(g + 6 * S, pe.y + hover * S - 8 * S), pe.z);
    this.axes(this.sph, c, rt, Y, fl, 7 * S, 6.4 * S, 15 * S, skin);
    // Neck and head.
    let p = this.at(q2, c, fl, 12 * S, Y, 2 * S);
    for (let k = 1; k <= 4; k++) {
      const n = this.at(q3, p, fl, 4 * S, Y, (k < 3 ? 3 : -1) * S, rt, Math.sin(t * 2 + k) * 0.8 * S);
      this.seg(this.cyl, p, n, (3.4 - k * 0.3) * S, skin);
      p = q2.copy(n);
    }
    const head = q2;
    this.axes(this.sph, head, rt, Y, fl, 3 * S, 3 * S, 5 * S, skin);
    this.spike(this.at(q3, head, fl, 3.6 * S, Y, -0.6 * S), this.at(q4, fl, Y, -0.35), 1.6 * S, 7 * S, col('#5a5048'));
    for (const sd of [-1, 1]) {
      this.ball(this.gsph, this.at(q3, head, fl, 2 * S, Y, 1.4 * S, rt, sd * 2 * S), 0.7 * S, C(u.alive ? '#ff8a2a' : PAL.ink));
      this.spike(this.at(q3, head, Y, 2 * S, rt, sd * 1.4 * S, fl, -2 * S), this.at(q4, fl, fl, -1, Y, 0.6), 0.7 * S, 5 * S, dark);
    }
    // Wings: flapping, or spread wide while it swoops.
    const flap = u.alive ? (u.leaping ? 0.35 : Math.sin(t * 5 + u.id) * 0.6) : -0.9;
    for (const sd of [-1, 1]) {
      const sh = this.at(q3, c, rt, sd * 5 * S, Y, 4 * S, fl, 4 * S);
      const el = this.at(q4, sh, rt, sd * 20 * S * Math.cos(flap), Y, 20 * S * Math.sin(flap), fl, 2 * S);
      const tip = this.at(q5, el, rt, sd * 22 * S * Math.cos(flap * 1.3), Y, 22 * S * Math.sin(flap * 1.3) - 4 * S, fl, -8 * S);
      this.seg(this.cyl, sh, el, 1.4 * S, dark); this.seg(this.cyl, el, tip, 1 * S, dark);
      for (let k = 0; k < 4; k++) {
        const wk = k / 3;
        q6.set(el.x + (tip.x - el.x) * wk, el.y + (tip.y - el.y) * wk, el.z + (tip.z - el.z) * wk);
        const root = this.at(q7, c, fl, (-10 + k * 4) * S, rt, sd * 4 * S, Y, 2 * S);
        this.seg(this.cyl, root, q6, 0.4 * S, dark);
        q10.set((root.x + q6.x + el.x) / 3, (root.y + q6.y + el.y) / 3, (root.z + q6.z + el.z) / 3);
        this.ball(this.sph, q10, (5.6 - k * 0.6) * S, wing);
      }
    }
    // Tail and dangling talons.
    let tp = this.at(q3, c, fl, -14 * S);
    for (let k = 1; k <= 4; k++) { const n = this.at(q4, tp, fl, -5 * S, Y, -1.2 * S, rt, Math.sin(t * 2.4 + k) * 1.4 * S); this.seg(this.cyl, tp, n, (2 - k * 0.35) * S, skin); tp = q3.copy(n); }
    for (const sd of [-1, 1]) {
      const hip = this.at(q4, c, fl, -4 * S, rt, sd * 4 * S, Y, -4 * S), claw = this.at(q5, hip, Y, -9 * S, fl, 3 * S);
      this.seg(this.cyl, hip, claw, 1.4 * S, skin);
      for (let k = -1; k <= 1; k++) this.spike(claw, this.at(q6, fl, fl, 1, rt, k * 0.6, Y, -0.6), 0.5 * S, 3 * S, C('#c8c0b0'));
    }
    if (!u.alive) return;
    // The rider: black robes, a crown on a hooded nothing, a flail, and a saddle-cloth of his side.
    this.axes(this.box, this.at(q3, c, Y, 6 * S, fl, 2 * S), rt, Y, fl, 9 * S, 1.2 * S, 9 * S, col(team.main));
    const seat = this.at(q4, c, Y, 7 * S, fl, 3 * S);
    this.spike(seat, Y, 4.6 * S, 12 * S, col(BLACK));
    const hd = this.at(q5, seat, Y, 14 * S, fl, 1 * S);
    this.ball(this.sph, hd, 3.6 * S, col('#1c1a20'));
    this.seg(this.cyl, this.at(q6, hd, Y, 2 * S), this.at(q7, hd, Y, 3.4 * S), 3.8 * S, col('#4f5560'));
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; this.spike(this.at(q6, hd, Y, 3 * S, rt, Math.cos(a) * 3.4 * S, fl, Math.sin(a) * 3.4 * S), Y, 0.6 * S, 4 * S, col('#4f5560')); }
    for (const sd of [-1, 1]) this.ball(this.gsph, this.at(q6, hd, fl, 3 * S, rt, sd * 1.2 * S), 0.5 * S, C('#ff9a3a'));
    const hand = this.at(q6, seat, Y, 9 * S, rt, 5 * S, fl, 4 * S);
    this.seg(this.cyl, this.at(q7, seat, Y, 10 * S, rt, 3 * S), hand, 1.2 * S, col(BLACK));
    const ball = this.at(q7, hand, Y, -4 * S + Math.sin(t * 4) * 2 * S, fl, 6 * S, rt, 2 * S);
    this.seg(this.cyl, hand, ball, 0.3 * S, C('#5a5f68'));
    this.ball(this.sph, ball, 1.8 * S, col('#3a3f48'));
  };
  // Shelob: a bloated abdomen, eight legs, a cluster of eyes, and a marking in her side's colour.
  BODIES.lr_spider = function (u, f, up, r, S, team, col) {
    const pe = u.P, g = groundH(pe.x, pe.z), fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q9.set(-u.fz, 0, u.fx).normalize(), Y = _Y;
    const body = col('#2a2420'), dark = col('#16120f');
    const c = q1.set(pe.x, lift(u, g, 10, S), pe.z);
    const abd = this.at(q2, c, fl, -12 * S, Y, 5 * S);
    this.axes(this.sph, abd, rt, Y, fl, 11 * S, 9.6 * S, 13 * S, body);
    this.axes(this.box, this.at(q3, abd, Y, 9 * S, fl, -1 * S), rt, Y, fl, 4 * S, 1 * S, 8 * S, col(team.main));
    for (let k = 0; k < 5; k++) this.ball(this.sph, this.at(q3, abd, Y, 7 * S, fl, (k - 2) * 3.4 * S, rt, (k % 2 ? 4 : -4) * S), 1.4 * S, C('#5a4a3a'));
    this.axes(this.sph, c, rt, Y, fl, 6.4 * S, 5 * S, 7 * S, body);
    const head = this.at(q3, c, fl, 7 * S, Y, 1 * S);
    this.ball(this.sph, head, 4.4 * S, body);
    for (let k = 0; k < 8; k++) {
      const row = Math.floor(k / 4), col_ = k % 4;
      this.ball(this.gsph, this.at(q4, head, fl, 3.6 * S, Y, (1.4 + row * 1.6) * S, rt, (col_ - 1.5) * 1.4 * S), (row ? 0.6 : 0.9) * S, C(u.alive ? '#d8e070' : '#3a3a30'));
    }
    const bite = u.alive && (u.act === 'attack' || u.casting > 0) ? 0.6 : 0.2;
    for (const sd of [-1, 1]) this.spike(this.at(q4, head, fl, 3 * S, Y, -2 * S, rt, sd * 1.8 * S), this.at(q5, fl, Y, -1.4, rt, -sd * bite), 0.9 * S, 5 * S, C('#c8b8a0'));
    // Eight legs: up to the knee, down to the ground, scuttling.
    for (let k = 0; k < 8; k++) {
      const sd = k < 4 ? -1 : 1, i = k % 4;
      const root = this.at(q4, c, fl, (3 - i * 2) * S, rt, sd * 4 * S);
      const along = (1.2 - i * 0.8), sw = Math.sin(u.phase * 1.6 + k * 1.3) * 3 * S;
      const knee = this.at(q5, root, rt, sd * 12 * S, fl, (along * 6) * S + sw * 0.5, Y, 9 * S);
      const foot = q6.set(root.x + rt.x * sd * 24 * S + fl.x * (along * 12 * S + sw), g + 1 * S, root.z + rt.z * sd * 24 * S + fl.z * (along * 12 * S + sw));
      this.seg(this.cyl, root, knee, 1.6 * S, dark);
      this.ball(this.sph, knee, 1.7 * S, dark);
      this.seg(this.cyl, knee, foot, 1.2 * S, dark);
    }
  };
  // A Mûmak of Harad: vast and grey, four tusks, a war-tower on its back with banners and Haradrim archers.
  BODIES.lr_mumak = function (u, f, up, r, S0, team, col) {
    const S = S0 * 1.7, pe = u.P, g = groundH(pe.x, pe.z), fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q9.set(-u.fz, 0, u.fx).normalize(), Y = _Y;
    const hide = col('#7a746c'), dark = col('#5e5852');
    const c = q1.set(pe.x, u.alive ? Math.max(g + 20 * S, u.P.y - 27.6 * S0 + 20 * S) : g + 12 * S, pe.z);
    this.axes(this.sph, c, rt, Y, fl, 11 * S, 10 * S, 16 * S, hide);
    const head = this.at(q2, c, fl, 15 * S, Y, 3 * S);
    this.ball(this.sph, head, 7.6 * S, hide);
    for (const sd of [-1, 1]) {
      this.axes(this.sph, this.at(q3, head, rt, sd * 7.4 * S, fl, -3 * S, Y, 1 * S), rt, Y, fl, 1.2 * S, 8 * S, 6.6 * S, dark);   // ears
      // Two great tusks and two smaller ones, curving forward and up.
      for (const [len, lo, w] of [[16, -4, 1.6], [9, -1.4, 1]]) {
        const base = this.at(q3, head, fl, 5 * S, rt, sd * (lo < -2 ? 3.6 : 2.6) * S, Y, lo * S);
        const mid = this.at(q4, base, fl, len * 0.55 * S, rt, sd * 1.4 * S, Y, -len * 0.15 * S);
        this.seg(this.cyl, base, mid, w * S, C('#efe6d0'));
        this.spike(mid, this.at(q5, fl, Y, 0.6), w * 0.95 * S, len * 0.5 * S, C('#efe6d0'));
      }
      this.ball(this.sph, this.at(q3, head, fl, 5.6 * S, Y, 2.4 * S, rt, sd * 3.6 * S), 0.9 * S, C(PAL.ink));
    }
    let p = this.at(q3, head, fl, 6 * S, Y, -1 * S);
    for (let k = 1; k <= 6; k++) {
      const n = this.at(q4, p, fl, (2 - k * 0.25) * S, Y, -3.4 * S, rt, Math.sin(wtime() * 2.4 + u.id + k * 0.6) * 0.8 * S);
      this.seg(this.cyl, p, n, (2.6 - k * 0.25) * S, hide);
      p = q3.copy(n);
    }
    [[9, -1], [9, 1], [-9, -1], [-9, 1]].forEach(([fo, sd], i) => {
      const top = this.at(q4, c, fl, fo * S, rt, sd * 6.4 * S, Y, -4 * S);
      const sw = Math.sin(u.phase * 1.1 + (i % 2 ? PI : 0) + (i > 1 ? PI / 2 : 0)) * 4 * S;
      this.seg(this.cyl, top, q5.set(top.x + fl.x * sw, g + 2 * S, top.z + fl.z * sw), 3.8 * S, hide);
      this.ball(this.sph, q5, 4 * S, dark);
    });
    this.seg(this.cyl, this.at(q4, c, fl, -15 * S, Y, 3 * S), this.at(q5, c, fl, -19 * S, Y, -7 * S), 0.8 * S, hide);
    // The war-tower: a platform, posts, a canopy in red and gold, banners of its side, three archers.
    const plat = this.at(q4, c, Y, 10 * S);
    this.axes(this.box, plat, rt, Y, fl, 15 * S, 1.6 * S, 18 * S, col('#5a3a22'));
    this.axes(this.box, this.at(q5, plat, Y, -1.6 * S), rt, Y, fl, 17 * S, 3 * S, 14 * S, col('#a8342a'));
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) this.seg(this.cyl, this.at(q5, plat, rt, a * 6.6 * S, fl, b * 8 * S), this.at(q6, plat, rt, a * 6.6 * S, fl, b * 8 * S, Y, 11 * S), 0.6 * S, col('#5a3a22'));
    this.axes(this.box, this.at(q5, plat, Y, 11.4 * S), rt, Y, fl, 15 * S, 0.8 * S, 18 * S, col('#c8a040'));
    this.axes(this.dome, this.at(q5, plat, Y, 11.8 * S), rt, Y, fl, 8 * S, 4 * S, 9 * S, col('#a8342a'));
    for (const sd of [-1, 1]) {
      const pole = this.at(q5, plat, rt, sd * 7 * S, fl, -8 * S, Y, 11 * S);
      this.seg(this.cyl, pole, this.at(q6, pole, Y, 9 * S), 0.3 * S, C('#3a2a1e'));
      this.axes(this.box, this.at(q6, pole, Y, 7 * S, fl, -2.6 * S), rt, Y, fl, 0.3 * S, 3 * S, 5 * S, col(team.main));
    }
    if (u.alive) for (let k = 0; k < 3; k++) {
      const a = this.at(q5, plat, rt, (k - 1) * 4.4 * S, fl, (k === 1 ? 4 : -3) * S, Y, 3.6 * S);
      this.seg(this.cyl, a, this.at(q6, a, Y, 3 * S), 1.2 * S, C('#8a2a20'));
      this.ball(this.sph, this.at(q6, a, Y, 4.6 * S), 1.2 * S, C('#8a5a3a'));
      this.ball(this.sph, this.at(q6, a, Y, 5.4 * S), 1.1 * S, C('#b8302a'));
    }
  };
  // Old Man Willow: a vast grey trunk split by a crack, great limbs reaching up and out, a dome of leaves,
  // long weeping fronds hanging all round it, roots across the ground.
  BODIES.lr_willow = function (u, f, up, r, S, team, col) {
    const pe = u.P, g = groundH(pe.x, pe.z), fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q9.set(-u.fz, 0, u.fx).normalize(), Y = _Y;
    const t = wtime(), bark = col('#6a6458'), dark = col('#3a352e'), leaf = col('#7a9a5a'), leaf2 = col('#98b478');
    const base = q1.set(pe.x, g, pe.z), lean = Math.sin(t * 0.6 + u.id) * 1 * S;
    if (!u.alive) {
      this.seg(this.cyl, this.at(q3, base, Y, 4 * S), this.at(q4, base, fl, -30 * S, Y, 6 * S), 8 * S, bark);
      this.ball(this.sph, this.at(q3, base, fl, -36 * S, Y, 8 * S), 12 * S, col('#6a7a4a'));
      return;
    }
    // A thick, twisted trunk in three strands.
    const top = this.at(q2, base, Y, 24 * S, rt, lean);
    this.seg(this.cyl, base, top, 9 * S, bark);
    this.seg(this.cyl, this.at(q3, base, rt, 4 * S, fl, -2 * S), this.at(q4, top, rt, -3 * S, fl, 1 * S), 6.4 * S, col('#7a7468'));
    this.seg(this.cyl, this.at(q3, base, rt, -4 * S, fl, 2 * S), this.at(q4, top, rt, 2 * S, fl, -3 * S), 5.6 * S, col('#5e584c'));
    this.ball(this.sph, top, 9.4 * S, bark);
    // The crack (it gapes while the roots drag someone in), and two knots that wake when it sings.
    const holding = u.lrTraps && u.lrTraps.length;
    this.axes(this.box, this.at(q3, base, fl, 8.8 * S, Y, 11 * S), rt, Y, fl, (holding ? 4.4 : 1.6) * S, 16 * S, 1.4 * S, C('#14100c'));
    for (const sd of [-1, 1]) this.ball(u.casting > 0 ? this.gsph : this.sph, this.at(q3, base, fl, 8.4 * S, Y, 21 * S, rt, sd * 3 * S), 1.3 * S, C(u.casting > 0 ? '#e8b040' : '#2a241e'));
    // Great limbs up and out to the crown (one of them swats when it attacks), a canopy of leaf, and fronds hanging down.
    const swat = u.act === 'attack' ? Math.sin(Math.min(1, u.actT) * PI) : 0;
    const crown = this.at(q3, top, Y, 14 * S);
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * TAU + 0.6, c = Math.cos(a), s = Math.sin(a), hit = k === 0 ? swat : 0;
      const dir = q5.set(fl.x * c + rt.x * s, 0, fl.z * c + rt.z * s);
      const end = this.at(q6, top, dir, (16 + hit * 8) * S, Y, (16 - hit * 30) * S);
      this.seg(this.cyl, top, end, 2.6 * S, bark);
      this.ball(this.sph, end, (9 - hit * 3) * S, k % 2 ? leaf : leaf2);
    }
    this.ball(this.sph, crown, 13 * S, leaf);
    for (let k = 0; k < 16; k++) {
      const a = k / 16 * TAU, c = Math.cos(a), s = Math.sin(a), R0 = (17 + (k % 3) * 2) * S;
      const hang = this.at(q6, crown, rt, c * R0, fl, s * R0, Y, -2 * S);
      const sway = Math.sin(t * 1.3 + k * 0.9) * 2.4 * S;
      this.seg(this.cyl, hang, this.at(q7, hang, Y, -(22 + (k % 4) * 4) * S, rt, sway, fl, sway * 0.4), 1.2 * S, k % 2 ? leaf2 : leaf);
    }
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * TAU, dir = q5.set(Math.cos(a), 0, Math.sin(a));
      this.seg(this.cyl, this.at(q6, base, Y, 3 * S), this.at(q7, base, dir, 20 * S, Y, 0.5 * S), 2.2 * S, dark);
      this.ball(this.sph, this.at(q7, base, dir, 13 * S, Y, 1 * S), 1.6 * S, col(team.main));   // toadstools of its side
    }
  };
  // Bill the Pony, laden with pots and pans.
  BODIES.lr_pony = function (u, f, up, r, S, team, col) {
    const pe = u.P, g = groundH(pe.x, pe.z), fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q9.set(-u.fz, 0, u.fx).normalize(), Y = _Y;
    const hide = col('#8a6240'), mane = col('#3a2618');
    const c = q1.set(pe.x, lift(u, g, 14, S), pe.z);
    const kick = u.alive && u.casting > 0 && u.castSk && u.castSk.id === 'lr_buck';
    this.axes(this.sph, c, rt, Y, fl, 6 * S, 6.4 * S, 12 * S, hide);
    const nk = this.at(q2, c, fl, 9 * S, Y, 2 * S), hd = this.at(q3, c, fl, 14 * S, Y, 9 * S);
    this.seg(this.cyl, nk, hd, 3.2 * S, hide);
    this.seg(this.cyl, this.at(q4, nk, Y, 2.6 * S, fl, -1 * S), this.at(q5, hd, Y, 2.4 * S, fl, -1 * S), 1.3 * S, mane);
    const head = this.at(q4, hd, fl, 2.6 * S, Y, 0.6 * S);
    this.axes(this.sph, head, rt, Y, fl, 2.8 * S, 2.9 * S, 5.4 * S, hide);
    this.ball(this.sph, this.at(q5, head, fl, 4.6 * S, Y, -0.8 * S), 2 * S, col('#5a3a26'));
    for (const sd of [-1, 1]) {
      this.spike(this.at(q5, head, Y, 2.4 * S, rt, sd * 1.4 * S, fl, -1.6 * S), Y, 0.7 * S, 2.6 * S, hide);
      this.ball(this.sph, this.at(q5, head, fl, 0.8 * S, Y, 1 * S, rt, sd * 2.6 * S), 0.7 * S, C(PAL.ink));
    }
    [[8, -1], [8, 1], [-8, -1], [-8, 1]].forEach(([fo, sd], i) => {
      const top = this.at(q5, c, fl, fo * S, rt, sd * 3.6 * S, Y, -3 * S);
      const sw = Math.sin(u.phase * 1.3 + (i % 2 ? 0.6 : 0) + (i > 1 ? PI : 0)) * 4 * S;
      const foot = fo < 0 && kick ? this.at(q6, top, fl, -10 * S, Y, -3 * S) : q6.set(top.x + fl.x * sw, g + 1.4 * S, top.z + fl.z * sw);
      this.seg(this.cyl, top, foot, 1.6 * S, hide); this.ball(this.sph, foot, 1.6 * S, col('#2b2224'));
    });
    this.seg(this.cyl, this.at(q5, c, fl, -11 * S, Y, 2 * S), this.at(q6, c, fl, -15 * S, Y, -6 * S), 1.4 * S, mane);
    // Saddle-cloth of his side, packs, and Sam's pans clanking on the sides.
    this.axes(this.box, this.at(q5, c, Y, 5.6 * S), rt, Y, fl, 10 * S, 1.4 * S, 9 * S, col(team.main));
    for (const sd of [-1, 1]) {
      this.axes(this.box, this.at(q5, c, rt, sd * 6.4 * S, Y, 2 * S), rt, Y, fl, 3 * S, 6 * S, 7 * S, col('#a8885a'));
      this.axes(this.cyl, this.at(q6, c, rt, sd * 8.2 * S, Y, 2 * S, fl, 2 * S), fl, rt, Y, 3 * S, 0.5 * S, 3 * S, C('#6a6e76'));
    }
  };

  // ---------- overlays and special drawing ----------
  OVERLAYS.push(function (u, f, up, r, S, team, col) {
    const t = u.t, B = u.body.pts;
    if (!u.alive) return;
    // The Balrog's wings of shadow.
    if (u.key === 'lr_balrog') {
      const ch = B[J.CHEST], spread = u.casting > 0 ? 1 : 0.55 + Math.sin(wtime() * 1.5 + u.id) * 0.08;
      for (const sd of [-1, 1]) {
        // Bat-like wings of shadow: an arm out to the elbow and a tip, with dark membranes hanging between them.
        const sh = this.at(q3, ch, f, -6 * S, r, sd * 5 * S, up, 3 * S);
        const el = this.at(q4, sh, r, sd * 16 * S * spread, up, 14 * S, f, -10 * S * (1 - spread));
        const tip = this.at(q5, el, r, sd * 16 * S * spread, up, 4 * S, f, -14 * S);
        this.seg(this.cyl, sh, el, 1.4 * S, C('#1a100c')); this.seg(this.cyl, el, tip, 1 * S, C('#1a100c'));
        q6.set(el.x - sh.x, el.y - sh.y, el.z - sh.z).normalize();
        q7.crossVectors(q6, f).normalize();
        if (q7.y > 0) q7.negate();
        q8.crossVectors(q6, q7).normalize();
        q10.set((sh.x + el.x) / 2, (sh.y + el.y) / 2, (sh.z + el.z) / 2).addScaledVector(q7, 7 * S);
        this.axes(this.sph, q10, q6, q7, q8, 9 * S, 9 * S, 0.8 * S, C('#24160f'));
        q6.set(tip.x - el.x, tip.y - el.y, tip.z - el.z).normalize();
        q8.crossVectors(q6, q7).normalize();
        q10.set((el.x + tip.x) / 2, (el.y + tip.y) / 2, (el.z + tip.z) / 2).addScaledVector(q7, 6 * S);
        this.axes(this.sph, q10, q6, q7, q8, 9 * S, 8 * S, 0.8 * S, C('#24160f'));
        if (Math.random() < 0.4) this.ball(this.puff, this.at(q10, tip, up, -6 * S), 5 * S, C('#1c1210'));
      }
      if (Math.random() < 0.6) this.ball(this.gsph, this.at(q3, B[J.PELVIS], f, (Math.random() - 0.5) * 30 * S, r, (Math.random() - 0.5) * 30 * S, up, -20 * S + Math.random() * 10 * S), (2 + Math.random() * 2) * S, C(Math.random() < 0.5 ? '#ff7a1a' : '#ffc040'));
    }
    // A Morgul wound or poison: a sickly green glimmer.
    if (u.lrPoisonEnd > wtime() && Math.random() < 0.5) this.ball(this.gsph, this.at(q3, B[J.CHEST], f, (Math.random() - 0.5) * 12 * S, up, Math.random() * 10 * S, r, (Math.random() - 0.5) * 12 * S), 1 * S, C('#8adf6a'));
    // Under Saruman's spell: a pale wisp over the head.
    if (u.lrVoiced > wtime() && u.charm > 0) this.axes(this.gtorus, this.at(q3, B[J.HEAD], _Y, 20 * S), _X, _Y, _Z, 5 * S, 5 * S, 5 * S, C('#e8e4ff'));
    // Gandalf's ward on the bridge, and Tom's song.
    if (u.lrWard > 0 && u.lrWx != null) {
      // A ring of white motes where nothing may pass.
      const g = groundH(u.lrWx, u.lrWz), spin = wtime() * 0.8, fade = Math.min(1, u.lrWard);
      for (let i = 0; i < 28; i++) {
        const a = i / 28 * TAU + spin;
        this.ball(this.gsph, q3.set(u.lrWx + Math.cos(a) * 95, g + 4 + Math.sin(a * 3 + spin * 4) * 3, u.lrWz + Math.sin(a) * 95), 2.2 * fade, C('#e8f6ff'));
      }
    }
    void t;
  });
  const baseUnit = Painter.prototype.unit;
  Painter.prototype.unit = function (u) {
    // Wearing the Ring: only a shimmer, and the Ring itself, can be seen.
    if (u.alive && u.lrRing > 0 && !u.vanished) {
      const B = u.body.pts, S = u.S, c = B[J.CHEST];
      for (const j of [J.HEAD, J.CHEST, J.PELVIS, J.LHAND, J.RHAND, J.LFOOT, J.RFOOT]) if (Math.random() < 0.5) this.ball(this.ghostS, B[j], (2 + Math.random() * 2) * S, C('#c8d0e0'));
      this.ball(this.gsph, q1.set(c.x, c.y + 4 * S, c.z), 1.6 * S, C('#ffd860'));
      this.axes(this.gtorus, q1.set(c.x, c.y + 4 * S, c.z), _X, _Y, _Z, 2.4 * S, 2.4 * S, 2.4 * S, C(PAL.gold));
      return;
    }
    // The Dead of Dunharrow: pale green, see-through.
    if (u.key === 'lr_dead' && !u.vanished) { deadman(this, u); return; }
    if (u.key === 'lr_gandalf' && u.lrWhite) {
      const L = LOOK.lr_gandalf;
      LOOK.lr_gandalf = WHITE_LOOK;
      try { baseUnit.call(this, u); } finally { LOOK.lr_gandalf = L; }
      return;
    }
    baseUnit.call(this, u);
  };
  function deadman(P, u) {
    const B = u.body.pts, S = u.S, team = TEAM[u.home], g = C(u.alive ? '#a8f0c0' : '#6a9a7a'), pe = B[J.PELVIS], ch = B[J.CHEST], hd = B[J.HEAD];
    P.seg(P.ghostC, pe, ch, 6.6 * S, g);
    P.ball(P.ghostS, ch, 6.8 * S, g);
    P.ball(P.ghostS, hd, 7.6 * S, g);
    for (const sd of [-1, 1]) {
      const kn = B[sd < 0 ? J.LKNEE : J.RKNEE], ft = B[sd < 0 ? J.LFOOT : J.RFOOT], el = B[sd < 0 ? J.LELB : J.RELB], hn = B[sd < 0 ? J.LHAND : J.RHAND];
      P.seg(P.ghostC, pe, kn, 3 * S, g); P.seg(P.ghostC, kn, ft, 2.6 * S, g);
      P.seg(P.ghostC, ch, el, 2.6 * S, g); P.seg(P.ghostC, el, hn, 2.4 * S, g);
    }
    if (!u.alive) return;
    // A skull's hollow eyes, a broken crown-helm with a crest of his side, and the blade.
    P.f.set(u.fx, 0, u.fz); P.u.set(0, 1, 0); P.r.crossVectors(P.f, P.u);
    const f = P.f, up = P.u, r = P.r;
    for (const sd of [-1, 1]) P.ball(P.gsph, P.at(q1, hd, f, 7 * S, up, 0.6 * S, r, sd * 2.8 * S), 1.4 * S, C('#e8fff0'));
    P.axes(P.ghostS, P.at(q1, hd, up, 3 * S), r, up, f, 8.8 * S, 5 * S, 8.8 * S, C('#7ad8a0'));
    P.spike(P.at(q1, hd, up, 6 * S), up, 1.2 * S, 7 * S, C(team.main));
    P.weapon(u, 'r', hex => C(hex));
    if (Math.random() < 0.4) P.ball(P.puff, P.at(q1, pe, up, -10 * S, f, (Math.random() - 0.5) * 20 * S), 5 * S, C('#b8ffcc'));
  }

  // ---------- projectiles ----------
  PROJ_PAINT.lr_elfarrow = function (p, nx, ny, nz) {
    const t = q1.set(p.x - nx * 18, p.y - ny * 18, p.z - nz * 18);
    this.seg(this.cyl, t, p, 0.55, C('#d8c08a'));
    this.seg(this.cyl, t, q2.set(t.x + nx * 4, t.y + ny * 4, t.z + nz * 4), 1.4, C('#f4f4ec'));
    this.spike(q2.set(p.x - nx, p.y - ny, p.z - nz), q3.set(nx, ny, nz), 1, 3.4, C('#c8d8c8'));
  };
  PROJ_PAINT.lr_firework = function (p, nx, ny, nz) {
    this.seg(this.cyl, q1.set(p.x - nx * 9, p.y - ny * 9, p.z - nz * 9), p, 1.8, C('#d84a3a'));
    this.spike(p, q2.set(nx, ny, nz), 1.8, 4, C(GOLD));
    this.ball(this.gsph, q1.set(p.x - nx * 11, p.y - ny * 11, p.z - nz * 11), 2.4 + Math.random() * 1.6, C(Math.random() < 0.5 ? '#ffe45f' : '#ff5fd2'));
  };
  PROJ_PAINT.lr_orthanc = function (p) {
    this.ball(this.sph, p, 3.6, C('#5a1a10'));
    this.ball(this.gsph, p, 5.6 + Math.random() * 1.6, C(Math.random() < 0.5 ? '#ff6a2a' : '#ffa040'));
  };
  PROJ_PAINT.lr_axe = function (p) {
    const a = wtime() * 18, d = q1.set(Math.cos(a), Math.sin(a), 0).normalize(), Zv = q2.set(0, 0, 1), X = q3.crossVectors(d, Zv);
    this.seg(this.cyl, q4.set(p.x - d.x * 8, p.y - d.y * 8, p.z), q5.set(p.x + d.x * 8, p.y + d.y * 8, p.z), 1, C('#5a3a22'));
    this.axes(this.box, q4.set(p.x + d.x * 6 + X.x * 3, p.y + d.y * 6 + X.y * 3, p.z), X, d, Zv, 5, 6, 0.8, C(PAL.steel));
  };
  PROJ_PAINT.lr_web = function (p, nx, ny, nz) {
    this.ball(this.sph, p, 4.4, C('#f0eee8'));
    for (let k = 1; k <= 3; k++) this.seg(this.cyl, q1.set(p.x - nx * k * 8, p.y - ny * k * 8 + Math.sin(k) * 2, p.z - nz * k * 8), p, 0.3, C('#e8e6e0'));
  };
  PROJ_PAINT.lr_stone = function (p) { this.ball(this.sph, p, 2.6, C('#9a9088')); };

  // ---------- ability effects ----------
  FX_PAINT.lr_burst = function (fx) {
    const k = 1 - fx.life / fx.max, R0 = 20 + k * 60, cols = ['#ff5fd2', '#5fe3ff', '#ffe45f', '#8cff6b', '#ffffff'];
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * TAU, b = (i % 3 - 1) * 0.5;
      this.ball(this.gsph, q1.set(fx.x + Math.cos(a) * Math.cos(b) * R0, fx.y + Math.sin(b) * R0 - k * 20, fx.z + Math.sin(a) * Math.cos(b) * R0), 2.6 * (1 - k * 0.6), C(cols[i % 5]));
    }
  };
  FX_PAINT.lr_bridge = function (fx) {
    // The bridge cracks in front of Gandalf: a glowing white line across his path.
    const k = Math.min(1, fx.life / 0.6), side = q2.set(-fx.fz, 0, fx.fx);
    this.seg(this.gcyl, q1.set(fx.x + side.x * 90, fx.y + 2, fx.z + side.z * 90), q3.set(fx.x - side.x * 90, fx.y + 2, fx.z - side.z * 90), 2.2 * k, C('#ffffff'));
    for (let i = -3; i <= 3; i++) this.seg(this.gcyl, q1.set(fx.x + side.x * i * 24, fx.y + 2, fx.z + side.z * i * 24), q3.set(fx.x + side.x * (i * 24 + 8) + fx.fx * 14, fx.y + 2, fx.z + side.z * (i * 24 + 8) + fx.fz * 14), 1 * k, C('#cfe6ff'));
  };
  FX_PAINT.lr_light = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    const h = u.body.pts[J.HEAD], k = 1 - fx.life / fx.max, R0 = fx.r * (0.3 + k * 0.7);
    this.ball(this.gsph, q1.set(h.x, h.y + 10, h.z), 10 * (1 - k) + 4, C('#ffffff'));
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU + k * 0.8;
      this.seg(this.gcyl, q1.set(h.x, h.y + 10, h.z), q2.set(h.x + Math.cos(a) * R0, h.y + 10 - k * 20, h.z + Math.sin(a) * R0), 1.4 * (1 - k), C(fx.color || '#ffffff'));
    }
  };
  FX_PAINT.lr_whip = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    const a = u.body.pts[J.LHAND], k = fx.life / fx.max;
    let p = q1.copy(a);
    for (let i = 1; i <= 10; i++) {
      const s = i / 10, sag = Math.sin(s * PI) * 30 * k;
      q2.set(a.x + (fx.x - a.x) * s, a.y + (fx.y - a.y) * s + sag, a.z + (fx.z - a.z) * s);
      this.seg(this.gcyl, p, q2, 1.4, C(i % 2 ? '#ff7a1a' : '#ffc040'));
      p = q1.copy(q2);
    }
  };
  // The Eye: when the Ring goes on, a flaming Eye opens in the sky above.
  FX_PAINT.lr_eye = function (fx) {
    const k = fx.life / fx.max, o = Math.min(1, (1 - k) * 4) * Math.min(1, k * 3), y = 170;
    if (o <= 0.05) return;
    this.axes(this.gtorus, q1.set(fx.x, y, fx.z), _X, _Z, _Y, 26 * o, 26 * o, 14 * o, C('#ff7a1a'));
    this.axes(this.gsph, q1.set(fx.x, y, fx.z + 1), _X, _Y, _Z, 22 * o, 11 * o, 2, C('#ffb030'));
    this.axes(this.sph, q1.set(fx.x, y, fx.z + 3), _X, _Y, _Z, 2.2 * o, 10 * o, 2, C('#100806'));
  };
  FX_PAINT.lr_choke = function (fx) {
    const T = fx.T, u = fx.u;
    if (!T || !T.alive || !u || !u.alive) return;
    const h = T.body.pts[J.HEAD];
    for (const sd of [-1, 1]) this.ball(this.sph, q1.set(h.x + sd * 4 * T.S * u.fz, h.y - 6 * T.S, h.z - sd * 4 * T.S * u.fx), 2.4 * u.S, C('#cfc7a8'));
  };
  FX_PAINT.lr_notes = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    const h = u.body.pts[J.HEAD], k = 1 - fx.life / fx.max;
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU + k * 3, R0 = 16 + k * 30, y = h.y + 6 + k * 30 + (i % 2) * 8;
      const p = q1.set(h.x + Math.cos(a) * R0, y, h.z + Math.sin(a) * R0);
      this.ball(this.sph, p, 2, C('#2a2433'));
      this.seg(this.cyl, p, q2.set(p.x + 1.6, p.y + 8, p.z), 0.4, C('#2a2433'));
      if (i % 2) this.seg(this.cyl, q2, q3.set(p.x + 4, p.y + 6, p.z), 0.4, C('#2a2433'));
    }
  };
  FX_PAINT.lr_flood = function (fx) {
    // A wall of white water riding along the line, with horses' heads in the foam.
    const k = 1 - fx.life / fx.max, front = Math.min(1, k * 1.3) * fx.len, side = q2.set(-fx.dz, 0, fx.dx), fade = Math.min(1, fx.life / 0.4);
    for (let i = -4; i <= 4; i++) {
      const along = front - Math.abs(i) * 6, x = fx.x + fx.dx * along + side.x * i * 14, z = fx.z + fx.dz * along + side.z * i * 14, g = groundH(x, z);
      this.ball(this.puff, q1.set(x, g + 10, z), (16 + Math.random() * 6) * fade, C('#f4fbff'));
      this.ball(this.puff, q1.set(x - fx.dx * 20, g + 6, z - fx.dz * 20), 12 * fade, C('#a8d8f0'));
      if (i % 2 === 0) {
        const hd = q3.set(x + fx.dx * 8, g + 24 + Math.sin(k * 20 + i) * 4, z + fx.dz * 8);
        this.axes(this.box, hd, side, _Y, q4.set(fx.dx, 0.4, fx.dz).normalize(), 6 * fade, 7 * fade, 14 * fade, C('#ffffff'));
        this.seg(this.cyl, q1.set(x, g + 12, z), hd, 4 * fade, C('#f4fbff'));
      }
    }
  };
  FX_PAINT.lr_birds = function (fx) {
    const k = 1 - fx.life / fx.max, t = wtime();
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU + t * 3, R0 = fx.r * (0.5 + (i % 3) * 0.2), y = groundH(fx.x, fx.z) + 40 + (i % 4) * 8 - k * 10;
      const p = q1.set(fx.x + Math.cos(a) * R0, y, fx.z + Math.sin(a) * R0), dir = q2.set(-Math.sin(a), 0, Math.cos(a)), side = q3.set(Math.cos(a), 0, Math.sin(a));
      this.axes(this.box, p, side, _Y, dir, 2, 1.6, 4, C(i % 3 ? '#4a3a2a' : '#5a8ad8'));
      const fl = Math.sin(t * 24 + i) * 0.8;
      for (const sd of [-1, 1]) this.axes(this.box, q4.set(p.x + side.x * sd * 3, p.y + fl * sd * 0 + Math.abs(fl) * 2, p.z + side.z * sd * 3), side, _Y, dir, 4, 0.4, 2.4, C('#3a2a1e'));
    }
  };
  FX_PAINT.lr_force = function (fx) {
    const k = fx.life / fx.max;
    this.seg(this.gcyl, q1.set(fx.x0, fx.y0, fx.z0), q2.set(fx.x, fx.y, fx.z), 1.2 * k, C('#e8e4ff'));
    for (let i = 1; i <= 3; i++) this.ball(this.puff, q1.set(fx.x0 + (fx.x - fx.x0) * i / 4, fx.y0 + (fx.y - fx.y0) * i / 4, fx.z0 + (fx.z - fx.z0) * i / 4), 6 * k, C('#e8e4ff'));
  };
  FX_PAINT.lr_shriek = function (fx) {
    const u = fx.u;
    if (!u) return;
    const h = u.body.pts[J.HEAD], k = 1 - fx.life / fx.max;
    for (let i = 0; i < 3; i++) {
      const s = Math.max(0, k - i * 0.15) * fx.r;
      if (s > 2) this.axes(this.gtorus, q1.set(h.x, h.y - i * 6, h.z), _X, _Y, _Z, s, s * 0.3, s, C('#9a9aaa'));
    }
  };
  FX_PAINT.lr_firering = function (fx) {
    const k = 1 - fx.life / fx.max, R0 = fx.r * (0.3 + k * 0.7);
    this.axes(this.gtorus, q1.set(fx.x, fx.y + 6, fx.z), _X, _Y, _Z, R0, 6 + (1 - k) * 10, R0, C('#ff8a2a'));
    this.axes(this.gtorus, q1.set(fx.x, fx.y + 10, fx.z), _X, _Y, _Z, R0 * 0.9, 4, R0 * 0.9, C('#ffd040'));
  };
  FX_PAINT.lr_coat = function (fx) {
    const u = fx.u;
    if (!u || !u.alive) return;
    const a = u.body.pts[J.LHAND], b = u.body.pts[J.RHAND], c = q1.set((a.x + b.x) / 2, (a.y + b.y) / 2 + 2, (a.z + b.z) / 2), side = q2.set(-u.fz, 0, u.fx), fw = q3.set(u.fx, 0, u.fz);
    this.axes(this.box, c, side, _Y, fw, 12, 10, 1, C('#dfe6ee'));
    for (const sd of [-1, 1]) this.axes(this.box, q4.set(c.x + side.x * sd * 8, c.y + 2, c.z + side.z * sd * 8), side, _Y, fw, 5, 4, 1, C('#dfe6ee'));
    if (Math.random() < 0.5) this.ball(this.gsph, q4.set(c.x + (Math.random() - 0.5) * 14, c.y + (Math.random() - 0.5) * 10, c.z), 1, C('#ffffff'));
  };
  FX_PAINT.lr_mist = function (fx) {
    const k = 1 - fx.life / fx.max, fade = Math.min(1, fx.life / 0.5);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * TAU + k, R0 = fx.r * (0.4 + k * 0.6), x = fx.x + Math.cos(a) * R0, z = fx.z + Math.sin(a) * R0;
      this.ball(this.puff, q1.set(x, groundH(x, z) + 8, z), 16 * fade, C('#dbe8f4'));
    }
  };
  FX_PAINT.lr_roots = function (fx) {
    const u = fx.u, T = fx.T;
    if (!u || !u.alive || !T || !T.alive || T.lrTrappedBy !== u) return;
    const c = T.body.pts[J.CHEST], pe = T.body.pts[J.PELVIS], g = groundH(pe.x, pe.z), S = T.S;
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * TAU + u.id, rx = Math.cos(a) * 9 * S, rz = Math.sin(a) * 9 * S;
      const root = q1.set(pe.x + rx * 1.6, g, pe.z + rz * 1.6), mid = q2.set(pe.x + rx, pe.y, pe.z + rz), top = q3.set(c.x - rz * 0.6, c.y + 4 * S, c.z + rx * 0.6);
      this.seg(this.cyl, root, mid, 1.6 * S, C('#4a3a2a')); this.seg(this.cyl, mid, top, 1.1 * S, C('#4a3a2a'));
    }
  };
  FX_PAINT.lr_rootburst = function (fx) {
    const k = 1 - fx.life / fx.max, g = groundH(fx.x, fx.z);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; this.spike(q1.set(fx.x + Math.cos(a) * 14, g - 2, fx.z + Math.sin(a) * 14), q2.set(-Math.cos(a) * 0.5, 1, -Math.sin(a) * 0.5), 2.4, 30 * Math.sin(k * PI), C('#4a3a2a')); }
  };
  FX_PAINT.lr_zzz = function (fx) {
    const T = fx.T;
    if (!T || !T.alive) return;
    const h = T.body.pts[J.HEAD], k = 1 - fx.life / fx.max;
    for (let i = 0; i < 3; i++) {
      const s = (2 + i) * T.S, y = h.y + (12 + i * 7 + ((k * 3 + i * 0.3) % 1) * 6) * T.S, x = h.x + i * 4 * T.S;
      this.axes(this.box, q1.set(x, y + s, h.z), _X, _Y, _Z, s * 2, 0.5 * T.S, 0.5 * T.S, C('#cfe0ff'));
      this.axes(this.box, q1.set(x, y - s, h.z), _X, _Y, _Z, s * 2, 0.5 * T.S, 0.5 * T.S, C('#cfe0ff'));
      this.seg(this.cyl, q1.set(x + s, y + s, h.z), q2.set(x - s, y - s, h.z), 0.3 * T.S, C('#cfe0ff'));
    }
  };
  FX_PAINT.lr_cocoon = function (fx) {
    const T = fx.T;
    if (!T || !T.alive) return;
    const B = T.body.pts, a = B[J.HEAD], b = B[J.PELVIS], S = T.S;
    q1.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    q2.set(a.x - b.x, a.y - b.y, a.z - b.z);
    const L = q2.length() || 1;
    this.seg(this.cyl, q3.copy(q1).addScaledVector(q2, -0.75), q4.copy(q1).addScaledVector(q2, 0.62), 9 * S, C('#ecebe4'));
    for (let i = 0; i < 5; i++) this.axes(this.gtorus, q3.copy(q1).addScaledVector(q2, (i - 2) * 0.3), _X, q5.copy(q2).divideScalar(L), _Z, 9.6 * S, 9.6 * S, 9.6 * S, C('#ffffff'));
  };
  FX_PAINT.lr_webpatch = function (fx) {
    const k = Math.min(1, fx.life / 0.6);
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI; this.seg(this.cyl, q1.set(fx.x + Math.cos(a) * 18, fx.y + 0.5, fx.z + Math.sin(a) * 18), q2.set(fx.x - Math.cos(a) * 18, fx.y + 0.5, fx.z - Math.sin(a) * 18), 0.4 * k, C('#f0eee8')); }
    this.axes(this.torus, q1.set(fx.x, fx.y + 0.5, fx.z), _X, _Y, _Z, 10 * k, 1, 10 * k, C('#f0eee8'));
  };
})();
