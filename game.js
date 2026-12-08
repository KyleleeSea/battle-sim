'use strict';
// Game state, deployment, the main loop and the page's controls.

const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString('en-US');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const SFX = (() => {
  let ac = null, out = null, noiseBuf = null, muted = false;
  const last = {};
  function init() {
    if (ac) return;
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ac = null; }
  }
  function noise(dur, type, freq, gain) {
    const t = ac.currentTime, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(out); src.start(t, Math.random() * 0.5); src.stop(t + dur);
  }
  function tone(f0, f1, dur, type, gain) {
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur);
  }
  const bank = {
    hit: () => noise(0.09, 'bandpass', 1100 + Math.random() * 500, 0.35),
    clank: () => { tone(1800, 1200, 0.08, 'square', 0.05); noise(0.06, 'highpass', 3000, 0.2); },
    thud: () => noise(0.22, 'lowpass', 260, 0.7),
    thunk: () => noise(0.05, 'bandpass', 700, 0.25),
    twang: () => tone(620, 240, 0.12, 'triangle', 0.08),
    whoosh: () => noise(0.25, 'bandpass', 600, 0.15),
    boom: () => { noise(0.7, 'lowpass', 380, 0.9); tone(90, 40, 0.5, 'sine', 0.4); },
    horn: () => { tone(196, 200, 0.9, 'sawtooth', 0.07); tone(294, 300, 0.9, 'sawtooth', 0.04); },
    click: () => tone(900, 600, 0.04, 'square', 0.03),
    boing: () => tone(170, 430, 0.16, 'sine', 0.12),
    airhorn: () => { for (const d of [0, 180, 360]) setTimeout(() => { tone(466, 466, 0.16, 'sawtooth', 0.06); tone(587, 587, 0.16, 'sawtooth', 0.04); }, d); },
    slam: () => { noise(0.5, 'lowpass', 220, 0.9); tone(80, 35, 0.4, 'sine', 0.45); },
    dig: () => noise(0.25, 'bandpass', 350, 0.5),
    roar: () => { tone(220, 90, 0.7, 'sawtooth', 0.08); noise(0.6, 'lowpass', 700, 0.4); },
    specium: () => { tone(1400, 1600, 0.6, 'sine', 0.06); noise(0.6, 'highpass', 3000, 0.25); },
    tung: () => { for (const d of [0, 110, 220]) setTimeout(() => tone(330, 220, 0.07, 'sine', 0.12), d); },
    drum: () => { noise(0.12, 'lowpass', 180, 0.8); tone(90, 50, 0.15, 'sine', 0.3); setTimeout(() => noise(0.08, 'highpass', 2500, 0.3), 120); },
    bass: () => { tone(70, 38, 0.7, 'sine', 0.5); noise(0.4, 'lowpass', 160, 0.6); },
    cash: () => { tone(1800, 1800, 0.06, 'square', 0.04); setTimeout(() => tone(2600, 2600, 0.12, 'square', 0.04), 60); },
    dream: () => { tone(392, 392, 0.4, 'sine', 0.05); tone(494, 494, 0.4, 'sine', 0.04); tone(587, 587, 0.5, 'sine', 0.04); },
    rap: () => { tone(220, 330, 0.08, 'square', 0.05); setTimeout(() => tone(330, 260, 0.08, 'square', 0.05), 90); },
    launch: () => { noise(0.6, 'bandpass', 500, 0.4); tone(200, 900, 0.5, 'sawtooth', 0.04); },
    slurp: () => tone(600, 200, 0.15, 'sine', 0.08),
    pager: () => { tone(1800, 1800, 0.08, 'square', 0.04); setTimeout(() => tone(1800, 1800, 0.08, 'square', 0.04), 140); },
    quack: () => { tone(620, 380, 0.18, 'square', 0.08); setTimeout(() => tone(560, 340, 0.2, 'square', 0.07), 120); noise(0.3, 'lowpass', 300, 0.6); },
    zawarudo: () => { tone(110, 55, 1.2, 'sawtooth', 0.06); tone(880, 880, 0.8, 'sine', 0.05); },
    rasengan: () => { tone(300, 1200, 0.4, 'sawtooth', 0.05); noise(0.4, 'bandpass', 1500, 0.3); },
    freeze: () => { tone(2400, 1200, 0.25, 'sine', 0.06); noise(0.2, 'highpass', 4000, 0.2); },
    clack: () => { tone(1600, 1600, 0.03, 'square', 0.05); setTimeout(() => tone(1600, 1600, 0.03, 'square', 0.05), 70); },
    keys: () => { for (let i = 0; i < 6; i++) setTimeout(() => noise(0.02, 'highpass', 3000, 0.2), i * 45); },
    bubble: () => { for (let i = 0; i < 3; i++) setTimeout(() => tone(420 + i * 140, 900 + i * 120, 0.07, 'sine', 0.05), i * 70); },
    bang: () => { noise(0.3, 'lowpass', 1400, 0.8); tone(140, 60, 0.2, 'square', 0.08); },
    zap: () => { tone(1400, 180, 0.25, 'sawtooth', 0.06); noise(0.2, 'highpass', 2500, 0.25); },
    pew: () => tone(1700, 380, 0.12, 'square', 0.04),
    splat: () => noise(0.16, 'lowpass', 700, 0.5),
    slip: () => tone(1100, 180, 0.35, 'sine', 0.07),
    poof: () => { noise(0.2, 'bandpass', 1600, 0.3); tone(400, 1200, 0.2, 'sine', 0.05); },
    strum: () => { tone(330, 330, 0.3, 'triangle', 0.06); tone(415, 415, 0.3, 'triangle', 0.05); tone(494, 494, 0.35, 'triangle', 0.04); },
    disco: () => { tone(523, 523, 0.1, 'square', 0.04); setTimeout(() => tone(659, 659, 0.1, 'square', 0.04), 90); setTimeout(() => tone(784, 784, 0.15, 'square', 0.04), 180); },
    love: () => tone(660, 990, 0.22, 'sine', 0.06),
    chime: () => { tone(880, 1320, 0.25, 'sine', 0.07); tone(1320, 1760, 0.3, 'sine', 0.04); },
    tick: () => tone(660, 660, 0.12, 'square', 0.05),
    sizzle: () => noise(0.5, 'highpass', 3500, 0.2),
    pikon: () => { tone(1320, 1320, 0.08, 'square', 0.05); setTimeout(() => tone(990, 990, 0.08, 'square', 0.05), 120); },
  };
  for (const [k, f] of Object.entries(EXTRA_SFX)) bank[k] = () => f(tone, noise);
  return {
    unlock() { init(); if (ac && ac.state === 'suspended') ac.resume(); },
    play(name) {
      if (muted || !ac || ac.state !== 'running' || G.fastForward) return;
      const now = performance.now();
      if (now - (last[name] || 0) < 45) return;
      last[name] = now;
      try { bank[name](); } catch (e) { /* audio is optional */ }
    },
    toggle() { muted = !muted; return muted; },
  };
})();

const W = { units: [], projs: [], parts: [], flashes: [], bolts: [], beams: [], hazards: [], callouts: [], time: 0, state: 'place', over: false, winner: -1, shake: 0, lost: [0, 0], total: [0, 0], battleTime: 0, endT: 0 };

