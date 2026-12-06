'use strict';
// Nvidia vs China: the AI chip race. Nvidia's hardware and the people who sell it against China's tech companies
// and their products: DeepSeek, Huawei, DJI, Unitree, BYD, Xiaomi, TikTok and Labubu. Simulation only; paint_chips.js draws it.

(() => {
  // ---------- helpers ----------
  const owned = (u, W, key) => { let n = 0; for (const e of W.units) if (e.alive && e.owner === u && e.key === key) n++; return n; };
  const dist2 = (a, b) => (a.P.x - b.P.x) ** 2 + (a.P.z - b.P.z) ** 2;
  // Hardware and robots: what a 5G tower's signal jams and what the DeepSeek moment hits hardest.
  const isMachine = e => !!(e.t.hardware || e.t.robot || e.t.fly || e.key === 'gpu' || e.key === 'robot' || e.key === 'minibot');
  // People with a phone in their pocket: the only ones who stop to scroll.
  const hasPhone = e => !e.t.body && !e.t.titan && !e.t.colossal && !isMachine(e) && e.S >= 0.7 && e.S <= 1.3;
  function swapType(u, key) {
    const t = TYPES[key], x = u.P.x, z = u.P.z;
    u.key = key; u.t = t; u.S = t.S;
    u.body = standBody(x, z, u.S, u.fx >= 0 ? 1 : -1, t);
    u.hp = t.hp; u.mass = u.S * u.S * (t.heavy || 1); u.r = 9 * u.S * Math.sqrt(t.fat || 1); u.skT = null;
    Object.assign(u, { act: 'idle', stun: 0, recover: 0.5, cdT: 0.4, leaping: false, anchored: false });
  }
  const spawnNear = (u, W, key, back, side) => spawnUnit(W, key, u.P.x - u.fx * back - u.fz * side, clamp(u.P.z - u.fz * back + u.fx * side, 20, FIELD_Z - 20), u);
  const glowAt = (W, e, colors, n, size) => { const c = e.body.pts[J.CHEST]; glowBits(W, c.x, c.y, c.z, n || 10, colors, 60, size || 3); };

  // ---------- projectiles ----------
  Object.assign(PROJ, {
    chip_gpu: { speed: 560, g: 1, r: 5, life: 6 },
    chip_coolant: { speed: 620, g: 0.3, r: 4, life: 0.8 },
    chip_bomb: { speed: 10, g: 1, r: 4, life: 6 },
    chip_keyboard: { speed: 520, g: 1, r: 5, life: 5 },
    chip_token: { speed: 720, g: 0, r: 3, life: 0.9 },
    chip_redbolt: { speed: 780, g: 0, r: 3, life: 0.8 },
  });
  Object.assign(SPREAD, { chip_gpu: 0.04, chip_coolant: 0.05, chip_bomb: 0, chip_keyboard: 0.05, chip_token: 0.02, chip_redbolt: 0.02 });
  const plainHit = (p, e, W, nx, ny, nz, from) => { hurt(e, p.dmg * RR(0.85, 1.15), nx * p.knock, 60 + p.knock * 0.3, nz * p.knock, from, W, p.owner); p.dead = true; return true; };
  PROJ_HOOKS.chip_gpu = {
    hit(p, e, W, nx, ny, nz, from) { sparks(W, p.x, p.y, p.z, 8); SFX.play('clank'); return plainHit(p, e, W, nx, ny, nz, from); },
    ground(p, W, y) { p.dead = true; sparks(W, p.x, y + 2, p.z, 6); SFX.play('clank'); },
  };
  // Coolant: cold enough to slow anyone it hits.
  PROJ_HOOKS.chip_coolant = {
    tick(p, W) { if (Math.random() < 0.5) W.parts.push({ kind: 'glow', x: p.x, y: p.y, z: p.z, vx: 0, vy: 10, vz: 0, life: 0.3, max: 0.3, size: 2.2, color: '#bfe9ff' }); },
    hit(p, e, W, nx, ny, nz, from) { hurt(e, p.dmg, nx * 80, 30, nz * 80, from, W, p.owner); if (e.alive) e.slow = Math.max(e.slow, 2); p.dead = true; return true; },
    ground(p) { p.dead = true; },
  };
  for (const k of ['chip_bomb', 'chip_keyboard']) {
    const R0 = k === 'chip_bomb' ? 45 : 50;
    PROJ_HOOKS[k] = {
      hit(p, e, W) { p.dead = true; explode(W, p.x, p.y, p.z, p.dmg, p.knock, R0, p.owner, 0, true); return true; },
      ground(p, W, y) { p.dead = true; explode(W, p.x, y, p.z, p.dmg, p.knock, R0, p.owner, 0, true); },
    };
  }
  PROJ_HOOKS.chip_token = {
    tick(p, W) { if (Math.random() < 0.6) W.parts.push({ kind: 'glow', x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, life: 0.25, max: 0.25, size: 2.4, color: '#7fb0ff' }); },
    hit: plainHit,
    ground(p) { p.dead = true; },
  };
  PROJ_HOOKS.chip_redbolt = { hit: plainHit, ground(p) { p.dead = true; } };

  // ---------- ongoing effects ----------
  TICKS.chips = (u, W, active) => {
    if (!active || !u.alive) return;
    const pel = u.P;
    if (u.ramT > 0) {
      // An electric car flat out: silent, and it doesn't stop for anyone.
      u.ramT -= DT;
      const sp = u.ramSp * DT;
      for (const j of [J.PELVIS, J.CHEST, J.HEAD]) { const q = u.body.pts[j]; q.px = q.x - u.ramX * sp; q.pz = q.z - u.ramZ * sp; }
      u.fx = u.ramX; u.fz = u.ramZ;
      for (const e of enemiesNear(u, W, pel.x + u.ramX * 18 * u.S, pel.z + u.ramZ * 18 * u.S, 20 * u.S)) {
        if (u.ramHit.includes(e.id)) continue;
        u.ramHit.push(e.id);
        hurt(e, u.ramDmg, u.ramX * u.ramKnock, u.ramKnock * 0.5, u.ramZ * u.ramKnock, null, W, u);
        SFX.play('thud');
      }
    }
    // Unitree's kung-fu robots spring straight back up.
    if (u.t.kipup && u.stun > 0.35) {
      u.stun = 0.35;
      if (!(u.kipT > W.time)) { u.kipT = W.time + 5; callout(W, u, 'KIP-UP!', '#ffb347'); }
    }
    // The 5G tower: every second, a pulse that speeds up allies and jams enemy machines.
    if (u.t.signal && (u.sigT = (u.sigT || 0) - DT) <= 0) {
      u.sigT = 1;
      for (const a of alliesNear(u, W, pel.x, pel.z, u.t.signal)) a.inspired = Math.max(a.inspired, 1.3);
      for (const e of enemiesNear(u, W, pel.x, pel.z, u.t.signal)) if (isMachine(e) || e.t.overclockable) { e.slow = Math.max(e.slow, 1.3); e.cdT += 0.35; }   // interference: slower to move and to fire
      if (W.fx) W.fx.push({ kind: 'chip_signal', x: pel.x, z: pel.z, y: groundH(pel.x, pel.z), r: u.t.signal, life: 0.9, max: 0.9 });
    }
    // CUDA developers keep the hardware around them overclocked.
    if (u.t.kernels && (u.kerT = (u.kerT || 0) - DT) <= 0) {
      u.kerT = 2.5;
      for (const a of alliesNear(u, W, pel.x, pel.z, u.t.kernels)) if (isMachine(a) || a.t.overclockable) { a.overclock = Math.max(a.overclock, 3); if (W.fx) W.fx.push({ kind: 'chip_link', a: u, b: a, color: '#76b900', life: 0.3, max: 0.3 }); }
    }
    // Robot vacuums hoover up whatever's been fired at them.
    if (u.t.vacuum) {
      for (const p of W.projs) {
        if (p.dead || p.stuck || p.team === u.team || p.kind === 'roller') continue;
        if ((p.x - pel.x) ** 2 + (p.z - pel.z) ** 2 > u.t.vacuum * u.t.vacuum || p.y - groundH(p.x, p.z) > 40) continue;
        p.dead = true;
        puff(W, p.x, p.y, p.z, 3, '#d8d4cc', 30, 3);
      }
    }
    // Isaac robots learn on the job: after a first kill they hit harder for good.
    if (u.t.learns && u.kills > 0) {
      if (!u.learned) { u.learned = true; callout(W, u, 'LEARNED', '#7fe8ff'); }
      u.buff = Math.max(u.buff, 0.5);
    }
    // Labubus: collect three and they get excited.
    if (u.t.labubu && (u.colT = (u.colT || 0) - DT) <= 0) {
      u.colT = 1;
      let n = 0;
      for (const e of W.units) if (e !== u && e.alive && e.team === u.team && e.t.labubu && dist2(e, u) < 80 * 80) n++;
      if (n >= 2) u.inspired = Math.max(u.inspired, 1.2);
    }
  };
  // A blind box: one Labubu in twelve is the secret edition.
  STARTS.chip_blindbox = (u, W) => {
    if (R() >= 1 / 12) return;
    swapType(u, 'labubusecret');
    callout(W, u, 'SECRET EDITION!', '#ffd166');
    glowAt(W, u, ['#ffd166', '#ffffff'], 16, 3);
    SFX.play('chime');
  };

  // ---------- Nvidia's abilities ----------
  SKILLS.chip_buymore = {
    when: (u, W, T, d, s) => owned(u, W, 'gpu') < (s.max || 3),
    cast(u, W, T, d, s) {
      const n = spawnNear(u, W, 'gpu', 40, (R() - 0.5) * 60);
      glowAt(W, n, ['#76b900', '#ffffff'], 12, 3);
      SFX.play('cash');
    },
  };
  SKILLS.chip_jacket = { cast(u, W, T, d, s) { u.hard = s.dur || 3; glowAt(W, u, ['#d8d4cc', '#ffffff'], 10, 3); SFX.play('clank'); } };
  SKILLS.chip_accelerate = {
    cast(u, W, T, d, s) {
      for (const a of alliesNear(u, W, u.P.x, u.P.z, s.r || 400)) { a.overclock = Math.max(a.overclock, s.dur || 6); glowAt(W, a, ['#76b900', '#c9ff7a'], 4, 2.5); }
      u.overclock = Math.max(u.overclock, s.dur || 6);
      W.flashes.push({ x: u.P.x, y: 4, z: u.P.z, life: 0.5, max: 0.5, r: s.r || 400, gpu: true });
      SFX.play('chime');
    },
  };
  // Jensen signs it: one ally, the most expensive one nearby, fights at its absolute best.
  SKILLS.chip_sign = {
    when: (u, W) => alliesNear(u, W, u.P.x, u.P.z, 320).length > 0,
    cast(u, W) {
      let best = null;
      for (const a of alliesNear(u, W, u.P.x, u.P.z, 320)) if (!best || a.t.cost > best.t.cost) best = a;
      best.overclock = Math.max(best.overclock, 8); best.inspired = Math.max(best.inspired, 8);
      best.hp = Math.min(best.t.hp, best.hp + best.t.hp * 0.3);
      if (W.fx) W.fx.push({ kind: 'chip_link', a: u, b: best, color: '#ffd166', life: 0.8, max: 0.8 });
      callout(W, best, 'SIGNED BY JENSEN', '#ffd166');
      SFX.play('chime');
    },
  };
  SKILLS.chip_factory = {
    cast(u, W) {
      const n = spawnNear(u, W, 'dgx', 90, 0);
      W.bolts.push(boltPath({ x: n.P.x, y: 500, z: n.P.z }, { x: n.P.x, y: groundH(n.P.x, n.P.z), z: n.P.z }));
      glowAt(W, n, ['#76b900', '#ffffff'], 20, 4);
      SFX.play('zap');
    },
  };
  SKILLS.chip_fp4 = {
    cast(u, W, T, d, s) {
      const c = u.body.pts[J.CHEST];
      fireBeam(u, W, T, { dmg: s.dmg, knock: 450, width: 18, color: '#9bff3a', beamW: 1.4, from: { x: c.x + u.fx * 8 * u.S, y: c.y, z: c.z + u.fz * 8 * u.S }, shake: 6 });
      SFX.play('specium');
    },
  };
  // Tensor cores: a burst of beams at several enemies at once.
  SKILLS.chip_tensor = {
    cast(u, W, T, d, s) {
      const list = enemiesNear(u, W, T.P.x, T.P.z, 260).sort((a, b) => dist2(a, T) - dist2(b, T)).slice(0, s.n || 4);
      list.forEach((e, i) => later(W, 0.07 * i, () => {
        if (!u.alive || !e.alive) return;
        hurt(e, s.dmg, 0, 60, 0, null, W, u);
        W.beams.push({ a: u, b: e, life: 0.15, laser: true, gpu: true });
        SFX.play('pew');
      }));
    },
  };
  // NVLink: allied hardware nearby pools its strength.
  SKILLS.chip_nvlink = {
    cast(u, W, T, d, s) {
      for (const a of alliesNear(u, W, u.P.x, u.P.z, s.r || 320)) {
        if (!isMachine(a) && !a.t.overclockable) continue;
        a.overclock = Math.max(a.overclock, 6); a.hp = Math.min(a.t.hp, a.hp + a.t.hp * 0.2);
        if (W.fx) W.fx.push({ kind: 'chip_link', a: u, b: a, color: '#76b900', life: 1.2, max: 1.2 });
      }
      SFX.play('zap');
    },
  };
  SKILLS.chip_spinup = {
    when: (u, W, T, d, s) => owned(u, W, 'aiagent') < (s.max || 4),
    cast(u, W) {
      const n = spawnNear(u, W, 'aiagent', -30, (R() - 0.5) * 50);
      glowAt(W, n, ['#9bff3a', '#ffffff'], 8, 2);
      SFX.play('keys');
    },
  };
  // Ray tracing: one beam bouncing from enemy to enemy.
  SKILLS.chip_rtx = {
    cast(u, W, T, d, s) {
      let prev = u, cur = T;
      const hit = [];
      for (let i = 0; i < (s.n || 4) && cur; i++) {
        hit.push(cur.id);
        hurt(cur, s.dmg * (1 - i * 0.15), 0, 60, 0, null, W, u);
        W.beams.push({ a: prev, b: cur, life: 0.2, laser: true, gpu: true, bounce: i > 0 });
        prev = cur;
        let next = null, bd = 160 * 160;
        for (const e of W.units) if (e.alive && e.team !== u.team && !hit.includes(e.id) && dist2(e, prev) < bd) { bd = dist2(e, prev); next = e; }
        cur = next;
      }
      SFX.play('pew');
    },
  };
  SKILLS.chip_ragequit = {
    cast(u, W, T, d, s) {
      const h = u.body.pts[J.RHAND];
      const p = spawnProj(W, 'chip_keyboard', h, aim(h, T.P, PROJ.chip_keyboard.speed, GRAV, false), u);
      p.dmg = s.dmg || 60; p.knock = 500;
      later(W, 0.3, () => { if (u.alive) u.flee = 3; });
      SFX.play('whoosh');
    },
  };
  // Omniverse: a digital twin of an ally, as a hologram that fades after a while.
  const twinnable = e => e.t.cost >= 100 && e.t.cost <= 1400 && e.t.speed > 0 && !(e.t.skills && e.t.skills.some(k => /spinup|buymore|factory|launch|proto|moe|viral/.test(k.id))) && !e.t.onStart && !e.t.shift && !e.t.minions && !e.t.clones && !e.t.actors && !e.holo && e.key !== 'twin';
  SKILLS.chip_twin = {
    when: (u, W) => alliesNear(u, W, u.P.x, u.P.z, 320).some(twinnable),
    cast(u, W, T, d, s) {
      let best = null;
      for (const a of alliesNear(u, W, u.P.x, u.P.z, 320)) if (twinnable(a) && (!best || a.t.cost > best.t.cost)) best = a;
      const n = spawnUnit(W, best.key, best.P.x - best.fx * 30, clamp(best.P.z + 30, 20, FIELD_Z - 20), u);
      n.holo = true; n.hp = n.t.hp * 0.4;
      glowAt(W, n, ['#7fe8ff', '#ffffff'], 16, 3);
      later(W, s.life || 14, () => {
        if (!n.alive) return;
        const c = n.body.pts[J.CHEST];
        glowBits(W, c.x, c.y, c.z, 14, ['#7fe8ff', '#ffffff'], 60, 3);
        n.vanished = true; kill(n, W, null);
      });
      SFX.play('chime');
    },
  };
  SKILLS.chip_kick = {
    cast(u, W, T, d, s) {
      later(W, 0.25, () => {
        if (!u.alive) return;
        const R0 = (s.r || 55) * u.S * 0.5 + 34;
        for (const e of enemiesNear(u, W, u.P.x + u.fx * R0 * 0.6, u.P.z + u.fz * R0 * 0.6, R0)) {
          const k = s.knock || 1000;
          hurt(e, s.dmg, u.fx * k, k * 0.7, u.fz * k, u.P, W, u);
        }
        if (W.fx) W.fx.push({ kind: 'chip_arc', x: u.P.x + u.fx * R0 * 0.6, y: u.P.y, z: u.P.z + u.fz * R0 * 0.6, r: R0, life: 0.3, max: 0.3, color: s.color || '#ffffff' });
        SFX.play('thud');
      });
    },
  };
  SKILLS.chip_sim2real = {
    cast(u, W, T, d, s) { u.hard = s.dur || 1.5; u.hp = Math.min(u.t.hp, u.hp + u.t.hp * (s.heal || 0.25)); glowAt(W, u, ['#7fe8ff', '#ffffff'], 12, 3); SFX.play('chime'); },
  };
  // A coolant flush: allied hardware is ready to fire again at once; enemies close by get a chill.
  SKILLS.chip_flush = {
    cast(u, W, T, d, s) {
      for (const a of alliesNear(u, W, u.P.x, u.P.z, s.r || 260)) {
        a.heat = 0; a.shots = 0;
        if (isMachine(a) || a.t.overclockable) a.cdT = Math.min(a.cdT, 0.1);
        a.hp = Math.min(a.t.hp, a.hp + a.t.hp * 0.1);
        glowAt(W, a, ['#7fd6ff', '#ffffff'], 5, 2.5);
      }
      for (const e of enemiesNear(u, W, u.P.x, u.P.z, (s.r || 260) * 0.6)) e.slow = Math.max(e.slow, 2.5);
      puff(W, u.P.x, 10, u.P.z, 16, '#e6f6ff', 160, 9);
      SFX.play('sizzle');
    },
  };

  // ---------- China's abilities ----------
  // The DeepSeek moment: cheap, efficient AI, and suddenly the expensive hardware is worth a lot less.
  SKILLS.chip_crash = {
    when: (u, W) => W.units.some(e => e.alive && e.team !== u.team && (e.t.cost >= 500 || isMachine(e))),
    cast(u, W, T, d, s) {
      if (W.fx) W.fx.push({ kind: 'chip_crash', life: 2.6, max: 2.6 });
      later(W, 0.7, () => {
        if (!u.alive) return;
        let shown = 0;
        for (const e of W.units) {
          if (!e.alive || e.team === u.team || !(e.t.cost >= 500 || isMachine(e))) continue;
          if ((e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2 > 1000 * 1000) continue;
          hurt(e, e.t.hp * (s.frac || 0.22), 0, 120, 0, null, W, u, PIERCE);
          if (e.alive && !e.t.colossal) { e.stun = Math.max(e.stun, 1.2); e.act = 'idle'; }
          if (shown++ < 4) callout(W, e, '-17%', '#ff5a5a');
        }
        W.shake = Math.max(W.shake, 10);
        SFX.play('chip_crash');
      });
    },
  };
  // Distillation: take what makes the enemy strong.
  SKILLS.chip_distill = {
    cast(u, W, T, d, s) {
      T.overclock = 0; T.inspired = 0; T.buff = 0; T.ward = 0;
      u.buff = Math.max(u.buff, 6); u.hp = Math.min(u.t.hp, u.hp + u.t.hp * 0.15);
      if (W.fx) W.fx.push({ kind: 'chip_link', a: T, b: u, color: '#7fb0ff', life: 0.8, max: 0.8 });
      glowAt(W, T, ['#7fb0ff', '#ffffff'], 10, 3);
      SFX.play('slurp');
    },
  };
  SKILLS.chip_moe = {
    when: (u, W, T, d, s) => owned(u, W, 'expert') < (s.max || 6),
    cast(u, W, T, d, s) {
      for (let i = 0; i < (s.n || 3); i++) { const n = spawnNear(u, W, 'expert', -20, (i - 1) * 50); glowAt(W, n, ['#7fb0ff', '#ffffff'], 6, 2); }
      SFX.play('bubble');
    },
  };
  SKILLS.chip_open = {
    cast(u, W, T, d, s) {
      for (const a of alliesNear(u, W, u.P.x, u.P.z, s.r || 420)) {
        a.hp = Math.min(a.t.hp, a.hp + a.t.hp * 0.15); a.inspired = Math.max(a.inspired, s.dur || 6);
        glowAt(W, a, ['#9fe8ff', '#ffffff'], 4, 2.5);
      }
      W.flashes.push({ x: u.P.x, y: 4, z: u.P.z, life: 0.6, max: 0.6, r: s.r || 420, heal: true });
      SFX.play('chime');
    },
  };
  // Huawei's Da Vinci cores: a bolt each for the three nearest enemies.
  SKILLS.chip_davinci = {
    cast(u, W, T, d, s) {
      const list = enemiesNear(u, W, u.P.x, u.P.z, (u.t.range || 340) + 40).sort((a, b) => dist2(a, u) - dist2(b, u)).slice(0, s.n || 3);
      list.forEach((e, i) => later(W, 0.1 * i, () => {
        if (!u.alive || !e.alive) return;
        hurt(e, s.dmg, 0, 80, 0, null, W, u);
        W.beams.push({ a: u, b: e, life: 0.18, laser: true });
        SFX.play('pew');
      }));
    },
  };
  SKILLS.chip_beam5g = {
    cast(u, W, T, d, s) {
      const c = u.body.pts[J.HEAD];
      fireBeam(u, W, T, { dmg: s.dmg, knock: 260, width: 18, color: '#ff6fd8', beamW: 0.6, from: { x: c.x, y: c.y + 40 * u.S, z: c.z }, flashR: 50, shake: 2 });
      SFX.play('chip_beep');
    },
  };
  SKILLS.chip_dropbomb = {
    cast(u, W, T, d, s) {
      const c = u.body.pts[J.PELVIS];
      const p = spawnProj(W, 'chip_bomb', { x: c.x, y: c.y - 6, z: c.z }, { x: (T.P.x - c.x) * 0.5, y: -60, z: (T.P.z - c.z) * 0.5 }, u);
      p.dmg = s.dmg || 40; p.knock = 420;
      SFX.play('whoosh');
    },
  };
  SKILLS.chip_launch = {
    when: (u, W, T, d, s) => owned(u, W, 'djidrone') < (s.max || 4),
    cast(u, W) { spawnNear(u, W, 'djidrone', -20, (R() - 0.5) * 40); SFX.play('chip_buzz'); },
  };
  // A drone light show: everyone underneath stops to look up.
  SKILLS.chip_lightshow = {
    cast(u, W, T, d, s) {
      for (const e of enemiesNear(u, W, T.P.x, T.P.z, s.r || 220)) if (!isMachine(e) && !e.t.colossal) { e.daze = Math.max(e.daze, s.dur || 1.6); e.act = 'idle'; }
      for (let i = 0; i < 4; i++) glowBits(W, T.P.x + RR(-80, 80), 160 + RR(0, 60), T.P.z + RR(-80, 80), 10, ['#ffd166', '#5ff2ff', '#ff6fd8', '#9bff3a'], 80, 4);
      SFX.play('chime');
    },
  };
  // A backflip on the spot: nothing lands while it's in the air.
  SKILLS.chip_flip = {
    cast(u) {
      for (const q of u.body.pts) addVel(q, 0, 300, 0);
      u.hard = 0.9; u.recover = 1;
      SFX.play('boing');
    },
  };
  SKILLS.chip_ram = {
    cast(u, W, T, d, s) {
      u.ramX = (T.P.x - u.P.x) / d; u.ramZ = (T.P.z - u.P.z) / d;
      u.ramT = Math.min(1.1, (d + 60) / (s.speed || 560)); u.ramSp = s.speed || 560;
      u.ramHit = []; u.ramDmg = s.dmg; u.ramKnock = s.knock || 1000;
      SFX.play('whoosh');
    },
  };
  SKILLS.chip_charge = {
    cast(u, W, T, d, s) {
      later(W, (s.lock || 2) * 0.9, () => { if (u.alive) { u.hp = Math.min(u.t.hp, u.hp + u.t.hp * (s.heal || 0.4)); glowAt(W, u, ['#9bff3a', '#ffffff'], 14, 3); } });
      SFX.play('chime');
    },
  };
  // A robot vacuum underfoot: anyone who steps on it goes down.
  SKILLS.chip_trip = {
    when: (u, W, T) => !T.t.steadfast && !T.t.colossal && !T.t.fly && T.S < 2,
    cast(u, W, T) {
      const pts = T.body.pts, k = 1 / T.mass;
      for (const j of [J.LFOOT, J.RFOOT, J.LKNEE, J.RKNEE]) addVel(pts[j], T.fx * 300 * k, 200 * k, T.fz * 300 * k);
      T.stun = Math.max(T.stun, 1); T.act = 'idle';
      hurt(T, 6, 0, 0, 0, null, W, u);
      SFX.play('slip');
    },
  };
  // TikTok's For You page: the people near the target stop and scroll.
  SKILLS.chip_fyp = {
    when: (u, W, T, d, s) => enemiesNear(u, W, T.P.x, T.P.z, s.r || 170).some(hasPhone),
    cast(u, W, T, d, s) {
      let shown = false;
      for (const e of enemiesNear(u, W, T.P.x, T.P.z, s.r || 170)) {
        if (!hasPhone(e)) continue;
        e.daze = Math.max(e.daze, s.dur || 2.2); e.act = 'idle';
        if (!shown) { shown = true; callout(W, e, 'just one more video...', '#ffffff'); }
      }
      SFX.play('chip_beep');
    },
  };
  SKILLS.chip_viral = {
    when: (u, W, T, d, s) => !u.owner && owned(u, W, 'tiktok') < (s.max || 2),
    cast(u, W) { const n = spawnNear(u, W, 'tiktok', 20, (R() - 0.5) * 60); glowAt(W, n, ['#ff4f9a', '#5ff2ff'], 12, 3); SFX.play('strum'); },
  };
  SKILLS.chip_solder = {
    when: (u, W) => alliesNear(u, W, u.P.x, u.P.z, 300).some(a => (a.t.robot || isMachine(a)) && a.hp < a.t.hp * 0.85),
    cast(u, W, T, d, s) {
      let best = null;
      for (const a of alliesNear(u, W, u.P.x, u.P.z, 300)) if ((a.t.robot || isMachine(a)) && (!best || a.hp / a.t.hp < best.hp / best.t.hp)) best = a;
      best.hp = Math.min(best.t.hp, best.hp + best.t.hp * (s.heal || 0.35));
      const c = best.body.pts[J.CHEST];
      sparks(W, c.x, c.y, c.z, 10);
      if (W.fx) W.fx.push({ kind: 'chip_link', a: u, b: best, color: '#ffb347', life: 0.5, max: 0.5 });
      SFX.play('zap');
    },
  };
  SKILLS.chip_proto = {
    when: (u, W, T, d, s) => owned(u, W, 'robodog') < (s.max || 2),
    cast(u, W) { const n = spawnNear(u, W, 'robodog', 20, 30); sparks(W, n.P.x, 20, n.P.z, 12); SFX.play('keys'); },
  };

  // ---------- sounds ----------
  Object.assign(EXTRA_SFX, {
    chip_crash: (tone, noise) => { tone(880, 110, 1.1, 'sawtooth', 0.07); noise(0.6, 'lowpass', 500, 0.3); },
    chip_beep: tone => { tone(1760, 1760, 0.06, 'square', 0.04); setTimeout(() => tone(2200, 2200, 0.06, 'square', 0.04), 80); },
    chip_buzz: (tone, noise) => { noise(0.4, 'bandpass', 3200, 0.12); tone(220, 240, 0.4, 'sawtooth', 0.03); },
    chip_whale: tone => { tone(160, 90, 1.2, 'sine', 0.12); tone(240, 140, 1.0, 'triangle', 0.05); },
  });

  // ---------- units ----------
  const C_ = o => Object.assign({ block: 0, weapon: 'none', hat: 'none', anim: 0.6, tick: 'chips' }, o);
  Object.assign(TYPES, {
    // ----- Nvidia -----
    jensenceo: C_({ name: 'Jensen Huang (Keynote)', cost: 2200, hp: 340, S: 1, speed: 50, range: 320, dmg: 34, cd: 1.6, knock: 260, style: 'throw', proj: 'chip_gpu', anim: 0.8, weapon: 'gpu', hat: 'jensen', human: true,
      skills: [
        { id: 'chip_buymore', cd: 20, first: 4, lock: 0.8, pose: 'raise', max: 1, call: 'THE MORE YOU BUY, THE MORE YOU SAVE!', color: '#9bff3a' },
        { id: 'chip_jacket', cd: 18, hp: 0.6, lock: 0.5, pose: 'guard', dur: 3, call: 'LEATHER JACKET', color: '#d8d4cc' },
        { id: 'chip_accelerate', cd: 15, first: 5, lock: 0.8, pose: 'raise', r: 420, dur: 6, call: 'ACCELERATED COMPUTING!', color: '#76b900' },
        { id: 'chip_sign', cd: 14, first: 7, lock: 0.7, pose: 'point' },
        { id: 'chip_factory', once: true, first: 14, lock: 1, pose: 'raise', call: 'THIS IS AN AI FACTORY', color: '#76b900', big: true },
      ],
      blurb: 'On stage in the leather jacket. Hands out free GPUs, signs your hardware, accelerates the whole army, and builds an AI factory mid-battle.' }),
    blackwell: C_({ name: 'Blackwell Superchip', cost: 1400, hp: 950, S: 2, speed: 40, range: 420, dmg: 30, cd: 1.3, knock: 260, style: 'laser', chain: 1, anim: 0.5, body: 'chip_superchip', heavy: 3, overheat: 8, overclockable: true, hardware: true,
      skills: [
        { id: 'chip_fp4', cd: 10, first: 4, range: 460, lock: 0.7, dmg: 70, call: 'FP4 INFERENCE', color: '#9bff3a' },
        { id: 'chip_tensor', cd: 9, first: 6, range: 420, lock: 0.6, n: 3, dmg: 24 },
        { id: 'chip_nvlink', cd: 14, first: 6, lock: 0.6, r: 320, call: 'NVLINK', color: '#76b900' },
      ],
      blurb: 'Two dies, one superchip, walking. A huge inference beam, bursts of tensor-core fire, and NVLink to power up nearby hardware. Runs hot.' }),
    dgx: C_({ name: 'DGX Server Rack', cost: 900, hp: 750, S: 1.4, speed: 0, range: 520, dmg: 0, cd: 99, knock: 0, style: 'none', body: 'chip_rack', heavy: 10, steadfast: true, hardware: true,
      skills: [{ id: 'chip_spinup', cd: 6, first: 1.5, lock: 0.4, max: 4 }],
      blurb: 'Can\'t move. Spins up AI agents, up to four at a time.' }),
    aiagent: C_({ name: 'AI Agent', cost: 0, hp: 80, S: 0.8, speed: 80, range: 220, dmg: 13, cd: 1, knock: 80, style: 'laser', chain: 1, body: 'chip_agent', fly: 22, hardware: true, tick: undefined,
      blurb: 'A floating agent from a DGX rack.' }),
    cudadev: C_({ name: 'CUDA Developer', cost: 300, hp: 90, S: 1, speed: 48, range: 220, dmg: 0, cd: 99, knock: 0, style: 'none', support: true, anim: 0.8, weapon: 'laptop', hat: 'chip_hoodie', human: true, kernels: 200,
      skills: [{ id: 'chip_moat', cd: 13, first: 4, lock: 0.8, pose: 'both', r: 320, dur: 5, call: 'CUDA MOAT', color: '#76b900' }],
      blurb: 'Writes the kernels: allied hardware nearby hits harder and fires faster. The CUDA moat shields it.' }),
    gamer: C_({ name: 'GeForce Gamer', cost: 260, hp: 60, S: 0.95, speed: 56, range: 280, dmg: 5, cd: 0.55, knock: 60, style: 'laser', chain: 1, anim: 0.3, hat: 'chip_headset', human: true, overclockable: true,
      skills: [{ id: 'chip_rtx', cd: 8, first: 3, range: 320, lock: 0.4, pose: 'point', n: 3, dmg: 20, call: 'RTX ON', color: '#9bff3a' },
        { id: 'chip_ragequit', hp: 0.3, once: true, range: 320, lock: 0.5, pose: 'throw', dmg: 60, call: 'RAGE QUIT', color: '#ff6b6b' }],
      blurb: 'Clicks very fast. RTX on: a ray-traced beam that bounces between enemies. When it\'s going badly, throws the keyboard and runs.' }),
    twin: C_({ name: 'Omniverse Digital Twin', cost: 500, hp: 90, S: 1, speed: 48, range: 260, dmg: 12, cd: 1.4, knock: 60, style: 'laser', chain: 1, hat: 'chip_vr', human: true,
      skills: [{ id: 'chip_twin', cd: 16, first: 3, lock: 1, pose: 'both', life: 10, call: 'DIGITAL TWIN', color: '#7fe8ff' }],
      blurb: 'Simulates an ally and makes a hologram copy of it that fights for a while, then fades.' }),
    isaac: C_({ name: 'Isaac Robot', cost: 450, hp: 300, S: 1.1, speed: 66, reach: 34, dmg: 30, cd: 0.75, knock: 260, style: 'punch', hat: 'chip_isaac', hardware: true, robot: true, dodge: 0.15, learns: true, buffDmg: 1.4,
      skills: [{ id: 'chip_kick', cd: 6, first: 2, range: 70, lock: 0.5, pose: 'guard', dmg: 60, knock: 450, r: 55 },
        { id: 'chip_sim2real', cd: 16, hp: 0.5, lock: 0.6, pose: 'guard', dur: 1.5, heal: 0.15, call: 'SIM-TO-REAL', color: '#7fe8ff' }],
      blurb: 'Trained in simulation. Kicks, repairs itself, and after its first kill it\'s learned: it hits harder for the rest of the fight.' }),
    cooler: C_({ name: 'Liquid Cooling Engineer', cost: 280, hp: 95, S: 1, speed: 52, range: 260, dmg: 10, cd: 0.9, knock: 60, style: 'gun', proj: 'chip_coolant', weapon: 'chip_hose', hat: 'chip_cooler', human: true,
      skills: [{ id: 'chip_flush', cd: 10, first: 3, lock: 0.8, pose: 'both', r: 260, call: 'COOLANT FLUSH', color: '#7fd6ff' }],
      blurb: 'Coolant spray slows whoever it hits. A flush makes allied hardware ready to fire again at once and stops it overheating.' }),
    // ----- China's tech industry -----
    deepseek: C_({ name: 'DeepSeek Whale', cost: 1300, hp: 1250, S: 2.4, speed: 58, range: 380, dmg: 32, cd: 1.3, knock: 220, style: 'gun', proj: 'chip_token', body: 'chip_whale', fly: 32, heavy: 2, buffDmg: 1.4,
      skills: [
        { id: 'chip_crash', once: true, first: 6, lock: 1.4, pose: 'raise', frac: 0.28, call: 'THE DEEPSEEK MOMENT', color: '#6fa8ff', big: true },
        { id: 'chip_distill', cd: 10, first: 4, range: 420, lock: 0.6, call: 'DISTILLATION', color: '#9fc8ff' },
        { id: 'chip_moe', cd: 15, first: 8, lock: 0.8, n: 3, max: 6, call: 'MIXTURE OF EXPERTS', color: '#6fa8ff' },
        { id: 'chip_open', cd: 18, first: 12, lock: 0.8, r: 420, dur: 6, call: 'OPEN WEIGHTS', color: '#9fe8ff' },
      ],
      blurb: 'Cheap, efficient and floating overhead. The DeepSeek moment knocks a chunk off every expensive enemy at once; distillation steals buffs; a mixture of experts; open weights for everyone.' }),
    expert: C_({ name: 'Expert', cost: 0, hp: 90, S: 0.8, speed: 85, range: 240, dmg: 12, cd: 1, knock: 60, style: 'gun', proj: 'chip_token', body: 'chip_whale', fly: 45, tick: undefined,
      blurb: 'One of the mixture of experts.' }),
    ascend: C_({ name: 'Ascend Chip', cost: 520, hp: 280, S: 1.1, speed: 44, range: 340, dmg: 22, cd: 1.3, knock: 160, style: 'laser', body: 'chip_chip', heavy: 1.5, hardware: true,
      skills: [{ id: 'chip_davinci', cd: 8, first: 3, range: 360, lock: 0.5, n: 3, dmg: 32, call: 'DA VINCI CORES', color: '#ff6b6b' }],
      blurb: 'Huawei\'s AI chip on legs. A steady beam, and its Da Vinci cores fire at three enemies at once. Never overheats.' }),
    tower5g: C_({ name: '5G Tower', cost: 650, hp: 650, S: 1.6, speed: 0, range: 520, dmg: 0, cd: 99, knock: 0, style: 'none', body: 'chip_tower', heavy: 10, steadfast: true, signal: 280,
      skills: [{ id: 'chip_beam5g', cd: 5, first: 2, range: 520, lock: 0.4, dmg: 45 }],
      blurb: 'Can\'t move. Its signal speeds up allies nearby and jams enemy hardware, robots and drones (slower to move and to fire); it also beams anything in range.' }),
    djidrone: C_({ name: 'Drone', cost: 110, hp: 45, S: 0.7, speed: 100, range: 50, dmg: 0, cd: 99, knock: 0, style: 'none', body: 'chip_drone', fly: 110,
      skills: [{ id: 'chip_dropbomb', cd: 3.5, first: 1, range: 70, lock: 0.2, dmg: 40 }],
      blurb: 'A quadcopter. Out of reach of anyone who can\'t shoot; drops small charges on whoever is underneath.' }),
    dronepilot: C_({ name: 'Drone Pilot', cost: 450, hp: 85, S: 1, speed: 50, range: 300, dmg: 0, cd: 99, knock: 0, style: 'none', weapon: 'chip_controller', hat: 'chip_pilot', human: true,
      skills: [{ id: 'chip_launch', cd: 6, first: 1, lock: 0.5, pose: 'both', max: 4 },
        { id: 'chip_lightshow', cd: 16, first: 6, range: 400, lock: 1, pose: 'raise', r: 220, dur: 1.6, call: 'DRONE LIGHT SHOW', color: '#ffd166' }],
      blurb: 'Keeps four drones in the air, and puts on a light show that everyone stops to watch.' }),
    robodog: C_({ name: 'Robot Dog', cost: 130, hp: 140, S: 0.9, speed: 120, reach: 22, dmg: 22, cd: 0.7, knock: 160, style: 'pounce', anim: 0.45, body: 'chip_robodog', dodge: 0.2, robot: true,
      skills: [{ id: 'chip_flip', cd: 10, first: 3, hp: 0.6, lock: 0.3, call: 'BACKFLIP!', color: '#ffd166' }],
      blurb: 'Unitree-style: fast, cheap, and it does backflips to get out of trouble.' }),
    kungfubot: C_({ name: 'Kung Fu Robot', cost: 450, hp: 310, S: 1.05, speed: 70, reach: 34, dmg: 30, cd: 0.65, knock: 280, style: 'punch', hat: 'chip_kungfu', robot: true, kipup: true,
      skills: [{ id: 'chip_kick', cd: 5, first: 2, range: 70, lock: 0.5, pose: 'guard', dmg: 60, knock: 500, r: 60, call: 'TORNADO KICK', color: '#ffb347' },
        { id: 'chip_flip', cd: 9, hp: 0.6, lock: 0.4 }],
      blurb: 'A humanoid robot that does martial arts. Spinning kicks, backflips, and it springs straight back up when knocked down.' }),
    byd: C_({ name: 'BYD Electric Car', cost: 600, hp: 440, S: 1.4, speed: 100, reach: 40, dmg: 36, cd: 1.2, knock: 600, style: 'shove', body: 'chip_car', heavy: 4, steadfast: true, robot: true,
      skills: [{ id: 'chip_ram', cd: 7, first: 1.5, range: 460, min: 90, lock: 0.9, dmg: 45, knock: 800, speed: 560, call: '0-100 IN 3 SECONDS', color: '#7fe8ff' },
        { id: 'chip_charge', cd: 20, hp: 0.5, lock: 2, heal: 0.4, call: 'FLASH CHARGE', color: '#9bff3a' }],
      blurb: 'Silent and quick. Rams straight through a line of enemies, and flash-charges to heal.' }),
    robotvac: C_({ name: 'Xiaomi Robot Vacuum', cost: 90, hp: 60, S: 0.7, speed: 80, reach: 18, dmg: 8, cd: 0.8, knock: 260, style: 'shove', body: 'chip_vac', robot: true, vacuum: 45,
      skills: [{ id: 'chip_trip', cd: 5, range: 40, lock: 0.2 }],
      blurb: 'Hoovers up arrows, bullets and bolts flying past it, and trips anyone who steps on it.' }),
    tiktok: C_({ name: 'TikTok Trend', cost: 350, hp: 80, S: 0.95, speed: 54, range: 260, dmg: 0, cd: 99, knock: 0, style: 'none', weapon: 'chip_phone', hat: 'chip_trend', human: true,
      skills: [{ id: 'chip_fyp', cd: 9, first: 2, range: 300, lock: 0.8, pose: 'point', r: 170, dur: 1.6, call: 'FOR YOU PAGE', color: '#ff4f9a' },
        { id: 'chip_viral', cd: 16, first: 6, lock: 0.8, pose: 'raise', max: 1, call: 'GOING VIRAL', color: '#5ff2ff' }],
      blurb: 'Never fights. People near its target stop to scroll; then it goes viral and there are two of them.' }),
    labubu: C_({ name: 'Labubu', cost: 60, hp: 50, S: 0.6, speed: 105, reach: 16, dmg: 11, cd: 0.6, knock: 120, style: 'pounce', anim: 0.45, body: 'chip_labubu', dodge: 0.15, onStart: 'chip_blindbox', labubu: true,
      blurb: 'Pop Mart\'s toothy little monster, by the dozen. Each one is a blind box: one in twelve is the secret edition. Three together get excited.' }),
    labubusecret: C_({ name: 'Labubu (Secret Edition)', cost: 0, hp: 180, S: 0.8, speed: 110, reach: 20, dmg: 26, cd: 0.6, knock: 260, style: 'pounce', anim: 0.45, body: 'chip_labubu', secret: true, dodge: 0.25, labubu: true,
      blurb: 'The one everybody wanted.' }),
    hwengineer: C_({ name: 'Hardware Engineer', cost: 300, hp: 95, S: 1, speed: 54, reach: 30, dmg: 16, cd: 0.9, knock: 160, style: 'chop', weapon: 'chip_iron', hat: 'chip_engineer', human: true,
      skills: [{ id: 'chip_solder', cd: 6, first: 2, lock: 0.6, pose: 'both', heal: 0.35 },
        { id: 'chip_proto', cd: 16, first: 5, lock: 1, pose: 'crouch', max: 2, call: 'OVERNIGHT PROTOTYPE', color: '#ffb347' }],
      blurb: 'Shenzhen-fast. Solders damaged robots and hardware back together and builds a robot dog overnight.' }),
  });
  TYPES.aiagent.tick = undefined; TYPES.expert.tick = undefined;
  // The CUDA moat: allied hardware close by is shielded for a while.
  SKILLS.chip_moat = {
    cast(u, W, T, d, s) {
      for (const a of alliesNear(u, W, u.P.x, u.P.z, s.r || 320)) {
        if (!isMachine(a) && !a.t.overclockable) continue;
        a.ward = Math.max(a.ward, s.dur || 5);
        if (W.fx) W.fx.push({ kind: 'chip_link', a: u, b: a, color: '#76b900', life: 0.6, max: 0.6 });
      }
      SFX.play('chime');
    },
  };

  ORDER.push('jensenceo', 'blackwell', 'dgx', 'cudadev', 'gamer', 'twin', 'isaac', 'cooler',
    'deepseek', 'ascend', 'tower5g', 'djidrone', 'dronepilot', 'robodog', 'kungfubot', 'byd', 'robotvac', 'tiktok', 'labubu', 'hwengineer');

  // ---------- maps ----------
  const HALL = { x: FIELD_X + 80, z0: -60, z1: FIELD_Z + 60 };
  // An AI data centre: rows of server racks with a wide cold aisle down the middle and cross-aisles between.
  const DATACENTER = (() => {
    const b = [], xs = [[-660, -460], [-400, -200], [-140, 140], [200, 400], [460, 660]];
    for (const [z0, z1, h] of [[40, 70, 72], [120, 150, 72], [190, 220, 72], [340, 370, 48], [410, 440, 48], [490, 520, 48]]) {
      for (const [x0, x1] of xs) b.push([x0, x1, z0, z1, h, 'rack']);
    }
    return b;
  })();
  // Shenzhen's electronics market at night: rows of stalls you can climb onto, kiosks, shops at the corners.
  const SHENZHEN = (() => {
    const b = [];
    for (const [z0, z1] of [[70, 96], [150, 176], [384, 410], [464, 490]]) {
      for (const [x0, x1] of [[-620, -440], [-380, -200], [200, 380], [440, 620]]) b.push([x0, x1, z0, z1, 22, 'stall']);
    }
    b.push([-40, 40, 110, 160, 30, 'kiosk'], [-40, 40, 400, 450, 30, 'kiosk']);
    b.push([-720, -650, 0, 70, 58, 'shop'], [650, 720, 0, 70, 58, 'shop'], [-720, -650, 500, 560, 40, 'shop'], [650, 720, 500, 560, 40, 'shop']);
    return b;
  })();
  // A keynote hall: the stage on the west side, tiered audience seating rising to the east, an aisle down the middle.
  const KEYNOTE = (() => {
    const b = [[-720, -540, 110, 450, 26, 'kstage'], [-540, -510, 230, 330, 13, 'kstep']];
    [180, 250, 320, 390, 460, 530, 600].forEach((x0, i) => {
      const h = 8 + i * 4;
      b.push([x0, x0 + 40, 30, 250, h, 'seats'], [x0, x0 + 40, 310, 530, h, 'seats']);
    });
    return b;
  })();
  Object.assign(MAPS, {
    datacenter: {
      name: 'AI Data Center', blurb: 'Rows of server racks humming in the dark. A wide aisle down the middle; only the biggest machines climb the racks.',
      env: { friction: 0.62, blocks: DATACENTER, bounds: HALL },
      look: {
        skyTop: '#05070c', horizon: '#0b1118', fog: [1800, 5600], ground: '#14181e', stripes: ['#232931', '#20262d'], groundPaint: 'chip_floor',
        hemi: ['#a8dcff', '#0c1014', 0.72], sun: ['#d8eeff', 0.5], sunPos: [-300, 1800, 300], hills: null,
        scenery: 'district', district: 'chip_datacenter', clouds: null,
      },
    },
    shenzhen: {
      name: 'Shenzhen Electronics Market', blurb: 'Night in the electronics market: rows of stalls anyone can climb onto, neon billboards, and a drone light show overhead.',
      env: { friction: 0.68, blocks: SHENZHEN, bounds: HALL },
      look: {
        skyTop: '#0a0a20', horizon: '#3a2a4e', fog: [2400, 8200], ground: '#46464e', stripes: ['#62626a', '#5c5c64'], groundPaint: 'chip_tiles',
        hemi: ['#c0b0ff', '#2a2430', 0.66], sun: ['#ffd8f0', 0.42], sunPos: [-900, 1500, 500], hills: null,
        scenery: 'district', district: 'chip_shenzhen', clouds: { color: '#2a2a44', count: 6 }, stars: true,
      },
    },
    keynote: {
      name: 'Keynote Hall', blurb: 'A launch keynote: the stage and its giant screen at one end, rising rows of seats at the other.',
      env: { friction: 0.55, blocks: KEYNOTE, bounds: HALL },
      look: {
        skyTop: '#040406', horizon: '#0a0a10', fog: [2200, 6400], ground: '#121216', stripes: ['#1c1c22', '#19191f'], groundPaint: 'chip_carpet',
        hemi: ['#e0ffd8', '#0e0e10', 0.58], sun: ['#ffffff', 0.55], sunPos: [-200, 1600, 600], hills: null,
        scenery: 'district', district: 'chip_keynote', clouds: null,
      },
    },
  });
  MAP_ORDER.push('datacenter', 'shenzhen', 'keynote');

  // ---------- battles ----------
  Object.assign(EXTRA_PRESETS, {
    chipNvidiaDC: { name: 'Nvidia: the AI factory', build: (L, t) => {
      put(L, 'jensenceo', t, [[330, 280]]); put(L, 'blackwell', t, [[380, 245], [380, 315]]);
      put(L, 'dgx', t, [[560, 95], [560, 465]]); put(L, 'gpu', t, [[240, 250], [240, 310], [430, 175]]);
      put(L, 'cudadev', t, [[480, 260], [480, 300]]); put(L, 'cooler', t, [[300, 175]]); put(L, 'gamer', t, [[300, 395], [170, 175], [170, 395]]);
    } },
    chipChinaDC: { name: 'China: Huawei\'s answer', build: (L, t) => {
      put(L, 'ascend', t, [[240, 250], [240, 310], [320, 220], [320, 340], [420, 175], [420, 395], [300, 95], [300, 465], [480, 250], [480, 310]]);
      put(L, 'tower5g', t, [[580, 175], [580, 395]]); put(L, 'hwengineer', t, [[520, 250], [520, 310], [430, 95]]);
      put(L, 'deepseek', t, [[620, 280]]); put(L, 'kungfubot', t, [[180, 220], [180, 340]]);
      put(L, 'robodog', t, [[160, 95], [160, 465]]); put(L, 'dronepilot', t, [[520, 465]]);
    } },
    chipNvidiaStage: { name: 'Nvidia: the expensive lineup', build: (L, t) => {
      put(L, 'jensenceo', t, [[620, 280]]); put(L, 'blackwell', t, [[420, 280]]); put(L, 'dgx', t, [[560, 200]]);
      put(L, 'gpu', t, [[330, 240], [330, 320]]); put(L, 'gamer', t, [[250, 220], [250, 340]]);
    } },
    chipDeepSeek: { name: 'China: the DeepSeek moment', build: (L, t) => {
      put(L, 'deepseek', t, [[420, 280]]); put(L, 'hwengineer', t, [[300, 250], [300, 310]]);
      put(L, 'ascend', t, [[360, 200], [360, 360], [480, 220], [480, 340], [250, 280]]); put(L, 'kungfubot', t, [[240, 220], [240, 340]]);
      put(L, 'tower5g', t, [[560, 280]]); put(L, 'robotvac', t, [[200, 250], [200, 310]]);
    } },
    chipNvidiaRobots: { name: 'Nvidia: Isaac and the digital twins', build: (L, t) => {
      put(L, 'isaac', t, [[200, 230], [200, 330], [260, 200], [260, 370]]);
      put(L, 'twin', t, [[360, 240], [360, 320]]); put(L, 'gamer', t, [[320, 200], [320, 360]]);
      put(L, 'cooler', t, [[430, 220]]); put(L, 'dgx', t, [[560, 280]]);
    } },
    chipChinaRobots: { name: 'China: Unitree, DJI and BYD', build: (L, t) => {
      put(L, 'kungfubot', t, [[200, 240], [200, 320], [240, 200], [240, 360]]);
      put(L, 'robodog', t, [[160, 220], [160, 260], [160, 300], [160, 340], [180, 280]]);
      put(L, 'byd', t, [[330, 230], [330, 330]]); put(L, 'dronepilot', t, [[440, 230]]); put(L, 'tiktok', t, [[440, 330]]);
      put(L, 'ascend', t, [[380, 180], [380, 380]]); put(L, 'robotvac', t, [[280, 250], [280, 310]]); put(L, 'hwengineer', t, [[400, 280]]);
    } },
    chipNvidiaKeynote: { name: 'Nvidia: GTC keynote', build: (L, t) => {
      put(L, 'jensenceo', t, [[620, 280]]); put(L, 'cudadev', t, [[600, 200], [600, 360]]);
      put(L, 'gamer', t, [[420, 230], [420, 330], [470, 280]]);
      put(L, 'gpu', t, [[500, 280], [330, 280]]); put(L, 'twin', t, [[560, 280]]); put(L, 'isaac', t, [[280, 250], [280, 310]]);
    } },
    chipConsumer: { name: 'China: the consumer tech swarm', build: (L, t) => {
      put(L, 'tiktok', t, [[300, 230], [300, 330]]);
      put(L, 'labubu', t, [[200, 230], [200, 280], [200, 330], [170, 255], [170, 305], [230, 255], [230, 305]]);
      put(L, 'byd', t, [[450, 230], [450, 330]]);
      put(L, 'kungfubot', t, [[260, 200], [260, 360], [320, 280]]); put(L, 'deepseek', t, [[560, 280]]); put(L, 'ascend', t, [[400, 200], [400, 360]]);
    } },
  });
  Object.assign(EXTRA_SCENARIOS, {
    chiprace: { name: 'Nvidia vs China: The AI chip race', sides: ['chipNvidiaDC', 'chipChinaDC'], map: 'datacenter', unlimited: true },
    deepseekmoment: { name: 'Nvidia vs China: The DeepSeek moment', sides: ['chipNvidiaStage', 'chipDeepSeek'], map: 'keynote', unlimited: true },
    robotrumble: { name: 'Nvidia vs China: Shenzhen robot rumble', sides: ['chipNvidiaRobots', 'chipChinaRobots'], map: 'shenzhen', unlimited: true },
    keynoteshow: { name: 'Nvidia vs China: Keynote showdown', sides: ['chipNvidiaKeynote', 'chipConsumer'], map: 'keynote', unlimited: true },
  });
})();
