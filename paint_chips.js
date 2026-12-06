'use strict';
// How the AI chip race looks: superchips and server racks, agents, drones, robot dogs and kung-fu robots,
// an electric car, a robot vacuum, the DeepSeek whale and Labubus; and the data centre, Shenzhen market and keynote hall.
// Visual only.

(() => {
  const V = () => new THREE.Vector3();
  const q1 = V(), q2 = V(), q3 = V(), q4 = V(), q5 = V(), q6 = V(), q7 = V(), q8 = V();
  const now = () => performance.now() / 1000;
  const NV = '#76b900';
  const hue = (t, s = 0.9, l = 0.6) => '#' + new THREE.Color().setHSL(((t % 1) + 1) % 1, s, l).getHexString();

  // ---------- outfits ----------
  Object.assign(LOOK, {
    jensenceo: LOOK.jensen,
    cudadev: { torso: '#1e1f24', limbs: '#1e1f24', legs: '#3a4a6a', boot: '#f4f4f4', belt: 'main' },
    gamer: { legs: '#2b2b30', boot: '#f4f4f4' },
    twin: { torso: '#e8ecf0', limbs: '#e8ecf0', legs: '#3a3a44', boot: '#2b2b30', belt: 'main' },
    isaac: { torso: '#e8ecf0', limbs: '#c9ced6', legs: '#c9ced6', head: '#e8ecf0', hands: '#2b2b30', boot: '#2b2b30', belt: 'main', boxy: true },
    cooler: { torso: '#2f5f9a', limbs: '#2f5f9a', legs: '#2f5f9a', boot: '#1f1b22', belt: 'main' },
    dronepilot: { legs: '#4a4f58', boot: '#2b2b30' },
    kungfubot: { torso: '#3a3d44', limbs: '#2b2d33', legs: '#2b2d33', head: '#3a3d44', hands: '#1a1a1e', boot: '#1a1a1e', belt: 'main', boxy: true },
    tiktok: { torso: '#1a1a1e', limbs: '#25f4ee', legs: '#2b2b30', boot: '#fe2c55', belt: 'main' },
    hwengineer: { torso: '#6a6e78', limbs: '#6a6e78', legs: '#3a4a6a', boot: '#2b2b30' },
  });
  SKIN_OF.jensenceo = SKIN_OF.jensen;

  // ---------- heads ----------
  function hair(P, H, f, up, r, S, hex, col, lift = 1.2, ry = 7.2) {
    P.axes(P.dome, P.at(q1, H, up, lift * S), r, up, f, 8.6 * S, ry * S, 8.6 * S, col(hex));
  }
  function headphones(P, H, f, up, r, S, cup, band) {
    P.axes(P.torus, P.at(q1, H, up, 2 * S), r, f, up, 8.8 * S, 8.8 * S, 8.8 * S, C(band || '#1a1a1e'));
    for (const sd of [-1, 1]) P.axes(P.sph, P.at(q1, H, r, sd * 8.4 * S), r, up, f, 2 * S, 3.6 * S, 3.6 * S, cup);
  }
  HATS.chip_hoodie = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, ['#2b1d16', '#6b4a2e', '#1d1a1a'][u.id % 3], col);
    this.axes(this.dome, this.at(q1, H, f, -3.5 * S, up, -3 * S), r, up, f, 9.6 * S, 6 * S, 9 * S, col('#1e1f24'));
    headphones(this, H, f, up, r, S, C(NV));
    this.axes(this.box, this.at(q1, u.body.pts[J.CHEST], f, 6.8 * S, up, 1 * S), r, up, f, 6 * S, 1.2 * S, 0.6 * S, C(NV));
  };
  HATS.chip_headset = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, ['#3a2a22', '#a07a4a', '#1d1a1a', '#6b4a2e'][u.id % 4], col);
    const rgb = C(hue(now() * 0.5 + u.id * 0.17));
    this.axes(this.torus, this.at(q1, H, up, 2 * S), r, f, up, 8.8 * S, 8.8 * S, 8.8 * S, C('#151418'));
    for (const sd of [-1, 1]) {
      this.axes(this.sph, this.at(q1, H, r, sd * 8.4 * S), r, up, f, 2.4 * S, 4 * S, 4 * S, C('#151418'));
      this.ball(this.gsph, this.at(q1, H, r, sd * 10.4 * S), 1.8 * S, rgb);
    }
    this.seg(this.cyl, this.at(q1, H, r, 8.6 * S, up, -1 * S), this.at(q2, H, r, 4 * S, f, 7 * S, up, -4 * S), 0.4 * S, C('#151418'));
  };
  HATS.chip_vr = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, ['#6b4a2e', '#2b2b30', '#c9a46a'][u.id % 3], col);
    this.axes(this.box, this.at(q1, H, f, 7 * S, up, 0.8 * S), r, up, f, 11 * S, 4.4 * S, 4 * S, C('#e8ecf0'));
    this.axes(this.box, this.at(q1, H, f, 9.1 * S, up, 0.8 * S), r, up, f, 10 * S, 3.4 * S, 0.3 * S, C('#7fe8ff'));
    this.axes(this.torus, this.at(q1, H, up, 0.8 * S), r, up, f, 8.7 * S, 8.7 * S, 8.7 * S, C('#2b2b30'));
  };
  HATS.chip_isaac = function (u, H, f, up, r, S, team, col) {
    this.axes(this.box, this.at(q1, H, f, 6.9 * S, up, 1 * S), r, up, f, 11 * S, 3 * S, 0.6 * S, C('#1a1a1e'));
    this.axes(this.box, this.at(q1, H, f, 7.3 * S, up, 1 * S), r, up, f, 9 * S, 0.8 * S, 0.4 * S, C(u.learned ? '#ffd166' : NV));
    this.ball(this.gsph, this.at(q1, u.body.pts[J.CHEST], f, 7.2 * S, up, 1 * S), 1.4 * S, C(NV));
    this.seg(this.cyl, this.at(q1, H, up, 6 * S), this.at(q2, H, up, 10 * S), 0.4 * S, C('#9aa3ad'));
  };
  HATS.chip_kungfu = function (u, H, f, up, r, S, team, col) {
    this.axes(this.box, this.at(q1, H, f, 7 * S, up, 1 * S), r, up, f, 10 * S, 2 * S, 0.6 * S, C('#ffb347'));
    const B = u.body.pts;
    for (const j of [J.LELB, J.RELB, J.LKNEE, J.RKNEE]) this.ball(this.sph, B[j], 3.6 * S, C('#ff8a2a'));
  };
  HATS.chip_cooler = function (u, H, f, up, r, S, team, col) {
    this.axes(this.dome, this.at(q1, H, up, 2 * S), r, up, f, 9.4 * S, 6.4 * S, 9.4 * S, C('#f4f4f4'));
    this.axes(this.box, this.at(q1, H, up, 2.4 * S, f, 7.6 * S), r, up, f, 9 * S, 0.8 * S, 4 * S, C('#e8e8ea'));
    for (const sd of [-1, 1]) this.axes(this.torus, this.at(q1, H, f, 8 * S, up, 1 * S, r, sd * 2.8 * S), r, f, up, 2.4 * S, 2.4 * S, 2.4 * S, C('#9fd8ef'));
    const ch = u.body.pts[J.CHEST], tank = this.at(q2, ch, f, -8 * S, up, -4 * S);
    this.seg(this.cyl, this.at(q3, tank, up, -8 * S), this.at(q4, tank, up, 6 * S), 4 * S, C('#9fc8e8'));
    this.seg(this.cyl, this.at(q3, tank, up, 4 * S, r, 3 * S), u.body.pts[J.RHAND], 0.6 * S, C('#2b2b30'));
  };
  HATS.chip_pilot = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, '#3a2a22', col);
    this.axes(this.dome, this.at(q1, H, up, 2 * S), r, up, f, 9 * S, 5 * S, 9 * S, col(team.main));
    this.axes(this.box, this.at(q1, H, up, 2.6 * S, f, 8.4 * S), r, up, f, 9 * S, 0.8 * S, 5 * S, col(team.dark));
    this.seg(this.cyl, this.at(q1, H, r, 8 * S), this.at(q2, H, r, 4 * S, f, 7 * S, up, -4 * S), 0.4 * S, C('#151418'));
  };
  HATS.chip_trend = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, ['#1d1a1a', '#6b4a2e', '#e8cf8a'][u.id % 3], col);
    this.seg(this.cyl, this.at(q1, H, up, 4 * S), this.at(q2, H, up, 8.5 * S), 8 * S, C('#fe2c55'));
    this.seg(this.cyl, this.at(q1, H, up, 4 * S), this.at(q2, H, up, 4.8 * S), 11 * S, C('#fe2c55'));
    for (const sd of [-1, 1]) this.ball(this.sph, this.at(q1, H, r, sd * 8 * S, up, -1 * S), 1.2 * S, C('#f4f4f4'));
  };
  HATS.chip_engineer = function (u, H, f, up, r, S, team, col) {
    hair(this, H, f, up, r, S, ['#1d1a1a', '#3a2a22', '#6b4a2e'][u.id % 3], col);
    for (const sd of [-1, 1]) this.axes(this.torus, this.at(q1, H, f, 8 * S, up, 0.4 * S, r, sd * 2.8 * S), r, f, up, 2.4 * S, 2.4 * S, 2.4 * S, C('#e8e8ea'));
    this.axes(this.box, this.at(q1, H, f, 8 * S, up, 0.4 * S), r, up, f, 11 * S, 0.5 * S, 0.4 * S, C('#e8e8ea'));
    this.axes(this.box, this.at(q1, u.body.pts[J.CHEST], f, 6.8 * S, up, -2 * S, r, 3 * S), r, up, f, 3 * S, 4 * S, 0.8 * S, col(team.main));
  };

  // ---------- weapons ----------
  WEAPONS.chip_hose = function (u, side, col, h, d, X, Z, along) {
    this.seg(this.cyl, along(q1, -2), along(q2, 12), 1 * u.S, C('#9aa3ad'));
    this.ball(this.gsph, along(q1, 13), (u.act === 'attack' ? 1.8 : 1) * u.S, C('#9fe8ff'));
  };
  WEAPONS.chip_controller = function (u, side, col, h, d, X, Z, along) {
    this.axes(this.box, along(q1, 2), X, d, Z, 6 * u.S, 3 * u.S, 1.6 * u.S, C('#2b2b30'));
    this.seg(this.cyl, along(q1, 3), along(q2, 9), 0.25 * u.S, C('#9aa3ad'));
    this.ball(this.gsph, along(q1, 9), 0.6 * u.S, C('#ff5a5a'));
  };
  WEAPONS.chip_phone = function (u, side, col, h, d, X, Z, along) {
    this.axes(this.box, along(q1, 2), X, d, Z, 0.6 * u.S, 5 * u.S, 3 * u.S, C('#151418'));
    this.axes(this.box, this.at(q2, along(q1, 2), X, 0.35 * u.S), X, d, Z, 0.15 * u.S, 4.4 * u.S, 2.6 * u.S, C(hue(now() * 0.7 + u.id * 0.2, 0.9, 0.6)));
  };
  WEAPONS.chip_iron = function (u, side, col, h, d, X, Z, along) {
    this.seg(this.cyl, along(q1, -3), along(q2, 4), 1 * u.S, C('#3a6fd9'));
    this.seg(this.cyl, along(q1, 4), along(q2, 12), 0.35 * u.S, C('#c9d1dc'));
    this.ball(this.gsph, along(q1, 12.3), 0.6 * u.S, C('#ff8a2a'));
  };

  // ---------- bodies ----------
  // Chips on legs: a board standing on end with its dies on the front and two LED eyes.
  function chipBoard(P, u, f, up, r, S, team, col, o) {
    const B = u.body.pts, hd = B[J.HEAD], lk = B[J.LKNEE], rk = B[J.RKNEE];
    const bottom = q1.set((lk.x + rk.x) / 2, (lk.y + rk.y) / 2, (lk.z + rk.z) / 2);
    const h = Math.max(30 * S, bottom.distanceTo(hd) + 6 * S), w = o.w * S, th = 4 * S;
    const c = q2.set((bottom.x + hd.x) / 2, (bottom.y + hd.y) / 2, (bottom.z + hd.z) / 2);
    const dark = col('#1e1e22');
    for (const sd of [-1, 1]) {
      const ft = B[sd < 0 ? J.LFOOT : J.RFOOT];
      P.seg(P.cyl, P.at(q3, c, up, -h / 2 + 1 * S, r, sd * w * 0.28), ft, 1.4 * S, dark);
      P.ball(P.sph, ft, 2.4 * S, dark);
    }
    P.axes(P.box, c, r, up, f, w, h, th, col(o.pcb));
    P.axes(P.box, P.at(q3, c, f, th / 2 + 0.4 * S, up, -h * 0.05), r, up, f, w * 0.84, h * 0.7, 0.8 * S, col(o.sub));
    o.dies.forEach(([dx, dy, dw, dh]) => {
      P.axes(P.box, P.at(q3, c, f, th / 2 + 1.1 * S, r, dx * w, up, dy * h), r, up, f, dw * w, dh * h, 0.8 * S, col(o.die));
      P.axes(P.box, P.at(q3, c, f, th / 2 + 1.6 * S, r, dx * w - dw * w * 0.25, up, dy * h + dh * h * 0.25), r, up, f, dw * w * 0.2, dh * h * 0.2, 0.3 * S, C('#ffffff'));
    });
    for (const [hx, hy] of o.hbm || []) P.axes(P.box, P.at(q3, c, f, th / 2 + 1.1 * S, r, hx * w, up, hy * h), r, up, f, 0.12 * w, 0.12 * h, 1 * S, col('#2b2d33'));
    P.axes(P.box, P.at(q3, c, up, h / 2 - 1 * S, f, th * 0.4), r, up, f, w * 0.92, 1.4 * S, 1.6 * S, col(team.main));
    const eye = C(u.alive ? (u.heat > 0 ? '#ff5a2e' : o.eye) : '#3a3a3a');
    for (const sd of [-1, 1]) P.ball(P.gsph, P.at(q3, c, f, th / 2 + 1 * S, up, h * 0.4, r, sd * w * 0.2), 1.4 * S, eye);
    if (u.heat > 0) for (let k = 0; k < 2; k++) P.ball(P.puff, P.at(q3, c, up, h / 2 + (4 + k * 6 + Math.random() * 3) * S), (3 + Math.random() * 2) * S, C('#8a8f98'));
  }
  BODIES.chip_superchip = function (u, f, up, r, S, team, col) {
    chipBoard(this, u, f, up, r, S, team, col, { w: 20, pcb: '#24342a', sub: '#3c4e3c', die: '#b8c0ca', eye: '#9bff3a',
      dies: [[-0.2, 0.06, 0.3, 0.34], [0.2, 0.06, 0.3, 0.34]], hbm: [[-0.38, 0.26], [-0.38, -0.08], [0.38, 0.26], [0.38, -0.08], [-0.2, -0.24], [0.2, -0.24]] });
    this.axes(this.box, this.at(q3, q2, f, 2 * S + 1.2 * S, up, 0.06 * 30 * S), r, up, f, 0.8 * S, 9 * S, 0.4 * S, C(NV));
  };
  BODIES.chip_chip = function (u, f, up, r, S, team, col) {
    chipBoard(this, u, f, up, r, S, team, col, { w: 16, pcb: '#8a2228', sub: '#4a4e58', die: '#d8b45a', eye: '#ffe08a',
      dies: [[0, 0.06, 0.42, 0.38]], hbm: [[-0.36, 0.2], [0.36, 0.2], [-0.36, -0.1], [0.36, -0.1]] });
  };
  // A DGX rack: a tall cabinet with the gold metal-foam front, blinking lights, and a team band on top.
  BODIES.chip_rack = function (u, f, up, r, S, team, col) {
    const pe = u.P, g = groundH(pe.x, pe.z), F = q1.set(u.fx, 0, u.fz).normalize(), Rr = q2.set(-u.fz, 0, u.fx).normalize();
    const h = 56 * S, c = q3.set(pe.x, g + h / 2, pe.z);
    this.axes(this.box, c, Rr, _Y, F, 22 * S, h, 16 * S, col('#121418'));
    for (let k = 0; k < 5; k++) {
      const y = g + 6 * S + k * 10 * S;
      this.axes(this.box, q4.set(pe.x + F.x * 8.2 * S, y + 4 * S, pe.z + F.z * 8.2 * S), Rr, _Y, F, 19 * S, 8 * S, 0.6 * S, col('#b8933e'));
      this.axes(this.box, q4.set(pe.x + F.x * 8.6 * S, y + 4 * S, pe.z + F.z * 8.6 * S), Rr, _Y, F, 19 * S, 0.5 * S, 0.3 * S, col('#2b2b30'));
      const on = Math.sin(now() * 6 + k * 1.7 + u.id) > 0;
      this.ball(this.gsph, q4.set(pe.x + F.x * 8.8 * S + Rr.x * 8 * S, y + 7 * S, pe.z + F.z * 8.8 * S + Rr.z * 8 * S), 0.8 * S, C(u.alive && on ? '#9bff3a' : '#2a3a2a'));
    }
    this.axes(this.box, q4.set(pe.x, g + h + 1 * S, pe.z), Rr, _Y, F, 22.4 * S, 2 * S, 16.4 * S, col(team.main));
  };
  // An AI agent: a floating cube with a friendly face and a ring under it.
  BODIES.chip_agent = function (u, f, up, r, S, team, col) {
    const ch = u.body.pts[J.CHEST], bob = Math.sin(now() * 3 + u.id) * 2 * S;
    const F = q1.set(u.fx, 0, u.fz).normalize(), Rr = q2.set(-u.fz, 0, u.fx).normalize();
    const c = q3.set(ch.x, ch.y + bob, ch.z);
    this.axes(this.box, c, Rr, _Y, F, 11 * S, 11 * S, 11 * S, col('#1e2a22'));
    this.axes(this.box, this.at(q4, c, F, 5.6 * S), Rr, _Y, F, 9 * S, 9 * S, 0.4 * S, col('#101814'));
    for (const sd of [-1, 1]) this.axes(this.gsph, this.at(q4, c, F, 5.9 * S, Rr, sd * 2.4 * S, _Y, 1 * S), Rr, _Y, F, 1.2 * S, 1.8 * S, 0.4 * S, C(u.alive ? '#9bff3a' : '#2a3a2a'));
    this.axes(this.gtorus, this.at(q4, c, _Y, -9 * S), _X, _Y, _Z, 6 * S, 6 * S, 6 * S, C(team.light));
    this.axes(this.box, this.at(q4, c, _Y, 5.8 * S), Rr, _Y, F, 11.2 * S, 0.8 * S, 11.2 * S, col(team.main));
  };
  // A 5G tower: a lattice mast with antenna panels and a blinking light.
  BODIES.chip_tower = function (u, f, up, r, S, team, col) {
    const pe = u.P, g = groundH(pe.x, pe.z), H = 70 * S, steel = col('#b8bec8');
    const legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) {
      const [a, b] = legs[i], [a2, b2] = legs[(i + 1) % 4];
      this.seg(this.cyl, q1.set(pe.x + a * 9 * S, g, pe.z + b * 9 * S), q2.set(pe.x + a * 2.5 * S, g + H, pe.z + b * 2.5 * S), 0.8 * S, steel);
      for (let k = 0; k < 5; k++) {
        const t0 = k / 5, t1 = (k + 1) / 5, w0 = 9 - 6.5 * t0, w1 = 9 - 6.5 * t1;
        this.seg(this.cyl, q1.set(pe.x + a * w0 * S, g + H * t0, pe.z + b * w0 * S), q2.set(pe.x + a2 * w1 * S, g + H * t1, pe.z + b2 * w1 * S), 0.35 * S, steel);
      }
    }
    for (let k = 0; k < 3; k++) {
      const a = k / 3 * TAU + 0.3, cx = pe.x + Math.cos(a) * 4 * S, cz = pe.z + Math.sin(a) * 4 * S;
      this.axes(this.box, q1.set(cx, g + H - 6 * S, cz), q2.set(-Math.sin(a), 0, Math.cos(a)), _Y, q3.set(Math.cos(a), 0, Math.sin(a)), 4 * S, 12 * S, 1.2 * S, C('#f4f4f4'));
    }
    this.ball(this.gsph, q1.set(pe.x, g + H + 2 * S, pe.z), 1.4 * S, C(u.alive && Math.sin(now() * 4) > 0 ? '#ff3a3a' : '#5a1a1a'));
    this.axes(this.box, q1.set(pe.x, g + 4 * S, pe.z), _X, _Y, _Z, 14 * S, 8 * S, 14 * S, col('#5d6570'));
    this.axes(this.box, q1.set(pe.x, g + 8.4 * S, pe.z), _X, _Y, _Z, 14.4 * S, 1 * S, 14.4 * S, col(team.main));
  };
  // A quadcopter with spinning rotors and a camera underneath.
  BODIES.chip_drone = function (u, f, up, r, S, team, col) {
    const pe = u.body.pts[J.PELVIS], F = q1.set(u.fx, 0, u.fz).normalize(), Rr = q2.set(-u.fz, 0, u.fx).normalize();
    const c = q3.set(pe.x, pe.y + 8 * S, pe.z), dark = col('#2b2d33');
    this.axes(this.box, c, Rr, _Y, F, 8 * S, 3 * S, 10 * S, col('#d8dce2'));
    const spin = now() * 40;
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const tip = q4.set(c.x + (F.x * a + Rr.x * b) * 9 * S, c.y + 1 * S, c.z + (F.z * a + Rr.z * b) * 9 * S);
      this.seg(this.cyl, c, tip, 0.8 * S, dark);
      this.axes(this.cyl, tip, _X, _Y, _Z, 0.8 * S, 1.6 * S, 0.8 * S, dark);
      const ca = Math.cos(spin + a + b), sa = Math.sin(spin + a + b);
      this.seg(this.cyl, q5.set(tip.x + ca * 5 * S, tip.y + 1 * S, tip.z + sa * 5 * S), q6.set(tip.x - ca * 5 * S, tip.y + 1 * S, tip.z - sa * 5 * S), 0.35 * S, C('#9aa3ad'));
    }
    this.ball(this.sph, this.at(q4, c, _Y, -2.6 * S, F, 3 * S), 1.6 * S, dark);
    this.ball(this.gsph, this.at(q4, c, F, 5.2 * S), 0.8 * S, C(team.light));
  };
  // A robot dog: on four legs whatever its invisible body is doing.
  BODIES.chip_robodog = function (u, f, up, r, S, team, col) {
    const pe = u.P, g = groundH(pe.x, pe.z), fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q7.set(-u.fz, 0, u.fx).normalize();
    const body = col('#c9ced6'), dark = col('#2b2d33');
    const c = q1.set(pe.x, u.alive ? g + 13 * S : Math.max(g + 4 * S, pe.y - 10 * S), pe.z);
    this.axes(this.box, c, rt, _Y, fl, 8 * S, 5 * S, 16 * S, body);
    this.axes(this.box, this.at(q2, c, _Y, 2.6 * S), rt, _Y, fl, 6 * S, 0.8 * S, 10 * S, col(team.main));
    const head = this.at(q2, c, fl, 9.5 * S, _Y, 1 * S);
    this.axes(this.box, head, rt, _Y, fl, 6 * S, 4 * S, 5 * S, body);
    this.ball(this.sph, this.at(q3, head, fl, 3 * S, _Y, -0.5 * S), 1.8 * S, dark);
    for (const sd of [-1, 1]) this.ball(this.gsph, this.at(q3, head, fl, 2.7 * S, _Y, 1 * S, rt, sd * 1.6 * S), 0.6 * S, C(u.alive ? '#7fe8ff' : '#2a3a3a'));
    [[6, -1], [6, 1], [-6, -1], [-6, 1]].forEach(([fo, sd], i) => {
      const top = this.at(q3, c, fl, fo * S, rt, sd * 4.6 * S, _Y, -1 * S);
      const sw = Math.sin(u.phase * 1.6 + (i % 2 ? PI : 0) + (i > 1 ? PI : 0)) * 4 * S;
      const foot = q4.set(top.x + fl.x * sw, g + 1 * S, top.z + fl.z * sw);
      const knee = q5.set((top.x + foot.x) / 2 - fl.x * 3 * S, (top.y + foot.y) / 2 + 1 * S, (top.z + foot.z) / 2 - fl.z * 3 * S);
      this.seg(this.cyl, top, knee, 1.6 * S, dark); this.seg(this.cyl, knee, foot, 1.2 * S, body); this.ball(this.sph, foot, 1.4 * S, dark);
    });
  };
  // An electric car: low and sleek, painted in team colours.
  BODIES.chip_car = function (u, f, up, r, S, team, col) {
    const pe = u.P, g = groundH(pe.x, pe.z), F = q1.set(u.fx, 0, u.fz).normalize(), Rr = q2.set(-u.fz, 0, u.fx).normalize(), down = q3.set(0, -1, 0);
    const paint = col(team.main), glass = col('#1a2230');
    this.axes(this.box, q4.set(pe.x, g + 7 * S, pe.z), Rr, _Y, F, 16 * S, 6 * S, 34 * S, paint);
    this.axes(this.box, q4.set(pe.x - F.x * 2 * S, g + 12.5 * S, pe.z - F.z * 2 * S), Rr, _Y, F, 14 * S, 5 * S, 17 * S, glass);
    this.axes(this.box, q4.set(pe.x - F.x * 2 * S, g + 15.2 * S, pe.z - F.z * 2 * S), Rr, _Y, F, 14.2 * S, 0.6 * S, 14 * S, paint);
    for (const [a, b] of [[11, 1], [11, -1], [-11, 1], [-11, -1]]) {
      this.axes(this.cyl, q4.set(pe.x + F.x * a * S + Rr.x * b * 8 * S, g + 4 * S, pe.z + F.z * a * S + Rr.z * b * 8 * S), F, Rr, down, 4 * S, 2.6 * S, 4 * S, C('#151418'));
    }
    for (const sd of [-1, 1]) {
      this.ball(this.gsph, q4.set(pe.x + F.x * 17 * S + Rr.x * sd * 5.5 * S, g + 8 * S, pe.z + F.z * 17 * S + Rr.z * sd * 5.5 * S), 1.2 * S, C('#ffffff'));
      this.ball(this.gsph, q4.set(pe.x - F.x * 17 * S + Rr.x * sd * 5.5 * S, g + 8 * S, pe.z - F.z * 17 * S + Rr.z * sd * 5.5 * S), 1 * S, C('#ff3a3a'));
    }
    this.axes(this.box, q4.set(pe.x, g + 7 * S, pe.z), Rr, _Y, F, 16.3 * S, 1 * S, 32 * S, C('#f4f4f4'));
    if (u.ramT > 0) for (let k = 0; k < 3; k++) this.ball(this.gsph, q4.set(pe.x - F.x * (20 + k * 6) * S, g + 7 * S, pe.z - F.z * (20 + k * 6) * S), (1.6 - k * 0.4) * S, C('#7fe8ff'));
  };
  // A robot vacuum with a spinning side brush.
  BODIES.chip_vac = function (u, f, up, r, S, team, col) {
    const pe = u.P, g = groundH(pe.x, pe.z), F = q1.set(u.fx, 0, u.fz).normalize();
    this.axes(this.cyl, q2.set(pe.x, g + 2 * S, pe.z), _X, _Y, _Z, 9 * S, 3.4 * S, 9 * S, col('#ededf0'));
    this.axes(this.cyl, q2.set(pe.x - F.x * 2 * S, g + 4.2 * S, pe.z - F.z * 2 * S), _X, _Y, _Z, 2.6 * S, 1.6 * S, 2.6 * S, col('#2b2d33'));
    this.axes(this.torus, q2.set(pe.x, g + 2.2 * S, pe.z), _X, _Y, _Z, 9.2 * S, 9.2 * S, 9.2 * S, col(team.main));
    const a = now() * 18 + u.id, bx = pe.x + F.x * 7 * S - F.z * 5 * S, bz = pe.z + F.z * 7 * S + F.x * 5 * S;
    this.seg(this.cyl, q3.set(bx + Math.cos(a) * 3.4 * S, g + 0.6 * S, bz + Math.sin(a) * 3.4 * S), q4.set(bx - Math.cos(a) * 3.4 * S, g + 0.6 * S, bz - Math.sin(a) * 3.4 * S), 0.3 * S, C('#3a3a40'));
    this.ball(this.gsph, q3.set(pe.x + F.x * 6 * S, g + 3.6 * S, pe.z + F.z * 6 * S), 0.7 * S, C(u.alive ? '#7fe8ff' : '#2a3a3a'));
  };
  // The DeepSeek whale, swimming through the air.
  BODIES.chip_whale = function (u, f, up, r, S, team, col) {
    const ch = u.body.pts[J.PELVIS], fl = q8.set(u.fx, 0, u.fz).normalize(), rt = q7.set(-u.fz, 0, u.fx).normalize();
    const t = now() * 2 + u.id, c = q1.set(ch.x, Math.max(groundH(ch.x, ch.z) + 8 * S, ch.y + Math.sin(t) * 2 * S), ch.z);
    const blue = col('#3f6fd6'), belly = col('#cfe0ff');
    this.axes(this.sph, c, rt, _Y, fl, 9 * S, 8 * S, 20 * S, blue);
    this.axes(this.sph, this.at(q2, c, _Y, -2.6 * S, fl, 1.5 * S), rt, _Y, fl, 7.6 * S, 6 * S, 17 * S, belly);
    const tail = this.at(q2, c, fl, -24 * S, _Y, Math.sin(t * 1.6) * 4 * S);
    this.seg(this.cyl, this.at(q3, c, fl, -14 * S), tail, 4 * S, blue);
    for (const sd of [-1, 1]) {
      this.axes(this.sph, this.at(q3, tail, rt, sd * 5 * S, fl, -2 * S), rt, _Y, fl, 6 * S, 1.2 * S, 3.4 * S, blue);
      this.axes(this.sph, this.at(q3, c, rt, sd * 9 * S, _Y, -3 * S, fl, 4 * S), rt, _Y, fl, 5 * S, 1 * S, 3 * S, blue);
      const e = this.at(q3, c, fl, 13 * S, _Y, 1 * S, rt, sd * 7 * S);
      this.ball(this.sph, e, 1.6 * S, C('#ffffff'));
      if (u.alive) this.ball(this.sph, this.at(q4, e, rt, sd * 0.8 * S, fl, 0.4 * S), 0.8 * S, C(PAL.ink));
    }
    this.axes(this.torus, this.at(q3, c, fl, 9 * S), rt, fl, _Y, 8.4 * S, 8.4 * S, 8.4 * S, col(team.main));
    if (u.alive && Math.sin(t * 0.7) > 0.96) for (let k = 0; k < 2; k++) this.ball(this.puff, this.at(q3, c, _Y, (9 + k * 5) * S, fl, 6 * S), (2 + k) * S, C('#e6f2ff'));
  };
  // Labubu: fuzzy, long ears, a big toothy grin. Secret editions are gold.
  const LABU = ['#e8a8b8', '#a8805a', '#a8d8c0', '#b8b0c8', '#e8d8a8'];
  BODIES.chip_labubu = function (u, f, up, r, S, team, col) {
    const B = u.body.pts, pe = B[J.PELVIS], ch = B[J.CHEST], hd = B[J.HEAD];
    const fur = col(u.t.secret ? '#e8c060' : LABU[u.id % LABU.length]), face = col('#f6e8dc');
    this.seg(this.cyl, pe, ch, 6 * S, fur); this.ball(this.sph, pe, 6.4 * S, fur);
    for (const sd of [-1, 1]) {
      const el = B[sd < 0 ? J.LELB : J.RELB], hn = B[sd < 0 ? J.LHAND : J.RHAND], kn = B[sd < 0 ? J.LKNEE : J.RKNEE], ft = B[sd < 0 ? J.LFOOT : J.RFOOT];
      this.seg(this.cyl, this.at(q1, ch, r, sd * 5 * S), hn, 2.6 * S, fur); this.ball(this.sph, hn, 2.6 * S, fur);
      this.seg(this.cyl, this.at(q1, pe, r, sd * 3 * S), ft, 2.8 * S, fur); this.ball(this.sph, ft, 3 * S, fur);
    }
    this.ball(this.sph, hd, 9 * S, fur);
    this.axes(this.sph, this.at(q1, hd, f, 5.5 * S, up, -0.5 * S), r, up, f, 6.4 * S, 5.6 * S, 3.4 * S, face);
    for (const sd of [-1, 1]) {
      const base = this.at(q1, hd, up, 7 * S, r, sd * 4 * S);
      this.axes(this.sph, this.at(q2, base, up, 6 * S, r, sd * 1.2 * S), r, up, f, 2.2 * S, 8 * S, 1.6 * S, fur);
      this.axes(this.sph, this.at(q2, base, up, 6 * S, r, sd * 1.2 * S, f, 1 * S), r, up, f, 1.2 * S, 6 * S, 0.8 * S, C('#f2b8c8'));
      const e = this.at(q2, hd, f, 8.2 * S, up, 1.4 * S, r, sd * 2.6 * S);
      this.ball(this.sph, e, 1.8 * S, C('#ffffff'));
      if (u.alive) this.ball(this.sph, this.at(q3, e, f, 1 * S), 1 * S, C(PAL.ink));
    }
    this.axes(this.box, this.at(q1, hd, f, 8.6 * S, up, -3 * S), r, up, f, 6 * S, 1.8 * S, 0.8 * S, C('#ffffff'));
    for (let k = -2; k <= 2; k++) this.axes(this.box, this.at(q1, hd, f, 9.05 * S, up, -3 * S, r, k * 1.2 * S), r, up, f, 0.15 * S, 1.8 * S, 0.1 * S, C('#8a6a6a'));
    this.axes(this.torus, this.at(q1, ch, up, 1 * S), r, up, f, 5.6 * S, 5.6 * S, 5.6 * S, col(team.main));
    if (u.t.secret && u.alive && Math.random() < 0.3) this.ball(this.gsph, this.at(q1, hd, up, (12 + Math.random() * 6) * S, r, (Math.random() - 0.5) * 12 * S), 0.8 * S, C('#ffe08a'));
  };

  // ---------- projectiles ----------
  PROJ_PAINT.chip_gpu = function (p) {
    this.axes(this.box, p, _X, _Y, _Z, 9, 2, 4, C('#1f2024'));
    this.axes(this.box, q1.set(p.x, p.y + 1.1, p.z), _X, _Y, _Z, 8, 0.4, 0.8, C(NV));
  };
  PROJ_PAINT.chip_coolant = function (p) { this.ball(this.gsph, p, 2.6, C('#9fe8ff')); };
  PROJ_PAINT.chip_bomb = function (p) { this.ball(this.sph, p, 2.6, C('#2b2b30')); this.ball(this.gsph, q1.set(p.x, p.y + 2, p.z), 0.8, C(Math.sin(now() * 20) > 0 ? '#ff3a3a' : '#5a1a1a')); };
  PROJ_PAINT.chip_keyboard = function (p) {
    const a = now() * 8;
    this.axes(this.box, p, q1.set(Math.cos(a), 0, Math.sin(a)), _Y, q2.set(-Math.sin(a), 0, Math.cos(a)), 14, 1.6, 5, C('#1a1a1e'));
    this.ball(this.gsph, q3.set(p.x, p.y + 1, p.z), 1.2, C(hue(now())));
  };
  PROJ_PAINT.chip_token = function (p, nx, ny, nz) {
    this.ball(this.gsph, p, 2.6, C('#9fc0ff'));
    this.seg(this.gcyl, q1.set(p.x - nx * 14, p.y - ny * 14, p.z - nz * 14), p, 0.8, C('#5f8fff'));
  };
  PROJ_PAINT.chip_redbolt = function (p, nx, ny, nz) {
    this.ball(this.gsph, p, 2.4, C('#ff8a8a'));
    this.seg(this.gcyl, q1.set(p.x - nx * 16, p.y - ny * 16, p.z - nz * 16), p, 0.9, C('#ff3a3a'));
  };

  // ---------- effects ----------
  FX_PAINT.chip_link = function (fx) {
    if (!fx.a || !fx.b) return;
    const k = fx.life / fx.max;
    this.seg(this.gcyl, fx.a.body.pts[J.CHEST], fx.b.body.pts[J.CHEST], 0.6 + 1.4 * k, C(fx.color || NV));
  };
  FX_PAINT.chip_arc = function (fx) {
    const k = 1 - fx.life / fx.max, s = fx.r * (0.6 + k * 0.6);
    this.axes(this.gtorus, q1.set(fx.x, fx.y, fx.z), _X, _Y, _Z, s, s * 0.3, s, C(fx.color || '#ffffff'));
  };
  FX_PAINT.chip_signal = function (fx) {
    const k = 1 - fx.life / fx.max, s = 20 + fx.r * k;
    this.axes(this.gtorus, q1.set(fx.x, fx.y + 3, fx.z), _X, _Y, _Z, s, s * 0.05, s, C('#ff6fd8'));
  };
  // The DeepSeek moment: a red share-price chart diving across the sky.
  FX_PAINT.chip_crash = function (fx) {
    const prog = Math.min(1, (fx.max - fx.life) / (fx.max * 0.6)), n = 14, z = 0;
    let px = -560, py = 520;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      if (t > prog) break;
      const x = -560 + 1120 * t, y = 520 - 260 * t * t + (i % 2 ? 22 : -10);
      this.seg(this.gcyl, q1.set(px, py, z), q2.set(x, y, z), 5, C('#ff3b3b'));
      px = x; py = y;
    }
    this.ball(this.gsph, q1.set(px, py, z), 9, C('#ff8a8a'));
  };

  // Holograms from the digital twin: a see-through cyan shell, flickering.
  OVERLAYS.push(function (u, f, up, r, S) {
    if (!u.holo || !u.alive) return;
    const B = u.body.pts, pe = B[J.PELVIS], hd = B[J.HEAD];
    this.axes(this.ice, q1.set((pe.x + hd.x) / 2, (pe.y + hd.y) / 2, (pe.z + hd.z) / 2), r, up, f, 22 * S, 48 * S, 18 * S, C('#7fe8ff'));
    const y = pe.y - 20 * S + ((now() * 40 + u.id * 13) % (60 * S));
    this.axes(this.gtorus, q2.set(pe.x, y, pe.z), _X, _Y, _Z, 12 * S, 12 * S, 12 * S, C('#bff6ff'));
  });

  // ---------- terrain blocks ----------
  const hash = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
  const LED = ['#9bff3a', '#7fd6ff', '#9bff3a', '#ffcc4a', '#7fd6ff'];
  BLOCK_STYLES.rack = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h / 2, cz, w, h, d, '#14171c');
    K.add('box', cx, h + 1, cz, w + 2, 2, d + 2, '#2a2f36');
    const n = Math.max(1, Math.round(w / 40));
    for (let i = 0; i < n; i++) {
      const x = x0 + (i + 0.5) * w / n;
      for (const fz of [z0 - 0.6, z1 + 0.6]) {
        K.add('box', x, h / 2, fz, w / n - 3, h - 6, 0.8, '#1d2128');
        for (let k = 0; k < 6; k++) {
          const y = 8 + k * (h - 14) / 6;
          if (hash(x + k, fz) < 0.75) K.add('glow', x - w / n * 0.3 + hash(k, x) * w / n * 0.5, y, fz + (fz < cz ? -0.5 : 0.5), 2, 1.2, 0.4, LED[Math.floor(hash(x, k + fz) * LED.length)]);
        }
      }
    }
  };
  const STALL = ['#d84a3a', '#3a6fd9', '#e8b93a', '#3aa86a', '#9a4ad8'];
  BLOCK_STYLES.stall = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h / 2, cz, w, h, d, '#3a3d44');
    K.add('box', cx, h - 1, cz, w + 2, 2, d + 2, '#9aa3ad');
    const n = Math.max(1, Math.round(w / 30));
    for (let i = 0; i < n; i++) {
      const x = x0 + (i + 0.5) * w / n, c = STALL[Math.floor(hash(x, z0) * STALL.length)];
      for (const fz of [z0 - 0.6, z1 + 0.6]) K.add('box', x, h * 0.45, fz, w / n - 2, h * 0.7, 0.8, c);
      K.add('glow', x, h + 1.4, cz, 6, 0.6, 3, hash(x, 1) < 0.5 ? '#9fe8ff' : '#ffd8f0');
      K.add('box', x + 7, h + 2.5, cz - 4, 5, 3, 4, ['#f4f4f4', '#2b2b30', '#e8b93a'][Math.floor(hash(x, 2) * 3)]);
    }
  };
  BLOCK_STYLES.kiosk = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h / 2, cz, x1 - x0, h, z1 - z0, '#2a2d36');
    for (const fx of [x0 - 0.6, x1 + 0.6]) K.add('glow', fx, h * 0.6, cz, 0.6, h * 0.5, (z1 - z0) * 0.7, '#5ff2ff');
    for (const fz of [z0 - 0.6, z1 + 0.6]) K.add('glow', cx, h * 0.6, fz, (x1 - x0) * 0.7, h * 0.5, 0.6, '#ff6fd8');
  };
  BLOCK_STYLES.shop = (K, b) => {
    const [x0, x1, z0, z1, h] = b, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h / 2, cz, w, h, d, '#2a2c38');
    const front = cx < 0 ? x1 + 0.6 : x0 - 0.6;
    for (let k = 0; k < 3; k++) K.add('glow', front, 12 + k * (h - 16) / 3, cz, 0.6, 6, d * 0.7, k ? '#ffd98a' : '#5ff2ff');
    K.add('glow', front + (cx < 0 ? 0.6 : -0.6), h - 6, cz, 0.6, 8, d * 0.8, STALL[Math.floor(hash(x0, z0) * STALL.length)]);
  };
  BLOCK_STYLES.kstage = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h / 2, cz, x1 - x0, h, z1 - z0, '#111114');
    K.add('box', cx, h - 0.5, cz, x1 - x0 + 1, 1, z1 - z0 + 1, '#1e1e24');
    K.add('glow', x1 + 0.6, h - 2, cz, 0.6, 2, z1 - z0, NV);
    for (const fz of [z0 - 0.6, z1 + 0.6]) K.add('glow', cx, h - 2, fz, x1 - x0, 2, 0.6, NV);
  };
  BLOCK_STYLES.kstep = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cz = (z0 + z1) / 2;
    K.add('box', (x0 + x1) / 2, h / 2, cz, x1 - x0, h, z1 - z0, '#1a1a20');
    K.add('glow', x1 + 0.4, h - 1, cz, 0.4, 1, z1 - z0, NV);
  };
  BLOCK_STYLES.seats = (K, b) => {
    const [x0, x1, z0, z1, h] = b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.add('box', cx, h / 2, cz, x1 - x0, h, z1 - z0, '#1a1a20');
    for (let z = z0 + 8; z < z1 - 4; z += 14) {
      K.add('box', x1 - 7, h + 2, z, 10, 4, 10, '#4a1c22');
      K.add('box', x1 - 2, h + 7, z, 2, 10, 10, '#4a1c22');
    }
  };

  // ---------- district props ----------
  // Lights that blink: a separate glowing mesh whose colours change as the battle runs.
  function blinkers(g, tick, spots, cols, rate) {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), spots.length);
    const M = new THREE.Matrix4(), on = spots.map(() => true), col = new THREE.Color(), off = new THREE.Color('#1a1e24');
    spots.forEach(([x, y, z, s], i) => { m.setMatrixAt(i, M.makeScale(s, s, s).setPosition(x, y, z)); m.setColorAt(i, col.set(cols[i % cols.length])); });
    g.add(m);
    tick.push(() => {
      for (let k = 0; k < Math.max(1, spots.length * rate); k++) {
        const i = Math.floor(Math.random() * spots.length);
        on[i] = !on[i];
        m.setColorAt(i, on[i] ? col.set(cols[i % cols.length]) : off);
      }
      m.instanceColor.needsUpdate = true;
    });
  }
  function textPlane(api, text, color, w, h, size) {
    const tex = api.canvas(1024, 256, (x, W2, H2) => {
      x.clearRect(0, 0, W2, H2);
      x.font = `${size || 120}px "Lilita One", "Arial Rounded MT Bold", sans-serif`;
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = color;
      x.fillText(text, W2 / 2, H2 / 2 + 6);
    });
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  }
  DISTRICT_PROPS.chip_datacenter = (K, g, L, env, rnd, tick, api) => {
    // The hall: back wall, chillers, cable trays over the far aisles, strip lights.
    K.add('box', 0, 200, -260, 3600, 400, 20, '#0d1116');
    for (const sx of [-1, 1]) K.add('box', sx * 1500, 200, 300, 20, 400, 2000, '#0d1116');
    for (let x = -800; x <= 800; x += 160) {
      K.add('box', x, 45, -120, 110, 90, 60, '#1c2128');
      K.add('cyl', x - 25, 92, -120, 18, 4, 18, '#2a3038'); K.add('cyl', x + 25, 92, -120, 18, 4, 18, '#2a3038');
      K.add('glow', x, 60, -89, 70, 4, 0.6, '#7fd6ff');
    }
    for (const z of [95, 170]) {
      K.add('box', 0, 210, z, 1500, 3, 16, '#3a3f46');
      for (const [o, c] of [[-4, '#e8b93a'], [0, '#3a6fd9'], [4, '#e8e8ea']]) K.add('cyl', 0, 213, z + o, 1.6, 1480, 1.6, c, 0, 0, PI / 2);
    }
    for (const z of [255, 305]) K.add('glow', 0, 330, z, 1500, 2, 6, '#d8eeff');
    const sign = textPlane(api, 'AI FACTORY', NV, 640, 160, 150);
    sign.position.set(0, 260, -249); g.add(sign);
    // Status lights on the racks that blink on and off.
    const spots = [];
    for (const b of env.blocks) {
      if (b[5] !== 'rack') continue;
      for (let i = 0; i < 6; i++) {
        const x = b[0] + 8 + hash(i, b[0]) * (b[1] - b[0] - 16), y = 10 + hash(b[2], i) * (b[4] - 16);
        spots.push([x, y, b[3] + 1.2, 1.4], [x + 6, y, b[2] - 1.2, 1.4]);
      }
    }
    blinkers(g, tick, spots, LED, 0.03);
  };
  DISTRICT_PROPS.chip_shenzhen = (K, g, L, env, rnd, tick, api) => {
    // Towers all round the market, lit up, with big billboards.
    const boards = [];
    const areas = [[-1500, 1500, -900, -140], [-1500, -820, -140, 700], [820, 1500, -140, 700]];
    for (const [x0, x1, z0, z1] of areas) {
      for (let z = z0; z < z1 - 60; z += 130 + Math.floor(rnd() * 60)) {
        for (let x = x0; x < x1 - 60; x += 120 + Math.floor(rnd() * 80)) {
          const w = 70 + rnd() * 50, d = 70 + rnd() * 50, h = 160 + rnd() * (z < -400 ? 520 : 300);
          K.add('box', x + w / 2, h / 2, z + d / 2, w, h, d, ['#1a1c2a', '#22243a', '#181a26'][Math.floor(rnd() * 3)]);
          for (let k = 0; k < 4; k++) if (rnd() < 0.7) K.add('glow', x + w / 2, 30 + k * h / 4.5, z + d + 0.6, w * 0.7, 3, 0.6, rnd() < 0.5 ? '#5ff2ff' : '#ffd98a');
          if (rnd() < 0.35) boards.push([x + w / 2, h * (0.4 + rnd() * 0.4), z + d + 1.2, w * 0.9, h * 0.22]);
        }
      }
    }
    const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), Math.max(1, boards.length));
    const M = new THREE.Matrix4(), col = new THREE.Color();
    boards.forEach(([x, y, z, w, h], i) => bm.setMatrixAt(i, M.makeScale(w, h, 1).setPosition(x, y, z)));
    g.add(bm);
    // A drone light show overhead, morphing between shapes.
    const N = 140, dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffffff' }), N);
    const shapes = [
      i => { const a = i / N * TAU; return [Math.cos(a) * 220, Math.sin(a) * 220]; },
      i => { const k = i / N * 4, s = Math.floor(k), t = k - s, p = [[-200, -200], [200, -200], [200, 200], [-200, 200], [-200, -200]]; return [p[s][0] + (p[s + 1][0] - p[s][0]) * t, p[s][1] + (p[s + 1][1] - p[s][1]) * t]; },
      i => { const a = i / N * TAU; return [160 * Math.pow(Math.sin(a), 3) * 1.4, 130 * Math.cos(a) - 50 * Math.cos(2 * a) - 20 * Math.cos(3 * a) - 10 * Math.cos(4 * a)]; },
      i => { const a = i / N * TAU; return [Math.cos(a) * 260, Math.sin(a * 2) * 90]; },
    ];
    g.add(dots);
    tick.push(clock => {
      const tt = clock * 0.12, s0 = Math.floor(tt) % shapes.length, s1 = (s0 + 1) % shapes.length, k = Math.min(1, (tt % 1) * 2.5);
      for (let i = 0; i < N; i++) {
        const a = shapes[s0](i), b = shapes[s1](i), x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k;
        dots.setMatrixAt(i, M.makeScale(4, 4, 4).setPosition(x, 720 + y, -520));
        dots.setColorAt(i, col.setHSL((clock * 0.05 + i / N * 0.3) % 1, 0.9, 0.65));
      }
      dots.instanceMatrix.needsUpdate = true; dots.instanceColor.needsUpdate = true;
      boards.forEach((b, i) => bm.setColorAt(i, col.setHSL((clock * 0.07 + i * 0.13) % 1, 0.85, 0.55)));
      if (boards.length) bm.instanceColor.needsUpdate = true;
    });
    // Street lamps along the main avenue.
    for (let x = -680; x <= 680; x += 120) for (const z of [182, 378]) {
      if (groundH(x, z) > 0) continue;
      K.add('cyl', x, 26, z, 1.4, 52, 1.4, '#2a2a30');
      K.add('glowBall', x, 54, z, 4, 4, 4, '#ffe2c0');
    }
  };
  DISTRICT_PROPS.chip_keynote = (K, g, L, env, rnd, tick, api) => {
    // The hall, the giant screen behind the stage, a lighting truss.
    K.add('box', -1300, 200, 280, 20, 400, 2400, '#0a0a0e');
    K.add('box', 0, 200, -380, 2800, 400, 20, '#0a0a0e');
    K.add('box', -880, 170, 280, 12, 300, 600, '#151519');
    const screenMat = new THREE.MeshBasicMaterial({ color: '#1e3a12' });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(560, 270), screenMat);
    screen.rotation.y = PI / 2; screen.position.set(-873, 170, 280); g.add(screen);
    const title = textPlane(api, 'ACCELERATE EVERYTHING', '#ffffff', 520, 130, 90);
    title.rotation.y = PI / 2; title.position.set(-871, 180, 280); g.add(title);
    for (const x of [-700, -560]) K.add('box', x, 300, 280, 8, 8, 560, '#2a2a30');
    K.add('box', -630, 300, 0, 160, 8, 8, '#2a2a30'); K.add('box', -630, 300, 560, 160, 8, 8, '#2a2a30');
    // The audience in their seats, a few phones lit up.
    const seats = [];
    for (const b of env.blocks) if (b[5] === 'seats') for (let z = b[2] + 8; z < b[3] - 4; z += 14) if (rnd() < 0.55) seats.push([b[1] - 7, b[4], z]);
    const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshLambertMaterial({ color: '#ffffff' }), Math.max(1, seats.length * 2));
    const M = new THREE.Matrix4(), col = new THREE.Color();
    seats.forEach(([x, y, z], i) => {
      heads.setMatrixAt(i * 2, M.makeScale(5, 7, 5).setPosition(x, y + 9, z)); heads.setColorAt(i * 2, col.set(['#3a3a44', '#2b2b30', '#4a4a56'][i % 3]));
      heads.setMatrixAt(i * 2 + 1, M.makeScale(4, 4, 4).setPosition(x, y + 19, z)); heads.setColorAt(i * 2 + 1, col.set(['#e8c8a8', '#a8805a', '#f0d8c0', '#6a4a30'][i % 4]));
    });
    g.add(heads);
    blinkers(g, tick, seats.filter((_, i) => i % 5 === 0).map(([x, y, z]) => [x - 5, y + 14, z, 1.4]), ['#dfeaff'], 0.06);
    // Spotlights sweeping the stage and the aisle.
    const beamMat = new THREE.MeshBasicMaterial({ color: '#dfffd0', transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const beams = [];
    for (let i = 0; i < 5; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(70, 440, 20, 1, true), beamMat);
      cone.geometry.translate(0, -220, 0);
      cone.position.set(-500 + i * 260, 440, i % 2 ? 120 : 440);
      g.add(cone); beams.push(cone);
    }
    tick.push(clock => {
      beams.forEach((b, i) => { b.rotation.z = Math.sin(clock * 0.5 + i * 1.3) * 0.5; b.rotation.x = Math.cos(clock * 0.4 + i) * 0.35; });
      screenMat.color.setHSL(0.25 + Math.sin(clock * 0.3) * 0.03, 0.7, 0.18 + Math.sin(clock * 1.1) * 0.04);
    });
  };

  // ---------- floors ----------
  GROUND_PAINT.chip_floor = (x, w, h, r) => {
    x.fillStyle = '#1b2027'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 16) for (let j = 0; j < h; j += 16) {
      x.fillStyle = (i + j) % 32 ? '#1f252d' : '#1c2229'; x.fillRect(i + 1, j + 1, 14, 14);
      if ((i / 16 + j / 16) % 3 === 0) { x.fillStyle = 'rgba(10,14,18,0.8)'; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) x.fillRect(i + 3 + a * 4, j + 3 + b * 4, 1.5, 1.5); }
    }
    x.fillStyle = 'rgba(118,185,0,0.35)'; x.fillRect(0, h * 0.5 - 1, w, 2);
  };
  GROUND_PAINT.chip_tiles = (x, w, h, r) => {
    x.fillStyle = '#55555d'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 20) for (let j = 0; j < h; j += 20) { const v = 80 + Math.floor(r() * 18); x.fillStyle = `rgb(${v},${v},${v + 8})`; x.fillRect(i + 1, j + 1, 18, 18); }
    x.fillStyle = '#c9a83a';
    for (const y of [h * 0.36, h * 0.64]) for (let i = 0; i < w; i += 6) x.fillRect(i, y, 4, 4);
  };
  GROUND_PAINT.chip_carpet = (x, w, h, r) => {
    x.fillStyle = '#16161b'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) { x.fillStyle = `rgba(255,255,255,${r() * 0.04})`; x.fillRect(r() * w, r() * h, 1.5, 1.5); }
    x.fillStyle = 'rgba(118,185,0,0.5)'; x.fillRect(0, h * 0.5 - 2, w, 4);
  };
})();