const G = {
  mode: 'sandbox',            // 'sandbox' or 'online'
  armies: [[], []],           // per team: [{key, x, z}] with whole-number positions
  budgets: [2000, 5000, 10000, Infinity], budgetIdx: 1,
  tool: 'peasant', speed: 1, clock: 0, map: 'meadow',
  editable: [true, true],
  hidden: [false, false],     // online: show this side as black "?" stand-ins until the battle
  countdown: null, bannerShown: false, fastForward: false,
};

const budgetNow = () => G.budgets[G.budgetIdx];
const spent = team => G.armies[team].reduce((s, a) => s + TYPES[a.key].cost, 0);
const teamAt = x => (x < -ZONE_GAP ? 0 : x > ZONE_GAP ? 1 : -1);
const inField = (x, z) => Math.abs(x) <= FIELD_X - 12 && z >= 12 && z <= FIELD_Z - 12;

// ---------- armies ----------
function encodeArmy(list) {
  return list.map(a => String.fromCharCode(97 + ORDER.indexOf(a.key)) + (a.x + 800).toString(36).padStart(3, '0') + a.z.toString(36).padStart(2, '0')).join('');
}

// Positions only, so an online opponent can see where units stand but not what they are.
function encodeShadow(list) {
  return list.map(a => (a.x + 800).toString(36).padStart(3, '0') + a.z.toString(36).padStart(2, '0')).join('');
}

function decodeShadow(str, team) {
  const out = [];
  if (typeof str !== 'string') return out;
  for (let i = 0; i + 5 <= str.length && out.length < 300; i += 5) {
    const x = parseInt(str.slice(i, i + 3), 36) - 800, z = parseInt(str.slice(i + 3, i + 5), 36);
    if (Number.isFinite(x) && Number.isFinite(z) && teamAt(x) === team && inField(x, z)) out.push({ key: 'mystery', x, z });
  }
  return out;
}

// Turns any string into a legal army for `team`. Both players run this on both armies, so it must be deterministic.
function decodeArmy(str, team, budget) {
  const out = [];
  if (typeof str !== 'string') return out;
  let cost = 0;
  for (let i = 0; i + 6 <= str.length && out.length < 300; i += 6) {
    const key = ORDER[str.charCodeAt(i) - 97];
    const x = parseInt(str.slice(i + 1, i + 4), 36) - 800, z = parseInt(str.slice(i + 4, i + 6), 36);
    if (!key || !Number.isFinite(x) || !Number.isFinite(z) || teamAt(x) !== team || !inField(x, z)) continue;
    if (cost + TYPES[key].cost > budget) break;
    cost += TYPES[key].cost;
    out.push({ key, x, z });
  }
  return out;
}

// Exact placements for the lore battles: x is the distance from the centre line toward this side.
function put(list, key, team, spots) {
  const sign = team === 0 ? -1 : 1;
  for (const [x, z] of spots) list.push({ key, x: sign * x, z });
}

function block(list, key, team, cols, rows, front, gap) {
  const sign = team === 0 ? -1 : 1, gz = Math.min(gap * 0.9, (FIELD_Z - 50) / Math.max(1, rows - 1));
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      list.push({ key, x: Math.round(sign * (front + c * gap + (r % 2) * gap * 0.3)), z: Math.round(FIELD_Z / 2 + (r - (rows - 1) / 2) * gz) });
    }
  }
}

