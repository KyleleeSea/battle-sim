'use strict';
// Pokémon battlefields: a League stadium under the floodlights, and a forest route. Layout and physics only (this file
// also runs in the headless runner); paint_map_pokemon.js draws them. Block lists are built from integer maths only,
// so both players online get identical terrain.
(() => {
  const BOUNDS = { x: FIELD_X + 80, z0: -60, z1: FIELD_Z + 60 };

  // ---------- Pokémon League Stadium ----------
  // A turf battle field with the white lines, the centre line (x = 0) and the Poké Ball circle (r 100 at (0, 280)).
  // Mirror-symmetric (x -> -x) so neither trainer has the better end:
  //   trainer boxes  x ±664..716, z 244..316: a podium 12 high at each end
  //   rock garden    the back of the field, x -214..214, z 20..130: a Pewter-style rock field. The big boulder in the
  //                  middle (30) is high ground anyone climbs; lower rocks (12-22) round it, two spires (46) are cover
  //   the pool       the front of the field, x -200..200, z 444..540: a Cerulean-style pool behind a low tiled rim (8).
  //                  Wading through it is half speed for anyone smaller than a giant; three floating platforms (6) are dry
  //   the rest       open, fast turf
  const STADIUM = (() => {
    const b = [];
    const pair = (x0, x1, z0, z1, h, kind) => { b.push([x0, x1, z0, z1, h, kind], [-x1, -x0, z0, z1, h, kind]); };
    pair(-716, -664, 244, 316, 12, 'pk_trainerbox');
    b.push([-34, 34, 46, 96, 30, 'pk_boulder']);
    pair(-150, -104, 32, 72, 18, 'pk_boulder');
    pair(-114, -78, 100, 130, 12, 'pk_boulder');
    pair(-214, -176, 66, 102, 22, 'pk_boulder');
    pair(-72, -54, 18, 36, 46, 'pk_spire');
    b.push([-208, 208, 436, 444, 8, 'pk_poolrim'], [-208, 208, 540, 548, 8, 'pk_poolrim']);
    pair(-208, -200, 444, 540, 8, 'pk_poolrim');
    pair(-150, -110, 472, 512, 6, 'pk_float');
    b.push([-22, 22, 470, 514, 6, 'pk_float']);
    return b;
  })();
  const STADIUM_POOL = { rects: [[-200, 200, 444, 540]], ellipses: [] };

  MAPS.pkstadium = {
    name: 'Pokémon League Stadium',
    blurb: 'A League battle field under the floodlights, the crowd doing the wave. Fast, clean turf; a podium for each trainer at the ends; ' +
      'a rock field at the back (the big boulder is high ground anyone can climb, the spires are cover) and a pool at the front ' +
      'that slows anyone wading through it to half speed, with floating platforms that stay dry.',
    env: { friction: 0.78, traction: 1, bounce: 0.2, blocks: STADIUM, bounds: BOUNDS },
    look: {
      skyTop: '#16204a', horizon: '#e88a5c', fog: [3200, 11000], ground: '#4b4e58', stripes: ['#4f9a3c', '#58a744'], groundPaint: 'pk_stadium',
      hemi: ['#f2f0ff', '#4a5a3a', 0.95], sun: ['#fff1dc', 0.78], sunPos: [-500, 1500, 800], hills: null,
      scenery: 'district', district: 'pk_stadium', clouds: { color: '#f0b090', count: 8 },
    },
  };
  MAP_ORDER.push('pkstadium');

  // ---------- Forest Route ----------
  // A grassy clearing in the forest, the dirt route winding through it from the near west to the far east. Point-symmetric
  // about the centre of the field (0, 280): every block on the red half has a twin at (-x, 560 - z).
  //   ledges         the red terrace in the back-west corner (x < -486, z < 168) and the blue one in the front-east corner
  //                  (x > 486, z > 392), 42 high: anyone hops down, but climbing back up is a slow scramble unless you
  //                  take the steps (28, 14) at the far end of the ledge
  //   the pond       an oval in the middle of the field (x -140..140, z 192..368): wading is half speed for anyone smaller
  //                  than a giant; the route crosses it on a footbridge (8 high, x -168..168, z 266..294) that stays dry
  //   berry trees    trunks that stop arrows: (-420, 518), (-282, 118), (-612, 300) and their twins
  //   cut trees      small bushy trees (46) to fight round: (-236, 450), (-204, 478), (-470, 236), (-438, 262), (-60, 104)
  //   rocks          low boulders anyone climbs (12-22)
  //   tall grass     visual only: it rustles when anyone walks through it
  const P = b => [-b[1], -b[0], FIELD_Z - b[3], FIELD_Z - b[2], b[4], b[5]];
  const RED_HALF = [
    [-800, -486, -60, 168, 42, 'pk_ledge'],
    [-800, -700, 168, 192, 28, 'pk_steps'],
    [-800, -700, 192, 216, 14, 'pk_steps'],
    [-431, -409, 507, 529, 84, 'pk_berry'],
    [-293, -271, 107, 129, 84, 'pk_berry'],
    [-623, -601, 289, 311, 84, 'pk_berry'],
    [-250, -222, 436, 464, 46, 'pk_cut'],
    [-218, -190, 464, 492, 46, 'pk_cut'],
    [-484, -456, 222, 250, 46, 'pk_cut'],
    [-452, -424, 248, 276, 46, 'pk_cut'],
    [-74, -46, 90, 118, 46, 'pk_cut'],
    [-576, -546, 222, 248, 18, 'pk_rock'],
    [-104, -78, 460, 482, 14, 'pk_rock'],
    [-346, -314, 6, 34, 22, 'pk_rock'],
    [-176, -148, 206, 230, 12, 'pk_rock'],
    [-668, -640, 420, 444, 16, 'pk_rock'],
  ];
  const FOREST = RED_HALF.concat(RED_HALF.map(P), [[-168, 168, 266, 294, 8, 'pk_bridge']]);
  const FOREST_POND = { rects: [], ellipses: [[0, 280, 140, 88]] };

  MAPS.pkforest = {
    name: 'Forest Route',
    blurb: 'A sunny route through the forest, past a Pokémon Center. Each army has a ledge in its corner (42 high): ' +
      'anyone hops down, but climbing back up is a slow scramble unless you take the steps at the end. The pond in the middle ' +
      'slows anyone wading to half speed; the footbridge across it is dry. Berry trees and cuttable trees to fight round, low rocks, ' +
      'and tall grass that rustles as the armies push through it.',
    env: { friction: 0.64, traction: 0.95, bounce: 0.12, blocks: FOREST, bounds: BOUNDS },
    look: {
      skyTop: '#3f8fe0', horizon: '#cdeaf7', fog: [2600, 9000], ground: '#5d9a3e', stripes: ['#6fae4a', '#69a746'], groundPaint: 'pk_route',
      hemi: ['#f4fbff', '#4f7a34', 0.82], sun: ['#fff3d6', 0.9], sunPos: [-800, 1500, 600], hills: ['#5f9a52', '#6ea85c'],
      scenery: 'district', district: 'pk_forest', clouds: { color: '#ffffff', count: 14 },
    },
  };
  MAP_ORDER.push('pkforest');

  // ---------- wading ----------
  // The game has no water zones of its own, so the pond and the pool hook into the per-step hazard pass (lavaBurn, run by
  // updateProjectiles on every machine, the headless runner too): anyone on foot standing in the water, not on a bridge or a
  // platform, gets a moment of `slow` (half speed) that runs out a few steps after they climb out. Giants stride through.
  // Only simulation state is read and written (and the splashes are visual), so online peers stay in step. The maps are
  // recognised by their block lists, which setEnv() always replaces, so no other map is touched.
  const WATER = new Map([[STADIUM, STADIUM_POOL], [FOREST, FOREST_POND]]);
  const inWater = (w, x, z) => {
    for (const [x0, x1, z0, z1] of w.rects) if (x > x0 && x < x1 && z > z0 && z < z1) return true;
    for (const [cx, cz, rx, rz] of w.ellipses) { const a = (x - cx) / rx, c = (z - cz) / rz; if (a * a + c * c < 1) return true; }
    return false;
  };
  function wade(W) {
    const w = WATER.get(ENV.blocks);
    if (!w) return;
    for (const u of W.units) {
      if (!u.alive || u.burrow || u.t.fly || u.S > 1.8) continue;
      const p = u.P;
      if (p.y > 60 * u.S || !inWater(w, p.x, p.z) || groundH(p.x, p.z) > 2) continue;
      u.slow = Math.max(u.slow || 0, 0.06);
      // Splashes round the feet of anyone moving (visual only, so Math.random is fine here).
      const vx = p.x - p.px, vz = p.z - p.pz;
      if (vx * vx + vz * vz > 0.25 && Math.random() < 0.12 && W.parts) {
        const f = u.body.pts[Math.random() < 0.5 ? J.LFOOT : J.RFOOT];
        W.parts.push({ kind: 'puff', x: f.x, y: 4, z: f.z, vx: (Math.random() - 0.5) * 60, vy: 40 + Math.random() * 50, vz: (Math.random() - 0.5) * 40, life: 0.45, max: 0.45, size: 3 + Math.random() * 2.5, color: '#e4f6ff' });
      }
    }
  }
  if (typeof lavaBurn === 'function') {
    const before = lavaBurn;
    lavaBurn = function (W) { before(W); wade(W); };
  }
})();
