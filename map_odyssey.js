'use strict';
// Maps from Homer's Odyssey: the Island of the Cyclops and the hall of Odysseus on Ithaca. Terrain and physics only (the headless runner loads this
// file too); paint_map_odyssey.js draws it all. Block lists use integers only, so every machine gets the same terrain.
(() => {
  const BOUNDS = { x: FIELD_X + 80, z0: -60, z1: FIELD_Z + 60 };
  // Every block on the red half goes in with its mirror image on the blue half, so neither army gets better ground.
  const both = (out, list) => { for (const b of list) out.push(b, [-b[1], -b[0], b[2], b[3], b[4], b[5]]); };

  // ---------- the Island of the Cyclops ----------
  // Polyphemus's yard below the cliff: the cave mouth is behind the field (z < -60), the beach and the sea in front.
  const CYCLOPS = (() => {
    const b = [];
    // The great stone he hurled, fallen in the middle of the field: only giants climb it.
    b.push([-46, 46, 248, 318, 52, 'od_boulder']);
    both(b, [
      // Dry-stone sheep pens in the yard, each with its gate on the field side (x -420..-360).
      [-480, -300, 22, 32, 18, 'od_pen'], [-480, -470, 32, 132, 18, 'od_pen'], [-310, -300, 32, 132, 18, 'od_pen'],
      [-480, -420, 122, 132, 18, 'od_pen'], [-360, -300, 122, 132, 18, 'od_pen'],
      // Wicker racks loaded with cheeses, either side of the path from the cave.
      [-212, -132, 12, 36, 24, 'od_rack'],
      // A limestone outcrop in two steps: high ground anyone can climb (22, then 46).
      [-480, -330, 246, 372, 22, 'od_rock'], [-452, -362, 276, 344, 46, 'od_rock'],
      // Boulders: low ones to clamber over, taller ones (36) to hide behind.
      [-236, -198, 150, 184, 20, 'od_boulder'], [-176, -142, 432, 462, 16, 'od_boulder'], [-612, -572, 196, 232, 26, 'od_boulder'],
      [-272, -230, 372, 410, 36, 'od_boulder'], [-128, -102, 66, 92, 14, 'od_boulder'], [-562, -522, 496, 526, 14, 'od_boulder'],
      // Gnarled olive trees to dodge round.
      [-607, -593, 51, 65, 70, 'od_olive'], [-697, -683, 189, 203, 70, 'od_olive'], [-657, -643, 323, 337, 70, 'od_olive'],
      [-707, -693, 455, 469, 70, 'od_olive'], [-527, -513, 413, 427, 70, 'od_olive'],
    ]);
    return b;
  })();

  // ---------- the hall of Odysseus on Ithaca ----------
  // The great hall with the roof cut away: the round hearth in the middle between four columns, the suitors' feast
  // tables down both sides (some already tipped over for shields), the twelve axe-heads planted in a row for the
  // contest of the bow, Odysseus's high seat on a dais at the back.
  const HALL = (() => {
    const b = [];
    // The round hearth (three overlapping blocks make its footprint round): low enough to step onto.
    b.push([-56, 56, 254, 306, 12, 'od_hearth'], [-44, 44, 236, 324, 12, 'od_hearth2'], [-26, 26, 224, 336, 12, 'od_hearth2']);
    b.push([-64, 64, -58, -22, 14, 'od_dais']);          // the high seat, against the back wall
    // The twelve axes in their trench across the front of the hall (x -330..330, z 526..534).
    for (let i = 0; i < 12; i++) { const x = -330 + i * 60; b.push([x - 4, x + 4, 526, 534, 36, 'od_axe']); }
    both(b, [
      // Four columns round the hearth: only giants see over them.
      [-183, -157, 147, 173, 150, 'od_column'], [-183, -157, 387, 413, 150, 'od_column'],
      // Feast tables down the sides, benches along them; climbable.
      [-600, -440, 80, 108, 20, 'od_table'], [-380, -240, 80, 108, 20, 'od_table'],
      [-600, -440, 452, 480, 20, 'od_table'], [-380, -240, 452, 480, 20, 'od_table'],
      [-600, -440, 60, 70, 10, 'od_bench'], [-380, -240, 60, 70, 10, 'od_bench'],
      [-600, -440, 490, 500, 10, 'od_bench'], [-380, -240, 490, 500, 10, 'od_bench'],
      // Tables kicked over on their sides: shields to hide behind.
      [-530, -440, 210, 220, 28, 'od_tipped'], [-500, -410, 340, 350, 28, 'od_tipped'],
    ]);
    return b;
  })();

  Object.assign(MAPS, {
    odcyclops: {
      name: 'Island of the Cyclops',
      blurb: 'Polyphemus\'s island in the wine-dark sea. Climb the two-step rock outcrops for high ground, take cover behind the sheep pens, cheese racks, olive trees and boulders. Only giants climb the great stone in the middle.',
      env: { friction: 0.66, traction: 0.95, blocks: CYCLOPS, bounds: BOUNDS },
      look: {
        skyTop: '#41639a', horizon: '#efd6aa', fog: [2600, 9800], ground: null, stripes: ['#a29a5e', '#9c955a'], groundPaint: 'od_island',
        hemi: ['#fff1dc', '#5f5444', 0.8], sun: ['#ffdcaa', 0.95], sunPos: [-1300, 1250, 900], hills: null,
        scenery: 'district', district: 'od_cyclops', clouds: { color: '#fff4e4', count: 9 },
      },
    },
    odithaca: {
      name: 'Hall of Odysseus',
      blurb: 'Ithaca, the suitors\' feast: a painted hall lit by the great hearth. Tables to climb on, tables kicked over to hide behind, four columns only giants see past, and the twelve axe-heads standing in their row.',
      env: { friction: 0.6, blocks: HALL, bounds: BOUNDS },
      look: {
        skyTop: '#0c1226', horizon: '#3e2e36', fog: [2400, 8200], ground: '#4a3e34', stripes: ['#c9b18a', '#c4ad86'], groundPaint: 'od_hallfloor',
        hemi: ['#ffcf9a', '#2a1e18', 0.66], sun: ['#aab4f0', 0.4], sunPos: [-500, 1600, 300], hills: ['#1e1e2a', '#24242e'],
        scenery: 'district', district: 'od_ithaca', clouds: null, stars: true,
      },
    },
  });
  MAP_ORDER.push('odcyclops', 'odithaca');
})();