const PRESETS = {
  mob:     { name: 'Peasant mob', build: (L, t) => { block(L, 'peasant', t, 5, 10, 110, 24); block(L, 'archer', t, 1, 8, 260, 30); block(L, 'wizard', t, 1, 2, 330, 90); } },
  giants:  { name: 'Two giants', build: (L, t) => { block(L, 'hoplite', t, 1, 6, 110, 34); block(L, 'giant', t, 1, 2, 190, 140); block(L, 'archer', t, 1, 6, 330, 34); } },
  wall:    { name: 'Shield wall', build: (L, t) => { block(L, 'hoplite', t, 2, 8, 110, 30); block(L, 'archer', t, 1, 10, 210, 28); } },
  rush:    { name: 'Berserker rush', build: (L, t) => { block(L, 'berserker', t, 2, 6, 120, 34); block(L, 'thrower', t, 1, 4, 300, 60); } },
  archers: { name: 'Archer line', build: (L, t) => { block(L, 'squire', t, 1, 10, 110, 28); block(L, 'archer', t, 2, 10, 190, 28); } },
  magic:   { name: 'Wizard school', build: (L, t) => { block(L, 'squire', t, 1, 8, 110, 32); block(L, 'peasant', t, 2, 10, 150, 24); block(L, 'wizard', t, 1, 6, 260, 44); } },
  knights: { name: 'Knights and muskets', build: (L, t) => { block(L, 'knight', t, 1, 6, 120, 40); block(L, 'musketeer', t, 1, 10, 230, 34); } },
  clan:    { name: 'Ninja clan', build: (L, t) => { block(L, 'ninja', t, 1, 8, 110, 36); block(L, 'bomber', t, 1, 6, 220, 44); block(L, 'healer', t, 1, 2, 300, 80); } },
  stable:  { name: 'Sumo stable', build: (L, t) => { block(L, 'sumo', t, 1, 4, 130, 70); block(L, 'healer', t, 1, 4, 230, 50); block(L, 'archer', t, 1, 8, 300, 36); } },
  nuts:    { name: 'Squirrel swarm', build: (L, t) => { block(L, 'squirrel', t, 8, 16, 100, 16); block(L, 'musketeer', t, 1, 4, 260, 60); } },
  king:    { name: 'The King\u2019s court', build: (L, t) => { block(L, 'squire', t, 1, 10, 110, 30); block(L, 'lebron', t, 1, 1, 200, 40); block(L, 'healer', t, 1, 2, 260, 80); block(L, 'archer', t, 1, 8, 300, 36); } },
  circus:  { name: 'Circus', build: (L, t) => { block(L, 'grandma', t, 1, 8, 110, 30); block(L, 'disco', t, 1, 2, 160, 90); block(L, 'jester', t, 1, 8, 220, 34); block(L, 'monkey', t, 1, 6, 280, 40); } },
  farm:    { name: 'Old MacDonald\u2019s', build: (L, t) => { block(L, 'chicken', t, 7, 14, 100, 13); block(L, 'scarecrow', t, 1, 4, 200, 60); block(L, 'fishmonger', t, 1, 8, 240, 36); block(L, 'witch', t, 1, 3, 320, 80); } },
  love:    { name: 'Love and hexes', build: (L, t) => { block(L, 'squire', t, 1, 8, 110, 32); block(L, 'bard', t, 1, 2, 170, 100); block(L, 'cupid', t, 1, 5, 240, 50); block(L, 'witch', t, 1, 3, 310, 70); } },
  crew:    { name: 'Pirate crew', build: (L, t) => { block(L, 'fishmonger', t, 1, 6, 110, 40); block(L, 'pirate', t, 1, 8, 200, 34); block(L, 'monkey', t, 1, 6, 270, 40); } },
  forest:  { name: 'Robots and trees', build: (L, t) => { block(L, 'treant', t, 1, 2, 140, 160); block(L, 'robot', t, 1, 6, 250, 44); } },
  clash:   { name: 'Clash Royale', build: (L, t) => { block(L, 'megaknight', t, 1, 1, 130, 40); block(L, 'hogrider', t, 1, 6, 170, 40); block(L, 'miner', t, 1, 4, 250, 60); block(L, 'musketeer', t, 1, 6, 310, 40); } },
  lunar:   { name: 'Year of the Dragon', build: (L, t) => { block(L, 'ninja', t, 1, 4, 110, 60); block(L, 'dragon', t, 1, 2, 220, 150); block(L, 'monkey', t, 1, 6, 320, 40); } },
  party:   { name: 'Another One', build: (L, t) => { block(L, 'databrick', t, 1, 6, 100, 40); block(L, 'squire', t, 1, 10, 150, 30); block(L, 'djkhaled', t, 1, 2, 230, 120); block(L, 'archer', t, 1, 6, 300, 40); } },
  school:  { name: 'School of fish', build: (L, t) => { block(L, 'fish', t, 1, 6, 180, 50); block(L, 'healer', t, 1, 3, 290, 70); block(L, 'archer', t, 1, 8, 340, 34); } },
  kaiju:   { name: 'Ultraman\u2019s squad', build: (L, t) => { block(L, 'squire', t, 1, 8, 110, 32); block(L, 'ultraman', t, 1, 1, 230, 40); block(L, 'healer', t, 1, 2, 300, 120); block(L, 'archer', t, 1, 6, 340, 40); } },
  tde:     { name: 'Team Kendrick', build: (L, t) => { block(L, 'squire', t, 1, 10, 110, 30); block(L, 'paak', t, 1, 2, 170, 120); block(L, 'kendrick', t, 1, 3, 240, 80); block(L, 'archer', t, 1, 6, 320, 40); } },
  ovo:     { name: 'Team Drake', build: (L, t) => { block(L, 'squire', t, 1, 10, 110, 30); block(L, 'nicki', t, 1, 2, 170, 120); block(L, 'drake', t, 1, 3, 240, 80); block(L, 'archer', t, 1, 6, 320, 40); } },
  reform:  { name: 'Reformation', build: (L, t) => { block(L, 'luther', t, 1, 4, 110, 60); block(L, 'squire', t, 1, 8, 150, 32); block(L, 'bonhoeffer', t, 1, 2, 220, 120); block(L, 'augustine', t, 1, 2, 270, 120); block(L, 'pastorhans', t, 1, 1, 320, 40); } },
  march:   { name: 'Peaceful march', build: (L, t) => { block(L, 'squire', t, 1, 12, 110, 26); block(L, 'mlk', t, 1, 2, 190, 120); block(L, 'pastorhans', t, 1, 1, 250, 40); block(L, 'archer', t, 1, 6, 300, 40); } },
  sahur:   { name: 'Tung tung tung', build: (L, t) => { block(L, 'tung', t, 2, 8, 110, 34); block(L, 'chicken', t, 6, 8, 200, 13); } },
  joestars: { name: 'The Joestars', build: (L, t) => { block(L, 'squire', t, 1, 8, 110, 32); block(L, 'jotaro', t, 1, 2, 160, 100); block(L, 'joseph', t, 1, 2, 240, 100); block(L, 'healer', t, 1, 2, 300, 100); block(L, 'archer', t, 1, 4, 330, 50); } },
  world:   { name: 'DIO\u2019s mansion', build: (L, t) => { block(L, 'peasant', t, 3, 10, 110, 24); block(L, 'dio', t, 1, 1, 220, 40); block(L, 'archer', t, 1, 8, 300, 34); } },
  gru:     { name: 'Gru and his Minions', build: (L, t) => { block(L, 'minion', t, 4, 10, 100, 18); block(L, 'gru', t, 1, 2, 220, 120); block(L, 'archer', t, 1, 8, 300, 34); } },
  leaf:    { name: 'Hidden Leaf', build: (L, t) => { block(L, 'naruto', t, 1, 3, 130, 90); block(L, 'ninja', t, 1, 4, 180, 60); block(L, 'archer', t, 1, 6, 300, 40); } },
  kingdom: { name: 'Squirrel kingdom', build: (L, t) => { block(L, 'squirrel', t, 6, 10, 100, 16); block(L, 'squirrelking', t, 1, 2, 240, 140); block(L, 'healer', t, 1, 2, 320, 120); } },
  titans:  { name: 'Titans', build: (L, t) => { block(L, 'titan', t, 2, 2, 150, 140); block(L, 'giant', t, 1, 1, 330, 100); } },
  corps:   { name: 'Survey Corps', build: (L, t) => { block(L, 'scout', t, 2, 6, 120, 50); block(L, 'eren', t, 1, 1, 240, 60); block(L, 'healer', t, 1, 2, 300, 120); } },
  datacenter: { name: 'Datacenter', build: (L, t) => { block(L, 'squire', t, 1, 6, 110, 34); block(L, 'gpu', t, 2, 3, 220, 60); block(L, 'jensen', t, 1, 1, 330, 60); } },
  // ----- Attack on Titan: the lore battles -----
  trostHumans: { name: 'Trost: the 104th and the Garrison', build: (L, t) => {
    put(L, 'eren', t, [[170, 280]]); put(L, 'mikasa', t, [[200, 245]]);
    put(L, 'jean', t, [[260, 300]]); put(L, 'connie', t, [[250, 330]]); put(L, 'sasha', t, [[90, 168]]);
    put(L, 'scout', t, [[120, 60], [180, 70], [300, 60], [120, 470], [200, 490], [320, 480], [360, 160], [420, 380]]);
    put(L, 'garrison', t, [[150, 230], [150, 330], [230, 210], [230, 350], [400, 250], [400, 310], [480, 160], [480, 400]]);
    put(L, 'pixis', t, [[590, 170]]); put(L, 'cannon', t, [[540, 150], [640, 200], [660, 300]]);
  } },
  trostTitans: { name: 'Trost: the Colossal Titan and the horde', build: (L, t) => {
    put(L, 'kicker', t, [[700, 280]]);
    put(L, 'titan', t, [[420, 200], [440, 360], [380, 280], [460, 120], [470, 470], [330, 420]]);
    put(L, 'abnormal', t, [[300, 250], [380, 150], [450, 420]]);
  } },
  corps850: { name: 'Survey Corps, 850', build: (L, t) => {
    put(L, 'erwin', t, [[300, 280]]);
    put(L, 'scout', t, [[340, 200], [340, 250], [340, 310], [340, 360], [380, 220], [380, 280], [380, 340], [420, 250], [420, 310], [460, 280]]);
    put(L, 'levi', t, [[200, 140]]); put(L, 'hange', t, [[220, 420]]); put(L, 'mikasa', t, [[150, 300]]); put(L, 'eren', t, [[130, 260]]);
    put(L, 'jean', t, [[180, 380]]); put(L, 'connie', t, [[180, 190]]); put(L, 'sasha', t, [[260, 470]]);
    put(L, 'thunder', t, [[120, 120], [120, 440], [160, 90], [160, 470], [220, 120], [220, 440], [260, 90], [260, 470], [100, 200], [100, 360], [140, 230], [140, 330]]);
  } },
  warriors850: { name: 'The Warriors, 850', build: (L, t) => {
    // Bertholdt starts far out on the plain: he was thrown over the Wall later, in a barrel.
    put(L, 'zeke', t, [[620, 280]]); put(L, 'reiner', t, [[260, 300]]); put(L, 'bertholdt', t, [[700, 520]]); put(L, 'pieck', t, [[660, 420]]);
    put(L, 'titan', t, [[350, 220], [350, 360], [500, 200]]);
  } },
  liberioMarley: { name: 'Liberio: Marley', build: (L, t) => {
    put(L, 'willy', t, [[110, 280]]); put(L, 'warhammer', t, [[180, 280]]);
    put(L, 'porco', t, [[300, 200]]); put(L, 'pieck', t, [[300, 380]]); put(L, 'reiner', t, [[400, 280]]); put(L, 'gabi', t, [[250, 140]]);
    put(L, 'marley', t, [[200, 190], [220, 210], [260, 200], [300, 215], [200, 390], [240, 400], [280, 395], [320, 410], [520, 200], [520, 400], [620, 200], [620, 400], [150, 450], [150, 110]]);
    put(L, 'artillery', t, [[660, 280], [640, 100]]);
  } },
  liberioRaid: { name: 'Liberio: the Survey Corps raid', build: (L, t) => {
    put(L, 'erenwh', t, [[220, 280]]);
    put(L, 'levi', t, [[420, 200]]); put(L, 'mikasa', t, [[440, 320]]); put(L, 'hange', t, [[600, 280]]);
    put(L, 'jean', t, [[460, 400]]); put(L, 'connie', t, [[460, 180]]); put(L, 'sasha', t, [[620, 420]]);
    put(L, 'thunder', t, [[400, 120], [400, 440], [540, 150], [540, 420], [650, 140], [650, 450], [700, 280], [330, 280]]);
    put(L, 'airship', t, [[640, 280]]);
  } },
  yeagerists: { name: 'Shiganshina, 854: Eren and the Yeagerists', build: (L, t) => {
    put(L, 'erenwh', t, [[200, 280]]); put(L, 'zeke', t, [[450, 300]]);
    put(L, 'mikasa', t, [[160, 220]]); put(L, 'armin', t, [[700, 540]]); put(L, 'jean', t, [[180, 360]]); put(L, 'connie', t, [[200, 170]]);
    put(L, 'thunder', t, [[130, 100], [130, 460], [260, 120], [260, 440], [330, 220], [330, 350], [400, 150], [300, 420]]);
    put(L, 'garrison', t, [[120, 250], [120, 310], [240, 250], [240, 310], [300, 280], [360, 280]]);
  } },
  marleyRaid: { name: 'Shiganshina, 854: Marley\'s raid', build: (L, t) => {
    put(L, 'reiner', t, [[260, 280]]); put(L, 'pieck', t, [[420, 140]]); put(L, 'porco', t, [[380, 400]]);
    put(L, 'falco', t, [[560, 280]]); put(L, 'gabi', t, [[480, 300]]);
    put(L, 'marley', t, [[300, 180], [300, 380], [340, 230], [340, 330], [460, 180], [460, 380], [520, 230], [520, 330], [600, 180], [600, 380], [640, 280], [680, 280]]);
    put(L, 'airship', t, [[620, 140], [620, 420]]); put(L, 'artillery', t, [[700, 100]]);
  } },
  alliance: { name: 'The Alliance at Fort Salta', build: (L, t) => {
    put(L, 'mikasa', t, [[300, 260]]); put(L, 'levi', t, [[320, 330]]); put(L, 'jean', t, [[340, 200]]); put(L, 'connie', t, [[340, 380]]);
    put(L, 'armin', t, [[700, 520]]);
    put(L, 'reiner', t, [[250, 180]]); put(L, 'annie', t, [[250, 380]]); put(L, 'pieck', t, [[450, 120]]); put(L, 'falco', t, [[520, 280]]); put(L, 'gabi', t, [[560, 200]]);
    put(L, 'artillery', t, [[620, 120], [620, 440], [680, 280]]);
    put(L, 'thunder', t, [[380, 250], [380, 320], [420, 170], [420, 390], [300, 120], [300, 450], [460, 250], [460, 320], [340, 90], [340, 480]]);
    put(L, 'marley', t, [[520, 100], [520, 160], [520, 400], [520, 460], [560, 330], [600, 230]]);
  } },
  rumbling: { name: 'The Rumbling', build: (L, t) => {
    put(L, 'erenfounder', t, [[560, 280]]);
    put(L, 'walltitan', t, [[650, 100], [700, 280], [650, 460]]);
    put(L, 'pasttitan', t, [[380, 200], [380, 360]]);
    put(L, 'bonetitan', t, [[300, 230], [300, 330]]);
  } },
  ultrabros: { name: 'Ultra Brothers', build: (L, t) => { block(L, 'ultraleo', t, 1, 1, 150, 60); block(L, 'ultrajack', t, 1, 1, 220, 60); block(L, 'ultraace', t, 1, 1, 290, 60); block(L, 'ultraseven', t, 1, 1, 360, 60); block(L, 'ultrataro', t, 1, 1, 430, 60); } },
  monsters: { name: 'Monster Army', build: (L, t) => { block(L, 'giant', t, 1, 2, 140, 120); block(L, 'dragon', t, 1, 2, 300, 160); block(L, 'megaknight', t, 1, 3, 220, 90); block(L, 'titan', t, 1, 2, 380, 160); } },
  theduck: { name: 'The Duck', build: (L, t) => { block(L, 'duck', t, 1, 1, 200, 40); block(L, 'healer', t, 1, 2, 300, 120); } },
  bigtech: { name: 'Big Tech', build: (L, t) => { block(L, 'oncall', t, 1, 4, 110, 50); block(L, 'zuck', t, 1, 2, 160, 90); block(L, 'altman', t, 1, 2, 230, 90); block(L, 'jensen', t, 1, 1, 270, 40); block(L, 'swe', t, 1, 2, 300, 90); block(L, 'elon', t, 1, 2, 340, 90); } },
  startup: { name: 'Startup', build: (L, t) => { block(L, 'squire', t, 1, 9, 110, 30); block(L, 'nathan', t, 1, 2, 160, 90); block(L, 'spy', t, 1, 3, 200, 60); block(L, 'oncall', t, 1, 5, 230, 44); block(L, 'swe', t, 1, 3, 300, 60); block(L, 'holmes', t, 1, 1, 340, 40); } },
  critters: { name: 'Big animals', build: (L, t) => { block(L, 'armadillo', t, 1, 2, 130, 120); block(L, 'bigbird', t, 1, 2, 200, 120); block(L, 'squirrel', t, 4, 10, 250, 16); block(L, 'monkey', t, 1, 6, 340, 40); } },
  storm:   { name: 'Storm front', build: (L, t) => { block(L, 'squire', t, 1, 10, 110, 30); block(L, 'musketeer', t, 1, 6, 200, 40); block(L, 'storm', t, 1, 4, 280, 60); block(L, 'healer', t, 1, 3, 340, 70); } },
};
const SCENARIOS = {
  uprising: { name: 'Farmers vs Giants', sides: ['mob', 'giants'] },
  wall:     { name: 'Shield wall vs Berserkers', sides: ['wall', 'rush'] },
  archers:  { name: 'Archer duel', sides: ['archers', 'archers'] },
  magic:    { name: 'Wizard chaos', sides: ['magic', 'mob'] },
  nuts:     { name: 'Squirrels vs LeBron', sides: ['nuts', 'king'] },
  clash:    { name: 'Clash Royale vs Year of the Dragon', sides: ['clash', 'lunar'] },
  party:    { name: 'Another One vs School of fish', sides: ['party', 'school'] },
  kaiju:    { name: 'Ultraman vs Peasant mob', sides: ['kaiju', 'mob'] },
  beef:     { name: 'Kendrick vs Drake', sides: ['tde', 'ovo'] },
  tech:     { name: 'Big Tech vs Startup', sides: ['bigtech', 'startup'] },
  jojo:     { name: 'The Joestars vs DIO', sides: ['joestars', 'world'] },
  minions:  { name: 'Gru vs Hidden Leaf', sides: ['gru', 'leaf'] },
  duck:     { name: 'The Duck vs Peasant mob', sides: ['theduck', 'mob'] },
  aot:      { name: 'Attack on Titan', sides: ['corps', 'titans'] },
  trost:    { name: 'AoT: The Battle of Trost', sides: ['trostHumans', 'trostTitans'], map: 'trost', unlimited: true },
  maria:    { name: 'AoT: Retaking Wall Maria', sides: ['corps850', 'warriors850'], map: 'shiganshina', unlimited: true },
  liberio:  { name: 'AoT: The Liberio raid', sides: ['liberioMarley', 'liberioRaid'], map: 'liberio', unlimited: true },
  paradis:  { name: 'AoT: Marley\'s raid on Paradis', sides: ['yeagerists', 'marleyRaid'], map: 'shiganshina', unlimited: true },
  heaven:   { name: 'AoT: The Rumbling (Fort Salta)', sides: ['alliance', 'rumbling'], map: 'rumbling', unlimited: true },
  ultra:    { name: 'Ultra Brothers vs the Monster Army', sides: ['ultrabros', 'monsters'] },
  gpus:     { name: 'Datacenter vs Peasant mob', sides: ['datacenter', 'mob'] },
  animals:  { name: 'Big animals vs Shield wall', sides: ['critters', 'wall'] },
  reform:   { name: 'Reformation vs Tung tung tung', sides: ['reform', 'sahur'] },
  march:    { name: 'Peaceful march vs Berserker rush', sides: ['march', 'rush'] },
  circus:   { name: 'Circus vs Farm', sides: ['circus', 'farm'] },
  pirates:  { name: 'Pirates vs Robots', sides: ['crew', 'forest'] },
  love:     { name: 'Love and hexes vs Shield wall', sides: ['love', 'wall'] },
  ninjas:   { name: 'Ninjas vs Knights', sides: ['clan', 'knights'] },
  sumo:     { name: 'Sumo vs Storm', sides: ['stable', 'storm'] },
};

