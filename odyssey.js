'use strict';
// Homer's Odyssey: Odysseus and his companions, his household on Ithaca, the gods who help and hinder him, the
// monsters of the voyage home, and the suitors in his hall. Simulation only; paint_odyssey.js draws it all.

(() => {
  const BASE = { block: 0, weapon: 'none', anim: 0.6, tick: 'od' };
  const U = (o, ...mix) => Object.assign({}, BASE, ...mix, o);
  const HUMAN = { human: true };

  // ---------- helpers ----------
  const fx = (W, o) => { if (W.fx) W.fx.push(o); };
  const dist2 = (a, b) => (a.P.x - b.P.x) ** 2 + (a.P.z - b.P.z) ** 2;
  const near2 = (a, x, z) => (a.P.x - x) ** 2 + (a.P.z - z) ** 2;
  const owned = (u, W, key) => { let n = 0; for (const e of W.units) if (e.alive && e.owner === u && (!key || e.key === key)) n++; return n; };
  const glowAt = (W, e, colors, n, size) => { const c = e.body.pts[J.CHEST]; glowBits(W, c.x, c.y, c.z, n || 10, colors, 60, size || 3); };
  // Gods and goddesses can't be turned into pigs, charmed, entranced, made to forget, or turned to stone.
  const divine = e => !!e.t.odGod;
  // Things too big, too deep or too high to drag about.
  const immovable = e => e.t.colossal || e.burrow || e.grabbed || (e.t.fly && e.P.y - groundH(e.P.x, e.P.z) > 80);
  // Moves a whole body along the ground without changing how fast it's going: dragged by the sea, or running in panic.
  function slide(e, dx, dz) {
    for (const q of e.body.pts) { q.x += dx; q.z += dz; q.px += dx; q.pz += dz; }
    e.anchored = false;
  }
  // Holds a body with its chest at (x, y, z), the way a Titan holds what it has grabbed.
  function holdAt(e, x, y, z) {
    const c = e.body.pts[J.CHEST], dx = x - c.x, dy = y - c.y, dz = z - c.z;
    for (const p of e.body.pts) {
      p.x += dx * 0.4; p.y += dy * 0.4; p.z += dz * 0.4;
      p.px = p.x - (p.x - dx * 0.4 - p.px) * 0.3; p.py = p.y - (p.y - dy * 0.4 - p.py) * 0.3; p.pz = p.z - (p.z - dz * 0.4 - p.pz) * 0.3;
    }
    e.stun = Math.max(e.stun, 0.3); e.act = 'idle'; e.casting = 0;
  }
  // The direction (fx, fz) turned by angle a.
  const turn = (fx, fz, a) => { const c = dcos(a), s = dsin(a); return { x: fx * c - fz * s, z: fz * c + fx * s }; };
  // The most valuable enemy within r that `ok` accepts (nearest breaks ties).
  function bestEnemy(u, W, r, ok) {
    let best = null, bc = -1, bd = Infinity;
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.burrow || e.hidden || !ok(e)) continue;
      const dd = dist2(e, u);
      if (dd > r * r) continue;
      if (e.t.cost > bc || (e.t.cost === bc && dd < bd)) { bc = e.t.cost; bd = dd; best = e; }
    }
    return best;
  }

  // ---------- projectiles ----------
  Object.assign(PROJ, {
    od_song: { speed: 420, g: 0, r: 8, life: 0.85 },
    od_potion: { speed: 380, g: 0.3, r: 5, life: 6 },
    od_lotus: { speed: 540, g: 1, r: 4, life: 6 },
    od_gust: { speed: 520, g: 0, r: 10, life: 0.72 },
    od_soul: { speed: 420, g: 0.1, r: 5, life: 1.3 },
    od_hill: { speed: 800, g: 1, r: 16, life: 8 },
    od_rock: { speed: 680, g: 1, r: 8, life: 7 },
    od_spear: { speed: 760, g: 0.8, r: 2.5, life: 4 },
    od_hoof: { speed: 520, g: 1, r: 3.5, life: 5 },
    od_stool: { speed: 520, g: 1, r: 6, life: 5 },
  });
  Object.assign(SPREAD, { od_song: 0.02, od_potion: 0.03, od_lotus: 0.05, od_gust: 0.02, od_soul: 0.03, od_hill: 0.03, od_rock: 0.06, od_spear: 0.03, od_hoof: 0.06, od_stool: 0.06 });

  // The Sirens' song carries through everyone in its path.
  PROJ_HOOKS.od_song = {
    tick(p, W) { if (Math.random() < 0.3) W.parts.push({ kind: 'glow', x: p.x, y: p.y, z: p.z, vx: 0, vy: 20, vz: 0, life: 0.5, max: 0.5, size: 2, color: '#ffd1e8' }); },
    hit(p, e, W, nx, ny, nz, from) { hurt(e, p.dmg, nx * p.knock, 30, nz * p.knock, from, W, p.owner); return false; },
    ground(p) { p.dead = true; },
  };
  // Circe's draught: whoever it touches is a pig, unless they carry Hermes' moly (or are a god, or too vast to fit in a sty).
  PROJ_HOOKS.od_potion = {
    tick(p, W) { if (Math.random() < 0.6) W.parts.push({ kind: 'glow', x: p.x, y: p.y, z: p.z, vx: 0, vy: 12, vz: 0, life: 0.4, max: 0.4, size: 2.4, color: Math.random() < 0.5 ? '#c9e86a' : '#f4e08a' }); },
    hit(p, e, W, nx, ny, nz) {
      p.dead = true;
      if (e.key === 'od_pig') { hurt(e, 10, nx * 80, 60, nz * 80, null, W, p.owner); return true; }
      if (e.t.moly || divine(e) || e.t.colossal) {
        hurt(e, 35, nx * 120, 60, nz * 120, null, W, p.owner);
        glowAt(W, e, ['#ffffff', '#c9e86a'], 8, 2.5);
        if (e.t.moly && e.alive) callout(W, e, 'MOLY!', '#ffffff');
        return true;
      }
      turnToPig(e, W);
      return true;
    },
    ground(p, W, y) { p.dead = true; glowBits(W, p.x, y + 2, p.z, 8, ['#c9e86a', '#f4e08a'], 50, 3); },
  };
  // A lotus flower: whoever tastes it forgets all about the fight (and the way home).
  PROJ_HOOKS.od_lotus = {
    hit(p, e, W, nx, ny, nz, from) {
      const res = hurt(e, p.dmg, nx * 40, 20, nz * 40, from, W, p.owner);
      if (res === DODGED) return false;
      p.dead = true;
      if (res === HIT && forget(e, W, p.stun || 3.5)) glowAt(W, e, ['#ffd8ec', '#fff6c8'], 8, 2.5);
      return true;
    },
    ground(p, W, y) { p.dead = true; glowBits(W, p.x, y + 2, p.z, 4, ['#ffd8ec'], 30, 2.5); },
  };
  // A puff of Aeolus' winds: shoves everyone along its path.
  PROJ_HOOKS.od_gust = {
    tick(p, W) { if (Math.random() < 0.5) W.parts.push({ kind: 'puff', x: p.x, y: p.y, z: p.z, vx: rand(-10, 10), vy: rand(0, 10), vz: rand(-10, 10), life: 0.4, max: 0.4, size: rand(4, 7), color: '#eef6ff' }); },
    hit(p, e, W, nx, ny, nz) { hurt(e, p.dmg, nx * p.knock, p.knock * 0.3, nz * p.knock, null, W, p.owner); return false; },
    ground(p) { p.dead = true; },
  };
  // The touch of the dead: cold enough to slow the living.
  PROJ_HOOKS.od_soul = {
    tick(p, W) { if (Math.random() < 0.5) W.parts.push({ kind: 'glow', x: p.x, y: p.y, z: p.z, vx: 0, vy: 6, vz: 0, life: 0.35, max: 0.35, size: 2.6, color: '#bcd8ff' }); },
    hit(p, e, W, nx, ny, nz, from) {
      const res = hurt(e, p.dmg, nx * p.knock, 30, nz * p.knock, from, W, p.owner);
      if (res === DODGED) return false;
      if (res === HIT && e.alive) e.slow = Math.max(e.slow, 1.5);
      p.dead = true;
      return true;
    },
    ground(p) { p.dead = true; },
  };
  // Boulders: a hilltop torn off by the Cyclops, rocks from the Laestrygonians' cliffs. Enemies only.
  function rockLands(p, W, y, R0) {
    for (const e of W.units) {
      if (!e.alive || e.team === p.team || e.burrow) continue;
      const dx = e.P.x - p.x, dz = e.P.z - p.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
      if (d > R0 + e.r) continue;
      const f = 1 - d / (R0 + e.r) * 0.6;
      hurt(e, p.dmg * f, dx / d * p.knock * f, p.knock * 0.55 * f, dz / d * p.knock * f, null, W, p.owner);
    }
    W.shake = Math.max(W.shake, R0 > 60 ? 9 : 5);
    W.flashes.push({ x: p.x, y: y + 4, z: p.z, life: 0.3, max: 0.3, r: R0 });
    puff(W, p.x, y + 4, p.z, R0 > 60 ? 18 : 10, '#b8a888', R0 * 1.6, R0 > 60 ? 12 : 7);
    SFX.play('thud');
    if (R0 > 60) SFX.play('boom');
  }
  for (const [k, R0] of [['od_hill', 75], ['od_rock', 42]]) {
    PROJ_HOOKS[k] = {
      hit(p, e, W) { p.dead = true; rockLands(p, W, p.y, R0); return true; },
      ground(p, W, y) { p.dead = true; rockLands(p, W, y, R0); },
    };
  }
  // A bronze-tipped spear: sticks where it lands. Shields can stop it.
  PROJ_HOOKS.od_spear = {
    hit(p, e, W, nx, ny, nz, from, j) {
      const res = hurt(e, p.dmg * RR(0.9, 1.1), nx * p.knock, ny * p.knock + 60, nz * p.knock, from, W, p.owner);
      if (res === DODGED) return false;
      if (res === BLOCKED) { p.vx *= -0.2; p.vz *= -0.2; p.vy = 120; p.team = -1; return true; }
      const q = e.body.pts[j];
      p.stuck = { unit: e, j, ox: p.x - q.x, oy: p.y - q.y, oz: p.z - q.z };
      p.life = 3;
      SFX.play('thunk');
      return true;
    },
    ground(p, W, y) { p.y = y; p.stuck = { unit: null }; p.life = 3; },
  };
  // Things the suitors throw at a beggar: an ox's hoof, a footstool.
  for (const k of ['od_hoof', 'od_stool']) {
    PROJ_HOOKS[k] = {
      hit(p, e, W, nx, ny, nz, from) {
        const res = hurt(e, p.dmg, nx * p.knock, 80, nz * p.knock, from, W, p.owner);
        if (res === DODGED) return false;
        if (res === HIT && e.alive && p.stun && !e.t.steadfast) { e.stun = Math.max(e.stun, p.stun); e.act = 'idle'; }
        p.dead = true;
        SFX.play('thud');
        return true;
      },
      ground(p, W, y) { p.dead = true; puff(W, p.x, y + 2, p.z, 3, '#cdbb98', 40, 3); },
    };
  }

  // ---------- spells and states ----------
  // Circe's sty: the victim becomes a pig on its own side, and keeps its wits (as Odysseus' men did).
  function turnToPig(e, W) {
    if (!e.alive) return;
    const p = e.P, c = e.body.pts[J.CHEST];
    glowBits(W, c.x, c.y, c.z, 14, ['#c9e86a', '#f4e08a', '#ffffff'], 70, 3.5);
    puff(W, c.x, c.y, c.z, 8, '#e8d8a8', 60, 6);
    if (e.held) dropVictim(e);
    releaseBite(e); releaseMeal(e);
    const t = TYPES.od_pig;
    e.key = 'od_pig'; e.t = t; e.S = t.S;
    e.body = standBody(p.x, p.z, e.S, e.fx >= 0 ? 1 : -1, t);
    e.hp = t.hp; e.mass = e.S * e.S * (t.heavy || 1); e.r = 9 * e.S;
    e.skT = null; e.hidden = false;
    Object.assign(e, { act: 'idle', stun: 0, recover: 0.3, target: null, retarget: 0, cdT: 0.5, inspired: 0, dance: 0, leaping: false, anchored: false, casting: 0, armorHP: 0, armorOff: false, lives: 0, hard: 0 });
    callout(W, e, 'OINK!', '#ffb0c0');
    SFX.play('od_oink');
  }
  // The lotus: peaceful, slow and forgetful for a while; then a few seconds when one more won't take.
  function forget(e, W, dur) {
    if (!e.alive || e.t.colossal || divine(e) || e.odLotusUntil > W.time) return false;
    e.peace = Math.max(e.peace, dur); e.slow = Math.max(e.slow, dur);
    e.target = null; e.retarget = 0; e.act = 'idle'; e.casting = 0;
    e.odLotusUntil = W.time + dur + 3;
    return true;
  }
  function releaseBite(u) {
    if (u.odBite) for (const b of u.odBite) if (b.e.grabbed === u) b.e.grabbed = null;
    u.odBite = null;
  }
  function releaseMeal(u) {
    if (u.odMeal && u.odMeal.grabbed === u) u.odMeal.grabbed = null;
    u.odMeal = null;
  }

  // ---------- ongoing effects ----------
  TICKS.od = (u, W, active, T) => {
    TICKS.aot(u, W, active, T);
    if (!active || !u.alive) return;
    const t = u.t, pel = u.P;
    // Summoned shades fade back to the Underworld.
    if (t.odLife && (u.odAge = (u.odAge || 0) + DT) > t.odLife) {
      u.vanished = true;
      const c = u.body.pts[J.CHEST];
      puff(W, c.x, c.y, c.z, 10, '#cfe0ff', 50, 6);
      kill(u, W, null);
      return;
    }
    // A son fights harder at his father's side.
    if (t.odFollows && (u.odFolT = (u.odFolT || 0) - DT) <= 0) {
      u.odFolT = 0.5;
      if (alliesNear(u, W, pel.x, pel.z, 240).some(a => a.key === 'od_odysseus')) u.inspired = Math.max(u.inspired, 0.7);
    }
    // Argos: no beast he chased in the deep woods ever got away. He goes for whoever is weakest.
    if (t.odHunts && (u.odHuntT = (u.odHuntT || 0) - DT) <= 0) {
      u.odHuntT = 0.6;
      let best = null, bs = Infinity;
      for (const e of W.units) {
        if (!e.alive || e.team === u.team || e.burrow || e.hidden || (e.t.fly && e.P.y - groundH(e.P.x, e.P.z) > 60)) continue;
        const dd = dist2(e, u);
        if (dd > 340 * 340) continue;
        const sc = e.hp + Math.sqrt(dd) * 0.25;
        if (sc < bs) { bs = sc; best = e; }
      }
      if (best) { u.target = best; u.retarget = 0.7; }
    }
    // Elpenor, drunk, fell off Circe's roof and broke his neck. He still jumps off things.
    if (t.odTipsy) {
      if (u.leaping && !u.odWasLeap) callout(W, u, 'WHEEE!', '#ffb0d0');
      if (!u.leaping && u.odWasLeap) { hurt(u, 10, 0, 0, 0, null, W, null); if (!u.alive) return; }
      u.odWasLeap = u.leaping;
    }
    // Blinded: he gropes about and grabs at whoever he hears, friend or foe, and most of his swings miss.
    if (u.act !== 'attack') u.odSwing = false;
    if (u.odBlind > 0) {
      u.odBlind -= DT;
      if (u.act === 'attack' && !u.odSwing) {
        u.odSwing = true;
        if (R() < 0.6) { u.act = 'idle'; if (u.held) dropVictim(u); }
      }
      if ((u.odGrope = (u.odGrope || 0) - DT) <= 0) {
        u.odGrope = 1.1;
        const opts = W.units.filter(e => e.alive && e !== u && !e.burrow && dist2(e, u) < 320 * 320);
        if (opts.length) { u.target = opts[Math.floor(R() * opts.length)]; u.retarget = 1.2; }
      }
    }
    // Polyphemus holds his dinner up to his mouth.
    if (u.odMeal) {
      const e = u.odMeal;
      if (!e.alive || e.grabbed !== u) releaseMeal(u);
      else { const h = u.body.pts[J.HEAD], S = u.S; holdAt(e, h.x + u.fx * 10 * S, h.y - 4 * S, h.z + u.fz * 10 * S); }
    }
    // Scylla's six heads, each holding a sailor up in the air.
    if (u.odBite) {
      const S = u.S, g = groundH(pel.x, pel.z);
      for (const b of u.odBite) {
        const e = b.e;
        if (!e.alive || e.grabbed !== u) continue;
        const d = turn(u.fx, u.fz, (b.i - 2.5) * 0.42);
        holdAt(e, pel.x + d.x * 30 * S, g + (44 + (b.i % 2) * 6) * S, pel.z + d.z * 30 * S);
      }
    }
    // Athena's aegis: the enemy scatter like cattle stung by a gadfly.
    if (u.odPanicT > 0) {
      u.odPanicT -= DT;
      for (const e of u.odPanic) {
        if (!e.alive || e.grabbed || e.burrow) continue;
        const dx = e.P.x - pel.x, dz = e.P.z - pel.z, d = Math.sqrt(dx * dx + dz * dz) || 1, v = 85 * DT / Math.sqrt(Math.max(1, e.mass));
        slide(e, dx / d * v, dz / d * v);
        e.fx = dx / d; e.fz = dz / d;
      }
      if (u.odPanicT <= 0) u.odPanic = null;
    }
    // Athena turns the enemy's spears and arrows aside.
    if (u.odDeflect > 0) {
      u.odDeflect -= DT;
      for (const p of W.projs) {
        if (p.dead || p.stuck || p.team === u.team || p.life <= 0 || p.kind === 'roller') continue;
        if ((p.x - pel.x) ** 2 + (p.z - pel.z) ** 2 > 270 * 270) continue;
        p.life = 0; p.dead = true;
        sparks(W, p.x, p.y, p.z, 4);
      }
    }
    // Charybdis: the eye of the whirlpool drowns whoever is in it; three times a day she drinks the whole sea.
    if (t.odWhirl) {
      for (const p of W.projs) if (p.stuck && p.stuck.unit === u) p.life = 0;   // the sea swallows what is thrown at her
      // A whirlpool stays where it is.
      if (u.odHomeX == null) { u.odHomeX = pel.x; u.odHomeZ = pel.z; }
      slide(u, (u.odHomeX - pel.x) * 0.1, (u.odHomeZ - pel.z) * 0.1);
      const eye = 34 * u.S;
      if ((u.odDrownT = (u.odDrownT || 0) - DT) <= 0) {
        u.odDrownT = 0.25;
        for (const e of enemiesNear(u, W, pel.x, pel.z, eye)) {
          if (e.t.colossal || (e.t.fly && e.P.y - groundH(e.P.x, e.P.z) > 80)) continue;
          hurt(e, t.odDrown * 0.25 * (u.odSuck > 0 ? 1 : 0.25), 0, 0, 0, null, W, u);   // the eye drowns hardest while she drinks
          e.slow = Math.max(e.slow, 0.5);
        }
      }
      if (u.odSuck > 0) {
        u.odSuck -= DT;
        const R0 = u.odSuckR || 330;
        for (const e of enemiesNear(u, W, pel.x, pel.z, R0)) {
          if (immovable(e)) continue;
          const dx = pel.x - e.P.x, dz = pel.z - e.P.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
          const m = Math.sqrt(Math.max(1, e.mass)), pull = d < 30 ? 0 : (70 + 110 * (1 - d / R0)) * DT / m, swirl = (d < 30 ? 20 : 80) * DT / m;
          slide(e, dx / d * pull - dz / d * swirl, dz / d * pull + dx / d * swirl);
          // Swept along helplessly, until they reach the eye: there they can at least fight her while they drown.
          if (d > eye * 0.7) { e.daze = Math.max(e.daze, 0.15); e.act = 'idle'; }
        }
        if (u.odSuck <= 0) {
          // ...and spews it all back up.
          for (const e of enemiesNear(u, W, pel.x, pel.z, 130)) {
            if (e.t.colossal) continue;
            shove(e, pel.x + RR(-4, 4), pel.z + RR(-4, 4), 480, 560, W, u, u.odBelch || 25);
          }
          callout(W, u, '...AND SPEWS IT UP', '#bfe6ff');
          W.flashes.push({ x: pel.x, y: 6, z: pel.z, life: 0.5, max: 0.5, r: 130 });
          fx(W, { kind: 'od_spout', x: pel.x, z: pel.z, y: groundH(pel.x, pel.z), S: u.S, life: 1.2, max: 1.2 });
          W.shake = Math.max(W.shake, 8);
          SFX.play('od_wave');
        }
      }
    }
  };

  // ---------- abilities ----------
  // A thrown spear, ox hoof or footstool.
  SKILLS.od_throw = {
    cast(u, W, T, d, s) {
      later(W, s.delay || 0.3, () => {
        if (!u.alive || !T.alive) return;
        const h = u.body.pts[J.RHAND], from = { x: h.x, y: h.y + 4 * u.S, z: h.z }, P0 = PROJ[s.proj];
        const p = spawnProj(W, s.proj, from, jitter(lead(u, T, P0.speed, GRAV * P0.g, false), SPREAD[s.proj]), u);
        p.dmg = s.dmg; p.knock = s.knock || 300; p.stun = s.dur || 0; p.big = s.size || 1;
        SFX.play('whoosh');
      });
    },
  };
  // A handful of the same projectile at a crowd: the Laestrygonians' rocks.
  SKILLS.od_lob = {
    cast(u, W, T, d, s) {
      for (let i = 0; i < (s.n || 3); i++) later(W, (s.delay || 0.45) + 0.14 * i, () => {
        if (!u.alive || !T.alive) return;
        const h = u.body.pts[J.RHAND], from = { x: h.x, y: h.y + 6 * u.S, z: h.z };
        const to = { x: T.P.x + RR(-s.spread, s.spread), y: T.P.y, z: T.P.z + RR(-s.spread, s.spread) };
        const p = spawnProj(W, s.proj, from, aim(from, to, PROJ[s.proj].speed, GRAV * PROJ[s.proj].g, false), u);
        p.dmg = s.dmg; p.knock = s.knock || 500;
        SFX.play('whoosh');
      });
    },
  };
  // Summons: Eumaeus' boars, Circe's wolves and lions.
  SKILLS.od_summon = {
    when: (u, W, T, d, s) => owned(u, W, s.units ? null : s.unit) < (s.max || 4),
    cast(u, W, T, d, s) {
      for (let i = 0; i < (s.n || 2); i++) {
        const key = s.units ? s.units[i % s.units.length] : s.unit;
        const n = spawnUnit(W, key, u.P.x - u.fx * 30 + RR(-25, 25), clamp(u.P.z + RR(-50, 50), 20, FIELD_Z - 20), u);
        puff(W, n.P.x, 6, n.P.z, 6, s.dust || '#c9b48a', 50, 5);
      }
      SFX.play(s.sound || 'horn');
    },
  };
  // Speeches and blessings: everyone nearby fights harder (and some heal, or are warded).
  SKILLS.od_rally = {
    cast(u, W, T, d, s) {
      for (const a of [u, ...alliesNear(u, W, u.P.x, u.P.z, s.r || 300)]) {
        if (s.dur) a.inspired = Math.max(a.inspired, s.dur);
        if (s.ward) a.ward = Math.max(a.ward, s.ward);
        if (s.heal) a.hp = Math.min(a.t.hp, a.hp + a.t.hp * s.heal);
        if (s.heal || s.ward) glowAt(W, a, s.colors || ['#ffe8a0', '#ffffff'], 3, 2.5);
      }
      const c = u.body.pts[J.CHEST];
      glowBits(W, c.x, c.y + 20, c.z, 16, s.colors || ['#ffd166', '#ffffff'], 80, 3);
      if (s.flash) W.flashes.push({ x: u.P.x, y: 4, z: u.P.z, life: 0.5, max: 0.5, r: s.r || 300, heal: true });
      SFX.play(s.sound || 'chime');
    },
  };
  // Polyphemus' rage: the other Cyclopes won't come ("if Nobody is hurting you..."), so he fights on alone, furious.
  SKILLS.od_rage = {
    cast(u, W, T, d, s) {
      u.buff = s.dur || 8;
      const h = u.body.pts[J.HEAD];
      puff(W, h.x, h.y, h.z, 12, '#e8d8c8', 80, 6 * u.S);
      W.shake = Math.max(W.shake, 8);
      SFX.play('roar');
    },
  };

  // ----- Odysseus -----
  // "My name is Nobody": for a few seconds, nobody can pick him out.
  SKILLS.od_nobody = {
    when: (u, W) => u.hp < u.t.hp * 0.65 || W.units.filter(e => e.alive && e.team !== u.team && e.target === u).length >= 2,
    cast(u, W, T, d, s) {
      const dur = s.dur || 4, id = (u.odNobodyId || 0) + 1;
      u.hidden = true; u.odNobodyId = id;
      later(W, dur, () => { if (u.odNobodyId === id) u.hidden = false; });
      for (const e of W.units) if (e.alive && e.team !== u.team && e.target === u) { e.target = null; e.retarget = 0; }
      for (const e of enemiesNear(u, W, u.P.x, u.P.z, 260)) if (e.S >= 1.8 && !e.t.colossal && !divine(e)) { e.daze = Math.max(e.daze, 1.5); e.act = 'idle'; }
      const c = u.body.pts[J.CHEST];
      puff(W, c.x, c.y, c.z, 10, '#d8d2c4', 50, 5);
      SFX.play('poof');
    },
  };
  // The bow contest: one arrow through the rings of twelve axe heads in a row, and through everyone along the line.
  SKILLS.od_twelveaxes = {
    when: (u, W, T, d) => enemiesOnLine(u, W, u.P.x, u.P.z, (T.P.x - u.P.x) / d, (T.P.z - u.P.z) / d, 720, 14).length >= 3,
    cast(u, W, T, d, s) {
      const dx0 = (T.P.x - u.P.x) / d, dz0 = (T.P.z - u.P.z) / d;
      later(W, (s.lock || 0.9) * 0.75, () => {
        if (!u.alive) return;
        let dx = dx0, dz = dz0;
        if (T.alive) { const ex = T.P.x - u.P.x, ez = T.P.z - u.P.z, L = Math.sqrt(ex * ex + ez * ez) || 1; dx = ex / L; dz = ez / L; }
        for (const e of enemiesOnLine(u, W, u.P.x, u.P.z, dx, dz, 720, 14)) hurt(e, s.dmg, dx * 380, 140, dz * 380, null, W, u, PIERCE);
        const h = u.body.pts[J.LHAND];
        fx(W, { kind: 'od_axes', x: h.x, y: h.y, z: h.z, dx, dz, len: 720, life: 0.7, max: 0.7 });
        SFX.play('twang'); SFX.play('od_axes');
      });
    },
  };
  // The fire-hardened olive stake, driven into a giant's eye.
  SKILLS.od_olivestake = {
    when: (u, W, T) => T.S >= 1.8 && !T.t.colossal && !divine(T) && !T.hidden && !(T.odBlind > 0),
    cast(u, W, T, d, s) {
      // Leap straight at the giant, timed to arrive with the stake.
      const tt = 0.42, c = u.body.pts[J.CHEST], k = Math.max(0, d - T.r - 20) / d;
      const tx = u.P.x + (T.P.x - u.P.x) * k, tz = u.P.z + (T.P.z - u.P.z) * k;
      for (const q of u.body.pts) addVel(q, (tx - c.x) / tt - (q.x - q.px) / DT, GRAV * tt / 2 + 40 - (q.y - q.py) / DT, (tz - c.z) / tt - (q.z - q.pz) / DT);
      SFX.play('whoosh');
      later(W, tt + 0.05, () => {
        if (!u.alive || !T.alive) return;
        if (Math.sqrt(dist2(u, T)) > 75 + T.r) return;
        const ex = T.P.x - u.P.x, ez = T.P.z - u.P.z, L = Math.sqrt(ex * ex + ez * ez) || 1;
        hurt(T, s.dmg, ex / L * 300, 200, ez / L * 300, null, W, u, PIERCE);
        for (const q of u.body.pts) addVel(q, -ex / L * 320, 240, -ez / L * 320);   // and jump clear
        const h = T.body.pts[J.HEAD];
        glowBits(W, h.x, h.y, h.z, 14, ['#ffb347', '#ff6b3a', '#ffe08a'], 70, 3);
        puff(W, h.x, h.y, h.z, 8, '#8a8580', 40, 6);
        SFX.play('sizzle'); SFX.play('thud');
        if (!T.alive) return;
        T.daze = Math.max(T.daze, 2.5); T.act = 'idle'; T.casting = 0; T.target = null;
        T.odBlind = s.blind || 9;
        callout(W, T, T.key === 'od_polyphemus' ? 'NOBODY HAS BLINDED ME!' : 'MY EYE!', '#ff6b6b', T.key === 'od_polyphemus');
      });
    },
  };

  // ----- Ithaca -----
  // Telemachus fetches shields, spears and helmets from the storeroom.
  SKILLS.od_storeroom = {
    cast(u, W, T, d, s) {
      later(W, 0.7, () => {
        if (!u.alive) return;
        for (const a of [u, ...alliesNear(u, W, u.P.x, u.P.z, s.r || 240)]) {
          a.ward = Math.max(a.ward, s.dur || 7);
          a.hp = Math.min(a.t.hp, a.hp + a.t.hp * 0.08);
          fx(W, { kind: 'od_armour', T: a, life: 1, max: 1 });
        }
        SFX.play('clank');
      });
    },
  };
  // Penelope's shroud for Laertes, woven by day: whoever is caught in its threads is slow, and late to everything.
  SKILLS.od_weave = {
    when: (u, W, T, d, s) => enemiesNear(u, W, u.P.x, u.P.z, s.r || 220).length > 0,
    cast(u, W, T, d, s) {
      for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 220)) {
        e.slow = Math.max(e.slow, s.dur || 5);
        e.cdT = Math.max(e.cdT, 0) + 1.2;
        if (e.skT) for (let i = 0; i < e.skT.length; i++) e.skT[i] += 2;
        fx(W, { kind: 'od_thread', a: u, b: e, life: 1.4, max: 1.4 });
      }
      SFX.play('od_loom');
    },
  };
  // ...and unpicked by night: enchantments, slowness and stupor undone, wounds closed.
  const troubled = a => a.hp < a.t.hp * 0.8 || a.team !== a.home || a.slow > 0 || a.peace > 0 || a.daze > 0 || a.frozen > 0;
  SKILLS.od_unravel = {
    when: (u, W, T, d, s) => W.units.some(a => a.alive && a.home === u.home && near2(a, u.P.x, u.P.z) < (s.r || 260) ** 2 && troubled(a)),
    cast(u, W, T, d, s) {
      for (const a of W.units) {
        if (!a.alive || a.home !== u.home || near2(a, u.P.x, u.P.z) > (s.r || 260) ** 2) continue;
        if (a.team !== a.home && a.charm > 0) a.charm = DT * 0.5;   // comes to its senses next step
        a.slow = 0; a.peace = 0; a.daze = 0; a.dance = 0; a.frozen = 0; a.iced = 0; a.odStoneUntil = 0;
        a.hp = Math.min(a.t.hp, a.hp + a.t.hp * (s.heal || 0.15));
        glowAt(W, a, ['#bcd0ff', '#ffffff'], 5, 2.5);
      }
      SFX.play('chime');
    },
  };
  // The contest of the bow: the best archer on her side strings it, and shoots like a king come home.
  function bowman(u, W) {
    let best = null, bs = -1;
    for (const a of W.units) {
      if (!a.alive || a.team !== u.team || a === u || (a.t.style !== 'bow' && a.t.style !== 'gun')) continue;
      if (dist2(a, u) > 650 * 650) continue;
      const sc = (a.key === 'od_odysseus' ? 1e6 : 0) + a.t.cost;
      if (sc > bs) { bs = sc; best = a; }
    }
    return best;
  }
  SKILLS.od_bowcontest = {
    when: (u, W) => !!bowman(u, W),
    cast(u, W, T, d, s) {
      const a = bowman(u, W);
      later(W, 0.6, () => {
        if (!a.alive) return;
        a.overclock = Math.max(a.overclock, s.dur || 10); a.inspired = Math.max(a.inspired, s.dur || 10);
        glowAt(W, a, ['#ffd166', '#ffffff'], 16, 3);
        callout(W, a, a.key === 'od_odysseus' ? 'HE STRINGS THE GREAT BOW' : 'THE BOW IS STRUNG', '#ffd166');
        SFX.play('twang');
      });
    },
  };

  // ----- the gods -----
  // Athena raises the aegis: everyone near her panics.
  SKILLS.od_aegis = {
    when: (u, W, T, d, s) => enemiesNear(u, W, u.P.x, u.P.z, s.r || 260).filter(e => !e.t.colossal && !divine(e)).length >= (s.crowd || 3),
    cast(u, W, T, d, s) {
      const dur = s.dur || 2.5;
      u.odPanic = []; u.odPanicT = dur;
      for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 260)) {
        if (e.t.colossal || divine(e)) continue;
        e.daze = Math.max(e.daze, dur); e.act = 'idle'; e.casting = 0; e.target = null;
        if (!e.t.steadfast) u.odPanic.push(e);
      }
      W.flashes.push({ x: u.P.x, y: 8, z: u.P.z, life: 0.6, max: 0.6, r: s.r || 260 });
      fx(W, { kind: 'od_aegis', u, life: 1.1, max: 1.1, r: s.r || 260 });
      W.shake = Math.max(W.shake, 5);
      SFX.play('od_aegis');
    },
  };
  // Grey-eyed Athena's favour: her side is warded and inspired, and the enemy's spears go wide.
  SKILLS.od_favour = {
    cast(u, W, T, d, s) {
      SKILLS.od_rally.cast(u, W, T, d, { r: s.r || 300, dur: (s.dur || 5) * 0.8, ward: s.dur || 5, colors: ['#cfe6ff', '#ffffff', '#ffd166'], flash: true, sound: 'chime' });
      u.odDeflect = s.dur || 5;
    },
  };
  // Aeolus opens the ox-hide bag: every wind at once, blowing the enemy away. (Sometimes the crew opens it instead.)
  function coneEnemies(u, W, R0) {
    return enemiesNear(u, W, u.P.x, u.P.z, R0).filter(e => {
      const dx = e.P.x - u.P.x, dz = e.P.z - u.P.z, dd = Math.sqrt(dx * dx + dz * dz) || 1;
      return (dx * u.fx + dz * u.fz) / dd > 0.4 && !e.t.colossal;
    });
  }
  SKILLS.od_bagofwinds = {
    when: (u, W, T, d, s) => coneEnemies(u, W, s.r || 340).length >= (s.crowd || 2),
    cast(u, W, T, d, s) {
      later(W, (s.lock || 0.9) * 0.55, () => {
        if (!u.alive) return;
        const R0 = s.r || 340;
        for (const e of coneEnemies(u, W, R0)) {
          const dx = e.P.x - u.P.x, dz = e.P.z - u.P.z, dd = Math.sqrt(dx * dx + dz * dz) || 1;
          const f = 1 - dd / (R0 + e.r) * 0.5, k = (s.knock || 1100) * f;
          const ox = u.fx * 0.6 + dx / dd * 0.4, oz = u.fz * 0.6 + dz / dd * 0.4;
          hurt(e, s.dmg * f, ox * k, k * 0.45, oz * k, null, W, u);
        }
        if (R() < (s.oops || 0.15)) {
          for (const a of alliesNear(u, W, u.P.x, u.P.z, 200)) shove(a, u.P.x, u.P.z, 500, 260, W, null, 0);
          callout(W, u, 'THE CREW OPENED THE BAG!', '#ffb347');
        }
        const c = u.body.pts[J.CHEST];
        fx(W, { kind: 'od_wind', x: c.x, y: c.y, z: c.z, fx: u.fx, fz: u.fz, r: R0, life: 0.9, max: 0.9 });
        W.shake = Math.max(W.shake, 6);
        SFX.play('od_wind');
      });
    },
  };
  // Poseidon, Earth-shaker: the trident comes down and the ground heaves.
  SKILLS.od_earthshaker = {
    when: (u, W, T, d, s) => enemiesNear(u, W, u.P.x, u.P.z, s.r || 260).length >= 2,
    cast(u, W, T, d, s) {
      later(W, (s.lock || 0.9) * 0.55, () => {
        if (!u.alive) return;
        const R0 = s.r || 260, x = u.P.x + u.fx * 30 * u.S, z = u.P.z + u.fz * 30 * u.S;
        for (const e of enemiesNear(u, W, u.P.x, u.P.z, R0)) {
          if (e.t.colossal) continue;
          const dx = e.P.x - u.P.x, dz = e.P.z - u.P.z, dd = Math.sqrt(dx * dx + dz * dz) || 1, f = 1 - dd / (R0 + e.r) * 0.5;
          hurt(e, s.dmg * f, dx / dd * 260 * f, 400 * f, dz / dd * 260 * f, null, W, u);
          if (e.alive && !e.t.steadfast) { e.stun = Math.max(e.stun, (s.dur || 1.2) * f); e.act = 'idle'; }
        }
        W.flashes.push({ x, y: 4, z, life: 0.5, max: 0.5, r: R0 });
        fx(W, { kind: 'od_quake', x, z, y: groundH(x, z), r: R0, life: 1.2, max: 1.2 });
        puff(W, x, 4, z, 16, '#b8a888', 200, 10);
        W.shake = Math.max(W.shake, 14);
        SFX.play('slam'); SFX.play('boom');
      });
    },
  };
  // A wall of seawater rolls across the field.
  SKILLS.od_tidalwave = {
    cast(u, W, T, d, s) {
      const dx = (T.P.x - u.P.x) / d, dz = (T.P.z - u.P.z) / d;
      const x0 = u.P.x + dx * 30, z0 = u.P.z + dz * 30, len = s.len || 700, sp = s.speed || 520, half = s.w || 80, hit = [];
      later(W, (s.lock || 1) * 0.5, () => {
        fx(W, { kind: 'od_wave', x: x0, z: z0, dx, dz, sp, len, w: half, life: len / sp, max: len / sp });
        SFX.play('od_wave');
        const steps = Math.ceil(len / sp / 0.1);
        for (let k = 1; k <= steps; k++) later(W, k * 0.1, () => {
          const a0 = (k - 1) * sp * 0.1 - 25, a1 = k * sp * 0.1 + 25;
          for (const e of W.units) {
            if (!e.alive || e.team === u.team || e.burrow || e.t.colossal || hit.includes(e.id)) continue;
            const ex = e.P.x - x0, ez = e.P.z - z0, along = ex * dx + ez * dz, side = Math.abs(ex * dz - ez * dx);
            if (along < a0 || along > a1 || side > half + e.r) continue;
            hit.push(e.id);
            hurt(e, s.dmg, dx * (s.knock || 950), 480, dz * (s.knock || 950), null, W, u);
            if (e.alive) e.slow = Math.max(e.slow, 2);
          }
        });
      });
    },
  };
  // As he did to the Phaeacian ship that carried Odysseus home: turned to stone where it stood.
  const stoneOk = e => !e.t.colossal && !divine(e) && e.t.cost > 0 && !(e.frozen > 0);
  SKILLS.od_petrify = {
    when: (u, W, T, d, s) => !!bestEnemy(u, W, s.r || 420, stoneOk),
    cast(u, W, T, d, s) {
      const e = bestEnemy(u, W, s.r || 420, stoneOk);
      fx(W, { kind: 'od_bolt', a: u, b: e, life: 0.5, max: 0.5 });
      later(W, 0.4, () => {
        if (!u.alive || !e.alive) return;
        const dur = s.dur || 4;
        e.frozen = Math.max(e.frozen, dur); e.hard = Math.max(e.hard, dur); e.odStoneUntil = W.time + dur;
        e.act = 'idle'; e.casting = 0;
        if (e.held) dropVictim(e);
        const c = e.body.pts[J.CHEST];
        puff(W, c.x, c.y, c.z, 10, '#a8a29a', 50, 6);
        callout(W, e, 'TURNED TO STONE', '#d8d4cc');
        SFX.play('od_stone');
      });
    },
  };

  // ----- the dead -----
  // Tiresias' blood pit: the shades of the dead crowd up to drink, and fight.
  SKILLS.od_bloodpit = {
    when: (u, W, T, d, s) => owned(u, W, 'od_shade') < (s.max || 6),
    cast(u, W, T, d, s) {
      const k = Math.min(1, 80 / (d || 1)), x = u.P.x + (T.P.x - u.P.x) * k, z = clamp(u.P.z + (T.P.z - u.P.z) * k, 30, FIELD_Z - 30);
      fx(W, { kind: 'od_pit', x, z, y: groundH(x, z), life: 2.2, max: 2.2 });
      for (let i = 0; i < (s.n || 3); i++) later(W, 0.25 + 0.2 * i, () => {
        if (!u.alive) return;
        const a = R() * TAU, n = spawnUnit(W, 'od_shade', x + dcos(a) * 26, clamp(z + dsin(a) * 26, 20, FIELD_Z - 20), u);
        n.recover = 0.4;
        puff(W, n.P.x, 20, n.P.z, 8, '#9ab8e8', 40, 6);
      });
      SFX.play('od_moan');
    },
  };
  // Tiresias foresees every blow: his side is warded, and nothing hides from him.
  SKILLS.od_prophecy = {
    cast(u, W, T, d, s) {
      SKILLS.od_rally.cast(u, W, T, d, { r: s.r || 280, dur: (s.dur || 5) * 0.6, ward: s.dur || 5, colors: ['#cfe6ff', '#ffffff'], sound: 'dream' });
      for (const e of W.units) {
        if (!e.alive || e.team === u.team || !e.hidden || near2(e, u.P.x, u.P.z) > 500 * 500) continue;
        e.hidden = false; if (e.t.stealth) e.revealed = true;
        callout(W, e, 'SEEN!', '#cfe6ff');
      }
    },
  };

  // ----- the monsters -----
  // Polyphemus tears off the top of a hill and throws it.
  SKILLS.od_hilltop = {
    cast(u, W, T, d, s) {
      later(W, (s.lock || 1.1) * 0.6, () => {
        if (!u.alive) return;
        const h = u.body.pts[J.HEAD], S = u.S, from = { x: h.x + u.fx * 6 * S, y: h.y + 16 * S, z: h.z + u.fz * 6 * S };
        const wild = u.odBlind > 0 ? 220 : 30;
        const tx = T.alive ? T.P.x : u.P.x + u.fx * 300, tz = T.alive ? T.P.z : u.P.z;
        const to = { x: tx + RR(-wild, wild), y: 0, z: tz + RR(-wild, wild) };
        const p = spawnProj(W, 'od_hill', from, aim(from, to, PROJ.od_hill.speed, GRAV * PROJ.od_hill.g, false), u);
        p.dmg = s.dmg; p.knock = s.knock || 800;
        SFX.play('whoosh');
      });
    },
  };
  // He snatches up a man and eats him.
  function mealFor(u, W) {
    let best = null, bd = Infinity;
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.burrow || e.grabbed || e.hidden || e.mass > 1.6 || e.t.colossal || e.leaping) continue;
      const dx = e.P.x - u.P.x, dz = e.P.z - u.P.z, dd = dx * dx + dz * dz;
      if (dd > (u.t.reach * 1.4 + e.r) ** 2) continue;
      if (dd < bd) { bd = dd; best = e; }
    }
    return best;
  }
  SKILLS.od_eat = {
    when: (u, W) => !u.held && !(u.odBlind > 0) && !!mealFor(u, W),
    cast(u, W, T, d, s) {
      const e = mealFor(u, W);
      u.odMeal = e; e.grabbed = u; e.act = 'idle';
      SFX.play('whoosh');
      later(W, (s.lock || 1.4) * 0.8, () => {
        if (u.odMeal !== e) return;
        releaseMeal(u);
        if (!u.alive || !e.alive) return;
        hurt(e, s.dmg, 0, 0, 0, null, W, u, PIERCE);
        if (!e.alive) {
          e.vanished = true;
          u.hp = Math.min(u.t.hp, u.hp + (s.heal || 150));
          callout(W, u, 'GULP', '#ffb0a0');
          SFX.play('slurp');
        } else {
          for (const q of e.body.pts) addVel(q, u.fx * 380, 320, u.fz * 380);
          e.stun = Math.max(e.stun, 1.2);
          SFX.play('whoosh');
        }
      });
    },
  };
  // Scylla's six long necks: each head snatches one sailor.
  function sixVictims(u, W, s) {
    return W.units.filter(e => e.alive && e.team !== u.team && !e.burrow && !e.grabbed && !e.hidden && !e.t.colossal && e.mass <= 4 && dist2(e, u) < ((s.r || 150) + e.r) ** 2)
      .sort((a, b) => dist2(a, u) - dist2(b, u) || a.id - b.id).slice(0, s.n || 6);
  }
  SKILLS.od_sixheads = {
    when: (u, W, T, d, s) => sixVictims(u, W, s).length >= (s.min6 || 1),
    cast(u, W, T, d, s) {
      const vs = sixVictims(u, W, s);
      u.odBite = vs.map((e, i) => ({ e, i: (i * 5) % 6 }));
      for (const e of vs) { e.grabbed = u; e.act = 'idle'; e.casting = 0; if (e.held) dropVictim(e); }
      SFX.play('roar');
      later(W, (s.lock || 1.3) * 0.75, () => {
        const list = u.odBite;
        releaseBite(u);
        if (!u.alive || !list) return;
        for (const { e } of list) {
          if (!e.alive) continue;
          hurt(e, s.dmg, 0, 0, 0, null, W, u, PIERCE);
          const c = e.body.pts[J.CHEST];
          puff(W, c.x, c.y, c.z, 5, '#f4efe4', 40, 4);
          if (!e.alive) continue;
          const dx = e.P.x - u.P.x, dz = e.P.z - u.P.z, dd = Math.sqrt(dx * dx + dz * dz) || 1;
          for (const q of e.body.pts) addVel(q, dx / dd * 320, 200, dz / dd * 320);
          e.stun = Math.max(e.stun, 1);
        }
        SFX.play('thud');
      });
    },
  };
  // Her voice is no louder than a new-born puppy's. It is still terrifying.
  SKILLS.od_yelp = {
    when: (u, W, T, d, s) => enemiesNear(u, W, u.P.x, u.P.z, s.r || 180).length >= 2,
    cast(u, W, T, d, s) {
      for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 180)) if (!e.t.steadfast && !e.t.colossal && !divine(e)) { e.stun = Math.max(e.stun, s.dur || 0.8); e.act = 'idle'; }
      W.flashes.push({ x: u.P.x, y: 30, z: u.P.z, life: 0.35, max: 0.35, r: s.r || 180 });
      SFX.play('od_yelp');
    },
  };
  // Charybdis drinks down the sea: everything nearby is dragged round and in.
  SKILLS.od_suck = {
    when: (u, W, T, d, s) => enemiesNear(u, W, u.P.x, u.P.z, s.r || 330).some(e => !immovable(e)),
    cast(u, W, T, d, s) { u.odSuck = s.dur || 3; u.odSuckR = s.r || 330; u.odBelch = s.dmg || 70; SFX.play('od_whirl'); },
  };
  // The Sirens' song: everyone who hears it walks towards them and forgets to fight. Beeswax in the ears stops it;
  // a man tied to the mast can listen, but can't move.
  SKILLS.od_sirensong = {
    when: (u, W, T, d, s) => enemiesNear(u, W, u.P.x, u.P.z, s.r || 340).some(e => !e.t.waxed && !e.t.colossal && !divine(e) && !(e.peace > 0)),
    cast(u, W, T, d, s) {
      const dur = s.dur || 4;
      let deaf = 0;
      for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 340)) {
        if (e.t.colossal || divine(e)) continue;
        if (e.t.waxed) { deaf++; continue; }
        if (e.t.mast) { e.daze = Math.max(e.daze, dur * 0.75); e.act = 'idle'; e.casting = 0; callout(W, e, 'TIE ME TO THE MAST!', '#e8d8b0'); continue; }
        e.target = u; e.retarget = dur; e.peace = Math.max(e.peace, dur); e.act = 'idle'; e.casting = 0;
        e.odSong = W.time + dur;
      }
      if (deaf >= 3 && R() < 0.5) {
        const w = enemiesNear(u, W, u.P.x, u.P.z, s.r || 340).find(e => e.t.waxed);
        if (w) callout(W, w, 'CAN\'T HEAR YOU!', '#f4e08a');
      }
      fx(W, { kind: 'od_song', u, life: 1.5, max: 1.5, r: s.r || 340 });
      SFX.play('od_song');
    },
  };
  // The Laestrygonians spear men like fish.
  SKILLS.od_spearfish = {
    cast(u, W, T, d, s) {
      later(W, (s.lock || 0.7) * 0.45, () => {
        if (!u.alive || !T.alive || Math.sqrt(dist2(u, T)) > u.t.reach * 1.9 + T.r) return;
        hurt(T, s.dmg, 0, 0, 0, null, W, u, PIERCE);
        if (T.alive && !T.t.colossal && T.mass <= 4) { for (const q of T.body.pts) addVel(q, u.fx * 140, 520, u.fz * 140); T.stun = Math.max(T.stun, 1.5); T.act = 'idle'; }
        fx(W, { kind: 'od_harpoon', u, T, life: 0.6, max: 0.6 });
        SFX.play('thunk');
      });
    },
  };
  // Calypso keeps the best of them on Ogygia for seven years (seven seconds, here).
  const charmOk = e => !e.t.colossal && !divine(e) && e.team === e.home && e.t.cost > 0 && e.t.cost <= 1600;
  SKILLS.od_ogygia = {
    when: (u, W, T, d, s) => !!bestEnemy(u, W, s.r || 400, charmOk),
    cast(u, W, T, d, s) {
      const e = bestEnemy(u, W, s.r || 400, charmOk);
      fx(W, { kind: 'od_charm', a: u, b: e, life: 0.9, max: 0.9 });
      later(W, 0.5, () => {
        if (!u.alive || !e.alive || e.team === u.team) return;
        e.charmCool = 0;
        charm(e, u.team, s.dur || 7, W);
        callout(W, e, 'SEVEN YEARS ON OGYGIA...', '#ff9ac8');
      });
    },
  };
  // A suitor holds up a table against the arrows.
  SKILLS.od_tables = {
    cast(u, W, T, d, s) { u.ward = Math.max(u.ward, s.dur || 4); u.odTable = W.time + (s.dur || 4); SFX.play('thunk'); },
  };

  // ---------- death hooks ----------
  DEATHS.od_odysseus = e => { e.hidden = false; };
  // Old Argos knew his master after twenty years, and died. Odysseus fights on for him.
  DEATHS.od_argos = (e, W) => {
    const o = W.units.find(a => a.alive && a.team === e.home && a.key === 'od_odysseus');
    callout(W, e, o ? 'HE KNEW HIS MASTER' : 'GOOD DOG', '#e8d8b0');
    if (o) { o.inspired = Math.max(o.inspired, 8); o.overclock = Math.max(o.overclock, 6); glowAt(W, o, ['#ffd166', '#ffffff'], 10, 3); }
    else for (const a of alliesNear(e, W, e.P.x, e.P.z, 220)) a.inspired = Math.max(a.inspired, 4);
  };
  // Elpenor's shade asks to be buried, and fights a little longer meanwhile.
  DEATHS.od_elpenor = (e, W) => {
    const n = spawnUnit(W, 'od_shade', e.P.x - e.fx * 10, e.P.z, e);
    n.odElpenor = true; n.recover = 0.3;
    callout(W, e, 'BURY ME, ODYSSEUS!', '#cfe6ff');
  };
  DEATHS.od_scylla = e => releaseBite(e);
  DEATHS.od_polyphemus = e => releaseMeal(e);
  // Antinous, shot through the throat with his golden cup at his lips. The suitors look round for weapons.
  DEATHS.od_antinous = (e, W) => {
    callout(W, e, 'THE GOLDEN CUP FALLS', '#e8c260');
    for (const a of alliesNear(e, W, e.P.x, e.P.z, 320)) if (a.key === 'od_suitor') { a.daze = Math.max(a.daze, 1.5); a.act = 'idle'; }
  };

  // ---------- poses ----------
  Object.assign(CAST_POSES, {
    od_draw: (u, k) => ({ r: [Math.max(1, 15 - k * 24), 4, 1, 1, 0.12, 0], l: [18, 4, -1, 1, 0.12, 0] }),
    od_stake: (u, k) => (k < 0.45 ? { r: [-2, 4, 5, 1, 0.3, 0], l: [2, 4, -2, 1, 0.3, 0] } : { r: [20, 6, 2, 1, 0.25, 0], l: [15, 6, -1, 1, 0.25, 0] }),
    od_sing: (u, k, t) => { const s = dsin(t * 6 + u.phase) * 2; return { r: [8, 6 + s, 7, 0.4, 0.6, 0.6], l: [8, 6 - s, -7, 0.4, 0.6, -0.6] }; },
    od_weave: (u, k, t) => { const s = dsin(t * 14 + u.phase) * 3; return { r: [11, -1 + s, 4, 1, 0, 0], l: [11, -1 - s, -4, 1, 0, 0] }; },
    od_bag: () => ({ r: [14, 3, 4, 1, 0.2, 0], l: [14, 3, -4, 1, 0.2, 0] }),
    od_aegis: () => ({ r: [12, 4, 6, 1, 0.1, 0], l: [6, 17, -7, 0.2, 1, 0] }),
    od_trident: (u, k) => (k < 0.5 ? { r: [2, 18, 6, 0, 1, 0], l: [8, 2, -6, 0.6, 0.2, 0] } : { r: [20, 6, 4, 1, 0.2, 0], l: [8, 2, -6, 0.6, 0.2, 0] }),
    od_eat: (u, k) => (k < 0.3 ? { r: [22, -8, 5, 1, -0.4, 0], l: [20, -8, -5, 1, -0.4, 0] } : { r: [9, 11, 3, 0.3, 1, 0], l: [9, 11, -3, 0.3, 1, 0] }),
    od_heave: (u, k) => (k < 0.6 ? { r: [0, 20, 6, 0, 1, 0], l: [0, 20, -6, 0, 1, 0] } : { r: [18, 8, 5, 1, 0.4, 0], l: [18, 8, -5, 1, 0.4, 0] }),
  });

  // ---------- units ----------
  Object.assign(TYPES, {
    // ----- Odysseus and his companions -----
    od_odysseus: U({ name: 'Odysseus', cost: 1200, hp: 300, S: 1.05, speed: 58, range: 420, dmg: 34, cd: 1.6, knock: 200, style: 'bow', proj: 'arrow', weapon: 'od_greatbow', hat: 'od_odysseus',
      moly: true, mast: true, dodge: 0.15, onDeath: 'od_odysseus',
      skills: [{ id: 'od_olivestake', cd: 12, first: 1, range: 340, lock: 0.7, pose: 'od_stake', dmg: 170, blind: 9, call: 'THE OLIVE STAKE!', color: '#ff9a4a' },
        { id: 'od_twelveaxes', cd: 10, first: 2.5, range: 700, lock: 0.9, pose: 'od_draw', dmg: 75, call: 'THROUGH TWELVE AXES!', color: '#ffd166' },
        { id: 'od_nobody', cd: 16, first: 3, lock: 0.4, pose: 'guard', dur: 4, call: 'MY NAME IS NOBODY', color: '#e8d8b0' }],
      blurb: 'The man of many turns. The great bow (one shot through twelve axes and a whole line of enemies), the olive stake for a giant\'s eye, and "my name is Nobody": for a few seconds nobody can pick him out. Hermes\' moly protects him from Circe; at the Sirens he is tied to the mast.' }, HUMAN),
    od_crewman: U({ name: 'Companion', cost: 95, hp: 115, S: 1, speed: 54, reach: 32, dmg: 22, cd: 1, knock: 270, style: 'chop', anim: 0.55, weapon: 'od_xiphos', hat: 'od_crew', shield: 'round', block: 0.35, waxed: true,
      blurb: 'One of Odysseus\' companions from Troy. Bronze sword, round shield, and beeswax in his ears: the Sirens\' song can\'t touch him.' }, HUMAN),
    od_elpenor: U({ name: 'Elpenor', cost: 80, hp: 65, S: 0.95, speed: 58, reach: 30, dmg: 16, cd: 1, knock: 220, style: 'chop', weapon: 'od_cup', hat: 'od_elpenor', dodge: 0.15,
      leap: true, leapMax: 340, leapFlight: 0.85, slam: 24, slamR: 45, odTipsy: true, onDeath: 'od_elpenor',
      blurb: 'The youngest of the crew, "not very brave and not very wise". Jumps off things onto the enemy, drunk (it hurts him too); when he falls, his shade gets up and asks to be buried.' }, HUMAN),
    // ----- Ithaca -----
    od_telemachus: U({ name: 'Telemachus', cost: 340, hp: 170, S: 0.98, speed: 56, reach: 50, dmg: 24, cd: 1.0, knock: 280, style: 'thrust', weapon: 'od_spear', hat: 'od_telemachus', shield: 'round', block: 0.4, odFollows: true,
      skills: [{ id: 'od_throw', cd: 8, first: 2, range: 280, min: 80, lock: 0.5, pose: 'throw', proj: 'od_spear', dmg: 50, knock: 350 },
        { id: 'od_storeroom', cd: 18, first: 4, lock: 0.8, pose: 'raise', r: 240, dur: 6, call: 'ARMS FROM THE STOREROOM!', color: '#e8c260' }],
      blurb: 'Odysseus\' son, grown up while his father was away. Spear and shield; fetches arms from the storeroom (everyone nearby takes a third less damage), and fights harder at his father\'s side.' }, HUMAN),
    od_penelope: U({ name: 'Penelope', cost: 300, hp: 110, S: 0.96, speed: 46, dmg: 0, cd: 3, knock: 0, style: 'none', support: true, hat: 'od_penelope',
      skills: [{ id: 'od_weave', cd: 8, first: 2, lock: 1, pose: 'od_weave', r: 220, dur: 5, call: 'THE SHROUD IS NOT FINISHED', color: '#d8c8f0' },
        { id: 'od_unravel', cd: 12, first: 5, lock: 0.8, pose: 'od_weave', r: 260, heal: 0.15, call: 'UNPICKED BY NIGHT', color: '#9fb8ff' },
        { id: 'od_bowcontest', cd: 99, once: true, first: 6, lock: 1, pose: 'raise', dur: 10, call: 'THE CONTEST OF THE BOW', color: '#ffd166' }],
      blurb: 'Twenty years faithful. Her weaving tangles the enemy (slow, and late with every blow and ability); unpicked by night, it undoes enchantments and heals her side. Once, the contest of the bow: her best archer shoots half again as hard.' }, HUMAN),
    od_argos: U({ name: 'Argos', cost: 80, hp: 70, S: 0.75, speed: 115, reach: 22, dmg: 14, cd: 0.7, knock: 160, style: 'pounce', body: 'od_dog', dodge: 0.2, odHunts: true, onDeath: 'od_argos',
      blurb: 'Odysseus\' hound, in his prime: nothing he chased ever got away. Goes for whoever is weakest. When he dies, his master fights on for him.' }),
    od_eumaeus: U({ name: 'Eumaeus', cost: 300, hp: 150, S: 1, speed: 50, reach: 48, dmg: 20, cd: 1.1, knock: 260, style: 'thrust', weapon: 'od_spear', hat: 'od_eumaeus',
      skills: [{ id: 'od_summon', cd: 11, first: 1.5, lock: 0.7, pose: 'raise', unit: 'od_boar', n: 2, max: 4, sound: 'od_oink', call: 'OUT OF THE STY!', color: '#e8b0a0' }],
      blurb: 'The loyal swineherd, first to take in the stranger. Spear in hand, and his boars let loose on the enemy.' }, HUMAN),
    od_boar: U({ name: 'Boar', cost: 0, hp: 70, S: 0.8, speed: 85, reach: 22, dmg: 14, cd: 0.8, knock: 320, style: 'pounce', body: 'od_boar', heavy: 1.4,
      blurb: 'One of Eumaeus\' boars.' }),
    // ----- the gods, and those who help or hold him -----
    od_athena: U({ name: 'Athena', cost: 1500, hp: 650, S: 1.25, speed: 62, reach: 54, dmg: 46, cd: 1.0, knock: 420, style: 'thrust', weapon: 'od_athenaspear', hat: 'od_athena', shield: 'round', block: 0.5,
      heavy: 1.4, steadfast: true, odGod: true,
      skills: [{ id: 'od_aegis', cd: 12, first: 3, lock: 0.8, pose: 'od_aegis', r: 260, dur: 2.5, crowd: 3, call: 'THE AEGIS!', color: '#ffe14a', big: true },
        { id: 'od_favour', cd: 15, first: 1.5, lock: 0.7, pose: 'raise', r: 300, dur: 5, call: 'GREY-EYED ATHENA', color: '#cfe6ff' },
        { id: 'od_throw', cd: 7, first: 4, range: 420, min: 120, lock: 0.6, pose: 'throw', proj: 'od_spear', dmg: 110, knock: 500, size: 1.5 }],
      blurb: 'Grey-eyed goddess of war and cunning, Odysseus\' protector. Her favour wards her side and turns enemy spears and arrows aside; she raises the aegis and the enemy scatter in panic. Throws a great spear.' }),
    od_aeolus: U({ name: 'Aeolus', cost: 650, hp: 210, S: 1.05, speed: 44, range: 300, dmg: 16, cd: 1.5, knock: 260, style: 'cast', proj: 'od_gust', hat: 'od_aeolus', fly: 24,
      skills: [{ id: 'od_bagofwinds', cd: 12, first: 3, range: 330, lock: 0.9, pose: 'od_bag', r: 340, dmg: 30, crowd: 2, call: 'THE BAG OF WINDS!', color: '#cfefff', big: true },
        { id: 'od_rally', cd: 14, first: 1, lock: 0.6, pose: 'raise', r: 350, dur: 6, colors: ['#bfe9c0', '#ffffff'], call: 'A FAIR WEST WIND', color: '#bfe9c0' }],
      blurb: 'Keeper of the winds, on his floating island. Gusts that shove; a fair west wind that speeds up his side; and the ox-hide bag of every wind at once, which blows the enemy away (unless the crew opens it first).' }),
    od_tiresias: U({ name: 'Shade of Tiresias', cost: 550, hp: 160, S: 1, speed: 42, range: 280, dmg: 22, cd: 1.7, knock: 100, style: 'cast', proj: 'od_soul', body: 'od_ghost',
      skills: [{ id: 'od_bloodpit', cd: 12, first: 1.5, lock: 1, pose: 'raise', n: 3, max: 6, call: 'COME, DRINK THE BLOOD', color: '#ff7a7a' },
        { id: 'od_prophecy', cd: 14, first: 4, lock: 0.8, pose: 'head', r: 280, dur: 5, call: 'I FORESEE IT ALL', color: '#cfe6ff' }],
      blurb: 'The blind prophet of Thebes, in the Underworld. The shades of the dead come up to the blood pit and fight for him; his prophecy wards his side and reveals anyone hidden.' }),
    od_shade: U({ name: 'Shade', cost: 0, hp: 50, S: 1, speed: 64, reach: 30, dmg: 14, cd: 0.9, knock: 180, style: 'punch', body: 'od_ghost', poof: true, dodge: 0.25, odLife: 14,
      blurb: 'One of the dead, up from the Underworld for a little while.' }),
    od_calypso: U({ name: 'Calypso', cost: 520, hp: 170, S: 1.02, speed: 44, dmg: 0, cd: 3, knock: 0, style: 'none', support: true, hat: 'od_calypso', odGod: true,
      skills: [{ id: 'od_ogygia', cd: 15, first: 3, lock: 1, pose: 'both', r: 400, dur: 7, call: 'STAY WITH ME, FOREVER', color: '#ff9ac8' },
        { id: 'od_rally', cd: 12, first: 6, lock: 0.8, pose: 'raise', r: 230, heal: 0.22, colors: ['#ffe8a0', '#ffffff'], flash: true, call: 'NECTAR AND AMBROSIA', color: '#ffe8a0' }],
      blurb: 'The nymph of Ogygia, who kept Odysseus seven years. The most valuable enemy nearby fights for her for seven seconds; nectar and ambrosia heal her side.' }),
    od_circe: U({ name: 'Circe', cost: 600, hp: 150, S: 1, speed: 46, range: 320, dmg: 0, cd: 4.2, knock: 0, style: 'cast', proj: 'od_potion', weapon: 'od_wand', hat: 'od_circe', odGod: true,
      skills: [{ id: 'od_summon', cd: 13, first: 2, lock: 0.8, pose: 'raise', units: ['od_wolf', 'od_lion'], n: 2, max: 4, sound: 'roar', call: 'MY WOLVES, MY LIONS!', color: '#e8c260' }],
      blurb: 'The enchantress of Aeaea. Her spells turn enemies into pigs (anything short of a god, a colossus, or a man carrying moly); her tame wolves and lions fight for her.' }),
    od_pig: U({ name: 'Pig', cost: 0, hp: 30, S: 0.6, speed: 70, reach: 14, dmg: 4, cd: 0.7, knock: 60, style: 'pounce', body: 'od_pig',
      blurb: 'Somebody, until Circe got to them.' }),
    od_wolf: U({ name: 'Circe\'s Wolf', cost: 0, hp: 80, S: 0.85, speed: 110, reach: 22, dmg: 15, cd: 0.7, knock: 200, style: 'pounce', body: 'od_wolf', dodge: 0.15,
      blurb: 'A mountain wolf, tamed by Circe\'s drugs.' }),
    od_lion: U({ name: 'Circe\'s Lion', cost: 0, hp: 150, S: 1.05, speed: 95, reach: 26, dmg: 24, cd: 0.9, knock: 320, style: 'pounce', body: 'od_lion', heavy: 1.2,
      blurb: 'A lion, tamed by Circe\'s drugs.' }),
    // ----- the monsters of the voyage -----
    od_polyphemus: U({ name: 'Polyphemus', cost: 1300, hp: 1700, S: 2.7, speed: 40, reach: 60, dmg: 80, cd: 2.0, knock: 900, style: 'grab', anim: 1.3, hat: 'od_cyclops', heavy: 1.3, fat: 1.15,
      buffDmg: 1.4, buffSpeed: 1.3, onDeath: 'od_polyphemus',
      skills: [{ id: 'od_eat', cd: 8, first: 4, range: 120, lock: 1.4, pose: 'od_eat', dmg: 160, heal: 150 },
        { id: 'od_hilltop', cd: 7, first: 2, range: 640, min: 140, lock: 1.1, pose: 'od_heave', dmg: 110, knock: 800, call: 'A HILLTOP!', color: '#c9b48a' },
        { id: 'od_rage', hp: 0.4, once: true, cd: 99, lock: 1, pose: 'roar', dur: 8, call: 'NOBODY IS KILLING ME!', color: '#ff6b6b', big: true }],
      blurb: 'The Cyclops, Poseidon\'s son: one eye, a club of green olive wood, and a cave full of sheep. Grabs men and dashes them down, eats them whole, and hurls hilltops. Blinded by the olive stake, he gropes about at random.' }),
    od_siren: U({ name: 'Siren', cost: 450, hp: 120, S: 0.95, speed: 34, range: 300, dmg: 9, cd: 1.6, knock: 50, style: 'cast', proj: 'od_song', hat: 'od_siren',
      skills: [{ id: 'od_sirensong', cd: 12, first: 1.5, lock: 1.2, pose: 'od_sing', r: 340, dur: 3.5, call: 'COME HITHER, SAILOR...', color: '#ffd1e8' }],
      blurb: 'She sings from her meadow of bones. Everyone who hears walks towards her and forgets to fight for four seconds, unless they have beeswax in their ears (a man tied to the mast just stands there). Her song cuts through a whole line.' }),
    od_scylla: U({ name: 'Scylla', cost: 2000, hp: 1700, S: 2.6, speed: 22, reach: 80, dmg: 55, cd: 0.8, knock: 300, style: 'punch', body: 'od_scylla', heavy: 4, steadfast: true, fat: 1.6, onDeath: 'od_scylla',
      skills: [{ id: 'od_sixheads', cd: 10, first: 2, lock: 1.3, r: 150, n: 6, dmg: 80, call: 'SIX HEADS, SIX SAILORS', color: '#9fe0c0', big: true },
        { id: 'od_yelp', cd: 12, first: 5, lock: 0.5, r: 180, dur: 0.8, call: 'YIP! YIP!', color: '#ffffff' }],
      blurb: 'Six heads on six long necks, three rows of teeth in each, and twelve dangling feet. Each head snatches up a sailor at once. Her voice is a puppy\'s yelp.' }),
    od_charybdis: U({ name: 'Charybdis', cost: 1000, hp: 1200, S: 2.2, speed: 0, range: 340, dmg: 0, cd: 99, knock: 0, style: 'none', body: 'od_whirl', heavy: 20, steadfast: true, colossal: true, odWhirl: true, odDrown: 18,
      skills: [{ id: 'od_suck', cd: 10, first: 2, range: 300, lock: 0.3, dur: 2.6, r: 290, dmg: 25, call: 'CHARYBDIS DRINKS DOWN THE SEA', color: '#7fc8ff', big: true }],
      blurb: 'The whirlpool. Can\'t move. Whoever is in its eye drowns; three times a day it drinks down the sea, dragging everyone nearby round and in, then spews them out again.' }),
    od_laestrygonian: U({ name: 'Laestrygonian', cost: 1000, hp: 1000, S: 2.2, speed: 42, reach: 56, dmg: 60, cd: 1.6, knock: 700, style: 'punch', aoe: true, hat: 'od_laestry', fat: 1.1, heavy: 1.2,
      skills: [{ id: 'od_lob', cd: 8, first: 2, range: 460, min: 110, lock: 1, pose: 'throw', proj: 'od_rock', n: 3, spread: 70, dmg: 50, knock: 500 },
        { id: 'od_spearfish', cd: 7, first: 3, range: 100, lock: 0.7, pose: 'point', dmg: 90, call: 'SPEARED LIKE FISH', color: '#ffb0a0' }],
      blurb: 'One of the cannibal giants of Telepylus, who sank eleven of Odysseus\' twelve ships. Rocks from the cliffs, fists, and a harpoon to spear men like fish.' }),
    od_lotuseater: U({ name: 'Lotus-Eater', cost: 140, hp: 75, S: 0.95, speed: 46, range: 290, dmg: 0, cd: 3.2, knock: 0, style: 'lob', proj: 'od_lotus', hat: 'od_lotus',
      blurb: 'Means no harm to anyone. Offers lotus flowers: whoever eats one forgets the fight (and the way home) for a few seconds.' }, HUMAN),
    od_poseidon: U({ name: 'Poseidon', cost: 3500, hp: 1900, S: 2.5, speed: 46, reach: 70, dmg: 60, cd: 1.8, knock: 900, style: 'thrust', weapon: 'od_trident', hat: 'od_poseidon', aoe: true, heavy: 1.5, steadfast: true, odGod: true,
      skills: [{ id: 'od_earthshaker', cd: 10, first: 2, range: 220, lock: 0.9, pose: 'slam', r: 230, dmg: 40, dur: 1, call: 'EARTH-SHAKER!', color: '#7fd6ff', big: true },
        { id: 'od_tidalwave', cd: 12, first: 4, range: 650, min: 120, lock: 1, pose: 'od_trident', dmg: 55, call: 'THE SEA RISES!', color: '#5fb8ff', big: true },
        { id: 'od_petrify', cd: 16, first: 6, lock: 0.8, pose: 'point', r: 420, dur: 4, call: 'TURN TO STONE!', color: '#c9c3b8' }],
      blurb: 'The Earth-shaker, lord of the sea, who hounded Odysseus for blinding his son. His trident shakes the ground, raises a wall of seawater across the field, and turns the most valuable enemy to stone.' }),
    // ----- the suitors -----
    od_suitor: U({ name: 'Suitor', cost: 55, hp: 95, S: 1, speed: 52, reach: 28, dmg: 16, cd: 1, knock: 230, style: 'chop', weapon: 'od_xiphos', hat: 'od_suitor',
      skills: [{ id: 'od_throw', cd: 10, range: 260, min: 70, lock: 0.5, pose: 'throw', proj: 'od_hoof', dmg: 14, knock: 200, dur: 0.6 },
        { id: 'od_tables', cd: 12, hp: 0.85, lock: 0.3, dur: 4 }],
      blurb: 'One of a hundred and eight young lords eating Odysseus out of house and home. Throws an ox hoof at the beggar; holds up a table against the arrows.' }, HUMAN),
    od_antinous: U({ name: 'Antinous', cost: 380, hp: 220, S: 1.03, speed: 50, reach: 32, dmg: 24, cd: 1, knock: 240, style: 'chop', weapon: 'od_xiphos', hat: 'od_antinous', onDeath: 'od_antinous',
      skills: [{ id: 'od_throw', cd: 8, first: 2, range: 280, min: 60, lock: 0.5, pose: 'throw', proj: 'od_stool', dmg: 30, knock: 260, dur: 1.2, call: 'TAKE THAT, BEGGAR!', color: '#e8c260' },
        { id: 'od_rally', cd: 14, first: 1, lock: 0.8, pose: 'raise', r: 320, dur: 6, heal: 0.12, colors: ['#ffb0d0', '#ffe8a0'], call: 'EAT, DRINK, SUITORS!', color: '#ffb0d0' }],
      blurb: 'The boldest and worst of the suitors. Throws a footstool at the beggar (it stuns), and keeps the feast going: the suitors fight harder and heal. When he falls, they falter.' }, HUMAN),
  });
  ORDER.push('od_crewman', 'od_suitor', 'od_elpenor', 'od_argos', 'od_lotuseater', 'od_telemachus', 'od_eumaeus', 'od_penelope', 'od_siren', 'od_antinous',
    'od_tiresias', 'od_calypso', 'od_circe', 'od_aeolus', 'od_laestrygonian', 'od_charybdis', 'od_odysseus', 'od_polyphemus', 'od_athena', 'od_scylla', 'od_poseidon');

  // ---------- sounds ----------
  Object.assign(EXTRA_SFX, {
    od_song: (tone) => { tone(660, 660, 0.3, 'sine', 0.05); setTimeout(() => tone(880, 880, 0.3, 'sine', 0.045), 160); setTimeout(() => tone(990, 784, 0.5, 'sine', 0.04), 320); },
    od_oink: (tone, noise) => { tone(320, 170, 0.14, 'square', 0.05); noise(0.12, 'bandpass', 700, 0.25); },
    od_wind: (tone, noise) => { noise(1.1, 'bandpass', 500, 0.35); noise(0.8, 'highpass', 2200, 0.1); },
    od_whirl: (tone, noise) => { noise(1.6, 'lowpass', 320, 0.5); tone(140, 60, 1.4, 'sine', 0.12); },
    od_wave: (tone, noise) => { noise(1.3, 'lowpass', 700, 0.7); noise(0.9, 'highpass', 2600, 0.18); },
    od_aegis: (tone) => { tone(150, 300, 0.5, 'sawtooth', 0.06); tone(900, 1350, 0.4, 'sine', 0.04); },
    od_loom: (tone) => { for (const d of [0, 110, 220, 330]) setTimeout(() => tone(900, 880, 0.03, 'square', 0.035), d); },
    od_stone: (tone, noise) => { noise(0.45, 'lowpass', 500, 0.6); tone(200, 90, 0.35, 'triangle', 0.06); },
    od_yelp: (tone) => { tone(1100, 1700, 0.09, 'sine', 0.06); setTimeout(() => tone(1200, 1800, 0.09, 'sine', 0.06), 120); },
    od_axes: (tone) => { for (let i = 0; i < 6; i++) setTimeout(() => tone(1900 + i * 90, 1800 + i * 90, 0.04, 'triangle', 0.03), i * 28); },
    od_moan: (tone, noise) => { tone(220, 160, 1.0, 'sine', 0.05); tone(233, 170, 1.0, 'sine', 0.04); noise(0.8, 'lowpass', 400, 0.15); },
  });

  // ---------- battles ----------
  // Rows of the same unit, for crowds: from (x, z0) down to z1 in `n` steps, alternate ones staggered back by `dx`.
  const row = (x, z0, z1, n, dx) => Array.from({ length: n }, (_, i) => [x + (i % 2) * (dx || 0), Math.round(z0 + (z1 - z0) * (n > 1 ? i / (n - 1) : 0.5))]);
  Object.assign(EXTRA_PRESETS, {
    od_ship: { name: 'Odysseus and his companions', build: (L, t) => {
      put(L, 'od_odysseus', t, [[280, 200]]); put(L, 'od_elpenor', t, [[260, 420]]);
      put(L, 'od_crewman', t, [...row(150, 130, 430, 6, 30), ...row(220, 160, 400, 5, 0)]);
    } },
    od_cave: { name: 'Polyphemus in his cave', build: (L, t) => { put(L, 'od_polyphemus', t, [[300, 280]]); } },
    od_strait: { name: 'Odysseus\' last ship', build: (L, t) => {
      put(L, 'od_odysseus', t, [[360, 280]]);
      put(L, 'od_crewman', t, [...row(140, 50, 510, 11, 30), ...row(200, 70, 490, 10, 25), ...row(260, 90, 470, 9, 20)]);
    } },
    od_monsters: { name: 'The Sirens, Scylla and Charybdis', build: (L, t) => {
      put(L, 'od_siren', t, [[170, 150], [170, 410]]);
      put(L, 'od_scylla', t, [[470, 150]]); put(L, 'od_charybdis', t, [[480, 420]]);
    } },
    od_hall: { name: 'Odysseus comes home', build: (L, t) => {
      put(L, 'od_odysseus', t, [[380, 280]]); put(L, 'od_telemachus', t, [[300, 230]]); put(L, 'od_eumaeus', t, [[300, 330]]);
      put(L, 'od_athena', t, [[460, 280]]); put(L, 'od_penelope', t, [[560, 280]]);
    } },
    od_suitors: { name: 'The suitors', build: (L, t) => {
      put(L, 'od_antinous', t, [[260, 280]]);
      put(L, 'od_suitor', t, [...row(140, 60, 500, 12, 30), ...row(220, 80, 480, 10, 25), ...row(300, 120, 440, 7, 0)]);
    } },
  });
  Object.assign(EXTRA_SCENARIOS, {
    // On the Island of the Cyclops map when it's loaded (map_odyssey.js comes after this file), otherwise the desert.
    od_cyclops: { name: 'The Odyssey: In the Cave of the Cyclops', sides: ['od_ship', 'od_cave'], get map() { return MAPS.odcyclops ? 'odcyclops' : 'desert'; }, unlimited: true },
    od_scylla: { name: 'The Odyssey: Between Scylla and Charybdis', sides: ['od_strait', 'od_monsters'], map: 'meadow', unlimited: true },
    od_slaughter: { name: 'The Odyssey: The Slaughter of the Suitors', sides: ['od_hall', 'od_suitors'], map: 'odithaca', unlimited: true },
  });
})();
