'use strict';
// How Minecraft looks: everyone is made of boxes. Rigid box legs and arms swinging from hips and shoulders, cube
// heads with pixel faces, and a team-coloured detail on every mob (Steve's and Alex's capes, leather caps on the
// undead, the creeper's collar, the golem's flower, the slime's core, the Warden's soul...). Dead mobs go red,
// topple and vanish in a puff of smoke. Visual only (Math.random is fine here).

(() => {
  const V = () => new THREE.Vector3();
  const q1 = V(), q2 = V(), q3 = V(), q4 = V(), q5 = V(), q6 = V(), q7 = V(), q8 = V(), q9 = V();
  const LX = V(), LY = V(), LZ = V();          // a limb's frame
  const HC = V(), HX = V(), HY = V(), HZ = V(); // the head: centre and frame
  const SH = [V(), V()], AD = [V(), V()], HAND = [V(), V()];   // shoulders, arm directions, hands (left, right)
  const FX = V(), FY = V(), FZ = V();           // a free frame
  const wtime = () => (typeof W !== 'undefined' && W ? W.time : performance.now() / 1000);

  // ---------- batches of our own (a box-made army needs a lot of boxes) ----------
  let glassMat = null;
  const mk = (P, mat, max, shadow) => { const b = new Batch(P.scene, P.box.mesh.geometry, mat, max, shadow); P.all.push(b); return b; };
  const large = P => P.box.max >= 200;
  const BOX = P => P.mcBox || (P.mcBox = mk(P, P.box.mesh.material, large(P) ? 30000 : 1200, true));
  const GLOW = P => P.mcGlow || (P.mcGlow = mk(P, P.gsph.mesh.material, large(P) ? 6000 : 300, false));
  const GLASS = P => P.mcGlass || (P.mcGlass = mk(P, glassMat || (glassMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false })), large(P) ? 4000 : 200, false));

  // A box centred at c with axes X (depth), Y (height), Z (width); X x Y = Z keeps it right-handed.
  const box = (P, b, c, X, Y, Z, sx, sy, sz, col) => P.axes(b, c, X, Y, Z, sx, sy, sz, col);
  // A limb: a box from pivot a along unit dir for len (`back` of it above the pivot), w across `side`, d deep.
  function limbFrame(dir, side) {
    LY.copy(dir);
    LZ.copy(side).addScaledVector(LY, -side.dot(LY));
    if (LZ.lengthSq() < 1e-6) LZ.set(-LY.z, 0, LY.x);
    if (LZ.lengthSq() < 1e-6) LZ.set(1, 0, 0);
    LZ.normalize();
    LX.crossVectors(LY, LZ);
  }
  function limb(P, b, a, dir, side, len, w, d, back, col) {
    limbFrame(dir, side);
    q9.copy(a).addScaledVector(dir, len / 2 - back);
    P.axes(b, q9, LX, LY, LZ, d, len, w, col);
  }
  // A thin box from point a to point c.
  function bar(P, b, a, c, side, w, d, col) {
    q8.set(c.x - a.x, c.y - a.y, c.z - a.z);
    const L = q8.length();
    if (L < 1e-4) return;
    q8.multiplyScalar(1 / L);
    limb(P, b, a, q8, side, L, w, d, 0, col);
  }
  // A patch on the front of the head: centre (x, y) in face pixels (8 across), w x h pixels, sticking out `out`.
  function face(P, b, s, x, y, w, h, col, out) {
    const p = s / 8;
    q8.copy(HC).addScaledVector(HX, s / 2 + p * (out != null ? out : 0.12)).addScaledVector(HZ, x * p).addScaledVector(HY, y * p);
    P.axes(b, q8, HX, HY, HZ, p * 0.3 + Math.max(0, out || 0) * p * 0.5, h * p, w * p, col);
  }
  const headFrame = (f, up, r) => { HX.copy(f); HY.copy(up); HZ.copy(r); };

  // ---------- dying: red, toppled, then a puff of smoke ----------
  const RED = new THREE.Color('#ff2a1a'), tinted = new Map();
  const tint = hex => { let c = tinted.get(hex); if (!c) { c = new THREE.Color(hex).lerp(RED, 0.55); tinted.set(hex, c); } return c; };
  function deathCol(P, u, col) {
    if (u.alive) { u.mcDeadAt = null; return col; }
    const now = wtime();
    if (u.mcDeadAt == null || u.mcDeadAt > now) u.mcDeadAt = now;
    const k = (now - u.mcDeadAt) / 0.9;
    if (k > 1) {
      if (k < 1.7) {
        const pe = u.body.pts[J.PELVIS], s = (1 - (k - 1) / 0.7) * 6 * u.S + 2;
        for (let i = 0; i < 7; i++) {
          const a = i * 0.9 + u.id;
          P.ball(P.puff, q7.set(pe.x + Math.cos(a) * 8 * u.S, pe.y + (i - 2) * 3 * u.S + (k - 1) * 14 * u.S, pe.z + Math.sin(a) * 8 * u.S), s, C('#e8e8e8'));
        }
      }
      return null;
    }
    return tint;
  }
  // The usual markers over a unit's head (charmed, calmed, warded, dazed, inspired), which BODIES must draw themselves.
  function marks(P, u, top, S) {
    if (!u.alive) return;
    if (u.charm > 0) P.billboard(P.hearts, q7.copy(top).addScaledVector(_Y, 8 * S), 12 * S, C('#ffffff'));
    if (u.peace > 0) P.ball(P.gsph, q7.copy(top).addScaledVector(_Y, 6 * S), 2 * S, C('#ffffff'));
    if (u.ward > 0) P.ball(P.gsph, q7.copy(top).addScaledVector(_Y, 4 * S).addScaledVector(P.r, 3.5 * S), 1.8 * S, C('#9fd8ff'));
    if (u.daze > 0) P.ball(P.gsph, q7.copy(top).addScaledVector(_Y, 4 * S).addScaledVector(P.r, -3.5 * S), 1.8 * S, C('#5fbf5a'));
    if (u.inspired > 0) P.ball(P.gsph, q7.copy(top).addScaledVector(_Y, (4 + Math.sin(u.phase * 2)) * S), 2 * S, C('#ffd166'));
  }
  const speedOf = u => { const p = u.P; return Math.sqrt((p.x - p.px) ** 2 + (p.z - p.pz) ** 2) * 60; };
  // The point on the ground under a standing unit, along its body.
  const groundUnder = (u, up, S, out) => out.copy(u.P).addScaledVector(up, -25.4 * S);

  // ---------- held things ----------
  // Blade direction for an item in a hand: forward of the arm, tipped along it a little.
  function itemDir(out, dir, r) { out.crossVectors(r, dir).multiplyScalar(0.85).addScaledVector(dir, 0.45).normalize(); return out; }
  function sword(P, b, hand, dir, r, p, blade, col) {
    const d = itemDir(q5, dir, r);
    limb(P, b, q6.copy(hand).addScaledVector(d, -2 * p), d, r, 3.5 * p, 0.9 * p, 0.9 * p, 0, col('#5a3d22'));
    limb(P, b, q6.copy(hand).addScaledVector(d, 1.2 * p), d, r, 1 * p, 0.9 * p, 4.4 * p, 0, col('#3a2a1a'));
    limb(P, b, q6.copy(hand).addScaledVector(d, 2 * p), d, r, 10 * p, 0.6 * p, 1.8 * p, 0, col(blade));
  }
  function axe(P, b, hand, dir, r, p, head, col) {
    const d = itemDir(q5, dir, r);
    limb(P, b, q6.copy(hand).addScaledVector(d, -2 * p), d, r, 12 * p, 0.9 * p, 0.9 * p, 0, col('#6b4a2a'));
    limbFrame(d, r);
    q6.copy(hand).addScaledVector(d, 8 * p).addScaledVector(LX, 1.8 * p);
    P.axes(b, q6, LX, LY, LZ, 3.6 * p, 4.4 * p, 0.8 * p, col(head));
  }
  function bow(P, b, hand, dir, up, r, p, pull, col) {
    // The bow stands across the arm: grip in the hand, limbs curving back, string to the drawing hand.
    const U = q5.copy(up).addScaledVector(dir, -up.dot(dir)).normalize();
    const wood = col('#7a5a32');
    for (const s of [-1, 1]) {
      const m = q6.copy(hand).addScaledVector(U, s * 5 * p).addScaledVector(dir, -0.6 * p);
      const tip = q7.copy(hand).addScaledVector(U, s * 9 * p).addScaledVector(dir, -2.6 * p);
      bar(P, b, hand, m, r, 1 * p, 1 * p, wood);
      bar(P, b, m, tip, r, 0.9 * p, 0.9 * p, wood);
      const nock = pull ? q4.copy(pull) : q4.copy(hand).addScaledVector(dir, -3.2 * p);
      P.seg(P.cyl, tip, nock, 0.18 * p, C('#e8e8e8'));
    }
  }
  function crossbow(P, b, hand, dir, r, p, col) {
    limb(P, b, q6.copy(hand).addScaledVector(dir, -3 * p), dir, r, 9 * p, 1.4 * p, 1.6 * p, 0, col('#5a3d22'));
    limbFrame(dir, r);
    q6.copy(hand).addScaledVector(dir, 4.5 * p);
    P.axes(b, q6, LX, LY, LZ, 1 * p, 1 * p, 11 * p, col('#4a4a4a'));
  }
  function bottle(P, hand, p, hex) {
    P.ball(P.sph, q6.copy(hand).addScaledVector(_Y, 1.5 * p), 1.8 * p, C(hex));
    P.seg(P.cyl, q6, q7.copy(q6).addScaledVector(_Y, 2.6 * p), 0.6 * p, C('#d8e8f0'));
  }

  // ---------- people ----------
  // A Minecraft-style person: 4-pixel legs and arms on an 8x12x4 body with an 8-pixel head; one pixel is o.p * S.
  // Fills HC/HX/HY/HZ (the head), SH/AD/HAND (shoulders, arm directions, hands) for the details drawn on top.
  function person(P, u, f, up, r, S, col, o) {
    const B = u.body.pts, pe = o.at || B[J.PELVIS], p = (o.p || 2.1) * S, b = BOX(P);
    const legLen = 12 * p, th = 12 * p, tw = (o.tw || 8) * p, td = (o.td || 4) * p, lw = (o.legW || 4) * p, aw = (o.armW || 4) * p;
    // Legs.
    for (const side of [-1, 1]) {
      const foot = B[side < 0 ? J.LFOOT : J.RFOOT];
      const hip = q1.copy(pe).addScaledVector(r, side * (o.legX || 2) * p);
      const dir = q2.set(foot.x - hip.x, foot.y - hip.y, foot.z - hip.z);
      if (o.legsStill) dir.copy(up).negate().addScaledVector(f, side * 0.05);
      if (o.at) dir.copy(up).multiplyScalar(-0.7).addScaledVector(r, side * 0.55).addScaledVector(f, 0.35);
      if (dir.lengthSq() < 1e-6) dir.copy(up).negate();
      dir.normalize();
      if (!o.robeLong) {
        limb(P, b, hip, dir, r, legLen, lw, lw, 0, col(o.pants));
        limb(P, b, q3.copy(hip).addScaledVector(dir, legLen - 2.5 * p), dir, r, 2.6 * p, lw + 0.25 * p, lw + 0.25 * p, 0, col(o.shoe || o.pants));
      } else limb(P, b, q3.copy(hip).addScaledVector(dir, legLen - 3 * p), dir, r, 3 * p, lw, lw, 0, col(o.shoe || o.pants));
    }
    // Body (and the long coat of a villager or a witch).
    const tc = q1.copy(pe).addScaledVector(up, th / 2);
    box(P, b, tc, f, up, r, td, th, tw, col(o.shirt));
    if (o.robe) {
      const rl = o.robeLong ? 18 * p : 15 * p;
      box(P, b, q2.copy(pe).addScaledVector(up, th - rl / 2 - 0.2 * p), f, up, r, td + 0.8 * p, rl, tw + 0.8 * p, col(o.robe));
    }
    // Arms: from the shoulders towards the hands (with the sideways part mostly taken out), or held out (zombies).
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1, sh = SH[i].copy(pe).addScaledVector(up, th - 2 * p).addScaledVector(r, side * (tw / 2 + aw / 2));
      const hn = B[i ? J.RHAND : J.LHAND], dir = AD[i];
      if (o.armsOut && u.alive && !(u.casting > 0)) {
        const att = u.act === 'attack' ? Math.sin(Math.min(1, u.actT) * PI) : 0;
        dir.copy(f).addScaledVector(up, -0.08 + 0.12 * Math.sin(wtime() * 3 + u.phase + i) - att * (i ? 0.7 : 0.4)).normalize();
      } else {
        dir.set(hn.x - sh.x, hn.y - sh.y, hn.z - sh.z);
        dir.addScaledVector(r, -dir.dot(r) * 0.75);
        if (dir.lengthSq() < 1e-6) dir.copy(up).negate();
        dir.normalize();
      }
      HAND[i].copy(sh).addScaledVector(dir, 9 * p);
      if (o.crossed && !(u.act === 'attack') && !(u.casting > 0 && u.castPose !== 'mc_panic')) continue;
      const armCol = col(o.arm || o.skin);
      limb(P, b, sh, dir, r, 12 * p, aw, aw, 2 * p, armCol);
      if (o.sleeve) limb(P, b, sh, dir, r, (o.sleeve + 2) * p, aw + 0.3 * p, aw + 0.3 * p, 2.15 * p, col(o.sleeveCol || o.shirt));
    }
    if (o.crossed && !(u.act === 'attack') && !(u.casting > 0 && u.castPose !== 'mc_panic')) {
      // Arms folded across the chest, hands tucked in the sleeves.
      const c = q2.copy(pe).addScaledVector(up, th - 5.5 * p).addScaledVector(f, td / 2 + 2 * p);
      box(P, b, c, f, up, r, 4 * p, 4 * p, tw, col(o.robe || o.shirt));
      box(P, b, q3.copy(c).addScaledVector(f, 0.3 * p), f, up, r, 3.6 * p, 3.4 * p, tw - 4 * p, col(o.skin));
      for (const s of [-1, 1]) {
        const a = q3.copy(pe).addScaledVector(up, th - 2 * p).addScaledVector(r, s * (tw / 2 + aw / 2 - 0.5 * p));
        bar(P, b, a, q4.copy(c).addScaledVector(r, s * (tw / 2 - 0.5 * p)), up, aw, aw, col(o.robe || o.shirt));
      }
    }
    // Head.
    const hs = (o.head || 8) * p, hh = (o.headH || o.head || 8) * p;
    headFrame(f, up, r);
    HC.copy(pe).addScaledVector(up, th + hh / 2);
    box(P, b, HC, HX, HY, HZ, hs, hh, (o.headW || o.head || 8) * p, col(o.skin));
    return p;
  }

  // Hair, a leather cap, eyes: the bits of a face.
  function hairCap(P, b, p, hs, rows, back, col, hex) {
    box(P, b, q1.copy(HC).addScaledVector(HY, hs / 2 - rows * p / 2 + 0.15 * p), HX, HY, HZ, hs + 0.35 * p, rows * p + 0.3 * p, hs + 0.35 * p, col(hex));
    if (back) box(P, b, q1.copy(HC).addScaledVector(HX, -hs / 2 + 0.6 * p).addScaledVector(HY, hs / 2 - back * p / 2), HX, HY, HZ, 1.5 * p, back * p, hs + 0.4 * p, col(hex));
  }
  function leatherCap(P, b, p, hs, team, col) {
    box(P, b, q1.copy(HC).addScaledVector(HY, hs / 2 - 1.2 * p), HX, HY, HZ, hs + 1 * p, 3 * p, hs + 1 * p, col(team.main));
    box(P, b, q1.copy(HC).addScaledVector(HY, hs / 2 + 0.5 * p), HX, HY, HZ, hs + 0.4 * p, 1 * p, hs + 0.4 * p, col(team.dark));
  }
  function eyes(P, b, hs, y, white, iris, col, gap) {
    const g = gap || 2;
    for (const s of [-1, 1]) {
      if (white) face(P, b, hs, s * (g + 0.5), y, 1, 1, col(white));
      face(P, b, hs, s * (g - 0.5), y, 1, 1, col(iris));
    }
  }
  function villagerNose(P, b, p, hs, hex, col, wart) {
    box(P, b, q1.copy(HC).addScaledVector(HX, hs / 2 + 1 * p).addScaledVector(HY, -1.6 * p), HX, HY, HZ, 2 * p, 4 * p, 2 * p, col(hex));
    if (wart) box(P, b, q1.copy(HC).addScaledVector(HX, hs / 2 + 2.1 * p).addScaledVector(HY, -2.4 * p).addScaledVector(HZ, 0.6 * p), HX, HY, HZ, 0.6 * p, 0.8 * p, 0.8 * p, col('#6aa84f'));
  }
  // A cape hanging from the shoulders, swinging back as the wearer runs.
  function cape(P, b, u, f, up, r, p, team, col) {
    const pe = u.P, sp = Math.min(1, speedOf(u) / 70);
    const top = q1.copy(pe).addScaledVector(up, 12 * p).addScaledVector(f, -2.6 * p);
    const dir = q2.copy(up).negate().addScaledVector(f, -(0.12 + 0.55 * sp + 0.06 * Math.sin(wtime() * 5 + u.id))).normalize();
    limb(P, b, top, dir, r, 16 * p, 10 * p, 0.8 * p, 0, col(team.main));
    limb(P, b, q3.copy(top).addScaledVector(dir, 14.5 * p).addScaledVector(f, -0.1 * p), dir, r, 1.5 * p, 10.2 * p, 0.9 * p, 0, col(team.dark));
  }

  const HUMANS = {
    mc_steve: { skin: '#b98a63', shirt: '#25a5a5', sleeve: 4, pants: '#3a3d9e', shoe: '#5a5a5a' },
    mc_alex: { skin: '#f1c597', shirt: '#6db24a', sleeve: 4, pants: '#6b4a2f', shoe: '#3d2b1f', armW: 3 },
    mc_zombie: { skin: '#5d8c41', shirt: '#25a5a5', sleeve: 4, pants: '#3a3d9e', shoe: '#3a3d9e', armsOut: true },
    mc_babyzombie: { skin: '#5d8c41', shirt: '#25a5a5', sleeve: 4, pants: '#3a3d9e', shoe: '#3a3d9e', armsOut: true, head: 9.5 },
    mc_zombievillager: { skin: '#5d8c41', shirt: '#6b4a2f', robe: '#6b4a2f', pants: '#4a3420', shoe: '#2f2418', armsOut: true, head: 8, headH: 10 },
    mc_skeleton: { skin: '#cfcfcf', shirt: '#bdbdbd', pants: '#c4c4c4', shoe: '#b0b0b0', legW: 2, armW: 2, tw: 7, td: 2.6, rib: '#7d7d7d' },
    mc_witherskel: { skin: '#2c2c2c', shirt: '#262626', pants: '#2a2a2a', shoe: '#202020', legW: 2, armW: 2, tw: 7, td: 2.6, rib: '#111111' },
    mc_villager: { skin: '#b98a72', shirt: '#7a5233', robe: '#7a5233', robeLong: true, pants: '#4a3420', shoe: '#3a2a1a', crossed: true, headH: 10 },
    mc_witch: { skin: '#b98a72', shirt: '#4f2d63', robe: '#4f2d63', robeLong: true, pants: '#2f1f3a', shoe: '#2a1a2a', headH: 10 },
    mc_pillager: { skin: '#8f9696', shirt: '#4a3d3a', pants: '#3d3d40', shoe: '#2a2624', headH: 10, jacket: '#2f2826' },
    mc_vindicator: { skin: '#8f9696', shirt: '#2f3540', pants: '#25272c', shoe: '#1d1d20', headH: 10, crossed: true, jacket: '#1d2026' },
    mc_evoker: { skin: '#8f9696', shirt: '#202024', robe: '#202024', robeLong: true, pants: '#202024', shoe: '#151515', headH: 10, crossed: true },
    mc_brute: { skin: '#e7a38c', shirt: '#2a2a2a', pants: '#262626', shoe: '#1a1a1a', head: 8, headW: 10 },
    mc_zpiglin: { skin: '#e3a08a', shirt: '#6b4a3a', pants: '#5a4030', shoe: '#3a2a20', head: 8, headW: 10, rot: '#7aa25a' },
    mc_vex: { skin: '#8fa3b8', shirt: '#7c90a6', pants: '#7c90a6', shoe: '#6c7f94', legsStill: true },
  };

  // Each person's face, hat, tools and team detail.
  const DRESS = {
    mc_steve(P, u, f, up, r, S, p, team, col) {
      const b = BOX(P), hs = 8 * p;
      hairCap(P, b, p, hs, 2, 4, col, '#3b2a1a');
      eyes(P, b, hs, -0.5, '#ffffff', '#4a5fc1', col);
      face(P, b, hs, 0, -1.5, 2, 1, col('#8a5a3a'));
      face(P, b, hs, 0, -2.6, 4, 1, col('#6b4a2f'));
      cape(P, b, u, f, up, r, p, team, col);
      const bowNow = u.casting > 0 && u.castPose === 'mc_bow', eat = u.casting > 0 && u.castPose === 'mc_eat';
      if (bowNow) bow(P, b, HAND[0], AD[0], up, r, p, HAND[1], col);
      else if (u.alive) {
        // The shield on the left arm, face forward.
        const c = q1.copy(HAND[0]).addScaledVector(f, 2 * p);
        box(P, b, c, f, up, r, 1 * p, 11 * p, 8 * p, col('#9a7a4a'));
        box(P, b, q2.copy(c).addScaledVector(f, 0.6 * p), f, up, r, 0.4 * p, 2.5 * p, 2.5 * p, col('#a8a8a8'));
      }
      if (eat) box(P, b, q1.copy(HAND[1]).addScaledVector(f, 1 * p), f, up, r, 3 * p, 2 * p, 4 * p, col('#9a5a3a'));
      else if (!bowNow) sword(P, b, HAND[1], AD[1], r, p, '#5fe8dc', col);
    },
    mc_alex(P, u, f, up, r, S, p, team, col) {
      const b = BOX(P), hs = 8 * p;
      hairCap(P, b, p, hs, 2, 7, col, '#e2792b');
      face(P, b, hs, 2.5, 2.2, 3, 1.4, col('#e2792b'));
      eyes(P, b, hs, -0.5, '#ffffff', '#3aa040', col);
      face(P, b, hs, 0, -2.4, 2, 1, col('#c97a5a'));
      cape(P, b, u, f, up, r, p, team, col);
      const eat = u.casting > 0 && u.castPose === 'mc_eat', slash = u.casting > 0 && u.castPose === 'chop';
      if (eat) box(P, b, q1.copy(HAND[1]).addScaledVector(f, 1 * p), f, up, r, 3 * p, 3 * p, 3 * p, col('#f4d03f'));
      else if (slash) sword(P, b, HAND[1], AD[1], r, p, '#d8d8d8', col);
      if (!slash) bow(P, b, HAND[0], AD[0], up, r, p, u.act === 'attack' ? HAND[1] : null, col);
    },
    mc_zombie(P, u, f, up, r, S, p, team, col) {
      const b = BOX(P), hs = (u.key === 'mc_babyzombie' ? 9.5 : 8) * p;
      leatherCap(P, b, p, hs, team, col);
      for (const s of [-1, 1]) face(P, b, hs, s * 1.5, -0.5, 2, 1, col('#1a2a14'));
      face(P, b, hs, 0, -2.5, 3, 1, col('#2f4a22'));
    },
    mc_zombievillager(P, u, f, up, r, S, p, team, col) {
      const b = BOX(P), hs = 8 * p;
      leatherCap(P, b, p, hs, team, col);
      HC.addScaledVector(HY, -1 * p);
      eyes(P, b, hs, 0.5, null, '#b23a2a', col, 1.6);
      villagerNose(P, b, p, hs, '#4a7a34', col);
    },
    mc_skeleton(P, u, f, up, r, S, p, team, col) {
      const b = BOX(P), hs = 8 * p, o = HUMANS[u.key];
      // Ribs on a hollow chest.
      for (let i = 0; i < 3; i++) box(P, b, q1.copy(u.P).addScaledVector(up, (5.5 + i * 2.2) * p), f, up, r, 3 * p, 0.8 * p, 7.4 * p, col(o.rib));
      leatherCap(P, b, p, hs, team, col);
      for (const s of [-1, 1]) face(P, b, hs, s * 2, 0, 2, 2, col('#141414'));
      face(P, b, hs, 0, -1.4, 1, 1, col('#141414'));
      face(P, b, hs, 0, -2.8, 6, 0.8, col('#3a3a3a'));
      if (u.key === 'mc_skeleton') bow(P, b, HAND[0], AD[0], up, r, p, u.act === 'attack' ? HAND[1] : null, col);
      else sword(P, b, HAND[1], AD[1], r, p, '#8c8c8c', col);
    },
    mc_villager(P, u, f, up, r, S, p, team, col) {
      const b = BOX(P), hs = 8 * p;
      HC.addScaledVector(HY, -1 * p);
      face(P, b, hs, 0, 1.6, 6, 1, col('#3a2a1a'));
      eyes(P, b, hs, 0.5, '#ffffff', '#2e7a3a', col, 1.6);
      villagerNose(P, b, p, hs, '#a8765e', col);
      // The team sash.
      box(P, b, q1.copy(u.P).addScaledVector(up, 6 * p), f, up, r, 5.2 * p, 1.4 * p, 9.2 * p, col(team.main));
    },
    mc_witch(P, u, f, up, r, S, p, team, col) {
      const b = BOX(P), hs = 8 * p;
      HC.addScaledVector(HY, -1 * p);
      eyes(P, b, hs, 0.5, '#ffffff', '#7a3aa0', col, 1.6);
      villagerNose(P, b, p, hs, '#a8765e', col, true);
      // The hat: a wide brim and a crooked cone of boxes, with the team band.
      const top = q2.copy(HC).addScaledVector(HY, 5 * p);
      box(P, b, top, HX, HY, HZ, 11 * p, 0.8 * p, 11 * p, col('#2f1f3a'));
      box(P, b, q3.copy(top).addScaledVector(HY, 1 * p), HX, HY, HZ, 7.4 * p, 1.2 * p, 7.4 * p, col(team.main));
      box(P, b, q3.copy(top).addScaledVector(HY, 2.6 * p), HX, HY, HZ, 7 * p, 2.4 * p, 7 * p, col('#2f1f3a'));
      box(P, b, q3.copy(top).addScaledVector(HY, 4.8 * p).addScaledVector(HX, -0.8 * p), HX, HY, HZ, 4.5 * p, 2.4 * p, 4.5 * p, col('#2f1f3a'));
      box(P, b, q3.copy(top).addScaledVector(HY, 6.6 * p).addScaledVector(HX, -2 * p), HX, HY, HZ, 2 * p, 2 * p, 2 * p, col('#2f1f3a'));
      if (u.act === 'attack' || (u.casting > 0 && u.castPose === 'mc_drink')) bottle(P, HAND[1], p, u.casting > 0 ? '#ff5c8a' : '#7a3aa0');
    },
    mc_illager(P, u, f, up, r, S, p, team, col) {
      const b = BOX(P), hs = 8 * p;
      HC.addScaledVector(HY, -1 * p);
      face(P, b, hs, 0, 1.4, 6, 1, col('#1d1d1d'));
      eyes(P, b, hs, 0.4, '#e8e8e8', '#1f3a5a', col, 1.6);
      villagerNose(P, b, p, hs, '#7d8484', col);
      const o = HUMANS[u.key];
      if (o.jacket) box(P, b, q1.copy(u.P).addScaledVector(up, 7 * p), f, up, r, 4.8 * p, 10 * p, 8.8 * p, col(o.jacket));
      if (u.key === 'mc_pillager') {
        crossbow(P, b, HAND[1], AD[1], r, p, col);
        // The raid banner on its back, in the team's colours.
        const base = q1.copy(u.P).addScaledVector(f, -3 * p).addScaledVector(up, 4 * p);
        const tip = q2.copy(base).addScaledVector(up, 18 * p);
        bar(P, b, base, tip, r, 0.7 * p, 0.7 * p, col('#6b4a2a'));
        box(P, b, q3.copy(tip).addScaledVector(up, -4.5 * p).addScaledVector(f, -0.3 * p), f, up, r, 0.4 * p, 8 * p, 6 * p, col(team.main));
        box(P, b, q3.copy(tip).addScaledVector(up, -4.5 * p).addScaledVector(f, -0.6 * p), f, up, r, 0.4 * p, 2 * p, 3 * p, col('#1d1d1d'));
      } else if (u.key === 'mc_vindicator') {
        box(P, b, q1.copy(u.P).addScaledVector(up, 1.2 * p), f, up, r, 5 * p, 1.4 * p, 9 * p, col(team.main));
        if (u.act === 'attack' || u.casting > 0 || u.buff > 0) axe(P, b, HAND[1], AD[1], r, p, '#c9c9c9', col);
      } else {
        // The Evoker's robe trim, gold and team colours.
        box(P, b, q1.copy(u.P).addScaledVector(up, 3 * p).addScaledVector(f, 2.5 * p), f, up, r, 0.4 * p, 18 * p, 2 * p, col(team.main));
        box(P, b, q1.copy(u.P).addScaledVector(up, -5.5 * p), f, up, r, 5 * p, 1 * p, 9 * p, col('#d4a637'));
        if (u.casting > 0 && u.alive) for (let i = 0; i < 2; i++) P.ball(P.gsph, HAND[i], (1.2 + Math.random() * 0.8) * p, C('#c9b0ff'));
      }
    },
    mc_brute(P, u, f, up, r, S, p, team, col) {
      const b = BOX(P), hs = 8 * p, zomb = u.key === 'mc_zpiglin';
      // A wide pig face: snout, nostrils, tusks, ears.
      box(P, b, q1.copy(HC).addScaledVector(HX, 4 * p + 0.6 * p).addScaledVector(HY, -1.5 * p), HX, HY, HZ, 1.2 * p, 3 * p, 4 * p, col('#d98a78'));
      for (const s of [-1, 1]) {
        face(P, b, hs, s * 0.8, -1.5, 0.8, 1, col('#6b3a30'), 1.3);
        face(P, b, hs, s * 2.5, -2.6, 0.8, 1.6, col('#f0e6c8'), 0.5);
        face(P, b, hs, s * 2.5, 0.8, 1.2, 1, col(zomb ? '#c8c8c8' : '#1d1d1d'));
        box(P, b, q2.copy(HC).addScaledVector(HZ, s * 5.8 * p).addScaledVector(HY, 1 * p), HX, HY, HZ, 3 * p, 4.5 * p, 1 * p, col(zomb ? '#c8907a' : '#d9907a'));
      }
      if (zomb) {
        box(P, b, q2.copy(HC).addScaledVector(HZ, 3 * p).addScaledVector(HY, 2.4 * p), HX, HY, HZ, 8.2 * p, 3 * p, 4.4 * p, col('#7aa25a'));
        box(P, b, q2.copy(u.P).addScaledVector(up, 8 * p).addScaledVector(r, -2 * p), f, up, r, 4.3 * p, 4 * p, 4 * p, col('#e8e0d0'));
        sword(P, b, HAND[1], AD[1], r, p, '#f4c542', col);
      } else {
        // The brute's black outfit and gold.
        box(P, b, q2.copy(HC).addScaledVector(HY, 4.2 * p), HX, HY, HZ, 8.3 * p, 0.9 * p, 10.3 * p, col('#f4c542'));
        axe(P, b, HAND[1], AD[1], r, p, '#f4c542', col);
      }
      box(P, b, q1.copy(u.P).addScaledVector(up, 1.2 * p), f, up, r, 5 * p, 1.6 * p, 9 * p, col(team.main));
      box(P, b, q1.copy(u.P).addScaledVector(up, 1.2 * p).addScaledVector(f, 2.6 * p), f, up, r, 0.4 * p, 1.4 * p, 2 * p, col('#f4c542'));
    },
    mc_vex(P, u, f, up, r, S, p, team, col) {
      const b = BOX(P), hs = 8 * p;
      eyes(P, b, hs, 0, null, '#1d1d1d', col, 1.5);
      face(P, b, hs, 0, -2.2, 2, 1, col('#3a3a4a'));
      // Wings, beating fast, with team-coloured tips.
      const flap = Math.sin(wtime() * 26 + u.id) * 0.5;
      for (const s of [-1, 1]) {
        const root = q1.copy(u.P).addScaledVector(up, 9 * p).addScaledVector(f, -2.2 * p).addScaledVector(r, s * 1 * p);
        const dir = q2.copy(r).multiplyScalar(s).addScaledVector(up, 0.6 + flap).addScaledVector(f, -0.5).normalize();
        limb(P, GLASS(P), root, dir, f, 11 * p, 5 * p, 0.4 * p, 0, C('#e8f0ff'));
        limb(P, b, q3.copy(root).addScaledVector(dir, 10 * p), dir, f, 2 * p, 3 * p, 0.5 * p, 0, col(team.main));
      }
      sword(P, b, HAND[1], AD[1], r, p, '#d8d8d8', col);
    },
  };
  DRESS.mc_babyzombie = DRESS.mc_zombie;
  DRESS.mc_witherskel = DRESS.mc_skeleton;
  DRESS.mc_pillager = DRESS.mc_vindicator = DRESS.mc_evoker = DRESS.mc_illager;
  DRESS.mc_zpiglin = DRESS.mc_brute;

  BODIES.mc_human = function (u, f, up, r, S, team, col0) {
    const col = deathCol(this, u, col0);
    if (!col) return;
    const o = HUMANS[u.key] || HUMANS.mc_steve;
    // Baby zombies have big heads; zombified piglins show their bones.
    const p = person(this, u, f, up, r, S, col, o);
    const dress = DRESS[u.key];
    if (dress) dress(this, u, f, up, r, S, p, team, col);
    marks(this, u, q4.copy(HC).addScaledVector(_Y, 6 * p), S);
  };
  BODIES.mc_vex = function (u, f, up, r, S, team, col0) {
    const col = deathCol(this, u, col0);
    if (!col) return;
    const p = person(this, u, f, up, r, S, col, HUMANS.mc_vex);
    DRESS.mc_vex(this, u, f, up, r, S, p, team, col);
    marks(this, u, q4.copy(HC).addScaledVector(_Y, 6 * p), S);
  };

  // ---------- the creeper ----------
  BODIES.mc_creeper = function (u, f, up, r, S, team, col0) {
    let col = deathCol(this, u, col0);
    if (!col) return;
    const b = BOX(this), fuse = u.alive ? u.mcFuse || 0 : 0, t = wtime();
    const k = 1 + Math.min(1, fuse / (u.t.fuse || 1.5)) * 0.25 + (fuse > 0 ? 0.03 * Math.sin(t * 40) : 0);
    if (fuse > 0 && Math.sin(t * (8 + fuse * 16)) > 0.1) col = () => C('#ffffff');
    const p = 2.1 * S, A = groundUnder(u, up, S, q1), sp = Math.min(1, speedOf(u) / 40);
    // Four stubby legs.
    for (let i = 0; i < 4; i++) {
      const fb = i < 2 ? 1 : -1, side = i % 2 ? 1 : -1, sw = Math.sin(u.phase + (fb * side > 0 ? 0 : PI)) * 0.55 * sp;
      const pv = q2.copy(A).addScaledVector(up, 6 * p).addScaledVector(f, fb * 3.6 * p).addScaledVector(r, side * 2 * p);
      const dir = q3.copy(up).negate().addScaledVector(f, sw).normalize();
      limb(this, b, pv, dir, r, 6 * p, 4 * p, 4 * p, 0, col('#4aa83c'));
    }
    const body = q2.copy(A).addScaledVector(up, 6 * p + 6 * p * k);
    box(this, b, body, f, up, r, 4 * p * k, 12 * p * k, 8 * p * k, col('#5cb84a'));
    // Mottled patches.
    for (let i = 0; i < 5; i++) {
      const s = (i * 7 + u.id) % 5 - 2, h = ((i * 3 + u.id) % 5 - 2) * 2;
      box(this, b, q3.copy(body).addScaledVector(f, (i % 2 ? 1 : -1) * 2.05 * p * k).addScaledVector(r, s * 1.5 * p).addScaledVector(up, h * p), f, up, r, 0.2 * p, 1.5 * p, 1.5 * p, col('#3f8f36'));
    }
    headFrame(f, up, r);
    HC.copy(A).addScaledVector(up, 18 * p * k + 4 * p * k);
    const hs = 8 * p * k;
    box(this, b, HC, HX, HY, HZ, hs, hs, hs, col('#62c250'));
    box(this, b, q3.copy(HC).addScaledVector(HY, 1.5 * p).addScaledVector(HZ, -2 * p).addScaledVector(HX, -4.05 * p * k), HX, HY, HZ, 0.2 * p, 2 * p, 2 * p, col('#3f8f36'));
    // The face.
    for (const s of [-1, 1]) {
      face(this, b, hs, s * 2, 1, 2, 2, col('#111111'));
      face(this, b, hs, s * 1.5, -2.5, 1, 3, col('#111111'));
    }
    face(this, b, hs, 0, -1.5, 2, 3, col('#111111'));
    // The team collar.
    box(this, b, q3.copy(A).addScaledVector(up, 17.2 * p * k), f, up, r, 4.6 * p * k, 1.6 * p, 8.6 * p * k, col(team.main));
    // Charged: a crackling blue shell.
    if (u.t.mcCharged && u.alive) {
      const c = q3.copy(A).addScaledVector(up, 12.5 * p * k), j = 1 + Math.random() * 0.06;
      box(this, GLASS(this), c, f, up, r, 10 * p * k * j, 27 * p * k * j, 10 * p * k * j, C('#7fd6ff'));
      if (Math.random() < 0.5) this.ball(this.gsph, q4.copy(c).addScaledVector(up, (Math.random() - 0.5) * 24 * p).addScaledVector(r, (Math.random() - 0.5) * 10 * p), 1.2 * p, C('#e6fbff'));
    }
    marks(this, u, q4.copy(HC).addScaledVector(_Y, 6 * p), S);
  };

  // ---------- the Enderman: long-limbed, purple-eyed, carrying a team-coloured block ----------
  BODIES.mc_enderman = function (u, f, up, r, S, team, col0) {
    const col = deathCol(this, u, col0);
    if (!col) return;
    const B = u.body.pts, b = BOX(this), p = 1.42 * S, A = groundUnder(u, up, S, q1);
    const angry = u.alive && (u.act === 'attack' || u.casting > 0 || (u.target && u.target.alive && (u.target.P.x - u.P.x) ** 2 + (u.target.P.z - u.P.z) ** 2 < 160 * 160));
    const shake = angry ? (Math.random() - 0.5) * 0.8 * p : 0;
    const hip = q2.copy(A).addScaledVector(up, 30 * p);
    for (const side of [-1, 1]) {
      const foot = B[side < 0 ? J.LFOOT : J.RFOOT], h = q3.copy(hip).addScaledVector(r, side * 2 * p);
      const dir = q4.set(foot.x - h.x, foot.y - h.y, foot.z - h.z).normalize();
      limb(this, b, h, dir, r, 30 * p, 2 * p, 2 * p, 0, col('#161616'));
    }
    box(this, b, q3.copy(hip).addScaledVector(up, 6 * p), f, up, r, 4 * p, 12 * p, 8 * p, col('#1a1a1a'));
    const carry = u.alive && !(u.act === 'attack');
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1, sh = SH[i].copy(hip).addScaledVector(up, 11 * p).addScaledVector(r, side * 5 * p);
      const dir = AD[i];
      if (carry) dir.copy(f).multiplyScalar(0.75).addScaledVector(up, -0.65).addScaledVector(r, -side * 0.1).normalize();
      else { const hn = B[i ? J.RHAND : J.LHAND]; dir.set(hn.x - sh.x, hn.y - sh.y, hn.z - sh.z).normalize(); }
      limb(this, b, sh, dir, r, 30 * p, 2 * p, 2 * p, 1 * p, col('#161616'));
      HAND[i].copy(sh).addScaledVector(dir, 18 * p);
    }
    if (carry) {
      const c = q3.copy(HAND[0]).add(HAND[1]).multiplyScalar(0.5).addScaledVector(f, 3 * p).addScaledVector(up, 3 * p);
      box(this, b, c, f, up, r, 8 * p, 8 * p, 8 * p, col(team.main));
      box(this, b, q4.copy(c).addScaledVector(f, 4.05 * p), f, up, r, 0.2 * p, 2 * p, 6 * p, col(team.dark));
    }
    headFrame(f, up, r);
    HC.copy(hip).addScaledVector(up, 16 * p).addScaledVector(r, shake);
    const hs = 8 * p;
    box(this, b, HC, HX, HY, HZ, hs, hs, hs, col('#161616'));
    if (angry) box(this, b, q3.copy(HC).addScaledVector(HY, -5.5 * p), HX, HY, HZ, hs * 0.95, 3 * p, hs * 0.95, col('#161616'));
    for (const s of [-1, 1]) {
      face(this, GLOW(this), hs, s * 2.2, 0, 2.6, 0.9, C(u.alive ? '#e079fa' : '#6a3a7a'));
      face(this, GLOW(this), hs, s * 2.2, 0, 1, 0.9, C(u.alive ? '#cc00fa' : '#4a2a5a'), 0.3);
    }
    if (u.alive && Math.random() < 0.35) this.ball(this.gsph, q3.copy(u.P).addScaledVector(up, (Math.random() * 40) * p).addScaledVector(r, (Math.random() - 0.5) * 16 * p), 0.8 * p, C('#c45cff'));
    marks(this, u, q4.copy(HC).addScaledVector(_Y, 6 * p), S);
  };

  // ---------- the Iron Golem ----------
  BODIES.mc_golem = function (u, f, up, r, S, team, col0) {
    const col = deathCol(this, u, col0);
    if (!col) return;
    const B = u.body.pts, b = BOX(this), p = 1.5 * S, A = groundUnder(u, up, S, q1), iron = '#d8d0c4', vine = '#4f8a3a';
    const hip = q2.copy(A).addScaledVector(up, 16 * p);
    for (const side of [-1, 1]) {
      const foot = B[side < 0 ? J.LFOOT : J.RFOOT], h = q3.copy(hip).addScaledVector(r, side * 4 * p);
      const dir = q4.set(foot.x - h.x, foot.y - h.y, foot.z - h.z).normalize();
      limb(this, b, h, dir, r, 16 * p, 6 * p, 5 * p, 0, col(iron));
      if (side > 0) limb(this, b, q5.copy(h).addScaledVector(dir, 3 * p).addScaledVector(f, 2.6 * p), dir, r, 6 * p, 2 * p, 0.4 * p, 0, col(vine));
    }
    box(this, b, q3.copy(hip).addScaledVector(up, 2.5 * p), f, up, r, 6 * p, 5 * p, 9 * p, col('#cfc6b8'));
    const chest = q3.copy(hip).addScaledVector(up, 11 * p);
    box(this, b, chest, f, up, r, 11 * p, 12 * p, 18 * p, col(iron));
    // Vines over the chest, and the team's flower among them.
    box(this, b, q4.copy(chest).addScaledVector(f, 5.6 * p).addScaledVector(r, -4 * p).addScaledVector(up, 1 * p), f, up, r, 0.4 * p, 9 * p, 2 * p, col(vine));
    box(this, b, q4.copy(chest).addScaledVector(f, 5.6 * p).addScaledVector(r, 5 * p).addScaledVector(up, -3 * p), f, up, r, 0.4 * p, 5 * p, 2 * p, col(vine));
    const fl = q4.copy(chest).addScaledVector(f, 5.9 * p).addScaledVector(r, -4 * p).addScaledVector(up, 5.2 * p);
    box(this, b, fl, f, up, r, 0.6 * p, 2.6 * p, 2.6 * p, col(team.main));
    box(this, b, fl.addScaledVector(f, 0.4 * p), f, up, r, 0.4 * p, 1 * p, 1 * p, col('#f4d03f'));
    // Cracks as it takes damage.
    const hurtK = 1 - u.hp / u.t.hp;
    for (let i = 0; i < 6; i++) {
      if (hurtK < 0.2 + i * 0.13) break;
      const a = (i * 2.3 + u.id) % 1, s = i % 2 ? 1 : -1;
      box(this, b, q4.copy(chest).addScaledVector(f, 5.6 * p).addScaledVector(r, s * (2 + a * 6) * p).addScaledVector(up, (i % 3 - 1) * 3.5 * p), f, up, r, 0.3 * p, 3 * p, 0.6 * p, col('#6a645c'));
    }
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1, sh = SH[i].copy(chest).addScaledVector(up, 4 * p).addScaledVector(r, side * 11 * p);
      const hn = B[i ? J.RHAND : J.LHAND], dir = AD[i].set(hn.x - sh.x, hn.y - sh.y, hn.z - sh.z);
      dir.addScaledVector(r, -dir.dot(r) * 0.8);
      if (dir.lengthSq() < 1e-6) dir.copy(up).negate();
      dir.normalize();
      limb(this, b, sh, dir, r, 30 * p, 4 * p, 6 * p, 2 * p, col(iron));
      if (i === 0) limb(this, b, q5.copy(sh).addScaledVector(dir, 6 * p).addScaledVector(f, 3.1 * p), dir, r, 10 * p, 2 * p, 0.4 * p, 0, col(vine));
      HAND[i].copy(sh).addScaledVector(dir, 26 * p);
    }
    headFrame(f, up, r);
    HC.copy(chest).addScaledVector(up, 9.5 * p).addScaledVector(f, 2 * p);
    box(this, b, HC, HX, HY, HZ, 8 * p, 10 * p, 8 * p, col(iron));
    box(this, b, q4.copy(HC).addScaledVector(HX, 5 * p).addScaledVector(HY, -1.5 * p), HX, HY, HZ, 2 * p, 4 * p, 2 * p, col('#c7b9a7'));
    face(this, b, 8 * p, 0, 2.6, 7, 1.2, col('#bfb5a6'));
    for (const s of [-1, 1]) face(this, b, 8 * p, s * 2.2, 1, 1.4, 1, col('#7a1e1e'));
    marks(this, u, q4.copy(HC).addScaledVector(_Y, 8 * p), S);
  };

  // ---------- the Snow Golem: snow, a carved pumpkin, stick arms, a team scarf ----------
  BODIES.mc_snowgolem = function (u, f, up, r, S, team, col0) {
    const col = deathCol(this, u, col0);
    if (!col) return;
    const b = BOX(this), p = 2.1 * S, A = groundUnder(u, up, S, q1), bob = Math.abs(Math.sin(u.phase)) * 0.6 * p;
    box(this, b, q2.copy(A).addScaledVector(up, 5.5 * p + bob * 0.3), f, up, r, 11 * p, 11 * p, 11 * p, col('#f4f8fb'));
    const mid = q3.copy(A).addScaledVector(up, 15.5 * p + bob);
    box(this, b, mid, f, up, r, 9 * p, 9 * p, 9 * p, col('#eef3f8'));
    // Stick arms, flung forward to throw.
    const B = u.body.pts;
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1, sh = SH[i].copy(mid).addScaledVector(r, side * 4.5 * p).addScaledVector(up, 2 * p);
      const hn = B[i ? J.RHAND : J.LHAND], dir = AD[i].set(hn.x - sh.x, hn.y - sh.y, hn.z - sh.z).normalize();
      dir.addScaledVector(r, side * 0.8).addScaledVector(up, 0.4).normalize();
      limb(this, b, sh, dir, f, 12 * p, 1 * p, 1 * p, 0, col('#6b4a2f'));
      HAND[i].copy(sh).addScaledVector(dir, 11 * p);
    }
    if (u.act === 'attack' && u.alive) this.ball(this.sph, HAND[1], 1.8 * p, C('#ffffff'));
    // Scarf.
    const neck = q4.copy(mid).addScaledVector(up, 5 * p);
    box(this, b, neck, f, up, r, 9.4 * p, 1.6 * p, 9.4 * p, col(team.main));
    limb(this, b, q5.copy(neck).addScaledVector(r, 2.5 * p).addScaledVector(f, -4.8 * p), q6.copy(up).negate().addScaledVector(f, -0.25).normalize(), r, 6 * p, 2 * p, 0.6 * p, 0, col(team.dark));
    headFrame(f, up, r);
    HC.copy(neck).addScaledVector(up, 4.8 * p);
    const hs = 8 * p;
    box(this, b, HC, HX, HY, HZ, hs, hs, hs, col('#e3891c'));
    for (const s of [-1, 1]) face(this, b, hs, s * 1.3, 0, 0.6, 8, col('#c96d10'));
    box(this, b, q5.copy(HC).addScaledVector(HY, 4.6 * p), HX, HY, HZ, 1.2 * p, 1.6 * p, 1.2 * p, col('#5a7a2a'));
    for (const s of [-1, 1]) face(this, b, hs, s * 2, 1, 2, 2, col('#3a2208'));
    face(this, b, hs, 0, -2, 5, 1, col('#3a2208'));
    face(this, b, hs, 0, -2.8, 2, 0.8, col('#3a2208'));
    marks(this, u, q4.copy(HC).addScaledVector(_Y, 6 * p), S);
  };

  // ---------- the Spider ----------
  BODIES.mc_spider = function (u, f, up, r, S, team, col0) {
    const col = deathCol(this, u, col0);
    if (!col) return;
    const b = BOX(this), p = 2 * S, A = groundUnder(u, up, S, q1), sp = Math.min(1, speedOf(u) / 40), t = wtime();
    const lift = u.act === 'attack' ? 3 * p : 0;
    const mid = q2.copy(A).addScaledVector(up, 5 * p + lift);
    box(this, b, mid, f, up, r, 6 * p, 6 * p, 6 * p, col('#3a3330'));
    const abd = q3.copy(mid).addScaledVector(f, -8.5 * p).addScaledVector(up, 1 * p);
    box(this, b, abd, f, up, r, 12 * p, 8 * p, 10 * p, col('#352d2a'));
    box(this, b, q4.copy(abd).addScaledVector(up, 4.1 * p), f, up, r, 10 * p, 0.3 * p, 2 * p, col(team.main));
    for (const s of [-1, 1]) box(this, b, q4.copy(abd).addScaledVector(up, 3.2 * p).addScaledVector(r, s * 4.6 * p).addScaledVector(f, -2 * p), f, up, r, 3 * p, 1.2 * p, 1 * p, col('#5a2020'));
    // Eight legs.
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
      const fan = (i - 1.5) * 0.42, out = q4.copy(r).multiplyScalar(side * Math.cos(fan)).addScaledVector(f, Math.sin(fan) * 1.2);
      const step = Math.sin(u.phase * 1.6 + i * 1.7 + (side > 0 ? 1.3 : 0)) * 3 * p * sp;
      const root = q5.copy(mid).addScaledVector(r, side * 3 * p).addScaledVector(f, (i - 1.5) * 1.2 * p);
      const knee = q6.copy(root).addScaledVector(out, 8 * p).addScaledVector(up, 6 * p - lift).addScaledVector(f, step * 0.5);
      const foot = q7.copy(root).addScaledVector(out, 15 * p).addScaledVector(up, -(5 * p + lift) + Math.max(0, Math.sin(u.phase * 1.6 + i)) * 2 * p * sp).addScaledVector(f, step);
      bar(this, b, root, knee, up, 1.4 * p, 1.4 * p, col('#2a2420'));
      bar(this, b, knee, foot, up, 1.2 * p, 1.2 * p, col('#2a2420'));
    }
    headFrame(f, up, r);
    HC.copy(mid).addScaledVector(f, 6.5 * p);
    const hs = 8 * p;
    box(this, b, HC, HX, HY, HZ, hs, hs, hs, col('#3a3330'));
    const eye = C(u.alive ? '#d81e1e' : '#5a2020'), g = GLOW(this);
    for (const s of [-1, 1]) {
      face(this, g, hs, s * 1.5, 0.5, 2, 2, eye);
      face(this, g, hs, s * 3, 2, 1, 1, eye);
      face(this, g, hs, s * 0.6, 2.5, 1, 1, eye);
      face(this, b, hs, s * 1.4, -3, 1, 2, col('#1a1414'));
    }
    marks(this, u, q4.copy(HC).addScaledVector(_Y, 8 * p), S);
  };

  // ---------- slimes ----------
  BODIES.mc_slime = function (u, f, up, r, S, team, col0) {
    const col = deathCol(this, u, col0);
    if (!col) return;
    const pe = u.P, e = 38 * S, vy = (pe.y - pe.py) * 60;
    const A = q1.set(pe.x, pe.y - 25.4 * S, pe.z);
    const air = Math.min(1, Math.abs(vy) / 300), stretch = vy > 0 ? 1 + 0.25 * air : 1 - 0.12 * air;
    const sq = u.act === 'attack' ? 1.12 : 1;
    const FXv = FX.set(u.fx, 0, u.fz).normalize(), FZv = FZ.crossVectors(FXv, _Y);
    const c = q2.copy(A).addScaledVector(_Y, e * stretch / 2);
    // The core, tinted the team's colour, inside the see-through outside.
    const core = new THREE.Color().copy(C('#5aa03a')).lerp(C(team.main), 0.45);
    if (u.hitFlash > 0) core.set('#ffffff');
    if (!u.alive) core.lerp(RED, 0.55);
    box(this, BOX(this), q3.copy(c).addScaledVector(_Y, -e * 0.08), FXv, _Y, FZv, e * 0.62 * sq, e * 0.62 * stretch, e * 0.62 * sq, core);
    HC.copy(c); HX.copy(FXv); HY.copy(_Y); HZ.copy(FZv);
    const hs = e * sq, b = BOX(this);
    for (const s of [-1, 1]) {
      face(this, b, hs, s * 2, 1.2, 1.4, 1.4, col('#1f3a12'), -1.2);
    }
    face(this, b, hs, 0.7, -1.6, 1.2, 0.8, col('#1f3a12'), -1.2);
    box(this, GLASS(this), c, FXv, _Y, FZv, e * sq, e * stretch, e * sq, col('#8ee070'));
    marks(this, u, q4.copy(c).addScaledVector(_Y, e * 0.7), S);
  };

  // ---------- the Ghast ----------
  BODIES.mc_ghast = function (u, f, up, r, S, team, col0) {
    const col = deathCol(this, u, col0);
    if (!col) return;
    const B = u.body.pts, b = BOX(this), t = wtime(), e = 40 * S;
    const FXv = FX.set(u.fx, 0, u.fz).normalize(), FZv = FZ.crossVectors(FXv, _Y);
    const c = q1.set((B[J.PELVIS].x + B[J.CHEST].x) / 2, (B[J.PELVIS].y + B[J.CHEST].y) / 2 + Math.sin(t * 1.3 + u.id) * 3 * S, (B[J.PELVIS].z + B[J.CHEST].z) / 2);
    box(this, b, c, FXv, _Y, FZv, e, e, e, col('#efefef'));
    HC.copy(c); HX.copy(FXv); HY.copy(_Y); HZ.copy(FZv);
    const angry = u.alive && (u.act === 'attack' || u.casting > 0 || u.hitFlash > 0);
    for (const s of [-1, 1]) {
      if (angry) { face(this, b, e, s * 2, 1, 2, 1.4, col('#1a1a1a')); face(this, GLOW(this), e, s * 2, 0.8, 0.8, 0.6, C('#ff5040'), 0.3); }
      else face(this, b, e, s * 2, 1, 2, 0.4, col('#4a4a4a'));
      face(this, b, e, s * 2.5, -0.8, 0.5, 2.2, col('#bcbcbc'));
    }
    face(this, b, e, 0, -2.4, angry ? 2.4 : 1.6, angry ? 1.8 : 0.5, col('#2a2a2a'));
    // Nine tentacles, swaying, with team-coloured tips.
    for (let i = 0; i < 9; i++) {
      const gx = (i % 3 - 1) * e * 0.3, gz = (Math.floor(i / 3) - 1) * e * 0.3, len = e * (0.55 + ((i * 37) % 5) * 0.12);
      const top = q2.copy(c).addScaledVector(FXv, gx).addScaledVector(FZv, gz).addScaledVector(_Y, -e / 2);
      const dir = q3.set(Math.sin(t * 2 + i) * 0.25, -1, Math.cos(t * 1.7 + i * 2) * 0.25).normalize();
      limb(this, b, top, dir, FZv, len, 2.4 * S, 2.4 * S, 0, col('#e6e6e6'));
      limb(this, b, q4.copy(top).addScaledVector(dir, len - 2 * S), dir, FZv, 2.6 * S, 2.6 * S, 2.6 * S, 0, col(team.main));
    }
    marks(this, u, q4.copy(c).addScaledVector(_Y, e * 0.7), S);
  };

  // ---------- the Blaze ----------
  BODIES.mc_blaze = function (u, f, up, r, S, team, col0) {
    const col = deathCol(this, u, col0);
    if (!col) return;
    const B = u.body.pts, b = BOX(this), p = 2.1 * S, t = wtime();
    const bob = Math.sin(t * 2 + u.id) * 1.5 * p;
    headFrame(f, up, r);
    HC.copy(B[J.CHEST]).addScaledVector(up, 8 * p + bob);
    const hs = 8 * p;
    box(this, b, HC, HX, HY, HZ, hs, hs, hs, col('#f4c542'));
    for (const s of [-1, 1]) { face(this, b, hs, s * 2, 0.5, 2, 1, col('#3a2a0a')); face(this, GLOW(this), hs, s * 2, 0.5, 1, 0.6, C('#ffef9a'), 0.3); }
    face(this, b, hs, 0, -2, 4, 1, col('#3a2a0a'));
    // Twelve rods in three spinning rings, each tipped with the team's colour.
    const axis = q2.copy(HC).addScaledVector(up, -8 * p);
    for (let ring = 0; ring < 3; ring++) {
      const rad = (8 - ring * 1.5) * p, h = -ring * 6 * p, spin = t * (ring % 2 ? -1.6 : 1.9) + ring;
      for (let j = 0; j < 4; j++) {
        const a = spin + j * TAU / 4;
        const c = q3.copy(axis).addScaledVector(up, h + Math.sin(t * 3 + j + ring) * 1.2 * p).addScaledVector(f, Math.cos(a) * rad).addScaledVector(r, Math.sin(a) * rad);
        box(this, b, c, f, up, r, 2 * p, 8 * p, 2 * p, col('#e8a030'));
        box(this, b, q4.copy(c).addScaledVector(up, 4.2 * p), f, up, r, 2.2 * p, 1 * p, 2.2 * p, col(team.main));
      }
    }
    if (u.alive && Math.random() < 0.6) this.ball(this.gsph, q3.copy(axis).addScaledVector(up, -Math.random() * 14 * p).addScaledVector(r, (Math.random() - 0.5) * 10 * p).addScaledVector(f, (Math.random() - 0.5) * 10 * p), (0.8 + Math.random()) * p, C(Math.random() < 0.5 ? '#ffb030' : '#ff6a1a'));
    if (u.alive && u.casting > 0) this.ball(this.gsph, HC, 6 * p, C('#ffd060'));
    marks(this, u, q4.copy(HC).addScaledVector(_Y, 6 * p), S);
  };

  // ---------- the Ravager ----------
  BODIES.mc_ravager = function (u, f, up, r, S, team, col0) {
    const col = deathCol(this, u, col0);
    if (!col) return;
    const b = BOX(this), A = groundUnder(u, up, S, q1), sp = Math.min(1, speedOf(u) / 40), s = S;
    const att = u.act === 'attack' ? Math.sin(Math.min(1, u.actT) * PI) : 0;
    for (let i = 0; i < 4; i++) {
      const fb = i < 2 ? 1 : -1, side = i % 2 ? 1 : -1, sw = Math.sin(u.phase + (fb * side > 0 ? 0 : PI)) * 0.5 * sp;
      const pv = q2.copy(A).addScaledVector(up, 20 * s).addScaledVector(f, fb * 11 * s).addScaledVector(r, side * 7 * s);
      limb(this, b, pv, q3.copy(up).negate().addScaledVector(f, sw).normalize(), r, 20 * s, 7 * s, 7 * s, 0, col('#5d5650'));
    }
    const body = q2.copy(A).addScaledVector(up, 29 * s);
    box(this, b, body, f, up, r, 32 * s, 18 * s, 18 * s, col('#6b625a'));
    box(this, b, q3.copy(body).addScaledVector(up, 9.3 * s).addScaledVector(f, 2 * s), f, up, r, 12 * s, 1.6 * s, 18.6 * s, col(team.main));
    for (const sd of [-1, 1]) box(this, b, q3.copy(body).addScaledVector(up, 2 * s).addScaledVector(f, 2 * s).addScaledVector(r, sd * 9.4 * s), f, up, r, 6 * s, 12 * s, 0.6 * s, col(team.dark));
    headFrame(f, up, r);
    HC.copy(body).addScaledVector(f, 21 * s).addScaledVector(up, 1 * s - att * 6 * s);
    box(this, b, HC, HX, HY, HZ, 14 * s, 14 * s, 14 * s, col('#4f4843'));
    box(this, b, q3.copy(HC).addScaledVector(HX, 8 * s).addScaledVector(HY, -1 * s), HX, HY, HZ, 4 * s, 7 * s, 10 * s, col('#3f3935'));
    box(this, b, q3.copy(HC).addScaledVector(HX, 4 * s).addScaledVector(HY, -8.5 * s - att * 3 * s), HX, HY, HZ, 10 * s, 3 * s, 12 * s, col('#3a3430'));
    for (const sd of [-1, 1]) {
      face(this, b, 14 * s, sd * 4.3, 1.6, 1.3, 0.8, col('#1d1a18'));
      const hr = q3.copy(HC).addScaledVector(HY, 6 * s).addScaledVector(HZ, sd * 6 * s);
      const tip = q4.copy(hr).addScaledVector(HY, 8 * s).addScaledVector(HX, -6 * s).addScaledVector(HZ, sd * 3 * s);
      bar(this, b, hr, tip, HZ, 3 * s, 3 * s, col('#d8d0b8'));
      bar(this, b, tip, q5.copy(tip).addScaledVector(HX, 6 * s).addScaledVector(HY, 3 * s), HZ, 2.4 * s, 2.4 * s, col('#cfc6ae'));
    }
    marks(this, u, q4.copy(HC).addScaledVector(_Y, 14 * s), S);
  };

  // ---------- the Wither ----------
  BODIES.mc_wither = function (u, f, up, r, S, team, col0) {
    const col = deathCol(this, u, col0);
    if (!col) return;
    const b = BOX(this), t = wtime(), s = S;
    const grow = u.mcSpawn > 0 ? 0.65 + 0.35 * (1 - u.mcSpawn / 3.2) : 1, k = s * grow;
    const pe = u.P, base = q1.copy(pe).addScaledVector(up, (-5 + Math.sin(t * 1.6 + u.id) * 2) * s);
    const bar0 = q2.copy(base).addScaledVector(up, 24 * k);
    box(this, b, bar0, f, up, r, 3.5 * k, 3.5 * k, 24 * k, col('#2b2b2b'));
    box(this, b, q3.copy(bar0).addScaledVector(up, -8 * k), f, up, r, 3 * k, 13 * k, 3 * k, col('#262626'));
    for (let i = 0; i < 3; i++) box(this, b, q3.copy(bar0).addScaledVector(up, -(4 + i * 3) * k).addScaledVector(f, 0.8 * k), f, up, r, 3 * k, 1.6 * k, 11 * k, col('#303030'));
    limb(this, b, q3.copy(bar0).addScaledVector(up, -14 * k), q4.copy(up).negate().addScaledVector(f, -0.6 + Math.sin(t * 2) * 0.15).normalize(), r, 9 * k, 3 * k, 3 * k, 0, col('#262626'));
    // Three heads, eyes glowing the team's colour (blue skull glow when the armour is up).
    headFrame(f, up, r);
    const eye = C(u.alive ? team.light : '#222222');
    for (let i = 0; i < 3; i++) {
      const side = i === 0 ? 0 : i === 1 ? -1 : 1, hs = (i ? 7 : 9) * k;
      HC.copy(bar0).addScaledVector(up, (i ? 5.5 : 6.5) * k).addScaledVector(r, side * 10 * k).addScaledVector(f, i ? -0.5 * k : 0);
      box(this, b, HC, HX, HY, HZ, hs, hs, hs, col('#353535'));
      for (const sd of [-1, 1]) {
        face(this, b, hs, sd * 1.8, 0.5, 2, 2, col('#0a0a0a'));
        face(this, GLOW(this), hs, sd * 1.8, 0.5, 1, 1, eye, 0.3);
      }
      face(this, b, hs, 0, -2.6, 5, 1, col('#141414'));
    }
    HC.copy(bar0).addScaledVector(up, 6.5 * k);
    if (u.alive && (u.mcSpawn > 0 || u.mcArmour)) {
      const pulse = 1 + Math.sin(t * 6) * 0.04;
      box(this, GLASS(this), q3.copy(bar0).addScaledVector(up, -3 * k), f, up, r, 14 * k * pulse, 26 * k * pulse, 34 * k * pulse, C(u.mcSpawn > 0 ? '#e0f0ff' : '#5f8fff'));
    }
    marks(this, u, q4.copy(HC).addScaledVector(_Y, 8 * k), S);
  };

  // ---------- the Warden ----------
  BODIES.mc_warden = function (u, f, up, r, S, team, col0) {
    const col = deathCol(this, u, col0);
    if (!col) return;
    const B = u.body.pts, b = BOX(this), p = S, A = groundUnder(u, up, S, q1), t = wtime();
    const hip = q2.copy(A).addScaledVector(up, 13 * p);
    for (const side of [-1, 1]) {
      const foot = B[side < 0 ? J.LFOOT : J.RFOOT], h = q3.copy(hip).addScaledVector(r, side * 5.5 * p);
      const dir = q4.set(foot.x - h.x, foot.y - h.y, foot.z - h.z).normalize();
      limb(this, b, h, dir, r, 13 * p, 6 * p, 6 * p, 0, col('#0e3a44'));
    }
    const torso = q3.copy(hip).addScaledVector(up, 10.5 * p);
    box(this, b, torso, f, up, r, 11 * p, 21 * p, 18 * p, col('#0f4048'));
    box(this, b, q4.copy(torso).addScaledVector(up, -3 * p).addScaledVector(r, 5 * p).addScaledVector(f, 5.6 * p), f, up, r, 0.3 * p, 8 * p, 4 * p, col('#1d6a70'));
    // The souls in its chest: the team's colour, beating with its heart (brighter, faster, when it's angry).
    const rage = Math.min(1, (u.mcRage || 0) / 60), beat = Math.max(0, Math.sin(t * (4 + rage * 6))) ** 4;
    const charging = u.alive && u.castPose === 'mc_sonic' && u.casting > 0;
    const soul = q4.copy(torso).addScaledVector(up, 3 * p).addScaledVector(f, 5.6 * p);
    box(this, GLOW(this), soul, f, up, r, 0.4 * p, (6 + beat * 2) * p, (8 + beat * 2) * p, C(u.alive ? (charging ? '#e0ffff' : team.light) : '#1a2a2e'));
    for (let i = 0; i < 3; i++) box(this, b, q5.copy(soul).addScaledVector(up, (i - 1) * 2.6 * p).addScaledVector(f, 0.3 * p), f, up, r, 0.3 * p, 0.8 * p, 10 * p, col('#0a2a30'));
    if (charging) this.ball(this.gsph, q5.copy(soul).addScaledVector(f, 4 * p), (3 + u.castT * 5) * p, C('#9ff6ff'));
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1, sh = SH[i].copy(torso).addScaledVector(up, 8 * p).addScaledVector(r, side * 13 * p);
      const hn = B[i ? J.RHAND : J.LHAND], dir = AD[i].set(hn.x - sh.x, hn.y - sh.y, hn.z - sh.z);
      dir.addScaledVector(r, -dir.dot(r) * 0.8);
      if (dir.lengthSq() < 1e-6) dir.copy(up).negate();
      dir.normalize();
      limb(this, b, sh, dir, r, 28 * p, 8 * p, 8 * p, 2 * p, col('#0e3a44'));
    }
    headFrame(f, up, r);
    HC.copy(torso).addScaledVector(up, 18.5 * p);
    box(this, b, HC, HX, HY, HZ, 10 * p, 16 * p, 16 * p, col('#0f4048'));
    face(this, b, 16 * p, 0, -2.4, 4, 1.6, col(u.casting > 0 || u.act === 'attack' ? '#041417' : '#0a2a30'));
    // The "ears": tendrils that light up when it hears something.
    for (const s of [-1, 1]) {
      const root = q5.copy(HC).addScaledVector(HY, 4 * p).addScaledVector(HZ, s * 8 * p);
      const dir = q6.copy(HZ).multiplyScalar(s).addScaledVector(HY, 0.9).normalize();
      limb(this, rage > 0.3 && u.alive ? GLOW(this) : b, root, dir, HX, 10 * p, 4 * p, 1.5 * p, 0, rage > 0.3 && u.alive ? C('#5fd8d0') : col('#16525a'));
    }
    marks(this, u, q4.copy(HC).addScaledVector(_Y, 12 * p), S);
  };

  // ---------- the Ender Dragon ----------
  BODIES.mc_dragon = function (u, f, up, r, S, team, col0) {
    const col = deathCol(this, u, col0);
    if (!col) return;
    const b = BOX(this), s = S, t = wtime(), pe = u.P;
    const perched = u.key === 'mc_dragonp', swoop = u.key === 'mc_dragons';
    const F = FX.set(u.fx, 0, u.fz).normalize(), Y = _Y, Z = FZ.crossVectors(F, Y);
    const bc = q1.copy(pe).addScaledVector(Y, perched ? -4 * s : 0);
    const black = col('#1e1c24'), plate = col('#47434f');
    box(this, b, bc, F, Y, Z, 30 * s, 12 * s, 14 * s, black);
    for (let i = 0; i < 4; i++) box(this, b, q2.copy(bc).addScaledVector(F, (9 - i * 7) * s).addScaledVector(Y, 7.5 * s), F, Y, Z, 3 * s, 3 * s, 2 * s, plate);
    // Neck and head.
    const att = u.act === 'attack' || u.casting > 0;
    let prev = q2.copy(bc).addScaledVector(F, 15 * s).addScaledVector(Y, 2 * s);
    const dip = perched ? -0.35 : swoop ? -0.15 : 0.05;
    for (let i = 0; i < 5; i++) {
      const c = q3.copy(prev).addScaledVector(F, 5 * s).addScaledVector(Y, (dip + Math.sin(t * 2 + i * 0.6) * 0.06) * 5 * s);
      box(this, b, c, F, Y, Z, 5.4 * s, 5 * s, 5 * s, black);
      box(this, b, q4.copy(c).addScaledVector(Y, 3 * s), F, Y, Z, 2 * s, 1.6 * s, 1.6 * s, plate);
      prev.copy(c);
    }
    HC.copy(prev).addScaledVector(F, 7 * s);
    HX.copy(F); HY.copy(Y); HZ.copy(Z);
    box(this, b, HC, HX, HY, HZ, 10 * s, 7 * s, 9 * s, black);
    box(this, b, q4.copy(HC).addScaledVector(F, 7.5 * s).addScaledVector(Y, -0.5 * s), F, Y, Z, 6 * s, 4 * s, 7 * s, black);
    box(this, b, q4.copy(HC).addScaledVector(F, 6.5 * s).addScaledVector(Y, -(4 + (att ? 3 : 0)) * s), F, Y, Z, 8 * s, 1.6 * s, 6.5 * s, col('#202020'));
    for (const sd of [-1, 1]) {
      box(this, GLOW(this), q4.copy(HC).addScaledVector(F, 5.1 * s).addScaledVector(Y, 1 * s).addScaledVector(Z, sd * 2.8 * s), F, Y, Z, 0.4 * s, 1.2 * s, 2.4 * s, C(u.alive ? '#e07bff' : '#3a2a3a'));
      box(this, b, q4.copy(HC).addScaledVector(Y, 5 * s).addScaledVector(F, -3 * s).addScaledVector(Z, sd * 2.5 * s), F, Y, Z, 4 * s, 2.5 * s, 1.5 * s, plate);
      box(this, b, q4.copy(HC).addScaledVector(F, 10.2 * s).addScaledVector(Y, 1.3 * s).addScaledVector(Z, sd * 1.5 * s), F, Y, Z, 1 * s, 1 * s, 1 * s, col('#2a2a2a'));
    }
    if (att && u.alive && Math.random() < 0.7) this.ball(this.gsph, q4.copy(HC).addScaledVector(F, 12 * s).addScaledVector(Y, -3 * s), (1.5 + Math.random() * 2) * s, C('#c45cff'));
    // Tail.
    prev = q2.copy(bc).addScaledVector(F, -15 * s);
    for (let i = 0; i < 10; i++) {
      const w = (4.6 - i * 0.28) * s;
      const c = q3.copy(prev).addScaledVector(F, -4.6 * s).addScaledVector(Z, Math.sin(t * 2.2 - i * 0.5) * 0.9 * s).addScaledVector(Y, perched ? -0.6 * s : 0);
      box(this, b, c, F, Y, Z, 4.8 * s, w, w, black);
      if (i % 2 === 0) box(this, b, q4.copy(c).addScaledVector(Y, w / 2 + 0.8 * s), F, Y, Z, 1.6 * s, 1.6 * s, 1.2 * s, plate);
      prev.copy(c);
    }
    // Wings: a bone and a membrane on each side, beating in flight and folded when perched; team-coloured claws.
    const flap = perched ? -0.9 : swoop ? 0.15 + Math.sin(t * 9) * 0.25 : Math.sin(t * 3.2 + u.id) * 0.7;
    for (const sd of [-1, 1]) {
      const root = q2.copy(bc).addScaledVector(F, 6 * s).addScaledVector(Y, 5 * s).addScaledVector(Z, sd * 7 * s);
      const d1 = q3.copy(Z).multiplyScalar(sd * Math.cos(flap)).addScaledVector(Y, Math.sin(flap)).normalize();
      const elbow = q4.copy(root).addScaledVector(d1, 28 * s);
      const fold = perched ? -1.6 : flap * 0.6;
      const d2 = q5.copy(Z).multiplyScalar(sd * Math.cos(flap + fold)).addScaledVector(Y, Math.sin(flap + fold)).addScaledVector(F, perched ? -0.6 : -0.15).normalize();
      const tip = q6.copy(elbow).addScaledVector(d2, 26 * s);
      bar(this, b, root, elbow, F, 2.4 * s, 2.4 * s, black);
      bar(this, b, elbow, tip, F, 1.8 * s, 1.8 * s, black);
      box(this, b, q7.copy(tip).addScaledVector(d2, 1.5 * s), F, Y, Z, 2.4 * s, 2.4 * s, 2.4 * s, col(team.main));
      // Membranes trail behind the bones.
      limbFrame(q8.copy(elbow).sub(root).normalize(), F);
      q9.copy(root).add(elbow).multiplyScalar(0.5).addScaledVector(F, -14 * s);
      this.axes(b, q9, LX, LY, LZ, 0.5 * s, 28 * s, 28 * s, col('#2e2b36'));
      limbFrame(q8.copy(tip).sub(elbow).normalize(), F);
      q9.copy(elbow).add(tip).multiplyScalar(0.5).addScaledVector(F, -11 * s);
      this.axes(b, q9, LX, LY, LZ, 0.5 * s, 26 * s, 22 * s, col('#2e2b36'));
    }
    // Legs: standing when perched, tucked up in flight.
    for (let i = 0; i < 4; i++) {
      const fb = i < 2 ? 1 : -1, sd = i % 2 ? 1 : -1;
      const hipP = q2.copy(bc).addScaledVector(F, fb * 10 * s).addScaledVector(Z, sd * 6 * s).addScaledVector(Y, -4 * s);
      if (perched) {
        const foot = q3.set(hipP.x + F.x * fb * 2 * s, groundH(hipP.x, hipP.z), hipP.z + F.z * fb * 2 * s);
        bar(this, b, hipP, foot, Z, 4 * s, 4 * s, black);
        box(this, b, q4.copy(foot).addScaledVector(F, 2 * s).addScaledVector(Y, 1 * s), F, Y, Z, 6 * s, 2 * s, 4.4 * s, col('#202020'));
      } else limb(this, b, hipP, q3.copy(F).multiplyScalar(-0.8).addScaledVector(Y, -0.6).normalize(), Z, 10 * s, 3.6 * s, 3.6 * s, 0, black);
    }
    marks(this, u, q4.copy(HC).addScaledVector(_Y, 10 * s), S);
  };

  // ---------- End crystals ----------
  BODIES.mc_crystal = function (u, f, up, r, S, team, col0) {
    const col = deathCol(this, u, col0);
    if (!col) return;
    const pe = u.P, t = wtime(), s = S * 1.8, b = BOX(this);
    const A = q1.set(pe.x, pe.y - 25.4 * S, pe.z);
    box(this, b, q2.copy(A).addScaledVector(_Y, 1.5 * s), _X, _Y, _Z, 12 * s, 3 * s, 12 * s, col('#2e2e2e'));
    box(this, b, q2.copy(A).addScaledVector(_Y, 3.1 * s), _X, _Y, _Z, 8 * s, 0.4 * s, 8 * s, col(team.main));
    const c = q2.copy(A).addScaledVector(_Y, (22 + Math.sin(t * 2.2 + u.id) * 4) * s);
    const a1 = t * 1.3, a2 = -t * 1.8;
    const X1 = FX.set(Math.cos(a1), 0.4, Math.sin(a1)).normalize(), Z1 = FZ.set(-Math.sin(a1), 0, Math.cos(a1));
    Z1.addScaledVector(X1, -Z1.dot(X1)).normalize();
    const Y1 = FY.crossVectors(Z1, X1);
    box(this, b, c, X1, Y1, Z1, 5 * s, 5 * s, 5 * s, col('#e86ce0'));
    if (u.alive) this.ball(this.gsph, c, 2.4 * s, C('#ffd0fa'));
    box(this, GLASS(this), c, X1, Y1, Z1, 9 * s, 9 * s, 9 * s, C('#f0d0ff'));
    const X2 = q3.set(Math.cos(a2), -0.3, Math.sin(a2)).normalize(), Z2 = q4.set(-Math.sin(a2), 0, Math.cos(a2));
    Z2.addScaledVector(X2, -Z2.dot(X2)).normalize();
    const Y2 = q5.crossVectors(Z2, X2);
    box(this, GLASS(this), c, X2, Y2, Z2, 12 * s, 12 * s, 12 * s, C('#e8d8ff'));
    marks(this, u, q6.copy(c).addScaledVector(_Y, 10 * s), S);
  };

  // ---------- the Chicken Jockey: a baby zombie riding a chicken ----------
  BODIES.mc_jockey = function (u, f, up, r, S, team, col0) {
    const col = deathCol(this, u, col0);
    if (!col) return;
    const b = BOX(this), pe = u.P, s = S * 2.8, t = wtime(), sp = Math.min(1, speedOf(u) / 60);
    const F = FX.set(u.fx, 0, u.fz).normalize(), Z = FZ.crossVectors(F, _Y);
    const g = groundH(pe.x, pe.z), bob = Math.abs(Math.sin(u.phase * 2)) * 1.2 * s;
    const body = q1.set(pe.x, g + 8.5 * s + bob, pe.z);
    box(this, b, body, F, _Y, Z, 8 * s, 6 * s, 6 * s, col('#f4f4f4'));
    for (const sd of [-1, 1]) {
      const flap = Math.sin(t * 22 + sd) * 0.6 * sp;
      limb(this, b, q2.copy(body).addScaledVector(Z, sd * 3.3 * s).addScaledVector(_Y, 2 * s), q3.copy(_Y).negate().addScaledVector(Z, sd * flap).normalize(), F, 4 * s, 1 * s, 6 * s, 0, col('#e8e8e8'));
      const hip = q2.copy(body).addScaledVector(Z, sd * 1.5 * s).addScaledVector(_Y, -3 * s);
      const sw = Math.sin(u.phase * 2 + (sd > 0 ? PI : 0)) * 0.6 * sp;
      limb(this, b, hip, q3.copy(_Y).negate().addScaledVector(F, sw).normalize(), Z, 5.5 * s + bob, 0.8 * s, 0.8 * s, 0, col('#f4c542'));
    }
    const head = q2.copy(body).addScaledVector(F, 4.5 * s).addScaledVector(_Y, 4 * s);
    box(this, b, head, F, _Y, Z, 3 * s, 6 * s, 4 * s, col('#f4f4f4'));
    box(this, b, q3.copy(head).addScaledVector(F, 2 * s).addScaledVector(_Y, 0.5 * s), F, _Y, Z, 2 * s, 2 * s, 4 * s, col('#f4c542'));
    box(this, b, q3.copy(head).addScaledVector(F, 1.8 * s).addScaledVector(_Y, -1.5 * s), F, _Y, Z, 1 * s, 2 * s, 2 * s, col('#e0393e'));
    for (const sd of [-1, 1]) box(this, b, q3.copy(head).addScaledVector(F, 1.55 * s).addScaledVector(_Y, 1.6 * s).addScaledVector(Z, sd * 1.5 * s), F, _Y, Z, 0.2 * s, 1 * s, 1 * s, col('#111111'));
    // The rider.
    const seat = q4.copy(body).addScaledVector(_Y, 3.4 * s).addScaledVector(F, -0.8 * s);
    const p = person(this, u, f, up, r, S * 0.6, col, Object.assign({}, HUMANS.mc_babyzombie, { at: seat }));
    DRESS.mc_zombie(this, u, f, up, r, S * 0.6, p, team, col);
    marks(this, u, q4.copy(HC).addScaledVector(_Y, 6 * p), S);
  };

  // ---------- burning, withering, poisoned: on anyone ----------
  OVERLAYS.push(function (u, f, up, r, S) {
    if (!u.alive || u.vanished || !(u.mcFire > 0 || u.mcWither > 0 || u.mcPoison > 0)) return;
    const B = u.body.pts, pe = B[J.PELVIS], hd = B[J.HEAD];
    const h = Math.max(10 * S, hd.y - pe.y + 30 * S);
    if (u.mcFire > 0) for (let i = 0; i < 5; i++) {
      const c = q1.set(pe.x + (Math.random() - 0.5) * 16 * S, pe.y - 22 * S + Math.random() * h, pe.z + (Math.random() - 0.5) * 16 * S);
      this.ball(this.gsph, c, (2 + Math.random() * 2.5) * S, C(Math.random() < 0.5 ? '#ffb030' : '#ff6a1a'));
    }
    if (u.mcWither > 0) for (let i = 0; i < 3; i++) {
      const c = q1.set(pe.x + (Math.random() - 0.5) * 18 * S, pe.y - 10 * S + Math.random() * h, pe.z + (Math.random() - 0.5) * 18 * S);
      this.ball(this.puff, c, (2 + Math.random() * 2) * S, C('#1d1a1a'));
    }
    if (u.mcPoison > 0 && Math.random() < 0.7) {
      const c = q1.set(pe.x + (Math.random() - 0.5) * 16 * S, pe.y + Math.random() * h * 0.7, pe.z + (Math.random() - 0.5) * 16 * S);
      this.ball(this.gsph, c, (1 + Math.random()) * S, C('#7ad04a'));
    }
  });

  // ---------- projectiles ----------
  const arrowPaint = (len, shaft, head) => function (p, nx, ny, nz) {
    const d = q1.set(nx, ny, nz);
    if (p.stuck && p.mcDir) d.copy(p.mcDir); else if (!p.stuck) (p.mcDir || (p.mcDir = V())).copy(d);
    const tail = q2.copy(p).addScaledVector(d, -len);
    this.seg(this.cyl, tail, p, 0.55, C(shaft));
    this.spike(q3.copy(p).addScaledVector(d, -1.2), d, 1.1, 3, C(head));
    const s = q4.crossVectors(d, _Y);
    if (s.lengthSq() < 1e-4) s.set(1, 0, 0);
    s.normalize();
    limb(this, BOX(this), q5.copy(tail).addScaledVector(d, 3.5), q6.copy(d).negate(), s, 3.5, 2.6, 0.3, 0, C('#eeeeee'));
    if (p.mcFlame && !p.stuck) this.ball(this.gsph, q5.copy(p).addScaledVector(d, -len * 0.3), 2 + Math.random() * 1.5, C(Math.random() < 0.5 ? '#ffb030' : '#ff6a1a'));
  };
  PROJ_PAINT.mc_arrow = arrowPaint(16, '#6b4a2f', '#8a8a8a');
  PROJ_PAINT.mc_bolt = arrowPaint(11, '#3d2f22', '#5a5a5a');
  PROJ_PAINT.mc_snowball = function (p) { this.ball(this.sph, p, 2.6, C('#ffffff')); };
  const POTION = { harm: '#5a1a2a', heal: '#f0365a', slow: '#5a6c81', poison: '#4e9331' };
  PROJ_PAINT.mc_potion = function (p) {
    const hex = POTION[p.mcKind] || '#7a3aa0', a = wtime() * 9;
    this.ball(this.sph, p, 3, C(hex));
    this.seg(this.cyl, p, q1.set(p.x + Math.cos(a) * 4, p.y + Math.sin(a) * 4, p.z), 1, C('#d8e8f0'));
  };
  PROJ_PAINT.mc_pearl = function (p) {
    this.ball(this.sph, p, 2.6, C('#0d5c4a'));
    this.ball(this.gsph, p, 1.4, C('#3fe0b0'));
  };
  PROJ_PAINT.mc_ghastball = function (p) {
    const a = wtime() * 5, X = FX.set(Math.cos(a), 0, Math.sin(a)), Z = FZ.set(-Math.sin(a), 0, Math.cos(a));
    this.axes(BOX(this), p, X, _Y, Z, 9, 9, 9, C('#4a1e0e'));
    this.ball(this.gsph, p, 7 + Math.random() * 2, C(p.mcReturned ? '#ffe08a' : '#ff8a2a'));
    if (Math.random() < 0.5) this.ball(this.puff, q1.set(p.x - p.vx * 0.03, p.y - p.vy * 0.03, p.z - p.vz * 0.03), 5, C('#6a6a6a'));
  };
  PROJ_PAINT.mc_blazeball = function (p) {
    const a = wtime() * 8, X = FX.set(Math.cos(a), 0, Math.sin(a)), Z = FZ.set(-Math.sin(a), 0, Math.cos(a));
    this.axes(BOX(this), p, X, _Y, Z, 4, 4, 4, C('#ff8a1a'));
    this.ball(this.gsph, p, 3 + Math.random(), C('#ffd060'));
  };
  const skullPaint = (hex, size, eye) => function (p, nx, ny, nz) {
    const X = FX.set(nx, 0, nz); if (X.lengthSq() < 1e-4) X.set(1, 0, 0); X.normalize();
    const Z = FZ.crossVectors(X, _Y);
    this.axes(BOX(this), p, X, _Y, Z, size, size, size, C(hex));
    for (const s of [-1, 1]) this.axes(BOX(this), q1.copy(p).addScaledVector(X, size / 2 + 0.1).addScaledVector(Z, s * size * 0.22).addScaledVector(_Y, size * 0.08), X, _Y, Z, 0.3, size * 0.22, size * 0.22, C(eye));
  };
  PROJ_PAINT.mc_skull = skullPaint('#2e2e2e', 7, '#0a0a0a');
  PROJ_PAINT.mc_blueskull = skullPaint('#3a6fd9', 9, '#0a1a3a');
  PROJ_PAINT.mc_dragonball = function (p) {
    this.ball(this.gsph, p, 6 + Math.random() * 2, C('#c45cff'));
    this.ball(this.puff, q1.set(p.x - p.vx * 0.04, p.y - p.vy * 0.04, p.z - p.vz * 0.04), 7, C('#ff9cf5'));
  };

  // ---------- effects ----------
  FX_PAINT.mc_tp = function (fx) {
    const k = fx.life / fx.max;
    for (let i = 0; i < 6; i++) this.ball(this.gsph, q1.set(fx.x + (Math.random() - 0.5) * 20 * fx.s, fx.y + Math.random() * 70 * fx.s, fx.z + (Math.random() - 0.5) * 20 * fx.s), (1 + k * 1.5) * fx.s, C(Math.random() < 0.5 ? '#cc66ff' : '#f0c8ff'));
  };
  FX_PAINT.mc_splash = function (fx) {
    const k = 1 - fx.life / fx.max, hex = POTION[fx.potion] || '#7a3aa0';
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12, R0 = 8 + k * 44;
      this.ball(this.gsph, q1.set(fx.x + Math.cos(a) * R0, fx.y + 4 + Math.sin(k * PI) * 10, fx.z + Math.sin(a) * R0), 2.4 * (1 - k) + 0.6, C(hex));
    }
  };
  // Scorch marks and craters: flat dark pixels on the ground.
  const patch = (P, fx, hexA, hexB) => {
    const k = Math.min(1, fx.life / fx.max * 3), b = BOX(P);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.39 + fx.x * 0.01, d = (i % 3) * fx.r * 0.32;
      P.axes(b, q1.set(fx.x + Math.cos(a) * d, fx.y + 0.4, fx.z + Math.sin(a) * d), _X, _Y, _Z, fx.r * 0.5 * k, 0.6, fx.r * 0.5 * k, C(i % 2 ? hexA : hexB));
    }
  };
  FX_PAINT.mc_scorch = function (fx) { patch(this, fx, '#2a2420', '#3a2a22'); };
  FX_PAINT.mc_crater = function (fx) { patch(this, fx, '#5a4430', '#3f3024'); };
  FX_PAINT.mc_snow = function (fx) {
    const k = Math.min(1, fx.life / fx.max * 2);
    this.axes(BOX(this), q1.set(fx.x, fx.y + 0.5, fx.z), _X, _Y, _Z, 18 * k, 1, 18 * k, C('#f4f8fb'));
  };
  FX_PAINT.mc_cloud = function (fx) {
    const k = Math.min(1, fx.life / 1.2);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + wtime() * 0.4, d = (i % 3 + 0.5) * fx.r * 0.3;
      this.ball(this.puff, q1.set(fx.x + Math.cos(a) * d, fx.y + 6 + (i % 2) * 6, fx.z + Math.sin(a) * d), fx.r * 0.35 * k, C(i % 2 ? '#b45cff' : '#e08aff'));
    }
    if (Math.random() < 0.5) this.ball(this.gsph, q1.set(fx.x + (Math.random() - 0.5) * fx.r * 1.6, fx.y + Math.random() * 20, fx.z + (Math.random() - 0.5) * fx.r * 1.6), 1.4, C('#ffc8ff'));
  };
  FX_PAINT.mc_fang = function (fx) {
    const k = 1 - fx.life / fx.max, rise = Math.sin(Math.min(1, k * 1.6) * PI) * 14, shut = k < 0.3 ? 0.9 - k * 3 : 0;
    const X = FX.set(Math.cos(fx.a), 0, Math.sin(fx.a)), Z = FZ.crossVectors(X, _Y), b = BOX(this);
    if (rise < 0.5) return;
    for (const s of [-1, 1]) {
      const dir = q2.copy(_Y).addScaledVector(Z, s * shut).normalize();
      limb(this, b, q1.set(fx.x + Z.x * s * 3, fx.y - 14 + rise, fx.z + Z.z * s * 3), dir, Z, 16, 3, 8, 0, C('#8a8f87'));
      limb(this, b, q3.copy(q1).addScaledVector(dir, 13).addScaledVector(Z, -s * 1.8), dir, Z, 3, 1, 7, 0, C('#f0f0e0'));
    }
  };
  FX_PAINT.mc_crit = function (fx) {
    const k = 1 - fx.life / fx.max;
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785, R0 = 6 + k * 18;
      this.axes(GLOW(this), q1.set(fx.x + Math.cos(a) * R0, fx.y + Math.sin(a) * R0 * 0.6 + 6, fx.z + Math.sin(a + 1) * R0 * 0.5), _X, _Y, _Z, 1.6, 1.6, 1.6, C(i % 2 ? '#ffffff' : '#c8d0ff'));
    }
  };
  FX_PAINT.mc_sweep = function (fx) {
    const u = fx.u, k = 1 - fx.life / fx.max, c = u.body.pts[J.CHEST];
    for (let i = 0; i < 7; i++) {
      const a = -1.1 + (i / 6) * 2.2 * Math.min(1, k * 2), dx = u.fx * Math.cos(a) - u.fz * Math.sin(a), dz = u.fz * Math.cos(a) + u.fx * Math.sin(a);
      this.axes(GLOW(this), q1.set(c.x + dx * 30 * u.S, c.y - 4 * u.S, c.z + dz * 30 * u.S), _X, _Y, _Z, 3 * u.S, 1 * u.S, 3 * u.S, C('#f4f4f4'));
    }
  };
  FX_PAINT.mc_totem = function (fx) {
    const u = fx.u, k = 1 - fx.life / fx.max, h = u.body.pts[J.HEAD], S = u.S;
    const c = q1.set(h.x, h.y + (8 + k * 30) * S, h.z), b = BOX(this);
    this.axes(b, c, _X, _Y, _Z, 6 * S, 8 * S, 6 * S, C('#f4d03f'));
    this.axes(b, q2.copy(c).addScaledVector(_Y, -7 * S), _X, _Y, _Z, 4 * S, 6 * S, 8 * S, C('#e8b830'));
    for (const s of [-1, 1]) this.axes(GLOW(this), q2.copy(c).addScaledVector(_Z, s * 1.5 * S).addScaledVector(_X, 3.1 * S), _X, _Y, _Z, 0.4 * S, 1.2 * S, 1.2 * S, C('#5aff5a'));
  };
  FX_PAINT.mc_feathers = function (fx) {
    const k = 1 - fx.life / fx.max;
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05;
      this.axes(BOX(this), q1.set(fx.x + Math.cos(a) * (6 + k * 20), fx.y + 10 - k * 18 + Math.sin(k * 9 + i) * 3, fx.z + Math.sin(a) * (6 + k * 20)), _X, _Y, _Z, 2.4, 0.4, 1.4, C('#ffffff'));
    }
  };
  FX_PAINT.mc_beam = function (fx) {
    const a = fx.a, d = fx.b;
    if (!a.alive || !d.alive) return;
    const c = q1.set(a.P.x, a.P.y - 25.4 * a.S + 39.6 * a.S, a.P.z), e = d.body.pts[J.CHEST];
    this.seg(this.gcyl, c, e, 1.2 + Math.random() * 0.6, C('#ffc8ff'));
  };
  FX_PAINT.mc_wololo = function (fx) {
    const e = fx.b;
    if (!e.alive) return;
    const c = e.body.pts[J.HEAD];
    for (let i = 0; i < 4; i++) this.ball(this.gsph, q1.set(c.x + (Math.random() - 0.5) * 16, c.y + Math.random() * 16, c.z + (Math.random() - 0.5) * 16), 1.4, C(Math.random() < 0.5 ? '#ff5555' : '#ffa0a0'));
  };
  FX_PAINT.mc_poppy = function (fx) {
    const u = fx.u;
    if (!u.alive) return;
    const h = HAND[1].copy(u.body.pts[J.RHAND]), S = u.S;
    this.seg(this.cyl, h, q1.copy(h).addScaledVector(_Y, 6 * S), 0.4 * S, C('#3f8a2a'));
    this.axes(BOX(this), q1.copy(h).addScaledVector(_Y, 7 * S), _X, _Y, _Z, 3 * S, 2 * S, 3 * S, C('#e02a2a'));
  };
  FX_PAINT.mc_sonicchg = function () {};
  FX_PAINT.mc_sonic = function (fx) {
    const k = 1 - fx.life / fx.max, n = q1.set(fx.dx, 0, fx.dz), X = q2.set(-fx.dz, 0, fx.dx);
    for (let i = 0; i < 10; i++) {
      const d = (i / 10) * fx.len * Math.min(1, k * 2.5);
      const c = q3.set(fx.x + fx.dx * d, fx.y, fx.z + fx.dz * d), s = 8 + i * 1.4;
      this.axes(this.gtorus, c, X, n, _Y, s, s * (1 - k * 0.6), s, C(i % 2 ? '#5fe8ff' : '#c8fbff'));
    }
  };
  FX_PAINT.mc_dark = function (fx) {
    const k = 1 - fx.life / fx.max, R0 = fx.r * Math.min(1, k * 1.5);
    this.axes(this.torus, q1.set(fx.x, fx.y + 2, fx.z), _X, _Y, _Z, R0, R0, R0, C('#0a1418'));
  };
  FX_PAINT.mc_dragondeath = function (fx) {
    const k = 1 - fx.life / fx.max;
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4 + fx.x * 0.01, e = Math.sin(i * 1.7) * 0.6 + 0.2;
      const d = q1.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
      this.seg(this.gcyl, q2.set(fx.x, fx.y, fx.z), q3.set(fx.x + d.x * 200 * k * fx.s, fx.y + d.y * 200 * k * fx.s, fx.z + d.z * 200 * k * fx.s), (2 + 3 * k) * fx.s * 0.3, C(i % 2 ? '#f0d8ff' : '#ffffff'));
    }
  };
  FX_PAINT.mc_netherstar = function (fx) {
    const a = wtime() * 2, c = q1.set(fx.x, fx.y + 10 + Math.sin(wtime() * 3) * 2, fx.z);
    for (let i = 0; i < 4; i++) {
      const X = FX.set(Math.cos(a + i * 0.785), 0, Math.sin(a + i * 0.785)), Z = FZ.crossVectors(X, _Y);
      this.axes(GLOW(this), c, X, _Y, Z, 8, 1.6, 1.6, C('#ffffff'));
    }
  };
})();
