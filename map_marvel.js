'use strict';
// Marvel maps: Manhattan (42nd Street in the Battle of New York) and Wakanda (the plains outside the force field).
// Physics and layout only; paint_map_marvel.js draws them.

(() => {
  const BOUNDS = { x: FIELD_X + 80, z0: -60, z1: FIELD_Z + 60 };
  // Point symmetry: every block on the red half has a twin on the blue half at (-x, FIELD_Z - z), so neither army gets
  // better cover. Integer coordinates only, so every machine builds identical terrain.
  const mirror = b => [-b[1], -b[0], FIELD_Z - b[3], FIELD_Z - b[2], b[4], b[5]];

  // 42nd Street runs left to right across the field: the north sidewalk is z -60..50 (shopfronts and Grand Central
  // behind it), four lanes of road z 50..510 (centre line at z 280, lane lines at 160 and 395), the south sidewalk
  // z 510..620. Stalled traffic, carts and kiosks are low cover: anyone climbs a car (22-24) or a cart (18); the
  // newsstands (34) and the steam stacks (40) have to be walked round; only giants climb the bus and the truck (46).
  const RED_HALF = [
    // North sidewalk.
    [-662, -634, 10, 30, 18, 'mv_hotdog'],
    [-472, -412, 0, 40, 18, 'mv_subway'],          // a subway entrance, caved in with rubble
    [-268, -224, 6, 34, 34, 'mv_newsstand'],
    [-546, -534, 8, 20, 22, 'mv_mailbox'],
    [-566, -558, 40, 48, 10, 'mv_hydrant'],
    [-338, -332, 42, 48, 130, 'mv_lamp'],
    [-84, -78, 42, 48, 110, 'mv_signal'],
    [-150, -140, 16, 26, 14, 'mv_bin'],
    // Lane 1 (z 50..165).
    [-612, -536, 90, 122, 24, 'mv_cab'],
    [-384, -312, 96, 128, 22, 'mv_car'],
    [-206, -178, 124, 144, 18, 'mv_hotdog'],        // a cart abandoned in the road
    // Lane 2 (z 165..280).
    [-700, -624, 214, 246, 24, 'mv_cab'],
    [-506, -474, 186, 262, 22, 'mv_car'],           // swerved across the lanes
    [-284, -208, 208, 240, 24, 'mv_cab'],
    // Lane 3 (z 280..395): the crashed bus is the high ground.
    [-650, -460, 314, 360, 46, 'mv_bigrig'],
    [-336, -264, 324, 356, 20, 'mv_wreck'],         // burning
    [-170, -156, 384, 398, 40, 'mv_stack'],         // a Con Ed steam stack on the lane line
    // Lane 4 (z 395..510).
    [-706, -630, 438, 470, 24, 'mv_cab'],
    [-478, -406, 444, 476, 16, 'mv_flipped'],
    [-262, -152, 420, 496, 12, 'mv_letter'],        // a letter fallen off Stark Tower, sunk into the road
    [-130, -104, 440, 462, 10, 'mv_rubble'],
    [-60, -44, 236, 250, 8, 'mv_rubble'],
    // South sidewalk.
    [-566, -522, 526, 554, 34, 'mv_newsstand'],
    [-348, -320, 530, 550, 18, 'mv_hotdog'],
    [-204, -192, 520, 532, 22, 'mv_mailbox'],
    [-466, -460, 512, 518, 130, 'mv_lamp'],
    [-124, -116, 512, 520, 10, 'mv_hydrant'],
    [-640, -630, 528, 538, 14, 'mv_bin'],
  ];
  // A Chitauri chariot shot down in the middle of the crossing.
  const CENTRE = [[-34, 34, 258, 302, 14, 'mv_chariot']];
  const MANHATTAN = RED_HALF.concat(RED_HALF.map(mirror), CENTRE);

  MAPS.mvmanhattan = {
    name: 'Manhattan', blurb: 'The Battle of New York on 42nd Street, below Grand Central and Avengers Tower. Stalled cabs, cars and hot-dog carts are cover anyone climbs over; newsstands and steam stacks must be walked round; only giants climb the crashed bus and truck.',
    env: { friction: 0.72, blocks: MANHATTAN, bounds: BOUNDS },
    look: {
      skyTop: '#323a56', horizon: '#c99a7c', fog: [2800, 10500], ground: '#3a3a3f', stripes: ['#45454b', '#404046'], groundPaint: 'mvstreet',
      hemi: ['#d6dcf4', '#4a4440', 0.82], sun: ['#ffd2a0', 0.9], sunPos: [-1600, 900, 380], hills: null,
      scenery: 'district', district: 'mvmanhattan', clouds: { color: '#6a6268', count: 8 },
      smoke: [[-620, -260], [520, -330], [-1250, 200], [1350, 120], [200, -1100], [-900, -700]],
      fires: [[-610, -74, 214], [690, -76, 300], [-1100, 190, 92]],
      embers: true,
    },
  };

  // Wakanda: the plains outside Birnin Zana's force field, where the Outriders came out of the forest. Open savanna
  // with earth ramparts in front of each army (low: anyone climbs them), granite kopjes (the big ones are high ground),
  // acacias and termite mounds, a downed dragon flyer on each side and an Outrider dropship crashed in the middle,
  // which only giants climb.
  const WAKANDA_HALF = [
    [-520, -496, 110, 240, 16, 'mv_berm'],
    [-520, -496, 320, 450, 16, 'mv_berm'],
    [-330, -270, 56, 112, 38, 'mv_kopje'],
    [-206, -164, 404, 446, 24, 'mv_kopje'],
    [-650, -606, 474, 514, 28, 'mv_kopje'],
    [-424, -412, 300, 312, 70, 'mv_acacia'],
    [-150, -138, 186, 198, 70, 'mv_acacia'],
    [-668, -656, 52, 64, 70, 'mv_acacia'],
    [-566, -544, 26, 48, 26, 'mv_mound'],
    [-262, -244, 248, 266, 22, 'mv_mound'],
    [-400, -330, 470, 506, 18, 'mv_flyer'],
  ];
  const WAKANDA = WAKANDA_HALF.concat(WAKANDA_HALF.map(mirror), [[-26, 26, 210, 350, 44, 'mv_pod']]);

  MAPS.mvwakanda = {
    name: 'Wakanda', blurb: 'The plains outside the Golden City\'s force field. Open savanna: low earth ramparts in front of each army, granite kopjes to climb (the big ones are high ground), acacias, and an Outrider dropship crashed in the middle that splits the charge in two.',
    env: { friction: 0.62, traction: 0.92, blocks: WAKANDA, bounds: BOUNDS },
    look: {
      skyTop: '#4f86c8', horizon: '#e8d4ae', fog: [3400, 12000], ground: '#9a9258', stripes: ['#a49c5e', '#9e9658'], groundPaint: 'mvsavanna',
      hemi: ['#f4f0e4', '#6a6038', 0.8], sun: ['#fff0d6', 0.85], sunPos: [1300, 1300, 600], hills: null,
      scenery: 'district', district: 'mvwakanda', clouds: { color: '#fff6ea', count: 10 },
      smoke: [[1150, 80], [1500, 420], [-1300, -100], [2000, -300], [900, -700]],
      fires: [[1260, 300, 4], [-1100, 520, 4]],
    },
  };
  MAP_ORDER.push('mvmanhattan', 'mvwakanda');
})();