Object.assign(PRESETS, EXTRA_PRESETS);
Object.assign(SCENARIOS, EXTRA_SCENARIOS);

function presetArmy(key, team) {
  const L = [];
  PRESETS[key].build(L, team);
  return decodeArmy(encodeArmy(L.filter(a => inField(a.x, a.z))), team, budgetNow());
}

// Replaces one side's deployment and its standing units.
function setArmy(team, list) {
  G.armies[team] = list;
  if (W.state !== 'place') return;
  W.units = W.units.filter(u => u.team !== team);
  for (const a of list) W.units.push(new Unit(a.key, team, a.x, a.z));
}

function armyChanged(team) {
  hud();
  if (G.mode === 'online') Net.armyChanged(team);
}

function placeAt(team, key, x, z) {
  x = Math.round(x); z = Math.round(z);
  if (!inField(x, z) || teamAt(x) !== team) return false;
  if (groundH(x, z) > 160) return false;   // not on top of a tree trunk or a tower
  if (spent(team) + TYPES[key].cost > budgetNow()) { toast(`${TEAM[team].name} is out of gold.`); return false; }
  G.armies[team].push({ key, x, z });
  W.units.push(new Unit(key, team, x, z));
  SFX.play('click');
  armyChanged(team);
  return true;
}

function eraseAt(x, z, r) {
  for (const team of [0, 1]) {
    if (!G.editable[team]) continue;
    const keep = G.armies[team].filter(a => (a.x - x) ** 2 + (a.z - z) ** 2 > r * r);
    if (keep.length !== G.armies[team].length) { setArmy(team, keep); armyChanged(team); }
  }
}

