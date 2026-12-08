'use strict';
// Minecraft: Steve and Alex, the villagers and their golems against the mobs of the Overworld, the Nether and the End.
// Famous faces (Steve, Alex, the Creeper, Zombies, Skeletons, Spiders, the Enderman, the Iron Golem, the Ender Dragon)
// and plenty of less famous ones (illagers, the Ravager, the Warden, the Wither, Piglin Brutes, Snow Golems...).
// No mining, crafting or building: the ground stays as the map made it. Simulation only; paint_minecraft.js draws it.
// Everything here is deterministic: R()/RR() and dsin/dcos only.

(() => {
  const BASE = { block: 0, weapon: 'none', anim: 0.6, tick: 'mc_tick' };
  const U = (o, ...mix) => Object.assign({}, BASE, ...mix, o);
  const HUMAN = { human: true };
  const UNDEAD = { mcUndead: true };            // healing potions hurt them, harming heals them, poison does nothing
  const FIREPROOF = { mcFireproof: true };      // won't catch fire, and lava doesn't burn them

  // ---------- helpers ----------
  const alive = T => T && T.alive;
  const dirTo = (u, T) => {
    const dx = T.P.x - u.P.x, dz = T.P.z - u.P.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    return { x: dx / d, z: dz / d, d };
  };
  const launch = (e, vx, vy, vz) => { for (const q of e.body.pts) addVel(q, vx, vy, vz); };
  const owned = (u, W, key) => { let n = 0; for (const e of W.units) if (e.alive && e.owner === u && e.key === key) n++; return n; };
  const liftable = e => e.alive && !e.t.colossal && !e.t.steadfast && e.mass < 4 && !e.burrow;
  const every = (W, dt, n, fn) => {
    let i = 0;
    const go = () => { if (fn(i) === false) return; if (++i < n) later(W, dt, go); };
    go();
  };
  const fx = (W, o) => { if (W.fx) W.fx.push(o); };
  const inFront = (u, W, fwd, r) => enemiesNear(u, W, u.P.x + u.fx * fwd, u.P.z + u.fz * fwd, r);
  const inField = (x, z) => ({ x: clamp(x, -FIELD_X + 20, FIELD_X - 20), z: clamp(z, 20, FIELD_Z - 20) });
  // A unit for `team` (its own side, even if whoever made it was charmed at the time).
  const spawnFor = (W, key, x, z, src, team) => {
    const p = inField(x, z), n = spawnUnit(W, key, p.x, p.z, src);
    if (team != null && n.home !== team) {
      if (W.total) { W.total[n.home]--; W.total[team]++; }
      n.team = n.home = team; n.fx = team === 0 ? 1 : -1; n.fz = 0;
    }
    return n;
  };
  // Swaps the type in place, keeping the body (same size), health and timers that matter.
  const swapType = (u, key) => {
    if (u.key === key) return;
    u.key = key; u.t = TYPES[key]; u.act = 'idle'; u.casting = 0; u.anchored = false;
  };
  const morph = (u, key, W) => {
    const f = u.hp / u.t.hp;
    becomeType(u, key, W);
    u.hp = Math.max(1, u.t.hp * f);
  };
  // Melee blows come from the attacker's own pelvis; anything else with a `from` is a projectile.
  const ranged = (from, src) => !!from && !(src && (from === src.P || (src.P && (from.x - src.P.x) ** 2 + (from.z - src.P.z) ** 2 < 25)));
  // Per-battle bookkeeping (W.units is a new list every battle).
  const battle = W => (W.mcB && W.mcB.units === W.units ? W.mcB : (W.mcB = { units: W.units, golemNext: [0, 0], golems: [0, 0] }));

  // Where are we? The Nether (or any lava world), a hot place, the Overworld village (with its pond and well), the End.
  const mapId = () => (typeof G !== 'undefined' && G && G.map) || '';
  const inNether = () => !!ENV.lava;
  const hotMap = () => !!ENV.lava || /desert|volcano/.test(mapId());
  let owFor = null, owYes = false;
  const isOverworld = () => {
    if (owFor !== ENV.blocks) { owFor = ENV.blocks; owYes = !!(ENV.blocks && ENV.blocks.some(b => b[5] === 'mc_well')); }
    return owYes;
  };
  const inWater = (x, z) => isOverworld() && groundH(x, z) <= 0 &&
    ((x > -104 && x < 104 && z > 442 && z < 520) || (x > -26 && x < 26 && z > 260 && z < 312));
  const isEnd = () => !!(ENV.platform && ENV.platform.mcGrid);

  // Teleports a unit to (x, z), keeping its height above the ground and dropping its speed.
  function teleport(u, W, x, z) {
    const p = u.P, c = u.body.pts[J.CHEST];
    const g0 = groundH(p.x, p.z), g1 = groundH(x, z), dx = x - p.x, dz = z - p.z, dy = g1 - g0;
    glowBits(W, c.x, c.y, c.z, 12, ['#cc66ff', '#8a2be2', '#f0c8ff'], 60, 2.5);
    for (const q of u.body.pts) { q.x += dx; q.y += dy; q.z += dz; q.px = q.x; q.py = q.y; q.pz = q.z; }
    u.anchored = false; u.ax = x; u.az = z;
    const c2 = u.body.pts[J.CHEST];
    glowBits(W, c2.x, c2.y, c2.z, 12, ['#cc66ff', '#8a2be2', '#f0c8ff'], 60, 2.5);
    fx(W, { kind: 'mc_tp', x: p.x, y: g1, z: p.z, s: u.S, life: 0.5, max: 0.5 });
  }
  // A random spot r0..r1 away that isn't up on a roof or off the edge of the world.
  function spotNear(u, x, z, r0, r1) {
    for (let i = 0; i < 6; i++) {
      const a = R() * TAU, r = RR(r0, r1), p = inField(x + dcos(a) * r, z + dsin(a) * r);
      if (groundH(p.x, p.z) - groundH(u.P.x, u.P.z) < 30 && onGround({ x: p.x, y: 0, z: p.z })) return p;
    }
    return null;
  }

  // ---------- burning, withering, poison ----------
  // Damage over time, on anyone (not just Minecraft units), ticking in battle order.
  const DOT = [['mcFire', 8], ['mcWither', 9], ['mcPoison', 8]];
  function afflict(e, W, src, kind, secs) {
    if (!e || !e.alive || e.burrow) return;
    if (kind === 'mcFire' && (e.t.mcFireproof || e.mcFireRes > W.time)) return;
    if (kind === 'mcPoison' && e.t.mcUndead) return;
    if (kind === 'mcWither' && e.t.mcWitherproof) return;
    e[kind] = Math.max(e[kind] || 0, secs);
    if (src) e.mcBy = src;
    if (e.mcLoop) return;
    e.mcLoop = true;
    const go = () => {
      let any = false, dmg = 0, soft = 0;
      if (e.alive) for (const [k, dps] of DOT) {
        if (!(e[k] > 0)) continue;
        e[k] -= 0.25; any = true;
        if (k === 'mcFire' && (e.t.mcFireproof || e.mcFireRes > W.time || inWater(e.P.x, e.P.z))) { e[k] = 0; continue; }
        if (k === 'mcPoison') soft += dps * 0.25; else dmg += dps * 0.25;
      }
      if (!any || !e.alive) { e.mcLoop = false; e.mcFire = e.mcWither = e.mcPoison = 0; return; }
      soft = Math.min(soft, Math.max(0, e.hp - 1));      // poison never kills
      if (dmg + soft > 0) hurt(e, dmg + soft, 0, 0, 0, null, W, e.mcBy || null);
      later(W, 0.25, go);
    };
    later(W, 0.25, go);
  }

  // ---------- projectiles ----------
  Object.assign(PROJ, {
    mc_arrow: { speed: 700, g: 1, r: 1.5, life: 9 },
    mc_bolt: { speed: 900, g: 0.8, r: 1.5, life: 6 },
    mc_snowball: { speed: 560, g: 1, r: 3, life: 5 },
    mc_potion: { speed: 430, g: 1, r: 3.5, life: 6 },
    mc_pearl: { speed: 560, g: 1, r: 2.5, life: 6 },
    mc_ghastball: { speed: 300, g: 0, r: 8, life: 5 },
    mc_blazeball: { speed: 520, g: 0, r: 4, life: 1.6 },
    mc_skull: { speed: 560, g: 0, r: 6, life: 2.5 },
    mc_blueskull: { speed: 240, g: 0, r: 7, life: 5 },
    mc_dragonball: { speed: 420, g: 0.15, r: 8, life: 5 },
  });
  Object.assign(SPREAD, { mc_arrow: 0.05, mc_bolt: 0.03, mc_snowball: 0.06, mc_potion: 0.05, mc_pearl: 0.03, mc_ghastball: 0.02, mc_blazeball: 0.06, mc_skull: 0.03, mc_blueskull: 0.01, mc_dragonball: 0.03 });

  // Arrows and crossbow bolts stick in whatever they hit; shields send them glancing off; endermen aren't there.
  const sticks = then => ({
    tick(p) { if (p.mcFlame === undefined) p.mcFlame = !!(p.owner && p.owner.t && p.owner.t.mcFlame); },
    hit(p, e, W, nx, ny, nz, from, j) {
      if (e.t.mcEnder) { enderDodge(e, W); return false; }
      const res = hurt(e, p.dmg * RR(0.85, 1.15), nx * p.knock, ny * p.knock + 40, nz * p.knock, from, W, p.owner);
      if (res === DODGED) return false;
      if (res === BLOCKED) { p.vx *= -0.25; p.vz *= -0.25; p.vy = 120; p.team = -1; return true; }
      if (p.mcFlame) afflict(e, W, p.owner, 'mcFire', 3);
      if (then) then(p, e, W);
      const q = e.body.pts[j];
      p.stuck = { unit: e, j, ox: p.x - q.x, oy: p.y - q.y, oz: p.z - q.z };
      p.life = 12;
      SFX.play('thunk');
      return true;
    },
    ground(p, W, y) { p.y = y; p.stuck = { unit: null }; p.life = 6; },
    wall(p) { p.x -= p.vx * DT; p.z -= p.vz * DT; p.stuck = { unit: null }; p.life = 6; return true; },
  });
  PROJ_HOOKS.mc_arrow = sticks();
  PROJ_HOOKS.mc_bolt = sticks();

  // Snowballs: no damage at all, just a shove (except to a Blaze).
  PROJ_HOOKS.mc_snowball = {
    hit(p, e, W, nx, ny, nz, from) {
      // A shove at most every so often per target, so a wall of snow golems can't hold anyone off for ever.
      const k = e.mcSnowAt > W.time - 0.8 ? 0.15 : 1;
      if (k === 1) e.mcSnowAt = W.time;
      const res = hurt(e, e.t.mcSnowWeak ? 18 : 0, nx * p.knock * k, 60 * k, nz * p.knock * k, from, W, p.owner);
      if (res === DODGED) return false;
      if (e.mcFire > 0) e.mcFire = Math.max(0, e.mcFire - 2);
      p.dead = true;
      puff(W, p.x, p.y, p.z, 4, '#ffffff', 45, 2.5);
      return true;
    },
    ground(p, W, y) { p.dead = true; puff(W, p.x, y + 2, p.z, 3, '#ffffff', 30, 2); },
  };

  // The Witch's splash potions. She picks one when it leaves her hand: slowness for anyone quick, poison for the
  // healthy, harming otherwise, and healing for the undead (which hurts them).
  function choosePotion(o) {
    const T = o && o.target;
    if (!T || !T.alive) return 'harm';
    if (T.t.mcUndead) return 'heal';
    if (!(T.slow > 0.5) && T.t.speed > 50 && R() < 0.45) return 'slow';
    if (!(T.mcPoison > 0) && T.hp > T.t.hp * 0.5 && R() < 0.5) return 'poison';
    return 'harm';
  }
  function splashPotion(p, W, y) {
    p.dead = true;
    const kind = p.mcKind || 'harm', R0 = 48;
    for (const e of W.units) {
      if (!e.alive || e.team === p.team || e.burrow) continue;
      const c = e.body.pts[J.CHEST], dx = e.P.x - p.x, dz = e.P.z - p.z;
      if (dx * dx + dz * dz > (R0 + e.r) ** 2 || Math.abs(c.y - y) > R0 + 40 * e.S) continue;
      const hurts = (kind === 'harm') !== !!e.t.mcUndead;
      if (kind === 'harm' || kind === 'heal') {
        if (hurts) hurt(e, p.dmg * (kind === 'heal' ? 1.15 : 1), dx * 2, 60, dz * 2, null, W, p.owner);
        else e.hp = Math.min(e.t.hp, e.hp + p.dmg * 0.6);
      } else if (kind === 'slow') {
        e.slow = Math.max(e.slow, 5);
        hurt(e, 4, 0, 0, 0, null, W, p.owner);
      } else if (kind === 'poison') afflict(e, W, p.owner, 'mcPoison', 6);
    }
    fx(W, { kind: 'mc_splash', x: p.x, y, z: p.z, potion: kind, life: 0.7, max: 0.7 });
    SFX.play('mc_glass');
  }
  PROJ_HOOKS.mc_potion = {
    tick(p) { if (!p.mcKind) p.mcKind = choosePotion(p.owner); },
    hit(p, e, W) { splashPotion(p, W, p.y); return true; },
    ground(p, W, y) { splashPotion(p, W, y); },
  };

  // Alex's ender pearls: wherever it lands, she's there (and it stings a bit).
  function pearlLand(p, W) {
    p.dead = true;
    const u = p.owner;
    if (!u || !u.alive) return;
    const s = inField(p.x, p.z);
    if (!onGround({ x: s.x, y: 0, z: s.z }) || groundH(s.x, s.z) - groundH(u.P.x, u.P.z) > 40) return;
    teleport(u, W, s.x, s.z);
    hurt(u, 10, 0, 0, 0, null, W, null);
    SFX.play('mc_tp');
  }
  PROJ_HOOKS.mc_pearl = {
    hit() { return false; },
    ground(p, W) { pearlLand(p, W); },
    wall(p, W) { p.x -= p.vx * DT; p.z -= p.vz * DT; pearlLand(p, W); return true; },
  };

  // Ghast fireballs. A fighter close enough can punch one back where it came from; a Ghast hit by its own
  // fireball doesn't survive it.
  function ghastBoom(p, W, y, e) {
    p.dead = true;
    if (e && p.mcReturned && e.t.mcGhast) hurt(e, 1000, 0, 200, 0, null, W, p.owner);
    explode(W, p.x, y, p.z, p.dmg, p.knock, 48, p.owner, 0, true);
    for (const v of W.units) {
      if (!v.alive || v.team === p.team || v.burrow) continue;
      if ((v.P.x - p.x) ** 2 + (v.P.z - p.z) ** 2 < 50 * 50 && Math.abs(v.body.pts[J.CHEST].y - y) < 80) afflict(v, W, p.owner, 'mcFire', 3);
    }
    fx(W, { kind: 'mc_scorch', x: p.x, y: groundH(p.x, p.z), z: p.z, r: 40, life: 6, max: 6 });
  }
  PROJ_HOOKS.mc_ghastball = {
    tick(p, W) {
      if (!p.mcFrom) p.mcFrom = p.owner;
      if (p.mcReturned) return;
      for (const e of W.units) {
        if (!e.alive || e.team === p.team || e.burrow || e.stun > 0 || e.act === 'attack' || e.t.range || !e.t.reach || e.t.colossal) continue;
        const c = e.body.pts[J.CHEST], dx = p.x - c.x, dy = p.y - c.y, dz = p.z - c.z, R0 = 22 * e.S + p.r + 10;
        if (dx * dx + dy * dy + dz * dz > R0 * R0) continue;
        // One try per fireball, by whoever it reaches first. Players are good at it; other fighters rarely
        // think of it; mobs never do.
        if (p.mcTried) return;
        p.mcTried = true;
        if (e.key.startsWith('mc_') && !e.t.mcPlayer) return;
        if (R() > (e.t.mcPlayer ? 0.25 : 0.03)) return;
        // Return to sender.
        const g = p.mcFrom, tgt = g && g.alive ? g.body.pts[J.CHEST] : { x: p.x - p.vx, y: p.y - p.vy, z: p.z - p.vz };
        const v = aim(p, tgt, PROJ.mc_ghastball.speed * 1.7, 0, false);
        p.vx = v.x; p.vy = v.y; p.vz = v.z; p.team = e.team; p.owner = e; p.hits = []; p.mcReturned = true; p.life = 4;
        startAttack(e); e.fired = true;
        callout(W, e, 'Return to sender!', '#ffaa00');
        SFX.play('thud');
        break;
      }
    },
    hit(p, e, W) { ghastBoom(p, W, p.y, e); return true; },
    ground(p, W, y) { ghastBoom(p, W, y, null); },
  };

  // Blaze fireballs: small, quick, and they set you alight.
  PROJ_HOOKS.mc_blazeball = {
    hit(p, e, W, nx, ny, nz, from) {
      const res = hurt(e, p.dmg * RR(0.85, 1.15), nx * p.knock, 50, nz * p.knock, from, W, p.owner);
      if (res === DODGED) return false;
      if (res === HIT) afflict(e, W, p.owner, 'mcFire', 3);
      p.dead = true;
      glowBits(W, p.x, p.y, p.z, 5, ['#ffd23a', '#ff7a1a'], 50, 2.5);
      return true;
    },
    ground(p, W, y) { p.dead = true; glowBits(W, p.x, y + 2, p.z, 4, ['#ffd23a', '#ff7a1a'], 40, 2.5); },
  };

  // Wither skulls: a small blast and the Wither effect on everyone caught in it. Blue skulls are slower and nastier.
  const skullBoom = (R0, secs) => (p, W, y) => {
    p.dead = true;
    explode(W, p.x, y, p.z, p.dmg, p.knock, R0, p.owner, 0, true);
    for (const e of W.units) {
      if (!e.alive || e.team === p.team || e.burrow) continue;
      if ((e.P.x - p.x) ** 2 + (e.P.z - p.z) ** 2 < (R0 + e.r) ** 2 && Math.abs(e.body.pts[J.CHEST].y - y) < R0 + 40) afflict(e, W, p.owner, 'mcWither', secs);
    }
  };
  const skull = skullBoom(34, 5), blueSkull = skullBoom(64, 8);
  PROJ_HOOKS.mc_skull = { hit(p, e, W) { skull(p, W, p.y); return true; }, ground(p, W, y) { skull(p, W, y); } };
  PROJ_HOOKS.mc_blueskull = { hit(p, e, W) { blueSkull(p, W, p.y); return true; }, ground(p, W, y) { blueSkull(p, W, y); } };

  // The dragon's fireballs leave a lingering cloud of dragon's breath on the ground.
  function breathCloud(W, owner, team, x, z, r, secs, dmg) {
    const y = groundH(x, z);
    fx(W, { kind: 'mc_cloud', x, y, z, r, life: secs, max: secs });
    every(W, 0.5, Math.round(secs * 2), () => {
      for (const e of W.units) {
        if (!e.alive || e.team === team || e.burrow) continue;
        if ((e.P.x - x) ** 2 + (e.P.z - z) ** 2 > (r + e.r) ** 2 || e.P.y - y > 60 * e.S) continue;
        hurt(e, dmg, 0, 0, 0, null, W, owner && owner.alive ? owner : null);
      }
    });
  }
  const dragonBoom = (p, W) => {
    p.dead = true;
    breathCloud(W, p.owner, p.team, p.x, p.z, 62, 5, p.dmg);
    glowBits(W, p.x, groundH(p.x, p.z) + 6, p.z, 16, ['#c45cff', '#ff9cf5', '#7a2cff'], 90, 3.5);
    SFX.play('mc_breath');
  };
  PROJ_HOOKS.mc_dragonball = { hit(p, e, W) { dragonBoom(p, W); return true; }, ground(p, W) { dragonBoom(p, W); } };

  // ---------- the creeper ----------
  const CREEP = { walk: true };        // fusing: still inching forward, slowly
  const HOLD = {};                     // busy: stand still
  function creeperBoom(u, W) {
    const c = u.body.pts[J.CHEST], t = u.t;
    u.burrow = true;                   // the blast spares only the creeper itself
    explode(W, c.x, c.y, c.z, t.dmg, t.knock, t.blast, u, 0, true);
    // Its own side gets caught too, if not as badly.
    for (const e of W.units) {
      if (!e.alive || e.team !== u.team || e.burrow) continue;
      const q = e.body.pts[J.CHEST], dx = q.x - c.x, dy = q.y - c.y, dz = q.z - c.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      if (d > t.blast + e.r) continue;
      const f = 1 - d / (t.blast + e.r), k = t.knock * f * 0.5;
      hurt(e, e.t.mtick === 'creeper' ? 0 : t.dmg * f * 0.25, dx / d * k, k * 0.6, dz / d * k, null, W, u, BLAST);
    }
    u.burrow = false;
    u.vanished = true;
    kill(u, W, null);
    fx(W, { kind: 'mc_crater', x: c.x, y: groundH(c.x, c.z), z: c.z, r: t.blast * 0.55, life: 10, max: 10 });
    puff(W, c.x, c.y, c.z, 16, '#e8e8e8', 140, 10);
    if (t.mcCharged) W.flashes.push({ x: c.x, y: c.y, z: c.z, life: 0.4, max: 0.4, r: t.blast * 1.4, bolt: true });
  }
  // Lightning (Thor, Zeus, Pikachu and friends) turns a creeper into a charged creeper.
  const LIGHTNING = /thor|zeus|pikachu|raichu|zapdos|jolteon|palpatine|sidious|enel|shazam|storm|electro|raiden|kaminari|thunder|lightning|zap/i;
  const isLightning = s => !!s && ((s.t.chain && s.t.style === 'cast') || LIGHTNING.test(s.key));
  HURT_HOOKS.mc_creeper = (e, dmg, from, W, src) => {
    if (!e.t.mcCharged && isLightning(src)) {
      swapType(e, 'mc_charged');
      callout(W, e, 'Charged!', '#55ffff');
      const c = e.body.pts[J.CHEST];
      glowBits(W, c.x, c.y, c.z, 16, ['#7fd6ff', '#ffffff'], 90, 3);
      return dmg * 0.2;
    }
    return dmg;
  };

  // ---------- endermen ----------
  function enderDodge(e, W) {
    if (e.mcTpPend || !e.alive) return;
    e.mcTpPend = true;
    later(W, DT, () => {
      e.mcTpPend = false;
      if (!e.alive || e.held || e.grabbed) return;
      const s = spotNear(e, e.P.x, e.P.z, 80, 170);
      if (!s) return;
      teleport(e, W, s.x, s.z);
      SFX.play('mc_tp');
    });
  }
  HURT_HOOKS.mc_ender = (e, dmg, from, W, src) => {
    if (ranged(from, src)) { enderDodge(e, W); return 0; }
    return dmg;
  };

  // ---------- Steve and Alex: a Totem of Undying, if they took one off an Evoker ----------
  HURT_HOOKS.mc_player = (e, dmg) => {
    if (e.mcTotem && e.hp - dmg <= 0 && e.alive) {
      e.mcTotem = false;
      e.hp = e.t.hp * 0.35; e.ward = Math.max(e.ward, 5); e.stun = 0;
      return 0;
    }
    return dmg;
  };
  const totemPop = (e, W) => {
    const c = e.body.pts[J.CHEST];
    glowBits(W, c.x, c.y, c.z, 30, ['#f4e04a', '#7ee05a', '#ffffff'], 140, 3.5);
    fx(W, { kind: 'mc_totem', u: e, life: 1.2, max: 1.2 });
    callout(W, e, 'Totem of Undying!', '#ffff55', true);
    SFX.play('mc_totem');
  };
  // Wraps mc_player to show the pop.
  const basePlayer = HURT_HOOKS.mc_player;
  HURT_HOOKS.mc_player = (e, dmg, from, W, src, flags) => {
    const had = e.mcTotem, out = basePlayer(e, dmg, from, W, src, flags);
    if (had && !e.mcTotem) totemPop(e, W);
    return out;
  };

  // Zombified piglins: hit one and the whole pack comes for you.
  HURT_HOOKS.mc_zpiglin = (e, dmg, from, W, src) => {
    if (src && src.alive && src.team !== e.team && !(e.mcAngerT > W.time)) {
      e.mcAngerT = W.time + 3;
      for (const a of alliesNear(e, W, e.P.x, e.P.z, 260)) if (a.key === 'mc_zpiglin') { a.target = src; a.retarget = 3; a.inspired = Math.max(a.inspired, 5); }
    }
    return dmg;
  };

  // The Wither: untouchable while it charges up, and once below half health its armour turns arrows.
  HURT_HOOKS.mc_wither = (e, dmg, from, W, src) => {
    if (e.mcSpawn > 0) return 0;
    if (e.mcArmour && ranged(from, src)) {
      if (!(e.mcPing > W.time)) { e.mcPing = W.time + 0.4; const c = e.body.pts[J.CHEST]; sparks(W, c.x, c.y, c.z, 4); SFX.play('clank'); }
      return 0;
    }
    return dmg;
  };

  // ---------- deaths ----------
  // Villagers killed by zombies get up again as zombie villagers.
  DEATHS.mc_villager = (e, W, src) => {
    if (!src || !src.t.mcZombie || R() > 0.65) return;
    const z = spawnFor(W, 'mc_zombievillager', e.P.x, e.P.z, src, src.home);
    z.mcNoCall = true;
    e.vanished = true;
    callout(W, z, 'Hrrmmm...', '#55aa55');
    puff(W, e.P.x, e.P.y, e.P.z, 8, '#7fa86a', 50, 5);
    SFX.play('mc_groan');
  };
  // A creeper shot by a skeleton drops a music disc.
  DEATHS.mc_creeper = (e, W, src) => {
    if (src && src.key === 'mc_skeleton') { callout(W, e, '♪ Music disc! ♪', '#55ffff'); SFX.play('chime'); }
  };
  // Big slimes split into medium ones, medium into small.
  DEATHS.mc_slime = (e, W) => {
    const next = e.t.mcSize === 3 ? 'mc_slime_m' : e.t.mcSize === 2 ? 'mc_slime_s' : null;
    if (!next) return;
    const n = 2 + (R() < 0.4 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const a = R() * TAU, r = 10 * e.S;
      const s = spawnFor(W, next, e.P.x + dcos(a) * r, e.P.z + dsin(a) * r, e, e.home);
      launch(s, dcos(a) * 120, 180, dsin(a) * 120);
    }
    e.vanished = true;
    puff(W, e.P.x, e.P.y, e.P.z, 10, '#7ccf5a', 80, 6);
    SFX.play('mc_squish');
  };
  // The chicken goes down; the baby zombie riding it keeps coming.
  DEATHS.mc_jockey = (e, W) => {
    const b = spawnFor(W, 'mc_babyzombie', e.P.x, e.P.z, e, e.home);
    b.mcNoCall = true; b.stun = 0.3;
    e.vanished = true;
    puff(W, e.P.x, e.P.y, e.P.z, 10, '#ffffff', 70, 4);
    fx(W, { kind: 'mc_feathers', x: e.P.x, y: e.P.y, z: e.P.z, life: 1.2, max: 1.2 });
    SFX.play('mc_cluck');
  };
  // Evokers drop a Totem of Undying; if Steve or Alex did it, they pick it up.
  DEATHS.mc_evoker = (e, W, src) => {
    if (src && src.alive && src.t.mcPlayer && !src.mcTotem) { src.mcTotem = true; callout(W, src, '+1 Totem of Undying', '#ffff55'); SFX.play('chime'); }
  };
  // End crystals go off like bombs; if one was healing the dragon, it hurts the dragon too.
  DEATHS.mc_crystal = (e, W, src) => {
    const c = e.body.pts[J.CHEST];
    e.vanished = true;
    explode(W, c.x, c.y, c.z, 60, 800, 70, src || e, 0, false);
    const d = e.owner;
    if (d && d.alive && e.mcHealing) { hurt(d, 120, 0, 0, 0, null, W, src); callout(W, d, 'ROAR!', '#c45cff'); SFX.play('mc_dragon'); }
  };
  DEATHS.mc_dragon = (e, W) => {
    for (const c of W.units) if (c.alive && c.key === 'mc_crystal' && c.owner === e) kill(c, W, null);
    fx(W, { kind: 'mc_dragondeath', x: e.P.x, y: e.P.y, z: e.P.z, s: e.S, life: 3, max: 3 });
    callout(W, e, 'The End?', '#c45cff', true);
    SFX.play('mc_dragon');
  };
  DEATHS.mc_wither = (e, W) => {
    const c = e.body.pts[J.CHEST];
    W.flashes.push({ x: c.x, y: c.y, z: c.z, life: 0.5, max: 0.5, r: 120 });
    fx(W, { kind: 'mc_netherstar', x: c.x, y: groundH(c.x, c.z), z: c.z, life: 8, max: 8 });
    SFX.play('mc_wither');
  };
  DEATHS.mc_hurtsound = () => SFX.play('mc_oof');

  // ---------- starts ----------
  // One zombie in three can call for help once it's hurt.
  STARTS.mc_zombie = u => { u.mcCall = !u.mcNoCall && R() < 0.35; };
  // The Warden digs its way up out of the ground.
  STARTS.mc_warden = (u, W) => {
    u.burrow = true; u.mcEmerge = 2.6;
    SFX.play('mc_dig');
  };
  // The Wither swells up for a few seconds, untouchable, then bursts.
  STARTS.mc_wither = (u, W) => {
    u.mcSpawn = 3.2;
    callout(W, u, '*the Wither awakens*', '#aaaaaa');
    SFX.play('mc_wither');
  };
  // The Ender Dragon brings her end crystals: along the end stone steps at the back of the End (the pillars there
  // already have their own), or around her anywhere else.
  STARTS.mc_dragon = (u, W) => {
    const spots = isEnd()
      ? [[-560, 10], [-220, 10], [220, 10], [560, 10]]
      : [0, 1, 2, 3].map(i => { const a = i * TAU / 4 + 0.4; return [u.P.x + dcos(a) * 140, u.P.z + dsin(a) * 120]; });
    for (const [x, z] of spots) {
      const c = spawnFor(W, 'mc_crystal', x, z, u, u.home);
      c.owner = u;
    }
    u.mcMode = 'circle'; u.mcModeT = RR(8, 11);
    callout(W, u, '*ROAR*', '#c45cff', true);
    SFX.play('mc_dragon');
  };

  // ---------- per-unit ticks ----------
  const MT = {}, STRIKE = {};
  TICKS.mc_tick = (u, W, active, T) => {
    TICKS.aot(u, W, active, T);
    if (!active || !u.alive) return;
    // A blow just landed: let the unit's own on-hit effect follow it.
    if (u.t.mstrike && u.act === 'attack' && u.fired && u.mcAlt !== u.alt) { u.mcAlt = u.alt; STRIKE[u.t.mstrike](u, W, u.target); }
    if (u.t.mtick && MT[u.t.mtick]) MT[u.t.mtick](u, W, T);
    // Players with a bow know to shoot the End crystals first.
    if (u.t.mcPlayer && u.t.range && (u.mcCrys = (u.mcCrys || 0) - DT) <= 0) {
      u.mcCrys = 0.5;
      let best = null, bd = (u.t.range + 30) ** 2;
      for (const c of W.units) {
        if (!c.alive || !c.t.mcCrystal || c.team === u.team) continue;
        const d2 = (c.P.x - u.P.x) ** 2 + (c.P.z - u.P.z) ** 2;
        if (d2 < bd) { bd = d2; best = c; }
      }
      if (best) { u.target = best; u.retarget = 0.6; }
    }
  };
  // Struck by a Wither Skeleton's sword: withering.
  STRIKE.wither = (u, W, T) => {
    if (!alive(T)) return;
    const v = dirTo(u, T);
    if (v.d < u.t.reach * 1.25 + T.r) afflict(T, W, u, 'mcWither', 5);
  };
  // The Iron Golem's swing throws its victim up into the air.
  STRIKE.golem = (u, W, T) => {
    if (!alive(T) || T.t.colossal) return;
    const v = dirTo(u, T);
    if (v.d > u.t.reach * 1.25 + T.r) return;
    launch(T, v.x * 60, 440 / Math.max(1, Math.sqrt(T.mass)), v.z * 60);
    if (!T.t.steadfast) { T.stun = Math.max(T.stun, 0.6); T.act = 'idle'; }
  };

  MT.zombie = u => { if (R() < DT * 0.06) SFX.play('mc_groan'); };

  // Creepers: within a few steps of anyone, the fuse starts; get away fast enough and it fizzles out.
  MT.creeper = (u, W) => {
    const R0 = 38 * u.S;
    let near = false, close = false;
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.burrow || e.hidden) continue;
      if (e.t.fly && e.P.y - groundH(e.P.x, e.P.z) > 60) continue;
      const dx = e.P.x - u.P.x, dz = e.P.z - u.P.z, d2 = dx * dx + dz * dz;
      if (d2 < (R0 + e.r) ** 2) { near = true; break; }
      if (d2 < (R0 * 2.3 + e.r) ** 2) close = true;
    }
    if (near || (u.mcFuse > 0.05 && close)) {
      if (!(u.mcFuse > 0)) { u.mcFuse = 0; SFX.play('mc_hiss'); }
      u.mcFuse += DT;
      if (u.stun <= 0) { u.casting = Math.max(u.casting, DT * 2); u.castSk = CREEP; u.castPose = null; }
      u.slow = Math.max(u.slow, DT * 2);
      if (u.mcFuse >= u.t.fuse) creeperBoom(u, W);
    } else if (u.mcFuse > 0) u.mcFuse = Math.max(0, u.mcFuse - DT * 1.5);
  };

  // Villagers: run from anything hostile nearby (along the edge if they're cornered), mutter, and if three or
  // more of them are scared together they summon an Iron Golem.
  MT.villager = (u, W) => {
    let threat = null, td = 220 * 220;
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.burrow || e.hidden || e.t.mcCrystal) continue;
      const d2 = (e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2;
      if (d2 < td) { td = d2; threat = e; }
    }
    if ((u.mcHmm = (u.mcHmm == null ? RR(1, 6) : u.mcHmm) - DT) <= 0) {
      u.mcHmm = RR(6, 12);
      const lines = threat ? ['Hrrm!', 'Hurr!', 'Hrmm!!'] : ['Hmm.', 'Hrmm?', 'Huh.', 'Hmmm...'];
      callout(W, u, lines[Math.floor(R() * lines.length)], '#c8a070');
      SFX.play('mc_hmm');
    }
    let guarded = false;
    for (const e of W.units) if (e.alive && e.team === u.team && e.key !== 'mc_villager' && !e.t.mcCrystal) { guarded = true; break; }
    if (threat) {
      u.target = threat; u.retarget = 0.3;
      // With no one left to protect them, there is nowhere to run: they just stand there.
      if (u.stun <= 0 && guarded) {
        // Away from the threat, steered back in from the edges of the field.
        let ax = u.P.x - threat.P.x, az = u.P.z - threat.P.z;
        const L = Math.sqrt(ax * ax + az * az) || 1;
        ax /= L; az /= L;
        const m = 70;
        if (u.P.x < -FIELD_X + m) ax += 2; if (u.P.x > FIELD_X - m) ax -= 2;
        if (u.P.z < m) az += 2; if (u.P.z > FIELD_Z - m) az -= 2;
        const L2 = Math.sqrt(ax * ax + az * az) || 1;
        u.fx = ax / L2; u.fz = az / L2;
        u.casting = Math.max(u.casting, DT * 2); u.castSk = CREEP; u.castPose = 'mc_panic';
      }
    }
    // Gossip: enough frightened villagers together call an Iron Golem (one at a time per side, and not too often).
    if ((u.mcGossip = (u.mcGossip == null ? RR(0.5, 1.5) : u.mcGossip) - DT) <= 0) {
      u.mcGossip = 1;
      const B = battle(W);
      if (!threat || W.time < B.golemNext[u.team] || B.golems[u.team] >= 1) return;
      for (const e of W.units) if (e.alive && e.team === u.team && e.mcVillageGolem) return;
      const near = alliesNear(u, W, u.P.x, u.P.z, 150).filter(a => a.key === 'mc_villager');
      if (near.length < 2) return;
      let cx = u.P.x, cz = u.P.z;
      for (const a of near) { cx += a.P.x; cz += a.P.z; }
      cx /= near.length + 1; cz /= near.length + 1;
      const g = spawnFor(W, 'mc_irongolem', cx - (threat.P.x - cx) * 0.2, cz - (threat.P.z - cz) * 0.2, u, u.team);
      g.mcVillageGolem = true; g.stun = 0.4;
      B.golemNext[u.team] = W.time + 40; B.golems[u.team]++;
      puff(W, g.P.x, g.P.y, g.P.z, 16, '#d8d8d0', 90, 8);
      callout(W, u, 'HRRMM!!', '#ffaa00', true);
      SFX.play('mc_golem');
    }
  };

  // Skeletons strafe from side to side while they shoot.
  MT.skeleton = (u, W, T) => {
    if (R() < DT * 0.03) SFX.play('mc_bones');
    if (!alive(T) || u.act === 'attack' || u.casting > 0 || u.stun > 0) return;
    if ((u.mcStrafe = (u.mcStrafe == null ? RR(1, 3) : u.mcStrafe) - DT) > 0) return;
    u.mcStrafe = RR(1.8, 3.2);
    const v = dirTo(u, T);
    if (v.d > u.t.range) return;
    const side = R() < 0.5 ? -1 : 1;
    for (const j of [J.PELVIS, J.CHEST, J.HEAD]) addVel(u.body.pts[j], -v.z * side * 150, 60, v.x * side * 150);
    u.anchored = false;
  };

  MT.spider = u => { if (R() < DT * 0.04) SFX.play('mc_spider'); };

  // Snow golems melt somewhere hot, and leave a trail of snow behind them.
  MT.snowgolem = (u, W) => {
    if (hotMap()) {
      u.hp -= 4 * DT; u.hitFlash = Math.max(u.hitFlash, 0.02);
      if (R() < DT * 3) puff(W, u.P.x, u.P.y + 20, u.P.z, 1, '#e8f4ff', 20, 3);
      if (u.hp <= 0) { kill(u, W, null); return; }
    }
    const dx = u.P.x - (u.mcSnowX == null ? 1e9 : u.mcSnowX), dz = u.P.z - (u.mcSnowZ || 0);
    if (dx * dx + dz * dz > 18 * 18 && !hotMap()) {
      u.mcSnowX = u.P.x; u.mcSnowZ = u.P.z;
      fx(W, { kind: 'mc_snow', x: u.P.x, y: groundH(u.P.x, u.P.z), z: u.P.z, life: 10, max: 10 });
    }
  };

  // Endermen hate water.
  MT.ender = (u, W) => {
    if (R() < DT * 0.05) SFX.play('mc_ender');
    if (inWater(u.P.x, u.P.z)) { u.hp -= 20 * DT; u.hitFlash = 0.05; enderDodge(u, W); if (u.hp <= 0) kill(u, W, null); }
  };

  // Slimes get about in hops.
  MT.slime = (u, W, T) => {
    if (!alive(T) || u.stun > 0 || u.act === 'attack') return;
    if ((u.mcHop = (u.mcHop == null ? RR(0.2, 1) : u.mcHop) - DT) > 0) return;
    u.mcHop = RR(0.8, 1.1);
    const v = dirTo(u, T);
    if (v.d < (u.t.reach + T.r) * 0.9) return;
    const k = Math.min(1, (v.d - u.t.reach) / 120);
    launch(u, v.x * 150 * k, 190 + 20 * u.S, v.z * 150 * k);
    u.anchored = false;
    if (u.S > 1) SFX.play('mc_squish');
  };

  // Vexes don't last: after half a minute they start to wither away.
  MT.vex = (u, W) => {
    if ((u.mcLife = (u.mcLife == null ? RR(24, 32) : u.mcLife) - DT) > 0) return;
    u.hp -= 8 * DT; u.hitFlash = 0.03;
    if (u.hp <= 0) kill(u, W, null);
  };

  // The Ghast's mournful cry.
  MT.ghast = u => { if (R() < DT * 0.08) SFX.play('mc_ghast'); };
  MT.blaze = u => { if (R() < DT * 0.06) SFX.play('mc_blazebreath'); };

  // Piglin brutes don't belong in the Overworld: after a while there they shake, and turn into zombified piglins.
  MT.brute = (u, W) => {
    if (inNether()) return;
    if ((u.mcZT = (u.mcZT == null ? 15 : u.mcZT) - DT) > 0) return;
    morph(u, 'mc_zpiglin', W);
    callout(W, u, '*zombifies*', '#e0a0a0');
    puff(W, u.P.x, u.P.y + 10, u.P.z, 10, '#d9a0a0', 60, 5);
    SFX.play('mc_groan');
  };

  // Golems: the poppy, and nothing else on their minds.
  MT.golem = () => {};

  // The Wither: charging up at the start, then three heads of skulls; at half health, armour and skeleton guards.
  MT.wither = (u, W) => {
    if (u.mcSpawn > 0) {
      u.mcSpawn -= DT;
      u.casting = Math.max(u.casting, DT * 2); u.castSk = HOLD; u.castPose = 'raise';
      u.hp = Math.min(u.t.hp, u.hp + u.t.hp * DT / 3.2);
      if (u.mcSpawn <= 0) {
        const c = u.body.pts[J.CHEST];
        u.burrow = true;
        explode(W, c.x, c.y, c.z, 110, 1300, 170, u, 0, true);
        u.burrow = false;
        callout(W, u, '*BOOM*', '#aaaaaa');
      }
      return;
    }
    if (!u.mcArmour && u.hp < u.t.hp * 0.5) {
      u.mcArmour = true;
      callout(W, u, 'Wither Armour', '#aaaaaa', true);
      for (let i = 0; i < 3; i++) {
        const a = i * TAU / 3 + R(), s = spawnFor(W, 'mc_witherskel', u.P.x + dcos(a) * 70, u.P.z + dsin(a) * 70, u, u.home);
        puff(W, s.P.x, s.P.y, s.P.z, 8, '#2a2a2a', 60, 6);
      }
      SFX.play('mc_wither');
    }
  };

  // The Warden is blind. It hunts by vibrations (footsteps, blows, spells) and by smell, getting angrier at
  // whoever it notices most, and goes for the angriest one.
  MT.warden = (u, W) => {
    if (u.mcEmerge > 0) {
      u.mcEmerge -= DT;
      u.casting = Math.max(u.casting, DT * 2); u.castSk = HOLD; u.castPose = 'raise';
      if (R() < 0.4) puff(W, u.P.x + RR(-20, 20), groundH(u.P.x, u.P.z) + 3, u.P.z + RR(-20, 20), 1, '#3a3226', 60, 6);
      if (u.mcEmerge <= 0) { u.burrow = false; W.shake = Math.max(W.shake, 6); SFX.play('mc_roar'); }
      return;
    }
    const A = u.mcAnger || (u.mcAnger = new Map());
    if ((u.mcListen = (u.mcListen || 0) - DT) <= 0) {
      u.mcListen = 0.25;
      for (const e of W.units) {
        if (!e.alive || e.team === u.team || e.burrow) continue;
        const dx = e.P.x - u.P.x, dz = e.P.z - u.P.z, d = Math.sqrt(dx * dx + dz * dz);
        if (d > 480) continue;
        const mv = Math.abs(e.P.x - e.P.px) + Math.abs(e.P.z - e.P.pz);
        let n = 0;
        if (e.act === 'attack' || e.casting > 0) n += 9;
        if (mv > 0.4) n += 4;
        if (d < 70 + e.r) n += 18;
        if (n) A.set(e.id, (A.get(e.id) || 0) + n * (1 - d / 620));
      }
      for (const [id, a] of A) { if (a <= 1) A.delete(id); else A.set(id, Math.min(150, a - 1)); }
    }
    let best = null, ba = 0;
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.burrow) continue;
      const a = A.get(e.id) || 0;
      if (a > ba) { ba = a; best = e; }
    }
    u.mcRage = ba;
    if (best && ba >= 10) {
      u.target = best; u.retarget = 0.3;
      if (ba >= 60) u.buff = Math.max(u.buff, 0.3);      // angry: it charges
    } else u.slow = Math.max(u.slow, DT * 2);          // nothing heard: a slow, sniffing shuffle
    if (R() < DT * (ba >= 60 ? 1.2 : 0.4)) SFX.play('mc_heartbeat');
  };

  // The Ender Dragon: circles the island shooting dragon's breath, swoops through the enemy, and now and then
  // lands to fight up close (the only time anyone with a sword can reach her).
  const dragonCentre = () => ({ x: 0, z: isEnd() ? 280 : FIELD_Z / 2 });
  MT.dragon = (u, W, T) => {
    const mode = u.mcMode || (u.mcMode = 'circle');
    u.mcModeT = (u.mcModeT == null ? 10 : u.mcModeT) - DT;
    if (R() < DT * 0.08) SFX.play('mc_wings');
    const p = u.P;
    if (mode === 'circle') {
      const C = dragonCentre(), dx = p.x - C.x, dz = p.z - C.z, r = Math.sqrt(dx * dx + dz * dz) || 1, R0 = 300;
      const s = u.mcSpin || (u.mcSpin = u.home === 0 ? 1 : -1);
      let hx = -dz / r * s + dx / r * (R0 - r) / R0 * 1.6, hz = dx / r * s + dz / r * (R0 - r) / R0 * 1.6;
      const L = Math.sqrt(hx * hx + hz * hz) || 1;
      u.fx = hx / L; u.fz = hz / L;
      if (u.mcModeT <= 0 && alive(T)) {
        u.mcCycle = (u.mcCycle || 0) + 1;
        u.mcHit = [];
        if (u.mcCycle % 2 === 0) {
          // Perch: down beside the target (on solid ground), facing the fight.
          const v = dirTo(T, u), s2 = inField(T.P.x + v.x * 70, T.P.z + v.z * 70);
          const ok = onGround({ x: s2.x, y: 0, z: s2.z }) && groundH(s2.x, s2.z) < 30;
          u.mcPerch = ok ? s2 : inField(T.P.x, T.P.z);
          u.mcMode = 'perchgo'; u.mcModeT = 6; swapType(u, 'mc_dragons');
          callout(W, u, '*the dragon lands*', '#c45cff');
        } else {
          u.mcMode = 'swoop'; u.mcModeT = 4.5; u.mcSwoop = T; swapType(u, 'mc_dragons');
        }
        SFX.play('mc_dragon');
      }
      return;
    }
    if (mode === 'swoop' || mode === 'perchgo') {
      const tgt = mode === 'swoop' ? (alive(u.mcSwoop) ? u.mcSwoop.P : null) : u.mcPerch;
      if (tgt) {
        const dx = tgt.x - p.x, dz = tgt.z - p.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
        u.fx = dx / d; u.fz = dz / d;
        if (mode === 'perchgo' && d < 50) { u.mcMode = 'perch'; u.mcModeT = RR(9, 12); swapType(u, 'mc_dragonp'); return; }
        if (mode === 'swoop' && d < 40) u.mcModeT = Math.min(u.mcModeT, 0.6);
      }
      // Anyone in her path is bowled over.
      if ((u.mcRam = (u.mcRam || 0) - DT) <= 0) {
        u.mcRam = 0.1;
        const h = u.body.pts[J.CHEST], hx = h.x + u.fx * 14 * u.S, hz = h.z + u.fz * 14 * u.S;
        for (const e of enemiesNear(u, W, hx, hz, 20 * u.S)) {
          if (u.mcHit.includes(e.id) || e.P.y - groundH(e.P.x, e.P.z) > 120) continue;
          u.mcHit.push(e.id);
          hurt(e, 35, u.fx * 450, 380, u.fz * 450, null, W, u);
          W.shake = Math.max(W.shake, 4);
          SFX.play('thud');
        }
      }
      if (u.mcModeT <= 0) {
        if (mode === 'perchgo') { u.mcMode = 'perch'; u.mcModeT = RR(9, 12); swapType(u, 'mc_dragonp'); }
        else { u.mcMode = 'circle'; u.mcModeT = RR(6, 9); swapType(u, 'mc_dragon'); }
      }
      return;
    }
    if (mode === 'perch' && u.mcModeT <= 0) {
      u.mcMode = 'circle'; u.mcModeT = RR(7, 10); swapType(u, 'mc_dragon');
      for (const e of enemiesNear(u, W, p.x, p.z, 110)) shove(e, p.x, p.z, 500, 300, W, u, 10);
      puff(W, p.x, groundH(p.x, p.z) + 4, p.z, 14, '#d8d4c4', 120, 9);
      SFX.play('mc_wings');
    }
  };

  // End crystals: the nearest one to the dragon keeps healing her.
  MT.crystal = (u, W) => {
    // Crystals sit on their bases: blasts don't move them.
    if (!u.mcHome) u.mcHome = { x: u.P.x, z: u.P.z };
    const ox = u.mcHome.x - u.P.x, oz = u.mcHome.z - u.P.z;
    if (ox * ox + oz * oz > 1) for (const q of u.body.pts) { q.x += ox; q.z += oz; q.px = q.x; q.pz = q.z; }
    const d = u.owner;
    u.mcHealing = false;
    if (!d || !d.alive || d.hp >= d.t.hp) return;
    let best = null, bd = Infinity;
    for (const c of W.units) {
      if (!c.alive || c.key !== 'mc_crystal' || c.owner !== d) continue;
      const k = (c.P.x - d.P.x) ** 2 + (c.P.z - d.P.z) ** 2;
      if (k < bd) { bd = k; best = c; }
    }
    if (best !== u || bd > 900 * 900) return;
    u.mcHealing = true;
    d.hp = Math.min(d.t.hp, d.hp + 12 * DT);
    fx(W, { kind: 'mc_beam', a: u, b: d, life: DT * 1.5, max: DT * 1.5 });
  };

  // ---------- poses ----------
  Object.assign(CAST_POSES, {
    mc_bow: (u, k) => ({ r: [15 - 12 * Math.min(1, k * 1.4), 4, 1, 1, 0.15, 0], l: [18, 4, -1, 1, 0.15, 0] }),
    mc_xbow: () => ({ r: [12, 2, 3, 1, 0.05, 0], l: [18, 3, -1, 1, 0.05, 0] }),
    mc_eat: (u, k, t) => ({ r: [7, 9 + dsin(t * 18) * 1.5, 2, -0.2, 1, -0.3], l: [1, -18, -6, 0.1, -1, 0] }),
    mc_drink: () => ({ r: [6, 12, 2, 0.4, 1, -0.2], l: [1, -18, -6, 0.1, -1, 0] }),
    mc_crit: (u, k) => (k < 0.6 ? { r: [-2, 15, 6, -0.4, 1, 0], l: [8, 4, -6, 0.6, 0.4, 0] } : { r: [18, -5, 5, 1, -0.7, 0], l: [8, -4, -6, 0.6, -0.4, 0] }),
    mc_offer: () => ({ r: [16, 2, 4, 1, 0.2, 0], l: [1, -18, -6, 0.1, -1, 0] }),
    mc_sonic: (u, k) => (k < 0.8 ? { r: [-5, 2, 11, -0.6, 0.2, 0.8], l: [-5, 2, -11, -0.6, 0.2, -0.8] } : { r: [16, 4, 8, 1, 0.1, 0.2], l: [16, 4, -8, 1, 0.1, -0.2] }),
    mc_sniff: () => ({ r: [4, -14, 8, 0.2, -1, 0], l: [4, -14, -8, 0.2, -1, 0] }),
    mc_panic: (u, k, t) => { const s = dsin(t * 14 + u.phase) * 6; return { r: [s, -12, 7, 0.1, -1, 0], l: [-s, -12, -7, 0.1, -1, 0] }; },
  });

  // ---------- abilities ----------
  // Generic: s.n projectiles of kind s.proj at the target, fanned s.fan radians apart, from s.from.
  SKILLS.mc_shoot = {
    cast(u, W, T, d, s) {
      const n = s.n || 1;
      for (let i = 0; i < n; i++) later(W, (s.delay || 0.2) + i * (s.gap || 0), () => {
        if (!u.alive) return;
        const tgt = alive(T) ? T : nearestEnemy(u, W.units);
        if (!tgt) return;
        const pts = u.body.pts, S = u.S;
        const src = s.from === 'head' ? pts[J.HEAD] : s.from === 'lhand' ? pts[J.LHAND] : s.from === 'chest' ? pts[J.CHEST] : pts[J.RHAND];
        const from = { x: src.x + u.fx * 4 * S, y: src.y + (s.up || 2) * S, z: src.z + u.fz * 4 * S };
        const P0 = PROJ[s.proj];
        let v = lead(u, tgt, P0.speed, GRAV * P0.g, false);
        if (n > 1 && s.fan) {
          const a = (i - (n - 1) / 2) * s.fan, c = dcos(a), sn = dsin(a);
          v = { x: v.x * c - v.z * sn, y: v.y, z: v.x * sn + v.z * c };
        }
        const p = spawnProj(W, s.proj, from, jitter(v, SPREAD[s.proj] || 0), u);
        p.dmg = s.dmg; p.knock = s.knock || 200;
        if (s.sound) SFX.play(s.sound);
      });
    },
  };
  // Steve's bow: he stops, draws, and looses one arrow.
  SKILLS.mc_bow = {
    cast(u, W, T, d, s) {
      later(W, (s.lock || 1) * 0.85, () => {
        if (!u.alive) return;
        const tgt = alive(T) ? T : nearestEnemy(u, W.units);
        if (!tgt) return;
        const P0 = PROJ.mc_arrow, from = u.body.pts[J.LHAND];
        const p = spawnProj(W, 'mc_arrow', from, jitter(lead(u, tgt, P0.speed, GRAV * P0.g, false), SPREAD.mc_arrow), u);
        p.dmg = s.dmg; p.knock = s.knock || 200;
        SFX.play('twang');
      });
    },
  };
  // A jump and a falling critical hit.
  SKILLS.mc_crit = {
    cast(u, W, T, d, s) {
      const fl = 0.42, vy = GRAV * fl / 2, v = dirTo(u, T), vh = Math.max(0, v.d - 24) / fl;
      for (const q of u.body.pts) addVel(q, v.x * vh, vy, v.z * vh);
      u.anchored = false;
      later(W, fl * 0.85, () => {
        if (!u.alive || !T.alive) return;
        const w = dirTo(u, T);
        if (w.d > (u.t.reach + T.r) * 1.7) return;
        hurt(T, s.dmg * RR(0.9, 1.1), w.x * 380, 140, w.z * 380, u.P, W, u);
        const c = T.body.pts[J.CHEST];
        fx(W, { kind: 'mc_crit', x: c.x, y: c.y, z: c.z, life: 0.6, max: 0.6 });
        SFX.play('hit');
      });
    },
  };
  // Sweeping edge: everyone in the arc in front.
  SKILLS.mc_sweep = {
    cast(u, W, T, d, s) {
      later(W, 0.22, () => {
        if (!u.alive) return;
        for (const e of inFront(u, W, 22 * u.S, 34 * u.S)) hurt(e, s.dmg * RR(0.9, 1.1), u.fx * s.knock, s.knock * 0.35, u.fz * s.knock, u.P, W, u);
        fx(W, { kind: 'mc_sweep', u, life: 0.25, max: 0.25 });
        SFX.play('mc_sweep');
      });
    },
  };
  // A quick sword swing (Alex, when someone gets too close for the bow).
  SKILLS.mc_slash = {
    cast(u, W, T, d, s) {
      later(W, 0.22, () => {
        if (!u.alive || !T.alive) return;
        const v = dirTo(u, T);
        if (v.d > 52 + T.r) return;
        hurt(T, s.dmg * RR(0.85, 1.15), v.x * s.knock, s.knock * 0.4, v.z * s.knock, u.P, W, u);
        SFX.play('hit');
      });
    },
  };
  // Food: a steak (Steve) or a golden apple (Alex: a shield of absorption hearts and regeneration as well).
  SKILLS.mc_eat = {
    cast(u, W, T, d, s) {
      const L = s.lock || 1.6;
      every(W, 0.32, Math.floor(L / 0.32), () => {
        if (!u.alive) return false;
        const h = u.body.pts[J.HEAD];
        puff(W, h.x + u.fx * 7, h.y - 3, h.z + u.fz * 7, 2, s.golden ? '#f4d03f' : '#8a5a3a', 30, 1.6);
        SFX.play('mc_eat');
      });
      later(W, L * 0.95, () => {
        if (!u.alive) return;
        u.hp = Math.min(u.t.hp, u.hp + u.t.hp * s.heal);
        if (s.golden) {
          u.ward = Math.max(u.ward, 6);
          every(W, 0.5, 8, () => { if (!u.alive) return false; u.hp = Math.min(u.t.hp, u.hp + 5); });
        }
        const c = u.body.pts[J.CHEST];
        glowBits(W, c.x, c.y + 10, c.z, 8, s.golden ? ['#ffd84a', '#ff5555'] : ['#ff5555', '#ffaaaa'], 40, 2.5);
        SFX.play('mc_burp');
      });
    },
  };
  // An ender pearl, thrown back towards her own side: wherever it lands, Alex is there.
  SKILLS.mc_pearl = {
    when: (u, W) => enemiesNear(u, W, u.P.x, u.P.z, 75).length > 0,
    cast(u, W, T, d, s) {
      const back = u.home === 0 ? -1 : 1;
      const v = dirTo(T, u);
      let ax = v.x + back * 1.2, az = v.z;
      const L = Math.sqrt(ax * ax + az * az) || 1;
      const to = inField(u.P.x + ax / L * (s.dist || 230), u.P.z + az / L * (s.dist || 230));
      const from = u.body.pts[J.RHAND], P0 = PROJ.mc_pearl;
      const p = spawnProj(W, 'mc_pearl', from, aim(from, { x: to.x, y: groundH(to.x, to.z), z: to.z }, P0.speed, GRAV * P0.g, false), u);
      p.dmg = 0; p.knock = 0;
      SFX.play('whoosh');
    },
  };
  // Skeletons skip back out of reach.
  SKILLS.mc_back = {
    cast(u, W, T) {
      const v = dirTo(u, T);
      for (const j of [J.PELVIS, J.CHEST, J.HEAD]) addVel(u.body.pts[j], -v.x * 230, 140, -v.z * 230);
      u.anchored = false;
    },
  };
  // Zombie reinforcements: another zombie claws its way up nearby.
  SKILLS.mc_reinforce = {
    when: u => !!u.mcCall,
    cast(u, W) {
      u.mcCall = false;
      const a = R() * TAU, z = spawnFor(W, 'mc_zombie', u.P.x + dcos(a) * 40, u.P.z + dsin(a) * 40, u, u.home);
      z.mcNoCall = true; z.stun = 0.5;
      puff(W, z.P.x, groundH(z.P.x, z.P.z) + 3, z.P.z, 10, '#5a4a32', 70, 6);
      SFX.play('mc_groan');
    },
  };
  // Endermen blink: gone, and then right behind you.
  SKILLS.mc_blink = {
    cast(u, W, T) {
      const v = dirTo(u, T), s = inField(T.P.x + v.x * 34 + RR(-10, 10), T.P.z + v.z * 34 + RR(-10, 10));
      if (!onGround({ x: s.x, y: 0, z: s.z }) || groundH(s.x, s.z) - groundH(u.P.x, u.P.z) > 40) return;
      teleport(u, W, s.x, s.z);
      u.fx = -v.x; u.fz = -v.z;
      if (!u.mcScreamed) { u.mcScreamed = true; SFX.play('mc_scream'); } else SFX.play('mc_tp');
    },
  };
  // ...and they pick you up, teleport off with you, and drop you from a height.
  SKILLS.mc_carry = {
    when: (u, W, T) => liftable(T),
    cast(u, W, T, d, s) {
      later(W, 0.2, () => {
        if (!u.alive || !T.alive || !liftable(T) || dirTo(u, T).d > 70 + T.r) return;
        const home = u.home === 0 ? -1 : 1;
        let spot = null;
        for (let i = 0; i < 6 && !spot; i++) {
          const p = inField(u.P.x + home * RR(120, 240), u.P.z + RR(-150, 150));
          if (onGround({ x: p.x, y: 0, z: p.z }) && groundH(p.x, p.z) < 30) spot = p;
        }
        if (!spot) return;
        teleport(u, W, spot.x, spot.z);
        teleport(T, W, spot.x + u.fx * 30, spot.z + u.fz * 30);
        for (const q of T.body.pts) { q.y += 110; q.py += 110; }
        T.stun = Math.max(T.stun, 1.2); T.act = 'idle'; T.casting = 0;
        later(W, 0.55, () => { if (T.alive) hurt(T, s.dmg, 0, -200, 0, null, W, u); });
        SFX.play('mc_tp');
      });
    },
  };
  // Shield-breaking axe blow (Vindicators, Piglin Brutes): it gets through, and the shield is down for a moment.
  SKILLS.mc_axe = {
    cast(u, W, T, d, s) {
      later(W, 0.25, () => {
        if (!u.alive || !T.alive) return;
        const v = dirTo(u, T);
        if (v.d > (u.t.reach || 36) * 1.4 + T.r) return;
        hurt(T, u.t.dmg * (s.mult || 1.1), v.x * 360, 120, v.z * 360, null, W, u);
        if (T.alive && T.t.block) {
          T.stun = Math.max(T.stun, 0.8); T.act = 'idle';
          callout(W, T, 'Shield disabled!', '#c9c9c9');
          SFX.play('clank');
        } else SFX.play('hit');
      });
    },
  };
  // A Vindicator named Johnny.
  SKILLS.mc_johnny = {
    cast(u, W) {
      u.buff = 10;
      const h = u.body.pts[J.HEAD];
      glowBits(W, h.x, h.y, h.z, 10, ['#ff5555', '#ffffff'], 60, 3);
      SFX.play('mc_vindicator');
    },
  };
  // Evoker fangs: a line of jaws snapping up out of the ground towards the target...
  function fang(u, W, x, z, dmg, delay) {
    later(W, delay, () => {
      const g = groundH(x, z);
      fx(W, { kind: 'mc_fang', x, y: g, z, a: (x * 0.37 + z * 0.11) % TAU, life: 0.9, max: 0.9 });
      later(W, 0.28, () => {
        for (const e of enemiesNear(u, W, x, z, 15)) if (e.P.y - g < 50 * e.S) hurt(e, dmg * RR(0.9, 1.1), 0, 300, 0, null, W, u);
        SFX.play('mc_fangs');
      });
    });
  }
  SKILLS.mc_fangs = {
    cast(u, W, T, d, s) {
      const n = s.n || 9, dx = (T.P.x - u.P.x) / d, dz = (T.P.z - u.P.z) / d, step = Math.min(36, (d + 50) / n);
      for (let i = 1; i <= n; i++) fang(u, W, u.P.x + dx * step * i, u.P.z + dz * step * i, s.dmg, 0.3 + i * 0.06);
    },
  };
  // ...or two rings of them around itself, when someone gets close.
  SKILLS.mc_fangring = {
    cast(u, W, T, d, s) {
      for (let i = 0; i < 5; i++) { const a = i * TAU / 5; fang(u, W, u.P.x + dcos(a) * 28, u.P.z + dsin(a) * 28, s.dmg, 0.3); }
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.2; fang(u, W, u.P.x + dcos(a) * 52, u.P.z + dsin(a) * 52, s.dmg, 0.45); }
    },
  };
  SKILLS.mc_summon = {
    when: (u, W, T, d, s) => owned(u, W, s.unit) < (s.max || 6),
    cast(u, W, T, d, s) {
      const room = (s.max || 6) - owned(u, W, s.unit);
      for (let i = 0; i < Math.min(s.n || 3, room); i++) {
        const a = R() * TAU, r = 26 + R() * 20;
        const n = spawnFor(W, s.unit, u.P.x + dcos(a) * r, u.P.z + dsin(a) * r, u, u.team);
        n.owner = u;
        glowBits(W, n.P.x, n.P.y, n.P.z, 6, ['#c7d3e0', '#ffffff'], 40, 2.5);
      }
      SFX.play('mc_evoker');
    },
  };
  // "Wololo": the Evoker turns one of the other side to its own colour for a while.
  SKILLS.mc_wololo = {
    when: (u, W) => !!wololoTarget(u, W),
    cast(u, W) {
      const e = wololoTarget(u, W);
      if (!e) return;
      charm(e, u.team, 6, W);
      fx(W, { kind: 'mc_wololo', a: u, b: e, life: 0.8, max: 0.8 });
      SFX.play('mc_wololo');
    },
  };
  function wololoTarget(u, W) {
    let best = null, bv = 0;
    for (const e of enemiesNear(u, W, u.P.x, u.P.z, 320)) {
      if (e.t.colossal || e.t.cost > 900 || e.charm > 0 || e.charmCool > 0 || e.t.mcCrystal) continue;
      const v = e.t.cost + e.hp * 0.2;
      if (v > bv) { bv = v; best = e; }
    }
    return best;
  }
  // The Witch drinks: healing when she's hurt, fire resistance when she's burning.
  SKILLS.mc_drink = {
    when: (u, W, T, d, s) => (s.fire ? u.mcFire > 0 : true),
    cast(u, W, T, d, s) {
      later(W, (s.lock || 1) * 0.8, () => {
        if (!u.alive) return;
        if (s.fire) { u.mcFire = 0; u.mcFireRes = W.time + 30; } else u.hp = Math.min(u.t.hp, u.hp + u.t.hp * s.heal);
        const c = u.body.pts[J.CHEST];
        glowBits(W, c.x, c.y + 8, c.z, 10, s.fire ? ['#ffb347', '#ffe0a0'] : ['#ff5c8a', '#ffc0d0'], 40, 2.5);
        SFX.play('mc_drink');
      });
    },
  };
  // The Iron Golem holds out a poppy to a villager.
  const villagerNear = (u, W) => alliesNear(u, W, u.P.x, u.P.z, 110).find(a => a.key === 'mc_villager') || null;
  SKILLS.mc_poppy = {
    when: (u, W) => !!villagerNear(u, W),
    cast(u, W) {
      const v = villagerNear(u, W);
      if (!v) return;
      v.hp = v.t.hp; v.inspired = Math.max(v.inspired, 6);
      callout(W, u, '*offers a poppy*', '#ff5555');
      fx(W, { kind: 'mc_poppy', u, life: 1.2, max: 1.2 });
    },
  };
  // The Ravager's roar: everyone close is flung back and staggered.
  SKILLS.mc_roar = {
    cast(u, W, T, d, s) {
      later(W, 0.35, () => {
        if (!u.alive) return;
        for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 110)) {
          shove(e, u.P.x, u.P.z, s.knock || 800, (s.knock || 800) * 0.4, W, u, s.dmg);
          if (e.alive && !e.t.steadfast) { e.stun = Math.max(e.stun, 0.9); e.act = 'idle'; }
        }
        W.shake = Math.max(W.shake, 8);
        W.flashes.push({ x: u.P.x, y: 6, z: u.P.z, life: 0.35, max: 0.35, r: s.r || 110 });
        SFX.play('mc_roar');
      });
    },
  };
  // The Wither's side heads pick off other targets.
  SKILLS.mc_sideheads = {
    cast(u, W, T) {
      const others = enemiesNear(u, W, u.P.x, u.P.z, 460).filter(e => e !== T).sort((a, b) =>
        ((a.P.x - u.P.x) ** 2 + (a.P.z - u.P.z) ** 2) - ((b.P.x - u.P.x) ** 2 + (b.P.z - u.P.z) ** 2));
      const c = u.body.pts[J.CHEST], S = u.S;
      for (let i = 0; i < 2; i++) {
        const e = others[i] || T;
        if (!alive(e)) continue;
        const side = i ? 1 : -1;
        const from = { x: c.x - u.fz * side * 13 * S, y: c.y + 6 * S, z: c.z + u.fx * side * 13 * S };
        later(W, 0.1 + i * 0.25, () => {
          if (!u.alive || !e.alive) return;
          const tc = e.body.pts[J.CHEST], P0 = PROJ.mc_skull;
          const p = spawnProj(W, 'mc_skull', from, jitter(aim(from, tc, P0.speed, 0, false), SPREAD.mc_skull), u);
          p.dmg = u.t.dmg * 0.7; p.knock = 280;
          SFX.play('mc_skullshot');
        });
      }
    },
  };
  SKILLS.mc_blueskull = {
    cast(u, W, T, d, s) {
      later(W, 0.2, () => {
        if (!u.alive || !T.alive) return;
        const h = u.body.pts[J.HEAD], from = { x: h.x + u.fx * 8 * u.S, y: h.y, z: h.z + u.fz * 8 * u.S }, P0 = PROJ.mc_blueskull;
        const p = spawnProj(W, 'mc_blueskull', from, aim(from, T.body.pts[J.CHEST], P0.speed, 0, false), u);
        p.dmg = s.dmg; p.knock = 700;
        SFX.play('mc_skullshot');
      });
    },
  };
  // Once its armour is up, the Wither rams.
  SKILLS.mc_dash = {
    when: u => !!u.mcArmour,
    cast(u, W, T, d, s) { SKILLS.charge.cast(u, W, T, d, s); },
  };
  // The Warden's sonic boom: a long charge, then a shriek straight through everything (shields and armour too).
  SKILLS.mc_sonic = {
    when: u => u.mcRage >= 15,
    cast(u, W, T, d, s) {
      SFX.play('mc_sonicchg');
      fx(W, { kind: 'mc_sonicchg', u, life: (s.lock || 1.7) * 0.8, max: (s.lock || 1.7) * 0.8 });
      later(W, (s.lock || 1.7) * 0.8, () => {
        if (!u.alive) return;
        const tgt = alive(T) ? T : nearestEnemy(u, W.units);
        if (!tgt) return;
        const v = dirTo(u, tgt), c = u.body.pts[J.CHEST];
        for (const e of enemiesOnLine(u, W, u.P.x, u.P.z, v.x, v.z, 360, 16)) hurt(e, s.dmg, v.x * 600, 300, v.z * 600, null, W, u, PIERCE);
        fx(W, { kind: 'mc_sonic', x: c.x, y: c.y, z: c.z, dx: v.x, dz: v.z, len: 360, life: 0.6, max: 0.6 });
        W.shake = Math.max(W.shake, 7);
        SFX.play('mc_sonic');
      });
    },
  };
  // Sniffing for whoever is nearest.
  SKILLS.mc_sniff = {
    when: u => !(u.mcRage >= 40),
    cast(u, W) {
      let best = null, bd = 340 * 340;
      for (const e of W.units) {
        if (!e.alive || e.team === u.team || e.burrow) continue;
        const d2 = (e.P.x - u.P.x) ** 2 + (e.P.z - u.P.z) ** 2;
        if (d2 < bd) { bd = d2; best = e; }
      }
      if (best && u.mcAnger) u.mcAnger.set(best.id, (u.mcAnger.get(best.id) || 0) + 35);
      SFX.play('mc_sniff');
    },
  };
  // Darkness: a pulse that leaves everyone near groping about, slowed.
  SKILLS.mc_darkness = {
    cast(u, W, T, d, s) {
      for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 300)) e.slow = Math.max(e.slow, 4);
      fx(W, { kind: 'mc_dark', x: u.P.x, y: groundH(u.P.x, u.P.z), z: u.P.z, r: s.r || 300, life: 1.6, max: 1.6 });
      SFX.play('mc_darkness');
    },
  };
  // The Ender Dragon's fireball.
  SKILLS.mc_dfireball = {
    cast(u, W, T, d, s) {
      const h = u.body.pts[J.HEAD], from = { x: h.x + u.fx * 10 * u.S, y: h.y, z: h.z + u.fz * 10 * u.S }, P0 = PROJ.mc_dragonball;
      const p = spawnProj(W, 'mc_dragonball', from, jitter(aim(from, { x: T.P.x, y: groundH(T.P.x, T.P.z), z: T.P.z }, P0.speed, GRAV * P0.g, false), SPREAD.mc_dragonball), u);
      p.dmg = s.dmg; p.knock = 200;
      SFX.play('mc_dragonshot');
    },
  };
  // Perched: a cone of dragon's breath in front of her...
  SKILLS.mc_breath = {
    cast(u, W, T, d, s) {
      later(W, 0.4, () => {
        if (!u.alive) return;
        const x = u.P.x + u.fx * 26 * u.S, z = u.P.z + u.fz * 26 * u.S;
        breathCloud(W, u, u.team, x, z, 70, 4, s.dmg);
        const h = u.body.pts[J.HEAD];
        glowBits(W, h.x, h.y, h.z, 20, ['#c45cff', '#ff9cf5'], 140, 4);
        SFX.play('mc_breath');
      });
    },
  };
  // ...and her wings beat everyone around her away.
  SKILLS.mc_buffet = {
    cast(u, W, T, d, s) {
      later(W, 0.3, () => {
        if (!u.alive) return;
        for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 120)) shove(e, u.P.x, u.P.z, s.knock || 900, 500, W, u, s.dmg);
        puff(W, u.P.x, groundH(u.P.x, u.P.z) + 4, u.P.z, 16, '#d8d4c4', 140, 9);
        W.shake = Math.max(W.shake, 6);
        SFX.play('mc_wings');
      });
    },
  };

  // ---------- the roster ----------
  const PLAYER = { mcPlayer: true, onHurt: 'mc_player' };
  Object.assign(TYPES, {
    // ----- players and the village -----
    mc_steve: U({ name: 'Steve', cost: 500, hp: 260, S: 1, speed: 64, reach: 34, dmg: 30, cd: 0.9, knock: 300, style: 'chop', anim: 0.45, body: 'mc_human', block: 0.3,
      skills: [
        { id: 'mc_eat', hp: 0.5, cd: 16, first: 0, lock: 1.6, pose: 'mc_eat', heal: 0.3 },
        { id: 'mc_sweep', cd: 4, first: 1, range: 50, crowd: 2, crowdR: 55, lock: 0.45, pose: 'chop', dmg: 28, knock: 380 },
        { id: 'mc_crit', cd: 3.5, first: 1, range: 120, min: 55, lock: 0.45, pose: 'mc_crit', dmg: 50 },
        { id: 'mc_bow', cd: 1.8, first: 0.5, range: 430, min: 170, lock: 1.0, pose: 'mc_bow', dmg: 30, knock: 220 }],
      blurb: 'Diamond sword and shield. Jumps in for critical hits, sweeps crowds, switches to his bow at range, and eats a steak when he\'s hurt.' }, PLAYER, HUMAN),
    mc_alex: U({ name: 'Alex', cost: 450, hp: 180, S: 0.97, speed: 70, range: 420, dmg: 26, cd: 1.5, knock: 220, style: 'bow', proj: 'mc_arrow', anim: 1.0, body: 'mc_human', mcFlame: true,
      skills: [
        { id: 'mc_eat', hp: 0.45, cd: 18, first: 0, lock: 1.6, pose: 'mc_eat', heal: 0.2, golden: true },
        { id: 'mc_pearl', cd: 12, first: 2, hp: 0.85, lock: 0.4, pose: 'throw' },
        { id: 'mc_slash', cd: 0.8, range: 46, lock: 0.4, pose: 'chop', dmg: 28, knock: 300 }],
      blurb: 'A bow with Flame: her arrows set people alight. Slashes with her sword if you get close, throws an ender pearl to get away, and eats a golden apple when it\'s going badly.' }, PLAYER, HUMAN),
    mc_villager: U({ name: 'Villager', cost: 50, hp: 70, S: 0.95, speed: 54, reach: 30, dmg: 0, cd: 2, knock: 0, style: 'none', support: true, body: 'mc_human', mtick: 'villager', onDeath: 'mc_villager', skills: [],
      blurb: 'Hmm. Can\'t fight: runs from anything hostile, muttering. Three scared villagers together summon an Iron Golem (once a battle). Killed by a zombie, a villager may get up as one.' }, HUMAN),
    mc_irongolem: U({ name: 'Iron Golem', cost: 750, hp: 900, S: 2, fat: 1.4, speed: 42, reach: 40, dmg: 85, cd: 1.3, knock: 520, style: 'punch', anim: 0.6, body: 'mc_golem', steadfast: true, heavy: 3, mstrike: 'golem',
      skills: [{ id: 'mc_poppy', cd: 14, first: 5, lock: 1.2, pose: 'mc_offer' }],
      blurb: 'The village\'s protector. Its swing throws people high into the air. Holds out a poppy to villagers between fights.' }),
    mc_snowgolem: U({ name: 'Snow Golem', cost: 70, hp: 60, S: 1.05, speed: 50, range: 300, dmg: 0, cd: 1, knock: 70, style: 'lob', proj: 'mc_snowball', anim: 0.5, body: 'mc_snowgolem', mtick: 'snowgolem',
      blurb: 'Pumpkin head, snowballs: they do no damage at all, but they push people about (and hurt a Blaze). Leaves a trail of snow; melts anywhere hot.' }),
    // ----- the night -----
    mc_zombie: U({ name: 'Zombie', cost: 80, hp: 150, S: 1, speed: 40, reach: 32, dmg: 18, cd: 1.1, knock: 220, style: 'shove', body: 'mc_human', mcZombie: true, onStart: 'mc_zombie', mtick: 'zombie',
      skills: [{ id: 'mc_reinforce', hp: 0.6, once: true, lock: 0.4, pose: 'raise' }],
      blurb: 'Arms out, groaning. Slow, but it takes a beating, and sometimes calls another zombie up out of the ground. Villagers it kills come back as zombies.' }, UNDEAD),
    mc_zombievillager: U({ name: 'Zombie Villager', cost: 0, hp: 150, S: 0.95, speed: 40, reach: 32, dmg: 18, cd: 1.1, knock: 220, style: 'shove', body: 'mc_human', mcZombie: true, mtick: 'zombie',
      blurb: 'A villager a zombie got to.' }, UNDEAD),
    mc_babyzombie: U({ name: 'Baby Zombie', cost: 0, hp: 50, S: 0.55, speed: 112, reach: 20, dmg: 10, cd: 0.6, knock: 140, style: 'shove', anim: 0.4, body: 'mc_human', mcZombie: true, mtick: 'zombie',
      blurb: 'Tiny and very fast.' }, UNDEAD),
    mc_chickenjockey: U({ name: 'Chicken Jockey', cost: 110, hp: 70, S: 0.7, speed: 128, reach: 22, dmg: 12, cd: 0.6, knock: 150, style: 'shove', anim: 0.4, body: 'mc_jockey', mount: true, dodge: 0.2, mcZombie: true, onDeath: 'mc_jockey', mtick: 'zombie',
      blurb: 'A baby zombie riding a chicken: very fast and hard to hit. Knock the chicken out from under it and the baby zombie keeps coming.' }, UNDEAD),
    mc_skeleton: U({ name: 'Skeleton', cost: 150, hp: 90, S: 1, fat: 0.8, speed: 54, range: 400, dmg: 22, cd: 1.5, knock: 180, style: 'bow', proj: 'mc_arrow', anim: 0.9, body: 'mc_human', mtick: 'skeleton',
      skills: [{ id: 'mc_back', cd: 2.5, range: 60, lock: 0.3 }],
      blurb: 'Rattling archer. Strafes from side to side while it shoots and skips back out of reach. (Shoot a creeper with one and it drops a music disc.)' }, UNDEAD),
    mc_spider: U({ name: 'Spider', cost: 100, hp: 140, S: 0.9, fat: 1.8, speed: 92, reach: 30, dmg: 20, cd: 0.75, knock: 180, style: 'pounce', anim: 0.5, body: 'mc_spider', climb: 200, mtick: 'spider',
      blurb: 'Fast, pounces, and climbs straight up walls and onto roofs.' }),
    mc_creeper: U({ name: 'Creeper', cost: 120, hp: 100, S: 1, speed: 56, reach: 26, dmg: 240, cd: 1, knock: 900, blast: 85, fuse: 1.5, style: 'none', body: 'mc_creeper', mtick: 'creeper', onHurt: 'mc_creeper', onDeath: 'mc_creeper', skills: [],
      blurb: 'Sssss... Walks up to you, hisses, swells, and explodes (hurting anyone near, its own side too). Get away fast enough and the fuse fizzles. Struck by lightning, it becomes a charged creeper.' }),
    mc_charged: U({ name: 'Charged Creeper', cost: 400, hp: 100, S: 1, speed: 56, reach: 26, dmg: 450, cd: 1, knock: 1600, blast: 150, fuse: 1.5, style: 'none', body: 'mc_creeper', mcCharged: true, mtick: 'creeper', onDeath: 'mc_creeper', skills: [],
      blurb: 'A creeper that was struck by lightning, crackling blue. Twice the bang, a much bigger blast.' }),
    mc_witch: U({ name: 'Witch', cost: 300, hp: 160, S: 1, speed: 50, range: 300, dmg: 38, cd: 2.2, knock: 140, style: 'lob', proj: 'mc_potion', anim: 0.7, body: 'mc_human',
      skills: [{ id: 'mc_drink', hp: 0.5, cd: 9, first: 0, lock: 1.2, pose: 'mc_drink', heal: 0.4 }, { id: 'mc_drink', cd: 20, first: 0, lock: 1, pose: 'mc_drink', fire: true }],
      blurb: 'Splash potions: slowness for anyone quick, poison for the healthy, harming otherwise, healing for the undead (it hurts them). Drinks a healing potion when she\'s hurt, fire resistance when she\'s burning.' }, HUMAN),
    mc_slime: U({ name: 'Slime', cost: 260, hp: 260, S: 1.7, fat: 2.2, speed: 34, reach: 34, dmg: 28, cd: 1, knock: 320, style: 'pounce', anim: 0.5, body: 'mc_slime', heavy: 1.2, mtick: 'slime', onDeath: 'mc_slime', mcSize: 3,
      blurb: 'A big bouncing cube of slime. Kill it and it splits into two or three smaller slimes, and each of those splits again.' }),
    mc_slime_m: U({ name: 'Slime', cost: 0, hp: 90, S: 1.05, fat: 2.2, speed: 42, reach: 26, dmg: 14, cd: 1, knock: 200, style: 'pounce', anim: 0.5, body: 'mc_slime', mtick: 'slime', onDeath: 'mc_slime', mcSize: 2,
      blurb: 'A medium slime. Splits again.' }),
    mc_slime_s: U({ name: 'Slime', cost: 0, hp: 30, S: 0.6, fat: 2.2, speed: 50, reach: 20, dmg: 3, cd: 1, knock: 80, style: 'pounce', anim: 0.5, body: 'mc_slime', mtick: 'slime', mcSize: 1,
      blurb: 'A tiny slime. Practically harmless.' }),
    mc_enderman: U({ name: 'Enderman', cost: 450, hp: 320, S: 1.45, fat: 0.55, speed: 68, reach: 40, dmg: 46, cd: 1.1, knock: 380, style: 'punch', anim: 0.5, body: 'mc_enderman', heavy: 1.2, mcEnder: true, onHurt: 'mc_ender', mtick: 'ender',
      skills: [
        { id: 'mc_blink', cd: 5, first: 1, range: 560, min: 150, lock: 0.1 },
        { id: 'mc_carry', cd: 11, first: 3, range: 50, lock: 0.3, pose: 'both', dmg: 40 }],
      blurb: 'Arrows and bullets never touch it: it teleports out of the way. Blinks in behind its target, picks people up and teleports off with them to drop them from a height. Hates water.' }),
    // ----- the illagers -----
    mc_pillager: U({ name: 'Pillager', cost: 190, hp: 110, S: 1, speed: 54, range: 380, dmg: 30, cd: 2.6, knock: 240, style: 'bow', proj: 'mc_bolt', anim: 1.0, body: 'mc_human',
      skills: [{ id: 'mc_shoot', cd: 9, first: 3, range: 380, crowd: 2, crowdR: 90, lock: 1.0, pose: 'mc_xbow', proj: 'mc_bolt', n: 3, fan: 0.16, delay: 0.7, dmg: 28, knock: 220, from: 'lhand', sound: 'twang' }],
      blurb: 'Crossbow raider: hard-hitting bolts, and a three-bolt multishot into a crowd.' }, HUMAN),
    mc_vindicator: U({ name: 'Vindicator', cost: 270, hp: 180, S: 1, speed: 64, reach: 36, dmg: 42, cd: 1.15, knock: 330, style: 'chop', anim: 0.5, body: 'mc_human', buffDmg: 1.4, buffSpeed: 1.3,
      skills: [{ id: 'mc_axe', cd: 6, first: 1, range: 46, lock: 0.45, pose: 'chop' },
        { id: 'mc_johnny', hp: 0.4, once: true, lock: 0.5, pose: 'roar', call: 'HERE\'S JOHNNY!', color: '#ff5555' }],
      blurb: 'Iron axe, bad temper. Its axe disables shields for a moment. Badly hurt, it turns out to be called Johnny.' }, HUMAN),
    mc_evoker: U({ name: 'Evoker', cost: 600, hp: 160, S: 1, speed: 48, range: 250, dmg: 0, cd: 2, knock: 0, style: 'none', body: 'mc_human', onDeath: 'mc_evoker',
      skills: [
        { id: 'mc_fangring', cd: 6, first: 0.5, range: 60, lock: 0.9, pose: 'raise', dmg: 34 },
        { id: 'mc_summon', cd: 18, first: 1, range: 520, lock: 1.2, pose: 'raise', unit: 'mc_vex', n: 2, max: 4 },
        { id: 'mc_wololo', cd: 16, first: 6, range: 320, lock: 1.0, pose: 'raise', call: 'Wololo!', color: '#ff5555' },
        { id: 'mc_fangs', cd: 5, first: 2, range: 320, lock: 0.9, pose: 'raise', n: 9, dmg: 28 }],
      blurb: 'Raises lines of snapping fangs out of the ground, rings of them if you get close, summons Vexes, and "Wololo!" turns one of yours to its side for a while. Drops a Totem of Undying: Steve or Alex will use it.' }, HUMAN),
    mc_vex: U({ name: 'Vex', cost: 0, hp: 32, S: 0.5, fat: 0.7, fly: 30, speed: 115, reach: 22, dmg: 14, cd: 0.9, knock: 140, style: 'thrust', anim: 0.45, body: 'mc_vex', dodge: 0.15, mtick: 'vex',
      blurb: 'A little flying spirit with a sword. Fades after half a minute.' }),
    mc_ravager: U({ name: 'Ravager', cost: 750, hp: 850, S: 2, fat: 2.2, speed: 56, reach: 42, dmg: 55, cd: 1.6, knock: 700, style: 'shove', anim: 0.6, body: 'mc_ravager', heavy: 3, steadfast: true,
      skills: [
        { id: 'mc_roar', cd: 8, first: 3, range: 80, crowd: 2, crowdR: 90, lock: 1.0, pose: 'roar', r: 110, dmg: 25, knock: 800 },
        { id: 'charge', cd: 8, first: 2, range: 340, min: 120, lock: 0.9, dmg: 45, knock: 1000, speed: 430 }],
      blurb: 'The raid\'s battering ram. Tramples through lines in a charge, headbutts, and roars to throw back everyone around it.' }),
    // ----- the Nether -----
    mc_ghast: U({ name: 'Ghast', cost: 500, hp: 240, S: 2.4, fat: 2.6, fly: 100, speed: 40, range: 350, dmg: 0, cd: 3, knock: 0, style: 'none', body: 'mc_ghast', mcGhast: true, mtick: 'ghast',
      skills: [{ id: 'mc_shoot', cd: 4, first: 1.5, range: 360, lock: 0.5, proj: 'mc_ghastball', delay: 0.45, dmg: 55, knock: 600, from: 'chest', up: 0.01, sound: 'mc_ghast' }],
      blurb: 'Floats high above the fight crying, out of reach of swords, and spits explosive fireballs that set people alight. Steve and Alex (and, once in a while, another fighter) punch fireballs straight back: a Ghast hit by its own fireball dies.' }, FIREPROOF),
    mc_blaze: U({ name: 'Blaze', cost: 300, hp: 150, S: 1.05, fly: 26, speed: 46, range: 330, dmg: 0, cd: 2, knock: 0, style: 'none', body: 'mc_blaze', mcSnowWeak: true, mtick: 'blaze',
      skills: [{ id: 'mc_shoot', cd: 4, first: 1, range: 340, lock: 0.3, proj: 'mc_blazeball', n: 3, gap: 0.3, delay: 0.5, dmg: 18, knock: 120, from: 'chest', sound: 'mc_blaze' }],
      blurb: 'Hovers on its spinning rods and fires bursts of three fireballs that set people alight. Fireproof; snowballs hurt it.' }, FIREPROOF),
    mc_brute: U({ name: 'Piglin Brute', cost: 280, hp: 340, S: 1, fat: 1.15, speed: 58, reach: 36, dmg: 46, cd: 1.2, knock: 380, style: 'chop', anim: 0.5, body: 'mc_human', heavy: 1.3, mtick: 'brute',
      skills: [{ id: 'mc_axe', cd: 6, first: 1, range: 46, lock: 0.45, pose: 'chop' }],
      blurb: 'Golden axe, no fear. Breaks shields. Outside the Nether it lasts fifteen seconds before it shakes and turns into a Zombified Piglin.' }),
    mc_zpiglin: U({ name: 'Zombified Piglin', cost: 0, hp: 340, S: 1, fat: 1.1, speed: 64, reach: 34, dmg: 40, cd: 1, knock: 300, style: 'chop', anim: 0.5, body: 'mc_human', onHurt: 'mc_zpiglin',
      blurb: 'Hit one and the whole pack comes for you.' }, UNDEAD, FIREPROOF),
    mc_witherskel: U({ name: 'Wither Skeleton', cost: 260, hp: 200, S: 1.3, fat: 0.75, speed: 58, reach: 40, dmg: 30, cd: 1, knock: 320, style: 'chop', anim: 0.5, body: 'mc_human', mstrike: 'wither', mcWitherproof: true,
      blurb: 'Tall, black, from the Nether fortresses. Its stone sword inflicts the Wither: it keeps hurting.' }, UNDEAD, FIREPROOF),
    // ----- bosses -----
    mc_wither: U({ name: 'Wither', cost: 3400, hp: 2800, S: 2.5, fat: 1.6, speed: 44, range: 440, dmg: 42, cd: 1, knock: 360, style: 'cast', proj: 'mc_skull', anim: 0.6, body: 'mc_wither', steadfast: true, heavy: 4, mcWitherproof: true,
      onStart: 'mc_wither', onHurt: 'mc_wither', onDeath: 'mc_wither', mtick: 'wither',
      skills: [
        { id: 'mc_sideheads', cd: 1.3, first: 1, range: 460, lock: 0 },
        { id: 'mc_blueskull', cd: 7, first: 4, range: 440, lock: 0.3, dmg: 120 },
        { id: 'mc_dash', cd: 7, first: 2, range: 360, min: 90, lock: 0.9, dmg: 70, knock: 1100, speed: 460 }],
      blurb: 'Three heads, three streams of exploding skulls that inflict the Wither, and the odd slow blue skull. Untouchable while it powers up, then it bursts. Below half health, armour turns arrows aside, three Wither Skeletons appear and it starts to ram.' }, UNDEAD, FIREPROOF),
    mc_warden: U({ name: 'Warden', cost: 2400, hp: 2900, S: 2.1, fat: 1.5, speed: 50, reach: 44, dmg: 115, cd: 1.5, knock: 900, style: 'punch', anim: 0.6, body: 'mc_warden', steadfast: true, heavy: 4, buffSpeed: 1.5,
      onStart: 'mc_warden', mtick: 'warden',
      skills: [
        { id: 'mc_sonic', cd: 7, first: 4, range: 330, min: 80, lock: 1.7, pose: 'mc_sonic', dmg: 150 },
        { id: 'mc_sniff', cd: 6, first: 3, lock: 1.1, pose: 'mc_sniff' },
        { id: 'mc_darkness', cd: 12, first: 6, lock: 0.4, pose: 'roar', r: 300 }],
      blurb: 'Digs up out of the ground. Blind: it hunts by sound (footsteps, blows, spells) and smell, and goes for whoever it is angriest at. Hits like nothing else, and its sonic boom goes straight through shields and armour.' }),
    mc_dragon: U({ name: 'Ender Dragon', cost: 4000, hp: 2600, S: 3.4, fat: 2.4, fly: 110, speed: 150, reach: 0, dmg: 0, cd: 2, knock: 0, style: 'none', body: 'mc_dragon', colossal: true, march: true, steadfast: true, heavy: 6,
      onStart: 'mc_dragon', onDeath: 'mc_dragon', mtick: 'dragon',
      skills: [{ id: 'mc_dfireball', cd: 3.5, first: 2, range: 700, lock: 0, dmg: 5 }],
      blurb: 'Circles overhead spitting dragon\'s breath that lingers on the ground, swoops through the enemy, and lands now and then to bite, breathe and beat her wings. End crystals heal her: shoot them first.' }, FIREPROOF),
    mc_dragons: U({ name: 'Ender Dragon', cost: 0, hp: 2600, S: 3.4, fat: 2.4, fly: 12, speed: 230, reach: 0, dmg: 0, cd: 2, knock: 0, style: 'none', body: 'mc_dragon', colossal: true, march: true, steadfast: true, heavy: 6,
      onDeath: 'mc_dragon', mtick: 'dragon', blurb: 'Swooping.' }, FIREPROOF),
    mc_dragonp: U({ name: 'Ender Dragon', cost: 0, hp: 2600, S: 3.4, fat: 2.4, speed: 0, reach: 62, dmg: 70, cd: 1.4, knock: 800, style: 'punch', aoe: true, body: 'mc_dragon', colossal: true, steadfast: true, heavy: 6,
      onDeath: 'mc_dragon', mtick: 'dragon',
      skills: [{ id: 'mc_breath', cd: 6, first: 1, range: 200, lock: 1.4, dmg: 9 }, { id: 'mc_buffet', cd: 5, first: 2.5, range: 120, crowd: 2, crowdR: 110, lock: 0.6, r: 120, dmg: 15, knock: 900 }],
      blurb: 'Perched.' }, FIREPROOF),
    mc_crystal: U({ name: 'End Crystal', cost: 0, hp: 25, S: 0.9, speed: 0, reach: 1, dmg: 0, cd: 5, knock: 0, style: 'none', body: 'mc_crystal', steadfast: true, heavy: 20, mcCrystal: true, mtick: 'crystal', onDeath: 'mc_crystal', skills: [],
      blurb: 'Heals the Ender Dragon. Explodes when broken.' }),
  });
  ORDER.push('mc_villager', 'mc_snowgolem', 'mc_zombie', 'mc_chickenjockey', 'mc_spider', 'mc_skeleton', 'mc_creeper', 'mc_pillager',
    'mc_witherskel', 'mc_slime', 'mc_vindicator', 'mc_brute', 'mc_blaze', 'mc_witch', 'mc_alex', 'mc_steve', 'mc_charged', 'mc_enderman',
    'mc_ghast', 'mc_evoker', 'mc_irongolem', 'mc_ravager', 'mc_warden', 'mc_wither', 'mc_dragon');

  // Fireproof mobs don't burn in lava either.
  const baseBurn = lavaBurn;
  lavaBurn = function (W) {
    if (!ENV.lava) { baseBurn(W); return; }
    const skip = [];
    for (const u of W.units) if (u.alive && !u.burrow && u.t.mcFireproof) { u.burrow = true; skip.push(u); }
    baseBurn(W);
    for (const u of skip) u.burrow = false;
  };

  // ---------- sounds ----------
  Object.assign(EXTRA_SFX, {
    mc_hiss: (tone, noise) => { noise(1.4, 'highpass', 2600, 0.35); },
    mc_hmm: tone => { tone(190, 150, 0.22, 'sawtooth', 0.06); setTimeout(() => tone(170, 210, 0.2, 'sawtooth', 0.05), 150); },
    mc_groan: tone => { tone(120, 85, 0.7, 'sawtooth', 0.06); tone(124, 88, 0.7, 'square', 0.025); },
    mc_bones: (tone, noise) => { noise(0.05, 'bandpass', 2400, 0.25); setTimeout(() => noise(0.05, 'bandpass', 1900, 0.2), 70); },
    mc_spider: (tone, noise) => { noise(0.25, 'bandpass', 900, 0.15); tone(300, 260, 0.15, 'square', 0.02); },
    mc_tp: (tone, noise) => { tone(260, 900, 0.25, 'sine', 0.18); noise(0.3, 'bandpass', 1200, 0.12); },
    mc_ender: tone => { tone(220, 170, 0.35, 'sine', 0.06); tone(330, 300, 0.35, 'triangle', 0.03); },
    mc_scream: tone => { tone(900, 600, 0.5, 'sawtooth', 0.06); tone(960, 640, 0.5, 'square', 0.03); },
    mc_eat: (tone, noise) => { noise(0.08, 'bandpass', 1500, 0.22); },
    mc_burp: tone => { tone(140, 90, 0.25, 'sawtooth', 0.08); },
    mc_drink: tone => { for (let i = 0; i < 3; i++) setTimeout(() => tone(500 + i * 60, 300, 0.08, 'sine', 0.12), i * 110); },
    mc_glass: (tone, noise) => { noise(0.25, 'highpass', 4000, 0.35); tone(2200, 1700, 0.15, 'triangle', 0.05); },
    mc_ghast: tone => { tone(620, 460, 0.9, 'sine', 0.07); tone(640, 480, 0.9, 'triangle', 0.03); },
    mc_blaze: (tone, noise) => { noise(0.3, 'lowpass', 900, 0.3); },
    mc_blazebreath: (tone, noise) => { noise(0.6, 'bandpass', 600, 0.1); },
    mc_sonicchg: tone => { tone(60, 140, 1.2, 'sawtooth', 0.06); },
    mc_sonic: (tone, noise) => { tone(160, 40, 0.8, 'sawtooth', 0.22); noise(0.6, 'bandpass', 700, 0.4); },
    mc_heartbeat: tone => { tone(60, 40, 0.12, 'sine', 0.35); setTimeout(() => tone(55, 36, 0.14, 'sine', 0.3), 160); },
    mc_sniff: (tone, noise) => { noise(0.18, 'bandpass', 1800, 0.12); setTimeout(() => noise(0.18, 'bandpass', 1600, 0.12), 230); },
    mc_darkness: tone => { tone(90, 50, 1.2, 'sine', 0.2); },
    mc_dig: (tone, noise) => { noise(2.2, 'lowpass', 300, 0.5); },
    mc_roar: (tone, noise) => { tone(130, 60, 0.8, 'sawtooth', 0.14); noise(0.8, 'lowpass', 500, 0.5); },
    mc_wololo: tone => { tone(330, 440, 0.25, 'sawtooth', 0.07); setTimeout(() => tone(440, 330, 0.25, 'sawtooth', 0.07), 260); setTimeout(() => tone(330, 300, 0.3, 'sawtooth', 0.06), 520); },
    mc_evoker: tone => { tone(240, 480, 0.5, 'triangle', 0.08); },
    mc_vindicator: tone => { tone(200, 140, 0.3, 'sawtooth', 0.08); },
    mc_fangs: (tone, noise) => { noise(0.07, 'bandpass', 2600, 0.25); },
    mc_totem: tone => { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, f, 0.2, 'triangle', 0.1), i * 90)); },
    mc_golem: (tone, noise) => { tone(70, 50, 0.6, 'square', 0.1); noise(0.4, 'lowpass', 400, 0.4); },
    mc_squish: (tone, noise) => { tone(260, 120, 0.15, 'sine', 0.12); noise(0.12, 'lowpass', 800, 0.12); },
    mc_cluck: tone => { tone(900, 700, 0.08, 'square', 0.05); setTimeout(() => tone(950, 720, 0.08, 'square', 0.05), 110); },
    mc_sweep: (tone, noise) => { noise(0.2, 'bandpass', 1800, 0.25); },
    mc_wither: (tone, noise) => { tone(180, 90, 1.2, 'sawtooth', 0.12); tone(185, 92, 1.2, 'square', 0.05); noise(1, 'lowpass', 400, 0.3); },
    mc_skullshot: (tone, noise) => { noise(0.2, 'lowpass', 700, 0.25); tone(200, 120, 0.15, 'sawtooth', 0.05); },
    mc_dragon: (tone, noise) => { tone(160, 70, 1.3, 'sawtooth', 0.14); noise(1.2, 'lowpass', 600, 0.4); },
    mc_dragonshot: (tone, noise) => { noise(0.35, 'bandpass', 500, 0.3); },
    mc_breath: (tone, noise) => { noise(0.9, 'bandpass', 1100, 0.25); },
    mc_wings: (tone, noise) => { noise(0.25, 'lowpass', 350, 0.5); setTimeout(() => noise(0.25, 'lowpass', 350, 0.4), 300); },
    mc_oof: tone => { tone(220, 150, 0.12, 'square', 0.08); },
  });

  // ---------- battles ----------
  Object.assign(EXTRA_PRESETS, {
    // The first night: Steve, Alex and the village they found, against what comes out of the dark.
    mc_firstNight: { name: 'Steve, Alex and the village', build: (L, t) => {
      put(L, 'mc_steve', t, [[200, 250]]); put(L, 'mc_alex', t, [[300, 320]]);
      put(L, 'mc_irongolem', t, [[170, 360]]); put(L, 'mc_snowgolem', t, [[260, 140], [260, 430]]);
      put(L, 'mc_villager', t, [[540, 280], [560, 330], [520, 360], [580, 380]]);
    } },
    mc_horde: { name: 'The night\'s mobs', build: (L, t) => {
      put(L, 'mc_zombie', t, [[160, 140], [160, 230], [160, 330], [160, 420], [220, 190], [220, 380]]);
      put(L, 'mc_spider', t, [[200, 60], [280, 520]]);
      put(L, 'mc_creeper', t, [[260, 240], [300, 90]]);
      put(L, 'mc_skeleton', t, [[400, 140], [400, 280], [400, 420]]);
      put(L, 'mc_witch', t, [[480, 280]]); put(L, 'mc_chickenjockey', t, [[300, 470]]);
    } },
    // The raid: the village and its defenders against the illagers.
    mc_village: { name: 'The village and its golems', build: (L, t) => {
      put(L, 'mc_irongolem', t, [[180, 180], [180, 380]]);
      put(L, 'mc_steve', t, [[260, 280]]); put(L, 'mc_alex', t, [[340, 200], [340, 360]]);
      put(L, 'mc_snowgolem', t, [[250, 110], [250, 460], [300, 330]]);
      put(L, 'mc_villager', t, [[480, 250], [500, 300], [520, 350], [560, 270], [600, 320], [620, 380]]);
    } },
    mc_raid: { name: 'A pillager raid', build: (L, t) => {
      put(L, 'mc_ravager', t, [[200, 280]]);
      put(L, 'mc_vindicator', t, [[170, 160], [170, 400], [240, 280], [240, 160], [240, 400]]);
      put(L, 'mc_pillager', t, [[340, 120], [340, 240], [340, 360], [340, 470]]);
      put(L, 'mc_evoker', t, [[440, 330]]); put(L, 'mc_witch', t, [[460, 180]]);
    } },
    // The End: speedrunners against the Ender Dragon, her crystals and the endermen.
    mc_speedrun: { name: 'The speedrunners', build: (L, t) => {
      put(L, 'mc_steve', t, [[180, 200], [180, 300], [180, 400]]);
      put(L, 'mc_alex', t, [[300, 170], [300, 300], [300, 430]]);
      put(L, 'mc_irongolem', t, [[230, 520]]); put(L, 'mc_snowgolem', t, [[400, 300], [400, 480]]);
    } },
    mc_end: { name: 'The Ender Dragon', build: (L, t) => {
      put(L, 'mc_dragon', t, [[480, 280]]);
      put(L, 'mc_enderman', t, [[200, 160], [200, 400], [260, 280]]);
    } },
    mc_nether: { name: 'A Nether fortress', build: (L, t) => {
      put(L, 'mc_brute', t, [[180, 160], [180, 400]]);
      put(L, 'mc_witherskel', t, [[200, 240], [200, 320], [240, 100], [240, 460]]);
      put(L, 'mc_blaze', t, [[340, 180], [340, 380]]); put(L, 'mc_ghast', t, [[520, 280]]);
    } },
  });
  Object.assign(EXTRA_SCENARIOS, {
    mc_night: { name: 'Minecraft: The First Night', sides: ['mc_firstNight', 'mc_horde'], map: 'mcoverworld', unlimited: true },
    mc_raidS: { name: 'Minecraft: The Pillager Raid', sides: ['mc_village', 'mc_raid'], map: 'mcoverworld', unlimited: true },
    mc_theEnd: { name: 'Minecraft: Free the End', sides: ['mc_speedrun', 'mc_end'], map: 'mcend', unlimited: true },
  });
})();
