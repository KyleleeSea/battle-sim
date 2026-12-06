'use strict';
// One Piece: the Straw Hat Pirates and the strange people of the Grand Line: Warlords, an Admiral, a god, a warden,
// clowns, okama and zombies. Devil Fruit powers as abilities. Simulation only; paint_onepiece.js draws it all.

(() => {
  // ---------- helpers ----------
  const P_ = (o, ...mix) => Object.assign({ block: 0, weapon: 'none', anim: 0.6, tick: 'op', human: true }, ...mix, o);
  const owned = (u, W, key) => { let n = 0; for (const e of W.units) if (e.alive && e.owner === u && (!key || e.key === key)) n++; return n; };
  const dist = (a, b) => Math.sqrt((a.P.x - b.P.x) ** 2 + (a.P.z - b.P.z) ** 2);
  const canStun = e => !e.t.steadfast && !e.t.colossal;
  const fx = (W, o) => { if (W.fx) W.fx.push(o); };
  // Once-per-battle moves and cooldowns that survive a change of form (Gear Fourth, Heavy Point, a borrowed face).
  const once = (u, k) => !(u.op_used && u.op_used[k]);
  const use = (u, k) => { (u.op_used || (u.op_used = {}))[k] = true; };
  const ready = (u, W, k) => !(u.op_cd && u.op_cd[k] > W.time);
  const cool = (u, W, k, t) => { (u.op_cd || (u.op_cd = {}))[k] = W.time + t; };
  // Is e in front of u (within the cone given by the cosine `c`)?
  const front = (u, e, c) => {
    const dx = e.P.x - u.P.x, dz = e.P.z - u.P.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    return (dx * u.fx + dz * u.fz) / d >= c;
  };
  // Sanji will not kick a lady, whoever she fights for.
  const LADIES = new Set(['grandma', 'witch', 'nicki', 'holmes', 'mikasa', 'annie', 'hange', 'sasha', 'gabi', 'pieck', 'female']);
  const isLady = e => !!(e.t.op_lady || e.t.lady || e.t.female || LADIES.has(e.key));
  // Cutting weapons: Buggy's body comes apart round them.
  const BLADE_RE = /sword|blade|katana|knife|knives|axe|dagger|spear|sabre|saber|scythe|claw|glaive|lance|trident|scissor|hook|halberd|fork/;
  const isBlade = s => !!(s && (s.t.blade || (!s.t.range && BLADE_RE.test(s.t.weapon || ''))));

  // Changes a unit into another form in place, keeping its share of health.
  function morph(u, key, W, frac) {
    const t = TYPES[key], x = u.P.x, z = u.P.z;
    if (u.held) dropVictim(u);
    u.key = key; u.t = t; u.S = t.S;
    u.body = standBody(x, z, u.S, u.fx >= 0 ? 1 : -1, t);
    u.hp = Math.max(1, t.hp * clamp(frac, 0, 1)); u.mass = u.S * u.S * (t.heavy || 1); u.r = 9 * u.S * Math.sqrt(t.fat || 1);
    u.armorHP = t.armorHP || 0; u.armorOff = false; u.skT = null; u.op_dash = null;
    Object.assign(u, { act: 'idle', stun: 0, recover: 0.5, cdT: 0.4, leaping: false, anchored: false, casting: 0 });
  }
  // Venom: damage every half second until it wears off. A stronger dose replaces a weaker one; doses don't stack.
  function poison(e, W, src, secs, dps) {
    if (!e.alive || e.t.colossal) return;
    e.op_psnDps = Math.max(e.op_psn > W.time ? e.op_psnDps : 0, dps);
    e.op_psn = Math.max(e.op_psn || 0, W.time + secs);
    if (e.op_psnOn) return;
    e.op_psnOn = true;
    const tick = () => {
      if (!e.alive || W.time >= e.op_psn) { e.op_psnOn = false; return; }
      hurt(e, e.op_psnDps * 0.5, 0, 0, 0, null, W, src);
      later(W, 0.5, tick);
    };
    later(W, 0.5, tick);
  }
  // Brings a fallen unit back on its feet for `team`.
  function raise(e, W, team, frac) {
    const was = e.home;
    Object.assign(e, { alive: true, hp: e.t.hp * frac, act: 'idle', stun: 0.8, recover: 0, team, home: team, charm: 0, dance: 0, daze: 0, peace: 0, frozen: 0,
      target: null, retarget: 0, anchored: false, casting: 0, leaping: false, vanished: false });
    if (was === team) W.lost[team]--; else W.total[team]++;
  }
  // A blinding light, a bolt or a slash: everyone within R0 of (x, z) gets `then`.
  const around = (u, W, x, z, R0, then) => { for (const e of enemiesNear(u, W, x, z, R0)) then(e, Math.sqrt((e.P.x - x) ** 2 + (e.P.z - z) ** 2) || 1); };
  function dash(u, W, T, d, o) {
    const dx = (T.P.x - u.P.x) / d, dz = (T.P.z - u.P.z) / d;
    u.op_dash = { t: (d + (o.over || 60)) / o.sp, sp: o.sp, x: dx, z: dz, hit: [], cut: [], o };
    SFX.play('whoosh');
  }
  // Somewhere to walk to that isn't a unit: Zoro heading the wrong way, Usopp running off.
  const phantom = (x, y, z) => { const P = { x, y, z, px: x, py: y, pz: z }; return { alive: true, r: 0, S: 1, t: {}, P, body: { pts: [P, P, P, P, P, P, P, P, P, P, P] } }; };
  // A rubber man is not hurt by much: punches, bullets and above all lightning.
  const RUBBER_STYLES = new Set(['punch', 'shove', 'pounce', 'barrage', 'hoops', 'gun', 'grab']);

  // ---------- projectiles ----------
  Object.assign(PROJ, {
    op_pellet: { speed: 700, g: 0.8, r: 2, life: 4 },
    op_firebird: { speed: 520, g: 0.3, r: 6, life: 3 },
    op_tabasco: { speed: 560, g: 1, r: 4, life: 4 },
    op_slash: { speed: 720, g: 0, r: 11, life: 0.75 },
    op_buggyhand: { speed: 560, g: 0.15, r: 4, life: 1.2 },
    op_buggyball: { speed: 640, g: 1, r: 10, life: 6 },
    op_bat: { speed: 380, g: 0, r: 4, life: 2.6 },
    op_minihollow: { speed: 360, g: 0, r: 5, life: 2 },
    op_negative: { speed: 330, g: 0, r: 7, life: 3 },
    op_hydra: { speed: 440, g: 0.35, r: 8, life: 3 },
    op_chloro: { speed: 430, g: 1, r: 7, life: 5 },
    op_light: { speed: 2600, g: 0, r: 2, life: 0.5 },
    op_lightshot: { speed: 1300, g: 0, r: 3, life: 1.2 },
    op_shell: { speed: 900, g: 0.45, r: 5, life: 5 },
  });
  Object.assign(SPREAD, { op_pellet: 0.04, op_firebird: 0.03, op_tabasco: 0.05, op_slash: 0, op_buggyhand: 0.03, op_buggyball: 0.02, op_bat: 0.1,
    op_minihollow: 0.03, op_negative: 0, op_hydra: 0.05, op_chloro: 0.04, op_light: 0.01, op_lightshot: 0.02, op_shell: 0.02 });
  const plainHit = (p, e, W, nx, ny, nz, from) => {
    const r = hurt(e, p.dmg * RR(0.85, 1.15), nx * p.knock, 40 + p.knock * 0.2, nz * p.knock, from, W, p.owner);
    if (r === DODGED) return false;
    p.dead = true;
    return true;
  };
  const splash = (p, W, y, R0, then) => {
    for (const e of W.units) {
      if (!e.alive || e.team === p.team || e.burrow) continue;
      const dx = e.P.x - p.x, dz = e.P.z - p.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
      if (d > R0 + e.r || Math.abs(e.P.y - y) > 60 * e.S + 30) continue;
      then(e, dx / d, dz / d, d);
    }
  };
  // Homing: turn the velocity a little toward the target's chest every step.
  const home = (p, k) => {
    const T = p.target;
    if (!T || !T.alive) return;
    const c = T.body.pts[J.CHEST], dx = c.x - p.x, dy = c.y - p.y, dz = c.z - p.z, L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    const sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz) || 1;
    p.vx += (dx / L * sp - p.vx) * k; p.vy += (dy / L * sp - p.vy) * k; p.vz += (dz / L * sp - p.vz) * k;
  };
  PROJ_HOOKS.op_pellet = { hit: plainHit, ground(p, W, y) { p.dead = true; puff(W, p.x, y, p.z, 2, '#cdbb98', 30, 3); } };
  PROJ_HOOKS.op_light = { hit: plainHit, ground(p, W, y) { p.dead = true; glowBits(W, p.x, y + 2, p.z, 3, ['#fff3a0', '#ffffff'], 30, 2); } };
  // Fire Bird Star: a bird of flame that bursts on whatever it reaches.
  const fireBurst = (p, W, y) => {
    p.dead = true;
    splash(p, W, y, 50, (e, nx, nz, d) => { const f = 1 - d / (50 + e.r) * 0.5; hurt(e, p.dmg * f, nx * p.knock * f, p.knock * 0.5 * f, nz * p.knock * f, null, W, p.owner); });
    for (let i = 0; i < 14; i++) flame(W, p.x + rand(-20, 20), y + rand(0, 20), p.z + rand(-20, 20));
    W.flashes.push({ x: p.x, y: Math.max(y, 4), z: p.z, life: 0.3, max: 0.3, r: 50 });
    SFX.play('boom');
  };
  PROJ_HOOKS.op_firebird = { tick(p, W) { flame(W, p.x, p.y, p.z); }, hit(p, e, W) { fireBurst(p, W, p.y); return true; }, ground(p, W, y) { fireBurst(p, W, y); } };
  // Tabasco Star: eyes burning, nobody can see to fight.
  const tabasco = (p, W, y) => {
    p.dead = true;
    splash(p, W, y, 38, e => {
      hurt(e, p.dmg, 0, 40, 0, null, W, p.owner);
      if (e.alive && canStun(e)) { e.stun = Math.max(e.stun, p.dur || 2); e.act = 'idle'; e.op_tears = W.time + (p.dur || 2); }
    });
    puff(W, p.x, y + 4, p.z, 10, '#e8402a', 60, 6);
    if (W.callouts) W.callouts.push({ x: p.x, y: y + 50, z: p.z, life: 1, max: 1, text: 'HOT!! HOT!!', color: '#ff7a4a' });
    SFX.play('splat');
  };
  PROJ_HOOKS.op_tabasco = { hit(p, e, W) { tabasco(p, W, p.y); return true; }, ground(p, W, y) { tabasco(p, W, y); } };
  // A flying slash: through everyone in the line.
  PROJ_HOOKS.op_slash = {
    hit(p, e, W, nx, ny, nz, from) { hurt(e, p.dmg, nx * p.knock, 80, nz * p.knock, from, W, p.owner); p.dmg *= 0.7; return false; },
    ground(p) { p.dead = true; },
  };
  PROJ_HOOKS.op_buggyhand = { hit: plainHit, ground(p, W, y) { p.dead = true; puff(W, p.x, y, p.z, 3, '#f4efe4', 30, 3); } };
  const buggyBall = (p, W, y) => {
    p.dead = true;
    explode(W, p.x, Math.max(y, 4), p.z, p.dmg, p.knock, 95, p.owner, 0, true);
    puff(W, p.x, y + 10, p.z, 16, '#3a3440', 140, 12);
    W.shake = Math.max(W.shake, 12);
  };
  PROJ_HOOKS.op_buggyball = { hit(p, e, W) { buggyBall(p, W, p.y); return true; }, ground(p, W, y) { buggyBall(p, W, y); } };
  PROJ_HOOKS.op_bat = {
    tick(p) { home(p, 0.09); },
    hit(p, e, W, nx, ny, nz, from) { hurt(e, p.dmg, nx * p.knock, 40, nz * p.knock, from, W, p.owner); p.dead = true; puff(W, p.x, p.y, p.z, 3, '#2a2236', 40, 4); return true; },
    ground(p, W, y) { p.dead = true; puff(W, p.x, y, p.z, 3, '#2a2236', 40, 4); },
  };
  const hollowPop = (p, W, y) => {
    p.dead = true;
    splash(p, W, y, 34, (e, nx, nz) => hurt(e, p.dmg, nx * p.knock, p.knock * 0.4, nz * p.knock, null, W, p.owner));
    glowBits(W, p.x, y, p.z, 8, ['#ffffff', '#f4c6e8'], 60, 3);
    puff(W, p.x, y, p.z, 5, '#f4f0ff', 50, 5);
    SFX.play('poof');
  };
  PROJ_HOOKS.op_minihollow = { tick(p) { home(p, 0.04); }, hit(p, e, W) { hollowPop(p, W, p.y); return true; }, ground(p, W, y) { hollowPop(p, W, y); } };
  // Negative Hollow: a ghost passes through you and you lose the will to fight.
  function despair(e, W, src, dur) {
    if (e.key === 'op_usopp') { callout(W, e, 'I WAS ALREADY NEGATIVE!', '#9fe8ff'); return; }
    if (!canStun(e) || e.t.body) { hurt(e, 20, 0, 0, 0, null, W, src); return; }
    if (e.op_despair > W.time - 3) return;   // just got over it: a few seconds' grace
    e.stun = Math.max(e.stun, dur); e.act = 'idle'; e.casting = 0;
    e.op_despair = W.time + dur;
    callout(W, e, 'I\'M SORRY I WAS BORN...', '#c9b0ff');
  }
  PROJ_HOOKS.op_negative = {
    tick(p) { home(p, 0.12); },
    hit(p, e, W) { despair(e, W, p.owner, p.dur || 3); p.dead = true; glowBits(W, p.x, p.y, p.z, 8, ['#ffffff', '#c9b0ff'], 40, 3); SFX.play('op_ghost'); return true; },
    ground(p) { p.dead = true; },
  };
  // Magellan's venom.
  PROJ_HOOKS.op_hydra = {
    tick(p, W) { home(p, 0.05); if (Math.random() < 0.5) W.parts.push({ kind: 'glow', x: p.x, y: p.y, z: p.z, vx: 0, vy: 6, vz: 0, life: 0.4, max: 0.4, size: 3, color: '#b05ad8' }); },
    hit(p, e, W, nx, ny, nz, from) {
      hurt(e, p.dmg, nx * p.knock, 60, nz * p.knock, from, W, p.owner);
      poison(e, W, p.owner, 5, 10);
      splash(p, W, p.y, 32, o => { if (o !== e) poison(o, W, p.owner, 3, 8); });
      p.dead = true; puff(W, p.x, p.y, p.z, 6, '#8a3ab0', 50, 5); SFX.play('op_venom');
      return true;
    },
    ground(p, W, y) { p.dead = true; splash(p, W, y, 36, o => poison(o, W, p.owner, 3, 8)); puff(W, p.x, y + 2, p.z, 6, '#8a3ab0', 50, 5); },
  };
  function gasCloud(W, x, z, src, s) {
    const y = groundH(x, z), R0 = s.r || 75, n = Math.round((s.dur || 5) / 0.5);
    fx(W, { kind: 'op_gas', x, y, z, r: R0, life: s.dur || 5, max: s.dur || 5 });
    for (let k = 1; k <= n; k++) later(W, k * 0.5, () => {
      for (const e of W.units) {
        if (!e.alive || e.team === src.team || e.burrow) continue;
        if ((e.P.x - x) ** 2 + (e.P.z - z) ** 2 > (R0 + e.r) ** 2) continue;
        hurt(e, s.dmg || 6, 0, 0, 0, null, W, src);
        poison(e, W, src, 3, 10);
      }
    });
    SFX.play('op_venom');
  }
  PROJ_HOOKS.op_chloro = {
    hit(p, e, W) { p.dead = true; gasCloud(W, p.x, p.z, p.owner, p.s); return true; },
    ground(p, W) { p.dead = true; gasCloud(W, p.x, p.z, p.owner, p.s); },
  };
  // Kizaru's light: tiny bursts wherever it lands.
  const lightBurst = (p, W, y) => {
    p.dead = true;
    splash(p, W, y, 28, (e, nx, nz, d) => hurt(e, p.dmg * (1 - d / (28 + e.r) * 0.4), nx * p.knock, p.knock * 0.5, nz * p.knock, null, W, p.owner));
    glowBits(W, p.x, Math.max(y, 3), p.z, 6, ['#fff3a0', '#ffffff', '#ffd84a'], 70, 3);
    W.flashes.push({ x: p.x, y: Math.max(y, 4), z: p.z, life: 0.2, max: 0.2, r: 30 });
  };
  PROJ_HOOKS.op_lightshot = { hit(p, e, W) { lightBurst(p, W, p.y); return true; }, ground(p, W, y) { lightBurst(p, W, y); } };
  PROJ_HOOKS.op_shell = {
    hit(p, e, W) { p.dead = true; explode(W, p.x, p.y, p.z, p.dmg, p.knock, 55, p.owner, 0, true); return true; },
    ground(p, W, y) { p.dead = true; explode(W, p.x, y, p.z, p.dmg, p.knock, 55, p.owner, 0, true); },
  };

  // ---------- hurt hooks ----------
  HURT_HOOKS.op_rubber = (e, dmg, from, W, src, flags) => {
    if (!src || (flags & BLAST)) return dmg;
    if (src.key === 'op_enel' || src.key === 'storm' || (src.t.chain && src.t.style === 'cast')) {
      // Rubber doesn't conduct: no damage, and the jolt is undone on his next step.
      if (!e.op_unshock) e.op_unshock = e.body.pts.map(p => [p.x - p.px, p.y - p.py, p.z - p.pz]);
      if (!(e.op_rubT > W.time)) { e.op_rubT = W.time + 3; callout(W, e, 'RUBBER! IT TICKLES!', '#ffd23a'); }
      if (src.key === 'op_enel' && !src.op_shocked) { src.op_shocked = true; callout(W, src, 'IMPOSSIBLE!?', '#7fd6ff'); }
      return 0;
    }
    if (RUBBER_STYLES.has(src.t.style)) { if (R() < 0.15) fx(W, { kind: 'op_boing', T: e, life: 0.4, max: 0.4 }); return dmg * 0.4; }
    return dmg;
  };
  HURT_HOOKS.op_buggy = (e, dmg, from, W, src, flags) => {
    if (flags & BLAST) return dmg;
    if (e.op_festT > 0) return 0;
    if (isBlade(src)) {
      e.op_split = W.time;
      if (!(e.op_chopT > W.time)) { e.op_chopT = W.time + 2.5; callout(W, e, 'CHOP-CHOP! NO EFFECT!', '#ff8a8a'); }
      return 0;
    }
    return dmg;
  };
  // Foxy sulks, then cheers right up.
  HURT_HOOKS.op_foxy = (e, dmg, from, W) => {
    if (dmg >= 18 && e.alive && !(e.op_sulk > W.time - 6) && R() < 0.3) {
      e.op_sulk = W.time; e.stun = Math.max(e.stun, 1.3); e.act = 'idle';
      callout(W, e, 'DEPRESSED...', '#9a9ab8');
      later(W, 1.4, () => { if (e.alive) callout(W, e, 'I\'M OVER IT!', '#ffd23a'); });
    }
    return dmg;
  };
  // Absalom flickers into view for a moment when something hits him.
  HURT_HOOKS.op_absalom = (e, dmg) => { e.op_visT = Math.max(e.op_visT || 0, 0.7); return dmg; };

  // ---------- poses ----------
  Object.assign(CAST_POSES, {
    op_gatling: (u, k, t) => dsin(t * 38 + u.phase) > 0 ? { r: [24, 3, 4, 1, 0.05, 0], l: [4, 0, -6, 0.3, 0, 0] } : { r: [4, 0, 6, 0.3, 0, 0], l: [24, 3, -4, 1, 0.05, 0] },
    op_coil: () => ({ r: [-10, 4, 9, -1, 0.1, 0.2], l: [12, 3, -5, 1, 0.1, 0] }),
    op_three: () => ({ r: [14, 3, 3, 1, 0.15, -0.3], l: [14, 3, -3, 1, 0.15, 0.3] }),
    op_pockets: () => ({ r: [-1, -10, 7, -0.2, -1, 0], l: [-1, -10, -7, -0.2, -1, 0] }),
    op_violin: (u, k, t) => ({ r: [10, 4 + dsin(t * 6) * 2, 6, 0.4, 0.2, -1], l: [6, 10, -3, 0.3, 0.6, 0.7] }),
    op_wink: () => ({ r: [6, 15, 3, 0.2, 1, -0.4], l: [8, -6, -6, 0.6, -0.5, 0] }),
    op_mane: () => ({ r: [7, 13, 3, 0.3, 1, -0.2], l: [4, 16, -7, 0.1, 1, 0] }),
  });

  // ---------- ongoing effects ----------
  TICKS.op = (u, W, active, T) => {
    TICKS.aot(u, W, active);
    if (u.op_unshock) {
      const v = u.op_unshock;
      u.op_unshock = null;
      if (u.body.pts.length === v.length) u.body.pts.forEach((p, i) => { p.px = p.x - v[i][0]; p.py = p.y - v[i][1]; p.pz = p.z - v[i][2]; });
    }
    if (!active || !u.alive) return;
    const pel = u.P, pts = u.body.pts;
    // Dashes: Oni Giri, Yahazu Giri, Swan Arabesque.
    const D = u.op_dash;
    if (D) {
      D.t -= DT;
      const sp = D.sp * DT;
      for (const j of [J.PELVIS, J.CHEST, J.HEAD]) { const q = pts[j]; q.px = q.x - D.x * sp; q.pz = q.z - D.z * sp; }
      u.fx = D.x; u.fz = D.z;
      for (const e of enemiesNear(u, W, pel.x, pel.z, (D.o.width || 24) * u.S)) {
        if (D.hit.includes(e.id)) continue;
        D.hit.push(e.id);
        if (D.o.delay) D.cut.push(e);
        else hurt(e, D.o.dmg, D.x * D.o.knock, D.o.knock * 0.4, D.z * D.o.knock, pel, W, u);
        sparks(W, e.P.x, e.body.pts[J.CHEST].y, e.P.z, 4);
      }
      if (D.t <= 0) {
        u.op_dash = null;
        for (const q of pts) { q.px = q.x - (q.x - q.px) * 0.15; q.pz = q.z - (q.z - q.pz) * 0.15; }
        if (D.cut.length) {
          const cut = D.cut, o = D.o;
          if (o.sheath) callout(W, u, '...AND SHEATHE.', '#bfe9ff');
          later(W, o.delay, () => {
            for (const e of cut) {
              if (!e.alive) continue;
              hurt(e, o.dmg, D.x * o.knock, o.knock * 0.5, D.z * o.knock, null, W, u);
              const c = e.body.pts[J.CHEST];
              fx(W, { kind: 'op_cut', x: c.x, y: c.y, z: c.z, fx: D.x, fz: D.z, color: o.color || '#ffffff', life: 0.45, max: 0.45 });
            }
            if (cut.length) SFX.play('op_slash');
          });
        }
      }
    }
    // Zoro got lost: off he goes the wrong way.
    if (u.op_lostT > 0) {
      u.op_lostT -= DT;
      if (u.op_lostT > 0) { u.target = u.op_phantom; u.retarget = 1; u.silenced = 0.05; }
      else { u.target = null; u.retarget = 0; u.op_phantom = null; }
    }
    // Sanji: never a lady. If there's nobody else left to fight, he swoons.
    if (u.t.gentleman && u.target && u.target.alive && isLady(u.target)) {
      let best = null, bd = Infinity;
      for (const e of W.units) {
        if (!e.alive || e.team === u.team || e.burrow || e.hidden || isLady(e)) continue;
        const d2 = (e.P.x - pel.x) ** 2 + (e.P.z - pel.z) ** 2;
        if (d2 < bd) { bd = d2; best = e; }
      }
      if (best) { u.target = best; u.retarget = 0.5; }
      else {
        u.daze = Math.max(u.daze, 0.3);
        if (!(u.op_swoon > W.time)) { u.op_swoon = W.time + 3.5; callout(W, u, 'MELLORINE~!', '#ff8fd0'); }
      }
    }
    // Foxy: blows on someone in slow motion build up, and arrive all at once when the slow wears off.
    if (u.t.momentum) {
      if (u.act === 'attack' && u.fired) {
        const e = u.target;
        if (!u.op_seen && e && e.alive && e.op_noro > W.time && dist(u, e) < u.t.reach * 1.4 + e.r + 10) {
          e.op_stored = (e.op_stored || 0) + u.t.dmg * 1.2;
          if (!e.op_storeOn) {
            e.op_storeOn = true;
            const dx = u.fx, dz = u.fz;
            later(W, e.op_noro - W.time, () => {
              e.op_storeOn = false;
              const dmg = e.op_stored; e.op_stored = 0;
              if (!e.alive || !dmg) return;
              hurt(e, dmg, dx * 700, 450, dz * 700, null, W, u);
              const c = e.body.pts[J.CHEST];
              W.flashes.push({ x: c.x, y: c.y, z: c.z, life: 0.3, max: 0.3, r: 40 });
              callout(W, e, 'IT ALL LANDS AT ONCE!', '#ffb0e0');
              SFX.play('thud');
            });
          }
        }
        u.op_seen = true;
      } else u.op_seen = false;
    }
    // A doctor with nobody left to treat goes after the enemy (and his Rumble Balls).
    if (u.t.heal && !u.target) u.target = nearestEnemy(u, W.units);
    // A cry with the default punch now and then.
    if (u.t.cries && u.act === 'attack' && u.actT < DT / u.t.anim * 1.5 && R() < 0.2) callout(W, u, u.t.cries[Math.floor(R() * u.t.cries.length)], u.t.cryColor);
    // Absalom: invisible except for a moment after he strikes or is struck.
    if (u.t.invisible) {
      if (u.act === 'attack' || u.casting > 0) u.op_visT = 1.4;
      u.op_visT = (u.op_visT || 0) - DT;
      u.hidden = u.op_visT <= 0;
    }
    // Buggy: the Chop-Chop Festival, his pieces flying round.
    if (u.op_festT > 0) {
      u.op_festT -= DT;
      if ((u.op_festTick = (u.op_festTick || 0) - DT) <= 0) {
        u.op_festTick = 0.15;
        for (const e of enemiesNear(u, W, pel.x, pel.z, 85)) {
          const dx = e.P.x - pel.x, dz = e.P.z - pel.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
          hurt(e, u.op_festDmg, dx / d * 120, 60, dz / d * 120, null, W, u);
        }
        SFX.play('hit');
      }
    }
    // Gecko Moria steals the shadows of the fallen and puts them back in their bodies, on his side.
    if (u.t.shadows && (u.op_shT = (u.op_shT || 0) - DT) <= 0) {
      u.op_shT = 0.3;
      let mine = 0;
      for (const e of W.units) if (e.alive && e.owner === u && e.op_zombie) mine++;
      for (const e of W.units) {
        if (mine >= u.t.shadows) break;
        if (e.alive || e.op_shadowed || e.vanished || e.home === u.home || e.t.poof || e.t.colossal || e.S > 2.4 || e.t.cost > 1300 || e.key === 'mystery' || e.key === 'op_mirage') continue;
        if ((e.P.x - pel.x) ** 2 + (e.P.z - pel.z) ** 2 > 320 * 320) continue;
        e.op_shadowed = true; mine++;
        fx(W, { kind: 'op_shadowsteal', a: u, b: e, life: 1.2, max: 1.2 });
        later(W, 1.2, () => {
          if (!u.alive || e.alive || e.vanished) return;
          raise(e, W, u.team, 0.5);
          e.owner = u; e.op_zombie = true;
          const c = e.body.pts[J.CHEST];
          puff(W, c.x, c.y, c.z, 10, '#2a2236', 60, 6);
          callout(W, e, 'SHADOW STOLEN!', '#b090ff');
          SFX.play('op_ghost');
        });
      }
    }
    // Magellan: the Venom Demon's aura, and ten hours a day in the bathroom.
    if (u.op_demon > W.time && (u.op_demTick = (u.op_demTick || 0) - DT) <= 0) {
      u.op_demTick = 0.5;
      for (const e of enemiesNear(u, W, pel.x, pel.z, 120 * u.S * 0.7)) { hurt(e, 8, 0, 0, 0, null, W, u); poison(e, W, u, 3, 10); }
    }
    if (u.t.gut) {
      if (u.op_gutT === undefined) u.op_gutT = 12 + R() * 8;
      if ((u.op_gutT -= DT) <= 0 && u.casting <= 0 && !(u.op_demon > W.time)) {
        u.op_gutT = 20 + R() * 8;
        u.daze = 2.6; u.act = 'idle';
        callout(W, u, '...STOMACH ACHE', '#b8d88a');
      }
    }
  };

  // ---------- the Straw Hats ----------
  // Luffy
  SKILLS.op_gatling = {
    cast(u, W, T, d, s) {
      const n = s.n || 10;
      for (let i = 0; i < n; i++) later(W, 0.1 + i * 0.075, () => {
        if (!u.alive || u.stun > 0) return;
        const pel = u.P, reach = u.t.reach * 1.2;
        const opts = enemiesNear(u, W, pel.x + u.fx * reach * 0.5, pel.z + u.fz * reach * 0.5, reach * 0.6).filter(e => front(u, e, 0.2));
        if (!opts.length) return;
        const e = opts.includes(T) && R() < 0.5 ? T : opts[Math.floor(R() * opts.length)], last = i === n - 1, k = last ? 650 : 70;
        hurt(e, s.dmg * (last ? 3 : 1), u.fx * k, k * 0.4, u.fz * k, pel, W, u);
        if (i % 2) SFX.play('hit');
      });
      SFX.play('op_stretch');
    },
  };
  SKILLS.op_bazooka = {
    cast(u, W, T, d, s) {
      later(W, 0.3, () => {
        if (!u.alive) return;
        const pel = u.P, reach = u.t.reach + 20;
        for (const e of enemiesNear(u, W, pel.x + u.fx * reach * 0.5, pel.z + u.fz * reach * 0.5, reach * 0.55)) {
          if (!front(u, e, 0.3)) continue;
          hurt(e, s.dmg, u.fx * s.knock, s.knock * 0.45, u.fz * s.knock, pel, W, u);
        }
        fx(W, { kind: 'op_palms', u, life: 0.3, max: 0.3 });
        W.shake = Math.max(W.shake, 6);
        SFX.play('thud'); SFX.play('op_stretch');
      });
    },
  };
  SKILLS.op_gear2 = {
    when: u => once(u, 'g2'),
    cast(u, W, T, d, s) {
      use(u, 'g2');
      u.inspired = Math.max(u.inspired, s.dur || 12); u.op_g2 = W.time + (s.dur || 12);
      puff(W, u.P.x, u.body.pts[J.CHEST].y, u.P.z, 12, '#ffb8c8', 60, 6);
      SFX.play('sizzle');
    },
  };
  SKILLS.op_gear4 = {
    when: u => once(u, 'g4'),
    cast(u, W, T, d, s) {
      use(u, 'g4');
      const pre = u.hp / u.t.hp, key = 'op_luffyg4';
      morph(u, key, W, 1);
      puff(W, u.P.x, 40, u.P.z, 24, '#f4f4f4', 140, 12);
      W.shake = Math.max(W.shake, 8);
      SFX.play('op_stretch'); SFX.play('roar');
      later(W, s.dur || 15, () => {
        if (!u.alive || u.key !== key) return;
        morph(u, 'op_luffy', W, pre * (0.5 + 0.5 * u.hp / u.t.hp));
        u.stun = 2.5; u.op_spent = W.time + 6;
        puff(W, u.P.x, 30, u.P.z, 16, '#f4f4f4', 90, 9);
        callout(W, u, '...OUT OF HAKI', '#d8d4cc');
      });
    },
  };
  SKILLS.op_konggun = {
    cast(u, W, T, d, s) {
      later(W, 0.45, () => {
        if (!u.alive || !T.alive) return;
        const dx = T.P.x - u.P.x, dz = T.P.z - u.P.z, dd = Math.sqrt(dx * dx + dz * dz) || 1;
        if (dd > u.t.reach * 1.5 + T.r) return;
        const nx = dx / dd, nz = dz / dd;
        hurt(T, s.dmg, nx * s.knock, s.knock * 0.5, nz * s.knock, u.P, W, u);
        around(u, W, T.P.x, T.P.z, 60, (e, de) => { if (e !== T) hurt(e, s.dmg * 0.4, (e.P.x - T.P.x) / de * 700, 350, (e.P.z - T.P.z) / de * 700, null, W, u); });
        fx(W, { kind: 'op_kong', x: T.P.x, y: T.body.pts[J.CHEST].y, z: T.P.z, fx: nx, fz: nz, life: 0.4, max: 0.4 });
        W.shake = Math.max(W.shake, 12);
        SFX.play('boom');
      });
    },
  };
  // Zoro
  SKILLS.op_onigiri = { cast(u, W, T, d, s) { dash(u, W, T, d, { dmg: s.dmg, knock: 450, delay: 0.18, sp: 950, over: 90, width: 26, color: '#c9ffd8' }); } };
  SKILLS.op_tatsumaki = {
    cast(u, W, T, d, s) {
      fx(W, { kind: 'op_tornado', x: u.P.x, y: groundH(u.P.x, u.P.z), z: u.P.z, r: s.r || 95, color: '#d8f4e0', life: 0.9, max: 0.9 });
      later(W, 0.3, () => {
        if (!u.alive) return;
        around(u, W, u.P.x, u.P.z, s.r || 95, (e, de) => hurt(e, s.dmg, (e.P.x - u.P.x) / de * 180, 950, (e.P.z - u.P.z) / de * 180, null, W, u));
        SFX.play('whoosh'); SFX.play('op_slash');
      });
    },
  };
  SKILLS.op_phoenix = {
    cast(u, W, T, d, s) {
      later(W, 0.3, () => {
        if (!u.alive || !T.alive) return;
        const c = u.body.pts[J.CHEST], dx = T.P.x - u.P.x, dz = T.P.z - u.P.z, dd = Math.sqrt(dx * dx + dz * dz) || 1;
        const p = spawnProj(W, 'op_slash', { x: c.x + dx / dd * 12, y: c.y - 2, z: c.z + dz / dd * 12 }, { x: dx / dd * PROJ.op_slash.speed, y: 0, z: dz / dd * PROJ.op_slash.speed }, u);
        p.dmg = s.dmg; p.knock = 280;
        SFX.play('op_slash');
      });
    },
  };
  SKILLS.op_asura = {
    when: u => once(u, 'asura'),
    cast(u, W, T, d, s) {
      use(u, 'asura');
      u.buff = s.dur || 10; u.op_asura = W.time + (s.dur || 10);
      u.hp = Math.min(u.t.hp, u.hp + u.t.hp * 0.15);
      const c = u.body.pts[J.CHEST];
      glowBits(W, c.x, c.y, c.z, 16, ['#2a2236', '#9fe8c0', '#ffffff'], 60, 4);
      W.shake = Math.max(W.shake, 5);
      SFX.play('roar');
    },
  };
  STARTS.op_zoro = (u, W) => {
    if (R() >= 0.35) return;
    const side = R() < 0.5 ? -1 : 1, back = u.home === 0 ? -1 : 1;
    u.op_lostT = 2.4;
    u.op_phantom = phantom(u.P.x + back * 160, u.P.y, clamp(u.P.z + side * 420, -200, FIELD_Z + 200));
    callout(W, u, '...WHERE AM I?', '#9fe8c0');
  };
  // Sanji
  SKILLS.op_diable = {
    cast(u, W, T, d, s) {
      u.buff = s.dur || 8; u.op_fire = W.time + (s.dur || 8);
      const f = u.body.pts[J.RFOOT];
      for (let i = 0; i < 8; i++) flame(W, f.x, f.y + i * 3, f.z);
      SFX.play('sizzle');
    },
  };
  SKILLS.op_concasse = { cast(u, W, T, d, s) { leap(u, T, d); u.op_heel = W.time + 1; } };
  SKILLS.op_partytable = {
    cast(u, W, T, d, s) {
      for (let k = 1; k <= 3; k++) later(W, k * 0.25, () => {
        if (!u.alive) return;
        around(u, W, u.P.x, u.P.z, s.r || 70, (e, de) => { if (!isLady(e)) hurt(e, s.dmg, (e.P.x - u.P.x) / de * 420, 260, (e.P.z - u.P.z) / de * 420, null, W, u); });
        SFX.play('op_kick');
      });
    },
  };
  // Nami
  SKILLS.op_thunderbolt = {
    cast(u, W, T, d, s) {
      const x = T.P.x, z = T.P.z, g = groundH(x, z), R0 = s.r || 75;
      fx(W, { kind: 'op_cloud', x, y: g + 150, z, r: R0, life: 1.1, max: 1.1 });
      later(W, 0.75, () => {
        if (!u.alive) return;
        W.bolts.push(boltPath({ x, y: g + 150, z }, { x, y: g, z }));
        W.bolts.push(boltPath({ x: x + rand(-20, 20), y: g + 150, z: z + rand(-20, 20) }, { x: x + rand(-30, 30), y: g, z: z + rand(-30, 30) }));
        W.flashes.push({ x, y: g + 20, z, life: 0.35, max: 0.35, r: R0, bolt: true });
        for (const e of W.units) {
          if (!e.alive || e.team === u.team || e.burrow) continue;
          const dx = e.P.x - x, dz = e.P.z - z, dd = Math.sqrt(dx * dx + dz * dz) || 1;
          if (dd > R0 + e.r) continue;
          const rub = e.t.op_rubber ? 0 : 1;
          hurt(e, s.dmg * (1 - dd / (R0 + e.r) * 0.4), dx / dd * 150 * rub, 380 * rub, dz / dd * 150 * rub, null, W, u);
          if (e.alive && canStun(e) && rub) { e.stun = Math.max(e.stun, 1); e.act = 'idle'; }
          sparks(W, e.P.x, e.body.pts[J.CHEST].y, e.P.z, 6);
        }
        SFX.play('op_thunder');
      });
    },
  };
  SKILLS.op_mirage = {
    when: (u, W) => owned(u, W, 'op_mirage') === 0,
    cast(u, W, T, d, s) {
      for (let i = 0; i < (s.n || 3); i++) {
        const a = (i / (s.n || 3)) * TAU + R(), m = spawnUnit(W, 'op_mirage', u.P.x + dcos(a) * 45, clamp(u.P.z + dsin(a) * 45, 20, FIELD_Z - 20), u);
        later(W, 8, () => { if (m.alive) kill(m, W, null); });
      }
      glowBits(W, u.P.x, u.body.pts[J.CHEST].y, u.P.z, 14, ['#ffd8a8', '#ffffff', '#9fd8ff'], 70, 3);
      SFX.play('poof');
    },
  };
  SKILLS.op_cyclone = {
    cast(u, W, T, d, s) {
      fx(W, { kind: 'op_tornado', x: u.P.x, y: groundH(u.P.x, u.P.z), z: u.P.z, r: s.r || 110, color: '#cfe7f5', life: 0.6, max: 0.6 });
      later(W, 0.25, () => {
        if (!u.alive) return;
        around(u, W, u.P.x, u.P.z, s.r || 110, (e, de) => hurt(e, s.dmg, (e.P.x - u.P.x) / de * 850, 380, (e.P.z - u.P.z) / de * 850, null, W, u));
        SFX.play('whoosh');
      });
    },
  };
  // Usopp
  const shoot = (u, W, T, kind, s, delay, hand) => later(W, delay, () => {
    if (!u.alive || !T.alive) return;
    const h = u.body.pts[hand || J.LHAND], from = { x: h.x, y: h.y + 3, z: h.z };
    const P0 = PROJ[kind];
    const p = spawnProj(W, kind, from, jitter(lead(u, T, P0.speed, GRAV * P0.g, false), SPREAD[kind] || 0), u);
    p.dmg = s.dmg; p.knock = s.knock || 300; p.dur = s.dur; p.target = T; p.s = s;
    return p;
  });
  SKILLS.op_firebird = { cast(u, W, T, d, s) { shoot(u, W, T, 'op_firebird', s, 0.35); later(W, 0.35, () => SFX.play('twang')); } };
  SKILLS.op_tabasco = { cast(u, W, T, d, s) { shoot(u, W, T, 'op_tabasco', s, 0.3); later(W, 0.3, () => SFX.play('twang')); } };
  SKILLS.op_disease = {
    when: u => once(u, 'disease'),
    cast(u, W) {
      use(u, 'disease');
      const back = u.home === 0 ? -1 : 1;
      u.op_lostT = 2.5;
      u.op_phantom = phantom(u.P.x + back * 500, u.P.y, u.P.z);
      SFX.play('whoosh');
    },
  };
  // Chopper
  SKILLS.op_rumble = {
    when: (u, W) => ready(u, W, 'rumble') && enemiesNear(u, W, u.P.x, u.P.z, 230).length > 0,
    cast(u, W, T, d, s) {
      cool(u, W, 'rumble', s.cd + (s.dur || 10));
      morph(u, 'op_chopperheavy', W, u.hp / u.t.hp);
      puff(W, u.P.x, 20, u.P.z, 14, '#f4f4f4', 80, 8);
      SFX.play('poof');
      later(W, s.dur || 10, () => {
        if (!u.alive || u.key !== 'op_chopperheavy') return;
        morph(u, 'op_chopper', W, u.hp / u.t.hp);
        puff(W, u.P.x, 20, u.P.z, 12, '#f4f4f4', 70, 7);
        SFX.play('poof');
      });
    },
  };
  SKILLS.op_monster = {
    when: u => once(u, 'monster'),
    cast(u, W, T, d, s) {
      use(u, 'monster');
      morph(u, 'op_choppermonster', W, 1);
      puff(W, u.P.x, 50, u.P.z, 22, '#f4f4f4', 150, 14);
      W.shake = Math.max(W.shake, 10);
      SFX.play('roar');
      later(W, s.dur || 14, () => {
        if (!u.alive || u.key !== 'op_choppermonster') return;
        morph(u, 'op_chopper', W, 0.25);
        u.stun = 3;
        puff(W, u.P.x, 30, u.P.z, 16, '#f4f4f4', 90, 9);
        callout(W, u, '...ZZZ', '#d8d4cc');
      });
    },
  };
  // Monster Point has no control: friend and foe alike get flattened.
  SKILLS.op_rampage = {
    cast(u, W, T, d, s) {
      later(W, 0.35, () => {
        if (!u.alive) return;
        const R0 = s.r || 95;
        for (const e of W.units) {
          if (!e.alive || e === u || e.burrow) continue;
          const dx = e.P.x - u.P.x, dz = e.P.z - u.P.z, dd = Math.sqrt(dx * dx + dz * dz) || 1;
          if (dd > R0 + e.r) continue;
          const ally = e.team === u.team;
          hurt(e, s.dmg * (ally ? 0.35 : 1), dx / dd * 800, 500, dz / dd * 800, null, W, u);
        }
        W.flashes.push({ x: u.P.x, y: 4, z: u.P.z, life: 0.35, max: 0.35, r: R0 });
        W.shake = Math.max(W.shake, 8);
        SFX.play('slam');
      });
    },
  };
  // Brook
  SKILLS.op_yahazu = { cast(u, W, T, d, s) { dash(u, W, T, d, { dmg: s.dmg, knock: 300, delay: 0.9, sp: 1000, over: 70, width: 24, color: '#bfe9ff', sheath: true }); } };
  SKILLS.op_lullaby = {
    cast(u, W, T, d, s) {
      fx(W, { kind: 'op_notes', u, life: s.lock || 1.2, max: s.lock || 1.2 });
      SFX.play('op_violin');
      later(W, 0.7, () => {
        if (!u.alive) return;
        around(u, W, u.P.x, u.P.z, s.r || 170, e => {
          if (!canStun(e)) return;
          e.stun = Math.max(e.stun, s.dur || 2.5); e.act = 'idle'; e.casting = 0; e.op_sleep = W.time + (s.dur || 2.5);
        });
      });
    },
  };
  SKILLS.op_soulsolid = {
    cast(u, W, T, d, s) {
      later(W, 0.2, () => {
        if (!u.alive || !T.alive || dist(u, T) > u.t.reach * 1.7 + T.r) return;
        hurt(T, s.dmg, u.fx * 200, 80, u.fz * 200, u.P, W, u);
        if (T.alive && !T.t.colossal) { T.frozen = Math.max(T.frozen, s.dur || 1.5); T.iced = Math.max(T.iced, s.dur || 1.5); }
        const c = T.body.pts[J.CHEST];
        glowBits(W, c.x, c.y, c.z, 10, ['#bfe9ff', '#ffffff'], 50, 3);
        SFX.play('freeze');
      });
    },
  };
  DEATHS.op_brook = (e, W) => {
    if (e.vanished || e.lives <= 0) return;
    e.lives--;
    later(W, 2.5, () => {
      if (e.alive || e.vanished) return;
      raise(e, W, e.home, 0.5);
      const c = e.body.pts[J.CHEST];
      glowBits(W, c.x, c.y, c.z, 16, ['#ffffff', '#c9b0ff'], 60, 3);
      callout(W, e, 'YOHOHOHO! I\'M BACK!', '#f4efe4');
      SFX.play('op_yohoho');
    });
  };

  // ---------- the Grand Line's strangers ----------
  // Buggy
  SKILLS.op_chopcannon = {
    cast(u, W, T, d, s) {
      u.op_handOff = W.time + 0.9;
      shoot(u, W, T, 'op_buggyhand', s, 0.2, J.RHAND);
      later(W, 0.2, () => SFX.play('whoosh'));
    },
  };
  SKILLS.op_buggyball = {
    cast(u, W, T, d, s) {
      fx(W, { kind: 'op_cannon', u, life: s.lock || 1, max: s.lock || 1 });
      later(W, 0.6, () => {
        if (!u.alive || !T.alive) return;
        const c = u.body.pts[J.CHEST], from = { x: c.x + u.fx * 14, y: c.y, z: c.z + u.fz * 14 };
        const p = spawnProj(W, 'op_buggyball', from, aim(from, T.P, PROJ.op_buggyball.speed, GRAV, false), u);
        p.dmg = s.dmg; p.knock = 900;
        puff(W, from.x, from.y, from.z, 12, '#e9e4dc', 90, 8);
        SFX.play('boom');
      });
    },
  };
  SKILLS.op_festival = { cast(u, W, T, d, s) { u.op_festT = s.lock || 1.5; u.op_festDmg = s.dmg; u.op_festTick = 0.1; SFX.play('whoosh'); } };
  // Mr. 2 Bon Clay: the face (and the body) of the strongest enemy nearby, in its colours, until he lands a kick.
  const copyable = (u, W) => {
    let best = null;
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.hidden || e.burrow || e.t.colossal || e.t.shift || e.t.onStart || e.t.minions || e.t.clones || e.t.actors) continue;
      if (e.t.cost < 100 || e.t.cost > 1300 || e.key === 'op_bonclay' || e.key === 'mystery' || !ORDER.includes(e.key)) continue;
      if (dist(u, e) > 450) continue;
      if (!best || e.t.cost > best.t.cost) best = e;
    }
    return best;
  };
  SKILLS.op_mane = {
    when: (u, W) => ready(u, W, 'mane') && !!copyable(u, W),
    cast(u, W, T, d, s) {
      const e = copyable(u, W);
      cool(u, W, 'mane', s.cd + (s.dur || 10));
      later(W, 0.4, () => {
        if (!u.alive || u.key !== 'op_bonclay' || !e.alive) return;
        const key = e.key, back = u.key;
        u.startedFor = TYPES[key]; u.cast = true;
        use(u, 'g4'); use(u, 'monster'); cool(u, W, 'rumble', 999);
        morph(u, key, W, u.hp / u.t.hp);
        u.hidden = true; u.op_copying = true;
        puff(W, u.P.x, 30, u.P.z, 12, '#ffb8e0', 70, 7);
        SFX.play('poof');
        const watch = () => {
          if (!u.alive || u.key !== key || !u.hidden) return;
          if (u.act === 'attack' || u.casting > 0) { u.hidden = false; callout(W, u, 'IT\'S ME, BON CLAY!', '#ff8fd0'); return; }
          later(W, 0.1, watch);
        };
        later(W, 0.1, watch);
        later(W, s.dur || 10, () => {
          if (!u.alive || u.key !== key || !u.op_copying) return;
          u.op_copying = false;
          morph(u, back, W, u.hp / u.t.hp);
          u.hidden = false;
          puff(W, u.P.x, 30, u.P.z, 12, '#ffb8e0', 70, 7);
          callout(W, u, 'MANE MANE!', '#ff8fd0');
          SFX.play('poof');
        });
      });
    },
  };
  SKILLS.op_swan = { cast(u, W, T, d, s) { dash(u, W, T, d, { dmg: s.dmg, knock: 650, sp: 820, over: 30, width: 26 }); u.op_kickAt = W.time; } };
  // Foxy's Slow-Slow Beam: thirty seconds of slow motion (well, six).
  SKILLS.op_noroma = {
    cast(u, W, T, d, s) {
      later(W, 0.25, () => {
        if (!u.alive || !T.alive) return;
        const hit = fireBeam(u, W, T, { dmg: s.dmg || 4, knock: 0, width: 26, extra: 160, color: '#ff9ad8', beamW: 0.35, life: 0.8, flash: false, shake: 0.01 });
        for (const e of hit) {
          if (!e.alive) continue;
          // Already slow: it lasts a little longer, nothing more.
          if (!(e.op_noro > W.time)) { e.cdT = Math.max(e.cdT, 0) + 1.6; if (e.skT) e.skT = e.skT.map(v => v + 1.6); }
          e.slow = Math.max(e.slow, s.dur || 6); e.inspired = 0;
          e.op_noro = W.time + (s.dur || 6);
        }
        SFX.play('op_light');
      });
    },
  };
  // Wapol eats anything.
  const edible = e => e.mass <= 1.45 && e.t.cost <= 400 && !e.t.colossal && !e.t.titan && !e.t.steadfast && !e.t.fly && !e.t.armor;
  SKILLS.op_munch = {
    cast(u, W, T, d, s) {
      later(W, 0.3, () => {
        if (!u.alive || !T.alive || T.burrow || dist(u, T) > (u.t.reach + 30) * 1.1 + T.r) return;
        if (edible(T)) {
          T.vanished = true;
          hurt(T, 9999, 0, 0, 0, null, W, u, PIERCE);
          u.hp = Math.min(u.t.hp, u.hp + u.t.hp * 0.3); u.op_full = W.time + 6;
          callout(W, u, 'BAKU BAKU! DELICIOUS!', '#e8c060');
        } else hurt(T, s.dmg, u.fx * 400, 200, u.fz * 400, u.P, W, u);
        const h = u.body.pts[J.HEAD];
        puff(W, h.x + u.fx * 10, h.y, h.z + u.fz * 10, 6, '#f4efe4', 40, 4);
        SFX.play('op_munch');
      });
    },
  };
  SKILLS.op_wapolcannon = {
    cast(u, W, T, d, s) {
      later(W, 0.4, () => {
        if (!u.alive || !T.alive) return;
        const h = u.body.pts[J.HEAD], from = { x: h.x + u.fx * 12 * u.S, y: h.y - 4 * u.S, z: h.z + u.fz * 12 * u.S };
        const p = spawnProj(W, 'cannon', from, jitter(lead(u, T, PROJ.cannon.speed, GRAV * PROJ.cannon.g, false), 0.02), u);
        p.dmg = s.dmg; p.knock = 600;
        puff(W, from.x, from.y, from.z, 10, '#e9e4dc', 80, 7);
        SFX.play('boom');
      });
    },
  };
  // Enel, the god of Skypiea.
  SKILLS.op_elthor = {
    cast(u, W, T, d, s) {
      const x = T.P.x, z = T.P.z, g = groundH(x, z), R0 = s.r || 70;
      fx(W, { kind: 'op_target', x, y: g, z, r: R0, life: 0.75, max: 0.75 });
      later(W, 0.75, () => {
        if (!u.alive) return;
        for (let i = 0; i < 3; i++) W.bolts.push(boltPath({ x: x + rand(-15, 15), y: 900, z: z + rand(-15, 15) }, { x: x + rand(-25, 25), y: g, z: z + rand(-25, 25) }));
        fx(W, { kind: 'op_pillar', x, y: g, z, r: R0 * 0.6, life: 0.5, max: 0.5 });
        W.flashes.push({ x, y: g + 30, z, life: 0.5, max: 0.5, r: R0 * 1.4, bolt: true });
        for (const e of W.units) {
          if (!e.alive || e.team === u.team || e.burrow) continue;
          const dx = e.P.x - x, dz = e.P.z - z, dd = Math.sqrt(dx * dx + dz * dz) || 1;
          if (dd > R0 + e.r) continue;
          const f = e.t.op_rubber ? 0 : 1 - dd / (R0 + e.r) * 0.5;
          hurt(e, s.dmg * f, dx / dd * 320 * f, 650 * f, dz / dd * 320 * f, null, W, u);
        }
        W.shake = Math.max(W.shake, 10);
        SFX.play('op_thunder'); SFX.play('boom');
      });
    },
  };
  SKILLS.op_mamaragan = {
    cast(u, W, T, d, s) {
      const pool = enemiesNear(u, W, u.P.x, u.P.z, 540), picks = [];
      while (pool.length && picks.length < (s.n || 6)) picks.push(pool.splice(Math.floor(R() * pool.length), 1)[0]);
      fx(W, { kind: 'op_cloud', x: u.P.x, y: groundH(u.P.x, u.P.z) + 200, z: u.P.z, r: 160, life: 1.4, max: 1.4 });
      picks.forEach((e, i) => later(W, 0.35 + i * 0.12, () => {
        if (!u.alive || !e.alive) return;
        const c = e.body.pts[J.CHEST];
        W.bolts.push(boltPath({ x: c.x + rand(-30, 30), y: 700, z: c.z + rand(-30, 30) }, c));
        hurt(e, s.dmg, 0, e.t.op_rubber ? 0 : 300, 0, null, W, u);
        if (e.alive && canStun(e) && !e.t.op_rubber) { e.stun = Math.max(e.stun, 0.6); e.act = 'idle'; }
        sparks(W, c.x, c.y, c.z, 8);
        SFX.play('zap');
      }));
      later(W, 0.35, () => SFX.play('op_thunder'));
    },
  };
  // Gecko Moria
  SKILLS.op_doppelman = {
    when: (u, W) => owned(u, W, 'op_doppelman') < 1,
    cast(u, W) {
      const n = spawnUnit(W, 'op_doppelman', u.P.x + u.fx * 50, clamp(u.P.z + (R() < 0.5 ? -50 : 50), 20, FIELD_Z - 20), u);
      n.recover = 0.3;
      puff(W, n.P.x, 30, n.P.z, 14, '#2a2236', 80, 9);
      SFX.play('op_ghost');
    },
  };
  SKILLS.op_brickbat = {
    cast(u, W, T, d, s) {
      for (let i = 0; i < (s.n || 7); i++) later(W, 0.2 + i * 0.07, () => {
        if (!u.alive || !T.alive) return;
        const c = u.body.pts[J.CHEST], from = { x: c.x + RR(-15, 15), y: c.y + RR(-10, 15), z: c.z + RR(-15, 15) };
        const v = aim(from, T.body.pts[J.CHEST], PROJ.op_bat.speed, 0, false);
        const p = spawnProj(W, 'op_bat', from, { x: v.x + RR(-120, 120), y: v.y + RR(40, 160), z: v.z + RR(-120, 120) }, u);
        p.dmg = s.dmg; p.knock = 110; p.target = T;
      });
      SFX.play('op_ghost');
    },
  };
  SKILLS.op_asgard = {
    when: u => once(u, 'asgard'),
    cast(u, W, T, d, s) {
      use(u, 'asgard');
      let n = 0;
      for (const e of W.units) {
        if (!e.alive || e.owner !== u || !(e.op_zombie || e.key === 'op_doppelman')) continue;
        n++;
        fx(W, { kind: 'op_shadowsteal', a: u, b: e, back: true, life: 1, max: 1 });
        later(W, 0.2 + 0.1 * n, () => { if (e.alive) { if (e.key === 'op_doppelman') e.vanished = true; e.lives = 0; kill(e, W, null); } });
      }
      u.hp = Math.min(u.t.hp, u.hp + u.t.hp * (0.12 + 0.1 * n));
      u.buff = s.dur || 14; u.op_asgard = W.time + (s.dur || 14);
      const c = u.body.pts[J.CHEST];
      glowBits(W, c.x, c.y, c.z, 24, ['#2a2236', '#6a4a9a', '#b090ff'], 90, 6);
      W.shake = Math.max(W.shake, 8);
      SFX.play('roar');
    },
  };
  DEATHS.op_moria = (e, W) => {
    callout(W, e, 'THE SHADOWS RETURN!', '#b090ff', true);
    let i = 0;
    for (const z of W.units) {
      if (!z.alive || z.owner !== e || !(z.op_zombie || z.key === 'op_doppelman')) continue;
      later(W, 0.3 + 0.15 * i++, () => {
        if (!z.alive) return;
        const c = z.body.pts[J.CHEST];
        puff(W, c.x, c.y, c.z, 12, '#2a2236', 80, 7);
        if (z.key === 'op_doppelman') z.vanished = true;
        z.lives = 0;
        kill(z, W, null);
      });
    }
    SFX.play('op_ghost');
  };
  // Absalom
  SKILLS.op_absbazooka = {
    cast(u, W, T, d, s) {
      later(W, 0.3, () => {
        if (!u.alive || !T.alive) return;
        const h = u.body.pts[J.RHAND], from = { x: h.x + u.fx * 8, y: h.y + 2, z: h.z + u.fz * 8 };
        const p = spawnProj(W, 'op_shell', from, jitter(lead(u, T, PROJ.op_shell.speed, GRAV * PROJ.op_shell.g, false), 0.02), u);
        p.dmg = s.dmg; p.knock = 500;
        puff(W, from.x, from.y, from.z, 8, '#e9e4dc', 70, 6);
        SFX.play('boom');
      });
    },
  };
  // Perona
  SKILLS.op_negative = {
    cast(u, W, T, d, s) {
      const picks = enemiesNear(u, W, T.P.x, T.P.z, 160).filter(e => !e.hidden).sort((a, b) => dist(a, T) - dist(b, T)).slice(0, s.n || 3);
      if (!picks.includes(T)) picks[0] = T;
      picks.forEach((e, i) => later(W, 0.25 + i * 0.15, () => {
        if (!u.alive || !e.alive) return;
        const h = u.body.pts[J.HEAD], from = { x: h.x, y: h.y + 8, z: h.z };
        const v = aim(from, e.body.pts[J.CHEST], PROJ.op_negative.speed, 0, false);
        const p = spawnProj(W, 'op_negative', from, { x: v.x + RR(-90, 90), y: v.y + 60, z: v.z + RR(-90, 90) }, u);
        p.target = e; p.dur = s.dur || 3; p.dmg = 0;
        SFX.play('op_ghost');
      }));
    },
  };
  SKILLS.op_ghostrap = {
    cast(u, W, T, d, s) {
      const x = T.P.x, z = T.P.z;
      for (let i = 0; i < 4; i++) {
        const ox = RR(-50, 50), oz = RR(-50, 50);
        fx(W, { kind: 'op_ghost', x: x + ox, y: groundH(x + ox, z + oz) + 30, z: z + oz, life: 0.5 + i * 0.12, max: 0.5 + i * 0.12 });
        later(W, 0.5 + i * 0.12, () => {
          if (!u.alive) return;
          const gx = x + ox, gz = z + oz, gy = groundH(gx, gz) + 30;
          for (const e of W.units) {
            if (!e.alive || e.team === u.team || e.burrow) continue;
            const dx = e.P.x - gx, dz = e.P.z - gz, dd = Math.sqrt(dx * dx + dz * dz) || 1;
            if (dd > 48 + e.r) continue;
            hurt(e, s.dmg * (1 - dd / (48 + e.r) * 0.5), dx / dd * 420, 300, dz / dd * 420, null, W, u, BLAST);
          }
          W.flashes.push({ x: gx, y: gy, z: gz, life: 0.3, max: 0.3, r: 48 });
          puff(W, gx, gy, gz, 8, '#f4f0ff', 80, 7);
          W.shake = Math.max(W.shake, 4);
          SFX.play('boom');
        });
      }
      callout(W, u, 'HOROHOROHORO!', '#f4a3d8');
    },
  };
  // Magellan
  SKILLS.op_hydra = {
    cast(u, W, T, d, s) {
      for (let i = 0; i < (s.n || 3); i++) later(W, 0.3 + i * 0.12, () => {
        if (!u.alive || !T.alive) return;
        const c = u.body.pts[J.CHEST], from = { x: c.x + u.fx * 10 * u.S, y: c.y + 6 * u.S, z: c.z + u.fz * 10 * u.S };
        const v = lead(u, T, PROJ.op_hydra.speed, GRAV * PROJ.op_hydra.g, false);
        const p = spawnProj(W, 'op_hydra', from, { x: v.x + RR(-60, 60), y: v.y + RR(0, 60), z: v.z + RR(-60, 60) }, u);
        p.dmg = s.dmg; p.knock = 200; p.target = T;
      });
      SFX.play('op_venom');
    },
  };
  SKILLS.op_chloroball = {
    cast(u, W, T, d, s) {
      const p = shoot(u, W, T, 'op_chloro', s, 0.35, J.RHAND);
      later(W, 0.35, () => SFX.play('whoosh'));
      return p;
    },
  };
  SKILLS.op_venomdemon = {
    when: u => once(u, 'demon'),
    cast(u, W, T, d, s) {
      use(u, 'demon');
      u.op_demon = W.time + (s.dur || 9);
      const c = u.body.pts[J.CHEST];
      puff(W, c.x, c.y, c.z, 20, '#6a2a8a', 120, 12);
      W.shake = Math.max(W.shake, 6);
      SFX.play('roar'); SFX.play('op_venom');
    },
  };
  // Admiral Kizaru
  SKILLS.op_yasakani = {
    cast(u, W, T, d, s) {
      for (let i = 0; i < (s.n || 16); i++) later(W, 0.25 + i * 0.045, () => {
        if (!u.alive) return;
        const c = u.body.pts[J.CHEST], from = { x: c.x + RR(-12, 12), y: c.y + 16 + RR(-6, 10), z: c.z + RR(-12, 12) };
        const tx = (T.alive ? T.P.x : u.P.x + u.fx * 200) + RR(-90, 90), tz = (T.alive ? T.P.z : u.P.z) + RR(-90, 90);
        const p = spawnProj(W, 'op_lightshot', from, aim(from, { x: tx, y: groundH(tx, tz) + 10, z: tz }, PROJ.op_lightshot.speed, 0, false), u);
        p.dmg = s.dmg; p.knock = 220;
        if (i % 3 === 0) SFX.play('pew');
      });
    },
  };
  SKILLS.op_lightkick = {
    cast(u, W, T, d, s) {
      const dx = (T.P.x - u.P.x) / d, dz = (T.P.z - u.P.z) / d, gap = T.r + 14;
      const tx = T.P.x - dx * gap, tz = T.P.z - dz * gap, ox = u.P.x, oz = u.P.z;
      const mx = tx - ox, mz = tz - oz, my = groundH(tx, tz) - groundH(ox, oz);
      for (const q of u.body.pts) { q.x += mx; q.z += mz; q.y += my; q.px = q.x; q.py = q.y; q.pz = q.z; }
      u.anchored = false; u.fx = dx; u.fz = dz;
      fx(W, { kind: 'op_streak', x0: ox, z0: oz, x1: tx, z1: tz, y: u.body.pts[J.CHEST].y, life: 0.35, max: 0.35 });
      W.flashes.push({ x: ox, y: 30, z: oz, life: 0.25, max: 0.25, r: 40 });
      SFX.play('op_light');
      later(W, 0.15, () => {
        if (!u.alive || !T.alive) return;
        hurt(T, s.dmg, dx * s.knock, s.knock * 0.45, dz * s.knock, null, W, u);
        const c = T.body.pts[J.CHEST];
        W.flashes.push({ x: c.x, y: c.y, z: c.z, life: 0.3, max: 0.3, r: 50 });
        glowBits(W, c.x, c.y, c.z, 12, ['#fff3a0', '#ffffff'], 90, 3);
        W.shake = Math.max(W.shake, 6);
        SFX.play('thud');
      });
    },
  };
  SKILLS.op_murakumo = {
    cast(u, W, T, d, s) {
      later(W, 0.3, () => {
        if (!u.alive) return;
        const R0 = s.r || 100;
        for (const e of enemiesNear(u, W, u.P.x + u.fx * R0 * 0.5, u.P.z + u.fz * R0 * 0.5, R0 * 0.75)) {
          if (!front(u, e, 0)) continue;
          hurt(e, s.dmg, u.fx * 600, 250, u.fz * 600, u.P, W, u);
        }
        fx(W, { kind: 'op_arc', x: u.P.x, y: u.body.pts[J.CHEST].y, z: u.P.z, fx: u.fx, fz: u.fz, r: R0, color: '#fff3a0', life: 0.3, max: 0.3 });
        SFX.play('op_slash');
      });
    },
  };
  // Emporio Ivankov
  SKILLS.op_deathwink = {
    cast(u, W, T, d, s) {
      later(W, 0.2, () => {
        if (!u.alive) return;
        const R0 = s.r || 240;
        for (const e of enemiesNear(u, W, u.P.x, u.P.z, R0)) {
          if (!front(u, e, 0.6)) continue;
          const dd = dist(u, e), f = 1 - dd / (R0 + e.r) * 0.5;
          hurt(e, s.dmg * f, u.fx * s.knock * f, s.knock * 0.4 * f, u.fz * s.knock * f, null, W, u);
        }
        fx(W, { kind: 'op_wink', u, x: u.P.x, z: u.P.z, y: u.body.pts[J.HEAD].y, fx: u.fx, fz: u.fz, r: R0, life: 0.45, max: 0.45 });
        W.shake = Math.max(W.shake, 4);
        SFX.play('op_wink');
      });
    },
  };
  SKILLS.op_tension = {
    when: (u, W) => alliesNear(u, W, u.P.x, u.P.z, 260).some(a => a.hp < a.t.hp * 0.75) || u.hp < u.t.hp * 0.75,
    cast(u, W, T, d, s) {
      for (const a of [u, ...alliesNear(u, W, u.P.x, u.P.z, s.r || 260)]) {
        a.hp = Math.min(a.t.hp, a.hp + a.t.hp * (s.heal || 0.25)); a.inspired = Math.max(a.inspired, s.dur || 6);
        const c = a.body.pts[J.CHEST];
        glowBits(W, c.x, c.y, c.z, 4, ['#ff8fd0', '#ffffff'], 40, 3);
      }
      W.flashes.push({ x: u.P.x, y: 4, z: u.P.z, life: 0.45, max: 0.45, r: s.r || 260, heal: true });
      SFX.play('chime');
    },
  };
  const fallen = (u, W) => {
    let best = null, bd = 320 * 320;
    for (const e of W.units) {
      if (e.alive || e.home !== u.home || e === u || e.vanished || e.op_zombie || e.t.poof || e.t.cost > 1500 || e.key === 'mystery' || e.key === 'op_mirage') continue;
      const d2 = (e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2;
      if (d2 < bd) { bd = d2; best = e; }
    }
    return best;
  };
  SKILLS.op_healhormone = {
    when: (u, W) => once(u, 'hormone') && !!fallen(u, W),
    cast(u, W, T, d, s) {
      use(u, 'hormone');
      const e = fallen(u, W);
      later(W, 0.6, () => {
        if (!u.alive || e.alive || e.vanished) return;
        raise(e, W, u.home, 0.5);
        const c = e.body.pts[J.CHEST];
        glowBits(W, c.x, c.y, c.z, 18, ['#ff8fd0', '#ffffff', '#ffd166'], 70, 3);
        W.flashes.push({ x: c.x, y: c.y, z: c.z, life: 0.4, max: 0.4, r: 40, heal: true });
        callout(W, e, 'I\'M ALIVE!?', '#ff8fd0');
        SFX.play('chime');
      });
    },
  };
  // Sir Crocodile
  SKILLS.op_spada = {
    cast(u, W, T, d, s) {
      const dx = (T.P.x - u.P.x) / d, dz = (T.P.z - u.P.z) / d, n = s.n || 9, step = (d + 80) / n, ox = u.P.x, oz = u.P.z, hit = [];
      for (let i = 1; i <= n; i++) later(W, 0.25 + i * 0.05, () => {
        if (!u.alive) return;
        const x = ox + dx * step * i, z = oz + dz * step * i, g = groundH(x, z);
        for (const e of enemiesNear(u, W, x, z, 26)) {
          if (hit.includes(e.id)) continue;
          hit.push(e.id);
          hurt(e, s.dmg, dx * 160, 620, dz * 160, null, W, u);
        }
        fx(W, { kind: 'op_sandspike', x, y: g, z, h: 40 + R() * 25, life: 0.9, max: 0.9 });
        if (i % 2) SFX.play('op_sand');
      });
    },
  };
  SKILLS.op_sables = {
    cast(u, W, T, d, s) {
      const x = T.P.x, z = T.P.z, R0 = s.r || 90, dur = s.dur || 2.4;
      fx(W, { kind: 'op_tornado', x, y: groundH(x, z), z, r: R0, color: '#e8c98f', tall: 2.2, life: dur, max: dur });
      for (let k = 1; k * 0.3 <= dur; k++) later(W, k * 0.3, () => {
        if (!u.alive) return;
        around(u, W, x, z, R0, (e, de) => hurt(e, s.dmg, -(e.P.x - x) / de * 140, 420, -(e.P.z - z) / de * 140, null, W, u));
        if (k % 2) SFX.play('op_sand');
      });
    },
  };
  SKILLS.op_drain = {
    cast(u, W, T, d, s) {
      fx(W, { kind: 'op_drain', a: u, b: T, life: 1, max: 1 });
      for (let k = 0; k < 4; k++) later(W, 0.25 + k * 0.2, () => {
        if (!u.alive || !T.alive || dist(u, T) > u.t.reach * 2 + T.r) return;
        hurt(T, s.dmg / 4, 0, 0, 0, null, W, u, PIERCE);
        u.hp = Math.min(u.t.hp, u.hp + s.dmg / 8);
        T.slow = Math.max(T.slow, 4); T.op_dry = W.time + 4;
        const c = T.body.pts[J.CHEST];
        puff(W, c.x, c.y, c.z, 3, '#e8c98f', 40, 4);
      });
      SFX.play('op_sand');
    },
  };
  // Thriller Bark's zombies don't stay down the first time.
  DEATHS.op_zombie = (e, W) => {
    if (e.vanished || e.lives <= 0) return;
    e.lives--;
    later(W, 3, () => {
      if (e.alive || e.vanished) return;
      raise(e, W, e.home, 0.5);
      callout(W, e, 'UUURGH...', '#9ab07a');
    });
  };

  // ---------- units ----------
  Object.assign(TYPES, {
    // ----- the Straw Hat Pirates -----
    op_luffy: P_({ name: 'Monkey D. Luffy', cost: 1050, hp: 340, S: 1, speed: 72, reach: 85, dmg: 30, cd: 0.9, knock: 300, style: 'punch', hat: 'op_luffy', anim: 0.55, onHurt: 'op_rubber', op_rubber: true,
      cries: ['GUM-GUM PISTOL!', 'GUM-GUM WHIP!', 'GUM-GUM BELL!'], cryColor: '#ffd23a',
      skills: [{ id: 'op_gatling', cd: 7, first: 2, range: 110, lock: 1, pose: 'op_gatling', call: 'GUM-GUM GATLING!', color: '#ffd23a', n: 10, dmg: 11 },
        { id: 'op_bazooka', cd: 9, first: 4, range: 85, lock: 0.6, pose: 'both', call: 'GUM-GUM BAZOOKA!', color: '#ffd23a', dmg: 70, knock: 1100 },
        { id: 'op_gear2', hp: 0.75, cd: 99, first: 0, lock: 0.5, pose: 'guard', call: 'GEAR SECOND!', color: '#ff8fa8', dur: 12 },
        { id: 'op_gear4', hp: 0.35, cd: 99, first: 0, lock: 0.8, pose: 'roar', call: 'GEAR FOURTH: BOUNDMAN!', color: '#ff6b6b', big: true, dur: 15 }],
      blurb: 'Captain of the Straw Hats. Rubber: punches and bullets barely hurt, lightning not at all. Stretchy long-range punches, the Gatling, the Bazooka, Gear Second, and Gear Fourth when it gets serious.' }),
    op_luffyg4: P_({ name: 'Luffy (Gear Fourth)', cost: 0, hp: 650, S: 1.6, fat: 1.6, speed: 95, reach: 110, dmg: 70, cd: 1.0, knock: 900, style: 'punch', hat: 'op_luffyg4', aoe: true, heavy: 1.4, onHurt: 'op_rubber', op_rubber: true,
      skills: [{ id: 'op_konggun', cd: 5, first: 1, range: 170, lock: 0.7, pose: 'op_coil', call: 'GUM-GUM KONG GUN!', color: '#ff6b6b', dmg: 150, knock: 1500 }],
      blurb: 'Boundman: muscle inflated with Haki, bouncing like a ball. It only lasts so long.' }),
    op_zoro: P_({ name: 'Roronoa Zoro', cost: 800, hp: 330, S: 1, speed: 64, reach: 38, dmg: 30, cd: 0.65, knock: 240, style: 'dual', weapon: 'op_katana', hat: 'op_zoro', block: 0.25, blade: true, onStart: 'op_zoro', buffDmg: 1.8, buffSpeed: 1.2,
      skills: [{ id: 'op_onigiri', cd: 6, first: 1.5, range: 240, min: 50, lock: 0.45, pose: 'op_three', call: 'ONI GIRI!', color: '#9fe8c0', dmg: 65 },
        { id: 'op_tatsumaki', cd: 11, first: 4, range: 90, crowd: 2, crowdR: 90, lock: 0.8, pose: 'raise', call: 'TATSUMAKI!', color: '#9fe8c0', dmg: 45, r: 95 },
        { id: 'op_phoenix', cd: 8, first: 3, range: 420, min: 140, lock: 0.6, pose: 'op_three', call: '36 POUND PHOENIX!', color: '#9fe8c0', dmg: 45 },
        { id: 'op_asura', hp: 0.3, cd: 99, first: 0, lock: 0.8, pose: 'op_three', call: 'ASURA: NINE SWORD STYLE!', color: '#c9b0ff', big: true, dur: 10 }],
      blurb: 'Three Sword Style: a sword in each hand and one in his teeth. Oni Giri cuts through a line, Tatsumaki throws everyone up, flying slashes at range, Asura when he\'s nearly beaten. Sometimes gets lost on the way.' }),
    op_sanji: P_({ name: 'Black Leg Sanji', cost: 750, hp: 340, S: 1, speed: 82, reach: 40, dmg: 30, cd: 0.55, knock: 300, style: 'punch', body: 'op_sanji', anim: 0.5, dodge: 0.25, pierce: true, gentleman: true, buffDmg: 1.6, slam: 100, slamR: 55,
      cries: ['COLLIER!', 'MOUTON SHOT!', 'ÉPAULE!'], cryColor: '#ffb347',
      skills: [{ id: 'op_diable', cd: 18, first: 2, lock: 0.5, pose: 'op_pockets', call: 'DIABLE JAMBE!', color: '#ff8a3a', dur: 8 },
        { id: 'op_concasse', cd: 6, first: 3, range: 260, min: 70, lock: 0.3, pose: 'op_pockets', call: 'CONCASSE!', color: '#ffb347' },
        { id: 'op_partytable', cd: 8, first: 5, range: 60, lock: 0.9, pose: 'op_pockets', call: 'PARTY TABLE KICK COURSE!', color: '#ffd166', dmg: 35, r: 70 }],
      blurb: 'The Straw Hats\' cook. Fights with his feet only (hands in his pockets): Diable Jambe sets his leg on fire, Concassé comes down heel first. Will never, ever kick a lady.' }),
    op_nami: P_({ name: 'Nami', cost: 500, hp: 120, S: 0.95, speed: 58, range: 340, dmg: 18, cd: 2.4, knock: 200, style: 'cast', chain: 2, weapon: 'op_climatact', hat: 'op_nami', op_lady: true,
      skills: [{ id: 'op_thunderbolt', cd: 10, first: 3, range: 400, lock: 0.7, pose: 'raise', call: 'THUNDERBOLT TEMPO!', color: '#ffe14a', dmg: 55, r: 65 },
        { id: 'op_mirage', cd: 16, hp: 0.85, lock: 0.4, pose: 'raise', call: 'MIRAGE TEMPO!', color: '#ffd8a8', n: 3 },
        { id: 'op_cyclone', cd: 12, first: 2, range: 90, lock: 0.5, pose: 'raise', call: 'CYCLONE TEMPO!', color: '#cfe7f5', dmg: 15, r: 110 }],
      blurb: 'Navigator, with the Clima-Tact: thunder balls, a thundercloud over the enemy, mirages that draw attacks away, and a cyclone for anyone who gets too close.' }),
    op_mirage: P_({ name: 'Nami (Mirage)', cost: 0, hp: 1, S: 0.95, speed: 30, reach: 10, dmg: 0, cd: 99, knock: 0, style: 'none', hat: 'op_nami', taunt: true, poof: true, op_lady: true, human: false,
      blurb: 'A mirage. Swing at it and it\'s gone.' }),
    op_usopp: P_({ name: 'Usopp', cost: 320, hp: 95, S: 1, speed: 54, range: 440, dmg: 18, cd: 1.8, knock: 160, style: 'bow', proj: 'op_pellet', weapon: 'op_kabuto', hat: 'op_usopp', anim: 0.9,
      skills: [{ id: 'op_firebird', cd: 9, first: 3, range: 440, min: 80, lock: 0.7, pose: 'point', call: 'FIRE BIRD STAR!', color: '#ff8a3a', dmg: 45, knock: 450 },
        { id: 'op_tabasco', cd: 12, first: 5, range: 400, min: 60, lock: 0.5, pose: 'point', call: 'TABASCO STAR!', color: '#ff5a3a', dmg: 8, dur: 1.8 },
        { id: 'op_disease', hp: 0.35, cd: 99, first: 0, lock: 0.2, call: 'CAN\'T-FIGHT DISEASE!', color: '#9fe8ff' }],
      blurb: 'The Straw Hats\' sniper, with his slingshot Kabuto: Fire Bird Star, Tabasco Star (nobody can see to fight). Comes down with a sudden illness when hurt. Too negative for Negative Hollow to work.' }),
    op_chopper: P_({ name: 'Tony Tony Chopper', cost: 450, hp: 130, S: 0.68, speed: 62, range: 230, heal: 28, dmg: 0, cd: 1.5, knock: 0, style: 'heal', hat: 'op_chopper', anim: 0.7, human: false,
      skills: [{ id: 'op_rumble', cd: 18, first: 4, lock: 0.6, pose: 'head', call: 'RUMBLE BALL! HEAVY POINT!', color: '#f4a3c4', dur: 10 },
        { id: 'op_monster', hp: 0.35, cd: 99, first: 0, lock: 1, pose: 'roar', call: 'MONSTER POINT!', color: '#ff6b6b', big: true, dur: 14 }],
      blurb: 'The ship\'s doctor, a reindeer: patches up the crew. A Rumble Ball makes him Heavy Point for a while; badly hurt, Monster Point, a giant who can\'t tell friend from foe.' }),
    op_chopperheavy: P_({ name: 'Chopper (Heavy Point)', cost: 0, hp: 420, S: 1.4, fat: 1.4, speed: 56, reach: 40, dmg: 42, cd: 1.0, knock: 600, style: 'punch', hat: 'op_chopperheavy', heavy: 1.4, human: false,
      skills: [{ id: 'op_monster', hp: 0.35, cd: 99, first: 0, lock: 1, pose: 'roar', call: 'MONSTER POINT!', color: '#ff6b6b', big: true, dur: 14 }],
      blurb: 'Heavy Point: a big furry brawler.' }),
    op_choppermonster: P_({ name: 'Chopper (Monster Point)', cost: 0, hp: 1100, S: 2.6, fat: 1.25, speed: 75, reach: 56, dmg: 85, cd: 1.3, knock: 1000, style: 'punch', hat: 'op_choppermonster', aoe: true, heavy: 1.3, human: false,
      skills: [{ id: 'op_rampage', cd: 4, first: 1, range: 100, lock: 0.6, pose: 'slam', dmg: 60, r: 95 }],
      blurb: 'Monster Point: a giant. It doesn\'t know who\'s who.' }),
    op_brook: P_({ name: 'Brook', cost: 600, hp: 220, S: 1.02, speed: 70, reach: 42, dmg: 28, cd: 0.6, knock: 220, style: 'thrust', weapon: 'op_canesword', hat: 'op_brook', dodge: 0.25, blade: true, onDeath: 'op_brook', lives: 1, human: false,
      skills: [{ id: 'op_yahazu', cd: 8, first: 2, range: 240, min: 50, lock: 0.5, pose: 'op_three', call: 'HANAUTA SANCHO: YAHAZU GIRI!', color: '#bfe9ff', dmg: 70 },
        { id: 'op_lullaby', cd: 15, first: 6, range: 160, crowd: 2, crowdR: 150, lock: 1.2, pose: 'op_violin', call: 'LULLABY OF THE DEAD...', color: '#c9b0ff', dur: 2.5, r: 170 },
        { id: 'op_soulsolid', cd: 7, first: 4, range: 70, lock: 0.4, pose: 'point', call: 'SOUL SOLID!', color: '#bfe9ff', dmg: 45, dur: 1.5 }],
      blurb: 'The Soul King, a skeleton with an afro. Cuts so fast you only fall when he sheathes his sword; a violin lullaby puts the enemy to sleep; Soul Solid freezes. The Revive-Revive Fruit brings him back once. Yohohoho!' }),
    // ----- the Grand Line -----
    op_buggy: P_({ name: 'Buggy the Clown', cost: 400, hp: 200, S: 1, speed: 54, reach: 30, dmg: 18, cd: 0.8, knock: 200, style: 'thrust', weapon: 'op_knives', body: 'op_buggy', onHurt: 'op_buggy', blade: true,
      skills: [{ id: 'op_chopcannon', cd: 4, first: 1, range: 280, min: 50, lock: 0.4, pose: 'point', call: 'CHOP-CHOP CANNON!', color: '#ff6b6b', dmg: 30, knock: 250 },
        { id: 'op_buggyball', cd: 18, first: 5, range: 460, min: 160, lock: 1, pose: 'raise', call: 'SPECIAL MUGGY BALL!', color: '#ff6b6b', dmg: 90 },
        { id: 'op_festival', cd: 13, first: 6, range: 80, crowd: 2, crowdR: 90, lock: 1.5, call: 'CHOP-CHOP FESTIVAL!', color: '#ffd166', dmg: 12 }],
      blurb: 'Captain of the Buggy Pirates, the Chop-Chop Fruit: swords and knives pass straight between his pieces. Fires his own fists, and the Muggy Ball flattens a street.' }),
    op_bonclay: P_({ name: 'Mr. 2 Bon Clay', cost: 450, hp: 360, S: 1.05, speed: 85, reach: 42, dmg: 30, cd: 0.55, knock: 260, style: 'punch', body: 'op_bonclay', anim: 0.5, dodge: 0.2,
      skills: [{ id: 'op_mane', cd: 18, first: 2, lock: 0.5, pose: 'op_mane', call: 'MANE MANE MONTAGE!', color: '#ff8fd0', dur: 12 },
        { id: 'op_swan', cd: 5, first: 3, range: 200, min: 50, lock: 0.45, call: 'SWAN ARABESQUE!', color: '#ff8fd0', dmg: 60 }],
      blurb: 'The okama of Baroque Works. The Clone-Clone Fruit: copies the strongest enemy nearby, body and all, and walks among them in their colours until he kicks someone. Okama Kenpo kicks the rest of the time.' }),
    op_foxy: P_({ name: 'Foxy the Silver Fox', cost: 180, hp: 200, S: 0.9, speed: 52, reach: 30, dmg: 20, cd: 1.0, knock: 220, style: 'punch', hat: 'op_foxy', onHurt: 'op_foxy', momentum: true,
      skills: [{ id: 'op_noroma', cd: 7, first: 1.5, range: 320, lock: 0.5, pose: 'both', call: 'NORO NORO BEAM!', color: '#ffb0e0', dur: 6, dmg: 4 }],
      blurb: 'Captain of the Foxy Pirates. The Slow-Slow Beam: everyone it touches moves, fights and casts in slow motion, and every blow Foxy lands meanwhile builds up and hits all at once when it wears off. Easily depressed; gets over it quickly.' }),
    op_wapol: P_({ name: 'Wapol', cost: 480, hp: 300, S: 1.15, fat: 1.5, speed: 42, reach: 36, dmg: 26, cd: 1.2, knock: 380, style: 'punch', hat: 'op_wapol', heavy: 1.3,
      skills: [{ id: 'op_munch', cd: 9, first: 2, range: 70, lock: 0.6, pose: 'both', call: 'MUNCH-MUNCH!', color: '#e8c060', dmg: 55 },
        { id: 'op_wapolcannon', cd: 7, first: 3, range: 380, min: 90, lock: 0.7, call: 'WAPOL CANNON!', color: '#e8c060', dmg: 60 }],
      blurb: 'Former king of the Drum Kingdom, the Munch-Munch Fruit: swallows small enemies whole (and feels much better), and eats a cannon to fire it from his mouth.' }),
    op_enel: P_({ name: 'Enel', cost: 1300, hp: 270, S: 1.02, speed: 54, range: 380, dmg: 24, cd: 1.9, knock: 260, style: 'cast', chain: 3, weapon: 'op_enelstaff', hat: 'op_enel', dodge: 0.3,
      skills: [{ id: 'op_elthor', cd: 9, first: 2.5, range: 480, min: 50, lock: 0.8, pose: 'raise', call: 'EL THOR!', color: '#7fd6ff', dmg: 75, r: 65 },
        { id: 'op_mamaragan', cd: 16, first: 6, lock: 1, pose: 'raise', call: 'MAMARAGAN!', color: '#7fd6ff', n: 6, dmg: 35 }],
      blurb: 'The god of Skypiea, the Rumble-Rumble Fruit: chain lightning, El Thor from the sky, Mamaragan across the whole field. Mantra senses most blows coming. Useless against rubber.' }),
    op_moria: P_({ name: 'Gecko Moria', cost: 1500, hp: 1100, S: 1.9, fat: 1.35, speed: 34, reach: 58, dmg: 55, cd: 1.7, knock: 700, style: 'chop', weapon: 'op_scissors', hat: 'op_moria', aoe: true, heavy: 1.3, blade: true, shadows: 4, onDeath: 'op_moria', buffDmg: 1.5, human: false,
      skills: [{ id: 'op_doppelman', cd: 16, first: 2, lock: 0.8, pose: 'raise', call: 'DOPPELMAN!', color: '#b090ff' },
        { id: 'op_brickbat', cd: 7, first: 3, range: 400, min: 70, lock: 0.7, pose: 'point', call: 'BRICK BAT!', color: '#b090ff', n: 7, dmg: 14 },
        { id: 'op_asgard', hp: 0.4, cd: 99, first: 0, lock: 1, pose: 'roar', call: 'SHADOWS ASGARD!', color: '#b090ff', big: true, dur: 14 }],
      blurb: 'Warlord of the Sea, master of Thriller Bark, the Shadow-Shadow Fruit: the shadows of enemies who fall near him go back into their bodies, and they fight for him. A shadow double, bats of shadow, and Shadows Asgard: every stolen shadow swallowed at once. Kill him and the shadows go home.' }),
    op_doppelman: P_({ name: 'Doppelman', cost: 0, hp: 260, S: 1.8, fat: 1.2, speed: 95, reach: 50, dmg: 40, cd: 1.0, knock: 500, style: 'punch', body: 'op_shadow', poof: true, human: false,
      blurb: 'Moria\'s shadow, out on its own.' }),
    op_absalom: P_({ name: 'Absalom', cost: 420, hp: 230, S: 1.05, speed: 68, reach: 34, dmg: 30, cd: 0.75, knock: 260, style: 'punch', body: 'op_absalom', invisible: true, onHurt: 'op_absalom',
      skills: [{ id: 'op_absbazooka', cd: 9, first: 3, range: 340, min: 90, lock: 0.6, pose: 'point', call: 'BAZOOKA!', color: '#d8d4cc', dmg: 60 }],
      blurb: 'Absalom of the Graveyard: a lion\'s jaw, a bazooka in his arm and the Clear-Clear Fruit. Invisible: nobody targets him until he strikes, or something hits him.' }),
    op_perona: P_({ name: 'Perona', cost: 480, hp: 130, S: 0.92, speed: 56, range: 340, dmg: 16, cd: 2.2, knock: 150, style: 'cast', proj: 'op_minihollow', hat: 'op_perona', op_lady: true,
      skills: [{ id: 'op_negative', cd: 10, first: 2, range: 400, lock: 0.6, pose: 'point', call: 'NEGATIVE HOLLOW!', color: '#f4a3d8', n: 3, dur: 2.6 },
        { id: 'op_ghostrap', cd: 11, first: 5, range: 360, crowd: 2, crowdR: 90, lock: 0.6, pose: 'raise', dmg: 45 }],
      blurb: 'The Ghost Princess, the Hollow-Hollow Fruit: mini hollows that pop, Ghost Rap explosions, and Negative Hollows: a ghost passes through you and you collapse in despair. Doesn\'t work on someone already that negative.' }),
    op_magellan: P_({ name: 'Magellan', cost: 1500, hp: 950, S: 1.5, fat: 1.3, speed: 42, reach: 44, dmg: 42, cd: 1.3, knock: 520, style: 'punch', hat: 'op_magellan', heavy: 1.6, gut: true,
      skills: [{ id: 'op_hydra', cd: 6, first: 2, range: 400, min: 60, lock: 0.8, pose: 'both', call: 'HYDRA!', color: '#c07ae8', n: 3, dmg: 22 },
        { id: 'op_chloroball', cd: 11, first: 5, range: 340, crowd: 2, crowdR: 100, lock: 0.6, pose: 'throw', call: 'CHLORO BALL!', color: '#9ad85a', dmg: 6, r: 75, dur: 5 },
        { id: 'op_venomdemon', hp: 0.6, cd: 99, first: 0, lock: 1, pose: 'roar', call: 'VENOM DEMON!', color: '#c07ae8', big: true, dur: 9 }],
      blurb: 'Chief Warden of Impel Down, the Venom-Venom Fruit: venom dragons, clouds of poison gas, and the Venom Demon, whose aura poisons everyone nearby. Spends ten hours a day in the bathroom.' }),
    op_kizaru: P_({ name: 'Admiral Kizaru', cost: 1400, hp: 380, S: 1.05, speed: 70, range: 380, dmg: 26, cd: 1.0, knock: 160, style: 'gun', proj: 'op_light', hat: 'op_kizaru', dodge: 0.35, anim: 0.7,
      skills: [{ id: 'op_yasakani', cd: 10, first: 3, range: 440, crowd: 2, crowdR: 130, lock: 1, pose: 'both', call: 'YASAKANI NO MAGATAMA!', color: '#ffe14a', n: 16, dmg: 22 },
        { id: 'op_lightkick', cd: 7, first: 2, range: 500, min: 80, lock: 0.5, call: 'SPEED OF LIGHT KICK!', color: '#ffe14a', dmg: 90, knock: 1100 },
        { id: 'op_murakumo', cd: 8, first: 5, range: 100, lock: 0.6, pose: 'chop', call: 'AMA NO MURAKUMO!', color: '#ffe14a', dmg: 60, r: 100 }],
      blurb: 'Admiral Borsalino, the Glint-Glint Fruit: lasers from his fingertip, a shower of light, a sword of light, and kicks at the speed of light (he\'s just there). Ooh, scary~' }),
    op_ivankov: P_({ name: 'Emporio Ivankov', cost: 600, hp: 280, S: 1.15, speed: 52, reach: 40, dmg: 22, cd: 1.0, knock: 300, style: 'punch', hat: 'op_ivankov',
      skills: [{ id: 'op_deathwink', cd: 6, first: 2, range: 240, lock: 0.5, pose: 'op_wink', call: 'DEATH WINK!', color: '#ff8fd0', dmg: 32, knock: 900, r: 240 },
        { id: 'op_tension', cd: 14, first: 4, lock: 0.7, pose: 'raise', call: 'TENSION HORMONES!', color: '#ff8fd0', r: 260, heal: 0.25, dur: 6 },
        { id: 'op_healhormone', cd: 99, first: 3, lock: 1, pose: 'raise', call: 'EMPORIO HEALING HORMONE!', color: '#ff8fd0' }],
      blurb: 'Queen of the Okama Kingdom, the Horm-Horm Fruit: a Death Wink blows a whole line away, Tension Hormones heal and fire up everyone nearby, and once a battle, hormones bring a fallen friend back.' }),
    op_crocodile: P_({ name: 'Sir Crocodile', cost: 1150, hp: 380, S: 1.08, speed: 56, reach: 42, dmg: 32, cd: 0.9, knock: 300, style: 'chop', weapon: 'op_hook', hat: 'op_crocodile', dodge: 0.35, blade: true,
      skills: [{ id: 'op_spada', cd: 8, first: 2, range: 380, min: 60, lock: 0.6, pose: 'slam', call: 'DESERT SPADA!', color: '#e8c98f', dmg: 50, n: 9 },
        { id: 'op_sables', cd: 12, first: 5, range: 360, crowd: 2, crowdR: 100, lock: 0.8, pose: 'raise', call: 'SABLES!', color: '#e8c98f', dmg: 12, r: 90, dur: 2.4 },
        { id: 'op_drain', cd: 10, first: 3, range: 60, lock: 0.8, pose: 'point', call: 'DESICCATION!', color: '#e8c98f', dmg: 70 }],
      blurb: 'Warlord, boss of Baroque Works, the Sand-Sand Fruit: blows pass through him as sand, Desert Spada splits the ground, Sables lifts a sandstorm, and his right hand dries people out.' }),
    // ----- rank and file -----
    op_marine: P_({ name: 'Marine', cost: 110, hp: 65, S: 1, speed: 50, range: 380, dmg: 18, cd: 2.2, knock: 130, style: 'gun', proj: 'bullet', weapon: 'rifle', hat: 'op_marine',
      blurb: 'A Navy rifleman in whites. Justice, in large numbers.' }),
    op_zombie: P_({ name: 'Thriller Bark Zombie', cost: 70, hp: 140, S: 1.05, speed: 44, reach: 32, dmg: 16, cd: 1.1, knock: 220, style: 'chop', weapon: 'op_cleaver', hat: 'op_zombie', onDeath: 'op_zombie', lives: 1, human: false,
      blurb: 'A stitched-up corpse with someone else\'s shadow in it. Gets back up the first time.' }),
  });
  ORDER.push('op_luffy', 'op_zoro', 'op_sanji', 'op_nami', 'op_usopp', 'op_chopper', 'op_brook',
    'op_buggy', 'op_bonclay', 'op_foxy', 'op_wapol', 'op_enel', 'op_moria', 'op_absalom', 'op_perona', 'op_magellan', 'op_kizaru', 'op_ivankov', 'op_crocodile',
    'op_marine', 'op_zombie');

  // ---------- sounds ----------
  Object.assign(EXTRA_SFX, {
    op_stretch: (tone, noise) => { tone(140, 520, 0.22, 'sine', 0.12); tone(520, 180, 0.18, 'sine', 0.06); },
    op_slash: (tone, noise) => { noise(0.12, 'highpass', 4200, 0.35); tone(2400, 900, 0.1, 'sawtooth', 0.03); },
    op_thunder: (tone, noise) => { noise(0.9, 'lowpass', 500, 0.9); tone(70, 40, 0.8, 'sawtooth', 0.08); noise(0.25, 'highpass', 3000, 0.3); },
    op_violin: (tone) => { tone(659, 659, 0.5, 'sawtooth', 0.025); tone(523, 523, 0.7, 'sawtooth', 0.02); tone(784, 740, 0.9, 'triangle', 0.03); },
    op_yohoho: (tone) => { tone(392, 330, 0.12, 'square', 0.04); tone(440, 392, 0.12, 'square', 0.03); tone(523, 392, 0.3, 'square', 0.03); },
    op_munch: (tone, noise) => { noise(0.08, 'lowpass', 600, 0.6); tone(180, 90, 0.1, 'square', 0.06); noise(0.1, 'lowpass', 400, 0.5); },
    op_venom: (tone, noise) => { tone(160, 110, 0.4, 'sine', 0.08); noise(0.35, 'bandpass', 500, 0.2); },
    op_light: (tone, noise) => { tone(1800, 3200, 0.25, 'sine', 0.05); noise(0.15, 'highpass', 6000, 0.15); },
    op_ghost: (tone) => { tone(520, 880, 0.35, 'sine', 0.05); tone(780, 440, 0.45, 'triangle', 0.03); },
    op_sand: (tone, noise) => { noise(0.45, 'bandpass', 2200, 0.25); noise(0.3, 'lowpass', 300, 0.3); },
    op_kick: (tone, noise) => { noise(0.1, 'lowpass', 500, 0.6); tone(220, 90, 0.08, 'square', 0.05); },
    op_wink: (tone, noise) => { tone(900, 1500, 0.12, 'sine', 0.06); noise(0.4, 'lowpass', 400, 0.6); },
  });

  // ---------- battles ----------
  Object.assign(EXTRA_PRESETS, {
    op_strawhats: { name: 'One Piece: the Straw Hat Pirates', build: (L, t) => {
      put(L, 'op_luffy', t, [[260, 280]]); put(L, 'op_zoro', t, [[230, 170]]); put(L, 'op_sanji', t, [[230, 390]]);
      put(L, 'op_brook', t, [[300, 470]]); put(L, 'op_nami', t, [[420, 230]]); put(L, 'op_usopp', t, [[460, 360]]); put(L, 'op_chopper', t, [[380, 300]]);
    } },
    op_villains: { name: 'One Piece: Warlords and gods', build: (L, t) => {
      put(L, 'op_crocodile', t, [[260, 300]]); put(L, 'op_enel', t, [[440, 280]]); put(L, 'op_wapol', t, [[230, 160]]);
      put(L, 'op_buggy', t, [[240, 420]]); put(L, 'op_foxy', t, [[360, 150]]); put(L, 'op_absalom', t, [[300, 220]]); put(L, 'op_perona', t, [[400, 420]]);
    } },
    op_thriller: { name: 'One Piece: Thriller Bark', build: (L, t) => {
      put(L, 'op_moria', t, [[480, 280]]); put(L, 'op_absalom', t, [[300, 180]]); put(L, 'op_perona', t, [[420, 400]]);
      put(L, 'op_zombie', t, [[200, 100], [200, 200], [200, 300], [200, 400], [200, 480], [260, 150], [260, 350], [330, 250]]);
    } },
    op_escapees: { name: 'One Piece: the Impel Down escapees', build: (L, t) => {
      put(L, 'op_luffy', t, [[250, 280]]); put(L, 'op_crocodile', t, [[260, 160]]); put(L, 'op_buggy', t, [[240, 400]]);
      put(L, 'op_bonclay', t, [[320, 340]]); put(L, 'op_ivankov', t, [[380, 260]]);
    } },
    op_impeldown: { name: 'One Piece: Impel Down', build: (L, t) => {
      put(L, 'op_magellan', t, [[300, 280]]);
      put(L, 'op_marine', t, [[200, 80], [200, 180], [200, 380], [200, 480], [260, 130], [260, 230], [260, 330], [260, 430],
        [380, 120], [380, 200], [380, 360], [380, 440], [460, 280]]);
    } },
    op_sabaody: { name: 'One Piece: Kizaru\'s Marines', build: (L, t) => {
      put(L, 'op_kizaru', t, [[360, 280]]);
      put(L, 'op_marine', t, [[200, 80], [200, 160], [200, 240], [200, 320], [200, 400], [200, 480], [260, 120], [260, 200], [260, 360], [260, 440], [460, 160], [460, 400]]);
    } },
  });
  Object.assign(EXTRA_SCENARIOS, {
    op_grandline: { name: 'One Piece: Straw Hats vs Warlords and gods', sides: ['op_strawhats', 'op_villains'], map: 'opmarineford', unlimited: true },
    op_thrillerbark: { name: 'One Piece: Thriller Bark', sides: ['op_strawhats', 'op_thriller'], map: 'shiganshina', unlimited: true },
    op_breakout: { name: 'One Piece: Impel Down breakout', sides: ['op_escapees', 'op_impeldown'], map: 'volcano', unlimited: true },
  });
})();
