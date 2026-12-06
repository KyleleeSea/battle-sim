'use strict';
// One Piece battlefields: Marineford in the Summit War. Layout and physics only; paint_map_onepiece.js draws it.
// Every block list is built from integer maths only, so both players online get identical terrain.

(() => {
  // ---------- Marineford ----------
  // Oris Plaza runs across the back of the field, a step above the bay (z < 60), with the execution scaffold in the
  // middle of it. The siege walls have risen along the plaza's edge but are broken open in five places. In front, the
  // bay is frozen solid by Aokiji: low ridges of frozen swell, ice spikes, a ship locked in the ice on each side, and
  // two pools where Akainu's magma has melted through. The physics are mirror-symmetric (x -> -x) so neither army has
  // the better ground; only the paint differs (a Whitebeard ship on the west, a Marine warship on the east).
  const MF = [];
  const pair = (x0, x1, z0, z1, h, kind, kindEast) => { MF.push([x0, x1, z0, z1, h, kind], [-x1, -x0, z0, z1, h, kindEast || kind]); };
  MF.push([-840, 840, -130, 60, 16, 'op_plaza']);              // Oris Plaza, 16 above the ice: anyone can step up
  MF.push([-100, 100, -120, 30, 38, 'op_scaffoldbase']);       // the scaffold's stone base, another 22 up from the plaza
  MF.push([-36, 36, -100, -24, 150, 'op_scaffold']);           // the execution platform: only leapers and flyers get up there
  // The siege walls (44 high: people go round through the breaches, giants and Titans step over).
  pair(-840, -600, 60, 78, 44, 'op_siegewall');
  pair(-460, -300, 60, 78, 44, 'op_siegewall');
  pair(-170, -112, 60, 78, 44, 'op_siegewall');
  pair(-84, -48, 64, 92, 9, 'op_rubble');                      // wreckage in the central breach
  // The frozen bay.
  pair(-660, -500, 186, 236, 24, 'op_icewave');               // frozen swells, curling toward the near side: climbable
  pair(-410, -262, 290, 338, 20, 'op_icewave');
  pair(-224, -84, 460, 508, 22, 'op_icewave');
  MF.push([-70, 70, 326, 370, 18, 'op_icewave']);
  pair(-252, -218, 168, 202, 24, 'op_iceshard');
  pair(-692, -656, 470, 506, 22, 'op_iceshard');
  pair(-126, -94, 236, 268, 20, 'op_iceshard');
  pair(-620, -470, 330, 392, 26, 'op_wreckwb', 'op_wreckmarine');   // decks 26 up: climbable, a perch for archers

  MAPS.opmarineford = {
    name: 'Marineford',
    blurb: 'The Summit War on the frozen bay. Aokiji\'s ice makes everyone skid. The siege walls block the plaza except at five breaches, the execution scaffold is the high ground, and anyone who steps in Akainu\'s magma burns.',
    // Lava is on only for the two magma pools, so the fence sits just inside the burning zone round the field.
    env: { friction: 0.95, traction: 0.55, blocks: MF, bounds: { x: FIELD_X + 56, z0: -56, z1: FIELD_Z + 56 }, lava: true, pools: [[-320, 450, 30], [320, 450, 30]] },
    look: {
      skyTop: '#5d92c9', horizon: '#dde9f3', fog: [2800, 9500], ground: '#97bdd6', stripes: ['#9cc2da', '#9cc2da'], groundPaint: 'op_ice',
      hemi: ['#eef6ff', '#7f97ab', 0.8], sun: ['#fff6ea', 0.78], sunPos: [-900, 1500, 700], hills: ['#c4d3df', '#d6e1ea'],
      scenery: 'district', district: 'op_marineford', clouds: { color: '#ffffff', count: 10 }, snow: true,
      // Moby Dick burning from Akainu's magma fists.
      fires: [[-1090, -240, 104], [-1210, -330, 150]],
    },
  };
  MAP_ORDER.push('opmarineford');

  // ---------- The Thousand Sunny ----------
  // The Straw Hats' ship on the open sea, lying along x with the lion figurehead to the east. The whole field is her
  // deck: the lawn in the middle with the mainmast and its bench, a raised deck at each end (a step up) with a
  // deckhouse in its back corner and two planters, barrels on the lawn. The bulwarks round the deck are the fence:
  // nobody goes overboard. (A floating `platform` would drop them into the sea, but with terrain blocks on the map the
  // terrain snap in stepBody holds anyone off the platform at y = 0, so they would stand on the water instead.)
  // Mirror-symmetric physics again: the galley and Nami's tangerines astern, Franky's workshop and Usopp's garden forward.
  const SN = [];
  const pairS = (x0, x1, z0, z1, h, kind, kindEast) => { SN.push([x0, x1, z0, z1, h, kind], [-x1, -x0, z0, z1, h, kindEast || kind]); };
  pairS(-800, -540, -80, 640, 22, 'op_quarterdeck', 'op_foredeck');
  pairS(-780, -590, -80, 36, 88, 'op_galley', 'op_workshop');
  pairS(-706, -652, 150, 204, 34, 'op_mikan', 'op_garden');
  pairS(-706, -652, 390, 444, 34, 'op_mikan', 'op_garden');
  pairS(-402, -366, 94, 130, 18, 'op_barrels');
  pairS(-300, -264, 468, 504, 18, 'op_barrels');
  SN.push([-46, 46, 234, 326, 12, 'op_mastbench'], [-20, 20, 260, 300, 560, 'op_mainmast']);

  MAPS.opsunny = {
    name: 'The Thousand Sunny',
    blurb: 'The Straw Hats\' ship on the open sea: a lawn deck round the mainmast, a step up to the raised decks at either end, a deckhouse in each back corner, and bulwarks all round that keep everyone aboard.',
    env: { friction: 0.72, blocks: SN, bounds: { x: FIELD_X + 80, z0: -80, z1: FIELD_Z + 80 } },
    look: {
      skyTop: '#2f86e0', horizon: '#c4e6ff', fog: [3200, 12000], ground: null, stripes: ['#6cbf4a', '#64b544'], groundPaint: 'op_lawn',
      hemi: ['#ffffff', '#5a7a5a', 0.85], sun: ['#fff4dc', 0.85], sunPos: [-700, 1500, 900], hills: ['#5f9a5a', '#7aa86c'],
      scenery: 'district', district: 'op_sunny', clouds: { color: '#ffffff', count: 16 },
    },
  };
  MAP_ORDER.push('opsunny');
})();
