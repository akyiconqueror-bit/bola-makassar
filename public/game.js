(async function () {
  'use strict';
  const { Sim, PH, ACT, F, move, clamp, angDiff, teamOf, valid } = BM;
  const $ = id => document.getElementById(id);
  const TEAM = ['Ayam Jantan', 'Pinisi'];
  const VEN = [['SDN Monginsidi', 'Halaman beton sekolah, bola lebih memantul', '#cdbf9f'], ['Futsal Holic Pelita', 'Indoor, rumput sintetis, bola cepat', '#7fb536'], ['Mini Soccer Pelita Kasih', 'Monginsidi Baru, malam hari', '#2c7838']];
  const EMO = ['Ewako!', 'Oper!', 'Mantap!', 'Jaga belakang!'];
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('bm.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('bm.' + k, JSON.stringify(v)); } catch {} } };
  const cfg = { venue: clamp(store.get('venue', 0) | 0, 0, 2), len: store.get('len', 180), name: store.get('name', ''), ch: clamp(store.get('ch', 0) | 0, 0, BM.LOOKS - 1), gfx: store.get('gfx', 1) ? 1 : 0 };
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
  const clean = s => String(s ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 12);
  if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');

  // ---- tata layar: pertandingan di HP selalu mendatar, meskipun HP dipegang tegak ----
  let rot = false;
  const at = e => rot ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY]; // titik sentuh dalam koordinat permainan
  function layout() {
    const b = document.body, iw = innerWidth, ih = innerHeight; rot = !$('hud').hidden && ih > iw && b.classList.contains('touch'); const W = rot ? ih : iw, H = rot ? iw : ih;
    b.classList.toggle('rot', rot); b.style.width = rot ? W + 'px' : ''; b.style.height = rot ? H + 'px' : ''; b.classList.toggle('narrow', W <= 600); b.classList.toggle('short', H <= 480); if (world) world.resize(W, H);
  }
  function landscape() { // layar penuh + kunci mendatar bila browser mengizinkan (Android); selain itu tampilan diputar sendiri
    if (!document.body.classList.contains('touch')) return; const d = document.documentElement; if (!d.requestFullscreen) return;
    d.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation.lock('landscape')).catch(() => {});
  }
  // ---- pilihan karakter ----
  function setChar(i) { cfg.ch = i; store.set('ch', i); world.pick(i); if (S) S.set({ ch: i }); document.querySelectorAll('.chars').forEach(b => { b.querySelectorAll('button').forEach((e, k) => e.setAttribute('aria-pressed', k === i)); b.nextElementSibling.textContent = world.chars[i].n + ' · ' + world.chars[i].d; }); }
  function buildChars() {
    const boxes = [...document.querySelectorAll('.chars')]; boxes.forEach(box => world.chars.forEach((c, i) => { const b = el('button'), v = document.createElement('canvas'); v.width = v.height = 160; b.type = 'button'; b.title = c.d; b.append(v, el('span', c.n)); b.onclick = () => setChar(i); box.append(b); }));
    world.portraits((i, src) => boxes.forEach(b => b.children[i].firstChild.getContext('2d').drawImage(src, 0, 0, 160, 160))); setChar(cfg.ch);
  }
  let S = null;
  // ---- pustaka 3D ----
  $('stat').textContent = 'Menyiapkan lapangan…';
  let world;
  try {
    const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.min.js');
    await Promise.race([document.fonts.load('400 40px Bungee').catch(() => {}), new Promise(r => setTimeout(r, 2500))]);
    world = BMWorld(THREE, $('gl')); world.quality(cfg.gfx); world.setVenue(cfg.venue); buildChars(); layout(); addEventListener('resize', layout);
    for (const id of ['bOnline', 'bMake', 'bBot', 'bStart']) $(id).addEventListener('click', landscape);
  } catch (e) { console.error(e); $('stat').textContent = 'Grafis 3D tidak bisa dibuka. Cek koneksi atau coba browser lain.'; return; }
  $('stat').textContent = '';

  // ---- suara (dibuat langsung, tanpa file) ----
  const snd = (() => {
    let A, out, noise, crowd, mute = store.get('mute', false);
    const init = () => {
      if (A) { if (A.state === 'suspended') A.resume().catch(() => {}); return; }
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      A = new C(); out = A.createGain(); out.gain.value = mute ? 0 : 0.6; out.connect(A.destination);
      noise = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const s = A.createBufferSource(), f = A.createBiquadFilter(); crowd = A.createGain(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 650; f.Q.value = 0.6; crowd.gain.value = 0; s.connect(f).connect(crowd).connect(out); s.start();
    };
    const env = (g, v, d) => { const t = A.currentTime; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); };
    const hit = (f, v, d, type = 'sine', to = f * 0.4) => { if (!A) return; const o = A.createOscillator(), g = A.createGain(), t = A.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d); env(g, v, d); o.connect(g).connect(out); o.start(); o.stop(t + d); };
    const hiss = (f, v, d) => { if (!A) return; const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; env(g, v, d); s.connect(b).connect(g).connect(out); s.start(0, Math.random()); s.stop(A.currentTime + d); };
    const roar = (v, d) => { if (!A) return; const t = A.currentTime, g = crowd.gain; g.cancelScheduledValues(t); g.setTargetAtTime(v, t, 0.08); g.setTargetAtTime(0.05, t + d, 1); };
    const pip = (d, w = 0) => setTimeout(() => { hit(2300, 0.14, d, 'square', 2250); hit(2380, 0.1, d, 'square', 2330); }, w);
    return {
      init, get mute() { return mute; }, toggle() { mute = !mute; store.set('mute', mute); init(); if (out) out.gain.value = mute ? 0 : 0.6; },
      ambient(on) { if (A) crowd.gain.setTargetAtTime(on ? 0.05 : 0, A.currentTime, 0.5); },
      play(e) {
        if (e === 'kick') { hit(170, 0.9, 0.14); hiss(1400, 0.35, 0.07); } else if (e === 'pass') { hit(140, 0.5, 0.1); hiss(1100, 0.15, 0.05); }
        else if (e === 'wall' || e === 'block') { hit(110, 0.5, 0.15); hiss(500, 0.3, 0.1); } else if (e === 'post') { hit(820, 0.5, 0.5, 'triangle', 780); roar(0.3, 0.7); }
        else if (e === 'save') { hit(120, 0.7, 0.16); roar(0.32, 1); } else if (e === 'slide' || e === 'tackle') hiss(900, 0.4, 0.25);
        else if (e === 'whistle') pip(0.35); else if (e === 'full') { pip(0.2); pip(0.2, 350); pip(0.7, 700); } else if (e === 'goal') { roar(0.75, 2.6); pip(0.5, 250); } else if (e === 'count') hit(600, 0.15, 0.1, 'square');
      }
    };
  })();
  addEventListener('pointerdown', snd.init); addEventListener('keydown', snd.init);
  const muteLabel = () => { $('bMute').textContent = snd.mute ? 'Suara mati' : 'Suara'; }; muteLabel();
  $('bMute').onclick = e => { snd.toggle(); muteLabel(); e.currentTarget.blur(); };

  // ---- input lokal ----
  const keys = new Set(), stick = { id: null, x: 0, z: 0, cx: 0, cy: 0 };
  let runHold = false, charge = -1, seqS = 0, seqP = 0, pow = 0, seqE = 0;
  const axes = () => {
    let x = stick.x, z = stick.z; const k = a => a.some(c => keys.has(c));
    if (k(['KeyA', 'ArrowLeft'])) x -= 1; if (k(['KeyD', 'ArrowRight'])) x += 1; if (k(['KeyW', 'ArrowUp'])) z -= 1; if (k(['KeyS', 'ArrowDown'])) z += 1;
    const m = Math.hypot(x, z); if (m > 1) { x /= m; z /= m; }
    return { x, z, sp: keys.has('ShiftLeft') || keys.has('ShiftRight') || runHold ? 1 : 0 };
  };
  const playing = () => S && S.view && S.view.phase === PH.PLAY && S.slot >= 0;
  function shootDown() {
    if (!playing() || charge >= 0) return; const v = S.view, p = v.p[S.slot];
    if (v.b.o === S.slot || v.b.o < 0 && Math.hypot(v.b.x - p.x, v.b.z - p.z) < 4) charge = 0; else S.press('shoot', 0);
  }
  function shootUp() { if (charge < 0) return; const c = charge; charge = -1; if (playing()) S.press('shoot', c); }
  const pass = () => { if (playing()) S.press('pass', 0); };
  const shout = i => { if (S) { S.set({ em: [++seqE, i] }); } };
  const typing = e => e.target.tagName === 'INPUT';
  addEventListener('keydown', e => {
    if (typing(e) || $('hud').hidden || e.ctrlKey || e.metaKey) return;
    if (/^(Arrow|Space|Shift)/.test(e.code)) e.preventDefault();
    if (e.repeat) return; keys.add(e.code);
    if (e.code === 'KeyJ' || e.code === 'Space') shootDown(); else if (e.code === 'KeyK' || e.code === 'KeyQ') pass();
    else if (/^Digit[1-4]$/.test(e.code)) shout(+e.code[5] - 1); else if (e.code === 'KeyM') $('bMute').click();
  });
  addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'KeyJ' || e.code === 'Space') shootUp(); });
  addEventListener('blur', () => { keys.clear(); runHold = false; charge = -1; });
  addEventListener('contextmenu', e => { if (!typing(e)) e.preventDefault(); });
  $('gl').addEventListener('pointerdown', e => {
    if ($('hud').hidden) return; if (e.pointerType !== 'mouse' && !document.body.classList.contains('touch')) { document.body.classList.add('touch'); layout(); }
    const [X, Y] = at(e); if (stick.id !== null || X > (rot ? innerHeight : innerWidth) * 0.55) return;
    stick.id = e.pointerId; stick.cx = X; stick.cy = Y; $('gl').setPointerCapture(e.pointerId);
    Object.assign($('stick').style, { left: X - 60 + 'px', top: Y - 60 + 'px', bottom: 'auto' });
  });
  $('gl').addEventListener('pointermove', e => {
    if (e.pointerId !== stick.id) return; const [X, Y] = at(e); let x = (X - stick.cx) / 48, z = (Y - stick.cy) / 48; const m = Math.hypot(x, z); if (m > 1) { x /= m; z /= m; }
    stick.x = m < 0.15 ? 0 : x; stick.z = m < 0.15 ? 0 : z; $('stick').firstElementChild.style.transform = `translate(${x * 42}px,${z * 42}px)`;
  });
  const stickUp = e => { if (e.pointerId !== stick.id) return; stick.id = null; stick.x = stick.z = 0; $('stick').removeAttribute('style'); $('stick').firstElementChild.style.transform = ''; };
  $('gl').addEventListener('pointerup', stickUp); $('gl').addEventListener('pointercancel', stickUp);
  const hold = (id, dn, up) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); dn(); }); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => { b.classList.remove('on'); up && up(); }); };
  hold('tShoot', shootDown, shootUp); hold('tPass', pass); hold('tRun', () => { runHold = true; }, () => { runHold = false; });
  EMO.forEach((t, i) => { const b = el('button', t); b.type = 'button'; b.onclick = () => { shout(i); b.blur(); }; $('emo').append(b); });

  // ---- sesi: satu browser menjadi host dan menjalankan Sim, yang lain menginterpolasi ----
  const solo = () => { const mine = {}; return { me: () => 'aku', peers: () => [{ id: 'aku', pr: mine }], set(p) { for (const k in p) if (p[k] === null) delete mine[k]; else mine[k] = p[k]; }, lost: () => false, leave() {} }; };
  class Session {
    constructor(room, code) {
      Object.assign(this, { room, code, sim: null, snaps: [], off: null, born: performance.now(), noHost: performance.now(), dead: new Set(), epoch: 0, seen: new Map(), acc: 0, lastSend: 0, lastIn: 0, inKey: '', lastEv: null, slot: -1, view: null, pred: null, bo: [0, 0, 0], hostId: null, em: new Map(), bubbles: [], n: 1, goN: 0, vnN: 0 });
      room.set({ nm: clean(cfg.name) || 'Pemain', ch: cfg.ch, i: [0, 0, 0, 0, 0, 0] });
      if (!code) this.claim();
    }
    set(p) { this.room.set(p); }
    press(type, pw) { if (type === 'shoot') { seqS++; pow = pw; } else seqP++; this.sendInput(true); }
    sendInput(force) {
      const a = axes(), r = v => Math.round(v * 100) / 100, i = [r(a.x), r(a.z), a.sp, seqS, r(pow), seqP], k = i.join(), now = performance.now();
      if (force || k !== this.inKey && now - this.lastIn > 40) { this.inKey = k; this.lastIn = now; this.room.set({ i }); }
    }
    claim() {
      this.epoch++; this.sim = new Sim(); this.sim.v = cfg.venue;
      const last = this.snaps[this.snaps.length - 1]; if (last) this.sim.load(last.k);
      this.room.set({ h: this.epoch }); this.hostId = this.room.me(); this.acc = 0;
      for (const p of this.room.peers()) this.seen.set(p.id, null);
    }
    tick(dt, now) {
      const me = this.room.me(); if (!me) return;
      const peers = this.room.peers(); this.peers = peers; this.n = peers.length; const hidden = document.hidden;
      let host = null;
      for (const p of peers) { const h = p.pr.h; if (!Number.isInteger(h) || h < 1 || h > 1e6) continue; this.epoch = Math.max(this.epoch, h); if (this.dead.has(p.id + h)) continue; if (!host || h > host.pr.h || h === host.pr.h && p.id < host.id) host = p; }
      const others = peers.filter(p => p.id !== me && !p.pr.hid);
      if (this.code && hidden !== !!this.hid) { this.hid = hidden; this.room.set({ hid: hidden ? 1 : null }); }
      if (this.sim && (host && host.id !== me || this.code && hidden && others.length)) { // lepas jabatan host
        this.snaps = [{ at: now, k: JSON.parse(JSON.stringify(this.sim.pack())) }]; this.off = null; this.sim = null; this.room.set({ h: null }); this.noHost = now; if (host && host.id === me) host = null;
      }
      if (!this.sim) {
        if (host) {
          const k = host.pr.s;
          if (host.id !== this.hostId) { this.hostId = host.id; this.off = null; this.lastAt = now; }
          if (k && k !== this.lastK && valid(k)) { this.lastK = k; const l = this.snaps[this.snaps.length - 1]; if (!l || k.t !== l.k.t) { if (l && k.t < l.k.t) { this.snaps = []; this.off = null; } this.snaps.push({ at: now, k }); if (this.snaps.length > 12) this.snaps.shift(); this.lastAt = now; const o = now - k.t; this.off = this.off === null ? o : o < this.off ? o : this.off + (o - this.off) * 0.03; } }
          if (now - this.lastAt > 3500) { this.dead.add(host.id + host.pr.h); this.noHost = now; }
          else this.noHost = now;
        } else if (!hidden) {
          const el = peers.filter(p => !p.pr.hid && !(Number.isInteger(p.pr.h) && this.dead.has(p.id + p.pr.h))).map(p => p.id).sort();
          const wait = (this.snaps.length ? 300 : 1800) + Math.max(0, el.indexOf(me)) * 1500;
          if (now - this.noHost > wait) this.claim();
        }
      }
      if (this.sim) this.runHost(dt, now, peers, me);
      this.sendInput(false);
      this.makeView(dt, now, me);
      for (const p of peers) { const e = p.pr.em; if (!Array.isArray(e)) continue; const old = this.em.get(p.id); if (old !== e[0]) { this.em.set(p.id, e[0]); if ((old !== undefined || p.id === me) && EMO[e[1]]) this.bubbles.push({ id: p.id, text: EMO[e[1]], until: now + 2600 }); } }
      this.bubbles = this.bubbles.filter(b => b.until > now);
    }
    runHost(dt, now, peers, me) {
      const s = this.sim, ids = new Set(peers.map(p => p.id)), resumed = new Set(s.ctrl); // yang sudah bermain tetap memakai karakternya
      for (const c of s.ctrl.slice()) if (c !== null && !ids.has(c)) s.drop(c);
      for (const id of [...this.seen.keys()]) if (!ids.has(id)) this.seen.delete(id);
      for (const { id, pr } of peers) {
        const i = Array.isArray(pr.i) ? pr.i.map(v => +v || 0) : [0, 0, 0, 0, 0, 0], go = Array.isArray(pr.go) ? pr.go : [0], vn = Array.isArray(pr.vn) ? pr.vn : [0];
        let o = this.seen.get(id);
        if (!o) { this.seen.set(id, o = { s: i[3], p: i[5], go: go[0], vn: vn[0], tm: pr.tm, ch: pr.ch }); s.assign(id, pr.tm); if (!resumed.has(id)) s.setLook(s.slotOf(id), pr.ch); }
        if (pr.tm !== o.tm) { o.tm = pr.tm; s.assign(id, pr.tm); s.setLook(s.slotOf(id), pr.ch); } else if (s.slotOf(id) < 0 && s.assign(id, pr.tm) >= 0) s.setLook(s.slotOf(id), pr.ch);
        if (pr.ch !== o.ch) { o.ch = pr.ch; s.setLook(s.slotOf(id), pr.ch); }
        s.inp[id] = pr.hid ? { x: 0, z: 0, sp: 0 } : { x: clamp(i[0], -1, 1), z: clamp(i[1], -1, 1), sp: i[2] ? 1 : 0 };
        if (i[3] !== o.s) { o.s = i[3]; s.cmd(id, 'shoot', i[4]); }
        if (i[5] !== o.p) { o.p = i[5]; s.cmd(id, 'pass'); }
        if (vn[0] !== o.vn) { o.vn = vn[0]; if ([0, 1, 2].includes(vn[1]) && (s.phase === PH.LOBBY || s.phase === PH.FULL)) s.v = vn[1]; }
        if (go[0] !== o.go) { o.go = go[0]; if (s.phase === PH.LOBBY || s.phase === PH.FULL) { for (const p of peers) s.setLook(s.slotOf(p.id), p.pr.ch); s.start(go[1]); } }
      }
      this.acc = Math.min(this.acc + dt, 0.25); while (this.acc >= 1 / 60) { s.step(1 / 60); this.acc -= 1 / 60; }
      if (this.code && now - this.lastSend > 48) { this.lastSend = now; this.room.set({ s: JSON.parse(JSON.stringify(s.pack())) }); }
    }
    makeView(dt, now, me) {
      if (this.sim) {
        const s = this.sim, a = this.acc, live = s.phase === PH.PLAY || s.phase === PH.GOAL;
        this.slot = s.slotOf(me); this.pred = null;
        this.view = { p: s.p.map(p => ({ ...p, x: p.x + p.vx * a, z: p.z + p.vz * a })), b: { ...s.b, x: s.b.x + (live ? s.b.vx * a : 0), z: s.b.z + (live ? s.b.vz * a : 0) }, phase: s.phase, pt: s.pt, clock: s.clock, score: s.score, v: s.v, ctrl: s.ctrl, look: s.look, stats: s.stats, goalTeam: s.goalTeam, scorer: s.scorer ?? 0, ev: s.ev };
      } else {
        const Q = this.snaps; if (!Q.length) return; const last = Q[Q.length - 1].k, rt = now - (this.off ?? 0) - 100;
        let A = last, B = last; for (let i = Q.length - 1; i > 0; i--) if (Q[i - 1].k.t <= rt) { A = Q[i - 1].k; B = Q[i].k; break; }
        const f = A === B ? 0 : clamp((rt - A.t) / (B.t - A.t), 0, 1.3), u = 0.01;
        const jump = Math.hypot(A.b[0] - B.b[0], A.b[2] - B.b[2]) > 600, L = (a, b) => (a + (b - a) * (jump ? 1 : f)) * u;
        const pl = []; for (let i = 0; i < 8; i++) { const o = i * 9, a = A.p, b = B.p; pl.push({ x: L(a[o], b[o]), z: L(a[o + 1], b[o + 1]), vx: L(a[o + 2], b[o + 2]), vz: L(a[o + 3], b[o + 3]), dir: a[o + 4] * u + angDiff(b[o + 4] * u, a[o + 4] * u) * f, st: L(a[o + 5], b[o + 5]), act: b[o + 6], actT: a[o + 6] === b[o + 6] ? L(a[o + 7], b[o + 7]) : b[o + 7] * u, dz: b[o + 8] }); }
        this.slot = last.c.indexOf(me); const sl = this.slot, b = { x: L(A.b[0], B.b[0]), y: Math.max(F.R, L(A.b[1], B.b[1])), z: L(A.b[2], B.b[2]), o: last.b[6] };
        // Prediksi: pemain sendiri langsung merespons, lalu dikoreksi halus ke posisi host.
        if (sl >= 0 && last.ph === PH.PLAY) {
          const g = k => last.p[sl * 9 + k] * u; let p = this.pred;
          if (!p || p.slot !== sl) p = this.pred = { ...pl[sl], slot: sl };
          p.act = last.p[sl * 9 + 6]; p.actT = pl[sl].actT; p.dz = last.p[sl * 9 + 8]; if (p.act === ACT.SLIDE) p.dir = g(4); p.st = g(5);
          move(p, axes(), dt, b.o === sl); const ex = g(0) - p.x, ez = g(1) - p.z, e = Math.hypot(ex, ez), c = e > 4 ? 1 : 1 - Math.exp(-(e > 1.2 ? 5 : 2) * dt); p.x += ex * c; p.z += ez * c; pl[sl] = { ...p };
          if (b.o === sl) { const r = p.act === ACT.HOLD ? 0.45 : 0.85; b.x = clamp(p.x + Math.sin(p.dir) * r, -F.L + F.R, F.L - F.R); b.z = clamp(p.z + Math.cos(p.dir) * r, -F.W + F.R, F.W - F.R); b.y = p.act === ACT.HOLD ? 1.15 : F.R; }
        } else this.pred = null;
        const mode = b.o === sl && sl >= 0; if (mode !== this.bMode && this.view) { const w = this.view.b; this.bo = [w.x - b.x, w.y - b.y, w.z - b.z]; if (Math.hypot(...this.bo) > 6) this.bo = [0, 0, 0]; } this.bMode = mode;
        const k = Math.exp(-11 * dt); this.bo = this.bo.map(v => v * k); b.x += this.bo[0]; b.y += this.bo[1]; b.z += this.bo[2];
        this.view = { p: pl, b, phase: last.ph, pt: last.pt * u, clock: last.ck * u, score: last.sc, v: last.v, ctrl: last.c, look: last.l, stats: last.s, goalTeam: last.g[0], scorer: last.g[1], ev: last.e };
      }
      const v = this.view; v.winner = v.score[0] === v.score[1] ? -1 : v.score[0] > v.score[1] ? 0 : 1;
      const top = v.ev.length ? v.ev[v.ev.length - 1][0] : 0;
      if (this.lastEv === null || top < this.lastEv) this.lastEv = top; else if (top > this.lastEv) { for (const e of v.ev) if (e[0] > this.lastEv) onEvent(e, v); this.lastEv = top; }
    }
    nameOf(slot) { const id = this.view && this.view.ctrl[slot]; if (!id) return this.view ? world.chars[this.view.look[slot]].n : "Bot"; const p = this.peers.find(p => p.id === id); return p && clean(p.pr.nm) || 'Pemain'; }
    isHuman(slot) { return !!(this.view && this.view.ctrl[slot]); }
  }
  let net = null, demo = new Sim(), demoAcc = 0, goalText = '';
  demo.start(600); demo.phase = PH.PLAY;
  function onEvent(e, v) {
    const [, type, a, b] = e; snd.play(type);
    if (type === 'goal') { goalText = b >= 0 ? S.nameOf(b) : 'Gol bunuh diri'; world.confetti(+a ? 1 : 0, a ? -F.L : F.L); world.cheer(1); } else if (type === 'save' || type === 'post') world.cheer(0.6); else if (type === 'kick') world.cheer(0.3);
  }

  // ---- layar ----
  const show = id => { for (const k of ['menu', 'lobby', 'hud']) $(k).hidden = k !== id; layout(); };
  const say = t => { $('stat').textContent = t; };
  document.querySelectorAll('[data-seg]').forEach(box => {
    const ven = box.dataset.seg === 'venue';
    (ven ? [0, 1, 2] : [120, 180, 300]).forEach(v => {
      const b = el('button'); b.type = 'button'; b.dataset.v = v;
      if (ven) { const i = el('i'); i.style.setProperty('--c', VEN[v][2]); const s = el('span', VEN[v][0]); s.append(el('small', VEN[v][1])); b.append(i, s); } else b.textContent = v / 60 + ' menit';
      b.onclick = () => { if (ven) { cfg.venue = v; store.set('venue', v); if (S) S.set({ vn: [++S.vnN, v] }); else world.setVenue(v); } else { cfg.len = v; store.set('len', v); } segs(); };
      box.append(b);
    });
  });
  function segs() { const ven = S && S.view ? S.view.v : cfg.venue; document.querySelectorAll('[data-seg] button').forEach(b => { const on = +b.dataset.v === (b.parentElement.dataset.seg === 'venue' ? ven : cfg.len); if (b.getAttribute('aria-pressed') !== String(on)) b.setAttribute('aria-pressed', on); }); }
  for (const [v, t] of [[1, 'Tinggi'], [0, 'Ringan']]) { const b = el('button', t); b.type = 'button'; b.setAttribute('aria-pressed', v === cfg.gfx); b.onclick = () => { cfg.gfx = v; store.set('gfx', v); world.quality(v); [...$('gfx').children].forEach(e => e.setAttribute('aria-pressed', e === b)); }; $('gfx').append(b); }
  segs(); cfg.name = clean($('nm').value) || cfg.name; store.set('name', cfg.name); $('nm').value = cfg.name;
  $('nm').oninput = () => { cfg.name = clean($('nm').value); store.set('name', cfg.name); };
  const newCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPRSTUVWXYZ23456789'[Math.random() * 31 | 0]).join('');

  let netState = 'wait', roomsKey = '';
  function refresh() {
    const ok = net && net.ready(); if (net && net.dead()) netState = 'off'; else if (ok) netState = 'on'; else if (net) netState = 'wait';
    for (const id of ['bOnline', 'bMake']) $(id).disabled = !ok; $('fJoin').querySelector('button').disabled = !ok;
    const open = (ok ? net.rooms() : []).filter(r => r.n < 16).sort((a, b) => a.code < b.code ? -1 : 1).slice(0, 6), key = JSON.stringify(open);
    if (key !== roomsKey) { roomsKey = key; $('rooms').replaceChildren(...open.map(r => { const b = el('button', `Room ${r.code} · ${r.n} orang`); b.type = 'button'; b.onclick = () => enter(r.code); return b; })); }
    if (!S && !busy) say(netState === 'on' ? '' : netState === 'wait' ? 'Menyambungkan ke online… Lawan bot sudah bisa dimainkan.' : 'Mode online tidak tersedia di tampilan ini. Lawan bot tetap bisa dimainkan.');
  }
  let busy = false;
  async function enter(code) {
    if (busy || !net) return; busy = true; say('Masuk ke room ' + code + '…');
    try { const r = await net.join(code); S = new Session(r, code); busy = false; say(''); }
    catch (e) { busy = false; say(e.message === 'full' ? 'Room penuh. Coba room lain.' : 'Belum bisa masuk ke room. Coba lagi.'); }
  }
  function quit(msg) { if (!S) return; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); S.room.leave(); if (net) net.advertise(null); S = null; world.setVenue(cfg.venue); snd.ambient(false); show('menu'); segs(); refresh(); if (msg) say(msg); }
  $('bOnline').onclick = () => { const r = net.rooms().filter(r => r.n < 8).sort((a, b) => b.n - a.n)[0]; enter(r ? r.code : newCode()); };
  $('bMake').onclick = () => enter(newCode());
  $('fJoin').onsubmit = e => { e.preventDefault(); const c = $('code').value.trim().toUpperCase(); if (/^[A-Z0-9]{4}$/.test(c)) enter(c); else say('Kode room terdiri dari 4 huruf atau angka.'); };
  $('bBot').onclick = () => { S = new Session(solo(), null); S.sim.assign('aku', 0); S.sim.setLook(0, cfg.ch); S.set({ tm: 0 }); S.sim.start(cfg.len); };
  $('bStart').onclick = () => S && S.set({ go: [Date.now(), cfg.len] });
  $('bLeave').onclick = $('bQuit').onclick = () => quit();
  $('bCopy').onclick = () => { const b = $('bCopy'); navigator.clipboard.writeText(S.code).then(() => { b.textContent = 'Kode disalin'; }, () => { b.textContent = 'Kode: ' + S.code; }); setTimeout(() => { b.textContent = 'Salin kode'; }, 1800); };

  let lobbyKey = '';
  function lobby() {
    const v = S.view, full = v && v.phase === PH.FULL;
    const key = JSON.stringify([S.code, v && v.ctrl, v && v.look, full && v.score, (S.peers || []).map(p => p.pr.nm), S.slot]); if (key === lobbyKey) return; lobbyKey = key;
    $('lt').textContent = full ? (v.winner < 0 ? 'Seri' : TEAM[v.winner] + ' menang') : S.code ? 'Room' : 'Lawan bot'; $('lc').textContent = full ? v.score.join('–') : S.code || '';
    $('lh').textContent = !v ? 'Menghubungkan pemain…' : full ? (S.code ? 'Room ' + S.code + '. Siapa saja boleh memulai lagi.' : 'Main lagi atau ganti lapangan.') : S.n > 1 ? S.n + ' orang di room. Siapa saja boleh menekan Mulai.' : 'Bagikan kode ini ke teman, atau langsung mulai bersama bot.';
    $('inv').hidden = !S.code; $('bStart').disabled = !v; $('bStart').textContent = full ? 'Main lagi' : 'Mulai';
    $('teams').replaceChildren(...[0, 1].map(t => { const s = el('section'); s.append(el('h3', TEAM[t])); for (let i = t * 4; i < t * 4 + 4; i++) { const hum = S.isHuman(i); s.append(el('p', S.nameOf(i) + (i === S.slot ? ' (kamu)' : hum ? '' : ' · bot') + (i % 4 === 3 ? ' · kiper' : ''), hum ? '' : 'bot')); } if (S.slot < 0 || teamOf(S.slot) !== t) { const b = el('button', 'Pindah ke sini'); b.type = 'button'; b.onclick = () => S.set({ tm: t }); s.append(b); } return s; }));
    $('stats').hidden = !full; if (full) { const a = v.stats, tot = a[0][2] + a[1][2] || 1, pc = Math.round(a[0][2] / tot * 100); $('stats').replaceChildren(...[[a[0][0], 'Tembakan', a[1][0]], [a[0][1], 'Penyelamatan', a[1][1]], [pc + '%', 'Penguasaan bola', 100 - pc + '%']].map(r => { const d = el('div'); d.append(...r.map(x => el('span', x))); return d; })); }
  }

  const tags = Array.from({ length: 8 }, () => { const d = el('div'), e = el('em'), n = el('span'); d.append(e, n); $('tags').append(d); return { d, e, n }; });
  const text = (n, t) => { if (n.textContent !== t) n.textContent = t; };
  const rc = $('radar').getContext('2d');
  function hud(v, now) {
    text($('s0'), String(v.score[0])); text($('s1'), String(v.score[1])); const c = Math.ceil(v.clock); text($('clk'), `${c / 60 | 0}:${String(c % 60).padStart(2, '0')}`);
    let big = '', sub = ''; if (v.phase === PH.COUNT) { big = String(Math.max(1, Math.ceil(v.pt))); if (S.slot >= 0) sub = 'Kamu di ' + TEAM[teamOf(S.slot)] + ', serang ke ' + (teamOf(S.slot) ? 'kiri' : 'kanan'); else sub = 'Kamu menonton. Tim sudah penuh.'; } else if (v.phase === PH.GOAL) { big = 'GOOOL!'; sub = goalText; }
    const k = big + sub; if ($('big').dataset.k !== k) { $('big').dataset.k = k; $('big').replaceChildren(big, el('small', sub)); }
    const me = S.slot >= 0 ? v.p[S.slot] : null; $('me').hidden = !me; if (me) { text($('meN'), S.nameOf(S.slot)); $('sta').style.width = me.st * 100 + '%'; }
    const own = v.b.o === S.slot && me, near = me && v.b.o < 0 && Math.hypot(v.b.x - me.x, v.b.z - me.z) < 4; text($('tShoot'), own || near ? 'Tembak' : S.slot % 4 === 3 && me && Math.abs(me.x) > F.L - 7 ? 'Terkam' : 'Tekel'); text($('tPass'), own || near ? 'Oper' : 'Ganti');
    $('pow').hidden = charge < 0; if (charge >= 0) $('powv').style.width = charge * 100 + '%';
    const W = 224, H = 144, X = x => (x / F.L * 0.46 + 0.5) * W, Z = z => (z / F.W * 0.45 + 0.5) * H; rc.clearRect(0, 0, W, H); rc.fillStyle = '#0b2f3acc'; rc.fillRect(0, 0, W, H); rc.strokeStyle = '#ffffff66'; rc.lineWidth = 2; rc.strokeRect(X(-F.L), Z(-F.W), X(F.L) - X(-F.L), Z(F.W) - Z(-F.W)); rc.beginPath(); rc.moveTo(W / 2, Z(-F.W)); rc.lineTo(W / 2, Z(F.W)); rc.stroke();
    v.p.forEach((p, i) => { rc.beginPath(); rc.arc(X(p.x), Z(p.z), i === S.slot ? 9 : 6.5, 0, 7); rc.fillStyle = i < 4 ? '#ff3a42' : '#fff'; rc.fill(); if (i === S.slot) { rc.strokeStyle = '#ffe27a'; rc.lineWidth = 4; rc.stroke(); } }); rc.beginPath(); rc.arc(X(v.b.x), Z(v.b.z), 5, 0, 7); rc.fillStyle = '#ffe27a'; rc.fill();
  }
  function drawTags(v) {
    tags.forEach((t, i) => {
      const hum = v && S.isHuman(i), id = hum && v.ctrl[i], b = hum && S.bubbles.find(b => b.id === id), on = hum && (i !== S.slot || b); t.d.hidden = !on; if (!on) return;
      const [x, y, ok] = world.screen(v.p[i].x, i === S.slot ? 3.2 : 2.5, v.p[i].z); t.d.hidden = !ok; text(t.n, i === S.slot ? '' : S.nameOf(i)); text(t.e, b ? b.text : ''); t.d.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`;
    });
  }

  // ---- putaran utama ----
  let prev = performance.now(), slow = 0, frames = 0, adv = 0, rafAt = 0;
  function update(now) {
    const dt = Math.min(0.25, Math.max(0, (now - prev) / 1000)); prev = now;
    if (charge >= 0) { charge = Math.min(1, charge + dt / 0.85); if (!playing()) charge = -1; }
    if (S) {
      if (S.room.lost()) { quit('Sambungan room terputus. Coba masuk lagi.'); return dt; }
      S.tick(dt, now);
      if (S.code && net && now - adv > 2000) { adv = now; net.advertise(S.code, S.n); }
    }
    return dt;
  }
  function frame(now) {
    requestAnimationFrame(frame); rafAt = now = performance.now(); const dt = update(now), t = now / 1000;
    let v, mode = 'menu', me = -1;
    if (S && S.view) {
      v = S.view; world.setVenue(v.v); const live = v.phase !== PH.LOBBY && v.phase !== PH.FULL; mode = live ? 'play' : 'lobby'; me = live ? S.slot : -1;
      if (live && $('hud').hidden) { show('hud'); snd.ambient(true); if (document.activeElement) document.activeElement.blur(); } else if (!live && $('lobby').hidden) { show('lobby'); keys.clear(); }
      if (live) hud(v, now); else { lobby(); segs(); }
    } else { if (S) { if ($('lobby').hidden) show('lobby'); lobby(); } demoAcc += dt; while (demoAcc > 1 / 60) { demo.step(1 / 60); demoAcc -= 1 / 60; } if (demo.phase === PH.FULL) demo.start(600); v = demo; }
    world.draw(v, me, mode, t, Math.min(dt, 0.05), v.look); drawTags(S && S.view && mode === 'play' ? v : null);
    if (++frames > 90) { slow = slow * 0.95 + dt * 0.05; if (slow > 0.03 && frames > 200) { world.lower(); frames = 90; slow = 0; } }
  }
  requestAnimationFrame(frame);
  setInterval(() => { if (performance.now() - rafAt > 400) update(performance.now()); }, 100); // tab tersembunyi
  window.BMDebug = { get S() { return S; }, world };

  const hot = window.claude && window.claude.hot; if (hot) hot.snapshot(() => ({ code: S && S.code }));
  refresh();
  net = await BMNet.open(() => refresh()); if (!net) netState = 'off'; refresh();
  if (hot && hot.ready) hot.ready(d => { const c = d && d.code; if (!/^[A-Z0-9]{4}$/.test(c || '')) return; let n = 0; const w = setInterval(() => { if (S || ++n > 20) clearInterval(w); else if (net && net.ready()) { clearInterval(w); enter(c); } }, 500); });
})();
