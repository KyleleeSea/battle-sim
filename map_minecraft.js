'use strict';
// Minecraft battlefields: the Overworld (a plains village at dusk), the Nether and the End. Layout and physics only
// (this file also runs in the headless runner); paint_map_minecraft.js draws them.
// One block is 26 units (half a person): anyone climbs a one-block step, only giants and Titans a two-block cliff.
// Every block list is built from integer maths only, so both players online get identical terrain.

(() => {
  const B = 26;
  const BOUNDS = { x: FIELD_X + 80, z0: -60, z1: FIELD_Z + 60 };
  // Mirror symmetry: every block on the west (red) half has a twin at -x, so neither army has the better ground.
  // Give the west coordinates; kindEast lets the twin look different (crimson west, warped east) with the same physics.
  const pairer = out => (x0, x1, z0, z1, h, kind, kindEast) => { out.push([x0, x1, z0, z1, h, kind], [-x1, -x0, z0, z1, h, kindEast || kind]); };

  // Terraced hillside along the back of the field: three levels, each a block higher, with ragged front edges.
  // fronts[level][i] is the front edge (z) of 52-wide chunk i (from |x| = 156 out to 806); 0 means no block there.
  function backTerraces(out, kind, kindEast, fronts, centre) {
    const pair = pairer(out);
    if (centre) out.push([-156, 156, -78, centre, B, kind]);
    fronts.forEach((row, lv) => row.forEach((z1, i) => {
      if (z1 <= -78) return;
      const x0 = 156 + i * 52, x1 = Math.min(806, x0 + 52);
      pair(-x1, -x0, -78, z1, (lv + 1) * B, kind, kindEast);
    }));
  }

  // ---------- the Overworld: a plains village at dusk ----------
  // Grass terraces rise along the back (26, 52, 78) and on a hill at each end (x beyond +-572, z 182..416, up to a
  // 78-high lookout). In the village square: the bell on its cobblestone step at the back (0, 182); the well in the
  // middle (x -52..52, z 234..338: a one-block rim round a water hole you can fall into); the pond at the front (a
  // one-block meadow rim round the water, x -104..104, z 442..520: wade in, slowed). A big house on each side at the
  // back (x 338..468, z 130..234, 78 high) and a small one at the front (x 442..546, z 416..494, 52 high); wheat farms
  // (x 156..338 and 598..754, z 442..546, flat ground) with hay bales to climb between them.
  const OW = [];
  {
    const pair = pairer(OW);
    backTerraces(OW, 'mc_grass', null, [
      [78, 104, 78, 104, 78, 104, 130, 104, 130, 156, 130, 156, 156],
      [-78, -78, -78, 26, 52, 26, 52, 78, 52, 78, 104, 78, 104],
      [-78, -78, -78, -78, -78, -78, -78, -78, 0, 26, 52, 26, 52],
    ], 26);
    // The hills at each end.
    pair(-806, -598, 182, 416, B, 'mc_grass');
    pair(-598, -572, 234, 364, B, 'mc_grass');
    pair(-806, -650, 234, 364, 2 * B, 'mc_grass');
    pair(-806, -702, 260, 338, 3 * B, 'mc_grass');
    // The village square.
    OW.push([-52, 52, 156, 208, 13, 'mc_bellbase']);
    OW.push([-52, 52, 234, 260, B, 'mc_well'], [-52, 52, 312, 338, B, 'mc_well'], [-52, -26, 260, 312, B, 'mc_well'], [26, 52, 260, 312, B, 'mc_well']);
    pair(-468, -338, 130, 234, 3 * B, 'mc_house');
    pair(-546, -442, 416, 494, 2 * B, 'mc_hut');
    // Hay bales by the farms: a bale, and one stacked on it (climb the first to reach the second).
    pair(-416, -364, 494, 546, B, 'mc_hay');
    pair(-390, -364, 494, 520, 2 * B, 'mc_hay');
    // The pond's meadow rim; the water inside is a block down.
    OW.push([-156, 156, 390, 442, B, 'mc_grass'], [-156, 156, 520, 572, B, 'mc_grass']);
    OW.push([-156, -104, 442, 520, B, 'mc_grass'], [104, 156, 442, 520, B, 'mc_grass']);
  }
  const OW_SLOW = [[-104, 104, 442, 520, 'water'], [-26, 26, 260, 312, 'water']];

  // ---------- the Nether ----------
  // A nether fortress bridge spans the middle (deck 52 high, x -208..208, z 241..319, nether-brick stairs down at each
  // end to x +-286) over the lava river below it (x -30..30, z 160..244 and 316..400): cross on the deck, or wade
  // through the lava and burn; anyone knocked off the deck lands in it. Two more lava pools in the front corners
  // (x +-640..712, z 474..546). The lanes at the back (z < 150) and the front (z > 410) are clear. The ruined portal stands on its base at the back (0, 26). Netherrack steps along the
  // back and on a mound at each end (up to a glowstone block at 78), crimson forest on the west, warped on the east.
  // Soul sand at the front, beside the corner pools (x 416..624, z 416..546), slows anyone wading through; bone fossils in it.
  const NE = [];
  {
    const pair = pairer(NE);
    backTerraces(NE, 'mc_crimson', 'mc_warped', [
      [52, 78, 52, 78, 104, 78, 104, 78, 104, 130, 104, 130, 130],
      [-78, -78, -78, -78, 26, 52, 26, 52, 26, 52, 78, 52, 78],
    ], 0);
    // The fortress bridge and its stairs.
    NE.push([-208, 208, 241, 319, 2 * B, 'mc_bridge']);
    pair(-234, -208, 241, 319, 39, 'mc_bridgestep');
    pair(-260, -234, 241, 319, 26, 'mc_bridgestep');
    pair(-286, -260, 241, 319, 13, 'mc_bridgestep');
    // The ruined portal: a half-block base, one obsidian pillar standing, the other broken off, its blocks strewn about.
    NE.push([-78, 78, 0, 52, 13, 'mc_portalbase']);
    NE.push([-52, -26, 13, 39, 143, 'mc_obsidian'], [26, 52, 13, 39, 117, 'mc_obsidianbroken']);
    pair(-130, -104, 52, 78, B, 'mc_crying', 'mc_obsblock');
    pair(-117, -91, 0, 26, B, 'mc_goldblock', 'mc_magma');
    // The mounds at each end, with a glowstone block on top.
    pair(-806, -598, 208, 390, B, 'mc_crimson', 'mc_warped');
    pair(-806, -650, 247, 351, 2 * B, 'mc_crimson', 'mc_warped');
    pair(-754, -728, 286, 312, 3 * B, 'mc_glowstone');
    // Cover about the field: netherrack pillars topped with glowstone, a basalt column, low magma mounds, blackstone.
    pair(-260, -234, 91, 117, 3 * B, 'mc_nrpillar');
    pair(-494, -468, 130, 156, 2 * B, 'mc_basalt');
    pair(-468, -416, 312, 364, B, 'mc_magmamound');
    pair(-234, -182, 455, 507, B, 'mc_blackstone');
    // Bone fossils half-buried in the soul sand: a spine along x and a rib across it.
    pair(-598, -494, 468, 494, B, 'mc_bone');
    pair(-572, -546, 442, 520, B, 'mc_bone');
  }
  const NE_POOLS = [[0, 190, 30], [0, 214, 30], [0, 346, 30], [0, 370, 30], [-676, 510, 36], [676, 510, 36]];
  const NE_SLOW = [[-624, -416, 416, 546, 'soul'], [416, 624, 416, 546, 'soul']];

  // ---------- the End ----------
  // The main island hangs in the void. The fence holds only the back (z -60); off the front (past z 598..702) and the
  // ends (past |x| 754..858) the island stops and anyone knocked over the edge falls for good. In the middle, the exit
  // portal: a bedrock rim one block high round a sunken bowl, the bedrock pillar (104) in its centre. Obsidian
  // pillars to fight round (130 at the back, x +-364..416, z 104..156; 52 at the front, x +-286..338, z 390..442), end
  // stone steps along the back and a mound at each end, a few boulders.
  const EN = [];
  {
    const pair = pairer(EN);
    backTerraces(EN, 'mc_endstone', null, [
      [52, 78, 52, 78, 104, 78, 104, 130, 104, 130, 156, 130, 156],
      [-78, -78, -78, -78, -78, 26, 52, 26, 52, 78, 52, 78, 104],
    ], 26);
    // The exit portal's rim: the ring of cells 2..3 out from the centre cell, merged along each row.
    for (let b = -3; b <= 3; b++) {
      let run = null;
      for (let a = -4; a <= 4; a++) {
        const d2 = a * a + b * b, ring = Math.abs(a) <= 3 && d2 >= 4 && d2 <= 10;
        if (ring && run === null) run = a;
        if (!ring && run !== null) { EN.push([run * B - 13, a * B - 13, 280 + b * B - 13, 280 + b * B + 13, B, 'mc_bedrock']); run = null; }
      }
    }
    EN.push([-13, 13, 267, 293, 4 * B, 'mc_exitpillar']);
    pair(-416, -364, 104, 156, 5 * B, 'mc_pillar');
    pair(-338, -286, 390, 442, 2 * B, 'mc_pillarcage');
    pair(-806, -624, 208, 390, B, 'mc_endstone');
    pair(-806, -676, 247, 351, 2 * B, 'mc_endstone');
    pair(-208, -156, 442, 494, B, 'mc_endboulder');
    pair(-546, -494, 286, 338, B, 'mc_endboulder');
    pair(-182, -156, 78, 104, B, 'mc_endboulder');
  }
  // The island's outline on the 26-unit grid: cell (ix, iz) covers x 26ix..26ix+26, z 26iz..26iz+26.
  // Mirror-symmetric: cell ix and cell -ix-1 are each other's reflection.
  const EG = { x0: -100, z0: -80, w: 200, h: 112 };
  const endCell = (ix, iz) => {
    const ax = ix < 0 ? -ix - 1 : ix;
    if (iz < -78) return false;
    let front = 23 + ((((ax >> 1) * 37 + 11) * 73) % 5);          // 598..702
    if (ax >= 28) front -= (ax - 27) * 2;                          // round off the front corners (outside the field)
    let side = 29 + (((((iz + 200) >> 1) * 53 + 7) * 29) % 4);     // 754..832
    if (iz < -3) side = Math.min(95, side + (-3 - iz) * 2);         // the island widens behind the field
    return iz < front && ax < side;
  };
  const END_GRID = new Uint8Array(EG.w * EG.h);
  for (let j = 0; j < EG.h; j++) for (let i = 0; i < EG.w; i++) END_GRID[j * EG.w + i] = endCell(EG.x0 + i, EG.z0 + j) ? 1 : 0;
  // The platform's outer box, for anything that only knows about rectangles; onGround below carves the real outline.
  const END_PLAT = { x: 2500, z0: -2028, z1: 728, mcGrid: END_GRID, mcX0: EG.x0, mcZ0: EG.z0, mcW: EG.w, mcH: EG.h };
  const islandAt = (pl, x, z) => {
    const i = Math.floor(x / B) - pl.mcX0, j = Math.floor(z / B) - pl.mcZ0;
    return i >= 0 && j >= 0 && i < pl.mcW && j < pl.mcH && pl.mcGrid[j * pl.mcW + i] === 1;
  };

  // ---------- per-step terrain effects ----------
  // Ground under a body point on the End: only where the island is.
  const baseOnGround = onGround;
  onGround = function (p) {
    const pl = ENV.platform;
    return pl && pl.mcGrid ? islandAt(pl, p.x, p.z) : baseOnGround(p);
  };
  // Water and soul sand slow anyone wading through (as long as they stand in it). On the End, a body point past the
  // island's edge is dropped out of the terrain's snap-to-ground, so it falls into the void. These run right after the
  // lava check, once a step.
  const SLOW = new Map([[OW, OW_SLOW], [NE, NE_SLOW]]);
  const baseBurn = lavaBurn;
  lavaBurn = function (W) {
    baseBurn(W);
    const zones = SLOW.get(ENV.blocks);
    if (zones) {
      for (const u of W.units) {
        if (!u.alive || u.t.fly || u.burrow) continue;
        const p = u.P, pts = u.body.pts;
        for (const [x0, x1, z0, z1, what] of zones) {
          if (p.x <= x0 || p.x >= x1 || p.z <= z0 || p.z >= z1) continue;
          if (groundH(p.x, p.z) > 0 || Math.min(pts[J.LFOOT].y, pts[J.RFOOT].y) > 8) break;   // up on a block, or off the ground
          u.slow = Math.max(u.slow || 0, DT * 1.5);
          // Splashes and soul wisps: visual only.
          const mv = Math.abs(p.x - p.px) + Math.abs(p.z - p.pz);
          if (mv > 0.3 && Math.random() < 0.06) {
            if (what === 'water') puff(W, p.x, 18, p.z, 2, '#bfe4ff', 40, 3);
            else glowBits(W, p.x, 4, p.z, 1, ['#6fe6ff', '#9ff3ff'], 18, 2.5);
          }
          break;
        }
      }
    }
    const pl = ENV.platform;
    if (pl && pl.mcGrid) {
      for (const u of W.units) {
        if (u.frozen > 0) continue;
        for (const p of u.body.pts) {
          if (p.y > 0 || p.y <= -8 || islandAt(pl, p.x, p.z) || groundH(p.x, p.z) > 0) continue;
          const d = p.y + 8;
          p.y -= d; p.py -= d;
        }
      }
    }
  };

  Object.assign(MAPS, {
    mcoverworld: {
      name: 'The Overworld',
      blurb: 'A plains village at dusk, when the mobs come out. Grass terraces rise in one-block steps anyone can climb ' +
        '(two-block cliffs stop all but giants): high ground along the back and on a hill at each end. Go round the houses ' +
        'and the well; step down into the pond and wade, slowed. Hay bales to climb by the wheat farms.',
      env: { friction: 0.7, blocks: OW, bounds: BOUNDS },
      look: {
        skyTop: '#2d3a7c', horizon: '#f0915a', fog: [2200, 8200], ground: '#5f9a3c', stripes: ['#64a03e', '#5c963a'], groundPaint: 'mc_grass',
        hemi: ['#c8c2f0', '#4a5a34', 0.72], sun: ['#ffb27a', 0.95], sunPos: [-1500, 650, -1300], hills: null,
        scenery: 'district', district: 'mc_overworld', clouds: null,
      },
    },
    mcnether: {
      name: 'The Nether',
      blurb: 'The nether wastes in a red haze. A fortress bridge crosses the lava river down the middle: fight on the deck, ' +
        'or wade through the lava and burn. Netherrack steps anyone can climb, glowstone pillars, a ruined portal ' +
        'at the back, and soul sand at the front corners that slows anyone wading through it.',
      env: { friction: 0.72, blocks: NE, lava: true, pools: NE_POOLS, bounds: { x: FIELD_X + 56, z0: -56, z1: FIELD_Z + 56 } },
      look: {
        skyTop: '#2a0808', horizon: '#6e1c12', fog: [1300, 5600], ground: '#ff6a1f', lavaGround: true, stripes: ['#7a2a24', '#722620'], groundPaint: 'mc_netherrack',
        hemi: ['#ffb08a', '#3a0c08', 0.78], sun: ['#ff9a66', 0.55], sunPos: [-500, 1500, 500], hills: null,
        scenery: 'district', district: 'mc_nether', clouds: null, embers: true,
      },
    },
    mcend: {
      name: 'The End',
      blurb: 'The main End island, floating in the void while the dragon circles. Pale end stone with steps anyone climbs at ' +
        'the back and ends, obsidian pillars crowned with end crystals to fight round, the exit portal\'s bedrock rim in the ' +
        'middle. Anyone knocked off the front or the ends falls into the void for good.',
      env: { friction: 0.72, blocks: EN, platform: END_PLAT, bounds: { x: 5000, z0: -60, z1: 5000 } },
      look: {
        skyTop: '#07040e', horizon: '#1a1226', fog: [2600, 9000], ground: null, stripes: ['#dcd9a0', '#d6d39a'], groundPaint: 'mc_endstone',
        hemi: ['#d4c8f4', '#221a2e', 0.68], sun: ['#ece0ff', 0.55], sunPos: [-700, 1500, 300], hills: null,
        scenery: 'district', district: 'mc_end', clouds: null, stars: true, starsAll: true,
      },
    },
  });
  MAP_ORDER.push('mcoverworld', 'mcnether', 'mcend');
})();
