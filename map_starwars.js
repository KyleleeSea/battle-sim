'use strict';
// Star Wars battlefields: the forest moon of Endor. Layout and physics; paint_map_starwars.js draws them.
(() => {
  const BOUNDS = { x: FIELD_X + 80, z0: -60, z1: FIELD_Z + 60 };
  const TRUNK_H = 1400;   // nothing climbs a redwood

  // A fallen log from (x0, z0) to (x1, z1), d across, as a chain of overlapping boxes (top at d) so units can climb
  // onto it and walk along it. The first box carries the log itself for the painter.
  function logBlocks(out, x0, z0, x1, z1, d) {
    const dx = x1 - x0, dz = z1 - z0, len = Math.sqrt(dx * dx + dz * dz), n = Math.max(1, Math.round(len * 5 / (d * 3)));
    const ex = Math.round(d * Math.abs(dz) / (2 * len)), ez = Math.round(d * Math.abs(dx) / (2 * len));
    for (let i = 0; i < n; i++) {
      const ax = x0 + Math.round(dx * i / n), az = z0 + Math.round(dz * i / n);
      const bx = x0 + Math.round(dx * (i + 1) / n), bz = z0 + Math.round(dz * (i + 1) / n);
      const b = [Math.min(ax, bx) - ex, Math.max(ax, bx) + ex, Math.min(az, bz) - ez, Math.max(az, bz) + ez, d, 'sw_log'];
      if (i === 0) b.push([x0, z0, x1, z1, d]);
      out.push(b);
    }
  }

  // ---------- the forest moon of Endor ----------
  // Everything is point-symmetric about the centre of the field (0, 280), so neither army has the better ground.
  // In-field redwoods: [x, z, half-width, Ewok deck round it].
  const ENDOR_TREES = [
    [-430, 170, 30, 1], [430, 390, 30, 1],
    [-180, 410, 22, 0], [180, 150, 22, 0],
    [-640, 420, 24, 0], [640, 140, 24, 0],
  ];
  const ENDOR = (() => {
    const b = [];
    for (const [x, z, s, deck] of ENDOR_TREES) {
      b.push([x - s, x + s, z - s, z + s, TRUNK_H, 'sw_trunk']);
      if (!deck) continue;
      // An Ewok platform round the trunk: a deck at 30 (steps up from both sides, 10 high each, so even an Ewok
      // gets up), and a lookout ring at 54 round the trunk above it.
      b.push([x - 80, x + 80, z - 66, z + 66, 30, 'sw_deck']);
      b.push([x - 50, x + 50, z - 46, z + 46, 54, 'sw_lookout']);
      for (const sd of [-1, 1]) {
        const e = x + sd * 80;
        b.push([Math.min(e, e + sd * 18), Math.max(e, e + sd * 18), z - 26, z + 26, 20, 'sw_step']);
        b.push([Math.min(e + sd * 18, e + sd * 36), Math.max(e + sd * 18, e + sd * 36), z - 26, z + 26, 10, 'sw_step']);
      }
    }
    // A fallen redwood across no-man's-land, broken in two with a gap down the middle.
    logBlocks(b, -140, 392, -32, 304, 26);
    logBlocks(b, 32, 256, 140, 168, 26);
    // Smaller fallen logs near the back of each side.
    logBlocks(b, -690, 40, -540, 72, 22);
    logBlocks(b, 690, 520, 540, 488, 22);
    logBlocks(b, -330, 530, -270, 420, 20);
    logBlocks(b, 330, 30, 270, 140, 20);
    // Mossy boulders in front of each army, and stumps the Empire left when it cleared the ground for its bunker.
    b.push([-312, -268, 272, 308, 18, 'sw_rock'], [268, 312, 252, 288, 18, 'sw_rock']);
    b.push([-78, -42, 22, 58, 16, 'sw_stump'], [42, 78, 502, 538, 16, 'sw_stump']);
    return b;
  })();

  // ---------- Echo Base, Hoth ----------
  // Each side holds a trench: a snow berm facing the enemy with two gaps to sally out through, a lower berm behind it,
  // and two gun turrets. Ice boulders and a downed snowspeeder in no-man's-land. Point-symmetric like Endor.
  const HOTH = (() => {
    const b = [];
    for (const sd of [-1, 1]) {
      const fx = sd * 343, rx = sd * 411;
      for (const [z0, z1] of [[20, 150], [190, 370], [410, 540]]) b.push([fx - 9, fx + 9, z0, z1, 22, 'sw_berm']);
      for (const [z0, z1] of [[60, 250], [310, 500]]) b.push([rx - 8, rx + 8, z0, z1, 14, 'sw_berm']);
      for (const z of [120, 440]) b.push([sd * 476 - 22, sd * 476 + 22, z - 22, z + 22, 36, 'sw_turret']);
    }
    b.push([-190, -150, 92, 128, 24, 'sw_ice'], [150, 190, 432, 468, 24, 'sw_ice']);
    b.push([-104, -76, 386, 414, 14, 'sw_ice'], [76, 104, 146, 174, 14, 'sw_ice']);
    b.push([-36, 36, 266, 294, 14, 'sw_wreck']);
    return b;
  })();

  Object.assign(MAPS, {
    swendor: {
      name: 'Forest Moon of Endor',
      blurb: 'Giant redwoods outside the Imperial shield bunker. The trunks split the fight into lanes and stop arrows; ' +
        'fallen logs and the Ewoks\' tree platforms (steps up to a deck, then a lookout) are high ground anyone can climb. ' +
        'The soft forest floor stops slides short.',
      env: { friction: 0.6, traction: 0.94, bounce: 0.1, blocks: ENDOR, bounds: BOUNDS },
      look: {
        skyTop: '#6a93bb', horizon: '#9fb4a2', fog: [1500, 6200], ground: '#3a3021', stripes: ['#43382a', '#3f3427'], groundPaint: 'sw_endorfloor',
        hemi: ['#d6e8d2', '#3a2e1e', 0.66], sun: ['#fff0c8', 1.0], sunPos: [-700, 1600, -300], hills: null,
        scenery: 'district', district: 'swendor', clouds: null,
      },
    },
    swhoth: {
      name: 'Echo Base, Hoth',
      blurb: 'The Rebel trenches on the snowfield outside Echo Base, with AT-ATs striding in through the blizzard. ' +
        'Each side holds a snow berm with two gaps in it and a gun turret at either end, good cover from blaster fire; ' +
        'anyone can climb over. Deep snow slows everyone a little and stops slides short.',
      env: { friction: 0.55, traction: 0.86, bounce: 0.06, blocks: HOTH, bounds: BOUNDS },
      look: {
        skyTop: '#7890a8', horizon: '#c2ceda', fog: [1300, 6000], ground: '#e9eff5', stripes: ['#e6ecf2', '#e1e8ef'], groundPaint: 'sw_hothsnow',
        hemi: ['#eef4ff', '#9aa8b8', 0.9], sun: ['#fff2e2', 0.7], sunPos: [900, 900, 700], hills: null,
        scenery: 'district', district: 'swhoth', clouds: { color: '#d2dae2', count: 14 }, snow: true,
      },
    },
  });
  MAP_ORDER.push('swendor', 'swhoth');
})();