// ---------- battle flow ----------
const SPEEDS = [0.3, 1, 2, 4, 8];
const speedLabel = v => `${v}\u00d7`;
function setSpeed(v) {
  G.speed = v;
  for (const b of document.querySelectorAll('.spd')) b.setAttribute('aria-pressed', String(+b.dataset.speed === v));
}

// Height of the tallest giant-sized unit on the field (Ultraman), for framing the camera.
const tallest = () => W.units.reduce((m, u) => (u.t.colossal ? Math.max(m, 68 * u.S) : m), 0);

// Switches the battlefield: its physics (gravity, ice, lava) and its scenery.
function applyMap(id) {
  if (!MAPS[id]) return;
  G.map = id;
  setEnv(id);
  View.setMap(id);
  $('mapSel').value = id;
}

function startBattle(seed) {
  setEnv(G.map);
  NEXT_ID = 1; seedRng(seed);
  W.units = [];
  for (const team of [0, 1]) for (const a of G.armies[team]) W.units.push(new Unit(a.key, team, a.x, a.z));
  W.projs = []; W.parts = []; W.flashes = []; W.bolts = []; W.beams = []; W.hazards = []; W.callouts = []; W.lost = [0, 0]; W.fx = []; W.timers = [];
  W.total = [G.armies[0].length, G.armies[1].length];
  W.time = 0; W.battleTime = 0; W.state = 'battle'; W.over = false; W.winner = -1; W.endT = 0;
  G.bannerShown = false; hideBanner(); hover = null;
  if (tallest()) View.resetView(tallest());
  SFX.play('horn'); hud();
}

function backToDeploy() {
  W.state = 'place'; W.over = false; W.projs = []; W.parts = []; W.flashes = []; W.bolts = []; W.beams = []; W.hazards = []; W.callouts = []; W.fx = []; W.timers = [];
  W.units = [];
  setArmy(0, G.armies[0]); setArmy(1, G.armies[1]);
  G.bannerShown = false; hideBanner(); hud();
}

function step() {
  const active = W.state === 'battle' || W.state === 'over';
  W.time += DT;
  for (const u of W.units) updateUnit(u, W, active);
  separate(W.units);
  for (const u of W.units) if (!(u.frozen > 0)) stepBody(u.body);   // frozen bodies hang where they are
  updateProjectiles(W);
  updateParticles(W);
  if (W.shake > 0) W.shake = Math.max(0, W.shake - DT * 30);
  if (W.state === 'battle') { W.battleTime += DT; checkWin(); }
}

