'use strict';
// The Honourable East India Company (1600-1874) against Walmart: the original megacorporation against the modern one.
// Units, abilities, maps and battles. Simulation only; paint_eic.js draws it all.

(() => {
  const ODMLESS = { block: 0, weapon: 'none', anim: 0.6, tick: 'eic' };
  const U = (o, ...mix) => Object.assign({}, ODMLESS, ...mix, o);
  const HUMAN = { human: true };

  // ---------- projectiles ----------
  Object.assign(PROJ, {
    eicteachest: { speed: 470, g: 1, r: 7, life: 6 },
    eicpepper: { speed: 480, g: 1, r: 4, life: 5 },
    wmtaser: { speed: 1100, g: 0.1, r: 2, life: 1 },
    wmparcel: { speed: 10, g: 1, r: 6, life: 8 },
    wmreceipt: { speed: 620, g: 0, r: 6, life: 0.9 },
    eicmusket: { speed: 1500, g: 0.12, r: 1.8, life: 2 },
  });
  Object.assign(SPREAD, { eicteachest: 0.05, eicpepper: 0.07, wmtaser: 0.02, wmparcel: 0, wmreceipt: 0.01, eicmusket: 0.04 });
  const splash = (p, W, y, R0, dmg, knock, then) => {
    for (const e of W.units) {
      if (!e.alive || e.team === p.team || e.burrow) continue;
      const dx = e.P.x - p.x, dz = e.P.z - p.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
      if (d > R0 + e.r) continue;
      hurt(e, dmg, dx / d * knock, knock * 0.6, dz / d * knock, null, W, p.owner);
      if (then && e.alive) then(e);
    }
  };
  // A whole chest of tea: knocks people flat, and leaves them soaked and slow.
  PROJ_HOOKS.eicteachest = {
    hit(p, e, W) { p.dead = true; PROJ_HOOKS.eicteachest.ground(p, W, p.y); return true; },
    ground(p, W, y) {
      p.dead = true;
      splash(p, W, y, 50, p.dmg, p.knock, e => { e.slow = Math.max(e.slow, 3); });
      puff(W, p.x, y + 4, p.z, 10, '#8a5a2a', 90, 7);
      puff(W, p.x, y + 4, p.z, 6, '#c9a46a', 60, 5);
      SFX.play('teasplash');
    },
  };
  // Pepper: everyone in the cloud sneezes helplessly.
  PROJ_HOOKS.eicpepper = {
    hit(p, e, W) { p.dead = true; PROJ_HOOKS.eicpepper.ground(p, W, p.y); return true; },
    ground(p, W, y) {
      p.dead = true;
      splash(p, W, y, 45, p.dmg, 60, e => { if (!e.t.steadfast) { e.stun = Math.max(e.stun, 0.9); e.act = 'idle'; } });
      puff(W, p.x, y + 6, p.z, 14, '#a8452b', 70, 8);
      puff(W, p.x, y + 6, p.z, 8, '#2b2b30', 50, 5);
      if (W.callouts) W.callouts.push({ x: p.x, y: y + 50, z: p.z, life: 1, max: 1, text: 'ACHOO!', color: '#ffb347' });
      SFX.play('poof');
    },
  };
  PROJ_HOOKS.wmtaser = {
    hit(p, e, W, nx, ny, nz, from) {
      const r = hurt(e, p.dmg, nx * 80, 40, nz * 80, from, W, p.owner);
      if (r === HIT && e.alive && !e.t.steadfast && !e.t.colossal) { e.stun = Math.max(e.stun, 1.3); e.act = 'idle'; }
      sparks(W, p.x, p.y, p.z, 8);
      p.dead = true;
      SFX.play('zap');
      return true;
    },
    ground(p, W, y) { p.dead = true; sparks(W, p.x, y, p.z, 4); },
  };
  PROJ_HOOKS.wmparcel = {
    hit(p, e, W) { p.dead = true; explode(W, p.x, p.y, p.z, p.dmg, p.knock, 55, p.owner, 0, true); return true; },
    ground(p, W, y) { p.dead = true; explode(W, p.x, y, p.z, p.dmg, p.knock, 55, p.owner, 0, true); },
  };
  // A receipt as long as your arm: everyone it passes through gets tangled up and slowed.
  PROJ_HOOKS.wmreceipt = {
    hit(p, e, W, nx, ny, nz, from) { hurt(e, p.dmg, nx * 120, 30, nz * 120, from, W, p.owner); if (e.alive) e.slow = Math.max(e.slow, 3); return false; },
    ground(p) { p.dead = true; },
  };
  PROJ_HOOKS.eicmusket = {
    hit(p, e, W, nx, ny, nz, from) {
      const r = hurt(e, p.dmg * RR(0.85, 1.15), nx * p.knock, ny * p.knock + 40, nz * p.knock, from, W, p.owner);
      if (r === DODGED) return false;
      p.dead = true;
      return true;
    },
    ground(p, W, y) { p.dead = true; puff(W, p.x, y, p.z, 3, '#cdbb98', 40, 3); },
  };

  // ---------- ongoing effects ----------
  TICKS.eic = (u, W, active, T) => {
    TICKS.aot(u, W, active, T);
    if (!active || !u.alive) return;
    // The Rollback Smiley remembers how healthy everyone nearby was a few seconds ago.
    if (u.t.remembers && (u.memT = (u.memT || 0) - DT) <= 0) {
      u.memT = 0.5;
      u.mem = u.mem || {};
      for (const a of alliesNear(u, W, u.P.x, u.P.z, 400)) { const h = u.mem[a.id] || (u.mem[a.id] = []); h.push(a.hp); if (h.length > 12) h.shift(); }
    }
  };

  // ---------- abilities ----------
  // The clerk's audit: the target pays tax (a little damage every half second) and walks half speed while it lasts.
  SKILLS.taxAudit = {
    cast(u, W, T, d, s) {
      T.slow = Math.max(T.slow, s.dur || 5);
      for (let k = 1; k <= (s.dur || 5) * 2; k++) later(W, k * 0.5, () => { if (T.alive) hurt(T, s.dmg || 6, 0, 0, 0, null, W, u); });
      if (W.fx) W.fx.push({ kind: 'stamp', T, life: 1.2, max: 1.2 });
      callout(W, T, 'TAXED', '#e8c260');
      SFX.play('cash');
    },
  };
  SKILLS.bayonetLunge = {
    cast(u, W, T, d, s) {
      const dx = (T.P.x - u.P.x) / d, dz = (T.P.z - u.P.z) / d;
      for (const q of [u.body.pts[J.PELVIS], u.body.pts[J.CHEST]]) addVel(q, dx * 220, 40, dz * 220);
      later(W, 0.25, () => {
        if (!u.alive || !T.alive) return;
        const dd = Math.sqrt((T.P.x - u.P.x) ** 2 + (T.P.z - u.P.z) ** 2);
        if (dd < 60 + T.r) hurt(T, s.dmg, dx * 300, 100, dz * 300, u.P, W, u);
        SFX.play('hit');
      });
    },
  };
  // Every musket at once.
  SKILLS.muskVolley = {
    when: (u, W) => alliesNear(u, W, u.P.x, u.P.z, 160).filter(a => a.key === u.key).length >= 2,
    cast(u, W, T, d, s) {
      for (const a of [u, ...alliesNear(u, W, u.P.x, u.P.z, 160).filter(a => a.key === u.key && a.act !== 'attack').slice(0, 5)]) {
        later(W, 0.1 + R() * 0.15, () => {
          if (!a.alive || !T.alive) return;
          const h = a.body.pts[J.LHAND];
          const p = spawnProj(W, 'eicmusket', h, jitter(lead(a, T, PROJ.eicmusket.speed, GRAV * PROJ.eicmusket.g, false), 0.03), a);
          p.dmg = s.dmg; p.knock = 80;
          puff(W, h.x, h.y, h.z, 5, '#e9e4dc', 60, 5);
        });
        a.cdT = Math.max(a.cdT, 1.5);
        // Everyone who fired in this volley waits for the next one together.
        if (a !== u && a.skT) { const i = a.t.skills.findIndex(k => k.id === 'muskVolley'); if (i >= 0) a.skT[i] = Math.max(a.skT[i], s.cd); }
      }
      SFX.play('bang');
    },
  };
  // Robert Clive at Plassey: one well-placed bribe and an enemy changes sides for good.
  SKILLS.cliveBribe = {
    when: (u, W) => !!bribeTarget(u, W),
    cast(u, W, T, d, s) {
      const e = bribeTarget(u, W);
      later(W, 0.5, () => {
        if (!u.alive || !e.alive) return;
        W.lost[e.home]++; W.total[u.team]++;
        e.home = u.team; e.team = u.team; e.charm = 0; e.target = null; e.retarget = 0; e.act = 'idle';
        const h = e.body.pts[J.HEAD];
        glowBits(W, h.x, h.y + 10, h.z, 18, ['#f4c542', '#ffe58a', '#ffffff'], 80, 3);
        callout(W, e, 'BRIBED', '#f4c542');
        SFX.play('cash');
      });
    },
  };
  function bribeTarget(u, W) {
    let best = null, bc = 0;
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.t.colossal || e.t.cost > 700 || e.t.cost < 100 || e.hidden) continue;
      const dx = e.P.x - u.P.x, dz = e.P.z - u.P.z;
      if (dx * dx + dz * dz > 450 * 450) continue;
      if (e.t.cost > bc) { bc = e.t.cost; best = e; }
    }
    return best;
  }
  // Warren Hastings: the governor's decree hardens the Company's lines.
  SKILLS.govDecree = {
    cast(u, W, T, d, s) {
      for (const a of alliesNear(u, W, u.P.x, u.P.z, s.r || 260)) a.ward = Math.max(a.ward, s.dur || 6);
      u.ward = Math.max(u.ward, s.dur || 6);
      glowBits(W, u.P.x, u.body.pts[J.HEAD].y + 10, u.P.z, 14, ['#e8c260', '#ffffff'], 70, 3);
      SFX.play('chime');
    },
  };
  // The Royal Charter: a monopoly. Nobody else nearby gets to use their special abilities for a while.
  SKILLS.royalCharter = {
    cast(u, W, T, d, s) {
      for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 320)) { e.silenced = Math.max(e.silenced || 0, s.dur || 5); e.casting = 0; }
      W.flashes.push({ x: u.P.x, y: 6, z: u.P.z, life: 0.6, max: 0.6, r: s.r || 320, gpu: false });
      if (W.fx) W.fx.push({ kind: 'scroll', u, life: 1.2, max: 1.2 });
      SFX.play('horn');
    },
  };
  // Dividends: gold rains on the shareholders, and they fight like they own the place.
  SKILLS.payDividends = {
    cast(u, W, T, d, s) {
      for (const a of alliesNear(u, W, u.P.x, u.P.z, s.r || 300)) { a.hp = Math.min(a.t.hp, a.hp + a.t.hp * 0.15); a.inspired = Math.max(a.inspired, 5); }
      glowBits(W, u.P.x, u.body.pts[J.HEAD].y + 30, u.P.z, 30, ['#f4c542', '#ffe58a'], 140, 3);
      SFX.play('cash');
    },
  };
  // Issue shares: shareholders turn up to defend their investment.
  SKILLS.issueShares = {
    when: (u, W) => W.units.filter(e => e.alive && e.owner === u).length < (u.t.maxShares || 6),
    cast(u, W, T, d, s) {
      for (let i = 0; i < (s.n || 3); i++) spawnUnit(W, 'shareholder', u.P.x - u.fx * 30 + RR(-30, 30), clamp(u.P.z + RR(-60, 60), 20, FIELD_Z - 20), u);
      SFX.play('chime');
    },
  };
  // Tea time: everyone nearby has a cup and feels much better.
  SKILLS.teaTime = {
    cast(u, W, T, d, s) {
      for (const a of alliesNear(u, W, u.P.x, u.P.z, s.r || 220)) {
        a.hp = Math.min(a.t.hp, a.hp + a.t.hp * (s.heal || 0.25));
        const c = a.body.pts[J.CHEST];
        puff(W, c.x, c.y + 10, c.z, 2, '#f4efe4', 20, 3);
      }
      u.hp = Math.min(u.t.hp, u.hp + u.t.hp * (s.heal || 0.25));
      SFX.play('chime');
    },
  };
  // Throws a spread of projectiles of one kind at the target.
  SKILLS.lobMany = {
    cast(u, W, T, d, s) {
      for (let i = 0; i < (s.n || 3); i++) later(W, 0.12 * i + (s.delay || 0.25), () => {
        if (!u.alive || !T.alive) return;
        const h = u.body.pts[J.RHAND], from = { x: h.x, y: h.y + 4, z: h.z };
        const to = { x: T.P.x + RR(-s.spread, s.spread), y: T.P.y, z: T.P.z + RR(-s.spread, s.spread) };
        const p = spawnProj(W, s.proj, from, aim(from, to, PROJ[s.proj].speed, GRAV * PROJ[s.proj].g, !!s.high), u);
        p.dmg = s.dmg; p.knock = s.knock || 300;
        SFX.play('whoosh');
      });
    },
  };
  // An East Indiaman's broadside: every gun down one side.
  SKILLS.broadside = {
    cast(u, W, T, d, s) {
      const n = s.n || 8;
      for (let i = 0; i < n; i++) later(W, 0.08 * i, () => {
        if (!u.alive || !T.alive) return;
        const c = u.body.pts[J.CHEST], along = (i - (n - 1) / 2) * 7 * u.S;
        const from = { x: c.x + u.fx * along, y: c.y - 6 * u.S, z: c.z + u.fz * along };
        const to = { x: T.P.x + RR(-70, 70), y: T.P.y, z: T.P.z + RR(-70, 70) };
        const p = spawnProj(W, 'cannon', from, aim(from, to, PROJ.cannon.speed, GRAV * PROJ.cannon.g, false), u);
        p.dmg = s.dmg; p.knock = 700;
        puff(W, from.x, from.y, from.z, 6, '#e9e4dc', 80, 7);
      });
      W.shake = Math.max(W.shake, 7);
      SFX.play('boom');
    },
  };
  // Boarding party: sailors over the side.
  SKILLS.boardParty = {
    when: (u, W) => W.units.filter(e => e.alive && e.owner === u).length < 6,
    cast(u, W, T, d, s) {
      for (let i = 0; i < (s.n || 3); i++) spawnUnit(W, s.unit || 'redcoat', u.P.x + u.fx * 40 + RR(-20, 20), clamp(u.P.z + (i - 1) * 40, 20, FIELD_Z - 20), u);
      SFX.play('horn');
    },
  };
  // A trunk that picks people up and flings them (the elephant), or forks that do the same (the forklift).
  SKILLS.trunkFling = {
    cast(u, W, T, d, s) {
      later(W, 0.3, () => {
        if (!u.alive || !T.alive || T.t.colossal || T.mass > 4) return;
        const dx = T.P.x - u.P.x, dz = T.P.z - u.P.z, dd = Math.sqrt(dx * dx + dz * dz) || 1;
        if (dd > (u.t.reach || 50) * 1.8 + T.r) return;
        for (const q of T.body.pts) addVel(q, u.fx * 380 + RR(-60, 60), 520, u.fz * 380);
        hurt(T, s.dmg, 0, 0, 0, null, W, u);
        if (T.alive) { T.stun = Math.max(T.stun, 1.4); T.act = 'idle'; }
        SFX.play('whoosh');
      });
    },
  };
  // Walmart greeters: "Welcome to Walmart!" Nobody can resist saying hello back.
  SKILLS.greet = {
    cast(u, W, T, d, s) {
      for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 150)) if (!e.t.steadfast && !e.t.colossal) { e.daze = Math.max(e.daze, s.dur || 1.6); e.act = 'idle'; }
      for (const a of alliesNear(u, W, u.P.x, u.P.z, s.r || 150)) a.inspired = Math.max(a.inspired, 4);
      W.flashes.push({ x: u.P.x, y: 4, z: u.P.z, life: 0.4, max: 0.4, r: s.r || 150, heal: true });
      SFX.play('chime');
    },
  };
  // Self-checkout: the most frightening sentence in retail stops everyone around it dead.
  SKILLS.unexpectedItem = {
    cast(u, W, T, d, s) {
      for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 180)) if (!e.t.steadfast && !e.t.colossal) { e.stun = Math.max(e.stun, s.dur || 1.5); e.act = 'idle'; }
      W.flashes.push({ x: u.P.x, y: 6, z: u.P.z, life: 0.5, max: 0.5, r: s.r || 180, bolt: true });
      SFX.play('pager');
    },
  };
  // Rollback: everyone nearby back to how healthy they were five seconds ago (if that was better).
  SKILLS.rollbackHeal = {
    when: (u, W) => alliesNear(u, W, u.P.x, u.P.z, 400).some(a => (u.mem && u.mem[a.id] && u.mem[a.id][0] > a.hp + a.t.hp * 0.15)),
    cast(u, W, T, d, s) {
      for (const a of alliesNear(u, W, u.P.x, u.P.z, 400)) {
        const h = u.mem && u.mem[a.id];
        if (h && h[0] > a.hp) {
          a.hp = Math.min(a.t.hp, h[0]);
          const c = a.body.pts[J.CHEST];
          glowBits(W, c.x, c.y, c.z, 6, ['#ffd23a', '#5fbf5a'], 40, 3);
          if (W.fx) W.fx.push({ kind: 'rewind', T: a, life: 0.8, max: 0.8 });
        }
      }
      SFX.play('chime');
    },
  };
  SKILLS.priceCut = {
    cast(u, W, T, d, s) {
      for (const e of enemiesNear(u, W, u.P.x, u.P.z, s.r || 220)) { e.slow = Math.max(e.slow, s.dur || 4); e.inspired = 0; }
      W.flashes.push({ x: u.P.x, y: 4, z: u.P.z, life: 0.4, max: 0.4, r: s.r || 220, disco: false });
      SFX.play('cash');
    },
  };
  // Summon some of your own: shoppers, security, sailors.
  SKILLS.summonStaff = {
    when: (u, W, T, d, s) => W.units.filter(e => e.alive && e.owner === u).length < (s.max || 6),
    cast(u, W, T, d, s) {
      for (let i = 0; i < (s.n || 3); i++) spawnUnit(W, s.unit, u.P.x - u.fx * 40 + RR(-30, 30), clamp(u.P.z + RR(-70, 70), 20, FIELD_Z - 20), u);
      SFX.play(s.sound || 'horn');
    },
  };
  // A delivery drone's packages, or the truck's pallets.
  SKILLS.parcelDrop = {
    walk: true,
    cast(u, W, T, d, s) {
      for (let i = 0; i < (s.n || 3); i++) later(W, 0.2 * i, () => {
        if (!u.alive) return;
        const c = u.body.pts[J.PELVIS], from = { x: c.x, y: c.y - 14 * u.S, z: c.z };
        // Dropped so it lands on the target's head: fall time from the height, then just enough sideways speed.
        const tx = T.alive ? T.P.x + RR(-25, 25) : c.x, tz = T.alive ? T.P.z + RR(-25, 25) : c.z;
        const tt = Math.sqrt(2 * Math.max(10, from.y - groundH(tx, tz)) / GRAV);
        const p = spawnProj(W, 'wmparcel', from, { x: (tx - from.x) / tt, y: 0, z: (tz - from.z) / tt }, u);
        p.dmg = s.dmg; p.knock = 450;
      });
    },
  };
  // Great Value: a store-brand copy of the best enemy unit around, at a fraction of the quality.
  STARTS.knockoff = (u, W) => {
    let best = null;
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.t.colossal || e.t.cost > 1300 || e.t.cost === 0 || e.key === 'greatvalue' || e.t.shift || e.t.onStart) continue;
      if (!best || e.t.cost > best.t.cost) best = e;
    }
    if (!best) return;
    becomeType(u, best.key, W);
    u.hp = u.t.hp * 0.6; u.knockoff = true;
    puff(W, u.P.x, 30, u.P.z, 12, '#2a6ac0', 70, 8);
    callout(W, u, 'GREAT VALUE', '#7fb2ff');
  };
  // When Warren Hastings falls, his trial begins (and lasts seven years).
  DEATHS.impeach = (e, W) => { callout(W, e, 'IMPEACHED', '#e8c260'); };

  // ---------- units ----------
  Object.assign(TYPES, {
    // ----- the Honourable East India Company -----
    eicclerk: U({ name: 'Company Clerk', cost: 90, hp: 70, S: 0.95, speed: 48, reach: 26, dmg: 10, cd: 1, knock: 120, style: 'thrust', weapon: 'eic_quill', hat: 'eic_clerk',
      skills: [{ id: 'taxAudit', cd: 7, first: 2, range: 260, lock: 0.6, pose: 'point', dur: 5, dmg: 6 }],
      blurb: 'Quill, ledger and powdered wig. Audits the enemy: taxed every second and slowed to a crawl.' }, HUMAN),
    redcoat: U({ name: 'Redcoat', cost: 110, hp: 85, S: 1, speed: 50, range: 340, dmg: 17, cd: 2.6, knock: 70, style: 'gun', proj: 'eicmusket', weapon: 'eic_brownbess', hat: 'eic_tricorn',
      skills: [{ id: 'muskVolley', cd: 10, first: 4, range: 340, lock: 0.5, pose: 'point', dmg: 18 }],
      blurb: 'A Company musketeer. With friends close by: "Present! Fire!", one volley from every musket at once.' }, HUMAN),
    sepoy: U({ name: 'Company Sepoy', cost: 100, hp: 90, S: 1, speed: 54, range: 300, dmg: 15, cd: 2.4, knock: 70, style: 'gun', proj: 'eicmusket', weapon: 'eic_brownbess', hat: 'eic_sepoy',
      skills: [{ id: 'bayonetLunge', cd: 3, range: 70, lock: 0.5, pose: 'point', dmg: 45 }],
      blurb: 'The backbone of the Company\'s armies. Musket at range, bayonet charge up close.' }, HUMAN),
    clive: U({ name: 'Robert Clive', cost: 1200, hp: 260, S: 1.05, speed: 95, reach: 40, dmg: 34, cd: 0.9, knock: 320, style: 'chop', weapon: 'eic_sabre', hat: 'eic_clive', mount: true, horse: true,
      skills: [{ id: 'cliveBribe', cd: 22, first: 4, lock: 0.8, pose: 'point', call: 'A BRIBE, SIR?', color: '#f4c542' }, { id: 'charge', cd: 9, first: 5, range: 420, min: 100, lock: 0.9, dmg: 60, knock: 900, speed: 480 },
        { id: 'speech', cd: 18, first: 1, lock: 0.8, pose: 'raise', r: 450, dur: 7, call: 'FOR THE COMPANY!', color: '#ff6b6b' }],
      blurb: 'Clive of India, on horseback. Won Plassey with a bribe: turns the best enemy nearby to his side for good. Cavalry charges and rousing speeches.' }, HUMAN),
    hastings: U({ name: 'Warren Hastings', cost: 600, hp: 160, S: 1, speed: 46, reach: 30, dmg: 18, cd: 1, knock: 160, style: 'thrust', weapon: 'eic_cane', hat: 'eic_hastings', onDeath: 'impeach',
      skills: [{ id: 'govDecree', cd: 14, first: 2, lock: 0.8, pose: 'raise', r: 260, dur: 4, call: 'BY ORDER OF THE GOVERNOR-GENERAL', color: '#e8c260' }, { id: 'taxAudit', cd: 6, range: 300, lock: 0.5, pose: 'point', dur: 6, dmg: 10 }],
      blurb: 'First Governor-General. His decrees make the Company\'s lines take a third less damage. If he falls, the impeachment begins.' }, HUMAN),
    director: U({ name: 'Company Director', cost: 700, hp: 130, S: 1.05, speed: 42, reach: 28, dmg: 12, cd: 1.2, knock: 140, style: 'thrust', weapon: 'eic_cane', hat: 'eic_tophat', maxShares: 4,
      skills: [{ id: 'royalCharter', cd: 18, first: 3, lock: 1, pose: 'raise', r: 320, dur: 4, call: 'ROYAL CHARTER: MONOPOLY!', color: '#e8c260' }, { id: 'payDividends', cd: 12, first: 6, lock: 0.8, pose: 'raise', r: 300 },
        { id: 'issueShares', cd: 14, first: 3, lock: 0.6, n: 2 }],
      blurb: 'From East India House in London. A Royal Charter (no special abilities for anyone else nearby), dividends for the troops, and new shares: shareholders who come to defend their investment.' }, HUMAN),
    shareholder: U({ name: 'Shareholder', cost: 60, hp: 55, S: 1, speed: 52, reach: 30, dmg: 12, cd: 1, knock: 180, style: 'thrust', weapon: 'eic_umbrella', hat: 'eic_tophat',
      blurb: 'Top hat, umbrella, a strong interest in the share price.' }, HUMAN),
    teamerchant: U({ name: 'Tea Merchant', cost: 300, hp: 110, S: 1.05, speed: 46, range: 320, dmg: 40, cd: 2.8, knock: 500, style: 'throw', proj: 'eicteachest', hat: 'eic_merchant', anim: 0.9,
      skills: [{ id: 'teaTime', cd: 15, first: 6, lock: 1, pose: 'head', r: 220, heal: 0.18, call: 'TEA TIME', color: '#c9a46a' }, { id: 'lobMany', cd: 9, first: 3, range: 360, lock: 0.8, pose: 'throw', proj: 'eicteachest', n: 3, spread: 70, dmg: 40, knock: 500 }],
      blurb: 'Hurls whole chests of tea (knocks people flat and leaves them soaked and slow). Tea time heals everyone nearby.' }, HUMAN),
    spicetrader: U({ name: 'Spice Trader', cost: 260, hp: 95, S: 1, speed: 52, range: 300, dmg: 10, cd: 3, knock: 80, style: 'throw', proj: 'eicpepper', hat: 'eic_spice', anim: 0.8,
      skills: [{ id: 'lobMany', cd: 10, first: 2, range: 320, lock: 0.7, pose: 'throw', proj: 'eicpepper', n: 3, spread: 90, dmg: 8 }],
      blurb: 'Pepper, cloves and nutmeg worth their weight in gold. Every pepper bomb leaves a cloud where nobody can stop sneezing.' }, HUMAN),
    elephant: U({ name: 'War Elephant', cost: 900, hp: 1200, S: 2.2, speed: 60, reach: 50, dmg: 60, cd: 1.6, knock: 800, style: 'punch', body: 'eicelephant', heavy: 3, aoe: true, steadfast: true, fat: 1.3,
      skills: [{ id: 'charge', cd: 10, first: 2, range: 420, min: 100, lock: 1, dmg: 55, knock: 900, speed: 420, call: 'TRUMPET!', color: '#d8d4cc' }, { id: 'trunkFling', cd: 6, range: 90, lock: 0.6, dmg: 50 }],
      blurb: 'A howdah on its back and the Company\'s flag on top. Tramples through lines and flings people with its trunk.' }),
    indiaman: U({ name: 'East Indiaman', cost: 1600, hp: 2200, S: 2.5, speed: 26, range: 520, dmg: 60, cd: 3.5, knock: 600, style: 'gun', proj: 'cannon', body: 'eicship', heavy: 8, steadfast: true, colossal: true,
      skills: [{ id: 'broadside', cd: 7, first: 2, range: 560, lock: 1, n: 9, dmg: 70 }, { id: 'boardParty', cd: 15, first: 6, range: 400, lock: 0.8, n: 3, unit: 'redcoat', call: 'BOARDING PARTY!', color: '#ff6b6b' }],
      blurb: 'The Company\'s great armed merchant ship, sailing straight up the high street. Broadsides from every gun, and boarding parties of Redcoats.' }),
    // ----- Walmart -----
    greeter: U({ name: 'Walmart Greeter', cost: 120, hp: 80, S: 0.98, speed: 44, reach: 26, dmg: 6, cd: 1.2, knock: 80, style: 'punch', hat: 'wm_greeter', support: true,
      skills: [{ id: 'greet', cd: 6, first: 1, lock: 0.8, pose: 'raise', r: 170, dur: 2.2, call: 'WELCOME TO WALMART!', color: '#ffd23a' }],
      blurb: 'Blue vest, big smile. Nobody can walk past without saying hello back: enemies nearby stop for a moment, and the staff cheer up.' }, HUMAN),
    cashier: U({ name: 'Cashier', cost: 150, hp: 100, S: 1, speed: 48, range: 370, dmg: 12, cd: 0.9, knock: 60, style: 'laser', hat: 'wm_cashier', weapon: 'wm_scanner',
      skills: [{ id: 'lobMany', cd: 8, first: 3, range: 320, lock: 0.6, pose: 'point', proj: 'wmreceipt', n: 1, spread: 0, dmg: 20, delay: 0.2 }],
      blurb: 'Beep. The barcode scanner never misses; the receipt (a metre long) tangles up a whole line.' }, HUMAN),
    cartpusher: U({ name: 'Cart Pusher', cost: 280, hp: 180, S: 1, speed: 52, reach: 40, dmg: 20, cd: 1, knock: 400, style: 'shove', hat: 'wm_safety', carts: true,
      skills: [{ id: 'charge', cd: 6, first: 1.5, range: 380, min: 80, lock: 0.9, dmg: 45, knock: 900, speed: 430, call: 'CARTS COMING THROUGH', color: '#ffd23a' }],
      blurb: 'Pushes a train of thirty shopping carts. Anybody in the way goes for a ride.' }, HUMAN),
    shopper: U({ name: 'Black Friday Shopper', cost: 40, hp: 65, S: 0.98, speed: 125, reach: 24, dmg: 12, cd: 0.6, knock: 160, style: 'punch', hat: 'wm_shopper', dodge: 0.25,
      blurb: 'Doors open at 5am. Fast, furious, and there\'s always another one.' }, HUMAN),
    security: U({ name: 'Asset Protection', cost: 220, hp: 140, S: 1.02, speed: 52, range: 350, dmg: 12, cd: 2, knock: 80, style: 'gun', proj: 'wmtaser', hat: 'wm_security', weapon: 'wmtaser',
      blurb: 'Store security with a taser: every hit drops the target for a second.' }, HUMAN),
    manager: U({ name: 'Store Manager', cost: 500, hp: 140, S: 1.02, speed: 48, reach: 28, dmg: 14, cd: 1, knock: 140, style: 'punch', hat: 'wm_manager',
      skills: [{ id: 'summonStaff', cd: 12, first: 2, lock: 0.8, pose: 'raise', unit: 'security', n: 2, max: 4, call: 'SECURITY TO AISLE FIVE', color: '#7fb2ff' }, { id: 'speech', cd: 16, first: 5, lock: 0.8, pose: 'raise', r: 350, dur: 6, call: 'TEAM HUDDLE!', color: '#ffd23a' }],
      blurb: 'Calls security to aisle five and runs the morning huddle (the whole team fights harder).' }, HUMAN),
    samwalton: U({ name: 'Sam Walton', cost: 1100, hp: 300, S: 1, speed: 100, reach: 36, dmg: 26, cd: 0.9, knock: 260, style: 'punch', hat: 'wm_samwalton', mount: true, truck: true,
      skills: [{ id: 'summonStaff', cd: 11, first: 1.5, lock: 0.8, pose: 'raise', unit: 'shopper', n: 5, max: 12, call: 'EVERYDAY LOW PRICES!', color: '#ffd23a', sound: 'cash' },
        { id: 'charge', cd: 9, first: 4, range: 420, min: 100, lock: 0.9, dmg: 60, knock: 900, speed: 520 }, { id: 'priceCut', cd: 13, first: 6, lock: 0.8, pose: 'raise', r: 240, dur: 4, call: 'ROLLBACK ON EVERYTHING', color: '#ffd23a' }],
      blurb: 'The founder, in his old pickup truck. Everyday low prices bring Black Friday shoppers by the dozen; price cuts slow the whole enemy line.' }, HUMAN),
    rollback: U({ name: 'Rollback Smiley', cost: 550, hp: 400, S: 1.3, speed: 50, reach: 30, dmg: 16, cd: 1.2, knock: 300, style: 'punch', body: 'wmsmiley', remembers: true, support: true,
      skills: [{ id: 'rollbackHeal', cd: 10, first: 3, lock: 0.8, call: 'ROLLBACK!', color: '#ffd23a' }, { id: 'priceCut', cd: 11, first: 5, lock: 0.6, r: 200, dur: 4, call: 'PRICE CUT', color: '#ffd23a' }],
      blurb: 'The yellow smiley. Rollback puts everyone nearby back to how healthy they were five seconds ago.' }),
    forklift: U({ name: 'Forklift', cost: 480, hp: 700, S: 1.6, speed: 46, reach: 44, dmg: 30, cd: 1.4, knock: 500, style: 'shove', body: 'wmforklift', heavy: 3, steadfast: true,
      skills: [{ id: 'trunkFling', cd: 4.5, range: 80, lock: 0.6, dmg: 40 }],
      blurb: 'Two forks, one driver, no patience. Lifts people up and tips them off.' }),
    semitruck: U({ name: 'Walmart Truck', cost: 1400, hp: 2200, S: 2.2, speed: 70, reach: 60, dmg: 60, cd: 1.6, knock: 900, style: 'shove', body: 'wmtruck', heavy: 7, steadfast: true, colossal: true, aoe: true,
      skills: [{ id: 'charge', cd: 7, first: 1.5, range: 600, min: 120, lock: 1.2, dmg: 110, knock: 1300, speed: 560, call: 'HONK HONK', color: '#ffd23a' }, { id: 'summonStaff', cd: 15, first: 6, lock: 0.8, unit: 'shopper', n: 4, max: 8, call: 'DELIVERY!', color: '#7fb2ff', sound: 'airhorn' }],
      blurb: 'A full trailer of everyday low prices. Rams through anything; drops off a load of shoppers.' }),
    selfcheckout: U({ name: 'Self-Checkout', cost: 350, hp: 300, S: 1.2, speed: 0, range: 220, dmg: 8, cd: 1.2, knock: 40, style: 'laser', body: 'wmkiosk', heavy: 6, steadfast: true,
      skills: [{ id: 'unexpectedItem', cd: 7, first: 2, lock: 0.5, r: 180, dur: 1.5, call: 'UNEXPECTED ITEM IN BAGGING AREA', color: '#ff6b6b' }],
      blurb: 'Can\'t move. Every few seconds: "Unexpected item in bagging area", and everyone nearby freezes.' }),
    wmdrone: U({ name: 'Delivery Drone', cost: 320, hp: 160, S: 1, speed: 90, range: 50, dmg: 0, cd: 99, knock: 0, style: 'none', body: 'wmdrone', fly: 150,
      skills: [{ id: 'parcelDrop', cd: 4, first: 1, range: 70, lock: 0.6, n: 3, dmg: 40, walk: true }],
      blurb: 'Two-hour delivery, straight onto the enemy\'s head. Only things that shoot (or fly) can reach it.' }),
    greatvalue: U({ name: 'Great Value Knockoff', cost: 420, hp: 100, S: 1, speed: 50, reach: 28, dmg: 14, cd: 1, knock: 160, style: 'punch', hat: 'wm_shopper', onStart: 'knockoff',
      blurb: 'The store-brand version of the best enemy unit on the field (up to 1,300 gold), at 60% of the quality.' }),
  });
  ORDER.push('eicclerk', 'redcoat', 'sepoy', 'teamerchant', 'spicetrader', 'hastings', 'director', 'clive', 'elephant', 'indiaman',
    'greeter', 'cashier', 'shopper', 'cartpusher', 'security', 'manager', 'selfcheckout', 'wmdrone', 'forklift', 'rollback', 'greatvalue', 'samwalton', 'semitruck');

  EXTRA_SFX.teasplash = (tone, noise) => { noise(0.35, 'lowpass', 900, 0.4); noise(0.2, 'bandpass', 2400, 0.12); };

  // ---------- maps ----------
  const BOUNDS = { x: FIELD_X + 80, z0: -60, z1: FIELD_Z + 60 };
  // Walmart Supercenter: long aisles of shelves (lanes for the fighting), checkout lanes at both ends, displays down the middle.
  const SUPERCENTER = (() => {
    const b = [];
    for (const z of [40, 120, 200, 352, 432, 512]) {
      b.push([-470, -150, z - 14, z + 14, 46, 'wm_shelf']);
      b.push([150, 470, z - 14, z + 14, 46, 'wm_shelf']);
    }
    for (const z of [90, 170, 390, 470]) {
      b.push([-640, -604, z - 18, z + 18, 16, 'wm_checkout']);
      b.push([604, 640, z - 18, z + 18, 16, 'wm_checkout']);
    }
    for (const [x, z] of [[-60, 120], [60, 440], [0, 280]]) b.push([x - 26, x + 26, z - 26, z + 26, 20, 'wm_display']);
    return b;
  })();
  // The parking lot: rows of parked cars with lanes between, cart corrals, the store behind.
  const PARKING = (() => {
    const b = [];
    for (const x of [-520, -330, -140, 140, 330, 520]) {
      for (let k = 0; k < 6; k++) {
        if ((k + Math.abs(x) / 10) % 4 === 1) continue;   // a few empty bays
        const z = 40 + k * 90;
        b.push([x - 24, x + 24, z - 12, z + 12, 20, 'wm_car']);
      }
    }
    for (const [x, z] of [[-235, 260], [235, 300]]) b.push([x - 8, x + 8, z - 40, z + 40, 12, 'wm_corral']);
    b.push([-900, 900, -260, -120, 170, 'wm_bigbox']);
    return b;
  })();
  // Fort William, Calcutta: the Company's fort on the west (walls with a gate, warehouses inside), crates on the ghats to the east.
  const CALCUTTA = (() => {
    const b = [];
    b.push([-330, -300, 40, 230, 36, 'eic_fortwall'], [-330, -300, 330, 520, 36, 'eic_fortwall']);
    b.push([-700, -300, 30, 60, 36, 'eic_fortwall'], [-700, -300, 500, 530, 36, 'eic_fortwall']);
    b.push([-340, -290, 20, 70, 50, 'eic_bastion'], [-340, -290, 490, 540, 50, 'eic_bastion']);
    b.push([-620, -500, 110, 200, 44, 'eic_godown'], [-620, -500, 360, 450, 44, 'eic_godown'], [-470, -390, 230, 330, 30, 'eic_godown']);
    for (const [x, z] of [[160, 120], [240, 420], [380, 200], [470, 360], [580, 120], [620, 470]]) b.push([x - 22, x + 22, z - 22, z + 22, 18 + ((x / 20) % 3) * 6, 'eic_crates']);
    b.push([-900, 900, -400, -120, 0.5, 'eic_river']);
    return b;
  })();
  Object.assign(MAPS, {
    supercenter: {
      name: 'Walmart Supercenter', blurb: 'Polished floors and long aisles: the shelves split the fight into lanes, and nobody but a giant climbs them.',
      env: { friction: 0.84, traction: 0.8, blocks: SUPERCENTER, bounds: BOUNDS },
      look: {
        skyTop: '#e8eef4', horizon: '#f4f6f8', fog: [3200, 9500], ground: '#cfd6de', stripes: ['#e6eaee', '#dde2e8'], groundPaint: 'storetile',
        hemi: ['#ffffff', '#b8c2cc', 1.0], sun: ['#ffffff', 0.55], hills: null, scenery: 'district', district: 'supercenter', clouds: null,
      },
    },
    parkinglot: {
      name: 'Walmart Parking Lot', blurb: 'Rows of parked cars to fight round and climb over, cart corrals, and the store looming behind.',
      env: { friction: 0.72, blocks: PARKING, bounds: BOUNDS },
      look: {
        skyTop: '#f08a4a', horizon: '#ffd2a0', fog: [2800, 8500], ground: '#3a3a40', stripes: ['#45454c', '#404046'], groundPaint: 'asphalt',
        hemi: ['#ffe6cc', '#4a4048', 0.85], sun: ['#ffcf9a', 0.85], hills: ['#5a6a4a', '#6a7a58'], scenery: 'district', district: 'parkinglot', clouds: { color: '#ffd8b8', count: 8 },
      },
    },
    calcutta: {
      name: 'Fort William, Calcutta', blurb: 'The Company\'s fort by the Hooghly: walls with one gate, warehouses inside, tea crates stacked on the ghats.',
      env: { friction: 0.7, blocks: CALCUTTA, bounds: BOUNDS },
      look: {
        skyTop: '#7ab6e0', horizon: '#f0e2c0', fog: [2600, 8000], ground: '#c9a86a', stripes: ['#d2b478', '#cbab6e'], groundPaint: 'dust',
        hemi: ['#fff4dc', '#9a8058', 0.85], sun: ['#fff0d0', 0.9], hills: ['#6a8a4a', '#7a9a58'], scenery: 'district', district: 'calcutta', clouds: { color: '#ffffff', count: 9 },
      },
    },
  });
  MAP_ORDER.push('supercenter', 'parkinglot', 'calcutta');

  // ---------- battles ----------
  Object.assign(EXTRA_PRESETS, {
    eicRaid: { name: 'The Company\'s raiding party', build: (L, t) => {
      put(L, 'clive', t, [[420, 280]]); put(L, 'hastings', t, [[560, 280]]); put(L, 'director', t, [[640, 200]]);
      put(L, 'redcoat', t, [[300, 100], [300, 460], [360, 130], [360, 430]]);
      put(L, 'sepoy', t, [[220, 250], [220, 310], [260, 280]]);
      put(L, 'teamerchant', t, [[520, 120], [520, 440]]); put(L, 'spicetrader', t, [[460, 200], [460, 360]]); put(L, 'eicclerk', t, [[600, 360], [620, 420]]);
    } },
    blackFriday: { name: 'Walmart on Black Friday', build: (L, t) => {
      put(L, 'samwalton', t, [[560, 280]]); put(L, 'manager', t, [[500, 200]]); put(L, 'rollback', t, [[440, 280]]);
      put(L, 'greeter', t, [[640, 140], [640, 420]]); put(L, 'selfcheckout', t, [[330, 280], [100, 120], [100, 440]]);
      put(L, 'cashier', t, [[400, 80], [400, 480], [520, 360]]); put(L, 'security', t, [[360, 200], [360, 360]]);
      put(L, 'cartpusher', t, [[300, 160], [300, 400]]);
      put(L, 'shopper', t, [[180, 40], [240, 77], [300, 114], [180, 151], [240, 188], [300, 225], [180, 262], [240, 299], [300, 336], [180, 373], [240, 410], [300, 447], [180, 484], [240, 41], [300, 78], [180, 115], [240, 152], [300, 189], [180, 226], [240, 263], [300, 300], [180, 337]]);
    } },
    eicFleet: { name: 'The Company\'s army in the field', build: (L, t) => {
      put(L, 'indiaman', t, [[600, 280]]); put(L, 'elephant', t, [[300, 280]]); put(L, 'clive', t, [[420, 280]]);
      put(L, 'redcoat', t, [[240, 100], [240, 220], [240, 340], [240, 460], [440, 120], [440, 440]]);
      put(L, 'sepoy', t, [[180, 160], [180, 280], [180, 400]]); put(L, 'teamerchant', t, [[520, 160]]); put(L, 'spicetrader', t, [[520, 400]]);
    } },
    walmartLot: { name: 'Walmart\'s supply chain', build: (L, t) => {
      put(L, 'semitruck', t, [[600, 280]]); put(L, 'forklift', t, [[420, 160], [420, 400]]); put(L, 'samwalton', t, [[520, 420]]);
      put(L, 'cartpusher', t, [[260, 120], [260, 440], [300, 280]]); put(L, 'wmdrone', t, [[460, 280], [560, 140]]);
      put(L, 'security', t, [[360, 220], [360, 340]]); put(L, 'shopper', t, [[180, 40], [230, 77], [280, 114], [180, 151], [230, 188], [280, 225], [180, 262], [230, 299], [280, 336], [180, 373], [230, 410], [280, 447], [180, 484], [230, 41]]); put(L, 'greatvalue', t, [[640, 460]]); put(L, 'rollback', t, [[500, 280]]);
    } },
    fortWilliam: { name: 'The garrison of Fort William', build: (L, t) => {
      put(L, 'hastings', t, [[560, 280]]); put(L, 'director', t, [[650, 380]]);
      put(L, 'redcoat', t, [[340, 100], [340, 160], [340, 400], [340, 460], [430, 280], [380, 250], [380, 310]]);
      put(L, 'sepoy', t, [[250, 180], [250, 380], [270, 280], [520, 150], [520, 410]]);
      put(L, 'cannon', t, [[600, 100], [600, 460], [640, 280]]); put(L, 'eicclerk', t, [[560, 160], [560, 400]]); put(L, 'teamerchant', t, [[480, 280]]);
    } },
    walmartSiege: { name: 'Walmart\'s hostile takeover', build: (L, t) => {
      put(L, 'semitruck', t, [[620, 280]]); put(L, 'samwalton', t, [[520, 200]]); put(L, 'manager', t, [[540, 380]]); put(L, 'rollback', t, [[460, 280]]);
      put(L, 'forklift', t, [[380, 160]]); put(L, 'cartpusher', t, [[300, 240], [300, 320]]); put(L, 'wmdrone', t, [[440, 120], [440, 440]]);
      put(L, 'cashier', t, [[360, 100], [360, 460]]); put(L, 'security', t, [[400, 300]]); put(L, 'greatvalue', t, [[660, 120]]);
      put(L, 'shopper', t, [[170, 40], [220, 77], [270, 114], [170, 151], [220, 188], [270, 225], [170, 262], [220, 299], [270, 336], [170, 373], [220, 410], [270, 447], [170, 484], [220, 41], [270, 78], [170, 115]]);
    } },
    eicAll: { name: 'The Honourable Company', build: (L, t) => {
      put(L, 'indiaman', t, [[640, 280]]); put(L, 'clive', t, [[420, 200]]); put(L, 'hastings', t, [[500, 360]]); put(L, 'director', t, [[580, 120]]);
      put(L, 'elephant', t, [[300, 280]]); put(L, 'redcoat', t, [[240, 120], [240, 200], [240, 360], [240, 440], [360, 100], [360, 460]]);
      put(L, 'sepoy', t, [[180, 160], [180, 400]]); put(L, 'teamerchant', t, [[480, 160]]); put(L, 'spicetrader', t, [[480, 420]]); put(L, 'eicclerk', t, [[560, 440]]);
    } },
    walmartAll: { name: 'Walmart Inc.', build: (L, t) => {
      put(L, 'semitruck', t, [[620, 200]]); put(L, 'samwalton', t, [[540, 380]]); put(L, 'rollback', t, [[440, 280]]); put(L, 'manager', t, [[560, 280]]);
      put(L, 'forklift', t, [[360, 160]]); put(L, 'cartpusher', t, [[280, 280], [300, 420]]); put(L, 'wmdrone', t, [[460, 120]]); put(L, 'greeter', t, [[640, 440]]);
      put(L, 'cashier', t, [[380, 460], [500, 120]]); put(L, 'security', t, [[360, 360]]); put(L, 'selfcheckout', t, [[660, 100]]); put(L, 'greatvalue', t, [[620, 480]]);
      put(L, 'shopper', t, [[180, 40], [230, 77], [280, 114], [180, 151], [230, 188], [280, 225], [180, 262], [230, 299], [280, 336], [180, 373], [230, 410], [280, 447], [180, 484], [230, 41], [280, 78], [180, 115]]);
    } },
  });
  Object.assign(EXTRA_SCENARIOS, {
    eicBlackFriday: { name: 'EIC vs Walmart: Black Friday', sides: ['eicRaid', 'blackFriday'], map: 'supercenter', unlimited: true },
    eicParking: { name: 'EIC vs Walmart: Battle of the Parking Lot', sides: ['eicFleet', 'walmartLot'], map: 'parkinglot', unlimited: true },
    eicFort: { name: 'EIC vs Walmart: Siege of Fort William', sides: ['fortWilliam', 'walmartSiege'], map: 'calcutta', unlimited: true },
    eicTakeover: { name: 'EIC vs Walmart: The Merger', sides: ['eicAll', 'walmartAll'], map: 'parkinglot', unlimited: true },
  });
})();
