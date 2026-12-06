'use strict';
// Middle-earth battlefields for the Lord of the Rings. Layout and physics only (also run headless);
// paint_map_lotr.js draws them. Every block list is built with integer maths, so online peers get identical terrain.

(() => {
  const BOUNDS = { x: FIELD_X + 80, z0: -60, z1: FIELD_Z + 60 };

  // ---------- Helm's Deep ----------
  // West (red, x < -70) is the fortress; east (blue) is the open Deeping Coomb.
  //   The Hornburg's rock: the court at height 64 across the back (z < 96, x < -250), reached by the ramp
  //     from the Coomb (seven 8-high steps, x -250..-12, z 20..84) through the gate between two towers,
  //     or from the Deep by terraces (44, then 22) at x < -430 / x < -560.
  //   The Deeping Wall: x -300..-258, 40 high, from the Hornburg (z 96) to the end of the field (z 624),
  //     breached at the culvert (z 322..384, rubble 8 high). Uruk-hai ladders on its outer face
  //     (two steps, 14 and 27, at z 170, 262, 452, 548) and stone stairs on its inner face
  //     (13 and 27, at z 214, 470, 586) lead up to the wall walk.
  //   The Deep behind it (x -720..-300) is open ground; the Coomb in front has a few low rocks.
  const HD_BREACH = [322, 384];   // the culvert, along z
  const HELMS_DEEP = (() => {
    const b = [];
    // The Hornburg's rock and court, and the terraces down into the Deep.
    b.push([-800, -250, -60, 96, 64, 'lr_hornrock']);
    b.push([-800, -430, 96, 168, 44, 'lr_terrace']);
    b.push([-800, -560, 168, 236, 22, 'lr_terrace']);
    // The gate towers at the head of the ramp: a tall one to the north, and a low one to the south where the
    // Deeping Wall meets the Hornburg (low, so it never hides the fight in the gateway).
    b.push([-272, -236, -34, 16, 130, 'lr_gatetower']);
    b.push([-272, -236, 88, 124, 84, 'lr_gatetower']);
    // The causeway ramp up to the gate.
    for (let i = 0; i < 7; i++) b.push([-250 + i * 34, -216 + i * 34, 20, 84, 56 - i * 8, 'lr_ramp']);
    // The Deeping Wall, blown open at the culvert.
    b.push([-300, -258, 96, HD_BREACH[0], 40, 'lr_deepingwall']);
    b.push([-300, -258, HD_BREACH[1], 624, 40, 'lr_deepingwall']);
    b.push([-318, -240, HD_BREACH[0], HD_BREACH[1], 8, 'lr_breach']);
    b.push([-240, -214, HD_BREACH[0] + 10, HD_BREACH[1] - 10, 4, 'lr_breach']);
    // Siege ladders against the outer face, and stairs on the inner face.
    for (const z of [170, 262, 452, 548]) {
      b.push([-258, -245, z - 13, z + 13, 27, 'lr_ladder']);
      b.push([-245, -232, z - 13, z + 13, 14, 'lr_ladderfoot']);
    }
    for (const z of [214, 470, 586]) {
      b.push([-326, -300, z - 18, z + 18, 27, 'lr_stair']);
      b.push([-352, -326, z - 18, z + 18, 13, 'lr_stair']);
    }
    // Low rocks: cover in the Coomb, and a couple in the Deep.
    for (const r of [[-160, -122, 474, 508, 16], [118, 160, 118, 154, 20], [300, 344, 452, 488, 18], [470, 514, 232, 266, 22],
      [604, 640, 92, 124, 14], [-560, -524, 404, 436, 18], [-660, -626, 288, 316, 12]]) b.push(r.concat('lr_rock'));
    return b;
  })();

  // ---------- The Pelennor Fields ----------
  // Open farmland before Minas Tirith, whose walls stand behind the field (z < -100). Few obstacles:
  //   Grond, the great ram, lies where it broke the gate (x -336..-276, z -60..64, 26 high: climbable).
  //   Two dead mumakil: bodies 44 high with a 22-high step along each long side (the legs on one side,
  //     the toppled war-tower on the other): red side x -250..-140, z 132..222; blue side x 210..330, z 374..466.
  //   A burnt-out siege tower (x 380..430, z 16..66, 150 high) at the back of the blue side.
  //   Mordor's fire trenches: low burning banks (10 high) at x 520..540, z 60..240 and z 330..520.
  //   Low stone farm walls (16) and a roofless farmhouse (36) on the red side; catapult stones (20-24) about.
  const PELENNOR = (() => {
    const b = [];
    b.push([-336, -276, -60, 64, 26, 'lr_grond']);
    for (const [x0, x1, z0, z1] of [[-250, -140, 152, 202], [210, 330, 394, 446]]) {
      b.push([x0, x1, z0, z1, 44, 'lr_mumak']);
      b.push([x0, x1, z1, z1 + 20, 22, 'lr_mumaklegs']);
      b.push([x0 + 10, x1 - 10, z0 - 20, z0, 22, 'lr_howdah']);
    }
    b.push([380, 430, 16, 66, 150, 'lr_siegetower']);
    b.push([520, 540, 60, 240, 10, 'lr_trench'], [520, 540, 330, 520, 10, 'lr_trench']);
    for (const w of [[-650, -486, 300, 310], [-436, -330, 440, 450], [-606, -596, 360, 470], [-560, -470, 560, 570]]) b.push(w.concat(16, 'lr_farmwall'));
    b.push([-690, -610, 470, 540, 36, 'lr_farmruin']);
    for (const [x, z, h] of [[60, 510, 22], [470, 250, 24], [-470, 90, 20], [630, 430, 22], [-80, 330, 20], [300, 120, 20]]) b.push([x - 16, x + 16, z - 15, z + 15, h, 'lr_boulder']);
    return b;
  })();

  Object.assign(MAPS, {
    lrhelmsdeep: {
      name: 'Helm\'s Deep',
      blurb: 'The Hornburg on a night of storm. The Deeping Wall (40 high) is a walkway for the defenders, climbed by ladders and stairs and blown open at the culvert; a ramp climbs to the gate and the court high on the rock. Rain has turned the ground to slick mud: feet slip and the fallen slide.',
      env: { friction: 0.8, traction: 0.85, bounce: 0.08, blocks: HELMS_DEEP, bounds: BOUNDS },
      look: {
        skyTop: '#04060b', horizon: '#1d2430', fog: [1500, 6400], ground: '#4b463c', stripes: ['#4a463b', '#454136'], groundPaint: 'lrmud',
        hemi: ['#7d8db0', '#2a261f', 0.8], sun: ['#b4c2e0', 0.55], sunPos: [-500, 1500, 700], hills: null,
        scenery: 'district', district: 'lrhelmsdeep', clouds: null,
      },
    },
    lrpelennor: {
      name: 'The Pelennor Fields',
      blurb: 'Dawn before Minas Tirith, its gate broken by Grond. Wide open farmland for the charge: two dead mumakil to climb over (step up their legs or their fallen towers), Mordor\'s fire trenches, low farm walls and a burnt siege tower. Firm ground.',
      env: { friction: 0.68, blocks: PELENNOR, bounds: BOUNDS },
      look: {
        skyTop: '#1a1018', horizon: '#6e4a3a', fog: [1900, 7400], ground: '#585236', stripes: ['#5a5c3c', '#545636'], groundPaint: 'lrpelennor',
        hemi: ['#d8b8a8', '#2e261c', 0.78], sun: ['#ffcfa0', 0.75], sunPos: [-1600, 700, -500], hills: null,
        scenery: 'district', district: 'lrpelennor', clouds: null, embers: true,
        fires: [[405, 41, 128], [-650, 505, 30], [-160, -190, 140]],
      },
    },
  });
  MAP_ORDER.push('lrhelmsdeep', 'lrpelennor');
})();
