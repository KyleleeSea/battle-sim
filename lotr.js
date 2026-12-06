'use strict';
// The Lord of the Rings: the Free Peoples of Middle-earth against the Shadow. A few of the famous (Gandalf, Aragorn,
// Legolas, Gimli, Frodo, Gollum, Saruman, the Witch-king, the Balrog) and more of the ones the films left out or
// passed by quickly (Tom Bombadil, Glorfindel, Beorn, Treebeard, Radagast, Old Man Willow, the Barrow-wights,
// the Mouth of Sauron, Gothmog, Shelob, the Mûmakil, Bill the Pony...). Simulation only; paint_lotr.js draws it all.

(() => {
  const BASE = { block: 0, weapon: 'none', anim: 0.6, tick: 'lr_tick' };
  const U = (o, ...mix) => Object.assign({}, BASE, ...mix, o);
  const MAN = { human: true };
  const ORC = { lrOrc: true, lrDark: true, onHurt: 'lr_orcish' };

  // ---------- helpers ----------
  const owned = (u, W, key) => { let n = 0; for (const e of W.units) if (e.alive && e.owner === u && e.key === key) n++; return n; };
  const dist = (a, b) => Math.sqrt((a.P.x - b.P.x) ** 2 + (a.P.z - b.P.z) ** 2);
  // Too big to pin, sing to sleep or throw about: Mûmakil, Ents, Balrogs, giants and Titans.
  const big = e => !!(e.t.colossal || e.S >= 2.4);
  const fearless = e => !!(e.t.lrFearless || e.t.colossal);
  const isDark = e => !!e.t.lrDark;
  const glowAt = (W, e, colors, n, size) => { const c = e.body.pts[J.CHEST]; glowBits(W, c.x, c.y, c.z, n || 10, colors, 60, size || 3); };
  const fx = (W, o) => { if (W.fx) W.fx.push(o); };
  // A ballistic lob that lands on `to` after `t` seconds.
  const lobTo = (from, to, t, g) => ({ x: (to.x - from.x) / t, y: (to.y - from.y + 0.5 * g * t * t) / t, z: (to.z - from.z) / t });
  // Poison that ticks every half second; curing bumps the id so the old ticks stop.
  function poison(W, e, dps, dur, src) {
    const id = (e.lrPoisonId = (e.lrPoisonId || 0) + 1);
    e.lrPoisonEnd = W.time + dur;
    for (let k = 1; k <= dur * 2; k++) later(W, k * 0.5, () => { if (e.alive && e.lrPoisonId === id) hurt(e, dps * 0.5, 0, 0, 0, null, W, src); });
  }
  function cure(e) { e.lrPoisonId = (e.lrPoisonId || 0) + 1; e.lrPoisonEnd = 0; }
  const WORDS = ['ZERO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN', 'ELEVEN', 'TWELVE', 'THIRTEEN', 'FOURTEEN',
    'FIFTEEN', 'SIXTEEN', 'SEVENTEEN', 'EIGHTEEN', 'NINETEEN', 'TWENTY'];

  // ---------- projectiles ----------
  Object.assign(PROJ, {
    lr_elfarrow: { speed: 850, g: 0.6, r: 1.6, life: 5 },
    lr_firework: { speed: 520, g: 0.6, r: 4, life: 5 },
    lr_orthanc: { speed: 430, g: 0.3, r: 6, life: 6 },
    lr_axe: { speed: 560, g: 1, r: 3.5, life: 4 },
    lr_web: { speed: 560, g: 0.45, r: 6, life: 4 },
    lr_stone: { speed: 560, g: 1, r: 2.5, life: 4 },
  });
  Object.assign(SPREAD, { lr_elfarrow: 0.02, lr_firework: 0.04, lr_orthanc: 0.03, lr_axe: 0.04, lr_web: 0.03, lr_stone: 0.06 });
  // Elven arrows: fast, flat, and they stick where they land.
  PROJ_HOOKS.lr_elfarrow = {
    hit(p, e, W, nx, ny, nz, from, j) {
      const r = hurt(e, p.dmg * RR(0.85, 1.15), nx * p.knock, 30, nz * p.knock, from, W, p.owner);
      if (r === DODGED) return false;
      const q = e.body.pts[j];
      p.stuck = { unit: e, j, ox: p.x - q.x, oy: p.y - q.y, oz: p.z - q.z };
      p.life = 3;
      SFX.play('thunk');
      return true;
    },
    ground(p, W, y) { p.y = y; p.stuck = { unit: null }; p.life = 2.5; },
  };
  // Gandalf's fireworks: a dragon of coloured sparks that goes off over the enemy (and never his friends).
  PROJ_HOOKS.lr_firework = {
    tick(p, W) { if (Math.random() < 0.7) W.parts.push({ kind: 'glow', x: p.x, y: p.y, z: p.z, vx: rand(-20, 20), vy: rand(-10, 20), vz: rand(-20, 20), life: 0.5, max: 0.5, size: 2.4, color: ['#ff5fd2', '#5fe3ff', '#ffe45f', '#8cff6b'][Math.floor(Math.random() * 4)] }); },
    hit(p, e, W) { p.dead = true; fireworkBurst(p, W, p.y); return true; },
    ground(p, W, y) { p.dead = true; fireworkBurst(p, W, y); },
  };
  function fireworkBurst(p, W, y) {
    explode(W, p.x, y, p.z, p.dmg, p.knock, 60, p.owner, 0, true);
    glowBits(W, p.x, y + 20, p.z, 30, ['#ff5fd2', '#5fe3ff', '#ffe45f', '#8cff6b', '#ffffff'], 160, 3.5);
    fx(W, { kind: 'lr_burst', x: p.x, y: y + 30, z: p.z, life: 0.8, max: 0.8 });
    SFX.play('lr_firework');
  }
  // The fire of Orthanc: Saruman's crackling bolts burst on the enemy only.
  PROJ_HOOKS.lr_orthanc = {
    tick(p, W) { flame(W, p.x, p.y, p.z); },
    hit(p, e, W) { p.dead = true; explode(W, p.x, p.y, p.z, p.dmg, p.knock, 55, p.owner, 0, true); return true; },
    ground(p, W, y) { p.dead = true; explode(W, p.x, y, p.z, p.dmg, p.knock, 55, p.owner, 0, true); },
  };
  PROJ_HOOKS.lr_axe = {
    hit(p, e, W, nx, ny, nz, from) {
      const r = hurt(e, p.dmg, nx * p.knock, 80, nz * p.knock, from, W, p.owner);
      if (r === DODGED) return false;
      sparks(W, p.x, p.y, p.z, 5);
      p.dead = true;
      SFX.play('hit');
      return true;
    },
    ground(p, W, y) { p.dead = true; puff(W, p.x, y + 2, p.z, 3, '#a89a84', 40, 3); },
  };
  // Shelob's web: whoever it hits hangs wrapped up for a while.
  PROJ_HOOKS.lr_web = {
    hit(p, e, W, nx, ny, nz, from) {
      const r = hurt(e, p.dmg, nx * 60, 20, nz * 60, from, W, p.owner);
      if (r === DODGED) return false;
      if (e.alive && !big(e)) wrap(W, e, p.dur || 2.4);
      p.dead = true;
      return true;
    },
    ground(p, W, y) { p.dead = true; fx(W, { kind: 'lr_webpatch', x: p.x, y, z: p.z, life: 3, max: 3 }); },
  };
  function wrap(W, e, dur) {
    e.frozen = Math.max(e.frozen, dur); e.act = 'idle';
    fx(W, { kind: 'lr_cocoon', T: e, life: dur, max: dur });
    SFX.play('slurp');
  }
  // Hobbits are very good at throwing stones.
  PROJ_HOOKS.lr_stone = {
    hit(p, e, W, nx, ny, nz, from) {
      const r = hurt(e, p.dmg * RR(0.85, 1.15), nx * p.knock, 50, nz * p.knock, from, W, p.owner);
      if (r === DODGED) return false;
      p.dead = true;
      SFX.play('hit');
      return true;
    },
    ground(p, W, y) { p.dead = true; puff(W, p.x, y + 1, p.z, 2, '#a89a84', 30, 2); },
  };

  // ---------- ongoing effects ----------
  TICKS.lr_tick = (u, W, active, T) => {
    TICKS.aot(u, W, active, T);   // charges and dives
    if (!active || !u.alive) return;
    const t = u.t;
    if (u.lrRing > 0 && (u.lrRing -= DT) <= 0) { u.lrRing = 0; u.hidden = false; }
    if (t.lrSeeker) seekRing(u, W);
    if (t.lrTally && u.kills !== (u.lrK || 0)) tally(u, W);
    if (u.lrWard > 0) holdTheBridge(u, W);
    if (t.lrBurn) burnAura(u, W);
    if (u.lrTraps && u.lrTraps.length) holdTraps(u, W);
    if (t.lrArchers) haradrim(u, W);
    if (t.lrSees) seeRing(u, W);
    if (t.lrLife && (u.lrAge = (u.lrAge || 0) + DT) > t.lrLife) release(u, W);
  };
  // The Ring calls to its servants: Ringwraiths and Gollum go straight for whoever wears it (Gollum for whoever carries it).
  function seekRing(u, W) {
    if ((u.lrSeekT = (u.lrSeekT || 0) - DT) > 0) return;
    u.lrSeekT = 0.3;
    let best = null, bd = 750 * 750;
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.burrow) continue;
      if (!(e.lrRing > 0 || (u.t.lrPrecious && e.t.lrBearer))) continue;
      const d2 = (e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2;
      if (d2 < bd) { bd = d2; best = e; }
    }
    if (!best) return;
    if (u.target !== best && W.time - (u.lrSeekCall || -9) > 6) { u.lrSeekCall = W.time; callout(W, u, u.t.lrSeeker, u.t.lrPrecious ? '#cfe0a0' : '#b8b8c8'); }
    u.target = best; u.retarget = 0.5;
    u.buff = Math.max(u.buff, 0.5);
  }
  // Legolas and Gimli keep count.
  function tally(u, W) {
    u.lrK = u.kills;
    if (W.time - (u.lrTallyT || -9) < 0.6) return;
    u.lrTallyT = W.time;
    callout(W, u, (WORDS[u.kills] || String(u.kills)) + '!', u.key === 'lr_gimli' ? '#ffb070' : '#c8f0a0');
  }
  // "You shall not pass": for a few seconds nothing gets past the spot where Gandalf struck the bridge.
  function holdTheBridge(u, W) {
    u.lrWard -= DT;
    if ((u.lrWardT = (u.lrWardT || 0) - DT) > 0) return;
    u.lrWardT = 0.2;
    for (const e of enemiesNear(u, W, u.lrWx, u.lrWz, 95)) {
      if (e.t.colossal || e.t.speed === 0) continue;
      shove(e, u.lrWx - u.lrWfx * 70, u.lrWz - u.lrWfz * 70, 380, 60, W, u, 2);
    }
  }
  // Durin's Bane burns everything near it.
  function burnAura(u, W) {
    if ((u.lrBurnT = (u.lrBurnT || 0) - DT) > 0) return;
    u.lrBurnT = 0.5;
    for (const e of enemiesNear(u, W, u.P.x, u.P.z, 30 * u.S)) hurt(e, u.t.lrBurn, 0, 0, 0, null, W, u);
  }
  // Old Man Willow holds whoever its roots caught in a crack in its trunk.
  function holdTraps(u, W) {
    u.lrTraps = u.lrTraps.filter(k => k.e.alive && k.e.lrTrappedBy === u && (k.t -= DT) > 0);
    for (const k of u.lrTraps) {
      const e = k.e, pel = e.P;
      const mx = (u.P.x + k.ox - pel.x) * 0.1, mz = (u.P.z + k.oz - pel.z) * 0.1;
      for (const q of e.body.pts) { q.x += mx; q.px += mx; q.z += mz; q.pz += mz; }
      e.stun = Math.max(e.stun, 0.25); e.act = 'idle'; e.anchored = false;
      if ((k.tick -= DT) <= 0) { k.tick = 0.5; hurt(e, k.dmg, 0, 0, 0, null, W, u); }
    }
    for (const e of W.units) if (e.lrTrappedBy === u && !u.lrTraps.some(k => k.e === e)) e.lrTrappedBy = null;
  }
  // The Haradrim in the Mûmak's tower shoot down at whoever is near.
  function haradrim(u, W) {
    if ((u.lrArrT = (u.lrArrT == null ? R() : u.lrArrT) - DT) > 0) return;
    u.lrArrT = u.t.lrArchers;
    const near = [];
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.burrow || e.hidden) continue;
      const d2 = (e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2;
      if (d2 < 480 * 480) near.push({ e, d2 });
    }
    if (!near.length) return;
    near.sort((a, b) => a.d2 - b.d2);
    const T = near[Math.floor(R() * Math.min(3, near.length))].e;
    const from = { x: u.P.x - u.fx * 6 * u.S, y: groundH(u.P.x, u.P.z) + 58 * u.S, z: u.P.z - u.fz * 6 * u.S };
    const p = spawnProj(W, 'arrow', from, jitter(aim(from, T.body.pts[J.CHEST], PROJ.arrow.speed, GRAV, false), 0.05), u);
    p.dmg = 16; p.knock = 60;
    SFX.play('twang');
  }
  // Tom Bombadil sees anyone who has put on the Ring, and tells them to take it off.
  function seeRing(u, W) {
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || !(e.lrRing > 0)) continue;
      if ((e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2 > 280 * 280) continue;
      e.lrRing = 0; e.hidden = false;
      callout(W, u, 'TAKE OFF YOUR GOLDEN RING!', '#ffd23a');
      glowAt(W, e, ['#f4c542', '#ffffff'], 8);
    }
  }
  // The Oathbreakers are released once their oath is fulfilled.
  function release(u, W) {
    const c = u.body.pts[J.CHEST];
    puff(W, c.x, c.y, c.z, 12, '#b8ffcc', 70, 6);
    callout(W, u, 'RELEASED', '#b8ffcc');
    u.vanished = true;
    kill(u, W, null);
  }

  // ---------- abilities ----------
  // Gandalf on the Bridge of Khazad-dûm: the staff comes down, everyone in front is thrown back, and for a few
  // seconds nothing gets past. A Balrog caught in it falls (and its whip may yet catch him).
  SKILLS.lr_shallnotpass = {
    when: (u, W, T, d) => enemiesNear(u, W, u.P.x + u.fx * 60, u.P.z + u.fz * 60, 120).length >= 2 || enemiesNear(u, W, u.P.x + u.fx * 40, u.P.z + u.fz * 40, 150).some(big),
    cast(u, W, T, d, s) {
      later(W, 0.5, () => {
        if (!u.alive) return;
        const cx = u.P.x + u.fx * 45, cz = u.P.z + u.fz * 45, g = groundH(cx, cz);
        let balrog = null;
        for (const e of enemiesNear(u, W, cx, cz, s.r || 150)) {
          const isB = e.key === 'lr_balrog';
          shove(e, u.P.x, u.P.z, isB ? 400 : s.knock || 950, isB ? 200 : 520, W, u, (s.dmg || 60) + (isB ? e.t.hp * 0.18 : 0), PIERCE);
          if (!e.alive) continue;
          e.slow = Math.max(e.slow, 3);
          if (isB) { e.stun = Math.max(e.stun, 3); e.act = 'idle'; balrog = e; }
        }
        u.lrWard = s.dur || 4; u.lrWx = cx; u.lrWz = cz; u.lrWfx = u.fx; u.lrWfz = u.fz; u.lrWardT = 0;
        W.flashes.push({ x: cx, y: g + 6, z: cz, life: 0.6, max: 0.6, r: s.r || 150, bolt: true });
        fx(W, { kind: 'lr_bridge', x: cx, y: g, z: cz, fx: u.fx, fz: u.fz, life: s.dur || 4, max: s.dur || 4 });
        W.shake = Math.max(W.shake, 9);
        SFX.play('lr_staff');
        if (balrog) later(W, 1.2, () => {
          // The bridge breaks under the Balrog, and its whip lashes up at Gandalf as it falls.
          if (!balrog.alive || !u.alive) return;
          callout(W, balrog, 'THE BRIDGE BREAKS', '#ffb347');
          const dx = balrog.P.x - u.P.x, dz = balrog.P.z - u.P.z, dd = Math.sqrt(dx * dx + dz * dz) || 1;
          fx(W, { kind: 'lr_whip', u: balrog, x: u.body.pts[J.CHEST].x, y: u.body.pts[J.CHEST].y, z: u.body.pts[J.CHEST].z, life: 0.4, max: 0.4 });
          hurt(u, u.t.hp * 0.2, dx / dd * 350, 150, dz / dd * 350, null, W, balrog);
          if (u.alive) callout(W, u, 'FLY, YOU FOOLS!', '#ffffff');
          SFX.play('lr_whip');
        });
      });
    },
  };
  SKILLS.lr_firework = {
    cast(u, W, T, d, s) {
      later(W, 0.25, () => {
        if (!u.alive || !T.alive) return;
        const h = u.body.pts[J.RHAND], from = { x: h.x, y: h.y + 8 * u.S, z: h.z };
        const p = spawnProj(W, 'lr_firework', from, jitter(aim(from, T.body.pts[J.CHEST], PROJ.lr_firework.speed, GRAV * PROJ.lr_firework.g, false), 0.03), u);
        p.dmg = s.dmg || 50; p.knock = s.knock || 600;
        SFX.play('launch');
      });
    },
  };
  // Light against the Shadow: Gandalf's staff, Galadriel's phial, Glorfindel revealed in his true shape.
  // Creatures of darkness are burnt and scattered; anyone else nearby is dazzled for a moment.
  SKILLS.lr_light = {
    when: (u, W, T, d, s) => enemiesNear(u, W, u.P.x, u.P.z, (s.r || 220) * 0.8).some(e => isDark(e) || (!s.dark && !fearless(e))),
    cast(u, W, T, d, s) {
      later(W, 0.3, () => {
        if (!u.alive) return;
        const R0 = s.r || 220, boost = u.lrWhite ? 1.5 : 1;
        for (const e of enemiesNear(u, W, u.P.x, u.P.z, R0)) {
          if (isDark(e)) {
            const k = s.scatter || 600;
            shove(e, u.P.x, u.P.z, k, k * 0.4, W, u, (s.dmg || 60) * boost * (e.key === 'lr_shelob' ? s.shelob || 1 : 1), PIERCE);
            if (e.alive && !big(e)) { e.stun = Math.max(e.stun, s.stun || 2); e.act = 'idle'; }
            else if (e.alive) { e.daze = Math.max(e.daze, (s.stun || 2) * 0.6); e.act = 'idle'; }
          } else if (!s.dark && !fearless(e) && s.blind) { e.daze = Math.max(e.daze, s.blind); e.act = 'idle'; }
        }
        const h = u.body.pts[J.HEAD];
        W.flashes.push({ x: u.P.x, y: h.y, z: u.P.z, life: 0.6, max: 0.6, r: R0, heal: false });
        glowBits(W, h.x, h.y + 10, h.z, 24, [s.color || '#ffffff', '#e8f6ff', '#fff6d0'], 140, 3.5);
        fx(W, { kind: 'lr_light', u, r: R0, color: s.color || '#ffffff', life: 0.7, max: 0.7 });
        SFX.play('lr_light');
      });
    },
  };
  // Aragorn: athelas, the kingsfoil, for whoever is hurt worst nearby. It draws out Morgul poison too.
  const hurtAlly = (u, W, r) => {
    let best = null, bs = 0.6;
    for (const a of alliesNear(u, W, u.P.x, u.P.z, r)) { const f = a.hp / a.t.hp; if (f < bs && !a.t.lrLife) { bs = f; best = a; } }
    return best;
  };
  SKILLS.lr_athelas = {
    when: (u, W, T, d, s) => !!hurtAlly(u, W, s.r || 260),
    cast(u, W, T, d, s) {
      const a = hurtAlly(u, W, s.r || 260);
      later(W, 0.5, () => {
        if (!u.alive || !a.alive) return;
        a.hp = Math.min(a.t.hp, a.hp + a.t.hp * (s.heal || 0.4));
        cure(a); a.slow = 0;
        W.beams.push({ a: u, b: a, life: 0.5 });
        glowAt(W, a, ['#9be8a0', '#e8fff0', '#ffffff'], 14, 3);
        SFX.play('chime');
      });
    },
  };
  // "For Frodo!": everyone nearby takes heart, and Aragorn charges.
  SKILLS.lr_forfrodo = {
    when: (u, W, T) => !big(T),
    cast(u, W, T, d, s) {
      for (const a of alliesNear(u, W, u.P.x, u.P.z, s.r || 360)) a.inspired = Math.max(a.inspired, s.dur || 6);
      u.inspired = Math.max(u.inspired, s.dur || 6);
      SKILLS.charge.cast(u, W, T, d, s);
      SFX.play('lr_horn');
    },
  };
  // Calls up units of one kind: Uruk-hai from Isengard's pits, orcs for Gothmog, the Dead for Aragorn.
  SKILLS.lr_summon = {
    when: (u, W, T, d, s) => owned(u, W, s.unit) < (s.max || 6),
    cast(u, W, T, d, s) {
      const n = Math.min(s.n || 3, (s.max || 6) - owned(u, W, s.unit));
      for (let i = 0; i < n; i++) {
        const a = R() * TAU, x = u.P.x - u.fx * (s.back || 40) + dcos(a) * 36, z = clamp(u.P.z + dsin(a) * 50, 20, FIELD_Z - 20);
        const m = spawnUnit(W, s.unit, x, z, u);
        m.recover = 0.4;
        puff(W, x, groundH(x, z) + 10, z, 8, s.smoke || '#5d5866', 60, 7);
      }
      if (s.inspire) for (const e of W.units) if (e.alive && e.owner === u) e.inspired = Math.max(e.inspired, s.inspire);
      if (s.lines) callout(W, u, s.lines[(u.lrLine = (u.lrLine || 0) + 1) % s.lines.length], s.color);
      SFX.play(s.sound || 'horn');
    },
  };
  // Legolas: three arrows at once, each at a different enemy.
  SKILLS.lr_volley = {
    cast(u, W, T, d, s) {
      const near = enemiesNear(u, W, u.P.x, u.P.z, u.t.range).filter(e => !e.hidden)
        .map(e => ({ e, d: dist(u, e) })).sort((a, b) => a.d - b.d).slice(0, s.n || 3).map(o => o.e);
      if (!near.length) near.push(T);
      for (let i = 0; i < (s.n || 3); i++) later(W, 0.08 * i + 0.1, () => {
        const e = near[i % near.length];
        if (!u.alive || !e.alive) return;
        const h = u.body.pts[J.LHAND];
        const p = spawnProj(W, 'lr_elfarrow', h, jitter(lead(u, e, PROJ.lr_elfarrow.speed, GRAV * PROJ.lr_elfarrow.g, false), 0.02), u);
        p.dmg = s.dmg || 20; p.knock = 50;
        SFX.play('twang');
      });
    },
  };
  // Legolas and the oliphaunt: up the tusks, onto its back, arrows into its head, and slide back down.
  SKILLS.lr_oliphaunt = {
    when: (u, W, T) => big(T),
    cast(u, W, T, d, s) {
      const h = T.body.pts[J.HEAD], c = u.body.pts[J.CHEST], tt = 0.55;
      const tx = h.x - T.fx * 10 * T.S, tz = h.z - T.fz * 10 * T.S, ty = Math.max(h.y, T.P.y + 40 * T.S);
      for (const q of u.body.pts) addVel(q, (tx - c.x) / tt - (q.x - q.px) / DT, (ty - c.y) / tt + GRAV * tt / 2 - (q.y - q.py) / DT, (tz - c.z) / tt - (q.z - q.pz) / DT);
      u.leaping = true; u.leapT = 0;
      SFX.play('whoosh');
      for (let i = 0; i < 4; i++) later(W, tt + 0.08 * i, () => {
        if (!u.alive || !T.alive) return;
        const hh = T.body.pts[J.HEAD];
        hurt(T, (s.dmg || 240) / 4 * (T.key === 'lr_mumak' ? 1.6 : 1), 0, 0, 0, null, W, u, PIERCE);
        sparks(W, hh.x, hh.y, hh.z, 4);
        SFX.play('thunk');
        if (!T.alive) callout(W, u, 'THAT STILL ONLY COUNTS AS ONE!', '#c8f0a0');
      });
    },
  };
  // Twin elven knives for anyone who gets too close.
  SKILLS.lr_knives = {
    cast(u, W, T, d, s) {
      for (let i = 0; i < (s.n || 3); i++) later(W, 0.1 + 0.12 * i, () => {
        if (!u.alive || !T.alive || dist(u, T) > 60 + T.r) return;
        hurt(T, s.dmg || 18, u.fx * 120, 60, u.fz * 120, u.P, W, u);
        SFX.play('hit');
      });
    },
  };
  // Gimli: a throwing axe, and a cleave that catches everyone around him.
  SKILLS.lr_axethrow = {
    cast(u, W, T, d, s) {
      later(W, 0.25, () => {
        if (!u.alive || !T.alive) return;
        const h = u.body.pts[J.RHAND], from = { x: h.x, y: h.y + 4, z: h.z };
        const p = spawnProj(W, 'lr_axe', from, jitter(lead(u, T, PROJ.lr_axe.speed, GRAV, false), 0.03), u);
        p.dmg = s.dmg || 45; p.knock = s.knock || 350;
        SFX.play('whoosh');
      });
    },
  };
  SKILLS.lr_cleave = {
    cast(u, W, T, d, s) {
      later(W, 0.25, () => {
        if (!u.alive) return;
        for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 55)) shove(e, u.P.x, u.P.z, s.knock || 500, (s.knock || 500) * 0.5, W, u, s.dmg || 40);
        fx(W, { kind: 'arc', x: u.P.x, y: u.P.y, z: u.P.z, fx: 0, fz: 0, r: s.r || 55, life: 0.3, max: 0.3, color: '#ffe0b0' });
        SFX.play('hit');
      });
    },
  };
  // Frodo puts on the Ring: nobody can see him... except the Nazgûl, Gollum and Tom Bombadil.
  SKILLS.lr_ring = {
    when: (u, W, T, d) => d < 170 + T.r || u.hp < u.t.hp * 0.6,
    cast(u, W, T, d, s) {
      u.lrRing = s.dur || 4.5; u.hidden = true;
      for (const e of W.units) if (e.target === u && e.team !== u.team && !e.t.lrSeeker && !e.t.lrSees) { e.target = null; e.retarget = 0; }
      glowAt(W, u, ['#f4c542', '#ffe58a'], 10, 2.5);
      fx(W, { kind: 'lr_eye', x: u.P.x, z: u.P.z, life: 1.2, max: 1.2 });
      SFX.play('lr_ring');
    },
  };
  // Gollum: a strangling grip from behind (hobbit-sized necks preferred), and a raw fish when it all goes wrong.
  SKILLS.lr_strangle = {
    when: (u, W, T) => !big(T) && T.mass < 3 && !T.t.fly,
    cast(u, W, T, d, s) {
      later(W, 0.15, () => {
        if (!u.alive || !T.alive || dist(u, T) > 50 + T.r) { u.casting = 0; return; }
        T.stun = Math.max(T.stun, (s.lock || 1.6) + 0.1); T.act = 'idle';
        for (let k = 0; k < (s.n || 4); k++) later(W, 0.35 * k + 0.2, () => { if (u.alive && T.alive && u.casting > 0) hurt(T, s.dmg || 12, 0, 0, 0, null, W, u); });
        fx(W, { kind: 'lr_choke', u, T, life: s.lock || 1.6, max: s.lock || 1.6 });
      });
    },
  };
  SKILLS.lr_snack = {
    cast(u, W, T, d, s) {
      u.hp = Math.min(u.t.hp, u.hp + u.t.hp * (s.heal || 0.5));
      glowAt(W, u, ['#9fd8ef', '#ffffff'], 8, 2);
      SFX.play('slurp');
    },
  };
  // Éowyn: "I am no man!" Her blade goes through a Ringwraith as if nothing protected it.
  SKILLS.lr_noman = {
    when: (u, W, T) => !!T.t.lrNazgul,
    cast(u, W, T, d, s) {
      later(W, 0.25, () => {
        if (!u.alive || !T.alive || dist(u, T) > (u.t.reach + 40) * 1.4 + T.r) return;
        const dx = (T.P.x - u.P.x) / (dist(u, T) || 1), dz = (T.P.z - u.P.z) / (dist(u, T) || 1);
        hurt(T, s.dmg || 170, dx * 500, 300, dz * 500, null, W, u, PIERCE);
        const c = T.body.pts[J.CHEST];
        fx(W, { kind: 'slash', x: c.x, y: c.y, z: c.z, r: 16 * T.S, life: 0.4, max: 0.4, fx: u.fx, fz: u.fz });
        glowBits(W, c.x, c.y, c.z, 14, ['#ffe9a8', '#ffffff'], 100, 3);
        W.shake = Math.max(W.shake, 6);
        SFX.play('clank'); SFX.play('hit');
      });
    },
  };
  SKILLS.lr_lunge = {
    cast(u, W, T, d, s) {
      const dx = (T.P.x - u.P.x) / d, dz = (T.P.z - u.P.z) / d;
      for (const q of [u.body.pts[J.PELVIS], u.body.pts[J.CHEST]]) addVel(q, dx * 240, 40, dz * 240);
      later(W, 0.25, () => {
        if (!u.alive || !T.alive || dist(u, T) > 60 + T.r) return;
        hurt(T, s.dmg || 40, dx * (s.knock || 400), (s.knock || 400) * 0.4, dz * (s.knock || 400), u.P, W, u);
        SFX.play('hit');
      });
    },
  };
  // Tom Bombadil's song: enemies stop where they stand and forget why they came. Barrow-wights are sent packing.
  SKILLS.lr_heydol = {
    when: (u, W, T, d, s) => enemiesNear(u, W, u.P.x, u.P.z, (s.r || 230) * 0.9).length > 0,
    cast(u, W, T, d, s) {
      const R0 = s.r || 230;
      for (const e of enemiesNear(u, W, u.P.x, u.P.z, R0)) {
        if (e.t.colossal) continue;
        e.peace = Math.max(e.peace, (s.dur || 3.5) * (big(e) ? 0.6 : 1)); e.slow = Math.max(e.slow, s.dur || 3.5); e.inspired = 0; e.act = 'idle'; e.casting = 0;
        if (e.key === 'lr_wight') {
          hurt(e, 130, 0, 120, 0, null, W, u, PIERCE);
          if (W.time - (u.lrWightCall || -9) > 4) { u.lrWightCall = W.time; callout(W, u, 'GET OUT, OLD WIGHT!', '#ffd23a'); }
        }
        if (e.lrTraps) { for (const k of e.lrTraps) k.e.lrTrappedBy = null; e.lrTraps = []; }
      }
      for (const a of alliesNear(u, W, u.P.x, u.P.z, R0)) a.inspired = Math.max(a.inspired, 5);
      W.flashes.push({ x: u.P.x, y: 4, z: u.P.z, life: 0.5, max: 0.5, r: R0, heal: true });
      fx(W, { kind: 'lr_notes', u, life: 1.6, max: 1.6 });
      SFX.play('lr_song');
    },
  };
  // "You let them out again!": frees friends who are stunned, frozen, webbed, charmed, held or trapped.
  const needsFreeing = (u, W, r) => W.units.filter(e => e.alive && e.home === u.home && e !== u && (e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2 < r * r
    && (e.stun > 0.6 || e.frozen > 0.3 || e.team !== e.home || e.grabbed || e.lrTrappedBy || e.daze > 0.6 || e.peace > 0.6));
  SKILLS.lr_letthemout = {
    when: (u, W, T, d, s) => needsFreeing(u, W, s.r || 280).length > 0,
    cast(u, W, T, d, s) {
      for (const e of needsFreeing(u, W, s.r || 280)) {
        if (e.grabbed) dropVictim(e.grabbed);
        if (e.lrTrappedBy) e.lrTrappedBy = null;
        if (e.team !== e.home) { e.team = e.home; e.charm = 0; e.charmCool = 5; e.target = null; e.retarget = 0; }
        e.stun = Math.min(e.stun, 0.05); e.frozen = 0; e.iced = 0; e.daze = 0; e.peace = 0; e.slow = 0; e.dance = 0;
        glowAt(W, e, ['#ffd23a', '#9fe8ff'], 8, 2.5);
      }
      SFX.play('chime');
    },
  };
  // Glorfindel at the Ford of Bruinen: the river rises in a flood of white horses and sweeps the line away.
  SKILLS.lr_flood = {
    cast(u, W, T, d, s) {
      const dx = (T.P.x - u.P.x) / d, dz = (T.P.z - u.P.z) / d, len = Math.min(560, d + 160);
      fx(W, { kind: 'lr_flood', x: u.P.x, z: u.P.z, dx, dz, len, life: 1.4, max: 1.4 });
      SFX.play('lr_flood');
      for (let k = 1; k <= 4; k++) later(W, 0.2 * k, () => {
        if (!u.alive) return;
        const from = len * (k - 1) / 4, to = len * k / 4;
        for (const e of enemiesOnLine(u, W, u.P.x, u.P.z, dx, dz, to, s.width || 55)) {
          const along = (e.P.x - u.P.x) * dx + (e.P.z - u.P.z) * dz;
          if (along < from - e.r) continue;
          const kk = (s.knock || 700) * (big(e) ? 0.4 : 1);
          hurt(e, (s.dmg || 50) * (e.t.lrNazgul ? 2 : 1), dx * kk, kk * 0.5, dz * kk, null, W, u);
          if (e.alive && !big(e)) { e.stun = Math.max(e.stun, 1); e.act = 'idle'; }
        }
      });
    },
  };
  // Beorn, skin-changer: when the fight comes close (or he is hurt), the man becomes a great black bear.
  SKILLS.lr_skinchange = {
    when: (u, W, T, d) => d < 260 + T.r || u.hp < u.t.hp * 0.75,
    cast(u, W, T, d, s) {
      const x = u.P.x, z = u.P.z, g = groundH(x, z);
      becomeType(u, s.into || 'lr_bear', W);
      u.recover = 0.6; u.cdT = 0.5;
      puff(W, x, g + 30, z, 22, '#3a2a22', 110, 10);
      puff(W, x, g + 30, z, 10, '#6a4a32', 90, 8);
      for (const e of enemiesNear(u, W, x, z, 90)) shove(e, x, z, 600, 300, W, u, 25);
      W.shake = Math.max(W.shake, 8);
      callout(W, u, 'BEORN!', '#d8b080', true);
      SFX.play('roar');
    },
  };
  // Treebeard hurls a boulder (a big, heavy one that lands hard but doesn't send people across the field).
  SKILLS.lr_hurl = {
    cast(u, W, T, d, s) {
      later(W, 0.5, () => {
        if (!u.alive || !T.alive) return;
        const h = u.body.pts[J.RHAND], from = { x: h.x, y: h.y + 6 * u.S, z: h.z };
        const p = spawnProj(W, 'bigrock', from, lead(u, T, PROJ.bigrock.speed, GRAV, false), u);
        p.dmg = s.dmg || 110; p.knock = s.knock || 300;
        SFX.play('whoosh');
      });
    },
  };
  // Treebeard: "Hoom, hom!" The ground shakes and whatever is close falls over.
  SKILLS.lr_hoom = {
    when: (u, W, T, d, s) => enemiesNear(u, W, u.P.x, u.P.z, (s.r || 150) * 0.9).length >= 2,
    cast(u, W, T, d, s) {
      later(W, 0.55, () => {
        if (!u.alive) return;
        for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 150)) {
          shove(e, u.P.x, u.P.z, 90, 380, W, u, s.dmg || 35);
          if (e.alive && !big(e) && !e.t.steadfast) { e.stun = Math.max(e.stun, s.stun || 1.2); e.act = 'idle'; }
        }
        W.flashes.push({ x: u.P.x, y: 4, z: u.P.z, life: 0.4, max: 0.4, r: s.r || 150 });
        puff(W, u.P.x, groundH(u.P.x, u.P.z) + 4, u.P.z, 16, '#8a7a5a', 130, 9);
        W.shake = Math.max(W.shake, 9);
        SFX.play('slam'); SFX.play('lr_hoom');
      });
    },
  };
  // Radagast: the birds of the forest mob the enemy, and his Rhosgobel rabbits pull his sled through their line.
  SKILLS.lr_birds = {
    cast(u, W, T, d, s) {
      const x = T.P.x, z = T.P.z, R0 = s.r || 90;
      fx(W, { kind: 'lr_birds', x, z, r: R0, life: 2.2, max: 2.2 });
      for (let k = 0; k < (s.n || 6); k++) later(W, 0.3 + k * 0.28, () => {
        if (!u.alive) return;
        const near = enemiesNear(u, W, x, z, R0);
        if (!near.length) return;
        const e = near[Math.floor(R() * near.length)];
        hurt(e, s.dmg || 8, RR(-60, 60), 40, RR(-60, 60), null, W, u);
        if (e.alive && !big(e)) { e.daze = Math.max(e.daze, 0.6); e.act = 'idle'; }
      });
      SFX.play('lr_birds');
    },
  };
  SKILLS.lr_tend = {
    when: (u, W, T, d, s) => alliesNear(u, W, u.P.x, u.P.z, s.r || 220).some(a => a.hp < a.t.hp * 0.75) || u.hp < u.t.hp * 0.6,
    cast(u, W, T, d, s) {
      for (const a of [u, ...alliesNear(u, W, u.P.x, u.P.z, s.r || 220)]) {
        a.hp = Math.min(a.t.hp, a.hp + a.t.hp * (s.heal || 0.2) * (a.t.lrBeast ? 1.6 : 1));
        cure(a);
        glowAt(W, a, ['#9be8a0', '#c8a070'], 5, 2.5);
      }
      W.flashes.push({ x: u.P.x, y: 4, z: u.P.z, life: 0.45, max: 0.45, r: s.r || 220, heal: true });
      SFX.play('chime');
    },
  };
  // The Rohirrim charge: "Death!" (not every rider shouts it).
  SKILLS.lr_ridecharge = {
    cast(u, W, T, d, s) {
      SKILLS.charge.cast(u, W, T, d, s);
      if (R() < 0.3) callout(W, u, 'DEATH!', '#ffe9a8');
      if (R() < 0.25) SFX.play('lr_horn');
    },
  };
  // Saruman: the Voice (a few enemies listen, and fight for him a while), and the hand that flings people across the field.
  SKILLS.lr_voice = {
    when: (u, W) => enemiesNear(u, W, u.P.x, u.P.z, 380).some(e => !fearless(e) && e.S < 2 && !e.t.lrWise),
    cast(u, W, T, d, s) {
      later(W, 0.5, () => {
        if (!u.alive) return;
        const near = enemiesNear(u, W, u.P.x, u.P.z, 380).filter(e => !fearless(e) && e.S < 2 && !e.t.lrWise && !e.hidden)
          .map(e => ({ e, c: e.t.cost - dist(u, e) })).sort((a, b) => b.c - a.c).slice(0, s.n || 2);
        for (const o of near) { charm(o.e, u.team, s.dur || 5, W); o.e.lrVoiced = W.time + (s.dur || 5); }
        SFX.play('lr_voice');
      });
    },
  };
  SKILLS.lr_fling = {
    cast(u, W, T, d, s) {
      later(W, 0.35, () => {
        if (!u.alive || !T.alive || dist(u, T) > 360 + T.r) return;
        const dx = (T.P.x - u.P.x) / (dist(u, T) || 1), dz = (T.P.z - u.P.z) / (dist(u, T) || 1);
        const k = (s.knock || 700) / Math.max(1, T.mass * 0.7);
        if (!T.t.steadfast) for (const q of T.body.pts) addVel(q, dx * k, k * 0.75, dz * k);
        hurt(T, s.dmg || 45, 0, 0, 0, null, W, u);
        if (T.alive && T.mass < 4 && !T.t.steadfast) { T.stun = Math.max(T.stun, 1.4); T.act = 'idle'; }
        const h = u.body.pts[J.RHAND], c = T.body.pts[J.CHEST];
        fx(W, { kind: 'lr_force', x0: h.x, y0: h.y, z0: h.z, x: c.x, y: c.y, z: c.z, life: 0.35, max: 0.35 });
        SFX.play('whoosh');
      });
    },
  };
  // A Ringwraith's cry: terror. Everyone near stops, cowers, and drags their feet for a while.
  SKILLS.lr_shriek = {
    when: (u, W, T, d, s) => enemiesNear(u, W, u.P.x, u.P.z, (s.r || 220) * 0.85).some(e => !fearless(e)),
    cast(u, W, T, d, s) {
      const R0 = s.r || 220;
      for (const e of enemiesNear(u, W, u.P.x, u.P.z, R0)) {
        if (fearless(e)) continue;
        e.daze = Math.max(e.daze, (s.dur || 1.5) * (big(e) ? 0.5 : 1)); e.slow = Math.max(e.slow, (s.dur || 1.5) * 2.5); e.inspired = 0; e.act = 'idle';
      }
      fx(W, { kind: 'lr_shriek', u, r: R0, life: 0.8, max: 0.8 });
      if (R() < (s.callChance || 0.4)) callout(W, u, 'SKREEEEEEE!', '#c8c8d8');
      SFX.play('lr_shriek');
    },
  };
  // A Morgul-blade: a cold wound that keeps hurting and slows (Aragorn's athelas draws it out).
  SKILLS.lr_morgul = {
    cast(u, W, T, d, s) {
      later(W, 0.2, () => {
        if (!u.alive || !T.alive || dist(u, T) > 70 + T.r) return;
        hurt(T, s.dmg || 26, u.fx * 150, 60, u.fz * 150, u.P, W, u);
        if (!T.alive) return;
        poison(W, T, s.dps || 6, s.dur || 8, u);
        T.slow = Math.max(T.slow, s.dur || 8);
        glowAt(W, T, ['#b8c8d8', '#6a7a8a'], 6, 2);
        SFX.play('hit');
      });
    },
  };
  // A sweep through an arc in front: a flail, a flaming sword, a pair of tusks.
  SKILLS.lr_sweep = {
    cast(u, W, T, d, s) {
      later(W, (s.lock || 0.7) * 0.5, () => {
        if (!u.alive) return;
        const R0 = s.r || 70, cx = u.P.x + u.fx * R0 * 0.55, cz = u.P.z + u.fz * R0 * 0.55;
        for (const e of enemiesNear(u, W, cx, cz, R0)) shove(e, u.P.x, u.P.z, s.knock || 800, (s.knock || 800) * 0.55, W, u, s.dmg || 50);
        fx(W, { kind: 'arc', x: u.P.x, y: u.P.y, z: u.P.z, fx: u.fx, fz: u.fz, r: R0, life: 0.3, max: 0.3, color: s.fire ? '#ffb347' : '#ffffff' });
        if (s.fire) for (let i = 0; i < 10; i++) flame(W, cx + rand(-R0, R0) * 0.6, groundH(cx, cz) + rand(4, 30), cz + rand(-R0, R0) * 0.6);
        W.shake = Math.max(W.shake, s.fire ? 7 : 4);
        SFX.play(s.fire ? 'boom' : 'whoosh'); SFX.play('thud');
      });
    },
  };
  // The Balrog's whip: everyone along it is lashed, and whoever it wraps round is dragged in.
  SKILLS.lr_whip = {
    cast(u, W, T, d, s) {
      later(W, 0.25, () => {
        if (!u.alive || !T.alive) return;
        const dd = dist(u, T) || 1, dx = (T.P.x - u.P.x) / dd, dz = (T.P.z - u.P.z) / dd;
        for (const e of enemiesOnLine(u, W, u.P.x, u.P.z, dx, dz, dd + 30, 18)) hurt(e, s.dmg || 55, dx * 80, 60, dz * 80, null, W, u);
        if (T.alive && !big(T) && !T.t.steadfast) {
          const k = (s.pull || 450) / Math.max(1, T.mass * 0.6);
          for (const q of T.body.pts) addVel(q, -dx * k, 180, -dz * k);
          T.stun = Math.max(T.stun, 0.8); T.act = 'idle';
        }
        const c = T.body.pts[J.CHEST];
        fx(W, { kind: 'lr_whip', u, x: c.x, y: c.y, z: c.z, life: 0.4, max: 0.4 });
        flame(W, c.x, c.y, c.z); flame(W, c.x, c.y, c.z);
        SFX.play('lr_whip');
      });
    },
  };
  // Wings of shadow spread wide, and a ring of fire rolls out from the Balrog.
  SKILLS.lr_firestorm = {
    cast(u, W, T, d, s) {
      later(W, 0.5, () => {
        if (!u.alive) return;
        const R0 = s.r || 200, g = groundH(u.P.x, u.P.z);
        for (const e of enemiesNear(u, W, u.P.x, u.P.z, R0)) shove(e, u.P.x, u.P.z, s.knock || 650, (s.knock || 650) * 0.5, W, u, s.dmg || 45);
        for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; flame(W, u.P.x + dcos(a) * R0 * 0.7, g + 6, u.P.z + dsin(a) * R0 * 0.7); }
        W.flashes.push({ x: u.P.x, y: g + 6, z: u.P.z, life: 0.5, max: 0.5, r: R0 });
        fx(W, { kind: 'lr_firering', x: u.P.x, y: g, z: u.P.z, r: R0, life: 0.7, max: 0.7 });
        W.shake = Math.max(W.shake, 10);
        SFX.play('boom'); SFX.play('roar');
      });
    },
  };
  // Gothmog's catapults: stones from somewhere behind the lines, all over the target.
  SKILLS.lr_catapult = {
    cast(u, W, T, d, s) {
      const tx0 = T.P.x, tz0 = T.P.z;
      for (let i = 0; i < (s.n || 4); i++) later(W, 0.3 + 0.22 * i, () => {
        if (!u.alive) return;
        const tx = tx0 + RR(-s.spread, s.spread), tz = clamp(tz0 + RR(-s.spread, s.spread), 10, FIELD_Z - 10);
        const from = { x: u.P.x - u.fx * 300, y: 260, z: clamp(u.P.z + RR(-80, 80), 0, FIELD_Z) };
        const p = spawnProj(W, 'bigrock', from, lobTo(from, { x: tx, y: groundH(tx, tz), z: tz }, 1.7, GRAV), u);
        p.dmg = s.dmg || 60; p.knock = 600;
        SFX.play('whoosh');
      });
    },
  };
  // The Mouth of Sauron holds up Frodo's mithril coat. Despair: nobody nearby has the heart for their special moves.
  SKILLS.lr_mithril = {
    when: (u, W, T, d, s) => enemiesNear(u, W, u.P.x, u.P.z, s.r || 320).length >= 2,
    cast(u, W, T, d, s) {
      fx(W, { kind: 'lr_coat', u, life: s.lock || 1.2, max: s.lock || 1.2 });
      later(W, 0.4, () => {
        if (!u.alive) return;
        for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 320)) {
          if (fearless(e)) continue;
          e.inspired = 0; e.slow = Math.max(e.slow, s.dur || 5); e.silenced = Math.max(e.silenced || 0, s.dur || 5); e.casting = 0;
          e.daze = Math.max(e.daze, s.daze || 2); e.act = 'idle';
        }
        SFX.play('lr_shriek');
      });
    },
  };
  SKILLS.lr_taunt = {
    cast(u, W, T, d, s) {
      if (!fearless(T)) { T.daze = Math.max(T.daze, s.dur || 1.5); T.inspired = 0; T.ward = 0; T.act = 'idle'; }
      glowAt(W, T, ['#6a6a7a', '#2b2b30'], 6, 2.5);
      SFX.play('lr_voice');
    },
  };
  // A Barrow-wight's chant: "Cold be hand and heart and bone." Those near fall into a cold sleep.
  SKILLS.lr_barrow = {
    when: (u, W, T, d, s) => enemiesNear(u, W, u.P.x, u.P.z, (s.r || 150) * 0.9).some(e => !fearless(e) && !big(e)),
    cast(u, W, T, d, s) {
      later(W, 0.6, () => {
        if (!u.alive) return;
        for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 150)) {
          if (fearless(e) || big(e)) continue;
          e.stun = Math.max(e.stun, s.dur || 2.2); e.act = 'idle'; e.slow = Math.max(e.slow, (s.dur || 2.2) + 2);
          glowAt(W, e, ['#bfe2ff', '#ffffff'], 4, 2);
        }
        fx(W, { kind: 'lr_mist', x: u.P.x, z: u.P.z, r: s.r || 150, life: 1.4, max: 1.4 });
        SFX.play('lr_voice');
      });
    },
  };
  // The wight's cold hand drains the warmth out of whoever it touches.
  SKILLS.lr_drain = {
    cast(u, W, T, d, s) {
      later(W, 0.2, () => {
        if (!u.alive || !T.alive || dist(u, T) > 60 + T.r) return;
        const before = T.hp;
        hurt(T, s.dmg || 40, u.fx * 80, 30, u.fz * 80, u.P, W, u);
        u.hp = Math.min(u.t.hp, u.hp + Math.max(0, before - Math.max(0, T.hp)));
        if (T.alive) T.slow = Math.max(T.slow, s.slow || 3);
        glowAt(W, T, ['#bfe2ff', '#8ab0d8'], 6, 2);
        SFX.play('freeze');
      });
    },
  };
  // Old Man Willow: roots burst up under someone, drag them to the trunk, and the crack closes round them.
  const willowPrey = (u, W, s) => {
    if ((u.lrTraps || []).length >= (s.max || 2)) return null;
    let best = null, bd = (s.range || 240) ** 2;
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.burrow || e.hidden || big(e) || e.lrTrappedBy || e.t.fly || e.mass > 4) continue;
      const d2 = (e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2;
      if (d2 < bd) { bd = d2; best = e; }
    }
    return best;
  };
  SKILLS.lr_roots = {
    when: (u, W, T, d, s) => !!willowPrey(u, W, s),
    cast(u, W, T, d, s) {
      const e = willowPrey(u, W, s);
      fx(W, { kind: 'lr_rootburst', x: e.P.x, z: e.P.z, life: 0.6, max: 0.6 });
      later(W, 0.35, () => {
        if (!u.alive || !e.alive || e.lrTrappedBy) return;
        const dd = dist(u, e) || 1, ox = (e.P.x - u.P.x) / dd * 16 * u.S, oz = (e.P.z - u.P.z) / dd * 16 * u.S;
        e.lrTrappedBy = u;
        (u.lrTraps || (u.lrTraps = [])).push({ e, t: s.dur || 3, tick: 0.5, dmg: s.dmg || 10, ox, oz });
        e.stun = Math.max(e.stun, 0.4); e.act = 'idle';
        fx(W, { kind: 'lr_roots', u, T: e, life: s.dur || 3, max: s.dur || 3 });
        SFX.play('dig');
      });
    },
  };
  SKILLS.lr_drowse = {
    when: (u, W, T, d, s) => enemiesNear(u, W, u.P.x, u.P.z, (s.r || 260) * 0.9).some(e => !fearless(e) && !big(e)),
    cast(u, W, T, d, s) {
      for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 260)) {
        if (fearless(e) || big(e)) continue;
        e.daze = Math.max(e.daze, s.dur || 2); e.slow = Math.max(e.slow, (s.dur || 2) + 2); e.act = 'idle';
        fx(W, { kind: 'lr_zzz', T: e, life: s.dur || 2, max: s.dur || 2 });
      }
      SFX.play('lr_hoom');
    },
  };
  // Shelob: webs at range, and the sting that paralyses ("he's not dead...").
  SKILLS.lr_webshot = {
    cast(u, W, T, d, s) {
      later(W, 0.2, () => {
        if (!u.alive || !T.alive) return;
        const h = u.body.pts[J.HEAD], from = { x: h.x + u.fx * 10 * u.S, y: h.y - 4 * u.S, z: h.z + u.fz * 10 * u.S };
        const p = spawnProj(W, 'lr_web', from, jitter(lead(u, T, PROJ.lr_web.speed, GRAV * PROJ.lr_web.g, false), 0.02), u);
        p.dmg = s.dmg || 10; p.knock = 0; p.dur = s.dur || 2.4;
        SFX.play('slurp');
      });
    },
  };
  SKILLS.lr_sting = {
    cast(u, W, T, d, s) {
      later(W, 0.2, () => {
        if (!u.alive || !T.alive || dist(u, T) > u.t.reach * 1.7 + T.r) return;
        hurt(T, s.dmg || 60, u.fx * 100, 60, u.fz * 100, null, W, u, PIERCE);
        if (!T.alive) return;
        if (!big(T)) { T.stun = Math.max(T.stun, s.stun || 3); T.act = 'idle'; }
        poison(W, T, 6, 4, u);
        SFX.play('thunk');
      });
    },
  };
  // The Oathbreakers' touch: terror.
  SKILLS.lr_terror = {
    cast(u, W, T, d, s) {
      for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 70)) if (!fearless(e)) { e.daze = Math.max(e.daze, s.dur || 1.2); e.act = 'idle'; }
      glowAt(W, u, ['#9fffb0', '#e0ffe8'], 6, 2.5);
    },
  };
  // Bill the Pony: a kick for anyone who comes too close, and Sam's pots and pans.
  SKILLS.lr_buck = {
    cast(u, W, T, d, s) {
      later(W, 0.2, () => {
        if (!u.alive || !T.alive || dist(u, T) > u.t.reach * 1.8 + T.r) return;
        const k = s.knock || 900, dx = (T.P.x - u.P.x) / (dist(u, T) || 1), dz = (T.P.z - u.P.z) / (dist(u, T) || 1);
        hurt(T, s.dmg || 24, dx * k, k * 0.6, dz * k, u.P, W, u);
        W.shake = Math.max(W.shake, 3);
        SFX.play('thud');
      });
    },
  };
  SKILLS.lr_pots = {
    when: (u, W, T, d, s) => alliesNear(u, W, u.P.x, u.P.z, s.r || 160).some(a => a.hp < a.t.hp * 0.8),
    cast(u, W, T, d, s) {
      for (const a of alliesNear(u, W, u.P.x, u.P.z, s.r || 160)) { a.hp = Math.min(a.t.hp, a.hp + a.t.hp * (s.heal || 0.15)); glowAt(W, a, ['#e8c98f', '#ffffff'], 4, 2); }
      SFX.play('clank');
    },
  };
  // The Mûmak trumpets: horses shy and soldiers freeze.
  SKILLS.lr_trumpet = {
    when: (u, W, T, d, s) => enemiesNear(u, W, u.P.x, u.P.z, (s.r || 240) * 0.9).length >= 2,
    cast(u, W, T, d, s) {
      for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 240)) if (!fearless(e) && !big(e)) { e.daze = Math.max(e.daze, (s.dur || 1.4) * (e.t.mount ? 1.6 : 1)); e.act = 'idle'; }
      W.flashes.push({ x: u.P.x, y: 6, z: u.P.z, life: 0.4, max: 0.4, r: s.r || 240 });
      W.shake = Math.max(W.shake, 6);
      SFX.play('lr_trumpet');
    },
  };
  CAST_POSES.lr_sing = (u, k, t) => ({ r: [6, 6 + 4 * dsin(t * 7), 10, 0.3, 0.8, 0.6], l: [6, 6 - 4 * dsin(t * 7), -10, 0.3, 0.8, -0.6] });

  // ---------- hooks ----------
  // The Witch-king: "No man can kill me." Only Éowyn, a hobbit's blade or a piercing strike gets through in full.
  HURT_HOOKS.lr_noman = (e, dmg, from, W, src, flags) => (src && src.t.lrNoMan) || (flags & PIERCE) ? dmg : dmg * 0.4;
  // Ringwraiths are hard to harm with ordinary blades.
  HURT_HOOKS.lr_wraith = (e, dmg, from, W, src, flags) => (src && src.t.lrNoMan) || (flags & PIERCE) ? dmg : dmg * 0.7;
  // The Oathbreakers are already dead: only light, magic and piercing strikes really hurt them.
  HURT_HOOKS.lr_ghost = (e, dmg, from, W, src, flags) => (flags & PIERCE) || (src && src.t.lrLight) ? dmg : dmg * 0.4;
  // The Ents have no love for orcs: their blows (and throws) do double damage to them.
  HURT_HOOKS.lr_orcish = (e, dmg, from, W, src) => (src && src.t.lrEnt ? dmg * 2 : dmg);
  // Tom Bombadil is Eldest, and nothing much troubles him.
  HURT_HOOKS.lr_tom = (e, dmg) => dmg * 0.5;
  // Ents and Old Man Willow: tough wood, but they fear fire.
  HURT_HOOKS.lr_wood = (e, dmg, from, W, src) => {
    if (!src || !src.t.lrFire) return dmg;
    if (W.time - (e.lrBurnCall || -9) > 5) { e.lrBurnCall = W.time; callout(W, e, e.key === 'lr_treebeard' ? 'BURÁRUM!' : 'CREEAAK!', '#ffb347'); }
    return dmg * 1.3;
  };
  // Gimli: "Nobody tosses a dwarf!"
  HURT_HOOKS.lr_dwarf = (e, dmg, from, W, src) => {
    if (src && (src.t.style === 'grab' || src.t.knock >= 900) && W.time - (e.lrTossCall || -9) > 5) { e.lrTossCall = W.time; callout(W, e, 'NOBODY TOSSES A DWARF!', '#ffb070'); }
    return dmg;
  };
  // Aragorn has no patience for the Mouth of Sauron.
  HURT_HOOKS.lr_mouth = (e, dmg, from, W, src) => (src && src.key === 'lr_aragorn' ? dmg * 3 : dmg);
  // Gandalf falls ("Fly, you fools!") and comes back as Gandalf the White.
  DEATHS.lr_gandalf = (e, W) => {
    e.lrWard = 0;
    if (e.lrWhite || e.vanished) return;
    callout(W, e, 'FLY, YOU FOOLS!', '#ffffff');
    later(W, 4, () => {
      if (e.alive) return;
      Object.assign(e, { alive: true, lrWhite: true, hp: e.t.hp * 0.75, act: 'idle', stun: 0.3, recover: 0, team: e.home, charm: 0, target: null, retarget: 0,
        anchored: false, casting: 0, skT: null, frozen: 0, peace: 0, daze: 0, slow: 0 });
      W.lost[e.home]--;
      const c = e.body.pts[J.CHEST];
      W.flashes.push({ x: c.x, y: c.y, z: c.z, life: 0.8, max: 0.8, r: 120, heal: true });
      glowBits(W, c.x, c.y, c.z, 30, ['#ffffff', '#e8f6ff', '#fff6d0'], 120, 4);
      callout(W, e, 'GANDALF THE WHITE', '#ffffff', true);
      SFX.play('lr_light');
    });
  };
  // The Fell Beast falls; the Witch-king gets up off the ground.
  DEATHS.lr_dismount = (e, W) => {
    if (e.vanished) return;
    const n = spawnUnit(W, 'lr_wkfoot', e.P.x - e.fx * 30, clamp(e.P.z - e.fz * 30, 20, FIELD_Z - 20), e);
    n.home = n.team = e.home; n.owner = null; n.recover = 0; n.stun = 0.8;
    W.total[e.home]--;   // still the same Witch-king
    callout(W, n, 'DO NOT COME BETWEEN THE NAZGÛL AND HIS PREY!', '#c8c8d8');
    SFX.play('lr_shriek');
  };

  // ---------- units ----------
  Object.assign(TYPES, {
    // ----- the Free Peoples -----
    lr_gandalf: U({ name: 'Gandalf', cost: 1100, hp: 380, S: 1.05, speed: 50, reach: 36, dmg: 34, cd: 0.95, knock: 300, style: 'chop', weapon: 'lr_glamdring', hat: 'lr_gandalf', block: 0.2,
      lrWise: true, lrFearless: true, lrLight: true, lrFire: true, onDeath: 'lr_gandalf',
      skills: [{ id: 'lr_shallnotpass', cd: 15, first: 2, lock: 1.1, pose: 'slam', r: 150, dmg: 60, knock: 950, dur: 4, call: 'YOU SHALL NOT PASS!', color: '#ffffff', big: true },
        { id: 'lr_firework', cd: 8, first: 1.5, range: 400, min: 110, lock: 0.6, pose: 'point', dmg: 55, knock: 600 },
        { id: 'lr_light', cd: 12, first: 4, lock: 0.7, pose: 'raise', r: 230, dmg: 70, stun: 2.2, blind: 1.0 }],
      blurb: 'Grey robes, pointed hat, Glamdring and a staff. Fireworks at range, light that scatters the dark, and "You shall not pass!": the staff comes down, everyone in front is thrown back, and nothing gets past for four seconds. He falls once and comes back as Gandalf the White.' }, MAN),
    lr_aragorn: U({ name: 'Aragorn', cost: 800, hp: 300, S: 1.05, speed: 60, reach: 38, dmg: 32, cd: 0.85, knock: 280, style: 'chop', weapon: 'lr_anduril', hat: 'lr_aragorn', block: 0.25,
      skills: [{ id: 'lr_athelas', cd: 12, first: 4, lock: 0.9, pose: 'crouch', r: 260, heal: 0.35, call: 'ATHELAS', color: '#9be8a0' },
        { id: 'lr_forfrodo', cd: 18, first: 5, range: 400, min: 90, lock: 0.6, pose: 'raise', r: 360, dur: 6, dmg: 55, knock: 850, speed: 440, call: 'FOR FRODO!', color: '#ffd166' },
        { id: 'lr_summon', once: true, cd: 99, first: 8, lock: 1.2, pose: 'raise', unit: 'lr_dead', n: 3, max: 3, back: -30, smoke: '#b8ffcc', sound: 'lr_shriek', call: 'THE DEAD ARE BOUND TO ME!', color: '#9fffb0' }],
      blurb: 'Strider, Isildur\'s heir, with Andúril. Athelas heals the worst hurt nearby and draws out Morgul poison; "For Frodo!" rallies everyone and charges. Once, he calls the Dead to fulfil their oath.' }, MAN),
    lr_legolas: U({ name: 'Legolas', cost: 650, hp: 130, S: 1, speed: 64, range: 420, dmg: 14, cd: 0.55, knock: 45, style: 'bow', proj: 'lr_elfarrow', anim: 0.5, weapon: 'lr_elvenbow', hat: 'lr_legolas', dodge: 0.3, lrTally: true,
      skills: [{ id: 'lr_volley', cd: 5, first: 2, range: 420, lock: 0.35, pose: 'point', n: 3, dmg: 18 }, { id: 'lr_oliphaunt', cd: 12, first: 2, range: 380, lock: 0.7, dmg: 240 },
        { id: 'lr_knives', cd: 3, range: 45, lock: 0.5, pose: 'chop', n: 3, dmg: 18 }],
      blurb: 'Elf of Mirkwood. Arrows faster than anyone can count (he counts anyway), three at a time; runs up anything huge and shoots it in the head ("That still only counts as one!"); twin knives up close; dodges a third of all blows.' }, MAN),
    lr_gimli: U({ name: 'Gimli', cost: 400, hp: 420, S: 0.82, speed: 46, reach: 30, dmg: 34, cd: 0.9, knock: 380, style: 'chop', weapon: 'lr_dwarfaxe', hat: 'lr_gimli', heavy: 6, steadfast: true, fat: 1.3, block: 0.2,
      lrTally: true, onHurt: 'lr_dwarf',
      skills: [{ id: 'lr_axethrow', cd: 6, first: 1, range: 280, min: 80, lock: 0.5, pose: 'throw', dmg: 45, knock: 350 },
        { id: 'lr_cleave', cd: 6, range: 55, lock: 0.5, pose: 'chop', r: 55, dmg: 42, knock: 500, crowd: 2, crowdR: 60 }],
      blurb: 'Son of Glóin. Nobody tosses a dwarf: he can\'t be knocked down, picked up or thrown. Throwing axes, a cleave that catches everyone around him, and a running count of his kills against Legolas\'s.' }, MAN),
    lr_frodo: U({ name: 'Frodo Baggins', cost: 180, hp: 140, S: 0.68, speed: 44, reach: 26, dmg: 24, cd: 0.75, knock: 160, style: 'thrust', weapon: 'lr_sting', hat: 'lr_frodo', armor: 0.4, armorHP: 160,
      lrBearer: true, lrNoMan: true,
      skills: [{ id: 'lr_ring', cd: 13, first: 1.5, lock: 0.25, dur: 4.5 },
        { id: 'lr_light', cd: 14, first: 3, lock: 0.8, pose: 'raise', r: 200, dmg: 40, stun: 2, dark: true, shelob: 3, color: '#cfefff', call: 'AIYA EÄRENDIL ELENION ANCALIMA!' }],
      blurb: 'The Ring-bearer. Puts on the Ring and vanishes (but the Nazgûl and Gollum come straight for him). Sting glows when orcs are near; the phial of Galadriel burns creatures of darkness; a mithril shirt turns most blows.' }, MAN),
    lr_eowyn: U({ name: 'Éowyn', cost: 300, hp: 200, S: 0.95, speed: 58, reach: 34, dmg: 26, cd: 0.8, knock: 260, style: 'chop', weapon: 'lr_rohansword', shield: 'round', hat: 'lr_eowyn', block: 0.35,
      lrNoMan: true,
      skills: [{ id: 'lr_noman', cd: 7, first: 0.5, range: 90, lock: 0.55, pose: 'chop', dmg: 170, call: 'I AM NO MAN!', color: '#ffe9a8', big: true },
        { id: 'lr_lunge', cd: 4, range: 80, min: 30, lock: 0.45, pose: 'point', dmg: 40, knock: 420 }],
      blurb: 'Shieldmaiden of Rohan. "I am no man!": against the Witch-king and his Ringwraiths her blade does full damage, and her great stroke much more.' }, MAN),
    lr_hobbit: U({ name: 'Hobbit', cost: 60, hp: 60, S: 0.66, speed: 42, range: 260, dmg: 12, cd: 1.6, knock: 120, style: 'throw', proj: 'lr_stone', anim: 0.8, hat: 'lr_hobbit', lrNoMan: true,
      blurb: 'Sam, Merry, Pippin and their cousins. Hobbits are very good at throwing stones, and a hobbit\'s blade is just what breaks the Witch-king\'s spell.' }, MAN),
    lr_bombadil: U({ name: 'Tom Bombadil', cost: 450, hp: 380, S: 1, speed: 60, reach: 60, auraR: 200, dmg: 0, cd: 3, knock: 0, style: 'aura', aura: 'inspire', hat: 'lr_bombadil', onHurt: 'lr_tom',
      lrFearless: true, lrWise: true, lrSees: true,
      skills: [{ id: 'lr_heydol', cd: 9, first: 1.5, range: 260, lock: 1.2, pose: 'lr_sing', r: 230, dur: 3.5, call: 'HEY DOL! MERRY DOL!', color: '#ffd23a' },
        { id: 'lr_letthemout', cd: 8, first: 2, lock: 0.8, pose: 'raise', r: 280, call: 'LET THEM OUT AGAIN!', color: '#9fe8ff' }],
      blurb: 'Eldest. Never strikes a blow and is hardly troubled by any. His song stops enemies where they stand (and banishes Barrow-wights); he frees friends who are trapped, webbed, charmed or held, and the Ring has no power over him.' }),
    lr_glorfindel: U({ name: 'Glorfindel', cost: 750, hp: 320, S: 1.05, speed: 100, reach: 40, dmg: 34, cd: 0.85, knock: 320, style: 'chop', weapon: 'lr_elfblade', hat: 'lr_glorfindel', mount: true, horse: true, lrHorse: '#f2efe8',
      block: 0.2, lrFearless: true, lrWise: true, lrLight: true,
      skills: [{ id: 'lr_light', cd: 11, first: 2, lock: 0.8, pose: 'raise', r: 260, dmg: 90, stun: 2.4, blind: 1.0, scatter: 900, dark: true, color: '#fff6d0' },
        { id: 'lr_flood', cd: 16, first: 5, range: 420, min: 60, lock: 1, pose: 'point', dmg: 50, knock: 700, call: 'THE FLOOD OF BRUINEN!', color: '#cfefff' },
        { id: 'charge', cd: 9, range: 420, min: 100, lock: 0.9, dmg: 50, knock: 800, speed: 480, call: 'NORO LIM, ASFALOTH!', color: '#fff6d0' }],
      blurb: 'Elf-lord of Rivendell on white Asfaloth. Revealed in his true light, he scatters and burns the Nazgûl and every creature of darkness near him; the Bruinen rises in white horses and sweeps a whole line away.' }, MAN),
    lr_beorn: U({ name: 'Beorn', cost: 1000, hp: 260, S: 1.25, speed: 56, reach: 36, dmg: 30, cd: 0.9, knock: 320, style: 'punch', hat: 'lr_beorn',
      skills: [{ id: 'lr_skinchange', once: true, cd: 99, first: 1, lock: 0.8, pose: 'roar', into: 'lr_bear' }],
      blurb: 'Skin-changer. A huge, wild man until the fight comes close or he is hurt; then a great black bear, who mauls, roars and leaps onto whole groups.' }, MAN),
    lr_treebeard: U({ name: 'Treebeard', cost: 1300, hp: 1700, S: 2.8, speed: 40, reach: 56, dmg: 100, cd: 2.0, knock: 900, style: 'grab', anim: 1.3, hat: 'lr_treebeard', heavy: 2, fat: 1.15, onHurt: 'lr_wood',
      lrBeast: true, lrFearless: true, lrEnt: true,
      skills: [{ id: 'lr_hurl', cd: 7, first: 2, range: 460, min: 130, lock: 1, pose: 'throw', dmg: 110, knock: 300 },
        { id: 'lr_hoom', cd: 14, first: 4, range: 150, lock: 1.2, pose: 'slam', r: 150, dmg: 35, stun: 1.2, call: 'HOOM, HOM!', color: '#c8e6a0' }],
      blurb: 'Fangorn, eldest of the Ents. Picks up orcs and throws them (double damage against orcs), hurls boulders, and his "Hoom, hom!" knocks everyone close off their feet. Don\'t be hasty: fire burns him badly.' }),
    lr_radagast: U({ name: 'Radagast the Brown', cost: 400, hp: 170, S: 1, speed: 95, reach: 34, dmg: 18, cd: 1.0, knock: 260, style: 'chop', weapon: 'lr_brownstaff', hat: 'lr_radagast', mount: true, lrSled: true,
      lrWise: true,
      skills: [{ id: 'lr_birds', cd: 7, first: 1.5, range: 400, lock: 0.7, pose: 'raise', r: 90, dmg: 8, n: 7 },
        { id: 'charge', cd: 10, first: 3, range: 420, min: 100, lock: 0.9, dmg: 30, knock: 700, speed: 520, call: 'RHOSGOBEL RABBITS!', color: '#d8b080' },
        { id: 'lr_tend', cd: 11, first: 5, lock: 1, pose: 'crouch', r: 220, heal: 0.2 }],
      blurb: 'Wizard of the woods, on a sled pulled by Rhosgobel rabbits. Flocks of birds mob the enemy; the rabbits run right through their line; he tends the wounded (animals and Ents most of all).' }, MAN),
    lr_bill: U({ name: 'Bill the Pony', cost: 100, hp: 110, S: 1, speed: 68, reach: 30, dmg: 12, cd: 1.2, knock: 300, style: 'shove', body: 'lr_pony', heavy: 1.5, lrBeast: true,
      skills: [{ id: 'lr_buck', cd: 6, first: 1, range: 55, lock: 0.5, dmg: 18, knock: 650 }, { id: 'lr_pots', cd: 14, first: 5, lock: 0.8, r: 160, heal: 0.15, call: 'PO-TAY-TOES!', color: '#e8c98f' }],
      blurb: 'Sam\'s pony, bought in Bree half-starved. Carries the pots and pans (a hot meal for everyone nearby) and kicks anyone who comes too close.' }),
    lr_rohirrim: U({ name: 'Rider of Rohan', cost: 280, hp: 200, S: 1, speed: 110, reach: 50, dmg: 30, cd: 1.0, knock: 380, style: 'thrust', weapon: 'spear', hat: 'lr_rohirrim', mount: true, horse: true, lrHorse: '#8a5a33',
      skills: [{ id: 'lr_ridecharge', cd: 9, first: 0.5, range: 420, min: 100, lock: 0.9, dmg: 50, knock: 900, speed: 500 }],
      blurb: 'The Rohirrim, spear and horse. They charge straight through whatever is in front of them. "Death!"' }, MAN),
    lr_dead: U({ name: 'Oathbreaker', cost: 0, hp: 110, S: 1, speed: 72, reach: 34, dmg: 26, cd: 0.9, knock: 240, style: 'chop', weapon: 'lr_ghostblade', hat: 'lr_dead', onHurt: 'lr_ghost', lrLife: 20, lrFearless: true,
      skills: [{ id: 'lr_terror', cd: 6, first: 0.5, range: 60, lock: 0.3, r: 70, dur: 1.2 }],
      blurb: 'One of the Dead of Dunharrow, called by Isildur\'s heir. Only light and piercing strikes really hurt them; released after twenty seconds.' }),
    lr_bear: U({ name: 'Beorn (bear)', cost: 0, hp: 1000, S: 2.1, speed: 100, reach: 46, dmg: 56, cd: 1.0, knock: 750, style: 'punch', body: 'lr_bear', aoe: true, heavy: 1.6, fat: 1.3, lrBeast: true,
      leap: true, leapMax: 320, leapFlight: 0.6, slam: 80, slamR: 80,
      skills: [{ id: 'roar', cd: 12, first: 2, range: 160, lock: 0.8, pose: 'roar', call: 'RRRAAAWR!', color: '#d8b080' }, { id: 'claws', cd: 5, range: 70, lock: 0.5, dmg: 34 }],
      blurb: 'Beorn in bear\'s shape.' }),
    // ----- the Shadow -----
    lr_gollum: U({ name: 'Gollum', cost: 180, hp: 120, S: 0.72, speed: 70, reach: 22, dmg: 18, cd: 0.55, knock: 120, style: 'pounce', anim: 0.45, hat: 'lr_gollum', dodge: 0.3,
      lrSeeker: 'MY PRECIOUS!', lrPrecious: true, buffSpeed: 1.4, buffDmg: 1.3,
      skills: [{ id: 'lr_strangle', cd: 7, first: 2, range: 34, lock: 1.6, pose: 'both', dmg: 12, n: 4, call: 'GOLLUM! GOLLUM!', color: '#cfe0a0' },
        { id: 'lr_snack', hp: 0.4, once: true, lock: 0.8, pose: 'head', heal: 0.5, call: 'JUICY SWEET!', color: '#9fd8ef' }],
      blurb: 'Sméagol. Goes straight for whoever carries the Ring, faster and fiercer for it ("My precious!"). Strangles from behind, dodges a lot, and eats a raw fish when it\'s going badly.' }),
    lr_saruman: U({ name: 'Saruman', cost: 1000, hp: 260, S: 1.05, speed: 44, range: 360, dmg: 36, cd: 2.6, knock: 280, style: 'cast', proj: 'lr_orthanc', weapon: 'lr_orthancstaff', hat: 'lr_saruman',
      lrWise: true, lrFire: true, lrFearless: true,
      skills: [{ id: 'lr_voice', cd: 13, first: 3, lock: 1, pose: 'both', n: 2, dur: 5, call: 'THE VOICE OF SARUMAN', color: '#e8e4ff' },
        { id: 'lr_fling', cd: 7, first: 2, range: 300, lock: 0.8, pose: 'point', dmg: 45, knock: 600 },
        { id: 'lr_summon', cd: 25, first: 4, lock: 0.8, pose: 'raise', unit: 'lr_uruk', n: 2, max: 2, smoke: '#4a3a30', call: 'BUILD ME AN ARMY WORTHY OF MORDOR!', color: '#ff8a6a' }],
      blurb: 'Saruman of Many Colours, in white. The fire of Orthanc at range; his Voice turns the most valuable enemies nearby to his side for a while; a wave of his hand flings people across the field; Uruk-hai come up out of the pits of Isengard.' }),
    lr_uruk: U({ name: 'Uruk-hai', cost: 150, hp: 170, S: 1.12, speed: 54, reach: 34, dmg: 26, cd: 1.0, knock: 280, style: 'chop', weapon: 'lr_urukblade', shield: 'kite', block: 0.3, hat: 'lr_uruk',
      blurb: 'Saruman\'s fighting Uruk-hai, with the White Hand on their shields. Bigger, stronger and steadier than any orc, and they don\'t mind the sun.' }, ORC),
    lr_berserker: U({ name: 'Uruk-hai Berserker', cost: 150, hp: 110, S: 1.15, speed: 92, reach: 26, dmg: 170, cd: 1, knock: 1200, style: 'bomb', anim: 0.45, weapon: 'lr_torch', hat: 'lr_berserker', lrFire: true,
      blurb: 'Bare-chested, a torch in his hand and the blasting fire of Orthanc on his back. Runs for the wall and blows it open, himself and whoever is near included; or goes off when he falls.' }, ORC),
    lr_orc: U({ name: 'Orc', cost: 50, hp: 70, S: 0.95, speed: 56, reach: 30, dmg: 16, cd: 1.0, knock: 200, style: 'chop', weapon: 'lr_cleaver', hat: 'lr_orc',
      blurb: 'An orc of Mordor (or Moria). Ugly blade, uglier face, there are always more. Looks like meat\'s back on the menu.' }, ORC),
    lr_gothmog: U({ name: 'Gothmog', cost: 500, hp: 320, S: 1.1, speed: 88, reach: 38, dmg: 30, cd: 1.1, knock: 300, style: 'chop', weapon: 'lr_cleaver', hat: 'lr_gothmog', mount: true, lrWarg: true,
      skills: [{ id: 'lr_summon', cd: 11, first: 1.5, lock: 0.8, pose: 'raise', unit: 'lr_orc', n: 3, max: 8, inspire: 5, back: 50, color: '#ff7a4a', lines: ['THE AGE OF MEN IS OVER!', 'THE TIME OF THE ORC HAS COME!'] },
        { id: 'lr_catapult', cd: 12, first: 4, range: 700, min: 150, lock: 0.7, pose: 'point', n: 4, dmg: 60, spread: 90 }],
      blurb: 'Lieutenant of Minas Morgul, on a warg. Brings orcs by the handful ("The age of Men is over!") and calls down the catapults on the enemy\'s lines.' }, ORC),
    lr_witchking: U({ name: 'The Witch-king', cost: 1500, hp: 600, S: 2.0, speed: 85, reach: 46, dmg: 46, cd: 1.2, knock: 600, style: 'punch', body: 'lr_fellbeast', heavy: 1.3, fat: 1.2,
      leap: true, leapMax: 440, leapFlight: 0.85, slam: 90, slamR: 75, onDeath: 'lr_dismount',
      lrNazgul: true, lrDark: true, lrFearless: true, lrSeeker: 'BAGGINS...', buffSpeed: 1.25,
      skills: [{ id: 'lr_shriek', cd: 10, first: 1.5, range: 300, lock: 0.8, pose: 'roar', r: 260, dur: 1.6, callChance: 1 }],
      blurb: 'Lord of the Nazgûl, on a Fell Beast that swoops onto its prey. Its cry fills everyone with terror. When the beast falls he fights on foot with a flail and a Morgul-blade, and "no man can kill him": everyone but Éowyn and hobbits does only 40% of their damage.' }),
    lr_wkfoot: U({ name: 'The Witch-king (on foot)', cost: 0, hp: 480, S: 1.15, speed: 54, reach: 44, dmg: 50, cd: 1.2, knock: 600, style: 'chop', weapon: 'lr_morgulflail', hat: 'lr_witchking', onHurt: 'lr_noman',
      lrNazgul: true, lrDark: true, lrFearless: true, lrSeeker: 'BAGGINS...', buffSpeed: 1.25,
      skills: [{ id: 'lr_shriek', cd: 11, first: 3, range: 260, lock: 0.8, pose: 'roar', r: 240, dur: 1.6 },
        { id: 'lr_morgul', cd: 8, first: 1, range: 60, lock: 0.5, pose: 'point', dmg: 30, dps: 8, dur: 8 },
        { id: 'lr_sweep', cd: 6, range: 75, lock: 0.7, pose: 'chop', r: 70, dmg: 55, knock: 800 }],
      blurb: 'No man can kill him.' }),
    lr_nazgul: U({ name: 'Ringwraith', cost: 450, hp: 280, S: 1.05, speed: 96, reach: 38, dmg: 30, cd: 1.0, knock: 300, style: 'chop', weapon: 'lr_morgulsword', hat: 'lr_ringwraith', mount: true, horse: true, lrHorse: '#151418',
      onHurt: 'lr_wraith', lrNazgul: true, lrDark: true, lrFearless: true, lrSeeker: 'BAGGINS...', buffSpeed: 1.3,
      skills: [{ id: 'lr_shriek', cd: 12, first: 2, range: 260, lock: 0.7, pose: 'roar', r: 200, dur: 1.4 },
        { id: 'lr_morgul', cd: 9, first: 1, range: 60, lock: 0.5, pose: 'point', dmg: 24, dps: 6, dur: 8 }],
      blurb: 'A Black Rider. Its shriek brings terror, its Morgul-blade a wound that keeps hurting, and ordinary blades barely harm it. Whoever puts on the Ring, it finds.' }),
    lr_balrog: U({ name: 'Balrog', cost: 2100, hp: 2400, S: 2.8, speed: 44, reach: 70, dmg: 90, cd: 1.8, knock: 950, style: 'chop', weapon: 'lr_flamesword', hat: 'lr_balrog', aoe: true, steadfast: true, heavy: 3, fat: 1.2,
      lrDark: true, lrFire: true, lrBurn: 7, lrFearless: true,
      skills: [{ id: 'lr_whip', cd: 5, first: 1.5, range: 280, min: 70, lock: 0.7, pose: 'point', dmg: 55, pull: 370 },
        { id: 'lr_sweep', cd: 7, range: 120, lock: 0.9, pose: 'slam', r: 100, dmg: 120, knock: 1000, fire: true },
        { id: 'lr_firestorm', cd: 14, first: 4, range: 200, lock: 1, pose: 'roar', r: 200, dmg: 45, knock: 650 }],
      blurb: 'Durin\'s Bane, a demon of the ancient world: shadow and flame. A fire whip that lashes a whole line and drags its victim in, a flaming sword, a ring of fire, and it burns everything close. It fears only the bridge breaking under it.' }),
    lr_mumak: U({ name: 'Mûmak', cost: 1800, hp: 2400, S: 2.8, speed: 34, reach: 80, dmg: 95, cd: 2.4, knock: 1100, style: 'punch', aoe: true, body: 'lr_mumak', stomp: true, stompDmg: 55, stompR: 7, heavy: 2.5, fat: 1.6, steadfast: true,
      lrArchers: 1.3,
      skills: [{ id: 'lr_sweep', cd: 6, range: 150, lock: 0.9, r: 130, dmg: 70, knock: 1200 }, { id: 'lr_trumpet', cd: 13, first: 4, range: 320, lock: 1, pose: 'roar', r: 240, dur: 1.4 }],
      blurb: 'An oliphaunt of Harad, a war-tower on its back. Tramples what\'s underfoot, sweeps its tusks through lines, trumpets so loud that everyone near freezes, and the Haradrim archers in the tower never stop shooting.' }),
    lr_shelob: U({ name: 'Shelob', cost: 1100, hp: 1000, S: 2.2, speed: 72, reach: 44, dmg: 34, cd: 1.1, knock: 380, style: 'pounce', anim: 0.5, body: 'lr_spider', aoe: true, heavy: 1.4, fat: 1.3, lrDark: true,
      leap: true, leapMax: 340, leapFlight: 0.6, slam: 50, slamR: 60,
      skills: [{ id: 'lr_webshot', cd: 6, first: 1.5, range: 340, min: 60, lock: 0.5, dur: 2.4, dmg: 10 }, { id: 'lr_sting', cd: 8, range: 70, lock: 0.5, dmg: 60, stun: 3 }],
      blurb: 'Her Ladyship of Cirith Ungol. Webs that wrap people up where they stand, a sting that paralyses, and great leaps onto her prey. Light is the one thing she hates.' }),
    lr_mouth: U({ name: 'The Mouth of Sauron', cost: 220, hp: 260, S: 1.1, speed: 92, reach: 36, dmg: 30, cd: 1.0, knock: 260, style: 'chop', weapon: 'lr_morgulsword', hat: 'lr_mouth', mount: true, horse: true, lrHorse: '#1c1a20',
      onHurt: 'lr_mouth', lrDark: true,
      skills: [{ id: 'lr_mithril', cd: 14, first: 1.5, range: 320, lock: 1.2, pose: 'raise', r: 320, dur: 5, call: 'THE HALFLING WAS DEAR TO YOU, I SEE', color: '#dfe6ee' },
        { id: 'lr_taunt', cd: 7, first: 4, range: 260, lock: 0.6, pose: 'point', dur: 1.5 }],
      blurb: 'Sauron\'s herald from the Black Gate. Holds up Frodo\'s mithril coat: despair, and nobody nearby has the heart for their special moves. Aragorn hits him three times as hard.' }),
    lr_wight: U({ name: 'Barrow-wight', cost: 260, hp: 230, S: 1.05, speed: 44, reach: 30, dmg: 22, cd: 1.1, knock: 140, style: 'punch', hat: 'lr_wight', lrDark: true,
      skills: [{ id: 'lr_barrow', cd: 11, first: 2, range: 160, lock: 1.2, pose: 'raise', r: 150, dur: 2.2, call: 'COLD BE HAND AND HEART AND BONE', color: '#bfe2ff' },
        { id: 'lr_drain', cd: 4, range: 45, lock: 0.5, pose: 'point', dmg: 40, slow: 3 }],
      blurb: 'An evil spirit of the barrows, cold and pale and hung with gold. Its chant drops everyone nearby into a cold sleep; its hand drains their warmth into its own.' }),
    lr_willow: U({ name: 'Old Man Willow', cost: 450, hp: 1000, S: 2.6, speed: 0, reach: 75, dmg: 55, cd: 2.2, knock: 450, style: 'punch', aoe: true, body: 'lr_willow', heavy: 20, steadfast: true, onHurt: 'lr_wood',
      skills: [{ id: 'lr_roots', cd: 4, first: 1, range: 240, lock: 0.6, max: 2, dur: 3, dmg: 10 },
        { id: 'lr_drowse', cd: 9, first: 2.5, lock: 1, r: 260, dur: 2, call: 'SLEEP...', color: '#b8d8a0' }],
      blurb: 'The great grey willow of the Old Forest. Can\'t move, doesn\'t need to: its song makes everyone nearby drowsy, its roots drag people into the cracks of its trunk, and its branches swat whole groups. Fire frightens it.' }),
  });
  ORDER.push('lr_gandalf', 'lr_aragorn', 'lr_legolas', 'lr_gimli', 'lr_frodo', 'lr_hobbit', 'lr_eowyn', 'lr_rohirrim', 'lr_bombadil', 'lr_glorfindel', 'lr_beorn', 'lr_treebeard', 'lr_radagast', 'lr_bill',
    'lr_gollum', 'lr_saruman', 'lr_uruk', 'lr_berserker', 'lr_orc', 'lr_gothmog', 'lr_mouth', 'lr_nazgul', 'lr_witchking', 'lr_wight', 'lr_willow', 'lr_shelob', 'lr_mumak', 'lr_balrog');

  // ---------- sounds ----------
  Object.assign(EXTRA_SFX, {
    lr_staff: (tone, noise) => { tone(160, 40, 0.6, 'sine', 0.12); noise(0.5, 'lowpass', 500, 0.6); tone(880, 1320, 0.4, 'sine', 0.04); },
    lr_light: (tone) => { tone(660, 1320, 0.5, 'sine', 0.06); tone(990, 1980, 0.6, 'sine', 0.04); tone(1320, 2640, 0.7, 'triangle', 0.03); },
    lr_ring: (tone, noise) => { tone(520, 260, 0.9, 'sine', 0.05); tone(523, 262, 0.9, 'triangle', 0.03); noise(0.8, 'bandpass', 900, 0.08); },
    lr_song: (tone) => { [392, 494, 587, 659, 587, 494].forEach((f, i) => setTimeout(() => tone(f, f, 0.14, 'triangle', 0.06), i * 110)); },
    lr_shriek: (tone, noise) => { tone(1800, 900, 0.7, 'sawtooth', 0.05); tone(2400, 1500, 0.6, 'square', 0.02); noise(0.6, 'highpass', 3000, 0.25); },
    lr_horn: (tone) => { tone(196, 196, 0.9, 'sawtooth', 0.05); tone(294, 294, 0.8, 'triangle', 0.04); },
    lr_whip: (tone, noise) => { noise(0.08, 'highpass', 4000, 0.6); tone(1400, 300, 0.12, 'square', 0.04); noise(0.4, 'lowpass', 700, 0.3); },
    lr_hoom: (tone) => { tone(80, 70, 0.9, 'sine', 0.12); tone(120, 100, 0.8, 'triangle', 0.05); },
    lr_firework: (tone, noise) => { tone(2000, 600, 0.3, 'sine', 0.04); noise(0.3, 'bandpass', 2500, 0.4); },
    lr_flood: (tone, noise) => { noise(1.2, 'lowpass', 900, 0.5); noise(0.8, 'bandpass', 2000, 0.15); },
    lr_voice: (tone) => { tone(220, 180, 0.8, 'sine', 0.06); tone(330, 270, 0.8, 'sine', 0.03); },
    lr_trumpet: (tone, noise) => { tone(330, 520, 0.9, 'sawtooth', 0.07); tone(335, 525, 0.9, 'square', 0.03); noise(0.6, 'bandpass', 1200, 0.15); },
    lr_birds: (tone) => { for (let i = 0; i < 5; i++) setTimeout(() => tone(2200 + i * 180, 3000, 0.06, 'sine', 0.04), i * 90); },
  });

  // ---------- battles ----------
  Object.assign(EXTRA_PRESETS, {
    lr_fellowship: { name: 'The Fellowship of the Ring', build: (L, t) => {
      put(L, 'lr_gandalf', t, [[150, 280]]); put(L, 'lr_aragorn', t, [[200, 200]]); put(L, 'lr_gimli', t, [[190, 360]]);
      put(L, 'lr_legolas', t, [[330, 240]]); put(L, 'lr_frodo', t, [[300, 330]]); put(L, 'lr_hobbit', t, [[350, 300], [360, 380], [320, 420]]);
    } },
    lr_moria: { name: 'Moria: Durin\'s Bane and the goblins', build: (L, t) => {
      put(L, 'lr_balrog', t, [[520, 280]]);
      put(L, 'lr_orc', t, [[200, 140], [230, 190], [210, 250], [210, 310], [230, 370], [200, 420], [300, 160], [300, 400], [330, 230], [330, 330]]);
    } },
    lr_west: { name: 'The Host of the West', build: (L, t) => {
      put(L, 'lr_gandalf', t, [[320, 280]]); put(L, 'lr_aragorn', t, [[220, 300]]); put(L, 'lr_legolas', t, [[380, 220]]); put(L, 'lr_gimli', t, [[230, 380]]);
      put(L, 'lr_eowyn', t, [[260, 160]]); put(L, 'lr_hobbit', t, [[300, 180], [420, 340]]);
      put(L, 'lr_rohirrim', t, [[330, 50], [380, 90], [430, 50], [480, 90], [530, 50], [580, 90], [330, 510], [380, 470], [430, 510], [480, 470], [530, 510], [580, 470], [620, 200], [620, 360]]);
      put(L, 'squire', t, [[170, 200], [170, 240], [170, 280], [170, 320], [170, 360]]);
      put(L, 'archer', t, [[460, 200], [460, 250], [460, 300], [460, 350], [500, 225], [500, 325], [540, 275], [420, 150], [420, 410], [540, 175], [540, 375]]);
    } },
    lr_mordor: { name: 'The armies of Mordor', build: (L, t) => {
      put(L, 'lr_witchking', t, [[520, 280]]); put(L, 'lr_gothmog', t, [[440, 200]]); put(L, 'lr_mumak', t, [[380, 120], [380, 440]]);
      put(L, 'lr_nazgul', t, [[560, 180], [560, 380]]);
      put(L, 'lr_uruk', t, [[200, 220], [200, 260], [200, 300], [200, 340]]);
      put(L, 'lr_orc', t, [[160, 100], [160, 150], [160, 200], [160, 360], [160, 410], [160, 460], [250, 180], [250, 380], [280, 260], [280, 300], [120, 260], [120, 300]]);
    } },
    lr_ford: { name: 'The flight to the Ford', build: (L, t) => {
      put(L, 'lr_frodo', t, [[420, 280]]); put(L, 'lr_aragorn', t, [[240, 260]]); put(L, 'lr_glorfindel', t, [[300, 360]]); put(L, 'lr_bombadil', t, [[260, 160]]);
      put(L, 'lr_hobbit', t, [[400, 200], [380, 340], [460, 360]]); put(L, 'lr_bill', t, [[480, 260]]);
    } },
    // Helm's Deep: archers on the Deeping Wall, Aragorn and Gimli at the culvert, the king's riders in the Deep for the last ride out.
    lr_hornburg: { name: 'The defenders of the Hornburg', build: (L, t) => {
      put(L, 'lr_aragorn', t, [[330, 300]]); put(L, 'lr_gimli', t, [[330, 400]]); put(L, 'lr_legolas', t, [[279, 250]]);
      put(L, 'archer', t, [[279, 140], [279, 190], [279, 300], [279, 420], [279, 480], [279, 520], [279, 580]]);
      put(L, 'squire', t, [[340, 330], [340, 360], [370, 345], [360, 300], [360, 390]]);
      put(L, 'lr_rohirrim', t, [[560, 280], [560, 340], [600, 310], [600, 400], [620, 250]]);
      put(L, 'archer', t, [[420, 40], [480, 40], [540, 40]]);
    } },
    lr_isengard: { name: 'Saruman\'s Uruk-hai', build: (L, t) => {
      put(L, 'lr_berserker', t, [[300, 350], [330, 330], [330, 370]]);
      for (let c = 0; c < 7; c++) put(L, 'lr_uruk', t, [0, 1, 2, 3, 4, 5, 6].map(r => [180 + c * 50 + (r % 2) * 15, 110 + r * 62 + (c % 2) * 20]));
      for (let c = 0; c < 3; c++) put(L, 'lr_orc', t, [0, 1, 2, 3, 4, 5].map(r => [560 + c * 50, 120 + r * 70 + (c % 2) * 25]));
    } },
    lr_nine: { name: 'The Nine and the Old Forest', build: (L, t) => {
      put(L, 'lr_nazgul', t, [[260, 140], [260, 280], [260, 420], [340, 200], [340, 360]]);
      put(L, 'lr_wight', t, [[180, 220], [180, 340]]); put(L, 'lr_willow', t, [[160, 470]]);
    } },
  });
  Object.assign(EXTRA_SCENARIOS, {
    lr_khazad: { name: 'Lord of the Rings: The Bridge of Khazad-dûm', sides: ['lr_fellowship', 'lr_moria'], map: 'volcano', unlimited: true },
    lr_pelennor: { name: 'Lord of the Rings: The Pelennor Fields', sides: ['lr_west', 'lr_mordor'], map: 'lrpelennor', unlimited: true },
    lr_bruinen: { name: 'Lord of the Rings: Flight to the Ford', sides: ['lr_ford', 'lr_nine'], map: 'meadow', unlimited: true },
    lr_helmsdeep: { name: 'Lord of the Rings: Helm\'s Deep', sides: ['lr_hornburg', 'lr_isengard'], map: 'lrhelmsdeep', unlimited: true },
  });
})();
