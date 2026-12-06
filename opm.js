'use strict';
// One Punch Man: the Hero Association against the Monster Association (and Lord Boros's Dark Matter Thieves).
// A few famous faces (Saitama, Genos, Tatsumaki, Garou, Boros) and plenty of less famous ones.
// Simulation only; paint_opm.js draws it all. Everything here is deterministic: R()/RR() and dsin/dcos only.

(() => {
  const BASE = { block: 0, weapon: 'none', anim: 0.6, tick: 'opm' };
  const U = (o, ...mix) => Object.assign({}, BASE, ...mix, o);
  const HUMAN = { human: true };

  // ---------- helpers ----------
  const alive = T => T && T.alive;
  const dirTo = (u, T) => {
    const dx = T.P.x - u.P.x, dz = T.P.z - u.P.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    return { x: dx / d, z: dz / d, d };
  };
  const launch = (e, vx, vy, vz) => { for (const q of e.body.pts) addVel(q, vx, vy, vz); };
  const moveBody = (u, dx, dz) => { for (const q of u.body.pts) { q.x += dx; q.z += dz; q.px += dx; q.pz += dz; } u.anchored = false; };
  const owned = (u, W, key) => { let n = 0; for (const e of W.units) if (e.alive && e.owner === u && e.key === key) n++; return n; };
  const homeSign = u => (u.home === 0 ? -1 : 1);
  const liftable = e => e.alive && !e.t.colossal && e.mass < 14 && !e.burrow;
  // Calls fn(i) now and then every dt seconds, n times in all; fn returning false stops it early.
  const every = (W, dt, n, fn) => {
    let i = 0;
    const go = () => { if (fn(i) === false) return; if (++i < n) later(W, dt, go); };
    go();
  };
  // Enemy projectiles in flight within r of u and heading its way.
  const incoming = (u, W, r) => {
    let n = 0;
    for (const p of W.projs) {
      if (p.dead || p.stuck || p.team === u.team || p.team < 0) continue;
      const dx = u.P.x - p.x, dz = u.P.z - p.z;
      if (dx * dx + dz * dz < r * r && dx * p.vx + dz * p.vz > 0) n++;
    }
    return n;
  };
  // Enemies in an arc in front of u, within r of a point `fwd` ahead of it.
  const inFront = (u, W, fwd, r) => enemiesNear(u, W, u.P.x + u.fx * fwd, u.P.z + u.fz * fwd, r);
  const fx = (W, o) => { if (W.fx) W.fx.push(o); };
  // Swaps a unit into another form in place, keeping its share of health (or a fixed amount).
  const morph = (u, key, W, keepFrac) => {
    const f = u.hp / u.t.hp;
    becomeType(u, key, W);
    if (keepFrac) u.hp = Math.max(1, u.t.hp * f);
  };
  // Back on its feet after going down (Mumen Rider, Zombieman).
  const revive = (e, W, key, frac, text, color) => {
    if (e.alive || e.opmObliterated) return;
    W.lost[e.home]--;
    e.alive = true; e.vanished = false; e.team = e.home; e.charm = 0;
    becomeType(e, key, W);
    e.hp = e.t.hp * frac; e.stun = 0.3; e.recover = 0;
    const c = e.body.pts[J.CHEST];
    puff(W, c.x, c.y, c.z, 8, '#e8e2d4', 60, 5);
    callout(W, e, text, color);
    SFX.play('chime');
  };
  // At the Walmart Supercenter (or anywhere with supermarket shelves), Saitama is already at the sale.
  const atSupermarket = () => !!(TERRAIN.list.length && TERRAIN.list.some(b => b[5] === 'wm_shelf'));
  // Who deserves a Serious Punch: anything big, expensive or transformed.
  const worthy = T => !!T && (T.t.cost >= 1000 || T.t.colossal || (T.t.cost === 0 && T.t.hp >= 900));

  // ---------- projectiles ----------
  Object.assign(PROJ, {
    opm_incin: { speed: 780, g: 0.05, r: 4, life: 0.75 },
    opm_rubble: { speed: 560, g: 0.6, r: 6, life: 6 },
    opm_plasma: { speed: 950, g: 0, r: 2.5, life: 0.8 },
    opm_shuriken: { speed: 820, g: 0.15, r: 2.5, life: 1.2 },
    opm_acid: { speed: 500, g: 1, r: 5, life: 5 },
    opm_vblast: { speed: 430, g: 0.12, r: 10, life: 3 },
    opm_energy: { speed: 720, g: 0.08, r: 7, life: 2 },
    opm_rocketfist: { speed: 640, g: 0.12, r: 8, life: 2.5 },
    opm_missile: { speed: 520, g: 0.6, r: 3, life: 4 },
  });
  Object.assign(SPREAD, { opm_incin: 0.02, opm_rubble: 0.04, opm_plasma: 0.025, opm_shuriken: 0.05, opm_acid: 0.05, opm_vblast: 0.02, opm_energy: 0.03, opm_rocketfist: 0.02, opm_missile: 0.06 });
  // Everyone (enemy) within R0 of the projectile: damage, knockback away from it, and an optional extra.
  const splash = (p, W, R0, dmg, knock, then) => {
    for (const e of W.units) {
      if (!e.alive || e.team === p.team || e.burrow) continue;
      const c = e.body.pts[J.CHEST], dx = e.P.x - p.x, dz = e.P.z - p.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
      if (d > R0 + e.r || Math.abs(c.y - p.y) > R0 + 30 * e.S) continue;
      hurt(e, dmg, dx / d * knock, knock * 0.5, dz / d * knock, null, W, p.owner);
      if (then && e.alive) then(e);
    }
  };
  const boomHook = (R0, after) => ({
    hit(p, e, W) { p.dead = true; explode(W, p.x, p.y, p.z, p.dmg, p.knock, R0, p.owner, 0, true); if (after) after(p, W); return true; },
    ground(p, W, y) { p.dead = true; explode(W, p.x, y, p.z, p.dmg, p.knock, R0, p.owner, 0, true); if (after) after(p, W); },
  });
  // Genos's incineration blasts: a small burst of fire wherever they land.
  PROJ_HOOKS.opm_incin = {
    tick(p, W) { flame(W, p.x, p.y, p.z); },
    hit(p, e, W) { PROJ_HOOKS.opm_incin.ground(p, W, p.y); return true; },
    ground(p, W, y) {
      p.dead = true;
      splash(p, W, 30, p.dmg, p.knock);
      for (let i = 0; i < 6; i++) flame(W, p.x + rand(-10, 10), y + rand(0, 10), p.z + rand(-10, 10));
      SFX.play('sizzle');
    },
  };
  // A chunk of the street, thrown by telekinesis.
  PROJ_HOOKS.opm_rubble = {
    hit(p, e, W) { PROJ_HOOKS.opm_rubble.ground(p, W, p.y); return true; },
    ground(p, W, y) {
      p.dead = true;
      splash(p, W, 36, p.dmg, p.knock);
      puff(W, p.x, y + 3, p.z, 6, '#9a948a', 60, 6);
      SFX.play('thud');
    },
  };
  PROJ_HOOKS.opm_plasma = {
    hit(p, e, W, nx, ny, nz, from) {
      const r = hurt(e, p.dmg * RR(0.85, 1.15), nx * p.knock, 40, nz * p.knock, from, W, p.owner);
      if (r === DODGED) return false;
      glowBits(W, p.x, p.y, p.z, 4, ['#c0ff6a', '#ffffff'], 40, 2);
      p.dead = true;
      return true;
    },
    ground(p, W, y) { p.dead = true; glowBits(W, p.x, y + 2, p.z, 3, ['#c0ff6a'], 30, 2); },
  };
  // Sonic's exploding shuriken bite in, then go off a moment later.
  PROJ_HOOKS.opm_shuriken = {
    hit(p, e, W, nx, ny, nz, from, j) {
      const q = e.body.pts[j];
      p.stuck = { unit: e, j, ox: p.x - q.x, oy: p.y - q.y, oz: p.z - q.z };
      p.life = 0.5;
      hurt(e, p.dmg * 0.4, nx * 60, 20, nz * 60, from, W, p.owner);
      later(W, 0.3, () => { p.dead = true; explode(W, p.x, p.y, p.z, p.dmg, p.knock, 34, p.owner, 0, true); });
      SFX.play('thunk');
      return true;
    },
    ground(p, W, y) { p.dead = true; explode(W, p.x, y, p.z, p.dmg * 0.7, p.knock, 34, p.owner, 0, true); },
  };
  // The Deep Sea King's acid: burns and slows.
  PROJ_HOOKS.opm_acid = {
    hit(p, e, W) { PROJ_HOOKS.opm_acid.ground(p, W, p.y); return true; },
    ground(p, W, y) {
      p.dead = true;
      splash(p, W, 44, p.dmg, 120, e => { e.slow = Math.max(e.slow, 3); });
      puff(W, p.x, y + 3, p.z, 10, '#9be84a', 60, 6);
      SFX.play('sizzle');
    },
  };
  PROJ_HOOKS.opm_vblast = boomHook(80);
  PROJ_HOOKS.opm_energy = boomHook(55);
  PROJ_HOOKS.opm_rocketfist = boomHook(60);
  PROJ_HOOKS.opm_missile = boomHook(40);

  // ---------- ongoing effects ----------
  const OTICKS = {};
  TICKS.opm = (u, W, active, T) => {
    TICKS.aot(u, W, active, T);
    if (!active || !u.alive) return;
    if (u.t.otick && OTICKS[u.t.otick]) OTICKS[u.t.otick](u, W, T);
  };
  // Saitama: away at the sale, or just back from it.
  OTICKS.saitama = (u, W) => {
    if (!(u.opmAway > 0)) return;
    u.casting = Math.max(u.casting, DT * 3); u.stun = 0;
    if ((u.opmAway -= DT) > 0) return;
    // Back from the shops, a little behind where he left, carrying the shopping.
    const s = homeSign(u), back = u.opmBack || { x: u.P.x, z: u.P.z };
    const x = clamp(back.x + s * 140, -FIELD_X + 30, FIELD_X - 30), z = clamp(back.z, 30, FIELD_Z - 30);
    moveBody(u, x - u.P.x, z - u.P.z);
    u.burrow = false; u.vanished = false; u.hidden = false; u.casting = 0; u.opmBag = true; u.target = null; u.retarget = 0;
    puff(W, u.P.x, groundH(u.P.x, u.P.z) + 4, u.P.z, 10, '#d8d0c0', 70, 6);
    callout(W, u, 'Got the eggs.', '#ffe14a');
    SFX.play('cash');
  };
  // King Engine: the heartbeat of the strongest man alive. Everyone close by freezes, sure they're about to die.
  OTICKS.king = (u, W) => {
    if ((u.opmBeat = (u.opmBeat || 0) - DT) > 0) return;
    u.opmBeat = u.t.beat || 2.8;
    const near = enemiesNear(u, W, u.P.x, u.P.z, u.t.engineR || 160)
      .filter(e => !e.t.steadfast && !e.t.colossal && !e.hidden)
      .map(e => ({ e, d: (e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2 })).sort((a, b) => a.d - b.d).slice(0, 6);
    for (const { e } of near) { e.daze = Math.max(e.daze, u.t.fear || 1.1); e.act = 'idle'; }
    fx(W, { kind: 'opm_heartbeat', u, life: 0.8, max: 0.8 });
    if (near.length) {
      if ((u.opmBeats = (u.opmBeats || 0) + 1) % 3 === 1) callout(W, u, 'BA-DUM BA-DUM', '#ff6b6b');
      SFX.play('opm_heartbeat');
    }
  };
  // Metal Bat: the more he's hurt, the harder (and faster) he swings.
  OTICKS.metalbat = u => {
    const f = u.hp / u.t.hp;
    if (f < 0.7) u.inspired = Math.max(u.inspired, 0.1);
    if (f < 0.4) u.overclock = Math.max(u.overclock, 0.1);
  };
  // Garou: every hero he beats makes him stronger. Each kill heals him and sends him into a frenzy.
  OTICKS.garou = (u, W) => {
    if (u.kills > (u.opmK || 0)) {
      u.opmK = u.kills;
      u.hp = Math.min(u.t.hp, u.hp + u.t.hp * 0.12);
      u.inspired = Math.max(u.inspired, 4);
      const c = u.body.pts[J.CHEST];
      glowBits(W, c.x, c.y, c.z, 6, ['#8a5ad8', '#ffffff'], 40, 2.5);
    }
  };
  // Tunnelling (the Elder Centipede): a moving mound, then out from under the enemy.
  OTICKS.burrower = (u, W) => {
    if (!(u.opmTunnel > 0)) return;
    u.opmTunnel -= DT; u.casting = Math.max(u.casting, DT * 3);
    const g = u.opmGoal, dx = g.x - u.P.x, dz = g.z - u.P.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    if (d > 10) { const st = Math.min(d, 520 * DT); moveBody(u, dx / d * st, dz / d * st); u.fx = dx / d; u.fz = dz / d; }
    if (Math.random() < 0.4) puff(W, u.P.x, 2, u.P.z, 2, '#7a5a3a', 60, 10);
    if (u.opmTunnel > 0 && d > 10) return;
    u.opmTunnel = 0; u.burrow = false; u.casting = 0.4;
    const R0 = u.t.eruptR || 110;
    for (const e of enemiesNear(u, W, u.P.x, u.P.z, R0)) shove(e, u.P.x, u.P.z, 500, 1000, W, u, u.t.eruptDmg || 150);
    for (const q of u.body.pts) addVel(q, 0, 380, 0);
    W.shake = Math.max(W.shake, 14);
    W.flashes.push({ x: u.P.x, y: 6, z: u.P.z, life: 0.5, max: 0.5, r: R0 });
    puff(W, u.P.x, 4, u.P.z, 24, '#7a5a3a', 200, 16);
    SFX.play('slam'); SFX.play('roar');
  };

  // ---------- hooks ----------
  // Saitama: nothing really hurts him. (Half damage; none at all while he's off at the shops.)
  HURT_HOOKS.opm_saitama = (e, dmg) => (e.opmAway > 0 ? 0 : dmg * (e.t.toughness || 0.5));
  // Superalloy Darkshine: blades and fists bounce off (piercing hits still get through).
  HURT_HOOKS.opm_superalloy = (e, dmg, from, W, src, flags) => (flags & PIERCE ? dmg : dmg * 0.65);
  // Garou and Silver Fang: Flowing Water. A close-up blow is turned aside and the attacker eats a counter.
  HURT_HOOKS.opm_counter = (e, dmg, from, W, src, flags) => {
    if (!e.alive || !from || !src || src === e || !src.alive || (flags & BLAST) || e.stun > 0 || e.casting > 0 || dmg <= 0) return dmg;
    const dx = src.P.x - e.P.x, dz = src.P.z - e.P.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    if (d > 70 * Math.max(1, src.S) + src.r || R() >= (e.t.counter || 0.3)) return dmg;
    e.fx = dx / d; e.fz = dz / d;
    later(W, 0.06, () => {
      if (!e.alive || !src.alive) return;
      const k = e.t.counterKnock || 700;
      hurt(src, Math.max(dmg, e.t.dmg) * 1.2, e.fx * k, k * 0.5, e.fz * k, null, W, e);
      const c = src.body.pts[J.CHEST];
      sparks(W, c.x, c.y, c.z, 6);
      fx(W, { kind: 'opm_flow', x: e.P.x, y: e.body.pts[J.CHEST].y, z: e.P.z, fx: e.fx, fz: e.fz, life: 0.35, max: 0.35, color: e.t.flowColor || '#bfe9ff' });
      if ((e.opmCounters = (e.opmCounters || 0) + 1) % 4 === 1) callout(W, e, e.t.counterCall || 'COUNTER', e.t.flowColor || '#bfe9ff');
      SFX.play('thud');
    });
    return 0;
  };
  // Mumen Rider never gives up: the first time he goes down he loses the bike, the second time he still gets back up.
  DEATHS.opm_getup = (e, W) => {
    if (e.opmObliterated) return;
    const n = e.opmDowns = (e.opmDowns || 0) + 1;
    if (n > 2) { callout(W, e, 'JUSTICE... CRASH...', '#9fe8ff'); return; }
    later(W, 2.4, () => revive(e, W, 'opm_mumenfoot', n === 1 ? 0.6 : 0.4, n === 1 ? 'I WON\'T GIVE UP!' : 'NOT... YET...!', '#9fe8ff'));
  };
  // Zombieman: regenerates from anything. He's back up two seconds later, three times over.
  DEATHS.opm_zombie = (e, W) => {
    if (e.opmObliterated) return;
    const n = e.opmDowns = (e.opmDowns || 0) + 1;
    if (n > 3) return;
    later(W, 2.2, () => revive(e, W, 'opm_zombieman', 0.6, ['...That hurt.', 'I can\'t die.', 'Still here.'][n - 1], '#c8c0b0'));
  };
  DEATHS.opm_king = (e, W) => callout(W, e, 'I JUST LIKE VIDEO GAMES...', '#ffe14a');
  DEATHS.opm_genos = (e, W) => { const c = e.body.pts[J.CHEST]; sparks(W, c.x, c.y, c.z, 20); callout(W, e, 'SENSEI...', '#ffd166'); };
  DEATHS.opm_boros = (e, W, src) => callout(W, e, src && src.key === 'opm_saitama' ? 'YOU REALLY ARE... STRONG.' : 'IMPOSSIBLE...', '#9fe8ff', true);
  STARTS.opm_saitama = (u, W) => callout(W, u, atSupermarket() ? 'Eggs are half price today.' : 'OK.', '#ffe14a');

  // ---------- poses ----------
  Object.assign(CAST_POSES, {
    // Bored: hands behind the head, or picking his nose.
    opm_bored: u => (u.opmPick
      ? { r: [7, 11, 2, 0.15, 1, -0.4], l: [1, -18, -6, 0.1, -1, 0] }
      : { r: [-3, 12, 5, -0.4, 1, -0.3], l: [-3, 12, -5, -0.4, 1, 0.3] }),
    // Consecutive Normal Punches: a blur of fists.
    opm_flurry: (u, k, t) => {
      const a = dsin(t * 47 + u.phase) > 0;
      return { r: a ? [24, 2, 4, 1, 0, 0] : [8, 0, 7, 1, 0, 0], l: a ? [8, 0, -7, 1, 0, 0] : [24, 2, -4, 1, 0, 0] };
    },
    // The Serious Punch: wind up, then all the way through.
    opm_serious: (u, k) => (k < 0.5
      ? { r: [-6, 4, 9, -1, 0.2, 0.3], l: [12, 2, -5, 1, 0.1, 0] }
      : { r: [27, 2, 2, 1, 0, 0], l: [-4, -2, -8, -0.5, -0.5, 0] }),
    // A double-biceps flex.
    opm_flex: () => ({ r: [0, 8, 12, -0.2, 1, 0.3], l: [0, 8, -12, -0.2, 1, -0.3] }),
    // Psychic: one hand up and out, fingers spread.
    opm_psychic: (u, k, t) => ({ r: [12, 12 + dsin(t * 3) * 2, 8, 0.6, 1, 0.3], l: [10, 4, -9, 0.7, 0.3, -0.4] }),
  });

  // ---------- abilities ----------
  // Generic: fires s.n projectiles of kind s.proj at the target, fanned s.fan radians apart, from s.from.
  SKILLS.opm_shoot = {
    cast(u, W, T, d, s) {
      const n = s.n || 1;
      for (let i = 0; i < n; i++) later(W, (s.delay || 0.2) + i * (s.gap || 0.08), () => {
        if (!u.alive) return;
        const tgt = alive(T) ? T : nearestEnemy(u, W.units);
        if (!tgt) return;
        const pts = u.body.pts, S = u.S;
        const src = s.from === 'head' ? pts[J.HEAD] : s.from === 'lhand' ? pts[J.LHAND] : s.from === 'chest' ? pts[J.CHEST] : pts[J.RHAND];
        const from = { x: src.x + u.fx * 4 * S, y: src.y + (s.up || 2) * S, z: src.z + u.fz * 4 * S };
        const P0 = PROJ[s.proj];
        const to = s.ground ? { x: tgt.P.x + RR(-s.spread || 0, s.spread || 0), y: groundH(tgt.P.x, tgt.P.z), z: tgt.P.z + RR(-s.spread || 0, s.spread || 0) } : tgt.body.pts[J.CHEST];
        let v = s.ground ? aim(from, to, P0.speed, GRAV * P0.g, !!s.high) : lead(u, tgt, P0.speed, GRAV * P0.g, !!s.high);
        if (n > 1 && s.fan) {
          const a = (i - (n - 1) / 2) * s.fan, c = dcos(a), sn = dsin(a);
          v = { x: v.x * c - v.z * sn, y: v.y, z: v.x * sn + v.z * c };
        }
        const p = spawnProj(W, s.proj, from, jitter(v, SPREAD[s.proj] || 0), u);
        p.dmg = s.dmg; p.knock = s.knock || 300;
        SFX.play(s.sound || 'whoosh');
      });
    },
  };
  // Saitama gets bored: stands there for a couple of seconds, whatever is going on around him.
  SKILLS.opm_bored = {
    when: u => !(u.opmAway > 0),
    cast(u, W) {
      const lines = ['OK.', '...', 'Hm?', '*yawn*', 'Is it over?', 'OK.'];
      callout(W, u, lines[Math.floor(R() * lines.length)], '#ffe14a');
      u.opmPick = R() < 0.5 ? 1 : 0;
    },
  };
  // The supermarket's time sale. He has to go. He'll be back.
  SKILLS.opm_sale = {
    when: u => !atSupermarket() && !(u.opmAway > 0),
    cast(u, W, T, d, s) {
      callout(W, u, 'THE SUPERMARKET SALE!', '#ff6b6b', true);
      u.opmBack = { x: u.P.x, z: u.P.z };
      u.opmAway = s.away || 8;
      u.burrow = true; u.vanished = true; u.hidden = true;
      puff(W, u.P.x, groundH(u.P.x, u.P.z) + 4, u.P.z, 14, '#d8d0c0', 120, 7);
      fx(W, { kind: 'opm_dash', x: u.P.x, z: u.P.z, dx: homeSign(u), life: 0.6, max: 0.6 });
      SFX.play('whoosh');
    },
  };
  // Consecutive Normal Punches.
  SKILLS.opm_flurry = {
    cast(u, W, T, d, s) {
      const n = s.n || 12;
      every(W, 0.07, n, i => {
        if (!u.alive || u.opmAway > 0) return false;
        const last = i === n - 1, R0 = (s.r || 46) * u.S;
        for (const e of inFront(u, W, R0 * 0.6, R0)) {
          const k = last ? (s.knock || 900) : 50;
          hurt(e, s.dmg, u.fx * k, last ? k * 0.6 : 20, u.fz * k, u.P, W, u);
        }
        fx(W, { kind: 'opm_fists', u, life: 0.12, max: 0.12, color: s.color || '#ffffff' });
        SFX.play(last ? 'thud' : 'hit');
      });
    },
  };
  // Serious Series: Serious Punch. Whatever it hits is gone, and the sky splits behind it.
  SKILLS.opm_serious = {
    when: (u, W, T) => !(u.opmAway > 0) && (worthy(T) || u.hp < u.t.hp * 0.4),
    cast(u, W, T, d, s) {
      callout(W, u, 'Serious Series...', '#ff8a8a');
      later(W, (s.lock || 1.2) * 0.55, () => {
        if (!u.alive || u.opmAway > 0) return;
        const tgt = alive(T) ? T : nearestEnemy(u, W.units);
        let dx = u.fx, dz = u.fz, near = false;
        if (tgt) { const v = dirTo(u, tgt); if (v.d < 260 + tgt.r) { dx = v.x; dz = v.z; } near = v.d < (u.t.reach + 40) * 1.6 + tgt.r; }
        u.fx = dx; u.fz = dz;
        callout(W, u, 'SERIOUS PUNCH.', '#ffffff', true);
        if (near) {
          tgt.opmObliterated = true;
          hurt(tgt, 1e7, dx * 2400, 1400, dz * 2400, null, W, u, PIERCE);
        }
        for (const e of enemiesOnLine(u, W, u.P.x, u.P.z, dx, dz, 1100, 36)) if (e !== tgt || !near) hurt(e, s.dmg || 140, dx * 1600, 800, dz * 1600, null, W, u);
        const c = u.body.pts[J.CHEST];
        const from = { x: c.x + dx * 12, y: c.y, z: c.z + dz * 12 };
        W.beams.push({ a: u, from, end: { x: c.x + dx * 1100, y: c.y + 60, z: c.z + dz * 1100 }, life: 0.6, specium: true, color: '#fffbe6', width: 1.8 });
        W.flashes.push({ x: from.x + dx * 40, y: from.y, z: from.z + dz * 40, life: 0.5, max: 0.5, r: 150, bolt: true });
        fx(W, { kind: 'opm_skysplit', x: c.x, y: c.y, z: c.z, dx, dz, life: 2.5, max: 2.5 });
        puff(W, c.x + dx * 60, 4, c.z + dz * 60, 30, '#e8e2d4', 300, 14);
        W.shake = Math.max(W.shake, 30);
        SFX.play('opm_serious');
      });
    },
  };
  // Genos's Incineration Cannon: a stream of fire straight through the enemy line.
  SKILLS.opm_incinerate = {
    cast(u, W, T, d, s) {
      later(W, 0.25, () => {
        if (!u.alive || !alive(T)) return;
        const h = u.body.pts[J.RHAND];
        fireBeam(u, W, T, { dmg: s.dmg, knock: s.knock || 350, width: 22, extra: s.extra || 140, color: '#ff9a3a', beamW: 1.3, life: 0.6, from: { x: h.x, y: h.y, z: h.z }, flashR: 60, shake: 4 });
        const bm = W.beams[W.beams.length - 1];
        for (let k = 0; k < 8; k++) { const t = k / 8; flame(W, lerp(bm.from.x, bm.end.x, t), lerp(bm.from.y, bm.end.y, t), lerp(bm.from.z, bm.end.z, t)); }
        SFX.play('roar');
      });
    },
  };
  // Machine Gun Blows: a hundred punches a second on whoever is in front.
  SKILLS.opm_machinegun = {
    cast(u, W, T, d, s) {
      const n = s.n || 10;
      every(W, 0.07, n, i => {
        if (!u.alive) return false;
        const last = i === n - 1, tgt = alive(T) ? T : null;
        const list = tgt && dirTo(u, tgt).d < (u.t.reach || 40) * 1.6 + 30 + tgt.r ? [tgt] : inFront(u, W, 26 * u.S, 30 * u.S).slice(0, 1);
        for (const e of list) { const k = last ? (s.knock || 700) : 40; hurt(e, s.dmg, u.fx * k, last ? k * 0.5 : 10, u.fz * k, u.P, W, u); }
        fx(W, { kind: 'opm_fists', u, life: 0.12, max: 0.12, color: '#ffb347' });
        SFX.play(last ? 'thud' : 'hit');
      });
    },
  };
  // Genos's self-destruct: when all else fails, take them with him.
  SKILLS.opm_selfdestruct = {
    cast(u, W, T, d, s) {
      fx(W, { kind: 'opm_glow', u, color: '#ff5a2a', life: s.lock || 1.4, max: s.lock || 1.4 });
      later(W, (s.lock || 1.4) * 0.9, () => {
        if (!u.alive) return;
        const c = u.body.pts[J.CHEST];
        explode(W, c.x, c.y, c.z, s.dmg || 260, 1300, s.r || 120, u, 0, true);
        W.shake = Math.max(W.shake, 18);
        u.vanished = true;
        kill(u, W, null);
        puff(W, c.x, c.y, c.z, 20, '#5d5866', 160, 12);
        SFX.play('boom');
      });
    },
  };
  // Tatsumaki: lift a whole crowd into the air, then throw it away.
  SKILLS.opm_fling = {
    cast(u, W, T, d, s) {
      const cx = T.P.x, cz = T.P.z, R0 = s.r || 110;
      const vic = enemiesNear(u, W, cx, cz, R0).filter(liftable).slice(0, s.n || 10);
      for (const e of vic) {
        launch(e, RR(-30, 30), 480, RR(-30, 30));
        e.stun = Math.max(e.stun, 1.6); e.act = 'idle'; e.casting = 0;
      }
      fx(W, { kind: 'opm_tk', x: cx, z: cz, r: R0, life: 0.9, max: 0.9 });
      fx(W, { kind: 'opm_lifted', list: vic, life: 0.8, max: 0.8 });
      SFX.play('whoosh');
      later(W, 0.55, () => {
        for (const e of vic) {
          if (!e.alive) continue;
          const v = dirTo(u, e), k = s.knock || 700;
          launch(e, v.x * k, -300, v.z * k);
          hurt(e, s.dmg, 0, 0, 0, null, W, u);
          if (e.alive) e.stun = Math.max(e.stun, 1.2);
        }
        W.shake = Math.max(W.shake, 6);
        SFX.play('thud');
      });
    },
  };
  // Tatsumaki's barrier: projectiles turn around in mid-air, and blows land softer.
  SKILLS.opm_barrier = {
    when: (u, W) => incoming(u, W, 260) > 0 || u.hp < u.t.hp * 0.85,
    cast(u, W, T, d, s) {
      const dur = s.dur || 3, R0 = s.r || 80;
      u.ward = Math.max(u.ward, dur);
      fx(W, { kind: 'opm_barrier', u, r: R0, life: dur, max: dur, color: s.color || '#6af08a' });
      every(W, DT * 2, Math.round(dur / DT / 2), () => {
        if (!u.alive) return false;
        for (const p of W.projs) {
          if (p.dead || p.stuck || p.team === u.team || p.team < 0) continue;
          const dx = p.x - u.P.x, dz = p.z - u.P.z;
          if (dx * dx + dz * dz > R0 * R0 || dx * p.vx + dz * p.vz > 0) continue;
          p.vx = -p.vx; p.vz = -p.vz; p.vy = Math.abs(p.vy) * 0.5 + 60;
          p.team = u.team; p.owner = u; p.hits = [];
          glowBits(W, p.x, p.y, p.z, 4, ['#6af08a', '#ffffff'], 40, 2.5);
        }
      });
      SFX.play('chime');
    },
  };
  // Crushed by telekinesis: through armour, through hardening.
  SKILLS.opm_crush = {
    cast(u, W, T, d, s) {
      fx(W, { kind: 'opm_squeeze', T, life: 0.7, max: 0.7, color: s.color || '#6af08a' });
      later(W, 0.4, () => {
        if (!u.alive || !alive(T)) return;
        hurt(T, s.dmg, 0, -200, 0, null, W, u, PIERCE);
        if (T.alive && !T.t.colossal) { T.stun = Math.max(T.stun, 1.2); T.act = 'idle'; T.casting = 0; }
        const c = T.body.pts[J.CHEST];
        glowBits(W, c.x, c.y, c.z, 10, ['#6af08a', '#ffffff'], 60, 3);
        SFX.play('thud');
      });
    },
  };
  // A rain of debris, torn out of the street and dropped on the enemy.
  SKILLS.opm_debris = {
    cast(u, W, T, d, s) {
      const cx = T.P.x, cz = T.P.z;
      for (let i = 0; i < (s.n || 10); i++) later(W, 0.3 + i * 0.07, () => {
        if (!u.alive) return;
        const x = cx + RR(-s.spread, s.spread), z = clamp(cz + RR(-s.spread, s.spread), 10, FIELD_Z - 10);
        const p = spawnProj(W, 'opm_rubble', { x: x - u.fx * 60, y: 420 + R() * 120, z }, { x: u.fx * 120, y: -260, z: 0 }, u);
        p.dmg = s.dmg; p.knock = s.knock || 350;
      });
      SFX.play('whoosh');
    },
  };
  // Mumen Rider's Justice Crash, the Armoured Titan's charge with a bicycle.
  // (Uses the shared 'charge' ability from aot.js.)
  // Whirlwind Iron Cutting Fist (Garou): everyone around him, three times.
  SKILLS.opm_whirlwind = {
    cast(u, W, T, d, s) {
      every(W, 0.12, s.n || 3, i => {
        if (!u.alive) return false;
        const last = i === (s.n || 3) - 1;
        for (const e of enemiesNear(u, W, u.P.x, u.P.z, (s.r || 64) * u.S)) shove(e, u.P.x, u.P.z, last ? (s.knock || 800) : 120, last ? 400 : 60, W, u, s.dmg);
        fx(W, { kind: 'opm_whirl', u, r: (s.r || 64) * u.S, life: 0.14, max: 0.14, color: s.color || '#d8d0ff' });
        SFX.play(last ? 'thud' : 'hit');
      });
    },
  };
  // Silver Fang's Water Stream Rock Smashing Fist: a flowing barrage across the whole arc in front.
  SKILLS.opm_waterstream = {
    cast(u, W, T, d, s) {
      const n = s.n || 8;
      every(W, 0.08, n, i => {
        if (!u.alive) return false;
        const last = i === n - 1, R0 = (s.r || 56) * u.S;
        for (const e of inFront(u, W, R0 * 0.55, R0)) { const k = last ? (s.knock || 900) : 60; hurt(e, s.dmg, u.fx * k, last ? k * 0.5 : 20, u.fz * k, u.P, W, u); }
        fx(W, { kind: 'opm_flow', x: u.P.x, y: u.body.pts[J.CHEST].y, z: u.P.z, fx: u.fx, fz: u.fz, life: 0.25, max: 0.25, color: '#bfe9ff' });
        SFX.play(last ? 'thud' : 'hit');
      });
    },
  };
  // Atomic Samurai's Atomic Slash: a hundred cuts in an instant, everywhere around the target.
  SKILLS.opm_atomicslash = {
    cast(u, W, T, d, s) {
      const cx = alive(T) && d < 200 ? T.P.x : u.P.x + u.fx * 60, cz = alive(T) && d < 200 ? T.P.z : u.P.z + u.fz * 60, R0 = s.r || 100;
      later(W, 0.4, () => {
        if (!u.alive) return;
        fx(W, { kind: 'opm_slashes', x: cx, y: groundH(cx, cz), z: cz, r: R0, life: 0.6, max: 0.6 });
        every(W, 0.06, s.n || 4, i => {
          for (const e of enemiesNear(u, W, cx, cz, R0)) hurt(e, s.dmg, RR(-80, 80), 80, RR(-80, 80), null, W, u);
          SFX.play('hit');
        });
      });
    },
  };
  // A dash straight through the target's line, cutting everyone on it (Atomic Samurai's quick-draw, Sonic).
  SKILLS.opm_dashcut = {
    cast(u, W, T, d, s) {
      const v = dirTo(u, T), len = Math.min(v.d + (s.over || 50), s.max || 320);
      const x0 = u.P.x, z0 = u.P.z;
      const hit = enemiesOnLine(u, W, x0, z0, v.x, v.z, len, s.width || 22);
      const tx = clamp(x0 + v.x * len, -FIELD_X + 20, FIELD_X - 20), tz = clamp(z0 + v.z * len, 15, FIELD_Z - 15);
      moveBody(u, tx - x0, tz - z0);
      u.fx = -v.x; u.fz = -v.z;
      fx(W, { kind: 'opm_streak', x0, z0, x1: tx, z1: tz, y: u.body.pts[J.CHEST].y, life: 0.4, max: 0.4, color: s.color || '#e4e9f0' });
      later(W, 0.12, () => {
        for (const e of hit) { if (!e.alive) continue; hurt(e, s.dmg, v.x * 300, 120, v.z * 300, null, W, u); const c = e.body.pts[J.CHEST]; sparks(W, c.x, c.y, c.z, 6); }
        SFX.play('hit');
      });
      SFX.play('whoosh');
    },
  };
  // One big blow on the target after a short wind-up: Darkshine Punch, Metal Bat's home run.
  SKILLS.opm_bigblow = {
    cast(u, W, T, d, s) {
      later(W, s.delay || 0.3, () => {
        if (!u.alive || !alive(T)) return;
        const v = dirTo(u, T);
        if (v.d > (u.t.reach || 40) * 1.7 + T.r + 10) return;
        const k = s.knock || 1300;
        hurt(T, s.dmg, v.x * k, k * (s.up || 0.6), v.z * k, u.P, W, u, s.pierce ? PIERCE : 0);
        const c = T.body.pts[J.CHEST];
        sparks(W, c.x, c.y, c.z, 10);
        W.flashes.push({ x: c.x, y: c.y, z: c.z, life: 0.25, max: 0.25, r: 30 });
        W.shake = Math.max(W.shake, 7);
        SFX.play(s.sound || 'thud');
      });
    },
  };
  // A flurry of hits on the target and anyone right next to it (Angel Rush, Mosquito swarms).
  SKILLS.opm_rush = {
    cast(u, W, T, d, s) {
      const n = s.n || 8;
      every(W, 0.08, n, i => {
        if (!u.alive) return false;
        const last = i === n - 1;
        for (const e of inFront(u, W, 24 * u.S, (s.r || 34) * u.S)) { const k = last ? (s.knock || 800) : 40; hurt(e, s.dmg, u.fx * k, last ? k * 0.5 : 10, u.fz * k, u.P, W, u); }
        fx(W, { kind: 'opm_fists', u, life: 0.12, max: 0.12, color: s.color || '#ff9ad0' });
        SFX.play(last ? 'thud' : 'hit');
      });
    },
  };
  // A power-up: s.buff seconds of the unit's buffDmg/buffSpeed, and some health back.
  SKILLS.opm_powerup = {
    cast(u, W, T, d, s) {
      u.buff = Math.max(u.buff, s.buff || 10);
      if (s.heal) u.hp = Math.min(u.t.hp, u.hp + u.t.hp * s.heal);
      if (s.hard) u.hard = Math.max(u.hard, s.hard);
      const c = u.body.pts[J.CHEST];
      glowBits(W, c.x, c.y, c.z, 18, s.glow || ['#ffffff', '#ffd166'], 80, 3 * u.S);
      W.flashes.push({ x: c.x, y: c.y, z: c.z, life: 0.4, max: 0.4, r: 40 * u.S, heal: true });
      SFX.play(s.sound || 'chime');
    },
  };
  // Hardening, for one: Superalloy Darkshine's body.
  SKILLS.opm_harden = {
    cast(u, W, T, d, s) {
      u.hard = Math.max(u.hard, s.dur || 2.5);
      fx(W, { kind: 'opm_glow', u, color: s.color || '#c9d1dc', life: s.dur || 2.5, max: s.dur || 2.5 });
      SFX.play('clank');
    },
  };
  // Turns into another form: Child Emperor's Brave Giant, Carnage Kabuto, Vaccine Man at full size.
  SKILLS.opm_morph = {
    cast(u, W, T, d, s) {
      later(W, s.delay || 0.5, () => {
        if (!u.alive) return;
        const x = u.P.x, z = u.P.z, g = groundH(x, z);
        morph(u, s.into, W, s.keep);
        if (s.hpTo) u.hp = u.t.hp * s.hpTo;
        puff(W, x, g + 30 * u.S, z, 24, s.smoke || '#f4f4f4', 120 + 40 * u.S, 9 * u.S);
        W.flashes.push({ x, y: g + 20 * u.S, z, life: 0.5, max: 0.5, r: 50 * u.S, bolt: true });
        for (const e of enemiesNear(u, W, x, z, 40 * u.S)) shove(e, x, z, 500, 300, W, u, 20);
        W.shake = Math.max(W.shake, 10);
        if (s.after) callout(W, u, s.after, s.color);
        SFX.play(s.sound || 'roar');
      });
    },
  };
  // Mosquito Girl drinks: the target loses blood, she gains it, and after a few she's engorged and much stronger.
  SKILLS.opm_drain = {
    cast(u, W, T, d, s) {
      later(W, 0.2, () => {
        if (!u.alive || !alive(T)) return;
        if (dirTo(u, T).d > (u.t.reach || 30) * 2 + T.r + 10) return;
        hurt(T, s.dmg, 0, 30, 0, u.P, W, u);
        u.hp = Math.min(u.t.hp, u.hp + s.dmg);
        const c = T.body.pts[J.CHEST];
        puff(W, c.x, c.y, c.z, 5, '#c0202a', 40, 3);
        if ((u.opmFed = (u.opmFed || 0) + 1) >= (s.feed || 3) && !(u.buff > 0)) {
          u.opmFed = 0; u.buff = s.buff || 12;
          callout(W, u, 'SO MUCH BLOOD!', '#ff5f5f');
        }
        SFX.play('slurp');
      });
    },
  };
  // Summons: Sonic's afterimages, Mosquito Girl's swarm, Boros's crew.
  SKILLS.opm_summon = {
    when: (u, W, T, d, s) => owned(u, W, s.unit) < (s.max || 6),
    cast(u, W, T, d, s) {
      const room = (s.max || 6) - owned(u, W, s.unit);
      for (let i = 0; i < Math.min(s.n || 3, room); i++) {
        const a = R() * TAU, r = (s.dist || 30) + R() * 20;
        const n = spawnUnit(W, s.unit, u.P.x + dcos(a) * r, clamp(u.P.z + dsin(a) * r, 20, FIELD_Z - 20), u);
        if (s.inspire) n.inspired = s.inspire;
      }
      if (s.smoke) puff(W, u.P.x, 20, u.P.z, 10, s.smoke, 70, 6);
      SFX.play(s.sound || 'poof');
    },
  };
  // King's bluff: the most dangerous enemy nearby takes one look at him and thinks better of it.
  SKILLS.opm_kingstare = {
    when: (u, W) => !!stareTarget(u, W),
    cast(u, W, T, d, s) {
      const e = stareTarget(u, W);
      e.peace = Math.max(e.peace, s.dur || 4); e.act = 'idle'; e.casting = 0;
      callout(W, e, '...!?', '#9fe8ff');
      fx(W, { kind: 'opm_sweat', T: e, life: s.dur || 4, max: s.dur || 4 });
      SFX.play('opm_heartbeat');
    },
  };
  function stareTarget(u, W) {
    let best = null, bc = -1;
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.burrow || e.hidden || e.t.colossal || e.peace > 0) continue;
      const dx = e.P.x - u.P.x, dz = e.P.z - u.P.z;
      if (dx * dx + dz * dz > 320 * 320) continue;
      if (e.t.cost > bc) { bc = e.t.cost; best = e; }
    }
    return best;
  }
  // Boros: the Collapsing Star Roaring Cannon. A beam that could destroy the surface of a planet.
  SKILLS.opm_collapsing = {
    cast(u, W, T, d, s) {
      fx(W, { kind: 'opm_charge', u, color: '#ff8ad8', life: s.lock || 1.8, max: s.lock || 1.8 });
      later(W, (s.lock || 1.8) * 0.75, () => {
        if (!u.alive) return;
        const tgt = alive(T) ? T : nearestEnemy(u, W.units);
        if (!tgt) return;
        const c = u.body.pts[J.CHEST];
        fireBeam(u, W, tgt, { dmg: s.dmg || 500, knock: 1600, width: s.width || 54, extra: 1200, color: '#ff8ad8', beamW: 2.6, life: 1.2, flags: PIERCE, flashR: 130, shake: 26,
          from: { x: c.x + u.fx * 12 * u.S, y: c.y, z: c.z + u.fz * 12 * u.S } });
        SFX.play('specium'); SFX.play('boom');
      });
    },
  };
  // The Elder Centipede: down into the ground, and up again under the enemy.
  SKILLS.opm_tunnel = {
    cast(u, W, T, d, s) {
      u.burrow = true; u.opmTunnel = s.dur || 1.6; u.opmGoal = { x: T.P.x, z: T.P.z };
      puff(W, u.P.x, 4, u.P.z, 20, '#7a5a3a', 160, 14);
      fx(W, { kind: 'opm_mound', u, life: (s.dur || 1.6) + 0.2, max: (s.dur || 1.6) + 0.2 });
      W.shake = Math.max(W.shake, 8);
      SFX.play('dig');
    },
  };

  // ---------- units ----------
  Object.assign(TYPES, {
    // ----- the Hero Association -----
    opm_saitama: U({ name: 'Saitama', cost: 3000, hp: 2400, S: 1, speed: 46, reach: 34, dmg: 170, cd: 1.3, knock: 1400, style: 'punch', anim: 0.5, hat: 'opm_saitama',
      steadfast: true, heavy: 6, pierce: true, onHurt: 'opm_saitama', onStart: 'opm_saitama', otick: 'saitama', toughness: 0.5,
      skills: [{ id: 'opm_sale', first: 30, cd: 999, once: true, lock: 0.2, away: 8 },
        { id: 'opm_serious', cd: 30, first: 3, range: 120, lock: 1.2, pose: 'opm_serious', dmg: 140 },
        { id: 'opm_bored', cd: 9, first: 6, lock: 2.6, pose: 'opm_bored' },
        { id: 'opm_flurry', cd: 8, first: 2, range: 60, crowd: 2, crowdR: 70, lock: 0.9, pose: 'opm_flurry', n: 12, dmg: 28, knock: 900, call: 'CONSECUTIVE NORMAL PUNCHES', color: '#ffe14a' }],
      blurb: 'A hero for fun. One normal punch flattens almost anything, and against something big he gets serious: one Serious Punch and it\'s gone. But he gets bored and just stands there, and halfway through the fight he remembers the supermarket sale.' }, HUMAN),
    opm_genos: U({ name: 'Genos', cost: 1100, hp: 360, S: 1, speed: 85, range: 300, dmg: 26, cd: 1.1, knock: 160, style: 'gun', proj: 'opm_incin', hat: 'opm_genos', heavy: 1.4, onDeath: 'opm_genos',
      skills: [{ id: 'opm_selfdestruct', hp: 0.2, once: true, lock: 1.4, pose: 'roar', dmg: 260, r: 120, call: 'SELF-DESTRUCT SEQUENCE!', color: '#ff7a4a' },
        { id: 'opm_machinegun', cd: 6, range: 70, lock: 0.8, pose: 'opm_flurry', n: 10, dmg: 13, knock: 700, call: 'MACHINE GUN BLOWS!', color: '#ffb347' },
        { id: 'opm_incinerate', cd: 7, first: 2, range: 340, lock: 0.7, pose: 'point', dmg: 70, call: 'INCINERATE!', color: '#ff9a3a' },
        { id: 'opm_shoot', cd: 14, first: 6, range: 380, crowd: 3, crowdR: 110, lock: 1, pose: 'both', proj: 'opm_incin', n: 7, fan: 0.12, gap: 0.06, dmg: 45, knock: 300, from: 'rhand', sound: 'sizzle', call: 'SPIRAL INCINERATION CANNONS!', color: '#ff9a3a' }],
      blurb: 'Saitama\'s cyborg disciple. Incineration blasts from his palms, a stream of fire through the enemy line, machine-gun punches up close, and when he\'s nearly wrecked, a self-destruct.' }, HUMAN),
    opm_tatsumaki: U({ name: 'Tatsumaki', cost: 2700, hp: 210, S: 0.78, fly: 26, speed: 62, range: 380, dmg: 30, cd: 1.5, knock: 320, style: 'cast', proj: 'opm_rubble', hat: 'opm_tatsumaki', anim: 0.9,
      skills: [{ id: 'opm_barrier', cd: 10, first: 1, lock: 0.3, pose: 'opm_psychic', dur: 2.5, r: 80 },
        { id: 'opm_fling', cd: 8, first: 2, range: 380, crowd: 2, crowdR: 110, lock: 0.8, pose: 'opm_psychic', r: 100, n: 7, dmg: 40, knock: 450, call: 'GET LOST!', color: '#6af08a' },
        { id: 'opm_crush', cd: 8, first: 4, range: 380, lock: 0.6, pose: 'opm_psychic', dmg: 120, call: 'You\'re annoying.', color: '#6af08a' },
        { id: 'opm_debris', cd: 15, first: 6, range: 440, lock: 1, pose: 'raise', n: 10, spread: 90, dmg: 50, knock: 400, call: 'HMPH.', color: '#6af08a' }],
      blurb: 'The Terrible Tornado, S-Class rank 2. Floats above the fight, throws the street at people, lifts whole crowds and flings them away, crushes the big ones, and turns arrows around in mid-air.' }, HUMAN),
    opm_mumen: U({ name: 'Mumen Rider', cost: 160, hp: 110, S: 1, speed: 110, reach: 30, dmg: 14, cd: 1, knock: 220, style: 'punch', hat: 'opm_mumen', mount: true, bike: true, onDeath: 'opm_getup',
      skills: [{ id: 'charge', cd: 9, first: 1, range: 360, min: 90, lock: 0.9, dmg: 40, knock: 600, speed: 420, call: 'JUSTICE CRASH!', color: '#9fe8ff' },
        { id: 'speech', cd: 18, first: 4, lock: 0.6, pose: 'raise', r: 240, dur: 5, call: 'I\'LL FIGHT, WIN OR LOSE!', color: '#9fe8ff' }],
      blurb: 'C-Class rank 1, on his bicycle. Hopelessly outclassed by everything, and he never gives up: knocked down, he gets back up (twice). His courage makes everyone nearby fight harder.' }, HUMAN),
    opm_mumenfoot: U({ name: 'Mumen Rider', cost: 0, hp: 110, S: 1, speed: 56, reach: 30, dmg: 12, cd: 1, knock: 200, style: 'punch', hat: 'opm_mumen', onDeath: 'opm_getup',
      skills: [{ id: 'speech', cd: 14, first: 0.5, lock: 0.6, pose: 'raise', r: 260, dur: 5, call: 'I WON\'T RUN!', color: '#9fe8ff' }],
      blurb: 'Without his bike, still fighting.' }, HUMAN),
    opm_king: U({ name: 'King', cost: 380, hp: 150, S: 1.08, speed: 42, reach: 26, dmg: 3, cd: 2, knock: 60, style: 'punch', hat: 'opm_king', support: true, otick: 'king', beat: 2.6, fear: 1.2, engineR: 190, onDeath: 'opm_king',
      skills: [{ id: 'opm_kingstare', cd: 12, first: 3, lock: 0.8, pose: 'guard', dur: 4, call: 'Are you sure about this?', color: '#ffe14a' }],
      blurb: 'The Strongest Man on Earth (he isn\'t). The King Engine, his heart pounding in terror, makes every enemy near him freeze, sure they\'re about to die. One look from him and the most dangerous enemy around thinks better of it.' }, HUMAN),
    opm_puripuri: U({ name: 'Puri-Puri Prisoner', cost: 480, hp: 340, S: 1.15, fat: 1.25, speed: 58, reach: 34, dmg: 24, cd: 0.75, knock: 320, style: 'punch', hat: 'opm_puripuri', heavy: 1.4, buffDmg: 1.5, buffSpeed: 1.5,
      skills: [{ id: 'opm_powerup', hp: 0.6, once: true, lock: 0.6, pose: 'opm_flex', buff: 9999, heal: 0.15, glow: ['#ff9ad0', '#ffffff'], call: 'ANGEL STYLE!', color: '#ff9ad0', big: true },
        { id: 'opm_rush', cd: 6, first: 2, range: 60, lock: 0.8, pose: 'opm_flurry', n: 8, dmg: 14, knock: 800, call: 'ANGEL RUSH!', color: '#ff9ad0' }],
      blurb: 'S-Class, and serving time. Hurt badly, he goes ANGEL STYLE: the prison uniform comes off and he hits half again as hard and fast.' }, HUMAN),
    opm_bang: U({ name: 'Silver Fang', cost: 900, hp: 320, S: 1, speed: 70, reach: 36, dmg: 30, cd: 0.6, knock: 380, style: 'punch', hat: 'opm_bang', block: 0.45, heavy: 2,
      onHurt: 'opm_counter', counter: 0.35, counterCall: 'WATER STREAM!', flowColor: '#bfe9ff',
      skills: [{ id: 'opm_waterstream', cd: 6, first: 1.5, range: 80, lock: 0.8, pose: 'opm_flurry', n: 8, dmg: 16, knock: 900, call: 'WATER STREAM ROCK SMASHING FIST!', color: '#bfe9ff' }],
      blurb: 'Bang, S-Class rank 3, master of the Water Stream Rock Smashing Fist. Blocks almost half of what comes at him from the front, turns aside a third of close-up blows and hits back, and his flowing barrage sweeps the whole arc in front.' }, HUMAN),
    opm_atomic: U({ name: 'Atomic Samurai', cost: 950, hp: 280, S: 1, speed: 74, reach: 40, dmg: 40, cd: 0.75, knock: 300, style: 'chop', weapon: 'opm_katana', hat: 'opm_atomic', dodge: 0.25,
      skills: [{ id: 'opm_atomicslash', cd: 9, first: 3, range: 140, crowd: 2, crowdR: 100, lock: 0.7, pose: 'chop', r: 90, n: 4, dmg: 28, call: 'ATOMIC SLASH!', color: '#e4e9f0' },
        { id: 'opm_dashcut', cd: 6, first: 1, range: 260, min: 60, lock: 0.3, pose: 'point', dmg: 70, over: 60, max: 320, call: 'Hmph.', color: '#e4e9f0' }],
      blurb: 'S-Class rank 4, swordmaster. Quick-draw dashes through the enemy line, and the Atomic Slash: a hundred cuts in an instant on everything around the target.' }, HUMAN),
    opm_metalbat: U({ name: 'Metal Bat', cost: 520, hp: 340, S: 1.05, speed: 62, reach: 36, dmg: 30, cd: 0.9, knock: 650, style: 'chop', weapon: 'opm_metalbat', hat: 'opm_metalbat', steadfast: true, otick: 'metalbat',
      skills: [{ id: 'opm_bigblow', cd: 7, first: 2, range: 70, lock: 0.5, pose: 'chop', dmg: 70, knock: 1500, up: 0.7, sound: 'tung', call: 'HOME RUN!', color: '#ffd166' },
        { id: 'opm_powerup', hp: 0.35, once: true, lock: 0.5, pose: 'roar', buff: 1, heal: 0.25, glow: ['#ff6b6b', '#ffd166'], sound: 'roar', call: 'FIGHTING SPIRIT!', color: '#ff6b6b' }],
      blurb: 'S-Class delinquent with a metal bat. Nothing knocks him down, and the more he\'s hurt the harder and faster he swings: faster below 70% health, half again as hard below 40%.' }, HUMAN),
    opm_childemperor: U({ name: 'Child Emperor', cost: 1300, hp: 160, S: 0.72, speed: 56, range: 330, dmg: 14, cd: 0.9, knock: 120, style: 'laser', hat: 'opm_childemperor',
      skills: [{ id: 'opm_morph', hp: 0.7, once: true, lock: 1, pose: 'raise', into: 'opm_bravegiant', smoke: '#e8eef4', after: 'BRAVE GIANT, ONLINE!', color: '#7fd6ff', sound: 'launch', call: 'BRAVE GIANT!' },
        { id: 'opm_morph', first: 12, cd: 999, once: true, lock: 1, pose: 'raise', into: 'opm_bravegiant', smoke: '#e8eef4', after: 'BRAVE GIANT, ONLINE!', color: '#7fd6ff', sound: 'launch' },
        { id: 'opm_shoot', cd: 7, first: 2, range: 360, lock: 0.5, pose: 'head', proj: 'opm_missile', n: 4, gap: 0.1, ground: true, high: true, spread: 50, dmg: 35, knock: 300, from: 'head', up: 8, sound: 'launch', call: 'Backpack missiles!', color: '#7fd6ff' }],
      blurb: 'S-Class rank 5, ten years old. Lasers and missiles from his backpack; when he\'s hurt (or after twelve seconds) he climbs into Brave Giant, his mech.' }, HUMAN),
    opm_bravegiant: U({ name: 'Brave Giant', cost: 0, hp: 1200, S: 2.6, speed: 50, reach: 50, dmg: 70, cd: 1.4, knock: 900, style: 'punch', hat: 'opm_bravegiant', aoe: true, heavy: 2, steadfast: true,
      skills: [{ id: 'opm_shoot', cd: 8, first: 1, range: 520, min: 90, lock: 0.7, pose: 'point', proj: 'opm_rocketfist', n: 1, dmg: 110, knock: 900, from: 'rhand', sound: 'launch', call: 'ROCKET PUNCH!', color: '#7fd6ff' },
        { id: 'opm_incinerate', cd: 10, first: 4, range: 480, lock: 0.8, pose: 'both', dmg: 80, extra: 220, knock: 400, call: 'BRAVE BEAM!', color: '#7fd6ff' }],
      blurb: 'Child Emperor\'s giant robot.' }),
    opm_zombieman: U({ name: 'Zombieman', cost: 480, hp: 200, S: 1, speed: 54, range: 280, dmg: 18, cd: 1.1, knock: 120, style: 'gun', proj: 'bullet', weapon: 'opm_revolver', hat: 'opm_zombieman', regen: 6, onDeath: 'opm_zombie',
      blurb: 'S-Class rank 7, the man who can\'t die. Heals as he fights, and when he goes down he gets back up two seconds later, three times over.' }, HUMAN),
    opm_watchdog: U({ name: 'Watchdog Man', cost: 600, hp: 260, S: 1, speed: 120, reach: 28, dmg: 28, cd: 0.5, knock: 260, style: 'pounce', hat: 'opm_watchdog', dodge: 0.55,
      leap: true, leapMax: 320, leapFlight: 0.55, slam: 45, slamR: 45,
      skills: [{ id: 'claws', cd: 4, first: 1, range: 60, lock: 0.5, pose: 'crouch', dmg: 24, call: 'Woof.', color: '#f4f4f4' }],
      blurb: 'S-Class rank 8, the guardian of Q-City, in a dog suit. Bounds from one enemy to the next on all fours, and dodges more than half of everything.' }, HUMAN),
    opm_darkshine: U({ name: 'Superalloy Darkshine', cost: 850, hp: 720, S: 1.35, fat: 1.4, speed: 46, reach: 40, dmg: 55, cd: 1.2, knock: 900, style: 'punch', hat: 'opm_darkshine', heavy: 3, steadfast: true, onHurt: 'opm_superalloy',
      skills: [{ id: 'opm_bigblow', cd: 6, first: 2, range: 70, lock: 0.5, pose: 'chop', dmg: 150, knock: 1400, call: 'DARKSHINE PUNCH!', color: '#ffd166' },
        { id: 'opm_harden', cd: 13, hp: 0.75, lock: 0.6, pose: 'opm_flex', dur: 2.5, call: 'SUPERALLOY BODY!', color: '#c9d1dc' }],
      blurb: 'S-Class rank 9, a mountain of shining muscle. Nothing knocks him down, blades and fists do a third less, and when he flexes nothing gets through at all.' }, HUMAN),
    // ----- the Monster Association, and the rest -----
    opm_garou: U({ name: 'Garou', cost: 1100, hp: 480, S: 1, speed: 82, reach: 36, dmg: 32, cd: 0.55, knock: 360, style: 'punch', hat: 'opm_garou', dodge: 0.3, otick: 'garou',
      onHurt: 'opm_counter', counter: 0.35, counterCall: 'Too slow.', flowColor: '#d8d0ff', buffDmg: 1.6, buffSpeed: 1.3,
      skills: [{ id: 'opm_powerup', hp: 0.3, once: true, lock: 0.6, pose: 'roar', buff: 30, heal: 0.4, glow: ['#8a5ad8', '#ffffff', '#2a2433'], sound: 'roar', call: 'MONSTERIZATION!', color: '#b48aff', big: true },
        { id: 'opm_whirlwind', cd: 7, first: 2, range: 70, crowd: 2, crowdR: 70, lock: 0.5, pose: 'roar', n: 3, r: 64, dmg: 28, knock: 800, call: 'WHIRLWIND IRON CUTTING FIST!', color: '#d8d0ff' }],
      blurb: 'The Hero Hunter. Turns aside close-up blows and counters, gets stronger with every hero he beats (each one heals him and makes him faster), and when he\'s nearly beaten he becomes more monster than man.' }, HUMAN),
    opm_boros: U({ name: 'Lord Boros', cost: 3500, hp: 1800, S: 1.6, speed: 70, reach: 44, dmg: 62, cd: 1.2, knock: 420, style: 'punch', hat: 'opm_boros', aoe: true, heavy: 2, steadfast: true, regen: 6,
      armor: 0.2, armorHP: 400, leap: true, leapMax: 520, leapFlight: 0.8, slam: 70, slamR: 75, buffDmg: 1.5, buffSpeed: 1.6, onDeath: 'opm_boros',
      skills: [{ id: 'opm_collapsing', hp: 0.3, once: true, lock: 1.8, pose: 'both', dmg: 500, width: 54, call: 'COLLAPSING STAR ROARING CANNON!', color: '#ff8ad8', big: true },
        { id: 'opm_powerup', hp: 0.5, once: true, lock: 0.8, pose: 'roar', buff: 20, glow: ['#ff8ad8', '#ffffff', '#7fd6ff'], sound: 'roar', call: 'METEORIC BURST!', color: '#ff8ad8', big: true },
        { id: 'opm_shoot', cd: 7, first: 3, range: 460, min: 120, lock: 0.6, pose: 'both', proj: 'opm_energy', n: 3, fan: 0.15, dmg: 40, knock: 600, from: 'rhand', sound: 'zap', call: 'Is that all?', color: '#9fe8ff' }],
      blurb: 'Dominator of the Universe, from the stars with his Dark Matter Thieves. Regenerates, leaps onto crowds, armour that turns blows; hurt, he bursts into Meteoric Burst, and at the end, the Collapsing Star Roaring Cannon.' }),
    opm_darkmatter: U({ name: 'Dark Matter Thief', cost: 130, hp: 80, S: 1, speed: 52, range: 320, dmg: 14, cd: 1.8, knock: 80, style: 'gun', proj: 'opm_plasma', weapon: 'opm_blaster', hat: 'opm_darkmatter',
      blurb: 'One of Boros\'s alien raiders, with a plasma blaster.' }),
    opm_sonic: U({ name: 'Speed-o\'-Sound Sonic', cost: 600, hp: 170, S: 0.95, speed: 150, reach: 32, dmg: 32, cd: 0.45, knock: 220, style: 'dual', weapon: 'katana', hat: 'opm_sonic', dodge: 0.5,
      skills: [{ id: 'opm_summon', cd: 9, first: 0.5, lock: 0.3, pose: 'guard', unit: 'opm_afterimage', n: 3, max: 4, dist: 26, smoke: '#d8c8f0', sound: 'whoosh', call: 'AFTERIMAGES!', color: '#d8a8ff' },
        { id: 'opm_shoot', cd: 5, first: 2, range: 300, min: 60, lock: 0.4, pose: 'throw', proj: 'opm_shuriken', n: 3, fan: 0.1, gap: 0.05, dmg: 30, knock: 300, sound: 'whoosh', call: 'EXPLODING SHURIKEN!', color: '#d8a8ff' }],
      blurb: 'The ninja who\'s sworn to beat Saitama. Very fast, dodges half of everything, throws exploding shuriken, and leaves afterimages that enemies waste their blows on.' }),
    opm_afterimage: U({ name: 'Afterimage', cost: 0, hp: 1, S: 0.95, speed: 150, reach: 30, dmg: 10, cd: 0.6, knock: 120, style: 'dual', weapon: 'katana', body: 'opm_afterimage', taunt: true, poof: true,
      blurb: 'Sonic was here a moment ago.' }),
    opm_kabuto: U({ name: 'Carnage Kabuto', cost: 1800, hp: 1100, S: 2.0, speed: 75, reach: 46, dmg: 62, cd: 1.2, knock: 600, style: 'punch', hat: 'opm_kabuto', heavy: 2, armor: 0.35, armorHP: 500,
      skills: [{ id: 'opm_morph', hp: 0.4, once: true, lock: 1, pose: 'roar', into: 'opm_kabuto2', hpTo: 0.6, smoke: '#c0302a', after: 'CARNAGE MODE...', color: '#ff5f5f', call: 'You leave me no choice.', sound: 'roar' },
        { id: 'charge', cd: 8, first: 1.5, range: 420, min: 110, lock: 0.9, pose: 'guard', dmg: 35, knock: 900, speed: 500, call: 'BEETLE CHARGE!', color: '#ffb347' }],
      blurb: 'The House of Evolution\'s masterpiece: a beetle-armoured giant. Horn charges; armour that blunts blades; and when he\'s losing, Carnage Mode: faster, wilder, leaping on whoever he likes.' }),
    opm_kabuto2: U({ name: 'Carnage Kabuto (Carnage Mode)', cost: 0, hp: 1000, S: 2.2, speed: 125, reach: 46, dmg: 80, cd: 0.8, knock: 550, style: 'punch', hat: 'opm_kabuto2', aoe: true, heavy: 2, steadfast: true,
      leap: true, leapMax: 450, leapFlight: 0.6, slam: 100, slamR: 70,
      skills: [{ id: 'deviant', cd: 3.5, first: 1 }],
      blurb: 'Carnage Mode.' }),
    opm_deepsea: U({ name: 'Deep Sea King', cost: 1400, hp: 1250, S: 1.9, speed: 72, reach: 44, dmg: 70, cd: 1.1, knock: 800, style: 'punch', hat: 'opm_deepsea', regen: 10, heavy: 1.6, fat: 1.1,
      skills: [{ id: 'opm_shoot', cd: 7, first: 2, range: 320, min: 80, lock: 0.6, pose: 'head', proj: 'opm_acid', n: 3, fan: 0.12, ground: true, spread: 30, dmg: 40, knock: 120, from: 'head', sound: 'slurp', call: 'Pitiful.', color: '#9be84a' },
        { id: 'trunkFling', cd: 6, first: 3, range: 90, lock: 0.6, pose: 'slam', dmg: 60, call: 'I AM THE KING OF THE SEA!', color: '#7fd6c0' }],
      blurb: 'King of the Sea People, ashore. Spits acid that burns and slows, grabs people and hurls them, and his wounds close as he fights.' }),
    opm_vaccine: U({ name: 'Vaccine Man', cost: 1000, hp: 850, S: 2.0, speed: 50, reach: 46, dmg: 60, cd: 1.4, knock: 700, style: 'punch', hat: 'opm_vaccine', aoe: true,
      skills: [{ id: 'opm_morph', hp: 0.5, once: true, lock: 1, pose: 'roar', into: 'opm_vaccine2', keep: true, smoke: '#b06ad8', after: 'I AM THE WILL OF THE EARTH!', color: '#d8a8ff', call: 'You have angered me...', sound: 'roar' },
        { id: 'opm_shoot', cd: 7, first: 2, range: 420, min: 90, lock: 0.7, pose: 'both', proj: 'opm_vblast', n: 1, dmg: 90, knock: 900, from: 'chest', up: 6, sound: 'zap', call: 'HUMANITY IS A DISEASE!', color: '#d8a8ff' }],
      blurb: 'The Earth\'s own immune response to humanity. Energy blasts that knock whole squads flat; angered, he grows to twice the size.' }),
    opm_vaccine2: U({ name: 'Vaccine Man (enraged)', cost: 0, hp: 1000, S: 3.0, speed: 46, reach: 52, dmg: 85, cd: 1.6, knock: 1000, style: 'punch', hat: 'opm_vaccine', aoe: true, heavy: 1.4,
      skills: [{ id: 'opm_shoot', cd: 6, first: 1, range: 460, min: 90, lock: 0.7, pose: 'both', proj: 'opm_vblast', n: 2, fan: 0.2, dmg: 90, knock: 900, from: 'chest', up: 6, sound: 'zap' }],
      blurb: 'Vaccine Man, full size.' }),
    opm_mosquito: U({ name: 'Mosquito Girl', cost: 800, hp: 200, S: 0.95, fly: 26, speed: 110, reach: 28, dmg: 14, cd: 0.5, knock: 120, style: 'thrust', hat: 'opm_mosquito', dodge: 0.3, buffDmg: 1.7, buffSpeed: 1.3,
      skills: [{ id: 'opm_summon', cd: 8, first: 0.5, lock: 0.4, pose: 'raise', unit: 'opm_mosquitolet', n: 4, max: 10, dist: 20, sound: 'opm_buzz', call: 'Go, my children!', color: '#ff8a8a' },
        { id: 'opm_drain', cd: 3, first: 1, range: 50, lock: 0.4, pose: 'point', dmg: 35, feed: 3, buff: 12 }],
      blurb: 'A swarm of mosquitoes in the shape of a woman. Brings her swarm with her, drinks her enemies\' blood to heal, and after a few drinks she\'s engorged and far stronger.' }),
    opm_mosquitolet: U({ name: 'Mosquito', cost: 0, hp: 10, S: 0.35, fly: 14, speed: 60, reach: 12, dmg: 3, cd: 0.5, knock: 20, style: 'thrust', body: 'opm_mosquitolet', dodge: 0.3,
      blurb: 'One of Mosquito Girl\'s swarm.' }),
    opm_centipede: U({ name: 'Elder Centipede', cost: 3200, hp: 2300, S: 4.5, speed: 55, reach: 160, dmg: 44, cd: 2, knock: 140, style: 'punch', body: 'opm_centipede', aoe: true, colossal: true, heavy: 1.5,
      armor: 0.3, armorHP: 900, regen: 6, otick: 'burrower', eruptDmg: 70, eruptR: 90, anim: 0.9,
      skills: [{ id: 'opm_tunnel', cd: 20, first: 14, range: 750, min: 220, lock: 1.6, dur: 1.6, call: 'The ground shakes...', color: '#c9a86a' },
        { id: 'sweep', cd: 9, first: 3, range: 220, lock: 1.1, dmg: 70, knock: 600 },
        { id: 'opm_powerup', hp: 0.35, once: true, lock: 1, buff: 1, heal: 0.25, glow: ['#c9a86a', '#ffffff'], sound: 'roar', call: 'IT SHEDS ITS SKIN', color: '#c9a86a' }],
      blurb: 'Dragon-level: a centipede the size of a city block, with a rock-hard shell that blunts everything but piercing hits. Tunnels under the enemy and bursts out beneath them, sweeps whole squads aside, and sheds its skin to heal. Massed archers are its bane.' }),
  });
  // The Elder Centipede's shell grows back when it sheds.
  const shed = SKILLS.opm_powerup.cast;
  SKILLS.opm_powerup.cast = function (u, W, T, d, s) { shed(u, W, T, d, s); if (u.key === 'opm_centipede') { u.armorOff = false; u.armorHP = u.t.armorHP; } };

  ORDER.push('opm_mumen', 'opm_king', 'opm_zombieman', 'opm_puripuri', 'opm_metalbat', 'opm_watchdog', 'opm_darkshine', 'opm_bang', 'opm_atomic', 'opm_genos',
    'opm_childemperor', 'opm_tatsumaki', 'opm_saitama',
    'opm_darkmatter', 'opm_sonic', 'opm_mosquito', 'opm_vaccine', 'opm_garou', 'opm_deepsea', 'opm_kabuto', 'opm_centipede', 'opm_boros');

  // ---------- sounds ----------
  EXTRA_SFX.opm_heartbeat = (tone, noise) => { tone(70, 40, 0.14, 'sine', 0.6); setTimeout(() => tone(64, 36, 0.16, 'sine', 0.5), 170); };
  EXTRA_SFX.opm_serious = (tone, noise) => { noise(1.2, 'lowpass', 300, 1); tone(60, 25, 1.2, 'sine', 0.6); noise(0.6, 'highpass', 2500, 0.3); };
  EXTRA_SFX.opm_buzz = (tone) => { tone(520, 560, 0.4, 'sawtooth', 0.03); tone(610, 580, 0.4, 'sawtooth', 0.02); };

  // ---------- battles ----------
  Object.assign(EXTRA_PRESETS, {
    opm_heroes: { name: 'The Hero Association', build: (L, t) => {
      put(L, 'opm_tatsumaki', t, [[560, 280]]); put(L, 'opm_bang', t, [[300, 230]]); put(L, 'opm_atomic', t, [[300, 330]]);
      put(L, 'opm_genos', t, [[420, 200]]); put(L, 'opm_childemperor', t, [[520, 420]]); put(L, 'opm_metalbat', t, [[250, 140]]);
      put(L, 'opm_zombieman', t, [[420, 380]]); put(L, 'opm_watchdog', t, [[240, 440]]); put(L, 'opm_darkshine', t, [[260, 280]]);
      put(L, 'opm_puripuri', t, [[300, 470]]); put(L, 'opm_king', t, [[480, 300]]); put(L, 'opm_mumen', t, [[200, 60], [200, 500]]);
    } },
    opm_monsters: { name: 'The Monster Association', build: (L, t) => {
      put(L, 'opm_centipede', t, [[560, 280]]); put(L, 'opm_garou', t, [[280, 280]]);
      put(L, 'opm_kabuto', t, [[340, 160]]); put(L, 'opm_deepsea', t, [[340, 410]]); put(L, 'opm_vaccine', t, [[440, 280]]);
      put(L, 'opm_mosquito', t, [[400, 90]]); put(L, 'opm_sonic', t, [[230, 480]]);
    } },
    opm_aCity: { name: 'Saitama and the S-Class', build: (L, t) => {
      put(L, 'opm_saitama', t, [[300, 280]]); put(L, 'opm_genos', t, [[380, 200]]); put(L, 'opm_tatsumaki', t, [[560, 280]]);
      put(L, 'opm_bang', t, [[300, 160]]); put(L, 'opm_atomic', t, [[300, 400]]); put(L, 'opm_metalbat', t, [[240, 460]]);
      put(L, 'opm_zombieman', t, [[420, 380]]); put(L, 'opm_puripuri', t, [[240, 100]]); put(L, 'opm_king', t, [[480, 440]]);
    } },
    opm_borosArmy: { name: 'Lord Boros and the Dark Matter Thieves', build: (L, t) => {
      put(L, 'opm_boros', t, [[480, 280]]);
      put(L, 'opm_darkmatter', t, [[220, 60], [220, 140], [220, 220], [220, 340], [220, 420], [220, 500], [290, 100], [290, 180], [290, 380], [290, 460],
        [360, 60], [360, 500], [380, 220], [380, 340], [600, 140], [600, 420]]);
      put(L, 'opm_vaccine', t, [[400, 120]]); put(L, 'opm_deepsea', t, [[400, 440]]);
    } },
    opm_shoppers: { name: 'Saitama\'s shopping trip', build: (L, t) => {
      put(L, 'opm_saitama', t, [[340, 280]]); put(L, 'opm_genos', t, [[420, 200]]); put(L, 'opm_king', t, [[500, 360]]);
      put(L, 'opm_mumen', t, [[260, 120], [260, 440]]);
    } },
    opm_evolution: { name: 'The House of Evolution', build: (L, t) => {
      put(L, 'opm_kabuto', t, [[440, 280]]); put(L, 'opm_mosquito', t, [[320, 120]]); put(L, 'opm_vaccine', t, [[320, 440]]);
      put(L, 'opm_deepsea', t, [[560, 200]]); put(L, 'opm_sonic', t, [[260, 280]]);
    } },
  });
  Object.assign(EXTRA_SCENARIOS, {
    opm_war: { name: 'One Punch Man: Heroes vs the Monster Association', sides: ['opm_heroes', 'opm_monsters'], map: 'opmlair', unlimited: true },
    opm_boros: { name: 'One Punch Man: Lord Boros invades A-City', sides: ['opm_aCity', 'opm_borosArmy'], map: 'opmcityz', unlimited: true },
    opm_sale: { name: 'One Punch Man: The Supermarket Sale', sides: ['opm_shoppers', 'opm_evolution'], map: 'supercenter', unlimited: true },
  });
})();
