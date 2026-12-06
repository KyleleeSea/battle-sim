'use strict';
// Star Wars: Jedi and Sith, scoundrels and bounty hunters, Ewoks, Jawas and Tuskens, droids, the Empire and the
// creatures of a galaxy far, far away. Simulation only; paint_starwars.js draws it all. Every name here starts sw_.

(() => {
  const BASE = { block: 0, weapon: 'none', anim: 0.6, tick: 'sw', onHurt: 'sw' };
  const U = (o, ...mix) => Object.assign({}, BASE, ...mix, o);
  const HUMAN = { human: true };
  const DROID = { sw_droid: true };
  const SABER = { weapon: 'sw_saber', style: 'chop', anim: 0.5 };
  // A Jedi's leap into the fight (Luke off the sail barge, Yoda bouncing off the walls).
  const JEDI_LEAP = { leap: true, leapMax: 300, leapFlight: 0.6, slam: 30, slamR: 40 };
  const RED = '#ff3b30', GREEN = '#5dff6a';

  // ---------- projectiles ----------
  Object.assign(PROJ, {
    sw_bolt: { speed: 1150, g: 0, r: 2, life: 1.3 },
    sw_bowcaster: { speed: 950, g: 0.05, r: 3, life: 1.2 },
    sw_ion: { speed: 820, g: 0, r: 4, life: 0.9 },
    sw_rock: { speed: 470, g: 1, r: 3, life: 5 },
    sw_log: { speed: 300, g: 0, r: 22, life: 2.3 },
    sw_saber: { speed: 560, g: 0, r: 7, life: 2.6 },
    sw_rocket: { speed: 620, g: 0.12, r: 3, life: 3 },
    sw_grenade: { speed: 460, g: 1, r: 3, life: 5 },
  });
  Object.assign(SPREAD, { sw_bolt: 0.01, sw_bowcaster: 0.02, sw_ion: 0.01, sw_rock: 0.06, sw_log: 0, sw_saber: 0, sw_rocket: 0.02, sw_grenade: 0.05 });

  // Droids, for Jawa ion blasters and the Gonk's battery: this galaxy's and a few from elsewhere.
  const isDroid = e => !!(e.t.sw_droid || e.key === 'robot' || e.key === 'minibot' || e.key === 'gpu');
  // Turns a projectile's velocity by a random angle: how well its shooter aims (stormtroopers famously don't).
  function scatter(p, a) {
    const h = Math.sqrt(p.vx * p.vx + p.vz * p.vz) || 1, yaw = RR(-a, a), c = dcos(yaw), s = dsin(yaw);
    const vx = p.vx * c - p.vz * s, vz = p.vx * s + p.vz * c;
    p.vx = vx; p.vz = vz; p.vy += RR(-a, a) * 0.5 * h;
  }

  // ---------- lightsabers: deflecting bolts, catching lightning ----------
  let inBolt = false;
  // Who is holding e with the Force right now (a stale mark from a caster who died or changed shape is cleared).
  const heldBy = e => {
    const b = e.sw_held;
    if (!b) return null;
    if (b.alive && (b.sw_choke === e || (b.sw_lift && b.sw_lift.includes(e)))) return b;
    e.sw_held = null;
    return null;
  };
  // Does e bat this shot away? Only facing it, on its feet, saber in hand (spinning blades cover every side).
  function deflects(e, W, from) {
    if (!e.alive || !e.t.deflect || e.stun > 0 || e.frozen > 0 || e.sw_thrown || e.daze > 0 || e.dance > 0 || e.grabbed || heldBy(e)) return false;
    const spin = e.sw_spinT > 0;
    if (!spin && from) { const dx = from.x - e.P.x, dz = from.z - e.P.z; if (dx * e.fx + dz * e.fz < 0) return false; }
    return R() < (spin ? 0.95 : e.t.deflect);
  }
  // Sends a bolt back from the blade: at whoever fired it if the Jedi is good enough, otherwise off somewhere.
  function aimBack(p, e, src) {
    const h = e.body.pts[J.RHAND];
    p.x = h.x; p.y = h.y; p.z = h.z;
    let tx = -p.vx, ty = 40, tz = -p.vz;
    if (src && src.alive) { const c = src.body.pts[J.CHEST]; tx = c.x - h.x; ty = c.y - h.y; tz = c.z - h.z; }
    const L = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1, sp = PROJ.sw_bolt.speed;
    p.vx = tx / L * sp; p.vy = ty / L * sp; p.vz = tz / L * sp;
    p.team = e.team; p.owner = e; p.hits = [e.id]; p.life = 1.2; p.stun = 0;
    p.aimed = false; p.acc = R() < (e.t.redirect || 0.5) ? 0.01 : 0.45;
  }
  function parried(e, W) {
    const h = e.body.pts[J.RHAND];
    sparks(W, h.x, h.y, h.z, 5);
    e.sw_parry = 0.25;
    SFX.play('sw_deflect');
  }
  const lightning = s => !!(s && (s.t.sw_lightning || (s.t.chain && s.t.style === 'cast')));
  HURT_HOOKS.sw = (e, dmg, from, W, src, flags) => {
    // A Droideka's deflector shield soaks up most of every hit until it collapses.
    if (e.t.sw_shield && !e.sw_rolling && e.sw_shieldHP > 0 && dmg > 0) {
      const a = Math.min(dmg * 0.85, e.sw_shieldHP);
      e.sw_shieldHP -= a; e.sw_shieldHit = 0.15;
      if (e.sw_shieldHP <= 0) { e.sw_shieldCd = e.t.sw_shieldCd || 7; callout(W, e, 'SHIELD DOWN', '#7fd6ff'); SFX.play('zap'); }
      return dmg - a;
    }
    if (inBolt || !src || src === e || e.stun > 0 || e.frozen > 0) return dmg;
    if (!from) {
      // Mace Windu and Yoda catch Force lightning on the blade (or the palm) and send it back.
      if (e.t.sw_catch && lightning(src) && src.alive && !(flags & BLAST) && R() < e.t.sw_catch) {
        const back = dmg * 0.8;
        later(W, 0.05, () => {
          if (!src.alive || !e.alive) return;
          W.bolts.push(boltPath(e.body.pts[J.RHAND], src.body.pts[J.CHEST]));
          hurt(src, back, 0, 60, 0, null, W, e);
        });
        e.sw_parry = 0.3;
        return dmg * 0.1;
      }
      return dmg;
    }
    // Other people's arrows and bullets: anything small and fast can be batted back as a bolt.
    if (!e.t.deflect || (flags & BLAST)) return dmg;
    const ox = from.x - src.P.x, oz = from.z - src.P.z;
    if (ox * ox + oz * oz < 55 * 55) return dmg;   // a blow from close by: parrying that is t.block's job
    const P0 = PROJ[src.t.proj || DEFAULT_PROJ[src.t.style]];
    if (!P0 || P0.r > 4.5 || P0.speed < 600 || !deflects(e, W, from)) return dmg;
    if (src.alive) {
      const p = spawnProj(W, 'sw_bolt', e.body.pts[J.RHAND], { x: -e.fx, y: 0, z: -e.fz }, e);
      aimBack(p, e, src);
      p.dmg = dmg * 0.8; p.knock = 100; p.color = '#ffd27a';
    }
    parried(e, W);
    return 0;
  };
  function boltHit(p, e, W, nx, ny, nz, from) {
    if (deflects(e, W, from)) { aimBack(p, e, p.owner); p.dmg *= 0.85; parried(e, W); return true; }
    inBolt = true;
    const r = hurt(e, p.dmg * RR(0.85, 1.15), nx * p.knock, 30 + Math.abs(ny) * p.knock, nz * p.knock, from, W, p.owner, p.flags || 0);
    inBolt = false;
    if (r === DODGED) return false;
    if (p.stun && e.alive && r === HIT && !e.t.steadfast && !e.t.colossal) { e.stun = Math.max(e.stun, p.stun); e.act = 'idle'; }
    sparks(W, p.x, p.y, p.z, 3);
    p.dead = true;
    return true;
  }
  // Blaster bolts take their colour and accuracy from whoever fired them, on the first frame of flight.
  function boltTick(p) {
    if (p.aimed) return;
    p.aimed = true;
    const o = p.owner;
    if (!p.color) p.color = (o && o.t.sw_bolt) || RED;
    const a = p.acc != null ? p.acc : o && o.t.sw_acc;
    if (a) scatter(p, a);
    if (p.kind === 'sw_bolt') SFX.play('sw_blaster');
  }
  PROJ_HOOKS.sw_bolt = {
    tick: boltTick,
    hit: boltHit,
    ground(p, W, y) { p.dead = true; puff(W, p.x, y + 1, p.z, 2, '#3a3036', 25, 3); },
  };
  // Chewbacca's bowcaster: a quarrel of energy that hits like a cannon and bowls over whoever's beside the target.
  PROJ_HOOKS.sw_bowcaster = {
    tick: boltTick,
    hit(p, e, W, nx, ny, nz, from) {
      if (deflects(e, W, from)) { aimBack(p, e, p.owner); parried(e, W); return true; }
      inBolt = true;
      const r = hurt(e, p.dmg * RR(0.9, 1.1), nx * p.knock, p.knock * 0.45, nz * p.knock, from, W, p.owner);
      inBolt = false;
      if (r === DODGED) return false;
      for (const o of W.units) {
        if (o === e || !o.alive || o.team === p.team || o.burrow) continue;
        const dx = o.P.x - p.x, dz = o.P.z - p.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
        if (d < 30 + o.r) hurt(o, p.dmg * 0.4, dx / d * p.knock * 0.6, p.knock * 0.3, dz / d * p.knock * 0.6, null, W, p.owner);
      }
      sparks(W, p.x, p.y, p.z, 8);
      SFX.play('thud');
      p.dead = true;
      return true;
    },
    ground(p, W, y) { p.dead = true; puff(W, p.x, y + 2, p.z, 4, '#cdbb98', 50, 4); },
  };
  // Jawa ion blasters: a droid drops in a shower of sparks; anyone else just tingles.
  PROJ_HOOKS.sw_ion = {
    tick: boltTick,
    hit(p, e, W, nx, ny, nz, from) {
      const droid = isDroid(e);
      const r = hurt(e, p.dmg * (droid ? 3 : 1), nx * p.knock, 20, nz * p.knock, from, W, p.owner);
      if (r === DODGED) return false;
      if (e.alive && r === HIT && droid) { e.stun = Math.max(e.stun, 1.8); e.act = 'idle'; }
      if (droid && e.t.sw_shield) { e.sw_shieldHP = 0; e.sw_shieldCd = Math.max(e.sw_shieldCd || 0, 4); }
      glowBits(W, p.x, p.y, p.z, droid ? 12 : 4, ['#7fd6ff', '#e0f6ff'], 60, 2.5);
      if (droid) SFX.play('zap');
      p.dead = true;
      return true;
    },
    ground(p, W, y) { p.dead = true; glowBits(W, p.x, y + 2, p.z, 3, ['#7fd6ff'], 30, 2); },
  };
  // Ewok rocks: small, but they come in handfuls.
  PROJ_HOOKS.sw_rock = {
    hit(p, e, W, nx, ny, nz, from) {
      const r = hurt(e, p.dmg, nx * p.knock, 60, nz * p.knock, from, W, p.owner);
      if (r === DODGED) return false;
      p.dead = true;
      SFX.play('thunk');
      return true;
    },
    ground(p, W, y) { p.dead = true; puff(W, p.x, y + 1, p.z, 2, '#a89a84', 30, 3); },
  };
  // The Ewoks' log trap: a log rolls the width of the field and flattens everyone in its way. Walkers most of all.
  PROJ_HOOKS.sw_log = {
    tick(p) { p.y = groundH(p.x, p.z) + p.r * 0.7; p.vy = 0; },
    hit(p, e, W, nx, ny, nz) {
      const walker = e.t.sw_walker;
      hurt(e, p.dmg * (walker ? 3 : 1), nx * p.knock * 0.3, p.knock * 0.5, nz * p.knock, null, W, p.owner);
      if (e.alive && !e.t.colossal) { e.stun = Math.max(e.stun, walker ? 2.6 : 1.2); e.act = 'idle'; }
      SFX.play('thud');
      return false;
    },
    ground() {},
    wall(p) { p.dead = true; return true; },
  };
  // A thrown lightsaber: out to the target, cutting everyone on the way, then back to its owner's hand.
  PROJ_HOOKS.sw_saber = {
    tick(p) {
      const o = p.owner;
      if (!o || !o.alive) { p.dead = true; if (o) o.sw_thrown = false; return; }
      p.age = (p.age || 0) + DT;
      if (!p.back && p.age > p.out) { p.back = true; p.hits = []; }
      if (!p.back) return;
      const h = o.body.pts[J.RHAND], dx = h.x - p.x, dy = h.y - p.y, dz = h.z - p.z, L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      if (L < 20) { p.dead = true; o.sw_thrown = false; return; }
      const sp = PROJ.sw_saber.speed * 1.15;
      p.vx = dx / L * sp; p.vy = dy / L * sp; p.vz = dz / L * sp;
    },
    hit(p, e, W, nx, ny, nz) {
      hurt(e, p.dmg, nx * p.knock, p.knock * 0.3, nz * p.knock, null, W, p.owner);
      sparks(W, p.x, p.y, p.z, 4);
      SFX.play('sw_hit');
      return false;
    },
    ground(p, W, y) { p.y = y + p.r; if (p.vy < 0) p.vy = 0; },
    wall() { return true; },
  };
  const boom = R0 => ({
    hit(p, e, W) { p.dead = true; explode(W, p.x, p.y, p.z, p.dmg, p.knock, p.R0 || R0, p.owner, 0, true); return true; },
    ground(p, W, y) { p.dead = true; explode(W, p.x, y, p.z, p.dmg, p.knock, p.R0 || R0, p.owner, 0, true); },
  });
  PROJ_HOOKS.sw_grenade = boom(52);
  PROJ_HOOKS.sw_rocket = Object.assign(boom(48), { tick(p, W) { flame(W, p.x, p.y, p.z); } });

  // ---------- ongoing effects ----------
  TICKS.sw = (u, W, active, T) => {
    if (u.sw_thrown && (u.sw_thrownT -= DT) <= 0) u.sw_thrown = false;
    if (u.sw_parry > 0) u.sw_parry -= DT;
    if (u.sw_shieldHit > 0) u.sw_shieldHit -= DT;
    if (u.sw_jetT > 0) u.sw_jetT -= DT;
    if (u.sw_escapeCd > 0) u.sw_escapeCd -= DT;
    if (!active || !u.alive) return;
    if (u.grabbed && u.t.deflect) cutFree(u, W);
    // A support with nobody left to support (Grogu, the Gonk) goes to meet the enemy instead of waiting forever.
    if (u.t.support && (!u.target || !u.target.alive) && !nearestAlly(u, W.units)) { u.target = nearestEnemy(u, W.units); u.retarget = 1; }
    if (u.t.saber) {
      if (u.act === 'attack' && !u.sw_swung) { u.sw_swung = true; SFX.play('sw_swing'); } else if (u.act !== 'attack') u.sw_swung = false;
    }
    if (u.t.sw_shield) shieldTick(u, W, T);
    if (u.sw_spinT > 0) spinTick(u, W);
    if (u.sw_choke) chokeTick(u, W);
    if (u.sw_lift) liftTick(u, W);
    if (u.sw_flameT > 0) flameTick(u, W);
    if (u.sw_stormT > 0) stormTick(u, W);
  };
  // A Jedi (or Sith) grabbed by a monster slashes its hand and drops free: usually, and not twice in quick succession.
  function cutFree(u, W) {
    if (u.sw_escapeCd > 0) return;
    if (u.sw_struggle == null) { u.sw_struggle = 0.3; return; }
    if ((u.sw_struggle -= DT) > 0) return;
    u.sw_struggle = null; u.sw_escapeCd = 2.2;
    const g = u.grabbed;
    if (R() > 0.8) return;
    if (g.held === u) dropVictim(g);
    u.grabbed = null;
    hurt(g, 60, 0, 0, 0, null, W, u, PIERCE);
    for (const q of u.body.pts) addVel(q, -g.fx * 160, 120, -g.fz * 160);
    u.stun = Math.min(u.stun, 0.2);
    const h = u.body.pts[J.RHAND];
    sparks(W, h.x, h.y, h.z, 10);
    SFX.play('sw_hit');
  }
  // Droidekas roll in as a wheel, unfold in range, and put up their shield; it comes back a while after it fails.
  function shieldTick(u, W, T) {
    if (u.sw_rolling) {
      if (!T || !T.alive) return;
      const dx = T.P.x - u.P.x, dz = T.P.z - u.P.z;
      if (dx * dx + dz * dz > (u.t.range + 30) ** 2) return;
      u.sw_rolling = false; u.buff = 0; u.cdT = Math.max(u.cdT, 0.8);
      u.sw_shieldHP = u.t.sw_shield;
      SFX.play('sw_unfold');
      return;
    }
    if (u.sw_shieldCd > 0 && (u.sw_shieldCd -= DT) <= 0) { u.sw_shieldHP = u.t.sw_shield; SFX.play('sw_unfold'); }
  }
  // Spinning blades (Grievous's four sabers, Maul's double blade): everything close is cut, from every side.
  function spinTick(u, W) {
    u.sw_spinT -= DT;
    if ((u.sw_spinTick = (u.sw_spinTick || 0) - DT) > 0) return;
    u.sw_spinTick = 0.2;
    const R0 = (u.t.reach || 36) * 1.15;
    for (const e of enemiesNear(u, W, u.P.x, u.P.z, R0)) {
      if (Math.abs(e.P.y - u.P.y) > 60 * Math.max(1, e.S)) continue;
      const dx = e.P.x - u.P.x, dz = e.P.z - u.P.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
      hurt(e, u.sw_spinDmg, dx / d * 220, 90, dz / d * 220, u.P, W, u);
    }
    SFX.play('sw_swing');
  }
  // Raises a limp body toward a height above the ground and holds it there.
  function raise(v, h) {
    const g = groundH(v.P.x, v.P.z), c = v.body.pts[J.CHEST];
    const goal = g + (BONES.thigh + BONES.shin + BONES.torso) * v.S + h;
    const dy = clamp((goal - c.y) * 0.12, -4, 6);
    for (const p of v.body.pts) {
      const vy = p.y - p.py;
      p.y += dy; p.py = p.y - vy * 0.6;
      p.px = p.x - (p.x - p.px) * 0.8; p.pz = p.z - (p.z - p.pz) * 0.8;
    }
  }
  // The Force choke: up off the ground, a little damage at a time, then dropped.
  function chokeTick(u, W) {
    const v = u.sw_choke;
    if (!v.alive || u.stun > 0 || (u.sw_chokeT -= DT) <= 0 || v.grabbed || v.frozen > 0) { releaseChoke(u); return; }
    v.stun = Math.max(v.stun, 0.25); v.act = 'idle'; v.casting = 0;
    if (u.sw_chokeLift) raise(v, 22);
    if ((u.sw_chokeTick -= DT) <= 0) { u.sw_chokeTick = 0.3; hurt(v, u.sw_chokeDmg, 0, 0, 0, null, W, u, PIERCE); }
  }
  function releaseChoke(u) {
    const v = u.sw_choke;
    u.sw_choke = null;
    if (u.casting > 0 && u.castSk && u.castSk.id === 'sw_choke') u.casting = 0.05;
    if (v && v.sw_held === u) { v.sw_held = null; if (v.alive) v.stun = Math.max(v.stun, 0.6); }
  }
  // Yoda's lift: a handful of enemies float up, then get flung away.
  function liftTick(u, W) {
    const list = u.sw_lift;
    if ((u.sw_liftT -= DT) > 0 && u.stun <= 0) {
      for (const v of list) if (v.alive && v.sw_held === u) { v.stun = Math.max(v.stun, 0.25); v.act = 'idle'; raise(v, 55); }
      return;
    }
    for (const v of list) {
      if (v.sw_held !== u) continue;
      v.sw_held = null;
      if (!v.alive) continue;
      const dx = v.P.x - u.P.x, dz = v.P.z - u.P.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
      hurt(v, u.sw_liftDmg, dx / d * 650, 150, dz / d * 650, null, W, u);
    }
    u.sw_lift = null;
    SFX.play('sw_push');
  }
  // Boba Fett's flamethrower: a short cone of fire from the gauntlet.
  function flameTick(u, W) {
    u.sw_flameT -= DT;
    if ((u.sw_flameTick = (u.sw_flameTick || 0) - DT) > 0) return;
    u.sw_flameTick = 0.1;
    for (const e of enemiesNear(u, W, u.P.x, u.P.z, 100)) {
      const dx = e.P.x - u.P.x, dz = e.P.z - u.P.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
      if ((dx * u.fx + dz * u.fz) / d < 0.6) continue;
      hurt(e, u.sw_flameDps * 0.1, u.fx * 40, 10, u.fz * 40, null, W, u);
    }
    const h = u.body.pts[J.LHAND];
    for (let i = 0; i < 3; i++) W.parts.push({ kind: 'fire', x: h.x, y: h.y, z: h.z, vx: u.fx * rand(160, 280) + rand(-40, 40), vy: rand(-20, 40), vz: u.fz * rand(160, 280) + rand(-40, 40), life: rand(0.3, 0.5), max: 0.5, size: rand(4, 8) });
    SFX.play('sw_flame');
  }
  // UNLIMITED POWER: lightning from both hands into everyone in front, for as long as it lasts.
  function stormTick(u, W) {
    u.sw_stormT -= DT;
    if ((u.sw_stormTick = (u.sw_stormTick || 0) - DT) > 0) return;
    u.sw_stormTick = 0.15;
    const a = u.body.pts[J.LHAND], b = u.body.pts[J.RHAND], from = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
    let n = 0;
    for (const e of enemiesNear(u, W, u.P.x, u.P.z, u.sw_stormR)) {
      const dx = e.P.x - u.P.x, dz = e.P.z - u.P.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
      if ((dx * u.fx + dz * u.fz) / d < 0.4 || n >= 6) continue;
      n++;
      W.bolts.push(boltPath(from, e.body.pts[J.CHEST]));
      hurt(e, u.sw_stormDps * 0.15, dx / d * 120, 60, dz / d * 120, null, W, u);
      if (e.alive && !e.t.steadfast && !e.t.colossal && !e.t.sw_catch) { e.stun = Math.max(e.stun, 0.2); e.act = 'idle'; }
    }
    SFX.play('sw_lightning');
  }

  // ---------- abilities ----------
  const dist = (a, b) => Math.sqrt((a.P.x - b.P.x) ** 2 + (a.P.z - b.P.z) ** 2);
  // Some lines depend on who's listening: s.vs = { unitKey: 'line' }.
  function say(u, W, T, s) {
    let line = s.say;
    if (s.vs && T && s.vs[T.key] && !u.sw_saidVs) { line = s.vs[T.key]; u.sw_saidVs = true; }   // the special line only once
    if (line) callout(W, u, line, s.color);
  }
  // Force push: everyone in a cone in front is thrown back.
  SKILLS.sw_push = {
    cast(u, W, T, d, s) {
      later(W, s.delay || 0.2, () => {
        if (!u.alive) return;
        const R0 = s.r || 140;
        for (const e of enemiesNear(u, W, u.P.x, u.P.z, R0)) {
          const dx = e.P.x - u.P.x, dz = e.P.z - u.P.z, dd = Math.sqrt(dx * dx + dz * dz) || 1;
          if ((dx * u.fx + dz * u.fz) / dd < 0.35) continue;
          const f = 1 - dd / (R0 + e.r) * 0.5, k = (s.knock || 800) * f;
          hurt(e, (s.dmg || 10) * f, dx / dd * k, k * 0.45, dz / dd * k, null, W, u);
        }
        if (W.fx) W.fx.push({ kind: 'sw_push', x: u.P.x, y: u.body.pts[J.CHEST].y, z: u.P.z, fx: u.fx, fz: u.fz, r: R0, life: 0.45, max: 0.45 });
        SFX.play('sw_push');
      });
    },
  };
  // Vader's choke. Too big to lift, and it's just a squeeze.
  SKILLS.sw_choke = {
    when: (u, W, T) => !heldBy(T) && !T.grabbed && !(T.frozen > 0) && !T.t.colossal && !u.sw_choke,
    cast(u, W, T, d, s) {
      u.sw_choke = T; u.sw_chokeT = s.dur || 2; u.sw_chokeDmg = s.dmg || 20; u.sw_chokeTick = 0.3; u.sw_chokeLift = T.mass <= 4;
      T.sw_held = u; T.act = 'idle'; T.casting = 0;
      if (T.held) dropVictim(T);
      SFX.play('sw_choke');
    },
  };
  SKILLS.sw_lift = {
    cast(u, W, T, d, s) {
      const list = enemiesNear(u, W, T.P.x, T.P.z, s.r || 100).filter(e => !heldBy(e) && !e.grabbed && !(e.frozen > 0) && !e.t.colossal && e.mass <= 6).slice(0, s.n || 4);
      for (const e of list) { e.sw_held = u; e.act = 'idle'; e.casting = 0; if (e.held) dropVictim(e); }
      u.sw_lift = list; u.sw_liftT = s.dur || 1.3; u.sw_liftDmg = s.dmg || 40;
      SFX.play('sw_choke');
    },
  };
  SKILLS.sw_throw = {
    when: u => !u.sw_thrown,
    cast(u, W, T, d, s) {
      later(W, 0.2, () => {
        if (!u.alive || !T.alive || u.sw_thrown) return;
        const h = u.body.pts[J.RHAND], tc = T.body.pts[J.CHEST], dd = dist(u, T);
        const p = spawnProj(W, 'sw_saber', h, aim(h, tc, PROJ.sw_saber.speed, 0, false), u);
        p.dmg = s.dmg; p.knock = s.knock || 250; p.out = clamp(dd / PROJ.sw_saber.speed, 0.25, 0.75);
        u.sw_thrown = true; u.sw_thrownT = 2.6;
        u.cdT = Math.max(u.cdT, p.out * 2 + 0.2);
        SFX.play('sw_ignite');
      });
    },
  };
  SKILLS.sw_whirl = {
    cast(u, W, T, d, s) {
      u.sw_spinT = s.dur || 1.2; u.sw_spinDmg = s.dmg || 20; u.sw_spinTick = 0.1;
      say(u, W, T, s);
      SFX.play('sw_ignite');
    },
  };
  // A burst of the Force or a moment of resolve: hits harder, moves faster, shrugs off blows, maybe heals.
  SKILLS.sw_buff = {
    cast(u, W, T, d, s) {
      if (s.buff) u.buff = Math.max(u.buff, s.buff);
      if (s.insp) u.inspired = Math.max(u.inspired, s.insp);
      if (s.ward) u.ward = Math.max(u.ward, s.ward);
      if (s.heal) u.hp = Math.min(u.t.hp, u.hp + u.t.hp * s.heal);
      if (s.allyInsp || s.allyWard) for (const a of alliesNear(u, W, u.P.x, u.P.z, s.r || 300)) {
        if (s.allyInsp) a.inspired = Math.max(a.inspired, s.allyInsp);
        if (s.allyWard) a.ward = Math.max(a.ward, s.allyWard);
      }
      // Obi-Wan takes the high ground: a backflip up and away first.
      if (s.hop) for (const q of u.body.pts) addVel(q, -u.fx * s.hop, s.hop * 1.4, -u.fz * s.hop);
      if (s.daze && T && T.alive) { T.daze = Math.max(T.daze, s.daze); T.act = 'idle'; if (s.reply) later(W, 0.9, () => { if (T.alive) callout(W, T, s.reply, '#ffffff'); }); }
      const c = u.body.pts[J.CHEST];
      glowBits(W, c.x, c.y + 6, c.z, 12, [s.glow || '#9fd8ff', '#ffffff'], 60, 3);
      SFX.play(s.sound || 'chime');
    },
  };
  // "Hello there!" (and if Grievous is about, he answers).
  SKILLS.sw_hello = {
    cast(u, W, T, d, s) {
      for (const a of alliesNear(u, W, u.P.x, u.P.z, s.r || 300)) a.inspired = Math.max(a.inspired, s.insp || 3);
      const g = W.units.find(e => e.alive && e.team !== u.team && e.key === 'sw_grievous' && dist(u, e) < 900);
      if (g) later(W, 1.2, () => { if (g.alive) callout(W, g, 'GENERAL KENOBI!', '#e8e2d0'); });
    },
  };
  // A one-off shot (or a short burst) of some special kind: quick draws, stun bolts, rockets, grenades, rifle shots.
  SKILLS.sw_shoot = {
    cast(u, W, T, d, s) {
      const n = s.n || 1;
      for (let i = 0; i < n; i++) later(W, (s.delay != null ? s.delay : 0.15) + i * (s.gap || 0.1), () => {
        if (!u.alive || !T.alive) return;
        const kind = s.proj || 'sw_bolt', P0 = PROJ[kind], h = u.body.pts[s.hand === 'r' ? J.RHAND : J.LHAND];
        const from = { x: h.x, y: h.y + (s.up || 0), z: h.z };
        const v = s.lob ? aim(from, { x: T.P.x + RR(-s.spread || 0, s.spread || 0), y: T.P.y, z: T.P.z + RR(-s.spread || 0, s.spread || 0) }, P0.speed, GRAV * P0.g, !!s.high)
          : lead(u, T, P0.speed, GRAV * P0.g, false);
        const p = spawnProj(W, kind, from, jitter(v, SPREAD[kind] || 0), u);
        p.dmg = s.dmg; p.knock = s.knock != null ? s.knock : u.t.knock;
        if (s.stun) p.stun = s.stun;
        if (s.tint) p.color = s.tint;
        if (s.acc != null) p.acc = s.acc;
        if (s.R0) p.R0 = s.R0;
        SFX.play(s.sound || (kind === 'sw_bolt' ? 'pew' : 'whoosh'));
      });
    },
  };
  // A roar: enemies close by flinch; friends take heart.
  SKILLS.sw_roar = {
    cast(u, W, T, d, s) {
      for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 140)) if (!e.t.steadfast && !e.t.colossal) { e.stun = Math.max(e.stun, s.dur || 0.7); e.act = 'idle'; }
      if (s.allyInsp) for (const a of alliesNear(u, W, u.P.x, u.P.z, s.r || 140)) a.inspired = Math.max(a.inspired, s.allyInsp);
      W.flashes.push({ x: u.P.x, y: 6, z: u.P.z, life: 0.35, max: 0.35, r: s.r || 140 });
      W.shake = Math.max(W.shake, s.shake || 4);
      SFX.play(s.sound || 'sw_roar');
    },
  };
  // Chewbacca pulls someone's arms out of their sockets: lifted, shaken and thrown.
  SKILLS.sw_armrip = {
    cast(u, W, T, d, s) {
      later(W, 0.3, () => {
        if (!u.alive || !T.alive || dist(u, T) > (u.t.reach || 40) * 1.6 + T.r + 30) return;
        if (T.mass > 4 || T.t.colossal) { hurt(T, s.dmg, u.fx * 400, 200, u.fz * 400, u.P, W, u); SFX.play('thud'); return; }
        for (const q of T.body.pts) addVel(q, u.fx * 420 + RR(-60, 60), 480, u.fz * 420 + RR(-60, 60));
        hurt(T, s.dmg, 0, 0, 0, null, W, u);
        if (T.alive) { T.stun = Math.max(T.stun, 1.5); T.act = 'idle'; }
        SFX.play('sw_roar');
      });
    },
  };
  // Claws (the Wampa): three swipes at whatever's in front.
  SKILLS.sw_claws = {
    cast(u, W, T, d, s) {
      for (let i = 0; i < 3; i++) later(W, 0.12 + i * 0.14, () => {
        if (!u.alive) return;
        const R0 = 14 * u.S + 14;
        for (const e of enemiesNear(u, W, u.P.x + u.fx * R0, u.P.z + u.fz * R0, R0)) hurt(e, s.dmg, u.fx * 260, 120, u.fz * 260, u.P, W, u);
        SFX.play('hit');
      });
    },
  };
  // An AT-ST's kick: the leg comes forward and everyone in front goes flying.
  SKILLS.sw_kick = {
    cast(u, W, T, d, s) {
      later(W, 0.25, () => {
        if (!u.alive) return;
        const R0 = 16 * u.S;
        for (const e of enemiesNear(u, W, u.P.x + u.fx * R0, u.P.z + u.fz * R0, R0)) {
          const k = s.knock || 700;
          hurt(e, s.dmg, u.fx * k, k * 0.6, u.fz * k, u.P, W, u);
        }
        W.shake = Math.max(W.shake, 4);
        SFX.play('thud');
      });
    },
  };
  SKILLS.sw_storm = {
    cast(u, W, T, d, s) { u.sw_stormT = s.dur || 1.8; u.sw_stormTick = 0; u.sw_stormDps = s.dps || 60; u.sw_stormR = s.r || 260; SFX.play('sw_lightning'); },
  };
  // Force lightning from the fingertips, jumping from one enemy to the next.
  SKILLS.sw_zap = {
    cast(u, W, T, d, s) {
      later(W, 0.15, () => {
        if (!u.alive || !T.alive) return;
        const b = u.body.pts[J.RHAND];
        let from = { x: b.x, y: b.y, z: b.z }, cur = T;
        const struck = [];
        for (let i = 0; i < (s.chain || 3) && cur; i++) {
          struck.push(cur.id);
          const c = cur.body.pts[J.CHEST];
          W.bolts.push(boltPath(from, c));
          const dx = c.x - from.x, dz = c.z - from.z, dd = Math.sqrt(dx * dx + dz * dz) || 1, k = (s.knock || 200) * (1 - i * 0.2);
          hurt(cur, s.dmg * (1 - i * 0.25), dx / dd * k, k * 0.4, dz / dd * k, null, W, u);
          from = { x: c.x, y: c.y, z: c.z };
          let next = null, bd = 130 * 130;
          for (const e of W.units) {
            if (!e.alive || e.team === u.team || e.burrow || struck.includes(e.id)) continue;
            const ex = e.P.x - c.x, ez = e.P.z - c.z, d2 = ex * ex + ez * ez;
            if (d2 < bd) { bd = d2; next = e; }
          }
          cur = next;
        }
        SFX.play('sw_lightning');
      });
    },
  };
  // Boba Fett: flamethrower up close, and the jetpack to get away from anyone who gets too close.
  SKILLS.sw_flame = {
    cast(u, W, T, d, s) { u.sw_flameT = s.dur || 1.2; u.sw_flameDps = s.dps || 60; u.sw_flameTick = 0; },
  };
  SKILLS.sw_jet = {
    cast(u, W, T, d, s) {
      const k = s.k || 240;
      for (const q of u.body.pts) addVel(q, -u.fx * k + RR(-60, 60), k * 2.1, -u.fz * k + RR(-60, 60));
      u.sw_jetT = 1.1;
      SFX.play('sw_jet');
    },
  };
  // Grievous, when it's going badly: "Time to abandon ship." (He runs, and comes back.)
  SKILLS.sw_flee = {
    cast(u, W, T, d, s) { u.flee = s.dur || 3; u.act = 'idle'; SFX.play('whoosh'); },
  };
  // Throws (or launches) a few of something at the target: rocks, grenades.
  SKILLS.sw_lob = {
    cast(u, W, T, d, s) {
      for (let i = 0; i < (s.n || 1); i++) later(W, (s.delay || 0.25) + 0.12 * i, () => {
        if (!u.alive || !T.alive) return;
        const h = u.body.pts[s.hand === 'l' ? J.LHAND : J.RHAND], from = { x: h.x, y: h.y + 4 * u.S, z: h.z };
        const to = { x: T.P.x + RR(-s.spread || 0, s.spread || 0), y: T.P.y, z: T.P.z + RR(-s.spread || 0, s.spread || 0) };
        const P0 = PROJ[s.proj];
        const p = spawnProj(W, s.proj, from, aim(from, to, P0.speed, GRAV * P0.g, !!s.high), u);
        p.dmg = s.dmg; p.knock = s.knock || 200;
        SFX.play('whoosh');
      });
    },
  };
  // Jawas: "Utinni!" Every Jawa nearby fires an ion bolt at the same droid.
  SKILLS.sw_utinni = {
    when: (u, W, T) => isDroid(T),
    cast(u, W, T, d, s) {
      for (const a of [u, ...alliesNear(u, W, u.P.x, u.P.z, 160).filter(a => a.key === u.key && a.act !== 'attack').slice(0, 5)]) {
        later(W, 0.1 + R() * 0.2, () => {
          if (!a.alive || !T.alive) return;
          const h = a.body.pts[J.LHAND];
          const p = spawnProj(W, 'sw_ion', h, lead(a, T, PROJ.sw_ion.speed, 0, false), a);
          p.dmg = s.dmg || 8; p.knock = 40;
        });
        a.cdT = Math.max(a.cdT, 1.2);
        if (a !== u && a.skT) { const i = a.t.skills.findIndex(k => k.id === 'sw_utinni'); if (i >= 0) a.skT[i] = Math.max(a.skT[i], s.cd); }
      }
    },
  };
  // Wicket's horn: more Ewoks out of the trees.
  SKILLS.sw_horn = {
    when: (u, W, T, d, s) => W.units.filter(e => e.alive && e.owner === u).length < (s.max || 6),
    cast(u, W, T, d, s) {
      for (let i = 0; i < (s.n || 3); i++) spawnUnit(W, s.unit || 'sw_ewok', u.P.x - u.fx * 40 + RR(-30, 30), clamp(u.P.z + RR(-70, 70), 20, FIELD_Z - 20), u);
      SFX.play('sw_horn');
    },
  };
  // The log trap: logs roll in from both edges of the field, right through the enemy.
  SKILLS.sw_logs = {
    cast(u, W, T, d, s) {
      const tx = T.P.x;
      for (let i = 0; i < (s.n || 2); i++) later(W, 0.5 + i * 0.6, () => {
        if (!u.alive) return;
        const top = i % 2 === 0, z0 = top ? -10 : FIELD_Z + 10, x = clamp(tx + RR(-40, 40), -FIELD_X + 20, FIELD_X - 20);
        const p = spawnProj(W, 'sw_log', { x, y: groundH(x, z0) + 15, z: z0 }, { x: 0, y: 0, z: (top ? 1 : -1) * PROJ.sw_log.speed }, u);
        p.dmg = s.dmg; p.knock = s.knock || 600;
        SFX.play('sw_logs');
      });
    },
  };
  // Tuskens: the war cry, gaderffii raised high.
  SKILLS.sw_cry = {
    cast(u, W, T, d, s) {
      for (const a of alliesNear(u, W, u.P.x, u.P.z, s.r || 220)) if (a.key === u.key) a.inspired = Math.max(a.inspired, s.insp || 5);
      u.inspired = Math.max(u.inspired, s.insp || 5);
      for (const e of enemiesNear(u, W, u.P.x, u.P.z, 120)) if (!e.t.steadfast && !e.t.colossal) { e.daze = Math.max(e.daze, 0.8); e.act = 'idle'; }
      SFX.play('sw_tusken');
    },
  };
  // Salacious Crumb's cackle: whoever he's tormenting can't think about anything else for a moment.
  SKILLS.sw_cackle = {
    cast(u, W, T, d, s) {
      if (!T.t.steadfast && !T.t.colossal) { T.daze = Math.max(T.daze, s.dur || 1.2); T.act = 'idle'; }
      SFX.play('sw_cackle');
    },
  };
  // The Gonk droid: a walking battery. Droids nearby get a full charge; everyone else a little.
  SKILLS.sw_recharge = {
    cast(u, W, T, d, s) {
      for (const a of [u, ...alliesNear(u, W, u.P.x, u.P.z, s.r || 170)]) {
        if (a.hp >= a.t.hp) continue;
        a.hp = Math.min(a.t.hp, a.hp + (isDroid(a) ? s.droid || 45 : s.heal || 15));
        const c = a.body.pts[J.CHEST];
        glowBits(W, c.x, c.y, c.z, 3, ['#ffe14a', '#ffffff'], 30, 2.2);
      }
      W.flashes.push({ x: u.P.x, y: 4, z: u.P.z, life: 0.4, max: 0.4, r: s.r || 170, heal: true });
      SFX.play('sw_gonk');
    },
  };
  // Grogu holds the biggest thing around in mid-air with the Force (the Mudhorn, say), then needs a nap.
  function holdTarget(u, W) {
    let best = null, bc = -1;
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.burrow || e.frozen > 0 || heldBy(e) || e.grabbed || e.hidden) continue;
      if (dist(u, e) > 300) continue;
      const v = e.t.cost + e.mass * 50;
      if (v > bc) { bc = v; best = e; }
    }
    return best && best.t.cost >= 200 ? best : null;
  }
  SKILLS.sw_hold = {
    when: (u, W) => !!holdTarget(u, W),
    cast(u, W, T, d, s) {
      const e = holdTarget(u, W), dur = s.dur || 3;
      u.casting = 0.4 + dur;
      u.daze = Math.max(u.daze, 0.4 + dur + (s.nap || 4));
      later(W, 0.4, () => {
        if (!u.alive || !e.alive) { u.daze = Math.min(u.daze, 0.5); return; }
        for (const p of e.body.pts) { p.y += 14; p.py += 14; }
        e.frozen = Math.max(e.frozen, dur); e.act = 'idle'; e.casting = 0;
        if (W.fx) W.fx.push({ kind: 'sw_hold', T: e, u, life: dur, max: dur });
        SFX.play('sw_choke');
      });
      later(W, 0.4 + dur, () => { if (u.alive && u.daze > 0) callout(W, u, 'ZZZ...', '#cfe6ff'); });
    },
  };
  SKILLS.sw_gheal = {
    when: (u, W) => alliesNear(u, W, u.P.x, u.P.z, 220).some(a => a.hp < a.t.hp * 0.5),
    cast(u, W, T, d, s) {
      const a = alliesNear(u, W, u.P.x, u.P.z, 220).filter(a => a.hp < a.t.hp * 0.5).sort((p, q) => p.hp / p.t.hp - q.hp / q.t.hp)[0];
      a.hp = Math.min(a.t.hp, a.hp + Math.min(250, a.t.hp * (s.heal || 0.35)));
      const c = a.body.pts[J.CHEST];
      glowBits(W, c.x, c.y, c.z, 14, ['#9be8a0', '#ffffff'], 60, 3);
      u.daze = Math.max(u.daze, s.lock + (s.nap || 2.5));
      later(W, s.lock, () => { if (u.alive && u.daze > 0) callout(W, u, 'ZZZ...', '#cfe6ff'); });
      SFX.play('chime');
    },
  };
  // Admiral Ackbar: "It's a trap!" Everyone nearby braces for it.
  SKILLS.sw_trap = {
    when: (u, W) => enemiesNear(u, W, u.P.x, u.P.z, 420).length >= 3,
    cast(u, W, T, d, s) {
      for (const a of [u, ...alliesNear(u, W, u.P.x, u.P.z, s.r || 450)]) { a.ward = Math.max(a.ward, s.ward || 5); a.inspired = Math.max(a.inspired, s.insp || 3); }
      W.flashes.push({ x: u.P.x, y: 4, z: u.P.z, life: 0.5, max: 0.5, r: 160, heal: true });
      SFX.play('sw_alarm');
    },
  };
  // "Concentrate all fire!" An X-wing strafes the target's position, and every gun nearby turns on it.
  SKILLS.sw_strafe = {
    cast(u, W, T, d, s) {
      const dx = (T.P.x - u.P.x) / d, dz = (T.P.z - u.P.z) / d, tx = T.P.x, tz = T.P.z, n = s.n || 6, gap = s.gap || 42;
      if (W.fx) W.fx.push({ kind: 'sw_xwing', x: tx, z: tz, dx, dz, life: 2.2, max: 2.2 });
      for (let i = 0; i < n; i++) later(W, 0.9 + i * 0.07, () => {
        const k = (i - (n - 1) / 2) * gap, x = tx + dx * k, z = clamp(tz + dz * k, 0, FIELD_Z);
        explode(W, x, groundH(x, z), z, s.dmg, s.knock || 420, s.R0 || 42, u, 0, true);
      });
      for (const a of alliesNear(u, W, u.P.x, u.P.z, 520)) if (!a.t.support && !a.t.heal && a.t.range) { a.target = T; a.retarget = 4; }
      SFX.play('sw_xwing');
    },
  };
  // Vader to Luke.
  SKILLS.sw_father = {
    when: (u, W, T) => T.key === 'sw_luke',
  };
  SKILLS.sw_father.cast = SKILLS.sw_buff.cast;

  // Lines too long for one callout come in two parts: s.call, then s.call2 a moment later.
  for (const k of Object.keys(SKILLS)) {
    if (!k.startsWith('sw_')) continue;
    const cast = SKILLS[k].cast;
    SKILLS[k].cast = function (u, W, T, d, s) {
      if (s.call2) later(W, 0.9, () => { if (u.alive) callout(W, u, s.call2, s.color, s.big); });
      return cast.call(this, u, W, T, d, s);
    };
  }

  // ---------- start and death hooks ----------
  STARTS.sw_roll = u => { u.sw_rolling = true; u.buff = 600; };
  STARTS.sw_b1 = (u, W) => { if (u.id % 4 === 0) later(W, 0.3 + R() * 1.5, () => { if (u.alive) callout(W, u, 'ROGER, ROGER', '#e8d8a8'); }); };
  DEATHS.sw_b1 = (e, W) => { if (e.id % 3 === 0) callout(W, e, 'UH OH.', '#e8d8a8'); };
  DEATHS.sw_trooper = (e, W) => { if (e.id % 3 === 0) { callout(W, e, 'AAAAAAHH!', '#ffffff'); SFX.play('sw_scream'); } };
  // Jedi Masters become one with the Force and vanish; anyone who sees it fights harder.
  // And if General Grievous did it, the saber goes into his collection.
  DEATHS.sw_jedi = (e, W, src) => {
    if (src && src.alive && src.key === 'sw_grievous') {
      callout(W, src, 'A FINE ADDITION', '#e8e2d0');
      later(W, 0.9, () => { if (src.alive) callout(W, src, 'TO MY COLLECTION', '#e8e2d0'); });
      src.hp = Math.min(src.t.hp, src.hp + 80);
      src.sw_trophies = (src.sw_trophies || 0) + 1;
    }
    if (!e.t.sw_ghost) return;
    const c = e.body.pts[J.CHEST];
    glowBits(W, c.x, c.y, c.z, 26, ['#bfe9ff', '#ffffff', '#9fd8ff'], 70, 3.5);
    e.vanished = true;
    for (const a of alliesNear(e, W, e.P.x, e.P.z, 500)) a.inspired = Math.max(a.inspired, 6);
    SFX.play('chime');
  };

  // ---------- units ----------
  Object.assign(TYPES, {
    // ----- the Jedi -----
    sw_luke: U({ name: 'Luke Skywalker', cost: 700, hp: 330, S: 1, speed: 60, reach: 36, dmg: 38, cd: 0.75, knock: 300, saber: 'green', hat: 'sw_luke', block: 0.35, deflect: 0.65, dodge: 0.1, buffDmg: 1.5, buffSpeed: 1.2, onDeath: 'sw_jedi',
      skills: [{ id: 'sw_push', cd: 9, first: 3, range: 120, lock: 0.5, pose: 'point', r: 130, dmg: 12, knock: 750 },
        { id: 'sw_buff', hp: 0.45, once: true, lock: 0.6, pose: 'raise', buff: 8, heal: 0.25, call: 'I AM A JEDI,', call2: 'LIKE MY FATHER BEFORE ME', color: GREEN, glow: '#9bffaa' }],
      blurb: 'Return of the Jedi: black tunic, green blade. Deflects blaster bolts, leaps into the fight, Force-pushes crowds; when he is hurt, he finds his resolve.' }, SABER, JEDI_LEAP, HUMAN),
    sw_obiwan: U({ name: 'Obi-Wan Kenobi', cost: 750, hp: 360, S: 1, speed: 54, reach: 36, dmg: 34, cd: 0.8, knock: 260, saber: 'blue', hat: 'sw_obiwan', block: 0.6, deflect: 0.85, redirect: 0.8, buffDmg: 1.8, onDeath: 'sw_jedi', sw_ghost: true,
      skills: [{ id: 'sw_hello', once: true, first: 0.4, lock: 0.5, pose: 'point', r: 320, insp: 3, call: 'HELLO THERE!', color: '#9fd8ff' },
        { id: 'sw_push', cd: 9, first: 4, range: 120, lock: 0.5, pose: 'point', r: 130, dmg: 10, knock: 750 },
        { id: 'sw_buff', hp: 0.4, once: true, lock: 0.5, hop: 230, ward: 8, buff: 8, call: 'I HAVE THE HIGH GROUND!', color: '#9fd8ff' }],
      blurb: 'The master of defence: parries most blows and sends blaster bolts straight back at the shooter. "Hello there!" When it\'s going badly, he takes the high ground. Strike him down and he becomes one with the Force.' }, SABER, HUMAN),
    sw_yoda: U({ name: 'Yoda', cost: 900, hp: 290, S: 0.55, speed: 42, reach: 26, dmg: 40, cd: 0.5, knock: 260, anim: 0.38, saber: 'green', hat: 'sw_yoda', block: 0.4, deflect: 0.85, dodge: 0.45, sw_catch: 0.8, onDeath: 'sw_jedi', sw_ghost: true,
      leap: true, leapMax: 360, leapFlight: 0.55, slam: 45, slamR: 45,
      skills: [{ id: 'sw_push', cd: 8, first: 2, range: 150, lock: 0.5, pose: 'both', r: 170, dmg: 20, knock: 1000, call: 'SIZE MATTERS NOT', color: GREEN },
        { id: 'sw_lift', cd: 14, first: 5, range: 300, lock: 1.4, pose: 'raise', r: 110, n: 4, dur: 1.3, dmg: 45, call: 'DO. OR DO NOT.', call2: 'THERE IS NO TRY.', color: GREEN }],
      blurb: 'Grand Master of the Jedi Order, sixty centimetres tall. Bounces around the battlefield, lifts whole squads into the air and catches Force lightning in his palm. Size matters not.' }, SABER),
    sw_windu: U({ name: 'Mace Windu', cost: 850, hp: 380, S: 1.05, speed: 58, reach: 38, dmg: 44, cd: 0.75, knock: 320, saber: 'purple', hat: 'sw_windu', block: 0.45, deflect: 0.75, sw_catch: 0.65, buffDmg: 1.4, buffSpeed: 1.25, onDeath: 'sw_jedi',
      skills: [{ id: 'sw_buff', cd: 16, first: 2, range: 220, lock: 0.5, pose: 'raise', buff: 6, insp: 6, call: 'THIS PARTY\'S OVER', color: '#c98aff', glow: '#c98aff' },
        { id: 'sw_push', cd: 10, first: 5, range: 120, lock: 0.5, pose: 'point', r: 130, dmg: 12, knock: 800 }],
      blurb: 'Master of Vaapad, the only purple blade in the Order. "This party\'s over": a flurry nothing can stand up to. Sends Force lightning back at whoever cast it.' }, SABER, JEDI_LEAP, HUMAN),
    sw_jedi: U({ name: 'Jedi Knight', cost: 240, hp: 200, S: 1, speed: 56, reach: 34, dmg: 28, cd: 0.8, knock: 240, saber: 'blue', hat: 'sw_jedi', block: 0.35, deflect: 0.55, onDeath: 'sw_jedi',
      skills: [{ id: 'sw_push', cd: 12, first: 5, range: 110, lock: 0.5, pose: 'point', r: 110, dmg: 8, knock: 600 }],
      blurb: 'One of the two hundred Jedi who went to Geonosis. Blue, green or yellow blade; deflects bolts, pushes back crowds.' }, SABER, HUMAN),
    // ----- the Sith -----
    sw_vader: U({ name: 'Darth Vader', cost: 1300, hp: 700, S: 1.15, speed: 40, reach: 40, dmg: 50, cd: 1.25, knock: 440, anim: 0.62, saber: 'red', hat: 'sw_vader', block: 0.4, deflect: 0.65, heavy: 1.8,
      skills: [{ id: 'sw_choke', cd: 9, first: 2, range: 260, lock: 2.2, pose: 'point', dur: 2.2, dmg: 22, call: 'I FIND YOUR LACK OF FAITH', call2: 'DISTURBING.', color: '#ff6b6b' },
        { id: 'sw_throw', cd: 10, first: 5, range: 330, min: 110, lock: 0.5, pose: 'throw', dmg: 60, knock: 300 },
        { id: 'sw_push', cd: 10, first: 7, range: 130, lock: 0.5, pose: 'point', r: 140, dmg: 15, knock: 850 },
        { id: 'sw_father', once: true, range: 220, lock: 0.8, pose: 'point', daze: 1.6, reply: 'NOOOOOOOO!', call: 'NO. I AM YOUR FATHER.', color: '#ff6b6b' }],
      blurb: 'Dark Lord of the Sith: slow, relentless and very hard to knock down. Chokes people from across the room, throws his saber, bats blaster bolts aside.' }, SABER),
    sw_palpatine: U({ name: 'Emperor Palpatine', cost: 1100, hp: 300, S: 0.98, speed: 44, range: 330, dmg: 0, cd: 99, knock: 0, style: 'none', hat: 'sw_palpatine', sw_lightning: true, block: 0.2,
      skills: [{ id: 'sw_zap', cd: 1.4, range: 360, lock: 0.45, pose: 'both', dmg: 38, chain: 3, knock: 220 },
        { id: 'sw_storm', cd: 12, first: 5, range: 240, lock: 2, pose: 'both', dur: 1.9, dps: 70, r: 260, call: 'UNLIMITED POWER!', color: '#b8a0ff', big: true }],
      blurb: 'Darth Sidious. Force lightning that leaps from one enemy to the next, and then UNLIMITED POWER into everyone in front of him. Careful: Mace Windu and Yoda send it back.' }, HUMAN),
    sw_maul: U({ name: 'Darth Maul', cost: 650, hp: 300, S: 1, speed: 72, reach: 40, dmg: 30, cd: 0.5, knock: 240, anim: 0.42, saber: 'red', saberDouble: true, hat: 'sw_maul', block: 0.3, deflect: 0.6, dodge: 0.25, buffDmg: 1.4, buffSpeed: 1.2,
      skills: [{ id: 'sw_whirl', cd: 7, first: 2, range: 80, lock: 1.2, dur: 1.2, dmg: 22, walk: true },
        { id: 'sw_push', cd: 11, first: 6, range: 120, lock: 0.5, pose: 'point', r: 120, dmg: 10, knock: 700 },
        { id: 'sw_buff', once: true, range: 300, lock: 0.5, pose: 'raise', buff: 6, call: 'AT LAST WE WILL', call2: 'HAVE REVENGE.', color: '#ff6b6b', glow: '#ff6b6b' }],
      blurb: 'A double-bladed saber, acrobatics and a lot of anger. Spins the staff into a wheel of red blades that cuts everyone close and deflects everything.' }, SABER, JEDI_LEAP),
    sw_ventress: U({ name: 'Asajj Ventress', cost: 500, hp: 230, S: 1, speed: 66, reach: 34, dmg: 26, cd: 0.45, knock: 220, style: 'dual', saber: 'red', saberCurved: true, hat: 'sw_ventress', block: 0.3, deflect: 0.55, dodge: 0.25,
      skills: [{ id: 'sw_throw', cd: 8, first: 3, range: 300, min: 90, lock: 0.5, pose: 'throw', dmg: 45, knock: 250 },
        { id: 'sw_push', cd: 12, first: 6, range: 110, lock: 0.5, pose: 'point', r: 110, dmg: 8, knock: 650 }],
      blurb: 'Count Dooku\'s assassin. Two curved red sabers, fast and vicious; throws one and catches it on the way back.' }, SABER, { style: 'dual' }),
    sw_grievous: U({ name: 'General Grievous', cost: 950, hp: 750, S: 1.25, speed: 62, reach: 42, dmg: 30, cd: 0.45, knock: 240, style: 'dual', saber: 'blue', body: 'sw_grievous', block: 0.35, deflect: 0.5, fat: 0.8, heavy: 1.2,
      skills: [{ id: 'sw_whirl', cd: 8, first: 2, range: 110, lock: 2.4, dur: 2.4, dmg: 24, walk: true, say: 'YOU ARE DOOMED!', vs: { sw_obiwan: 'GENERAL KENOBI!' }, color: '#e8e2d0' },
        { id: 'sw_flee', hp: 0.3, once: true, lock: 0.3, dur: 3, call: 'TIME TO ABANDON SHIP!', color: '#e8e2d0' }],
      blurb: 'Supreme Commander of the droid armies. Four arms, four stolen lightsabers, spun into a whirlwind that deflects every bolt. Kill a Jedi and their saber joins the collection. Runs away when it gets hot.' }, DROID),
    // ----- scoundrels and bounty hunters -----
    sw_han: U({ name: 'Han Solo', cost: 450, hp: 160, S: 1, speed: 58, range: 380, dmg: 30, cd: 1.1, knock: 80, style: 'gun', proj: 'sw_bolt', weapon: 'sw_dl44', hat: 'sw_han', dodge: 0.25, sw_acc: 0.02,
      skills: [{ id: 'sw_shoot', once: true, first: 0, range: 420, lock: 0.15, pose: 'point', delay: 0.02, dmg: 90, knock: 160, acc: 0, call: 'HAN SHOT FIRST', color: '#ffd27a' },
        { id: 'sw_buff', hp: 0.4, once: true, lock: 0.3, ward: 6, insp: 6, call: 'NEVER TELL ME THE ODDS!', color: '#ffd27a', glow: '#ffd27a' }],
      blurb: 'Smuggler, captain of the Millennium Falcon. His first shot comes before anyone else\'s, and hits three times as hard. Hard to hit; "Never tell me the odds!"' }, HUMAN),
    sw_chewie: U({ name: 'Chewbacca', cost: 520, hp: 420, S: 1.3, speed: 54, range: 300, dmg: 42, cd: 2.0, knock: 350, style: 'gun', proj: 'sw_bowcaster', weapon: 'sw_bowcaster', hat: 'sw_chewie', fat: 1.1, heavy: 1.3, sw_bolt: '#ffa040',
      skills: [{ id: 'sw_armrip', cd: 5, first: 1, range: 55, lock: 0.5, pose: 'chop', dmg: 60 },
        { id: 'sw_roar', cd: 14, first: 6, range: 200, lock: 0.8, pose: 'roar', r: 150, dur: 0.7, allyInsp: 4, call: 'RRAAAWRGHH!', color: '#c08552' }],
      blurb: 'A Wookiee. The bowcaster hits like a cannon; get too close and he pulls your arms out of their sockets. Laugh it up, fuzzball.' }),
    sw_bobafett: U({ name: 'Boba Fett', cost: 700, hp: 240, S: 1, speed: 56, range: 360, dmg: 20, cd: 0.9, knock: 60, style: 'gun', proj: 'sw_bolt', weapon: 'sw_ee3', hat: 'sw_boba', armor: 0.2, armorHP: 180, sw_acc: 0.03,
      skills: [{ id: 'sw_shoot', cd: 9, first: 3, range: 380, lock: 0.4, pose: 'point', dmg: 10, stun: 2.2, knock: 60, tint: '#7fd6ff', acc: 0, call: 'HE\'S NO GOOD TO ME DEAD', color: '#c9d36a' },
        { id: 'sw_shoot', cd: 8, first: 5, range: 420, min: 80, lock: 0.4, pose: 'point', proj: 'sw_rocket', up: 4, dmg: 80, knock: 600, sound: 'launch' },
        { id: 'sw_flame', cd: 7, first: 1, range: 85, lock: 1.2, pose: 'point', dur: 1.2, dps: 45 },
        { id: 'sw_jet', cd: 9, first: 2, range: 55, lock: 0.3, k: 240 }],
      blurb: 'The galaxy\'s most feared bounty hunter. Mandalorian armour, a stun bolt for the bounty ("He\'s no good to me dead"), a wrist rocket, a flamethrower, and a jetpack out of any melee.' }, HUMAN),
    sw_greedo: U({ name: 'Greedo', cost: 80, hp: 75, S: 0.95, speed: 52, range: 300, dmg: 16, cd: 1.9, knock: 60, style: 'gun', proj: 'sw_bolt', weapon: 'sw_pistol', hat: 'sw_greedo', sw_acc: 0.14,
      skills: [{ id: 'sw_shoot', once: true, first: 0.3, range: 320, lock: 0.3, pose: 'point', dmg: 16, acc: 0.5, call: 'MACLUNKEY!', color: '#8fd06a' }],
      blurb: 'A Rodian bounty hunter. Somehow misses from across a cantina table.' }),
    sw_ig88: U({ name: 'IG-88', cost: 450, hp: 240, S: 1.1, speed: 48, range: 400, dmg: 15, cd: 0.55, knock: 40, style: 'gun', proj: 'sw_bolt', body: 'sw_ig88', heavy: 1.3, sw_acc: 0.03,
      skills: [{ id: 'sw_shoot', cd: 6, first: 2, range: 400, lock: 0.7, pose: 'point', n: 6, gap: 0.09, dmg: 14, knock: 40 },
        { id: 'sw_lob', cd: 8, first: 4, range: 320, min: 100, lock: 0.5, pose: 'throw', proj: 'sw_grenade', n: 1, dmg: 60, knock: 450, spread: 20 }],
      blurb: 'An assassin droid with no off switch. Blaster rifle on full auto and a belt of grenades.' }, DROID),
    // ----- Endor, Tatooine -----
    sw_ewok: U({ name: 'Ewok', cost: 45, hp: 55, S: 0.55, speed: 36, reach: 22, dmg: 12, cd: 0.8, knock: 160, style: 'thrust', weapon: 'sw_spear', hat: 'sw_ewok', dodge: 0.2,
      skills: [{ id: 'sw_lob', cd: 7, range: 240, min: 60, lock: 0.4, pose: 'throw', proj: 'sw_rock', n: 1, dmg: 14, knock: 160, spread: 8 }],
      blurb: 'Knee-high, furry and fearless. Spears and rocks, and there are always more in the trees.' }),
    sw_wicket: U({ name: 'Wicket W. Warrick', cost: 320, hp: 140, S: 0.6, speed: 38, reach: 24, dmg: 20, cd: 0.7, knock: 180, style: 'thrust', weapon: 'sw_spear', hat: 'sw_wicket', dodge: 0.3,
      skills: [{ id: 'sw_horn', cd: 14, first: 2, lock: 0.8, pose: 'head', n: 3, max: 6, call: 'YUB NUB!', color: '#e8a86a' },
        { id: 'sw_logs', cd: 16, first: 6, range: 700, lock: 0.8, pose: 'raise', n: 2, dmg: 60, knock: 600 },
        { id: 'sw_lob', cd: 6, range: 240, min: 60, lock: 0.4, pose: 'throw', proj: 'sw_rock', n: 2, dmg: 14, knock: 160, spread: 12 }],
      blurb: 'The Ewok who found Leia. Blows the horn for more Ewoks, and springs the log trap: logs roll the width of the field, and they flatten walkers.' }),
    sw_jawa: U({ name: 'Jawa', cost: 60, hp: 32, S: 0.55, speed: 36, range: 260, dmg: 5, cd: 2, knock: 30, style: 'gun', proj: 'sw_ion', weapon: 'sw_ionblaster', hat: 'sw_jawa', dodge: 0.1, sw_bolt: '#7fd6ff',
      skills: [{ id: 'sw_utinni', cd: 12, first: 1, range: 280, lock: 0.3, pose: 'point', dmg: 8, call: 'UTINNI!', color: '#ffd23a' }],
      blurb: 'Scrap dealers of Tatooine. The ion blaster barely tickles people, but drops a droid on the spot (three times the damage, and down for nearly two seconds).' }),
    sw_tusken: U({ name: 'Tusken Raider', cost: 150, hp: 130, S: 1, speed: 52, reach: 38, dmg: 26, cd: 1.1, knock: 300, style: 'chop', weapon: 'sw_gaderffii', hat: 'sw_tusken',
      skills: [{ id: 'sw_shoot', cd: 6, first: 2, range: 420, min: 140, lock: 0.6, pose: 'point', dmg: 30, knock: 140, tint: '#ffb36a', acc: 0.03 },
        { id: 'sw_cry', cd: 15, first: 3, range: 250, lock: 0.8, pose: 'raise', r: 220, insp: 5, call: 'URRAH-RAH-RAH!', color: '#e8d8b0' }],
      blurb: 'A Sand Person. Picks people off with a cycler rifle, then charges in with the gaderffii, howling.' }),
    sw_gamorrean: U({ name: 'Gamorrean Guard', cost: 100, hp: 190, S: 1.15, speed: 44, reach: 36, dmg: 28, cd: 1.3, knock: 380, style: 'chop', weapon: 'sw_axe', hat: 'sw_gamorrean', fat: 1.3,
      blurb: 'One of Jabba\'s pig-faced guards. A big axe and no interest in conversation.' }),
    sw_crumb: U({ name: 'Salacious Crumb', cost: 60, hp: 26, S: 0.4, speed: 60, reach: 14, dmg: 5, cd: 0.5, knock: 80, style: 'pounce', hat: 'sw_crumb', dodge: 0.4,
      skills: [{ id: 'sw_cackle', cd: 10, range: 60, lock: 0.4, dur: 1.2, call: 'KEH KEH KEH!', color: '#ffb347' }],
      blurb: 'Jabba\'s court jester, a Kowakian monkey-lizard. Cackles at whoever he\'s tormenting until they can\'t think straight.' }),
    // ----- creatures -----
    sw_rancor: U({ name: 'Rancor', cost: 1100, hp: 1500, S: 2.5, speed: 46, reach: 50, dmg: 70, cd: 2.0, knock: 600, style: 'grab', anim: 1.3, body: 'sw_rancor', eats: 250, heavy: 1.4, fat: 1.2,
      skills: [{ id: 'sw_roar', cd: 12, first: 2, range: 220, lock: 0.9, pose: 'roar', r: 160, dur: 0.8, shake: 7, sound: 'sw_rancor', call: 'RAAAWWRR!', color: '#c9a07a' }],
      blurb: 'Jabba\'s pet, five metres of teeth and claws. Grabs whoever is nearest and eats them whole (and feels much better).' }),
    sw_wampa: U({ name: 'Wampa', cost: 500, hp: 620, S: 1.55, speed: 52, reach: 38, dmg: 38, cd: 1.0, knock: 380, style: 'punch', hat: 'sw_wampa', fat: 1.2, heavy: 1.2, regen: 4,
      skills: [{ id: 'sw_claws', cd: 5, first: 1, range: 60, lock: 0.6, pose: 'chop', dmg: 28 },
        { id: 'sw_roar', cd: 14, first: 4, range: 160, lock: 0.8, pose: 'roar', r: 130, dur: 0.7, call: 'GRRAAAH!', color: '#e8f0f7' }],
      blurb: 'The snow beast of Hoth. Huge, white and hungry; claws through anyone in reach.' }),
    // ----- droids and the Empire -----
    sw_b1: U({ name: 'B1 Battle Droid', cost: 40, hp: 45, S: 1, speed: 46, range: 320, dmg: 10, cd: 1.6, knock: 40, style: 'gun', proj: 'sw_bolt', body: 'sw_b1', fat: 0.6, sw_acc: 0.06, onStart: 'sw_b1', onDeath: 'sw_b1',
      blurb: 'Roger, roger. Cheap, thin, and there are always thousands more.' }, DROID),
    sw_droideka: U({ name: 'Droideka', cost: 380, hp: 260, S: 1.05, speed: 34, range: 320, dmg: 11, cd: 0.35, knock: 25, style: 'gun', proj: 'sw_bolt', body: 'sw_droideka', heavy: 2, buffSpeed: 3.4, sw_shield: 220, onStart: 'sw_roll', sw_acc: 0.04,
      blurb: 'A destroyer droid. Rolls in as a wheel, unfolds, and opens up with twin blasters behind a deflector shield that soaks up most of every hit until it fails (it comes back). Ion blasts knock it out.' }, DROID),
    sw_trooper: U({ name: 'Stormtrooper', cost: 70, hp: 80, S: 1, speed: 50, range: 360, dmg: 14, cd: 1.5, knock: 50, style: 'gun', proj: 'sw_bolt', weapon: 'sw_e11', hat: 'sw_trooper', sw_acc: 0.13, onDeath: 'sw_trooper',
      blurb: 'The Empire\'s finest, in white plastoid armour. Famously cannot hit anything.' }, HUMAN),
    sw_rebel: U({ name: 'Rebel Trooper', cost: 90, hp: 75, S: 1, speed: 52, range: 360, dmg: 14, cd: 1.5, knock: 50, style: 'gun', proj: 'sw_bolt', weapon: 'sw_a280', hat: 'sw_rebel', sw_acc: 0.05, sw_bolt: '#ff6a3a',
      blurb: 'An Alliance commando in a camouflage poncho. A much better shot than the other side.' }, HUMAN),
    sw_atst: U({ name: 'AT-ST', cost: 950, hp: 1100, S: 2.4, speed: 34, range: 380, dmg: 24, cd: 0.7, knock: 60, style: 'gun', proj: 'sw_bolt', body: 'sw_atst', heavy: 2.2, steadfast: true, sw_walker: true, sw_bolt: '#6aff5a', sw_acc: 0.04,
      skills: [{ id: 'sw_lob', cd: 6, first: 2, range: 420, min: 120, lock: 0.4, proj: 'sw_grenade', n: 2, dmg: 60, knock: 500, spread: 40 },
        { id: 'sw_kick', cd: 4, range: 70, lock: 0.5, dmg: 50, knock: 700 }],
      blurb: 'An Imperial scout walker: chin blasters, a concussion grenade launcher, and a kick for anything underfoot. Never knocked off its feet; except by logs.' }),
    sw_gonk: U({ name: 'Gonk Droid', cost: 120, hp: 450, S: 1.1, speed: 24, reach: 20, dmg: 0, cd: 99, knock: 0, style: 'none', support: true, body: 'sw_gonk', heavy: 2,
      skills: [{ id: 'sw_recharge', cd: 4, first: 1, lock: 0.3, r: 170, droid: 45, heal: 15, call: 'GONK', color: '#d8d4cc' }],
      blurb: 'A power droid: a box on legs that walks behind the army saying "gonk". Recharges droids nearby (and patches up everyone else a little).' }, DROID),
    sw_grogu: U({ name: 'Grogu', cost: 350, hp: 100, S: 0.45, speed: 28, reach: 14, dmg: 0, cd: 99, knock: 0, style: 'none', support: true, fly: 30, heavy: 3, hat: 'sw_grogu',
      skills: [{ id: 'sw_hold', cd: 13, first: 3, lock: 0.4, pose: 'point', dur: 3, nap: 4, call: 'HNNNGH!', color: '#9bd06a' },
        { id: 'sw_gheal', cd: 15, first: 6, lock: 1, pose: 'point', heal: 0.35, nap: 2.5 }],
      blurb: 'The Child, in his hover pram. Holds the biggest enemy around in mid-air with the Force, heals a badly hurt friend, then needs a nap.' }),
    sw_ackbar: U({ name: 'Admiral Ackbar', cost: 450, hp: 150, S: 1, speed: 46, range: 320, dmg: 14, cd: 1.4, knock: 60, style: 'gun', proj: 'sw_bolt', weapon: 'sw_pistol', hat: 'sw_ackbar', sw_acc: 0.04, sw_bolt: '#ff6a3a',
      skills: [{ id: 'sw_trap', cd: 20, first: 2, lock: 0.8, pose: 'raise', r: 450, ward: 5, insp: 3, call: 'IT\'S A TRAP!', color: '#ffb36a', big: true },
        { id: 'sw_strafe', cd: 13, first: 5, range: 650, lock: 0.6, pose: 'point', n: 6, dmg: 45, call: 'CONCENTRATE ALL FIRE!', color: '#ffb36a' }],
      blurb: 'Commander of the Rebel fleet. Sees the trap before anyone (everyone nearby braces: a third less damage, faster swings), and calls in X-wing strafing runs that every gun nearby follows up.' }),
  });
  ORDER.push('sw_luke', 'sw_obiwan', 'sw_yoda', 'sw_windu', 'sw_jedi', 'sw_vader', 'sw_palpatine', 'sw_maul', 'sw_ventress', 'sw_grievous',
    'sw_han', 'sw_chewie', 'sw_bobafett', 'sw_greedo', 'sw_ig88', 'sw_ewok', 'sw_wicket', 'sw_jawa', 'sw_tusken', 'sw_gamorrean', 'sw_crumb',
    'sw_rancor', 'sw_wampa', 'sw_b1', 'sw_droideka', 'sw_trooper', 'sw_rebel', 'sw_atst', 'sw_gonk', 'sw_grogu', 'sw_ackbar');

  // ---------- sounds ----------
  Object.assign(EXTRA_SFX, {
    sw_swing: (tone, noise) => { tone(110 + Math.random() * 20, 70, 0.28, 'sawtooth', 0.05); tone(180, 120, 0.25, 'sine', 0.05); },
    sw_ignite: (tone, noise) => { tone(60, 140, 0.35, 'sawtooth', 0.07); noise(0.3, 'bandpass', 900, 0.12); },
    sw_hit: (tone, noise) => { tone(160, 90, 0.18, 'sawtooth', 0.08); noise(0.12, 'highpass', 2500, 0.2); },
    sw_deflect: (tone, noise) => { tone(1500, 600, 0.1, 'sawtooth', 0.05); tone(220, 160, 0.15, 'sawtooth', 0.05); },
    sw_blaster: (tone, noise) => { tone(1900, 240, 0.16, 'square', 0.035); tone(900, 160, 0.14, 'sawtooth', 0.025); },
    sw_choke: (tone, noise) => { noise(0.7, 'bandpass', 300, 0.25); tone(70, 55, 0.7, 'sine', 0.12); },
    sw_lightning: (tone, noise) => { noise(0.25, 'highpass', 3000, 0.25); tone(1200 + Math.random() * 600, 200, 0.2, 'sawtooth', 0.04); },
    sw_push: (tone, noise) => { noise(0.4, 'lowpass', 500, 0.5); tone(120, 50, 0.35, 'sine', 0.2); },
    sw_roar: (tone, noise) => { tone(260, 420, 0.25, 'sawtooth', 0.07); setTimeout(() => tone(420, 220, 0.45, 'sawtooth', 0.07), 220); noise(0.6, 'bandpass', 700, 0.2); },
    sw_rancor: (tone, noise) => { tone(110, 50, 1, 'sawtooth', 0.1); noise(0.9, 'lowpass', 400, 0.6); },
    sw_gonk: (tone) => { tone(110, 100, 0.18, 'square', 0.06); setTimeout(() => tone(90, 80, 0.22, 'square', 0.06), 260); },
    sw_horn: (tone) => { tone(233, 240, 0.7, 'sawtooth', 0.06); tone(349, 352, 0.7, 'triangle', 0.05); },
    sw_scream: (tone) => { tone(950, 1100, 0.18, 'sawtooth', 0.04); setTimeout(() => tone(1100, 380, 0.6, 'sawtooth', 0.05), 170); },
    sw_xwing: (tone, noise) => { tone(500, 1400, 0.8, 'sawtooth', 0.04); noise(0.9, 'bandpass', 1200, 0.25); },
    sw_jet: (tone, noise) => { noise(0.6, 'lowpass', 900, 0.5); tone(140, 260, 0.5, 'sawtooth', 0.03); },
    sw_flame: (tone, noise) => noise(0.18, 'lowpass', 1200, 0.25),
    sw_logs: (tone, noise) => { noise(1.1, 'lowpass', 160, 0.8); tone(60, 40, 0.9, 'sine', 0.25); },
    sw_unfold: (tone) => { tone(400, 900, 0.12, 'square', 0.04); setTimeout(() => tone(900, 600, 0.1, 'square', 0.04), 120); },
    sw_alarm: (tone) => { for (const d of [0, 260]) setTimeout(() => tone(700, 520, 0.22, 'square', 0.05), d); },
    sw_tusken: (tone) => { for (const d of [0, 160, 320]) setTimeout(() => tone(520, 380, 0.14, 'sawtooth', 0.06), d); },
    sw_cackle: (tone) => { for (const d of [0, 110, 220, 330]) setTimeout(() => tone(900, 700, 0.07, 'square', 0.04), d); },
  });

  // ---------- battles ----------
  // Lays out n units in rows: x from the front line backwards, z spread across the field.
  const rows = (n, x0, dx, perRow, z0, z1) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / perRow), col = i % perRow, k = perRow > 1 ? col / (perRow - 1) : 0.5;
      out.push([x0 + row * dx, Math.round(z0 + (z1 - z0) * k + (row % 2) * 12)]);
    }
    return out;
  };
  Object.assign(EXTRA_PRESETS, {
    sw_endorRebels: { name: 'Rebels and Ewoks of Endor', build: (L, t) => {
      put(L, 'sw_han', t, [[300, 250]]); put(L, 'sw_chewie', t, [[290, 320]]); put(L, 'sw_wicket', t, [[230, 120]]); put(L, 'sw_ackbar', t, [[560, 280]]);
      put(L, 'sw_rebel', t, [[400, 120], [400, 200], [400, 360], [400, 440], [460, 160], [460, 400]]);
      put(L, 'sw_ewok', t, [...rows(10, 170, 0, 10, 40, 220), ...rows(10, 170, 0, 10, 340, 520), ...rows(8, 220, 0, 8, 380, 520)]);
    } },
    sw_endorEmpire: { name: 'The Empire\'s garrison on Endor', build: (L, t) => {
      put(L, 'sw_atst', t, [[380, 140], [380, 280], [380, 420]]);
      put(L, 'sw_trooper', t, rows(20, 250, 60, 10, 60, 500));
    } },
    sw_jediStrike: { name: 'The Jedi strike team', build: (L, t) => {
      put(L, 'sw_windu', t, [[260, 280]]); put(L, 'sw_obiwan', t, [[240, 190]]); put(L, 'sw_yoda', t, [[300, 380]]);
      put(L, 'sw_jedi', t, rows(8, 210, 0, 8, 60, 500));
    } },
    sw_droidArmy: { name: 'The Separatist droid army', build: (L, t) => {
      put(L, 'sw_grievous', t, [[420, 280]]);
      put(L, 'sw_droideka', t, [[300, 100], [300, 220], [300, 340], [300, 460]]);
      put(L, 'sw_b1', t, rows(36, 220, 50, 12, 40, 520));
    } },
    sw_jabbaHeroes: { name: 'The rescue party', build: (L, t) => {
      put(L, 'sw_luke', t, [[220, 280]]); put(L, 'sw_han', t, [[330, 220]]); put(L, 'sw_chewie', t, [[300, 350]]);
    } },
    sw_jabbaCourt: { name: 'Jabba\'s court', build: (L, t) => {
      put(L, 'sw_rancor', t, [[300, 280]]); put(L, 'sw_bobafett', t, [[440, 200]]); put(L, 'sw_crumb', t, [[380, 330]]);
      put(L, 'sw_gamorrean', t, [[230, 140]]); put(L, 'sw_jawa', t, [[460, 380], [480, 420]]);
    } },
  });
  Object.assign(EXTRA_SCENARIOS, {
    sw_endor: { name: 'Star Wars: The Battle of Endor', sides: ['sw_endorRebels', 'sw_endorEmpire'], map: 'swendor', unlimited: true },
    sw_geonosis: { name: 'Star Wars: The Geonosis Arena', sides: ['sw_jediStrike', 'sw_droidArmy'], map: 'arena', unlimited: true },
    sw_jabba: { name: 'Star Wars: Rescue from Jabba\'s Palace', sides: ['sw_jabbaHeroes', 'sw_jabbaCourt'], map: 'desert', unlimited: true },
  });
})();
