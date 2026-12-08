'use strict';
// Dragon Ball battlefields: Planet Namek and the World Martial Arts Tournament. Layout and physics only (this file also
// runs in the headless runner); paint_map_dragonball.js draws them. Every block list is built with integer maths, so
// online peers get identical terrain.

(() => {
  const BOUNDS = { x: FIELD_X + 80, z0: -60, z1: FIELD_Z + 60 };

  // ---------- Planet Namek ----------
  // A grassy island under the three suns. Mirror-symmetric (x -> -x), so neither army has the better ground.
  //   The middle: a shallow stream runs down the centre line from the back of the field to the front, opening into a
  //     lagoon round (0, 280). The water is ankle-deep (scenery only: everyone wades straight through). In the lagoon
  //     a grassy islet (14 up: anyone climbs it) carries a rock spire (72: only giants get onto it).
  //   Each side: a mesa (66: giants only) with a ledge (30) on its inner face that anyone can climb, a perch for
  //     archers; a rock stack in the back corner (70: giants only); low rocks (18-22) as cover anyone climbs;
  //     Namekian trees whose thin trunks stop arrows (taller than 160, so nobody is placed on top of one); and a
  //     village of dome houses at the back (34-44: cover, giants climb them). A pond near the front of each side is shallow water like the stream.
  const NAMEK_WEST = [
    [-400, -312, 108, 196, 66, 'db_mesa'],
    [-312, -288, 122, 182, 30, 'db_ledge'],
    [-720, -640, 16, 96, 70, 'db_stack'],
    [-226, -186, 96, 132, 20, 'db_rock'],
    [-256, -214, 452, 488, 22, 'db_rock'],
    [-566, -530, 246, 280, 18, 'db_rock'],
    [-478, -466, 324, 336, 176, 'db_tree'],
    [-376, -366, 22, 32, 168, 'db_tree'],
    [-150, -140, 18, 28, 164, 'db_tree'],
    [-590, -530, 22, 82, 44, 'db_dome'],
    [-480, -438, -2, 40, 34, 'db_dome'],
  ];
  const mirrorX = b => [-b[1], -b[0], b[2], b[3], b[4], b[5]];
  const NAMEK = NAMEK_WEST.concat(NAMEK_WEST.map(mirrorX), [
    [-62, 62, 236, 324, 14, 'db_islet'],
    [-26, 26, 258, 302, 72, 'db_spire'],
  ]);

  // ---------- The World Martial Arts Tournament ----------
  // The ring on Papaya Island: a square of stone tiles 16 above the lawn (a step anyone takes), x -270..270,
  // z 20..540, with stairs up its back and front. Big fights have smashed it: a crater in the middle where the tiles
  // are gone down to the earth (r 64 round (0, 280)), two smaller ones (r 40 round (-150, 136) and (150, 424)), and two
  // corners broken off. Heaved slabs and rubble round the craters (24-28) are low cover. On the lawn round the ring:
  // stone lanterns at the corners (42: giants only), lumps of the ring thrown out by the fights (12-20).
  // Point-symmetric about (0, 280) like the craters, so neither army has the better ground.

  // A rectangle minus some rectangular holes, as a few boxes: cut along every hole edge, keep the cells outside the
  // holes, merge them along x into strips and stack equal strips along z. Integer in, integer out.
  function carve(r, holes, h, kind) {
    const [X0, X1, Z0, Z1] = r, xs = [X0, X1], zs = [Z0, Z1];
    for (const [a, b, c, d] of holes) {
      for (const v of [a, b]) if (v > X0 && v < X1) xs.push(v);
      for (const v of [c, d]) if (v > Z0 && v < Z1) zs.push(v);
    }
    const ux = [...new Set(xs)].sort((p, q) => p - q), uz = [...new Set(zs)].sort((p, q) => p - q);
    const inHole = (x, z) => holes.some(([a, b, c, d]) => x > a && x < b && z > c && z < d);
    const out = [];
    let open = [];
    for (let j = 0; j < uz.length - 1; j++) {
      const z0 = uz[j], z1 = uz[j + 1], zm = (z0 + z1) / 2, strips = [];
      let s = null;
      for (let i = 0; i < ux.length - 1; i++) {
        const solid = !inHole((ux[i] + ux[i + 1]) / 2, zm);
        if (solid && s === null) s = ux[i];
        if (!solid && s !== null) { strips.push([s, ux[i]]); s = null; }
      }
      if (s !== null) strips.push([s, ux[ux.length - 1]]);
      const next = strips.map(([a, b]) => {
        const o = open.find(q => q[0] === a && q[1] === b);
        if (o) { o[3] = z1; return o; }
        return [a, b, z0, z1];
      });
      for (const o of open) if (!next.includes(o)) out.push(o);
      open = next;
    }
    return out.concat(open).map(([a, b, c, d]) => [a, b, c, d, h, kind]);
  }
  // A round hole as three overlapping rectangles (a rough octagon).
  const disc = (cx, cz, r) => {
    const a = Math.round(r * 0.42), c = Math.round(r * 0.72);
    return [[cx - r, cx + r, cz - a, cz + a], [cx - a, cx + a, cz - r, cz + r], [cx - c, cx + c, cz - c, cz + c]];
  };

  const RING = [-270, 270, 20, 540], RING_H = 16;
  const RING_CRATERS = [[0, 280, 64], [-150, 136, 40], [150, 424, 40]];
  const RING_CORNERS = [[-270, -206, 482, 540], [206, 270, 20, 78]];   // broken off
  const TOURNAMENT = (() => {
    const holes = RING_CORNERS.slice();
    for (const [x, z, r] of RING_CRATERS) holes.push(...disc(x, z, r));
    const b = carve(RING, holes, RING_H, 'db_ring');
    const half = [
      [-40, 40, 4, 20, 8, 'db_stairs'],                 // the stairs up the back of the ring
      [-102, -70, 268, 308, 26, 'db_slab'],             // tiles heaved up round the big crater
      [-22, 28, 346, 368, 24, 'db_slab'],
      [-202, -176, 96, 124, 24, 'db_slab'],             // and round the small one
      [-112, -72, 428, 460, 28, 'db_slab'],             // a slab stood on end by a blast
      [-352, -328, 28, 52, 42, 'db_lantern'],           // stone lanterns at the ring's corners
      [-352, -328, 508, 532, 42, 'db_lantern'],
      [-440, -404, 330, 360, 14, 'db_debris'],          // lumps of the ring thrown out onto the lawn
      [-566, -536, 118, 146, 12, 'db_debris'],
      [-384, -330, 452, 492, 20, 'db_debris'],
    ];
    const point = q => [-q[1], -q[0], FIELD_Z - q[3], FIELD_Z - q[2], q[4], q[5]];
    for (const q of half) b.push(q, point(q));
    return b;
  })();

  Object.assign(MAPS, {
    dbnamek: {
      name: 'Planet Namek',
      blurb: 'A grassy island under Namek\'s three suns, Frieza\'s ship landed nearby. A shallow stream and lagoon down the middle (everyone wades through), with a rock spire on its islet that only giants climb. On each side a mesa for giants with a ledge anyone can reach, low rocks to climb, Namekian trees that stop arrows and a village of dome houses at the back.',
      env: { friction: 0.66, traction: 0.95, blocks: NAMEK, bounds: BOUNDS },
      look: {
        skyTop: '#3a9a70', horizon: '#b2e0b2', fog: [2400, 9000], ground: '#2c6f74', stripes: ['#3f9c7c', '#39926f'], groundPaint: 'db_namek',
        hemi: ['#e8fff0', '#2a5a4a', 0.64], sun: ['#fff8e0', 0.86], sunPos: [-900, 1400, 600], hills: null,
        scenery: 'district', district: 'db_namek', clouds: { color: '#eefbe8', count: 9 },
      },
    },
    dbtournament: {
      name: 'World Martial Arts Tournament',
      blurb: 'The Tenkaichi Budokai on Papaya Island, the stands packed. The stone ring is a step up from the lawn, smashed by big fights: drop into the craters and climb out, take cover behind the heaved slabs. Stone lanterns at its corners; only giants climb them.',
      env: { friction: 0.74, blocks: TOURNAMENT, bounds: BOUNDS },
      look: {
        skyTop: '#3d8de0', horizon: '#d4ecff', fog: [3000, 11000], ground: '#548f40', stripes: ['#5c9a44', '#53903d'], groundPaint: 'db_lawn',
        hemi: ['#f4f8ff', '#5a7a44', 0.72], sun: ['#fff6e2', 0.85], sunPos: [-800, 1500, 700], hills: ['#5f9a58', '#78a86a'],
        scenery: 'district', district: 'db_tournament', clouds: { color: '#ffffff', count: 12 },
        dbRing: RING, dbCraters: RING_CRATERS, dbCorners: RING_CORNERS,
      },
    },
  });
  MAP_ORDER.push('dbnamek', 'dbtournament');
})();
