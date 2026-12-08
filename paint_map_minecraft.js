'use strict';
// How the Minecraft maps look: the Overworld at dusk, the Nether, the End. Visual only; map_minecraft.js has the
// layout and physics. Everything is drawn in 26-unit cubes with 16-pixel textures painted here at load.

(() => {
  const B = 26;
  const hash = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
  const tmpM = new THREE.Matrix4(), tmpP = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpE = new THREE.Euler();
  const setI = (m, i, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
    tmpQ.setFromEuler(tmpE.set(rx, ry, rz));
    m.setMatrixAt(i, tmpM.compose(tmpP.set(x, y, z), tmpQ, tmpS.set(sx, sy, sz)));
  };
  const seeded = seed => { let s = seed >>> 0 || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; };
  // Smooth value noise for terrain and clouds (visual only).
  const vnoise = (x, z, seed) => {
    const x0 = Math.floor(x), z0 = Math.floor(z), fx = x - x0, fz = z - z0, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
    const h = (a, b) => hash(a + seed * 31.7, b - seed * 17.3);
    return (h(x0, z0) * (1 - sx) + h(x0 + 1, z0) * sx) * (1 - sz) + (h(x0, z0 + 1) * (1 - sx) + h(x0 + 1, z0 + 1) * sx) * sz;
  };

  // ---------- pixel textures ----------
  // Each tile is 16x16 pixels, painted pixel by pixel with a seeded generator; [r, g, b, a] per pixel.
  const T = 16;
  const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const pick = (pal, r, w) => {
    if (!w) return pal[Math.floor(r() * pal.length)];
    let s = 0; for (const v of w) s += v;
    let t = r() * s;
    for (let i = 0; i < pal.length; i++) { t -= w[i]; if (t < 0) return pal[i]; }
    return pal[pal.length - 1];
  };
  function tile() {
    const px = new Uint8ClampedArray(T * T * 4);
    const put = (x, y, c, a = 255) => {
      x = ((x % T) + T) % T; y = ((y % T) + T) % T;
      const k = (y * T + x) * 4, v = typeof c === 'string' ? rgb(c) : c;
      px[k] = v[0]; px[k + 1] = v[1]; px[k + 2] = v[2]; px[k + 3] = a;
    };
    const get = (x, y) => { x = ((x % T) + T) % T; y = ((y % T) + T) % T; const k = (y * T + x) * 4; return [px[k], px[k + 1], px[k + 2], px[k + 3]]; };
    return { px, put, get };
  }
  const shade = (c, k) => { const v = typeof c === 'string' ? rgb(c) : c; return [v[0] * k, v[1] * k, v[2] * k]; };
  // Noise in a palette, with a few two-pixel clumps so it reads like Minecraft rather than static.
  const noise = (t, r, pal, w) => {
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) t.put(x, y, pick(pal, r, w));
    for (let i = 0; i < 18; i++) { const x = Math.floor(r() * T), y = Math.floor(r() * T), c = pick(pal, r, w); t.put(x, y, c); t.put(x + (r() < 0.5 ? 1 : 0), y + (r() < 0.5 ? 0 : 1), c); }
  };
  // Stones in mortar: each pixel belongs to the nearest of n seeds (wrapping round the tile).
  const stones = (t, r, n, pal, mortar, light) => {
    const seeds = Array.from({ length: n }, () => [r() * T, r() * T, pick(pal, r)]);
    const own = (x, y) => {
      let best = 0, bd = 1e9;
      seeds.forEach(([sx, sy], i) => {
        const dx = Math.min(Math.abs(x - sx), T - Math.abs(x - sx)), dy = Math.min(Math.abs(y - sy), T - Math.abs(y - sy)), d = dx * dx + dy * dy * 1.3;
        if (d < bd) { bd = d; best = i; }
      });
      return best;
    };
    const o = [];
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) o[y * T + x] = own(x + 0.5, y + 0.5);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const i = o[y * T + x], edge = o[y * T + (x + 1) % T] !== i || o[((y + 1) % T) * T + x] !== i;
      const hi = o[y * T + (x + T - 1) % T] !== i || o[((y + T - 1) % T) * T + x] !== i;
      t.put(x, y, edge ? mortar : hi ? light || shade(seeds[i][2], 1.15) : shade(seeds[i][2], 0.94 + r() * 0.12));
    }
  };
  const bricks = (t, r, bw, bh, pal, mortar) => {
    for (let y = 0; y < T; y++) {
      const row = Math.floor(y / bh), off = row % 2 ? bw / 2 : 0;
      for (let x = 0; x < T; x++) {
        const bx = Math.floor((x + off) / bw), c = shade(pal[(bx * 7 + row * 3) % pal.length], 0.92 + r() * 0.14);
        t.put(x, y, y % bh === bh - 1 || (x + off) % bw === bw - 1 ? mortar : c);
      }
    }
  };
  // A grass-type side: the given body, with a fringe of the top colour hanging over it.
  const fringe = (t, r, pal, depth) => {
    for (let x = 0; x < T; x++) {
      const d = depth + (r() < 0.5 ? 1 : 0) + (r() < 0.2 ? 1 : 0);
      for (let y = 0; y < d; y++) t.put(x, y, pick(pal, r));
    }
  };
  // Flat-shaded flame for torches and fires (alpha cut-out).
  const flameSprite = (t, r, cols) => {
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const w = (y / T) * 7 * (0.8 + r() * 0.4), d = Math.abs(x - 7.5);
      if (d < w && y > 1) t.put(x, y, cols[Math.min(cols.length - 1, Math.floor(d / (w + 0.01) * cols.length))], 255);
    }
  };
  const plant = (t, r, stems, head) => {
    for (const [x, top, c] of stems) for (let y = top; y < T; y++) t.put(x, y, c);
    if (head) head(t, r);
  };

  const GRASS = ['#5e9c35', '#6aab3d', '#4f8a2c', '#78b848', '#58932f'], GRASS_W = [3, 3, 2, 1, 2];
  const DIRT = ['#7a5537', '#8a6242', '#6b4a2f', '#5c3f28', '#94704c'], DIRT_W = [3, 3, 2, 1, 1];
  const NRACK = ['#6f2a2a', '#7d3232', '#5e2222', '#8a3a3a', '#521c1c'], NRACK_W = [3, 3, 2, 1, 1];
  const OBS = ['#14101e', '#1c1530', '#0e0a16', '#2a1f45'];
  const TILES = {
    grass_top: (t, r) => noise(t, r, GRASS, GRASS_W),
    grass_side: (t, r) => { noise(t, r, DIRT, DIRT_W); fringe(t, r, GRASS, 3); },
    dirt: (t, r) => noise(t, r, DIRT, DIRT_W),
    stone: (t, r) => {
      noise(t, r, ['#7d7d7d', '#878787', '#727272', '#6a6a6a', '#909090'], [3, 3, 2, 1, 1]);
      for (let i = 0; i < 5; i++) { const x = Math.floor(r() * T), y = Math.floor(r() * T); for (let k = 0; k < 3; k++) t.put(x + k, y, '#5f5f5f'); }
    },
    cobble: (t, r) => stones(t, r, 9, ['#8a8a8a', '#7a7a7a', '#959595', '#6e6e6e'], '#474747'),
    mossy: (t, r) => {
      stones(t, r, 9, ['#8a8a8a', '#7a7a7a', '#959595', '#6e6e6e'], '#474747');
      for (let i = 0; i < 40; i++) { const x = Math.floor(r() * T), y = Math.floor(r() * T); t.put(x, y, pick(['#4f7a2c', '#5f8f34', '#3f6a24'], r)); }
    },
    planks: (t, r) => {
      const pal = ['#a2834f', '#b08f5a', '#9a7a47', '#a88a55'];
      for (let y = 0; y < T; y++) {
        const row = Math.floor(y / 4), seam = Math.floor(hash(row, 3) * T);
        for (let x = 0; x < T; x++) t.put(x, y, y % 4 === 3 ? '#6e5530' : x === seam ? '#7d6138' : shade(pal[(row + x * 3) % 4], 0.95 + r() * 0.1));
      }
    },
    planks_dark: (t, r) => {
      const pal = ['#5a3e24', '#664728', '#4f361f', '#5f4226'];
      for (let y = 0; y < T; y++) {
        const row = Math.floor(y / 4), seam = Math.floor(hash(row, 9) * T);
        for (let x = 0; x < T; x++) t.put(x, y, y % 4 === 3 ? '#33230f' : x === seam ? '#3d2a16' : shade(pal[(row + x * 3) % 4], 0.95 + r() * 0.1));
      }
    },
    log: (t, r) => {
      const pal = ['#6b5131', '#5a4228', '#7a5d38', '#4e3a22'];
      for (let x = 0; x < T; x++) { const c = pick(pal, r); for (let y = 0; y < T; y++) t.put(x, y, shade(c, 0.88 + r() * 0.2)); }
    },
    log_top: (t, r) => {
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
        t.put(x, y, d > 6.5 ? pick(['#6b5131', '#5a4228'], r) : Math.floor(d) % 2 ? '#b89a64' : d < 1 ? '#8f7040' : '#a2834f');
      }
    },
    birch: (t, r) => {
      noise(t, r, ['#d8d6cf', '#e6e4dc', '#c9c7bf'], [3, 2, 2]);
      for (let i = 0; i < 9; i++) { const x = Math.floor(r() * T), y = Math.floor(r() * T), l = 2 + Math.floor(r() * 3); for (let k = 0; k < l; k++) t.put(x + k, y, k ? '#3a3a3a' : '#5a5a5a'); }
    },
    birch_top: (t, r) => {
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
        t.put(x, y, d > 6.5 ? pick(['#d8d6cf', '#c9c7bf'], r) : Math.floor(d) % 2 ? '#d4c48e' : '#c2b07a');
      }
    },
    leaves: (t, r) => {
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        if (r() < 0.16) t.put(x, y, '#000000', 0);
        else t.put(x, y, pick(['#3f7a26', '#4a8a2e', '#356b1f', '#2f5e1b', '#559a36'], r, [3, 3, 2, 1, 1]));
      }
    },
    leaves_birch: (t, r) => {
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        if (r() < 0.14) t.put(x, y, '#000000', 0);
        else t.put(x, y, pick(['#5f9a3e', '#6aa648', '#558f37', '#79b354'], r, [3, 3, 2, 1]));
      }
    },
    glass: (t, r) => {
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const edge = x === 0 || y === 0 || x === T - 1 || y === T - 1;
        if (edge) t.put(x, y, '#dcebf0', 255);
        else if (x - y === 3 || x - y === 4 || x - y === -6) t.put(x, y, '#ffffff', 150);
        else t.put(x, y, '#c8e4f0', 40);
      }
    },
    window: (t, r) => {
      TILES.planks(t, r);
      for (let y = 3; y < 13; y++) for (let x = 3; x < 13; x++) t.put(x, y, x === 7 || x === 8 || y === 7 ? '#6e5530' : x - y === 2 ? '#5f7a88' : '#2b3540');
    },
    window_lit: (t, r) => {
      TILES.planks(t, r);
      for (let y = 3; y < 13; y++) for (let x = 3; x < 13; x++) t.put(x, y, x === 7 || x === 8 || y === 7 ? '#6e5530' : pick(['#f2c46a', '#e8b050', '#ffd88a'], r));
    },
    door_bottom: (t, r) => {
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const frame = x < 2 || x > 13 || y > 13;
        t.put(x, y, frame ? '#7d6138' : (x === 7 || x === 8) ? '#8a6a3e' : shade('#a2834f', 0.92 + r() * 0.12));
      }
      t.put(12, 3, '#3a3a3a'); t.put(12, 4, '#3a3a3a');
    },
    door_top: (t, r) => {
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const frame = x < 2 || x > 13 || y < 2;
        const pane = y >= 3 && y <= 8 && ((x >= 3 && x <= 6) || (x >= 9 && x <= 12));
        t.put(x, y, frame ? '#7d6138' : pane ? '#3a4a55' : shade('#a2834f', 0.92 + r() * 0.12));
      }
    },
    hay_side: (t, r) => {
      for (let x = 0; x < T; x++) { const c = pick(['#c9a531', '#d8b43c', '#b8962a'], r); for (let y = 0; y < T; y++) t.put(x, y, (y === 3 || y === 4 || y === 11 || y === 12) ? (x % 3 ? '#8a4f1e' : '#6e3c16') : shade(c, 0.9 + r() * 0.2)); }
    },
    hay_top: (t, r) => {
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
        t.put(x, y, d > 6.5 ? '#8a4f1e' : pick(['#c9a531', '#d8b43c', '#b8962a', '#a8862a'], r));
      }
    },
    farmland: (t, r) => { noise(t, r, ['#4a3020', '#563826', '#3e281a'], [3, 2, 2]); for (let y = 1; y < T; y += 4) for (let x = 0; x < T; x++) t.put(x, y, '#2e1d12'); },
    wheat: (t, r) => {
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) t.put(x, y, '#000000', 0);
      for (const sx of [1, 4, 7, 10, 13]) {
        const top = 2 + Math.floor(r() * 3);
        for (let y = top; y < T; y++) t.put(sx, y, y < top + 5 ? pick(['#d8c060', '#c8a848', '#e8d070'], r) : pick(['#9aa040', '#a8a848', '#b8a848'], r));
        for (let y = top + 1; y < top + 5; y += 2) t.put(sx + (r() < 0.5 ? -1 : 1), y, '#c8a848');
      }
    },
    path_top: (t, r) => noise(t, r, ['#9a7b4a', '#a68550', '#8c6e40', '#b0915c'], [3, 2, 2, 1]),
    sand: (t, r) => noise(t, r, ['#dbcf9a', '#e3d8a6', '#d0c48c', '#c8bb80'], [3, 2, 2, 1]),
    gravel: (t, r) => noise(t, r, ['#8a8480', '#77716d', '#9a948f', '#5f5a57', '#a49a90'], [3, 3, 2, 1, 1]),
    clay: (t, r) => noise(t, r, ['#9aa0ac', '#a4aab6', '#8e94a0'], [3, 2, 1]),
    snow: (t, r) => noise(t, r, ['#f4f8fb', '#e8eef4', '#ffffff'], [3, 2, 2]),
    water: (t, r) => {
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) t.put(x, y, pick(['#3f76e4', '#3a6ed8', '#4a80ea'], r), 200);
      for (let i = 0; i < 6; i++) { const x = Math.floor(r() * T), y = Math.floor(r() * T); for (let k = 0; k < 4; k++) t.put(x + k, y, '#7aa6f4', 210); }
    },
    lava: (t, r) => {
      // Slow swirls: wavy bands of bright and dark orange (periodic, so the tile still wraps).
      const pal = ['#9a2c0a', '#c4400e', '#dc5614', '#ec7020', '#f89434', '#ffc050'], P2 = 2 * Math.PI / T;
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const w = Math.sin(P2 * (x + 2.2 * Math.sin(P2 * y))) * 0.36 + Math.sin(P2 * 2 * (y - 1.5 * Math.sin(P2 * x))) * 0.24 + (r() - 0.5) * 0.85;
        t.put(x, y, pal[Math.max(0, Math.min(5, Math.floor((w + 1.1) / 2.2 * 6)))]);
      }
    },
    poppy: (t, r) => plant(t, r, [[7, 7, '#3f7a26'], [8, 9, '#3f7a26']], t => { for (const [x, y] of [[6, 3], [7, 3], [8, 3], [9, 3], [6, 4], [7, 4], [8, 4], [9, 4], [7, 2], [8, 2], [6, 5], [9, 5], [7, 5], [8, 5]]) t.put(x, y, '#d8281e'); t.put(7, 4, '#2a1010'); t.put(5, 9, '#4a8a2e'); t.put(10, 10, '#4a8a2e'); }),
    dandelion: (t, r) => plant(t, r, [[8, 8, '#4a8a2e']], t => { for (const [x, y] of [[7, 5], [8, 5], [9, 5], [7, 6], [8, 6], [9, 6], [8, 4], [8, 7]]) t.put(x, y, '#f4d83a'); t.put(8, 6, '#e0a020'); t.put(6, 11, '#4a8a2e'); }),
    cornflower: (t, r) => plant(t, r, [[8, 7, '#4a8a2e']], t => { for (const [x, y] of [[7, 3], [8, 3], [9, 3], [7, 4], [8, 4], [9, 4], [7, 5], [9, 5], [6, 4], [10, 4]]) t.put(x, y, '#4a6ae8'); t.put(8, 4, '#2a3a9a'); }),
    oxeye: (t, r) => plant(t, r, [[8, 8, '#4a8a2e']], t => { for (const [x, y] of [[7, 4], [8, 4], [9, 4], [7, 5], [9, 5], [7, 6], [8, 6], [9, 6], [6, 5], [10, 5], [8, 3], [8, 7]]) t.put(x, y, '#f4f4ec'); t.put(8, 5, '#f0c020'); }),
    tallgrass: (t, r) => {
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) t.put(x, y, '#000000', 0);
      for (let i = 0; i < 7; i++) { const x = 1 + Math.floor(r() * 14), top = 4 + Math.floor(r() * 7); for (let y = top; y < T; y++) t.put(x + (y < top + 2 && r() < 0.5 ? 1 : 0), y, pick(['#5e9c35', '#6aab3d', '#4f8a2c'], r)); }
    },
    sugarcane: (t, r) => {
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) t.put(x, y, '#000000', 0);
      for (const sx of [3, 8, 12]) for (let y = 0; y < T; y++) { t.put(sx, y, y % 5 === 0 ? '#c8e898' : '#8ac85a'); t.put(sx + 1, y, '#78b048'); }
      t.put(5, 6, '#8ac85a'); t.put(6, 5, '#8ac85a'); t.put(10, 11, '#8ac85a');
    },
    lilypad: (t, r) => {
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const d = Math.hypot(x - 7.5, y - 7.5), notch = x > 7 && Math.abs(y - 7.5) < (x - 7) * 0.5;
        t.put(x, y, pick(['#2f6e26', '#3a7e2e', '#26601f'], r), d < 7 && !notch ? 255 : 0);
      }
    },
    wool: (t, r) => noise(t, r, ['#e8e8e8', '#dcdcdc', '#f2f2f2'], [3, 2, 1]),
    // ---- the Nether ----
    netherrack: (t, r) => noise(t, r, NRACK, NRACK_W),
    nether_gold: (t, r) => { noise(t, r, NRACK, NRACK_W); for (let i = 0; i < 9; i++) t.put(Math.floor(r() * T), Math.floor(r() * T), pick(['#f8d040', '#e0b030'], r)); },
    nether_quartz: (t, r) => { noise(t, r, NRACK, NRACK_W); for (let i = 0; i < 6; i++) { const x = Math.floor(r() * T), y = Math.floor(r() * T); t.put(x, y, '#ece6dc'); t.put(x + 1, y, '#d8d0c4'); } },
    nbrick: (t, r) => bricks(t, r, 8, 4, ['#2e1418', '#381a1e', '#3f1f24', '#331619'], '#160a0c'),
    nbrick_red: (t, r) => bricks(t, r, 8, 4, ['#4a0f12', '#5a1418', '#661a1c'], '#240607'),
    glowstone: (t, r) => noise(t, r, ['#ffd56b', '#f0b84e', '#ffe9a0', '#c88a3a', '#e0a040'], [3, 3, 1, 2, 2]),
    soul_sand: (t, r) => {
      noise(t, r, ['#51402f', '#5d4a37', '#46372a', '#6a5540'], [3, 2, 2, 1]);
      for (const [fx, fy] of [[2, 3], [9, 9], [11, 1]]) { t.put(fx, fy, '#2e2219'); t.put(fx + 3, fy, '#2e2219'); t.put(fx + 1, fy + 3, '#33271c'); t.put(fx + 2, fy + 3, '#33271c'); }
    },
    soul_soil: (t, r) => noise(t, r, ['#4a3a2c', '#56442f', '#3e3024', '#5e4a36'], [3, 2, 2, 1]),
    magma: (t, r) => {
      noise(t, r, ['#5a1a0a', '#6e220c', '#4a1408'], [3, 2, 2]);
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) if ((x % 8 === 1 || y % 8 === 5) && r() < 0.8) t.put(x, y, pick(['#ff8a20', '#ffb030', '#e86a10'], r));
    },
    obsidian: (t, r) => { noise(t, r, OBS, [4, 3, 3, 1]); for (let i = 0; i < 4; i++) { const x = Math.floor(r() * T), y = Math.floor(r() * T); t.put(x, y, '#3c2a66'); t.put(x + 1, y + 1, '#3c2a66'); } },
    crying: (t, r) => { noise(t, r, OBS, [4, 3, 3, 1]); for (let i = 0; i < 10; i++) { const x = Math.floor(r() * T), y = Math.floor(r() * T); t.put(x, y, pick(['#a030e0', '#d060ff', '#7a20c0'], r)); } },
    gold: (t, r) => {
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) t.put(x, y, x === 0 || y === 0 ? '#fff2a0' : x === T - 1 || y === T - 1 ? '#b8901a' : shade('#f5d43a', 0.94 + r() * 0.1));
      for (const [x, y] of [[3, 3], [4, 4], [5, 5], [3, 4], [10, 2], [11, 3]]) t.put(x, y, '#fffbe0');
    },
    basalt_side: (t, r) => { for (let x = 0; x < T; x++) { const c = pick(['#4a4a50', '#5a5a62', '#3c3c42', '#66666e'], r); for (let y = 0; y < T; y++) t.put(x, y, shade(c, 0.9 + r() * 0.15)); } },
    basalt_top: (t, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); t.put(x, y, Math.floor(d) % 3 === 0 ? '#3c3c42' : shade('#5a5a62', 0.9 + r() * 0.15)); } },
    blackstone: (t, r) => noise(t, r, ['#2a2428', '#332c31', '#221d20', '#3c353a'], [3, 3, 2, 1]),
    gilded: (t, r) => { noise(t, r, ['#2a2428', '#332c31', '#221d20', '#3c353a'], [3, 3, 2, 1]); for (let i = 0; i < 5; i++) { const x = Math.floor(r() * T), y = Math.floor(r() * T); t.put(x, y, '#f0c030'); t.put(x + 1, y, '#d8a020'); t.put(x, y + 1, '#c89018'); } },
    crimson_top: (t, r) => noise(t, r, ['#8a1d1d', '#a12626', '#741616', '#b03030'], [3, 2, 2, 1]),
    crimson_side: (t, r) => { noise(t, r, NRACK, NRACK_W); fringe(t, r, ['#8a1d1d', '#a12626', '#741616'], 3); },
    warped_top: (t, r) => noise(t, r, ['#1f7f70', '#26937f', '#17675b', '#2fa38c'], [3, 2, 2, 1]),
    warped_side: (t, r) => { noise(t, r, NRACK, NRACK_W); fringe(t, r, ['#1f7f70', '#26937f', '#17675b'], 3); },
    cstem: (t, r) => { for (let x = 0; x < T; x++) { const c = pick(['#5a1e2e', '#6e2638', '#7a2a40', '#4a1826'], r); for (let y = 0; y < T; y++) t.put(x, y, r() < 0.04 ? '#e06a6a' : shade(c, 0.9 + r() * 0.15)); } },
    wstem: (t, r) => { for (let x = 0; x < T; x++) { const c = pick(['#2a5a6a', '#3a6e7a', '#1f4a5a', '#5a3a6a'], r, [3, 3, 2, 1]); for (let y = 0; y < T; y++) t.put(x, y, r() < 0.05 ? '#4ad0c0' : shade(c, 0.9 + r() * 0.15)); } },
    nwart: (t, r) => noise(t, r, ['#7a0b0b', '#8e1414', '#660a0a', '#a01c1c'], [3, 2, 2, 1]),
    wwart: (t, r) => noise(t, r, ['#16786f', '#1e8e83', '#11635b', '#24a090'], [3, 2, 2, 1]),
    shroomlight: (t, r) => { noise(t, r, ['#f0a040', '#ffc060', '#e88830', '#ffd890'], [3, 2, 2, 1]); for (let i = 0; i < 4; i++) t.put(Math.floor(r() * T), Math.floor(r() * T), '#fff0c0'); },
    bone_side: (t, r) => { for (let x = 0; x < T; x++) for (let y = 0; y < T; y++) t.put(x, y, x % 5 === 2 ? '#cfcdc4' : shade('#f4f3ec', 0.95 + r() * 0.06)); },
    bone_top: (t, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); t.put(x, y, d < 2.5 ? '#a8a498' : d < 3.5 ? '#d8d6cc' : d > 6.5 ? '#d0cec4' : shade('#f4f3ec', 0.95 + r() * 0.06)); } },
    crimson_roots: (t, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) t.put(x, y, '#000', 0); for (let i = 0; i < 6; i++) { const x = 2 + Math.floor(r() * 12), top = 5 + Math.floor(r() * 6); for (let y = top; y < T; y++) t.put(x, y, pick(['#a12626', '#c83a3a', '#8a1d1d'], r)); } },
    warped_roots: (t, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) t.put(x, y, '#000', 0); for (let i = 0; i < 6; i++) { const x = 2 + Math.floor(r() * 12), top = 4 + Math.floor(r() * 6); for (let y = top; y < T; y++) t.put(x, y, pick(['#26a38c', '#3ac0a8', '#1f7f70'], r)); } },
    weeping: (t, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) t.put(x, y, '#000', 0); for (const sx of [4, 9, 12]) for (let y = 0; y < T; y++) if (r() < 0.85) t.put(sx + (y % 5 === 0 ? 1 : 0), y, pick(['#a8201c', '#c83030', '#8a1414'], r)); },
    twisting: (t, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) t.put(x, y, '#000', 0); for (const sx of [3, 8, 11]) for (let y = 0; y < T; y++) if (r() < 0.85) t.put(sx + (y % 4 === 0 ? 1 : 0), y, pick(['#1fa08c', '#26c0a8', '#168070'], r)); },
    netherwart: (t, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) t.put(x, y, '#000', 0); for (const sx of [3, 7, 11]) { for (let y = 8; y < T; y++) t.put(sx, y, '#8a1414'); for (const [dx, dy] of [[-1, 7], [1, 7], [0, 6], [-1, 9], [1, 10]]) t.put(sx + dx, dy, '#b02424'); } },
    // ---- the End ----
    endstone: (t, r) => {
      noise(t, r, ['#dbdca0', '#e4e6ae', '#cfd190', '#c6c886', '#eef0bc'], [3, 3, 2, 1, 1]);
      for (let i = 0; i < 6; i++) { const x = Math.floor(r() * T), y = Math.floor(r() * T); t.put(x, y, '#a8aa70'); t.put(x + 1, y, '#b8ba80'); }
    },
    endbrick: (t, r) => bricks(t, r, 8, 4, ['#e2e4aa', '#d8da9e', '#eaecb6'], '#b4b67c'),
    bedrock: (t, r) => noise(t, r, ['#555555', '#3a3a3a', '#6e6e6e', '#2a2a2a', '#888888'], [3, 3, 2, 2, 1]),
    purpur: (t, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) t.put(x, y, x % 8 === 7 || y % 8 === 7 ? '#7e5a80' : x % 8 === 0 || y % 8 === 0 ? '#c09cc0' : shade('#a67ba6', 0.94 + r() * 0.1)); },
    purpur_pillar: (t, r) => { for (let x = 0; x < T; x++) for (let y = 0; y < T; y++) t.put(x, y, x % 4 === 0 ? '#8a648c' : shade('#ad85ad', 0.94 + r() * 0.08)); },
    chorus: (t, r) => noise(t, r, ['#5a3d5e', '#6e4a72', '#4a3050', '#7a5a7e'], [3, 2, 2, 1]),
    chorus_flower: (t, r) => { noise(t, r, ['#9a7aa0', '#b496ba', '#c8aacc'], [3, 2, 1]); for (let i = 0; i < 6; i++) t.put(Math.floor(r() * T), Math.floor(r() * T), '#e8d8ec'); },
    ironbars: (t, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) t.put(x, y, '#9a9a9a', x % 5 === 2 || y === 0 || y === T - 1 ? 255 : 0); },
  };

  // The atlas: every tile in a 32-pixel slot, wrapped round its own edges so mipmaps don't bleed between tiles.
  const SLOT = 32, AN = 16, AW = SLOT * AN;
  let ATLAS = null;
  function atlas() {
    if (ATLAS) return ATLAS;
    const c = document.createElement('canvas'); c.width = AW; c.height = AW;
    const x = c.getContext('2d'), img = x.createImageData(AW, AW), uv = {}, px = {};
    Object.keys(TILES).forEach((name, i) => {
      const t = tile(); TILES[name](t, seeded(hashStr(name) + 7));
      px[name] = t.px;
      const sx = (i % AN) * SLOT, sy = Math.floor(i / AN) * SLOT;
      for (let y = 0; y < SLOT; y++) for (let xx = 0; xx < SLOT; xx++) {
        const s = (((y - 8 + T) % T) * T + ((xx - 8 + T) % T)) * 4, d = ((sy + y) * AW + sx + xx) * 4;
        img.data[d] = t.px[s]; img.data[d + 1] = t.px[s + 1]; img.data[d + 2] = t.px[s + 2]; img.data[d + 3] = t.px[s + 3];
      }
      uv[name] = [(sx + 8) / AW, 1 - (sy + 24) / AW, (sx + 24) / AW, 1 - (sy + 8) / AW];   // u0, v0 (bottom), u1, v1 (top)
    });
    x.putImageData(img, 0, 0);
    ATLAS = { canvas: c, uv, px };
    return ATLAS;
  }
  const pixelTex = (canvas, repeat) => {
    const t = new THREE.CanvasTexture(canvas);
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    return t;
  };
  // A canvas holding one tile (or a grid of random variants of it) for textures that repeat or scroll.
  function tileCanvas(name, n = 1, alpha = true) {
    const A = atlas(), c = document.createElement('canvas'); c.width = c.height = T * n;
    const x = c.getContext('2d'), img = x.createImageData(T * n, T * n), r = seeded(hashStr(name) + 99);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const rot = Math.floor(r() * 4);
      for (let y = 0; y < T; y++) for (let xx = 0; xx < T; xx++) {
        const [sx, sy] = rot === 0 ? [xx, y] : rot === 1 ? [T - 1 - y, xx] : rot === 2 ? [T - 1 - xx, T - 1 - y] : [y, T - 1 - xx];
        const s = (sy * T + sx) * 4, d = ((j * T + y) * T * n + i * T + xx) * 4;
        for (let k = 0; k < 4; k++) img.data[d + k] = k === 3 && !alpha ? 255 : A.px[name][s + k];
      }
    }
    x.putImageData(img, 0, 0);
    return c;
  }

  // ---------- block types ----------
  // A string is one tile on every face; otherwise top / side / bot tiles, a material (solid, glow, cut, glass, water,
  // lava), and for slabs and posts the part of the tile a scaled box should show.
  const BT = {
    grass: { top: 'grass_top', side: 'grass_side', bot: 'dirt' }, dirt: 'dirt', stone: 'stone', cobble: 'cobble', mossy: 'mossy',
    planks: 'planks', planks_dark: 'planks_dark', log: { top: 'log_top', side: 'log' }, birch: { top: 'birch_top', side: 'birch' },
    leaves: { all: 'leaves', mat: 'cut' }, leaves_birch: { all: 'leaves_birch', mat: 'cut' }, glass: { all: 'glass', mat: 'glass' },
    window: { top: 'planks', side: 'window' }, window_lit: { top: 'planks', side: 'window_lit', mat: 'glow' },
    hay: { top: 'hay_top', side: 'hay_side' }, path: { top: 'path_top', side: 'dirt' }, sand: 'sand', gravel: 'gravel', snow: { top: 'snow', side: 'stone' },
    slab_cobble: { all: 'cobble', half: true }, slab_planks: { all: 'planks', half: true }, slab_dark: { all: 'planks_dark', half: true },
    post: { all: 'planks', post: true }, post_log: { top: 'log_top', side: 'log', post: true },
    door_bottom: { all: 'door_bottom' }, door_top: { all: 'door_top' },
    wool: 'wool',
    netherrack: 'netherrack', nether_gold: 'nether_gold', nether_quartz: 'nether_quartz', nbrick: 'nbrick', nbrick_red: 'nbrick_red',
    slab_nbrick: { all: 'nbrick', half: true }, post_nbrick: { all: 'nbrick', post: true },
    glowstone: { all: 'glowstone', mat: 'glow' }, soul_sand: 'soul_sand', soul_soil: 'soul_soil', magma: { all: 'magma', mat: 'glow' },
    obsidian: 'obsidian', crying: 'crying', gold: 'gold', gilded: 'gilded',
    slab_blackstone: { all: 'blackstone', half: true }, slab_obsidian: { all: 'obsidian', half: true }, slab_gilded: { all: 'gilded', half: true },
    slab_magma: { all: 'magma', half: true, mat: 'glow' }, basalt: { top: 'basalt_top', side: 'basalt_side' }, blackstone: 'blackstone',
    crimson: { top: 'crimson_top', side: 'crimson_side', bot: 'netherrack' }, warped: { top: 'warped_top', side: 'warped_side', bot: 'netherrack' },
    cstem: { top: 'cstem', side: 'cstem' }, wstem: 'wstem', nwart: 'nwart', wwart: 'wwart', shroomlight: { all: 'shroomlight', mat: 'glow' },
    bone: { top: 'bone_top', side: 'bone_side' },
    endstone: 'endstone', endstone_u: { all: 'endstone', noShadow: true }, endbrick: 'endbrick', obsidian_u: { all: 'obsidian', noShadow: true }, bedrock: 'bedrock', purpur: 'purpur', purpur_pillar: { top: 'purpur', side: 'purpur_pillar' },
    chorus: 'chorus', chorus_flower: 'chorus_flower', ironbars: { all: 'ironbars', mat: 'cut' },
    // Sprites: two crossed quads (plants) or one flat quad (lily pads, water and lava surfaces).
    x_poppy: { cross: 'poppy' }, x_dandelion: { cross: 'dandelion' }, x_cornflower: { cross: 'cornflower' }, x_oxeye: { cross: 'oxeye' },
    x_grass: { cross: 'tallgrass' }, x_cane: { cross: 'sugarcane' }, x_wheat: { cross: 'wheat' },
    x_croots: { cross: 'crimson_roots' }, x_wroots: { cross: 'warped_roots' }, x_weeping: { cross: 'weeping' }, x_twisting: { cross: 'twisting' }, x_wart: { cross: 'netherwart' },
    f_lily: { flat: 'lilypad', mat: 'cut' }, f_water: { flat: 'water', mat: 'water' }, f_lava: { flat: 'lava', mat: 'lava' },
    f_endstone: { flat: 'endstone' }, f_bedrock: { flat: 'bedrock' },
  };
  const defOf = k => { const d = BT[k]; return typeof d === 'string' ? { all: d } : d; };

  function boxGeo(def) {
    const A = atlas(), geo = new THREE.BoxGeometry(1, 1, 1), uv = geo.attributes.uv;
    const faces = ['side', 'side', 'top', 'bot', 'side', 'side'];
    for (let f = 0; f < 6; f++) {
      const name = def.all || def[faces[f]] || def.side || def.top;
      let [u0, v0, u1, v1] = A.uv[name];
      const du = u1 - u0, dv = v1 - v0;
      if (def.half && faces[f] === 'side') v0 += dv / 2;                         // a slab shows the top half of the side
      if (def.post) {                                                            // a post shows the middle strip
        u0 += du * 0.375; u1 -= du * 0.375;
        if (faces[f] !== 'side') { v0 += dv * 0.375; v1 -= dv * 0.375; }
      }
      for (let k = 0; k < 4; k++) {
        const i = f * 4 + k;
        uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
      }
    }
    return geo;
  }
  // Two quads crossed at right angles, normals pointing up so the plants are lit like the ground they grow on.
  function crossGeo(name, A) {
    const [u0, v0, u1, v1] = name ? A.uv[name] : [0, 0, 1, 1], s = 0.5, c = 0.3536;
    const pos = [], uvs = [], nor = [], idx = [];
    [[c, c], [c, -c]].forEach(([dx, dz], q) => {
      const b = q * 4;
      pos.push(-dx, -s, -dz, dx, -s, dz, dx, s, dz, -dx, s, -dz);
      uvs.push(u0, v0, u1, v0, u1, v1, u0, v1);
      for (let k = 0; k < 4; k++) nor.push(0, 1, 0);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setIndex(idx);
    return geo;
  }
  function flatGeo(uvRect) {
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-PI / 2);
    if (uvRect) { const [u0, v0, u1, v1] = uvRect, uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0)); }
    return geo;
  }

  // The materials for one build (the world disposes them when the map changes).
  function materials() {
    const A = atlas(), tex = pixelTex(A.canvas);
    const water = pixelTex(tileCanvas('water'), true), lava = pixelTex(tileCanvas('lava', 2), true);
    lava.repeat.set(0.5, 0.5);
    return {
      tex, waterTex: water, lavaTex: lava,
      solid: new THREE.MeshLambertMaterial({ map: tex }),
      glow: new THREE.MeshBasicMaterial({ map: tex }),
      cut: new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide }),
      glass: new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false }),
      water: new THREE.MeshLambertMaterial({ map: water, transparent: true, opacity: 0.82, depthWrite: false }),
      lava: new THREE.MeshBasicMaterial({ map: lava }),
    };
  }

  // The voxel kit: collects textured boxes per block type, then one InstancedMesh per type.
  // add() takes the centre and size; cube() a 26-unit block by its low corner.
  function vox() {
    const lists = {};
    const add = (type, x, y, z, sx = B, sy = B, sz = B, rx = 0, ry = 0, rz = 0, tint = 1) => {
      (lists[type] || (lists[type] = [])).push([x, y, z, sx, sy, sz, rx, ry, rz, tint]);
    };
    return {
      add,
      cube: (type, x0, y0, z0, tint) => add(type, x0 + 13, y0 + 13, z0 + 13, B, B, B, 0, 0, 0, tint === undefined ? 0.9 + hash(x0 * 0.37 + y0, z0 * 0.71) * 0.1 : tint),
      count: () => Object.values(lists).reduce((s, l) => s + l.length, 0),
      flush(g, M) {
        const A = atlas(), c = new THREE.Color();
        for (const type in lists) {
          const L = lists[type], def = defOf(type), mk = def.mat || (def.cross ? 'cut' : 'solid'), mat = M[mk];
          const own = mk === 'water' || mk === 'lava';    // these scroll their own textures
          const geo = def.cross ? crossGeo(def.cross, A) : def.flat ? flatGeo(own ? null : A.uv[def.flat]) : boxGeo(def);
          const m = new THREE.InstancedMesh(geo, mat, L.length);
          L.forEach(([x, y, z, sx, sy, sz, rx, ry, rz, tint], i) => {
            setI(m, i, x, y, z, sx, sy, sz, rx, ry, rz);
            if (typeof tint === 'number') c.setRGB(tint, tint, tint); else c.set(tint);
            m.setColorAt(i, c);
          });
          const lit = mk === 'solid' || mk === 'cut';
          m.castShadow = lit && !def.flat && !def.cross && !def.noShadow; m.receiveShadow = lit;
          m.frustumCulled = false;
          g.add(m);
        }
      },
    };
  }

  // ---------- terrain ----------
  // A height field in whole blocks on the 26-unit grid: the physics terraces, plus whatever the map adds round them.
  const key = (ix, iz) => (ix + 1024) * 4096 + iz + 1024;
  function heightField() {
    const H = new Map();
    return {
      H,
      set(ix, iz, h, kind) { const o = H.get(key(ix, iz)); if (!o || h > o.h) H.set(key(ix, iz), { h, kind }); },
      get: (ix, iz) => H.get(key(ix, iz)),
      h(ix, iz, dflt = 0) { const o = H.get(key(ix, iz)); return o ? o.h : dflt; },
      // Every physics block of a terrain kind, cell by cell.
      fromBlocks(blocks, kinds) {
        for (const b of blocks) {
          if (!kinds[b[5]]) continue;
          const h = Math.round(b[4] / B);
          for (let ix = Math.round(b[0] / B); ix < Math.round(b[1] / B); ix++) for (let iz = Math.round(b[2] / B); iz < Math.round(b[3] / B); iz++) this.set(ix, iz, h, b[5]);
        }
      },
      // Draws the top block of every column and whatever side blocks show above its lowest neighbour.
      // kinds[kind] = { top, fill, deep, base }: base is the lowest layer drawn (-1 when the ground round it is lower).
      draw(V, kinds, opts = {}) {
        const out = opts.outside || (() => 0);
        for (const [k, o] of H) {
          const ix = Math.floor(k / 4096) - 1024, iz = (k % 4096) - 1024, kd = kinds[o.kind];
          if (!kd) continue;
          let lo = o.h - 1;
          for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const n = H.get(key(ix + dx, iz + dz));
            lo = Math.min(lo, n ? n.h : out(ix + dx, iz + dz));
          }
          lo = Math.max(lo, kd.base === undefined ? 0 : kd.base);
          for (let L = o.h - 1; L >= lo; L--) {
            const depth = o.h - 1 - L, type = depth === 0 ? kd.top : depth <= 2 ? kd.fill : kd.deep;
            if (opts.swap) { const s = opts.swap(ix, L, iz, type); if (s === null) continue; V.cube(s, ix * B, L * B, iz * B); }
            else V.cube(type, ix * B, L * B, iz * B);
          }
        }
      },
    };
  }

  // A textured plane over the field, one 16-pixel tile per block: cell(ix, iz) names the tile at each block.
  // Covers x -832..832, z -182..650 (64 x 32 blocks); hides the world's own field plane.
  function fieldPlane(g, cell, y = 0.35) {
    const A = atlas(), NX = 64, NZ = 32, IX0 = -32, IZ0 = -7;
    let holes = false;
    const c = document.createElement('canvas'); c.width = NX * T; c.height = NZ * T;
    const x = c.getContext('2d'), img = x.createImageData(c.width, c.height);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const ix = IX0 + i, iz = IZ0 + j, name = cell(ix, iz), src = A.px[name], rot = Math.floor(hash(ix * 1.7, iz * 2.3) * 4);
      if (!src) { holes = true; continue; }
      for (let y = 0; y < T; y++) for (let xx = 0; xx < T; xx++) {
        const [sx, sy] = rot === 0 ? [xx, y] : rot === 1 ? [T - 1 - y, xx] : rot === 2 ? [T - 1 - xx, T - 1 - y] : [y, T - 1 - xx];
        const s = (sy * T + sx) * 4, d = ((j * T + y) * c.width + i * T + xx) * 4;
        img.data[d] = src[s]; img.data[d + 1] = src[s + 1]; img.data[d + 2] = src[s + 2]; img.data[d + 3] = 255;
      }
    }
    x.putImageData(img, 0, 0);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(NX * B, NZ * B), new THREE.MeshLambertMaterial({ map: pixelTex(c), alphaTest: holes ? 0.5 : 0 }));
    mesh.rotation.x = -PI / 2; mesh.position.set((IX0 + NX / 2) * B, y, (IZ0 + NZ / 2) * B); mesh.receiveShadow = true;
    g.add(mesh);
    for (const o of g.children) if (o.isMesh && o !== mesh && o.geometry.parameters && (o.geometry.parameters.width === FIELD_X * 2 + 180 || o.geometry.parameters.width === FIELD_X * 2 + 120)) o.visible = false;
    return mesh;
  }
  // The world's big ground plane, re-skinned with a repeating tile lined up with the block grid.
  function groundSkin(g, name, opts = {}) {
    const plane = g.children.find(o => o.isMesh && o.geometry.parameters && o.geometry.parameters.width === 18000);
    if (!plane) return null;
    const n = 4, t = pixelTex(tileCanvas(name, n, false), true), R = 18000 / (B * n), off = -((9000 / (B * n)) % 1);
    t.repeat.set(R, R); t.offset.set(off, off);
    plane.material.map = t; plane.material.color.set(opts.color || '#ffffff'); plane.material.needsUpdate = true;
    if (opts.y !== undefined) plane.position.y = opts.y;
    return { plane, tex: t };
  }

  // ---------- sky ----------
  // The square sun (or moon) with square halos, turned to face the field.
  function squareSun(g, tick, o) {
    const grp = new THREE.Group(), geo = new THREE.PlaneGeometry(1, 1);
    const core = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: o.color, fog: false }));
    core.scale.set(o.size, o.size, 1); grp.add(core);
    if (o.inner) { const c2 = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: o.inner, fog: false })); c2.scale.set(o.size * 0.6, o.size * 0.6, 1); c2.position.z = 1; grp.add(c2); }
    o.halos.forEach(([s, col, op], i) => {
      const h = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, fog: false, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending }));
      h.scale.set(o.size * s, o.size * s, 1); h.position.z = -2 - i; grp.add(h);
    });
    grp.position.set(...o.pos); grp.lookAt(0, o.pos[1] * 0.4, FIELD_Z / 2);
    g.add(grp);
    if (o.sink) tick.push(clock => { grp.position.y = o.pos[1] - Math.min(o.sink, clock * 0.8) ; });
    return grp;
  }
  // Minecraft clouds: one flat layer of square cells, drifting along x and wrapping round seamlessly.
  function squareClouds(g, tick, o) {
    const cell = o.cell, nx = o.nx, nz = o.nz, P = nx * cell, runs = [];
    for (let j = 0; j < nz; j++) {
      let s = -1;
      for (let i = 0; i <= nx; i++) {
        const on = i < nx && vnoise(i / 3.2, j / 3.2, o.seed) * 0.7 + vnoise(i / 9, j / 9, o.seed + 5) * 0.5 > o.cut;
        if (on && s < 0) s = i;
        if (!on && s >= 0) { runs.push([s, i, j]); s = -1; }
      }
    }
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: o.color, emissive: o.emissive, transparent: true, opacity: o.opacity, depthWrite: false, fog: false }), runs.length * 3);
    runs.forEach(([a, b, j], k) => {
      for (const rep of [-1, 0, 1]) setI(mesh, k * 3 + rep + 1, (a + b) / 2 * cell - P / 2 + rep * P, 0, o.z0 + j * cell, (b - a) * cell, o.thick, cell);
    });
    mesh.position.y = o.y; mesh.frustumCulled = false;
    g.add(mesh);
    tick.push(clock => { mesh.position.x = (clock * o.speed) % P - P / 2; });
  }

  // ---------- small animated things ----------
  // Flames (torches, fires, soul fire): flickering glowing boxes. list: [x, y, z, size, colour].
  function flames(g, tick, list) {
    if (!list.length) return;
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), list.length * 2);
    const c = new THREE.Color();
    list.forEach((f, i) => { m.setColorAt(i * 2, c.set(f[4] || '#ffd36a')); m.setColorAt(i * 2 + 1, c.set(f[5] || '#ff9a2a')); });
    m.frustumCulled = false; g.add(m);
    tick.push(clock => {
      list.forEach(([x, y, z, s], i) => {
        const f = 0.85 + Math.sin(clock * 13 + i * 2.1) * 0.12 + Math.sin(clock * 29 + i) * 0.06;
        setI(m, i * 2, x, y + s * 0.15, z, s * 0.55 * f, s * 0.9 * f, s * 0.55 * f, 0, clock * 0.5 + i, 0);
        setI(m, i * 2 + 1, x, y - s * 0.1, z, s * 0.8, s * 0.55 * f, s * 0.8, 0, i, 0);
      });
      m.instanceMatrix.needsUpdate = true;
    });
  }
  // Blocky creatures built from boxes, animated each frame. A part: [sx, sy, sz, colour, px, py, pz, limb, ox, oy, oz]:
  // size, the pivot (relative to the creature's feet, facing +z), which limb swing drives it (0: none; 1/-1 legs,
  // 2/-2 arms, 3 head bob, 4 arms held out front), and the box centre's offset from the pivot.
  function critters(g, tick, list, glowList) {
    const n = list.reduce((s, a) => s + a.parts.length, 0);
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: '#ffffff' }), n);
    const eyes = glowList ? new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), list.reduce((s, a) => s + (a.eyes || []).length, 0)) : null;
    const c = new THREE.Color();
    let k = 0, ke = 0;
    for (const a of list) { for (const p of a.parts) m.setColorAt(k++, c.set(p[3])); for (const e of a.eyes || []) eyes.setColorAt(ke++, c.set(e[3])); }
    m.castShadow = true; m.frustumCulled = false; g.add(m);
    if (eyes) { eyes.frustumCulled = false; g.add(eyes); }
    const root = new THREE.Matrix4(), piv = new THREE.Matrix4(), rot = new THREE.Matrix4(), off = new THREE.Matrix4(), sc = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
    tick.push((clock, cam) => {
      let i = 0, ie = 0;
      for (const a of list) {
        const st = a.update(clock, a);    // { x, y, z, yaw, swing, scale, hidden }
        const S = st.scale || 1;
        q.setFromEuler(e.set(0, st.yaw, 0));
        root.compose(tmpP.set(st.x, st.y, st.z), q, tmpS.set(S, S, S));
        const draw = (p, M, idx, hid) => {
          const [sx, sy, sz, , px, py, pz, limb, ox = 0, oy = 0, oz = 0] = p;
          const ang = st.hidden ? 0 : limb === 1 ? st.swing : limb === -1 ? -st.swing : limb === 2 ? -st.swing * 0.8 : limb === -2 ? st.swing * 0.8 : limb === 4 ? -PI / 2 + st.swing * 0.15 : limb === 5 ? (st.arm || 0) : 0;
          piv.makeTranslation(px, py + (limb === 3 ? Math.sin(clock * 2 + a.ph) * 0.6 : 0), pz);
          rot.makeRotationX(ang);
          off.makeTranslation(ox, oy, oz);
          sc.makeScale(hid ? 0.001 : sx, hid ? 0.001 : sy, hid ? 0.001 : sz);
          tmpM.copy(root).multiply(piv).multiply(rot).multiply(off).multiply(sc);
          M.setMatrixAt(idx, tmpM);
        };
        for (const p of a.parts) draw(p, m, i++, st.hidden);
        for (const ep of a.eyes || []) draw(ep, eyes, ie++, st.hidden || st.shut);
        if (st.flash !== undefined) for (let j = i - a.parts.length; j < i; j++) m.setColorAt(j, c.set(st.flash ? '#f4fff0' : a.parts[j - (i - a.parts.length)][3]));
      }
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      if (eyes) eyes.instanceMatrix.needsUpdate = true;
    });
  }
  const PX = B / 16;   // one Minecraft pixel
  // Mob bodies, in Minecraft pixels, facing +z, feet at y = 0.
  const MOB = {
    zombie: () => ({
      parts: [
        [4 * PX, 12 * PX, 4 * PX, '#3a3f8f', -2 * PX, 12 * PX, 0, 1, 0, -6 * PX, 0], [4 * PX, 12 * PX, 4 * PX, '#343a82', 2 * PX, 12 * PX, 0, -1, 0, -6 * PX, 0],
        [8 * PX, 12 * PX, 4 * PX, '#2f8f8f', 0, 18 * PX, 0, 0],
        [4 * PX, 12 * PX, 4 * PX, '#5c8a3c', -6 * PX, 22 * PX, 0, 4, 0, -5 * PX, 0], [4 * PX, 12 * PX, 4 * PX, '#5c8a3c', 6 * PX, 22 * PX, 0, 4, 0, -5 * PX, 0],
        [8 * PX, 8 * PX, 8 * PX, '#5c8a3c', 0, 28 * PX, 0, 3],
      ],
      eyes: [[1.6 * PX, 1 * PX, 0.4 * PX, '#1a2a12', -2 * PX, 28 * PX, 4.1 * PX, 3], [1.6 * PX, 1 * PX, 0.4 * PX, '#1a2a12', 2 * PX, 28 * PX, 4.1 * PX, 3]],
    }),
    skeleton: () => ({
      parts: [
        [2 * PX, 12 * PX, 2 * PX, '#bdbdbd', -2 * PX, 12 * PX, 0, 1, 0, -6 * PX, 0], [2 * PX, 12 * PX, 2 * PX, '#b0b0b0', 2 * PX, 12 * PX, 0, -1, 0, -6 * PX, 0],
        [8 * PX, 12 * PX, 2.5 * PX, '#c4c4c4', 0, 18 * PX, 0, 0], [6 * PX, 1 * PX, 3 * PX, '#8a8a8a', 0, 20 * PX, 0, 0],
        [2 * PX, 12 * PX, 2 * PX, '#bdbdbd', -5 * PX, 22 * PX, 0, 2, 0, -5 * PX, 0], [2 * PX, 12 * PX, 2 * PX, '#bdbdbd', 5 * PX, 22 * PX, 0, 5, 0, -5 * PX, 0],
        [1 * PX, 14 * PX, 1 * PX, '#6b4a2a', 5 * PX, 22 * PX, 0, 5, 0, -10 * PX, 1.5 * PX],
        [8 * PX, 8 * PX, 8 * PX, '#d0d0d0', 0, 28 * PX, 0, 3],
      ],
      eyes: [[2 * PX, 2 * PX, 0.4 * PX, '#1a1a1a', -2 * PX, 28 * PX, 4.1 * PX, 3], [2 * PX, 2 * PX, 0.4 * PX, '#1a1a1a', 2 * PX, 28 * PX, 4.1 * PX, 3]],
    }),
    creeper: () => ({
      parts: [
        [4 * PX, 6 * PX, 4 * PX, '#4c9a38', -2 * PX, 6 * PX, -4 * PX, 1, 0, -3 * PX, 0], [4 * PX, 6 * PX, 4 * PX, '#4c9a38', 2 * PX, 6 * PX, -4 * PX, -1, 0, -3 * PX, 0],
        [4 * PX, 6 * PX, 4 * PX, '#4c9a38', -2 * PX, 6 * PX, 4 * PX, -1, 0, -3 * PX, 0], [4 * PX, 6 * PX, 4 * PX, '#4c9a38', 2 * PX, 6 * PX, 4 * PX, 1, 0, -3 * PX, 0],
        [8 * PX, 12 * PX, 4 * PX, '#5aaa44', 0, 12 * PX, 0, 0], [8 * PX, 8 * PX, 8 * PX, '#62b44a', 0, 22 * PX, 0, 3],
        [2 * PX, 2 * PX, 0.4 * PX, '#0e1a0a', -2 * PX, 23 * PX, 4.1 * PX, 3], [2 * PX, 2 * PX, 0.4 * PX, '#0e1a0a', 2 * PX, 23 * PX, 4.1 * PX, 3],
        [2 * PX, 3 * PX, 0.4 * PX, '#0e1a0a', 0, 20.5 * PX, 4.1 * PX, 3],
      ],
    }),
    spider: () => {
      const parts = [[10 * PX, 8 * PX, 12 * PX, '#2a2522', 0, 6 * PX, -6 * PX, 0], [6 * PX, 6 * PX, 6 * PX, '#332c28', 0, 6 * PX, 3 * PX, 0], [8 * PX, 8 * PX, 8 * PX, '#2e2724', 0, 6 * PX, 9 * PX, 3]];
      for (let k = 0; k < 4; k++) for (const sd of [-1, 1]) parts.push([16 * PX, 2 * PX, 2 * PX, '#241f1c', sd * 9 * PX, 7 * PX, (2 - k * 2) * PX, (k + (sd > 0 ? 1 : 0)) % 2 ? 1 : -1, 0, -1 * PX, 0]);
      return { parts, eyes: [[1.5 * PX, 1.5 * PX, 0.4 * PX, '#ff2020', -2 * PX, 7 * PX, 13.1 * PX, 3], [1.5 * PX, 1.5 * PX, 0.4 * PX, '#ff2020', 2 * PX, 7 * PX, 13.1 * PX, 3], [1 * PX, 1 * PX, 0.4 * PX, '#ff4040', -1 * PX, 8.5 * PX, 13.1 * PX, 3], [1 * PX, 1 * PX, 0.4 * PX, '#ff4040', 1 * PX, 8.5 * PX, 13.1 * PX, 3]] };
    },
    enderman: (carry) => ({
      parts: [
        [2 * PX, 30 * PX, 2 * PX, '#141018', -2 * PX, 30 * PX, 0, 1, 0, -15 * PX, 0], [2 * PX, 30 * PX, 2 * PX, '#141018', 2 * PX, 30 * PX, 0, -1, 0, -15 * PX, 0],
        [8 * PX, 12 * PX, 4 * PX, '#161219', 0, 36 * PX, 0, 0],
        [2 * PX, 30 * PX, 2 * PX, '#141018', -5 * PX, 41 * PX, 0, carry ? 4 : 2, 0, -15 * PX, 0], [2 * PX, 30 * PX, 2 * PX, '#141018', 5 * PX, 41 * PX, 0, carry ? 4 : -2, 0, -15 * PX, 0],
        [8 * PX, 8 * PX, 8 * PX, '#18141c', 0, 46 * PX, 0, 3],
      ].concat(carry ? [[10 * PX, 10 * PX, 10 * PX, carry, 0, 41 * PX, 0, 4, 0, -24 * PX, 0]] : []),
      eyes: [[2.5 * PX, 1 * PX, 0.4 * PX, '#d070ff', -2 * PX, 45 * PX, 4.1 * PX, 3], [2.5 * PX, 1 * PX, 0.4 * PX, '#d070ff', 2 * PX, 45 * PX, 4.1 * PX, 3]],
    }),
    villager: (robe) => ({
      parts: [
        [8 * PX, 18 * PX, 6 * PX, robe, 0, 9 * PX, 0, 0], [8 * PX, 4 * PX, 4 * PX, shadeHex(robe, 0.8), 0, 17 * PX, 3 * PX, 0],
        [8 * PX, 10 * PX, 8 * PX, '#b5835a', 0, 23 * PX, 0, 3], [2 * PX, 4 * PX, 2 * PX, '#a8744c', 0, 21 * PX, 5 * PX, 3],
        [8 * PX, 2 * PX, 8 * PX, '#5a3a20', 0, 28.5 * PX, 0, 3],
      ],
      eyes: [[1.4 * PX, 1 * PX, 0.4 * PX, '#2a6a2a', -2 * PX, 24 * PX, 4.1 * PX, 3], [1.4 * PX, 1 * PX, 0.4 * PX, '#2a6a2a', 2 * PX, 24 * PX, 4.1 * PX, 3]],
    }),
    golem: () => ({
      parts: [
        [6 * PX, 16 * PX, 5 * PX, '#c8c2b8', -4 * PX, 16 * PX, 0, 1, 0, -8 * PX, 0], [6 * PX, 16 * PX, 5 * PX, '#c8c2b8', 4 * PX, 16 * PX, 0, -1, 0, -8 * PX, 0],
        [18 * PX, 12 * PX, 11 * PX, '#d4cec4', 0, 30 * PX, 0, 0], [9 * PX, 5 * PX, 6 * PX, '#c8c2b8', 0, 21 * PX, 0, 0],
        [4 * PX, 30 * PX, 6 * PX, '#cdc7bd', -11 * PX, 35 * PX, 0, 2, 0, -15 * PX, 0], [4 * PX, 30 * PX, 6 * PX, '#cdc7bd', 11 * PX, 35 * PX, 0, -2, 0, -15 * PX, 0],
        [8 * PX, 10 * PX, 8 * PX, '#d8d2c8', 0, 41 * PX, -1 * PX, 3], [2 * PX, 4 * PX, 2 * PX, '#c0b8ac', 0, 38 * PX, 4 * PX, 3],
        [3 * PX, 14 * PX, 1 * PX, '#4a7a2a', -6 * PX, 31 * PX, 5.6 * PX, 0], [3 * PX, 8 * PX, 1 * PX, '#4a7a2a', 5 * PX, 26 * PX, 5.6 * PX, 0],
        [3 * PX, 3 * PX, 3 * PX, '#d8281e', 11 * PX, 35 * PX, 0, -2, 0, -31 * PX, 2 * PX],
      ],
      eyes: [[1.5 * PX, 1 * PX, 0.4 * PX, '#8a1a1a', -2 * PX, 42 * PX, 3.1 * PX, 3], [1.5 * PX, 1 * PX, 0.4 * PX, '#8a1a1a', 2 * PX, 42 * PX, 3.1 * PX, 3]],
    }),
    sheep: (wool) => ({
      parts: [
        [4 * PX, 6 * PX, 4 * PX, '#e8d8c8', -3 * PX, 6 * PX, -5 * PX, 1, 0, -3 * PX, 0], [4 * PX, 6 * PX, 4 * PX, '#e8d8c8', 3 * PX, 6 * PX, -5 * PX, -1, 0, -3 * PX, 0],
        [4 * PX, 6 * PX, 4 * PX, '#e8d8c8', -3 * PX, 6 * PX, 5 * PX, -1, 0, -3 * PX, 0], [4 * PX, 6 * PX, 4 * PX, '#e8d8c8', 3 * PX, 6 * PX, 5 * PX, 1, 0, -3 * PX, 0],
        [10 * PX, 8 * PX, 16 * PX, wool, 0, 10 * PX, 0, 0], [6 * PX, 6 * PX, 7 * PX, '#d8c8b8', 0, 12 * PX, 10 * PX, 3], [7 * PX, 3 * PX, 6 * PX, wool, 0, 15 * PX, 9.5 * PX, 3],
      ],
    }),
    cow: () => ({
      parts: [
        [4 * PX, 12 * PX, 4 * PX, '#3a2a20', -4 * PX, 12 * PX, -7 * PX, 1, 0, -6 * PX, 0], [4 * PX, 12 * PX, 4 * PX, '#3a2a20', 4 * PX, 12 * PX, -7 * PX, -1, 0, -6 * PX, 0],
        [4 * PX, 12 * PX, 4 * PX, '#3a2a20', -4 * PX, 12 * PX, 7 * PX, -1, 0, -6 * PX, 0], [4 * PX, 12 * PX, 4 * PX, '#3a2a20', 4 * PX, 12 * PX, 7 * PX, 1, 0, -6 * PX, 0],
        [12 * PX, 10 * PX, 18 * PX, '#4a3428', 0, 17 * PX, 0, 0], [6 * PX, 4 * PX, 8 * PX, '#e8e4dc', 3 * PX, 18 * PX, -2 * PX, 0],
        [8 * PX, 8 * PX, 6 * PX, '#4a3428', 0, 20 * PX, 12 * PX, 3], [6 * PX, 3 * PX, 1 * PX, '#d8b8a0', 0, 17.5 * PX, 15.1 * PX, 3],
        [1 * PX, 3 * PX, 1 * PX, '#e8e0d0', -4.5 * PX, 25 * PX, 11 * PX, 3], [1 * PX, 3 * PX, 1 * PX, '#e8e0d0', 4.5 * PX, 25 * PX, 11 * PX, 3],
      ],
    }),
    chicken: () => ({
      parts: [
        [1 * PX, 5 * PX, 1 * PX, '#e8a020', -1.5 * PX, 5 * PX, 0, 1, 0, -2.5 * PX, 0], [1 * PX, 5 * PX, 1 * PX, '#e8a020', 1.5 * PX, 5 * PX, 0, -1, 0, -2.5 * PX, 0],
        [6 * PX, 6 * PX, 8 * PX, '#f4f4f0', 0, 8 * PX, 0, 0], [4 * PX, 6 * PX, 3 * PX, '#f4f4f0', 0, 12 * PX, 4 * PX, 3],
        [4 * PX, 2 * PX, 2 * PX, '#e8a020', 0, 12.5 * PX, 6.5 * PX, 3], [2 * PX, 2 * PX, 1 * PX, '#d82020', 0, 10.5 * PX, 6 * PX, 3],
      ],
    }),
  };
  function shadeHex(h, k) { const c = shade(h, k); return '#' + c.map(v => Math.round(Math.min(255, v)).toString(16).padStart(2, '0')).join(''); }
  // A wanderer: walks back and forth along a list of waypoints at speed v, feet on the terrain.
  function walker(kind, way, v, groundY, o = {}) {
    const def = typeof MOB[kind] === 'function' ? MOB[kind](o.arg) : MOB[kind];
    const seg = [];
    let total = 0;
    for (let i = 0; i < way.length; i++) {
      const a = way[i], b = way[(i + 1) % way.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      seg.push([a, b, d, total]); total += d;
    }
    return Object.assign(def, {
      ph: o.ph || 0,
      update(clock) {
        const pause = o.pause || 0, cycle = total / v + pause * way.length;
        const ph = o.ph || 0;
        let t = ((clock + ph * 7) % cycle + cycle) % cycle, moving = true, x = way[0][0], z = way[0][1], yaw = 0;
        for (const [a, b, d] of seg) {
          const tw = d / v;
          if (t < tw) { const f = t / tw; x = a[0] + (b[0] - a[0]) * f; z = a[1] + (b[1] - a[1]) * f; yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); break; }
          t -= tw;
          if (t < pause) { x = b[0]; z = b[1]; yaw = Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.sin(clock * 0.7 + ph) * 0.6; moving = false; break; }
          t -= pause;
        }
        const st = { x, y: groundY(x, z), z, yaw, swing: moving ? Math.sin(clock * (o.stride || 6) + ph) * 0.6 : 0, scale: o.scale };
        if (o.extra) o.extra(st, clock, moving);
        return st;
      },
    });
  }

  // Waving banners: planes rippled along their width each frame (hung from the top edge).
  function banners(g, tick, list) {
    for (const b of list) {
      const geo = new THREE.PlaneGeometry(b.w, b.h, 1, 8); geo.translate(0, -b.h / 2, 0);
      const mat = new THREE.MeshLambertMaterial({ map: b.tex, side: THREE.DoubleSide });
      const m = new THREE.Mesh(geo, mat); m.position.set(b.x, b.y, b.z); m.rotation.y = b.ry || 0; m.castShadow = true;
      g.add(m);
      const base = Float32Array.from(geo.attributes.position.array);
      tick.push(clock => {
        const p = geo.attributes.position.array;
        for (let i = 0; i < p.length; i += 3) {
          const d = -base[i + 1] / b.h;
          p[i + 2] = Math.sin(clock * 2.6 + d * 4 + b.ph) * d * b.h * 0.16 + d * d * 4;
        }
        geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
      });
    }
  }
  // A banner face in pixel art: 20 x 40 pixels.
  function bannerTex(api, base, draw) {
    const c = document.createElement('canvas'); c.width = 20; c.height = 40;
    const x = c.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, 20, 40);
    draw(x);
    const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearFilter;
    return t;
  }

  // =====================================================================================================
  // ---------- the Overworld ----------
  // =====================================================================================================
  const OW_KINDS = { mc_grass: { top: 'grass', fill: 'dirt', deep: 'stone' } };
  // Which tile shows at each block of the field: paths round the well and to the doors, the farms, the pond's floor.
  function owCell(ix, iz) {
    const x = ix * B, z = iz * B, inR = (x0, x1, z0, z1) => x >= x0 && x < x1 && z >= z0 && z < z1;
    const ax = x < 0 ? -x - B : x;   // mirrored cell's low edge
    if (inR(-104, 104, 442, 520)) return (ix + iz) % 3 ? 'sand' : 'clay';                               // the pond floor
    if (inR(-26, 26, 260, 312)) return 'gravel';                                                        // the well's floor
    const ring = inR(-78, 78, 208, 364) && !inR(-52, 52, 234, 338);
    if (ring || inR(-26, 26, 364, 390) || inR(-26, 26, 182, 208)) return 'path_top';                    // round the well, to the bell and the pond
    if (ax >= 78 && ax < 572 && z >= 260 && z < 312) return 'path_top';                                 // the street east and west
    if (ax >= 390 && ax < 416 && z >= 234 && z < 260) return 'path_top';                                // to the house doors
    if (ax >= 468 && ax < 494 && z >= 312 && z < 416) return 'path_top';                                // to the huts
    // The farms: log borders, farmland, a water channel down the middle.
    for (const [x0, x1, z0, z1] of [[156, 338, 442, 546], [598, 754, 468, 546]]) {
      if (ax >= x0 && ax < x1 && z >= z0 && z < z1) {
        if (ax === x0 || ax === x1 - B || z === z0 || z === z1 - B) return 'log';
        return z === z0 + B * Math.floor((z1 - z0) / B / 2) ? 'water' : 'farmland';
      }
    }
    if (hash(ix * 0.7, iz * 1.3) < 0.035) return 'path_top';
    return 'grass_top';
  }
  const OW_FARMS = [[156, 338, 442, 546], [598, 754, 468, 546]];

  DISTRICT_PROPS.mc_overworld = (K, g, L, env, rnd, tick, api) => {
    const M = materials(), V = vox();
    fieldPlane(g, owCell);
    groundSkin(g, 'grass_top');

    // ---- the land: the physics terraces, a hillside rising behind, rolling hills at the ends ----
    const HF = heightField();
    HF.fromBlocks(env.blocks, OW_KINDS);
    const physH = (ix, iz) => HF.h(ix, iz);
    const edgeBack = ix => physH(Math.max(-31, Math.min(30, ix)), -3);
    const edgeSide = (ix, iz) => physH(ix < 0 ? -31 : 30, Math.max(-3, Math.min(24, iz)));
    for (let iz = -44; iz < 40; iz++) for (let ix = -62; ix < 62; ix++) {
      if (ix >= -31 && ix < 31 && iz >= -3 && iz < 25) continue;   // the field: physics only
      const ax = ix < 0 ? -ix - 1 : ix, n = vnoise(ix / 6, iz / 6, 3), n2 = vnoise(ix / 15, iz / 15, 8);
      let h = 0;
      if (iz < -3) {
        const back = -4 - iz;
        h = Math.max(edgeBack(ix), Math.round(edgeBack(ix) + back / 3.2 + (n - 0.5) * 3 + n2 * 2));
        if (ax >= 31) h = Math.max(h, Math.round(2 + n * 3 + (ax - 31) / 6));
      } else if (ax >= 31) {
        const d = ax - 31;
        h = Math.max(edgeSide(ix, iz) - Math.floor(d / 2), Math.round((n * 3 + n2 * 2 - 1.2) * Math.min(1, d / 6)));
        if (iz > 24) h = Math.min(h, Math.max(0, Math.round((n - 0.3) * 3)));
      }
      if (h > 0) HF.set(ix, iz, Math.min(16, h), 'mc_grass');
    }
    // Stone shows where the hillside is steep; snow on the highest tops.
    HF.draw(V, { mc_grass: { top: 'grass', fill: 'dirt', deep: 'stone' } }, {
      outside: (ix, iz) => (ix >= -62 && ix < 62 && iz >= -44 && iz < 40 ? 0 : 99),
      swap: (ix, L, iz, type) => (type === 'grass' && L >= 12 ? 'snow' : type),
    });
    const topY = (x, z) => HF.h(Math.floor(x / B), Math.floor(z / B)) * B;

    // ---- trees: oaks and birches with cube leaves, behind the field and off its ends ----
    const tree = (x0, y0, z0, birch, s) => {
      const hgt = (birch ? 5 : 4) + Math.floor(s * 2.99), log = birch ? 'birch' : 'log', lv = birch ? 'leaves_birch' : 'leaves';
      for (let k = 0; k < hgt; k++) V.cube(log, x0, y0 + k * B, z0);
      const top = y0 + hgt * B;
      for (let ly = -2; ly <= 1; ly++) {
        const R = ly < 0 ? 2 : 1;
        for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) {
          if (ly < 1 && dx === 0 && dz === 0) continue;
          const corner = Math.abs(dx) === R && Math.abs(dz) === R;
          if (corner && (ly === 1 || hash(x0 + dx * 3 + ly, z0 + dz * 5) < 0.6)) continue;
          if (ly === 1 && corner) continue;
          V.cube(lv, x0 + dx * B, top + ly * B, z0 + dz * B, 0.82 + hash(dx + x0, dz + ly) * 0.18);
        }
      }
    };
    for (let bz = -44; bz < 40; bz += 4) for (let bx = -62; bx < 62; bx += 4) {
      const ix = bx + Math.floor(hash(bx, bz) * 4), iz = bz + Math.floor(hash(bz, bx) * 4), ax = ix < 0 ? -ix - 1 : ix;
      const x = ix * B, z = iz * B;
      if (ax < 33 && iz > -6 && iz < 27) continue;                  // keep the field and its edges clear
      if (iz > 23 && ax < 48) continue;                             // and the near side open
      const dens = iz < -6 ? 0.7 : 0.5;
      if (hash(ix * 1.3, iz * 0.9) > dens) continue;
      tree(x, topY(x + 13, z + 13), z, hash(ix, iz * 3) < 0.3, hash(iz, ix));
    }
    // Far mountains, in big blocks.
    for (let i = 0; i < 16; i++) {
      const x = -4200 + i * 560 + hash(i, 1) * 300, z = -2600 - hash(i, 2) * 1400, w = 500 + hash(i, 3) * 700, h = 300 + hash(i, 4) * 700;
      for (let k = 0; k < 4; k++) {
        const ww = w * (1 - k * 0.22), hh = h * (0.45 + k * 0.18);
        V.add(k === 3 ? 'snow' : 'stone', x + k * 30, hh / 2, z, ww, hh, ww * 0.8, 0, 0, 0, 0.85 - k * 0.05);
      }
    }

    // ---- the village ----
    const blocks = env.blocks;
    const lit = (x, y, z) => hash(x * 0.13, y + z * 0.07) < 0.55;
    // Houses: a cobblestone course, plank walls with log corners, windows (lit at dusk), a door facing the field, a
    // stepped roof of dark slabs, and a chimney.
    const torches = [];
    const house = (b, storeys, doorSide) => {
      const [x0, x1, z0, z1] = b, nx = Math.round((x1 - x0) / B), nz = Math.round((z1 - z0) / B), mid = Math.floor(nx / 2);
      for (let L = 0; L < storeys; L++) for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        if (i > 0 && i < nx - 1 && j > 0 && j < nz - 1) continue;
        const x = x0 + i * B, z = z0 + j * B, y = L * B, corner = (i === 0 || i === nx - 1) && (j === 0 || j === nz - 1);
        const front = doorSide > 0 ? j === nz - 1 : j === 0;
        if (front && i === mid && L < 2) continue;                                       // the doorway
        let type = L === 0 ? 'cobble' : corner ? 'log' : 'planks';
        if (L === 1 && !corner && ((j === 0 || j === nz - 1) ? (i === 1 || i === nx - 2) : (j === Math.floor(nz / 2)))) type = lit(x, y, z) ? 'window_lit' : 'window';
        if (L === storeys - 1 && !corner && storeys > 2) type = 'log';
        if (L === storeys - 1 && !corner && storeys > 2 && (j === 0 || j === nz - 1)) { V.add('log', x + 13, y + 13, z + 13, B, B, B, 0, 0, PI / 2, 0.92); continue; }
        V.cube(type, x, y, z);
      }
      // Fill the inside so nothing shows through the doorway; the door itself.
      K.add('box', (x0 + x1) / 2, storeys * B / 2, (z0 + z1) / 2, x1 - x0 - 2 * B + 2, storeys * B, z1 - z0 - 2 * B + 2, '#2a2018');
      const dz = doorSide > 0 ? z1 - B + 6 : z0 + B - 6, dx = x0 + mid * B + 13;
      V.add('door_bottom', dx, 13, dz, B, B, 3); V.add('door_top', dx, 39, dz, B, B, 3);
      K.add('box', dx, 26, doorSide > 0 ? z1 - B / 2 : z0 + B / 2, B, 52, B - 6, '#2a2018');
      torches.push([dx - 22, 44, doorSide > 0 ? z1 + 3 : z0 - 3, 6], [dx + 22, 44, doorSide > 0 ? z1 + 3 : z0 - 3, 6]);
      for (const sx of [-22, 22]) { K.add('box', dx + sx, 38, doorSide > 0 ? z1 + 2 : z0 - 2, 2, 10, 2, '#6b4a2a'); }
      // The roof: slab rows stepping up from each long side to the ridge, overhanging the walls by a block.
      const top = storeys * B, rows = nz + 2;
      for (let r = 0; r < rows; r++) {
        const step = Math.min(r, rows - 1 - r), y = top + step * 13, z = z0 - B + r * B;
        for (let i = -1; i <= nx; i++) V.add('slab_dark', x0 + i * B + 13, y - 6.5, z + 13, B, 13, B, 0, 0, 0, 0.9 + hash(i, r) * 0.1);
        if (r > 0 && r < rows - 1 && step > 1) for (const ex of [x0, x1 - B]) V.add('planks', ex + 13, top + (step - 1) * 6.5, z + 13, B, (step - 1) * 13, B);
      }
      // A cobblestone chimney at the west/east end, with smoke.
      const cx = x0 + (x0 < 0 ? B : (nx - 2) * B), cz = z0 + B;
      for (let k = 0; k < 3; k++) V.cube('cobble', cx, top + k * B - 13, cz);
      return [cx + 13, top + 3 * B - 13, cz + 13];
    };
    const chimneys = [];
    for (const b of blocks) {
      if (b[5] === 'mc_house') chimneys.push(house(b, 3, 1));
      if (b[5] === 'mc_hut') chimneys.push(house(b, 2, 1));
      if (b[5] === 'mc_hay') {
        for (let x = b[0]; x < b[1]; x += B) for (let z = b[2]; z < b[3]; z += B) V.cube('hay', x, b[4] - B, z);
      }
    }
    // The well: a cobblestone rim, water in the hole, four posts and a slab roof.
    {
      for (let x = -52; x < 52; x += B) for (let z = 234; z < 338; z += B) if (!(x >= -26 && x < 26 && z >= 260 && z < 312)) V.cube('cobble', x, 0, z);
      for (let x = -26; x < 26; x += B) for (let z = 260; z < 312; z += B) V.add('f_water', x + 13, 20, z + 13, B, 1, B);
      for (const [px, pz] of [[-39, 247], [39, 247], [-39, 325], [39, 325]]) V.add('post', px, 26 + 39, pz, 6, 78, 6);
      for (let x = -52; x < 52; x += B) for (let z = 234; z < 338; z += B) V.add('slab_cobble', x + 13, 104 + 6.5, z + 13, B, 13, B);
      for (let x = -26; x < 26; x += B) for (let z = 260; z < 312; z += B) V.add('slab_cobble', x + 13, 117 + 6.5, z + 13, B, 13, B);
    }
    // The bell: a cobblestone step, two log posts, a crossbeam and the bell hanging from it (it rings now and then).
    let bell = null;
    {
      for (let x = -52; x < 52; x += B) for (let z = 156; z < 208; z += B) V.add('slab_cobble', x + 13, 6.5, z + 13, B, 13, B);
      for (const sx of [-1, 1]) V.add('post_log', sx * 39, 13 + 52, 182, 12, 104, 12);
      V.add('log', 0, 111, 182, 12, 104, 12, 0, 0, PI / 2);
      bell = new THREE.Group(); bell.position.set(0, 104, 182);
      const gold = new THREE.MeshLambertMaterial({ color: '#e8c040' }), dark = new THREE.MeshLambertMaterial({ color: '#a8801c' });
      for (const [w, h, y, m] of [[8, 4, -4, dark], [14, 14, -13, gold], [18, 4, -21, gold], [16, 2, -16, dark]]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), m); p.position.y = y; p.castShadow = true; bell.add(p);
      }
      g.add(bell);
      tick.push(clock => { const t = clock % 14; bell.rotation.x = t < 4 ? Math.sin(t * 6) * 0.45 * (1 - t / 4) : 0; });
    }
    // The pond: water a block down inside its meadow rim, lily pads, sugar cane at the corners.
    for (let x = -104; x < 104; x += B) for (let z = 442; z < 520; z += B) {
      V.add('f_water', x + 13, 20, z + 13, B, 1, B);
      if (hash(x, z) < 0.22) V.add('f_lily', x + 13, 20.6, z + 13, 18, 1, 18, 0, hash(z, x) * 6, 0, 0.9);
    }
    for (const [x, z] of [[-130, 455], [-130, 481], [130, 507], [117, 416], [-91, 403]]) for (let k = 0; k < 2; k++) V.add('x_cane', x, 26 + 13 + k * B, z, B, B, B);
    // The farms: wheat on every farmland block (it sways), water in the channel.
    const wheat = [];
    for (const [x0, x1, z0, z1] of OW_FARMS) for (const sd of [-1, 1]) {
      const mid = z0 + B * Math.floor((z1 - z0) / B / 2);
      for (let x = x0 + B; x < x1 - B; x += B) for (let z = z0 + B; z < z1 - B; z += B) {
        const wx = sd > 0 ? x + 13 : -x - 13;
        if (z === mid) { V.add('f_water', wx, 1.2, z + 13, B, 1, B); continue; }
        wheat.push([wx, z + 13, hash(wx, z)]);
      }
    }
    {
      const A = atlas(), wm = new THREE.InstancedMesh(crossGeo('wheat', A), M.cut, wheat.length * 2), c = new THREE.Color();
      wheat.forEach(([x, z, v], i) => { for (const k of [0, 1]) wm.setColorAt(i * 2 + k, c.setRGB(0.85 + v * 0.15, 0.85 + v * 0.15, 0.8)); });
      wm.castShadow = true; wm.receiveShadow = true; wm.frustumCulled = false; g.add(wm);
      tick.push(clock => {
        wheat.forEach(([x, z, v], i) => {
          const sway = Math.sin(clock * 1.6 + x * 0.013 + z * 0.02) * 0.09;
          for (const k of [0, 1]) setI(wm, i * 2 + k, x + (k ? 6 : -6) * (v - 0.5), 11, z + (k ? -5 : 5), B * 0.9, 22 + v * 4, B * 0.9, sway, k * 0.8, sway * 0.6);
        });
        wm.instanceMatrix.needsUpdate = true;
      });
    }
    // Lamp posts round the square and along the street: fence posts with a lantern.
    const lanterns = [];
    for (const [x, z] of [[-91, 221], [91, 221], [-91, 351], [91, 351], [-325, 325], [325, 325], [-585, 325], [585, 325]]) {
      V.add('post', x, 26, z, 6, 52, 6);
      K.add('box', x, 58, z, 9, 11, 9, '#2c2c30');
      lanterns.push([x, 58, z, 7, '#ffd27a', '#ffb050']);
    }
    // Flowers and grass on the open ground (not on paths, farms or anything built).
    const built = blocks.filter(b => !OW_KINDS[b[5]]);
    const flowers = ['x_poppy', 'x_dandelion', 'x_cornflower', 'x_oxeye'];
    for (let iz = -20; iz < 36; iz++) for (let ix = -48; ix < 48; ix++) {
      const v = hash(ix * 3.1, iz * 1.7);
      if (v > 0.2) continue;
      const x = ix * B + 13, z = iz * B + 13;
      if (Math.abs(x) < 832 && z > -182 && z < 650 && owCell(ix, iz) !== 'grass_top') continue;
      if (built.some(b => x > b[0] - 8 && x < b[1] + 8 && z > b[2] - 8 && z < b[3] + 8)) continue;
      const y = topY(x, z), o = HF.get(ix, iz);
      if (o && o.h >= 12) continue;
      const type = v < 0.05 ? flowers[Math.floor(hash(iz, ix) * 4)] : 'x_grass';
      V.add(type, x + (hash(ix, 5) - 0.5) * 10, y + (type === 'x_grass' ? 9 : 10), z + (hash(5, iz) - 0.5) * 10, B * 0.8, type === 'x_grass' ? 18 : 20, B * 0.8, 0, hash(ix, iz) * 3, 0);
    }

    // Banners by each big house: red on the west, blue on the east, with a creeper face; they flap.
    const creeperFace = col => x => { x.fillStyle = col; for (const [a, b, w, h] of [[4, 8, 4, 4], [12, 8, 4, 4], [8, 12, 4, 6], [6, 14, 2, 6], [12, 14, 2, 6]]) x.fillRect(a, b, w, h); x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, 36, 20, 4); };
    const redB = bannerTex(api, '#b02e26', creeperFace('#1d1d21')), blueB = bannerTex(api, '#3c44aa', creeperFace('#f9fffe'));
    const bl = [];
    for (const sd of [-1, 1]) {
      const x = sd * 325, z = 247;
      V.add('post', x, 52, z, 6, 104, 6); V.add('post', x + sd * 10, 101, z, 22, 4, 4);
      bl.push({ x: x + sd * 12, y: 99, z, w: 18, h: 40, tex: sd < 0 ? redB : blueB, ph: sd, ry: 0 });
    }
    banners(g, tick, bl);

    // Torches by the doors and lanterns on the posts flicker; two warm lights in the village square.
    flames(g, tick, torches.concat(lanterns));
    for (const [x, z] of [[-91, 286], [91, 286]]) {
      const l = new THREE.PointLight('#ffb766', 0.8, 300, 1.6); l.position.set(x, 64, z); g.add(l);
      tick.push(clock => { l.intensity = 0.75 + Math.sin(clock * 9 + x) * 0.08 + Math.sin(clock * 23) * 0.04; });
    }
    // Chimney smoke: square puffs drifting up and away.
    {
      const per = 7, sm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: '#d8d4d0', transparent: true, opacity: 0.5, depthWrite: false }), chimneys.length * per);
      g.add(sm); sm.frustumCulled = false;
      tick.push(clock => {
        chimneys.forEach(([x, y, z], i) => {
          for (let k = 0; k < per; k++) {
            const ph = (clock * 0.25 + k / per + i * 0.3) % 1, s = 6 + ph * 16;
            setI(sm, i * per + k, x + ph * 40 + Math.sin(k * 2.1) * 4, y + 10 + ph * 140, z - ph * 20, s, s, s, 0, k, 0);
          }
        });
        sm.instanceMatrix.needsUpdate = true;
      });
    }

    // ---- dusk: the square sun going down behind the hills, square clouds drifting over ----
    squareSun(g, tick, { pos: [-1900, 1250, -6500], size: 620, color: '#ffd88a', inner: '#fff2c0', halos: [[1.5, '#ff9a4a', 0.35], [2.3, '#ff7a3a', 0.18], [3.4, '#d0502a', 0.1]], sink: 250 });
    squareSun(g, tick, { pos: [3600, 1500, -4800], size: 300, color: '#e8eef8', inner: '#c8d0e0', halos: [[1.6, '#9aaad0', 0.12]] });   // the moon rising
    squareClouds(g, tick, { cell: 130, nx: 56, nz: 64, seed: 4, cut: 0.72, y: 1250, z0: -6500, thick: 40, color: '#ffd2c2', emissive: '#6a3a40', opacity: 0.88, speed: 14 });

    // ---- mobs at dusk, out of the trees; animals in pens; villagers and the iron golem ----
    const gy = (x, z) => topY(x, z);
    const mobs = [];
    const W = (kind, way, v, o) => mobs.push(walker(kind, way, v, gy, o || {}));
    W('zombie', [[-520, -150], [-300, -175], [-120, -140]], 9, { ph: 0, pause: 2 });
    W('zombie', [[420, -160], [640, -120], [560, -230]], 8, { ph: 1.3, pause: 3 });
    W('zombie', [[-980, 120], [-1040, 340], [-940, 500]], 8, { ph: 2.1, pause: 2 });
    W('zombie', [[1000, 420], [960, 200], [1080, 60]], 9, { ph: 3.3, pause: 2 });
    W('skeleton', [[150, -200], [330, -230]], 10, { ph: 0.6, pause: 4, extra: (st, clock, mv) => { st.arm = mv ? 0 : -PI / 2; } });
    W('skeleton', [[-900, -80], [-1100, -20]], 10, { ph: 2.4, pause: 4, extra: (st, clock, mv) => { st.arm = mv ? 0 : -PI / 2; } });
    W('creeper', [[-660, -260], [-760, -180]], 6, { ph: 1.1, pause: 5, extra: (st, clock) => { const t = (clock + 3) % 11; st.flash = t > 9 && Math.floor(t * 8) % 2 === 0; st.scale = t > 9 ? 1 + (t - 9) * 0.08 : 1; } });
    W('creeper', [[920, -120], [1000, -40]], 6, { ph: 2.7, pause: 5, extra: (st, clock) => { const t = (clock + 8) % 13; st.flash = t > 11 && Math.floor(t * 8) % 2 === 0; st.scale = t > 11 ? 1 + (t - 11) * 0.08 : 1; } });
    W('spider', [[-260, -300], [-60, -330], [-180, -260]], 14, { ph: 0.3, pause: 1, stride: 12 });
    W('spider', [[1150, 300], [1250, 120]], 14, { ph: 1.9, pause: 2, stride: 12 });
    W('enderman', [[0, -520], [260, -560]], 7, { ph: 0.8, pause: 6, arg: '#5f9a3c' });
    // Sheep and cows in a fenced pen off the west end, chickens off the east end.
    const pen = (cx, cz, w, d) => {
      for (let x = cx - w / 2; x <= cx + w / 2; x += B) for (const z of [cz - d / 2, cz + d / 2]) V.add('post', x, gy(x, z) + 16, z, 6, 32, 6);
      for (let z = cz - d / 2; z <= cz + d / 2; z += B) for (const x of [cx - w / 2, cx + w / 2]) V.add('post', x, gy(x, z) + 16, z, 6, 32, 6);
      for (const z of [cz - d / 2, cz + d / 2]) V.add('post', cx, gy(cx, z) + 22, z, w, 4, 4);
      for (const x of [cx - w / 2, cx + w / 2]) V.add('post', x, gy(x, cz) + 22, cz, 4, 4, d);
    };
    pen(-1000, 640, 208, 156); pen(1000, 640, 182, 130);
    W('sheep', [[-1060, 600], [-960, 660]], 5, { ph: 0.2, pause: 4, arg: '#eeeeee' });
    W('sheep', [[-940, 600], [-1040, 680]], 5, { ph: 1.4, pause: 5, arg: '#f2f2f2' });
    W('sheep', [[-1000, 690], [-1060, 640]], 5, { ph: 2.2, pause: 4, arg: '#3a3a3e' });
    W('cow', [[-950, 690], [-1020, 600]], 4, { ph: 0.9, pause: 6 });
    W('chicken', [[960, 600], [1040, 660]], 9, { ph: 0.5, pause: 3, stride: 14 });
    W('chicken', [[1030, 610], [970, 680]], 9, { ph: 1.7, pause: 2, stride: 14 });
    W('chicken', [[1000, 680], [940, 620]], 9, { ph: 2.9, pause: 3, stride: 14 });
    // Villagers hurrying home along the back, and the iron golem on watch by the bell.
    W('villager', [[-200, 40], [-60, 60]], 10, { ph: 0.4, pause: 3, arg: '#7a5a3a' });
    W('villager', [[200, 50], [80, 30]], 10, { ph: 2.2, pause: 3, arg: '#3a6a3a' });
    W('golem', [[-120, -10], [120, -10]], 5, { ph: 0, pause: 6, stride: 3 });
    critters(g, tick, mobs, true);

    V.flush(g, M);
    // Moving water.
    tick.push(clock => { M.waterTex.offset.set((clock * 0.03) % 1, (clock * 0.11) % 1); });
  };
  GROUND_PAINT.mc_grass = (x, w, h, r) => {
    for (let j = 0; j < h; j += 4) for (let i = 0; i < w; i += 4) { x.fillStyle = pick(GRASS, r, GRASS_W); x.fillRect(i, j, 4, 4); }
  };

  // ---------- more helpers: drifting motes, rising (or dripping) sparks, more mobs ----------
  // Square motes drifting through a box (spores, ash, void dust): vy > 0 rises, < 0 falls.
  function motes(g, tick, n, box, color, size, vy, seed, extra) {
    const r = seeded(seed), base = new Float32Array(n * 3), pos = new Float32Array(n * 3), H = box[3] - box[2];
    for (let i = 0; i < n; i++) { base[i * 3] = box[0] + r() * (box[1] - box[0]); base[i * 3 + 1] = r() * H; base[i * 3 + 2] = box[4] + r() * (box[5] - box[4]); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial(Object.assign({ color, size, transparent: true, opacity: 0.85, depthWrite: false }, extra)));
    pts.frustumCulled = false; g.add(pts);
    tick.push(clock => {
      for (let i = 0; i < n; i++) {
        const y = base[i * 3 + 1] + clock * vy * (0.6 + (i % 7) / 10);
        pos[i * 3] = base[i * 3] + Math.sin(clock * 0.5 + i) * 20;
        pos[i * 3 + 1] = box[2] + ((y % H) + H) % H;
        pos[i * 3 + 2] = base[i * 3 + 2] + Math.cos(clock * 0.4 + i * 1.3) * 20;
      }
      geo.attributes.position.needsUpdate = true;
    });
  }
  // Little glowing cubes rising from (or dripping off) each source: o = { color, size, dist, period, per, spread, down }.
  function risers(g, tick, src, o) {
    if (!src.length) return;
    const per = o.per || 3, m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: o.color }), src.length * per);
    m.frustumCulled = false; g.add(m);
    tick.push(clock => {
      src.forEach(([x, y, z, d], i) => {
        for (let k = 0; k < per; k++) {
          const t = (clock / o.period + k / per + hash(i, k)) % 1, s = o.size * (1 - t * 0.6), dist = d || o.dist;
          setI(m, i * per + k, x + (hash(i * 3, k) - 0.5) * o.spread, y + (o.down ? -t * t : t) * dist, z + (hash(k, i * 3) - 0.5) * o.spread, s, s, s, 0, t * 3, 0);
        }
      });
      m.instanceMatrix.needsUpdate = true;
    });
  }
  const recolor = (def, map) => { for (const p of def.parts) if (map[p[3]]) p[3] = map[p[3]]; for (const e of def.eyes || []) if (map[e[3]]) e[3] = map[e[3]]; return def; };
  Object.assign(MOB, {
    zpiglin: () => ({
      parts: [
        [4 * PX, 12 * PX, 4 * PX, '#6b4a2a', -2 * PX, 12 * PX, 0, 1, 0, -6 * PX, 0], [4 * PX, 12 * PX, 4 * PX, '#e3a0a0', 2 * PX, 12 * PX, 0, -1, 0, -6 * PX, 0],
        [8 * PX, 12 * PX, 4 * PX, '#d89090', 0, 18 * PX, 0, 0], [4 * PX, 5 * PX, 4.4 * PX, '#6e8a4a', -1.5 * PX, 20 * PX, 0, 0], [8 * PX, 3 * PX, 4.4 * PX, '#6b4a2a', 0, 13.5 * PX, 0, 0],
        [4 * PX, 12 * PX, 4 * PX, '#e3a0a0', -6 * PX, 22 * PX, 0, 2, 0, -5 * PX, 0], [4 * PX, 12 * PX, 4 * PX, '#e3a0a0', 6 * PX, 22 * PX, 0, 5, 0, -5 * PX, 0],
        [1 * PX, 13 * PX, 1.5 * PX, '#f4d040', 6 * PX, 22 * PX, 0, 5, 0, -15 * PX, 1.5 * PX],
        [10 * PX, 8 * PX, 8 * PX, '#e8a8a8', 0, 28 * PX, 0, 3], [4 * PX, 3 * PX, 1.5 * PX, '#f2baba', 0, 26.5 * PX, 4.6 * PX, 3],
        [1 * PX, 5 * PX, 3 * PX, '#d08888', -5.5 * PX, 29 * PX, 0, 3], [1 * PX, 5 * PX, 3 * PX, '#d08888', 5.5 * PX, 29 * PX, 0, 3],
        [4 * PX, 4 * PX, 1 * PX, '#c8d0b8', 2.5 * PX, 30 * PX, 4.2 * PX, 3],
      ],
      eyes: [[1.5 * PX, 1.5 * PX, 0.4 * PX, '#2a1a1a', -2.5 * PX, 29 * PX, 4.1 * PX, 3], [1.5 * PX, 1.5 * PX, 0.4 * PX, '#2a1a1a', 2.5 * PX, 29 * PX, 4.1 * PX, 3]],
    }),
    hoglin: () => {
      const parts = [];
      for (const [sx, sz, l] of [[-1, -1, 1], [1, -1, -1], [-1, 1, -1], [1, 1, 1]]) parts.push([6 * PX, 12 * PX, 6 * PX, '#a86e50', sx * 5 * PX, 12 * PX, sz * 8 * PX, l, 0, -6 * PX, 0]);
      parts.push([16 * PX, 14 * PX, 26 * PX, '#c58a6a', 0, 19 * PX, 0, 0], [4 * PX, 7 * PX, 22 * PX, '#8e5a3a', 0, 28 * PX, -1 * PX, 0],
        [14 * PX, 10 * PX, 14 * PX, '#bd7f60', 0, 17 * PX, 18 * PX, 3], [10 * PX, 6 * PX, 2 * PX, '#d89a80', 0, 14 * PX, 25.5 * PX, 3],
        [2 * PX, 7 * PX, 2 * PX, '#f0ece0', -5 * PX, 18 * PX, 25 * PX, 3], [2 * PX, 7 * PX, 2 * PX, '#f0ece0', 5 * PX, 18 * PX, 25 * PX, 3],
        [5 * PX, 1 * PX, 4 * PX, '#a86e50', -9 * PX, 21 * PX, 13 * PX, 3], [5 * PX, 1 * PX, 4 * PX, '#a86e50', 9 * PX, 21 * PX, 13 * PX, 3]);
      return { parts };
    },
    strider: () => ({
      parts: [
        [4 * PX, 16 * PX, 4 * PX, '#5a3434', -4 * PX, 16 * PX, 0, 1, 0, -8 * PX, 0], [4 * PX, 16 * PX, 4 * PX, '#5a3434', 4 * PX, 16 * PX, 0, -1, 0, -8 * PX, 0],
        [16 * PX, 14 * PX, 16 * PX, '#a8403f', 0, 23 * PX, 0, 3], [8 * PX, 1 * PX, 0.4 * PX, '#3a1a1a', 0, 20 * PX, 8.1 * PX, 3],
        [1 * PX, 8 * PX, 1 * PX, '#4a2a2a', -5 * PX, 33 * PX, -3 * PX, 3], [1 * PX, 9 * PX, 1 * PX, '#4a2a2a', -1 * PX, 34 * PX, 3 * PX, 3],
        [1 * PX, 7 * PX, 1 * PX, '#4a2a2a', 3 * PX, 33 * PX, -4 * PX, 3], [1 * PX, 8 * PX, 1 * PX, '#4a2a2a', 6 * PX, 32 * PX, 2 * PX, 3],
      ],
      eyes: [[2 * PX, 2 * PX, 0.4 * PX, '#1a0a0a', -3 * PX, 25 * PX, 8.1 * PX, 3], [2 * PX, 2 * PX, 0.4 * PX, '#1a0a0a', 3 * PX, 25 * PX, 8.1 * PX, 3]],
    }),
    wither: () => recolor(MOB.skeleton(), { '#bdbdbd': '#2c2c2e', '#b0b0b0': '#262628', '#c4c4c4': '#313134', '#8a8a8a': '#1c1c1e', '#d0d0d0': '#343437', '#6b4a2a': '#8a8a8a', '#1a1a1a': '#050505' }),
    ghast: () => {
      const parts = [[16 * PX, 16 * PX, 16 * PX, '#f2f2f2', 0, 17 * PX, 0, 0]];
      for (const tx of [-5, 0, 5]) for (const tz of [-5, 0, 5]) {
        const len = 7 + Math.floor(hash(tx * 1.3, tz * 0.7) * 7);
        parts.push([2 * PX, len * PX, 2 * PX, '#e2e2e2', tx * PX, 9.5 * PX, tz * PX, (tx + tz) % 2 ? 1 : -1, 0, -len / 2 * PX, 0]);
      }
      parts.push([4 * PX, 1 * PX, 0.4 * PX, '#8a8a8a', -4 * PX, 20 * PX, 8.1 * PX, 0], [4 * PX, 1 * PX, 0.4 * PX, '#8a8a8a', 4 * PX, 20 * PX, 8.1 * PX, 0],
        [4 * PX, 2 * PX, 0.4 * PX, '#6a6a6a', 0, 13 * PX, 8.1 * PX, 0], [1 * PX, 3 * PX, 0.4 * PX, '#b8b8b8', -5 * PX, 17 * PX, 8.1 * PX, 0], [1 * PX, 3 * PX, 0.4 * PX, '#b8b8b8', 5 * PX, 17 * PX, 8.1 * PX, 0]);
      return {
        parts,
        eyes: [[3 * PX, 3 * PX, 0.5 * PX, '#ff3020', -4 * PX, 19.5 * PX, 8.2 * PX, 0], [3 * PX, 3 * PX, 0.5 * PX, '#ff3020', 4 * PX, 19.5 * PX, 8.2 * PX, 0], [6 * PX, 4 * PX, 0.5 * PX, '#2a0606', 0, 13 * PX, 8.2 * PX, 0]],
      };
    },
    magmacube: () => ({
      parts: [0, 1, 2, 3].map(k => [16 * PX, 3 * PX, 16 * PX, k % 2 ? '#4a120a' : '#3a0e08', 0, (1.5 + k * 4) * PX, 0, 0]),
      eyes: [[13 * PX, 15 * PX, 13 * PX, '#ff8a20', 0, 7.5 * PX, 0, 0], [3 * PX, 2 * PX, 0.5 * PX, '#ffd040', -3 * PX, 10 * PX, 8.2 * PX, 0], [3 * PX, 2 * PX, 0.5 * PX, '#ffd040', 3 * PX, 10 * PX, 8.2 * PX, 0]],
    }),
  });
  // Blazes: a glowing head with three rings of rods spinning round underneath. list: [cx, cy, cz, r, speed, ph].
  function blazes(g, tick, list) {
    const box = new THREE.BoxGeometry(1, 1, 1), n = list.length, s = 1.3;
    const heads = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({ color: '#f0b830', emissive: '#7a4a00' }), n);
    const rods = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ color: '#ffcc40' }), n * 12);
    const eyes = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ color: '#3a1800' }), n * 2);
    for (const m of [heads, rods, eyes]) { m.frustumCulled = false; g.add(m); }
    const smoke = [];
    tick.push(clock => {
      list.forEach(([cx, cy, cz, r, sp, ph], i) => {
        const a = clock * sp + ph, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, y = cy + Math.sin(clock * 1.4 + ph) * 16;
        const yaw = Math.atan2(-x, FIELD_Z / 2 - z), cY = Math.cos(yaw), sY = Math.sin(yaw);
        setI(heads, i, x, y, z, 8 * PX * s, 8 * PX * s, 8 * PX * s, 0, yaw, 0);
        for (const sd of [-1, 1]) setI(eyes, i * 2 + (sd > 0 ? 1 : 0), x + cY * sd * 2 * PX * s + sY * 4.1 * PX * s, y + 0.5 * PX * s, z - sY * sd * 2 * PX * s + cY * 4.1 * PX * s, 2 * PX * s, 1.2 * PX * s, 0.4, 0, yaw, 0);
        for (let j = 0; j < 3; j++) for (let k = 0; k < 4; k++) {
          const rr = (8 - j * 1.5) * PX * s, ang = clock * (1.8 - j * 0.5) * (j % 2 ? -1 : 1) + k * PI / 2 + j * 0.7;
          setI(rods, i * 12 + j * 4 + k, x + Math.cos(ang) * rr, y - (6 + j * 7) * PX * s + Math.sin(clock * 3 + k + j) * 2, z + Math.sin(ang) * rr, 2 * PX * s, 8 * PX * s, 2 * PX * s, 0, -ang, 0);
        }
      });
      heads.instanceMatrix.needsUpdate = true; rods.instanceMatrix.needsUpdate = true; eyes.instanceMatrix.needsUpdate = true;
    });
  }
  // Lava (or anything) pouring down a cliff face: planes with a texture scrolling down. list: [x, z, top, bottom, width].
  function falls(g, tick, list, canvas) {
    if (!list.length) return null;
    const tex = pixelTex(canvas, true), mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
    for (const [x, z, top, bot, w] of list) {
      const H = top - bot, geo = new THREE.PlaneGeometry(w, H), uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / (2 * B), uv.getY(i) * H / (2 * B));
      const m = new THREE.Mesh(geo, mat); m.position.set(x, (top + bot) / 2, z); g.add(m);
    }
    tick.push(clock => { tex.offset.y = (clock * 0.35) % 1; });
    return tex;
  }

  // =====================================================================================================
  // ---------- the Nether ----------
  // =====================================================================================================
  const mir = ix => (ix < 0 ? -ix - 1 : ix);   // the mirror twin's cell index
  // The visible land: the field's shelf, a strip behind the terraces, the cliffs beyond the lava lake behind that, and
  // the hills off each end. Everything else is the lava sea, two blocks down.
  function neLand(ix, iz) {
    if (ix < -64 || ix >= 64 || iz < -46 || iz >= 40) return false;
    const ax = mir(ix), n = vnoise(ax / 4, iz / 4, 21), n2 = vnoise(ax / 7, iz / 7, 23);
    const front = ax < 31 ? 24 + (hash(ax >> 1, 7) < 0.5 ? 1 : 0) : 25 - Math.round((ax - 30) * 0.7 + n * 3);
    if (iz >= front) return false;
    const near = -8 - Math.round(n * 2), far = -19 + Math.round(n2 * 2), wide = 34 + Math.round(n * 8);
    return !(iz <= near && iz >= far && ax < wide);
  }
  // Cells whose centre is inside one of the burning pools (grown a little), drawn as lava blocks.
  function poolSet(pools, grow) {
    const S = new Set();
    for (const [px, pz, r] of pools) {
      const R = r + grow;
      for (let ix = Math.floor((px - R) / B) - 1; ix <= Math.floor((px + R) / B) + 1; ix++) for (let iz = Math.floor((pz - R) / B) - 1; iz <= Math.floor((pz + R) / B) + 1; iz++) {
        const cx = ix * B + 13, cz = iz * B + 13;
        if ((cx - px) ** 2 + (cz - pz) ** 2 < R * R) S.add(key(ix, iz));
      }
    }
    return S;
  }
  // The field's tiles: netherrack, crusts of magma and blackstone round the lava, soul sand at the front corners, the
  // ruined portal's blackstone, basalt round the basalt column, nylium creeping in from the ends.
  const neCellFn = LAVA => (ix, iz) => {
    if (!neLand(ix, iz)) return null;
    if (LAVA.has(key(ix, iz))) return 'lava';
    const z = iz * B, mi = mir(ix), ax = mi * B, v = hash(mi * 1.37, iz * 2.11);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (LAVA.has(key(ix + dx, iz + dz))) return v < 0.4 ? 'magma' : v < 0.8 ? 'blackstone' : 'netherrack';
    if (ax >= 416 && ax < 624 && z >= 416 && z < 546) return v < 0.22 ? 'soul_soil' : 'soul_sand';
    if (ax >= 390 && ax < 650 && z >= 390 && z < 572 && v < 0.55) return 'soul_soil';
    if (ax < 130 && z >= -26 && z < 104 && v < 0.55) return ['blackstone', 'nether_gold', 'magma', 'blackstone', 'netherrack', 'gilded'][Math.floor(v * 10.9)];
    if ((ax - 468) ** 2 + (z - 130) ** 2 < 80 * 80 && v < 0.65) return v < 0.35 ? 'basalt_top' : 'blackstone';
    if ((ax - 540) / 200 + (vnoise(mi / 3, iz / 3, 5) - 0.5) * 1.2 > 0.45 && z < 400) return ix < 0 ? 'crimson_top' : 'warped_top';
    if (v < 0.015) return 'nether_quartz';
    if (v < 0.03) return 'nether_gold';
    if (v > 0.985) return 'soul_soil';
    return 'netherrack';
  };
  const NE_KINDS = { mc_crimson: 1, mc_warped: 1 };

  DISTRICT_PROPS.mc_nether = (K, g, L, env, rnd, tick, api) => {
    const M = materials(), V = vox();
    const LAVA = poolSet(env.pools || [], 5);
    for (const ix of [-1, 0]) for (let iz = 9; iz < 12; iz++) LAVA.add(key(ix, iz));      // the river runs on under the bridge
    fieldPlane(g, neCellFn(LAVA));
    const sea = groundSkin(g, 'lava', { y: -52 });
    // The world's round lava pools give way to block lava.
    for (const o of g.children) if (o.isMesh && o.geometry && /^(Circle|Ring)/.test(o.geometry.type)) o.visible = false;

    // ---- the land ----
    const HF = heightField();
    HF.fromBlocks(env.blocks, NE_KINDS);
    const physH = (ix, iz) => HF.h(ix, iz);
    const edgeBack = ix => physH(Math.max(-31, Math.min(30, ix)), -3);
    const edgeSide = (ix, iz) => physH(ix < 0 ? -31 : 30, Math.max(-3, Math.min(23, iz)));
    const LH = new Map();
    for (let iz = -46; iz < 40; iz++) for (let ix = -64; ix < 64; ix++) {
      if (!neLand(ix, iz)) continue;
      let h;
      if (ix >= -31 && ix < 31 && iz >= -3 && iz < 24) h = physH(ix, iz);
      else {
        const ax = mir(ix), n = vnoise(ax / 6, iz / 6, 3), n2 = vnoise(ax / 15, iz / 15, 8);
        if (iz >= 24 && ax < 31) h = 0;                                                             // the field's front edge
        else if (iz < -3 && iz > -12 && ax < 42) h = edgeBack(ix) + (n > 0.62 ? 1 : 0);            // the strip behind the terraces
        else if (iz < -3) {                                                                         // the cliffs beyond the lake
          h = Math.round(3 + (-4 - iz) * 0.5 + (n - 0.5) * 5 + n2 * 3);
          if (ax >= 31) h = Math.max(h, Math.round(2 + n * 3 + (ax - 31) / 5));
        } else {                                                                                    // the hills off each end
          const d = ax - 31;
          h = Math.max(edgeSide(ix, iz) - Math.floor(d / 2), Math.round((n * 3 + n2 * 2 - 1.2) * Math.min(1, d / 5)));
        }
        h = Math.max(0, Math.min(22, h));
      }
      LH.set(key(ix, iz), h);
    }
    const nyl = ix => (ix < 0 ? 'crimson' : 'warped');
    const surf = (ix, iz) => {
      const ax = mir(ix), n = vnoise(ax / 5, iz / 5, 41);
      if (ax < 31 && iz >= -12) return nyl(ix);
      if (iz >= -3) return iz > 10 && n < 0.45 ? (n < 0.2 ? 'soul_soil' : 'soul_sand') : n > 0.3 ? nyl(ix) : 'netherrack';
      if (ax >= 42) return n > 0.4 ? nyl(ix) : n < 0.18 ? 'soul_sand' : 'netherrack';
      return n > 0.62 ? nyl(ix) : n < 0.2 ? 'soul_sand' : 'netherrack';
    };
    const deep = (ix, Lv, iz) => { const v = hash(mir(ix) * 0.91 + Lv * 7.3, iz * 1.37); return v < 0.03 ? 'nether_gold' : v < 0.06 ? 'nether_quartz' : v < 0.075 ? 'magma' : 'netherrack'; };
    const inPlane = (ix, iz) => ix >= -32 && ix < 32 && iz >= -7 && iz < 25;
    const groundAt = (ix, iz) => { const h = LH.get(key(ix, iz)); return h === undefined ? -2 : h; };
    for (const [k, h] of LH) {
      const ix = Math.floor(k / 4096) - 1024, iz = (k % 4096) - 1024;
      let lo = h - 1;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) lo = Math.min(lo, groundAt(ix + dx, iz + dz));
      lo = Math.max(lo, -2);
      const flat = h === 0 && inPlane(ix, iz);
      for (let Lv = h - 1; Lv >= lo; Lv--) {
        const d = h - 1 - Lv;
        V.cube(d === 0 && !flat ? surf(ix, iz) : d <= 2 && !flat ? 'netherrack' : deep(ix, Lv, iz), ix * B, Lv * B, iz * B);
      }
    }
    const topY = (x, z) => groundAt(Math.floor(x / B), Math.floor(z / B)) * B;

    // ---- the battlefield's blocks ----
    const crying = [], magmaTops = [], drawn = new Set();
    for (const b of env.blocks) {
      const [x0, x1, z0, z1, h, kind] = b;
      const each = fn => { for (let x = x0; x < x1 - 1; x += B) for (let z = z0; z < z1 - 1; z += B) fn(x, z); };
      const hv = (x, z) => hash(x * 0.37 + 3, z * 0.53);
      if (kind === 'mc_bridge') each((x, z) => {
        V.cube('nbrick', x, B, z);                                                       // the deck
        const ci = Math.floor(x / B), mi = mir(ci), edge = z === z0 || z + B >= z1 - 1;
        if (ci === -1 || ci === 0) { V.add('nbrick', x + 13, 22, z + 13, B, 8, B); return; }   // the arch over the river
        if (mi % 3 === 1 || !edge) { V.cube('nbrick', x, 0, z); return; }                     // the piers, and the core
        V.add('nbrick', x + 13, 22, z + 13, B, 8, B);                                         // an arch, a block deep
      });
      else if (kind === 'mc_bridgestep') each((x, z) => {
        if (h >= B) V.cube('nbrick', x, 0, z);
        if (h % B) V.add('slab_nbrick', x + 13, Math.floor(h / B) * B + 6.5, z + 13, B, 13, B);
      });
      else if (kind === 'mc_portalbase') each((x, z) => { const v = hv(x, z); V.add(v < 0.45 ? 'slab_blackstone' : v < 0.7 ? 'slab_obsidian' : v < 0.85 ? 'slab_gilded' : 'slab_magma', x + 13, 6.5, z + 13, B, 13, B); });
      else if (kind === 'mc_obsidian' || kind === 'mc_obsidianbroken') {
        const n = Math.round((h - 13) / B);
        for (let k = 0; k < n; k++) {
          const t = hv(x0, k * 7) < 0.3 ? 'crying' : 'obsidian';
          V.cube(t, x0, 13 + k * B, z0);
          if (t === 'crying') crying.push([x0 + 13, 13 + k * B + 4, z0 + 27, 13 + k * B]);
        }
        if (kind === 'mc_obsidian') V.cube('obsidian', x0 + B, 13 + (n - 1) * B, z0);         // the stub of the fallen lintel
      }
      else if (kind === 'mc_crying') { V.cube('crying', x0, 0, z0); crying.push([x0 + 13, 4, z0 + 27, 4]); }
      else if (kind === 'mc_obsblock') V.cube('obsidian', x0, 0, z0);
      else if (kind === 'mc_goldblock') V.cube('gold', x0, 0, z0);
      else if (kind === 'mc_magma') { V.cube('magma', x0, 0, z0); magmaTops.push([x0 + 13, 26, z0 + 13]); }
      else if (kind === 'mc_glowstone') V.cube('glowstone', x0, h - B, z0);
      else if (kind === 'mc_nrpillar') { V.cube('netherrack', x0, 0, z0); V.cube('nether_quartz', x0, B, z0); V.cube('glowstone', x0, 2 * B, z0); }
      else if (kind === 'mc_basalt') { V.cube('basalt', x0, 0, z0); V.cube('basalt', x0, B, z0); }
      else if (kind === 'mc_magmamound') each((x, z) => { V.cube('magma', x, 0, z); magmaTops.push([x + 13, 26, z + 13]); });
      else if (kind === 'mc_blackstone') each((x, z) => V.cube(hv(Math.abs(x + 13), z) < 0.3 ? 'gilded' : 'blackstone', x, 0, z));
      else if (kind === 'mc_bone') each((x, z) => {
        const k = key(Math.floor(x / B), Math.floor(z / B));
        if (drawn.has(k)) return;
        drawn.add(k);
        const alongX = x1 - x0 > z1 - z0;
        V.add('bone', x + 13, 13, z + 13, B, B, B, alongX ? 0 : PI / 2, 0, alongX ? PI / 2 : 0);
      });
    }
    // Block lava in the river and the pools.
    for (const k of LAVA) V.add('f_lava', (Math.floor(k / 4096) - 1024) * B + 13, 0.6, ((k % 4096) - 1024) * B + 13, B, 1, B);
    for (const z of [195, 365]) {
      const l = new THREE.PointLight('#ff7a2a', 1.1, 260, 1.5); l.position.set(0, 34, z); g.add(l);
      tick.push(clock => { l.intensity = 1.0 + Math.sin(clock * 2.3 + z) * 0.12; });
    }

    // ---- crimson and warped forests: huge fungi on the nylium off each end and on the cliffs ----
    const vines = [], twist = [];
    const fungus = (x0, y0, z0, warped, s) => {
      const stem = warped ? 'wstem' : 'cstem', cap = warped ? 'wwart' : 'nwart', hgt = 5 + Math.floor(s * 4.99), R = hgt > 7 ? 3 : 2, top = y0 + hgt * B;
      for (let k = 0; k < hgt; k++) V.cube(stem, x0, y0 + k * B, z0);
      for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) {
        if (Math.abs(dx) === R && Math.abs(dz) === R) continue;
        const rim = Math.max(Math.abs(dx), Math.abs(dz)) === R, hv = hash(x0 + dx * 7, z0 + dz * 11);
        V.cube(hv < (warped ? 0.07 : 0.12) ? 'shroomlight' : cap, x0 + dx * B, top, z0 + dz * B, 0.85 + hv * 0.15);
        if (!rim) continue;
        const hang = 1 + (hv < 0.5 ? 1 : 0);
        for (let k = 1; k <= hang; k++) V.cube(cap, x0 + dx * B, top - k * B, z0 + dz * B, 0.8 + hv * 0.15);
        if (!warped && hv > 0.62) vines.push([x0 + dx * B + 13, top - hang * B, z0 + dz * B + 13, 1 + Math.floor(hv * 3.5)]);
      }
      for (let dx = 1 - R; dx < R; dx++) for (let dz = 1 - R; dz < R; dz++) if (hash(dx + x0, dz - z0) < 0.7) V.cube(cap, x0 + dx * B, top + B, z0 + dz * B, 0.85);
    };
    for (let bz = -46; bz < 40; bz += 5) for (let bx = -64; bx < 64; bx += 5) {
      const ix = bx + Math.floor(hash(bx, bz) * 5), iz = bz + Math.floor(hash(bz, bx) * 5), ax = mir(ix);
      if (ax < 34 && iz > -12) continue;                       // the field and the strip behind it
      if (iz > 20 && ax < 48) continue;                        // the near corners stay open
      if (iz >= -19 && iz <= -9 && ax < 56) continue;          // the fortress bridge
      const h = LH.get(key(ix, iz));
      if (h === undefined || h > 18) continue;
      const t = surf(ix, iz);
      if (t !== 'crimson' && t !== 'warped') continue;
      if (hash(ix * 1.3, iz * 0.9) > 0.62) continue;
      fungus(ix * B, h * B, iz * B, ix >= 0, hash(iz, ix));
    }
    // Weeping vines hang from the crimson caps; twisting vines and roots grow from the nylium.
    for (const [x, y, z, n] of vines) for (let k = 0; k < n; k++) V.add('x_weeping', x, y - 13 - k * B, z, B, B, B);
    for (const [k, h] of LH) {
      const ix = Math.floor(k / 4096) - 1024, iz = (k % 4096) - 1024, ax = mir(ix);
      if (ax < 31 && iz >= -3) continue;
      const t = surf(ix, iz), v = hash(ix * 2.7, iz * 3.1);
      if (t !== 'crimson' && t !== 'warped' || v > 0.3) continue;
      const x = ix * B + 13, z = iz * B + 13, y = h * B;
      if (t === 'warped' && v < 0.06) { for (let j = 0; j < 1 + Math.floor(v * 60); j++) V.add('x_twisting', x, y + 13 + j * B, z, B, B, B); continue; }
      V.add(v < 0.1 ? 'x_wart' : t === 'crimson' ? 'x_croots' : 'x_wroots', x, y + 10, z, B * 0.8, 20, B * 0.8, 0, v * 20, 0);
    }
    // Roots and the odd wart on the nylium inside the field's ends.
    for (let iz = -3; iz < 24; iz++) for (let ix = -31; ix < 31; ix++) {
      const ax = mir(ix) * B, v = hash(mir(ix) * 3.3, iz * 1.9);
      if (v > 0.12 || ax < 560 || iz * B > 400 || physH(ix, iz) > 0) continue;
      if (env.blocks.some(b => ix * B + 13 > b[0] && ix * B + 13 < b[1] && iz * B + 13 > b[2] && iz * B + 13 < b[3])) continue;
      if (neCellFn(LAVA)(ix, iz) !== (ix < 0 ? 'crimson_top' : 'warped_top')) continue;
      V.add(ix < 0 ? 'x_croots' : 'x_wroots', ix * B + 13, 10, iz * B + 13, B * 0.8, 20, B * 0.8, 0, v * 30, 0);
    }

    // ---- the nether fortress: a bridge on piers across the lava lake behind the field, a hall in the middle ----
    const DL = 5, FZ = -15, HALL = [-5, 5, -17, -10];
    for (let ix = -54; ix < 54; ix++) {
      let open = true;
      for (let iz = FZ; iz < FZ + 3; iz++) if (groundAt(ix, iz) > DL) open = false;
      if (!open) continue;
      const mi = mir(ix), pier = mi % 8 === 5, shoulder = mi % 8 === 4 || mi % 8 === 6, inHall = ix >= HALL[0] && ix < HALL[1];
      for (let iz = FZ; iz < FZ + 3; iz++) {
        const gl = groundAt(ix, iz);
        if (gl > DL) continue;
        V.cube('nbrick', ix * B, DL * B, iz * B);
        if (pier) for (let Lv = DL - 1; Lv >= gl; Lv--) V.cube('nbrick', ix * B, Lv * B, iz * B);
        else if (shoulder && gl < DL - 1) V.cube('nbrick', ix * B, (DL - 1) * B, iz * B);
      }
      if (inHall) continue;
      for (const ez of [FZ * B + 3, (FZ + 3) * B - 3]) {
        V.add('post_nbrick', ix * B + 13, (DL + 1) * B + 13, ez, 7, B, 7);
        V.add('post_nbrick', ix * B + 13, (DL + 1) * B + 18, ez, B, 5, 4);
      }
    }
    {
      const [hx0, hx1, hz0, hz1] = HALL;
      for (let ix = hx0; ix < hx1; ix++) for (let iz = hz0; iz < hz1; iz++) {
        const gl = groundAt(ix, iz);
        const wall = ix === hx0 || ix === hx1 - 1 || iz === hz0 || iz === hz1 - 1, corner = (ix === hx0 || ix === hx1 - 1) && (iz === hz0 || iz === hz1 - 1);
        if ((iz < FZ || iz >= FZ + 3) && gl <= DL) V.cube('nbrick', ix * B, DL * B, iz * B);
        if (corner || (wall && mir(ix) % 3 === 0 && iz === hz1 - 1)) for (let Lv = DL - 1; Lv >= gl; Lv--) V.cube('nbrick', ix * B, Lv * B, iz * B);
        if (!wall) continue;
        for (let Lv = DL + 1; Lv <= DL + 4; Lv++) {
          if (gl > Lv) continue;
          const front = iz === hz1 - 1;
          if (front && (ix === -1 || ix === 0) && Lv <= DL + 2) continue;                                   // the doorway
          if (front && !corner && Lv >= DL + 2 && Lv <= DL + 3 && mir(ix) % 2 === 0) {                     // windows with fence bars
            for (const dx of [5, 13, 21]) V.add('post_nbrick', ix * B + dx, Lv * B + 13, iz * B + 13, 4, B, 4);
            continue;
          }
          V.cube(Lv === DL + 4 ? 'nbrick_red' : 'nbrick', ix * B, Lv * B, iz * B);
        }
        if ((ix + iz) % 2 === 0 || corner) V.cube('nbrick', ix * B, (DL + 5) * B, iz * B);                  // battlements
      }
      K.add('box', (hx0 + hx1) / 2 * B, (DL + 3) * B, (hz0 + hz1) / 2 * B, (hx1 - hx0 - 2) * B + 2, 4 * B, (hz1 - hz0 - 2) * B + 2, '#1a0606');
      for (let ix = hx0 + 1; ix < hx1 - 1; ix++) for (let iz = hz0 + 1; iz < hz1 - 1; iz++) V.add('slab_nbrick', ix * B + 13, (DL + 4) * B + 19.5, iz * B + 13, B, 13, B);
      // A nether wart patch on soul sand by the hall.
      for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) {
        const ix = sd > 0 ? hx1 + 1 + k : hx0 - 2 - k;
        V.cube('soul_sand', ix * B, (DL + 1) * B - 20, (FZ + 1) * B);
        V.add('x_wart', ix * B + 13, (DL + 1) * B + 14, (FZ + 1) * B + 13, B * 0.9, 16, B * 0.9);
      }
    }

    // ---- lavafalls: down the cliffs into the lake, and off the hills at each end into the sea ----
    const fallList = [], splash = [];
    for (const ix of [-38, -19, 18, 37]) {
      for (let iz = -9; iz > -30; iz--) {
        const h = LH.get(key(ix, iz));
        if (h === undefined) continue;
        if (h >= 5) { fallList.push([ix * B + 13, (iz + 1) * B + 1.5, h * B, -52, B]); V.add('f_lava', ix * B + 13, h * B + 0.5, iz * B + 13, B, 1, B); splash.push([ix * B + 13, -50, (iz + 1) * B + 10]); }
        break;
      }
    }
    for (const ix of [-47, -41, 40, 46]) {
      for (let iz = 39; iz > 0; iz--) {
        const h = LH.get(key(ix, iz));
        if (h === undefined) continue;
        if (h >= 2) { fallList.push([ix * B + 13, (iz + 1) * B + 1.5, h * B, -52, B]); V.add('f_lava', ix * B + 13, h * B + 0.5, iz * B + 13, B, 1, B); splash.push([ix * B + 13, -50, (iz + 1) * B + 10]); }
        break;
      }
    }
    falls(g, tick, fallList, tileCanvas('lava', 2, false));
    // Low islets of netherrack, basalt and magma in the sea in front (none rise above the field).
    const pops = [];
    for (const [cx, cz, r0, top] of [[-460, 860, 2.2, -1], [520, 980, 2.6, -2], [-1100, 760, 3.2, -1], [1180, 820, 2.8, -1], [-40, 1240, 3.5, -2], [-760, 1180, 2.4, -2], [880, 1320, 3, -2]]) {
      const ci = Math.floor(cx / B), cj = Math.floor(cz / B);
      for (let di = -4; di <= 4; di++) for (let dj = -4; dj <= 4; dj++) {
        const d = Math.hypot(di, dj) + (hash(ci + di, cj + dj) - 0.5) * 1.4;
        if (d > r0) continue;
        const ix = ci + di, iz = cj + dj, tp = d < r0 * 0.45 ? top : top - 1, v = hash(ix * 0.7, iz * 1.9);
        for (let Lv = tp; Lv >= -2; Lv--) V.cube(Lv === tp ? (v < 0.25 ? 'magma' : v < 0.5 ? 'basalt' : v < 0.6 ? 'blackstone' : 'netherrack') : 'netherrack', ix * B, Lv * B, iz * B);
        if (d > r0 - 1.2 && v < 0.35) pops.push([ix * B + 13, -50, iz * B + 13]);
      }
    }
    // Lava pops along the shore.
    for (const [k] of LH) {
      const ix = Math.floor(k / 4096) - 1024, iz = (k % 4096) - 1024;
      if (hash(ix * 3.7, iz * 1.1) > 0.05) continue;
      for (const [dx, dz] of [[0, 1], [1, 0], [-1, 0]]) if (!LH.has(key(ix + dx, iz + dz))) { pops.push([(ix + dx) * B + 13, -50, (iz + dz) * B + 13]); break; }
    }
    // Far netherrack mountains in the haze.
    for (let i = 0; i < 16; i++) {
      const x = -4400 + i * 580 + hash(i, 11) * 300, z = -1900 - hash(i, 12) * 1500, w = 600 + hash(i, 13) * 800, h = 500 + hash(i, 14) * 900;
      for (let k = 0; k < 3; k++) V.add(k === 2 && hash(i, 15) < 0.4 ? 'glowstone' : 'netherrack', x + k * 40, h * (0.5 + k * 0.25) / 2, z, w * (1 - k * 0.3), h * (0.5 + k * 0.25), w * 0.8 * (1 - k * 0.3), 0, 0, 0, 0.75 - k * 0.1);
    }
    for (const sd of [-1, 1]) for (let i = 0; i < 5; i++) {
      const x = sd * (2000 + i * 420 + hash(i, sd + 20) * 200), z = -600 + i * 380, w = 400 + hash(i, sd + 21) * 300, h = 400 + hash(i, sd + 22) * 600;
      V.add('netherrack', x, h / 2 - 52, z, w, h, w, 0, 0, 0, 0.7);
    }

    // ---- fire: on netherrack behind the field and on the cliffs, soul fire on the soul sand ----
    const fires = [];
    for (const [k, h] of LH) {
      const ix = Math.floor(k / 4096) - 1024, iz = (k % 4096) - 1024, ax = mir(ix), v = hash(ix * 5.1, iz * 0.37);
      if ((ax < 33 && iz > -5) || (iz > 20 && ax < 48)) continue;
      const t = surf(ix, iz);
      if (t === 'netherrack' && v < 0.012) fires.push([ix * B + 13, h * B + 8, iz * B + 13, 18, '#ffd36a', '#ff7a1a']);
      if ((t === 'soul_sand' || t === 'soul_soil') && v < 0.035) fires.push([ix * B + 13, h * B + 8, iz * B + 13, 16, '#bff8ff', '#2ec4e0']);
    }
    for (const x of [-806 + 13, 793]) for (const z of [-117, -39]) fires.push([x, topY(x, z) + 8, z, 16, '#ffd36a', '#ff7a1a']);
    flames(g, tick, fires.concat(splash.map(([x, y, z]) => [x, y + 4, z, 20, '#ffe07a', '#ff8a2a'])));

    // ---- particles: crying obsidian weeps, magma bubbles, lava pops, spores and ash in the air ----
    risers(g, tick, crying.map(([x, y, z, d]) => [x, y, z, d]), { color: '#b040ff', size: 3, period: 1.9, per: 2, spread: 16, down: true });
    risers(g, tick, magmaTops, { color: '#ff9a30', size: 3.5, dist: 46, period: 2.4, per: 2, spread: 18 });
    risers(g, tick, [...LAVA].filter((k, i) => i % 3 === 0).map(k => [(Math.floor(k / 4096) - 1024) * B + 13, 2, ((k % 4096) - 1024) * B + 13]).concat(pops), { color: '#ffb040', size: 4, dist: 34, period: 1.6, per: 1, spread: 20 });
    motes(g, tick, 260, [-2000, -820, 0, 500, -1400, 700], '#ff5040', 5, 9, 31);
    motes(g, tick, 260, [820, 2000, 0, 500, -1400, 700], '#40ffd8', 5, 9, 32);
    motes(g, tick, 500, [-2200, 2200, 0, 700, -1400, 1300], '#bdb4b0', 4, -14, 33, { opacity: 0.6 });

    // ---- the mobs of the Nether ----
    const mobs = [], gy = (x, z) => topY(x, z), W = (kind, way, v, o) => mobs.push(walker(kind, way, v, o && o.gy || gy, o || {}));
    // Zombified piglins wandering the strip behind the terraces and the hills off each end.
    W('zpiglin', [[-640, -150], [-360, -175], [-500, -200]], 7, { ph: 0.2, pause: 3, extra: (st, c, mv) => { st.arm = mv ? 0 : -0.6; } });
    W('zpiglin', [[380, -160], [660, -140], [520, -200]], 7, { ph: 1.6, pause: 3, extra: (st, c, mv) => { st.arm = mv ? 0 : -0.6; } });
    W('zpiglin', [[-150, -190], [150, -210]], 6, { ph: 2.8, pause: 4 });
    W('zpiglin', [[-960, 100], [-1100, 320], [-1000, 420]], 7, { ph: 0.9, pause: 2 });
    W('zpiglin', [[980, 140], [1120, 300]], 7, { ph: 2.2, pause: 3 });
    // Hoglins in the crimson forest (west), endermen in the warped forest (east).
    W('hoglin', [[-1150, 40], [-1300, 250], [-1180, 380]], 6, { ph: 0.4, pause: 4 });
    W('hoglin', [[-1400, -200], [-1250, -40]], 6, { ph: 1.9, pause: 5 });
    W('enderman', [[1180, 60], [1320, 260]], 5, { ph: 0.7, pause: 6, arg: '#26937f' });
    W('enderman', [[1450, -160], [1300, -20]], 5, { ph: 2.5, pause: 7 });
    // Wither skeletons patrolling the fortress bridge.
    const deckY = () => (DL + 1) * B;
    W('wither', [[260, FZ * B + 39], [880, FZ * B + 39]], 8, { ph: 0.5, pause: 3, gy: deckY, scale: 1.2, extra: (st, c, mv) => { st.arm = mv ? 0 : -PI / 2; } });
    W('wither', [[-260, FZ * B + 39], [-880, FZ * B + 39]], 8, { ph: 2.0, pause: 3, gy: deckY, scale: 1.2, extra: (st, c, mv) => { st.arm = mv ? 0 : -PI / 2; } });
    // Striders walking on the lava: the sea in front of the field and the lake behind it.
    const seaY = () => -52;
    W('strider', [[-900, 760], [-380, 820]], 9, { ph: 0.3, pause: 2, gy: seaY, stride: 5 });
    W('strider', [[300, 860], [820, 780]], 9, { ph: 1.4, pause: 3, gy: seaY, stride: 5 });
    W('strider', [[-200, 1060], [260, 1000]], 8, { ph: 2.7, pause: 2, gy: seaY, stride: 5 });
    W('strider', [[-500, -300], [-200, -270]], 8, { ph: 0.8, pause: 3, gy: seaY, stride: 5 });
    W('strider', [[220, -280], [560, -300]], 8, { ph: 2.1, pause: 2, gy: seaY, stride: 5 });
    // Magma cubes hopping on the soul sand off the ends.
    for (const [x, z, ph] of [[-1000, 470, 0], [1010, 460, 1.3], [-880, 540, 2.2]]) {
      mobs.push(Object.assign(MOB.magmacube(), { ph, update(clock) {
        const t = (clock * 0.55 + ph) % 1, hop = t < 0.45 ? Math.sin(t / 0.45 * PI) : 0, k = Math.floor(clock * 0.55 + ph);
        const ox = Math.sin(k * 1.7 + ph) * 60, oz = Math.cos(k * 2.3 + ph) * 40;
        return { x: x + ox, y: topY(x + ox, z + oz) + hop * 70, z: z + oz, yaw: k * 1.1 + ph, swing: 0, scale: 1.6 * (1 + (t > 0.45 && t < 0.55 ? -0.15 : hop * 0.12)) };
      } }));
    }
    // Ghasts drifting high over the lake and the ends; now and then one opens its eyes and spits a fireball at the cliffs.
    const ghasts = [];
    for (const [cx, cy, cz, rx, rz, sp, ph, tx, tz] of [[-560, 340, -430, 170, 60, 0.11, 0, -980, -820], [620, 380, -520, 150, 70, -0.09, 2.3, 1060, -880], [-1300, 290, 180, 90, 150, 0.08, 4.1, -1560, -260], [1340, 320, 220, 120, 120, -0.1, 6.2, 1620, -180]]) {
      const gdef = MOB.ghast(), target = [tx, topY(tx, tz) + 10, tz];
      const at = clock => {
        const a = clock * sp + ph, x = cx + Math.cos(a) * rx, z = cz + Math.sin(a) * rz, y = cy + Math.sin(clock * 0.7 + ph) * 18, t = (clock + ph * 5) % 11;
        return { x, y, z, yaw: Math.atan2(target[0] - x, target[2] - z), swing: Math.sin(clock * 2.2 + ph) * 0.35, scale: 3.2, shut: !(t > 8.4 && t < 10.3) };
      };
      ghasts.push({ at, target, ph });
      mobs.push(Object.assign(gdef, { ph, update: at }));
    }
    critters(g, tick, mobs, true);
    blazes(g, tick, [[0, 330, -350, 150, 0.35, 0], [0, 360, -350, 190, -0.28, 2.1], [0, 300, -350, 120, 0.42, 4.2]]);
    {
      const n = ghasts.length, box = new THREE.BoxGeometry(1, 1, 1);
      const ball = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ color: '#ff9a2a' }), n * 2), boom = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ color: '#ffffff' }), n * 10);
      const c = new THREE.Color();
      for (let i = 0; i < n * 2; i++) ball.setColorAt(i, c.set(i % 2 ? '#ff5a10' : '#ffd060'));
      for (let i = 0; i < n * 10; i++) boom.setColorAt(i, c.set(['#fff0b0', '#ffb040', '#ff6a1a', '#8a8070', '#5a5048'][i % 5]));
      for (const m of [ball, boom]) { m.frustumCulled = false; g.add(m); }
      tick.push(clock => {
        ghasts.forEach(({ at, target, ph }, i) => {
          const s = (((clock + ph * 5) - 9.4) % 11 + 11) % 11, t0 = clock - s, st = at(t0);
          const from = [st.x + Math.sin(st.yaw) * 30, st.y + 13 * PX * 3.2, st.z + Math.cos(st.yaw) * 30];
          if (s < 2.6) {
            const f = s / 2.6, x = from[0] + (target[0] - from[0]) * f, y = from[1] + (target[1] - from[1]) * f + Math.sin(f * PI) * 60, z = from[2] + (target[2] - from[2]) * f;
            setI(ball, i * 2, x, y, z, 14, 14, 14, clock * 4, clock * 3, 0); setI(ball, i * 2 + 1, x, y, z, 9, 9, 9, -clock * 5, 0, clock * 2);
          } else { setI(ball, i * 2, 0, -999, 0, 0.01, 0.01, 0.01); setI(ball, i * 2 + 1, 0, -999, 0, 0.01, 0.01, 0.01); }
          const e = s - 2.6;
          for (let k = 0; k < 10; k++) {
            if (e < 0 || e > 1.1) { setI(boom, i * 10 + k, 0, -999, 0, 0.01, 0.01, 0.01); continue; }
            const a = k * 2.4, r = e * (40 + (k % 3) * 20), sz = (k % 5 < 3 ? 26 : 34) * (1 - e / 1.2);
            setI(boom, i * 10 + k, target[0] + Math.cos(a) * r, target[1] + e * (20 + k * 6), target[2] + Math.sin(a) * r, sz, sz, sz, a, a * 2, 0);
          }
        });
        ball.instanceMatrix.needsUpdate = true; boom.instanceMatrix.needsUpdate = true;
      });
    }

    V.flush(g, M);
    // Moving lava: the blocks, and the sea.
    tick.push(clock => {
      M.lavaTex.offset.set((clock * 0.02) % 1, (clock * 0.05) % 1);
      if (sea) sea.tex.offset.set((clock * 0.004) % 1, (clock * 0.012) % 1);
    });
  };
  GROUND_PAINT.mc_netherrack = (x, w, h, r) => {
    for (let j = 0; j < h; j += 4) for (let i = 0; i < w; i += 4) { x.fillStyle = pick(NRACK, r, NRACK_W); x.fillRect(i, j, 4, 4); }
  };

  // =====================================================================================================
  // ---------- the End ----------
  // =====================================================================================================
  const EN_KINDS = { mc_endstone: { top: 'endstone', fill: 'endstone', deep: 'endstone', base: 0 } };
  // End crystals: a magenta core turning inside two glassy frames, bobbing. Returns their live positions.
  function endCrystals(g, tick, list) {   // list: [x, y, z, size]
    const box = new THREE.BoxGeometry(1, 1, 1), n = list.length;
    const core = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ color: '#ff5ae8', fog: false }), n);
    const inner = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ color: '#f6dcff', transparent: true, opacity: 0.38, depthWrite: false, fog: false }), n);
    const outer = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ color: '#e6c8ff', transparent: true, opacity: 0.2, depthWrite: false, fog: false }), n);
    for (const m of [core, inner, outer]) { m.frustumCulled = false; g.add(m); }
    const live = list.map(c => [c[0], c[1], c[2]]);
    tick.push(clock => {
      list.forEach(([x, y, z, s], i) => {
        const yy = y + Math.sin(clock * 1.6 + i * 1.3) * 6 * s;
        live[i][1] = yy;
        setI(core, i, x, yy, z, 11 * s, 11 * s, 11 * s, clock * 1.9, clock * 2.3, 0.6);
        setI(inner, i, x, yy, z, 21 * s, 21 * s, 21 * s, -clock * 1.3 + 0.7, clock * 0.9, 0.785);
        setI(outer, i, x, yy, z, 31 * s, 31 * s, 31 * s, clock * 0.8, -clock * 1.1 + 0.3, 0.785);
      });
      core.instanceMatrix.needsUpdate = inner.instanceMatrix.needsUpdate = outer.instanceMatrix.needsUpdate = true;
    });
    return live;
  }
  // The Ender Dragon, in boxes: body, neck, head with a working jaw, a long spiked tail and two-part wings.
  function enderDragon(g, tick, path) {
    const BOX = new THREE.BoxGeometry(1, 1, 1), D = new THREE.Group();
    const mBody = new THREE.MeshLambertMaterial({ color: '#1f1d26' }), mDark = new THREE.MeshLambertMaterial({ color: '#141318' });
    const mWing = new THREE.MeshLambertMaterial({ color: '#2f2a3a', side: THREE.DoubleSide }), mBone = new THREE.MeshLambertMaterial({ color: '#3c3748' });
    const mSpike = new THREE.MeshLambertMaterial({ color: '#77727f' }), mEye = new THREE.MeshBasicMaterial({ color: '#e27aff', fog: false });
    const bx = (w, h, d, mat, x, y, z, parent) => { const m = new THREE.Mesh(BOX, mat); m.scale.set(w, h, d); m.position.set(x, y, z); (parent || D).add(m); return m; };
    bx(70, 56, 180, mBody, 0, 0, 0);
    for (const z of [-55, 0, 55]) bx(8, 22, 18, mSpike, 0, 38, z);
    for (const [x, z, h] of [[-30, -55, 52], [30, -55, 52], [-30, 60, 38], [30, 60, 38]]) bx(20, h, 24, mDark, x, -28 - h / 2, z);
    const neck = [], tail = [];
    for (let i = 0; i < 5; i++) { neck.push(bx(34, 34, 34, mBody, 0, 0, 0)); bx(6, 12, 10, mSpike, 0, 0, 0, neck[i]).scale.set(6 / 34, 12 / 34, 10 / 34); }
    for (let i = 0; i < 12; i++) { const s = 34 - i * 1.5; tail.push(bx(s, s, 34, mBody, 0, 0, 0)); }
    const tailSpikes = tail.map(t => bx(6, 14, 10, mSpike, 0, 0, 0));
    const head = new THREE.Group(); D.add(head);
    bx(56, 40, 60, mBody, 0, 0, 0, head); bx(44, 24, 54, mBody, 0, -6, 52, head); bx(8, 6, 6, mDark, -12, 8, 78, head); bx(8, 6, 6, mDark, 12, 8, 78, head);
    for (const sd of [-1, 1]) { bx(4, 7, 12, mEye, sd * 28.5, 6, 16, head); const h = bx(8, 24, 8, mSpike, sd * 16, 28, -18, head); h.rotation.x = -0.6; }
    const jaw = new THREE.Group(); jaw.position.set(0, -18, 24); head.add(jaw); bx(40, 10, 56, mDark, 0, -4, 26, jaw);
    const wings = [-1, 1].map(sd => {
      const w = new THREE.Group(); w.position.set(sd * 34, 18, 40); D.add(w);
      bx(210, 14, 14, mBone, sd * 105, 0, 0, w); bx(210, 3, 160, mWing, sd * 105, 0, -80, w);
      const o = new THREE.Group(); o.position.set(sd * 210, 0, 0); w.add(o);
      bx(230, 10, 10, mBone, sd * 115, 0, 0, o); bx(230, 3, 130, mWing, sd * 115, 0, -65, o);
      return [w, o, sd];
    });
    D.scale.setScalar(1.15);
    g.add(D);
    const P = new THREE.Vector3(), Q = new THREE.Vector3(), fwd = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    tick.push(clock => {
      path(clock, P); path(clock + 0.15, Q);
      fwd.subVectors(Q, P);
      const yaw = Math.atan2(fwd.x, fwd.z), pitch = -Math.atan2(fwd.y, Math.hypot(fwd.x, fwd.z));
      D.position.copy(P); D.rotation.set(pitch, yaw, -0.28, 'YXZ');
      const f = Math.sin(clock * 2.4);
      for (const [w, o, sd] of wings) { w.rotation.z = sd * (0.12 + f * 0.55); o.rotation.z = sd * (0.08 + f * 0.45); }
      let x = 0, y = 4, z = 90;
      neck.forEach((m, i) => { z += 30; y += 7 + Math.sin(clock * 1.2 - i * 0.6) * 3; m.position.set(Math.sin(clock * 0.9 - i * 0.5) * i * 2, y, z); m.children[0].position.set(0, 0.6, 0); });
      head.position.set(Math.sin(clock * 0.9 - 2.5) * 10, y + 6, z + 46); head.rotation.set(0.25 + Math.sin(clock * 1.2) * 0.1, Math.sin(clock * 0.9 - 2.5) * 0.15, 0);
      jaw.rotation.x = 0.12 + Math.max(0, Math.sin(clock * 0.8)) * 0.35;
      z = -90; y = 0;
      tail.forEach((m, i) => {
        z -= 32; y += Math.sin(clock * 1.3 - i * 0.4) * 1.6 - 0.8; x = Math.sin(clock * 2 - i * 0.45) * i * 3.2;
        m.position.set(x, y, z); tailSpikes[i].position.set(x, y + (34 - i * 1.5) / 2 + 6, z);
      });
    });
    return P;
  }
  // Endermen: each stands about at one spot for a while, then blinks away to the next in a puff of purple.
  function endermen(g, tick, list, gy) {   // list: [{ spots, period, ph, carry }]
    const mobs = list.map(o => Object.assign(MOB.enderman(o.carry), {
      ph: o.ph,
      update(clock) {
        const t = clock + o.ph * 5, k = Math.floor(t / o.period), lt = t - k * o.period, [sx, sz] = o.spots[((k % o.spots.length) + o.spots.length) % o.spots.length];
        const x = sx + Math.sin(lt * 0.35 + o.ph) * 24, z = sz + Math.cos(lt * 0.27 + o.ph) * 18;
        const hidden = lt < 0.35 || lt > o.period - 0.35;
        return { x, y: gy(x, z), z, yaw: Math.sin(lt * 0.3 + o.ph) * 1.6 + o.ph, swing: Math.sin(clock * 2.2 + o.ph) * 0.18, hidden };
      },
    }));
    critters(g, tick, mobs, true);
    // Portal motes round each of them; a burst where one has just blinked in.
    const per = 7, m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#c060ff' }), mobs.length * per);
    m.frustumCulled = false; g.add(m);
    tick.push(clock => {
      mobs.forEach((a, i) => {
        const st = a.update(clock), t = clock + list[i].ph * 5, lt = t - Math.floor(t / list[i].period) * list[i].period, burst = lt < 1.2 ? 1 - lt / 1.2 : 0;
        for (let k = 0; k < per; k++) {
          const ph = (clock * 0.6 + k / per + i * 0.17) % 1, ang = k * 2.4 + clock * (0.8 + burst * 4), r = 14 + burst * 50 * ph + (k % 3) * 4;
          const s = (st.hidden ? 0.001 : 1) * (3 + burst * 3) * (1 - ph * 0.5);
          setI(m, i * per + k, st.x + Math.cos(ang) * r, st.y + 10 + ph * 80, st.z + Math.sin(ang) * r, s, s, s, 0, ang, 0);
        }
      });
      m.instanceMatrix.needsUpdate = true;
    });
  }

  DISTRICT_PROPS.mc_end = (K, g, L, env, rnd, tick, api) => {
    const M = materials(), V = vox(), pl = env.platform;
    const GW = pl.mcW, GH = pl.mcH, grid = pl.mcGrid;
    const isl = (ix, iz) => { const i = ix - pl.mcX0, j = iz - pl.mcZ0; return i >= 0 && j >= 0 && i < GW && j < GH && grid[j * GW + i] === 1; };
    fieldPlane(g, (ix, iz) => (isl(ix, iz) ? 'endstone' : null));

    // How far each island cell is from the edge, in cells (for the hills and the underside).
    const dist = new Int16Array(GW * GH).fill(-1), q = [];
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const c = j * GW + i;
      if (!grid[c]) { dist[c] = 0; continue; }
      if (i === 0 || j === 0 || i === GW - 1 || j === GH - 1 || !grid[c - 1] || !grid[c + 1] || !grid[c - GW] || !grid[c + GW]) { dist[c] = 1; q.push(c); }
    }
    for (let h = 0; h < q.length; h++) {
      const c = q[h], i = c % GW, j = (c - i) / GW;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + di, nj = j + dj, n = nj * GW + ni;
        if (ni >= 0 && nj >= 0 && ni < GW && nj < GH && dist[n] === -1) { dist[n] = dist[c] + 1; q.push(n); }
      }
    }
    const dAt = (ix, iz) => { const i = ix - pl.mcX0, j = iz - pl.mcZ0; return i >= 0 && j >= 0 && i < GW && j < GH ? dist[j * GW + i] : 0; };

    // ---- the island: the physics steps, low hills of end stone behind and off the ends ----
    const HF = heightField();
    HF.fromBlocks(env.blocks, EN_KINDS);
    const physH = (ix, iz) => HF.h(ix, iz);
    const edgeBack = ix => physH(Math.max(-31, Math.min(30, ix)), -3);
    const edgeSide = (ix, iz) => physH(ix < 0 ? -31 : 30, Math.max(-3, Math.min(22, iz)));
    for (let iz = -60; iz < 32; iz++) for (let ix = -96; ix < 96; ix++) {
      if (!isl(ix, iz) || (ix >= -31 && ix < 31 && iz >= -3)) continue;
      const ax = mir(ix), n = vnoise(ax / 11, iz / 11, 13), n2 = vnoise(ax / 23, iz / 23, 17);
      let h;
      if (iz < -3) h = Math.max(ax < 31 ? edgeBack(ix) : 0, Math.round((-4 - iz) / 12 + (n - 0.5) * 3 + n2 * 2.4));
      else { const dd = ax - 31; h = Math.max(edgeSide(ix, iz) - Math.floor(dd / 2), Math.round((n * 2.5 + n2 * 2 - 1.8) * Math.min(1, dd / 6))); }
      h = Math.min(h, Math.floor((dAt(ix, iz) - 1) / 2), 6);
      if (h > 0) HF.set(ix, iz, h, 'mc_endstone');
    }
    HF.draw(V, EN_KINDS, { outside: () => 0 });
    const topY = (x, z) => HF.h(Math.floor(x / B), Math.floor(z / B)) * B;
    // The flat top beyond the field's plane.
    const inPlane = (ix, iz) => ix >= -32 && ix < 32 && iz >= -7 && iz < 25;
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      if (!grid[j * GW + i]) continue;
      const ix = i + pl.mcX0, iz = j + pl.mcZ0;
      if (inPlane(ix, iz) || HF.h(ix, iz) > 0) continue;
      V.add('f_endstone', ix * B + 13, 0.35, iz * B + 13, B, 1, B, 0, Math.floor(hash(ix * 1.7, iz * 2.3) * 4) * PI / 2, 0, 0.9 + hash(ix, iz) * 0.1);
    }
    // The underside: layer under layer, each a little smaller, tapering into the void (only the rims are drawn).
    {
      const thr = new Float32Array(GW * GH);
      for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) thr[j * GW + i] = vnoise((i + pl.mcX0) / 3, (j + pl.mcZ0) / 3, 7) * 1.8;
      const inL = (k, i, j) => { if (i < 0 || j < 0 || i >= GW || j >= GH) return false; const c = j * GW + i, d = dist[c]; return d > 0 && (k === 1 || d > (k - 1) * 1.05 + thr[c]); };
      const j0 = -42 - pl.mcZ0;
      for (let k = 1; k < 48; k++) {
        let any = false;
        for (let j = Math.max(0, j0); j < GH; j++) for (let i = 0; i < GW; i++) {
          if (!inL(k, i, j)) continue;
          any = true;
          if (inL(k, i + 1, j) && inL(k, i - 1, j) && inL(k, i, j + 1) && inL(k, i, j - 1)) continue;
          V.cube('endstone_u', (i + pl.mcX0) * B, -k * B, (j + pl.mcZ0) * B, Math.max(0.42, 0.86 - k * 0.012));
        }
        if (!any) break;
      }
    }

    // ---- the exit portal, the pillars in the field and their crystals ----
    const crystals = [];
    for (const b of env.blocks) {
      const [x0, x1, z0, z1, h, kind] = b;
      const each = fn => { for (let x = x0; x < x1 - 1; x += B) for (let z = z0; z < z1 - 1; z += B) fn(x, z); };
      if (kind === 'mc_bedrock') each((x, z) => V.cube('bedrock', x, 0, z));
      else if (kind === 'mc_exitpillar') for (let k = 0; k < Math.round(h / B); k++) V.cube('bedrock', x0, k * B, z0);
      else if (kind === 'mc_pillar' || kind === 'mc_pillarcage') {
        each((x, z) => { for (let k = 0; k < Math.round(h / B); k++) V.cube('obsidian', x, k * B, z, 0.85 + hash(x + k, z) * 0.15); });
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        if (kind === 'mc_pillar') crystals.push([cx, h + 62, cz, 1]);
        else {
          crystals.push([cx, h + 64, cz, 1]);
          // The iron-bar cage round the crystal.
          for (let k = 0; k < 4; k++) for (let a = 0; a < 2; a++) {
            const y = h + 13 + k * B, s = x1 - x0;
            V.add('ironbars', x0 + 13 + a * B, y, z0 - 1, B, B, 2); V.add('ironbars', x0 + 13 + a * B, y, z1 + 1, B, B, 2);
            V.add('ironbars', x0 - 1, y, z0 + 13 + a * B, 2, B, B); V.add('ironbars', x1 + 1, y, z0 + 13 + a * B, 2, B, B);
          }
          for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) V.add('ironbars', x0 + 13 + a * B, h + 4 * B + 1, z0 + 13 + c * B, B, 2, B);
        }
      }
      else if (kind === 'mc_endboulder') each((x, z) => V.cube('endstone', x, 0, z, 0.78 + hash(x, z) * 0.12));
    }
    // The portal's bowl floor (inactive: the dragon still lives) and the four torches on the pillar.
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (a || b) V.add('f_bedrock', a * B, 0.6, 280 + b * B, B, 1, B);
    const torches = [];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      K.add('box', dx * 17, 80, 280 + dz * 17, dx ? 8 : 3, 3, dz ? 8 : 3, '#6b4a2a');
      K.add('box', dx * 20, 86, 280 + dz * 20, 3, 12, 3, '#6b4a2a');
      torches.push([dx * 20, 95, 280 + dz * 20, 7]);
    }
    flames(g, tick, torches);

    // ---- the ring of tall obsidian pillars behind the field, each crowned with a crystal (two of them caged) ----
    const pillars = [[-1000, -450, 2.6, 17], [1000, -450, 2.6, 18], [-1500, -950, 3.2, 22], [1500, -950, 3.2, 21], [-560, -1100, 3.6, 26], [560, -1100, 3.6, 25], [-2000, -1500, 2.4, 15], [2000, -1500, 2.4, 16], [0, -1650, 4, 30]];
    const fires = [];
    pillars.forEach(([px, pz, r, H], pi) => {
      const ci = Math.round(px / B), cj = Math.round(pz / B), R = Math.ceil(r), y0 = HF.h(ci, cj), cells = [];
      for (let di = -R; di < R; di++) for (let dj = -R; dj < R; dj++) if ((di + 0.5) ** 2 + (dj + 0.5) ** 2 <= r * r) cells.push([ci + di, cj + dj]);
      const has = new Set(cells.map(([i, j]) => key(i, j)));
      for (const [i, j] of cells) {
        const rim = !has.has(key(i + 1, j)) || !has.has(key(i - 1, j)) || !has.has(key(i, j + 1)) || !has.has(key(i, j - 1));
        const base = Math.min(y0, HF.h(i, j));
        for (let k = rim ? base : y0 + H - 1; k < y0 + H; k++) V.cube('obsidian_u', i * B, k * B, j * B, 0.8 + hash(i * 3 + k, j) * 0.2);
      }
      const top = (y0 + H) * B, cx = ci * B, cz = cj * B;
      V.cube('bedrock', cx - 13, top, cz - 13);
      fires.push([cx, top + B + 8, cz, 18]);
      crystals.push([cx, top + B + 62, cz, 1.6]);
      if (pi === 2 || pi === 3) {
        for (let k = 0; k < 4; k++) for (let a = -2; a < 2; a++) {
          const y = top + 13 + k * B;
          V.add('ironbars', cx + a * B + 13, y, cz - 2 * B - 1, B, B, 2); V.add('ironbars', cx + a * B + 13, y, cz + 2 * B + 1, B, B, 2);
          V.add('ironbars', cx - 2 * B - 1, y, cz + a * B + 13, 2, B, B); V.add('ironbars', cx + 2 * B + 1, y, cz + a * B + 13, 2, B, B);
        }
        for (let a = -2; a < 2; a++) for (let c = -2; c < 2; c++) V.add('ironbars', cx + a * B + 13, top + 4 * B + 1, cz + c * B + 13, B, 2, B);
      }
    });
    flames(g, tick, fires);
    const crystalAt = endCrystals(g, tick, crystals);

    // ---- outer islands with chorus trees, an End city tower and a gateway, far off in the void ----
    const chorus = (x, y, z, s) => {
      let h = 3 + Math.floor(hash(x, z) * 4);
      for (let k = 0; k < h; k++) V.add('chorus', x, y + k * B * 0.7 + 9, z, 18, B * 0.7, 18);
      const top = y + h * B * 0.7;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dz], i) => {
        if (hash(x + i, z - i) < 0.35) return;
        const bh = 1 + Math.floor(hash(z + i, x) * 3), bx = x + dx * 18, bz = z + dz * 18, by = top - B * 0.7 * (1 + (i % 2));
        for (let k = 0; k < bh; k++) V.add('chorus', bx, by + k * B * 0.7, bz, 18, B * 0.7, 18);
        V.add('chorus_flower', bx, by + bh * B * 0.7 + 4, bz, 22, 22, 22);
      });
      V.add('chorus_flower', x, top + 4, z, 22, 22, 22);
    };
    const outer = [[-3300, -160, -2700, 10], [3000, -80, -3100, 12], [-1300, -360, -4300, 7], [3900, -280, -900, 8], [-4100, -220, -700, 7], [1700, -420, -4700, 6]];
    outer.forEach(([ox, oy, oz, r], oi) => {
      const S = 52;
      for (let k = 0; k < r; k++) {
        const rr = r - k * (k < 2 ? 0.6 : 1.1);
        if (rr < 0.8) break;
        for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
          const d = Math.hypot(i, j) + (hash(i + oi * 13, j + k) - 0.5) * 1.2;
          if (d > rr) continue;
          V.add(k === 0 ? 'endstone' : 'endstone_u', ox + i * S, oy - k * S - S / 2, oz + j * S, S, S, S, 0, 0, 0, k === 0 ? 0.92 : Math.max(0.45, 0.85 - k * 0.06));
        }
      }
      if (oi === 1) return;
      for (let c = 0; c < 2 + r / 3; c++) chorus(ox + (hash(oi, c) - 0.5) * r * 60, oy, oz + (hash(c, oi) - 0.5) * r * 60, 1);
    });
    // The End city on the biggest island: purpur storeys, each a little different, with end rods.
    {
      const [ox, oy, oz] = outer[1], rods = [];
      const storey = (cx, y0, cz, n, h, type) => {
        for (let Lv = 0; Lv < h; Lv++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          if (i > 0 && i < n - 1 && j > 0 && j < n - 1 && Lv > 0) continue;
          const corner = (i === 0 || i === n - 1) && (j === 0 || j === n - 1);
          V.cube(corner ? 'purpur_pillar' : type, cx + (i - n / 2) * B, y0 + Lv * B, cz + (j - n / 2) * B);
        }
        for (let i = -1; i <= n; i++) for (let j = -1; j <= n; j++) if (i < 0 || j < 0 || i === n || j === n) V.add('purpur', cx + (i - n / 2) * B + 13, y0 + h * B + 6.5, cz + (j - n / 2) * B + 13, B, 13, B);
        rods.push([cx - n / 2 * B - 13, y0 + h * B + 30, cz - n / 2 * B - 13], [cx + n / 2 * B + 13, y0 + h * B + 30, cz + n / 2 * B + 13]);
        return y0 + h * B + 13;
      };
      let y = oy;
      y = storey(ox, y, oz, 7, 4, 'purpur'); y = storey(ox, y, oz, 5, 5, 'purpur'); y = storey(ox + 13, y, oz + 13, 6, 3, 'endbrick'); y = storey(ox, y, oz, 4, 6, 'purpur');
      V.add('purpur_pillar', ox, y + 40, oz, 26, 80, 26);
      for (const [x, ry, z] of rods) K.add('box', x, ry, z, 4, 40, 4, '#f4f0ff');
      for (const [x, ry, z] of rods) K.add('glow', x, ry + 22, z, 6, 6, 6, '#ffffff');
    }
    // An End gateway floating off the back corner: a bedrock frame round a black portal, beaming now and then.
    {
      const gx = -2750, gyy = 180, gz = -1250;
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0], [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0]]) V.cube('bedrock', gx + dx * B - 13, gyy + dy * B - 13, gz + dz * B - 13);
      const portal = new THREE.Mesh(new THREE.BoxGeometry(B - 1, B - 1, B - 1), new THREE.MeshBasicMaterial({ color: '#07020e' }));
      portal.position.set(gx, gyy, gz); g.add(portal);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#c070ff', transparent: true, opacity: 0.55, depthWrite: false, fog: false }));
      g.add(beam);
      tick.push(clock => { const t = clock % 12, on = t < 2.5 ? Math.sin(t / 2.5 * PI) : 0; beam.visible = on > 0.02; beam.scale.set(10 * on, 2200, 10 * on); beam.position.set(gx, gyy + 1100, gz); });
    }

    // ---- the dragon circling behind the field, crystals beaming at it as it passes ----
    const dragonAt = enderDragon(g, tick, (clock, out) => {
      const a = clock * 0.13 + 1.2;
      return out.set(Math.cos(a) * 1500, 390 + Math.sin(a * 2 + 1) * 120, -760 + Math.sin(a) * 660);
    });
    {
      const n = crystals.length, beams = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#f4b0ff', transparent: true, opacity: 0.6, depthWrite: false, fog: false }), n);
      beams.frustumCulled = false; g.add(beams);
      const o = new THREE.Object3D();
      tick.push(clock => {
        crystalAt.forEach(([x, y, z], i) => {
          const dx = dragonAt.x - x, dy = dragonAt.y - y, dz = dragonAt.z - z, d = Math.hypot(dx, dy, dz);
          o.position.set(x + dx / 2, y + dy / 2, z + dz / 2);
          o.lookAt(dragonAt);
          const w = d < 950 ? 2.5 + Math.sin(clock * 9 + i) * 0.8 : 0.001;
          o.scale.set(w, w, d < 950 ? d : 0.001);
          o.updateMatrix(); beams.setMatrixAt(i, o.matrix);
        });
        beams.instanceMatrix.needsUpdate = true;
      });
    }

    // ---- endermen wandering the island, blinking from place to place ----
    const gy = (x, z) => topY(x, z);
    endermen(g, tick, [
      { spots: [[-300, -210], [-700, -430], [-180, -620]], period: 8, ph: 0 },
      { spots: [[380, -250], [760, -520], [260, -700]], period: 9, ph: 0.7, carry: '#dbdca0' },
      { spots: [[-960, 120], [-1150, -230], [-880, -380]], period: 7.5, ph: 1.3 },
      { spots: [[980, 90], [1130, -260], [870, -420]], period: 8.5, ph: 2.1 },
      { spots: [[-620, -920], [-240, -1010], [-940, -1240]], period: 10, ph: 2.9, carry: '#dbdca0' },
      { spots: [[640, -960], [1080, -1210], [300, -1320]], period: 9.5, ph: 3.6 },
      { spots: [[-60, -330], [140, -480], [-260, -470]], period: 11, ph: 4.4 },
      { spots: [[-1350, -620], [-1700, -480]], period: 8, ph: 5.2 },
      { spots: [[1380, -640], [1720, -520]], period: 8, ph: 6.1 },
    ], gy);

    // ---- the void: dust drifting up from below, and a faint purple glow under the island ----
    motes(g, tick, 500, [-3000, 3000, -1600, -60, -2200, 2200], '#b070ff', 6, 18, 51);
    motes(g, tick, 220, [-2400, 2400, 40, 600, -2000, 900], '#e8d8ff', 3, 5, 52, { opacity: 0.5 });

    V.flush(g, M);
  };
  GROUND_PAINT.mc_endstone = (x, w, h, r) => {
    const pal = ['#dbdca0', '#e4e6ae', '#cfd190', '#c6c886'];
    for (let j = 0; j < h; j += 4) for (let i = 0; i < w; i += 4) { x.fillStyle = pick(pal, r, [3, 3, 2, 1]); x.fillRect(i, j, 4, 4); }
  };
})();