function checkWin() {
  const alive = [0, 0];
  for (const u of W.units) if (u.alive) alive[u.home]++;
  if (alive[0] && alive[1] && W.battleTime < 240) return;
  W.state = 'over'; W.over = true; W.endT = W.time;
  W.winner = alive[0] === alive[1] ? -1 : alive[0] > alive[1] ? 0 : 1;
  if (G.mode === 'online') Net.battleEnded(W.winner);
}

// Replays a battle forward without drawing, for someone arriving after it started.
function fastForward(steps) {
  G.fastForward = true;
  for (let i = 0; i < steps && W.state === 'battle'; i++) step();
  G.fastForward = false;
}

function fightPressed() {
  SFX.unlock();
  if (G.mode === 'online') { Net.fightPressed(); return; }
  if (W.state === 'place') {
    if (!G.armies[0].length || !G.armies[1].length) { toast('Place at least one unit on each side.'); return; }
    startBattle((Math.random() * 4294967296) >>> 0);
  } else backToDeploy();
}

// ---------- page chrome ----------
let toastTimer = 0;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2200);
}

function showBanner() {
  G.bannerShown = true;
  const w = W.winner, seat = G.mode === 'online' ? Net.seat() : null;
  const title = $('bannerTitle');
  title.className = w === 0 ? 'red' : w === 1 ? 'blue' : '';
  if (seat !== null) title.textContent = w === -1 ? 'Draw' : w === seat ? 'You win!' : 'You lose';
  else title.textContent = w === -1 ? 'Nobody wins' : `${TEAM[w].name} wins!`;
  $('bannerStats').textContent = `Red lost ${W.lost[0]} of ${W.total[0]} \u00b7 Blue lost ${W.lost[1]} of ${W.total[1]} \u00b7 ${Math.round(W.endT)} s`;
  $('againBtn').textContent = G.mode === 'online' ? 'Next round' : 'Rewind battle';
  $('banner').hidden = false;
}
function hideBanner() { $('banner').hidden = true; }

function canEdit() {
  return W.state === 'place' && !G.countdown && (G.mode === 'sandbox' || Net.canEdit());
}

function hud() {
  const budget = budgetNow();
  for (const team of [0, 1]) {
    const n = G.armies[team].length;
    let alive = 0;
    for (const u of W.units) if (u.home === team && u.alive) alive++;
    $(`count${team}`).textContent = W.state === 'place' ? `${n} unit${n === 1 ? '' : 's'}` : `${alive} of ${W.total[team]} standing`;
    $(`gold${team}`).textContent = W.state !== 'place' ? `${W.lost[team]} down` : G.hidden[team] ? 'army hidden' : `${fmt(spent(team))} / ${budget === Infinity ? 'no limit' : fmt(budget)}`;
  }
  const c = G.mode === 'online' ? Net.controls() : W.state === 'place'
    ? { label: 'Fight!', sub: 'or press Space', disabled: false, ready: false }
    : { label: 'Rewind', sub: 'back to deployment', disabled: false, ready: false };
  $('fightLabel').textContent = c.label; $('fightSub').textContent = c.sub;
  $('fightBtn').disabled = c.disabled; $('fightBtn').classList.toggle('is-ready', !!c.ready);
  const edit = canEdit();
  $('dock').classList.toggle('locked', !edit);
  $('clearBtn').disabled = !edit; $('presetSel').disabled = !edit;
  $('budgetBtn').disabled = !edit || (G.mode === 'online' && !Net.isHost());
  $('mapSel').disabled = !edit || (G.mode === 'online' && !Net.isHost());
  $('budgetBtn').textContent = `Budget ${budget === Infinity ? '\u221e' : fmt(budget)}`;
  $('hint').hidden = !edit;
}

function selectTool(key) {
  G.tool = key;
  for (const b of document.querySelectorAll('.card')) b.setAttribute('aria-pressed', String(b.dataset.key === key));
  const t = TYPES[key];
  $('hintUnit').textContent = t ? `${t.name}: ${t.cost} gold, ${t.hp} HP. ${t.blurb}` : 'Eraser: click or drag over units to send them home.';
}

// ---------- unit categories ----------
// Each unit belongs to one or more categories; the tabs above the tray filter by them.
const CAT_LISTS = {
  'Classic': 'peasant squire hoplite berserker knight ninja archer musketeer thrower bomber wizard storm healer sumo giant',
  'Whimsical': 'chicken squirrel grandma fishmonger scarecrow monkey jester pirate cupid bard disco witch robot treant fish databrick miner dragon tung armadillo duck gpu squirrelking',
  'Famous people': 'lebron djkhaled kendrick drake paak nicki augustine luther bonhoeffer mlk pastorhans elon zuck jensen spy altman swe oncall nathan holmes',
  'Anime & games': 'hogrider megaknight bigbird minion gru joseph jotaro dio naruto',
  'Ultraman': 'ultraman',
  'Attack on Titan': 'titan scout eren',
  'Nvidia vs China': 'jensen gpu',
};
const CAT_PREFIX = [['op_', 'One Piece'], ['mv_', 'Marvel'], ['od_', 'The Odyssey'], ['lr_', 'Lord of the Rings'], ['sw_', 'Star Wars'], ['dc_', 'DC'], ['opm_', 'One Punch Man'], ['db_', 'Dragon Ball'], ['pk_', 'Pokémon'], ['mc_', 'Minecraft'], ['ultra', 'Ultraman']];
// Units added by the Attack on Titan, East India Company / Walmart and Nvidia / China files, in ORDER.
const CAT_RANGES = [['garrison', 'pasttitan', 'Attack on Titan'], ['eicclerk', 'semitruck', 'EIC vs Walmart'], ['jensenceo', 'hwengineer', 'Nvidia vs China']];
const CATEGORY_ORDER = ['Classic', 'Whimsical', 'Famous people', 'Anime & games', 'Attack on Titan', 'Ultraman', 'EIC vs Walmart', 'Nvidia vs China',
  'One Piece', 'Marvel', 'The Odyssey', 'Lord of the Rings', 'Star Wars', 'DC', 'One Punch Man'];
function categoriesOf(key) {
  const out = new Set(), t = TYPES[key];
  if (t && t.cat) out.add(t.cat);
  for (const [cat, list] of Object.entries(CAT_LISTS)) if (list.split(' ').includes(key)) out.add(cat);
  for (const [p, cat] of CAT_PREFIX) if (key.startsWith(p)) out.add(cat);
  const i = ORDER.indexOf(key);
  for (const [a, b, cat] of CAT_RANGES) { const ia = ORDER.indexOf(a), ib = ORDER.indexOf(b); if (ia >= 0 && i >= ia && i <= ib) out.add(cat); }
  if (!out.size) out.add('Other');
  return [...out];
}

