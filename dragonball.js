'use strict';
// Dragon Ball: the Z Fighters against the Saiyans, Frieza and the Ginyu Force, Cell and Majin Buu.
// A few famous faces (Goku, Vegeta, Gohan, Piccolo, Frieza, Cell, Buu) and plenty of less famous ones.
// Simulation only; paint_dragonball.js draws it all. Everything here is deterministic: R()/RR() and dsin/dcos only.

(() => {
  const BASE = { block: 0, weapon: 'none', anim: 0.5, tick: 'db' };
  const U = (o, ...mix) => Object.assign({}, BASE, ...mix, o);
  const HUMAN = { human: true };

  // ---------- helpers ----------
  const alive = T => !!T && T.alive;
  const dirTo = (u, T) => {
    const dx = T.P.x - u.P.x, dz = T.P.z - u.P.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    return { x: dx / d, z: dz / d, d };
  };
  const fx = (W, o) => { if (W.fx) W.fx.push(o); };
  const launch = (e, vx, vy, vz) => { for (const q of e.body.pts) addVel(q, vx, vy, vz); };
  const clampX = x => clamp(x, -FIELD_X + 20, FIELD_X - 20);
  const clampZ = z => clamp(z, 15, FIELD_Z - 15);
  // Moves a whole body (keeping its momentum), stepping up onto anything taller underfoot.
  const moveBody = (u, dx, dz) => {
    const dy = Math.max(0, groundH(u.P.x + dx, u.P.z + dz) - groundH(u.P.x, u.P.z));
    for (const q of u.body.pts) { q.x += dx; q.z += dz; q.y += dy; q.px += dx; q.pz += dz; q.py += dy; }
    u.anchored = false;
  };
  // Faster than the eye can follow: from here to (x, z) in a blink, leaving a streak.
  const blink = (u, W, x, z, color) => {
    x = clampX(x); z = clampZ(z);
    const y = u.body.pts[J.CHEST].y;
    fx(W, { kind: 'db_streak', x0: u.P.x, z0: u.P.z, x1: x, z1: z, y, life: 0.3, max: 0.3, color: color || '#ffffff' });
    moveBody(u, x - u.P.x, z - u.P.z);
  };
  // Where to aim from `from` to meet T, allowing for how T is moving.
  const leadFrom = (from, T, speed, g, high) => {
    const tc = T.body.pts[J.CHEST], tp = T.P, first = aim(from, tc, speed, g, high), t = Math.min(first.t, 2);
    return aim(from, { x: tc.x + (tp.x - tp.px) / DT * t * 0.7, y: tc.y, z: tc.z + (tp.z - tp.pz) / DT * t * 0.7 }, speed, g, high);
  };
  const boostOf = u => (u.buff > 0 && u.t.buffDmg ? u.t.buffDmg : 1);
  const owned = (u, W, key) => { let n = 0; for (const e of W.units) if (e.alive && e.owner === u && e.key === key) n++; return n; };
  const every = (W, dt, n, fn) => {
    let i = 0;
    const go = () => { if (fn(i) === false) return; if (++i < n) later(W, dt, go); };
    go();
  };
  const everyFrom = (W, first, dt, n, fn) => later(W, first, () => every(W, dt, n, fn));
  const stillCasting = (u, s) => u.alive && u.casting > 0 && u.castSk === s;
  const targetable = e => e.alive && !e.burrow && !e.hidden;
  // The enemy (within range) whose line from u passes through the most enemies: where a beam does the most.
  function bestLine(u, W, range, width) {
    let best = null, bn = 0, bd = Infinity;
    const p = u.P;
    for (const e of W.units) {
      if (e.team === u.team || !targetable(e)) continue;
      const dx = e.P.x - p.x, dz = e.P.z - p.z, d = Math.sqrt(dx * dx + dz * dz);
      if (d > range + e.r || d < 1) continue;
      const n = enemiesOnLine(u, W, p.x, p.z, dx / d, dz / d, d + 220, width).length;
      if (n > bn || (n === bn && d < bd)) { bn = n; bd = d; best = e; }
    }
    return best;
  }
  // The enemy (within range) with the most of its friends around it.
  function densest(u, W, range, r) {
    let best = null, bn = 0, bd = Infinity;
    const p = u.P;
    for (const e of W.units) {
      if (e.team === u.team || !targetable(e)) continue;
      const d = Math.sqrt((e.P.x - p.x) ** 2 + (e.P.z - p.z) ** 2);
      if (d > range + e.r) continue;
      const n = enemiesNear(u, W, e.P.x, e.P.z, r).length;
      if (n > bn || (n === bn && d < bd)) { bn = n; bd = d; best = e; }
    }
    return best;
  }
  // Power levels, as a scouter reads them.
  const powerLevel = e => Math.round(e.t.cost * 5 + (e.t.hp || 0) * 0.5);
  const strongestEnemy = (u, W) => {
    let best = null;
    for (const e of W.units) if (e.alive && e.team !== u.team && (!best || powerLevel(e) > powerLevel(best))) best = e;
    return best;
  };
  const fmtPL = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  // Transformation in place: the same fighter, a new form. Same size keeps the ragdoll; a new size gets a new body.
  function ascend(u, W, key, o) {
    o = o || {};
    if (!u.alive || !TYPES[key]) return;
    const f = Math.max(0.05, u.hp / u.t.hp), t = TYPES[key], x = u.P.x, z = u.P.z;
    if (t.S === u.S) {
      u.key = key; u.t = t; u.skT = null;
      u.mass = u.S * u.S * (t.heavy || 1); u.r = 9 * u.S * Math.sqrt(t.fat || 1);
      u.armorHP = t.armorHP || 0; u.armorOff = false;
      Object.assign(u, { casting: 0, castSk: null, act: 'idle', stun: 0, recover: 1, cdT: 0.3 });
    } else becomeType(u, key, W);
    u.hp = Math.min(t.hp, t.hp * (o.hp != null ? o.hp : Math.min(1, f + (o.heal || 0))));
    const c = u.body.pts[J.CHEST], g = groundH(x, z);
    for (const e of enemiesNear(u, W, x, z, (o.r || 70) * u.S)) shove(e, x, z, o.knock || 650, 300, W, u, o.dmg || 10);
    glowBits(W, c.x, c.y, c.z, 26, o.glow || ['#ffe14a', '#ffffff', '#fff3a0'], 140, 3.5 * u.S);
    W.flashes.push({ x, y: g + 30 * u.S, z, life: 0.6, max: 0.6, r: 90 * u.S, bolt: true });
    fx(W, { kind: 'db_burst', x, y: c.y, z, r: 70 * u.S, life: 0.7, max: 0.7, color: o.color || '#ffe14a' });
    puff(W, x, g + 4, z, 16, '#e8e0d0', 160, 9);
    W.shake = Math.max(W.shake, 12);
    if (o.call) callout(W, u, o.call, o.color || '#ffe14a', true);
    SFX.play('db_powerup'); SFX.play('zap');
  }

  // A ki beam from `from` through the target: everyone within `width` of the line takes the hit.
  function kiBeam(u, W, T, o) {
    const S = u.S, c = u.body.pts[J.CHEST], tc = T.body.pts[J.CHEST];
    const from = o.from || { x: c.x + u.fx * 12 * S, y: c.y - 2 * S, z: c.z + u.fz * 12 * S };
    let dx = tc.x - from.x, dy = tc.y - from.y, dz = tc.z - from.z;
    const L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    dx /= L; dy /= L; dz /= L;
    let len = L + (o.extra != null ? o.extra : 320), ground = false;
    if (dy < -0.01) { const gl = (from.y - groundH(tc.x, tc.z)) / -dy + 4; if (gl < len) { len = gl; ground = true; } }
    const end = { x: from.x + dx * len, y: from.y + dy * len, z: from.z + dz * len };
    const hit = [];
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.burrow) continue;
      const q = e.body.pts[J.CHEST];
      if (segDist(from.x, from.y, from.z, end.x, end.y, end.z, q.x, q.y, q.z) > (o.width || 20) + e.r) continue;
      hit.push(e);
    }
    // The first in line takes the brunt; each one behind gets less of it (a piercing beam loses less on the way).
    hit.sort((a, b) => ((a.P.x - from.x) * dx + (a.P.z - from.z) * dz) - ((b.P.x - from.x) * dx + (b.P.z - from.z) * dz));
    const k = o.knock || 0, dmg = o.dmg * boostOf(u), fall = o.flags & PIERCE ? 0.8 : 0.6;
    hit.forEach((e, i) => {
      const f = Math.max(0.15, fall ** i), kk = k * (i ? 0.5 : 1);
      hurt(e, dmg * f, dx * kk, kk * 0.35 + 40, dz * kk, null, W, u, o.flags || 0);
      if (o.then && e.alive) o.then(e, u, W);
    });
    fx(W, { kind: 'db_beam', from: { x: from.x, y: from.y, z: from.z }, end, color: o.color || '#9fe8ff', w: (o.beamW || 1) * Math.max(1, S * 0.7), life: o.life || 0.6, max: o.life || 0.6, spiral: !!o.spiral, thin: !!o.thin });
    if (o.flash !== false) W.flashes.push({ x: end.x, y: Math.max(end.y, 6), z: end.z, life: 0.45, max: 0.45, r: o.flashR || 70, bolt: true });
    if (ground) puff(W, end.x, Math.max(end.y, 2), end.z, 10, '#d8cdb8', 120, 8);
    W.shake = Math.max(W.shake, o.shake || 5);
    return hit;
  }
  // Where a beam leaves the body: cupped hands, the mouth, a fingertip.
  function beamFrom(u, spot) {
    const B = u.body.pts, S = u.S;
    if (spot === 'head') { const h = B[J.HEAD]; return { x: h.x + u.fx * 8 * S, y: h.y - 3 * S, z: h.z + u.fz * 8 * S }; }
    if (spot === 'finger') { const h = B[J.RHAND]; return { x: h.x + u.fx * 4 * S, y: h.y, z: h.z + u.fz * 4 * S }; }
    if (spot === 'chest') { const c = B[J.CHEST]; return { x: c.x + u.fx * 10 * S, y: c.y, z: c.z + u.fz * 10 * S }; }
    const a = B[J.LHAND], b = B[J.RHAND];
    return { x: (a.x + b.x) / 2 + u.fx * 5 * S, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 + u.fz * 5 * S };
  }

  // Solar Flare: blinded, hands over the eyes, stumbling about.
  function blind(e, W, dur) {
    if (!e.alive) return;
    if (e.t.colossal) dur *= 0.6;
    e.daze = Math.max(e.daze, dur); e.act = 'idle';
    e.casting = Math.max(e.casting, dur); e.castT = 0; e.castSk = null; e.castPose = 'db_blind';
    fx(W, { kind: 'db_dizzy', T: e, life: dur, max: dur });
  }
  // Great Apes: lose the tail and the moonlight's power goes with it.
  function tailCut(e, W, fade) {
    if (!e.alive || !e.t.ape || !e.t.apeOf) return;
    const f = e.hp / e.t.hp, c = e.body.pts[J.CHEST];
    callout(W, e, fade ? 'THE MOONLIGHT... FADES...' : 'MY TAIL!!', '#ffb347', true);
    puff(W, c.x, c.y, c.z, 30, '#8a5a3a', 200, 18);
    becomeType(e, e.t.apeOf, W);
    e.dbApeUsed = true;
    e.hp = e.t.hp * clamp(f * 0.6, 0.15, 0.5);
    e.stun = 1.2;
    W.shake = Math.max(W.shake, 14);
    SFX.play('roar');
  }
  // Candy: whatever it was, it's now a sweet on the same side. Buu eats them.
  function toCandy(e, W) {
    if (!e.alive || e.key === 'db_candy') return;
    const c = e.body.pts[J.CHEST];
    glowBits(W, c.x, c.y, c.z, 16, ['#ff7ab0', '#ffd1e6', '#ffffff'], 70, 3);
    puff(W, c.x, c.y, c.z, 8, '#ffc2da', 60, 6);
    if (e.held) dropVictim(e);
    e.dbWas = e.dbWas || e.key;
    becomeType(e, 'db_candy', W);
    SFX.play('db_candy');
  }
  // Back from the dead (Shenron's wish, Buu re-forming).
  function revive(e, W, frac) {
    if (e.alive) return;
    W.lost[e.home]--;
    Object.assign(e, { alive: true, vanished: false, team: e.home, charm: 0, stun: 0.4, recover: 0, act: 'idle', casting: 0, castSk: null,
      target: null, retarget: 0, anchored: false, frozen: 0, burrow: false, hidden: false, dance: 0, daze: 0, peace: 0, held: null, grabbed: null, dbLatch: null, dbAway: 0, dbInflate: null });
    if (e.key === 'db_candy' && e.dbWas) { becomeType(e, e.dbWas, W); e.dbWas = null; }
    e.hp = e.t.hp * frac;
    const c = e.body.pts[J.CHEST];
    glowBits(W, c.x, c.y, c.z, 14, ['#ffe14a', '#ffffff'], 70, 3);
  }

  // ---------- projectiles ----------
  Object.assign(PROJ, {
    db_ki: { speed: 760, g: 0.04, r: 3.5, life: 1.3 },
    db_bigball: { speed: 520, g: 0.04, r: 9, life: 2.4 },
    db_disc: { speed: 560, g: 0, r: 7, life: 1.5 },
    db_spiritbomb: { speed: 290, g: 0, r: 24, life: 5 },
    db_deathball: { speed: 210, g: 0, r: 22, life: 6 },
    db_fist: { speed: 640, g: 0.1, r: 7, life: 2 },
    db_tree: { speed: 560, g: 0.6, r: 8, life: 3 },
    db_acid: { speed: 460, g: 1, r: 4, life: 3 },
    db_hz: { speed: 640, g: 0, r: 6, life: 3 },
    db_spiritball: { speed: 520, g: 0, r: 6, life: 5 },
  });
  Object.assign(SPREAD, { db_ki: 0.03, db_bigball: 0.02, db_disc: 0, db_spiritbomb: 0, db_deathball: 0, db_fist: 0.02, db_tree: 0.04, db_acid: 0.05, db_hz: 0, db_spiritball: 0 });
  // Ki blasts: a small hit each, stopped by a dodge.
  PROJ_HOOKS.db_ki = {
    hit(p, e, W, nx, ny, nz, from) {
      const r = hurt(e, p.dmg * RR(0.85, 1.15), nx * p.knock, 40, nz * p.knock, from, W, p.owner);
      if (r === DODGED) return false;
      glowBits(W, p.x, p.y, p.z, 4, [p.color || '#ffe9a0', '#ffffff'], 40, 2);
      p.dead = true;
      return true;
    },
    ground(p, W, y) { p.dead = true; glowBits(W, p.x, y + 2, p.z, 3, [p.color || '#ffe9a0'], 30, 2); },
  };
  const boom = (p, W, y) => {
    p.dead = true;
    explode(W, p.x, y, p.z, p.dmg, p.knock, p.R0 || 60, p.owner, p.flags || 0, true);
    fx(W, { kind: 'db_burst', x: p.x, y, z: p.z, r: (p.R0 || 60) * 1.1, life: 0.6, max: 0.6, color: p.color || '#ffe14a' });
  };
  for (const k of ['db_bigball', 'db_deathball', 'db_fist']) {
    PROJ_HOOKS[k] = { hit(p, e, W) { boom(p, W, p.y); return true; }, ground(p, W, y) { boom(p, W, y); } };
  }
  // The Spirit Bomb: gentle on the good-hearted, ruinous to everyone else. Nothing comes back from it, not even Buu.
  const spiritBlast = (p, W, y) => {
    p.dead = true;
    const R0 = p.R0 || 120;
    for (const e of W.units) {
      if (!e.alive || e.team === p.team || e.burrow) continue;
      const c = e.body.pts[J.CHEST], dx = c.x - p.x, dz = c.z - p.z, d = Math.sqrt(dx * dx + (c.y - y) ** 2 + dz * dz) || 1;
      if (d > R0 + e.r) continue;
      const f = clamp(1 - d / (R0 + e.r) * 0.5, 0.5, 1), k = 900 * f;
      e.dbErasing = true;
      hurt(e, p.dmg * f, dx / d * k, k * 0.7, dz / d * k, null, W, p.owner, BLAST | PIERCE);
      e.dbErasing = false;
    }
    W.shake = Math.max(W.shake, 24);
    W.flashes.push({ x: p.x, y: Math.max(y, 6), z: p.z, life: 0.9, max: 0.9, r: R0 * 1.6, bolt: true });
    fx(W, { kind: 'db_burst', x: p.x, y: Math.max(y, 6), z: p.z, r: R0 * 1.3, life: 1.2, max: 1.2, color: '#9fe8ff' });
    puff(W, p.x, Math.max(y, 4), p.z, 30, '#cfe9ff', 260, 16);
    SFX.play('boom'); SFX.play('db_beam');
  };
  PROJ_HOOKS.db_spiritbomb = { hit(p, e, W) { spiritBlast(p, W, p.y); return true; }, ground(p, W, y) { spiritBlast(p, W, y); } };
  // The Destructo Disc cuts through everything in its path (and any tail it meets).
  PROJ_HOOKS.db_disc = {
    hit(p, e, W, nx, ny, nz, from) {
      const r = hurt(e, p.dmg * (e.t.colossal ? 1.4 : 1), nx * p.knock, 60, nz * p.knock, from, W, p.owner, PIERCE);
      if (r === DODGED) return false;
      const c = e.body.pts[J.CHEST];
      sparks(W, c.x, c.y, c.z, 8);
      if (e.alive && e.t.ape) tailCut(e, W);
      SFX.play('hit');
      return false;
    },
    ground(p, W, y) { p.dead = true; puff(W, p.x, y + 2, p.z, 6, '#d8cdb8', 60, 5); },
  };
  PROJ_HOOKS.db_tree = {
    hit(p, e, W, nx, ny, nz, from) {
      const r = hurt(e, p.dmg, nx * p.knock, p.knock * 0.4, nz * p.knock, from, W, p.owner);
      if (r === DODGED) return false;
      puff(W, p.x, p.y, p.z, 8, '#6a4a2a', 70, 5);
      p.dead = true;
      SFX.play('thud');
      return true;
    },
    ground(p, W, y) { p.dead = true; puff(W, p.x, y + 2, p.z, 8, '#6a4a2a', 70, 5); SFX.play('thud'); },
  };
  // Saibaman acid: it burns and slows.
  PROJ_HOOKS.db_acid = {
    hit(p, e, W, nx, ny, nz, from) {
      const r = hurt(e, p.dmg, nx * 60, 20, nz * 60, from, W, p.owner);
      if (r === DODGED) return false;
      if (e.alive) e.slow = Math.max(e.slow, 2.5);
      puff(W, p.x, p.y, p.z, 5, '#9be84a', 40, 4);
      p.dead = true;
      SFX.play('sizzle');
      return true;
    },
    ground(p, W, y) { p.dead = true; puff(W, p.x, y + 2, p.z, 4, '#9be84a', 40, 4); },
  };
  // Hellzone Grenade: ki balls hang in the air all round the target, then all come in at once.
  PROJ_HOOKS.db_hz = {
    hit(p, e, W) {
      hurt(e, p.dmg, p.vx * 0.4, 120, p.vz * 0.4, null, W, p.owner, BLAST);
      glowBits(W, p.x, p.y, p.z, 5, ['#ffe9a0', '#ffffff'], 50, 2.5);
      p.dead = true;
      return true;
    },
    ground(p, W, y) { p.dead = true; explode(W, p.x, y, p.z, p.dmg * 0.6, 200, 30, p.owner, 0, true); },
  };
  // Yamcha's Spirit Ball: he steers it from one enemy into the next.
  PROJ_HOOKS.db_spiritball = {
    tick(p, W) {
      const T = p.tgt;
      if (!T || !T.alive) return;
      const c = T.body.pts[J.CHEST], dx = c.x - p.x, dy = c.y - p.y, dz = c.z - p.z, L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      const sp = PROJ.db_spiritball.speed;
      p.vx += (dx / L * sp - p.vx) * 0.18; p.vy += (dy / L * sp - p.vy) * 0.18; p.vz += (dz / L * sp - p.vz) * 0.18;
    },
    hit(p, e, W, nx, ny, nz, from) {
      const r = hurt(e, p.dmg, nx * p.knock, 60, nz * p.knock, from, W, p.owner);
      if (r === DODGED) return false;
      glowBits(W, p.x, p.y, p.z, 6, ['#ffe9a0', '#ffffff'], 50, 2.5);
      SFX.play('hit');
      if (--p.bounces <= 0) { p.dead = true; return true; }
      let best = null, bd = 260 * 260;
      for (const o of W.units) {
        if (!o.alive || o.team === p.team || o.burrow || p.hits.includes(o.id)) continue;
        const d2 = (o.P.x - p.x) ** 2 + (o.P.z - p.z) ** 2;
        if (d2 < bd) { bd = d2; best = o; }
      }
      if (!best) { p.dead = true; return true; }
      p.tgt = best; p.vy = 160; p.life = Math.max(p.life, 1.5);
      return true;
    },
    ground(p, W, y) { if (p.vy < 0) { p.vy = 120; p.y = y + p.r; } },
  };

  // ---------- poses ----------
  Object.assign(CAST_POSES, {
    // Ka-me-ha-me... hands cupped at the hip, then thrust out: HA!
    db_kame: (u, k) => (k < 0.62
      ? { r: [-3, -5, 8, 0.2, 0.1, -1], l: [-2, -4, 4, 0.2, -0.1, 1] }
      : { r: [19, 1, 1.6, 1, 0, 0], l: [19, 1, -1.6, 1, 0, 0] }),
    // Galick Gun: the same, from the other side.
    db_galick: (u, k) => (k < 0.62
      ? { r: [-2, -4, -4, 0.2, -0.1, -1], l: [-3, -5, -8, 0.2, 0.1, 1] }
      : { r: [19, 2, 1.6, 1, 0, 0], l: [19, 2, -1.6, 1, 0, 0] }),
    // Masenko: both palms over the forehead, then down and out.
    db_masenko: (u, k) => (k < 0.62
      ? { r: [4, 14, 2, 0.4, 1, 0], l: [4, 14, -2, 0.4, 1, 0] }
      : { r: [18, 5, 1.6, 1, 0.3, 0], l: [18, 5, -1.6, 1, 0.3, 0] }),
    // Special Beam Cannon: two fingers to the forehead for a long, crackling charge, then out.
    db_sbc: (u, k) => (k < 0.68
      ? { r: [8, 11, 1.5, 0.3, 1, -0.2], l: [6, -6, -6, 0.6, -0.4, 0] }
      : { r: [21, 4, 3, 1, 0.1, 0], l: [6, -6, -6, 0.6, -0.4, 0] }),
    // Tri-Beam: hands together in a triangle.
    db_tribeam: () => ({ r: [16, 3, 1, 1, 0.3, -0.4], l: [16, 3, -1, 1, 0.3, 0.4] }),
    // Destructo Disc: right hand up with the disc spinning over it, then the throw.
    db_disc: (u, k) => (k < 0.55
      ? { r: [2, 18, 7, 0, 1, 0], l: [8, -3, -6, 0.6, 0, 0] }
      : { r: [19, 4, 4, 1, 0.1, 0], l: [6, -6, -6, 0.5, -0.4, 0] }),
    // Solar Flare: fingers spread at the forehead.
    db_flare: () => ({ r: [8, 10, 3, 0.4, 1, 0], l: [8, 10, -3, 0.4, 1, 0] }),
    // Big Bang Attack: one arm out, palm open.
    db_bigbang: () => ({ r: [20, 4, 4, 1, 0.1, 0], l: [13, 1, 1, 1, 0, 0.4] }),
    // One finger to the sky (Death Ball, Giant Storm).
    db_finger: () => ({ r: [2, 20, 5, 0, 1, 0], l: [6, -8, -6, 0.4, -0.6, 0] }),
    // Powering up: fists clenched, elbows out, screaming.
    db_power: (u, k, t) => {
      const s = dsin(t * 40) * 0.6;
      return { r: [2, -7 + s, 11, 0.2, -1, 0.3], l: [2, -7 - s, -11, 0.2, -1, -0.3] };
    },
    // A blur of punches and kicks.
    db_flurry: (u, k, t) => {
      const a = dsin(t * 47 + u.phase) > 0;
      return { r: a ? [24, 2, 4, 1, 0, 0] : [8, 0, 7, 1, 0, 0], l: a ? [8, 0, -7, 1, 0, 0] : [24, 2, -4, 1, 0, 0] };
    },
    db_blind: () => ({ r: [7, 11, 2, 0.3, 1, -0.3], l: [7, 11, -2, 0.3, 1, 0.3] }),
    db_eat: () => ({ r: [8, 9, 2, 0.2, 1, -0.3], l: [8, -4, -5, 0.6, 0.2, 0] }),
    db_hug: () => ({ r: [12, 1, -1, 0.3, 0, -1], l: [12, 1, 1, 0.3, 0, 1] }),
    db_flex: () => ({ r: [0, 8, 12, -0.2, 1, 0.3], l: [0, 8, -12, -0.2, 1, -0.3] }),
    db_wave: (u, k, t) => {
      const w = dsin(t * 12) * 3;
      return { r: [16, -2 + w, 4, 1, 0, 0], l: [16, -2 - w, -4, 1, 0, 0] };
    },
    db_victory: (u, k, t) => ({ r: [4, 17, 7, 0.2, 1, 0.2], l: [-1, -6, -10, -0.4, -0.4, -1] }),
    db_radar: () => ({ r: [11, 0, 2, 0.5, 0.7, 0], l: [11, 0, -2, 0.5, 0.7, 0] }),
    db_breath: () => ({ r: [6, -2, 9, 0.3, -0.3, 1], l: [6, -2, -9, 0.3, -0.3, -1] }),
    // The Ginyu Force's fighting poses: each member has his own.
    db_pose_ginyu: (u, k) => (k < 0.5
      ? { r: [0, 15, 11, -0.2, 0.8, 0.6], l: [0, 15, -11, -0.2, 0.8, -0.6] }
      : { r: [8, 6, -2, 0.3, 0.6, -1], l: [-2, 16, -10, -0.2, 1, -0.3] }),
    db_pose_recoome: (u, k) => (k < 0.5
      ? { r: [2, 16, 10, 0, 1, 0.3], l: [6, -2, -13, 0.2, 0.3, -1] }
      : { r: [6, -2, 13, 0.2, 0.3, 1], l: [2, 16, -10, 0, 1, -0.3] }),
    db_pose_burter: () => ({ r: [-2, 10, 14, -0.2, 0.6, 1], l: [4, -10, -12, 0.2, -0.6, -1] }),
    db_pose_jeice: () => ({ r: [6, 18, 4, 0.2, 1, 0], l: [10, 1, 2, 0.5, 0.2, 0.8] }),
    db_pose_guldo: (u, k, t) => ({ r: [9, 4, -2, 0.3, 0.5, -1], l: [6, 8 + dsin(t * 8) * 2, -12, 0.2, 0.8, -1] }),
  });

  // ---------- abilities ----------
  // A charged beam (Kamehameha, Galick Gun, Masenko, the Special Beam Cannon...). Knock the caster down and it fizzles.
  SKILLS.db_beam = {
    cast(u, W, T, d, s) {
      const lock = s.lock || 1.2, at = lock * (s.at || 0.72);
      const tgt0 = s.line === false ? T : bestLine(u, W, (s.range || 400) + 40, s.width || 22) || T;
      fx(W, { kind: 'db_charge', u, color: s.color || '#9fe8ff', life: at, max: at, size: s.size || 1, spot: s.spot || 'hands', sk: s });
      SFX.play('db_charge');
      later(W, at, () => {
        if (!stillCasting(u, s)) return;
        const tgt = alive(tgt0) ? tgt0 : alive(T) ? T : nearestEnemy(u, W.units);
        if (!tgt) return;
        if (s.call2) callout(W, u, s.call2, s.color, s.big);
        kiBeam(u, W, tgt, { dmg: s.dmg, knock: s.knock || 500, width: s.width || 22, extra: s.extra, color: s.color, beamW: s.beamW || 1, life: s.life || 0.7,
          flags: s.pierce ? PIERCE : 0, from: beamFrom(u, s.spot), spiral: s.spiral, thin: s.thin, flashR: s.flashR, shake: s.shake, then: s.pin ? (e => { if (!e.t.steadfast) { e.stun = Math.max(e.stun, s.pin); e.act = 'idle'; } }) : null });
        if (s.selfCost) u.hp = Math.max(1, u.hp - u.t.hp * s.selfCost);
        SFX.play(s.sound || 'db_beam');
      });
    },
  };
  // Ki blasts, ki balls, rocket fists, uprooted trees: s.n of s.proj at the target.
  SKILLS.db_shoot = {
    cast(u, W, T, d, s) {
      const n = s.n || 1;
      for (let i = 0; i < n; i++) later(W, (s.delay || 0.2) + i * (s.gap || 0.08), () => {
        if (!u.alive) return;
        const tgt = alive(T) ? T : nearestEnemy(u, W.units);
        if (!tgt) return;
        const src = beamFrom(u, s.spot || 'finger');
        const P0 = PROJ[s.proj];
        let v = leadFrom(src, tgt, P0.speed, GRAV * P0.g, !!s.high);
        if (s.fan && n > 1) {
          const a = (i - (n - 1) / 2) * s.fan, c = dcos(a), sn = dsin(a);
          v = { x: v.x * c - v.z * sn, y: v.y, z: v.x * sn + v.z * c };
        }
        const p = spawnProj(W, s.proj, src, jitter(v, SPREAD[s.proj] || 0), u);
        p.dmg = s.dmg * boostOf(u); p.knock = s.knock || 200; p.R0 = s.r; p.color = s.color; p.flags = s.pierce ? PIERCE : 0;
        if (s.proj === 'db_spiritball') { p.tgt = tgt; p.bounces = s.bounces || 4; }
        SFX.play(s.sound || 'db_ki');
      });
    },
  };
  // Wolf Fang Fist, Space Mach Attack, a flurry of kicks: in at the target in a blink, then a string of blows.
  SKILLS.db_rush = {
    cast(u, W, T, d, s) {
      const v = dirTo(u, T), reach = 20 * u.S + T.r;
      if (v.d > reach + 20) { const st = Math.min(v.d - reach, s.max || 260); blink(u, W, u.P.x + v.x * st, u.P.z + v.z * st, s.color); }
      u.fx = v.x; u.fz = v.z;
      const n = s.n || 6;
      every(W, s.gap || 0.08, n, i => {
        if (!u.alive || !alive(T)) return false;
        const last = i === n - 1, w = dirTo(u, T);
        if (w.d > (u.t.reach || 34) * 1.7 + T.r + 24) return false;
        const k = last ? (s.knock || 800) : 40;
        hurt(T, s.dmg * boostOf(u), w.x * k, last ? k * 0.6 : 15, w.z * k, u.P, W, u);
        fx(W, { kind: 'db_hits', u, life: 0.12, max: 0.12, color: s.color || '#ffffff' });
        SFX.play(last ? 'thud' : 'hit');
      });
    },
  };
  // Gohan and the Cell Juniors: a blink from one enemy to the next, one blow each.
  SKILLS.db_blitz = {
    when: (u, W, T, d, s) => enemiesNear(u, W, u.P.x, u.P.z, s.r || 260).filter(e => !e.t.colossal).length >= (s.min2 || 2),
    cast(u, W, T, d, s) {
      const list = enemiesNear(u, W, u.P.x, u.P.z, s.r || 260).filter(e => !e.t.colossal)
        .sort((a, b) => a.hp - b.hp).slice(0, s.n || 5);
      list.forEach((e, i) => later(W, 0.1 + i * 0.13, () => {
        if (!u.alive || !e.alive) return;
        const v = dirTo(e, u);
        blink(u, W, e.P.x + v.x * (18 + e.r), e.P.z + v.z * (18 + e.r), s.color);
        const w = dirTo(u, e);
        u.fx = w.x; u.fz = w.z;
        hurt(e, s.dmg * boostOf(u), w.x * (s.knock || 800), (s.knock || 800) * 0.5, w.z * (s.knock || 800), null, W, u);
        const c = e.body.pts[J.CHEST];
        sparks(W, c.x, c.y, c.z, 8);
        SFX.play('thud');
      }));
    },
  };
  // Instant Transmission: two fingers to the forehead, and he's behind whoever he wants.
  const itTarget = (u, W, s) => {
    let best = null, bs = -Infinity;
    for (const e of W.units) {
      if (e.team === u.team || !targetable(e) || e.t.colossal || e.key === 'db_candy') continue;
      const d = Math.sqrt((e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2);
      if (d > (s.range || 650) || d < (s.min2 || 140)) continue;
      const sc = e.t.cost + (e.t.range ? 400 : 0) + (e.t.support ? 300 : 0) - d * 0.5;
      if (sc > bs) { bs = sc; best = e; }
    }
    return best;
  };
  SKILLS.db_teleport = {
    when: (u, W, T, d, s) => !!itTarget(u, W, s),
    cast(u, W, T, d, s) {
      const e = itTarget(u, W, s), back = 22 * e.S + 10;
      fx(W, { kind: 'db_it', x: u.P.x, y: u.body.pts[J.CHEST].y, z: u.P.z, life: 0.35, max: 0.35 });
      moveBody(u, clampX(e.P.x - e.fx * back) - u.P.x, clampZ(e.P.z - e.fz * back) - u.P.z);
      const v = dirTo(u, e);
      u.fx = v.x; u.fz = v.z; u.target = e; u.retarget = 2.5;
      fx(W, { kind: 'db_it', x: u.P.x, y: u.body.pts[J.CHEST].y, z: u.P.z, life: 0.35, max: 0.35 });
      SFX.play('db_teleport');
      later(W, s.beam ? 0.3 : 0.15, () => {
        if (!u.alive || !e.alive) return;
        if (s.beam) {
          callout(W, u, 'KAMEHAMEHA!', '#9fe8ff', true);
          kiBeam(u, W, e, { dmg: s.dmg, knock: 700, width: 26, extra: 300, color: '#9fe8ff', beamW: 1.2, life: 0.7, from: beamFrom(u, 'hands'), shake: 10 });
          SFX.play('db_beam');
          return;
        }
        const w = dirTo(u, e), k = s.knock || 900;
        hurt(e, s.dmg * boostOf(u), w.x * k, k * 0.6, w.z * k, null, W, u);
        const c = e.body.pts[J.CHEST];
        sparks(W, c.x, c.y, c.z, 10);
        W.shake = Math.max(W.shake, 6);
        SFX.play('thud');
      });
    },
  };
  // Super Saiyan (and every other new form).
  SKILLS.db_ascend = {
    cast(u, W, T, d, s) {
      fx(W, { kind: 'db_aura', u, color: s.color || '#ffe14a', life: s.lock || 1.2, max: s.lock || 1.2, big: true });
      SFX.play('db_powerup');
      later(W, (s.lock || 1.2) * 0.8, () => ascend(u, W, s.into, { heal: s.heal, hp: s.hpTo, call: s.after, color: s.color, glow: s.glow }));
    },
  };
  // Kaio-ken: faster and harder, and it tears at his body the whole time.
  SKILLS.db_kaioken = {
    cast(u, W, T, d, s) {
      u.buff = Math.max(u.buff, s.dur || 7); u.dbKaio = s.dur || 7;
      fx(W, { kind: 'db_aura', u, color: '#ff3a3a', life: s.dur || 7, max: s.dur || 7 });
      SFX.play('db_powerup');
    },
  };
  // A power-up that only needs a buff (Frieza at 100%, Roshi at MAX POWER, Buu letting off steam).
  SKILLS.db_powerup = {
    cast(u, W, T, d, s) {
      u.buff = Math.max(u.buff, s.dur || 10);
      if (s.heal) u.hp = Math.min(u.t.hp, u.hp + u.t.hp * s.heal);
      fx(W, { kind: s.steam ? 'db_steam' : 'db_aura', u, color: s.color || '#ffe14a', life: s.dur || 10, max: s.dur || 10 });
      const c = u.body.pts[J.CHEST];
      glowBits(W, c.x, c.y, c.z, 16, [s.color || '#ffe14a', '#ffffff'], 80, 3 * u.S);
      SFX.play(s.sound || 'db_powerup');
    },
  };
  // The Spirit Bomb: hands up, and everyone nearby lends their energy. It takes a long time, and a knockdown loses it.
  SKILLS.db_spiritbomb = {
    cast(u, W, T, d, s) {
      const lock = s.lock || 4.5, n = Math.max(1, Math.round((lock - 0.9) / 0.5));
      // First, up and away from the fighting: nobody can gather energy with a fist in his face.
      const near = nearestEnemy(u, W.units);
      if (near) {
        const v = dirTo(near, u);
        if (v.d < (s.back || 320)) blink(u, W, u.P.x + v.x * ((s.back || 320) - v.d), u.P.z + v.z * ((s.back || 320) - v.d), '#9fe8ff');
      }
      u.dbBomb = { power: 0 };
      SFX.play('db_charge');
      every(W, 0.5, n, i => {
        if (!stillCasting(u, s) || !u.dbBomb) { u.dbBomb = null; return false; }
        const donors = alliesNear(u, W, u.P.x, u.P.z, s.r || 700).filter(a => a.key !== 'db_candy').slice(0, 10);
        u.dbBomb.power += 1 + donors.length;
        for (const a of donors.slice(0, 6)) fx(W, { kind: 'db_donate', a, u, life: 0.5, max: 0.5 });
        if (i === 2 && donors.length) callout(W, donors[0], 'Take my energy!', '#9fe8ff');
      });
      later(W, lock - 0.4, () => {
        if (!stillCasting(u, s) || !u.dbBomb) { u.dbBomb = null; return; }
        const P0 = u.dbBomb.power; u.dbBomb = null;
        const tgt = densest(u, W, 750, 120) || (alive(T) ? T : nearestEnemy(u, W.units));
        if (!tgt) return;
        const h = u.body.pts[J.HEAD], from = { x: h.x, y: h.y + (40 + Math.min(40, P0)) * u.S, z: h.z };
        const p = spawnProj(W, 'db_spiritbomb', from, aim(from, tgt.body.pts[J.CHEST], PROJ.db_spiritbomb.speed, 0, false), u);
        p.dmg = Math.min(s.max || 460, (s.dmg || 120) + P0 * (s.per || 5)); p.knock = 900; p.R0 = 100 + Math.min(70, P0 * 1.5); p.size = 1 + Math.min(1.6, P0 / 40);
        callout(W, u, 'SPIRIT BOMB!', '#9fe8ff', true);
        SFX.play('whoosh');
      });
    },
  };
  // Destructo Disc: a spinning ring of ki that cuts through everything in a line.
  SKILLS.db_disc = {
    cast(u, W, T, d, s) {
      const tgt0 = bestLine(u, W, (s.range || 420) + 40, 14) || T;
      fx(W, { kind: 'db_discup', u, life: (s.lock || 0.9) * 0.55, max: (s.lock || 0.9) * 0.55, size: s.size || 1 });
      SFX.play('db_disc');
      later(W, (s.lock || 0.9) * 0.55, () => {
        if (!stillCasting(u, s)) return;
        const tgt = alive(tgt0) ? tgt0 : nearestEnemy(u, W.units);
        if (!tgt) return;
        const c = u.body.pts[J.CHEST], from = { x: c.x + u.fx * 12 * u.S, y: c.y + 3 * u.S, z: c.z + u.fz * 12 * u.S };
        const v = aim(from, tgt.body.pts[J.CHEST], PROJ.db_disc.speed, 0, false);
        for (let i = 0; i < (s.n || 1); i++) {
          const a = (i - ((s.n || 1) - 1) / 2) * 0.12, cc = dcos(a), sn = dsin(a);
          const p = spawnProj(W, 'db_disc', from, { x: v.x * cc - v.z * sn, y: v.y, z: v.x * sn + v.z * cc }, u);
          p.dmg = s.dmg; p.knock = s.knock || 200; p.size = s.size || 1; p.color = s.color;
        }
        SFX.play('whoosh');
      });
    },
  };
  // Solar Flare: everyone in front who sees it is blinded.
  SKILLS.db_flare = {
    when: (u, W, T, d, s) => enemiesNear(u, W, u.P.x, u.P.z, s.r || 200).length >= (s.min2 || 1),
    cast(u, W, T, d, s) {
      later(W, s.at || 0.35, () => {
        if (!u.alive) return;
        for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 200)) {
          const v = dirTo(u, e);
          if (v.x * u.fx + v.z * u.fz < 0 && v.d > 40) continue;
          blind(e, W, s.dur || 2.4);
        }
        const h = u.body.pts[J.HEAD];
        W.flashes.push({ x: h.x, y: h.y, z: h.z, life: 0.7, max: 0.7, r: 200 });
        fx(W, { kind: 'db_flare', x: h.x, y: h.y, z: h.z, life: 0.6, max: 0.6 });
        SFX.play('db_flare');
      });
    },
  };
  // Tri-Beam (and the Neo Tri-Beam): the ground caves in under the target, and it costs Tien a piece of himself every time.
  SKILLS.db_tribeam = {};
  SKILLS.db_tribeam.cast = function (u, W, T, d, s) {
    const tgt0 = densest(u, W, (s.range || 360) + 40, s.r || 70) || T, n = s.n || 1;
    everyFrom(W, s.at || 0.4, s.gap || 0.6, n, i => {
      if (!u.alive || (i === 0 && !stillCasting(u, s))) return false;
      const tgt = alive(tgt0) ? tgt0 : alive(T) ? T : null;
      if (!tgt) return false;
      const x = tgt.P.x, z = tgt.P.z, R0 = s.r || 70;
      for (const e of enemiesNear(u, W, x, z, R0)) {
        hurt(e, s.dmg * boostOf(u), 0, -300, 0, null, W, u, BLAST);
        if (e.alive && !e.t.steadfast && !e.t.colossal) { e.stun = Math.max(e.stun, s.pin || 0.7); e.act = 'idle'; }
      }
      u.hp = Math.max(1, u.hp - u.t.hp * (s.cost || 0.1));
      if (n > 1) callout(W, u, i === n - 1 ? 'HAAAAA!!' : 'NEO TRI-BEAM!', '#ffe14a');
      const g = groundH(x, z);
      fx(W, { kind: 'db_tri', x, y: g, z, r: R0, life: 0.7, max: 0.7 });
      W.flashes.push({ x, y: g + 20, z, life: 0.4, max: 0.4, r: R0 * 1.4, bolt: true });
      puff(W, x, g + 4, z, 14, '#d8cdb8', 140, 9);
      W.shake = Math.max(W.shake, 9);
      SFX.play('boom');
    });
  };
  // Summons: Nappa's Saibamen, the Cell Juniors, Tien's Multi-Form.
  SKILLS.db_summon = {
    when: (u, W, T, d, s) => owned(u, W, s.unit) < (s.max || 6),
    cast(u, W, T, d, s) {
      const room = (s.max || 6) - owned(u, W, s.unit);
      later(W, s.delay || 0.3, () => {
        if (!u.alive) return;
        for (let i = 0; i < Math.min(s.n || 3, room); i++) {
          const a = (i / (s.n || 3)) * TAU + R() * 0.6, r = (s.dist || 30) + R() * 16;
          const n = spawnUnit(W, s.unit, clampX(u.P.x + dcos(a) * r + u.fx * 20), clampZ(u.P.z + dsin(a) * r), u);
          if (s.life) n.dbLife = s.life + R();
          if (s.inspire) n.inspired = s.inspire;
          puff(W, n.P.x, groundH(n.P.x, n.P.z) + 6, n.P.z, 6, s.smoke || '#8a6a45', 60, 5);
        }
        SFX.play(s.sound || 'dig');
      });
    },
  };
  // Telekinesis (Chiaotzu, Guldo): held fast where they stand.
  SKILLS.db_freeze = {
    when: (u, W, T) => alive(T) && !T.t.colossal && !(T.frozen > 0),
    cast(u, W, T, d, s) {
      later(W, 0.25, () => {
        if (!u.alive || !alive(T)) return;
        T.frozen = Math.max(T.frozen, s.dur || 2.2);
        fx(W, { kind: 'db_psy', T, color: s.color || '#9fe8ff', life: s.dur || 2.2, max: s.dur || 2.2 });
        if (s.dmg) hurt(T, s.dmg, 0, 0, 0, null, W, u);
        SFX.play('db_psy');
      });
    },
  };
  // Guldo holds his breath and time stops for everyone around him. He gets a few free blows in, then has to gasp for air.
  SKILLS.db_timefreeze = {
    when: (u, W, T, d, s) => enemiesNear(u, W, u.P.x, u.P.z, s.r || 230).length >= (s.min2 || 1),
    cast(u, W, T, d, s) {
      const R0 = s.r || 230, dur = s.dur || 2;
      const list = enemiesNear(u, W, u.P.x, u.P.z, R0).filter(e => !e.t.colossal);
      for (const e of list) e.frozen = Math.max(e.frozen, dur);
      fx(W, { kind: 'db_timestop', x: u.P.x, z: u.P.z, r: R0, life: dur, max: dur });
      everyFrom(W, 0.3, 0.4, Math.floor((dur - 0.3) / 0.4), () => {
        if (!u.alive) return false;
        let e = null, bd = Infinity;
        for (const o of list) { if (!o.alive) continue; const dd = (o.P.x - u.P.x) ** 2 + (o.P.z - u.P.z) ** 2; if (dd < bd) { bd = dd; e = o; } }
        if (!e) return false;
        const v = dirTo(e, u);
        blink(u, W, e.P.x + v.x * (16 + e.r), e.P.z + v.z * (16 + e.r), '#9be84a');
        const w = dirTo(u, e);
        u.fx = w.x; u.fz = w.z;
        hurt(e, s.dmg, w.x * 300, 100, w.z * 300, null, W, u);
        SFX.play('hit');
      });
      later(W, dur, () => { if (!u.alive) return; u.daze = Math.max(u.daze, s.gasp || 1.2); callout(W, u, '*GASP* *GASP*', '#9be84a'); });
      SFX.play('db_timestop');
    },
  };
  // Ginyu's Body Change: his battered body for the strongest one in reach. Whoever he swaps with fights for the other side,
  // and Ginyu can't make the new body do anything clever.
  const bcTarget = (u, W, s) => {
    let best = null, bs = -Infinity;
    for (const e of W.units) {
      if (e.team === u.team || !targetable(e) || e.t.colossal || e.owner || e.key === 'db_candy' || e.dbGinyu || e.frozen > 0) continue;
      const d = Math.sqrt((e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2);
      if (d > (s.range || 320) || e.t.cost < (s.worth || 500)) continue;
      const sc = e.t.cost * (0.4 + e.hp / e.t.hp);
      if (sc > bs) { bs = sc; best = e; }
    }
    return best;
  };
  SKILLS.db_bodychange = {
    when: (u, W, T, d, s) => !u.dbSwapped && !!bcTarget(u, W, s),
    cast(u, W, T, d, s) {
      const e = bcTarget(u, W, s), lock = s.lock || 1.2;
      e.frozen = Math.max(e.frozen, lock);
      fx(W, { kind: 'db_bodychange', u, T: e, life: lock, max: lock });
      later(W, lock * 0.85, () => {
        if (!stillCasting(u, s) || !e.alive) { e.frozen = 0; return; }
        const ha = u.home;
        u.home = u.team = e.home; e.home = e.team = ha;
        for (const x of [u, e]) Object.assign(x, { target: null, retarget: 0, charm: 0, act: 'idle', casting: 0, castSk: null, frozen: 0, fx: -x.fx, fz: -x.fz });
        e.dbGinyu = true; e.silenced = 1e9; u.dbSwapped = true;
        const a = u.body.pts[J.CHEST], b = e.body.pts[J.CHEST];
        glowBits(W, a.x, a.y, a.z, 14, ['#c88aff', '#ffe14a'], 70, 3);
        glowBits(W, b.x, b.y, b.z, 14, ['#c88aff', '#ffe14a'], 70, 3);
        callout(W, e, 'HEH HEH! THIS BODY IS MINE!', '#c88aff', true);
        later(W, 0.8, () => { if (u.alive) callout(W, u, 'MY BODY!?', '#ffe14a'); });
        SFX.play('db_swap');
      });
    },
  };
  // Master Roshi's Evil Containment Wave: a whirlwind that stuffs the enemy into a rice cooker. It nearly kills him too.
  const sealTarget = (u, W, s) => {
    let best = null, bs = -Infinity;
    for (const e of W.units) {
      if (e.team === u.team || !targetable(e) || e.t.colossal || e.key === 'db_candy' || e.hp > (s.max || 650)) continue;
      const d = Math.sqrt((e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2);
      if (d > (s.range || 230)) continue;
      const sc = e.t.cost + e.hp * 0.2;
      if (sc > bs) { bs = sc; best = e; }
    }
    return best && best.t.cost >= (s.worth || 300) ? best : null;
  };
  SKILLS.db_seal = {
    when: (u, W, T, d, s) => !!sealTarget(u, W, s),
    cast(u, W, T, d, s) {
      const e = sealTarget(u, W, s), lock = s.lock || 1.6;
      e.frozen = Math.max(e.frozen, lock);
      fx(W, { kind: 'db_mafuba', u, T: e, life: lock, max: lock });
      SFX.play('whoosh');
      later(W, lock * 0.85, () => {
        if (!stillCasting(u, s) || !e.alive) { e.frozen = 0; return; }
        const c = e.body.pts[J.CHEST];
        glowBits(W, c.x, c.y, c.z, 20, ['#7fe08a', '#ffffff'], 90, 3);
        e.vanished = true; e.frozen = 0;
        kill(e, W, u);
        fx(W, { kind: 'db_jar', x: u.P.x + u.fx * 18, z: u.P.z + u.fz * 18, life: 400, max: 400 });
        u.hp = Math.max(1, u.hp * (s.left || 0.25));
        callout(W, u, 'EVIL CONTAINMENT WAVE!', '#7fe08a', true);
        SFX.play('db_seal');
      });
    },
  };
  // Senzu beans: one heals an ally completely. Yajirobe only has a few.
  const senzuTarget = (u, W, s) => {
    let best = null, bs = 0;
    for (const a of W.units) {
      if (!a.alive || a.team !== u.team || a.key === 'db_candy' || a.hp > a.t.hp * (s.below || 0.4)) continue;
      const d = Math.sqrt((a.P.x - u.P.x) ** 2 + (a.P.z - u.P.z) ** 2);
      if (d > (s.r || 450)) continue;
      const sc = (1 - a.hp / a.t.hp) * Math.sqrt(a.t.cost + 50);
      if (sc > bs) { bs = sc; best = a; }
    }
    return best;
  };
  SKILLS.db_senzu = {
    when: (u, W, T, d, s) => (u.dbBeans == null ? s.n || 3 : u.dbBeans) > 0 && !!senzuTarget(u, W, s),
    cast(u, W, T, d, s) {
      if (u.dbBeans == null) u.dbBeans = s.n || 3;
      u.dbBeans--;
      const a = senzuTarget(u, W, s);
      if (a !== u) fx(W, { kind: 'db_bean', u, a, life: 0.5, max: 0.5 });
      later(W, a === u ? 0.3 : 0.5, () => {
        if (!a.alive) return;
        a.hp = a.t.hp; a.stun = 0; a.recover = 1;
        const c = a.body.pts[J.CHEST];
        glowBits(W, c.x, c.y, c.z, 16, ['#7fe08a', '#ffffff', '#ffe14a'], 70, 3);
        W.flashes.push({ x: c.x, y: c.y, z: c.z, life: 0.4, max: 0.4, r: 40, heal: true });
        callout(W, a, a === u ? '*crunch* *crunch*' : 'SENZU BEAN!', '#7fe08a');
        SFX.play('chime');
      });
    },
  };
  // Yajirobe sneaks round behind a Great Ape and cuts off its tail.
  SKILLS.db_tailcut = {
    when: (u, W, T) => alive(T) && !!T.t.ape,
    cast(u, W, T, d, s) {
      const back = 16 * T.S;
      blink(u, W, T.P.x - T.fx * back, T.P.z - T.fz * back, '#e8eef4');
      const v = dirTo(u, T);
      u.fx = v.x; u.fz = v.z;
      later(W, 0.25, () => {
        if (!u.alive || !T.alive || !T.t.ape) return;
        hurt(T, s.dmg || 60, 0, 0, 0, null, W, u, PIERCE);
        fx(W, { kind: 'db_slash', x: u.P.x + u.fx * 20, y: groundH(u.P.x, u.P.z) + 20, z: u.P.z + u.fz * 20, fx: u.fx, fz: u.fz, life: 0.4, max: 0.4 });
        tailCut(T, W);
        SFX.play('hit');
      });
    },
  };
  // Bulma's Dragon Radar: she finds the seven Dragon Balls one at a time...
  SKILLS.db_radar = {
    when: u => (u.dbBalls || 0) < 7 && !u.dbWished,
    cast(u, W) {
      u.dbBalls = (u.dbBalls || 0) + 1;
      const c = u.body.pts[J.CHEST];
      glowBits(W, c.x, c.y, c.z, 6, ['#ffb347', '#ffe14a'], 40, 2.5);
      if (u.dbBalls === 7) callout(W, u, 'ALL SEVEN!', '#ffb347');
      else callout(W, u, `${u.dbBalls} STAR BALL!`, '#ffb347');
      SFX.play('db_scouter');
    },
  };
  // ...and with all seven, she summons the Eternal Dragon, who brings back everyone her side has lost.
  const fallen = (u, W) => W.units.filter(e => !e.alive && e.home === u.home && e !== u && !e.owner && !(e.rehireT > 0));
  SKILLS.db_wish = {
    when: (u, W) => (u.dbBalls || 0) >= 7 && !u.dbWished && fallen(u, W).length >= 2,
    cast(u, W, T, d, s) {
      u.dbWished = true;
      const lock = s.lock || 4;
      fx(W, { kind: 'db_shenron', x: u.P.x - u.fx * 60, z: u.P.z, life: lock + 1.5, max: lock + 1.5 });
      W.shake = Math.max(W.shake, 10);
      SFX.play('db_dragon');
      later(W, lock * 0.7, () => {
        if (!u.alive) return;
        const list = fallen(u, W);
        for (const e of list) revive(e, W, s.frac || 0.5);
        u.dbBalls = 0;
        callout(W, u, 'YOUR WISH HAS BEEN GRANTED.', '#7fe08a', true);
        SFX.play('chime');
      });
    },
  };
  // Majin Buu's Candy Beam.
  // Anyone worn down far enough (the big ones have to be beaten up first).
  const candyOk = e => targetable(e) && !e.t.colossal && e.key !== 'db_candy' && e.key !== 'db_satan' && e.hp <= 300 && !e.t.boss;
  SKILLS.db_candybeam = {
    when: (u, W, T, d, s) => W.units.some(e => e.team !== u.team && candyOk(e) && (e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2 < (s.range || 320) ** 2),
    cast(u, W, T, d, s) {
      let e = alive(T) && candyOk(T) ? T : null;
      if (!e) {
        let bd = Infinity;
        for (const o of W.units) {
          if (o.team === u.team || !candyOk(o)) continue;
          const dd = (o.P.x - u.P.x) ** 2 + (o.P.z - u.P.z) ** 2;
          if (dd < bd && dd < (s.range || 320) ** 2) { bd = dd; e = o; }
        }
      }
      if (!e) return;
      fx(W, { kind: 'db_candybeam', u, T: e, life: 0.6, max: 0.6 });
      SFX.play('zap');
      later(W, 0.35, () => {
        if (!u.alive || !e.alive) return;
        if (hurt(e, 0, 0, 0, 0, u.P, W, u) === DODGED) return;
        toCandy(e, W);
        callout(W, u, 'TURN INTO CANDY!', '#ff7ab0');
        u.target = e; u.retarget = 3;
      });
    },
  };
  // Death Ball, Spirit Ball... and the generic thrown energy ball is db_shoot.
  SKILLS.db_deathball = {
    cast(u, W, T, d, s) {
      fx(W, { kind: 'db_dball', u, life: (s.lock || 2) * 0.8, max: (s.lock || 2) * 0.8 });
      SFX.play('db_charge');
      later(W, (s.lock || 2) * 0.8, () => {
        if (!u.alive) return;
        const tgt = densest(u, W, 700, 120) || (alive(T) ? T : nearestEnemy(u, W.units));
        if (!tgt) return;
        const h = u.body.pts[J.HEAD], from = { x: h.x, y: h.y + 40 * u.S, z: h.z };
        const p = spawnProj(W, 'db_deathball', from, aim(from, { x: tgt.P.x, y: groundH(tgt.P.x, tgt.P.z), z: tgt.P.z }, PROJ.db_deathball.speed, 0, false), u);
        p.dmg = s.dmg; p.knock = 1200; p.R0 = s.r || 150; p.flags = PIERCE; p.color = '#ff7a3a';
        callout(W, u, 'DEATH BALL!', '#ff9ae8', true);
        SFX.play('whoosh');
      });
    },
  };
  // An explosion all round the caster (Nappa's Bomber DX, Recoome's Ultra Fighting Bomber, Cell's self-destruct).
  SKILLS.db_nova = {
    cast(u, W, T, d, s) {
      fx(W, { kind: 'db_aura', u, color: s.color || '#ffe14a', life: s.lock || 1, max: s.lock || 1, big: true });
      later(W, (s.lock || 1) * (s.at || 0.8), () => {
        if (s.interrupt ? !stillCasting(u, s) : !u.alive) { if (u.alive && s.fizzle) callout(W, u, s.fizzle, '#ffb347'); return; }
        const c = u.body.pts[J.CHEST];
        if (s.call2) callout(W, u, s.call2, s.color, true);
        explode(W, c.x, c.y, c.z, s.dmg * boostOf(u), s.knock || 1000, s.r || 110, u, 0, true);
        fx(W, { kind: 'db_burst', x: c.x, y: c.y, z: c.z, r: (s.r || 110) * 1.2, life: 0.7, max: 0.7, color: s.color || '#ffe14a' });
        W.shake = Math.max(W.shake, 14);
      });
    },
  };
  // Nappa's Giant Storm: two fingers up, and the ground under the target erupts.
  SKILLS.db_erupt = {
    cast(u, W, T, d, s) {
      const tgt = densest(u, W, (s.range || 380) + 40, s.r || 80) || T, x = tgt.P.x, z = tgt.P.z;
      fx(W, { kind: 'db_mark', x, z, r: s.r || 80, life: s.at || 0.5, max: s.at || 0.5 });
      later(W, s.at || 0.5, () => {
        if (!u.alive) return;
        const R0 = s.r || 80, g = groundH(x, z);
        for (const e of enemiesNear(u, W, x, z, R0)) shove(e, x, z, 300, s.knock || 900, W, u, s.dmg * boostOf(u), BLAST);
        fx(W, { kind: 'db_pillar', x, y: g, z, r: R0, life: 0.8, max: 0.8 });
        W.flashes.push({ x, y: g + 30, z, life: 0.4, max: 0.4, r: R0 * 1.5 });
        puff(W, x, g + 4, z, 20, '#c8b48a', 180, 10);
        W.shake = Math.max(W.shake, 10);
        SFX.play('boom');
      });
    },
  };
  // Hellzone Grenade.
  SKILLS.db_hellzone = {
    cast(u, W, T, d, s) {
      const n = s.n || 8, R0 = s.r || 70, tgt = T;
      const balls = [];
      for (let i = 0; i < n; i++) later(W, 0.1 + i * 0.07, () => {
        if (!u.alive || !alive(tgt)) return;
        const a = i / n * TAU + R() * 0.3, c = tgt.body.pts[J.CHEST];
        const p = spawnProj(W, 'db_hz', { x: c.x + dcos(a) * R0, y: c.y + RR(-10, 30), z: clampZ(c.z + dsin(a) * R0) }, { x: 0, y: 0, z: 0 }, u);
        p.dmg = s.dmg; p.knock = 0; p.life = 2.5;
        balls.push(p);
        SFX.play('db_ki');
      });
      later(W, 0.25 + n * 0.07 + 0.5, () => {
        if (!u.alive) return;
        callout(W, u, 'HELLZONE GRENADE!', '#ffe14a');
        for (const p of balls) {
          if (p.dead) continue;
          const c = alive(tgt) ? tgt.body.pts[J.CHEST] : { x: p.x, y: 0, z: p.z };
          const dx = c.x - p.x, dy = c.y - p.y, dz = c.z - p.z, L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
          p.vx = dx / L * 640; p.vy = dy / L * 640; p.vz = dz / L * 640;
        }
        SFX.play('whoosh');
      });
    },
  };
  // Piccolo's arm stretches out, grabs someone and reels them in.
  SKILLS.db_stretch = {
    when: (u, W, T) => alive(T) && !T.t.colossal && T.mass < 6,
    cast(u, W, T, d, s) {
      fx(W, { kind: 'db_stretch', u, T, life: 0.6, max: 0.6 });
      later(W, 0.25, () => {
        if (!u.alive || !alive(T)) return;
        const v = dirTo(T, u), sp = Math.min(900, v.d * 2.2);
        launch(T, v.x * sp, 220, v.z * sp);
        hurt(T, s.dmg, 0, 0, 0, null, W, u);
        if (T.alive) { T.stun = Math.max(T.stun, 0.8); T.act = 'idle'; T.casting = 0; }
        SFX.play('whoosh');
      });
    },
  };
  // Regeneration (Piccolo regrows an arm; Cell from a single cell).
  SKILLS.db_regen = {
    cast(u, W, T, d, s) {
      later(W, (s.lock || 0.8) * 0.6, () => {
        if (!u.alive) return;
        u.hp = Math.min(u.t.hp, u.hp + u.t.hp * (s.heal || 0.4));
        const c = u.body.pts[J.CHEST];
        glowBits(W, c.x, c.y, c.z, 14, ['#7fe08a', '#c9ffd0'], 60, 3);
        puff(W, c.x, c.y, c.z, 8, '#9fd88a', 60, 5);
        SFX.play('slurp');
      });
    },
  };
  // Turn tail (Jeice going for the Captain, Mr. Satan's stomach ache): runs, catching his breath.
  SKILLS.db_flee = { cast(u) { u.flee = Math.max(u.flee, 3); u.act = 'idle'; SFX.play('whoosh'); } };
  // The Ginyu Force's poses: a long, ridiculous routine, and then they fight all the harder for it.
  SKILLS.db_pose = {
    cast(u, W, T, d, s) {
      SFX.play('db_pose');
      later(W, s.lock || 2.2, () => {
        if (!u.alive) return;
        u.inspired = Math.max(u.inspired, s.dur || 6);
        if (u.key === 'db_ginyu') {
          const crew = alliesNear(u, W, u.P.x, u.P.z, 500).filter(a => a.t.ginyu);
          if (crew.length >= 2) {
            callout(W, u, 'WE ARE... THE GINYU FORCE!', '#c88aff', true);
            for (const a of crew) a.inspired = Math.max(a.inspired, s.dur || 6);
            const c = u.body.pts[J.CHEST];
            glowBits(W, c.x, c.y + 20, c.z, 24, ['#c88aff', '#ffe14a', '#ffffff'], 120, 3.5);
          }
        }
      });
    },
  };
  // Android 16's bear hug, and his self-destruct... which doesn't happen.
  SKILLS.db_hug = {
    when: (u, W, T, d) => alive(T) && !T.t.colossal && d < 70 + T.r,
    cast(u, W, T, d, s) {
      const dur = s.dur || 2.4;
      T.frozen = Math.max(T.frozen, dur);
      every(W, 0.4, Math.floor(dur / 0.4), i => {
        if (!stillCasting(u, s) || !T.alive) { T.frozen = 0; return false; }
        hurt(T, s.dmg, 0, 0, 0, null, W, u, PIERCE);
        const c = T.body.pts[J.CHEST];
        sparks(W, c.x, c.y, c.z, 4);
        SFX.play('thud');
      });
      later(W, dur * 0.5, () => { if (u.alive) callout(W, u, 'SELF-DESTRUCT...', '#ff5f5f'); });
      later(W, dur, () => { if (u.alive) callout(W, u, '...MY BOMB WAS REMOVED.', '#c8c0b0'); });
    },
  };
  // Frieza's telekinesis: up in the air, then down hard.
  SKILLS.db_lift = {
    when: (u, W, T) => alive(T) && !T.t.colossal && T.mass < 8,
    cast(u, W, T, d, s) {
      launch(T, 0, 520, 0);
      T.stun = Math.max(T.stun, 1.4); T.act = 'idle'; T.casting = 0;
      fx(W, { kind: 'db_psy', T, color: s.color || '#ff9ae8', life: 0.8, max: 0.8 });
      SFX.play('db_psy');
      later(W, 0.6, () => {
        if (!alive(T)) return;
        launch(T, 0, -900, 0);
        hurt(T, s.dmg, 0, -200, 0, null, W, u);
        SFX.play('thud');
      });
    },
  };
  // Saibamen and Chiaotzu: fly at the enemy, cling to its back, then blow up.
  const latchTarget = (u, W, T, s) => {
    if (!s.rich) return alive(T) && !T.t.colossal ? T : null;
    let best = null;
    for (const e of W.units) {
      if (e.team === u.team || !targetable(e) || e.t.colossal || e.key === 'db_candy') continue;
      if ((e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2 > (s.range || 300) ** 2) continue;
      if (!best || e.t.cost > best.t.cost) best = e;
    }
    return best;
  };
  SKILLS.db_latch = {
    when: (u, W, T, d, s) => {
      if (u.dbLatch) return false;
      const e = latchTarget(u, W, T, s);
      return !!e && (u.hp < u.t.hp * (s.hp2 || 0.5) || e.t.cost >= (s.worth || 300));
    },
    cast(u, W, T, d, s) {
      u.dbLatch = { T: latchTarget(u, W, T, s), t: s.delay || 1.1, dmg: s.dmg, r: s.r || 40, boom: s.boom, on: false };
      u.casting = (s.delay || 1.1) + 0.8;
      SFX.play('db_latch');
    },
  };
  function latchStep(u, W) {
    const L = u.dbLatch, T = L.T;
    if (!T.alive || !u.alive || T.burrow) { u.dbLatch = null; u.casting = 0; return; }
    const c = T.body.pts[J.CHEST], my = u.body.pts[J.CHEST];
    const dx = c.x - T.fx * 10 * T.S - my.x, dy = c.y + 2 * T.S - my.y, dz = c.z - T.fz * 10 * T.S - my.z;
    // Fly in (fast), then hang on.
    const k = L.on ? 1 : Math.min(1, 9 / (Math.sqrt(dx * dx + dz * dz) || 1));
    if (k >= 1) L.on = true;
    for (const q of u.body.pts) { q.x += dx * k; q.y += dy * k; q.z += dz * k; q.px = q.x; q.py = q.y; q.pz = q.z; }
    u.fx = T.fx; u.fz = T.fz; u.casting = Math.max(u.casting, DT * 3); u.castPose = 'db_hug'; u.anchored = false;
    if (!L.on || (L.t -= DT) > 0) return;
    u.dbLatch = null;
    if (L.boom) callout(W, u, L.boom, '#ffe14a');
    hurt(T, L.dmg, 0, 200, 0, null, W, u, PIERCE | BLAST);
    explode(W, c.x, c.y, c.z, L.dmg * 0.25, 500, L.r, u, 0, true);
    u.vanished = true;
    kill(u, W, null);
  }
  // Cell's last resort: he swells up like a balloon and, if nobody stops him, takes everyone with him.
  // Goku won't let that happen: he Instant Transmissions Cell away and dies with him. (Cell comes back anyway.)
  SKILLS.db_inflate = {
    cast(u, W, T, d, s) {
      const lock = s.lock || 3.2;
      u.dbInflate = { t: 0, lock };
      callout(W, u, 'I\'LL TAKE YOU ALL WITH ME!', '#ffb347', true);
      const goku = W.units.find(e => e.alive && e.team !== u.team && (e.key === 'db_goku' || e.key === 'db_gokussj') && !(e.frozen > 0) && e.stun <= 0 && !e.dbLatch);
      if (goku) {
        later(W, 1.0, () => {
          if (!u.alive || !goku.alive || !u.dbInflate) return;
          callout(W, goku, 'GOODBYE, EVERYONE.', '#ffe14a', true);
          fx(W, { kind: 'db_it', x: goku.P.x, y: goku.body.pts[J.CHEST].y, z: goku.P.z, life: 0.35, max: 0.35 });
          moveBody(goku, clampX(u.P.x - u.fx * 26 * u.S) - goku.P.x, clampZ(u.P.z) - goku.P.z);
          goku.casting = 2; goku.castSk = null; goku.castPose = 'db_flare';
          SFX.play('db_teleport');
          later(W, 0.7, () => {
            if (!u.alive || !u.dbInflate) return;
            for (const x of [goku, u]) fx(W, { kind: 'db_it', x: x.P.x, y: x.body.pts[J.CHEST].y, z: x.P.z, life: 0.5, max: 0.5 });
            if (goku.alive) { goku.vanished = true; kill(goku, W, null); }
            u.dbInflate = null;
            goAway(u, W, s.away || 3);
            SFX.play('db_teleport');
          });
        });
      }
      later(W, lock, () => {
        if (!u.alive || !u.dbInflate) return;
        u.dbInflate = null;
        const c = u.body.pts[J.CHEST];
        u.burrow = true;   // out of his own blast
        explode(W, c.x, c.y, c.z, s.dmg || 380, 1400, s.r || 220, u, 0, false);
        fx(W, { kind: 'db_burst', x: c.x, y: c.y, z: c.z, r: (s.r || 220) * 1.3, life: 1.2, max: 1.2, color: '#ffe14a' });
        W.shake = Math.max(W.shake, 30);
        goAway(u, W, s.away || 2.5);
        SFX.play('boom'); SFX.play('boom');
      });
    },
  };
  function goAway(u, W, t) {
    u.dbAway = t; u.dbBack = { x: u.P.x, z: u.P.z };
    u.burrow = true; u.vanished = true; u.hidden = true; u.casting = t + 1; u.castSk = null;
  }

  // ---------- ongoing effects ----------
  const DTICKS = {};
  TICKS.db = (u, W, active, T) => {
    TICKS.aot(u, W, active, T);
    if (!active || !u.alive) return;
    if (u.dbLatch) latchStep(u, W);
    if (!u.alive) return;
    if (u.dbKaio > 0) { u.dbKaio -= DT; u.hp = Math.max(u.t.hp * 0.08, u.hp - u.t.hp * 0.022 * DT); }
    if (u.dbInflate) { u.dbInflate.t += DT; u.casting = Math.max(u.casting, DT * 3); u.castPose = 'roar'; u.stun = 0; }
    if (u.dbLife != null && (u.dbLife -= DT) <= 0) {
      const c = u.body.pts[J.CHEST];
      puff(W, c.x, c.y, c.z, 10, '#f4f4f4', 60, 6);
      u.vanished = true; kill(u, W, null);
      return;
    }
    if (u.t.dtick && DTICKS[u.t.dtick]) DTICKS[u.t.dtick](u, W, T);
  };
  // Cell, away (exploded, or at King Kai's): back after a few seconds as Super Perfect Cell.
  DTICKS.cell = (u, W) => {
    if (!(u.dbAway > 0)) return;
    u.casting = Math.max(u.casting, DT * 3); u.stun = 0;
    if ((u.dbAway -= DT) > 0) return;
    const b = u.dbBack || { x: u.P.x, z: u.P.z };
    u.burrow = false; u.vanished = false; u.hidden = false; u.casting = 0;
    moveBody(u, b.x - u.P.x, b.z - u.P.z);
    becomeType(u, 'db_cell2', W);
    u.hp = u.t.hp * 0.7;
    const c = u.body.pts[J.CHEST];
    glowBits(W, c.x, c.y, c.z, 30, ['#ffe14a', '#ffffff', '#7fe08a'], 160, 4);
    W.flashes.push({ x: b.x, y: 30, z: b.z, life: 0.8, max: 0.8, r: 160, bolt: true });
    fx(W, { kind: 'db_burst', x: b.x, y: c.y, z: b.z, r: 90, life: 0.8, max: 0.8, color: '#ffe14a' });
    for (const e of enemiesNear(u, W, b.x, b.z, 90)) shove(e, b.x, b.z, 800, 400, W, u, 20);
    W.shake = Math.max(W.shake, 16);
    callout(W, u, 'DID YOU MISS ME?', '#7fe08a', true);
    SFX.play('db_powerup'); SFX.play('zap');
  };
  // Majin Buu: goes for candy first, and won't lay a finger on his friend Mr. Satan while anyone else is left.
  DTICKS.buu = (u, W, T) => {
    if (T && T.alive && T.key === 'db_satan') {
      let best = null, bd = Infinity;
      for (const e of W.units) {
        if (!e.alive || e.team === u.team || e.burrow || e.hidden || e.key === 'db_satan') continue;
        const d2 = (e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2;
        if (d2 < bd) { bd = d2; best = e; }
      }
      if (best) { u.target = best; u.retarget = 1; }
    }
    if ((u.dbSnack = (u.dbSnack || 0) - DT) <= 0) {
      u.dbSnack = 0.5;
      for (const e of W.units) {
        if (!e.alive || e.key !== 'db_candy' || e.team === u.team) continue;
        if ((e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2 < 260 * 260) { u.target = e; u.retarget = 1.5; break; }
      }
    }
  };
  // Mr. Satan: every time his side beats someone, he was the one who did it. The crowd goes wild.
  const BRAGS = ['THAT WAS ALL ME!', 'DID YOU SEE THAT?!', 'ANOTHER ONE FOR THE CHAMP!', 'IT WAS A TRICK!', 'HA HA HA HA!', 'I\'M THE WORLD CHAMPION!', 'TOO EASY!'];
  DTICKS.satan = (u, W) => {
    let k = 0;
    for (const e of W.units) if (e.home === u.home && e !== u) k += e.kills;
    if (u.dbSeen == null) u.dbSeen = k;
    if ((u.dbBrag = (u.dbBrag || 0) - DT) > 0 || k <= u.dbSeen) return;
    const n = k - u.dbSeen;
    u.dbSeen = k; u.kills += n; u.dbBrag = 2.5;
    callout(W, u, BRAGS[Math.floor(R() * BRAGS.length)], '#ffe14a');
    for (const a of alliesNear(u, W, u.P.x, u.P.z, 260)) a.inspired = Math.max(a.inspired, 3);
    u.inspired = Math.max(u.inspired, 3);
    fx(W, { kind: 'db_cheer', u, life: 1.4, max: 1.4 });
    SFX.play('db_cheer');
  };
  // Bulma on her own (everyone else down): she keeps searching, and makes her wish if she can. Skills need someone
  // to aim at, and a support unit aims at her friends, so this does it for her.
  DTICKS.bulma = (u, W, T) => {
    if ((T && T.alive) || u.casting > 0 || u.stun > 0) return;
    if ((u.dbSolo = (u.dbSolo || 0) - DT) > 0) return;
    u.dbSolo = 1;
    for (const s of u.t.skills) {
      const def = SKILLS[s.id];
      if (!def.when(u, W, null, 0, s)) continue;
      if (s.id === 'db_radar' && (u.dbSoloR = (u.dbSoloR || 0) + 1) % 5) continue;
      u.casting = s.lock; u.castT = 0; u.castSk = s; u.castPose = s.pose;
      if (s.call) callout(W, u, s.call, s.color);
      def.cast(u, W, null, 0, s);
      return;
    }
  };
  // Gohan's hidden power: when enough of his friends fall around him, he snaps.
  DTICKS.gohan = (u, W) => {
    if (u.dbLost0 == null) u.dbLost0 = W.lost[u.home];
    if (u.key !== 'db_gohan' || u.dbSnapped || W.lost[u.home] - u.dbLost0 < 3) return;
    u.dbSnapped = true;
    callout(W, u, 'STOP IT...', '#ffe14a');
    later(W, 0.8, () => ascend(u, W, 'db_gohan2', { heal: 0.3, call: 'SUPER SAIYAN 2!', color: '#ffe14a', glow: ['#ffe14a', '#9fe8ff', '#ffffff'] }));
  };

  // ---------- hooks ----------
  // Master Roshi's turtle shell: blows from behind mostly bounce off it.
  HURT_HOOKS.db_shell = (e, dmg, from) => {
    if (!from) return dmg;
    const dx = from.x - e.P.x, dz = from.z - e.P.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    return (dx * e.fx + dz * e.fz) / d < -0.3 ? dmg * 0.4 : dmg;
  };
  // Majin Buu is rubber: everything does a bit less, and Mr. Satan's punches do nothing at all (he plays along).
  HURT_HOOKS.db_buu = (e, dmg, from, W, src) => {
    if (src && src.key === 'db_satan') {
      if (R() < 0.3) callout(W, e, 'OW! OW! YOU GOT BUU!', '#ff9ad0');
      return 0;
    }
    return dmg * 0.85;
  };
  // Goku goes Super Saiyan when Krillin dies.
  DEATHS.db_krillin = (e, W) => {
    for (const g of W.units) {
      if (!g.alive || g.home !== e.home || g.key !== 'db_goku') continue;
      if ((g.P.x - e.P.x) ** 2 + (g.P.z - e.P.z) ** 2 > 800 * 800) continue;
      callout(W, g, 'KRILLIN!!!', '#ffe14a', true);
      g.dbSsj = true;
      later(W, 0.9, () => ascend(g, W, 'db_gokussj', { heal: 0.25, call: 'SUPER SAIYAN!', color: '#ffe14a' }));
    }
  };
  // Gohan snaps when Android 16 is destroyed.
  DEATHS.db_a16 = (e, W) => {
    callout(W, e, 'GOHAN... LET IT GO.', '#9fe8a0');
    for (const g of W.units) {
      if (!g.alive || g.home !== e.home || g.key !== 'db_gohan' || g.dbSnapped) continue;
      g.dbSnapped = true;
      later(W, 1.2, () => ascend(g, W, 'db_gohan2', { heal: 0.35, call: 'SUPER SAIYAN 2!', color: '#ffe14a', glow: ['#ffe14a', '#9fe8ff', '#ffffff'] }));
    }
  };
  // Tien loses it when Chiaotzu goes.
  DEATHS.db_chiaotzu = (e, W) => {
    for (const t of W.units) {
      if (!t.alive || t.home !== e.home || t.key !== 'db_tien') continue;
      callout(W, t, 'CHIAOTZU!!', '#ffe14a', true);
      t.buff = Math.max(t.buff, 10);
      if (t.skT && t.t.skills) t.t.skills.forEach((s, i) => { if (s.id === 'db_tribeam' && t.skT[i] !== Infinity) t.skT[i] = 0; });
    }
  };
  // Tien's copies go when he does.
  DEATHS.db_tien = (e, W) => { for (const c of W.units) if (c.alive && c.owner === e && c.key === 'db_tienclone') { c.vanished = true; kill(c, W, null); } };
  // Yamcha leaves a crater.
  DEATHS.db_yamcha = (e, W) => {
    fx(W, { kind: 'db_crater', x: e.P.x, z: e.P.z, life: 400, max: 400 });
    puff(W, e.P.x, groundH(e.P.x, e.P.z) + 4, e.P.z, 14, '#c8b48a', 120, 9);
    for (const a of W.units) if (a.alive && a.home === e.home && a.key === 'db_krillin') { callout(W, a, 'YAMCHA!', '#ffb347'); break; }
  };
  // Majin Buu pulls himself back together once, unless something wiped him out completely.
  DEATHS.db_buu = (e, W) => {
    if (e.dbReformed || e.dbErasing || e.vanished) { if (e.dbErasing) callout(W, e, 'BUU... ERASED...', '#ff9ad0'); return; }
    e.dbReformed = true;
    const c = e.body.pts[J.CHEST];
    puff(W, c.x, c.y, c.z, 22, '#ff9ad0', 160, 9);
    callout(W, e, '...', '#ff9ad0');
    later(W, 3, () => {
      if (e.alive) return;
      revive(e, W, 0.45);
      callout(W, e, 'BUU IS BACK!', '#ff9ad0', true);
      SFX.play('slurp');
    });
  };
  // Candy gets eaten.
  DEATHS.db_candy = (e, W, src) => {
    const c = e.body.pts[J.CHEST];
    puff(W, c.x, c.y, c.z, 8, '#ffc2da', 50, 5);
    e.vanished = true;
    if (!src || src.key !== 'db_buu' || !src.alive) return;
    src.hp = Math.min(src.t.hp, src.hp + src.t.hp * 0.15);
    callout(W, src, 'MMM! CHOCOLATE!', '#ff9ad0');
    SFX.play('slurp');
  };
  DEATHS.db_frieza = (e, W) => callout(W, e, 'I... LOST... TO A MONKEY?!', '#ff9ae8', true);
  DEATHS.db_bulma = (e, W) => { if (e.dbBalls) callout(W, e, 'THE DRAGON BALLS!', '#ffb347'); e.dbBalls = 0; };
  DEATHS.db_vegeta = (e, W) => callout(W, e, 'KAKAROT...', '#9fb8ff');
  // The scouter: Vegeta reads the strongest enemy's power level. Nappa wants to know.
  STARTS.db_vegeta = (u, W) => {
    const e = strongestEnemy(u, W);
    if (!e) return;
    const pl = powerLevel(e), nappa = W.units.find(a => a.alive && a.home === u.home && a.key === 'db_nappa');
    if (nappa) callout(W, nappa, 'VEGETA! WHAT DOES THE SCOUTER SAY?', '#ffb347');
    later(W, nappa ? 1.6 : 0.3, () => {
      if (!u.alive) return;
      if (pl > 9000) { callout(W, u, 'IT\'S OVER 9000!!!', '#ff5f5f', true); u.dbScouterGone = true; const h = u.body.pts[J.HEAD]; sparks(W, h.x, h.y, h.z, 10); SFX.play('clank'); }
      else callout(W, u, `${fmtPL(pl)}. HMPH. TRASH.`, '#9fb8ff');
    });
    SFX.play('db_scouter');
  };
  STARTS.db_raditz = (u, W) => {
    const e = strongestEnemy(u, W);
    if (!e) return;
    callout(W, u, `POWER LEVEL... ${fmtPL(powerLevel(e))}.`, '#9fe8a0');
    SFX.play('db_scouter');
  };
  STARTS.db_nappa = (u, W) => {
    if (W.units.some(a => a.alive && a.home === u.home && a.key === 'db_vegeta')) return;
    callout(W, u, 'HAH! THESE GUYS ARE NOTHING!', '#ffb347');
  };
  STARTS.db_satan = (u, W) => callout(W, u, 'LEAVE IT TO THE CHAMP!', '#ffe14a');
  STARTS.db_cell = (u, W) => callout(W, u, 'LET THE CELL GAMES BEGIN!', '#7fe08a', true);
  STARTS.db_frieza = (u, W) => callout(W, u, 'I\'LL MAKE YOU SUFFER.', '#ff9ae8');
  STARTS.db_buu = (u, W) => callout(W, u, 'BUU IS GONNA EAT YOU!', '#ff9ad0');

  // ---------- units ----------
  const KAME = { id: 'db_beam', pose: 'db_kame', color: '#9fe8ff', call: 'KA-ME-HA-ME...', call2: 'HAAAAA!' };
  Object.assign(TYPES, {
    // ----- the Z Fighters -----
    db_goku: U({ name: 'Goku', cost: 2000, hp: 620, S: 1, speed: 90, reach: 34, dmg: 34, cd: 0.6, knock: 380, style: 'punch', hat: 'db_goku', dodge: 0.25, heavy: 1.3, buffDmg: 1.5, buffSpeed: 1.3,
      skills: [{ id: 'db_ascend', hp: 0.4, once: true, lock: 1.4, pose: 'db_power', into: 'db_gokussj', heal: 0.35, after: 'SUPER SAIYAN!', color: '#ffe14a', call: 'HAAAAAAARGH!' },
        Object.assign({}, KAME, { cd: 11, first: 4, range: 420, lock: 1.5, dmg: 105, width: 24, knock: 450, extra: 320, beamW: 1.1 }),
        { id: 'db_spiritbomb', once: true, first: 20, lock: 5, pose: 'raise', r: 700, dmg: 120, per: 5, max: 460, call: 'EVERYONE, LEND ME YOUR ENERGY!', color: '#9fe8ff' },
        { id: 'db_kaioken', hp: 0.8, cd: 22, first: 5, range: 300, lock: 0.5, pose: 'db_power', dur: 7, call: 'KAIO-KEN!', color: '#ff5f5f' },
        { id: 'db_teleport', cd: 10, first: 6, range: 650, min2: 160, lock: 0.4, pose: 'db_sbc', dmg: 45, knock: 700 }],
      blurb: 'Raised on Mount Paozu, trained by Roshi and King Kai. The Kamehameha (it needs a charge), Kaio-ken, Instant Transmission to whoever is hiding at the back, and once a battle a Spirit Bomb built from his friends\' energy. Hurt badly, or if Krillin dies, he goes Super Saiyan.' }),
    db_gokussj: U({ name: 'Goku (Super Saiyan)', cost: 0, hp: 680, S: 1, speed: 108, reach: 34, dmg: 46, cd: 0.5, knock: 480, style: 'punch', hat: 'db_goku', dodge: 0.3, heavy: 1.4, steadfast: true, ssj: true,
      skills: [Object.assign({}, KAME, { cd: 10, first: 2, range: 440, lock: 1.2, dmg: 135, width: 28, knock: 550, extra: 360, beamW: 1.4 }),
        { id: 'db_teleport', cd: 12, first: 5, range: 650, min2: 160, lock: 0.5, pose: 'db_sbc', beam: true, dmg: 100, call: 'INSTANT KAMEHAMEHA!', color: '#9fe8ff' },
        { id: 'db_rush', cd: 6, first: 1, range: 120, lock: 0.7, pose: 'db_flurry', n: 7, dmg: 12, knock: 800, color: '#ffe14a' }],
      blurb: 'The legendary Super Saiyan.' }),
    db_gohan: U({ name: 'Gohan', cost: 1600, hp: 540, S: 0.95, speed: 90, reach: 32, dmg: 30, cd: 0.55, knock: 360, style: 'punch', hat: 'db_gohan', dodge: 0.25, heavy: 1.2, ssj: true, dtick: 'gohan',
      skills: [{ id: 'db_ascend', hp: 0.35, once: true, lock: 1.4, pose: 'db_power', into: 'db_gohan2', heal: 0.35, after: 'SUPER SAIYAN 2!', color: '#ffe14a', call: 'I\'VE HAD ENOUGH!', glow: ['#ffe14a', '#9fe8ff', '#ffffff'] },
        { id: 'db_beam', cd: 9, first: 3, range: 400, lock: 1.1, pose: 'db_masenko', spot: 'hands', dmg: 85, width: 22, knock: 450, color: '#ffe14a', call: 'MASENKO...', call2: 'HA!' },
        { id: 'db_rush', cd: 7, first: 2, range: 200, lock: 0.7, pose: 'db_flurry', n: 6, dmg: 13, knock: 800, color: '#ffe14a' }],
      blurb: 'Goku\'s son, a Super Saiyan at the Cell Games, with more hidden power than anyone. Masenko and a flurry of kicks. When Android 16 is destroyed, or three of his friends fall, or he\'s nearly beaten, he snaps: Super Saiyan 2.' }),
    db_gohan2: U({ name: 'Gohan (Super Saiyan 2)', cost: 0, hp: 600, S: 0.95, speed: 112, reach: 32, dmg: 52, cd: 0.45, knock: 600, style: 'punch', hat: 'db_gohan', dodge: 0.35, heavy: 1.4, steadfast: true, ssj: 2,
      skills: [{ id: 'db_blitz', cd: 7, first: 0.5, range: 260, lock: 1, pose: 'db_flurry', r: 260, n: 6, dmg: 45, knock: 800, min2: 2, color: '#ffe14a', call: 'Hmph.' },
        Object.assign({}, KAME, { cd: 12, first: 3, range: 460, lock: 1.5, dmg: 200, width: 36, knock: 800, extra: 420, beamW: 1.9, call: 'FATHER-SON KAMEHAMEHA!', call2: 'HAAAAAAAAA!', big: true, shake: 18, flashR: 140 })],
      blurb: 'Super Saiyan 2.' }),
    db_piccolo: U({ name: 'Piccolo', cost: 1400, hp: 540, S: 1.1, speed: 72, reach: 40, dmg: 30, cd: 0.7, knock: 380, style: 'punch', hat: 'db_piccolo', heavy: 1.4, dodge: 0.15,
      skills: [{ id: 'db_beam', cd: 15, first: 5, range: 460, lock: 2.4, at: 0.8, pose: 'db_sbc', spot: 'finger', dmg: 240, width: 9, knock: 400, pierce: true, spiral: true, thin: true, extra: 500, color: '#ffe9a0', call: 'SPECIAL BEAM CANNON...', call2: 'FIRE!', beamW: 0.7 },
        { id: 'db_hellzone', cd: 13, first: 8, range: 380, min: 80, lock: 1.2, pose: 'db_bigbang', n: 8, r: 70, dmg: 22 },
        { id: 'db_stretch', cd: 8, first: 2, range: 280, min: 100, lock: 0.5, pose: 'point', dmg: 15 },
        { id: 'db_regen', hp: 0.35, once: true, lock: 0.8, pose: 'db_power', heal: 0.45, call: 'HMPH. I CAN REGROW AN ARM.', color: '#7fe08a' }],
      blurb: 'The Namekian, demon king turned Gohan\'s teacher. The Special Beam Cannon takes a long, long charge and pierces everything in line; arms that stretch out to drag people in, a Hellzone Grenade, and he regrows what he loses.' }),
    db_krillin: U({ name: 'Krillin', cost: 450, hp: 280, S: 0.85, speed: 82, reach: 28, dmg: 18, cd: 0.55, knock: 260, style: 'punch', hat: 'db_krillin', dodge: 0.2, onDeath: 'db_krillin',
      skills: [{ id: 'db_disc', cd: 8, first: 2, range: 420, lock: 0.9, pose: 'db_disc', dmg: 120, knock: 200, call: 'DESTRUCTO DISC!', color: '#ffe14a' },
        { id: 'db_flare', cd: 13, first: 5, range: 180, r: 200, dur: 2.2, min2: 2, lock: 0.5, pose: 'db_flare', call: 'SOLAR FLARE!', color: '#ffffff' },
        { id: 'db_shoot', cd: 7, first: 4, range: 360, lock: 0.7, pose: 'both', proj: 'db_ki', spot: 'hands', n: 6, fan: 0.08, gap: 0.06, dmg: 14, knock: 80, color: '#ffe9a0' }],
      blurb: 'Goku\'s best friend, and the strongest human (sometimes). The Destructo Disc cuts clean through a whole line, armour, Great Ape tails and all; the Solar Flare blinds everyone in front. If he dies, Goku snaps.' }, HUMAN),
    db_yamcha: U({ name: 'Yamcha', cost: 300, hp: 220, S: 1, speed: 80, reach: 32, dmg: 20, cd: 0.6, knock: 280, style: 'punch', hat: 'db_yamcha', dodge: 0.2, onDeath: 'db_yamcha',
      skills: [{ id: 'db_rush', cd: 7, first: 1.5, range: 160, lock: 0.8, pose: 'db_flurry', n: 6, dmg: 10, knock: 700, max: 160, call: 'WOLF FANG FIST!', color: '#9fe8ff' },
        { id: 'db_shoot', cd: 10, first: 4, range: 360, lock: 0.8, pose: 'point', proj: 'db_spiritball', spot: 'finger', n: 1, dmg: 28, knock: 200, bounces: 4, color: '#ffe9a0', call: 'SPIRIT BALL!' }],
      blurb: 'Former desert bandit. The Wolf Fang Fist, and a Spirit Ball he steers from one enemy into the next. Tends to end up face-down in a crater.' }, HUMAN),
    db_tien: U({ name: 'Tien', cost: 750, hp: 330, S: 1.05, speed: 74, reach: 34, dmg: 26, cd: 0.6, knock: 320, style: 'punch', hat: 'db_tien', dodge: 0.2, buffDmg: 1.4, onDeath: 'db_tien',
      skills: [{ id: 'db_tribeam', cd: 9, first: 3, range: 360, lock: 0.9, pose: 'db_tribeam', dmg: 55, r: 55, cost: 0.12, pin: 0.6, call: 'TRI-BEAM!', color: '#ffe14a' },
        { id: 'db_summon', once: true, first: 6, lock: 0.6, pose: 'db_power', unit: 'db_tienclone', n: 3, max: 3, dist: 26, life: 18, smoke: '#f4f4f4', sound: 'poof', call: 'MULTI-FORM!', color: '#ffe14a' },
        { id: 'db_tribeam', hp: 0.45, once: true, range: 360, lock: 3, pose: 'db_tribeam', n: 4, gap: 0.6, dmg: 35, r: 55, cost: 0.07, pin: 0.8, call: 'NEO TRI-BEAM!', color: '#ffe14a' }],
      blurb: 'Three eyes and the Crane School. The Tri-Beam caves the ground in under a crowd and pins them, but every one costs him his own health; Multi-Form splits him into four; and the Neo Tri-Beam, again and again, until he\'s nearly dead.' }, HUMAN),
    db_tienclone: U({ name: 'Tien (Multi-Form)', cost: 0, hp: 100, S: 1.05, speed: 74, reach: 32, dmg: 14, cd: 0.7, knock: 240, style: 'punch', hat: 'db_tien', poof: true,
      blurb: 'One quarter of Tien.' }, HUMAN),
    db_chiaotzu: U({ name: 'Chiaotzu', cost: 220, hp: 130, S: 0.7, speed: 70, fly: 16, range: 260, dmg: 12, cd: 1.3, knock: 60, style: 'cast', proj: 'db_ki', hat: 'db_chiaotzu', onDeath: 'db_chiaotzu',
      skills: [{ id: 'db_freeze', cd: 9, first: 2, range: 280, lock: 0.6, pose: 'db_flare', dur: 1.6, color: '#9fe8ff', call: 'Telekinesis!' },
        { id: 'db_latch', hp: 0.6, once: true, range: 300, lock: 0.3, pose: 'db_hug', rich: true, dmg: 200, delay: 1.3, r: 45, hp2: 0.6, worth: 0, boom: 'GOODBYE, TIEN.', call: 'GOT YOU!', color: '#ffe14a' }],
      blurb: 'Tien\'s little friend. Holds enemies frozen by telekinesis, and when it comes to it he clings to the biggest enemy\'s back and self-destructs.' }, HUMAN),
    db_roshi: U({ name: 'Master Roshi', cost: 600, hp: 260, S: 0.95, speed: 52, reach: 34, dmg: 22, cd: 0.8, knock: 360, style: 'chop', weapon: 'db_staff', hat: 'db_roshi', onHurt: 'db_shell', buffDmg: 1.8,
      skills: [{ id: 'db_seal', once: true, first: 3, range: 230, lock: 1.6, pose: 'db_wave', max: 650, worth: 300, left: 0.25, call: 'MAFUBA!', color: '#7fe08a' },
        { id: 'db_powerup', hp: 0.7, once: true, lock: 0.9, pose: 'db_flex', dur: 15, heal: 0.2, color: '#ffe14a', sound: 'roar', call: 'MAX POWER!' },
        Object.assign({}, KAME, { cd: 12, first: 6, range: 380, lock: 1.6, dmg: 110, width: 22, knock: 600 })],
      blurb: 'The Turtle Hermit, inventor of the Kamehameha. MAX POWER bulks him up; the Evil Containment Wave stuffs one worn-down enemy into a rice cooker for good, and nearly kills him. Blows from behind bounce off his shell.' }, HUMAN),
    db_yajirobe: U({ name: 'Yajirobe', cost: 400, hp: 320, S: 1, fat: 1.45, speed: 50, reach: 38, dmg: 36, cd: 1.2, knock: 380, style: 'chop', weapon: 'db_katana', hat: 'db_yajirobe', heavy: 1.4,
      skills: [{ id: 'db_senzu', cd: 4, first: 2, lock: 0.5, pose: 'throw', n: 2, r: 450, below: 0.38 },
        { id: 'db_tailcut', cd: 15, range: 260, lock: 0.6, pose: 'chop', dmg: 60, call: 'GOTCHA! YOUR TAIL!', color: '#e8eef4' }],
      blurb: 'A fat, lazy samurai from Korin\'s tower, with a pouch of two senzu beans: each one heals an ally completely. He\'s the one who cut off Vegeta\'s tail: any Great Ape near him loses its.' }, HUMAN),
    db_satan: U({ name: 'Mr. Satan', cost: 120, hp: 200, S: 1.1, speed: 58, reach: 32, dmg: 16, cd: 0.9, knock: 300, style: 'punch', hat: 'db_satan', dtick: 'satan', onStart: 'db_satan',
      skills: [{ id: 'charge', cd: 10, first: 3, range: 300, min: 90, lock: 0.7, pose: 'db_victory', dmg: 18, knock: 500, speed: 420, call: 'DYNAMITE KICK!', color: '#ffe14a' },
        { id: 'db_flee', hp: 0.4, once: true, lock: 0.2, call: 'OW! MY STOMACH!', color: '#ffe14a' }],
      blurb: 'The World Martial Arts Champion (he says). Every time his side beats someone he takes the credit, and the crowd\'s chanting makes everyone near him fight harder. When it gets serious, a sudden stomach ache. Majin Buu won\'t hurt him.' }, HUMAN),
    db_a16: U({ name: 'Android 16', cost: 850, hp: 900, S: 1.35, fat: 1.15, speed: 52, reach: 40, dmg: 46, cd: 1.1, knock: 600, style: 'punch', hat: 'db_a16', heavy: 2, steadfast: true, onDeath: 'db_a16',
      skills: [{ id: 'db_beam', cd: 13, first: 5, range: 420, lock: 1.3, pose: 'both', spot: 'hands', dmg: 115, width: 28, knock: 550, color: '#ffb347', call: 'HELL\'S FLASH!', beamW: 1.3 },
        { id: 'db_shoot', cd: 7, first: 2, range: 400, min: 90, lock: 0.5, pose: 'point', proj: 'db_fist', spot: 'finger', n: 1, dmg: 60, knock: 600, r: 40, sound: 'launch', call: 'ROCKET PUNCH!', color: '#9fe8a0' },
        { id: 'db_hug', hp: 0.3, once: true, range: 80, lock: 2.5, pose: 'db_hug', dur: 2.4, dmg: 30 }],
      blurb: 'The gentle giant among Dr. Gero\'s androids, who loves birds. Rocket punches and Hell\'s Flash from the cannons in his arms; near the end, a bear hug and a self-destruct that never comes. His fall sends Gohan over the edge.' }),
    db_bulma: U({ name: 'Bulma', cost: 550, hp: 90, S: 0.9, speed: 50, dmg: 0, cd: 99, knock: 0, style: 'none', support: true, hat: 'db_bulma', dodge: 0.25, onDeath: 'db_bulma', dtick: 'bulma',
      skills: [{ id: 'db_radar', cd: 5, first: 4, lock: 0.5, pose: 'db_radar' },
        { id: 'db_wish', cd: 1, first: 1, lock: 4, pose: 'raise', frac: 0.5, call: 'COME FORTH, SHENRON!', color: '#7fe08a' }],
      blurb: 'Capsule Corp\'s genius. Can\'t fight, but her Dragon Radar finds a Dragon Ball every few seconds; with all seven, Shenron rises and brings back everyone her side has lost. Keep her alive.' }, HUMAN),
    // ----- the Saiyans -----
    db_raditz: U({ name: 'Raditz', cost: 620, hp: 420, S: 1.05, speed: 78, reach: 34, dmg: 30, cd: 0.7, knock: 380, style: 'punch', hat: 'db_raditz', heavy: 1.3, onStart: 'db_raditz', armor: 0.15, armorHP: 120,
      skills: [{ id: 'db_beam', cd: 9, first: 3, range: 380, lock: 0.9, pose: 'both', spot: 'hands', dmg: 80, width: 20, knock: 450, color: '#c88aff', call: 'DOUBLE SUNDAY!' },
        { id: 'db_shoot', cd: 8, first: 5, range: 380, lock: 0.6, pose: 'db_bigbang', proj: 'db_bigball', spot: 'finger', n: 1, dmg: 70, knock: 600, r: 55, color: '#c88aff', call: 'SATURDAY CRUSH!' }],
      blurb: 'Goku\'s older brother, here to collect him. Saiyan armour and a scouter, Double Sunday and Saturday Crush.' }),
    db_nappa: U({ name: 'Nappa', cost: 1150, hp: 760, S: 1.25, fat: 1.2, speed: 58, reach: 38, dmg: 44, cd: 1.0, knock: 600, style: 'punch', hat: 'db_nappa', heavy: 1.8, onStart: 'db_nappa', armor: 0.2, armorHP: 200,
      skills: [{ id: 'db_summon', once: true, first: 0.2, lock: 1.2, pose: 'crouch', unit: 'db_saibaman', n: 4, max: 6, dist: 28, delay: 0.8, call: 'TIME TO GROW SOME SAIBAMEN!', color: '#9be84a' },
        { id: 'db_erupt', cd: 9, first: 3, range: 380, lock: 0.7, pose: 'db_finger', dmg: 55, r: 70, knock: 700, at: 0.5, call: 'GIANT STORM!', color: '#ffb347' },
        { id: 'db_beam', cd: 12, first: 6, range: 400, lock: 1, pose: 'roar', spot: 'head', dmg: 90, width: 26, knock: 550, color: '#ffe14a', call: 'BREAK CANNON!' },
        { id: 'db_nova', cd: 11, first: 5, range: 100, crowd: 3, crowdR: 100, lock: 0.8, pose: 'db_power', dmg: 50, r: 100, knock: 800, color: '#ffe14a', call: 'BOMBER DX!' }],
      blurb: 'Vegeta\'s hulking, bald partner. Plants Saibamen in the dirt as the battle starts, raises two fingers to blow the ground up under a crowd, blasts from his mouth, and explodes outward when he\'s surrounded.' }),
    db_saibaman: U({ name: 'Saibaman', cost: 50, hp: 70, S: 0.85, speed: 95, reach: 24, dmg: 12, cd: 0.6, knock: 180, style: 'pounce', hat: 'db_saibaman', dodge: 0.15,
      skills: [{ id: 'db_latch', cd: 99, range: 60, lock: 0.3, pose: 'db_hug', dmg: 130, delay: 1.0, r: 40, hp2: 0.5, worth: 200, boom: 'KEE-HEE!' },
        { id: 'db_shoot', cd: 7, first: 2, range: 220, min: 60, lock: 0.5, pose: 'head', proj: 'db_acid', spot: 'head', n: 1, dmg: 12, knock: 60, high: true, sound: 'slurp' }],
      blurb: 'Grown from a seed in the ground in a few seconds. Spits acid; latches on to anyone worth the trouble and blows itself up (ask Yamcha).' }),
    db_vegeta: U({ name: 'Vegeta', cost: 2000, hp: 580, S: 1, speed: 86, reach: 34, dmg: 34, cd: 0.6, knock: 380, style: 'punch', hat: 'db_vegeta', dodge: 0.2, heavy: 1.3, onStart: 'db_vegeta', onDeath: 'db_vegeta', armor: 0.15, armorHP: 150,
      skills: [{ id: 'db_powerball', hp: 0.45, once: true, lock: 1.8, pose: 'db_finger', into: 'db_oozaru', call: 'POWER BALL!', color: '#ffffff' },
        { id: 'db_beam', cd: 10, first: 3, range: 420, lock: 1.3, pose: 'db_galick', dmg: 105, width: 24, knock: 450, color: '#c88aff', call: 'GALICK GUN...', call2: 'FIRE!', beamW: 1.1 },
        { id: 'db_shoot', cd: 9, first: 6, range: 420, lock: 0.7, pose: 'db_bigbang', proj: 'db_bigball', spot: 'finger', n: 1, dmg: 80, knock: 600, r: 70, color: '#9fe8ff', call: 'BIG BANG ATTACK!' },
        { id: 'db_shoot', cd: 7, first: 2, range: 380, lock: 0.8, pose: 'both', proj: 'db_ki', spot: 'hands', n: 8, fan: 0.1, gap: 0.05, dmg: 10, knock: 60, color: '#ffe9a0' }],
      blurb: 'The Prince of all Saiyans, with his scouter (whatever it says about the enemy\'s power level). Galick Gun, Big Bang Attack, a storm of ki blasts; hurt, he throws up a Power Ball and becomes a Great Ape under its moonlight until it burns out. Cut off his tail and he shrinks back.' }),
    db_oozaru: U({ name: 'Great Ape Vegeta', cost: 0, hp: 1500, S: 4.2, fat: 1.25, speed: 46, reach: 150, dmg: 55, cd: 2, knock: 800, style: 'punch', hat: 'db_oozaru', aoe: true, colossal: true, heavy: 1.3,
      stomp: true, stompDmg: 30, stompR: 4.2, ape: true, apeOf: 'db_vegeta',
      skills: [{ id: 'db_beam', cd: 9, first: 1.5, range: 480, lock: 1, pose: 'roar', spot: 'head', dmg: 80, width: 34, knock: 700, color: '#ffb347', beamW: 1.4, call: 'GRAAAAAH!' },
        { id: 'sweep', cd: 8, first: 3, range: 200, lock: 1.1, dmg: 40, knock: 900 }],
      blurb: 'A Saiyan under the full moon.' }),
    // ----- Frieza and the Ginyu Force -----
    db_frieza: U({ name: 'Frieza', cost: 2600, hp: 650, S: 0.95, speed: 76, reach: 32, dmg: 30, cd: 0.65, knock: 380, style: 'punch', hat: 'db_frieza', dodge: 0.2, heavy: 1.3, onStart: 'db_frieza', boss: true,
      skills: [{ id: 'db_ascend', hp: 0.5, once: true, lock: 1.6, pose: 'db_power', into: 'db_frieza2', hpTo: 0.85, after: 'NOW... MY FINAL FORM!', color: '#ff9ae8', glow: ['#ff9ae8', '#ffffff', '#c88aff'], call: 'THIS ISN\'T EVEN MY FINAL FORM!' },
        { id: 'db_beam', cd: 3.5, first: 1, range: 420, lock: 0.35, at: 0.5, pose: 'point', spot: 'finger', line: false, dmg: 55, width: 6, knock: 200, pierce: true, thin: true, beamW: 0.5, life: 0.3, flashR: 30, color: '#ff9ae8', call: 'Death Beam.' },
        { id: 'db_lift', cd: 8, first: 3, range: 300, lock: 0.6, pose: 'db_finger', dmg: 60 }],
      blurb: 'Emperor of the universe. Precise, piercing Death Beams from a fingertip, and telekinesis. Hurt, he reveals that this isn\'t even his final form.' }),
    db_frieza2: U({ name: 'Frieza (Final Form)', cost: 0, hp: 900, S: 0.95, speed: 96, reach: 32, dmg: 44, cd: 0.55, knock: 450, style: 'punch', hat: 'db_frieza', dodge: 0.25, heavy: 1.5, steadfast: true, buffDmg: 1.5, buffSpeed: 1.3, final: true, onDeath: 'db_frieza', boss: true,
      skills: [{ id: 'db_deathball', once: true, first: 6, range: 600, lock: 2.2, pose: 'db_finger', dmg: 170, r: 140 },
        { id: 'db_powerup', hp: 0.4, once: true, lock: 1, pose: 'db_power', dur: 15, color: '#ff9ae8', call: '100% FULL POWER!' },
        { id: 'db_beam', cd: 2.5, first: 1, range: 440, lock: 0.3, at: 0.5, pose: 'point', spot: 'finger', line: false, dmg: 50, width: 6, knock: 200, pierce: true, thin: true, beamW: 0.5, life: 0.3, flashR: 30, color: '#ff9ae8' },
        { id: 'charge', cd: 9, first: 4, range: 420, min: 120, lock: 0.8, pose: 'db_power', dmg: 50, knock: 900, speed: 560, call: 'NOVA STRIKE!', color: '#ff9ae8' }],
      blurb: 'Frieza\'s final form.' }),
    db_ginyu: U({ name: 'Captain Ginyu', cost: 1300, hp: 620, S: 1.1, speed: 70, reach: 36, dmg: 34, cd: 0.7, knock: 400, style: 'punch', hat: 'db_ginyu', heavy: 1.4, ginyu: true, armor: 0.2, armorHP: 160,
      skills: [{ id: 'db_pose', first: 0, once: true, lock: 2.2, pose: 'db_pose_ginyu', dur: 7, call: 'GINYU!', color: '#c88aff' },
        { id: 'db_bodychange', hp: 0.5, once: true, range: 320, worth: 500, lock: 1.2, pose: 'roar', call: 'BODY... CHANGE!', color: '#c88aff' },
        { id: 'db_beam', cd: 9, first: 4, range: 400, lock: 1, pose: 'both', dmg: 80, width: 22, knock: 500, color: '#c88aff', call: 'MILKY CANNON!' }],
      blurb: 'Leader of Frieza\'s elite. Strikes a pose before every fight. Badly hurt, he swaps bodies with the strongest enemy nearby: they\'re stuck fighting for the other side in his battered body, and he takes theirs (but can\'t use its techniques).' }),
    db_recoome: U({ name: 'Recoome', cost: 900, hp: 950, S: 1.35, fat: 1.25, speed: 54, reach: 40, dmg: 44, cd: 1.1, knock: 700, style: 'punch', hat: 'db_recoome', heavy: 2, ginyu: true, armor: 0.2, armorHP: 220,
      skills: [{ id: 'db_pose', first: 0, once: true, lock: 2.2, pose: 'db_pose_recoome', dur: 7, call: 'RECOOME!', color: '#ffb347' },
        { id: 'db_beam', cd: 10, first: 4, range: 400, lock: 1.1, pose: 'roar', spot: 'head', dmg: 90, width: 26, knock: 550, color: '#ffe14a', call: 'RECOOME ERASER GUN!' },
        { id: 'db_nova', cd: 18, first: 8, range: 110, crowd: 2, crowdR: 110, lock: 2.6, pose: 'db_pose_recoome', interrupt: true, dmg: 110, r: 120, knock: 1000, color: '#ffb347',
          call: 'RECOOME... ULTRA... FIGHTING...', call2: 'BOMBER!', fizzle: '...OW.' }],
      blurb: 'The Ginyu Force\'s muscle: huge, tough and pleased with himself. The Eraser Gun from his mouth, and the Recoome Ultra Fighting Bomber, which takes so long to set up that a good hit stops it.' }),
    db_burter: U({ name: 'Burter', cost: 420, hp: 340, S: 1.2, speed: 165, reach: 34, dmg: 24, cd: 0.45, knock: 300, style: 'punch', hat: 'db_burter', dodge: 0.45, ginyu: true,
      skills: [{ id: 'db_pose', first: 0, once: true, lock: 2.2, pose: 'db_pose_burter', dur: 7, call: 'BURTER!', color: '#7fb8ff' },
        { id: 'db_rush', cd: 6, first: 3, range: 280, lock: 0.8, pose: 'db_flurry', n: 6, dmg: 12, knock: 800, max: 280, color: '#7fb8ff', call: 'SPACE MACH ATTACK!' }],
      blurb: 'The fastest in the universe (he says). Dodges almost half of everything and is on top of you before you can blink.' }),
    db_jeice: U({ name: 'Jeice', cost: 700, hp: 300, S: 1, speed: 72, range: 320, dmg: 15, cd: 1.1, knock: 80, style: 'cast', proj: 'db_ki', hat: 'db_jeice', dodge: 0.2, ginyu: true,
      skills: [{ id: 'db_pose', first: 0, once: true, lock: 2.2, pose: 'db_pose_jeice', dur: 7, call: 'JEICE!', color: '#ff5f5f' },
        { id: 'db_shoot', cd: 7, first: 3, range: 380, lock: 0.7, pose: 'db_bigbang', proj: 'db_bigball', spot: 'finger', n: 1, dmg: 60, knock: 450, r: 60, color: '#ff5f5f', call: 'CRUSHER BALL!' },
        { id: 'db_flee', hp: 0.3, once: true, lock: 0.2, call: 'I\'LL GET THE CAPTAIN!', color: '#ff5f5f' }],
      blurb: 'The Ginyu Force\'s red-skinned marksman. Ki blasts from range and the Crusher Ball; hurt, he runs off to fetch the Captain.' }),
    db_guldo: U({ name: 'Guldo', cost: 340, hp: 200, S: 0.8, fat: 1.35, speed: 48, reach: 28, dmg: 14, cd: 0.9, knock: 200, style: 'punch', hat: 'db_guldo', ginyu: true,
      skills: [{ id: 'db_pose', first: 0, once: true, lock: 2.2, pose: 'db_pose_guldo', dur: 7, call: 'GULDO!', color: '#9be84a' },
        { id: 'db_timefreeze', cd: 12, first: 3, range: 230, r: 230, dur: 2, lock: 2, pose: 'db_breath', dmg: 22, min2: 1, gasp: 1.2, call: 'TIME FREEZE!', color: '#9be84a' },
        { id: 'db_freeze', cd: 8, first: 5, range: 300, lock: 0.6, pose: 'db_flare', dur: 2.0, color: '#9be84a', call: 'Paralysis!' },
        { id: 'db_shoot', cd: 9, first: 7, range: 340, lock: 0.7, pose: 'raise', proj: 'db_tree', spot: 'chest', n: 1, dmg: 50, knock: 600, sound: 'whoosh' }],
      blurb: 'Four eyes, short and squat. Holds his breath and stops time for everyone near him (and gets in a few free blows, then has to gasp), paralyses enemies, and throws sharpened trees with his mind.' }),
    // ----- Cell -----
    db_cell: U({ name: 'Perfect Cell', cost: 3500, hp: 1500, S: 1.1, speed: 86, reach: 36, dmg: 44, cd: 0.6, knock: 480, style: 'punch', hat: 'db_cell', dodge: 0.2, heavy: 1.6, regen: 2, onStart: 'db_cell', dtick: 'cell', boss: true,
      skills: [{ id: 'db_inflate', hp: 0.22, once: true, lock: 3.2, pose: 'roar', dmg: 300, r: 220, away: 2.5 },
        { id: 'db_summon', once: true, first: 2, lock: 1.2, pose: 'db_power', unit: 'db_celljr', n: 7, max: 7, dist: 30, smoke: '#7fb8ff', sound: 'slurp', call: 'GO, MY CHILDREN!', color: '#7fb8ff' },
        Object.assign({}, KAME, { cd: 11, first: 5, range: 440, lock: 1.4, dmg: 120, width: 26, knock: 550, beamW: 1.2 }),
        { id: 'db_flare', cd: 16, first: 8, range: 180, r: 210, dur: 2.2, min2: 2, lock: 0.5, pose: 'db_flare', call: 'SOLAR FLARE!', color: '#ffffff' },
        { id: 'db_regen', hp: 0.5, once: true, lock: 0.8, pose: 'db_power', heal: 0.3, call: 'I CAN REGENERATE.', color: '#7fe08a' }],
      blurb: 'Dr. Gero\'s perfect creation, built from the cells of every great fighter: Goku\'s Kamehameha, Krillin\'s Solar Flare, Piccolo\'s regeneration. Brings the Cell Juniors. Nearly beaten, he inflates to blow up the field, unless someone stops him in time (Goku will). Either way, he comes back.' }),
    db_cell2: U({ name: 'Super Perfect Cell', cost: 0, hp: 1300, S: 1.1, speed: 96, reach: 36, dmg: 54, cd: 0.55, knock: 520, style: 'punch', hat: 'db_cell', dodge: 0.25, heavy: 1.8, regen: 3, steadfast: true, boss: true,
      skills: [Object.assign({}, KAME, { cd: 9, first: 2, range: 460, lock: 1.4, dmg: 160, width: 32, knock: 700, beamW: 1.6, call: 'PERFECT KAMEHAMEHA...', big: true }),
        { id: 'db_beam', cd: 5, first: 1, range: 440, lock: 0.3, at: 0.5, pose: 'point', spot: 'finger', line: false, dmg: 70, width: 6, knock: 200, pierce: true, thin: true, beamW: 0.5, life: 0.3, flashR: 30, color: '#ffe9a0' }],
      blurb: 'Back from the dead, and stronger.' }),
    db_celljr: U({ name: 'Cell Junior', cost: 0, hp: 100, S: 0.6, speed: 125, reach: 22, dmg: 12, cd: 0.42, knock: 240, style: 'punch', hat: 'db_celljr', dodge: 0.3,
      skills: [{ id: 'db_shoot', cd: 6, first: 2, range: 260, lock: 0.4, pose: 'point', proj: 'db_ki', spot: 'finger', n: 3, gap: 0.08, dmg: 10, knock: 60, color: '#9fe8ff' }],
      blurb: 'Cell\'s children: small, blue and vicious.' }),
    // ----- Majin Buu -----
    db_buu: U({ name: 'Majin Buu', cost: 2300, hp: 1700, S: 1.35, fat: 1.6, speed: 56, reach: 38, dmg: 48, cd: 1.0, knock: 650, style: 'punch', hat: 'db_buu', aoe: true, heavy: 2.4, steadfast: true, regen: 7,
      onHurt: 'db_buu', onDeath: 'db_buu', onStart: 'db_buu', dtick: 'buu', buffDmg: 1.6, buffSpeed: 1.4, boss: true,
      skills: [{ id: 'db_candybeam', cd: 10, first: 2, range: 320, lock: 0.6, pose: 'db_finger', call: 'BE CANDY!', color: '#ff7ab0' },
        { id: 'db_powerup', hp: 0.5, once: true, lock: 0.9, pose: 'db_power', dur: 14, steam: true, color: '#ff9ad0', sound: 'sizzle', call: 'BUU IS ANGRY!!' },
        Object.assign({}, KAME, { cd: 14, first: 8, range: 400, lock: 1.4, dmg: 130, width: 24, knock: 700, color: '#ff9ad0', call: 'KA-ME-HA-ME...' })],
      blurb: 'Fat, pink, childish and nearly unkillable. Turns anyone he\'s worn down into candy with the beam from his head, and eats them to heal; when he\'s angry, steam pours out and he gets much faster; destroyed, he pulls himself back together (once). Only the Spirit Bomb finishes him for good. Won\'t hurt Mr. Satan.' }),
    db_candy: U({ name: 'Candy', cost: 0, hp: 40, S: 0.7, speed: 0, reach: 1, dmg: 0, cd: 99, knock: 0, style: 'none', body: 'db_candy', heavy: 0.5, onDeath: 'db_candy',
      blurb: 'Someone Majin Buu didn\'t like.' }),
  });
  // Vegeta's Power Ball: the moon he makes for himself.
  SKILLS.db_powerball = {
    when: u => !u.dbApeUsed,
    cast(u, W, T, d, s) {
      u.dbApeUsed = true;
      const h = u.body.pts[J.HEAD];
      fx(W, { kind: 'db_moon', x: h.x, y: h.y + 20, z: h.z, life: 14, max: 14 });
      later(W, (s.lock || 1.8) * 0.85, () => {
        if (!u.alive) return;
        const x = u.P.x, z = u.P.z;
        becomeType(u, s.into, W);
        u.hp = u.t.hp * 0.5;
        // A Power Ball doesn't last for ever: when it burns out, he shrinks back.
        later(W, s.dur || 20, () => { if (u.alive && u.key === s.into) tailCut(u, W, true); });
        for (const e of enemiesNear(u, W, x, z, 120)) shove(e, x, z, 800, 500, W, u, 20);
        W.flashes.push({ x, y: 60, z, life: 0.8, max: 0.8, r: 200, bolt: true });
        puff(W, x, groundH(x, z) + 10, z, 30, '#8a5a3a', 220, 18);
        W.shake = Math.max(W.shake, 24);
        callout(W, u, 'BEHOLD THE FULL MOON\'S POWER!', '#ffb347', true);
        SFX.play('roar'); SFX.play('boom');
      });
    },
  };

  ORDER.push('db_goku', 'db_vegeta', 'db_gohan', 'db_piccolo', 'db_krillin', 'db_yamcha', 'db_tien', 'db_chiaotzu', 'db_roshi', 'db_yajirobe', 'db_satan', 'db_a16', 'db_bulma',
    'db_saibaman', 'db_raditz', 'db_nappa', 'db_guldo', 'db_jeice', 'db_burter', 'db_recoome', 'db_ginyu', 'db_frieza', 'db_buu', 'db_cell');

  // ---------- sounds ----------
  EXTRA_SFX.db_charge = (tone, noise) => { tone(180, 720, 0.9, 'sawtooth', 0.05); noise(0.9, 'bandpass', 900, 0.12); };
  EXTRA_SFX.db_beam = (tone, noise) => { noise(0.9, 'lowpass', 700, 0.7); tone(140, 60, 0.9, 'sawtooth', 0.12); };
  EXTRA_SFX.db_powerup = (tone, noise) => { tone(90, 260, 1.1, 'sawtooth', 0.09); noise(1.1, 'bandpass', 500, 0.35); };
  EXTRA_SFX.db_teleport = (tone) => { tone(1400, 2600, 0.08, 'sine', 0.12); tone(2600, 900, 0.1, 'sine', 0.08); };
  EXTRA_SFX.db_ki = (tone, noise) => { tone(900, 300, 0.12, 'square', 0.05); noise(0.1, 'highpass', 1800, 0.12); };
  EXTRA_SFX.db_disc = (tone) => { tone(420, 460, 0.6, 'sawtooth', 0.05); tone(840, 900, 0.6, 'square', 0.02); };
  EXTRA_SFX.db_flare = (tone, noise) => { tone(1800, 2400, 0.3, 'sine', 0.12); noise(0.3, 'highpass', 3000, 0.2); };
  EXTRA_SFX.db_scouter = (tone) => { tone(1800, 1800, 0.06, 'square', 0.05); setTimeout(() => tone(2200, 2200, 0.06, 'square', 0.05), 90); setTimeout(() => tone(2600, 2600, 0.08, 'square', 0.05), 180); };
  EXTRA_SFX.db_pose = (tone) => { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, f, 0.14, 'square', 0.06), i * 120)); };
  EXTRA_SFX.db_timestop = (tone, noise) => { tone(600, 80, 0.8, 'sine', 0.15); noise(0.5, 'lowpass', 300, 0.3); };
  EXTRA_SFX.db_psy = (tone) => { tone(300, 340, 0.5, 'sine', 0.08); tone(450, 420, 0.5, 'triangle', 0.05); };
  EXTRA_SFX.db_swap = (tone) => { tone(200, 900, 0.4, 'sawtooth', 0.08); setTimeout(() => tone(900, 200, 0.4, 'sawtooth', 0.08), 300); };
  EXTRA_SFX.db_seal = (tone, noise) => { noise(0.8, 'bandpass', 600, 0.5); tone(300, 120, 0.6, 'triangle', 0.1); };
  EXTRA_SFX.db_dragon = (tone, noise) => { noise(2, 'lowpass', 200, 0.8); tone(55, 40, 2, 'sawtooth', 0.15); setTimeout(() => tone(880, 1320, 0.8, 'sine', 0.08), 900); };
  EXTRA_SFX.db_candy = (tone) => { tone(600, 1200, 0.15, 'sine', 0.1); setTimeout(() => tone(1200, 1500, 0.1, 'sine', 0.08), 120); };
  EXTRA_SFX.db_latch = (tone) => { tone(800, 1600, 0.2, 'square', 0.04); };
  EXTRA_SFX.db_cheer = (tone, noise) => { noise(0.8, 'bandpass', 1200, 0.25); };

  // ---------- battles ----------
  Object.assign(EXTRA_PRESETS, {
    // Goku is still on his way back from King Kai's.
    db_zfighters: { name: 'The Z Fighters', build: (L, t) => {
      put(L, 'db_piccolo', t, [[320, 160]]); put(L, 'db_krillin', t, [[360, 380]]);
      put(L, 'db_tien', t, [[300, 450]]); put(L, 'db_yamcha', t, [[260, 100]]); put(L, 'db_chiaotzu', t, [[440, 440]]);
      put(L, 'db_yajirobe', t, [[520, 280]]);
    } },
    db_saiyans: { name: 'The Saiyans', build: (L, t) => {
      put(L, 'db_vegeta', t, [[460, 280]]); put(L, 'db_nappa', t, [[300, 280]]); put(L, 'db_raditz', t, [[360, 400]]);
      put(L, 'db_saibaman', t, [[240, 140], [240, 420], [200, 220], [200, 340], [220, 60], [220, 500]]);
    } },
    db_namekians: { name: 'Goku and friends on Namek', build: (L, t) => {
      // Goku (out of his healing pod) and Piccolo get there late.
      put(L, 'db_vegeta', t, [[320, 160]]); put(L, 'db_krillin', t, [[340, 400]]); put(L, 'db_gohan', t, [[280, 470]]);
      put(L, 'db_goku', t, [[700, 280]]); put(L, 'db_piccolo', t, [[700, 420]]);
    } },
    db_ginyuforce: { name: 'The Ginyu Force', build: (L, t) => {
      put(L, 'db_ginyu', t, [[300, 280]]); put(L, 'db_recoome', t, [[260, 180]]); put(L, 'db_burter', t, [[270, 380]]);
      put(L, 'db_jeice', t, [[380, 330]]); put(L, 'db_guldo', t, [[300, 470]]); put(L, 'db_frieza', t, [[520, 280]]);
    } },
    db_cellgames: { name: 'The Cell Games challengers', build: (L, t) => {
      // Goku has handed it over to Gohan, and everyone else is watching.
      put(L, 'db_gohan', t, [[300, 280]]); put(L, 'db_krillin', t, [[340, 170]]);
      put(L, 'db_a16', t, [[260, 360]]); put(L, 'db_satan', t, [[520, 420]]);
      put(L, 'db_tien', t, [[360, 400]]);   // here to hold Cell down with the Neo Tri-Beam
    } },
    db_cell: { name: 'Perfect Cell', build: (L, t) => {
      put(L, 'db_cell', t, [[300, 280]]);
    } },
  });
  Object.assign(EXTRA_SCENARIOS, {
    db_saiyansarrive: { name: 'Dragon Ball: The Saiyans Arrive', sides: ['db_zfighters', 'db_saiyans'], map: 'desert', unlimited: true },
    db_namek: { name: 'Dragon Ball: The Ginyu Force on Namek', sides: ['db_namekians', 'db_ginyuforce'], map: 'dbnamek', unlimited: true },
    db_cellgamesbattle: { name: 'Dragon Ball: The Cell Games', sides: ['db_cellgames', 'db_cell'], map: 'dbtournament', unlimited: true },
  });
})();
