'use strict';
// Pokémon: a handful of famous faces (Pikachu, Charizard, Snorlax, Gengar, Gyarados, Mewtwo) and a lot of odder ones
// (Magikarp, Ditto, Psyduck, Jigglypuff, Wobbuffet, Sudowoodo, Slowpoke, Smeargle...), plus Team Rocket in their balloon.
// Simulation only; paint_pokemon.js draws it all. Everything here is deterministic: R()/RR() and dsin/dcos only.

(() => {
  const BASE = { block: 0, weapon: 'none', anim: 0.6, tick: 'pk' };
  const U = o => Object.assign({}, BASE, o);
  // Extra hurt() flags, read only by the hooks below: a water attack (Sudowoodo runs, Onix takes double),
  // and a blow that is itself a counter (so two Wobbuffet can't bounce one hit back and forth forever).
  // Electric moves get PK_ELEC: Gyarados takes double, Onix (rock and ground) hardly notices.
  const PK_WATER = 256, PK_REFL = 512, PK_ELEC = 1024;

  // ---------- helpers ----------
  const alive = T => T && T.alive;
  const foe = (u, T) => alive(T) && T.team !== u.team;
  const dist = (a, b) => Math.sqrt((a.P.x - b.P.x) ** 2 + (a.P.z - b.P.z) ** 2);
  const dirTo = (u, T) => {
    const dx = T.P.x - u.P.x, dz = T.P.z - u.P.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    return { x: dx / d, z: dz / d, d };
  };
  const launch = (e, vx, vy, vz) => { for (const q of e.body.pts) addVel(q, vx, vy, vz); };
  const moveBody = (u, dx, dz) => { for (const q of u.body.pts) { q.x += dx; q.z += dz; q.px += dx; q.pz += dz; } u.anchored = false; };
  // Puts a body's joint j at (x, y, z), keeping its pose, with no velocity left over: carried, not thrown.
  const place = (v, j, x, y, z) => {
    const q = v.body.pts[j], dx = x - q.x, dy = y - q.y, dz = z - q.z;
    for (const p of v.body.pts) { p.x += dx; p.y += dy; p.z += dz; p.px = p.x; p.py = p.y; p.pz = p.z; }
    v.anchored = false;
  };
  const homeSign = u => (u.home === 0 ? -1 : 1);
  const fx = (W, o) => { if (W.fx) W.fx.push(o); };
  const inFront = (u, W, fwd, r) => enemiesNear(u, W, u.P.x + u.fx * fwd, u.P.z + u.fz * fwd, r);
  const liftable = (e, max) => e.alive && !e.t.colossal && e.mass <= (max || 4.5) && !e.burrow && !e.grabbed && !e.pk_heldBy;
  // Calls fn(i) now and then every dt seconds, n times in all; fn returning false stops it early.
  const every = (W, dt, n, fn) => {
    let i = 0;
    const go = () => { if (fn(i) === false) return; if (++i < n) later(W, dt, go); };
    go();
  };
  const nearestFoe = (u, W, r) => {
    let best = null, bd = (r || 1e9) ** 2;
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.burrow || e.hidden) continue;
      const d = (e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  };
  const enemyFor = (u, W, T) => (foe(u, T) ? T : nearestFoe(u, W));
  // Where a move comes out of: the mouth, the head, the chest or a hand.
  const mouth = (u, which) => {
    const pts = u.body.pts, S = u.S;
    if (which === 'rhand') { const h = pts[J.RHAND]; return { x: h.x + u.fx * 3 * S, y: h.y + 2 * S, z: h.z + u.fz * 3 * S }; }
    if (which === 'chest') { const c = pts[J.CHEST]; return { x: c.x + u.fx * 9 * S, y: c.y, z: c.z + u.fz * 9 * S }; }
    if (which === 'hands') { const a = pts[J.LHAND], b = pts[J.RHAND]; return { x: (a.x + b.x) / 2 + u.fx * 4 * S, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 + u.fz * 4 * S }; }
    const h = pts[J.HEAD];
    return { x: h.x + u.fx * 8 * S, y: h.y - (which === 'head' ? -2 : 2) * S, z: h.z + u.fz * 8 * S };
  };
  const heal = (u, W, amt) => {
    if (!u.alive) return;
    u.hp = Math.min(u.t.hp, u.hp + amt);
    const c = u.body.pts[J.CHEST];
    glowBits(W, c.x, c.y, c.z, 6, ['#9be8a0', '#ffffff'], 40, 2.5 * Math.max(0.6, u.S));
  };

  // ---------- status: sleep and paralysis ----------
  // Asleep: knocked flat and out of it for a while. A hit wakes the sleeper (a song's sleep takes a few hits), unless it is
  // sleeping deeply (Snorlax).
  const canSleep = (e, W) => !!e && e.alive && !e.t.colossal && !e.burrow && !(e.pk_sleepUntil > W.time) && !(e.pk_awakeT > W.time) && !e.t.pk_insomnia;
  function sleep(e, W, dur, deep, toll) {
    if (!deep && !canSleep(e, W)) return false;
    if (!deep && e.t.steadfast) dur *= 0.6;
    e.stun = Math.max(e.stun, dur); e.act = 'idle'; e.casting = 0;
    if (e.held) dropVictim(e);
    e.pk_sleepUntil = Math.max(e.pk_sleepUntil || 0, W.time + dur);
    e.pk_sleepHp = e.hp; e.pk_deep = !!deep; e.pk_toll = toll || 0.5;
    fx(W, { kind: 'pk_zzz', T: e, life: dur, max: dur });
    if (!deep && !e.pk_watch) {
      e.pk_watch = true;
      const watch = () => {
        if (!e.alive || !(e.pk_sleepUntil > W.time)) { e.pk_watch = false; return; }
        if (e.hp < e.pk_sleepHp) e.pk_toll -= e.pk_sleepHp - e.hp;
        e.pk_sleepHp = e.hp;
        if (e.pk_toll < 0 && !e.pk_deep) { wake(e, W); e.pk_watch = false; return; }
        later(W, DT, watch);
      };
      later(W, DT, watch);
    }
    return true;
  }
  function wake(e, W) {
    e.pk_sleepUntil = 0; e.pk_deep = false;
    if (e.stun > 0.15) e.stun = 0.15;
    e.pk_awakeT = W.time + 2.5;   // a moment to come round before anything can put it under again
  }
  const asleep = (e, W) => !!e && e.alive && e.pk_sleepUntil > W.time && e.stun > 0;
  // Paralysed: slowed, and the first moment it can't move at all.
  function paralyze(e, W, dur) {
    if (!e.alive || e.t.colossal || e.burrow) return;
    e.slow = Math.max(e.slow, dur);
    e.cdT = Math.max(e.cdT, 0.5);
    if (e.stun <= 0 && !e.t.steadfast) { e.stun = 0.35; e.act = 'idle'; }
    e.pk_paraUntil = W.time + dur;
  }

  // ---------- Smeargle's Sketch: who used what, where ----------
  // Every Pokémon move below is caster-agnostic, so a Smeargle nearby can copy it exactly.
  function noteMove(u, W, id, s) {
    for (const sm of W.units) {
      if (!sm.alive || sm === u || sm.key !== 'pk_smeargle' || u.key === 'pk_smeargle') continue;
      if ((sm.P.x - u.P.x) ** 2 + (sm.P.z - u.P.z) ** 2 > 330 * 330) continue;
      sm.pk_sketch = { id, s, from: u.t.name };
    }
  }
  const MOVE = (id, def) => {
    const cast = def.cast;
    def.cast = function (u, W, T, d, s) { if (def.sketch) noteMove(u, W, id, s); return cast.call(this, u, W, T, d, s); };
    SKILLS[id] = def;
  };

  // ---------- projectiles ----------
  Object.assign(PROJ, {
    pk_spark: { speed: 900, g: 0, r: 3, life: 0.5 },       // Thundershock
    pk_psy: { speed: 560, g: 0, r: 6, life: 0.9 },         // Confusion, Psybeam
    pk_shadow: { speed: 430, g: 0.05, r: 8, life: 2.4 },   // Shadow Ball
    pk_paint: { speed: 480, g: 0.9, r: 4, life: 4 },       // Smeargle's paint
    pk_fire: { speed: 560, g: 0.15, r: 8, life: 2.2 },     // Fire Blast
    pk_bone: { speed: 520, g: 0, r: 5, life: 3 },          // Bonemerang
    pk_rock: { speed: 540, g: 1, r: 7, life: 6 },          // Rock Throw
    pk_twister: { speed: 230, g: 0, r: 16, life: 2.6 },    // Dragon Rage
    pk_bomb: { speed: 470, g: 1, r: 5, life: 6 },          // Team Rocket's bombs
  });
  Object.assign(SPREAD, { pk_spark: 0.03, pk_psy: 0.03, pk_shadow: 0.03, pk_paint: 0.06, pk_fire: 0.03, pk_bone: 0.02, pk_rock: 0.05, pk_twister: 0, pk_bomb: 0.07 });
  // Enemies of the projectile within R0 of it: damage, knockback away from it, and an optional extra.
  const splash = (p, W, R0, dmg, knock, then, flags) => {
    for (const e of W.units) {
      if (!e.alive || e.team === p.team || e.burrow) continue;
      const c = e.body.pts[J.CHEST], dx = e.P.x - p.x, dz = e.P.z - p.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
      if (d > R0 + e.r || Math.abs(c.y - p.y) > R0 + 30 * e.S) continue;
      const f = 1 - d / (R0 + e.r) * 0.4;
      hurt(e, dmg * f, dx / d * knock, knock * 0.5, dz / d * knock, null, W, p.owner, flags || 0);
      if (then && e.alive) then(e);
    }
  };
  const single = (after, fizz) => ({
    hit(p, e, W, nx, ny, nz, from) {
      const r = hurt(e, p.dmg * RR(0.9, 1.1), nx * p.knock, 50, nz * p.knock, from, W, p.owner, p.flags || PROJ[p.kind].flags || 0);
      if (r === DODGED) return false;
      if (after && e.alive && r === HIT) after(e, W, p);
      p.dead = true;
      return true;
    },
    ground(p, W, y) { p.dead = true; if (fizz) fizz(p, W, y); },
  });
  PROJ_HOOKS.pk_spark = single((e, W) => { if (R() < 0.15) paralyze(e, W, 2); }, (p, W, y) => sparks(W, p.x, y + 2, p.z, 3));
  PROJ.pk_spark.flags = PK_ELEC;
  PROJ_HOOKS.pk_psy = single(null, (p, W, y) => glowBits(W, p.x, y + 2, p.z, 3, ['#ff9ad8', '#ffd0ee'], 30, 2));
  PROJ_HOOKS.pk_paint = single((e, W, p) => { e.slow = Math.max(e.slow, 1.2); e.pk_paintT = W.time + 6; e.pk_paintCol = p.color; },
    (p, W, y) => puff(W, p.x, y + 1, p.z, 4, p.color || '#ff7ab0', 30, 3));
  const blastHook = (R0, color, then) => ({
    hit(p, e, W) { p.dead = true; splash(p, W, p.R0 || R0, p.dmg, p.knock, then); puff(W, p.x, p.y, p.z, 10, color, 90, 6); SFX.play('boom'); return true; },
    ground(p, W, y) { p.dead = true; p.y = y + 4; splash(p, W, p.R0 || R0, p.dmg, p.knock, then); puff(W, p.x, y + 4, p.z, 10, color, 90, 6); SFX.play('boom'); },
  });
  PROJ_HOOKS.pk_shadow = blastHook(36, '#5a3a7a');
  PROJ_HOOKS.pk_fire = {
    tick(p, W) { flame(W, p.x, p.y, p.z); },
    hit(p, e, W) { PROJ_HOOKS.pk_fire.ground(p, W, p.y); return true; },
    ground(p, W, y) {
      p.dead = true; p.y = y + 4;
      splash(p, W, p.R0 || 55, p.dmg, p.knock);
      for (let i = 0; i < 10; i++) flame(W, p.x + rand(-20, 20), y + rand(0, 18), p.z + rand(-20, 20));
      fx(W, { kind: 'pk_daimonji', x: p.x, y: y + 30, z: p.z, life: 0.8, max: 0.8 });
      SFX.play('boom');
    },
  };
  PROJ_HOOKS.pk_rock = {
    hit(p, e, W) { PROJ_HOOKS.pk_rock.ground(p, W, p.y); return true; },
    ground(p, W, y) { p.dead = true; p.y = y + 3; splash(p, W, 30, p.dmg, p.knock); puff(W, p.x, y + 3, p.z, 6, '#9a8a74', 60, 6); SFX.play('thud'); },
  };
  PROJ_HOOKS.pk_bomb = {
    hit(p, e, W) { p.dead = true; explode(W, p.x, p.y, p.z, p.dmg, p.knock, 45, p.owner, 0, true); return true; },
    ground(p, W, y) { p.dead = true; explode(W, p.x, y, p.z, p.dmg, p.knock, 45, p.owner, 0, true); },
  };
  // Dragon Rage: a twister that travels along the ground and does exactly 40 damage to everyone it passes through.
  PROJ_HOOKS.pk_twister = {
    tick(p, W) {
      p.y = groundH(p.x, p.z) + 10;
      if (Math.random() < 0.5) puff(W, p.x + rand(-8, 8), p.y, p.z + rand(-8, 8), 1, '#b8a8ff', 40, 5);
    },
    hit(p, e, W, nx, ny, nz) {
      hurt(e, p.dmg, nx * 160, 380, nz * 160, null, W, p.owner);
      if (e.alive && !e.t.steadfast && !e.t.colossal) { e.stun = Math.max(e.stun, 0.6); e.act = 'idle'; }
      return false;
    },
    ground(p) { p.dead = true; },
  };
  // Bonemerang: out to the target, and back to Cubone's hand, hitting on the way out and again on the way back.
  PROJ_HOOKS.pk_bone = {
    tick(p) {
      const o = p.owner;
      if (!o || !o.alive) { p.dead = true; if (o) o.pk_boneOut = false; return; }
      p.age = (p.age || 0) + DT;
      if (!p.back && p.age > p.out) { p.back = true; p.hits = []; }
      if (!p.back) return;
      const h = o.body.pts[J.RHAND], dx = h.x - p.x, dy = h.y - p.y, dz = h.z - p.z, L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      if (L < 14) { p.dead = true; o.pk_boneOut = false; return; }
      const sp = PROJ.pk_bone.speed * 1.1;
      p.vx = dx / L * sp; p.vy = dy / L * sp; p.vz = dz / L * sp;
    },
    hit(p, e, W, nx, ny, nz) {
      hurt(e, p.dmg, nx * p.knock, p.knock * 0.3, nz * p.knock, null, W, p.owner);
      SFX.play('clack');
      return false;
    },
    ground(p, W, y) { p.y = y + p.r; if (p.vy < 0) p.vy = 0; },
    wall() { return true; },
  };

  // ---------- ongoing effects ----------
  const PT = {};
  TICKS.pk = (u, W, active, T) => {
    TICKS.aot(u, W, active, T);   // charges (Volt Tackle, Brave Bird)
    if (!active || !u.alive) return;
    if (u.pk_cryT == null) u.pk_cryT = RR(0.2, 2.5);
    else if (u.pk_cryT > 0 && (u.pk_cryT -= DT) <= 0 && u.t.cry && R() < (u.t.cost >= 250 ? 1 : 0.3)) callout(W, u, u.t.cry, u.t.cryColor || '#ffe14a');
    if (u.pk_recharge > 0) {
      // After a Hyper Beam: it must recharge.
      u.pk_recharge -= DT;
      u.casting = Math.max(u.casting, DT * 2); u.castPose = 'pk_tired';
    }
    if (u.pk_sleepUntil > W.time && u.pk_deep) u.stun = Math.max(u.stun, 0.1);
    if (u.pk_rest > 0) restTick(u, W);
    if (u.pk_toss) tossTick(u, W);
    if (u.pk_bind) bindTick(u, W);
    if (u.pk_dig > 0) digTick(u, W);
    if (u.pk_grab) grabTick(u, W);
    if (u.t.ptick && PT[u.t.ptick]) PT[u.t.ptick](u, W, T);
  };

  // Snorlax (and anyone else who Rests): asleep, healing fast, snoring.
  function restTick(u, W) {
    u.pk_rest -= DT;
    if (u.pk_restRate) u.hp = Math.min(u.t.hp, u.hp + u.pk_restRate * DT);
    u.pk_sleepHp = u.hp;
    if ((u.pk_snore = (u.pk_snore || 0) - DT) <= 0 && u.t.snore) {
      u.pk_snore = 1.3;
      const R0 = 40 * u.S;
      for (const e of enemiesNear(u, W, u.P.x, u.P.z, R0)) {
        shove(e, u.P.x, u.P.z, 260, 120, W, u, u.t.snore);
        if (e.alive) { e.daze = Math.max(e.daze, 0.5); e.act = 'idle'; }
      }
      fx(W, { kind: 'pk_snore', u, life: 0.6, max: 0.6, r: R0 });
      SFX.play('pk_snore');
    }
    if (u.pk_rest <= 0) {
      u.pk_rest = 0; u.pk_restRate = 0; u.pk_doze = 0;
      wake(u, W); u.pk_awakeT = 0;
      callout(W, u, u.t.wakeCall || 'Yawn...', '#ffe14a');
    }
  }
  // Seismic Toss: up into the sky with the victim, a spin at the top, and all the way back down.
  function tossTick(u, W) {
    const k = u.pk_toss, T = k.T;
    k.t += DT;
    u.casting = Math.max(u.casting, DT * 3); u.castPose = 'pk_toss';
    if (!T.alive || T.pk_heldBy !== u || u.stun > 0 || k.t > 2.6) { endToss(u, W, false); return; }
    const top = 1.0, hang = 1.35, H = 230;
    let h;
    if (k.t < top) h = 30 + H * smooth(k.t / top);
    else if (k.t < hang) h = 30 + H;
    else h = 30 + H - (k.t - hang) * 700;
    const a = k.t * 9, R0 = 34 * u.S;
    const x = k.x0 + dcos(a) * R0 * Math.min(1, k.t * 2), z = k.z0 + dsin(a) * R0 * Math.min(1, k.t * 2);
    const g = groundH(x, z);
    place(u, J.PELVIS, x, g + Math.max(h, 28 * u.S), z);
    u.fx = -dsin(a); u.fz = dcos(a);
    const c = u.body.pts[J.CHEST];
    place(T, J.CHEST, c.x + u.fx * 14 * u.S, c.y - 4 * u.S, c.z + u.fz * 14 * u.S);
    T.stun = Math.max(T.stun, 0.3); T.act = 'idle'; T.casting = 0;
    if (k.t > hang && h <= 30) endToss(u, W, true);
  }
  function endToss(u, W, slam) {
    const k = u.pk_toss, T = k.T;
    u.pk_toss = null; u.casting = 0.3;
    if (T.pk_heldBy === u) T.pk_heldBy = null;
    if (!slam) return;
    const x = T.P.x, z = T.P.z, g = groundH(x, z);
    hurt(T, k.dmg, 0, -300, 0, null, W, u, PIERCE);
    if (T.alive && !T.t.steadfast) { T.stun = Math.max(T.stun, 1.4); T.act = 'idle'; }
    for (const e of enemiesNear(u, W, x, z, 60)) if (e !== T) shove(e, x, z, 600, 400, W, u, k.dmg * 0.25);
    W.shake = Math.max(W.shake, 12);
    W.flashes.push({ x, y: g + 6, z, life: 0.4, max: 0.4, r: 80 });
    puff(W, x, g + 4, z, 18, '#cdbb98', 150, 9);
    callout(W, u, 'SEISMIC TOSS!', '#ff9a3a');
    SFX.play('slam');
  }
  // Wrap / Bind: the victim is held in the coils, squeezed every so often.
  function bindTick(u, W) {
    const b = u.pk_bind, T = b.T;
    b.t -= DT;
    if (!T.alive || u.stun > 0 || b.t <= 0 || T.pk_heldBy !== u) { releaseBind(u, W); return; }
    T.stun = Math.max(T.stun, 0.2); T.act = 'idle'; T.casting = 0;
    const tx = u.P.x + u.fx * (24 * u.S + T.r), tz = u.P.z + u.fz * (24 * u.S + T.r);
    const dx = (tx - T.P.x) * 0.15, dz = (tz - T.P.z) * 0.15;
    for (const p of T.body.pts) { p.x += dx; p.z += dz; p.px = p.x - (p.x - p.px) * 0.5; p.pz = p.z - (p.z - p.pz) * 0.5; }
    if ((b.tick -= DT) <= 0) { b.tick = 0.4; hurt(T, b.dmg, 0, 0, 0, null, W, u); SFX.play('thud'); }
  }
  function releaseBind(u, W) {
    const T = u.pk_bind.T;
    u.pk_bind = null;
    if (T.pk_heldBy === u) T.pk_heldBy = null;
    if (T.alive) { const v = dirTo(u, T); launch(T, v.x * 300 / Math.max(1, T.mass), 200, v.z * 300 / Math.max(1, T.mass)); }
  }
  // Dig and Phantom Force: underground (or into the shadows) toward the goal, then out under the enemy.
  function digTick(u, W) {
    const s = u.pk_digS, g0 = u.pk_digGoal;
    u.pk_dig -= DT; u.casting = Math.max(u.casting, DT * 3);
    const dx = g0.x - u.P.x, dz = g0.z - u.P.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    if (d > 8) { const st = Math.min(d, (s.speed || 520) * DT); moveBody(u, dx / d * st, dz / d * st); u.fx = dx / d; u.fz = dz / d; }
    if (!s.shadow && Math.random() < 0.4) puff(W, u.P.x, groundH(u.P.x, u.P.z) + 2, u.P.z, 2, '#7a5a3a', 60, 6 * u.S);
    if (u.pk_dig > 0 && d > 8) return;
    u.pk_dig = 0; u.burrow = false; u.vanished = false; u.casting = 0.35;
    const T = nearestFoe(u, W, 400);
    if (T) { const v = dirTo(u, T); u.fx = v.x; u.fz = v.z; }
    const R0 = s.r || 70, x = u.P.x, z = u.P.z, g = groundH(x, z);
    for (const e of enemiesNear(u, W, x, z, R0)) shove(e, x, z, s.knock || 500, s.shadow ? 300 : 800, W, u, s.dmg);
    if (s.shadow) {
      glowBits(W, x, g + 20, z, 14, ['#5a3a7a', '#a070d0', '#2a1a3a'], 80, 4);
      if (s.call2) callout(W, u, s.call2, '#c9a0ff');
      SFX.play('pk_ghost');
    } else {
      for (const q of u.body.pts) addVel(q, 0, 300, 0);
      W.shake = Math.max(W.shake, 10);
      W.flashes.push({ x, y: g + 6, z, life: 0.45, max: 0.45, r: R0 });
      puff(W, x, g + 4, z, 22, '#7a5a3a', 180, 12);
      SFX.play('slam');
    }
  }
  // Team Rocket's grabber: up goes the balloon with the victim dangling under the basket, drifting home.
  function grabTick(u, W) {
    const k = u.pk_grab, T = k.T;
    k.t += DT;
    if (!T.alive || T.pk_heldBy !== u || u.stun > 0 || k.t > 5 || u.hp < k.hp0 - 70) { dropGrab(u, W); return; }
    if (k.pika && k.t > 1.3) {
      // It's never rubber enough.
      dropGrab(u, W);
      callout(W, T, 'PIKA... CHUUUU!', '#ffe14a', true);
      const c = u.body.pts[J.CHEST];
      for (let i = 0; i < 3; i++) W.bolts.push(boltPath(T.body.pts[J.CHEST], { x: c.x + rand(-10, 10), y: c.y + rand(0, 30), z: c.z + rand(-10, 10) }));
      hurt(u, u.t.hp * 0.3, 0, 200, 0, null, W, T, PIERCE);
      later(W, 0.5, () => { if (u.alive) callout(W, u, 'It wasn\'t rubber?!', '#ff6b6b'); });
      SFX.play('zap');
      return;
    }
    const s = homeSign(u), lift = Math.min(1, k.t / 1.2);
    const x = clamp(u.P.x + s * 45 * DT, -FIELD_X + 40, FIELD_X - 40), z = u.P.z, g = groundH(x, z);
    place(u, J.PELVIS, x, g + (u.t.fly || 0) + 27.6 * u.S + 70 * smooth(lift), z);
    u.fx = s; u.fz = 0;
    u.casting = Math.max(u.casting, DT * 3); u.castPose = 'pk_reel';
    const c = u.body.pts[J.PELVIS];
    place(T, J.HEAD, c.x, c.y - 12 * u.S - 6 * (1 - lift), c.z);
    T.stun = Math.max(T.stun, 0.3); T.act = 'idle'; T.casting = 0;
  }
  function dropGrab(u, W) {
    const T = u.pk_grab.T;
    u.pk_grab = null; u.casting = 0.2;
    if (T.pk_heldBy === u) T.pk_heldBy = null;
    if (T.alive) { T.stun = Math.max(T.stun, 0.8); hurt(T, 15, 0, -100, 0, null, W, u); }
  }

  // Magikarp: experience from being in the thick of it, and then...
  PT.magikarp = (u, W, T) => {
    if (u.pk_evolving > 0) {
      u.casting = Math.max(u.casting, DT * 3); u.castPose = null;
      if ((u.pk_evolving -= DT) <= 0) evolve(u, W, 'pk_gyarados', 0.5, 'GYARADOS!!', '#7fb4ff');
      return;
    }
    if (u.pk_seen == null) { u.pk_seen = W.lost[1 - u.home]; u.pk_lastHp = u.hp; u.pk_xp = 0; }
    const near = foe(u, T) && dist(u, T) < 320;
    if (near) u.pk_xp += DT;
    if (u.hp < u.pk_lastHp - 0.5) u.pk_xp += 2;   // every hit it survives
    u.pk_lastHp = u.hp;
    const ko = W.lost[1 - u.home] - u.pk_seen;
    if (ko > 0 && near) u.pk_xp += 2.5 * ko;   // Exp. Share
    u.pk_seen = W.lost[1 - u.home];
    // Each Magikarp that has already evolved on this side makes the next one take longer.
    if (u.pk_xp >= u.t.evolveAt + 20 * evolvedSoFar(W, u.home) && u.stun <= 0 && !(u.pk_sleepUntil > W.time)) {
      evolvedSoFar(W, u.home, 1);
      u.pk_evolving = 1.6;
      u.casting = 1.6; u.castSk = null;
      callout(W, u, 'What? MAGIKARP is evolving!', '#ffffff');
      fx(W, { kind: 'pk_evolve', u, life: 1.6, max: 1.6 });
      SFX.play('pk_evolve');
    }
  };
  // Per battle (W.units is a new array every battle): how many Magikarp each side has evolved.
  function evolvedSoFar(W, home, add) {
    if (!W.pk_evo || W.pk_evo.units !== W.units) W.pk_evo = { units: W.units, n: [0, 0] };
    if (add) W.pk_evo.n[home] += add;
    return W.pk_evo.n[home];
  }
  // Evolution: the glow, the new shape, and a roar that clears some space.
  function evolve(u, W, key, frac, call, color) {
    const x = u.P.x, z = u.P.z, g = groundH(x, z);
    const t = u.t.pk_ditto ? dittoType(TYPES[key]) : TYPES[key];
    setType(u, key, t);
    u.hp = u.t.hp * frac; u.pk_evolved = true;
    puff(W, x, g + 30 * u.S, z, 20, '#ffffff', 120 + 30 * u.S, 8 * u.S);
    W.flashes.push({ x, y: g + 20 * u.S, z, life: 0.6, max: 0.6, r: 50 * u.S, bolt: true });
    for (const e of enemiesNear(u, W, x, z, 50 * u.S)) shove(e, x, z, 600, 300, W, u, 20);
    W.shake = Math.max(W.shake, 10);
    callout(W, u, call, color, true);
    SFX.play('roar');
  }
  // Swaps a unit's type in place (like becomeType, but for a type object that may not be in TYPES).
  function setType(u, key, t) {
    const x = u.P.x, z = u.P.z;
    if (u.held) dropVictim(u);
    u.key = key; u.t = t; u.S = t.S;
    u.body = standBody(x, z, u.S, u.fx >= 0 ? 1 : -1, t);
    u.hp = t.hp; u.mass = u.S * u.S * (t.heavy || 1); u.r = 9 * u.S * Math.sqrt(t.fat || 1);
    u.armorHP = t.armorHP || 0; u.armorOff = false; u.skT = null; u.lives = t.lives || 0;
    u.cast = true;   // no Minions, clones or actors out of nowhere
    Object.assign(u, { act: 'idle', stun: 0, recover: 0.3, cdT: 0.6, leaping: false, anchored: false, target: null, retarget: 0, casting: 0, hidden: false, burrow: false, vanished: false });
  }
  // Psyduck: the headache builds with every hit, and when it's bad enough...
  PT.psyduck = (u, W) => {
    if (u.pk_burst > 0) {
      u.casting = Math.max(u.casting, DT * 3); u.castPose = 'head';
      if ((u.pk_burst -= DT) <= 0) psyBurst(u, W);
      return;
    }
    if ((u.pk_ache || 0) >= u.t.ache && u.stun <= 0 && !(u.pk_sleepUntil > W.time)) {
      u.pk_ache = 0; u.pk_burst = 0.6;
      u.casting = 0.9; u.castSk = null;
      callout(W, u, 'PSY... YI... YI...', '#7fd6ff');
      fx(W, { kind: 'pk_psyglow', u, life: 1.6, max: 1.6 });
    }
  };
  function psyBurst(u, W) {
    const R0 = 150, x = u.P.x, z = u.P.z;
    for (const e of enemiesNear(u, W, x, z, R0)) {
      const v = dirTo(u, e), f = 1 - v.d / (R0 + e.r) * 0.4;
      hurt(e, 60 * f, v.x * 550 * f, 600 * f, v.z * 550 * f, null, W, u);
      if (e.alive && !e.t.colossal) { e.stun = Math.max(e.stun, 1.4); e.act = 'idle'; e.casting = 0; }
    }
    fx(W, { kind: 'pk_psyring', x, z, y: u.body.pts[J.CHEST].y, r: R0, life: 0.7, max: 0.7, color: '#7fd6ff' });
    W.shake = Math.max(W.shake, 9);
    callout(W, u, 'PSYYYY-DUCK!!', '#7fd6ff', true);
    later(W, 1.6, () => { if (u.alive) callout(W, u, 'Psy...?', '#ffe14a'); });
    SFX.play('pk_psychic');
  }
  // Sudowoodo: it's a tree. Definitely a tree. Until someone comes close.
  PT.sudowoodo = (u, W) => {
    if (u.pk_tree == null) { u.pk_tree = true; u.pk_calm = 0; }
    if (!u.pk_tree) {
      u.hidden = false;
      // Nobody about and nothing hitting it for a while: back to being a tree.
      u.pk_calm = (u.pk_lastHp != null && u.hp < u.pk_lastHp - 0.5) ? 0 : u.pk_calm + DT;
      u.pk_lastHp = u.hp;
      if (u.pk_calm > 6 && !nearestFoe(u, W, 280) && friendsLeft(u, W)) { u.pk_tree = true; callout(W, u, '...', '#9a8a5a'); }
      return;
    }
    const e = nearestFoe(u, W);
    if (!e || !friendsLeft(u, W)) { reveal(u, W, null); return; }
    const d = dist(u, e);
    if (d < 64 + e.r) { reveal(u, W, e); return; }
    if (d < 360) {
      u.hidden = true;
      u.casting = Math.max(u.casting, DT * 3); u.castPose = 'pk_tree'; u.castSk = null;
    } else u.hidden = false;
  };
  const friendsLeft = (u, W) => W.units.some(a => a.alive && a.team === u.team && a !== u && !a.hidden);
  function reveal(u, W, e) {
    u.pk_tree = false; u.hidden = false; u.casting = 0; u.pk_calm = 0; u.pk_lastHp = u.hp;
    if (!e) return;
    callout(W, u, 'SUDO-WOODO!', '#8fd46a', true);
    u.fx = dirTo(u, e).x; u.fz = dirTo(u, e).z;
    later(W, 0.15, () => {
      if (!u.alive || !e.alive) return;
      const v = dirTo(u, e);
      hurt(e, 95, v.x * 900, 600, v.z * 900, u.P, W, u);
      const c = e.body.pts[J.CHEST];
      puff(W, c.x, c.y, c.z, 8, '#8a6a3a', 70, 5);
      W.shake = Math.max(W.shake, 6);
      SFX.play('thud');
    });
  }
  // Mimikyu has a grudge against Pikachu.
  PT.mimikyu = (u, W) => {
    if (u.target && u.target.key === 'pk_pikachu' && u.target.alive) return;
    for (const e of W.units) if (e.alive && e.key === 'pk_pikachu' && e.team !== u.team && !e.hidden && dist(u, e) < 700) { u.target = e; u.retarget = 1.5; return; }
  };
  // Voltorb: the last thing it says.
  PT.voltorb = (u, W) => { if (u.act === 'attack' && !u.pk_said) { u.pk_said = true; callout(W, u, 'Volt... ORB!', '#ff6b6b'); } };
  // Snorlax wakes up for enemies up close, a real beating, or eventually.
  PT.snorlax = (u, W) => {
    if (!(u.pk_doze > 0)) return;
    u.pk_doze -= DT;
    const close = nearestFoe(u, W, 150);
    if (u.pk_doze <= 0 || close || u.pk_dozeDmg > 260) {
      u.pk_doze = 0; u.pk_rest = 0; u.pk_restRate = 0;
      wake(u, W); u.pk_awakeT = 0;
      callout(W, u, 'SNOR... LAX!', '#ffe14a', true);
      SFX.play('roar');
    }
  };
  // Charizard: comes round from its nap with a temper.
  PT.charizard = (u, W) => {
    if (u.pk_nap && !(u.pk_sleepUntil > W.time)) {
      u.pk_nap = false;
      callout(W, u, 'ROOOAAR!', '#ff9a3a', true);
      u.buff = Math.max(u.buff, 6);
      SFX.play('roar');
    }
  };

  // ---------- hooks ----------
  // Pikachu's Static: touching it can leave you paralysed.
  HURT_HOOKS.pk_static = (e, dmg, from, W, src) => {
    if (from && src && src.alive && src !== e && dist(e, src) < 70 * Math.max(1, src.S) && R() < 0.3) {
      paralyze(src, W, 2.5);
      const c = src.body.pts[J.CHEST];
      sparks(W, c.x, c.y, c.z, 6);
    }
    return dmg;
  };
  // Psyduck: every hit makes the headache worse.
  HURT_HOOKS.pk_headache = (e, dmg) => { e.pk_ache = (e.pk_ache || 0) + dmg; return dmg; };
  // Wobbuffet: Counter (blows) and Mirror Coat (blasts, beams and lightning): twice the damage, straight back.
  HURT_HOOKS.pk_counter = (e, dmg, from, W, src, flags) => {
    if (!e.alive || !src || src === e || !src.alive || dmg <= 0 || (flags & PK_REFL) || e.stun > 0) return dmg;
    if ((e.pk_cntT || 0) > W.time) return dmg;
    e.pk_cntT = W.time + 2;
    const mirror = !from || !!(flags & BLAST), back = Math.min(dmg * 2, 160);
    later(W, 0.12, () => {
      if (!src.alive || !e.alive) return;
      const v = dirTo(e, src);
      hurt(src, back, v.x * 200, 120, v.z * 200, null, W, e, PK_REFL | PIERCE);
      fx(W, { kind: 'pk_counter', a: e, b: src, mirror, life: 0.35, max: 0.35 });
      SFX.play(mirror ? 'pk_mirror' : 'thud');
    });
    if ((e.pk_cnts = (e.pk_cnts || 0) + 1) % 3 === 1) callout(W, e, mirror ? 'Mirror Coat!' : 'Counter!', '#7fd6ff');
    return dmg;
  };
  // Mimikyu's Disguise soaks up the first hit completely.
  HURT_HOOKS.pk_disguise = (e, dmg, from, W) => {
    if (e.pk_busted || dmg <= 0) return dmg;
    e.pk_busted = true;
    const h = e.body.pts[J.HEAD];
    puff(W, h.x, h.y, h.z, 8, '#f2d16b', 60, 4);
    callout(W, e, 'Its disguise was busted!', '#f2d16b');
    return 0;
  };
  // Slowpoke takes a few seconds to notice it's been hit. The knock lands now; the damage lands later.
  HURT_HOOKS.pk_slowpoke = (e, dmg, from, W, src, flags) => {
    if (dmg <= 0 || !e.alive) return dmg;
    const k = e.ward > 0 ? 0.65 : 1;
    later(W, e.t.delay || 2.5, () => {
      if (!e.alive) return;
      e.hp -= dmg * k; e.hitFlash = 0.15;
      if (e.hp <= 0) { kill(e, W, src && src.alive ? src : null); return; }
      if (!(e.pk_owT > W.time)) { e.pk_owT = W.time + 5; callout(W, e, '...Ow?', '#ff9ad0'); }
    });
    return 0;
  };
  // Snorlax: Thick Fat (blasts and fire do less), and it sleeps through most of it.
  HURT_HOOKS.pk_snorlax = (e, dmg, from, W, src, flags) => {
    if (flags & BLAST) dmg *= 0.7;
    if (e.pk_doze > 0) { dmg *= 0.5; e.pk_dozeDmg = (e.pk_dozeDmg || 0) + dmg; }
    return dmg;
  };
  // Sudowoodo: a hit while pretending gives the game away; water sends it running.
  HURT_HOOKS.pk_sudowoodo = (e, dmg, from, W, src, flags) => {
    if (e.pk_tree && dmg > 0) { reveal(e, W, null); callout(W, e, 'Sudo?!', '#8fd46a'); }
    if ((flags & PK_WATER) && e.alive && !(e.flee > 0)) { e.flee = 1.6; callout(W, e, 'WOODO!! (water!)', '#7fd6ff'); return dmg * 1.5; }
    return dmg;
  };
  // Onix, rock and ground: water hurts twice as much, electricity hardly at all.
  HURT_HOOKS.pk_rock = (e, dmg, from, W, src, flags) => {
    if (flags & PK_WATER) return dmg * 2;
    if (flags & PK_ELEC) {
      if (!(e.pk_immT > W.time)) { e.pk_immT = W.time + 6; callout(W, e, 'It\'s not very effective...', '#c8c8d0'); }
      return dmg * 0.25;
    }
    return dmg;
  };
  // Gyarados, water and flying: electricity hurts twice as much.
  HURT_HOOKS.pk_gyarados = (e, dmg, from, W, src, flags) => {
    if (!(flags & PK_ELEC)) return dmg;
    if (!(e.pk_immT > W.time)) { e.pk_immT = W.time + 6; callout(W, e, 'It\'s super effective!', '#ffe14a'); }
    return dmg * 2;
  };
  // Cubone: being hit makes it angry (Rage).
  HURT_HOOKS.pk_rage = (e, dmg) => { if (dmg > 0) e.inspired = Math.max(e.inspired, 2.5); return dmg; };

  // Wobbuffet's Destiny Bond: whoever knocked it out comes down too (or very nearly).
  DEATHS.pk_destinybond = (e, W, src) => {
    callout(W, e, 'Wobba...', '#7fd6ff');
    if (!src || !src.alive || src === e || src.home === e.home) return;
    fx(W, { kind: 'pk_bond', a: e, b: src, life: 0.8, max: 0.8 });
    later(W, 0.5, () => { if (src.alive) hurt(src, Math.min(src.t.hp * 0.6, 450), 0, 200, 0, null, W, e, PIERCE | PK_REFL); });
    SFX.play('pk_ghost');
  };
  // Team Rocket's blasting off again.
  DEATHS.pk_blastoff = (e, W) => {
    if (e.pk_grab) dropGrab(e, W);
    const s = homeSign(e);
    launch(e, s * 500, 1700, 0);
    callout(W, e, 'We\'re blasting off agaaain!', '#ff6b6b', true);
    later(W, 1.4, () => { e.vanished = true; fx(W, { kind: 'pk_twinkle', x: e.P.x + s * 400, y: 900, z: e.P.z, life: 1.2, max: 1.2 }); SFX.play('pk_ding'); });
    SFX.play('pk_blastoff');
  };
  DEATHS.pk_ditto = (e, W) => {
    const c = e.body.pts[J.CHEST];
    puff(W, c.x, c.y, c.z, 10, '#c9a0e8', 60, 6 * e.S);
    callout(W, e, 'Ditto...', '#c9a0e8');
  };
  DEATHS.pk_faint = (e, W) => callout(W, e, e.t.name + ' fainted!', '#e8e8f0');
  DEATHS.pk_gyarados = (e, W) => { if (!e.t.pk_ditto) callout(W, e, 'Gyarados fainted!', '#e8e8f0'); };

  STARTS.pk_snorlax = (u, W) => {
    // Found asleep in the road.
    sleep(u, W, 14, true);
    u.pk_doze = 14; u.pk_dozeDmg = 0; u.pk_rest = 14; u.pk_restRate = u.t.hp * 0.01;
  };
  STARTS.pk_charizard = (u, W) => {
    if (R() < 0.5) return;
    u.pk_nap = true;
    sleep(u, W, 8);
    later(W, 0.4, () => { if (u.alive) callout(W, u, 'Charizard is ignoring orders!', '#ff9a3a'); });
  };
  STARTS.pk_rocket = (u, W) => {
    const lines = [['Prepare for trouble!', '#ff6b6b'], ['Make it double!', '#7fa6ff'], ['Meowth, that\'s right!', '#f2d16b']];
    lines.forEach(([t, c], i) => later(W, 0.4 + i * 1.1, () => { if (u.alive) callout(W, u, t, c); }));
  };
  STARTS.pk_gyarados = (u, W) => {
    // Intimidate.
    for (const e of enemiesNear(u, W, u.P.x, u.P.z, 260)) e.slow = Math.max(e.slow, 3);
  };

  // ---------- poses ----------
  Object.assign(CAST_POSES, {
    pk_tree: () => ({ r: [2, 16, 10, 0.2, 1, 0.6], l: [2, 14, -10, 0.2, 1, -0.6] }),         // branches up and out
    pk_salute: () => ({ r: [6, 12, 2, 0.1, 1, -0.5], l: [2, -14, -7, 0.1, -1, 0] }),          // Wobbuffet!
    pk_mic: (u, k, t) => ({ r: [8, 6 + dsin(t * 4) * 2, 2, 0.4, 1, -0.3], l: [4, 4 + dsin(t * 4 + 1) * 3, -8, 0, 1, -0.5] }),
    pk_mime: (u, k, t) => ({ r: [16, 6 + dsin(t * 3) * 2, 6, 1, 0.1, 0], l: [16, 6 - dsin(t * 3) * 2, -6, 1, 0.1, 0] }),
    pk_wag: (u, k, t) => ({ r: [4, 14, 6 + dsin(t * 14) * 4, 0.2 * dsin(t * 14), 1, 0], l: [6, -8, -6, 0.4, -0.6, 0] }),   // Metronome
    pk_paint: (u, k, t) => ({ r: [14, 2 + dsin(t * 10) * 4, 6, 1, 0.3, 0], l: [8, -4, -6, 0.6, -0.4, 0] }),
    pk_tired: () => ({ r: [6, -16, 6, 0.3, -1, 0], l: [6, -16, -6, 0.3, -1, 0] }),
    pk_toss: () => ({ r: [14, 2, 5, 1, 0, 0], l: [14, 2, -5, 1, 0, 0] }),
    pk_reel: () => ({ r: [8, -10, 4, 0.2, -1, 0], l: [8, -10, -4, 0.2, -1, 0] }),
    pk_hypno: (u, k, t) => ({ r: [16, 6, 6 + dsin(t * 8) * 3, 1, 0.2, 0], l: [16, 6, -6 - dsin(t * 8) * 3, 1, 0.2, 0] }),
  });

  // ---------- moves ----------
  // A volley of s.n projectiles of kind s.proj, fanned s.fan radians apart.
  MOVE('pk_shoot', { sketch: true, cast(u, W, T, d, s) {
    const n = s.n || 1;
    for (let i = 0; i < n; i++) later(W, (s.delay != null ? s.delay : 0.2) + i * (s.gap || 0.1), () => {
      if (!u.alive || u.stun > 0) return;
      const tgt = enemyFor(u, W, T);
      if (!tgt) return;
      const from = mouth(u, s.from), P0 = PROJ[s.proj];
      let v = s.ground ? aim(from, { x: tgt.P.x + RR(-s.spread || 0, s.spread || 0), y: groundH(tgt.P.x, tgt.P.z), z: tgt.P.z + RR(-s.spread || 0, s.spread || 0) }, P0.speed, GRAV * P0.g, !!s.high)
        : lead(u, tgt, P0.speed, GRAV * P0.g, !!s.high);
      if (n > 1 && s.fan) {
        const a = (i - (n - 1) / 2) * s.fan, c = dcos(a), sn = dsin(a);
        v = { x: v.x * c - v.z * sn, y: v.y, z: v.x * sn + v.z * c };
      }
      const p = spawnProj(W, s.proj, from, jitter(v, SPREAD[s.proj] || 0), u);
      p.dmg = s.dmg; p.knock = s.knock || 300; if (s.r) p.R0 = s.r; if (s.color) p.color = s.color;
      SFX.play(s.sound || 'whoosh');
    });
  } });
  // A beam through the target and everyone behind it: Hyper Beam, Hydro Pump, Psystrike, Ice Beam.
  MOVE('pk_beam', { sketch: true, cast(u, W, T, d, s) {
    const delay = s.delay || 0.3;
    fx(W, { kind: 'pk_charge', u, color: s.color || '#ffffff', from: s.from || 'mouth', life: delay, max: delay });
    later(W, delay, () => {
      if (!u.alive || u.stun > 0) return;
      const tgt = enemyFor(u, W, T);
      if (!tgt) return;
      const from = mouth(u, s.from);
      fireBeam(u, W, tgt, { dmg: s.dmg, knock: s.knock || 500, width: s.width || 22, extra: s.extra != null ? s.extra : 160, color: s.color || '#ffffff', beamW: s.beamW || 1.1,
        life: s.life || 0.5, from, flags: (s.water ? PK_WATER : 0) | (s.pierce ? PIERCE : 0), flashR: s.flashR || 60, shake: s.shake || 5 });
      if (s.recharge) {
        u.pk_recharge = s.recharge;
        later(W, 0.5, () => { if (u.alive) callout(W, u, u.t.name.replace(/^Ditto.*/, 'Ditto') + ' must recharge!', '#c8c8d0'); });
      }
      SFX.play(s.sound || 'specium');
    });
  } });
  // Thunderbolt: from the cheeks to the target, then on to whoever is next to it.
  MOVE('pk_chain', { sketch: true, cast(u, W, T, d, s) {
    fx(W, { kind: 'pk_cheeks', u, life: (s.delay || 0.35) + 0.2, max: (s.delay || 0.35) + 0.2 });
    later(W, s.delay || 0.35, () => {
      if (!u.alive || u.stun > 0) return;
      let cur = enemyFor(u, W, T);
      if (!cur) return;
      const h = u.body.pts[J.HEAD];
      let from = { x: h.x, y: h.y, z: h.z };
      const struck = [];
      for (let i = 0; i < (s.n || 4) && cur; i++) {
        struck.push(cur.id);
        const c = cur.body.pts[J.CHEST];
        W.bolts.push(boltPath(from, c));
        const dx = c.x - from.x, dz = c.z - from.z, dd = Math.sqrt(dx * dx + dz * dz) || 1, k = (s.knock || 300) * (1 - i * 0.15);
        hurt(cur, s.dmg * (1 - i * 0.15), dx / dd * k, k * 0.4, dz / dd * k, null, W, u, PK_ELEC);
        if (cur.alive && s.para && R() < s.para) paralyze(cur, W, 2.5);
        sparks(W, c.x, c.y, c.z, 8);
        from = { x: c.x, y: c.y, z: c.z };
        let next = null, bd = (s.jump || 150) ** 2;
        for (const e of W.units) {
          if (!e.alive || e.team === u.team || e.burrow || struck.includes(e.id)) continue;
          const ex = e.P.x - c.x, ez = e.P.z - c.z, d2 = ex * ex + ez * ez;
          if (d2 < bd) { bd = d2; next = e; }
        }
        cur = next;
      }
      W.flashes.push({ x: from.x, y: from.y, z: from.z, life: 0.25, max: 0.25, r: 30, bolt: true });
      SFX.play('zap');
    });
  } });
  // Thunder: a bolt straight down out of the sky onto the target and everyone round it.
  // s.bigOr: only worth it on a crowd of that many, or on one big target.
  MOVE('pk_thunder', { sketch: true,
    when: (u, W, T, d, s) => !s.bigOr || (foe(u, T) && (T.mass >= 3 || enemiesNear(u, W, T.P.x, T.P.z, s.crowdR || 80).length >= s.bigOr)),
    cast(u, W, T, d, s) {
    const tgt = enemyFor(u, W, T);
    if (!tgt) return;
    const x = tgt.P.x, z = tgt.P.z, R0 = s.r || 65, delay = s.delay || 0.6;
    fx(W, { kind: 'pk_cloud', x, z, r: R0, life: delay + 0.3, max: delay + 0.3 });
    later(W, delay, () => {
      const g = groundH(x, z);
      W.bolts.push(boltPath({ x: x + rand(-20, 20), y: g + 700, z }, { x, y: g, z }));
      W.bolts.push(boltPath({ x, y: g + 700, z: z + rand(-20, 20) }, { x, y: g, z }));
      for (const e of enemiesNear(u, W, x, z, R0)) {
        const dx = e.P.x - x, dz = e.P.z - z, dd = Math.sqrt(dx * dx + dz * dz) || 1;
        hurt(e, s.dmg * (1 - 0.5 * Math.min(1, dd / R0)), dx / dd * 300, 250, dz / dd * 300, null, W, u, PK_ELEC);   // full power only at the centre
        if (e.alive) paralyze(e, W, s.para || 2);
      }
      W.flashes.push({ x, y: g + 20, z, life: 0.5, max: 0.5, r: R0 * 1.6, bolt: true });
      W.shake = Math.max(W.shake, 8);
      SFX.play('zap'); SFX.play('boom');
    });
  } });
  // Quick Attack, Leaf Blade, Shadow Sneak: a dash straight through the target's line.
  MOVE('pk_dash', { sketch: true, cast(u, W, T, d, s) {
    const tgt = enemyFor(u, W, T);
    if (!tgt) return;
    const v = dirTo(u, tgt), len = Math.min(v.d + (s.over || 40), s.max || 300);
    const x0 = u.P.x, z0 = u.P.z;
    const hit = enemiesOnLine(u, W, x0, z0, v.x, v.z, len, s.width || 20).slice(0, s.n || 3);
    const tx = clamp(x0 + v.x * len, -FIELD_X + 20, FIELD_X - 20), tz = clamp(z0 + v.z * len, 15, FIELD_Z - 15);
    moveBody(u, tx - x0, tz - z0);
    u.fx = -v.x; u.fz = -v.z;
    fx(W, { kind: 'pk_streak', x0, z0, x1: tx, z1: tz, y: u.body.pts[J.CHEST].y, life: 0.4, max: 0.4, color: s.color || '#ffffff' });
    later(W, 0.1, () => {
      for (const e of hit) { if (!e.alive) continue; hurt(e, s.dmg, v.x * (s.knock || 300), 140, v.z * (s.knock || 300), null, W, u); const c = e.body.pts[J.CHEST]; sparks(W, c.x, c.y, c.z, 5); }
      SFX.play('hit');
    });
    SFX.play('whoosh');
  } });
  // One big blow after a short wind-up: Iron Tail, Wood Hammer, Bone Club, Hammer Arm.
  MOVE('pk_blow', { sketch: true, cast(u, W, T, d, s) {
    later(W, s.delay || 0.3, () => {
      if (!u.alive || !foe(u, T) || u.stun > 0) return;
      const v = dirTo(u, T);
      if (v.d > (u.t.reach || 30) * 1.6 + T.r + 16 * u.S) return;
      const k = s.knock || 900;
      hurt(T, s.dmg, v.x * k, k * (s.up || 0.6), v.z * k, u.P, W, u, s.pierce ? PIERCE : 0);
      if (T.alive && s.stun && !T.t.steadfast && !T.t.colossal) { T.stun = Math.max(T.stun, s.stun); T.act = 'idle'; }
      if (T.alive && s.para) paralyze(T, W, s.para);
      if (s.recoil) u.hp = Math.max(1, u.hp - u.t.hp * s.recoil);
      const c = T.body.pts[J.CHEST];
      sparks(W, c.x, c.y, c.z, 8);
      W.flashes.push({ x: c.x, y: c.y, z: c.z, life: 0.22, max: 0.22, r: 26 });
      W.shake = Math.max(W.shake, 5);
      SFX.play(s.sound || 'thud');
    });
  } });
  // Several quick hits on whoever is in front: Fury Swipes, Play Rough, Fury Cutter (which gets stronger every hit).
  MOVE('pk_flurry', { sketch: true, cast(u, W, T, d, s) {
    const n = s.ramp ? s.ramp.length : s.n || 5;
    every(W, s.gap || 0.12, n, i => {
      if (!u.alive || u.stun > 0) return false;
      const last = i === n - 1, dmg = s.ramp ? s.ramp[i] : s.dmg;
      const near = foe(u, T) && dirTo(u, T).d < (u.t.reach || 30) * 1.5 + T.r + 10;
      const list = near ? [T] : inFront(u, W, 18 * u.S, 24 * u.S).slice(0, 1);
      for (const e of list) { const k = last ? (s.knock || 600) : 60; hurt(e, dmg, u.fx * k, last ? k * 0.5 : 20, u.fz * k, u.P, W, u); }
      fx(W, { kind: 'pk_swipes', u, life: 0.14, max: 0.14, color: s.color || '#ffffff' });
      SFX.play(last ? 'thud' : 'hit');
    });
  } });
  // Flamethrower: a stream of fire into a cone in front, for as long as it lasts.
  MOVE('pk_cone', { sketch: true, cast(u, W, T, d, s) {
    const n = Math.round((s.dur || 1.1) / 0.1);
    every(W, 0.1, n, i => {
      if (!u.alive || u.stun > 0) return false;
      const h = mouth(u, 'mouth'), R0 = s.r || 170;
      for (const e of W.units) {
        if (!e.alive || e.team === u.team || e.burrow) continue;
        const c = e.body.pts[J.CHEST], dx = c.x - h.x, dz = c.z - h.z, dd = Math.sqrt(dx * dx + dz * dz) || 1;
        if (dd > R0 + e.r || (dx * u.fx + dz * u.fz) / dd < 0.72) continue;
        hurt(e, s.dmg * 0.1, u.fx * 70, 25, u.fz * 70, null, W, u);
      }
      for (let k = 0; k < 4; k++) W.parts.push({ kind: 'fire', x: h.x, y: h.y, z: h.z, vx: u.fx * rand(260, 420) + rand(-50, 50), vy: rand(-30, 40), vz: u.fz * rand(260, 420) + rand(-50, 50), life: rand(0.35, 0.5), max: 0.5, size: rand(5, 10) * Math.max(0.7, u.S * 0.7) });
      if (i % 3 === 0) SFX.play('pk_flame');
    });
  } });
  // Fire Spin: a ring of fire round the target that burns and holds whoever is inside.
  MOVE('pk_firespin', { sketch: true, cast(u, W, T, d, s) {
    const tgt = enemyFor(u, W, T);
    if (!tgt) return;
    const x = tgt.P.x, z = tgt.P.z, R0 = s.r || 70, dur = s.dur || 4;
    fx(W, { kind: 'pk_firering', x, z, r: R0, life: dur, max: dur });
    every(W, 0.25, Math.round(dur / 0.25), () => {
      for (const e of enemiesNear(u, W, x, z, R0)) { hurt(e, s.dps * 0.25, 0, 0, 0, null, W, u); if (e.alive) e.slow = Math.max(e.slow, 0.6); }
    });
    SFX.play('pk_flame');
  } });
  // Sing (everyone nearby, Jigglypuff's friends included), Hypnosis and Yawn (one target; Yawn takes a moment).
  MOVE('pk_sleep', { sketch: true,
    when: (u, W, T, d, s) => (s.single ? foe(u, T) && canSleep(T, W) : !!nearestFoe(u, W, (s.r || 150) - 10)),
    cast(u, W, T, d, s) {
      if (s.single) {
        const tgt = T;
        fx(W, { kind: s.delay ? 'pk_yawn' : 'pk_hypno', u, T: tgt, life: (s.delay || 0.5) + 0.2, max: (s.delay || 0.5) + 0.2 });
        later(W, s.delay || 0.45, () => { if (alive(tgt) && (u.alive || s.delay)) sleep(tgt, W, s.dur || 3); });
        SFX.play(s.sound || 'pk_hypno');
        return;
      }
      const R0 = s.r || 150, lock = s.lock || 1.6;
      fx(W, { kind: 'pk_notes', u, r: R0, life: lock, max: lock });
      SFX.play('pk_sing');
      later(W, lock * 0.6, () => {
        if (!u.alive) return;
        let n = 0;
        for (const e of enemiesNear(u, W, u.P.x, u.P.z, R0)) if (sleep(e, W, s.dur || 3.5, false, s.toll)) n++;
        if (s.allies) for (const a of alliesNear(u, W, u.P.x, u.P.z, R0)) if (a.key !== u.key && !a.t.support) sleep(a, W, s.allies);
        if (s.angry && n > 0) later(W, 1.2, () => jigglyAngry(u, W, R0));
      });
    } });
  // Jigglypuff, finding its whole audience asleep: puffs up, draws on their faces, and gets stuck in.
  function jigglyAngry(u, W, R0) {
    if (!u.alive) return;
    callout(W, u, 'JIGGLY... PUFF!!', '#ff7ab0', true);
    u.buff = Math.max(u.buff, 6); u.pk_angry = W.time + 6;
    for (const e of W.units) {
      if (!asleep(e, W) || e.home === u.home) continue;
      if ((e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2 > (R0 + 40) ** 2) continue;
      fx(W, { kind: 'pk_scribble', T: e, life: 14, max: 14 });
      // Too busy being drawn on to wake up.
      e.pk_deep = true; e.pk_sleepUntil = Math.max(e.pk_sleepUntil, W.time + 2.5); e.stun = Math.max(e.stun, e.pk_sleepUntil - W.time);
    }
    SFX.play('pk_marker');
  }
  // Dream Eater: only works on someone asleep, and it's delicious.
  const sleeperNear = (u, W, r) => {
    let best = null, bd = r * r;
    for (const e of W.units) {
      if (e.team === u.team || !asleep(e, W)) continue;
      const d = (e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  };
  MOVE('pk_dreameater', { sketch: true,
    when: (u, W, T, d, s) => !!(u.pk_dream = sleeperNear(u, W, s.reach || 240)),
    cast(u, W, T, d, s) {
      const e = u.pk_dream || sleeperNear(u, W, s.reach || 240);
      if (!e) return;
      fx(W, { kind: 'pk_drain', a: u, b: e, life: 0.6, max: 0.6 });
      later(W, 0.35, () => {
        if (!u.alive || !e.alive) return;
        hurt(e, s.dmg, 0, 40, 0, null, W, u, PIERCE);
        heal(u, W, s.dmg * 0.6);
        SFX.play('slurp');
      });
    } });
  // Psychic: a whole crowd lifted into the air, then thrown away.
  MOVE('pk_fling', { sketch: true, cast(u, W, T, d, s) {
    const tgt = enemyFor(u, W, T);
    if (!tgt) return;
    const cx = tgt.P.x, cz = tgt.P.z, R0 = s.r || 100;
    const vic = enemiesNear(u, W, cx, cz, R0).filter(e => liftable(e, 14)).slice(0, s.n || 8);
    for (const e of vic) { launch(e, RR(-30, 30), 460, RR(-30, 30)); e.stun = Math.max(e.stun, 1.6); e.act = 'idle'; e.casting = 0; }
    fx(W, { kind: 'pk_tk', x: cx, z: cz, r: R0, list: vic, color: s.color || '#ff9ad8', life: 0.9, max: 0.9 });
    SFX.play('pk_psychic');
    later(W, 0.55, () => {
      for (const e of vic) {
        if (!e.alive) continue;
        const v = dirTo(u, e), k = s.knock || 650;
        launch(e, v.x * k / Math.max(1, e.mass * 0.5), -300, v.z * k / Math.max(1, e.mass * 0.5));
        hurt(e, s.dmg, 0, 0, 0, null, W, u);
        if (e.alive) e.stun = Math.max(e.stun, 1.1);
      }
      W.shake = Math.max(W.shake, 6);
      SFX.play('thud');
    });
  } });
  // Mewtwo's barrier: projectiles turn round in mid-air, and blows land softer.
  MOVE('pk_barrier', { sketch: true,
    when: (u, W) => incoming(u, W, 260) > 0 || u.hp < u.t.hp * 0.8,
    cast(u, W, T, d, s) {
      const dur = s.dur || 3, R0 = s.r || 70;
      u.ward = Math.max(u.ward, dur);
      fx(W, { kind: 'pk_bubble', u, r: R0, life: dur, max: dur, color: s.color || '#c9a0ff' });
      every(W, DT * 2, Math.round(dur / DT / 2), () => {
        if (!u.alive) return false;
        for (const p of W.projs) {
          if (p.dead || p.stuck || p.team === u.team || p.team < 0) continue;
          const dx = p.x - u.P.x, dz = p.z - u.P.z;
          if (dx * dx + dz * dz > R0 * R0 || dx * p.vx + dz * p.vz > 0) continue;
          p.vx = -p.vx; p.vz = -p.vz; p.vy = Math.abs(p.vy) * 0.5 + 60;
          p.team = u.team; p.owner = u; p.hits = [];
          glowBits(W, p.x, p.y, p.z, 4, ['#c9a0ff', '#ffffff'], 40, 2.5);
        }
      });
      SFX.play('chime');
    } });
  const incoming = (u, W, r) => {
    let n = 0;
    for (const p of W.projs) {
      if (p.dead || p.stuck || p.team === u.team || p.team < 0) continue;
      const dx = u.P.x - p.x, dz = u.P.z - p.z;
      if (dx * dx + dz * dz < r * r && dx * p.vx + dz * p.vz > 0) n++;
    }
    return n;
  };
  // Mr. Mime's Barrier: an invisible wall between it and the enemy. Nothing thrown gets through it, and nobody walks through it.
  MOVE('pk_wall', { sketch: true, cast(u, W, T, d, s) {
    const tgt = enemyFor(u, W, T);
    if (!tgt) return;
    const v = dirTo(u, tgt), ahead = s.ahead || 40, w = s.w || 110, dur = s.dur || 6;
    const cx = u.P.x + v.x * ahead, cz = u.P.z + v.z * ahead, nx = v.x, nz = v.z, team = u.team;
    fx(W, { kind: 'pk_wall', x: cx, z: cz, nx, nz, w, h: 70, life: dur, max: dur });
    every(W, DT, Math.round(dur / DT), () => {
      if (!u.alive) return false;
      for (const p of W.projs) {
        if (p.dead || p.stuck || p.team === team || p.team < 0 || p.y > 110) continue;
        const ax = p.x - cx, az = p.z - cz, along = -ax * nz + az * nx, depth = ax * nx + az * nz;
        if (Math.abs(along) > w / 2 || depth < -8 || depth > 16 || p.vx * nx + p.vz * nz > 0) continue;
        p.dead = true;
        glowBits(W, p.x, p.y, p.z, 4, ['#ffffff', '#c9f0ff'], 40, 2.5);
      }
      for (const e of W.units) {
        if (!e.alive || e.team === team || e.burrow || e.t.colossal || e.t.fly) continue;
        const ax = e.P.x - cx, az = e.P.z - cz, along = -ax * nz + az * nx, depth = ax * nx + az * nz, want = 8 + e.r;
        if (Math.abs(along) > w / 2 + e.r * 0.5 || depth < -e.r || depth >= want) continue;
        const push = want - depth;
        for (const q of e.body.pts) {
          q.x += nx * push; q.z += nz * push;
          const vn = (q.x - q.px) * nx + (q.z - q.pz) * nz;
          if (vn < 0) { q.px += nx * vn; q.pz += nz * vn; }
        }
        e.anchored = false;
      }
    });
    SFX.play('pk_mime');
  } });
  // Reflect: allies close by take a third less from everything for a while.
  MOVE('pk_reflect', { sketch: true, cast(u, W, T, d, s) {
    const dur = s.dur || 5;
    for (const a of [u, ...alliesNear(u, W, u.P.x, u.P.z, s.r || 140)]) {
      a.ward = Math.max(a.ward, dur);
      fx(W, { kind: 'pk_panes', T: a, life: dur, max: dur });
    }
    SFX.play('chime');
  } });
  // Recover, Slack Off, Rest (falls asleep and heals all the way up), Wish (for the team).
  MOVE('pk_heal', { sketch: true, cast(u, W, T, d, s) {
    if (s.rest) {
      const dur = s.dur || 4;
      sleep(u, W, dur, true);
      u.pk_rest = dur; u.pk_restRate = (u.t.hp - u.hp) / dur;
      return;
    }
    heal(u, W, u.t.hp * (s.heal || 0.3));
    if (s.team) for (const a of alliesNear(u, W, u.P.x, u.P.z, s.r || 140)) heal(a, W, a.t.hp * s.team);
    const c = u.body.pts[J.CHEST];
    W.flashes.push({ x: c.x, y: c.y, z: c.z, life: 0.4, max: 0.4, r: 34 * u.S, heal: true });
    SFX.play('chime');
  } });
  // Dig (Onix) and Phantom Force (Gengar).
  MOVE('pk_tunnel', { sketch: true, cast(u, W, T, d, s) {
    const tgt = enemyFor(u, W, T);
    if (!tgt) return;
    const v = dirTo(u, tgt), behind = s.behind || 0, dur = s.dur || 1.2;
    u.pk_dig = dur; u.pk_digS = s;
    u.pk_digGoal = { x: clamp(tgt.P.x + v.x * behind, -FIELD_X + 20, FIELD_X - 20), z: clamp(tgt.P.z + v.z * behind, 20, FIELD_Z - 20) };
    u.burrow = true; u.vanished = true;
    if (u.held) dropVictim(u);
    fx(W, { kind: s.shadow ? 'pk_shadowpool' : 'pk_mound', u, life: dur + 0.25, max: dur + 0.25 });
    if (s.shadow) glowBits(W, u.P.x, u.body.pts[J.CHEST].y, u.P.z, 12, ['#5a3a7a', '#a070d0'], 60, 4);
    else { puff(W, u.P.x, groundH(u.P.x, u.P.z) + 4, u.P.z, 16, '#7a5a3a', 140, 10 * Math.min(2, u.S)); W.shake = Math.max(W.shake, 6); }
    SFX.play(s.shadow ? 'pk_ghost' : 'dig');
  } });
  // Wrap and Bind.
  MOVE('pk_bind', { sketch: true,
    when: (u, W, T) => foe(u, T) && liftable(T, 7) && !u.pk_bind,
    cast(u, W, T, d, s) {
      u.pk_bind = { T, t: s.dur || 2.5, tick: 0.2, dmg: s.dmg || 14 };
      T.pk_heldBy = u; T.act = 'idle'; T.casting = 0;
      if (T.held) dropVictim(T);
      fx(W, { kind: 'pk_coils', u, T, life: s.dur || 2.5, max: s.dur || 2.5 });
      SFX.play('clank');
    } });
  // Rock Throw: rocks lobbed onto the target and round it.
  MOVE('pk_rockthrow', { sketch: true, cast(u, W, T, d, s) {
    const n = s.n || 3;
    for (let i = 0; i < n; i++) later(W, 0.2 + i * 0.12, () => {
      if (!u.alive) return;
      const tgt = enemyFor(u, W, T);
      if (!tgt) return;
      const from = mouth(u, 'hands');
      from.y += 6 * u.S;
      const to = { x: tgt.P.x + RR(-s.spread || -30, s.spread || 30), y: groundH(tgt.P.x, tgt.P.z), z: tgt.P.z + RR(-s.spread || -30, s.spread || 30) };
      const p = spawnProj(W, 'pk_rock', from, aim(from, to, PROJ.pk_rock.speed, GRAV * PROJ.pk_rock.g, false), u);
      p.dmg = s.dmg; p.knock = s.knock || 350;
      SFX.play('whoosh');
    });
  } });
  // Dragon Rage: one twister, along the ground at the target.
  MOVE('pk_twister', { sketch: true, cast(u, W, T, d, s) {
    later(W, 0.3, () => {
      if (!u.alive) return;
      const tgt = enemyFor(u, W, T);
      if (!tgt) return;
      const v = dirTo(u, tgt), x = u.P.x + v.x * 30 * u.S, z = u.P.z + v.z * 30 * u.S;
      const p = spawnProj(W, 'pk_twister', { x, y: groundH(x, z) + 10, z }, { x: v.x * PROJ.pk_twister.speed, y: 0, z: v.z * PROJ.pk_twister.speed }, u);
      p.dmg = s.dmg || 40; p.knock = 160;
      SFX.play('whoosh');
    });
  } });
  // Bonemerang.
  MOVE('pk_bonemerang', { sketch: true,
    when: u => !u.pk_boneOut,
    cast(u, W, T, d, s) {
      later(W, 0.2, () => {
        if (!u.alive || u.pk_boneOut) return;
        const tgt = enemyFor(u, W, T);
        if (!tgt) return;
        const h = u.body.pts[J.RHAND], tc = tgt.body.pts[J.CHEST];
        const p = spawnProj(W, 'pk_bone', h, aim(h, tc, PROJ.pk_bone.speed, 0, false), u);
        p.dmg = s.dmg; p.knock = s.knock || 250; p.out = clamp(dist(u, tgt) / PROJ.pk_bone.speed, 0.25, 0.7);
        u.pk_boneOut = true;
        later(W, 3, () => { u.pk_boneOut = false; });
        SFX.play('whoosh');
      });
    } });
  // Seismic Toss.
  MOVE('pk_toss', { sketch: true,
    when: (u, W, T) => foe(u, T) && liftable(T, 5) && !u.pk_toss,
    cast(u, W, T, d, s) {
      u.pk_toss = { T, t: 0, x0: u.P.x, z0: u.P.z, dmg: s.dmg || 150 };
      T.pk_heldBy = u; T.act = 'idle'; T.casting = 0;
      if (T.held) dropVictim(T);
      SFX.play('whoosh');
    } });
  // Splash. Nothing happens.
  MOVE('pk_splash', { sketch: true, cast(u, W) {
    launch(u, RR(-60, 60), 320, RR(-60, 60));
    callout(W, u, R() < 0.6 ? 'But nothing happened!' : 'Karp! Karp!', '#ffb347');
    const p = u.P;
    puff(W, p.x, groundH(p.x, p.z) + 2, p.z, 8, '#9fd8ff', 50, 3);
    SFX.play('pk_splash');
  } });
  // Power-ups: Swords Dance, Thrash, Dragon Dance.
  MOVE('pk_buff', { sketch: true, cast(u, W, T, d, s) {
    u.buff = Math.max(u.buff, s.buff || 8);
    if (s.heal) heal(u, W, u.t.hp * s.heal);
    if (s.team) for (const a of alliesNear(u, W, u.P.x, u.P.z, s.r || 160)) a.inspired = Math.max(a.inspired, s.team);
    const c = u.body.pts[J.CHEST];
    glowBits(W, c.x, c.y, c.z, 16, s.glow || ['#ffffff', '#ff8a8a'], 80, 3 * u.S);
    SFX.play(s.sound || 'roar');
  } });
  // Volt Tackle and Brave Bird: the charge from aot.js, and it hurts the one charging too.
  MOVE('pk_charge', { sketch: true, cast(u, W, T, d, s) {
    if (!foe(u, T)) return;
    SKILLS.charge.cast(u, W, T, dist(u, T) || 1, s);
    fx(W, { kind: 'pk_aura', u, color: s.color || '#ffe14a', life: 1, max: 1 });
    if (s.recoil) later(W, 0.7, () => { if (u.alive) u.hp = Math.max(1, u.hp - u.t.hp * s.recoil); });
  } });
  // Just a cry (and a pose).
  MOVE('pk_cry', { cast(u, W, T, d, s) {
    const lines = s.say || [u.t.cry];
    callout(W, u, lines[Math.floor(R() * lines.length)], s.color || u.t.cryColor);
  } });
  // Smokescreen: a cloud the enemy can't see through, coughing and stumbling about in it.
  MOVE('pk_smoke', { sketch: true, cast(u, W, T, d, s) {
    const tgt = enemyFor(u, W, T);
    if (!tgt) return;
    const x = tgt.P.x, z = tgt.P.z, R0 = s.r || 80, dur = s.dur || 4;
    fx(W, { kind: 'pk_smoke', x, z, r: R0, life: dur, max: dur });
    every(W, 0.5, Math.round(dur / 0.5), () => {
      for (const e of enemiesNear(u, W, x, z, R0)) { e.daze = Math.max(e.daze, 0.3); e.slow = Math.max(e.slow, 0.6); }
    });
    SFX.play('pk_smoke');
  } });
  // Team Rocket's grabber arm: the most valuable little Pokémon in reach (Pikachu, by preference).
  const grabTarget = (u, W, r) => {
    let best = null, bs = -1;
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.hidden || !liftable(e, 2.2)) continue;
      const d = dist(u, e);
      if (d > r) continue;
      const score = (e.key === 'pk_pikachu' ? 5000 : e.t.cost) - d;
      if (score > bs) { bs = score; best = e; }
    }
    return best;
  };
  MOVE('pk_grab', {
    when: (u, W, T, d, s) => !u.pk_grab && !!grabTarget(u, W, s.reach || 260),
    cast(u, W, T, d, s) {
      const e = grabTarget(u, W, s.reach || 260);
      if (!e) return;
      callout(W, u, e.key === 'pk_pikachu' ? 'Pikachu is ours!' : 'Ooh, a rare one!', '#ff6b6b');
      fx(W, { kind: 'pk_arm', u, T: e, life: 0.5, max: 0.5 });
      later(W, 0.45, () => {
        if (!u.alive || !e.alive || e.pk_heldBy || e.grabbed || u.pk_grab) return;
        u.pk_grab = { T: e, t: 0, hp0: u.hp, pika: e.key === 'pk_pikachu' };
        e.pk_heldBy = u; e.act = 'idle'; e.casting = 0;
        if (e.held) dropVictim(e);
        SFX.play('clank');
      });
    } });
  // Sends out a Pokémon nobody asked for.
  MOVE('pk_summon', { cast(u, W, T, d, s) {
    for (let i = 0; i < (s.n || 1); i++) {
      const n = spawnUnit(W, s.unit, u.P.x + u.fx * 30, clamp(u.P.z + (i - ((s.n || 1) - 1) / 2) * 30, 20, FIELD_Z - 20), u);
      n.pk_cryT = 0.1;
    }
    puff(W, u.P.x + u.fx * 30, 20, u.P.z, 10, '#ffffff', 60, 5);
    SFX.play('pk_ball');
  } });
  // Ditto's Transform: a copy of the enemy in front of it, a bit weaker, still with Ditto's face.
  const DITTO = new Map();
  function dittoType(src) {
    let t = DITTO.get(src);
    if (t) return t;
    const k = 0.75;
    t = Object.assign({}, src, {
      name: 'Ditto (as ' + src.name.replace(/^Ditto \(as (.*)\)$/, '$1') + ')', cost: 0, hp: Math.round(Math.min(src.hp, 150 + src.hp * 0.35)),
      dmg: src.dmg * k, heal: src.heal ? src.heal * k : src.heal, pk_ditto: true, onDeath: 'pk_ditto', revives: 0, rehire: 0, shift: undefined, lives: 0,
      skills: src.skills && src.skills.map(s => (s.dmg ? Object.assign({}, s, { dmg: s.dmg * k }) : s)),
    });
    DITTO.set(src, t);
    return t;
  }
  MOVE('pk_transform', {
    when: (u, W, T) => foe(u, T) && !T.hidden && !T.burrow && T.key !== 'pk_ditto' && !T.vanished && !u.t.pk_ditto,
    cast(u, W, T, d, s) {
      fx(W, { kind: 'pk_goo', u, life: 0.6, max: 0.6 });
      later(W, 0.55, () => {
        if (!u.alive || !alive(T) || u.t.pk_ditto) return;
        const f = u.hp / u.t.hp, t = dittoType(T.t), x = u.P.x, z = u.P.z;
        setType(u, T.key, t);
        u.hp = Math.max(1, t.hp * f);
        puff(W, x, groundH(x, z) + 14 * u.S, z, 14, '#c9a0e8', 80, 6 * u.S);
        callout(W, u, 'Ditto! (Transform)', '#c9a0e8');
        SFX.play('pk_goo');
      });
    } });
  // Togepi's Metronome: any move at all.
  const METRONOME = [
    ['Splash', 'pk_splash', {}],
    ['Fire Blast', 'pk_shoot', { proj: 'pk_fire', dmg: 60, r: 60, knock: 500, from: 'mouth', delay: 0.1 }],
    ['Thunder', 'pk_thunder', { dmg: 55, r: 60, para: 2 }],
    ['Hydro Pump', 'pk_beam', { dmg: 45, knock: 1200, water: true, color: '#6ec8ff', width: 20, delay: 0.15 }],
    ['Sing', 'pk_sleep', { r: 130, dur: 3, allies: 1.5, lock: 0.8 }],
    ['Hyper Beam', 'pk_beam', { dmg: 100, knock: 900, color: '#fff1a8', width: 28, beamW: 1.6, recharge: 2.5, delay: 0.3 }],
    ['Psychic', 'pk_fling', { r: 90, n: 4, dmg: 35, knock: 550 }],
    ['Explosion', null, null],
    ['Recover', 'pk_heal', { heal: 0.5, team: 0.25, r: 140 }],
    ['Swords Dance', 'pk_buff', { buff: 6, team: 6, r: 160, glow: ['#ffffff', '#c9d1dc'], sound: 'chime' }],
    ['Teleport', null, null],
    ['Dragon Rage', 'pk_twister', { dmg: 40 }],
    ['Fury Swipes', 'pk_flurry', { n: 4, dmg: 8, knock: 200 }],
  ];
  MOVE('pk_metronome', { sketch: true, cast(u, W, T, d, s) {
    const [name, id, ps] = METRONOME[Math.floor(R() * METRONOME.length)];
    callout(W, u, 'Metronome... ' + name + '!', '#ffe14a');
    later(W, 0.5, () => {
      if (!u.alive) return;
      const tgt = nearestFoe(u, W, 520);
      if (name === 'Explosion') {
        // Everyone round it goes flying, friends too. Togepi is somehow fine.
        const c = u.body.pts[J.CHEST];
        explode(W, c.x, c.y, c.z, 85, 1000, 70, u);
        u.hp = Math.max(1, u.hp);
        if (!u.alive) { u.alive = true; u.act = 'idle'; W.lost[u.home]--; }
        callout(W, u, 'Toge...?', '#ffe14a');
        return;
      }
      if (name === 'Teleport') {
        const x = clamp(u.P.x + homeSign(u) * RR(120, 260), -FIELD_X + 30, FIELD_X - 30), z = clamp(u.P.z + RR(-120, 120), 30, FIELD_Z - 30);
        glowBits(W, u.P.x, u.body.pts[J.CHEST].y, u.P.z, 10, ['#ff9ad8', '#ffffff'], 60, 3);
        moveBody(u, x - u.P.x, z - u.P.z);
        glowBits(W, u.P.x, u.body.pts[J.CHEST].y, u.P.z, 10, ['#ff9ad8', '#ffffff'], 60, 3);
        SFX.play('poof');
        return;
      }
      const def = SKILLS[id];
      if (!tgt && id !== 'pk_heal' && id !== 'pk_buff' && id !== 'pk_splash') { SKILLS.pk_splash.cast(u, W, null, 0, {}); return; }
      if (def.when && !def.when(u, W, tgt, tgt ? dist(u, tgt) : 0, ps)) { SKILLS.pk_splash.cast(u, W, null, 0, {}); return; }
      def.cast(u, W, tgt, tgt ? dist(u, tgt) : 0, Object.assign({ name }, ps));
    });
  } });
  // Smeargle's Sketch: the last move used near it, or failing that, whatever the enemy in front does.
  MOVE('pk_sketch', { cast(u, W, T, d, s) {
    const sk = u.pk_sketch, tgt = enemyFor(u, W, T);
    fx(W, { kind: 'pk_brush', u, life: 0.5, max: 0.5 });
    if (sk && SKILLS[sk.id] && (!sk.s.range || (tgt && dist(u, tgt) < sk.s.range + tgt.r)) && (!sk.s.min || (tgt && dist(u, tgt) > sk.s.min))) {
      const def = SKILLS[sk.id], ps = Object.assign({}, sk.s, sk.s.dmg ? { dmg: sk.s.dmg * 0.85 } : {});
      if (!def.when || def.when(u, W, tgt, tgt ? dist(u, tgt) : 0, ps)) {
        callout(W, u, 'Sketch: ' + (ps.name || 'that') + '!', '#ff7ab0');
        def.cast(u, W, tgt, tgt ? dist(u, tgt) : 0, ps);
        return;
      }
    }
    if (!tgt) return;
    // A painted copy of the enemy's own attack.
    const t = tgt.t, kind = t.range ? t.proj || DEFAULT_PROJ[t.style] : null;
    if (kind && PROJ[kind] && SPREAD[kind] != null && dist(u, tgt) < 420) {
      callout(W, u, 'Sketch: ' + t.name + '!', '#ff7ab0');
      SKILLS.pk_shoot.cast(u, W, tgt, d, { proj: kind, n: 2, gap: 0.15, dmg: Math.max(8, (t.dmg || 10) * 0.9), knock: Math.min(t.knock || 200, 500), from: 'rhand', delay: 0.1 });
    } else if (dist(u, tgt) < 70 + tgt.r) {
      callout(W, u, 'Sketch: ' + t.name + '!', '#ff7ab0');
      SKILLS.pk_blow.cast(u, W, tgt, d, { dmg: Math.max(15, Math.min(90, (t.dmg || 20) * 0.8)), knock: Math.min(t.knock || 300, 1100), delay: 0.15, sound: 'hit' });
    } else SKILLS.pk_shoot.cast(u, W, tgt, d, { proj: 'pk_paint', n: 3, fan: 0.12, dmg: 14, knock: 120, from: 'rhand', color: u.home ? '#3a6fd9' : '#d9483b', delay: 0.1 });
  } });

  // ---------- the Pokémon ----------
  const C_ = { // cry colours
    yellow: '#ffe14a', orange: '#ff9a3a', blue: '#7fb4ff', pink: '#ff9ad0', purple: '#c9a0ff', green: '#8fd46a', grey: '#d8d8dc', red: '#ff6b6b',
  };
  Object.assign(TYPES, {
    pk_magikarp: U({ name: 'Magikarp', cost: 60, hp: 55, S: 0.65, speed: 34, reach: 16, dmg: 1, cd: 1.4, knock: 40, style: 'pounce', anim: 0.5, body: 'pk_magikarp', dodge: 0.3,
      ptick: 'magikarp', evolveAt: 30, cry: 'Karp?', cryColor: C_.orange,
      skills: [{ id: 'pk_splash', name: 'Splash', cd: 5, first: 2, range: 220, lock: 0.5 }],
      blurb: 'The weakest Pokémon there is. Splash does nothing at all. But one that lives through enough of a fight evolves, and then it\'s a Gyarados.' }),
    pk_voltorb: U({ name: 'Voltorb', cost: 140, hp: 60, S: 0.6, speed: 100, reach: 22, dmg: 130, cd: 1, knock: 1100, style: 'bomb', anim: 0.45, body: 'pk_voltorb', ptick: 'voltorb',
      cry: 'Volt!', cryColor: C_.red,
      blurb: 'Looks just like a Poké Ball. Rolls straight at the enemy and Self-Destructs, friends included. It goes off if it\'s knocked out, too.' }),
    pk_cubone: U({ name: 'Cubone', cost: 250, hp: 150, S: 0.7, speed: 52, reach: 28, dmg: 22, cd: 0.9, knock: 280, style: 'chop', body: 'pk_cubone', heavy: 1.8, onHurt: 'pk_rage',
      cry: 'Cu... bone.', cryColor: C_.grey,
      skills: [{ id: 'pk_bonemerang', name: 'Bonemerang', cd: 5, first: 1, range: 290, min: 60, lock: 0.4, pose: 'throw', dmg: 24, knock: 260, call: 'Bonemerang!', color: C_.grey },
        { id: 'pk_blow', name: 'Bone Club', cd: 6, first: 2, range: 48, lock: 0.45, pose: 'chop', dmg: 40, knock: 700, stun: 0.6, sound: 'clack' }],
      blurb: 'Wears its mother\'s skull and fights with a bone club. Throws it as a Bonemerang that hits on the way out and on the way back, and every hit it takes makes it angrier.' }),
    pk_togepi: U({ name: 'Togepi', cost: 250, hp: 110, S: 0.5, speed: 42, reach: 16, dmg: 4, cd: 1, knock: 40, style: 'punch', body: 'pk_togepi', support: true, heavy: 3.6,
      cry: 'Toge-toge-priii!', cryColor: C_.yellow,
      skills: [{ id: 'pk_metronome', name: 'Metronome', cd: 6, first: 2, lock: 0.9, pose: 'pk_wag' }],
      blurb: 'A baby, still half in its egg. Toddles along behind its friends and waggles its finger: Metronome, which could be anything from Fire Blast to Explosion to absolutely nothing.' }),
    pk_psyduck: U({ name: 'Psyduck', cost: 280, hp: 230, S: 0.85, speed: 44, reach: 26, dmg: 12, cd: 1.1, knock: 140, style: 'punch', body: 'pk_psyduck', onHurt: 'pk_headache', ptick: 'psyduck', ache: 90, heavy: 1.4,
      cry: 'Psy-ay-ay?', cryColor: C_.yellow, fat: 1.3,
      skills: [{ id: 'pk_cry', cd: 8, first: 4, lock: 1.2, pose: 'head', say: ['Psy-ay-ay?', 'Psy...', 'Psyduck?'] },
        { id: 'pk_beam', name: 'Water Gun', cd: 6, first: 2, range: 220, lock: 0.5, pose: 'roar', delay: 0.2, dmg: 20, width: 14, beamW: 0.7, knock: 350, water: true, color: '#6ec8ff', extra: 30, flashR: 30, shake: 2, sound: 'pk_splash' }],
      blurb: 'Permanently confused, with a permanent headache. It squirts a feeble Water Gun now and then (rock Pokémon hate it). Every hit makes the headache worse, and when it gets bad enough Psyduck lets out a huge Confusion that throws everyone around it, then forgets it ever happened.' }),
    pk_farfetchd: U({ name: 'Farfetch\'d', cost: 300, hp: 160, S: 0.75, speed: 62, reach: 34, dmg: 20, cd: 0.8, knock: 250, style: 'chop', body: 'pk_farfetchd', heavy: 1.5,
      cry: 'Farfetch\'d!', cryColor: C_.green,
      skills: [{ id: 'pk_flurry', name: 'Fury Cutter', cd: 7, first: 2, range: 52, lock: 0.8, pose: 'chop', ramp: [6, 10, 18, 30, 48], gap: 0.13, knock: 700, call: 'Fury Cutter!', color: C_.green },
        { id: 'pk_dash', name: 'Leaf Blade', cd: 5, first: 1, range: 230, min: 55, lock: 0.3, pose: 'point', dmg: 32, knock: 300, color: '#8fd46a' },
        { id: 'pk_charge', name: 'Brave Bird', hp: 0.45, once: true, range: 420, min: 80, lock: 0.9, pose: 'guard', dmg: 70, knock: 800, speed: 520, recoil: 0.15, color: '#ffd08a', call: 'Brave Bird!' }],
      blurb: 'A wild duck with a leek, and it knows how to use it. Leaf Blade dashes, and Fury Cutter, which doubles in strength with every hit.' }),
    pk_ditto: U({ name: 'Ditto', cost: 250, hp: 150, S: 0.6, speed: 46, reach: 18, dmg: 8, cd: 1, knock: 60, style: 'punch', body: 'pk_ditto', fat: 1.6, heavy: 2.6,
      cry: 'Ditto!', cryColor: C_.purple,
      skills: [{ id: 'pk_transform', name: 'Transform', once: true, range: 220, lock: 0.7 }],
      blurb: 'A purple blob. It Transforms into whatever enemy is in front of it, abilities and all, with a bit less health and punch. It never gets the face quite right.' }),
    pk_slowpoke: U({ name: 'Slowpoke', cost: 280, hp: 420, S: 1, speed: 26, reach: 30, dmg: 34, cd: 2.2, knock: 420, style: 'punch', anim: 1.0, body: 'pk_slowpoke', onHurt: 'pk_slowpoke', delay: 2.5,
      cry: '......Slow?', cryColor: C_.pink, fat: 1.2,
      skills: [{ id: 'pk_sleep', name: 'Yawn', single: true, cd: 10, first: 3, range: 230, delay: 2.5, dur: 3, lock: 1, pose: 'pk_tired', call: '*yaaawn*', color: C_.pink, sound: 'pk_yawn' },
        { id: 'pk_heal', name: 'Slack Off', hp: 0.5, cd: 22, lock: 1.4, pose: 'pk_tired', heal: 0.3, call: '...', color: C_.pink },
        { id: 'pk_blow', name: 'Confusion', cd: 7, first: 2, range: 60, lock: 1.6, pose: 'head', delay: 1.4, dmg: 55, knock: 600, stun: 1, call: '...Confusion.', color: C_.pink }],
      blurb: 'Slow. Very slow. It takes a few seconds to notice it\'s been hit (the damage arrives late), and its moves land late too. Yawn sends the enemy to sleep, eventually.' }),
    pk_sudowoodo: U({ name: 'Sudowoodo', cost: 340, hp: 400, S: 1, speed: 46, reach: 32, dmg: 28, cd: 1, knock: 420, style: 'punch', body: 'pk_sudowoodo', heavy: 1.5, onHurt: 'pk_sudowoodo', ptick: 'sudowoodo',
      cry: 'Sudo!', cryColor: C_.green,
      skills: [{ id: 'pk_blow', name: 'Hammer Arm', cd: 6, first: 2, range: 50, lock: 0.5, pose: 'chop', dmg: 60, knock: 1000 },
        { id: 'pk_rockthrow', name: 'Rock Throw', cd: 7, first: 3, range: 300, min: 90, lock: 0.5, pose: 'throw', n: 2, dmg: 30, spread: 20 }],
      blurb: 'Pretends to be a tree. Enemies walk right past it, and it ambushes whoever comes close with a Wood Hammer. It\'s actually a Rock type, and it hates water: a splash sends it running.' }),
    pk_smeargle: U({ name: 'Smeargle', cost: 340, hp: 210, S: 0.95, speed: 52, range: 220, dmg: 12, cd: 1.3, knock: 120, style: 'cast', proj: 'pk_paint', body: 'pk_smeargle',
      cry: 'Smeargle!', cryColor: C_.pink,
      skills: [{ id: 'pk_sketch', name: 'Sketch', cd: 5, first: 3, lock: 0.6, pose: 'pk_paint' }],
      blurb: 'Paints with its tail. Sketch copies the last Pokémon move used near it, friend or foe; with nothing to copy, it paints a copy of whatever the enemy in front does.' }),
    pk_mimikyu: U({ name: 'Mimikyu', cost: 280, hp: 170, S: 0.65, speed: 62, reach: 26, dmg: 24, cd: 0.9, knock: 220, style: 'punch', body: 'pk_mimikyu', heavy: 2.2, onHurt: 'pk_disguise', ptick: 'mimikyu', dodge: 0.15,
      cry: 'Mimiii...', cryColor: '#f2d16b',
      skills: [{ id: 'pk_flurry', name: 'Play Rough', cd: 6, first: 2, range: 50, lock: 0.7, n: 4, dmg: 16, knock: 600, gap: 0.14, call: 'Play Rough!', color: '#ff9ad0' },
        { id: 'pk_dash', name: 'Shadow Sneak', cd: 6, first: 1, range: 240, min: 60, lock: 0.3, pose: 'point', dmg: 32, knock: 260, color: '#5a3a7a' }],
      blurb: 'Hides under a home-made Pikachu costume. The disguise soaks up the first hit completely. It goes after Pikachu first.' }),
    pk_jigglypuff: U({ name: 'Jigglypuff', cost: 200, hp: 240, S: 0.62, speed: 46, reach: 22, dmg: 14, cd: 0.9, knock: 200, style: 'punch', body: 'pk_jigglypuff', fat: 1.8, heavy: 2.4, buffDmg: 1.6, buffSpeed: 1.4,
      cry: 'Jiggly!', cryColor: C_.pink,
      skills: [{ id: 'pk_sleep', name: 'Sing', cd: 11, first: 2, range: 140, r: 150, crowd: 2, crowdR: 110, dur: 5, allies: 1, lock: 1.8, pose: 'pk_mic', angry: true, toll: 40, call: 'Jigglypuff, jiggly~', color: C_.pink }],
      blurb: 'Sings everyone around it to sleep, its own side included. Then it\'s furious that nobody listened to the end: it puffs up, draws on their faces with its marker-microphone, and hits harder for a while.' }),
    pk_wobbuffet: U({ name: 'Wobbuffet', cost: 400, hp: 400, S: 1.05, speed: 36, reach: 22, dmg: 0, cd: 99, knock: 0, style: 'none', body: 'pk_wobbuffet', heavy: 1.5, taunt: true,
      onHurt: 'pk_counter', onDeath: 'pk_destinybond', cry: 'WOBBUFFET!', cryColor: C_.blue,
      skills: [{ id: 'pk_cry', cd: 9, first: 3, lock: 0.8, pose: 'pk_salute', say: ['WOBBUFFET!', 'Wobba!', 'WOBBUFFET!'] }],
      blurb: 'Never attacks. Enemies can\'t resist hitting it, and it sends blows back twice as hard (Counter), and blasts too (Mirror Coat). Whoever knocks it out is cursed by Destiny Bond.' }),
    pk_mrmime: U({ name: 'Mr. Mime', cost: 450, hp: 220, S: 1, speed: 46, range: 280, dmg: 22, cd: 1.6, knock: 150, style: 'cast', proj: 'pk_psy', body: 'pk_mrmime',
      cry: 'Mime, mime!', cryColor: C_.pink,
      skills: [{ id: 'pk_wall', name: 'Barrier', cd: 11, first: 1, range: 420, lock: 0.8, pose: 'pk_mime', dur: 6, w: 120, ahead: 42, call: 'Mime! (Barrier)', color: '#c9f0ff' },
        { id: 'pk_reflect', name: 'Reflect', cd: 14, first: 5, lock: 0.6, pose: 'pk_mime', r: 140, dur: 5, call: 'Reflect!', color: '#c9f0ff' }],
      blurb: 'The pantomime Pokémon. Its Barrier is an invisible wall: nothing thrown or shot gets through, and nobody walks through it either. Reflect shields its friends.' }),
    pk_pikachu: U({ name: 'Pikachu', cost: 850, hp: 300, S: 0.62, speed: 88, reach: 24, dmg: 22, cd: 0.8, knock: 220, style: 'punch', body: 'pk_pikachu', dodge: 0.25, heavy: 2.2, onHurt: 'pk_static',
      cry: 'Pika pika!', cryColor: C_.yellow,
      skills: [{ id: 'pk_charge', name: 'Volt Tackle', hp: 0.4, once: true, range: 420, min: 80, lock: 0.9, pose: 'guard', dmg: 90, knock: 900, speed: 560, recoil: 0.12, color: '#ffe14a', call: 'Volt Tackle!' },
        { id: 'pk_chain', name: 'Thunderbolt', cd: 8, first: 2, range: 300, lock: 0.7, pose: 'roar', n: 3, dmg: 48, knock: 300, para: 0.4, call: 'Pika... CHUUU!', color: C_.yellow },
        { id: 'pk_thunder', name: 'Thunder', cd: 14, first: 7, range: 380, bigOr: 2, crowdR: 80, lock: 0.8, pose: 'raise', dmg: 75, r: 70, para: 2.5, call: 'Thunder!', color: C_.yellow },
        { id: 'pk_blow', name: 'Iron Tail', cd: 6, first: 1, range: 50, lock: 0.45, pose: 'chop', dmg: 60, knock: 900, sound: 'clank', call: 'Iron Tail!', color: '#c9d1dc' },
        { id: 'pk_dash', name: 'Quick Attack', cd: 5, first: 0.5, range: 260, min: 70, lock: 0.3, pose: 'point', dmg: 30, knock: 280, color: '#ffffff' },
        { id: 'pk_shoot', name: 'Thundershock', cd: 2.4, first: 1, range: 260, min: 60, lock: 0.35, pose: 'point', proj: 'pk_spark', dmg: 22, knock: 120, from: 'head', sound: 'zap', delay: 0.1 }],
      blurb: 'Quick Attack, Iron Tail, Thundershock, a Thunderbolt that jumps from enemy to enemy, Thunder out of a clear sky, and when it\'s hurt, Volt Tackle. Touching it can leave you paralysed.' }),
    pk_rocket: U({ name: 'Team Rocket', cost: 800, hp: 320, S: 1, fly: 22, speed: 46, range: 300, dmg: 22, cd: 2.2, knock: 300, style: 'throw', proj: 'pk_bomb', body: 'pk_rocket', heavy: 1.3,
      onStart: 'pk_rocket', onDeath: 'pk_blastoff', cry: 'Meowth!', cryColor: '#f2d16b',
      skills: [{ id: 'pk_grab', name: 'Grabber', cd: 12, first: 4, lock: 0.6, pose: 'point', reach: 260 },
        { id: 'pk_smoke', name: 'Smokescreen', cd: 10, first: 6, range: 300, lock: 0.5, pose: 'throw', r: 80, dur: 4, call: 'Koffing, Smokescreen!', color: '#b8a8c8' },
        { id: 'pk_summon', name: 'Wobbuffet', first: 12, once: true, lock: 0.6, pose: 'throw', unit: 'pk_wobbuffet', n: 1, call: 'WOBBUFFET!', color: C_.blue }],
      blurb: 'Jessie, James and Meowth in the Meowth balloon. They throw bombs, smoke the enemy out, grab the most valuable Pokémon in reach (Pikachu, ideally) and try to fly off with it, and Wobbuffet comes out whether they like it or not. When they go down, they blast off again.' }),
    pk_gengar: U({ name: 'Gengar', cost: 950, hp: 440, S: 1.1, speed: 62, reach: 34, dmg: 24, cd: 0.85, knock: 300, style: 'punch', body: 'pk_gengar', dodge: 0.25, fat: 1.3,
      cry: 'Gengar! Ke ke ke!', cryColor: C_.purple,
      skills: [{ id: 'pk_dreameater', name: 'Dream Eater', cd: 4, first: 1, lock: 0.6, pose: 'pk_hypno', dmg: 70, reach: 240, call: 'Dream Eater!', color: C_.purple },
        { id: 'pk_sleep', name: 'Hypnosis', single: true, cd: 9, first: 2, range: 240, lock: 0.6, pose: 'pk_hypno', dur: 3.2, call: 'Hypnosis!', color: C_.purple },
        { id: 'pk_tunnel', name: 'Phantom Force', cd: 10, first: 6, range: 460, min: 130, lock: 1, shadow: true, behind: 34, dur: 0.9, speed: 600, dmg: 45, r: 50, knock: 500, call2: 'Phantom Force!' },
        { id: 'pk_shoot', name: 'Shadow Ball', cd: 4, first: 1, range: 380, min: 70, lock: 0.5, pose: 'both', proj: 'pk_shadow', dmg: 45, r: 32, knock: 400, from: 'hands', sound: 'pk_ghost' }],
      blurb: 'The grinning shadow. Shadow Balls from range, Hypnosis and then Dream Eater (which heals it), Phantom Force to slip through the shadows and come up behind you. Blows pass through it a third of the time.' }),
    pk_onix: U({ name: 'Onix', cost: 1300, hp: 1400, S: 2.8, speed: 44, reach: 58, dmg: 55, cd: 1.7, knock: 800, style: 'punch', body: 'pk_onix', aoe: true, heavy: 3, steadfast: true,
      armor: 0.25, armorHP: 500, onHurt: 'pk_rock', cry: 'ONIIIX!', cryColor: '#c9b89a', anim: 0.8,
      skills: [{ id: 'pk_tunnel', name: 'Dig', cd: 16, first: 8, range: 650, min: 200, lock: 1.4, dur: 1.4, speed: 520, dmg: 90, r: 90, knock: 600, call: 'Onix used Dig!', color: '#c9b89a' },
        { id: 'pk_bind', name: 'Bind', cd: 9, first: 3, range: 80, lock: 2.5, dur: 2.5, dmg: 14, call: 'Bind!', color: '#c9b89a' },
        { id: 'pk_rockthrow', name: 'Rock Throw', cd: 7, first: 2, range: 380, min: 100, lock: 0.6, n: 4, dmg: 24, spread: 40 }],
      blurb: 'A rock snake as long as a house. Hard to hurt (its rocky hide blunts blades and fists) but water does double. Rock Throw, Bind, and Dig: down into the ground and up under the enemy.' }),
    pk_snorlax: U({ name: 'Snorlax', cost: 1400, hp: 1600, S: 2.4, speed: 36, reach: 40, dmg: 60, cd: 1.6, knock: 500, style: 'shove', body: 'pk_snorlax', aoe: true, fat: 2.4, heavy: 5, steadfast: true,
      leap: true, leapMax: 340, leapFlight: 0.9, slam: 110, slamR: 85, onHurt: 'pk_snorlax', onStart: 'pk_snorlax', ptick: 'snorlax', snore: 14, wakeCall: 'SNOR-LAX!',
      cry: 'Snorlax...', cryColor: C_.blue,
      skills: [{ id: 'pk_heal', name: 'Rest', hp: 0.35, cd: 45, first: 20, lock: 0.2, rest: true, dur: 4, call: 'Snorlax used Rest! Zzz...', color: C_.blue }],
      blurb: 'Found asleep in the road, and takes half damage while it naps. Wakes up for anyone close or a real beating, then Body Slams whole crowds. Hurt, it Rests: four seconds of snoring and it\'s back to full.' }),
    pk_gyarados: U({ name: 'Gyarados', cost: 1600, hp: 1300, S: 2.3, speed: 55, reach: 50, dmg: 60, cd: 1.3, knock: 600, style: 'punch', body: 'pk_gyarados', heavy: 2, onHurt: 'pk_gyarados',
      onStart: 'pk_gyarados', onDeath: 'pk_gyarados', buffDmg: 1.5, buffSpeed: 1.3, cry: 'GYARAAAH!', cryColor: C_.blue,
      skills: [{ id: 'pk_buff', name: 'Thrash', hp: 0.4, once: true, lock: 0.6, pose: 'roar', buff: 12, glow: ['#ff6b6b', '#7fb4ff'], call: 'Gyarados is thrashing about!', color: C_.red },
        { id: 'pk_beam', name: 'Hyper Beam', cd: 15, first: 4, range: 460, lock: 1, pose: 'roar', delay: 0.6, dmg: 150, width: 34, beamW: 2.2, knock: 800, extra: 300, recharge: 3, color: '#fff1a8', flashR: 110, shake: 14, call: 'Hyper Beam!' },
        { id: 'pk_twister', name: 'Dragon Rage', cd: 8, first: 2, range: 420, min: 70, lock: 0.5, pose: 'roar', dmg: 40, call: 'Dragon Rage!', color: '#b8a8ff' },
        { id: 'pk_beam', name: 'Hydro Pump', cd: 7, first: 3, range: 300, lock: 0.6, pose: 'roar', delay: 0.25, dmg: 50, width: 20, knock: 800, water: true, color: '#6ec8ff', extra: 60, call: 'Hydro Pump!' }],
      blurb: 'Magikarp, all grown up and furious about it. Intimidates everything near it at the start, Bites, spins up a Dragon Rage, blasts with Hydro Pump, and fires a Hyper Beam through the whole enemy line (then has to recharge).' }),
    pk_charizard: U({ name: 'Charizard', cost: 1600, hp: 1100, S: 1.9, speed: 55, reach: 46, dmg: 50, cd: 1.2, knock: 600, style: 'punch', body: 'pk_charizard', heavy: 1.6, fat: 1.2,
      leap: true, leapMax: 420, leapFlight: 0.9, slam: 70, slamR: 70, onStart: 'pk_charizard', ptick: 'charizard', buffDmg: 1.4, onDeath: 'pk_faint',
      cry: 'CHAAAR!', cryColor: C_.orange,
      skills: [{ id: 'pk_toss', name: 'Seismic Toss', cd: 11, first: 4, range: 70, lock: 2.4, dmg: 150 },
        { id: 'pk_cone', name: 'Flamethrower', cd: 6, first: 1.5, range: 190, lock: 1.2, pose: 'roar', dur: 1.1, dmg: 65, r: 180, call: 'Flamethrower!', color: C_.orange },
        { id: 'pk_firespin', name: 'Fire Spin', cd: 12, first: 5, range: 320, crowd: 2, crowdR: 70, lock: 0.6, pose: 'roar', r: 70, dur: 4, dps: 20, call: 'Fire Spin!', color: C_.orange }],
      blurb: 'Flamethrower, Fire Spin, a flying Seismic Toss that takes its victim high into the sky and drives them into the ground. Half the time it ignores orders and naps at the start, and wakes up in a temper.' }),
    pk_mewtwo: U({ name: 'Mewtwo', cost: 4000, hp: 1300, S: 1.4, fly: 10, speed: 60, range: 360, dmg: 35, cd: 1.3, knock: 300, style: 'cast', proj: 'pk_psy', body: 'pk_mewtwo', heavy: 2, steadfast: true,
      onDeath: 'pk_faint', cry: 'Who are you to stand in my way?', cryColor: C_.purple,
      skills: [{ id: 'pk_heal', name: 'Recover', hp: 0.45, cd: 18, lock: 0.8, pose: 'raise', heal: 0.3, call: 'Recover.', color: C_.purple },
        { id: 'pk_barrier', name: 'Barrier', cd: 12, first: 1, lock: 0.3, pose: 'pk_hypno', dur: 2.5, r: 70 },
        { id: 'pk_fling', name: 'Psychic', cd: 7, first: 2, range: 380, crowd: 2, crowdR: 100, lock: 0.8, pose: 'raise', r: 100, n: 6, dmg: 40, knock: 650, call: 'Psychic.', color: C_.purple },
        { id: 'pk_beam', name: 'Psystrike', cd: 12, first: 6, range: 420, lock: 1, pose: 'both', delay: 0.6, dmg: 160, width: 30, beamW: 1.8, knock: 900, pierce: true, color: '#d88aff', from: 'hands', extra: 260, flashR: 90, shake: 9, call: 'PSYSTRIKE.', big: true },
        { id: 'pk_shoot', name: 'Shadow Ball', cd: 5, first: 1, range: 400, lock: 0.5, pose: 'both', proj: 'pk_shadow', n: 2, fan: 0.15, gap: 0.15, dmg: 45, r: 40, knock: 600, from: 'hands', sound: 'pk_ghost' }],
      blurb: 'The legendary clone. Floats above the field behind a psychic barrier that turns projectiles round, throws whole crowds with Psychic, fires Shadow Balls and a piercing Psystrike, and Recovers when hurt. Expensive, and beatable by sheer numbers.' }),
  });

  ORDER.push('pk_magikarp', 'pk_voltorb', 'pk_cubone', 'pk_togepi', 'pk_psyduck', 'pk_farfetchd', 'pk_ditto', 'pk_slowpoke', 'pk_sudowoodo', 'pk_smeargle',
    'pk_mimikyu', 'pk_jigglypuff', 'pk_wobbuffet', 'pk_mrmime', 'pk_pikachu', 'pk_rocket', 'pk_gengar', 'pk_onix', 'pk_snorlax', 'pk_gyarados', 'pk_charizard', 'pk_mewtwo');

  // ---------- sounds ----------
  Object.assign(EXTRA_SFX, {
    pk_evolve: tone => { for (let i = 0; i < 8; i++) setTimeout(() => tone(440 + i * 110, 660 + i * 110, 0.12, 'sine', 0.05), i * 150); },
    pk_splash: (tone, noise) => { noise(0.25, 'highpass', 2000, 0.3); tone(500, 300, 0.12, 'sine', 0.05); },
    pk_sing: tone => { [523, 659, 784, 659, 523, 440].forEach((f, i) => setTimeout(() => tone(f, f, 0.22, 'sine', 0.06), i * 220)); },
    pk_marker: (tone, noise) => { for (let i = 0; i < 5; i++) setTimeout(() => noise(0.06, 'bandpass', 3000, 0.25), i * 70); },
    pk_hypno: tone => { tone(300, 600, 0.5, 'sine', 0.05); tone(600, 300, 0.5, 'sine', 0.04); },
    pk_yawn: tone => tone(320, 180, 0.8, 'sine', 0.06),
    pk_snore: (tone, noise) => { noise(0.5, 'lowpass', 200, 0.4); tone(70, 55, 0.5, 'sawtooth', 0.05); },
    pk_psychic: (tone, noise) => { tone(200, 1200, 0.5, 'sine', 0.06); tone(1200, 300, 0.6, 'triangle', 0.04); },
    pk_ghost: tone => { tone(500, 200, 0.4, 'triangle', 0.06); setTimeout(() => tone(260, 520, 0.3, 'sine', 0.04), 150); },
    pk_flame: (tone, noise) => noise(0.3, 'bandpass', 900, 0.35),
    pk_mime: tone => { tone(1500, 1500, 0.08, 'sine', 0.05); setTimeout(() => tone(1900, 1900, 0.12, 'sine', 0.04), 80); },
    pk_mirror: tone => { tone(1800, 900, 0.2, 'sine', 0.06); tone(2400, 1200, 0.2, 'sine', 0.03); },
    pk_goo: tone => { tone(200, 500, 0.25, 'sine', 0.06); setTimeout(() => tone(500, 260, 0.2, 'sine', 0.05), 200); },
    pk_smoke: (tone, noise) => noise(0.7, 'lowpass', 500, 0.4),
    pk_ball: tone => { tone(900, 900, 0.05, 'square', 0.04); setTimeout(() => tone(600, 1200, 0.2, 'sine', 0.05), 80); },
    pk_blastoff: (tone, noise) => { noise(0.6, 'lowpass', 500, 0.6); tone(300, 1400, 0.9, 'sine', 0.05); },
    pk_ding: tone => tone(2637, 2637, 0.4, 'sine', 0.06),
  });

  // ---------- battles ----------
  Object.assign(EXTRA_PRESETS, {
    pk_challengers: { name: 'The challenger\'s team', build: (L, t) => {
      put(L, 'pk_pikachu', t, [[230, 280]]); put(L, 'pk_charizard', t, [[330, 200]]); put(L, 'pk_psyduck', t, [[260, 400]]);
      put(L, 'pk_togepi', t, [[380, 330]]); put(L, 'pk_snorlax', t, [[300, 470]]); put(L, 'pk_farfetchd', t, [[220, 140]]);
      put(L, 'pk_jigglypuff', t, [[290, 300]]); put(L, 'pk_cubone', t, [[210, 360]]);
    } },
    pk_gym: { name: 'The Pewter City Gym', build: (L, t) => {
      put(L, 'pk_onix', t, [[340, 280]]); put(L, 'pk_sudowoodo', t, [[200, 140], [210, 280], [200, 420]]);
      put(L, 'pk_cubone', t, [[260, 200], [260, 360]]); put(L, 'pk_slowpoke', t, [[380, 440]]); put(L, 'pk_mrmime', t, [[430, 300]]);
      put(L, 'pk_voltorb', t, [[230, 80]]);
      put(L, 'pk_sudowoodo', t, [[220, 200], [220, 360]]); put(L, 'pk_cubone', t, [[280, 280]]);
    } },
    pk_heroes: { name: 'Pikachu and friends', build: (L, t) => {
      put(L, 'pk_snorlax', t, [[200, 280]]); put(L, 'pk_slowpoke', t, [[210, 140]]); put(L, 'pk_cubone', t, [[220, 420]]);
      put(L, 'pk_farfetchd', t, [[260, 470]]); put(L, 'pk_psyduck', t, [[270, 200]]); put(L, 'pk_jigglypuff', t, [[270, 360]]);
      put(L, 'pk_pikachu', t, [[330, 280]]); put(L, 'pk_smeargle', t, [[360, 180]]); put(L, 'pk_togepi', t, [[380, 330]]);
      put(L, 'pk_mrmime', t, [[400, 250]]); put(L, 'pk_farfetchd', t, [[260, 90]]);
    } },
    pk_rocketGang: { name: 'Team Rocket', build: (L, t) => {
      put(L, 'pk_rocket', t, [[360, 160], [360, 400]]); put(L, 'pk_wobbuffet', t, [[230, 280]]); put(L, 'pk_mimikyu', t, [[260, 200]]);
      put(L, 'pk_voltorb', t, [[200, 100], [200, 460], [180, 230], [180, 330]]);
      put(L, 'pk_magikarp', t, [[300, 80], [300, 480], [320, 260], [320, 340]]);
      put(L, 'pk_gengar', t, [[300, 320]]);
    } },
    pk_mewtwo: { name: 'Mewtwo and its clones', build: (L, t) => {
      put(L, 'pk_mewtwo', t, [[470, 280]]); put(L, 'pk_charizard', t, [[300, 180]]); put(L, 'pk_gyarados', t, [[320, 400]]);
      put(L, 'pk_pikachu', t, [[240, 290]]); put(L, 'pk_gengar', t, [[360, 290]]);
    } },
    pk_trainers: { name: 'Every trainer on New Island', build: (L, t) => {
      put(L, 'pk_pikachu', t, [[220, 280]]); put(L, 'pk_charizard', t, [[300, 200]]); put(L, 'pk_snorlax', t, [[320, 380]]);
      put(L, 'pk_gyarados', t, [[420, 300]]); put(L, 'pk_jigglypuff', t, [[260, 300]]); put(L, 'pk_mrmime', t, [[360, 460]]);
      put(L, 'pk_psyduck', t, [[240, 120]]); put(L, 'pk_ditto', t, [[230, 220]]); put(L, 'pk_togepi', t, [[380, 260]]);
      put(L, 'pk_wobbuffet', t, [[200, 400]]); put(L, 'pk_farfetchd', t, [[210, 40]]); put(L, 'pk_cubone', t, [[200, 500]]);
    } },
  });
  Object.assign(EXTRA_SCENARIOS, {
    pk_gymBattle: { name: 'Pokémon: Gym battle at Pewter City', sides: ['pk_challengers', 'pk_gym'], map: 'pkstadium', unlimited: true },
    pk_ambush: { name: 'Pokémon: Team Rocket\'s ambush', sides: ['pk_heroes', 'pk_rocketGang'], map: 'pkforest', unlimited: true },
    pk_newIsland: { name: 'Pokémon: Mewtwo strikes back', sides: ['pk_trainers', 'pk_mewtwo'], map: 'pkstadium', unlimited: true },
  });
})();