function initTray() {
  const tray = $('tray');
  ORDER.forEach(key => {
    const b = document.createElement('button');
    b.className = 'card'; b.dataset.key = key; b.type = 'button';
    b.dataset.cats = categoriesOf(key).join('|');
    const t = TYPES[key];
    b.innerHTML = `<canvas class="portrait" aria-hidden="true"></canvas><span class="card-name"></span><span class="card-cost"></span>`;
    b.querySelector('.card-name').textContent = t.name;
    b.querySelector('.card-cost').textContent = `${t.cost}`;
    b.title = `${t.name}: ${t.blurb}`;
    b.addEventListener('click', () => { SFX.unlock(); selectTool(key); });
    tray.appendChild(b);
    const cv2 = b.querySelector('canvas');
    requestAnimationFrame(() => View.portrait(cv2, key));
  });
  // The eraser is pinned at the start of the tray.
  const er = $('eraserBtn');
  er.addEventListener('click', () => { SFX.unlock(); selectTool('erase'); });
  drawEraser(er.querySelector('canvas'));
  // Category tabs, with how many units each holds.
  const counts = {};
  for (const key of ORDER) for (const c of categoriesOf(key)) counts[c] = (counts[c] || 0) + 1;
  const cats = ['All', ...CATEGORY_ORDER.filter(c => counts[c]), ...Object.keys(counts).filter(c => !CATEGORY_ORDER.includes(c))];
  const bar = $('cats');
  for (const c of cats) {
    const b = document.createElement('button');
    b.className = 'cat'; b.type = 'button'; b.dataset.cat = c;
    b.innerHTML = `<span></span><span class="cat-n"></span>`;
    b.firstChild.textContent = c;
    b.lastChild.textContent = c === 'All' ? ORDER.length : counts[c];
    b.addEventListener('click', () => showCategory(c));
    bar.appendChild(b);
  }
  let saved = 'All';
  try { saved = localStorage.getItem('battle.cat') || 'All'; } catch (e) { /* storage blocked */ }
  showCategory(cats.includes(saved) ? saved : 'All');
}

// Shows only the units in one category (and keeps the selection if it's still visible).
function showCategory(cat) {
  G.cat = cat;
  for (const b of document.querySelectorAll('.cat')) b.setAttribute('aria-pressed', String(b.dataset.cat === cat));
  for (const b of $('tray').querySelectorAll('.card')) b.hidden = cat !== 'All' && !b.dataset.cats.split('|').includes(cat);
  $('tray').scrollLeft = 0;
  try { localStorage.setItem('battle.cat', cat); } catch (e) { /* storage blocked */ }
  const vis = visibleUnits();
  if (G.tool !== 'erase' && vis.length && !vis.includes(G.tool)) selectTool(vis[0]);
  else selectTool(G.tool);
}
const visibleUnits = () => [...$('tray').querySelectorAll('.card')].filter(b => !b.hidden).map(b => b.dataset.key);

function drawEraser(c) {
  const dpr = window.devicePixelRatio || 1, w = c.clientWidth || 64, h = c.clientHeight || 56;
  c.width = w * dpr; c.height = h * dpr;
  const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
  x.translate(w / 2, h / 2); x.rotate(-0.5);
  x.fillStyle = "#f08072"; x.strokeStyle = PAL.ink; x.lineWidth = 2;
  x.beginPath(); x.roundRect(-16, -9, 32, 18, 4); x.fill(); x.stroke();
  x.fillStyle = '#fbf3e2'; x.beginPath(); x.roundRect(4, -9, 12, 18, [0, 4, 4, 0]); x.fill(); x.stroke();
}

function fillPresetSelect() {
  const sel = $('presetSel');
  sel.innerHTML = '';
  const add = (value, text) => { const o = document.createElement('option'); o.value = value; o.textContent = text; sel.appendChild(o); };
  if (G.mode === 'sandbox') {
    add('', 'Load a battle\u2026');
    for (const [k, s] of Object.entries(SCENARIOS)) add('s:' + k, s.name);
  } else add('', 'Load an army\u2026');
  for (const [k, p] of Object.entries(PRESETS)) add('p:' + k, (G.mode === 'sandbox' ? 'Both sides: ' : '') + p.name);
}

function loadPreset(v) {
  if (!v) return;
  const [kind, key] = v.split(':');
  if (kind === 's') {
    const s = SCENARIOS[key];
    // Lore battles bring their own battlefield, and armies bigger than any budget.
    if (s.map && MAPS[s.map]) applyMap(s.map);
    if (s.unlimited) G.budgetIdx = G.budgets.length - 1;
    setArmy(0, presetArmy(s.sides[0], 0)); setArmy(1, presetArmy(s.sides[1], 1));
    armyChanged(0); armyChanged(1);
  } else {
    for (const team of [0, 1]) if (G.editable[team]) { setArmy(team, presetArmy(key, team)); armyChanged(team); }
  }
}

// ---------- canvas, input, loop ----------
const cv = $('cv');
const touches = new Map();
let drag = null, hover = null;

function resize() {
  const r = cv.getBoundingClientRect();
  const top = $('topbar').getBoundingClientRect().bottom - r.top;
  const bottom = r.bottom - $('dock').getBoundingClientRect().top;
  View.resize(r.width, r.height, top + 6, bottom + 6);
}

function canvasPt(e) { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }

function applyTool(sx, sy, erase) {
  const g = View.pick(sx, sy);
  if (!g) return;
  const { x, z } = g;
  if (erase) { eraseAt(x, z, 26); return; }
  const team = teamAt(x);
  if (team < 0 || !inField(x, z)) return;
  if (!G.editable[team]) { if (!drag || !drag.warned) toast(`That's ${TEAM[team].name}'s side.`); if (drag) drag.warned = true; return; }
  const gap = 18 * TYPES[G.tool].S * Math.sqrt(TYPES[G.tool].fat || 1);
  if (drag && drag.last && (drag.last.x - x) ** 2 + (drag.last.z - z) ** 2 < gap * gap) return;
  if (placeAt(team, G.tool, x, z) && drag) drag.last = { x, z };
}

function updateHover(sx, sy) {
  const g = View.pick(sx, sy);
  if (!g) { hover = null; return; }
  const team = teamAt(g.x);
  hover = { x: g.x, z: g.z, key: G.tool, team: Math.max(0, team), erase: G.tool === 'erase', ok: team >= 0 && inField(g.x, g.z) && G.editable[team] };
}

function pinchInfo() {
  const [a, b] = [...touches.values()];
  return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
}

