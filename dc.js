'use strict';
// DC Comics: the Justice League and some of its stranger friends, Batman's rogues' gallery, Apokolips, Task Force X
// and Starro the Conqueror. A few famous faces and a lot of less famous ones (Kite Man: "Hell yeah!").
// Units, abilities and battles. Simulation only; paint_dc.js draws it all.

(() => {
  const BASE = { block: 0, weapon: 'none', anim: 0.6, tick: 'dc' };
  const U = (o, ...mix) => Object.assign({}, BASE, ...mix, o);
  const HUMAN = { human: true };
  // Melee fighters that throw up a comic-book sound effect every few blows.
  const POW = ['POW!', 'BAM!', 'WHAM!', 'BIFF!', 'KAPOW!', 'THWACK!', 'ZOK!', 'SOCK!'];
  const POW_COL = ['#ffe14a', '#ff7a3a', '#7fe8ff', '#ff5fb0', '#ffd23a', '#9fff6a', '#c9a0ff', '#ffb347'];

  // ---------- helpers ----------
  const fx = (W, o) => { if (W.fx) W.fx.push(o); };
  // Words floating at a point (a sound effect where a blow lands), rather than over someone's head.
  const say = (W, x, y, z, text, color, big, life) => { if (W.callouts) W.callouts.push({ x, y, z, life: life || 1.1, max: life || 1.1, text, color, big }); };
  const sayAt = (W, e, text, color, big) => { const c = e.body.pts[J.CHEST]; say(W, c.x, c.y + 22 * e.S, c.z, text, color, big); };
  const dist = (a, b) => Math.sqrt((a.P.x - b.P.x) ** 2 + (a.P.z - b.P.z) ** 2);
  const owned = (u, W, key) => { let n = 0; for (const e of W.units) if (e.alive && e.owner === u && (!key || e.key === key)) n++; return n; };
  const canStun = e => !e.t.steadfast && !e.t.colossal;
  const stunE = (e, t) => { if (e.alive && canStun(e)) { e.stun = Math.max(e.stun, t); e.act = 'idle'; } };
  // Moves a whole body to (x, z) without changing its speed: blinks, teleports, super-speed.
  function blink(u, x, z) {
    x = clamp(x, -FIELD_X + 10, FIELD_X - 10); z = clamp(z, 10, FIELD_Z - 10);
    const p = u.P, mx = x - p.x, mz = z - p.z;
    for (const q of u.body.pts) { q.x += mx; q.z += mz; q.px += mx; q.pz += mz; }
    u.anchored = false;
  }
  // Pulls e toward (x, z): lassos, hooks, chains.
  function yank(e, x, z, k, up) {
    const dx = x - e.P.x, dz = z - e.P.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    const v = Math.min(k, d * 2.4) / Math.max(1, Math.sqrt(e.mass));
    for (const q of e.body.pts) addVel(q, dx / d * v, up, dz / d * v);
  }
  // Swaps a unit into another type where it stands (Zatanna's rabbits, and back again).
  function swapType(u, key) {
    const t = TYPES[key], x = u.P.x, z = u.P.z;
    if (u.held) dropVictim(u);
    u.key = key; u.t = t; u.S = t.S;
    u.body = standBody(x, z, u.S, u.fx >= 0 ? 1 : -1, t);
    u.mass = u.S * u.S * (t.heavy || 1); u.r = 9 * u.S * Math.sqrt(t.fat || 1);
    u.armorHP = t.armorHP || 0; u.armorOff = false; u.skT = null; u.startedFor = t;
    Object.assign(u, { act: 'idle', stun: 0, recover: 0.4, cdT: 0.5, leaping: false, anchored: false, target: null, retarget: 0, casting: 0 });
  }
  // A unit fights for u's side for a while (the Anti-Life Equation, Starro's spores), then comes to its senses.
  function enthrall(e, u, dur, W, mark) {
    if (!e.alive || e.t.colossal || e.team === u.team) return false;
    e.team = u.team; e.target = null; e.retarget = 0; e.act = 'idle'; e.charm = 0; e.casting = 0;
    const token = e.dcThrallN = (e.dcThrallN || 0) + 1;
    e.dcMark = mark; e.dcBy = u.id;
    later(W, dur, () => { if (e.dcThrallN === token) release(e); });
    return true;
  }
  function release(e) {
    e.dcMark = null; e.dcThrallN = (e.dcThrallN || 0) + 1;
    if (e.alive && e.team !== e.home) { e.team = e.home; e.target = null; e.retarget = 0; e.act = 'idle'; }
  }
  // A lingering patch (laughing gas, ketchup, roots): every `every` seconds, apply(e) to each enemy of `team` inside it.
  function zone(W, o) {
    const tick = () => {
      o.life -= o.every;
      for (const e of W.units) {
        if (!e.alive || e.team === o.team || e.burrow) continue;
        if ((e.P.x - o.x) ** 2 + (e.P.z - o.z) ** 2 > (o.r + e.r) ** 2) continue;
        o.apply(e);
      }
      if (o.life > 0) later(W, o.every, tick);
    };
    later(W, o.every, tick);
  }
  // A beam from `from` through T, hitting everyone along it: heat vision, ring blasts, freeze rays.
  function beam(u, W, from, T, o) {
    const tc = T.body.pts[J.CHEST];
    let dx = tc.x - from.x, dy = tc.y - from.y, dz = tc.z - from.z;
    const L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    dx /= L; dy /= L; dz /= L;
    let len = L + (o.extra != null ? o.extra : 80);
    if (dy < 0) len = Math.min(len, (from.y - groundH(tc.x, tc.z)) / -dy + 5);
    const end = { x: from.x + dx * len, y: from.y + dy * len, z: from.z + dz * len };
    const k = o.knock || 0;
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.burrow) continue;
      const q = e.body.pts[J.CHEST];
      if (segDist(from.x, from.y, from.z, end.x, end.y, end.z, q.x, q.y, q.z) > (o.width || 14) + e.r) continue;
      hurt(e, o.dmg, dx * k, k * 0.4, dz * k, null, W, u, o.flags || 0);
      if (o.then && e.alive) o.then(e);
    }
    fx(W, { kind: 'dc_beam', from: { x: from.x, y: from.y, z: from.z }, end, color: o.color, w: o.w || 1.5, twin: o.twin || 0, rx: -u.fz, rz: u.fx, life: o.life || 0.35, max: o.life || 0.35 });
    return end;
  }
  const eyes = u => { const h = u.body.pts[J.HEAD], S = u.S; return { x: h.x + u.fx * 7 * S, y: h.y + 1 * S, z: h.z + u.fz * 7 * S }; };
  const hand = u => { const h = u.body.pts[J.RHAND]; return { x: h.x + u.fx * 3 * u.S, y: h.y + 2 * u.S, z: h.z + u.fz * 3 * u.S }; };

  // ---------- projectiles ----------
  Object.assign(PROJ, {
    dc_batarang: { speed: 760, g: 0.12, r: 3, life: 1.1 },
    dc_ringbolt: { speed: 900, g: 0, r: 3, life: 0.6 },
    dc_zspark: { speed: 640, g: 0.2, r: 4, life: 1.1 },
    dc_jokershot: { speed: 1500, g: 0.1, r: 1.6, life: 1.4 },
    dc_gascan: { speed: 480, g: 1, r: 3, life: 5 },
    dc_cork: { speed: 820, g: 0.2, r: 4, life: 0.9 },
    dc_kitebomb: { speed: 430, g: 1, r: 4, life: 5 },
    dc_sauce: { speed: 600, g: 0.6, r: 4, life: 1.2 },
    dc_dot: { speed: 560, g: 0.5, r: 3.5, life: 2 },
    dc_icebeam: { speed: 1100, g: 0, r: 3, life: 0.45 },
    dc_umbshot: { speed: 1300, g: 0.1, r: 1.5, life: 0.5 },
    dc_procket: { speed: 520, g: 0.5, r: 5, life: 5 },
    dc_starfish: { speed: 520, g: 1, r: 7, life: 6 },
    dc_anvil: { speed: 10, g: 1.2, r: 8, life: 5 },
  });
  Object.assign(SPREAD, { dc_batarang: 0.03, dc_ringbolt: 0.02, dc_zspark: 0.03, dc_jokershot: 0.02, dc_gascan: 0.05, dc_cork: 0.02, dc_kitebomb: 0.06,
    dc_sauce: 0.05, dc_dot: 0.12, dc_icebeam: 0.01, dc_umbshot: 0.06, dc_procket: 0.04, dc_starfish: 0.04, dc_anvil: 0 });
  // A plain hit that stops the projectile (shots, sparks, bolts).
  const plain = (p, e, W, nx, ny, nz, from) => {
    const r = hurt(e, p.dmg * RR(0.9, 1.1), nx * p.knock, 40 + p.knock * 0.2, nz * p.knock, from, W, p.owner);
    if (r === DODGED) return false;
    p.dead = true;
    return true;
  };
  const gone = p => { p.dead = true; };
  PROJ_HOOKS.dc_batarang = {
    hit(p, e, W, nx, ny, nz, from) {
      if (!plain(p, e, W, nx, ny, nz, from)) return false;
      if (p.stun) stunE(e, p.stun);
      sparks(W, p.x, p.y, p.z, 4);
      SFX.play('clank');
      return true;
    },
    ground: gone,
  };
  PROJ_HOOKS.dc_ringbolt = { hit(p, e, W, nx, ny, nz, from) { glowBits(W, p.x, p.y, p.z, 4, ['#5fff6a', '#c9ffc9'], 40, 2.5); return plain(p, e, W, nx, ny, nz, from); }, ground: gone };
  PROJ_HOOKS.dc_zspark = { hit(p, e, W, nx, ny, nz, from) { glowBits(W, p.x, p.y, p.z, 6, ['#ffffff', '#d9b3ff', '#ffe58a'], 50, 2.5); return plain(p, e, W, nx, ny, nz, from); }, ground: gone };
  PROJ_HOOKS.dc_umbshot = { hit: plain, ground: gone };
  // The Joker's revolver: one shot in four is a little flag that says BANG!
  PROJ_HOOKS.dc_jokershot = {
    tick(p, W) {
      if (p.checked) return;
      p.checked = true;
      if (R() < 0.25 && p.owner) {
        p.dead = true;
        const o = p.owner, h = o.body.pts[J.LHAND];
        fx(W, { kind: 'dc_flag', u: o, life: 1.2, max: 1.2 });
        say(W, h.x + o.fx * 20, h.y + 16, h.z + o.fz * 20, 'BANG!', '#ff4d6a', false, 1.2);
        // Everyone close enough to see it loses a moment staring at it.
        for (const e of enemiesNear(o, W, o.P.x + o.fx * 120, o.P.z + o.fz * 120, 110)) if (canStun(e)) { e.daze = Math.max(e.daze, 0.8); e.act = 'idle'; }
        SFX.play('dc_laugh');
      }
    },
    hit: plain, ground: gone,
  };
  PROJ_HOOKS.dc_gascan = {
    hit(p, e, W) { p.dead = true; laughingGas(W, p.x, p.z, p.owner, p.team, p.gas || {}); return true; },
    ground(p, W) { p.dead = true; laughingGas(W, p.x, p.z, p.owner, p.team, p.gas || {}); },
  };
  PROJ_HOOKS.dc_cork = {
    hit(p, e, W, nx, ny, nz, from) {
      const r = hurt(e, p.dmg, nx * p.knock, p.knock * 0.4, nz * p.knock, from, W, p.owner);
      if (r === DODGED) return false;
      sayAt(W, e, 'POP!', '#ff7ac8');
      p.dead = true;
      SFX.play('dc_pop');
      return true;
    },
    ground: gone,
  };
  PROJ_HOOKS.dc_kitebomb = {
    hit(p, e, W) { p.dead = true; explode(W, p.x, p.y, p.z, p.dmg, p.knock, 38, p.owner, 0, true); return true; },
    ground(p, W, y) { p.dead = true; explode(W, p.x, y, p.z, p.dmg, p.knock, 38, p.owner, 0, true); },
  };
  // Ketchup (slippery: slows) and mustard (in the eyes: stops them for a moment), squeezed in turn.
  PROJ_HOOKS.dc_sauce = {
    tick(p) { if (p.mustard == null) p.mustard = p.owner && p.owner.alt ? 1 : 0; },
    hit(p, e, W, nx, ny, nz, from) {
      const r = hurt(e, p.dmg, nx * p.knock, 30, nz * p.knock, from, W, p.owner);
      if (r === DODGED) return false;
      if (e.alive) {
        if (p.mustard) { if (canStun(e)) { e.daze = Math.max(e.daze, 0.9); e.act = 'idle'; } }
        else e.slow = Math.max(e.slow, 2.5);
      }
      puff(W, p.x, p.y, p.z, 5, p.mustard ? '#f2c81e' : '#d8261e', 40, 3);
      p.dead = true;
      SFX.play('splat');
      return true;
    },
    ground(p, W, y) { p.dead = true; puff(W, p.x, y + 1, p.z, 3, p.mustard ? '#f2c81e' : '#d8261e', 25, 3); },
  };
  // Polka-dots stick to whatever they touch, then pop.
  PROJ_HOOKS.dc_dot = {
    hit(p, e, W, nx, ny, nz, from, j) {
      const q = e.body.pts[j];
      p.stuck = { unit: e, j, ox: p.x - q.x, oy: p.y - q.y, oz: p.z - q.z };
      p.life = 1;
      later(W, 0.7, () => { if (p.dead) return; p.dead = true; explode(W, p.x, p.y, p.z, p.dmg, p.knock, 40, p.owner, 0, true); });
      SFX.play('thunk');
      return true;
    },
    ground(p, W, y) {
      p.stuck = { unit: null }; p.y = y; p.life = 1;
      later(W, 0.5, () => { if (p.dead) return; p.dead = true; explode(W, p.x, y, p.z, p.dmg * 0.8, p.knock, 40, p.owner, 0, true); });
    },
  };
  // Mr. Freeze's cryo-gun: every hit chills; three in quick succession and the target freezes solid.
  PROJ_HOOKS.dc_icebeam = {
    hit(p, e, W, nx, ny, nz, from) {
      const r = hurt(e, p.dmg * RR(0.9, 1.1), nx * p.knock, 20, nz * p.knock, from, W, p.owner);
      if (r === DODGED) return false;
      if (e.alive) {
        e.slow = Math.max(e.slow, 1.5); e.iced = Math.max(e.iced, 0.5);
        e.dcChill = (e.dcChillT || 0) > W.time ? (e.dcChill || 0) + 1 : 1;
        e.dcChillT = W.time + 2.8;
        if (e.dcChill >= 3 && !e.t.colossal) { e.dcChill = 0; e.frozen = Math.max(e.frozen, 1); e.iced = Math.max(e.iced, 1); sayAt(W, e, 'FROZEN!', '#bfe9ff'); }
      }
      glowBits(W, p.x, p.y, p.z, 6, ['#bfe9ff', '#ffffff'], 40, 2.5);
      p.dead = true;
      return true;
    },
    ground: gone,
  };
  PROJ_HOOKS.dc_procket = {
    tick(p, W) { flame(W, p.x - p.vx * 0.01, p.y, p.z - p.vz * 0.01); },
    hit(p, e, W) { p.dead = true; explode(W, p.x, p.y, p.z, p.dmg, p.knock, 50, p.owner, 0, true); return true; },
    ground(p, W, y) { p.dead = true; explode(W, p.x, y, p.z, p.dmg, p.knock, 50, p.owner, 0, true); },
  };
  // Starro's spores: a starfish over the face, and the victim fights for Starro.
  PROJ_HOOKS.dc_starfish = {
    hit(p, e, W, nx, ny, nz, from) {
      p.dead = true;
      if (!e.alive) return true;
      if (e.t.colossal || e.t.steadfast || e.dcMark) { hurt(e, p.dmg, nx * 200, 100, nz * 200, from, W, p.owner); return true; }
      if (p.owner && enthrall(e, p.owner, p.dur || 9, W, 'starro')) { sayAt(W, e, 'SPLORCH!', '#ff7ac8'); SFX.play('splat'); }
      return true;
    },
    ground(p, W, y) { p.dead = true; puff(W, p.x, y + 2, p.z, 6, '#3a6ad8', 40, 4); },
  };
  // Bat-Mite's cartoon anvil.
  PROJ_HOOKS.dc_anvil = {
    hit(p, e, W) { p.dead = true; anvilLand(p, W, p.y); return true; },
    ground(p, W, y) { p.dead = true; anvilLand(p, W, y); },
  };
  function anvilLand(p, W, y) {
    for (const e of W.units) {
      if (!e.alive || e.team === p.team || e.burrow) continue;
      if ((e.P.x - p.x) ** 2 + (e.P.z - p.z) ** 2 > (32 + e.r) ** 2) continue;
      hurt(e, p.dmg, 0, -200, 0, null, W, p.owner);
      stunE(e, 1.2);
    }
    say(W, p.x, y + 40, p.z, 'BONK!', '#ffe14a');
    puff(W, p.x, y + 2, p.z, 10, '#cdbb98', 70, 6);
    W.shake = Math.max(W.shake, 4);
    SFX.play('thud');
  }
  // Laughing gas: everyone in the cloud laughs helplessly, and it hurts.
  function laughingGas(W, x, z, owner, team, o) {
    const R0 = o.r || 80, life = o.dur || 4;
    fx(W, { kind: 'dc_gas', x, z, y: groundH(x, z), r: R0, life, max: life });
    let n = 0;
    zone(W, { x, z, r: R0, life, every: 0.5, team, apply(e) {
      if (canStun(e)) { e.daze = Math.max(e.daze, 0.7); e.act = 'idle'; }
      hurt(e, o.dmg || 5, 0, 0, 0, null, W, owner);
      if (n++ % 5 === 0) sayAt(W, e, 'HA HA HA!', '#7fff5a');
    } });
    SFX.play('poof');
  }

  // ---------- ongoing effects ----------
  TICKS.dc = (u, W, active, T) => {
    TICKS.aot(u, W, active, T);   // charges (Superman, Lobo's Spacehog, Kite Man's dive)
    if (!active || !u.alive) return;
    const t = u.t;
    // Batman, gone in a cloud of smoke.
    if (u.dcVanish && W.time > u.dcVanish) { u.dcVanish = 0; u.hidden = false; }
    // Chattering teeth go off when they reach someone.
    if (t.fuse && enemiesNear(u, W, u.P.x, u.P.z, t.fuse).length) { kill(u, W, null); return; }
    // Comic-book sound effects over every third blow that lands.
    if (t.pow) {
      if (u.act === 'attack' && u.fired) {
        if (!u.dcPowed) {
          u.dcPowed = true;
          const T0 = u.target;
          if (T0 && dist(u, T0) < (t.reach || 40) * 1.3 + T0.r && (u.dcPowN = (u.dcPowN || 0) + 1) % 3 === 1) {
            const k = (u.dcPowN + u.id) % POW.length, c = T0.body.pts[J.CHEST];
            say(W, c.x, c.y + 16 * T0.S, c.z, t.pow === true ? POW[k] : t.pow[k % t.pow.length], POW_COL[k]);
          }
        }
      } else u.dcPowed = false;
    }
    // The Flash's tornado: round and round the target, dragging everyone in.
    if (u.dcSpinT > 0) {
      u.dcSpinT -= DT;
      u.dcSpinA += DT * 14;
      const R0 = 60;
      blink(u, u.dcSpinX + dcos(u.dcSpinA) * R0, u.dcSpinZ + dsin(u.dcSpinA) * R0);
      if ((u.dcSpinTick = (u.dcSpinTick || 0) - DT) <= 0) {
        u.dcSpinTick = 0.1;
        for (const e of enemiesNear(u, W, u.dcSpinX, u.dcSpinZ, 140)) {
          if (e.t.colossal) continue;
          yank(e, u.dcSpinX, u.dcSpinZ, 160, 70 / Math.max(1, e.mass));
          hurt(e, 3, 0, 0, 0, null, W, u);
          if (canStun(e)) { e.stun = Math.max(e.stun, 0.3); e.act = 'idle'; }
        }
      }
      if (u.dcSpinT <= 0) for (const e of enemiesNear(u, W, u.dcSpinX, u.dcSpinZ, 140)) shove(e, u.dcSpinX, u.dcSpinZ, 500, 500, W, u, 20);
    }
  };

  // Kryptonians: almost nothing hurts them, except kryptonite and magic.
  HURT_HOOKS.dc_steel = (e, dmg, from, W, src) => (e.dcKrypto > W.time ? dmg * 1.6 : src && src.t.magic ? dmg : dmg * (e.t.steel || 0.5));
  // Plastic Man: blows bounce off rubber; blades and blasts still get through.
  HURT_HOOKS.dc_rubber = (e, dmg, from, W, src, flags) => (flags & (PIERCE | BLAST) ? dmg : dmg * (e.t.rubber || 0.75));
  // Starro: an army of rats is its undoing, and Polka-Dot Man's dots go straight for the eye.
  HURT_HOOKS.dc_starro = (e, dmg, from, W, src) => (src && src.key === 'dc_rat' ? dmg * 5 : src && src.key === 'dc_polkadot' ? dmg * 2 : dmg);

  // ---------- abilities: the Justice League ----------
  // Superman's heat vision: two red beams from the eyes, through everyone in line.
  SKILLS.dc_heatvision = {
    cast(u, W, T, d, s) {
      later(W, s.delay || 0.25, () => {
        if (!u.alive || !T.alive) return;
        beam(u, W, eyes(u), T, { dmg: s.dmg, knock: s.knock || 150, width: s.width || 12, color: '#ff3a2a', w: s.w || 1.2, twin: 2.7 * u.S, life: 0.4,
          then: e => { if (R() < 0.3) flame(W, e.P.x, e.body.pts[J.CHEST].y, e.P.z); } });
        SFX.play('dc_heat');
      });
    },
  };
  // Freeze breath: a cone of frost that slows everything in front, and freezes it on the last gust.
  SKILLS.dc_freezebreath = {
    cast(u, W, T, d, s) {
      const n = 4;
      for (let i = 0; i < n; i++) later(W, 0.15 + i * 0.15, () => {
        if (!u.alive) return;
        const h = u.body.pts[J.HEAD], R0 = s.r || 160;
        for (const e of W.units) {
          if (!e.alive || e.team === u.team || e.burrow) continue;
          const dx = e.P.x - u.P.x, dz = e.P.z - u.P.z, dd = Math.sqrt(dx * dx + dz * dz) || 1;
          if (dd > R0 + e.r || (dx * u.fx + dz * u.fz) / dd < 0.55) continue;
          hurt(e, s.dmg / n, u.fx * 160, 20, u.fz * 160, null, W, u);
          if (!e.alive) continue;
          e.slow = Math.max(e.slow, 3); e.iced = Math.max(e.iced, 0.5);
          if (i === n - 1 && !e.t.colossal) { e.frozen = Math.max(e.frozen, s.dur || 1.5); e.iced = Math.max(e.iced, s.dur || 1.5); }
        }
        fx(W, { kind: 'dc_breath', x: h.x + u.fx * 6 * u.S, y: h.y - 2 * u.S, z: h.z + u.fz * 6 * u.S, fx: u.fx, fz: u.fz, r: R0, life: 0.35, max: 0.35 });
      });
      SFX.play('freeze');
    },
  };
  // One punch, and they're gone over the horizon.
  SKILLS.dc_superpunch = {
    cast(u, W, T, d, s) {
      later(W, 0.2, () => {
        if (!u.alive || !T.alive) return;
        const dx = T.P.x - u.P.x, dz = T.P.z - u.P.z, dd = Math.sqrt(dx * dx + dz * dz) || 1;
        if (dd > (u.t.reach || 40) * 1.8 + T.r) return;
        const k = s.knock || 1500;
        hurt(T, s.dmg, dx / dd * k, k * 0.55, dz / dd * k, u.P, W, u);
        const c = T.body.pts[J.CHEST];
        fx(W, { kind: 'dc_burst', x: c.x, y: c.y, z: c.z, r: 26 * T.S, color: '#ffe14a', life: 0.3, max: 0.3 });
        say(W, c.x, c.y + 20, c.z, s.word || 'KA-POW!', '#ffe14a', true);
        W.shake = Math.max(W.shake, 7);
        SFX.play('thud'); SFX.play('boom');
      });
    },
  };
  // Batman's batarangs: one at each of up to three enemies near the target; each drops its victim for a moment.
  SKILLS.dc_batarang = {
    cast(u, W, T, d, s) {
      const list = enemiesNear(u, W, T.P.x, T.P.z, s.spread || 150).sort((a, b) => dist(a, T) - dist(b, T)).slice(0, s.n || 3);
      list.forEach((e, i) => later(W, 0.12 + i * 0.1, () => {
        if (!u.alive || !e.alive) return;
        const from = hand(u);
        const p = spawnProj(W, 'dc_batarang', from, lead(u, e, PROJ.dc_batarang.speed, GRAV * PROJ.dc_batarang.g, false), u);
        p.dmg = s.dmg; p.knock = s.knock || 120; p.stun = s.stun || 0.8;
        SFX.play('whoosh');
      }));
    },
  };
  // Smoke pellet: everyone around chokes in the cloud, and when it clears Batman is behind his target.
  SKILLS.dc_smoke = {
    cast(u, W, T, d, s) {
      const x = u.P.x, z = u.P.z, g = groundH(x, z), R0 = s.r || 110;
      for (const e of enemiesNear(u, W, x, z, R0)) if (canStun(e)) { e.daze = Math.max(e.daze, s.dur || 1.8); e.act = 'idle'; if (e.target === u) { e.target = null; e.retarget = 0.4; } }
      fx(W, { kind: 'dc_smoke', x, z, y: g, r: R0, life: 2.2, max: 2.2 });
      puff(W, x, g + 12, z, 26, '#3a3d48', 90, 12);
      u.hidden = true; u.dcVanish = W.time + (s.vanish || 1.4);
      if (T.alive && Math.abs(T.P.y - u.P.y) < 30) {
        const bx = T.P.x - T.fx * (T.r + 16), bz = T.P.z - T.fz * (T.r + 16);
        if (!insideBlock(bx, T.P.y, bz)) { blink(u, bx, bz); u.fx = T.fx; u.fz = T.fz; }
      }
      SFX.play('poof');
    },
  };
  // The grapple gun: up and over, and down on the target.
  SKILLS.dc_grapple = {
    cast(u, W, T, d, s) { if (!u.leaping) { leap(u, T, d); u.leapCd = 1; u.dcGrapple = T; } },
  };
  // Batman always has a plan for Superman.
  SKILLS.dc_kryptonite = {
    when: (u, W, T) => !!T.t.kryptonian && !(T.dcKrypto > W.time),
    cast(u, W, T, d, s) {
      later(W, 0.3, () => {
        if (!T.alive) return;
        T.dcKrypto = W.time + (s.dur || 7); T.slow = Math.max(T.slow, s.dur || 7);
        const c = T.body.pts[J.CHEST];
        glowBits(W, c.x, c.y, c.z, 16, ['#5fff5a', '#b8ffb0'], 60, 3);
        fx(W, { kind: 'dc_krypto', a: u, b: T, life: 0.6, max: 0.6 });
        SFX.play('zap');
      });
    },
  };
  // "I'm Batman." Cheap thugs nearby think twice.
  SKILLS.dc_iambatman = {
    cast(u, W, T, d, s) {
      for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 220)) if (e.t.cost < 300 && canStun(e)) { e.peace = Math.max(e.peace, s.dur || 2); e.act = 'idle'; }
    },
  };
  // The Lasso of Truth: roped, pulled in, and no longer in the mood to fight.
  SKILLS.dc_lasso = {
    when: (u, W, T) => !T.t.colossal,
    cast(u, W, T, d, s) {
      fx(W, { kind: 'dc_lasso', a: u, b: T, life: 1.4, max: 1.4 });
      later(W, 0.35, () => {
        if (!u.alive || !T.alive) return;
        yank(T, u.P.x + u.fx * 30, u.P.z + u.fz * 30, s.pull || 520, 140);
        T.peace = Math.max(T.peace, s.dur || 3); stunE(T, 0.8);
        hurt(T, s.dmg || 10, 0, 0, 0, null, W, u);
        sayAt(W, T, 'THE TRUTH!', '#ffd166');
        SFX.play('whoosh');
      });
    },
  };
  // The bracelets clashed together: a shockwave that flattens everyone close.
  SKILLS.dc_bracelets = {
    cast(u, W, T, d, s) {
      later(W, 0.3, () => {
        if (!u.alive) return;
        const R0 = s.r || 110;
        for (const e of enemiesNear(u, W, u.P.x, u.P.z, R0)) shove(e, u.P.x, u.P.z, s.knock || 1100, (s.knock || 1100) * 0.5, W, u, s.dmg);
        const h = u.body.pts[J.CHEST];
        fx(W, { kind: 'dc_ring', x: u.P.x, y: h.y, z: u.P.z, r: R0, color: '#ffe8a0', life: 0.45, max: 0.45 });
        say(W, h.x, h.y + 40, h.z, 'CLANNNG!', '#ffe8a0', true);
        W.shake = Math.max(W.shake, 6);
        SFX.play('clank'); SFX.play('boom');
      });
    },
  };
  // The Flash: a blur through every enemy around, one hit each.
  SKILLS.dc_blitz = {
    cast(u, W, T, d, s) {
      const list = enemiesNear(u, W, T.P.x, T.P.z, s.spread || 220).filter(e => Math.abs(e.P.y - u.P.y) < 30 && !e.t.colossal)
        .sort((a, b) => dist(a, T) - dist(b, T)).slice(0, s.n || 6);
      list.forEach((e, i) => later(W, 0.06 * (i + 1), () => {
        if (!u.alive || !e.alive) return;
        const a = { x: u.P.x, y: u.body.pts[J.CHEST].y, z: u.P.z };
        const dx = e.P.x - u.P.x, dz = e.P.z - u.P.z, dd = Math.sqrt(dx * dx + dz * dz) || 1;
        const bx = e.P.x - dx / dd * (e.r + 10), bz = e.P.z - dz / dd * (e.r + 10);
        if (insideBlock(bx, e.P.y, bz)) return;
        blink(u, bx, bz); u.fx = dx / dd; u.fz = dz / dd;
        fx(W, { kind: 'dc_streak', a, b: { x: u.P.x, y: u.body.pts[J.CHEST].y, z: u.P.z }, life: 0.35, max: 0.35 });
        hurt(e, s.dmg, dx / dd * (s.knock || 260), 120, dz / dd * (s.knock || 260), u.P, W, u);
        if (i % 2 === 0) sayAt(W, e, ['ZIP!', 'WHAP!', 'ZOOM!'][i % 3], '#ffe14a');
      }));
      SFX.play('whoosh');
    },
  };
  // The Flash's tornado: he runs circles round them until they can't stand.
  SKILLS.dc_tornado = {
    cast(u, W, T, d, s) {
      u.dcSpinT = s.dur || 2.2; u.dcSpinA = 0; u.dcSpinX = T.P.x; u.dcSpinZ = T.P.z; u.dcSpinTick = 0;
      fx(W, { kind: 'dc_tornado', x: T.P.x, z: T.P.z, y: groundH(T.P.x, T.P.z), life: s.dur || 2.2, max: s.dur || 2.2 });
      SFX.play('whoosh');
    },
  };
  // The infinite mass punch: a run up around the world, and all of it goes into one blow.
  SKILLS.dc_impunch = {
    cast(u, W, T, d, s) {
      later(W, s.wind || 0.6, () => {
        if (!u.alive || !T.alive || Math.abs(T.P.y - u.P.y) > 40) return;
        const a = { x: u.P.x, y: u.body.pts[J.CHEST].y, z: u.P.z };
        const dx = T.P.x - u.P.x, dz = T.P.z - u.P.z, dd = Math.sqrt(dx * dx + dz * dz) || 1;
        blink(u, T.P.x - dx / dd * (T.r + 10), T.P.z - dz / dd * (T.r + 10));
        fx(W, { kind: 'dc_streak', a, b: { x: u.P.x, y: u.body.pts[J.CHEST].y, z: u.P.z }, life: 0.5, max: 0.5, big: true });
        const k = s.knock || 1500;
        hurt(T, s.dmg, dx / dd * k, k * 0.5, dz / dd * k, null, W, u);
        const c = T.body.pts[J.CHEST];
        fx(W, { kind: 'dc_burst', x: c.x, y: c.y, z: c.z, r: 30 * T.S, color: '#ffe14a', life: 0.35, max: 0.35 });
        W.shake = Math.max(W.shake, 9);
        SFX.play('boom');
      });
    },
  };
  // Green Lantern's constructs: a giant green fist...
  SKILLS.dc_fist = {
    cast(u, W, T, d, s) {
      const from = hand(u);
      fx(W, { kind: 'dc_fist', a: { x: from.x, y: from.y, z: from.z }, T, life: 0.5, max: 0.5 });
      later(W, 0.3, () => {
        if (!u.alive || !T.alive) return;
        const k = s.knock || 1100;
        for (const e of enemiesNear(u, W, T.P.x, T.P.z, s.r || 34)) shove(e, u.P.x, u.P.z, k, k * 0.5, W, u, s.dmg);
        sayAt(W, T, 'WHAM!', '#5fff6a');
        W.shake = Math.max(W.shake, 5);
        SFX.play('thud');
      });
    },
  };
  // ...a dome over his friends...
  SKILLS.dc_bubble = {
    cast(u, W, T, d, s) {
      const R0 = s.r || 230, dur = s.dur || 5;
      for (const a of alliesNear(u, W, u.P.x, u.P.z, R0)) a.ward = Math.max(a.ward, dur);
      u.ward = Math.max(u.ward, dur);
      fx(W, { kind: 'dc_dome', u, r: R0, life: 1.2, max: 1.2 });
      SFX.play('chime');
    },
  };
  // ...and a Gatling gun.
  SKILLS.dc_gatling = {
    cast(u, W, T, d, s) {
      for (let i = 0; i < (s.n || 12); i++) later(W, 0.07 * i, () => {
        if (!u.alive || !T.alive) return;
        const from = hand(u);
        const p = spawnProj(W, 'dc_ringbolt', from, jitter(lead(u, T, PROJ.dc_ringbolt.speed, 0, false), 0.05), u);
        p.dmg = s.dmg; p.knock = 60;
        if (i % 3 === 0) SFX.play('pew');
      });
      fx(W, { kind: 'dc_gun', u, life: 0.07 * (s.n || 12) + 0.2, max: 0.07 * (s.n || 12) + 0.2 });
    },
  };
  // Detective Chimp: one look and he knows who did it. Everyone goes after the culprit, and it can't hide.
  const clueTarget = (u, W, R0) => {
    let best = null, bc = -1;
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.burrow || (e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2 > R0 * R0) continue;
      const c = e.t.cost + (e.hidden ? 1000 : 0);
      if (c > bc) { bc = c; best = e; }
    }
    return best;
  };
  SKILLS.dc_deduce = {
    when: (u, W, T, d, s) => !!clueTarget(u, W, s.range || 450),
    cast(u, W, T, d, s) {
      const e = clueTarget(u, W, s.range || 450);
      later(W, 0.4, () => {
        if (!e.alive) return;
        if (e.hidden) { e.hidden = false; e.revealed = true; }
        e.ward = 0; e.hard = 0; e.slow = Math.max(e.slow, 3); e.dcClue = W.time + 5;
        for (const a of alliesNear(u, W, u.P.x, u.P.z, 450)) if (!a.t.support && !a.t.heal && a.t.speed > 0) { a.target = e; a.retarget = 4; }
        sayAt(W, e, 'GUILTY!', '#ffd166');
        fx(W, { kind: 'dc_clue', T: e, life: 4, max: 4 });
        SFX.play('chime');
      });
    },
  };
  // Plastic Man wraps himself round someone and squeezes.
  SKILLS.dc_wrap = {
    when: (u, W, T) => !T.t.colossal,
    cast(u, W, T, d, s) {
      later(W, 0.2, () => {
        if (!u.alive || !T.alive) return;
        T.frozen = Math.max(T.frozen, s.dur || 2.2);
        fx(W, { kind: 'dc_coil', a: u, T, life: s.dur || 2.2, max: s.dur || 2.2 });
        const n = 4;
        for (let i = 1; i <= n; i++) later(W, (s.dur || 2.2) * i / n, () => { if (T.alive) hurt(T, s.dmg / n, 0, 0, 0, null, W, u, PIERCE); });
        sayAt(W, T, 'SQUEEEZE!', '#ff4d4d');
        SFX.play('boing');
      });
    },
  };
  // ...or turns a fist into a mallet the size of a car.
  SKILLS.dc_mallet = {
    cast(u, W, T, d, s) {
      fx(W, { kind: 'dc_mallet', u, life: 0.7, max: 0.7 });
      later(W, 0.4, () => {
        if (!u.alive) return;
        const cx = u.P.x + u.fx * 50, cz = u.P.z + u.fz * 50;
        for (const e of enemiesNear(u, W, cx, cz, s.r || 50)) shove(e, u.P.x, u.P.z, s.knock || 1000, (s.knock || 1000) * 0.6, W, u, s.dmg);
        say(W, cx, u.body.pts[J.HEAD].y + 30, cz, 'WHUMP!', '#ff4d4d', true);
        W.shake = Math.max(W.shake, 6);
        SFX.play('slam');
      });
    },
  };
  // Swamp Thing: the Green rises under the enemy's feet and holds them down.
  SKILLS.dc_roots = {
    cast(u, W, T, d, s) {
      const x = T.P.x, z = T.P.z, R0 = s.r || 90;
      fx(W, { kind: 'dc_roots', x, z, y: groundH(x, z), r: R0, life: (s.dur || 2.5) + 0.5, max: (s.dur || 2.5) + 0.5 });
      later(W, 0.3, () => {
        for (const e of enemiesNear(u, W, x, z, R0)) {
          hurt(e, s.dmg, 0, 160, 0, null, W, u);
          if (e.alive && !e.t.colossal) { e.frozen = Math.max(e.frozen, s.dur || 2.5); e.dcRooted = W.time + (s.dur || 2.5); }
        }
        SFX.play('dig');
      });
    },
  };
  SKILLS.dc_regrow = {
    cast(u, W, T, d, s) {
      u.hp = Math.min(u.t.hp, u.hp + u.t.hp * (s.heal || 0.3));
      for (const a of alliesNear(u, W, u.P.x, u.P.z, s.r || 200)) a.hp = Math.min(a.t.hp, a.hp + a.t.hp * 0.12);
      const c = u.body.pts[J.CHEST];
      glowBits(W, c.x, c.y, c.z, 24, ['#5fbf3a', '#a8e060', '#ffffff'], 80, 4);
      W.flashes.push({ x: u.P.x, y: 4, z: u.P.z, life: 0.5, max: 0.5, r: s.r || 200, heal: true });
      SFX.play('chime');
    },
  };
  // Zatanna speaks her spells backwards. PEELS! Everyone round the target falls asleep.
  SKILLS.dc_zsleep = {
    cast(u, W, T, d, s) {
      later(W, 0.4, () => {
        if (!u.alive) return;
        for (const e of enemiesNear(u, W, T.P.x, T.P.z, s.r || 110)) if (canStun(e)) { e.stun = Math.max(e.stun, s.dur || 2.5); e.act = 'idle'; e.dcSleep = W.time + (s.dur || 2.5); }
        fx(W, { kind: 'dc_spell', x: T.P.x, z: T.P.z, y: groundH(T.P.x, T.P.z), r: s.r || 110, color: '#b98aff', life: 0.8, max: 0.8 });
        SFX.play('dream');
      });
    },
  };
  // TIBBAR OTNI NRUT! Pulled out of a hat, the best enemy in sight is a rabbit for a while.
  const rabbitable = e => e.alive && !e.t.colossal && !e.t.titan && !e.t.shift && !e.shifted && !e.t.steadfast && e.key !== 'dc_rabbit' && e.S <= 2.4 && e.t.cost > 0 && !e.burrow;
  const rabbitTarget = (u, W, R0) => {
    let best = null, bc = -1;
    for (const e of W.units) {
      if (e.team === u.team || !rabbitable(e) || (e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2 > R0 * R0) continue;
      if (e.t.cost > bc) { bc = e.t.cost; best = e; }
    }
    return best;
  };
  SKILLS.dc_zrabbit = {
    when: (u, W, T, d, s) => !!rabbitTarget(u, W, s.range || 330),
    cast(u, W, T, d, s) {
      const e = rabbitTarget(u, W, s.range || 330);
      later(W, 0.4, () => { if (u.alive && rabbitable(e)) bunny(e, W, s.dur || 6); });
    },
  };
  function bunny(e, W, dur) {
    const was = e.key, hp = e.hp, c = e.body.pts[J.CHEST];
    glowBits(W, c.x, c.y, c.z, 14, ['#d9b3ff', '#ffffff'], 70, 3);
    puff(W, c.x, c.y, c.z, 10, '#f4f4f4', 60, 6);
    swapType(e, 'dc_rabbit');
    e.hp = e.t.hp;
    const token = e.dcBunny = (e.dcBunny || 0) + 1;
    SFX.play('poof');
    later(W, dur, () => {
      if (e.dcBunny !== token || !e.alive || e.key !== 'dc_rabbit') return;
      const f = e.hp / e.t.hp;
      swapType(e, was);
      e.hp = Math.max(1, Math.min(e.t.hp, hp) * (0.5 + 0.5 * f));
      puff(W, e.P.x, 30, e.P.z, 10, '#f4f4f4', 60, 6);
      SFX.play('poof');
    });
  }
  // LAEH! Everyone near her heals.
  SKILLS.dc_zheal = {
    when: (u, W) => alliesNear(u, W, u.P.x, u.P.z, 240).some(a => a.hp < a.t.hp * 0.7) || u.hp < u.t.hp * 0.6,
    cast(u, W, T, d, s) {
      for (const a of [u, ...alliesNear(u, W, u.P.x, u.P.z, s.r || 240)]) {
        a.hp = Math.min(a.t.hp, a.hp + a.t.hp * (s.heal || 0.25));
        const c = a.body.pts[J.CHEST];
        glowBits(W, c.x, c.y, c.z, 5, ['#d9b3ff', '#ffffff'], 40, 2.5);
      }
      W.flashes.push({ x: u.P.x, y: 4, z: u.P.z, life: 0.5, max: 0.5, r: s.r || 240, heal: true });
      SFX.play('chime');
    },
  };
  // Bat-Mite: an imp from the Fifth Dimension who thinks a fight should look like the 1966 TV show.
  SKILLS.dc_prank = {
    cast(u, W, T, d, s) {
      later(W, 0.3, () => {
        if (!u.alive || !T.alive) return;
        const k = Math.floor(R() * 4), c = T.body.pts[J.CHEST];
        if (k === 0) {
          // A cartoon anvil.
          const p = spawnProj(W, 'dc_anvil', { x: T.P.x, y: T.P.y + 320, z: T.P.z }, { x: 0, y: -60, z: 0 }, u);
          p.dmg = s.dmg || 60; p.knock = 0;
          say(W, c.x, c.y + 70, c.z, 'LOOK OUT!', '#ffe14a');
        } else if (k === 1 && !T.t.colossal) {
          // Floats off like a balloon.
          for (const q of T.body.pts) addVel(q, 0, 520 / Math.max(1, T.mass * 0.6), 0);
          stunE(T, 1.8);
          say(W, c.x, c.y + 24, c.z, 'ZOWIE!', '#ff7ac8');
        } else if (k === 2 && !T.t.colossal) {
          // Can't stop dancing.
          T.dance = Math.max(T.dance, s.dur || 2.5); T.act = 'idle';
          say(W, c.x, c.y + 24, c.z, 'WHAMMO!', '#7fe8ff');
        } else {
          // A custard pie, right in the face.
          hurt(T, 12, 0, 0, 0, null, W, u);
          stunE(T, 1.6);
          splat(W, c.x, c.y + 10, c.z);
          say(W, c.x, c.y + 24, c.z, 'SPLAT!', '#ffffff');
        }
        glowBits(W, c.x, c.y, c.z, 10, ['#ff5fd2', '#ffe14a', '#5fe3ff'], 60, 3);
        // And his hero gets a cheer.
        for (const a of alliesNear(u, W, u.P.x, u.P.z, 400)) if (a.key === 'dc_batman') { a.inspired = Math.max(a.inspired, 4); }
        SFX.play('boing');
      });
    },
  };
  // Krypto (and Superman) fly straight through a line of enemies.
  // (The flight itself is the shared 'charge' move; TICKS.aot drives it.)

  // ---------- abilities: the villains ----------
  // The Joker: laughing gas...
  SKILLS.dc_gas = {
    cast(u, W, T, d, s) {
      later(W, 0.3, () => {
        if (!u.alive || !T.alive) return;
        const from = hand(u);
        const p = spawnProj(W, 'dc_gascan', from, aim(from, T.P, PROJ.dc_gascan.speed, GRAV, false), u);
        p.dmg = 0; p.knock = 0; p.gas = { r: s.r, dur: s.dur, dmg: s.dmg };
        SFX.play('whoosh');
      });
    },
  };
  // ...the joy buzzer...
  SKILLS.dc_buzzer = {
    cast(u, W, T, d, s) {
      later(W, 0.2, () => {
        if (!u.alive || !T.alive || dist(u, T) > 50 + T.r) return;
        hurt(T, s.dmg, u.fx * 100, 40, u.fz * 100, u.P, W, u);
        stunE(T, s.stun || 2);
        if (T.t.steadfast && T.alive) T.slow = Math.max(T.slow, 2);
        const c = T.body.pts[J.CHEST];
        sparks(W, c.x, c.y, c.z, 14);
        W.bolts.push(boltPath(u.body.pts[J.RHAND], c));
        say(W, c.x, c.y + 20, c.z, 'BZZZZT!', '#9fe8ff', true);
        SFX.play('dc_bzzt');
      });
    },
  };
  // ...and wind-up chattering teeth.
  SKILLS.dc_teeth = {
    when: (u, W, T, d, s) => owned(u, W, 'dc_teeth') < (s.max || 4),
    cast(u, W, T, d, s) {
      for (let i = 0; i < (s.n || 2); i++) spawnUnit(W, 'dc_teeth', u.P.x + u.fx * 14, clamp(u.P.z + (i ? 16 : -16), 20, FIELD_Z - 20), u);
      SFX.play('clack');
    },
  };
  DEATHS.dc_teeth = (e, W) => {
    const c = e.body.pts[J.CHEST];
    explode(W, c.x, c.y, c.z, e.t.boom, 500, 46, e, 0, true);
  };
  // Harley Quinn's pop-gun.
  SKILLS.dc_popgun = {
    cast(u, W, T, d, s) {
      later(W, 0.25, () => {
        if (!u.alive || !T.alive) return;
        const from = hand(u);
        const p = spawnProj(W, 'dc_cork', from, lead(u, T, PROJ.dc_cork.speed, GRAV * PROJ.dc_cork.g, false), u);
        p.dmg = s.dmg; p.knock = s.knock || 900;
        SFX.play('dc_pop');
      });
    },
  };
  // If the Joker falls, Harley loses it.
  DEATHS.dc_joker = (e, W) => {
    for (const a of W.units) {
      if (!a.alive || a.home !== e.home || a.key !== 'dc_harley') continue;
      a.buff = Math.max(a.buff, 12); a.inspired = Math.max(a.inspired, 12);
      callout(W, a, 'MISTAH J!!', '#ff4d6a', true);
    }
    callout(W, e, 'HA... HA...', '#7fff5a');
  };
  // Darkseid.
  STARTS.dc_darkseid = (u, W) => { callout(W, u, 'DARKSEID IS.', '#ff3a2a', true); W.shake = Math.max(W.shake, 6); };
  // The Omega Beams: they bend round anything in the way to find their targets.
  SKILLS.dc_omega = {
    cast(u, W, T, d, s) {
      const list = [T, ...enemiesNear(u, W, u.P.x, u.P.z, s.range || 600).filter(e => e !== T).sort((a, b) => b.t.cost - a.t.cost)].slice(0, s.n || 2);
      list.forEach((e, i) => later(W, 0.3 + i * 0.15, () => {
        if (!u.alive || !e.alive) return;
        const c = e.body.pts[J.CHEST], dx = e.P.x - u.P.x, dz = e.P.z - u.P.z, dd = Math.sqrt(dx * dx + dz * dz) || 1;
        fx(W, { kind: 'dc_omega', a: eyes(u), b: e, side: i % 2 ? 1 : -1, rx: -u.fz, rz: u.fx, life: 0.55, max: 0.55 });
        hurt(e, s.dmg, dx / dd * 500, 260, dz / dd * 500, null, W, u, PIERCE);
        fx(W, { kind: 'dc_burst', x: c.x, y: c.y, z: c.z, r: 20 * e.S, color: '#ff3a2a', life: 0.3, max: 0.3 });
        SFX.play('dc_omega');
      }));
    },
  };
  // A Boom Tube opens and Parademons pour out.
  SKILLS.dc_boomtube = {
    when: (u, W, T, d, s) => owned(u, W, 'dc_parademon') < (s.max || 6),
    cast(u, W, T, d, s) {
      const x = u.P.x + u.fx * 50, z = clamp(u.P.z + u.fz * 50, 30, FIELD_Z - 30);
      fx(W, { kind: 'dc_boom', x, z, y: groundH(x, z) + 40, life: 1.4, max: 1.4 });
      for (let i = 0; i < (s.n || 3); i++) later(W, 0.25 + i * 0.15, () => {
        if (!u.alive) return;
        const n = spawnUnit(W, 'dc_parademon', x + RR(-20, 20), clamp(z + RR(-30, 30), 20, FIELD_Z - 20), u);
        n.recover = 0.5;
      });
      W.flashes.push({ x, y: groundH(x, z) + 40, z, life: 0.6, max: 0.6, r: 70, bolt: true });
      SFX.play('dc_boomtube');
    },
  };
  // The Anti-Life Equation: free will, gone.
  // Summoners can't be taken over (their summons would change sides for good), and Ratcatcher 2's rats keep her safe.
  const SUMMONS = new Set(['dc_summon', 'dc_ratwave', 'dc_teeth', 'dc_boomtube', 'summonStaff', 'issueShares', 'boardParty', 'scream', 'paradrop', 'chip_factory']);
  const summoner = t => t.style === 'summon' || t.minions || t.clones || t.actors || (t.skills && t.skills.some(k => SUMMONS.has(k.id)));
  const thrallable = e => e.alive && !e.t.colossal && !e.t.steadfast && !e.dcMark && e.team === e.home && e.t.cost > 0 && !summoner(e.t);
  SKILLS.dc_antilife = {
    when: (u, W, T, d, s) => enemiesNear(u, W, u.P.x, u.P.z, s.r || 380).some(thrallable),
    cast(u, W, T, d, s) {
      later(W, 0.6, () => {
        if (!u.alive) return;
        const list = enemiesNear(u, W, u.P.x, u.P.z, s.r || 380).filter(thrallable).sort((a, b) => b.t.cost - a.t.cost).slice(0, s.n || 2);
        for (const e of list) if (enthrall(e, u, s.dur || 7, W, 'antilife')) { sayAt(W, e, 'ANTI-LIFE...', '#ff3a2a'); fx(W, { kind: 'dc_omega', a: eyes(u), b: e, side: 0, rx: -u.fz, rz: u.fx, life: 0.4, max: 0.4, dark: true }); }
        SFX.play('zawarudo');
      });
    },
  };
  DEATHS.dc_darkseid = (e, W) => { for (const u of W.units) if (u.dcMark === 'antilife' && u.dcBy === e.id) release(u); };
  // Kite Man: a dive on the kite, every time with feeling.
  SKILLS.dc_kitedive = { cast(u, W, T, d, s) { SKILLS.charge.cast(u, W, T, d, s); SFX.play('dc_hellyeah'); } };
  DEATHS.dc_kiteman = (e, W) => { callout(W, e, 'hell yeah...', '#b8b8c8'); };
  // Condiment King: ketchup and mustard everywhere, and the puddles are slippery.
  SKILLS.dc_squirt = {
    cast(u, W, T, d, s) {
      const R0 = s.r || 150;
      for (let i = 0; i < 3; i++) later(W, 0.15 + i * 0.15, () => {
        if (!u.alive) return;
        for (const e of W.units) {
          if (!e.alive || e.team === u.team || e.burrow) continue;
          const dx = e.P.x - u.P.x, dz = e.P.z - u.P.z, dd = Math.sqrt(dx * dx + dz * dz) || 1;
          if (dd > R0 + e.r || (dx * u.fx + dz * u.fz) / dd < 0.5) continue;
          hurt(e, s.dmg / 3, u.fx * 60, 10, u.fz * 60, null, W, u);
          if (!e.alive) continue;
          e.slow = Math.max(e.slow, 3);
          if (i === 2 && canStun(e)) { e.daze = Math.max(e.daze, 1.2); e.act = 'idle'; }
        }
        fx(W, { kind: 'dc_squirt', u, r: R0, life: 0.3, max: 0.3, mustard: i % 2 });
      });
      // A slick of ketchup on the ground in front: the first time anyone steps in it, they go over.
      const x = u.P.x + u.fx * R0 * 0.6, z = u.P.z + u.fz * R0 * 0.6, slipped = [];
      fx(W, { kind: 'dc_puddle', x, z, y: groundH(x, z), r: 50, life: 8, max: 8 });
      zone(W, { x, z, r: 50, life: 8, every: 0.2, team: u.team, apply(e) {
        if (slipped.includes(e.id) || !canStun(e) || e.t.fly) return;
        slipped.push(e.id);
        const k = 1 / e.mass, pts = e.body.pts;
        for (const j of [J.LFOOT, J.RFOOT, J.LKNEE, J.RKNEE]) addVel(pts[j], e.fx * 360 * k, 220 * k, e.fz * 360 * k);
        e.stun = Math.max(e.stun, 1.4); e.act = 'idle';
        SFX.play('slip');
      } });
      SFX.play('dc_squirt');
    },
  };
  // Polka-Dot Man sees his mother in every enemy, and the dots come off him in a storm.
  SKILLS.dc_dotstorm = {
    cast(u, W, T, d, s) {
      for (let i = 0; i < (s.n || 10); i++) later(W, 0.25 + i * 0.05, () => {
        if (!u.alive) return;
        const from = hand(u), to = { x: T.P.x + RR(-s.spread, s.spread), y: T.P.y + 20, z: T.P.z + RR(-s.spread, s.spread) };
        const p = spawnProj(W, 'dc_dot', from, aim(from, to, PROJ.dc_dot.speed, GRAV * PROJ.dc_dot.g, false), u);
        p.dmg = s.dmg; p.knock = 220;
      });
      SFX.play('poof');
    },
  };
  // Mr. Freeze: the ground around the target freezes over, and everyone on it.
  SKILLS.dc_icefloor = {
    cast(u, W, T, d, s) {
      const x = T.P.x, z = T.P.z, R0 = s.r || 100;
      later(W, 0.35, () => {
        if (!u.alive) return;
        for (const e of enemiesNear(u, W, x, z, R0)) {
          hurt(e, s.dmg, 0, 0, 0, null, W, u);
          if (!e.alive || e.t.colossal) continue;
          e.frozen = Math.max(e.frozen, s.dur || 1.6); e.iced = Math.max(e.iced, s.dur || 1.6); e.slow = Math.max(e.slow, 4);
        }
        fx(W, { kind: 'dc_icepatch', x, z, y: groundH(x, z), r: R0, life: 3, max: 3 });
        SFX.play('freeze');
      });
    },
  };
  SKILLS.dc_chill = {
    cast(u, W, T, d, s) {
      u.hard = Math.max(u.hard, s.dur || 3); u.armorOff = false; u.armorHP = u.t.armorHP || 0;
      for (const e of enemiesNear(u, W, u.P.x, u.P.z, 90)) { e.slow = Math.max(e.slow, 3); e.iced = Math.max(e.iced, 1); }
      const c = u.body.pts[J.CHEST];
      glowBits(W, c.x, c.y, c.z, 18, ['#bfe9ff', '#ffffff'], 70, 3.5);
      SFX.play('freeze');
    },
  };
  // The Penguin: his birds, his rocket penguins, and his umbrella when it's time to leave.
  SKILLS.dc_summon = {
    when: (u, W, T, d, s) => owned(u, W, s.unit) < (s.max || 6),
    cast(u, W, T, d, s) {
      for (let i = 0; i < (s.n || 3); i++) {
        const a = R() * TAU, r = 18 + R() * 20;
        spawnUnit(W, s.unit, u.P.x - u.fx * 10 + dcos(a) * r, clamp(u.P.z + dsin(a) * r, 15, FIELD_Z - 15), u);
      }
      SFX.play(s.sound || 'poof');
    },
  };
  SKILLS.dc_rockets = {
    cast(u, W, T, d, s) {
      for (let i = 0; i < (s.n || 3); i++) later(W, 0.2 + 0.18 * i, () => {
        if (!u.alive || !T.alive) return;
        const c = u.body.pts[J.CHEST], from = { x: c.x - u.fx * 6, y: c.y + 10 * u.S, z: c.z - u.fz * 6 };
        const to = { x: T.P.x + RR(-40, 40), y: T.P.y, z: T.P.z + RR(-40, 40) };
        const p = spawnProj(W, 'dc_procket', from, aim(from, to, PROJ.dc_procket.speed, GRAV * PROJ.dc_procket.g, true), u);
        p.dmg = s.dmg; p.knock = 500;
        SFX.play('launch');
      });
    },
  };
  SKILLS.dc_umbrella = {
    cast(u, W, T, d, s) {
      const sg = u.home === 0 ? -1 : 1, tx = clamp(u.P.x + sg * (s.dist || 260), -FIELD_X + 30, FIELD_X - 30);
      leap(u, { P: { x: tx, z: u.P.z } }, Math.abs(tx - u.P.x) || 1);
      u.dcUmbrella = W.time + 1.5;
      u.hp = Math.min(u.t.hp, u.hp + u.t.hp * (s.heal || 0.25));
      SFX.play('whoosh');
    },
  };
  // Solomon Grundy, born on a Monday. And Lobo, who can regrow from one drop of blood.
  const comeBack = (delay, frac, text, color) => (e, W) => {
    if (e.vanished || e.lives <= 0 || e.key !== e.t.dcKey) return;
    e.lives--;
    later(W, delay, () => {
      if (e.alive) return;
      W.lost[e.home]--;
      e.alive = true; e.vanished = false;
      swapType(e, e.key);
      e.hp = e.t.hp * frac; e.lives = 0; e.team = e.home; e.charm = 0;
      puff(W, e.P.x, 20, e.P.z, 16, color === '#ff4d4d' ? '#8a1a1a' : '#5a6a4a', 80, 9);
      callout(W, e, text, color, true);
      SFX.play('roar');
    });
  };
  DEATHS.dc_grundy = comeBack(3, 0.5, 'BORN ON A MONDAY...', '#c8d8b0');
  DEATHS.dc_lobo = comeBack(3.5, 0.4, 'BASTICH! THE MAIN MAN\'S BACK!', '#ff4d4d');
  SKILLS.dc_groundpound = {
    cast(u, W, T, d, s) {
      later(W, 0.45, () => {
        if (!u.alive) return;
        const R0 = s.r || 90, cx = u.P.x + u.fx * 30 * u.S, cz = u.P.z + u.fz * 30 * u.S;
        for (const e of enemiesNear(u, W, cx, cz, R0)) { shove(e, cx, cz, s.knock || 800, (s.knock || 800) * 0.7, W, u, s.dmg); stunE(e, 1); }
        W.flashes.push({ x: cx, y: groundH(cx, cz) + 4, z: cz, life: 0.4, max: 0.4, r: R0 });
        puff(W, cx, groundH(cx, cz) + 3, cz, 14, '#8a7a5a', 110, 9);
        W.shake = Math.max(W.shake, 9);
        SFX.play('slam');
      });
    },
  };
  // King Shark: NOM NOM. Small enough, and it's swallowed whole.
  const edible = e => !e.t.colossal && !e.t.steadfast && e.S <= 1.2 && e.t.cost <= 500 && !e.hard;
  SKILLS.dc_nomnom = {
    cast(u, W, T, d, s) {
      later(W, 0.25, () => {
        if (!u.alive || !T.alive || dist(u, T) > (u.t.reach || 40) * 1.7 + T.r) return;
        const h = u.body.pts[J.HEAD];
        if (edible(T)) {
          T.vanished = true;
          hurt(T, 99999, 0, 0, 0, null, W, u, PIERCE);
          u.hp = Math.min(u.t.hp, u.hp + u.t.hp * (s.heal || 0.15));
          puff(W, h.x, h.y, h.z, 10, '#a83030', 60, 5);
          say(W, h.x, h.y + 30, h.z, 'NOM NOM!', '#7fe8ff', true);
        } else {
          hurt(T, s.dmg, u.fx * 300, 120, u.fz * 300, u.P, W, u, PIERCE);
          sayAt(W, T, 'CHOMP!', '#ff4d4d');
        }
        SFX.play('slurp');
      });
    },
  };
  // Lobo's chain hook: reel 'em in.
  SKILLS.dc_hook = {
    when: (u, W, T) => !T.t.colossal,
    cast(u, W, T, d, s) {
      fx(W, { kind: 'dc_hook', a: u, b: T, life: 0.8, max: 0.8 });
      later(W, 0.3, () => {
        if (!u.alive || !T.alive) return;
        hurt(T, s.dmg, 0, 0, 0, null, W, u, PIERCE);
        yank(T, u.P.x + u.fx * 30, u.P.z + u.fz * 30, s.pull || 600, 160);
        stunE(T, 0.7);
        SFX.play('clank');
      });
    },
  };
  // Ratcatcher 2 calls every rat in the city.
  SKILLS.dc_ratwave = {
    cast(u, W, T, d, s) {
      for (let i = 0; i < (s.n || 8); i++) later(W, 0.06 * i, () => {
        if (!u.alive && i > 2) return;
        const a = R() * TAU, r = 20 + R() * 40;
        spawnUnit(W, 'dc_rat', u.P.x + dcos(a) * r, clamp(u.P.z + dsin(a) * r, 15, FIELD_Z - 15), u);
      });
      SFX.play('dc_rats');
    },
  };
  // Starro the Conqueror: spores that land on faces.
  SKILLS.dc_spores = {
    cast(u, W, T, d, s) {
      const list = W.units.filter(e => e.alive && e.team !== u.team && !e.burrow && thrallable(e) && dist(u, e) < (s.range || 650))
        .sort((a, b) => dist(u, a) - dist(u, b)).slice(0, s.n || 4);
      list.forEach((e, i) => later(W, 0.3 + i * 0.12, () => {
        if (!u.alive || !e.alive) return;
        const c = u.body.pts[J.CHEST], from = { x: c.x + u.fx * 8 * u.S, y: c.y, z: c.z + u.fz * 8 * u.S };
        const p = spawnProj(W, 'dc_starfish', from, aim(from, e.body.pts[J.HEAD], PROJ.dc_starfish.speed, GRAV * PROJ.dc_starfish.g, false), u);
        p.dmg = s.dmg || 30; p.knock = 200; p.dur = s.dur || 9;
      }));
      SFX.play('splat');
    },
  };
  // A sweep of one great arm.
  SKILLS.dc_sweep = {
    cast(u, W, T, d, s) {
      later(W, (s.lock || 1) * 0.5, () => {
        if (!u.alive) return;
        const R0 = s.r || 160, cx = u.P.x + u.fx * R0 * 0.6, cz = u.P.z + u.fz * R0 * 0.6;
        for (const e of enemiesNear(u, W, cx, cz, R0)) shove(e, u.P.x, u.P.z, s.knock || 1200, 600, W, u, s.dmg);
        W.shake = Math.max(W.shake, 10);
        SFX.play('whoosh'); SFX.play('thud');
      });
    },
  };
  DEATHS.dc_starro = (e, W) => {
    for (const u of W.units) if (u.dcMark === 'starro' && u.dcBy === e.id) release(u);
    callout(W, e, 'STARRO IS DEFEATED!', '#ffd166', true);
  };
  // Poses for casting: Superman's fist forward in flight; Zatanna's hand flourish.
  CAST_POSES.dc_fly = () => ({ r: [16, 10, 4, 1, 0.6, 0], l: [-2, -10, -7, -0.4, -1, 0] });
  CAST_POSES.dc_flourish = (u, k) => ({ r: [12, 10 + k * 4, 6, 0.4, 1, 0], l: [8, 4, -9, 0.3, 0.6, -0.6] });

  // ---------- units ----------
  const KRYPTONIAN = { kryptonian: true, onHurt: 'dc_steel' };
  Object.assign(TYPES, {
    // ----- the Justice League and friends -----
    dc_superman: U({ name: 'Superman', cost: 1900, hp: 800, S: 1.1, speed: 95, fly: 22, reach: 34, dmg: 42, cd: 0.75, knock: 240, steel: 0.6, style: 'punch', heavy: 2.5, steadfast: true, pow: true,
      skills: [{ id: 'dc_heatvision', cd: 5, first: 1.5, range: 420, lock: 0.6, pose: 'head', dmg: 40 },
        { id: 'charge', cd: 11, first: 3, range: 480, min: 130, lock: 0.9, pose: 'dc_fly', dmg: 30, knock: 600, speed: 640, call: 'UP, UP AND AWAY!', color: '#5fa8ff' },
        { id: 'dc_superpunch', cd: 7, range: 60, lock: 0.5, pose: 'point', dmg: 80, knock: 1600 },
        { id: 'dc_freezebreath', cd: 14, first: 5, range: 150, crowd: 2, crowdR: 90, lock: 0.8, pose: 'head', dmg: 16, dur: 1, r: 160 }],
      blurb: 'Faster than a speeding bullet. Flies, heat vision, freeze breath, and a punch that ends fights. Shrugs off much of every blow, except kryptonite and magic.' }, KRYPTONIAN),
    dc_batman: U({ name: 'Batman', cost: 600, hp: 460, S: 1.05, speed: 64, reach: 32, dmg: 36, cd: 0.55, knock: 260, style: 'punch', block: 0.4, dodge: 0.25, slam: 35, slamR: 40, pow: true,
      skills: [{ id: 'dc_iambatman', cd: 99, once: true, first: 0.6, lock: 0.5, r: 220, dur: 2, call: 'I\'M BATMAN.', color: '#ffd23a' },
        { id: 'dc_kryptonite', cd: 18, range: 320, lock: 0.5, pose: 'point', dur: 7, call: 'KRYPTONITE!', color: '#5fff5a' },
        { id: 'dc_batarang', cd: 5, first: 1.5, range: 380, min: 70, lock: 0.4, pose: 'throw', n: 3, dmg: 20, stun: 1 },
        { id: 'dc_smoke', cd: 10, first: 4, range: 70, crowd: 2, crowdR: 90, lock: 0.3, pose: 'crouch', dur: 1.8, vanish: 1.4, call: 'FSSSHHH!', color: '#b8b8c8' },
        { id: 'dc_grapple', cd: 7, first: 2, range: 380, min: 150, lock: 0.3, pose: 'point' }],
      blurb: 'The World\'s Greatest Detective. Batarangs that drop people, a smoke pellet (and then he\'s behind you), a grapple gun, and kryptonite for anyone from Krypton.' }, HUMAN),
    dc_wonderwoman: U({ name: 'Wonder Woman', cost: 1150, hp: 600, S: 1.08, speed: 72, reach: 40, dmg: 36, cd: 0.75, knock: 420, style: 'chop', weapon: 'dc_ww_sword', shield: 'round', block: 0.42, heavy: 1.4, magic: true,
      leap: true, leapMax: 340, leapFlight: 0.7, slam: 40, slamR: 60, pow: ['SHING!', 'CLANG!', 'SWISH!', 'THWACK!'],
      skills: [{ id: 'dc_lasso', cd: 8, first: 2, range: 280, min: 60, lock: 0.6, pose: 'throw', dur: 3, call: 'LASSO OF TRUTH!', color: '#ffd166' },
        { id: 'dc_bracelets', cd: 10, first: 4, range: 90, crowd: 3, crowdR: 90, lock: 0.5, pose: 'cross', dmg: 40, knock: 1100, r: 110 }],
      blurb: 'Diana of Themyscira. Sword, shield and bracelets that turn most blows. The Lasso of Truth pulls enemies in and stops them fighting; clashed bracelets knock everyone flat.' }),
    dc_flash: U({ name: 'The Flash', cost: 700, hp: 260, S: 1, speed: 210, reach: 30, dmg: 15, cd: 0.3, knock: 140, style: 'punch', dodge: 0.55, pow: ['ZIP!', 'WHAP!', 'POW!', 'BAM!'],
      skills: [{ id: 'dc_blitz', cd: 6, first: 2, range: 300, lock: 0.5, n: 6, dmg: 32, call: 'SPEED FORCE!', color: '#ffe14a' },
        { id: 'dc_tornado', cd: 13, first: 6, range: 100, crowd: 3, crowdR: 120, lock: 2.2, dur: 2.2 },
        { id: 'dc_impunch', cd: 14, first: 8, range: 140, lock: 0.8, pose: 'guard', dmg: 150, knock: 1500, call: 'INFINITE MASS PUNCH!', color: '#ffe14a' }],
      blurb: 'The Fastest Man Alive. Dodges most blows, hits everyone around in a blur, whips up a tornado, and saves up an infinite mass punch.' }, HUMAN),
    dc_lantern: U({ name: 'Green Lantern', cost: 900, hp: 330, S: 1, speed: 56, fly: 24, range: 340, dmg: 20, cd: 1.1, knock: 60, style: 'cast', proj: 'dc_ringbolt', anim: 0.8,
      skills: [{ id: 'dc_bubble', cd: 15, first: 3, lock: 0.8, pose: 'raise', r: 230, dur: 5, call: 'IN BRIGHTEST DAY!', color: '#5fff6a' },
        { id: 'dc_fist', cd: 6, first: 1.5, range: 330, lock: 0.5, pose: 'point', dmg: 65, knock: 450, r: 36 },
        { id: 'dc_gatling', cd: 9, first: 4, range: 340, lock: 1, pose: 'point', n: 12, dmg: 9 }],
      blurb: 'Hal Jordan and the most powerful weapon in the universe. Ring blasts, and constructs: a giant fist, a Gatling gun, a green dome that shields his friends.' }, HUMAN),
    dc_krypto: U({ name: 'Krypto the Superdog', cost: 350, hp: 240, steel: 0.65, S: 0.85, speed: 140, fly: 18, reach: 22, dmg: 20, cd: 0.55, knock: 240, style: 'pounce', body: 'dc_dog', heavy: 1.4,
      skills: [{ id: 'dc_heatvision', cd: 5, first: 2, range: 300, lock: 0.4, dmg: 30, w: 0.8, width: 10, call: 'WOOF!', color: '#5fa8ff' }],
      blurb: 'Superman\'s dog, cape and all. Flies, bites, and has heat vision too. Like his owner, only kryptonite and magic really hurt him.' }, KRYPTONIAN),
    dc_chimp: U({ name: 'Detective Chimp', cost: 220, hp: 120, S: 0.72, speed: 82, reach: 24, dmg: 14, cd: 0.7, knock: 160, style: 'thrust', weapon: 'dc_magnifier', dodge: 0.25,
      skills: [{ id: 'dc_deduce', cd: 9, first: 1, range: 450, lock: 0.6, pose: 'point', call: 'ELEMENTARY!', color: '#ffd166' }],
      blurb: 'Bobo T. Chimpanzee, the finest detective in the DC Universe (with a deerstalker). Picks out the most dangerous enemy: it can\'t hide, it slows, and everyone near goes after it.' }),
    dc_plasticman: U({ name: 'Plastic Man', cost: 600, hp: 300, S: 1, speed: 72, reach: 46, dmg: 24, rubber: 0.75, cd: 0.85, knock: 220, style: 'punch', steadfast: true, onHurt: 'dc_rubber', pow: ['BOING!', 'SPROING!', 'WHAP!', 'BOP!'],
      leap: true, leapMax: 320, leapFlight: 0.6, slam: 15, slamR: 45,
      skills: [{ id: 'dc_wrap', cd: 11, first: 2, range: 90, lock: 0.5, pose: 'both', dur: 1.5, dmg: 30 },
        { id: 'dc_mallet', cd: 7, first: 4, range: 100, crowd: 2, crowdR: 60, lock: 0.7, pose: 'slam', dmg: 45, knock: 900, r: 50 }],
      blurb: 'Patrick "Eel" O\'Brian, made of rubber. Punches from across the room, wraps round enemies and squeezes, turns a fist into a mallet, bounces in. Blows bounce off him and he can\'t be knocked over.' }),
    dc_swampthing: U({ name: 'Swamp Thing', cost: 1200, hp: 1000, S: 1.6, speed: 40, reach: 46, dmg: 48, cd: 1.4, knock: 600, style: 'punch', aoe: true, regen: 4, heavy: 2, fat: 1.2,
      skills: [{ id: 'dc_roots', cd: 10, first: 2, range: 360, lock: 0.7, pose: 'slam', r: 90, dur: 1.8, dmg: 30, call: 'THE GREEN!', color: '#7fd65a' },
        { id: 'dc_regrow', cd: 16, hp: 0.6, lock: 0.8, pose: 'raise', heal: 0.3, r: 200 }],
      blurb: 'Avatar of the Green, a walking swamp. Roots burst from the ground and hold everyone down; he regrows, and heals the plants around him (and his friends).' }),
    dc_zatanna: U({ name: 'Zatanna', cost: 450, hp: 190, S: 0.98, speed: 48, range: 330, dmg: 28, cd: 1.7, knock: 120, style: 'cast', proj: 'dc_zspark', weapon: 'dc_wand', magic: true, anim: 0.8,
      skills: [{ id: 'dc_zsleep', cd: 11, first: 3, range: 340, lock: 0.7, pose: 'dc_flourish', r: 110, dur: 2.5, call: 'PEELS!', color: '#d9b3ff' },
        { id: 'dc_zrabbit', cd: 13, first: 6, range: 330, lock: 0.7, pose: 'dc_flourish', dur: 6, call: 'TIBBAR A OTNI NRUT!', color: '#ffffff' },
        { id: 'dc_zheal', cd: 12, first: 5, lock: 0.7, pose: 'raise', r: 240, heal: 0.25, call: 'LAEH!', color: '#9be8a0' }],
      blurb: 'Mistress of Magic, top hat and tails. She speaks her spells backwards: PEELS! (sleep), TIBBAR A OTNI NRUT! (the best enemy in range becomes a rabbit), LAEH! (heal).' }, HUMAN),
    dc_batmite: U({ name: 'Bat-Mite', cost: 260, hp: 120, S: 0.55, speed: 95, fly: 26, reach: 18, dmg: 12, cd: 0.7, knock: 120, style: 'punch', dodge: 0.5, magic: true,
      skills: [{ id: 'dc_prank', cd: 5, first: 2, range: 300, lock: 0.5, pose: 'raise', dmg: 60, dur: 2.5 }],
      blurb: 'An imp from the Fifth Dimension and Batman\'s biggest fan. Reality-bending pranks straight out of the 1966 TV show: anvils, balloons, dancing, custard pies. ZOWIE!' }),
    // ----- the villains -----
    dc_joker: U({ name: 'The Joker', cost: 650, hp: 210, S: 1, speed: 52, range: 300, dmg: 22, cd: 1.6, knock: 120, style: 'gun', proj: 'dc_jokershot', weapon: 'dc_revolver', onDeath: 'dc_joker',
      skills: [{ id: 'dc_gas', cd: 10, first: 2, range: 320, min: 60, lock: 0.5, pose: 'throw', r: 80, dur: 4, dmg: 5, call: 'SMILE!', color: '#7fff5a' },
        { id: 'dc_buzzer', cd: 5, range: 50, lock: 0.4, pose: 'point', dmg: 45, stun: 2 },
        { id: 'dc_teeth', cd: 12, first: 4, lock: 0.4, pose: 'crouch', n: 2, max: 4, call: 'CHATTER CHATTER', color: '#ffffff' }],
      blurb: 'The Clown Prince of Crime. Laughing gas, a joy buzzer, wind-up chattering teeth that explode, and a revolver (one shot in four is a flag that says BANG!).' }, HUMAN),
    dc_harley: U({ name: 'Harley Quinn', cost: 500, hp: 240, S: 0.95, speed: 74, reach: 42, dmg: 30, cd: 0.85, knock: 650, style: 'chop', weapon: 'dc_mallet', dodge: 0.35, buffDmg: 1.6, buffSpeed: 1.3,
      leap: true, leapMax: 300, leapFlight: 0.6, slam: 40, slamR: 50, pow: ['BONK!', 'WHACK!', 'BAM!', 'PUDDIN\'!'],
      skills: [{ id: 'dc_popgun', cd: 6, first: 1, range: 260, min: 70, lock: 0.4, pose: 'point', dmg: 26, knock: 900 }],
      blurb: 'Acrobat, ex-psychiatrist, owner of a very big mallet. Cartwheels in, sends people flying, and her pop-gun pops. If the Joker falls, she loses it.' }, HUMAN),
    dc_darkseid: U({ name: 'Darkseid', cost: 2600, hp: 1800, S: 1.7, speed: 34, reach: 44, dmg: 70, cd: 1.5, knock: 900, style: 'punch', heavy: 3, steadfast: true, aoe: true, magic: true, onStart: 'dc_darkseid', onDeath: 'dc_darkseid',
      skills: [{ id: 'dc_omega', cd: 7, first: 2, range: 600, lock: 0.8, pose: 'head', n: 2, dmg: 110, call: 'OMEGA EFFECT', color: '#ff3a2a' },
        { id: 'dc_boomtube', cd: 18, first: 3, lock: 0.8, pose: 'raise', n: 3, max: 6, call: 'BOOM TUBE!', color: '#7fd6ff' },
        { id: 'dc_antilife', cd: 22, first: 9, lock: 1, pose: 'roar', r: 380, n: 1, dur: 6, call: 'THE ANTI-LIFE EQUATION', color: '#ff3a2a' }],
      blurb: 'Lord of Apokolips. Omega Beams that bend round anything to find their targets (straight through armour), Boom Tubes full of Parademons, and the Anti-Life Equation.' }),
    dc_parademon: U({ name: 'Parademon', cost: 80, hp: 80, S: 1, speed: 85, fly: 26, reach: 40, dmg: 18, cd: 0.9, knock: 220, style: 'thrust', weapon: 'dc_pdstaff',
      blurb: 'Darkseid\'s winged shock troops from Apokolips. Cheap, many, and they come through Boom Tubes.' }),
    dc_kiteman: U({ name: 'Kite Man', cost: 120, hp: 70, S: 1, speed: 66, fly: 28, range: 240, dmg: 14, cd: 2.2, knock: 200, style: 'lob', proj: 'dc_kitebomb', onDeath: 'dc_kiteman',
      skills: [{ id: 'dc_kitedive', cd: 9, first: 3, range: 300, min: 80, lock: 0.8, pose: 'raise', dmg: 30, knock: 600, speed: 420, call: 'HELL YEAH!', color: '#ffd23a', big: true }],
      blurb: 'Charles Brown. Kite Man. Hell yeah. Glides in on his kite, drops little kite bombs, and dives on people with total commitment.' }, HUMAN),
    dc_condiment: U({ name: 'Condiment King', cost: 160, hp: 100, S: 1.05, fat: 1.25, speed: 50, range: 240, dmg: 6, cd: 1.5, knock: 60, style: 'gun', proj: 'dc_sauce', weapon: 'dc_bottles',
      skills: [{ id: 'dc_squirt', cd: 9, first: 2, range: 150, lock: 0.6, pose: 'both', r: 150, dmg: 12, call: 'RELISH YOUR DEFEAT!', color: '#f2c81e' }],
      blurb: 'Bow before the Condiment King! Ketchup (slows) and mustard (in the eyes), and a spray that leaves a ketchup slick nobody can stay upright on.' }, HUMAN),
    dc_polkadot: U({ name: 'Polka-Dot Man', cost: 340, hp: 150, S: 1, speed: 50, range: 300, dmg: 22, cd: 1.8, knock: 160, style: 'cast', proj: 'dc_dot', volley: 3, anim: 0.8,
      skills: [{ id: 'dc_dotstorm', cd: 10, first: 3, range: 320, crowd: 2, crowdR: 100, lock: 0.8, pose: 'both', n: 12, spread: 80, dmg: 20, call: 'I SEE MY MOM!', color: '#ff7ac8' }],
      blurb: 'Abner Krill, Task Force X. Throws interdimensional polka-dots that stick to people and pop. Sees his mother in every enemy, which helps. Starro hates the dots.' }, HUMAN),
    dc_freeze: U({ name: 'Mr. Freeze', cost: 750, hp: 360, S: 1.15, speed: 40, range: 340, dmg: 20, cd: 1.3, knock: 50, style: 'gun', proj: 'dc_icebeam', weapon: 'dc_freezegun', armor: 0.35, armorHP: 220, heavy: 1.4,
      skills: [{ id: 'dc_icefloor', cd: 11, first: 3, range: 340, lock: 0.6, pose: 'point', r: 100, dur: 1.2, dmg: 20, call: 'LET\'S KICK SOME ICE!', color: '#bfe9ff' },
        { id: 'dc_chill', cd: 99, once: true, hp: 0.5, lock: 0.5, pose: 'guard', dur: 3, call: 'CHILL OUT!', color: '#bfe9ff' }],
      blurb: 'Dr. Victor Fries in his cryo-suit. The freeze gun slows every target and freezes it solid on the third hit in a row; the ground round his target freezes over. "Everybody chill!"' }, HUMAN),
    dc_penguin: U({ name: 'The Penguin', cost: 600, hp: 230, S: 0.85, fat: 1.45, speed: 42, range: 300, dmg: 9, cd: 1.8, knock: 70, style: 'gun', proj: 'dc_umbshot', volley: 3, weapon: 'dc_umbrella', slam: 10, slamR: 30,
      skills: [{ id: 'dc_summon', cd: 14, first: 2, lock: 0.6, pose: 'raise', unit: 'dc_penguinbot', n: 3, max: 4, sound: 'dc_waak', call: 'WAAK WAAK WAAK!', color: '#e8e8f0' },
        { id: 'dc_rockets', cd: 10, first: 5, range: 420, min: 80, lock: 0.6, pose: 'raise', n: 3, dmg: 45, call: 'ROCKET PENGUINS!', color: '#ffb347' },
        { id: 'dc_umbrella', cd: 99, once: true, hp: 0.35, lock: 0.3, pose: 'raise', dist: 260, heal: 0.25 }],
      blurb: 'Oswald Cobblepot. A shotgun umbrella, a flock of penguins, rocket-pack penguins, and an umbrella that flies him out of trouble.' }, HUMAN),
    dc_grundy: U({ name: 'Solomon Grundy', cost: 1100, hp: 1400, S: 2.1, speed: 38, reach: 52, dmg: 70, cd: 1.7, knock: 900, style: 'punch', aoe: true, fat: 1.2, heavy: 1.5, lives: 1, dcKey: 'dc_grundy', onDeath: 'dc_grundy',
      pow: ['CRUSH!', 'SMASH!', 'THOOM!'],
      skills: [{ id: 'dc_groundpound', cd: 8, first: 3, range: 90, lock: 0.8, pose: 'slam', r: 90, dmg: 55, knock: 800, call: 'GRUNDY CRUSH!', color: '#c8d8b0' }],
      blurb: 'Born on a Monday, died on a Saturday, buried on a Sunday. A swamp zombie the size of a house; kill him and he gets up again.' }),
    dc_kingshark: U({ name: 'King Shark', cost: 750, hp: 900, S: 1.5, speed: 50, reach: 38, dmg: 48, cd: 1.1, knock: 450, style: 'punch', heavy: 1.6, fat: 1.25, regen: 3, pow: ['CHOMP!', 'NOM?', 'SMACK!'],
      skills: [{ id: 'dc_nomnom', cd: 10, first: 2, range: 60, lock: 0.5, pose: 'both', dmg: 90, heal: 0.15 }],
      blurb: 'Nanaue, a shark god\'s son and Task Force X\'s muscle. Bites through anything; small enough, and he swallows you whole. Nom nom.' }),
    dc_lobo: U({ name: 'Lobo', cost: 1000, hp: 560, S: 1.15, speed: 105, reach: 46, dmg: 38, cd: 0.8, knock: 450, style: 'chop', weapon: 'dc_chain', mount: true, dcBike: true, regen: 4, lives: 1, dcKey: 'dc_lobo', onDeath: 'dc_lobo',
      pow: ['FRAG!', 'KRAKK!', 'BAM!'],
      skills: [{ id: 'dc_hook', cd: 6, first: 1.5, range: 260, min: 70, lock: 0.5, pose: 'throw', dmg: 35, call: 'FRAG!', color: '#ff4d4d' },
        { id: 'charge', cd: 8, first: 3, range: 450, min: 120, lock: 0.9, dmg: 65, knock: 1000, speed: 560, call: 'THE MAIN MAN!', color: '#ff4d4d' }],
      blurb: 'The Main Man, last of the Czarnians, on his Spacehog. A chain hook that reels people in, runs them down on the bike, and regrows from a single drop of blood (once).' }),
    dc_ratcatcher: U({ name: 'Ratcatcher 2', cost: 380, hp: 110, S: 0.95, speed: 48, range: 260, dmg: 0, cd: 3.5, knock: 0, style: 'summon', summon: 'dc_rat', summonN: 3, summonMax: 10, weapon: 'dc_ratlight',
      skills: [{ id: 'dc_ratwave', cd: 99, once: true, first: 8, lock: 0.8, pose: 'raise', n: 8, call: 'RATS!', color: '#c9b08a' }],
      blurb: 'Cleo Cazo, Task Force X. Her father\'s device calls the rats of the city, three at a time, then a whole wave. Rats are what finally brought down Starro.' }, HUMAN),
    dc_starro: U({ name: 'Starro the Conqueror', cost: 3000, hp: 3000, S: 5.2, speed: 26, reach: 160, dmg: 110, cd: 2.6, knock: 1100, style: 'punch', body: 'dc_starro', colossal: true, aoe: true, steadfast: true, stomp: true, stompDmg: 50,
      onHurt: 'dc_starro', onDeath: 'dc_starro',
      skills: [{ id: 'dc_spores', cd: 8, first: 2, range: 650, lock: 1, pose: 'raise', n: 3, dmg: 30, dur: 9, call: 'SPLORCH', color: '#ff7ac8' },
        { id: 'dc_sweep', cd: 8, first: 4, range: 220, lock: 1, pose: 'chop', r: 160, dmg: 55, knock: 1100 }],
      blurb: 'A starfish from space, five storeys tall. Its spores land on faces and the victims fight for it. Walks on two arms; it really, really doesn\'t like rats.' }),
    dc_thrall: U({ name: 'Starro\'s Thrall', cost: 50, hp: 60, S: 1, speed: 54, reach: 30, dmg: 14, cd: 1, knock: 200, style: 'punch',
      blurb: 'A citizen of Corto Maltese with a starfish on his face. Fights for Starro.' }, HUMAN),
    // ----- summons -----
    dc_rat: U({ name: 'Rat', cost: 0, hp: 16, S: 0.35, speed: 110, reach: 12, dmg: 6, cd: 0.5, knock: 50, style: 'pounce', body: 'dc_rat', dodge: 0.2,
      blurb: 'Called by Ratcatcher 2.' }),
    dc_penguinbot: U({ name: 'Penguin', cost: 0, hp: 30, S: 0.5, speed: 60, reach: 16, dmg: 8, cd: 0.7, knock: 100, style: 'pounce', body: 'dc_penguin',
      blurb: 'One of the Penguin\'s birds.' }),
    dc_teeth: U({ name: 'Chattering Teeth', cost: 0, hp: 12, S: 0.4, speed: 95, reach: 14, dmg: 4, cd: 1, knock: 40, style: 'pounce', body: 'dc_teeth', fuse: 18, boom: 50, onDeath: 'dc_teeth',
      blurb: 'Wind-up joke-shop teeth, packed with explosive.' }),
    dc_rabbit: U({ name: 'Rabbit', cost: 0, hp: 30, S: 0.45, speed: 90, reach: 12, dmg: 3, cd: 0.8, knock: 40, style: 'pounce', body: 'dc_rabbit',
      blurb: 'Pulled out of Zatanna\'s hat. It used to be something much more dangerous.' }),
  });
  // Each unit's costume is drawn by the hat of the same name (paint_dc.js).
  for (const k of Object.keys(TYPES)) if (k.startsWith('dc_') && !TYPES[k].hat) TYPES[k].hat = k;
  ORDER.push('dc_superman', 'dc_batman', 'dc_wonderwoman', 'dc_flash', 'dc_lantern', 'dc_krypto', 'dc_chimp', 'dc_plasticman', 'dc_swampthing', 'dc_zatanna', 'dc_batmite',
    'dc_joker', 'dc_harley', 'dc_kiteman', 'dc_condiment', 'dc_polkadot', 'dc_freeze', 'dc_penguin', 'dc_grundy', 'dc_kingshark', 'dc_lobo', 'dc_ratcatcher',
    'dc_darkseid', 'dc_parademon', 'dc_starro', 'dc_thrall');

  // ---------- sounds ----------
  Object.assign(EXTRA_SFX, {
    dc_heat: (tone, noise) => { tone(900, 700, 0.35, 'sawtooth', 0.04); noise(0.35, 'highpass', 2500, 0.15); },
    dc_bzzt: (tone, noise) => { tone(120, 120, 0.35, 'square', 0.07); tone(240, 230, 0.35, 'sawtooth', 0.04); noise(0.3, 'highpass', 3000, 0.15); },
    dc_laugh: tone => { for (let i = 0; i < 4; i++) setTimeout(() => tone(520 - i * 30, 420 - i * 30, 0.1, 'square', 0.05), i * 120); },
    dc_pop: (tone, noise) => { noise(0.06, 'bandpass', 1800, 0.5); tone(700, 1400, 0.08, 'sine', 0.08); },
    dc_omega: (tone, noise) => { tone(180, 90, 0.5, 'sawtooth', 0.07); tone(1200, 1500, 0.4, 'sine', 0.04); noise(0.3, 'highpass', 2000, 0.2); },
    dc_boomtube: (tone, noise) => { tone(80, 400, 0.5, 'sawtooth', 0.06); setTimeout(() => { noise(0.5, 'lowpass', 500, 0.7); tone(90, 40, 0.4, 'sine', 0.3); }, 300); },
    dc_squirt: (tone, noise) => { noise(0.25, 'bandpass', 900, 0.4); tone(300, 150, 0.2, 'sine', 0.05); },
    dc_rats: tone => { for (let i = 0; i < 6; i++) setTimeout(() => tone(2400 + i * 180, 3000, 0.05, 'sine', 0.04), i * 60); },
    dc_waak: tone => { for (let i = 0; i < 3; i++) setTimeout(() => tone(500, 320, 0.09, 'square', 0.06), i * 110); },
    dc_hellyeah: tone => { tone(330, 660, 0.3, 'sawtooth', 0.06); setTimeout(() => tone(660, 880, 0.3, 'sawtooth', 0.05), 250); },
  });

  // ---------- battles ----------
  // Placements keep to each map's streets and open ground (x is the distance from the centre line, z runs 0 to 560).
  // The Gotham battle uses map_dc.js's Gotham City; the game looks the map up by name when the battle loads.
  Object.assign(EXTRA_PRESETS, {
    // Gotham City (map_dc.js): the avenue, the front street and the alleys; the Penguin by his Iceberg Lounge.
    dc_batfamily: { name: 'DC: Batman and friends', build: (L, t) => {
      put(L, 'dc_batman', t, [[180, 230]]); put(L, 'dc_zatanna', t, [[230, 290]]); put(L, 'dc_plasticman', t, [[140, 170]]);
      put(L, 'dc_swampthing', t, [[150, 290]]); put(L, 'dc_chimp', t, [[220, 150], [200, 480], [350, 470]]); put(L, 'dc_batmite', t, [[160, 260], [330, 260]]);
      put(L, 'dc_krypto', t, [[230, 190]]);
    } },
    dc_rogues: { name: 'DC: Batman\'s rogues\' gallery', build: (L, t) => {
      put(L, 'dc_joker', t, [[260, 300]]); put(L, 'dc_polkadot', t, [[220, 180]]); put(L, 'dc_harley', t, [[120, 230]]);
      put(L, 'dc_penguin', t, [[140, 310]]); put(L, 'dc_freeze', t, [[130, 480]]); put(L, 'dc_grundy', t, [[100, 190]]);
      put(L, 'dc_kiteman', t, [[90, 140], [100, 520], [438, 380], [180, 140]]); put(L, 'dc_condiment', t, [[420, 200], [150, 520]]);
    } },
    // Apokolips on the volcano: keep clear of the lava pools down the middle.
    dc_league: { name: 'DC: The Justice League', build: (L, t) => {
      put(L, 'dc_superman', t, [[260, 280]]); put(L, 'dc_wonderwoman', t, [[220, 200]]); put(L, 'dc_flash', t, [[240, 380]]);
      put(L, 'dc_lantern', t, [[420, 300]]); put(L, 'dc_batman', t, [[300, 140]]); put(L, 'dc_krypto', t, [[320, 440]]);
      put(L, 'dc_swampthing', t, [[340, 240]]); put(L, 'dc_zatanna', t, [[480, 200]]); put(L, 'dc_plasticman', t, [[300, 330]]);
    } },
    dc_apokolips: { name: 'DC: Apokolips invades', build: (L, t) => {
      put(L, 'dc_darkseid', t, [[460, 280]]); put(L, 'dc_lobo', t, [[300, 160]]); put(L, 'dc_grundy', t, [[280, 300]]);
      put(L, 'dc_parademon', t, [[220, 60], [220, 140], [220, 220], [220, 300], [220, 380], [220, 460], [260, 100], [260, 260], [260, 420], [300, 340], [300, 500], [340, 220], [340, 60], [380, 420],
        [380, 140]]);
    } },
    // Corto Maltese after Starro's rampage (Shiganshina's ruins): Task Force X in the ruined streets, Starro on the flattened ground.
    dc_squad: { name: 'DC: Task Force X', build: (L, t) => {
      put(L, 'dc_harley', t, [[220, 280]]); put(L, 'dc_kingshark', t, [[200, 240]]); put(L, 'dc_polkadot', t, [[260, 300], [280, 250], [240, 330]]);
      put(L, 'dc_ratcatcher', t, [[330, 270], [360, 310], [300, 220], [380, 240]]); put(L, 'dc_kiteman', t, [[120, 115], [120, 445]]);
      put(L, 'dc_condiment', t, [[120, 280]]);
    } },
    dc_corto: { name: 'DC: Starro and Corto Maltese', build: (L, t) => {
      put(L, 'dc_starro', t, [[520, 300]]);
      put(L, 'dc_thrall', t, [[240, 60], [240, 200], [240, 260], [240, 320], [240, 380], [240, 440], [240, 520], [300, 230], [300, 290], [300, 350], [330, 190], [340, 420], [210, 290]]);
    } },
  });
  Object.assign(EXTRA_SCENARIOS, {
    dc_gotham: { name: 'DC: Batman vs the Rogues\' Gallery', sides: ['dc_batfamily', 'dc_rogues'], map: 'dcgotham', unlimited: true },
    dc_apokolipswar: { name: 'DC: Justice League vs Apokolips', sides: ['dc_league', 'dc_apokolips'], map: 'volcano', unlimited: true },
    dc_starrowar: { name: 'DC: The Suicide Squad vs Starro', sides: ['dc_squad', 'dc_corto'], map: 'shiganshina', unlimited: true },
  });
})();
