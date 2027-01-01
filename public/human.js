// Merakit manusia dari public/people.js: tulang, warna kulit, rambut, seragam, dan penonton.
window.BMHuman = function (THREE) {
  const TH = 0.42, SKINS = { terang: 0xd9a27c, langsat: 0xc68a62, sawo: 0xa96e49, cokelat: 0x8a5636, gelap: 0x6a3f28 };
  // Semua beda tampilan saja, kemampuan sama.
  const CHARS = [
    { n: 'Aco', d: 'Rambut pendek', b: 'm', s: 'sawo', r: 'pendek', c: 0x15100e, h: 1 },
    { n: 'Baso', d: 'Kribo', b: 'm', s: 'gelap', r: 'kribo', c: 0x1a100b, h: 1.02, pita: 0xffffff },
    { n: 'Rahma', d: 'Hijab, lengan panjang', b: 'f', s: 'langsat', r: 'hijab', c: 0x14171d, h: 0.95, long: 0x14171d },
    { n: 'Becce', d: 'Kuncir kuda', b: 'f', s: 'sawo', r: 'kuda', c: 0x21130c, h: 0.95, pita: 0xffd23c },
    { n: 'Daeng Tata', d: 'Plontos berjenggot', b: 'b', s: 'cokelat', r: null, j: 'penuh', c: 0x120d0b, h: 1.01 },
    { n: 'Ical', d: 'Jambul pirang', b: 'm', s: 'langsat', r: 'jambul', c: 0xc9973f, h: 0.99 },
    { n: 'Tenri', d: 'Rambut bob', b: 'f', s: 'terang', r: 'bob', c: 0x3a1d12, h: 0.96 },
    { n: 'Sangkala', d: 'Kumis, badan tegap', b: 'b', s: 'sawo', r: 'pendek', j: 'kumis', c: 0x17110e, h: 1, pita: 0xe0262f },
    { n: 'Anca', d: 'Ikal, janggut tipis', b: 'm', s: 'cokelat', r: 'ikal', j: 'tipis', c: 0x17100c, h: 1.03 },
    { n: 'Andi', d: 'Cepol, brewok', b: 'm', s: 'terang', r: 'cepol', j: 'penuh', c: 0x2b180f, h: 1.02 }
  ];
  const KIT = [
    { shirt: '#d81f2c', dark: '#a81420', trim: '#ffffff', pants: 0xffffff, sock: 0xd81f2c, num: '#ffffff' },
    { shirt: '#f4f6f8', dark: '#14466b', trim: '#14466b', pants: 0x14466b, sock: 0xf4f6f8, num: '#14466b' },
    { shirt: '#ffc21f', dark: '#e39a00', trim: '#1b2027', pants: 0x1b2027, sock: 0xffc21f, num: '#1b2027' },
    { shirt: '#27b562', dark: '#158a45', trim: '#10241a', pants: 0x10241a, sock: 0x27b562, num: '#ffffff' }];
  const raw = {};
  function part(name) {
    if (raw[name]) return raw[name];
    const [n, t, s] = BMPeople[name], bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < u.length; i++) u[i] = bin.charCodeAt(i);
    let o = 0; const cut = (T, k) => { const b = T.BYTES_PER_ELEMENT * k, a = new T(u.slice(o, o + b).buffer); o += b; return a; };
    return raw[name] = { n, t, pos: Float32Array.from(cut(Int16Array, n * 3), v => v / 16000), nor: Float32Array.from(cut(Int8Array, n * 3), v => v / 127), si: cut(Uint8Array, n * 4), sw: cut(Uint8Array, n * 4), tri: cut(Uint16Array, t) };
  }
  // Gabungkan bagian menjadi satu geometri berwarna per titik.
  function merge(list) { // [nama, warna | fungsi(x,y,z,warnaKeluaran)]
    let n = 0, t = 0; for (const [p] of list) { n += part(p).n; t += part(p).t; }
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), idx = new Uint32Array(t), c = new THREE.Color(); let a = 0, b = 0;
    for (const [name, k] of list) {
      const p = part(name); pos.set(p.pos, a * 3); nor.set(p.nor, a * 3); si.set(p.si, a * 4); sw.set(p.sw, a * 4); for (let i = 0; i < p.t; i++) idx[b + i] = p.tri[i] + a;
      for (let i = 0; i < p.n; i++) { if (typeof k === 'function') k(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2], c); else if (!i) c.set(k); col.set([c.r, c.g, c.b], (a + i) * 3); }
      a += p.n; b += p.t;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
  }
  function shirtGeo(b) { // depan memakai separuh kiri gambar, belakang separuh kanan
    const g = merge([['baju_' + b + 'D', 0xffffff], ['baju_' + b + 'B', 0xffffff]]), n = part('baju_' + b + 'D').n, p = g.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { uv[i * 2] = i < n ? 0.25 + p.getX(i) * 0.7 : 0.75 - p.getX(i) * 0.7; uv[i * 2 + 1] = (p.getY(i) - 0.86) / 0.68; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
  }
  const shirts = {};
  function jersey(team, num, name) {
    const K = KIT[team], c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); x.fillStyle = K.shirt; x.fillRect(0, 0, 1024, 512);
    for (const o of [0, 512]) {
      x.save(); x.beginPath(); x.rect(o, 0, 512, 512); x.clip(); x.fillStyle = K.dark;
      if (team === 0) for (let i = -4; i <= 4; i++) x.fillRect(o + 256 + i * 44 - 7, 60, 14, 452); // garis tegak
      else if (team === 1) { if (!o) { x.beginPath(); x.moveTo(o + 90, 40); x.lineTo(o + 150, 40); x.lineTo(o + 410, 440); x.lineTo(o + 350, 440); x.fill(); } x.fillRect(o + 110, 482, 292, 12); }
      else for (let i = 0; i < 9; i++) { x.globalAlpha = 0.8 - i * 0.08; x.fillRect(o, 500 - i * 26, 512, 13); }
      x.globalAlpha = 1; x.fillStyle = K.trim; x.fillRect(o + 20, 224, 70, 9); x.fillRect(o + 422, 224, 70, 9); x.restore();
    }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = K.num; x.strokeStyle = K.shirt; x.lineJoin = 'round';
    const t = (s, X, Y, z, w) => { x.font = `700 ${z}px Impact, "Barlow Semi Condensed", sans-serif`; x.lineWidth = z * 0.16; x.strokeText(s, X, Y, w); x.fillText(s, X, Y, w); };
    t(String(num), 768, 262, 190, 190); t(name.toUpperCase(), 768, 132, 44, 190); t(String(num), 312, 142, 46, 80); x.font = '400 30px Bungee, Impact, sans-serif'; t('MAKASSAR', 256, 208, 30, 150);
    const g = x.createLinearGradient(0, 0, 512, 0); // bayangan lembut di sisi badan
    for (const o of [0, 512]) { const q = x.createLinearGradient(o + 110, 0, o + 402, 0); q.addColorStop(0, '#00000030'); q.addColorStop(0.25, '#0000'); q.addColorStop(0.75, '#0000'); q.addColorStop(1, '#00000030'); x.fillStyle = q; x.fillRect(o + 110, 230, 292, 282); }
    const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 4; return T;
  }
  // Mata: bagian atas dan bawah bola mata diwarnai kulit sehingga membentuk kelopak.
  const eyes = {};
  function eyeGeo(skin) {
    if (eyes[skin]) return eyes[skin]; const R = 0.0142, g = new THREE.SphereGeometry(R, 28, 30), p = g.attributes.position, c = [], k = new THREE.Color(), lid = new THREE.Color(skin).multiplyScalar(0.84);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / R, y = p.getY(i) / R, z = p.getZ(i) / R, r = Math.hypot(x, y), top = 0.4 * (1 - x * x * 0.55), low = -0.36 * (1 - x * x * 0.7); if (y > top + 0.1 || y < low || z < 0) k.copy(lid); else if (y > top) k.set(0x120c0a); else k.set(r < 0.2 ? 0x060404 : r < 0.46 ? 0x38200f : 0xe9e4db); c.push(k.r, k.g, k.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return eyes[skin] = g;
  }
  const eyeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 });
  const lipColor = (skin, woman) => new THREE.Color(skin).lerp(new THREE.Color(woman ? 0xa83240 : 0x7e3a34), woman ? 0.6 : 0.4);
  const faceColor = skin => { const s = new THREE.Color(skin), warm = s.clone().lerp(new THREE.Color(0xc2503c), 0.16), deep = s.clone().multiplyScalar(0.72); return (x, y, z, o) => { const ax = Math.abs(x); o.copy(s); if (z > 0.05 && y > 1.63 && y < 1.665 && ax > 0.028 && ax < 0.062) o.copy(warm); else if (z > 0.045 && Math.hypot((ax - 0.031) / 1.5, y - 1.677) < 0.013) o.copy(deep); else if (y < 1.56 && z < 0.06) o.multiplyScalar(0.9); }; };

  function rig() {
    const B = (x, y, z, p) => { const b = new THREE.Bone(); b.position.set(x, y, z); if (p) p.add(b); return b; };
    const body = B(0, 0, 0), up = B(0, 0.98, 0, body), head = B(0, 0.56, -0.01, up), sh = [-1, 1].map(s => B(s * 0.176, 0.455, -0.01, up)), el = sh.map(s => B(0, -0.285, 0, s)), hip = [-1, 1].map(s => B(s * 0.097, 0.93, 0, body)), kn = hip.map(h => B(0, -0.43, 0, h)), an = kn.map(k => B(0, -0.43, -0.01, k));
    sh.forEach((s, i) => { s.rotation.z = (i ? 1 : -1) * TH; }); body.updateMatrixWorld(true);
    return { body, up, head, arms: sh.map((s, i) => [s, el[i]]), legs: hip.map((h, i) => [h, kn[i], an[i]]), skel: new THREE.Skeleton([body, up, head, sh[0], sh[1], el[0], el[1], hip[0], hip[1], kn[0], kn[1], an[0], an[1]]) };
  }
  class Player {
    constructor() {
      this.root = new THREE.Group(); Object.assign(this, rig()); this.root.add(this.body); this.ph = Math.random() * 6; this.key = '';
      const mk = m => { const o = new THREE.SkinnedMesh(new THREE.BufferGeometry(), m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o; };
      this.skin = mk(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 })); this.shirt = mk(new THREE.MeshStandardMaterial({ roughness: 0.78, side: THREE.DoubleSide }));
      this.eyes = [-1, 1].map(y => { const e = new THREE.Mesh(eyeGeo(SKINS.sawo), eyeMat); e.position.set(y * 0.031, 0.136, 0.0825); this.head.add(e); return e; }); this.head.scale.setScalar(1.07);
    }
    look(ch, kit, num) {
      const key = ch + ',' + kit + ',' + num; if (key === this.key) return; this.key = key;
      const C = CHARS[ch] || CHARS[0], K = KIT[kit], s = SKINS[C.s], list = [['kepala', faceColor(s)], ['bibir', lipColor(s, C.b === 'f')], ['alis', C.r === 'jambul' ? 0x4a3218 : C.r === 'hijab' ? 0x17100c : C.c], ['lengan', C.long ?? s], ['tangan', s], ['kaki', C.long ?? s], ['kaus', K.sock], ['sepatu', (x, y, z, o) => o.set(y < 0.022 ? 0xf2f2f2 : [0x15181c, 0xf6e04a, 0xff5a1f, 0x19a8d8, 0xe84a8a][ch % 5])], ['celana_' + C.b, K.pants], ['kerah', K.trim]];
      if (C.r) list.push(['r_' + C.r, C.c]); if (C.j) list.push(['j_' + C.j, C.c]); if (C.pita) list.push(['pita', C.pita]);
      this.skin.geometry.dispose(); this.skin.geometry = merge(list); this.shirt.geometry = shirts[C.b] || (shirts[C.b] = shirtGeo(C.b));
      if (this.shirt.material.map) this.shirt.material.map.dispose(); this.shirt.material.map = jersey(kit, num, C.n); this.shirt.material.needsUpdate = true;
if (!this.skin.parent) { this.root.add(this.skin, this.shirt); this.skin.bind(this.skel, new THREE.Matrix4()); this.shirt.bind(this.skel, new THREE.Matrix4()); }
      for (const e of this.eyes) e.geometry = eyeGeo(s);
      this.size = 1.24 * C.h; this.body.scale.setScalar(this.size);
    }
  }

  // Mata sederhana untuk tokoh latar: dua bola gelap yang ikut tulang kepala
  raw.mata = (() => { const g = new THREE.SphereGeometry(0.0115, 7, 5), k = g.attributes.position, n = k.count * 2, o = { n, t: g.index.count * 2, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), si: new Uint8Array(n * 4), sw: new Uint8Array(n * 4), tri: new Uint16Array(g.index.count * 2) }; for (let e = 0; e < 2; e++) { for (let i = 0; i < k.count; i++) { const j = e * k.count + i; o.pos.set([k.getX(i) * 1.25 + (e ? 0.031 : -0.031), k.getY(i) * 0.75 + 1.677, k.getZ(i) + 0.0835], j * 3); o.nor.set([0, 0.2, 0.98], j * 3); o.si[j * 4] = 2; o.sw[j * 4] = 255; } for (let i = 0; i < g.index.count; i++) o.tri[e * g.index.count + i] = g.index.array[i] + e * k.count; } return o; })();
  // Orang selain pemain. o: b tubuh, s kulit, r rambut, hair, top (warna/fungsi), long, pants, skirt, shorts, j, size, hi
  class Extra {
    constructor(o) {
      this.root = new THREE.Group(); Object.assign(this, rig()); this.root.add(this.body); this.ph = Math.random() * 6; this.size = o.size || 1.2;
      const c = new THREE.Color(), P = o.hi ? '' : 'c_', sleeve = (x, y, z, q) => { if (o.long && !(y < 0.965)) typeof o.top === 'function' ? o.top(x, y, z, q) : q.set(o.top); else q.set(o.s); };
      const list = [[P + 'kepala', o.hi ? faceColor(o.s) : o.s], ['mata', 0x140d0a], [P + 'lengan', sleeve], [P + 'sepatu', (x, y, z, q) => q.set(y < 0.02 ? 0x2a2622 : 0x17161a)], ...(o.hi ? [['baju_' + o.b + 'D', o.top], ['baju_' + o.b + 'B', o.top], ['bibir', lipColor(o.s, o.b === 'f')], ['alis', 0x17110d], ['tangan', o.s]] : [['c_baju_' + o.b, o.top]])];
      list.push(o.skirt ? ['c_rok', o.pants] : ['c_celana', (x, y, z, q) => q.set(!o.shorts || y > 0.5 ? o.pants : y > 0.24 ? o.s : 0xf4f4f0)]); if (o.r) list.push([(o.hi ? 'r_' : 'c_') + o.r, o.hair]); if (o.j && o.hi) list.push(['j_' + o.j, o.hair]);
      const m = this.skin = new THREE.SkinnedMesh(merge(list), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.root.add(m); m.bind(this.skel, new THREE.Matrix4()); this.body.scale.setScalar(this.size); if (this.size < 1) this.head.scale.setScalar(1.16);
    }
  }

  // ---- penonton: pose dibakar ke geometri lalu digandakan dengan InstancedMesh ----
  const V = [ // tubuh, kepala, bawahan, pose santai
    { b: 'm', r: 'pendek', p: 'c_celana', i: 'lipat' }, { b: 'b', r: 'peci', p: 'c_celana', i: 'santai' }, { b: 'f', r: 'hijab', p: 'c_rok', i: 'tepuk' },
    { b: 'f', r: 'panjang', p: 'c_celana', i: 'pinggang' }, { b: 'm', r: 'kribo', p: 'c_celana', i: 'tepuk' }, { b: 'f', r: 'kuda', p: 'c_rok', i: 'santai' }];
  const POSE = { santai: [[0.05, -0.12, -0.2], [0.05, 0.12, -0.25]], lipat: [[-0.55, 0.25, -1.75], [-0.6, -0.25, -1.65]], tepuk: [[-0.85, 0.28, -0.95], [-0.85, -0.28, -0.95]], pinggang: [[0.35, -0.75, -1.2], [0.05, 0.12, -0.2]], sorakA: [[-2.7, -0.3, -0.3], [-2.9, 0.35, -0.15]], sorakB: [[-2.5, -0.5, -0.7], [0.1, 0.2, -1.3]] };
  const baked = {};
  function bake(name, pose) {
    const key = name + pose; if (baked[key]) return baked[key];
    const r = rig(), inv = r.skel.boneInverses; POSE[pose].forEach((a, i) => { r.arms[i][0].rotation.set(a[0], 0, a[1]); r.arms[i][1].rotation.x = a[2]; }); r.body.updateMatrixWorld(true);
    const M = r.skel.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, inv[i])), p = part(name), pos = new Float32Array(p.n * 3), nor = new Float32Array(p.n * 3), a = new THREE.Vector3(), q = new THREE.Vector3(), s = new THREE.Vector3(), d = new THREE.Vector3();
    for (let i = 0; i < p.n; i++) { s.set(0, 0, 0); d.set(0, 0, 0); for (let k = 0; k < 4; k++) { const w = p.sw[i * 4 + k] / 255; if (!w) continue; const m = M[p.si[i * 4 + k]]; s.addScaledVector(a.fromArray(p.pos, i * 3).applyMatrix4(m), w); d.addScaledVector(q.fromArray(p.nor, i * 3).transformDirection(m), w); } s.toArray(pos, i * 3); d.normalize().toArray(nor, i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(new THREE.BufferAttribute(p.tri, 1)); return baked[key] = g;
  }
  // spots: [x, y, z, skala]; menghadap lapangan. Mengembalikan kelompok untuk dianimasikan.
  function crowd(parent, spots, shirtC, pantC, rnd, school) {
    if (matchMedia('(pointer: coarse)').matches) spots = spots.filter((_, i) => i % 5 < 3); // lebih ringan di HP
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.85 }), D = new THREE.Object3D(), col = new THREE.Color(), pick = a => a[rnd() * a.length | 0], skins = Object.values(SKINS), hijabs = [0xf0e6da, 0x2a2f3a, 0xc98a94, 0x6c8f86, 0x8a6a9c, 0xd9b04a], out = [];
    const order = spots.map(s => ({ s, v: rnd() * V.length | 0 }));
    V.forEach((d, v) => {
      const L = order.filter(o => o.v === v).map(o => o.s); if (!L.length) return; const grp = new THREE.Group(), sets = [];
      const cols = L.map(() => ({ c_kepala: pick(skins), c_lengan: 0, shirt: pick(shirtC), pants: pick(pantC), hair: d.r === 'hijab' ? (school ? 0xffffff : pick(hijabs)) : d.r === 'peci' ? 0x14110f : pick([0x15100e, 0x21140d, 0x2c1a10]) }));
      const mats = L.map(a => { const k = (a[3] || 1) * 1.2; D.position.set(a[0], a[1], a[2]); D.rotation.set(0, Math.atan2(-a[0] * 0.6, -a[2]) + (rnd() - 0.5) * 0.5, 0); D.scale.set(k * (0.95 + rnd() * 0.1), k * (0.95 + rnd() * 0.1), k); D.updateMatrix(); return D.matrix.clone(); });
      for (const [name, c] of [['c_kepala', o => o.c_kepala], ['c_lengan', o => d.r === 'hijab' ? o.shirt : o.c_kepala], ['c_baju_' + d.b, o => o.shirt], [d.p, o => o.pants], ['c_' + d.r, o => o.hair], ['c_sepatu', () => 0x1c1c20], ['mata', () => 0x140d0a]]) {
        const idle = bake(name, d.i), up = bake(name, v % 2 ? 'sorakB' : 'sorakA'), m = new THREE.InstancedMesh(idle, mat, L.length); mats.forEach((q, i) => { m.setMatrixAt(i, q); m.setColorAt(i, col.set(c(cols[i]))); }); m.frustumCulled = false; m.receiveShadow = false; m.castShadow = name === d.p; grp.add(m); sets.push([m, idle, up]);
      }
      grp.userData = { k: v, up: false, cheer(on) { if (on === this.up) return; this.up = on; for (const [m, a, b] of sets) m.geometry = on ? b : a; } }; parent.add(grp); out.push(grp);
    });
    return out;
  }
  return { Player, Extra, SKINS, CHARS, KIT, crowd };
};