// Left drag paints units while deploying and turns the camera during a battle. Right drag turns the camera
// (a right click without dragging removes units). Shift or middle drag pans. Two fingers pinch and pan.
cv.addEventListener('pointerdown', e => {
  SFX.unlock();
  cv.setPointerCapture(e.pointerId);
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (touches.size === 2) { drag = { mode: 'pinch', ...pinchInfo() }; return; }
  if (touches.size > 2) return;
  const [sx, sy] = canvasPt(e);
  const base = { x: e.clientX, y: e.clientY, sx, sy, moved: 0, last: null };
  if (e.button === 1 || (e.button === 0 && e.shiftKey)) drag = { ...base, mode: 'pan' };
  else if (e.button === 2) drag = { ...base, mode: 'rotate', clickErase: canEdit() };
  else if (canEdit()) {
    drag = { ...base, mode: G.tool === 'erase' ? 'erase' : 'paint' };
    applyTool(sx, sy, drag.mode === 'erase');
  } else drag = { ...base, mode: 'rotate' };
});
cv.addEventListener('pointermove', e => {
  if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const [sx, sy] = canvasPt(e);
  if (e.pointerType === 'mouse') updateHover(sx, sy);
  if (!drag) return;
  if (drag.mode === 'pinch') {
    if (touches.size < 2) return;
    const p = pinchInfo();
    View.zoom(drag.d / p.d); View.pan(p.mx - drag.mx, p.my - drag.my);
    Object.assign(drag, p);
    return;
  }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
  if (drag.mode === 'rotate') View.rotate(dx, dy);
  else if (drag.mode === 'pan') View.pan(dx, dy);
  else if (canEdit()) applyTool(sx, sy, drag.mode === 'erase');
});
function endPointer(e) {
  touches.delete(e.pointerId);
  if (drag && drag.mode === 'rotate' && drag.clickErase && drag.moved < 5 && canEdit()) applyTool(drag.sx, drag.sy, true);
  if (!touches.size || (drag && drag.mode === 'pinch')) drag = null;
}
cv.addEventListener('pointerup', endPointer);
cv.addEventListener('pointercancel', endPointer);
cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hover = null; });
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => { e.preventDefault(); View.zoom(e.deltaY > 0 ? 1.1 : 1 / 1.1); }, { passive: false });

function tickCountdown(dt) {
  const c = G.countdown, el = $('countdown');
  const before = Math.ceil(c.t);
  c.t -= dt;
  const now = Math.ceil(c.t);
  if (c.t <= 0) { G.countdown = null; el.hidden = true; c.done(); return; }
  el.hidden = false; el.textContent = String(now);
  if (now !== before) SFX.play('tick');
}

let acc = 0, lastT = performance.now(), frameN = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - lastT) / 1000);
  lastT = now; G.clock += dt;
  if (G.countdown) tickCountdown(dt);
  // Game speed only changes how many fixed steps run per frame, so every speed plays out the same battle.
  acc += dt * G.speed;
  const maxSteps = Math.ceil(G.speed * 2) + 3;
  let n = 0;
  while (acc >= DT && n < maxSteps) { step(); acc -= DT; n++; }
  if (n === maxSteps) acc = 0;
  if (W.state === 'over' && !G.bannerShown && W.time - W.endT > 1.2) showBanner();
  // ZA WARUDO: the world flashes inverted, then goes grey until time resumes.
  const filter = W.timeStop ? (W.timeStop.t > 2.75 ? 'invert(1) hue-rotate(180deg)' : 'grayscale(1) contrast(1.15)') : '';
  if (cv.style.filter !== filter) cv.style.filter = filter;
  View.render(W, { clock: G.clock, placing: W.state === 'place', editable: G.editable, ghost: W.state === 'place' && canEdit() ? hover : null, reducedMotion });
  if (++frameN % 12 === 0) hud();
  requestAnimationFrame(frame);
}

function wireControls() {
  $('fightBtn').addEventListener('click', fightPressed);
  $('againBtn').addEventListener('click', () => { if (G.mode === 'online') Net.nextRound(); else backToDeploy(); });
  $('clearBtn').addEventListener('click', () => { for (const t of [0, 1]) if (G.editable[t]) { setArmy(t, []); armyChanged(t); } });
  $('presetSel').addEventListener('change', e => { loadPreset(e.target.value); e.target.value = ''; });
  $('mapSel').addEventListener('change', e => {
    applyMap(e.target.value);
    toast(`${MAPS[G.map].name}: ${MAPS[G.map].blurb}`);
    if (G.mode === 'online') Net.settingsChanged();
    hud();
  });
  $('budgetBtn').addEventListener('click', () => {
    G.budgetIdx = (G.budgetIdx + 1) % G.budgets.length;
    if (G.mode === 'online' && G.budgetIdx === G.budgets.length - 1) G.budgetIdx = 0; // online matches keep a limit
    for (const t of [0, 1]) if (G.editable[t]) { setArmy(t, decodeArmy(encodeArmy(G.armies[t]), t, budgetNow())); armyChanged(t); }
    if (G.mode === 'online') Net.settingsChanged();
    hud();
  });
  for (const b of document.querySelectorAll('.spd')) b.addEventListener('click', () => setSpeed(+b.dataset.speed));
  $('soundBtn').addEventListener('click', () => { SFX.unlock(); const m = SFX.toggle(); $('soundBtn').setAttribute('aria-pressed', String(!m)); $('soundBtn').textContent = m ? 'Sound off' : 'Sound on'; });
  $('zoomIn').addEventListener('click', () => View.zoom(0.8));
  $('zoomOut').addEventListener('click', () => View.zoom(1.25));
  $('viewBtn').addEventListener('click', () => View.resetView(tallest()));
  const orbit = on => { View.setAuto(on); $('orbitBtn').setAttribute('aria-pressed', String(on)); };
  $('orbitBtn').addEventListener('click', () => orbit(!View.isAuto()));
  window.addEventListener('keydown', e => {
    if (e.target.closest('input, select, textarea')) return;
    if (e.code === 'Space') { e.preventDefault(); if (!$('fightBtn').disabled) fightPressed(); }
    else if (/^Digit[1-9]$/.test(e.code)) { const k = visibleUnits()[+e.code.slice(5) - 1]; if (k) selectTool(k); }
    else if (e.key === 'e' || e.key === 'E') selectTool('erase');
    else if (e.key === 'r' || e.key === 'R') View.resetView(tallest());
    else if (e.key === 'c' || e.key === 'C') orbit(!View.isAuto());
    else if (e.key === '[' || e.key === ']') {
      const i = SPEEDS.indexOf(G.speed) + (e.key === ']' ? 1 : -1);
      if (SPEEDS[i]) { setSpeed(SPEEDS[i]); toast(`Speed ${speedLabel(G.speed)}`); }
    }
    else if (e.key === 'ArrowLeft') View.rotate(-30, 0);
    else if (e.key === 'ArrowRight') View.rotate(30, 0);
    else if (e.key === 'ArrowUp') View.rotate(0, -20);
    else if (e.key === 'ArrowDown') View.rotate(0, 20);
  });
  const ro = new ResizeObserver(resize);
  [cv, $('topbar'), $('dock')].forEach(el => ro.observe(el));
}

function start(data) {
  data = data || {};
  if (!View.init(cv)) { $('noGl').hidden = false; return; }
  resize();
  selectTool('peasant'); initTray(); fillPresetSelect(); wireControls();
  for (const id of MAP_ORDER) { const o = document.createElement('option'); o.value = id; o.textContent = `Map: ${MAPS[id].name}`; $('mapSel').appendChild(o); }
  applyMap(MAPS[data.map] ? data.map : 'meadow');
  if (Number.isInteger(data.budgetIdx) && G.budgets[data.budgetIdx] !== undefined) G.budgetIdx = data.budgetIdx;
  if (data.armies && Array.isArray(data.armies)) {
    for (const t of [0, 1]) setArmy(t, decodeArmy(data.armies[t], t, budgetNow()));
  } else loadPreset('s:uprising');
  window.claude?.hot?.snapshot?.(() => ({ armies: G.armies.map(encodeArmy), budgetIdx: G.budgetIdx, map: G.map }));
  hud();
  requestAnimationFrame(t => { lastT = t; frame(t); });
  Net.init();
}
