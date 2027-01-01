// Dunia 3D: tiga lapangan, pemain, bola, kamera. Bentuk dibuat dari kode; tekstur dan langit berasal dari foto (lihat README).
window.BMWorld = function (THREE, canvas) {
  const { F, ACT } = BM, H3 = BMHuman(THREE);
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  R.toneMapping = THREE.ACESFilmicToneMapping;
  const X = BMGfx(THREE, R), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, 0.5, 400);
  const hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight();
  sun.castShadow = true; sun.shadow.mapSize.setScalar(X.lite ? 2048 : 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 30, bottom: -30, near: 5, far: 130 });
  scene.add(hemi, sun, sun.target, X.pts);

  // tx: nama tekstur foto, ts: ukuran ubin dalam meter, tk: kekuatan warna, tn: kekuatan relief
  const mat = (c, { tx, ts, tk, tn, grime, ...o } = {}) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o }); return tx ? X.surf(m, tx, ts, { k: tk, n: tn, grime }) : m; };
  const GLASS = () => mat(0x6f8c98, { roughness: 0.06, metalness: 0.85 });
  const LAMP = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 7.4, 8) });
  const glow = c => new THREE.MeshBasicMaterial({ color: c });
  const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 12), SPH = new THREE.SphereGeometry(1, 16, 12);
  const mesh = (g, m, x, y, z, sx, sy, sz, sh) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = o.receiveShadow = !!sh; return o; };
  const box = (g, m, x, y, z, sx, sy, sz, sh) => { const o = mesh(BOX, m, x, y, z, sx, sy, sz, sh); g.add(o); return o; };
  const cyl = (g, m, x, y, z, r, h, sh) => { const o = mesh(CYL, m, x, y, z, r, h, r, sh); g.add(o); return o; };
  function tex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  function inst(g, geo, m, list, sh) { // list: [x,y,z,sx,sy,sz,warna?,ry?]
    const o = new THREE.InstancedMesh(geo, m, list.length), d = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((a, i) => {
      d.position.set(a[0], a[1], a[2]); d.scale.set(a[3], a[4], a[5]); d.rotation.y = a[7] || 0; d.updateMatrix(); o.setMatrixAt(i, d.matrix);
      if (a[6] !== undefined) o.setColorAt(i, c.set(a[6]));
    });
    o.castShadow = o.receiveShadow = !!sh; o.frustumCulled = false; g.add(o); return o;
  }
  function sign(g, text, x, y, z, w, h, bg, fg, ry = 0, lit) {
    const t = tex(1024, Math.round(1024 * h / w), (c, W, H) => {
      c.fillStyle = bg; c.fillRect(0, 0, W, H); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
      let s = H * 0.72; c.font = `400 ${s}px Bungee, Impact, sans-serif`;
      const m = c.measureText(text).width; if (m > W * 0.94) { s *= W * 0.94 / m; c.font = `400 ${s}px Bungee, Impact, sans-serif`; }
      c.fillText(text, W / 2, H / 2 + s * 0.04);
    });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit ? new THREE.MeshBasicMaterial({ map: t }) : new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }));
    o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o;
  }
  const rnd = (s => () => ((s = Math.imul(s ^ s >>> 15, s | 1), s ^= s + Math.imul(s ^ s >>> 7, s | 61)), ((s ^ s >>> 14) >>> 0) / 4294967296))(77);

  // ---- permukaan lapangan dengan garis ----
  function court(g, paint, line, rough, dee, tx, ts) {
    const W = 2048, H = Math.round(W * (F.W + 1) / (F.L + 1)), u = W / (2 * (F.L + 1));
    const t = tex(W, H, c => {
      const X = x => (x + F.L + 1) * u, Z = z => (z + F.W + 1) * u;
      paint(c, W, H, X, Z, u);
      c.strokeStyle = line; c.lineWidth = 0.14 * u; c.fillStyle = line;
      const e = 0.25;
      c.strokeRect(X(-F.L + e), Z(-F.W + e), (F.L - e) * 2 * u, (F.W - e) * 2 * u);
      c.beginPath(); c.moveTo(X(0), Z(-F.W + e)); c.lineTo(X(0), Z(F.W - e)); c.stroke();
      c.beginPath(); c.arc(X(0), Z(0), 4 * u, 0, 7); c.stroke(); c.beginPath(); c.arc(X(0), Z(0), 0.25 * u, 0, 7); c.fill();
      for (const s of [-1, 1]) {
        if (dee) { // garis kiper melengkung dan busur sudut, seperti lapangan futsal
          const gx = X(s * (F.L - e)), a = s > 0 ? [Math.PI * 1.5, Math.PI, true] : [Math.PI * 1.5, 0, false];
          c.beginPath(); c.arc(gx, Z(-3.2), 6 * u, a[0], a[1], a[2]); c.lineTo(X(s * (F.L - e - 6)), Z(3.2)); c.arc(gx, Z(3.2), 6 * u, a[1], Math.PI / 2, a[2]); c.stroke();
          for (const q of [-1, 1]) { c.beginPath(); c.arc(gx, Z(q * (F.W - e)), 1.3 * u, 0, 7); c.stroke(); }
          c.beginPath(); c.arc(X(s * (F.L - 6.3)), Z(0), 0.18 * u, 0, 7); c.fill(); continue;
        }
        c.beginPath(); c.moveTo(X(s * (F.L - e)), Z(-8)); c.lineTo(X(s * (F.L - 6.5)), Z(-3.2 - 1.6));
        c.lineTo(X(s * (F.L - 6.5)), Z(4.8)); c.lineTo(X(s * (F.L - e)), Z(8)); c.stroke();
        c.beginPath(); c.arc(X(s * (F.L - 8.5)), Z(0), 0.2 * u, 0, 7); c.fill();
      }
    });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(2 * (F.L + 1), 2 * (F.W + 1)), mat(0xffffff, { map: t, roughness: rough, tx, ts }));
    o.rotation.x = -Math.PI / 2; o.receiveShadow = true; g.add(o);
  }
  function ground(g, c, size = 260, tx = 'tanah', ts = 5) { const o = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat(c, { roughness: 1, tx, ts })); o.rotation.x = -Math.PI / 2; o.position.y = -0.03; o.receiveShadow = true; g.add(o); }
  function grid(g, color, op, quads) { // jaring: garis-garis pada bidang [A, B, C, D]
    const v = [];
    for (const [a, b, d, nx, ny] of quads) for (let k = 0; k < 2; k++) {
      const N = k ? ny : nx;
      for (let i = 0; i <= N; i++) {
        const f = i / N, p = k ? d : b, q = k ? b : d;
        for (const e of [0, 1]) for (let j = 0; j < 3; j++) v.push(a[j] + (p[j] - a[j]) * f + (q[j] - a[j]) * e);
      }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false })));
  }
  function goals(g, color) {
    const m = mat(color, { roughness: 0.4 });
    for (const s of [-1, 1]) {
      const x = s * F.L, b = s * (F.L + F.GD), w = F.GW, h = F.GH;
      for (const z of [-w, w]) { cyl(g, m, x, h / 2, z, 0.08, h, true); cyl(g, m, b, h * 0.35, z, 0.04, h * 0.7); }
      const bar = cyl(g, m, x, h, 0, 0.08, w * 2 + 0.16, true); bar.rotation.x = Math.PI / 2;
      grid(g, 0xffffff, 0.5, [
        [[b, 0, -w], [b, 0, w], [b, h * 0.7, -w], 22, 8], [[x, h, -w], [x, h, w], [b, h * 0.7, -w], 22, 7],
        [[x, 0, -w], [b, 0, -w], [x, h, -w], 7, 9], [[x, 0, w], [b, 0, w], [x, h, w], 7, 9]]);
    }
  }
  function fence(g, c, op, h, y0 = 0) { // pagar jaring di tiga sisi yang terlihat
    const L = F.L + 0.15, W = F.W + 0.15;
    const q = [[[-L, y0, -W], [L, y0, -W], [-L, h, -W], 90, 10]];
    for (const s of [-1, 1]) q.push([[s * L, y0, -W], [s * L, y0, -F.GW - 0.1], [s * L, h, -W], 24, 10], [[s * L, y0, F.GW + 0.1], [s * L, y0, W], [s * L, h, F.GW + 0.1], 24, 10], [[s * L, F.GH, -F.GW], [s * L, F.GH, F.GW], [s * L, h, -F.GW], 11, 6]);
    grid(g, c, op, q);
  }
  function kerb(g, m, h) {
    const L = F.L + 0.3, W = F.W + 0.3;
    box(g, m, 0, h / 2, -W, L * 2 + 0.3, h, 0.25, true); box(g, m, 0, 0.1, W, L * 2 + 0.3, 0.2, 0.25, true);
    for (const s of [-1, 1]) for (const z of [-1, 1]) box(g, m, s * L, h / 2, z * (F.W + F.GW) / 2 + z * 0.15, 0.25, h, F.W - F.GW, true);
  }
  const bobs = [];
  const crowd = (g, spots, shirts, pants, school) => { bobs.push(...H3.crowd(g, spots, shirts, pants, rnd, school)); };
  const tree = (g, x, z, h, leaf) => X.tree(g, x, z, h, leaf, rnd), palm = (g, x, z, h) => X.banana(g, x, z, h, rnd);
  const LIFE = BMLife(THREE, H3, { mat, box, cyl, inst, sign, tex, mesh, BOX, CYL, SPH }, (...a) => pose(...a)); let alive = null; // kehidupan di SD
  const anim = []; // fungsi(t) per lapangan

  // Gedung beratap pelana; bubungan sejajar sumbu x lokal, sisi depan menghadap +z lokal.
  function gable(g, x, z, len, dep, ry, eave, rise, roofC, wallM, o = {}) {
    const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = ry; g.add(b);
    const ov = 1.2, wd = dep - (o.porch || 0);
    box(b, wallM, 0, eave / 2, -(o.porch || 0) / 2, len, eave, wd, true);
    const sh = new THREE.Shape(), hd = dep / 2 + ov; sh.moveTo(-hd, 0); sh.lineTo(hd, 0); sh.lineTo(0, rise); sh.closePath();
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: len + 2, bevelEnabled: false }), mat(roofC, { tx: o.roof || 'genteng', ts: 3.2, tn: 1.6 }));
    m.rotation.y = -Math.PI / 2; m.position.set(len / 2 + 1, eave, 0); m.castShadow = m.receiveShadow = true; b.add(m);
    const slope = Math.atan2(rise, hd), trim = mat(0xe8e2d4, { tx: 'plester' });
    box(b, mat(new THREE.Color(roofC).multiplyScalar(0.7), { tx: 'kusam', ts: 2 }), 0, eave + rise + 0.02, 0, len + 2.1, 0.22, 0.42, true); // bubungan
    for (const q of [-1, 1]) box(b, trim, 0, eave - 0.05, q * hd, len + 2.1, 0.26, 0.08, true); // lisplang
    b.userData = { front: wd / 2 - (o.porch || 0) / 2, slope, hd };
    return b;
  }
  // Rumah-rumah sekitar pada posisi dan arah aslinya di peta.
  function town(g, rows) {
    const win = [], W = mat(0xffffff, { tx: 'kusam', ts: 5, tk: 0.8 }), wall = [], flat = [], hip = [], tone = [0xe7dcc8, 0xd8d2c6, 0xcfd6d2, 0xe2cdb4, 0xd9dfe2];
    for (const [x, z, w, d, ry, c] of rows) {
      const h = 3.4 + rnd() * 3.4, col = new THREE.Color('#' + c).multiplyScalar(1.25), light = col.r + col.g + col.b > 1.1;
      wall.push([x, h / 2, z, w, h, d, tone[rnd() * 5 | 0], ry]);
      for (const [nx, half, out] of [[0, w, d], [1, d, w]]) for (const q of nx ? [-1, 1] : [1]) for (let f = 0; f < (h > 5.6 ? 2 : 1); f++) { const n = Math.max(1, Math.round(half / 3.4)); for (let k = 0; k < n; k++) { const a = (k + 0.5) / n * half - half / 2, lx = nx ? q * (out / 2 + 0.03) : a, lz = nx ? a : out / 2 + 0.03, C = Math.cos(ry), Q = Math.sin(ry); win.push([x + lx * C + lz * Q, 1.9 + f * 2.7, z - lx * Q + lz * C, nx ? 0.08 : 1.25, 1.2, nx ? 1.25 : 0.08, undefined, ry]); } }
      if (light) flat.push([x, h + 0.15, z, w + 0.5, 0.3, d + 0.5, col, ry]); else hip.push([x, h + 0.9, z, w + 0.9, 1.8, d + 0.9, col, ry]);
    }
    const cone = new THREE.CylinderGeometry(0.18, Math.SQRT1_2, 1, 4, 1); cone.rotateY(Math.PI / 4);
    inst(g, BOX, W, wall, true); inst(g, BOX, W, flat); inst(g, cone, mat(0xffffff, { tx: 'genteng', ts: 3, tn: 1.5 }), hip); inst(g, BOX, GLASS(), win);
  }

  // ---- 1. Kompleks SD Mongisidi ----
  // Denah mengikuti citra satelit: halaman beton krem diapit gedung di utara (bertulisan di genteng), barat, dan timur.
  // Skala denah diperbesar 1,85 kali supaya halaman 31 x 20 m muat untuk 4 vs 4.
  function school() {
    const g = new THREE.Group();
    ground(g, 0xa79a86, 420, 'aspal', 6);
    court(g, (c, W, H, X, Z, u) => {
      c.fillStyle = '#bda985'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#a89a7f'; c.fillRect(0, 0, X(-22.5), H); c.fillRect(X(24), 0, W, H);
      for (let i = 0; i < 120; i++) { const r = (1 + rnd() * 5) * u, x = rnd() * W, y = rnd() * H, q = c.createRadialGradient(x, y, 0, x, y, r), a = rnd() * 0.16; q.addColorStop(0, rnd() < 0.5 ? `rgba(120,100,70,${a})` : `rgba(255,250,235,${a * 1.6})`); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2); }
      for (let i = 0; i < 12000; i++) { c.fillStyle = `rgba(${rnd() < 0.5 ? '70,55,35' : '255,255,255'},${rnd() * 0.1})`; c.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 5, 2 + rnd() * 3); }
      c.strokeStyle = '#6b5f4a44'; c.lineWidth = 2.5; for (let x = -24; x < 28; x += 4) { c.beginPath(); c.moveTo(X(x), 0); c.lineTo(X(x), H); c.stroke(); } for (let z = -16; z < 18; z += 4) { c.beginPath(); c.moveTo(0, Z(z)); c.lineTo(W, Z(z)); c.stroke(); }
    }, '#f4f1e8', 0.95, false, 'kusam', 7);
    goals(g, 0xffffff); { // tembok rendah dengan dua gerbang kecil tempat guru lewat (x = -11 dan 4, sama dengan sim.js)
      const m = mat(0xe9e0cc, { tx: 'kusam' }), L = F.L + 0.3, Z = -F.W - 0.3; for (const [a, b] of [[-L - 0.15, -12.2], [-9.8, 2.8], [5.2, L + 0.15]]) box(g, m, (a + b) / 2, 0.175, Z, b - a, 0.35, 0.25, true); for (const x of [-12.2, -9.8, 2.8, 5.2]) { box(g, mat(0xb3262b, { tx: 'plester' }), x, 0.65, Z, 0.32, 1.3, 0.32, true); box(g, mat(0xf7f4ec), x, 1.34, Z, 0.42, 0.1, 0.42, true); }
      box(g, m, 0, 0.1, F.W + 0.3, L * 2 + 0.3, 0.2, 0.25, true); for (const q of [-1, 1]) for (const z of [-1, 1]) box(g, m, q * L, 0.175, z * (F.W + F.GW) / 2 + z * 0.15, 0.25, 0.35, F.W - F.GW, true);
    }
    const cream = mat(0xf3e6c4, { tx: 'plester', ts: 4 }), red = mat(0xb3262b, { tx: 'plester', ts: 2, roughness: 0.6 }), white = mat(0xf7f4ec, { tx: 'plester', ts: 3 }), glass = GLASS();
    const rooms = (b, len) => { // pintu, jendela, tiang selasar
      const f = b.userData.front + 0.03, dr = [], fr = [], wn = [], ps = [], n = Math.round(len / 9);
      for (let r = 0; r < n; r++) { const x = -len / 2 + (r + 0.5) * len / n; dr.push([x - 3.1, 1.25, f, 1.3, 2.4, 0.1]); for (let k = 0; k < 3; k++) { fr.push([x - 1 + k * 1.9, 2, f, 1.6, 1.4, 0.1]); wn.push([x - 1 + k * 1.9, 2, f + 0.04, 1.35, 1.15, 0.1]); } }
      for (let i = 0; i <= n * 2; i++) ps.push([-len / 2 + i * len / n / 2, 2, b.userData.front + 2.6, 0.26, 4, 0.26]);
      inst(b, BOX, red, dr); inst(b, BOX, white, fr); inst(b, BOX, glass, wn); inst(b, BOX, white, ps, true); box(b, red, 0, 0.45, f - 0.02, len, 0.9, 0.06); box(b, white, 0, 0.1, b.userData.front + 1.4, len, 0.2, 2.8);
    };
    // Utara: SDN Inpres, genteng cokelat dengan tulisan putih
    const N = gable(g, 5, -32.5, 62, 15, 0, 4, 5, 0x6a4a36, cream, { porch: 2.8 }); rooms(N, 62);
    const tt = tex(2048, 160, (c, w, h) => { c.fillStyle = '#f3efe4'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '400 120px Bungee, Impact, sans-serif'; c.fillText('SDN MONGINSIDI', w / 2, h / 2 + 6); });
    const tl = new THREE.Mesh(new THREE.PlaneGeometry(32, 2.5), new THREE.MeshStandardMaterial({ map: tt, transparent: true, roughness: 1 })); tl.position.set(-5, 4 + 2.7, N.userData.hd * 0.46 + 0.16); tl.rotation.x = -(Math.PI / 2 - N.userData.slope); N.add(tl);
    // Barat: SDN Mongisidi II. Timur: SDN Mongisidi III, lalu atap merah panjang di belakangnya
    const Wt = gable(g, -42, -8, 76, 17, Math.PI / 2, 4, 5, 0x5a2b2a, cream, { porch: 2.8 }); rooms(Wt, 76);
    const Et = gable(g, 43, -8, 78, 17, -Math.PI / 2, 4, 5, 0x562829, cream, { porch: 2.8 }); rooms(Et, 78);
    gable(g, 64, 8, 80, 20, -Math.PI / 2, 5, 4, 0xc9604f, mat(0xe2cdb4, { tx: 'plester' }));
    // Di belakang: gedung bertingkat abu-abu, limasan merah muda, kanopi biru
    box(g, mat(0xc9cdce, { tx: 'kusam', ts: 6 }), -8, 6, -62, 36, 12, 24, true); box(g, mat(0x5b5f63), -8, 12.2, -62, 37, 0.5, 25); box(g, mat(0x9aa0a3), -8, 13, -62, 13, 1.6, 9);
    box(g, mat(0xe3c9c2, { tx: 'plester' }), 21, 3.5, -50, 15, 7, 10); const pk = new THREE.Mesh(new THREE.ConeGeometry(11, 3.4, 4), mat(0xa84e58, { tx: 'seng', flatShading: true })); pk.position.set(21, 8.6, -50); pk.rotation.y = Math.PI / 4; g.add(pk); box(g, mat(0x3f4f8c), 35, 6, -50, 11, 0.3, 7);
    town(g, BMMap.school);
    // Pohon di depan gedung utara dan di sudut halaman, sesuai citra
    for (const [x, z, h] of [[-25, -21.6, 5], [-20.5, -21.4, 5.6], [-15.5, -21.6, 5], [-7, -21.5, 4.4], [9, -21.6, 5.4], [14.5, -21.4, 6], [20, -21.6, 5.2], [29, -21.5, 4.8]]) tree(g, x, z, h, 0x356f2f);
    tree(g, -33, 7, 6, 0x356f2f); tree(g, 33.5, 11, 7.5, 0x3f8a3c); tree(g, -56, -40, 12, 0x2f6a2c); tree(g, -62, 4, 12, 0x2f6a2c); tree(g, 52, -60, 11, 0x3a7a34);
    // Tiang bendera merah putih
    cyl(g, mat(0xdddddd, { metalness: 0.6, roughness: 0.3 }), 11.5, 4.5, -20.6, 0.07, 9); box(g, white, 11.5, 0.25, -20.6, 1.8, 0.5, 1.8, true);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.8, 12, 2), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, map: tex(4, 64, (c, w, h) => { c.fillStyle = '#d91a2a'; c.fillRect(0, 0, w, h / 2); c.fillStyle = '#fff'; c.fillRect(0, h / 2, w, h / 2); }) }));
    fl.geometry.translate(1.35, 0, 0); fl.position.set(11.58, 8, -20.6); fl.castShadow = true; g.add(fl);
    anim[0] = t => { const p = fl.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 2.2 - t * 5) * 0.12 * p.getX(i)); p.needsUpdate = true; };
    X.motes(g, 200, [0, 0.3, 0, 60, 9, 40], 0xffe9c4, 0.05, 0.4);
    // Murid berseragam putih merah di selasar dan pinggir halaman
    const sp = []; for (let i = 0; i < 56; i++) { const x = -27 + i * 0.98 + rnd() * 0.5; if (Math.abs(x - 11.5) > 1.4 && Math.abs(x + 11) > 1.7 && Math.abs(x - 4.3) > 2.2 && Math.abs(x + 2.5) > 3 && x < 21.5 && rnd() < 0.8) sp.push([x, 0, -19.9 - rnd() * 0.8, 0.8 + rnd() * 0.12]); }
    for (let i = 0; i < 24; i++) sp.push([-22 + i * 2.3 + rnd(), 0.2, -25.2 - rnd(), 0.85]);
    for (let i = 0; i < 14; i++) for (const s of [-1, 1]) sp.push([s * (31.6 + rnd() * 1.6), 0, -14 + i * 1.9 + rnd(), 0.84]);
    crowd(g, sp, [0xffffff, 0xf7f7f7], [0xb3262b], true); alive = LIFE.build(g, N, rnd);
    return g;
  }

  // ---- 2. Futsal Holic Pelita ----
  // Mengikuti foto bagian dalam gedung: rumput sintetis belang, tiang toska, dinding krem-marun,
  // lantai keramik kuning, jaring hitam, dan lapangan kedua di belakang jaring.
  function futsal() {
    const g = new THREE.Group();
    const tile = tex(512, 512, (c, w, h) => { c.fillStyle = '#b98f52'; c.fillRect(0, 0, w, h); for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) { c.fillStyle = ['#e6c07a', '#dcb36a', '#ebca8b', '#d6a95f'][rnd() * 4 | 0]; c.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); } });
    tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(24, 24);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ map: tile, roughness: 0.16 })); fl.rotation.x = -Math.PI / 2; fl.position.y = -0.03; fl.receiveShadow = true; g.add(fl);
    const turf = (c, W, H) => { const n = 14; for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? '#7a9e3c' : '#3d6538'; c.fillRect(i * W / n, 0, W / n + 1, H); } for (let i = 0; i < 26000; i++) { c.fillStyle = rnd() < 0.5 ? '#0d2a1022' : '#e6ffb01c'; c.fillRect(rnd() * W, rnd() * H, 2, 4); } };
    court(g, turf, '#f2f2ea', 0.95, true, 'rumput', 1.5);
    goals(g, 0xf4f4f0);
    // Lapangan kedua di balik jaring pembatas
    const t2 = tex(1024, 512, (c, W, H) => { turf(c, W, H); c.strokeStyle = '#f2f2ea'; c.lineWidth = 4; c.strokeRect(8, 8, W - 16, H - 16); c.beginPath(); c.moveTo(W / 2, 8); c.lineTo(W / 2, H - 8); c.stroke(); c.beginPath(); c.arc(W / 2, H / 2, 60, 0, 7); c.stroke(); for (const x of [8, W - 8]) { c.beginPath(); c.arc(x, H / 2, 120, 0, 7); c.stroke(); } });
    const c2 = new THREE.Mesh(new THREE.PlaneGeometry(58, 24), mat(0xffffff, { map: t2, roughness: 1, tx: 'rumput', ts: 1.5 })); c2.rotation.x = -Math.PI / 2; c2.position.set(0, 0.005, -34); c2.receiveShadow = true; g.add(c2);
    const gw = mat(0xf4f4f0); for (const s of [-1, 1]) { for (const z of [-36.5, -31.5]) cyl(g, gw, s * 28.4, 1.2, z, 0.08, 2.4); cyl(g, gw, s * 28.4, 2.4, -34, 0.08, 5).rotation.x = Math.PI / 2; }
    kerb(g, mat(0x2a2c2a), 0.14); fence(g, 0x20262a, 0.5, 9, 0.1);
    grid(g, 0x17b892, 0.45, [-1, 1].map(s => [[s * (F.L + 2.1), 0, -5], [s * (F.L + 2.1), 0, 5], [s * (F.L + 2.1), 4, -5], 36, 14])); // jaring hijau di belakang gawang
    const teal = mat(0x1f8f80, { roughness: 0.38, metalness: 0.35 }), cream = mat(0xe6cdb0, { tx: 'plester', ts: 5 }), pinkW = mat(0xd8a28c, { tx: 'plester', ts: 5 }), maroon = mat(0x8d2a30, { tx: 'plester' }), ochre = mat(0xc88a3a, { tx: 'plester' }), dark = mat(0x2b2f31);
    // Dinding: ujung merah muda-marun, sisi krem-oker
    box(g, cream, 0, 4.2, -48, 100, 8.4, 0.4); box(g, ochre, 0, 1, -47.7, 100, 2, 0.3); box(g, mat(0x5d666b, { tx: 'seng', ts: 2.5, metalness: 0.4, roughness: 0.55 }), 0, 11, -48, 100, 6, 0.5);
    for (const s of [-1, 1]) { box(g, pinkW, s * 38, 4.2, -14, 0.4, 8.4, 70); box(g, maroon, s * 37.8, 1, -14, 0.3, 2, 70); box(g, mat(0x5d666b, { tx: 'seng', ts: 2.5, metalness: 0.4, roughness: 0.55 }), s * 38, 11, -14, 0.5, 6, 70); }
    // Mural pemain di dinding
    const mural = (x, z, ry, w, bg, fg, n) => { const t = tex(512, 320, (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.fillStyle = '#ffffff22'; for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(W / 2, H / 2); c.arc(W / 2, H / 2, W, i * 0.9, i * 0.9 + 0.4); c.fill(); } c.strokeStyle = fg; c.fillStyle = fg; c.lineCap = 'round'; c.lineWidth = 30; const L = (...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); }; c.beginPath(); c.arc(262, 62, 26, 0, 7); c.fill(); c.lineWidth = 46; L(255, 110, 236, 176); c.lineWidth = 26; L(236, 190, 190, 236, 150, 286); L(244, 190, 306, 220, 352, 196); c.lineWidth = 18; L(262, 110, 320, 140); L(244, 112, 186, 146); c.beginPath(); c.arc(394, 204, 20, 0, 7); c.fillStyle = '#fff'; c.fill(); c.font = '400 44px Bungee, Impact, sans-serif'; c.fillText(n, 26, 60); });
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.625), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })); o.position.set(x, 4.8, z); o.rotation.y = ry; g.add(o); };
    mural(-24, -47.6, 0, 9, '#2f6fa8', '#12263c', '10'); mural(-9, -47.6, 0, 9, '#c8503c', '#3a1410', '7'); mural(24, -47.6, 0, 9, '#2f6fa8', '#12263c', '9'); mural(-37.7, -12, Math.PI / 2, 9, '#2f6fa8', '#12263c', '8'); mural(37.7, -12, -Math.PI / 2, 9, '#2f6fa8', '#12263c', '11');
    sign(g, 'FUTSAL HOLIC', 8, 5.2, -47.6, 17, 2.6, '#173a5a', '#ffffff');
    // Rangka atap dan lampu bulat
    const st = []; for (let i = -3; i <= 3; i++) { st.push([i * 11, 6.5, -20.3, 0.5, 13, 0.5], [i * 11, 13, -22, 0.35, 0.5, 52]); } for (let k = 0; k < 7; k++) st.push([0, 13.3, -46 + k * 7, 80, 0.22, 0.22]); inst(g, BOX, teal, st, false);
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(80, 44), mat(0x98a2a7, { side: THREE.DoubleSide, tx: 'seng', ts: 2.5, metalness: 0.4, roughness: 0.55 })); roof.rotation.x = Math.PI / 2; roof.position.set(0, 13.7, -27); g.add(roof);
    const halo = tex(64, 64, (c, w) => { const q = c.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#ffffffff'); q.addColorStop(0.25, '#eaf4ffaa'); q.addColorStop(1, '#eaf4ff00'); c.fillStyle = q; c.fillRect(0, 0, w, w); }), lamps = [];
    for (const x of [-27, -16.5, -5.5, 5.5, 16.5, 27]) for (const z of [-40, -28, -14]) { lamps.push([x, 11.6, z, 0.5, 0.4, 0.5]); const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, blending: THREE.AdditiveBlending, depthWrite: false })); q.position.set(x, 11.5, z + 0.3); q.scale.setScalar(3.4); g.add(q); X.beam(g, [x, 11.3, z], [x, 1, z + 2], 0.4, 4.2, 0xdcecff, 0.022); } inst(g, SPH, LAMP, lamps); X.motes(g, 260, [0, 0.5, -8, 70, 11, 60], 0xe8f2ff, 0.045, 0.45);
    // Bangku dan orang yang menunggu giliran
    const sp = []; for (const s of [-1, 1]) for (const z of [-13, 11]) { box(g, dark, s * 33.5, 0.55, z, 0.7, 0.12, 7, true); box(g, dark, s * 33.9, 1, z, 0.1, 0.7, 7); }
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) sp.push([s * (31.6 + rnd() * 4), 0, -16 + i * 3.4 + rnd() * 2, 0.98]);
    for (let i = 0; i < 20; i++) sp.push([-27 + i * 2.8 + rnd() * 1.2, 0, -19.6 - rnd() * 1.2, 0.98]);
    for (const [x, z] of [[-18, -32], [-10, -36], [-4, -30], [3, -38], [9, -33], [17, -37], [22, -31], [-25, -35]]) sp.push([x, 0, z, 1]);
    crowd(g, sp, [0xe0262f, 0xf4f6f8, 0xffcf3a, 0x222a33, 0x3a8fd0, 0xf08a1c], [0x20252d, 0x2d4263, 0x5a5148]);
    return g;
  }

  // ---- 3. Mini Soccer Pelita Kasih, malam hari ----
  // Suasana mengikuti foto lapangan: tembok abu-abu keliling, jaring tinggi, lampu sorot, pohon pisang.
  // Kamera menghadap barat, kanan layar = utara. Letak tribun merah muda, lapangan rumput lama,
  // gedung putih, rumah tepi kanal, dan tanah kosong mengikuti citra satelit (skala 0,9).
  function mini() {
    const g = new THREE.Group();
    ground(g, 0x8a7c66, 420);
    court(g, (c, W, H, X, Z, u) => {
      for (let i = 0; i < 24; i++) { c.fillStyle = i % 2 ? '#3f7a42' : '#33663a'; c.fillRect(i * W / 24, 0, W / 24 + 1, H); }
      c.fillStyle = '#4aa84a55'; c.fillRect(0, 0, W, 5.2 * u); c.fillRect(0, 0, 4 * u, H); c.fillRect(W - 5 * u, 0, 5 * u, H); c.fillRect(0, H - 3 * u, W, 3 * u);
      for (let i = 0; i < 30000; i++) { c.fillStyle = rnd() < 0.5 ? '#06260f20' : '#c8f0a010'; c.fillRect(rnd() * W, rnd() * H, 2, 5); }
    }, '#eef3ea', 1, false, 'rumput', 1.5);
    goals(g, 0xffffff); kerb(g, mat(0x8b8b84, { tx: 'beton' }), 0.3); fence(g, 0x2e4a3a, 0.5, 7, 0.3);
    const pole = []; for (let i = -7; i <= 7; i++) pole.push([i * 4, 3.5, -F.W - 0.3, 0.12, 7, 0.12]); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) if (Math.abs(-18 + i * 6) > 1) pole.push([s * (F.L + 0.3), 3.5, -18 + i * 6, 0.12, 7, 0.12]); inst(g, BOX, mat(0x2e4a3a), pole);
    const flat = (c, x, z, w, d, y) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d), typeof c !== 'number' ? mat(0xffffff, { map: c, roughness: 1, tx: 'rumput', ts: 3 }) : c === 0x1d2b2a ? mat(c, { roughness: 0.08, metalness: 0.6 }) : mat(c, { roughness: 1, tx: 'aspal', ts: 4 })); o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); o.receiveShadow = true; g.add(o); };
    // Lapangan rumput alami di sebelah barat, tengahnya gundul
    flat(tex(512, 320, (c, w, h) => { c.fillStyle = '#55682f'; c.fillRect(0, 0, w, h); const q = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.4); q.addColorStop(0, '#a08c55'); q.addColorStop(1, '#55682f00'); c.fillStyle = q; c.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { c.fillStyle = rnd() < 0.5 ? '#2f451c44' : '#b6a86a33'; c.fillRect(rnd() * w, rnd() * h, 3, 3); } }), -4.5, -38.5, 44, 25, 0);
    flat(0x77736b, -38, -30, 14, 70, 0.005);
    // Dua tribun beratap merah muda
    const pink = mat(0xd9a3b4, { tx: 'seng', ts: 2 }), pw = mat(0xf0e6e2, { tx: 'plester' }), sp = [];
    for (const [x, w] of [[-4, 11], [-15, 9]]) { box(g, pink, x, 3.6, -23.4, w + 0.6, 0.25, 5.4, true); for (const s of [-1, 1]) for (const z of [-21, -25.6]) box(g, pw, x + s * w / 2, 1.8, z, 0.22, 3.6, 0.22, true); box(g, pw, x, 1.6, -25.8, w, 3.2, 0.2); for (let r = 0; r < 3; r++) { box(g, mat(0xb9b4ac, { tx: 'beton' }), x, 0.25 + r * 0.25, -21.9 - r * 1.2, w, 0.5 + r * 0.5, 1.2, true); for (let i = 0; i < w / 0.95 - 1; i++) if (rnd() < 0.8) sp.push([x - w / 2 + 0.8 + i * 0.95, 0.5 + r * 0.5, -21.9 - r * 1.2, 0.9]); } }
    // Gedung putih panjang di barat laut, tepat di sudut lapangan
    const ww = mat(0xe9e7e1, { tx: 'plester', ts: 5 }); box(g, ww, 24, 3, -36, 13, 6, 34, true); const wr = gable(g, 24, -36, 34, 13, -Math.PI / 2, 6, 1.8, 0xe4e6e6, ww, { roof: 'seng' }); wr.position.y = 0.02; const wd = []; for (let i = 0; i < 7; i++) wd.push([17.45, 2.8, -51 + i * 4.8, 0.1, 1.5, 2.2]); inst(g, BOX, GLASS(), wd); inst(g, BOX, GLASS(), [0, 1, 2].map(i => [20 + i * 4, 2.8, -18.95, 2.2, 1.5, 0.1]));
    // Utara: deretan rumah beratap seng karat, lalu kanal
    const hs = [], hr = []; for (let i = 0; i < 17; i++) { const z = -70 + i * 5.6, c = [0x7a4534, 0x8d5138, 0x6a3a30, 0xe3e3df, 0x7a4534][i % 5]; hs.push([37, 1.9, z, 8, 3.8, 5.3, [0xd9c9a8, 0xbfc7c2, 0xc9b295][i % 3]]); hr.push([37, 4 + (i % 2) * 0.25, z, 8.8, 0.3, 5.6, i === 13 ? 0x2b3fc4 : c]); } inst(g, BOX, mat(0xffffff, { tx: 'kusam', ts: 4 }), hs, true); inst(g, BOX, mat(0xffffff, { tx: 'seng', ts: 2, tn: 1.5 }), hr, true);
    flat(0x1d2b2a, 46, -50, 7, 170, 0.01);
    // Selatan: atap merah muda dan pohon
    box(g, pw, -33.5, 1.7, 3.5, 6, 3.4, 20, true); box(g, pink, -33.5, 3.5, 3.5, 7, 0.3, 21, true);
    for (const [x, z, h] of [[-27, -23, 7], [-32, -21, 8], [-35, -25, 7.5], [-40, 4, 8], [-41, 11, 7], [13, -55, 9], [7, -57, 10], [0, -55, 8], [-20, -54, 8], [34, 8, 7], [15.5, -21.5, 4.6], [10, -25, 4.2]]) tree(g, x, z, h, z < -40 || x < -38 ? 0x122412 : 0x3a7a34);
    town(g, BMMap.mini);
    // Tembok abu-abu bertulisan
    const cm = mat(0x9aa1a7, { tx: 'kusam', ts: 4, grime: 0.5 });
    box(g, cm, 0, 1.25, -20.7, 66, 2.5, 0.25, true); for (const s of [-1, 1]) for (const q of [-1, 1]) box(g, cm, s * 32.9, 1.25, q * 12.2, 0.25, 2.5, 17, true);
    sign(g, 'PELITA KASIH', -11, 1.3, -20.55, 18, 1.9, '#f0f2f2', '#1b2f6b'); sign(g, 'MINI SOCCER', 11, 1.3, -20.55, 16, 1.9, '#f2c81f', '#14203c');
    for (let i = 0; i < 12; i++) palm(g, -24 + i * 1.5 + rnd(), -27.5 - rnd() * 3, 3 + rnd() * 1.6);
    const halo = tex(128, 128, (c, w) => { const q = c.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, '#ffffffff'); q.addColorStop(0.18, '#e6e9ff44'); q.addColorStop(1, '#c9cfff00'); c.fillStyle = q; c.fillRect(0, 0, w, w); });
    for (const x of [-28, -9.5, 9.5, 28]) { cyl(g, mat(0xb4bcbe), x, 6, -20.9, 0.13, 12, true); box(g, mat(0x3a4448), x, 12, -20.8, 2.4, 1, 0.25); inst(g, BOX, LAMP, [-0.6, 0.6].map(k => [x + k, 12, -20.62, 0.95, 0.75, 0.06])); const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, blending: THREE.AdditiveBlending, depthWrite: false })); q.position.set(x, 12, -20.2); q.scale.setScalar(5.5); g.add(q); X.beam(g, [x, 12, -20.4], [x * 0.55, 0, 2], 0.7, 8, 0xdfe6ff, 0.16); X.motes(g, 40, [x, 9.5, -19.4, 4, 4, 3], 0xffffff, 0.07, 0.9, true); }
    const lw = []; for (const r of BMMap.mini) if (r[1] < -56 && rnd() < 0.6) lw.push([r[0], 2, r[1] + Math.max(r[2], r[3]) / 2 + 0.6, 1, 1.1, 0.1]); inst(g, BOX, new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.9, 0.8) }), lw);
    X.motes(g, 240, [0, 0.3, -2, 64, 10, 44], 0xdfe6ff, 0.045, 0.4);
    for (let i = 0; i < 26; i++) { const x = 1.5 + i * 0.95 + rnd() * 0.3; sp.push([x, 0, -19.5 - rnd() * 0.9, 0.95 + rnd() * 0.1]); } for (let i = 0; i < 12; i++) for (const s of [-1, 1]) if (s > 0 || i < 5) sp.push([s * (30.9 + rnd() * 1.5), 0, -14 + i * 2.1 + rnd(), 1]);
    crowd(g, sp, [0xe0262f, 0xf4f6f8, 0xffcf3a, 0x38465a, 0x2f9e78, 0x7a4fa0], [0x20252d, 0x2d4263, 0x5a5148]);
    return g;
  }

  // sky: [gambar, terang, putaran]; fog sRGB dikali terang; env: [foto HDR, kuat]; dust: partikel di kaki pemain
  const VEN = [
    { make: school, sky: ['langit_siang', [1.5, 1.5, 1.5], 3.9], fog: [0.62, 0.66, 0.72, 1.5], far: [70, 250], sun: [0xffedd0, 5.2, 20, 30, 17], env: ['siang', 0.5], hemi: [0xbfe0ff, 0xb09870, 0.25], exp: 0.66, dust: { c: 0xc9b48c, s: 0.35, a: 0.3, g: -0.15, grow: 0.9, l: 0.9, v: 0.5, up: 0.5, d: 2 }, bits: 0x8d7a58, tint: [1.02, 1, 0.97] },
    { make: futsal, fog: [0.13, 0.15, 0.16, 1], far: [80, 200], sun: [0xf6fbff, 2.6, 6, 40, 10], env: ['aula', 0.34], hemi: [0xeaf3ff, 0x8a8a68, 0.9], exp: 0.78, dust: { c: 0x1c1f1a, s: 0.05, a: 1, l: 0.5, v: 1.4, up: 2.4 }, bits: 0x7fb536, tint: [0.99, 1.01, 1] },
    { make: mini, sky: ['langit_malam', [0.1, 0.13, 0.24], 1.2], fog: [0.2, 0.22, 0.34, 0.5], far: [45, 200], sun: [0xf0f3ff, 4.4, -10, 32, 15], env: ['malam', 0.17], hemi: [0x8f9ad0, 0x3a4a38, 0.4], exp: 0.95, dust: { c: 0x1c1f1a, s: 0.05, a: 1, l: 0.5, v: 1.4, up: 2.4 }, bits: 0x5fb04a, tint: [0.97, 1, 1.05] }
  ];
  const built = []; let venue = -1, low = false;
  const shade = g => g && g.traverse(o => { if (o.isMesh) { o.userData.cs ??= o.castShadow; o.castShadow = o.userData.cs && !low; } });
  function setVenue(i) {
    if (i === venue || !VEN[i]) return; venue = i; const v = VEN[i], f = new THREE.Color().setRGB(v.fog[0], v.fog[1], v.fog[2], THREE.SRGBColorSpace).multiplyScalar(v.fog[3]);
    if (!built[i]) { built[i] = v.make(); X.flush(built[i]); shade(built[i]); if (v.sky) built[i].add(X.dome(v.sky[0], new THREE.Color(...v.sky[1]), v.sky[2])); scene.add(built[i]); }
    built.forEach((g, k) => { if (g) g.visible = k === i; });
    scene.background = f; scene.fog = new THREE.Fog(f, ...v.far); scene.environment = X.env(v.env[0]); scene.environmentIntensity = v.env[1]; X.tint.setRGB(...v.tint); X.night.value = i === 2 ? 1 : 0;
    sun.color.set(v.sun[0]); sun.intensity = v.sun[1]; sun.position.set(v.sun[2], v.sun[3], v.sun[4]);
    hemi.color.set(v.hemi[0]); hemi.groundColor.set(v.hemi[1]); hemi.intensity = v.hemi[2]; R.toneMappingExposure = v.exp;
  }

  // ---- pemain ----
  const Gm = { ring: new THREE.RingGeometry(0.55, 0.7, 32), arrow: new THREE.ConeGeometry(0.2, 0.34, 4) };
  const NUMS = [10, 7, 11, 1, 9, 8, 17, 1];
  function player(i) {
    const o = new H3.Player();
    o.ring = new THREE.Mesh(Gm.ring, new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.95, depthWrite: false })); o.ring.rotation.x = -Math.PI / 2; o.ring.position.y = 0.03;
    o.arrow = new THREE.Mesh(Gm.arrow, glow(0xffe27a)); o.arrow.rotation.x = Math.PI; o.arrow.position.y = 2.75; o.ring.visible = o.arrow.visible = false; o.root.add(o.ring, o.arrow);
    o.dress = ch => o.look(ch, i % 4 === 3 ? 2 + (i >> 2) : i >> 2, NUMS[i]); scene.add(o.root); return o;
  }
  const PL = Array.from({ length: 8 }, (_, i) => player(i));
  // Karakter pilihan tampil di depan pada menu
  const SHOW = new H3.Player(); SHOW.root.visible = false; scene.add(SHOW.root); let showCh = 0, showT = 0;
  const STILL = { x: 0, z: 0, vx: 0, vz: 0, dir: 0, act: 0, actT: 0 };
  const ballTex = tex(256, 128, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a1f26'; for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) { const x = (i + (r % 2) / 2) * w / 6 + 12, y = 16 + r * 32; c.beginPath(); for (let k = 0; k < 5; k++) c.lineTo(x + Math.cos(k * 1.257 - 1.57) * 11, y + Math.sin(k * 1.257 - 1.57) * 9); c.fill(); } });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(F.R * 1.15, 24, 18), new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.4 })); ball.castShadow = true; scene.add(ball);
  const trail = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.09, depthWrite: false }), 12); trail.frustumCulled = false; scene.add(trail); const hist = [];
  // Kertas warna saat gol
  const CN = 220, conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 0.32), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CN), cp = []; conf.visible = false; conf.frustumCulled = false; scene.add(conf);
  function confetti(team, x) { const c = new THREE.Color(), cs = team ? [0xf6f8fa, 0x18b0d8, 0x12405e] : [0xe0262f, 0xffe27a, 0xffffff]; for (let i = 0; i < CN; i++) { cp[i] = { x: x * 0.8 + (Math.random() - 0.5) * 16, y: 7 + Math.random() * 8, z: (Math.random() - 0.5) * 16, a: Math.random() * 6, s: 1.5 + Math.random() * 2 }; conf.setColorAt(i, c.set(cs[i % 3])); } conf.instanceColor.needsUpdate = true; conf.userData.t = 5; conf.visible = true;
    for (const z of [-F.W + 1, F.W - 3]) X.burst(x * 0.96, 0.3, z, 46, { c: cs[0], v: 0.7, up: 3.4, s: 1, grow: 1.5, l: 3.2, g: -0.3, d: 0.8, a: 0.4, w: 0.6 }); // asap suar
    for (let i = 0; i < 4; i++) X.burst(x * 0.6 + (Math.random() - 0.5) * 20, 7 + Math.random() * 3, -14 + Math.random() * 6, 34, { c: cs[i % 3], v: 7, up: 4, s: 0.16, l: 1.5, g: 4, d: 1.2, gain: 6 }); } // kembang api

  const D = new THREE.Object3D(), ax = new THREE.Vector3(), look = new THREE.Vector3(0, 0, 0), q = new THREE.Quaternion(), pos = new THREE.Vector3(0, 2.15, 25.2), v3 = new THREE.Vector3();
  let peek = null, cheer = 0, W = 0, H = 0, ratio = Math.min(X.lite ? 1.6 : 2, devicePixelRatio || 1);
  function resize(w, h) { W = w || W; H = h || H; R.setPixelRatio(ratio); R.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); X.resize(); }
  resize(innerWidth, innerHeight);

  // Debu atau butiran rumput di kaki saat lari, sliding, dan menendang
  function puff(o, p, b) {
    const E = VEN[venue], sp = Math.hypot(p.vx, p.vz), st = Math.floor(o.ph / Math.PI), low = X.lite ? 1 : 2;
    if (sp > 4.5 && st !== o.st && !p.act) X.burst(p.x, 0.05, p.z, low, E.dust);
    if (p.act === ACT.SLIDE && sp > 1) { X.burst(p.x + Math.sin(p.dir) * 0.7, 0.05, p.z + Math.cos(p.dir) * 0.7, low, E.dust); X.burst(p.x + Math.sin(p.dir) * 0.8, 0.05, p.z + Math.cos(p.dir) * 0.8, 1, { c: E.bits, s: 0.07, v: 1.5, up: 2.6, l: 0.7, vx: p.vx * 0.3, vz: p.vz * 0.3 }); }
    if (p.act === ACT.KICK && o.was !== ACT.KICK) { X.burst(b.x, 0.08, b.z, low * 4, E.dust); X.burst(b.x, 0.08, b.z, low * 5, { c: E.bits, s: 0.06, v: 1.6, up: 2.8, l: 0.7, vx: Math.sin(p.dir) * 2, vz: Math.cos(p.dir) * 2 }); }
    o.st = st; o.was = p.act;
  }
  function pose(o, p, dt, t, party, bx, bz) {
    const sp = Math.hypot(p.vx, p.vz), id = o.root.id; o.root.position.set(p.x, 0, p.z); o.root.rotation.y = p.dir;
    o.ph += sp * dt * 1.55; const run = Math.min(1, sp / 6), s = Math.sin(o.ph), co = Math.cos(o.ph), a = 0.9 * run, B = o.body, [[aL, eL], [aR, eR]] = o.arms, [[lL, kL, nL], [lR, kR, nR]] = o.legs, br = Math.sin(t * 2.2 + id);
    B.position.set(0, Math.abs(co) * 0.06 * run - 0.03 * run, 0); B.rotation.set(0, -s * 0.12 * run, 0); o.up.position.y = 0.98; o.up.rotation.set(0.06 + run * 0.2 + br * 0.008, s * 0.26 * run, 0);
    lL.rotation.set(s * a - 0.16 * run - 0.05, 0, -0.05 * (1 - run)); lR.rotation.set(-s * a - 0.16 * run - 0.05, 0, 0.05 * (1 - run));
    const kn = c => Math.max(0, c) * 1.55 * run + 0.1 + 0.12 * run; kL.rotation.x = kn(-co); kR.rotation.x = kn(co); nL.rotation.x = s * 0.35 * run - 0.05; nR.rotation.x = -s * 0.35 * run - 0.05;
    aL.rotation.set(-s * a * 0.95 + 0.1, 0, -0.13 - br * 0.01); aR.rotation.set(s * a * 0.95 + 0.1, 0, 0.13 + br * 0.01); eL.rotation.x = -0.25 - run * (1.2 + s * 0.25); eR.rotation.x = -0.25 - run * (1.2 - s * 0.25);
    let yaw = 0; if (bx !== undefined && !party) { yaw = BM.angDiff(Math.atan2(bx - p.x, bz - p.z), p.dir); yaw = Math.abs(yaw) > 2.3 ? 0 : BM.clamp(yaw, -1, 1); } o.yaw = (o.yaw || 0) + (yaw - (o.yaw || 0)) * (1 - Math.exp(-7 * dt)); o.head.rotation.set(-o.up.rotation.x * 0.7, o.yaw, 0);
    if (p.act === ACT.KICK) { const k = 1 - p.actT / 0.3, w = k < 0.35 ? k / 0.35 * 0.9 : 0.9 - (k - 0.35) / 0.65 * 2.3; lR.rotation.x = w; kR.rotation.x = k < 0.35 ? 1.3 : 0.1; nR.rotation.x = 0.5; aL.rotation.set(-w, 0, -0.7); aR.rotation.set(w * 0.6, 0, 0.5); o.up.rotation.x = k < 0.35 ? -0.12 : 0.2; }
    else if (p.act === ACT.SLIDE) { const k = Math.min(1, (0.95 - p.actT) / 0.14, p.actT / 0.2); B.rotation.set(-1.15 * k, 0, 0); B.position.set(0, 0.12 * k, -0.5 * k); o.up.rotation.set(0.35 * k, 0, 0); o.head.rotation.x = 0.5 * k; lR.rotation.x = -0.4 * k; kR.rotation.x = 0.05; lL.rotation.x = -0.3 * k; kL.rotation.x = 1.35 * k; aL.rotation.set(0.9 * k, 0, -0.9 * k); aR.rotation.set(0.9 * k, 0, 0.9 * k); }
    else if (p.act === ACT.DIVE) { const k = Math.min(1, (0.9 - p.actT) / 0.18, p.actT / 0.25), sd = Math.sign((p.dz || 1) * Math.sin(p.dir)) || 1; B.rotation.set(0, 0, sd * 1.35 * k); B.position.y = Math.sin(Math.min(1, (0.9 - p.actT) / 0.5) * Math.PI) * 0.6 + 0.2 * k; aL.rotation.set(0, 0, -2.8 * k); aR.rotation.set(0, 0, 2.8 * k); eL.rotation.x = eR.rotation.x = -0.1; kL.rotation.x = 0.6 * k; }
    else if (p.act === ACT.STUN) { o.up.rotation.x = 0.7 * Math.min(1, p.actT / 0.3); aL.rotation.x = aR.rotation.x = -0.9; kL.rotation.x = kR.rotation.x = 0.4; lL.rotation.x = lR.rotation.x = -0.3; }
    else if (p.act === ACT.HOLD) { aL.rotation.set(-0.95, 0, 0.18); aR.rotation.set(-0.95, 0, -0.18); eL.rotation.x = eR.rotation.x = -0.85; }
    else if (party) { B.position.y = Math.abs(Math.sin(t * 7 + id)) * 0.4; aL.rotation.set(-2.8, 0, -0.35 - Math.sin(t * 9) * 0.25); aR.rotation.set(-2.8, 0, 0.35 + Math.sin(t * 9) * 0.25); eL.rotation.x = eR.rotation.x = -0.3; o.head.rotation.x = -0.2; }
  }

  return {
    setVenue, confetti, resize, cheer(v) { cheer = Math.max(cheer, v); },
    // Foto kecil tiap karakter untuk menu
    portraits(draw) {
      const sc = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1, 0.1, 20), m = new H3.Player(), k = new THREE.DirectionalLight(0xfff2e0, 3.1), f = new THREE.DirectionalLight(0x9fc4ff, 1.5); k.position.set(1.5, 3, 3); f.position.set(-3, 2, -1.5); sc.add(new THREE.HemisphereLight(0xffffff, 0x6a7a80, 1.5), k, f, m.root); sc.background = new THREE.Color(0x2b6f80);
      const ex = R.toneMappingExposure; R.toneMappingExposure = 1; R.setPixelRatio(1); R.setSize(160, 160, false);
      H3.CHARS.forEach((C, i) => { m.look(i, 0, 10); pose(m, STILL, 0, 1, false); m.root.rotation.y = 0.35; const y = 1.6 * m.size; c.position.set(0, y + 0.03, 1.72); c.lookAt(0, y, 0); R.render(sc, c); draw(i, canvas); });
      R.toneMappingExposure = ex; resize();
    },
    chars: H3.CHARS, teachers: LIFE.GURU, teacherHit: LIFE.hit, pick(ch) { if (ch !== showCh) { showCh = ch; showT = 1.1; } },
    // Ringan: tanpa olah akhir, resolusi lebih rendah, bayangan hanya dari pemain
    quality(hi) { low = !hi; ratio = Math.min(hi ? (X.lite ? 1.6 : 2) : 0.8, devicePixelRatio || 1); X.setLevel(hi ? (X.lite ? 1 : 2) : 0); sun.shadow.mapSize.setScalar(hi && !X.lite ? 4096 : 2048); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } built.forEach(shade); resize(); },
    lower() { if (X.drop()) return; if (ratio > 0.8) { ratio = Math.max(0.75, ratio * 0.8); resize(); } },
    // v: { p[8], b, phase, goalTeam, scorer }; mode: 'menu' | 'lobby' | 'play'
    draw(v, me, mode, t, dt, looks) {
      const party = v.phase === BM.PH.GOAL || v.phase === BM.PH.FULL;
      v.p.forEach((p, i) => {
        const o = PL[i]; o.dress(looks[i]); pose(o, p, dt, t, party && (v.phase === BM.PH.GOAL ? BM.teamOf(i) === v.goalTeam : v.winner === BM.teamOf(i)) && Math.hypot(p.vx, p.vz) < 1.5, v.b.x, v.b.z); puff(o, p, v.b);
        o.ring.visible = o.arrow.visible = i === me; if (i === me) { o.arrow.position.y = 2.75 + Math.sin(t * 5) * 0.08; o.arrow.rotation.y = t * 2; }
      });
      const b = v.b, dx = b.x - ball.position.x, dz = b.z - ball.position.z, d = Math.hypot(dx, dz);
      if (d > 1e-4 && d < 3) { ax.set(dz / d, 0, -dx / d); q.setFromAxisAngle(ax, d / F.R); ball.quaternion.premultiply(q); }
      ball.position.set(b.x, b.y, b.z);
      hist.unshift([b.x, b.y, b.z]); hist.length = Math.min(hist.length, 12); const fast = d / Math.max(dt, 0.004) > 13 && d < 3;
      for (let i = 0; i < 12; i++) { const h = hist[i] || hist[0]; D.position.set(h[0], h[1], h[2]); D.rotation.set(0, 0, 0); D.scale.setScalar(fast ? 1 - i / 12 : 0); D.updateMatrix(); trail.setMatrixAt(i, D.matrix); } trail.instanceMatrix.needsUpdate = true;
      cheer = Math.max(0.12, cheer - dt * 0.35); for (const g of bobs) { const on = cheer > 0.3; g.userData.cheer(on); g.position.y = on ? Math.abs(Math.sin(t * 7 + g.userData.k * 2.1)) * Math.min(0.35, cheer * 0.4) : 0; }
      SHOW.root.visible = mode !== 'play' && W > 700; if (SHOW.root.visible) { SHOW.look(showCh, 0, 10); showT = Math.max(0, showT - dt); pose(SHOW, STILL, dt, t, showT > 0); SHOW.root.position.set(pos.x * 0.75 + 0.9, 0, 19.6); SHOW.root.rotation.y = Math.sin(t * 0.5) * 0.55; }
      if (anim[venue]) anim[venue](t); if (venue === 0 && alive) alive(t, dt, v, mode !== 'play');
      if (conf.visible) { conf.userData.t -= dt; cp.forEach((c, i) => { c.y -= c.s * dt; D.position.set(c.x + Math.sin(t * 2 + c.a) * 0.4, Math.max(0.03, c.y), c.z); D.rotation.set(t * 3 + c.a, c.a, t * 2); D.scale.setScalar(1); D.updateMatrix(); conf.setMatrixAt(i, D.matrix); }); conf.instanceMatrix.needsUpdate = true; if (conf.userData.t < 0) conf.visible = false; }
      // kamera
      const as = W / H, wide = as < 1.3 ? 1 + (1.3 - as) * 0.42 : 1; let tx, ty, tz, lx, ly, lz, k = 3.2;
      if (mode === 'play') {
        if (v.phase === BM.PH.GOAL && v.pt < 3.3) { const s = v.p[v.scorer]; lx = s.x; ly = 1.4; lz = s.z; tx = s.x * 0.72; ty = 4.2; tz = s.z + 10.5 * wide; k = 2.2; }
        else { const c = BM.clamp(b.x, -19, 19); lx = c; ly = 0; lz = b.z * 0.42 - 0.5; tx = c; ty = 13 * wide; tz = 25.5 * wide + b.z * 0.42; }
      } else { tx = Math.sin(t * 0.12) * 5; ty = 2.15; tz = 25.2; lx = tx * 0.75; ly = 1.55; lz = 8; k = 1.5; }
      const e = 1 - Math.exp(-k * dt); pos.lerp(v3.set(tx, ty, tz), e); look.lerp(v3.set(lx, ly, lz), e); cam.position.copy(pos); cam.lookAt(look); if (peek) { cam.position.set(...peek.slice(0, 3)); cam.lookAt(...peek.slice(3)); }
      const sh = mode !== 'play' && W > 700 ? -200 : 0; if (sh) cam.setViewOffset(W, H, sh, 0, W, H); else if (cam.view) cam.clearViewOffset();
      X.time.value = t % 1000; X.step(dt); X.render(scene, cam);
    },
    screen(x, y, z) { v3.set(x, y, z).project(cam); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H, v3.z < 1]; },
    peek(a) { peek = a; }, // kamera bebas untuk pemeriksaan
    info: () => R.info.render
  };
};
