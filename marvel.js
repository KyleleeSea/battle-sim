'use strict';
// Marvel: Earth's Mightiest Heroes (Spider-Man, Thor, the Hulk, Iron Man, Captain America, Doctor Strange), the
// heroes nobody puts on the poster (Squirrel Girl, Howard the Duck, Jeff the Land Shark, Throg, Cosmo the Spacedog,
// Groot, Ghost Rider, Dazzler, Doop), and the villains: Thanos, Doctor Doom, M.O.D.O.K., the Kingpin and Arnim Zola,
// with Doombots, A.I.M. agents and hired muscle. Simulation only; paint_marvel.js draws it all.

(() => {
  // ---------- helpers ----------
  // Calls fn(i) now and then every dt seconds, n times in all; fn returning false stops it early.
  const every = (W, dt, n, fn) => {
    let i = 0;
    const go = () => { if (fn(i) === false) return; if (++i < n) later(W, dt, go); };
    go();
  };
  const dirTo = (u, T) => {
    const dx = T.P.x - u.P.x, dz = T.P.z - u.P.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    return { x: dx / d, z: dz / d, d };
  };
  const launch = (e, vx, vy, vz) => { for (const q of e.body.pts) addVel(q, vx, vy, vz); };
  const owned = (u, W, key) => { let n = 0; for (const e of W.units) if (e.alive && e.owner === u && (!key || e.key === key)) n++; return n; };
  // Light enough to web, yank, lift, hug or swallow.
  const liftable = e => e.alive && !e.t.colossal && !e.t.steadfast && e.mass < 5 && !e.burrow && !e.grabbed && !(e.frozen > 0);
  const addFx = (W, o) => { if (W.fx) W.fx.push(o); };
  const chestOf = e => e.body.pts[J.CHEST];
  const near2 = (a, b, r) => (a.P.x - b.P.x) ** 2 + (a.P.z - b.P.z) ** 2 < r * r;
  const knockDown = (e, secs) => { if (e.alive && !e.t.steadfast && !e.t.colossal) { e.stun = Math.max(e.stun, secs); e.act = 'idle'; } };
  const steer = (p, tx, ty, tz, speed, k) => {
    let dx = tx - p.x, dy = ty - p.y, dz = tz - p.z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    dx = dx / d * speed; dy = dy / d * speed; dz = dz / d * speed;
    p.vx += (dx - p.vx) * k; p.vy += (dy - p.vy) * k; p.vz += (dz - p.vz) * k;
    return d;
  };
  // A projectile with no gravity, straight at T's chest.
  const throwAt = (W, kind, u, T, from, dmg, knock) => {
    const c = chestOf(T), sp = PROJ[kind].speed;
    const dx = c.x - from.x, dy = c.y - from.y, dz = c.z - from.z, L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    const p = spawnProj(W, kind, from, { x: dx / L * sp, y: dy / L * sp, z: dz / L * sp }, u);
    p.dmg = dmg; p.knock = knock;
    return p;
  };
  // Moves a whole body by (dx, dy, dz), leaving it at rest.
  const teleport = (e, dx, dy, dz) => { for (const q of e.body.pts) { q.x += dx; q.y += dy; q.z += dz; q.px = q.x; q.py = q.y; q.pz = q.z; } e.anchored = false; };

  // Webs, roots and bands round the ankles: the unit stays where it is for a while, though it can still swing at
  // whoever is in reach. Bigger things break free sooner; colossal ones don't notice.
  function root(e, W, secs, style) {
    if (!e.alive || e.t.colossal || e.burrow) return;
    secs /= Math.max(1, e.S * 0.8);
    if (!(e.mvRootT > W.time)) { e.mvRootX = e.P.x; e.mvRootZ = e.P.z; }
    e.mvRootT = Math.max(e.mvRootT || 0, W.time + secs);
    addFx(W, { kind: 'mv_bound', T: e, style, life: secs, max: secs });
    if (e.mvRootLoop) return;
    e.mvRootLoop = true;
    every(W, DT, 1e6, () => {
      if (!e.alive || W.time >= e.mvRootT) { e.mvRootLoop = false; return false; }
      if (e.grabbed || e.burrow || e.frozen > 0) return;
      const pel = e.P, dx = (e.mvRootX - pel.x) * 0.5, dz = (e.mvRootZ - pel.z) * 0.5;
      for (const q of e.body.pts) { q.x += dx; q.z += dz; }
      for (const j of [J.PELVIS, J.LFOOT, J.RFOOT]) { const q = e.body.pts[j]; q.px = q.x; q.pz = q.z; }
    });
  }
  // A lightning bolt out of the sky onto e.
  function skyBolt(u, W, e, dmg, stun) {
    const c = chestOf(e), g = groundH(e.P.x, e.P.z);
    W.bolts.push(boltPath({ x: c.x, y: g + 520, z: c.z }, c));
    hurt(e, dmg, 0, 260, 0, null, W, u);
    if (stun) knockDown(e, stun);
    W.flashes.push({ x: c.x, y: g + 6, z: c.z, life: 0.3, max: 0.3, r: 40, bolt: true });
    sparks(W, c.x, c.y, c.z, 8);
    SFX.play('zap');
  }
  // A rainbow beside the last beam fired (Dazzler's light show).
  const rainbow = (W, u, cols) => {
    const b = W.beams[W.beams.length - 1];
    if (!b || !b.specium) return;
    const sx = -u.fz, sz = u.fx;
    cols.forEach((c, i) => {
      const o = (i - (cols.length - 1) / 2) * 6 * u.S;
      W.beams.push({ a: u, specium: true, color: c, width: 0.3, life: b.life,
        from: { x: b.from.x + sx * o, y: b.from.y + (i % 2 ? 3 : -3), z: b.from.z + sz * o },
        end: { x: b.end.x + sx * o * 0.4, y: b.end.y, z: b.end.z + sz * o * 0.4 } });
    });
  };

  // ---------- poses (deterministic: dsin/dcos only) ----------
  CAST_POSES.mv_clap = (u, k) => (k < 0.5 ? { r: [6, 6, 14, 0.2, 0.3, 1], l: [6, 6, -14, 0.2, 0.3, -1] } : { r: [18, 6, 1, 1, 0.2, 0], l: [18, 6, -1, 1, 0.2, 0] });
  CAST_POSES.mv_hug = () => ({ r: [14, 0, 5, 0.3, 0, -1], l: [14, 0, -5, 0.3, 0, 1] });
  CAST_POSES.mv_spin = (u, k, t) => { const a = t * 18; return { r: [4 + dcos(a) * 8, 16, 4 + dsin(a) * 8, dcos(a), 0.4, dsin(a)], l: [6, -4, -6, 0.6, -0.4, 0] }; };
  CAST_POSES.mv_snap = (u, k) => ({ r: [6, -6, 7, 0.6, -0.4, 0], l: k < 0.75 ? [5, 19, -4, 0.1, 1, 0] : [9, 18, -4, 0.4, 1, 0] });
  CAST_POSES.mv_ring = (u, k, t) => { const a = t * 10; return { r: [16 + dcos(a) * 2, 4 + dsin(a) * 3, 3, 1, 0.2, 0], l: [16 - dcos(a) * 2, 4 - dsin(a) * 3, -3, 1, 0.2, 0] }; };
  CAST_POSES.mv_pointL = () => ({ r: [6, -6, 6, 0.6, -0.4, 0], l: [20, 4, -3, 1, 0.1, 0] });
  CAST_POSES.mv_kick = (u, k) => (k < 0.4 ? { r: [6, 4, 6, 0.4, 0.6, 0], l: [6, 4, -6, 0.4, 0.6, 0] } : { r: [-2, 2, 10, -0.4, 0.2, 1], l: [-2, 2, -10, -0.4, 0.2, -1] });

  // ---------- projectiles ----------
  Object.assign(PROJ, {
    mv_web: { speed: 760, g: 0.3, r: 4, life: 1.2 },
    mv_webbomb: { speed: 520, g: 1, r: 5, life: 4 },
    mv_hammer: { speed: 760, g: 0, r: 9, life: 3.5 },
    mv_frog: { speed: 560, g: 0, r: 5, life: 3 },
    mv_shield: { speed: 700, g: 0, r: 9, life: 4 },
    mv_missile: { speed: 430, g: 0, r: 3, life: 3 },
    mv_eldritch: { speed: 620, g: 0.1, r: 5, life: 1.3 },
    mv_blaster: { speed: 1150, g: 0.05, r: 2, life: 1 },
    mv_aimbolt: { speed: 1000, g: 0.05, r: 2, life: 1 },
    mv_caneshot: { speed: 1300, g: 0.05, r: 2, life: 1 },
    mv_light: { speed: 820, g: 0, r: 6, life: 0.8 },
    mv_moon: { speed: 10, g: 1, r: 14, life: 8 },
    mv_junk: { speed: 500, g: 1, r: 6, life: 5 },
  });
  Object.assign(SPREAD, { mv_web: 0.02, mv_webbomb: 0.03, mv_hammer: 0, mv_frog: 0, mv_shield: 0, mv_missile: 0, mv_eldritch: 0.03, mv_blaster: 0.02,
    mv_aimbolt: 0.03, mv_caneshot: 0.01, mv_light: 0.02, mv_moon: 0, mv_junk: 0.05 });
  const plainHit = (spark, color) => ({
    hit(p, e, W, nx, ny, nz, from) {
      const r = hurt(e, p.dmg * RR(0.85, 1.15), nx * p.knock, 50 + p.knock * 0.3, nz * p.knock, from, W, p.owner);
      if (r === DODGED) return false;
      if (spark) glowBits(W, p.x, p.y, p.z, 5, color, 50, 2.5);
      p.dead = true;
      return true;
    },
    ground(p, W, y) { p.dead = true; if (spark) glowBits(W, p.x, y + 2, p.z, 3, color, 30, 2); },
  });
  PROJ_HOOKS.mv_eldritch = plainHit(true, ['#ffb347', '#ffd98a']);
  PROJ_HOOKS.mv_blaster = plainHit(true, ['#ff5a5a', '#ffd0a0']);
  PROJ_HOOKS.mv_aimbolt = plainHit(true, ['#ffe14a', '#fff6b0']);
  PROJ_HOOKS.mv_caneshot = plainHit(false);
  // Webs: whoever is hit is stuck where they stand.
  PROJ_HOOKS.mv_web = {
    hit(p, e, W, nx, ny, nz, from) {
      const r = hurt(e, p.dmg, nx * 60, 20, nz * 60, from, W, p.owner);
      if (r === DODGED) return false;
      root(e, W, p.dur || 3, 'web');
      p.dead = true;
      return true;
    },
    ground(p) { p.dead = true; },
  };
  const webBurst = (p, W, y) => {
    for (const e of W.units) {
      if (!e.alive || e.team === p.team || e.burrow) continue;
      const dx = e.P.x - p.x, dz = e.P.z - p.z;
      if (dx * dx + dz * dz > (70 + e.r) ** 2) continue;
      hurt(e, p.dmg, 0, 0, 0, null, W, p.owner);
      root(e, W, p.dur || 2.5, 'web');
    }
    addFx(W, { kind: 'mv_splat', x: p.x, y: Math.max(y, groundH(p.x, p.z)) + 1, z: p.z, r: 70, life: 3, max: 3 });
    puff(W, p.x, y + 4, p.z, 10, '#f4f4f4', 70, 6);
    SFX.play('splat');
  };
  PROJ_HOOKS.mv_webbomb = {
    hit(p, e, W) { p.dead = true; webBurst(p, W, p.y); return true; },
    ground(p, W, y) { p.dead = true; webBurst(p, W, y); },
  };
  // Mjolnir (and Frogjolnir): flies at the target, strikes everyone on the way, and always comes back to the hand that threw it.
  PROJ_HOOKS.mv_hammer = PROJ_HOOKS.mv_frog = {
    tick(p, W) {
      const o = p.owner;
      p.t = (p.t || 0) + DT;
      if (!o.alive) { p.dead = true; o[p.flag] = false; return; }
      if (p.life <= DT * 1.5) { o[p.flag] = false; return; }
      if (!p.back && (p.t > p.outT || (!(p.target && p.target.alive) && p.t > 0.25))) { p.back = true; p.hits = []; }
      if (!p.back) { const c = chestOf(p.target); steer(p, c.x, c.y, c.z, PROJ[p.kind].speed, 0.15); }
      else {
        const h = o.body.pts[J.RHAND];
        if (steer(p, h.x, h.y, h.z, PROJ[p.kind].speed * 1.15, 0.3) < 16 * o.S) { p.dead = true; o[p.flag] = false; SFX.play('clank'); }
      }
    },
    hit(p, e, W, nx, ny, nz) {
      hurt(e, p.dmg, nx * p.knock, p.knock * 0.45, nz * p.knock, null, W, p.owner);
      const c = chestOf(e);
      sparks(W, c.x, c.y, c.z, 8);
      if (p.kind === 'mv_hammer') glowBits(W, c.x, c.y, c.z, 6, ['#9fe8ff', '#ffffff'], 60, 2.5);
      SFX.play('clank');
      if (e === p.target && !p.back) { p.back = true; p.hits = [e.id]; }
      return false;
    },
    ground(p, W, y) { p.y = y + p.r; if (p.vy < 0) p.vy = 0; },
    wall() { return true; },
  };
  // Captain America's shield: off one enemy, on to the next nearest, up to four, then home to his arm.
  const nextBounce = (p, W) => {
    let best = null, bd = 260 * 260;
    for (const e of W.units) {
      if (!e.alive || e.team === p.team || e.burrow || e.hidden || p.hits.includes(e.id)) continue;
      const dx = e.P.x - p.x, dz = e.P.z - p.z, d2 = dx * dx + dz * dz;
      if (d2 < bd) { bd = d2; best = e; }
    }
    return best;
  };
  PROJ_HOOKS.mv_shield = {
    tick(p, W) {
      const o = p.owner;
      if (!o.alive) { p.dead = true; o.mvShieldOut = false; return; }
      if (p.life <= DT * 1.5) { o.mvShieldOut = false; return; }
      if (!p.back && !(p.target && p.target.alive)) { p.target = nextBounce(p, W); if (!p.target) p.back = true; }
      if (!p.back) { const c = chestOf(p.target); steer(p, c.x, c.y, c.z, PROJ.mv_shield.speed, 0.3); }
      else {
        const h = o.body.pts[J.LHAND];
        if (steer(p, h.x, h.y, h.z, PROJ.mv_shield.speed * 1.1, 0.35) < 16 * o.S) { p.dead = true; o.mvShieldOut = false; SFX.play('clank'); }
      }
    },
    hit(p, e, W, nx, ny, nz) {
      if (p.back) return false;
      hurt(e, p.dmg, nx * p.knock, 120, nz * p.knock, null, W, p.owner);
      knockDown(e, 0.35);
      const c = chestOf(e);
      sparks(W, c.x, c.y, c.z, 10);
      SFX.play('clank');
      if (++p.bounces >= p.maxB) p.back = true;
      else { p.target = nextBounce(p, W); if (!p.target) p.back = true; }
      return false;
    },
    ground(p, W, y) { p.y = y + p.r; if (p.vy < 0) p.vy = 0; },
    wall() { return true; },
  };
  // Iron Man's micro-missiles: up, over, and down onto their targets.
  PROJ_HOOKS.mv_missile = {
    tick(p, W) {
      p.t = (p.t || 0) + DT;
      if (p.t > 0.25 && p.target && p.target.alive) { const c = chestOf(p.target); steer(p, c.x, c.y, c.z, PROJ.mv_missile.speed, 0.14); }
      if (Math.random() < 0.6) puff(W, p.x, p.y, p.z, 1, '#d8d4cc', 10, 2.5);   // the smoke trail (visual only)
    },
    hit(p, e, W) { p.dead = true; explode(W, p.x, p.y, p.z, p.dmg, p.knock, 34, p.owner, 0, true); return true; },
    ground(p, W, y) { p.dead = true; explode(W, p.x, y, p.z, p.dmg, p.knock, 34, p.owner, 0, true); },
  };
  // Dazzler's light: straight through everyone in the line.
  PROJ_HOOKS.mv_light = {
    hit(p, e, W, nx, ny, nz, from) {
      hurt(e, p.dmg, nx * p.knock, 40, nz * p.knock, from, W, p.owner);
      glowBits(W, p.x, p.y, p.z, 4, ['#ffffff', '#ffd0ff', '#b0f0ff'], 50, 2.5);
      return false;
    },
    ground(p) { p.dead = true; },
  };
  // Whatever Doop pulls out of his pocket dimension: an anvil, a toaster, a rubber duck. It stuns, briefly.
  PROJ_HOOKS.mv_junk = {
    hit(p, e, W, nx, ny, nz, from) {
      const r = hurt(e, p.dmg * RR(0.85, 1.15), nx * p.knock, 120, nz * p.knock, from, W, p.owner);
      if (r === DODGED) return false;
      if (r === HIT && e.mass < 3) knockDown(e, 0.4);
      p.dead = true;
      SFX.play('clank');
      return true;
    },
    ground(p, W, y) { p.dead = true; puff(W, p.x, y + 2, p.z, 4, '#9fe86a', 40, 4); SFX.play('thud'); },
  };
  // A piece of Titan's moon.
  PROJ_HOOKS.mv_moon = {
    hit(p, e, W) { p.dead = true; moonLand(p, W, p.y); return true; },
    ground(p, W, y) { p.dead = true; moonLand(p, W, y); },
  };
  function moonLand(p, W, y) {
    for (const e of W.units) {
      if (!e.alive || e.team === p.team || e.burrow) continue;
      const dx = e.P.x - p.x, dz = e.P.z - p.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
      if (d > 55 + e.r) continue;
      const f = 1 - d / (110 + e.r);
      hurt(e, p.dmg * f, dx / d * 600 * f, 420 * f, dz / d * 600 * f, null, W, p.owner, BLAST);
    }
    W.shake = Math.max(W.shake, 7);
    W.flashes.push({ x: p.x, y: y + 4, z: p.z, life: 0.35, max: 0.35, r: 60 });
    puff(W, p.x, y + 4, p.z, 14, '#8a6a5a', 110, 10);
    SFX.play('thud');
  }

  // ---------- ongoing effects ----------
  TICKS.mv_tick = (u, W, active, T) => {
    TICKS.aot(u, W, active, T);
    if (!active || !u.alive) return;
    if (u.t.mvShark) sharkTick(u, W, T);
    // Web-swinging: Spider-Man is ready to swing again sooner than anyone else can leap.
    if (u.t.mvLeapCd && u.leaping && u.leapCd > u.t.mvLeapCd) u.leapCd = u.t.mvLeapCd;
    // Ghost Rider's bike leaves a trail of hellfire wherever it charges.
    if (u.t.mvHellfire) {
      if (u.chargeT > 0 && (u.mvTrailT = (u.mvTrailT || 0) - DT) <= 0) {
        u.mvTrailT = 0.07;
        (u.mvFire || (u.mvFire = [])).push({ x: u.P.x, z: u.P.z, t: 3 });
        addFx(W, { kind: 'mv_flame', x: u.P.x, z: u.P.z, life: 3, max: 3 });
      }
      if (u.mvFire && u.mvFire.length) {
        for (const f of u.mvFire) f.t -= DT;
        u.mvFire = u.mvFire.filter(f => f.t > 0);
        if ((u.mvBurnT = (u.mvBurnT || 0) - DT) <= 0) {
          u.mvBurnT = 0.3;
          for (const e of W.units) {
            if (!e.alive || e.team === u.team || e.burrow) continue;
            if (u.mvFire.some(f => (e.P.x - f.x) ** 2 + (e.P.z - f.z) ** 2 < (22 + e.r) ** 2)) hurt(e, 5, 0, 0, 0, null, W, u);
          }
        }
      }
    }
  };
  // Jeff swims through the ground (nobody can pick him out as a target), surfaces under his prey with a CHOMP,
  // and he is so adorable that the enemies nearby stop to say "awww". A few seconds later he dives again.
  function sharkTick(u, W, T) {
    if (u.mvSub === undefined) { u.mvSub = true; u.mvSubT = 0; }
    if (u.mvSubT > 0) u.mvSubT -= DT;
    if (u.mvSub) {
      u.hidden = true;
      if (T && T.alive && u.stun <= 0 && near2(u, T, 34 + T.r)) surface(u, W, T);
    } else {
      u.hidden = false;
      if (u.mvSubT <= 0 && u.act !== 'attack' && u.stun <= 0 && u.recover >= 1) {
        u.mvSub = true; u.hidden = true;
        puff(W, u.P.x, groundH(u.P.x, u.P.z) + 2, u.P.z, 6, '#8a6a45', 40, 5);
        SFX.play('dig');
      }
    }
  }
  function surface(u, W, T) {
    u.mvSub = false; u.hidden = false; u.mvSubT = 4;
    launch(u, u.fx * 80, 300, u.fz * 80);
    hurt(T, 40, u.fx * 250, 200, u.fz * 250, null, W, u);
    let n = 0;
    for (const e of enemiesNear(u, W, u.P.x, u.P.z, 120)) {
      if (e.t.steadfast || e.t.colossal || e.stun > 0 || n >= 3) continue;
      e.daze = Math.max(e.daze, 1.2); e.act = 'idle'; n++;
      const h = e.body.pts[J.HEAD];
      glowBits(W, h.x, h.y + 10, h.z, 3, ['#ff9fd0', '#ffd0e8'], 30, 2.5);
    }
    callout(W, u, 'AWWW!', '#ff9fd0');
    puff(W, u.P.x, groundH(u.P.x, u.P.z) + 2, u.P.z, 10, '#8a6a45', 70, 6);
    SFX.play('mv_chomp');
  }

  // ---------- abilities: the heroes ----------
  // An instant beam from part of the caster to the target: repulsors, psionic beams, telekinetic blasts.
  SKILLS.mv_ray = {
    cast(u, W, T, d, s) {
      const k = s.knock || 100, dd = dirTo(u, T), c = chestOf(T);
      hurt(T, s.dmg * RR(0.9, 1.1), dd.x * k, k * 0.3, dd.z * k, s.sure ? null : u.P, W, u);
      addFx(W, { kind: 'mv_ray', u, T, from: s.from || 'rhand', color: s.color || '#9fe8ff', w: s.w || 1, life: 0.2, max: 0.2 });
      sparks(W, c.x, c.y, c.z, 4);
      SFX.play(s.sound || 'mv_repulsor');
    },
  };
  // A big beam through everyone in the line: the Unibeam, the Power Stone, Dazzler's light show.
  SKILLS.mv_beam = {
    cast(u, W, T, d, s) {
      later(W, (s.lock || 0.8) * 0.55, () => {
        if (!u.alive || !T.alive) return;
        const h = s.hand ? u.body.pts[s.hand === 'l' ? J.LHAND : J.RHAND] : null;
        fireBeam(u, W, T, { dmg: s.dmg, knock: s.knock || 400, width: s.width || 26, color: s.color, beamW: s.beamW || 1, extra: s.extra != null ? s.extra : 180,
          flags: s.pierce ? PIERCE : 0, from: h ? { x: h.x + u.fx * 4 * u.S, y: h.y, z: h.z + u.fz * 4 * u.S } : undefined, flashR: 60, shake: 4 });
        if (s.rainbow) rainbow(W, u, ['#ff5a5a', '#ffd166', '#7fe08a', '#5fb8ff', '#c86bff']);
        SFX.play(s.sound || 'specium');
      });
    },
  };
  // Spider-Man's web-shooters.
  SKILLS.mv_webshot = {
    cast(u, W, T, d, s) {
      later(W, 0.12, () => {
        if (!u.alive || !T.alive) return;
        const h = u.body.pts[J.RHAND];
        const p = spawnProj(W, 'mv_web', h, lead(u, T, PROJ.mv_web.speed, GRAV * PROJ.mv_web.g, false), u);
        p.dmg = s.dmg || 8; p.dur = s.dur || 3; p.knock = 60;
        SFX.play('mv_thwip');
      });
    },
  };
  SKILLS.mv_webbomb = {
    cast(u, W, T, d, s) {
      later(W, 0.25, () => {
        if (!u.alive || !T.alive) return;
        const h = u.body.pts[J.RHAND], from = { x: h.x, y: h.y + 4, z: h.z };
        const p = spawnProj(W, 'mv_webbomb', from, aim(from, T.P, PROJ.mv_webbomb.speed, GRAV, true), u);
        p.dmg = s.dmg || 10; p.dur = s.dur || 2.5; p.knock = 0;
        SFX.play('mv_thwip');
      });
    },
  };
  // A web line (or Groot's branch) that yanks someone across the field to the puller's feet.
  SKILLS.mv_yank = {
    when: (u, W, T) => liftable(T),
    cast(u, W, T, d, s) {
      addFx(W, { kind: 'mv_line', u, T, style: s.line || 'web', life: 0.45, max: 0.45 });
      later(W, 0.15, () => {
        if (!u.alive || !liftable(T)) return;
        const dx = u.P.x - T.P.x, dz = u.P.z - T.P.z, dd = Math.sqrt(dx * dx + dz * dz) || 1;
        const go = Math.max(0, dd - 40 * u.S), tf = 0.45;
        knockDown(T, 0.7);
        launch(T, dx / dd * go / tf, GRAV * tf / 2, dz / dd * go / tf);
        hurt(T, s.dmg || 10, 0, 0, 0, null, W, u);
        if (s.root) later(W, tf + 0.1, () => root(T, W, s.root, 'root'));
        SFX.play(s.line === 'branch' ? 'mv_groot' : 'mv_thwip');
      });
    },
  };
  // Mjolnir and Frogjolnir: thrown, and they come back.
  SKILLS.mv_hammer = {
    when: (u, W, T, d, s) => !u[s.flag || 'mvHammerOut'],
    cast(u, W, T, d, s) {
      later(W, 0.22, () => {
        if (!u.alive || !T.alive) return;
        const h = u.body.pts[J.RHAND];
        const p = throwAt(W, s.proj || 'mv_hammer', u, T, { x: h.x, y: h.y + 4 * u.S, z: h.z }, s.dmg, s.knock || 500);
        p.target = T; p.outT = s.outT || 1.2; p.flag = s.flag || 'mvHammerOut';
        u[p.flag] = true;
        SFX.play('whoosh');
      });
    },
  };
  // Thor calls down the storm on everyone around his target.
  SKILLS.mv_thunder = {
    cast(u, W, T, d, s) {
      const hit = [T, ...enemiesNear(u, W, T.P.x, T.P.z, s.r || 110).filter(e => e !== T)].slice(0, s.n || 4);
      hit.forEach((e, i) => later(W, 0.35 + i * 0.12, () => { if (u.alive && e.alive) skyBolt(u, W, e, s.dmg, s.stun || 0.6); }));
      W.shake = Math.max(W.shake, 5);
      SFX.play('mv_thunder');
    },
  };
  SKILLS.mv_bolt = {
    cast(u, W, T, d, s) { later(W, (s.lock || 0.6) * 0.6, () => { if (u.alive && T.alive) skyBolt(u, W, T, s.dmg, s.stun); }); },
  };
  // HULK SMASH: both fists into the ground; everyone in front goes up.
  SKILLS.mv_smash = {
    cast(u, W, T, d, s) {
      later(W, (s.lock || 0.8) * 0.6, () => {
        if (!u.alive) return;
        const R0 = s.r || 100, cx = u.P.x + u.fx * 26 * u.S, cz = u.P.z + u.fz * 26 * u.S, g = groundH(cx, cz);
        for (const e of enemiesNear(u, W, cx, cz, R0)) shove(e, cx, cz, s.knock || 900, (s.knock || 900) * 0.8, W, u, s.dmg);
        W.flashes.push({ x: cx, y: g + 4, z: cz, life: 0.4, max: 0.4, r: R0 });
        addFx(W, { kind: 'mv_crack', x: cx, y: g, z: cz, r: R0, life: 2.5, max: 2.5 });
        puff(W, cx, g + 4, cz, 18, '#a8987a', 130, 10);
        W.shake = Math.max(W.shake, 11);
        SFX.play('slam');
      });
    },
  };
  // The thunderclap: a clap so loud it flattens a whole cone in front.
  SKILLS.mv_clap = {
    cast(u, W, T, d, s) {
      later(W, (s.lock || 0.6) * 0.55, () => {
        if (!u.alive) return;
        const len = s.len || 220;
        for (const e of W.units) {
          if (!e.alive || e.team === u.team || e.burrow) continue;
          const dx = e.P.x - u.P.x, dz = e.P.z - u.P.z, dd = Math.sqrt(dx * dx + dz * dz) || 1;
          if (dd > len + e.r || (dx * u.fx + dz * u.fz) / dd < 0.6) continue;
          const f = 1 - dd / (len + e.r) * 0.5, k = (s.knock || 1000) * f;
          hurt(e, s.dmg * f, (u.fx * 0.7 + dx / dd * 0.3) * k, k * 0.35, (u.fz * 0.7 + dz / dd * 0.3) * k, null, W, u);
        }
        const c = chestOf(u);
        addFx(W, { kind: 'mv_clap', x: c.x + u.fx * 14 * u.S, y: c.y, z: c.z + u.fz * 14 * u.S, fx: u.fx, fz: u.fz, len, life: 0.45, max: 0.45 });
        W.shake = Math.max(W.shake, 8);
        SFX.play('mv_clap');
      });
    },
  };
  // Picks someone up and throws them at their friends.
  SKILLS.mv_fling = {
    when: (u, W, T) => liftable(T) && T.mass < 3,
    cast(u, W, T, d, s) {
      later(W, 0.3, () => {
        if (!u.alive || !liftable(T) || !near2(u, T, (u.t.reach || 40) * 1.7 + T.r)) return;
        knockDown(T, 1.5);
        launch(T, u.fx * 430, 520, u.fz * 430);
        hurt(T, s.dmg, 0, 0, 0, null, W, u);
        later(W, 0.9, () => {
          for (const e of enemiesNear(u, W, T.P.x, T.P.z, 45)) if (e !== T) hurt(e, s.dmg * 0.5, u.fx * 400, 260, u.fz * 400, null, W, u);
          puff(W, T.P.x, groundH(T.P.x, T.P.z) + 3, T.P.z, 8, '#a8987a', 60, 6);
        });
        SFX.play('whoosh');
      });
    },
  };
  // The madder Hulk gets...
  SKILLS.mv_rage = {
    cast(u, W, T, d, s) {
      u.buff = s.dur || 40; u.hp = Math.min(u.t.hp, u.hp + u.t.hp * (s.heal || 0.1));
      const h = u.body.pts[J.HEAD];
      glowBits(W, h.x, h.y, h.z, 16, ['#7fe08a', '#c8ff9a'], 80, 4);
      W.shake = Math.max(W.shake, 6);
      SFX.play('roar');
    },
  };
  // Iron Man's micro-missiles: a fan of them, spread over the nearest few enemies.
  SKILLS.mv_missiles = {
    cast(u, W, T, d, s) {
      const list = [T, ...enemiesNear(u, W, T.P.x, T.P.z, 170).filter(e => e !== T)].slice(0, 3);
      for (let i = 0; i < (s.n || 6); i++) later(W, 0.07 * i, () => {
        if (!u.alive) return;
        const tg = list[i % list.length], side = i % 2 ? 1 : -1, c = chestOf(u);
        const from = { x: c.x - u.fz * side * 6 * u.S, y: c.y + 6 * u.S, z: c.z + u.fx * side * 6 * u.S };
        const p = spawnProj(W, 'mv_missile', from, { x: u.fx * 140 - u.fz * side * 150, y: 280, z: u.fz * 140 + u.fx * side * 150 }, u);
        p.target = tg.alive ? tg : T; p.dmg = s.dmg; p.knock = 160;
        SFX.play('launch');
      });
    },
  };
  // Cap's shield: it bounces.
  SKILLS.mv_shieldthrow = {
    when: u => !u.mvShieldOut,
    cast(u, W, T, d, s) {
      later(W, 0.2, () => {
        if (!u.alive || !T.alive) return;
        const c = chestOf(u), from = { x: c.x + u.fx * 10 * u.S, y: c.y, z: c.z + u.fz * 10 * u.S };
        const p = throwAt(W, 'mv_shield', u, T, from, s.dmg, s.knock || 260);
        p.target = T; p.bounces = 0; p.maxB = s.n || 4;
        u.mvShieldOut = true;
        SFX.play('whoosh');
      });
    },
  };
  // With the shield on his arm, Cap stops most blows and shots from the front.
  HURT_HOOKS.mv_cap = (e, dmg, from, W, src, flags) => {
    if (from && !e.mvShieldOut && e.stun <= 0 && !(flags & BLAST)) {
      const dx = from.x - e.P.x, dz = from.z - e.P.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
      if ((dx * e.fx + dz * e.fz) / d > 0.2 && R() < 0.45) {
        dmg *= 0.15;
        const h = e.body.pts[J.LHAND];
        sparks(W, h.x, h.y, h.z, 6);
        SFX.play('clank');
      }
    }
    return dmg;
  };
  SKILLS.mv_assemble = {
    cast(u, W, T, d, s) {
      for (const a of alliesNear(u, W, u.P.x, u.P.z, s.r || 500)) { a.inspired = Math.max(a.inspired, s.dur || 7); a.ward = Math.max(a.ward, 3); }
      u.inspired = Math.max(u.inspired, s.dur || 7);
      addFx(W, { kind: 'mv_ring', x: u.P.x, y: groundH(u.P.x, u.P.z) + 4, z: u.P.z, r: s.r || 500, color: '#ff6b6b', life: 0.8, max: 0.8 });
      const c = chestOf(u);
      glowBits(W, c.x, c.y + 20, c.z, 20, ['#ff6b6b', '#ffffff', '#5f8fff'], 90, 3.5);
      SFX.play('horn');
    },
  };
  SKILLS.mv_allday = {
    cast(u, W, T, d, s) {
      u.hp = Math.min(u.t.hp, u.hp + u.t.hp * (s.heal || 0.35)); u.buff = s.dur || 8; u.stun = 0; u.recover = 1;
      const c = chestOf(u);
      glowBits(W, c.x, c.y, c.z, 12, ['#9fd8ff', '#ffffff'], 60, 3);
      SFX.play('chime');
    },
  };
  // Doctor Strange: the Crimson Bands of Cyttorak hold the most dangerous enemy in sight perfectly still.
  const bandTarget = (u, W, r) => {
    let best = null, bc = -1, bd = Infinity;
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.burrow || e.hidden || e.t.colossal || e.frozen > 0) continue;
      const d = (e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2;
      if (d > r * r) continue;
      if (e.t.cost > bc || (e.t.cost === bc && d < bd)) { bc = e.t.cost; bd = d; best = e; }
    }
    return best;
  };
  SKILLS.mv_bands = {
    when: (u, W) => !!bandTarget(u, W, 400),
    cast(u, W, T, d, s) {
      const e = bandTarget(u, W, 400);
      addFx(W, { kind: 'mv_ray', u, T: e, from: 'rhand', color: '#ff3a3a', w: 0.6, life: 0.4, max: 0.4 });
      later(W, (s.lock || 0.6) * 0.6, () => {
        if (!u.alive || !e.alive || e.burrow) return;
        const dur = (s.dur || 3) / Math.max(1, e.S * 0.7);
        e.frozen = Math.max(e.frozen, dur); e.act = 'idle'; e.casting = 0;
        addFx(W, { kind: 'mv_bound', T: e, style: 'band', life: dur, max: dur });
        SFX.play('mv_portal');
      });
    },
  };
  // The sling ring: a portal opens under a group of enemies and drops them out of the sky further back.
  SKILLS.mv_portal = {
    cast(u, W, T, d, s) {
      const list = enemiesNear(u, W, T.P.x, T.P.z, s.r || 90).filter(liftable).slice(0, s.n || 3);
      const g = groundH(T.P.x, T.P.z);
      addFx(W, { kind: 'mv_portal', x: T.P.x, y: g + 2, z: T.P.z, r: (s.r || 90) * 0.7, flat: true, life: 1.2, max: 1.2 });
      later(W, 0.5, () => {
        for (const e of list) {
          if (!liftable(e)) continue;
          const back = e.home === 0 ? -1 : 1;
          const nx = clamp(e.P.x + back * (s.dist || 260), -FIELD_X + 30, FIELD_X - 30);
          teleport(e, nx - e.P.x, 230, 0);
          knockDown(e, 1);
          addFx(W, { kind: 'mv_portal', x: e.P.x, y: e.P.y + 40, z: e.P.z, r: 30, life: 1, max: 1 });
          later(W, 0.8, () => { if (e.alive) hurt(e, s.dmg || 25, 0, 0, 0, null, W, u); });
        }
        SFX.play('mv_portal');
      });
    },
  };
  // The Eye of Agamotto: the first time he dies, he goes back and tries again.
  DEATHS.mv_bargain = (e, W) => {
    if (e.mvBargained || e.vanished) return;
    e.mvBargained = true;
    callout(W, e, 'DORMAMMU, I\'VE COME TO BARGAIN!', '#7fe08a');
    later(W, 2.5, () => {
      if (e.alive || e.vanished) return;
      Object.assign(e, { alive: true, hp: e.t.hp * 0.5, act: 'idle', stun: 0.3, recover: 0, team: e.home, charm: 0, target: null, retarget: 0, anchored: false, casting: 0 });
      W.lost[e.home]--;
      const c = chestOf(e);
      addFx(W, { kind: 'mv_ring', x: c.x, y: c.y, z: c.z, r: 40, color: '#7fe08a', up: true, life: 0.8, max: 0.8 });
      glowBits(W, c.x, c.y, c.z, 16, ['#7fe08a', '#d8ffd0'], 60, 3);
      SFX.play('chime');
    });
  };
  // Squirrels, by the handful.
  SKILLS.mv_summon = {
    when: (u, W, T, d, s) => owned(u, W, s.unit) < (s.max || 4),
    cast(u, W, T, d, s) {
      const n = Math.min(s.n || 2, (s.max || 4) - owned(u, W, s.unit));
      for (let i = 0; i < n; i++) {
        const side = (i - (n - 1) / 2) * 32;
        const e = spawnUnit(W, s.unit, u.P.x - u.fx * 30 - u.fz * side, clamp(u.P.z - u.fz * 30 + u.fx * side, 20, FIELD_Z - 20), u);
        e.recover = 0.3;
        puff(W, e.P.x, groundH(e.P.x, e.P.z) + 8, e.P.z, 6, s.smoke || '#d8d4cc', 50, 5);
      }
      if (s.inspire) for (const e of W.units) if (e.alive && e.owner === u) e.inspired = Math.max(e.inspired, s.inspire);
      SFX.play(s.sound || 'poof');
    },
  };
  // The Unbeatable Squirrel Girl has beaten Thanos, Doctor Doom and Galactus: the bigger they are...
  SKILLS.mv_unbeatable = {
    when: (u, W, T) => T.t.cost >= 1000,
    cast(u, W, T, d, s) {
      later(W, 0.2, () => {
        if (!u.alive || !T.alive || !near2(u, T, (u.t.reach || 30) * 2 + T.r)) return;
        const dd = dirTo(u, T), k = s.knock || 900;
        hurt(T, s.dmg, dd.x * k, k * 0.5, dd.z * k, null, W, u);
        const c = chestOf(T);
        glowBits(W, c.x, c.y, c.z, 10, ['#ffd166', '#ffffff'], 80, 3);
        W.shake = Math.max(W.shake, 5);
        SFX.play('thud');
      });
    },
  };
  // Howard the Duck: master of Quack-Fu.
  SKILLS.mv_quackfu = {
    cast(u, W, T, d, s) {
      launch(u, u.fx * 180, 170, u.fz * 180);
      later(W, 0.2, () => {
        if (!u.alive || !T.alive || !near2(u, T, 70 + T.r)) return;
        const dd = dirTo(u, T), k = s.knock || 700;
        hurt(T, s.dmg, dd.x * k, k * 0.55, dd.z * k, u.P, W, u);
        SFX.play('quack');
      });
    },
  };
  // A cloud of cigar smoke: everyone in it coughs.
  SKILLS.mv_cigar = {
    cast(u, W, T, d, s) {
      const R0 = s.r || 70;
      for (const e of enemiesNear(u, W, u.P.x, u.P.z, R0)) { knockDown(e, s.dur || 1.2); hurt(e, 6, 0, 0, 0, null, W, u); }
      const h = u.body.pts[J.HEAD];
      puff(W, h.x + u.fx * 8, h.y, h.z + u.fz * 8, 18, '#cfcac0', 70, 9);
      SFX.play('poof');
    },
  };
  // Cosmo's telekinesis: up into the air, then down, hard.
  SKILLS.mv_lift = {
    when: (u, W, T) => liftable(T),
    cast(u, W, T, d, s) {
      addFx(W, { kind: 'mv_lift', u, T, life: 1.2, max: 1.2 });
      later(W, 0.2, () => {
        if (!liftable(T)) return;
        knockDown(T, 1.6);
        launch(T, 0, 380, 0);
        later(W, 0.55, () => {
          if (!T.alive || T.burrow) return;
          launch(T, 0, -950, 0);
          later(W, 0.22, () => {
            if (!T.alive || T.burrow) return;
            hurt(T, s.dmg, 0, 0, 0, null, W, u);
            for (const e of enemiesNear(u, W, T.P.x, T.P.z, 45)) if (e !== T) hurt(e, s.dmg * 0.4, 0, 200, 0, null, W, u);
            puff(W, T.P.x, groundH(T.P.x, T.P.z) + 3, T.P.z, 10, '#a8987a', 70, 6);
            W.shake = Math.max(W.shake, 4);
            SFX.play('thud');
          });
        });
      });
      SFX.play('mv_bark');
    },
  };
  // A psychic shield over every friend nearby: a third less damage while it lasts.
  SKILLS.mv_psishield = {
    when: (u, W) => alliesNear(u, W, u.P.x, u.P.z, 220).length > 0 || u.hp < u.t.hp * 0.7,
    cast(u, W, T, d, s) {
      const list = [u, ...alliesNear(u, W, u.P.x, u.P.z, s.r || 220)].slice(0, 10);
      for (const a of list) { a.ward = Math.max(a.ward, s.dur || 5); addFx(W, { kind: 'mv_bubble', T: a, life: s.dur || 5, max: s.dur || 5 }); }
      SFX.play('chime');
    },
  };
  // Groot: roots out of the ground hold everyone around the target.
  SKILLS.mv_roots = {
    cast(u, W, T, d, s) {
      later(W, (s.lock || 0.8) * 0.5, () => {
        if (!u.alive) return;
        const x = T.P.x, z = T.P.z;
        for (const e of enemiesNear(u, W, x, z, s.r || 90)) { hurt(e, s.dmg || 25, 0, 120, 0, null, W, u); root(e, W, s.dur || 3, 'root'); }
        addFx(W, { kind: 'mv_roots', x, y: groundH(x, z), z, r: s.r || 90, life: s.dur || 3, max: s.dur || 3 });
        puff(W, x, groundH(x, z) + 3, z, 10, '#6e4a2c', 60, 6);
        SFX.play('mv_groot');
      });
    },
  };
  SKILLS.mv_wearegroot = {
    cast(u, W, T, d, s) {
      for (const a of alliesNear(u, W, u.P.x, u.P.z, s.r || 200)) { a.ward = Math.max(a.ward, s.dur || 8); a.hp = Math.min(a.t.hp, a.hp + a.t.hp * 0.15); }
      u.ward = Math.max(u.ward, s.dur || 8); u.hp = Math.min(u.t.hp, u.hp + u.t.hp * 0.2);
      addFx(W, { kind: 'mv_branches', u, life: s.dur || 8, max: s.dur || 8 });
      SFX.play('mv_groot');
    },
  };
  // A fallen Groot leaves a twig behind, and the twig dances.
  DEATHS.mv_groot = (e, W) => {
    if (e.vanished) return;
    const b = spawnUnit(W, 'mv_babygroot', e.P.x - e.fx * 20, clamp(e.P.z, 20, FIELD_Z - 20), e);
    b.owner = null; b.recover = 0.2;
    callout(W, b, 'I am Groot.', '#c8e08a');
  };
  // Ghost Rider's Penance Stare: the enemy who has done the most harm feels all of it at once.
  const sinner = (u, W, r) => {
    let best = null;
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.burrow || e.hidden || e.kills < 1 || !near2(u, e, r)) continue;
      if (!best || e.kills > best.kills) best = e;
    }
    return best;
  };
  SKILLS.mv_penance = {
    when: (u, W) => !!sinner(u, W, 280),
    cast(u, W, T, d, s) {
      const e = sinner(u, W, 280);
      addFx(W, { kind: 'mv_stare', u, T: e, life: s.lock || 1, max: s.lock || 1 });
      later(W, (s.lock || 1) * 0.7, () => {
        if (!u.alive || !e.alive) return;
        hurt(e, Math.min(s.cap || 300, 30 + 50 * e.kills), 0, 120, 0, null, W, u, PIERCE);
        knockDown(e, 2);
        const c = chestOf(e);
        for (let i = 0; i < 10; i++) flame(W, c.x + rand(-8, 8), c.y + rand(-10, 14), c.z + rand(-6, 6));
        callout(W, e, 'PENANCE', '#ff8a3d');
        SFX.play('roar');
      });
    },
  };
  SKILLS.mv_chainspin = {
    cast(u, W, T, d, s) {
      every(W, 0.12, Math.round((s.lock || 0.6) / 0.12), () => {
        if (!u.alive) return false;
        for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 80)) {
          if ((u.mvSpun || (u.mvSpun = [])).includes(e.id)) continue;
          u.mvSpun.push(e.id);
          shove(e, u.P.x, u.P.z, s.knock || 500, 220, W, u, s.dmg);
        }
        SFX.play('whoosh');
      });
      later(W, (s.lock || 0.6) + DT, () => { u.mvSpun = null; });
      addFx(W, { kind: 'mv_whirl', u, r: s.r || 80, life: s.lock || 0.6, max: s.lock || 0.6 });
    },
  };
  // Dazzler turns sound into light: everyone nearby is dazzled and dances helplessly.
  SKILLS.mv_dazzle = {
    when: (u, W, T, d, s) => enemiesNear(u, W, u.P.x, u.P.z, s.r || 170).length >= (s.min || 2),
    cast(u, W, T, d, s) {
      later(W, (s.lock || 0.8) * 0.5, () => {
        if (!u.alive) return;
        for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 170)) if (!e.t.steadfast && !e.t.colossal && e.stun <= 0) { e.dance = Math.max(e.dance, s.dur || 2.5); e.act = 'idle'; }
        W.flashes.push({ x: u.P.x, y: 10, z: u.P.z, life: 0.5, max: 0.5, r: s.r || 170, disco: true });
        const h = u.body.pts[J.HEAD];
        glowBits(W, h.x, h.y + 10, h.z, 24, ['#ffffff', '#ff9ff0', '#9ff0ff', '#fff59f'], 140, 3.5);
        SFX.play('disco');
      });
    },
  };
  // Doop swallows people into his pocket dimension and spits them out a while later, dizzy.
  const pocketable = e => liftable(e) && !e.t.burrow && !e.held && e.t.cost <= 450 && !e.mvPocket;
  function release(u, W, T) {
    if (T.mvPocket !== u) return;
    T.mvPocket = null; T.frozen = 0; T.burrow = false; T.vanished = false;
    if (!T.alive) return;
    const x = clamp(u.P.x + u.fx * 30, -FIELD_X + 20, FIELD_X - 20), z = clamp(u.P.z + u.fz * 30, 20, FIELD_Z - 20);
    teleport(T, x - T.P.x, groundH(x, z) + 30 * T.S - T.P.y, z - T.P.z);
    knockDown(T, 1.2);
    launch(T, u.fx * 200, 240, u.fz * 200);
    hurt(T, 30, 0, 0, 0, null, W, u);
    puff(W, T.P.x, T.P.y, T.P.z, 10, '#9fe86a', 60, 6);
    SFX.play('poof');
  }
  SKILLS.mv_swallow = {
    when: (u, W, T) => pocketable(T),
    cast(u, W, T, d, s) {
      later(W, (s.lock || 0.6) * 0.5, () => {
        if (!u.alive || !pocketable(T) || !near2(u, T, 90 + T.r)) return;
        const c = chestOf(T);
        puff(W, c.x, c.y, c.z, 10, '#9fe86a', 60, 6);
        T.mvPocket = u; T.frozen = (s.dur || 6) + 1; T.burrow = true; T.vanished = true; T.act = 'idle'; T.casting = 0;
        later(W, s.dur || 6, () => release(u, W, T));
        SFX.play('mv_doop');
      });
    },
  };
  DEATHS.mv_doop = (e, W) => { for (const T of W.units) if (T.mvPocket === e) release(e, W, T); };
  // Doopspeak: once it's explained to them in Doop, they agree with Doop.
  SKILLS.mv_doopspeak = {
    when: (u, W, T) => !T.t.colossal && T.charmCool <= 0,
    cast(u, W, T, d, s) { later(W, 0.3, () => { if (u.alive && T.alive && T.team !== u.team) charm(T, u.team, s.dur || 4, W); }); },
  };

  // ---------- abilities: the villains ----------
  // Thanos snaps his fingers: half of the ordinary fighters around him turn to dust (six at most, and nobody
  // worth more than 500 gold). It takes a long, interruptible wind-up, and the Gauntlet burns him for it.
  const snapTargets = (u, W) => W.units.filter(e => e.alive && e.team !== u.team && !e.burrow && !e.hidden && !e.t.colossal && e.t.cost <= 500 && near2(u, e, 700));
  SKILLS.mv_snap = {
    when: (u, W, T, d, s) => snapTargets(u, W).length >= (s.min || 4),
    cast(u, W, T, d, s) {
      addFx(W, { kind: 'mv_gauntlet', u, life: s.lock || 2.4, max: s.lock || 2.4 });
      later(W, (s.lock || 2.4) * 0.85, () => {
        if (!u.alive || !(u.casting > 0)) return;
        const gone = snapTargets(u, W).filter((e, i) => i % 2 === 0).slice(0, s.n || 6);
        W.flashes.push({ x: u.P.x, y: 40, z: u.P.z, life: 0.6, max: 0.6, r: 260 });
        W.shake = Math.max(W.shake, 10);
        SFX.play('mv_snap');
        gone.forEach((e, i) => later(W, 0.7 + i * 0.35, () => {
          if (!e.alive || e.burrow) return;
          const c = chestOf(e);
          addFx(W, { kind: 'mv_dust', x: c.x, y: c.y, z: c.z, S: e.S, fx: e.fx, life: 1.6, max: 1.6 });
          puff(W, c.x, c.y, c.z, 14, '#8a6a4a', 50, 4 * e.S);
          e.vanished = true;
          kill(e, W, u);
          SFX.play('sizzle');
        }));
        hurt(u, u.t.hp * (s.cost || 0.15), 0, 0, 0, null, W, null);
      });
    },
  };
  // The Space Stone: a portal, and Thanos steps out of it beside whoever was keeping their distance.
  SKILLS.mv_blink = {
    when: (u, W, T) => !T.t.colossal,
    cast(u, W, T, d, s) {
      const g0 = groundH(u.P.x, u.P.z);
      addFx(W, { kind: 'mv_portal', x: u.P.x, y: g0 + 40 * u.S, z: u.P.z, r: 30 * u.S, color: '#5f8fff', life: 0.8, max: 0.8 });
      later(W, (s.lock || 0.5) * 0.8, () => {
        if (!u.alive || !T.alive) return;
        const dd = dirTo(T, u), x = clamp(T.P.x + dd.x * 50 * u.S, -FIELD_X + 20, FIELD_X - 20), z = clamp(T.P.z + dd.z * 50 * u.S, 20, FIELD_Z - 20);
        teleport(u, x - u.P.x, groundH(x, z) - groundH(u.P.x, u.P.z), z - u.P.z);
        u.fx = -dd.x; u.fz = -dd.z;
        addFx(W, { kind: 'mv_portal', x, y: groundH(x, z) + 40 * u.S, z, r: 30 * u.S, color: '#5f8fff', life: 0.8, max: 0.8 });
        SFX.play('mv_portal');
      });
    },
  };
  // The Time Stone: once, when he's badly hurt, he winds his own body back a little.
  SKILLS.mv_timestone = {
    cast(u, W, T, d, s) {
      u.hp = Math.min(u.t.hp, u.hp + u.t.hp * (s.heal || 0.25));
      const c = chestOf(u);
      addFx(W, { kind: 'mv_ring', x: c.x, y: c.y, z: c.z, r: 30 * u.S, color: '#7fe08a', up: true, life: 0.9, max: 0.9 });
      glowBits(W, c.x, c.y, c.z, 16, ['#7fe08a', '#d8ffd0'], 70, 4);
      SFX.play('chime');
    },
  };
  // Thanos pulls a moon down out of the sky, one piece at a time.
  SKILLS.mv_moonfall = {
    cast(u, W, T, d, s) {
      const cx = T.P.x, cz = T.P.z;
      for (let i = 0; i < (s.n || 7); i++) {
        const x = cx + RR(-s.spread, s.spread), z = clamp(cz + RR(-s.spread, s.spread), 10, FIELD_Z - 10);
        later(W, 0.4 + i * 0.16, () => {
          const p = spawnProj(W, 'mv_moon', { x: x - u.fx * 80, y: 700, z }, { x: u.fx * 60, y: -80, z: 0 }, u);
          p.dmg = s.dmg; p.knock = 600;
        });
      }
      SFX.play('whoosh');
    },
  };
  // A burst of lightning from a gauntlet.
  SKILLS.mv_zap = {
    cast(u, W, T, d, s) {
      later(W, (s.lock || 0.3) * 0.5, () => {
        if (!u.alive || !T.alive) return;
        const h = u.body.pts[J.RHAND], c = chestOf(T), dd = dirTo(u, T), k = s.knock || 200;
        W.bolts.push(boltPath(h, c));
        hurt(T, s.dmg * RR(0.9, 1.1), dd.x * k, k * 0.4, dd.z * k, u.P, W, u);
        sparks(W, c.x, c.y, c.z, 6);
        SFX.play('zap');
      });
    },
  };
  // Doom's sorcery: everyone close is thrown back.
  SKILLS.mv_mystic = {
    cast(u, W, T, d, s) {
      later(W, (s.lock || 0.6) * 0.5, () => {
        if (!u.alive) return;
        for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 110)) shove(e, u.P.x, u.P.z, s.knock || 800, (s.knock || 800) * 0.6, W, u, s.dmg);
        addFx(W, { kind: 'mv_ring', x: u.P.x, y: groundH(u.P.x, u.P.z) + 10, z: u.P.z, r: s.r || 110, color: '#7fe08a', life: 0.5, max: 0.5 });
        W.shake = Math.max(W.shake, 5);
        SFX.play('mv_portal');
      });
    },
  };
  // Doombots self-destruct when they fall.
  DEATHS.mv_selfdestruct = (e, W) => {
    if (e.vanished) return;
    const c = chestOf(e);
    explode(W, c.x, c.y, c.z, 45, 500, 55, e, 0, true);
  };
  // M.O.D.O.K.'s mind blast: everyone around the target drops.
  SKILLS.mv_mindblast = {
    cast(u, W, T, d, s) {
      addFx(W, { kind: 'mv_ray', u, T, from: 'head', color: s.color || '#ffe14a', w: 2, life: 0.5, max: 0.5 });
      later(W, (s.lock || 0.8) * 0.6, () => {
        if (!u.alive) return;
        const x = T.P.x, z = T.P.z;
        for (const e of enemiesNear(u, W, x, z, s.r || 110)) { hurt(e, s.dmg, 0, 0, 0, null, W, u); knockDown(e, s.dur || 1.2); }
        addFx(W, { kind: 'mv_ring', x, y: groundH(x, z) + 30, z, r: s.r || 110, color: s.color || '#ffe14a', life: 0.6, max: 0.6 });
        SFX.play('zap');
      });
    },
  };
  // The Kingpin's bear hug.
  SKILLS.mv_bearhug = {
    when: (u, W, T) => liftable(T),
    cast(u, W, T, d, s) {
      if (!near2(u, T, (u.t.reach || 36) * 1.6 + T.r)) { u.casting = 0; return; }
      T.grabbed = u;
      const n = Math.round((s.lock || 1.5) / DT);
      every(W, DT, n, i => {
        if (!u.alive || !T.alive || u.stun > 0 || T.grabbed !== u) { if (T.grabbed === u) T.grabbed = null; return false; }
        const c = chestOf(u), tc = chestOf(T), S = u.S;
        const dx = c.x + u.fx * 15 * S - tc.x, dy = c.y - 3 * S - tc.y, dz = c.z + u.fz * 15 * S - tc.z;
        for (const q of T.body.pts) { q.x += dx * 0.35; q.y += dy * 0.35; q.z += dz * 0.35; q.px = q.x; q.py = q.y; q.pz = q.z; }
        T.stun = Math.max(T.stun, 0.3); T.act = 'idle';
        if (i % 15 === 14) { hurt(T, s.dmg || 20, 0, 0, 0, null, W, u); SFX.play('thud'); }
        if (i === n - 1) {
          T.grabbed = null;
          knockDown(T, 1.2);
          launch(T, u.fx * 380, 260, u.fz * 380);
          SFX.play('whoosh');
        }
      });
    },
  };
  SKILLS.mv_caneshot = {
    cast(u, W, T, d, s) {
      later(W, (s.lock || 0.4) * 0.5, () => {
        if (!u.alive || !T.alive) return;
        const h = u.body.pts[J.RHAND];
        const p = spawnProj(W, 'mv_caneshot', h, jitter(lead(u, T, PROJ.mv_caneshot.speed, GRAV * PROJ.mv_caneshot.g, false), 0.01), u);
        p.dmg = s.dmg; p.knock = 200;
        puff(W, h.x, h.y, h.z, 4, '#e9e4dc', 50, 4);
        SFX.play('bang');
      });
    },
  };
  // Arnim Zola: HAIL HYDRA. A sleeper agent wakes up in the enemy's ranks and changes sides for good.
  const hydraTarget = (u, W) => {
    let best = null, bc = 0;
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.home === u.team || e.burrow || e.hidden || e.mvHydra || e.t.body || e.t.colossal || e.t.fly) continue;
      if (e.t.cost < 80 || e.t.cost > 360 || e.S < 0.7 || e.S > 1.4 || !near2(u, e, 420)) continue;
      if (e.t.cost > bc) { bc = e.t.cost; best = e; }
    }
    return best;
  };
  SKILLS.mv_hydra = {
    when: (u, W) => !!hydraTarget(u, W),
    cast(u, W, T, d, s) {
      const e = hydraTarget(u, W);
      addFx(W, { kind: 'mv_ray', u, T: e, from: 'chest', color: '#ff5a5a', w: 0.5, life: s.lock || 1, max: s.lock || 1 });
      later(W, (s.lock || 1) * 0.8, () => {
        if (!u.alive || !e.alive || e.team === u.team || e.home === u.team) return;
        W.lost[e.home]++; W.total[u.team]++;
        e.home = u.team; e.team = u.team; e.charm = 0; e.target = null; e.retarget = 0; e.act = 'idle'; e.mvHydra = true;
        callout(W, e, 'HAIL HYDRA!', '#ff5a5a');
        SFX.play('mv_hydra');
      });
    },
  };
  // Zola's mind is just data: the first time his body is destroyed, he uploads into a spare behind his own lines.
  DEATHS.mv_upload = (e, W) => {
    if (e.mvUploaded || e.vanished) return;
    e.mvUploaded = true;
    callout(W, e, 'UPLOADING...', '#9fff7f');
    later(W, 3, () => {
      if (e.alive || e.vanished) return;
      const side = e.home === 0 ? -1 : 1, x = side * (FIELD_X - 110), z = clamp(e.P.z, 60, FIELD_Z - 60);
      e.body = standBody(x, z, e.S, -side, e.t);
      Object.assign(e, { alive: true, hp: e.t.hp * 0.5, act: 'idle', stun: 0, recover: 0.3, team: e.home, charm: 0, target: null, retarget: 0, anchored: false, casting: 0, frozen: 0, fx: -side, fz: 0 });
      W.lost[e.home]--;
      callout(W, e, 'UPLOAD COMPLETE', '#9fff7f');
      glowBits(W, x, 40, z, 16, ['#9fff7f', '#ffffff'], 60, 3);
      SFX.play('chime');
    });
  };

  // ---------- units ----------
  const M_ = (o, ...mix) => Object.assign({ block: 0, weapon: 'none', anim: 0.6, tick: 'mv_tick' }, ...mix, o);
  const HUMAN = { human: true };
  Object.assign(TYPES, {
    // ----- the heroes -----
    mv_spidey: M_({ name: 'Spider-Man', cost: 600, hp: 320, S: 0.98, speed: 92, reach: 30, dmg: 34, cd: 0.5, knock: 260, style: 'punch', hat: 'mv_spidey', dodge: 0.45, climb: 140,
      leap: true, leapMax: 400, leapFlight: 0.6, slam: 60, slamR: 50, mvLeapCd: 2.5,
      skills: [{ id: 'mv_webbomb', cd: 12, first: 5, range: 340, crowd: 3, crowdR: 80, lock: 0.5, pose: 'throw', dmg: 10, dur: 2.5, call: 'WEB BOMB!', color: '#f4f4f4' },
        { id: 'mv_yank', cd: 8, first: 3, range: 300, min: 110, lock: 0.4, pose: 'point', dmg: 15, call: 'YOINK!', color: '#ff6b6b' },
        { id: 'mv_webshot', cd: 4, first: 1, range: 330, min: 50, lock: 0.3, pose: 'point', dmg: 8, dur: 3, call: 'THWIP!', color: '#f4f4f4' }],
      blurb: 'Your friendly neighbourhood Spider-Man. Webs that stick people to the spot, a web-line that yanks archers off their feet, web bombs, web-swinging, and a spider-sense that dodges nearly half of all blows.' }, HUMAN),
    mv_thor: M_({ name: 'Thor', cost: 1300, hp: 750, S: 1.15, speed: 60, reach: 40, dmg: 50, cd: 1.1, knock: 600, style: 'chop', weapon: 'mv_mjolnir', hat: 'mv_thor', heavy: 1.5,
      leap: true, leapMax: 440, leapFlight: 0.75, slam: 90, slamR: 90,
      skills: [{ id: 'mv_thunder', cd: 12, first: 4, range: 420, crowd: 2, crowdR: 110, lock: 1, pose: 'raise', n: 4, r: 110, dmg: 60, call: 'FOR ASGARD!', color: '#9fe8ff' },
        { id: 'mv_hammer', cd: 6, first: 2, range: 440, min: 90, lock: 0.45, pose: 'throw', dmg: 70, knock: 520 }],
      blurb: 'The God of Thunder. Mjolnir flies out through a whole line and always comes back; lightning from a clear sky; and he lands from the clouds like a meteor.' }),
    mv_hulk: M_({ name: 'Hulk', cost: 1600, hp: 1150, S: 1.8, speed: 72, reach: 42, dmg: 55, cd: 1.3, knock: 650, style: 'punch', hat: 'mv_hulk', aoe: true, heavy: 1.6, fat: 1.25, buffDmg: 1.4, buffSpeed: 1.2,
      leap: true, leapMax: 320, leapFlight: 0.8, slam: 70, slamR: 90,
      skills: [{ id: 'mv_rage', hp: 0.5, once: true, lock: 0.6, pose: 'roar', dur: 15, call: 'HULK IS STRONGEST!', color: '#7fe08a' },
        { id: 'mv_smash', cd: 8, first: 2, range: 110, lock: 0.8, pose: 'slam', r: 95, dmg: 70, knock: 800, call: 'HULK SMASH!', color: '#7fe08a', big: true },
        { id: 'mv_clap', cd: 11, first: 5, range: 220, crowd: 2, crowdR: 100, lock: 0.6, pose: 'mv_clap', len: 220, dmg: 35, knock: 800 },
        { id: 'mv_fling', cd: 6, range: 75, lock: 0.6, pose: 'mv_hug', dmg: 40, call: 'PUNY!', color: '#7fe08a' }],
      blurb: 'HULK SMASH: both fists into the ground. A thunderclap that flattens everything in front, people thrown at their friends, leaps from across the field, and the madder he gets the stronger he gets.' }),
    mv_ironman: M_({ name: 'Iron Man', cost: 1250, hp: 300, S: 1.05, speed: 85, range: 380, dmg: 0, cd: 99, knock: 0, style: 'none', body: 'mv_ironman', fly: 16, heavy: 1.4,
      skills: [{ id: 'mv_beam', cd: 10, first: 4, range: 420, lock: 0.9, pose: 'roar', dmg: 90, knock: 600, width: 24, color: '#bff6ff', beamW: 1.2, extra: 150, call: 'UNIBEAM!' },
        { id: 'mv_missiles', cd: 9, first: 2, range: 420, lock: 0.5, pose: 'raise', n: 4, dmg: 20 },
        { id: 'mv_ray', cd: 0.9, range: 390, lock: 0.25, pose: 'point', dmg: 18, knock: 40, from: 'rhand', color: '#c9f6ff' }],
      blurb: 'Genius, billionaire, playboy, philanthropist, flying just off the ground. Repulsor blasts, a fan of micro-missiles, and the Unibeam from his chest straight through a line.' }),
    mv_cap: M_({ name: 'Captain America', cost: 700, hp: 300, S: 1.05, speed: 62, reach: 32, dmg: 24, cd: 0.8, knock: 320, style: 'punch', hat: 'mv_cap', onHurt: 'mv_cap', heavy: 1.2, buffDmg: 1.3,
      skills: [{ id: 'mv_assemble', cd: 22, first: 1, lock: 0.8, pose: 'raise', r: 500, dur: 7, call: 'AVENGERS ASSEMBLE!', color: '#ff6b6b', big: true },
        { id: 'mv_allday', hp: 0.3, once: true, lock: 0.5, call: 'I CAN DO THIS ALL DAY.', color: '#9fd8ff' },
        { id: 'mv_shieldthrow', cd: 6, first: 2, range: 360, min: 70, lock: 0.4, pose: 'throw', dmg: 40, n: 4 },
        { id: 'charge', cd: 9, first: 4, range: 380, min: 100, lock: 0.8, pose: 'guard', dmg: 40, knock: 800, speed: 460 }],
      blurb: '"Avengers, assemble!": the whole army fights faster and harder. The shield stops most blows from the front and ricochets off four enemies when thrown. And when he\'s nearly down: "I can do this all day."' }, HUMAN),
    mv_strange: M_({ name: 'Doctor Strange', cost: 1000, hp: 300, S: 1, speed: 52, range: 340, dmg: 40, cd: 1.3, style: 'cast', proj: 'mv_eldritch', hat: 'mv_strange', onDeath: 'mv_bargain', anim: 0.8, knock: 60,
      skills: [{ id: 'mv_bands', cd: 11, first: 2, range: 380, lock: 0.6, pose: 'both', dur: 3, call: 'CRIMSON BANDS!', color: '#ff6b6b' },
        { id: 'mv_portal', cd: 16, first: 6, range: 380, crowd: 2, crowdR: 90, lock: 0.8, pose: 'mv_ring', n: 3, r: 90, dist: 170, call: 'SLING RING!', color: '#ffb347' }],
      blurb: 'Sorcerer Supreme. The Crimson Bands hold the most dangerous enemy in sight frozen; the sling ring drops whole groups out of the sky further back; and the first time he dies: "Dormammu, I\'ve come to bargain."' }, HUMAN),
    mv_squirrelgirl: M_({ name: 'Squirrel Girl', cost: 450, hp: 170, S: 0.95, speed: 70, reach: 26, dmg: 18, cd: 0.6, knock: 220, style: 'punch', hat: 'mv_squirrelgirl', dodge: 0.25, human: true,
      skills: [{ id: 'mv_summon', cd: 7, first: 0.8, lock: 0.6, pose: 'raise', unit: 'squirrel', n: 4, max: 12, inspire: 5, smoke: '#a0663a', sound: 'bubble', call: 'SQUIRREL POWER!', color: '#ffb347' },
        { id: 'mv_unbeatable', cd: 5, range: 55, lock: 0.4, pose: 'mv_kick', dmg: 110, knock: 900, call: 'UNBEATABLE!', color: '#ffd166' }],
      blurb: 'The Unbeatable Squirrel Girl, with Tippy-Toe on her shoulder. Calls squirrels four at a time, and kicks anything worth a thousand gold or more far harder than she should (ask Thanos).' }),
    mv_howard: M_({ name: 'Howard the Duck', cost: 300, hp: 150, S: 0.8, speed: 55, range: 320, dmg: 22, cd: 1.5, knock: 80, style: 'gun', proj: 'mv_blaster', weapon: 'mv_blaster', hat: 'mv_howard', dodge: 0.3,
      skills: [{ id: 'mv_quackfu', cd: 4, range: 55, lock: 0.45, pose: 'mv_kick', dmg: 40, knock: 450, call: 'QUACK-FU!', color: '#ffd166' },
        { id: 'mv_cigar', cd: 12, first: 4, range: 80, crowd: 2, crowdR: 60, lock: 0.6, pose: 'head', r: 70, dur: 1.2, call: 'WAUGH!', color: '#d8d4cc' }],
      blurb: 'Trapped in a world he never made. A blaster, a cigar (everyone in the smoke coughs), and the ancient art of Quack-Fu for anyone who gets too close.' }),
    mv_jeff: M_({ name: 'Jeff the Land Shark', cost: 220, hp: 130, S: 0.6, speed: 85, reach: 18, dmg: 28, cd: 0.8, knock: 220, style: 'pounce', body: 'mv_jeff', mvShark: true, anim: 0.45, dodge: 0.15,
      blurb: 'A very good boy. Swims under the ground where nobody can single him out, pops up under his prey with a chomp, and is so cute that the enemies around him stop to say "awww".' }),
    mv_throg: M_({ name: 'Throg', cost: 350, hp: 110, S: 0.55, speed: 62, reach: 18, dmg: 20, cd: 0.7, knock: 260, style: 'pounce', weapon: 'mv_frogjolnir', hat: 'mv_throg', dodge: 0.3, anim: 0.45,
      leap: true, leapMax: 280, leapFlight: 0.5, slam: 35, slamR: 45,
      skills: [{ id: 'mv_bolt', cd: 8, first: 3, range: 320, lock: 0.6, pose: 'raise', dmg: 35, stun: 0.5, call: 'RIBBIT!', color: '#9fe8ff' },
        { id: 'mv_hammer', cd: 5, first: 1.5, range: 320, min: 60, lock: 0.35, pose: 'throw', proj: 'mv_frog', flag: 'mvHammerOut', dmg: 24, knock: 300, outT: 0.9 }],
      blurb: 'Simon Walterson, Frog of Thunder. Hops into fights, throws Frogjolnir (it comes back), and calls down little bolts of lightning.' }),
    mv_cosmo: M_({ name: 'Cosmo the Spacedog', cost: 500, hp: 230, S: 0.9, speed: 70, range: 280, dmg: 0, cd: 99, knock: 0, style: 'none', body: 'mv_cosmo',
      skills: [{ id: 'mv_psishield', cd: 14, first: 3, lock: 0.6, r: 220, dur: 5, call: 'COSMO IS GOOD DOG!', color: '#9fe8ff' },
        { id: 'mv_lift', cd: 6, first: 1.5, range: 300, lock: 0.6, dmg: 45 },
        { id: 'mv_ray', cd: 1.2, range: 290, lock: 0.2, dmg: 16, knock: 80, from: 'head', color: '#7fd6ff', sound: 'pew' }],
      blurb: 'A telepathic Soviet space dog, security chief of Knowhere. Lifts enemies into the air and drops them, shields his friends with his mind, and is a good dog.' }),
    mv_groot: M_({ name: 'Groot', cost: 900, hp: 1300, S: 1.7, speed: 42, reach: 54, dmg: 44, cd: 1.4, knock: 600, style: 'punch', hat: 'mv_groot', aoe: true, heavy: 1.5, regen: 4, onDeath: 'mv_groot',
      skills: [{ id: 'mv_wearegroot', hp: 0.4, once: true, lock: 0.8, pose: 'roar', r: 200, dur: 8, call: 'WE ARE GROOT.', color: '#c8e08a' },
        { id: 'mv_roots', cd: 12, first: 4, range: 300, crowd: 2, crowdR: 90, lock: 0.8, pose: 'slam', r: 90, dur: 3, dmg: 25, call: 'I AM GROOT!', color: '#c8e08a' },
        { id: 'mv_yank', cd: 7, first: 2, range: 260, min: 90, lock: 0.5, pose: 'point', dmg: 20, root: 1.5, line: 'branch', call: 'I AM GROOT.', color: '#c8e08a' }],
      blurb: 'I am Groot. Branches that reach out and drag enemies in, roots that hold whole groups in place, a canopy that shields his friends, and when he falls, a little twig of him gets up and dances.' }),
    mv_ghostrider: M_({ name: 'Ghost Rider', cost: 1000, hp: 480, S: 1.05, speed: 150, reach: 60, dmg: 30, cd: 0.9, knock: 380, style: 'chop', weapon: 'mv_chain', hat: 'mv_ghostrider', mount: true, mvBike: true, mvHellfire: true, heavy: 1.4,
      skills: [{ id: 'mv_penance', cd: 12, first: 3, range: 260, lock: 1, pose: 'point', call: 'LOOK INTO MY EYES.', color: '#ff8a3d' },
        { id: 'charge', cd: 9, first: 2, range: 440, min: 120, lock: 0.9, dmg: 45, knock: 800, speed: 600, call: 'HELLFIRE!', color: '#ff8a3d' },
        { id: 'mv_chainspin', cd: 6, range: 80, crowd: 2, crowdR: 70, lock: 0.6, pose: 'mv_spin', r: 80, dmg: 40, knock: 500 }],
      blurb: 'The Spirit of Vengeance on a burning bike. A chain whip, a charge that leaves a trail of hellfire, and the Penance Stare: the enemy who has killed the most feels every one of them at once.' }),
    mv_dazzler: M_({ name: 'Dazzler', cost: 450, hp: 150, S: 1, speed: 54, range: 320, dmg: 20, cd: 1.3, knock: 60, style: 'rap', proj: 'mv_light', weapon: 'mic', hat: 'mv_dazzler', human: true,
      skills: [{ id: 'mv_dazzle', cd: 10, first: 3, lock: 0.8, pose: 'raise', r: 170, dur: 2.5, min: 2, call: 'DAZZLE!', color: '#ffe8ff' },
        { id: 'mv_beam', cd: 9, first: 5, range: 380, lock: 0.7, pose: 'point', dmg: 65, knock: 500, width: 22, color: '#ffffff', rainbow: true, sound: 'disco' }],
      blurb: 'The disco mutant: turns sound into light. Her songs shine straight through a line, the light show comes in every colour, and when she dazzles, everyone nearby has to dance.' }),
    mv_doop: M_({ name: 'Doop', cost: 400, hp: 280, S: 0.85, speed: 55, range: 260, dmg: 26, cd: 1.3, knock: 80, style: 'lob', proj: 'mv_junk', body: 'mv_doop', fly: 20, heavy: 2.5, onDeath: 'mv_doop',
      skills: [{ id: 'mv_swallow', cd: 8, first: 2, range: 70, lock: 0.6, dur: 6, call: 'DOOP!', color: '#9fe86a' },
        { id: 'mv_doopspeak', cd: 10, first: 4, range: 220, lock: 0.5, dur: 5, call: 'BLORP.', color: '#9fe86a' }],
      blurb: 'A floating green potato from X-Statix. Throws whatever comes out of his pocket dimension (anvils, toasters, rubber ducks), swallows anyone who gets close and spits them out six seconds later, and once he explains things in Doopspeak, enemies agree with him for a while.' }),
    // ----- the villains -----
    mv_thanos: M_({ name: 'Thanos', cost: 2400, hp: 2300, S: 1.9, speed: 46, reach: 48, dmg: 80, cd: 1.5, knock: 700, style: 'punch', hat: 'mv_thanos', aoe: true, heavy: 2, fat: 1.2,
      skills: [{ id: 'mv_snap', first: 8, cd: 99, once: true, lock: 2.4, pose: 'mv_snap', n: 5, min: 4, call: 'I AM INEVITABLE.', color: '#d8b0ff', big: true },
        { id: 'mv_moonfall', cd: 16, first: 6, range: 620, min: 150, crowd: 2, crowdR: 120, lock: 1.2, pose: 'raise', n: 7, spread: 120, dmg: 45 },
        { id: 'mv_timestone', hp: 0.4, once: true, lock: 0.8, pose: 'mv_snap', heal: 0.2, call: 'I AM... A SURVIVOR.', color: '#7fe08a' },
        { id: 'mv_blink', cd: 11, first: 4, range: 600, min: 200, lock: 0.5, pose: 'mv_pointL' },
        { id: 'mv_beam', cd: 9, first: 3, range: 480, min: 90, lock: 0.8, pose: 'mv_pointL', hand: 'l', dmg: 90, knock: 600, width: 28, color: '#c86bff', pierce: true }],
      blurb: 'The Mad Titan, with the Infinity Gauntlet. The Power Stone\'s beam, the Space Stone\'s portals to whoever keeps their distance, a moon pulled out of the sky, the Time Stone when he\'s badly hurt, and once per battle the Snap: half of the ordinary fighters around him turn to dust. (Heroes worth more than 500 gold are not ordinary.)' }),
    mv_modok: M_({ name: 'M.O.D.O.K.', cost: 1100, hp: 650, S: 1.3, speed: 44, range: 340, dmg: 0, cd: 99, knock: 0, style: 'none', body: 'mv_modok', fly: 14, heavy: 1.6,
      skills: [{ id: 'mv_summon', cd: 16, first: 2, lock: 0.6, unit: 'mv_aim', n: 2, max: 3, smoke: '#ffe14a', call: 'A.I.M., ATTACK!', color: '#ffe14a' },
        { id: 'mv_mindblast', cd: 10, first: 4, range: 360, crowd: 2, crowdR: 110, lock: 0.8, r: 110, dmg: 35, dur: 1.2, call: 'BOW BEFORE M.O.D.O.K.!', color: '#ffe14a' },
        { id: 'mv_ray', cd: 1.4, range: 350, lock: 0.25, dmg: 24, knock: 100, from: 'head', color: '#ffe14a', w: 1.4, sound: 'zap' }],
      blurb: 'Mental Organism Designed Only for Killing: an enormous head in a hover chair. Psionic beams, a mind blast that drops everyone around the target, and A.I.M. agents in their beekeeper suits.' }),
    mv_doom: M_({ name: 'Doctor Doom', cost: 1500, hp: 750, S: 1.1, speed: 48, reach: 34, dmg: 38, cd: 1.1, knock: 420, style: 'punch', hat: 'mv_doom', heavy: 1.6, armor: 0.3, armorHP: 300, human: true,
      skills: [{ id: 'harden', cd: 16, hp: 0.6, lock: 0.5, pose: 'guard', dur: 3, call: 'DOOM IS INVINCIBLE!', color: '#7fe08a' },
        { id: 'mv_summon', cd: 18, first: 4, lock: 0.6, pose: 'raise', unit: 'mv_doombot', n: 1, max: 2, smoke: '#7fe08a', call: 'DOOMBOTS!', color: '#7fe08a' },
        { id: 'mv_mystic', cd: 9, first: 4, range: 110, crowd: 2, crowdR: 100, lock: 0.6, pose: 'both', r: 110, dmg: 40, knock: 800, call: 'DOOM!', color: '#7fe08a' },
        { id: 'mv_zap', cd: 2.2, range: 340, min: 60, lock: 0.3, pose: 'point', dmg: 40, knock: 200 }],
      blurb: 'Monarch of Latveria, sorcerer and scientist. Lightning from his gauntlets, sorcery that throws back everyone close, a force field when he is hurt, armour, and Doombots to do the rest.' }),
    mv_doombot: M_({ name: 'Doombot', cost: 240, hp: 260, S: 1.1, speed: 50, reach: 32, dmg: 24, cd: 1, knock: 300, style: 'punch', hat: 'mv_doombot', heavy: 1.5, onDeath: 'mv_selfdestruct',
      skills: [{ id: 'mv_zap', cd: 4, first: 1.5, range: 320, min: 60, lock: 0.3, pose: 'point', dmg: 22, knock: 120 }],
      blurb: 'A robot Doctor Doom (or is it?). Gauntlet lightning, and it blows up when it falls.' }),
    mv_kingpin: M_({ name: 'Kingpin', cost: 850, hp: 1100, S: 1.35, speed: 42, reach: 36, dmg: 50, cd: 1.3, knock: 700, style: 'punch', weapon: 'mv_cane', hat: 'mv_kingpin', fat: 1.7, heavy: 2.4, human: true,
      skills: [{ id: 'mv_summon', cd: 16, first: 2, lock: 0.6, pose: 'raise', unit: 'mv_thug', n: 2, max: 4, call: 'GET HIM, BOYS.', color: '#e8e2d4' },
        { id: 'mv_bearhug', cd: 8, first: 2, range: 60, lock: 1.5, pose: 'mv_hug', dmg: 20, call: 'COME HERE.', color: '#e8e2d4' },
        { id: 'mv_caneshot', cd: 6, first: 3, range: 300, min: 80, lock: 0.4, pose: 'point', dmg: 40 }],
      blurb: 'Wilson Fisk, Kingpin of Crime: none of it is fat. A crushing bear hug, a gun in his cane, and hired muscle whenever he snaps his fingers.' }),
    mv_zola: M_({ name: 'Arnim Zola', cost: 850, hp: 600, S: 1.25, speed: 40, range: 320, dmg: 0, cd: 99, knock: 0, style: 'none', body: 'mv_zola', heavy: 1.6, onDeath: 'mv_upload',
      skills: [{ id: 'mv_hydra', cd: 24, first: 8, range: 420, lock: 1, pose: 'raise', call: 'HAIL HYDRA.', color: '#ff5a5a' },
        { id: 'mv_ray', cd: 1.4, range: 330, lock: 0.25, dmg: 26, knock: 140, from: 'chest', color: '#9fff7f', sound: 'zap' }],
      blurb: 'Hydra\'s mad scientist, his face on a screen in a robot\'s chest. "Hail Hydra": a sleeper agent in the enemy ranks changes sides for good. Destroy his body and he uploads into a new one.' }),
    mv_aim: M_({ name: 'A.I.M. Agent', cost: 90, hp: 70, S: 1, speed: 50, range: 340, dmg: 14, cd: 1.8, knock: 80, style: 'gun', proj: 'mv_aimbolt', weapon: 'mv_aimgun', hat: 'mv_aim',
      blurb: 'Advanced Idea Mechanics, in the yellow beekeeper suit. A laser rifle, and a lot of them.' }, HUMAN),
    // ----- summoned -----
    mv_thug: M_({ name: 'Hired Muscle', cost: 0, hp: 90, S: 1.05, speed: 54, reach: 32, dmg: 16, cd: 1, knock: 260, style: 'chop', weapon: 'bat', hat: 'mv_thug',
      blurb: 'On the Kingpin\'s payroll.' }, HUMAN),
    mv_babygroot: M_({ name: 'Baby Groot', cost: 0, hp: 60, S: 0.45, speed: 50, reach: 60, auraR: 90, dmg: 0, cd: 3.5, knock: 0, style: 'aura', aura: 'disco', hat: 'mv_babygroot',
      blurb: 'What\'s left of Groot. Dances, and enemies nearby can\'t help dancing too.' }),
  });
  ORDER.push('mv_spidey', 'mv_thor', 'mv_hulk', 'mv_ironman', 'mv_cap', 'mv_strange',
    'mv_squirrelgirl', 'mv_howard', 'mv_jeff', 'mv_throg', 'mv_cosmo', 'mv_groot', 'mv_ghostrider', 'mv_dazzler', 'mv_doop',
    'mv_thanos', 'mv_doom', 'mv_modok', 'mv_kingpin', 'mv_zola', 'mv_doombot', 'mv_aim');

  // ---------- sounds ----------
  Object.assign(EXTRA_SFX, {
    mv_thwip: (tone, noise) => { noise(0.08, 'highpass', 4200, 0.25); tone(2400, 900, 0.06, 'sine', 0.04); },
    mv_thunder: (tone, noise) => { noise(1, 'lowpass', 320, 0.9); tone(70, 30, 0.9, 'sawtooth', 0.07); },
    mv_clap: (tone, noise) => { noise(0.35, 'bandpass', 1000, 0.9); noise(0.7, 'lowpass', 200, 0.7); },
    mv_snap: (tone, noise) => { tone(3200, 2200, 0.03, 'square', 0.08); noise(0.05, 'highpass', 5000, 0.4); noise(1.4, 'lowpass', 180, 0.5); },
    mv_repulsor: (tone, noise) => { tone(900, 2600, 0.12, 'sine', 0.05); noise(0.1, 'highpass', 3000, 0.12); },
    mv_chomp: (tone, noise) => { noise(0.08, 'bandpass', 500, 0.5); tone(320, 120, 0.09, 'square', 0.05); },
    mv_groot: tone => { tone(110, 92, 0.55, 'sawtooth', 0.05); tone(165, 140, 0.55, 'triangle', 0.04); },
    mv_bark: tone => { tone(520, 300, 0.08, 'square', 0.06); setTimeout(() => tone(540, 320, 0.08, 'square', 0.06), 130); },
    mv_doop: tone => { tone(280, 720, 0.15, 'sine', 0.08); setTimeout(() => tone(720, 200, 0.2, 'sine', 0.06), 140); },
    mv_portal: (tone, noise) => { tone(400, 1300, 0.45, 'sine', 0.05); noise(0.45, 'bandpass', 2200, 0.18); },
    mv_hydra: tone => { tone(147, 147, 0.5, 'sawtooth', 0.05); tone(175, 175, 0.5, 'sawtooth', 0.04); },
  });

  // ---------- battles ----------
  Object.assign(EXTRA_PRESETS, {
    mv_avengers: { name: 'Marvel: the Avengers', build: (L, t) => {
      put(L, 'mv_cap', t, [[200, 280]]); put(L, 'mv_thor', t, [[260, 180]]); put(L, 'mv_hulk', t, [[240, 400]]);
      put(L, 'mv_ironman', t, [[420, 240]]); put(L, 'mv_spidey', t, [[300, 470]]); put(L, 'mv_strange', t, [[480, 360]]);
    } },
    mv_masters: { name: 'Marvel: the Masters of Evil', build: (L, t) => {
      put(L, 'mv_doom', t, [[300, 280]]); put(L, 'mv_modok', t, [[480, 200]]); put(L, 'mv_kingpin', t, [[240, 400]]); put(L, 'mv_zola', t, [[500, 380]]);
      put(L, 'mv_doombot', t, [[200, 160], [200, 300], [220, 460], [320, 100]]); put(L, 'mv_aim', t, [[400, 80], [420, 510]]);
    } },
    mv_oddballs: { name: 'Marvel: the Unbeatable Squirrel Girl and friends', build: (L, t) => {
      put(L, 'mv_squirrelgirl', t, [[260, 280]]); put(L, 'mv_howard', t, [[420, 160]]); put(L, 'mv_jeff', t, [[200, 180], [200, 380]]);
      put(L, 'mv_throg', t, [[230, 120], [230, 440]]); put(L, 'mv_cosmo', t, [[380, 280]]); put(L, 'mv_groot', t, [[180, 280]]);
      put(L, 'mv_ghostrider', t, [[460, 400]]); put(L, 'mv_dazzler', t, [[440, 280]]); put(L, 'mv_doop', t, [[300, 360]]);
    } },
    mv_mad: { name: 'Marvel: Thanos, Doctor Doom and M.O.D.O.K.', build: (L, t) => {
      put(L, 'mv_thanos', t, [[300, 280]]); put(L, 'mv_doom', t, [[420, 200]]); put(L, 'mv_modok', t, [[460, 380]]);
      put(L, 'mv_aim', t, [[460, 120]]);
    } },
    mv_titanheroes: { name: 'Marvel: the heroes on Titan', build: (L, t) => {
      put(L, 'mv_ironman', t, [[320, 200]]); put(L, 'mv_spidey', t, [[240, 360]]); put(L, 'mv_strange', t, [[420, 320]]);
    } },
    mv_titanthanos: { name: 'Marvel: Thanos on Titan', build: (L, t) => {
      put(L, 'mv_thanos', t, [[260, 280]]);
    } },
  });
  Object.assign(EXTRA_SCENARIOS, {
    mv_secretwars: { name: 'Marvel: Secret Wars (Avengers vs Masters of Evil)', sides: ['mv_avengers', 'mv_masters'], map: 'mvmanhattan', unlimited: true },
    mv_unbeatable: { name: 'Marvel: Squirrel Girl beats Thanos (again?)', sides: ['mv_oddballs', 'mv_mad'], map: 'mvwakanda', unlimited: true },
    mv_titan: { name: 'Marvel: Infinity War on Titan', sides: ['mv_titanheroes', 'mv_titanthanos'], map: 'desert', unlimited: true },
  });
})();
