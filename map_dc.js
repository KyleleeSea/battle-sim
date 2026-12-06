'use strict';
// DC maps: Gotham City's rooftops and streets at night, and Metropolis by day. Physics and layout only;
// paint_map_dc.js draws them.
(() => {
  // ---------- Gotham City: rooftops and streets ----------
  // Streets run east-west, the way the armies march:
  //   back lane      z -60..22    (behind the north row)
  //   north row      z 22..126    brownstones, two tenements with water towers, two Gothic stone piles
  //   the avenue     z 126..324   wet, steaming, a wrecked police cruiser and a taxi in it
  //   south row      z 324..418   low shops and diners
  //   front street   z 418..620   parked cars, a GCPD van and a city bus
  // The cross street (x -84..84) cuts through both rows at the centre, and alleys cut through every 100-250.
  // Crime Alley is the neon-lit alley at x -412..-352 in the north row.
  // Heights: brownstones 26-28 (anyone can scramble up); the tenements (50) and Gothic piles (40) stand on a
  // lower podium (24 / 20) so people climb them a step at a time, and the water towers on the tenements
  // (top at 74) are one more step up. Shops 16-24, cars 14, the van and the bus 24-26.
  // A block's seventh field is a hint for the painter (a sign, which face is the shop front); physics ignores it.
  const NORTH = [22, 126], SOUTH = [324, 418];
  const GOTHAM = (() => {
    const b = [];
    const row = ([z0, z1], list, kind) => { for (const [x0, x1, h, hint] of list) b.push([x0, x1, z0, z1, h, kind, hint || '']); };
    // A tall building on a podium: the podium covers the lot, the tower is set back 12 on every side.
    const stepped = (x0, x1, hLow, hHigh, kLow, kHigh, hint) => {
      b.push([x0, x1, NORTH[0], NORTH[1], hLow, kLow, hint || '']);
      b.push([x0 + 12, x1 - 12, NORTH[0] + 14, NORTH[1] - 14, hHigh, kHigh, hint || '']);
    };
    // North row, red side (west).
    row(NORTH, [[-712, -644, 28], [-606, -556, 26]], 'dc_brownstone');
    stepped(-556, -464, 24, 50, 'dc_podium', 'dc_tenement', 'hotel');
    b.push([-526, -494, 58, 90, 74, 'dc_watertower', '']);
    row(NORTH, [[-464, -412, 28, 'alleyE'], [-352, -290, 26, 'alleyW']], 'dc_brownstone');
    stepped(-290, -214, 20, 40, 'dc_steps', 'dc_gothic', 'bank');
    row(NORTH, [[-176, -84, 28, 'corner']], 'dc_brownstone');
    // North row, blue side (east).
    row(NORTH, [[84, 186, 26, 'corner']], 'dc_brownstone');
    stepped(224, 300, 20, 40, 'dc_steps', 'dc_gothic', 'church');
    row(NORTH, [[300, 360, 28, 'alleyE2'], [414, 466, 26, 'alleyW2']], 'dc_brownstone');
    stepped(466, 558, 24, 50, 'dc_podium', 'dc_tenement', 'hotel2');
    b.push([496, 528, 58, 90, 74, 'dc_watertower', '']);
    row(NORTH, [[558, 608, 28], [646, 712, 26]], 'dc_brownstone');
    // South row: shops, one or two storeys, with alleys between.
    row(SOUTH, [[-712, -628, 22, 'pawn'], [-580, -470, 24, 'deli'], [-364, -258, 22, 'bar'], [-208, -84, 20, 'diner'],
      [84, 200, 20, 'iceberg'], [250, 352, 22, 'pizza'], [462, 574, 24, 'chinese'], [622, 712, 22, 'tattoo']], 'dc_shop');
    b.push([-424, -364, 336, 406, 16, 'dc_shop', 'records'], [352, 414, 336, 406, 16, 'dc_shop', 'laundry']);
    // The avenue: a wrecked GCPD cruiser and a taxi, and newsstands on the kerbs.
    b.push([-300, -254, 198, 222, 14, 'dc_cruiser', 'crash'], [230, 276, 236, 258, 14, 'dc_taxi', 'crash']);
    b.push([-560, -532, 296, 316, 20, 'dc_newsstand', ''], [532, 560, 134, 154, 20, 'dc_newsstand', '']);
    // The front street: cars parked along the kerb, a GCPD van and a city bus.
    for (const x of [-658, -538, -308, -158, 162, 322, 542, 662]) b.push([x - 23, x + 23, 432, 452, 14, 'dc_car', '']);
    b.push([-470, -380, 486, 514, 24, 'dc_van', ''], [370, 480, 486, 516, 26, 'dc_bus', '']);
    // A striped steam pipe venting in the middle of the intersection.
    b.push([-6, 6, 220, 232, 24, 'dc_steampipe', '']);
    // Dumpsters in the alleys and the back lane.
    b.push([-410, -388, 36, 52, 12, 'dc_dumpster', ''], [392, 412, 36, 52, 12, 'dc_dumpster', '']);
    b.push([-600, -578, -36, -20, 12, 'dc_dumpster', ''], [578, 600, -36, -20, 12, 'dc_dumpster', '']);
    return b;
  })();

  MAPS.dcgotham = {
    name: 'Gotham City', blurb: 'Rooftops and streets at night in the rain. Anyone can scramble onto the brownstones; the tenements and their water towers are high ground, climbed a step at a time. Wet streets: feet slip a little.',
    env: { friction: 0.8, traction: 0.85, blocks: GOTHAM, bounds: { x: FIELD_X + 80, z0: -60, z1: FIELD_Z + 60 } },
    look: {
      skyTop: '#05060c', horizon: '#2a2838', fog: [1700, 8200], ground: '#2b2f36', stripes: ['#2b2e35', '#282b31'], groundPaint: 'dcwetstreet',
      hemi: ['#7b8bb8', '#1e1c26', 0.7], sun: ['#a9b9e6', 0.46], sunPos: [520, 1500, 760], hills: null,
      scenery: 'district', district: 'dcgotham', clouds: { color: '#2c2f40', count: 22 },
    },
  };
  MAP_ORDER.push('dcgotham');

  // ---------- Metropolis: Centennial Park, under the Daily Planet ----------
  //   back lane       z -60..20    (the Daily Planet stands behind it)
  //   forecourt       z 20..120    a terrace (14) the width of the plaza, x -430..430, with a step (7) along its front
  //   office blocks   z 22..128    at the back corners, x 470..712 each side (26-28)
  //   the plaza       z 120..440   planters (10) in two rows, the fountain (rim 10) at the centre with Superman's
  //                                statue (70) in it, Metro kiosks (20) and corner shops (24) at the flanks
  //   Main Street     z 440..620   parked cars along the kerb, a city bus and the WGBS news van
  const METROPOLIS = (() => {
    const b = [];
    b.push([-430, 430, 20, 104, 14, 'dcm_terrace', ''], [-430, 430, 104, 120, 7, 'dcm_step', '']);
    for (const s of [-1, 1]) {
      const X = (x0, x1) => (s > 0 ? [x0, x1] : [-x1, -x0]);
      b.push([...X(470, 590), 22, 128, 28, 'dcm_office', s > 0 ? 'planet' : 'star']);
      b.push([...X(610, 712), 22, 128, 26, 'dcm_office', '']);
      b.push([...X(520, 580), 262, 298, 20, 'dcm_kiosk', '']);
      b.push([...X(620, 712), 300, 420, 24, 'dcm_shop', s > 0 ? 'burger' : 'bibbo']);
      for (const x of [170, 300, 430]) for (const z of [196, 364]) b.push([...X(x - 24, x + 24), z - 9, z + 9, 10, 'dcm_planter', '']);
      for (const x of [150, 330, 560, 680]) b.push([...X(x - 23, x + 23), 452, 472, 14, 'dcm_car', '']);
    }
    b.push([-46, 46, 232, 328, 10, 'dcm_fountain', ''], [-9, 9, 271, 289, 70, 'dcm_statue', '']);
    b.push([-480, -370, 500, 530, 26, 'dcm_bus', ''], [380, 470, 500, 528, 24, 'dcm_van', '']);
    return b;
  })();
  MAPS.dcmetropolis = {
    name: 'Metropolis', blurb: 'Centennial Park at noon, under the Daily Planet\'s globe: a stepped forecourt anyone can climb, planters and Superman\'s fountain to fight round, shops at the flanks and Main Street in front.',
    env: { friction: 0.7, blocks: METROPOLIS, bounds: { x: FIELD_X + 80, z0: -60, z1: FIELD_Z + 60 } },
    look: {
      skyTop: '#3d8fdc', horizon: '#cfe2ee', fog: [1900, 9000], ground: '#58585c', stripes: ['#c9c3b6', '#c2bcae'], groundPaint: 'dcplaza',
      hemi: ['#e8f0ff', '#7a7468', 0.66], sun: ['#fff2d8', 0.82], sunPos: [-700, 1500, 900], hills: null,
      scenery: 'district', district: 'dcmetropolis', clouds: { color: '#ffffff', count: 14 },
    },
  };
  MAP_ORDER.push('dcmetropolis');
})();
