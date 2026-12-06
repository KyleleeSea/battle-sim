'use strict';
// One Punch Man maps: City Z's ghost town and the Monster Association's lair under it. Terrain and physics only
// (this file also runs in the headless runner); paint_map_opm.js draws them.
(() => {
  const BOUNDS = { x: FIELD_X + 80, z0: -60, z1: FIELD_Z + 60 };

  // A crater's rim: eight low mounds of upturned asphalt in a ring. skip lists the gaps: 0 east (+x), 1 south-east,
  // 2 south (+z, toward the camera), 3 south-west, 4 west, 5 north-west, 6 north, 7 north-east. Integer offsets
  // only, so every machine builds the same terrain.
  // Each mound carries the crater's centre after its kind, for the painter.
  const RIM8 = [[10, 0], [7, 7], [0, 10], [-7, 7], [-10, 0], [-7, -7], [0, -10], [7, -7]];
  function crater(b, cx, cz, r, h, skip) {
    RIM8.forEach(([dx, dz], k) => {
      if (skip.includes(k)) return;
      const x = cx + Math.round(dx * r / 10), z = cz + Math.round(dz * r / 10);
      const diag = dx !== 0 && dz !== 0, long = Math.round(r * 0.62 / 2), thick = 10, sq = Math.round(r * 0.44 / 2);
      const hx = diag ? sq : dz === 0 ? thick : long, hz = diag ? sq : dz === 0 ? long : thick;
      b.push([x - hx, x + hx, z - hz, z + hz, h + (k % 3 === 1 ? 2 : 0), 'opm_rim', cx, cz]);
    });
  }

  // ---------- City Z ----------
  // Streets: the avenue runs east-west at z 214..346; a back street at z 150..214; a front street at z 492..560;
  // a lane behind everything at z -60..14; cross streets at x -392..-336 and 336..392.
  const CITYZ_CRATERS = [[0, 280, 80], [280, 96, 44], [-268, 446, 44]];
  const CITYZ = (() => {
    const b = [];
    const add = (x0, x1, z0, z1, h, kind, a, c) => b.push(a === undefined ? [x0, x1, z0, z1, h, kind] : [x0, x1, z0, z1, h, kind, a, c]);

    // Saitama's apartment: not a scratch on it, at the back of the field in the middle. Only giants get onto its roof.
    add(-50, 50, 8, 72, 62, 'opm_home');

    // West half, back row. Each ruined block slumps into a rubble slope: climb the slope, then the broken roof.
    add(-712, -596, 24, 112, 44, 'opm_block'); add(-712, -596, 112, 166, 18, 'opm_slump');
    add(-552, -436, 30, 110, 36, 'opm_block'); add(-436, -392, 40, 104, 16, 'opm_slump');
    // The toppled tower: it fell forward off its stump behind the field and broke in three across the back streets.
    add(-334, -264, -70, 36, 30, 'opm_fallen', 0, 0); add(-330, -268, 64, 132, 26, 'opm_fallen', 1, 0); add(-326, -272, 160, 206, 20, 'opm_fallen', 2, 0);
    add(-222, -112, 24, 104, 32, 'opm_block'); add(-222, -150, 104, 150, 14, 'opm_slump');

    // East half, back row: a ruined block, a crater, and the carcass of a giant monster (head, body, tail: each
    // a step up from the last), one punch straight through it.
    add(110, 222, 24, 104, 34, 'opm_block'); add(150, 222, 104, 150, 14, 'opm_slump');
    add(404, 452, 66, 128, 24, 'opm_beasthead'); add(452, 612, 36, 150, 40, 'opm_beast'); add(612, 716, 78, 116, 16, 'opm_beasttail');

    // Craters: the big one at the crossroads (open to the east and west so the armies can pour through), and two more.
    crater(b, 0, 280, 80, 12, [0, 4]);
    crater(b, 280, 96, 44, 10, [6]);
    crater(b, -268, 446, 44, 10, [2]);

    // Wrecked cars (the number after the kind: 0 wrecked, 1 on its roof, 2 burnt out, 3 crushed flat; then a nudge
    // to its heading). One car has been thrown on top of another.
    add(-672, -628, 229, 251, 16, 'opm_car', 2, 10); add(-452, -408, 321, 343, 16, 'opm_car', 0, -14);
    add(-251, -229, 222, 266, 16, 'opm_car', 1, 6); add(-172, -128, 305, 327, 13, 'opm_car', 3, 18);
    add(168, 212, 224, 246, 16, 'opm_car', 0, -8); add(289, 311, 298, 342, 16, 'opm_car', 2, 12);
    add(516, 564, 286, 314, 28, 'opm_carpile', 0, 0); add(638, 682, 229, 251, 16, 'opm_car', 1, -20);
    add(-82, -38, 160, 182, 16, 'opm_car', 0, 24); add(-52, -8, 430, 452, 16, 'opm_car', 2, -16);
    add(-622, -578, 519, 541, 16, 'opm_car', 0, 8); add(218, 262, 513, 535, 16, 'opm_car', 1, -10);
    add(648, 692, 516, 538, 13, 'opm_car', 3, 14);

    // Front row, kept low so nothing hides the fight: sheared-off ruins, a rubble heap, a bus on its side, the supermarket.
    add(-712, -604, 392, 492, 26, 'opm_block'); add(-560, -440, 402, 472, 22, 'opm_block');
    add(-190, -122, 406, 476, 16, 'opm_slump'); add(-500, -400, 510, 540, 22, 'opm_bus');
    add(120, 232, 396, 476, 24, 'opm_block'); add(268, 336, 412, 488, 18, 'opm_slump');
    add(420, 636, 384, 492, 28, 'opm_market');
    return b;
  })();

  // ---------- the Monster Association's lair ----------
  // A cavern deep under City Z: a rock floor between terraces of rock, clusters of stalagmites, a buried street of
  // sunken buildings, and Orochi's throne on a dais at the back.
  const LAIR = (() => {
    const b = [];
    const add = (x0, x1, z0, z1, h, kind) => b.push([x0, x1, z0, z1, h, kind]);
    // Rock terraces at the west and east ends, each climbable step by step (ground, 20, 40).
    add(-720, -600, 20, 200, 40, 'opm_ledge'); add(-600, -540, 40, 180, 20, 'opm_ledge');
    add(-720, -620, 360, 540, 40, 'opm_ledge'); add(-620, -560, 380, 520, 20, 'opm_ledge');
    add(600, 720, 20, 200, 40, 'opm_ledge'); add(540, 600, 40, 180, 20, 'opm_ledge');
    add(620, 720, 360, 540, 40, 'opm_ledge'); add(560, 620, 380, 520, 20, 'opm_ledge');
    // Orochi's throne on its dais, at the back in the middle (steps up to 24, then the throne platform at 44).
    add(-120, 120, 10, 100, 24, 'opm_dais'); add(-50, 50, 14, 64, 44, 'opm_throne');
    // Stalagmite clusters scattered over the floor.
    for (const [x, z, s, h] of [[-420, 120, 26, 34], [-300, 420, 30, 28], [-150, 250, 22, 24], [150, 330, 22, 24], [300, 140, 30, 28],
      [420, 440, 26, 34], [-460, 300, 18, 22], [460, 260, 18, 22], [0, 470, 26, 20], [-250, 40, 20, 26], [250, 520, 20, 26]]) add(x - s, x + s, z - s, z + s, h, 'opm_spire');
    // The buried street: tops of sunken buildings poking up through the floor, low enough to climb.
    add(-360, -250, 200, 260, 18, 'opm_sunken'); add(250, 360, 300, 360, 18, 'opm_sunken');
    add(-120, -40, 380, 430, 12, 'opm_sunken'); add(40, 120, 150, 200, 12, 'opm_sunken');
    return b;
  })();

  Object.assign(MAPS, {
    opmcityz: {
      name: 'City Z: Ghost Town', blurb: 'The monster-wrecked district at dusk. Craters and wrecked cars to scramble over; ruined apartment blocks slump into rubble slopes anyone can climb to the broken rooftops. Only Saitama\'s apartment is untouched.',
      env: { friction: 0.72, blocks: CITYZ, bounds: BOUNDS },
      look: {
        skyTop: '#363d5c', horizon: '#d38f66', fog: [1900, 7600], ground: '#55504b', stripes: ['#4e4b48', '#4a4744'], groundPaint: 'opm_cityz',
        hemi: ['#ffd2b0', '#2c2629', 0.6], sun: ['#ffa766', 0.95], sunPos: [-1400, 720, 300], hills: null,
        scenery: 'district', district: 'opm_cityz', clouds: { color: '#e3a07e', count: 9 },
        smoke: [[-1020, -330], [40, -560], [1180, 160], [-1300, 520], [-420, -1050], [-200, -300]], fires: [[-990, -150, 96], [1060, 420, 72]],
        opmCraters: CITYZ_CRATERS, opmFootprint: [-520, 282],
      },
    },
    opmlair: {
      name: 'Monster Association Lair', blurb: 'The monsters\' cavern deep under City Z, lit by glowing fungus. Rock terraces at both ends to climb step by step, stalagmites and sunken buildings to fight round, Orochi\'s throne at the back.',
      env: { friction: 0.76, blocks: LAIR, bounds: BOUNDS },
      look: {
        skyTop: '#040306', horizon: '#140e1c', fog: [1600, 5600], ground: '#2e2834', stripes: ['#38323f', '#342e3b'], groundPaint: 'opm_lair',
        hemi: ['#c6b2ff', '#261e2e', 0.92], sun: ['#d6c6ff', 0.62], sunPos: [-300, 1500, 300], hills: null,
        scenery: 'district', district: 'opm_lair', clouds: null,
      },
    },
  });
  MAP_ORDER.push('opmcityz', 'opmlair');
})();
