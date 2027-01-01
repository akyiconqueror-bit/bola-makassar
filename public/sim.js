// Simulasi pertandingan 4 vs 4. Tanpa DOM, jadi dipakai browser (host) dan tes Node.
// Sumbu: x = panjang lapangan, z = lebar, y = tinggi. Tim 0 menyerang ke +x.
// Indeks pemain 0-3 = tim 0, 4-7 = tim 1. Indeks % 4 === 3 adalah kiper.
(function (root) {
  const F = { L: 28, W: 18, GW: 3.2, GH: 2.6, GD: 2, R: 0.22 }; // setengah panjang, setengah lebar, gawang
  const PH = { LOBBY: 0, COUNT: 1, PLAY: 2, GOAL: 3, FULL: 4 };
  const ACT = { NONE: 0, KICK: 1, SLIDE: 2, DIVE: 3, STUN: 4, HOLD: 5 };
  const ACT_T = [0, 0.3, 0.95, 0.9, 0.6, 1.1];
  // Pantulan dan gesekan bola: beton sekolah, lantai futsal, rumput sintetis.
  const SURF = [{ bo: 0.66, fr: 0.52 }, { bo: 0.42, fr: 0.5 }, { bo: 0.52, fr: 0.68 }];
  const LOOKS = 10; // banyaknya karakter
  const G = 15;
  const teamOf = i => (i < 4 ? 0 : 1);
  const side = t => (t ? -1 : 1);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const hyp = Math.hypot;
  const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const START = [[-1.6, 0], [-9, -8], [-9, 8], [-26.5, 0]];

  // Guru yang sesekali melintas di halaman SD. Hanya bergantung pada waktu, jadi semua layar melihat hal yang sama.
  const GURU = { every: 46, first: 14, n: 4 };
  function guru(t, v) {
    if (v !== 0) return null;
    const q = t + GURU.every - GURU.first, k = Math.floor(q / GURU.every); let u = q - k * GURU.every; if (k < 1) return null;
    const h = n => { const a = Math.sin(k * 12.9898 + n * 78.233) * 43758.5453; return a - Math.floor(a); };
    const sp = [1.9, 2.3, 1.7, 2.7][k % 4], a = h(1) < 0.5 ? -1 : 1, g = a < 0 ? -11 : 4, mid = (h(2) - 0.5) * 16, out = h(3) < 0.5 ? (a < 0 ? 4 : -11) : null;
    // lewat gerbang belakang, lalu ke gerbang satunya atau keluar lewat sisi dekat kamera
    const P = out === null ? [[g, -23], [g, -18], [mid, 2], [mid * 0.6, 24]] : [[g, -23], [g, -18], [mid, -4 + h(4) * 8], [out, -18], [out, -23]];
    if (h(5) < 0.5) P.reverse();
    for (let i = 0; i + 1 < P.length; i++) {
      const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], T = hyp(dx, dz) / sp;
      if (u < T) return { x: P[i][0] + dx * u / T, z: P[i][1] + dz * u / T, vx: dx / T, vz: dz / T, dir: Math.atan2(dx, dz), n: (k * 3 + Math.floor(h(6) * 2)) % GURU.n, k };
      u -= T;
    }
    return null;
  }
  // Tombol tekan (X saat bertahan): lari otomatis menutup pembawa bola, arah stik tetap berpengaruh.
  function steer(p, i, b, inp) {
    if (!inp.pr || b.o === i || b.o >= 0 && teamOf(b.o) === teamOf(i)) return inp;
    const x = b.x + b.vx * 0.22 - p.x, z = b.z + b.vz * 0.22 - p.z, d = hyp(x, z); if (d < 0.5) return inp;
    return { ...inp, x: x / d + inp.x * 0.35, z: z / d + inp.z * 0.35 };
  }

  // Gerak satu pemain. Dipakai juga untuk prediksi di sisi klien.
  function move(p, inp, dt, hasBall) {
    let mx = inp.x, mz = inp.z;
    const m = hyp(mx, mz);
    if (m > 1) { mx /= m; mz /= m; }
    const sprint = inp.sp && m > 0.3 && p.st > 0.02;
    let rate = 9;
    let sp = (sprint ? 8.6 : 6.3) * (hasBall ? 0.88 : 1) * (inp.k || 1) * (inp.cc ? 0.62 : 1);
    if (p.act === ACT.SLIDE) {
      const f = p.actT > 0.45 ? 10.5 : 0.5;
      mx = Math.sin(p.dir); mz = Math.cos(p.dir); sp = f; rate = 14;
    } else if (p.act === ACT.DIVE) {
      mx = 0; mz = p.dz || 0; sp = p.actT > 0.45 ? 8.5 : 0; rate = 20;
    } else if (p.act === ACT.STUN) { sp = 0; rate = 5; }
    else if (p.act === ACT.HOLD) sp *= 0.5;
    const a = 1 - Math.exp(-rate * dt);
    p.vx += (mx * sp - p.vx) * a;
    p.vz += (mz * sp - p.vz) * a;
    p.x = clamp(p.x + p.vx * dt, -F.L + 0.35, F.L - 0.35);
    p.z = clamp(p.z + p.vz * dt, -F.W + 0.35, F.W - 0.35);
    if (m > 0.15 && p.act !== ACT.SLIDE && p.act !== ACT.DIVE && p.act !== ACT.STUN)
      p.dir += angDiff(Math.atan2(mx, mz), p.dir) * (1 - Math.exp(-14 * dt));
    p.st = clamp(p.st + (sprint ? -0.2 : 0.13) * dt, 0, 1);
  }

  class Sim {
    constructor() {
      this.ctrl = Array(8).fill(null);   // id peserta yang mengendalikan, null = bot
      this.inp = {};                     // input peserta per id
      this.phase = PH.LOBBY; this.pt = 0; this.len = 180; this.clock = 180;
      this.score = [0, 0]; this.match = 0; this.v = 0;
      this.look = [0, 3, 5, 4, 1, 2, 8, 7];   // karakter tiap posisi (tampilan saja)
      this.stats = [[0, 0, 0], [0, 0, 0]]; // tembakan, penyelamatan, detik menguasai bola
      this.ev = []; this.evSeq = 0; this.t = 0;
      this.p = Array.from({ length: 8 }, () => ({
        x: 0, z: 0, vx: 0, vz: 0, dir: 0, st: 1, act: 0, actT: 0, cd: 0, press: 0, think: 0, bi: { x: 0, z: 0, sp: 0 }, dz: 0 }));
      this.b = { x: 0, y: F.R, z: 0, vx: 0, vy: 0, vz: 0, o: -1, last: -1, shot: -1, saveTry: 0, tgt: -1, lock: 0, free: 0 };
      this.kickoff(0);
    }
    event(type, a = 0, b = 0) { this.ev.push([++this.evSeq, type, a, b]); if (this.ev.length > 6) this.ev.shift(); }

    kickoff(team) {
      this.p.forEach((p, i) => {
        const t = teamOf(i), s = side(t), q = START[i % 4];
        p.x = q[0] * s; p.z = q[1] * s; p.vx = p.vz = 0; p.dir = Math.atan2(s, 0);
        if (i % 4 === 0 && t !== team) p.x = -6 * s;
        p.act = p.actT = p.cd = p.press = 0; p.st = 1;
      });
      Object.assign(this.b, { x: 0, y: F.R, z: 0, vx: 0, vy: 0, vz: 0, o: -1, last: -1, shot: -1, tgt: -1, lock: 0, free: 0 });
    }
    start(len) {
      this.match++; this.score = [0, 0]; this.stats = [[0, 0, 0], [0, 0, 0]];
      this.len = this.clock = clamp(+len || 180, 30, 600);
      this.koTeam = this.match % 2; this.kickoff(this.koTeam);
      this.phase = PH.COUNT; this.pt = 3; this.event('count');
    }

    // ---- peserta ----
    slotOf(id) { return this.ctrl.indexOf(id); }
    assign(id, team) {
      const cur = this.slotOf(id);
      if (cur >= 0 && (team !== 0 && team !== 1 || teamOf(cur) === team)) return cur;
      const free = t => [0, 1, 2, 3].map(k => k + t * 4).find(i => this.ctrl[i] === null);
      const n = t => this.ctrl.slice(t * 4, t * 4 + 4).filter(Boolean).length;
      let want = team === 0 || team === 1 ? team : n(0) <= n(1) ? 0 : 1;
      let s = free(want);
      if (s === undefined && cur < 0) s = free(1 - want);
      if (s === undefined) return cur;
      if (cur >= 0) this.ctrl[cur] = null;
      this.ctrl[s] = id;
      return s;
    }
    setLook(i, k) { // tukar kalau karakter itu sedang dipakai bot; antar peserta boleh kembar
      if (i < 0 || !Number.isInteger(k) || k < 0 || k >= LOOKS || this.look[i] === k) return;
      const j = this.look.findIndex((v, n) => v === k && this.ctrl[n] === null);
      if (j >= 0) this.look[j] = this.look[i];
      this.look[i] = k;
    }
    drop(id) { const s = this.slotOf(id); if (s >= 0) this.ctrl[s] = null; delete this.inp[id]; }
    swap(from, to) { this.ctrl[to] = this.ctrl[from]; this.ctrl[from] = null; }

    // Perintah peserta: shoot, pass, lob, thru (butuh bola), slide, switch.
    cmd(id, type, pow) {
      const i = this.slotOf(id);
      if (i < 0 || this.phase !== PH.PLAY) return;
      const p = this.p[i], b = this.b, inp = this.inp[id] || { x: 0, z: 0 }, w = clamp(+pow || 0, 0, 1);
      if (type === 'switch') {
        const t = teamOf(i); let best = -1, bd = 1e9;
        for (let k = t * 4; k < t * 4 + 3; k++) if (k !== i && this.ctrl[k] === null) { const d = hyp(this.p[k].x - b.x, this.p[k].z - b.z); if (d < bd) { bd = d; best = k; } }
        if (best >= 0) this.swap(i, best);
      } else if (type === 'slide') {
        if (b.o === i) return;
        if (i % 4 === 3 && Math.abs(p.x) > F.L - 7) this.dive(i, b.z > p.z ? 1 : -1); else this.slide(i);
      } else if (!this.play(i, type, w, inp)) p.q = { type, pow: w, t: 1.1 }; // ditahan dulu: dimainkan satu sentuhan saat bola datang
    }
    play(i, type, w, inp) {
      const p = this.p[i], b = this.b, near = b.o < 0 && !(b.lock === i + 1 && b.free < 0.25) && hyp(b.x - p.x, b.z - p.z) < 1.7 && b.y < 2;
      if (b.o !== i && !near || p.act === ACT.STUN || p.act === ACT.SLIDE) return false;
      p.q = null;
      if (type === 'shoot') this.shoot(i, w, inp); else if (type === 'lob') this.lob(i, w, inp); else if (type === 'thru') this.thru(i, w, inp); else this.pass(i, inp, w);
      return true;
    }

    // ---- aksi ----
    act(i, a) { const p = this.p[i]; p.act = a; p.actT = ACT_T[a]; }
    slide(i) {
      const p = this.p[i];
      if (p.act || p.cd > 0) return;
      const d = hyp(this.b.x - p.x, this.b.z - p.z);
      if (d < 4) p.dir = Math.atan2(this.b.x + this.b.vx * 0.12 - p.x, this.b.z + this.b.vz * 0.12 - p.z);
      this.act(i, ACT.SLIDE); p.cd = 1.3; this.event('slide', i);
    }
    dive(i, dz) { const p = this.p[i]; if (p.act && p.act !== ACT.KICK) return; p.dz = dz; this.act(i, ACT.DIVE); }
    kick(i, vx, vy, vz) {
      const b = this.b, p = this.p[i];
      b.o = -1; b.last = i; b.lock = i + 1; b.free = 0; b.vx = vx; b.vy = vy; b.vz = vz; b.saveTry = 0; b.tgt = -1;
      p.dir = Math.atan2(vx, vz); this.act(i, ACT.KICK);
    }
    shoot(i, pow, inp) {
      const p = this.p[i], b = this.b, t = teamOf(i), s = side(t);
      const gx = F.L * s, dx = gx - b.x, d = hyp(dx, b.z);
      const face = hyp(inp.x, inp.z) > 0.25 ? Math.atan2(inp.x, inp.z) : p.dir;
      const speed = 14 + pow * 14;
      let tx, tz, h;
      if (Math.abs(angDiff(face, Math.atan2(dx, -b.z))) < 1.35 && d < 34) {
        const err = (0.25 + d * 0.035) * (0.6 + pow * 0.7) * (p.st < 0.15 ? 1.4 : 1);
        const aim = Math.abs(inp.z) > 0.3 ? Math.sign(inp.z) * 2.35 : (this.rnd() - 0.5) * 3;
        tx = gx; tz = aim + (this.rnd() + this.rnd() - 1) * err * 1.5;
        h = 0.3 + pow * 1.75 + (this.rnd() - 0.4) * err * 0.7;
        b.shot = t; this.stats[t][0]++;
      } else { tx = b.x + Math.sin(face) * 20; tz = b.z + Math.cos(face) * 20; h = pow * 2; b.shot = -1; }
      const ux = tx - b.x, uz = tz - b.z, n = hyp(ux, uz) || 1, T = n / speed;
      this.kick(i, ux / n * speed, clamp((h - b.y) / T + G * T / 2, 0, 9), uz / n * speed);
      this.event('kick', i, Math.round(pow * 100));
    }
    mate(i, inp, far, lead = 0) { // rekan terbaik di arah stik; far = jarak yang diinginkan (0 = bebas)
      const p = this.p[i], t = teamOf(i), face = inp && hyp(inp.x, inp.z) > 0.25 ? Math.atan2(inp.x, inp.z) : p.dir;
      let best = -1, bs = -1e9;
      for (let k = t * 4; k < t * 4 + 4; k++) if (k !== i) {
        const q = this.p[k], dx = q.x + side(t) * lead - p.x, dz = q.z - p.z, d = hyp(dx, dz);
        const s = -Math.abs(angDiff(Math.atan2(dx, dz), face)) * 9 - (far ? Math.abs(d - far) * 0.3 : d * 0.18) - (k % 4 === 3 ? 7 : 0);
        if (s > bs) { bs = s; best = k; }
      }
      return best;
    }
    pass(i, inp, pow = 0) { this.passTo(i, this.mate(i, inp, pow > 0.3 ? 6 + pow * 26 : 0)); }
    sent(i, k) { this.b.shot = -1; this.b.tgt = k; this.event('pass', i); if (this.ctrl[i] !== null && this.ctrl[k] === null && k % 4 !== 3) this.swap(i, k); }
    lob(i, pow, inp) { // umpan lambung atau silang
      const b = this.b, k = this.mate(i, inp, 12 + pow * 24), q = this.p[k], d0 = hyp(q.x - b.x, q.z - b.z), T = 0.75 + d0 * 0.028;
      const tx = clamp(q.x + q.vx * T * 0.8, -F.L + 1.5, F.L - 1.5), tz = clamp(q.z + q.vz * T * 0.8, -F.W + 1.5, F.W - 1.5);
      this.kick(i, (tx - b.x) / T * 1.05, G * T / 2 + (0.5 - b.y) / T, (tz - b.z) / T * 1.05); this.sent(i, k);
    }
    thru(i, pow, inp) { // umpan terobosan ke ruang di depan rekan
      const b = this.b, t = teamOf(i), s = side(t), k = this.mate(i, inp, 0, 5), q = this.p[k], lead = 4 + pow * 8;
      const tx = clamp(q.x + s * lead + q.vx * 0.3, -F.L + 2.5, F.L - 2.5), tz = clamp(q.z * 0.92 + q.vz * 0.4, -F.W + 1.5, F.W - 1.5), d = hyp(tx - b.x, tz - b.z) || 1, v = 7 + d * 0.72;
      this.kick(i, (tx - b.x) / d * v, 0.4, (tz - b.z) / d * v); this.sent(i, k);
    }
    passTo(i, k) {
      const b = this.b, q = this.p[k];
      let tx = q.x, tz = q.z, d = 0, v = 0;
      for (let n = 0; n < 2; n++) {
        d = hyp(tx - b.x, tz - b.z) || 1; v = 5 + d * 0.85;
        const T = d / (v * 0.72);
        tx = clamp(q.x + q.vx * T * 0.8, -F.L + 1, F.L - 1); tz = clamp(q.z + q.vz * T * 0.8, -F.W + 1, F.W - 1);
      }
      this.kick(i, (tx - b.x) / d * v, d > 15 ? 3.4 : 0.4, (tz - b.z) / d * v);
      this.sent(i, k);
    }
    rnd() { return Math.random(); }

    // ---- langkah waktu ----
    step(dt) {
      this.t += dt;
      const P = this.p, b = this.b;
      if (this.phase === PH.LOBBY || this.phase === PH.FULL) { this.pt += dt; this.idle(dt); return; }
      if (this.phase === PH.COUNT) {
        this.pt -= dt; this.idle(dt);
        if (this.pt <= 0) { this.phase = PH.PLAY; this.event('whistle'); }
        return;
      }
      if (this.phase === PH.GOAL) {
        this.pt -= dt;
        for (let i = 0; i < 8; i++) {
          const won = teamOf(i) === this.goalTeam, s = P[this.scorer] || P[0], p = P[i], d = hyp(s.x - p.x, s.z - p.z);
          const go = won && i % 4 !== 3 && i !== this.scorer && d > 1.8;
          this.tickAct(p, dt);
          move(p, go ? { x: (s.x - p.x) / d, z: (s.z - p.z) / d, sp: 1 } : { x: 0, z: 0 }, dt);
        }
        this.ball(dt);
        if (this.pt <= 0) { this.kickoff(this.koTeam = 1 - this.goalTeam); this.phase = PH.COUNT; this.pt = 2; this.event('count'); }
        return;
      }
      this.clock -= dt;
      if (this.clock <= 0) { this.clock = 0; this.phase = PH.FULL; this.pt = 0; this.event('full'); return; }
      if (b.o >= 0) this.stats[teamOf(b.o)][2] += dt;

      this.plan();
      for (let i = 0; i < 8; i++) {
        const p = P[i];
        this.tickAct(p, dt); p.cd = Math.max(0, p.cd - dt);
        let inp;
        if (this.ctrl[i] !== null) { inp = steer(p, i, b, this.inp[this.ctrl[i]] || { x: 0, z: 0, sp: 0 }); if (p.q) { p.q.t -= dt; if (p.q.t <= 0) p.q = null; else this.play(i, p.q.type, p.q.pow, inp); } }
        else { p.q = null; p.think -= dt; if (p.think <= 0 || i % 4 === 3) { p.think = 0.1 + this.rnd() * 0.08; this.bot(i); } inp = p.bi; }
        move(p, inp, dt, b.o === i);
      }
      this.collide(); this.teacher();
      this.contest(dt);
      this.ball(dt);
    }
    tickAct(p, dt) { if (p.act) { p.actT -= dt; if (p.actT <= 0) { p.act = 0; p.actT = 0; } } }
    idle(dt) { for (const p of this.p) { this.tickAct(p, dt); move(p, { x: 0, z: 0 }, dt); } }

    collide() {
      const P = this.p;
      for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) {
        const dx = P[j].x - P[i].x, dz = P[j].z - P[i].z, d = hyp(dx, dz);
        if (d < 0.8 && d > 1e-4) {
          const k = (0.8 - d) / d / 2;
          P[i].x -= dx * k; P[i].z -= dz * k; P[j].x += dx * k; P[j].z += dz * k;
        }
      }
    }
    teacher() { // bola memantul dari guru, pemain tidak bisa menembusnya
      const g = guru(this.t, this.v), b = this.b; if (!g) return;
      for (const p of this.p) { const dx = p.x - g.x, dz = p.z - g.z, d = hyp(dx, dz); if (d < 0.85 && d > 1e-3) { p.x = clamp(g.x + dx / d * 0.85, -F.L + 0.35, F.L - 0.35); p.z = clamp(g.z + dz / d * 0.85, -F.W + 0.35, F.W - 0.35); } }
      const dx = b.x - g.x, dz = b.z - g.z, d = hyp(dx, dz) || 1e-3;
      if (b.o < 0 && d < 0.6 && b.y < 2) {
        const nx = dx / d, nz = dz / d, vn = (b.vx - g.vx) * nx + (b.vz - g.vz) * nz; b.x = g.x + nx * 0.62; b.z = g.z + nz * 0.62;
        if (vn < 0) { const hard = vn < -5; b.vx -= nx * vn * 1.5; b.vz -= nz * vn * 1.5; if (hard) { b.vy = 2.5; b.shot = -1; this.event('guru', g.n); } }
      }
    }
    gain(i) {
      const b = this.b, wasShot = b.shot;
      b.o = i; b.shot = -1; b.tgt = -1; b.saveTry = 0; b.last = i; this.p[i].hold = 0;
      for (const q of this.p) q.press = 0;
      return wasShot;
    }
    contest(dt) {
      const P = this.p, b = this.b;
      b.free += dt;
      if (b.o >= 0) {
        const o = b.o, held = P[o].act === ACT.HOLD;
        for (let i = 0; i < 8; i++) if (teamOf(i) !== teamOf(o) && !held) {
          const p = P[i], d = hyp(b.x - p.x, b.z - p.z);
          if (p.act === ACT.SLIDE && p.actT > 0.4 && d < 1.25) {
            this.kick(i, Math.sin(p.dir) * 6, 1, Math.cos(p.dir) * 6);
            p.act = ACT.SLIDE; p.actT = 0.4; b.shot = -1;
            this.act(o, ACT.STUN); P[o].cd = 0.7; this.event('tackle', i); return;
          }
          if (d < 1.0 && !p.act && p.cd <= 0) {
            p.press += dt;
            if (p.press > 0.34) {
              p.press = -0.35;
              const oi = this.inp[this.ctrl[o]], me = this.inp[this.ctrl[i]]; // kontrol ketat lebih sulit direbut, menekan lebih efektif
              if (this.rnd() < (oi && oi.cc ? 0.28 : 0.5) + (me && me.pr ? 0.12 : 0)) { P[o].cd = 0.6; this.gain(i); this.event('steal', i); return; }
            }
          } else p.press = Math.min(p.press, 0) ;
        }
        return;
      }
      const sp = hyp(b.vx, b.vz);
      let best = -1, bd = 1e9;
      for (let i = 0; i < 8; i++) {
        const p = P[i], t = teamOf(i), gk = i % 4 === 3 && p.x * side(t) < -F.L + 7.5;
        if (b.lock === i + 1 && b.free < 0.4) continue;
        if (p.act === ACT.STUN || p.cd > 0 && !gk) continue;
        const d = hyp(b.x - p.x, b.z - p.z);
        if (gk && b.last >= 0 && teamOf(b.last) !== t && sp > 9) {
          // Satu kesempatan menyelamatkan per tembakan.
          const reach = p.act === ACT.DIVE ? 1.75 : 1.05;
          if (d < reach && b.y < 2.5 && !(b.saveTry & (1 << t))) {
            b.saveTry |= 1 << t;
            const q = 0.97 - Math.max(0, sp - 13) * 0.022 - d * 0.16 - (b.y > 1.7 ? 0.12 : 0);
            if (this.rnd() < q) {
              if (b.shot >= 0) this.stats[t][1]++;
              if (sp < 19) { this.gain(i); this.act(i, ACT.HOLD); }
              else {
                b.vx = -b.vx * 0.25; b.vz = (Math.sign(b.z - p.z) || 1) * (4 + this.rnd() * 5); b.vy = 2.5;
                b.last = i; b.shot = -1; b.lock = i + 1; b.free = 0;
              }
              this.event('save', i); return;
            }
          }
          continue;
        }
        const r = p.act === ACT.SLIDE ? 1.15 : 0.95;
        if (d < r && b.y < 1.5 && d < bd) { bd = d; best = i; }
      }
      if (best < 0) return;
      const p = P[best], foe = b.last >= 0 && teamOf(b.last) !== teamOf(best);
      if (foe && sp > 15) { // bola terlalu kencang: memantul dari badan
        b.vx *= -0.25; b.vz = b.vz * 0.3 + (this.rnd() - 0.5) * 6; b.vy = 2; b.last = best; b.lock = best + 1; b.free = 0.15; b.shot = -1;
        this.event('block', best); return;
      }
      if (p.act === ACT.SLIDE) { this.kick(best, Math.sin(p.dir) * 6, 0.5, Math.cos(p.dir) * 6); p.act = ACT.SLIDE; p.actT = 0.4; return; }
      this.gain(best);
      if (best % 4 === 3 && Math.abs(p.x) > F.L - 7) this.act(best, ACT.HOLD);
    }

    ball(dt) {
      const b = this.b, R = F.R;
      if (b.o >= 0) {
        const p = this.p[b.o], held = p.act === ACT.HOLD;
        const r = held ? 0.45 : 0.72 + hyp(p.vx, p.vz) * 0.02;
        const tx = clamp(p.x + Math.sin(p.dir) * r, -F.L + R, F.L - R), tz = clamp(p.z + Math.cos(p.dir) * r, -F.W + R, F.W - R);
        const a = 1 - Math.exp(-22 * dt), ox = b.x, oz = b.z;
        b.x += (tx - b.x) * a + p.vx * dt * (1 - a); b.z += (tz - b.z) * a + p.vz * dt * (1 - a);
        b.y += ((held ? 1.15 : R) - b.y) * a;
        b.vx = (b.x - ox) / dt; b.vz = (b.z - oz) / dt; b.vy = 0;
        return;
      }
      const px = b.x;
      b.vy -= G * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.y < R) {
        b.y = R;
        if (b.vy < -1.5) { b.vy *= -SURF[this.v].bo; b.vx *= 0.9; b.vz *= 0.9; } else b.vy = 0;
      }
      const grounded = b.y <= R + 0.01, f = Math.exp(-(grounded ? SURF[this.v].fr : 0.1) * dt);
      b.vx *= f; b.vz *= f;
      const s = hyp(b.vx, b.vz);
      if (grounded && s > 0) { const k = Math.max(0, s - 1.1 * dt) / s; b.vx *= k; b.vz *= k; }
      if (Math.abs(b.z) > F.W - R) { b.z = Math.sign(b.z) * (F.W - R); b.vz *= -0.62; if (s > 6) this.event('wall'); }
      const sx = Math.sign(b.x), line = F.L;
      if (Math.abs(b.x) > line - R) {
        const mouth = Math.abs(b.z) < F.GW - 0.12 && b.y < F.GH - 0.12;
        const inside = Math.abs(px) > line;
        if (mouth || inside) {
          if (Math.abs(b.x) > line + R && this.phase === PH.PLAY) this.goal(sx > 0 ? 0 : 1);
          if (Math.abs(b.x) > line) { // di dalam jaring
            if (Math.abs(b.x) > line + F.GD - R) { b.x = sx * (line + F.GD - R); b.vx *= -0.1; b.vz *= 0.4; }
            if (Math.abs(b.z) > F.GW - R) { b.z = Math.sign(b.z) * (F.GW - R); b.vz *= -0.2; }
            if (b.y > F.GH - R) { b.y = F.GH - R; b.vy = 0; }
          }
        } else {
          b.x = sx * (line - R); b.vx *= -0.6;
          const post = Math.abs(b.z) < F.GW + 0.25 && b.y < F.GH + 0.25;
          if (post) this.event('post'); else if (s > 6) this.event('wall');
          b.shot = -1;
        }
      }
    }
    goal(team) {
      this.score[team]++; this.goalTeam = team;
      const l = this.b.last;
      const own = l >= 0 && teamOf(l) !== team;
      this.scorer = l >= 0 && !own ? l : team * 4;
      this.phase = PH.GOAL; this.pt = 4; this.event('goal', team, own ? -1 : this.scorer);
    }

    // ---- bot ----
    plan() {
      const b = this.b, P = this.p;
      this.chase = [-1, -1]; this.squeeze = [0, 0]; this.rush = [0, 0];
      this.ctrl.forEach((c, i) => { const q = c !== null && this.inp[c]; if (q) { if (q.sq) this.squeeze[teamOf(i)] = 1; if (q.gk) this.rush[teamOf(i)] = 1; } });
      for (let t = 0; t < 2; t++) {
        let bd = 1e9;
        for (let i = t * 4; i < t * 4 + 3; i++) {
          let d = hyp(b.x + b.vx * 0.35 - P[i].x, b.z + b.vz * 0.35 - P[i].z);
          if (b.tgt === i) d -= 6;
          if (this.ctrl[i] !== null) d *= 1.25;
          if (d < bd) { bd = d; this.chase[t] = i; }
        }
      }
    }
    lane(ax, az, bx, bz, team) { // jarak lawan terdekat ke jalur operan
      const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1;
      let m = 9;
      for (let i = team ? 0 : 4, e = i + 4; i < e; i++) {
        const q = this.p[i], u = clamp(((q.x - ax) * dx + (q.z - az) * dz) / L, 0.05, 1);
        m = Math.min(m, hyp(ax + dx * u - q.x, az + dz * u - q.z));
      }
      return m;
    }
    go(i, x, z, sp, k = 0.95) {
      const p = this.p[i], dx = x - p.x, dz = z - p.z, d = hyp(dx, dz), m = d < 0.25 ? 0 : Math.min(1, d / 1.2);
      p.bi = { x: d ? dx / d * m : 0, z: d ? dz / d * m : 0, sp: sp && p.st > 0.25 && d > 2.5 ? 1 : 0, k };
    }
    bot(i) {
      const p = this.p[i], b = this.b, t = teamOf(i), s = side(t), gx = F.L * s;
      if (p.act === ACT.STUN || p.act === ACT.SLIDE || p.act === ACT.DIVE) return;
      if (i % 4 === 3) return this.keeper(i);
      const mine = b.o >= 0 && teamOf(b.o) === t;
      if (b.o === i) {
        p.hold = (p.hold || 0) + 0.14;
        const d = hyp(gx - p.x, p.z);
        let foe = 9, fx = 0, fz = 0;
        for (let k = t ? 0 : 4, e = k + 4; k < e; k++) {
          const q = this.p[k], dx = q.x - p.x, dz = q.z - p.z, dd = hyp(dx, dz);
          if (dx * s > -0.6 && dd < foe) { foe = dd; fx = dx; fz = dz; }
        }
        const clear = this.lane(b.x, b.z, gx, 0, t);
        if (d < 17 && p.hold > 0.3 && this.rnd() < (d < 9 ? 0.5 : 0.16) * (clear > 0.8 ? 1 : 0.4)) {
          const kz = this.p[t ? 3 : 7].z;
          return this.shoot(i, clamp(0.25 + d * 0.03 + this.rnd() * 0.25, 0, 0.95), { x: s, z: this.rnd() < 0.7 ? -Math.sign(kz || 1) : 0 });
        }
        if (p.hold > 0.4 && (foe < 2.8 && this.rnd() < 0.35 || this.rnd() < 0.045)) {
          let best = -1, bs = 0.5;
          for (let k = t * 4; k < t * 4 + 4; k++) if (k !== i) {
            const q = this.p[k], dd = hyp(q.x - p.x, q.z - p.z);
            if (dd < 4 || dd > 30) continue;
            const sc = Math.min(3, this.lane(b.x, b.z, q.x, q.z, t)) + (q.x - p.x) * s * 0.07 - (k % 4 === 3 ? 2 : 0) - (this.ctrl[k] !== null ? -0.6 : 0);
            if (sc > bs) { bs = sc; best = k; }
          }
          if (best >= 0) return this.passTo(i, best);
        }
        let ax = gx - p.x, az = -p.z * (d < 14 ? 1 : 0.35), n = hyp(ax, az) || 1; ax /= n; az /= n;
        if (foe < 3.5) { const w = (3.5 - foe) * 0.5, sg = Math.sign(-fz) || 1; az += sg * w * (Math.abs(p.z) > F.W - 2 && sg === Math.sign(p.z) ? -1 : 1); ax -= fx / (foe || 1) * w * 0.3; }
        p.bi = { x: ax, z: az, sp: foe > 4 && p.st > 0.3 ? 1 : 0, k: 0.94 };
        return;
      }
      if (this.chase[t] === i && !mine) {
        const d = hyp(b.x - p.x, b.z - p.z), T = clamp(d / 9, 0, 0.9);
        let x = b.x + b.vx * T * 0.8, z = b.z + b.vz * T * 0.8;
        if (b.o >= 0) { x -= s * 0.5; if (d < 1.9 && d > 1 && p.cd <= 0 && this.rnd() < 0.045) return this.slide(i); }
        return this.go(i, x, z, 1);
      }
      if (b.tgt === i) return this.go(i, b.x + b.vx * 0.4, b.z + b.vz * 0.4, 1);
      const r = i % 4, lane = r === 0 ? 0 : r === 1 ? -1 : 1;
      if (mine || b.o < 0 && b.last >= 0 && teamOf(b.last) === t) {
        const ahead = r === 0 ? 9 : 4, wob = Math.sin(this.t * 0.9 + i * 2);
        let x = clamp((b.x * s + ahead + wob * 2), -18, 23) * s;
        let z = lane * 9.5 * s + wob * 2.2 + (lane ? 0 : -Math.sign(b.z || 1) * 4);
        this.go(i, x, z, (x - p.x) * s > 5);
      } else {
        // Bertahan: satu menutup jalur ke gawang, satu menempel lawan berbahaya.
        const ox = b.x - (b.x + F.L * s) * 0.38, oz = b.z * 0.62;
        let m = -1, md = 1e9;
        for (let k = t ? 0 : 4, e = k + 3; k < e; k++) if (k !== b.o) {
          const q = this.p[k], dd = hyp(q.x + gx, q.z) + hyp(q.x - p.x, q.z - p.z) * 0.6;
          if (dd < md) { md = dd; m = k; }
        }
        const first = [0, 1, 2].map(k => k + t * 4).filter(k => k !== this.chase[t] && this.ctrl[k] === null)[0] === i;
        if (first && this.squeeze[t] && b.o >= 0) { const d = hyp(b.x - p.x, b.z - p.z); if (d < 1.8 && d > 1 && p.cd <= 0 && this.rnd() < 0.03) return this.slide(i); return this.go(i, b.x - s * 0.4, b.z, 1, 1); }
        if (first || m < 0) this.go(i, ox, oz, 1);
        else { const q = this.p[m]; this.go(i, q.x - s * 2, q.z * 0.85, 1); }
      }
    }
    keeper(i) {
      const p = this.p[i], b = this.b, t = teamOf(i), s = side(t), hx = -F.L * s;
      if (b.o === i) {
        if (p.act === ACT.HOLD && p.actT > 0.15) { p.bi = { x: s * 0.01, z: 0, sp: 0 }; p.dir = Math.atan2(s, 0); return; }
        let best = t * 4, bs = -9;
        for (let k = t * 4; k < t * 4 + 3; k++) { const sc = this.lane(p.x, p.z, this.p[k].x, this.p[k].z, t) + (this.ctrl[k] !== null ? 0.8 : 0); if (sc > bs) { bs = sc; best = k; } }
        return this.passTo(i, best);
      }
      const dx = b.x - hx, toward = -b.vx * s, sp = hyp(b.vx, b.vz), d = hyp(b.x - p.x, b.z - p.z);
      if (b.o < 0 && toward > 8) {
        const T = Math.max(0, (b.x - p.x) * s) / toward, z = b.z + b.vz * T;
        if (Math.abs(z) < F.GW + 1) {
          if (T < 0.38 && Math.abs(z - p.z) > 0.8 && !p.act) return this.dive(i, Math.sign(z - p.z));
          return this.go(i, p.x, clamp(z, -F.GW, F.GW), 1, 0.9);
        }
      }
      if (b.o < 0 && sp < 9 && Math.abs(dx) < 8 && d < 6 && this.chase[t] >= 0 &&
        this.p.every((q, k) => teamOf(k) === t || hyp(q.x - b.x, q.z - b.z) > d - 0.5)) return this.go(i, b.x, b.z, 1, 1);
      if (this.rush[t] && !(b.o >= 0 && teamOf(b.o) === t) && Math.abs(dx) < 18) return this.go(i, b.x, b.z, 1, 1);
      const out = clamp(Math.abs(dx) * 0.14, 0.9, 3.2), n = hyp(dx, b.z) || 1;
      this.go(i, hx + s * out, clamp(b.z / n * out * 1.3, -2.4, 2.4), 0, 0.9);
    }

    // ---- paket jaringan (bilangan bulat supaya kecil) ----
    pack() {
      const r = v => Math.round(v * 100), b = this.b;
      return {
        t: Math.round(this.t * 1000), ph: this.phase, pt: r(this.pt), ck: r(this.clock), ln: this.len, sc: this.score, m: this.match, v: this.v,
        b: [r(b.x), r(b.y), r(b.z), r(b.vx), r(b.vy), r(b.vz), b.o, b.last, b.shot, b.tgt],
        p: this.p.flatMap(p => [r(p.x), r(p.z), r(p.vx), r(p.vz), r(p.dir % (Math.PI * 2)), r(p.st), p.act, r(p.actT), p.dz]),
        c: this.ctrl, l: this.look, e: this.ev, s: this.stats.map(a => a.map(Math.round)), g: [this.goalTeam ?? 0, this.scorer ?? 0, this.koTeam ?? 0]
      };
    }
    load(k) { // pulihkan dari paket, dipakai saat host berpindah
      const u = v => v / 100;
      this.t = k.t / 1000; this.phase = k.ph; this.pt = u(k.pt); this.clock = u(k.ck); this.len = k.ln; this.score = k.sc.slice(); this.match = k.m; this.v = k.v;
      const b = this.b; [b.x, b.y, b.z, b.vx, b.vy, b.vz] = k.b.slice(0, 6).map(u); [b.o, b.last, b.shot, b.tgt] = k.b.slice(6); b.lock = 0; b.free = 1; b.saveTry = 0;
      this.p.forEach((p, i) => {
        const a = k.p.slice(i * 9, i * 9 + 9);
        [p.x, p.z, p.vx, p.vz, p.dir, p.st] = a.slice(0, 6).map(u); p.act = a[6]; p.actT = u(a[7]); p.dz = a[8]; p.cd = p.press = p.think = 0;
      });
      this.ctrl = k.c.slice(); this.look = k.l.slice(); this.ev = k.e.map(a => a.slice()); this.evSeq = this.ev.length ? this.ev[this.ev.length - 1][0] : 0;
      this.stats = k.s.map(a => a.slice()); [this.goalTeam, this.scorer, this.koTeam] = k.g;
      return this;
    }
  }
  // Paket datang dari peserta lain: tolak bentuk yang tidak sah.
  function valid(k) {
    const nums = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite);
    return !!k && [0, 1, 2].includes(k.v) && [k.t, k.ph, k.pt, k.ck, k.ln, k.m].every(Number.isFinite) && k.ph >= 0 && k.ph <= 4 && nums(k.sc, 2) && nums(k.b, 10) && nums(k.p, 72) &&
      k.b[6] >= -1 && k.b[6] < 8 && Number.isInteger(k.b[6]) && Number.isInteger(k.b[7]) && k.b[7] < 8 && Number.isInteger(k.b[9]) && k.b[9] < 8 &&
      Array.isArray(k.c) && k.c.length === 8 && k.c.every(c => c === null || typeof c === 'string') &&
      nums(k.l, 8) && k.l.every(v => Number.isInteger(v) && v >= 0 && v < LOOKS) &&
      Array.isArray(k.e) && k.e.length <= 6 && k.e.every(e => Array.isArray(e) && Number.isFinite(e[0]) && typeof e[1] === 'string') &&
      Array.isArray(k.s) && k.s.length === 2 && k.s.every(a => nums(a, 3)) && nums(k.g, 3) && k.g[1] >= 0 && k.g[1] < 8;
  }
  const api = { Sim, guru, steer, F, PH, ACT, ACT_T, move, teamOf, side, clamp, angDiff, valid, LOOKS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BM = api;
})(typeof self !== 'undefined' ? self : this);
