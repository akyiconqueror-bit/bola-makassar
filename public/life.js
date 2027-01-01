// Kehidupan di SD: guru melintas dan mondar-mandir, murid bermain, penjual, penjaga sekolah, ayam, burung.
window.BMLife = function (THREE, H3, kit, pose) {
  const { mat, box, cyl, inst, sign, tex, BOX, SPH } = kit, KHAKI = 0xb79c6c, DRILL = 0x7d6842, KULIT = H3.SKINS;
  // Batik: motif kawung sederhana, diwarnai per titik
  const batik = (a, b, c) => { const A = new THREE.Color(a), B = new THREE.Color(b), C = new THREE.Color(c); return (x, y, z, o) => { const u = Math.sin((x + z * 0.6) * 62), v = Math.sin((y + x * 0.25) * 58), k = u * v; o.copy(k > 0.35 ? B : k < -0.45 ? C : A); }; };
  const GURU = [ // urutan sama dengan nomor guru di sim.js
    { b: 'b', s: KULIT.sawo, r: 'pendek', j: 'kumis', hair: 0x1b1614, top: KHAKI, pants: DRILL, book: 0x1f4e8c, size: 1.24, nm: 'Pak Rudi', v: 0.8 },
    { b: 'f', s: KULIT.langsat, r: 'hijab', hair: 0xe9dcc4, top: KHAKI, long: true, pants: DRILL, skirt: true, book: 0xb3262b, size: 1.16, nm: 'Bu Hasna', v: 1.35 },
    { b: 'm', s: KULIT.cokelat, r: 'peci', hair: 0x141110, top: batik(0x5a2f1c, 0xd9a552, 0x24120c), long: true, pants: 0x1d1f26, book: 0x2c6b3f, size: 1.24, nm: 'Pak Daeng', v: 0.65 },
    { b: 'f', s: KULIT.terang, r: 'hijab', hair: 0x27406b, top: batik(0x27509a, 0xe6ecf7, 0x14284f), long: true, pants: 0x18233f, skirt: true, book: 0xe3b23c, size: 1.15, nm: 'Bu Rahmi', v: 1.25 }];
  const murid = (r, s, girl) => ({ b: girl ? 'f' : 'm', s, r, hair: r === 'hijab' ? 0xf6f6f2 : 0x17110e, top: 0xf8f8f4, long: r === 'hijab', pants: 0xb3262b, skirt: girl, shorts: !girl, size: 0.86 });
  const S = Object.values(KULIT), still = { x: 0, z: 0, vx: 0, vz: 0, dir: 0, act: 0, actT: 0 };
  let guruHit = 0, lastK = -1;

  function build(g, N, rnd) {
    const A = [], add = (o, x, z, y = 0) => { const e = new H3.Extra(o); e.p = { ...still, x, z }; e.y = y; g.add(e.root); A.push(e); return e; };
    const prop = (e, c, w, h, d, arm = 1, y = -0.26) => { const m = new THREE.Mesh(BOX, mat(c)); m.scale.set(w, h, d); m.position.set(arm ? -0.06 : 0.06, y, 0.03); m.castShadow = true; e.arms[arm][1].add(m); return m; };
    const walk = (e, path, sp, wait) => Object.assign(e, { path, sp, wait, i: 1, w: rnd() * 2 });
    // Empat guru yang bisa melintas lapangan (satu per satu, posisinya dari sim.js)
    const cross = GURU.map(o => { const e = add({ ...o, hi: true }, 0, 0); e.root.visible = false; e.cross = true; prop(e, o.book, 0.05, 0.27, 0.2); return e; });
    // Guru mondar-mandir mengawasi murid
    const a = walk(add({ ...GURU[2], s: S[1], top: KHAKI, pants: DRILL, r: 'pendek', hi: true }, -19, -18.95), [[-19, -18.95], [-13.4, -18.95]], 1.25, 2.5); a.back = true;
    const b = walk(add({ ...GURU[1], top: batik(0x6b2346, 0xe7b9c8, 0x3a1026), hair: 0x6b2346, pants: 0x2a1720, hi: true }, 7, -18.95), [[7, -18.95], [21, -18.95]], 1.1, 3); prop(b, 0xf2e6c8, 0.04, 0.26, 0.19); b.read = true;
    const c = walk(add({ ...GURU[0], s: S[3] }, 24, -25.9, 0.2), [[24, -25.9], [-20, -25.9]], 1.35, 4); c.back = true;
    const c2 = walk(add({ ...GURU[3], s: S[2] }, 31, -12), [[30.2, -14], [30.2, 12]], 1.15, 3.5); prop(c2, 0xb3262b, 0.04, 0.26, 0.19); c2.read = true;
    // Satpam di gerbang dan penjaga sekolah menyapu
    const sat = add({ b: 'b', s: S[2], r: 'pendek', hair: 0x101010, top: 0xe9ecef, pants: 0x1b2436, size: 1.25 }, 5.9, -18.9); sat.back = true; sat.p.dir = 0;
    const sapu = walk(add({ b: 'm', s: S[3], r: 'peci', hair: 0x2b3a2a, top: 0x3f7a5a, pants: 0x4a4238, size: 1.2 }, -30.4, -6), [[-30.4, -12], [-30.4, 10]], 0.45, 1); sapu.sweep = true; { const h = prop(sapu, 0x9a7440, 0.03, 1.3, 0.03, 1, -0.5); h.rotation.x = 0.5; const t = prop(sapu, 0xc9a24a, 0.2, 0.3, 0.08, 1, -1.05); t.position.z = -0.28; t.rotation.x = 0.5; }
    // Murid berkejaran, main lompat tali, dan berangkulan jalan di selasar
    for (let i = 0; i < 4; i++) { const e = add(murid(['pendek', 'kribo', 'kuda', 'hijab'][i], S[(i * 2) % 5], i > 1), 0, 0); e.run = i * 0.13 + (i > 1 ? 1.9 : 0); }
    const R = [-4.9, -0.1].map((x, i) => { const e = add(murid(i ? 'hijab' : 'panjang', S[i + 1], true), x, -20.3); e.p.dir = i ? -Math.PI / 2 : Math.PI / 2; e.turn = true; return e; }), J = add(murid('kuda', S[2], true), -2.5, -20.3); J.jump = true;
    const ropeG = new THREE.BufferGeometry(); ropeG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(25 * 3), 3)); const rope = new THREE.Line(ropeG, new THREE.LineBasicMaterial({ color: 0xf2d23c })); rope.frustumCulled = false; g.add(rope);
    for (let i = 0; i < 2; i++) { const e = walk(add(murid(i ? 'hijab' : 'panjang', S[i], true), -24 + i * 0.6, -25.4, 0.2), [[-24 + i * 0.6, -25.4 - i * 0.1], [22 + i * 0.6, -25.4 - i * 0.1]], 1.3, 2); e.w = 0; e.fix = true; }
    // Gerobak jajanan berpayung, penjual, dan pembeli
    { const q = new THREE.Group(); q.position.set(25.2, 0, -20.4); g.add(q); box(q, mat(0x2f7fc1, { tx: 'plester' }), 0, 0.75, 0, 1.7, 0.7, 0.85, true); box(q, mat(0xf4f4ee), 0, 1.13, 0, 1.8, 0.06, 0.95, true); box(q, mat(0xcfe3ea, { roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.45 }), 0.3, 1.5, 0, 1, 0.66, 0.7); box(q, mat(0xd63a2f), 0, 2.02, 0, 1.9, 0.07, 1.05, true); for (const x of [-0.85, 0.85]) for (const z of [-0.4, 0.4]) box(q, mat(0xe8e8e2), x, 1.57, z, 0.05, 0.9, 0.05);
      for (const s of [-0.5, 0.5]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 8, 20), mat(0x1c1c1e)); w.position.set(0.3, 0.33, s); q.add(w); } sign(q, 'ES & BAKSO', 0, 0.76, 0.44, 1.5, 0.42, '#f6d23a', '#a3201c');
      const um = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.6, 10, 1, true).toNonIndexed(), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, flatShading: true, vertexColors: true })), cc = [], p = um.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const k = Math.floor(i / 3) % 2; cc.push(k ? 0.95 : 0.8, k ? 0.93 : 0.06, k ? 0.88 : 0.08); } um.geometry.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); um.position.set(-1.5, 2.55, 0.1); um.castShadow = true; q.add(um); cyl(q, mat(0xdcdcdc), -1.5, 1.25, 0.1, 0.03, 2.5);
      const jual = add({ b: 'b', s: S[2], r: 'pendek', hair: 0x181210, top: 0xe5e0d2, pants: 0x3b4a63, size: 1.22 }, 24, -21); jual.p.dir = 0.3; jual.serve = true; add(murid('pendek', S[3]), 25.9, -19.3).p.dir = Math.PI - 0.4; add(murid('hijab', S[0], true), 24.7, -19.2).p.dir = Math.PI + 0.3; }
    // Papan nama kelas, semboyan, mading, tempat sampah, pot bunga
    const nm = tex(1024, 64, (c, w, h) => { c.fillStyle = '#14532d'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '700 38px "Barlow Semi Condensed", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; ['KELAS 1', 'KELAS 2', 'KELAS 3', 'RUANG GURU', 'KELAS 4', 'KELAS 5', 'KELAS 6'].forEach((t, i) => c.fillText(t, (i + 0.5) * w / 7, h / 2 + 2, w / 7 - 10)); }), nmM = new THREE.MeshStandardMaterial({ map: nm, roughness: 0.6 });
    for (let i = 0; i < 7; i++) { const o = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.42), nmM), uv = o.geometry.attributes.uv; for (let k = 0; k < 4; k++) uv.setX(k, (uv.getX(k) + i) / 7); o.position.set(-31 + (i + 0.5) * 62 / 7 - 3.1, 2.78, N.userData.front + 0.12); N.add(o); }
    sign(N, 'SEKOLAHKU BERSIH, BELAJARKU ASYIK', -5, 3.62, N.userData.front + 2.76, 15, 0.62, '#14532d', '#ffffff');
    { const q = new THREE.Group(); q.position.set(1.9, 0, -22.3); g.add(q); box(q, mat(0x6a4526), 0, 1.5, 0, 2.3, 1.3, 0.1, true); for (const s of [-1, 1]) box(q, mat(0x6a4526), s, 0.5, 0, 0.1, 1, 0.1, true); box(q, mat(0x8a2a26, { tx: 'genteng', ts: 2 }), 0, 2.25, 0, 2.6, 0.08, 0.6, true); inst(q, BOX, mat(0xffffff), Array.from({ length: 11 }, (_, i) => [-0.9 + (i % 6) * 0.36, 1.78 - (i / 6 | 0) * 0.5, 0.06, 0.28, 0.38, 0.02, [0xffffff, 0xffe89a, 0xa8d8f0, 0xf6b6b6][i % 4]])); }
    const bin = [], pot = [], fl = [], bush = []; [[-27.5, -20.9], [6.9, -20.9], [22.6, -20.9]].forEach(([x, z]) => [0x2e8b46, 0xe0b020, 0xc0342c].forEach((c, i) => bin.push([x + i * 0.55, 0.4, z, 0.22, 0.8, 0.22, c]))); inst(g, kit.CYL, mat(0xffffff, { roughness: 0.5 }), bin, true);
    for (let i = 0; i < 26; i++) { const x = -29 + i * 2.3; pot.push([x, 0.4, -24.75, 0.22, 0.4, 0.22, 0xa8512f]); bush.push([x, 0.75, -24.75, 0.3, 0.3, 0.3, 0x3c7a34]); for (let k = 0; k < 4; k++) fl.push([x + (rnd() - 0.5) * 0.45, 0.85 + rnd() * 0.18, -24.75 + (rnd() - 0.3) * 0.35, 0.06, 0.06, 0.06, [0xe8336a, 0xffd23c, 0xffffff, 0xf07a2a][rnd() * 4 | 0]]); } inst(g, kit.CYL, mat(0xffffff, { tx: 'kusam' }), pot, true); const LO = new THREE.IcosahedronGeometry(1, 1); inst(g, LO, mat(0xffffff), bush, true); inst(g, LO, mat(0xffffff), fl);
    // Sepeda murid berjajar
    { const W = new THREE.InstancedMesh(new THREE.TorusGeometry(0.3, 0.025, 6, 20), mat(0x222226), 14), D = new THREE.Object3D(), fr = []; for (let i = 0; i < 7; i++) { const z = -2 + i * 0.75; for (const s of [0, 1]) { D.position.set(33.6 + s * 0.95, 0.33, z); D.rotation.set(0, 0, 0); D.updateMatrix(); W.setMatrixAt(i * 2 + s, D.matrix); } const c = [0xd6332c, 0x2c7fd6, 0xf0a51e, 0x30a060, 0x8a46b8][i % 5]; fr.push([34.05, 0.58, z, 0.62, 0.05, 0.04, c], [33.85, 0.68, z, 0.05, 0.5, 0.04, c], [34.45, 0.7, z, 0.05, 0.75, 0.04, c], [33.82, 0.94, z, 0.26, 0.06, 0.14, 0x1a1a1a], [34.45, 1.06, z, 0.05, 0.05, 0.5, 0x999999]); } W.castShadow = true; g.add(W); inst(g, BOX, mat(0xffffff, { roughness: 0.4 }), fr, true); }
    // Umbul-umbul merah putih berkibar
    const FN = 108, flags = new THREE.InstancedMesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.19, 0, 0, 0.19, 0, 0, 0, -0.44, 0], 3)).setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), FN), fp = [], line = [], PX = [-27, -14, 0, 14, 27], col = new THREE.Color();
    for (const x of PX) cyl(g, mat(0xd8d2c0), x === 0 ? -0.6 : x, 2.6, -20.95, 0.045, 5.2, true);
    for (let i = 0; i < FN; i++) { const s = Math.min(3, i / 27 | 0), f = (i % 27 + 0.5) / 27, x = PX[s] + (PX[s + 1] - PX[s]) * f; fp.push([x, 5.15 - Math.sin(f * Math.PI) * 0.75, -20.95]); flags.setColorAt(i, col.set(i % 2 ? 0xfafaf6 : 0xd2202c)); } for (let i = 0; i + 1 < FN; i++) line.push(...fp[i], ...fp[i + 1]);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(line, 3)); g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xe8e4d8 }))); flags.frustumCulled = false; g.add(flags);
    // Ayam kampung
    const hens = [0, 1, 2, 3].map(i => { const h = new THREE.Group(), c = [0x8a4a22, 0xe9e2d2, 0x3a2a20, 0xb8702e][i], M = mat(c); h.add(kit.mesh(SPH, M, 0, 0.27, 0, 0.11, 0.12, 0.17, true)); const t = kit.mesh(SPH, M, 0, 0.36, -0.18, 0.03, 0.13, 0.07, true); t.rotation.x = -0.5; h.add(t); const n = new THREE.Group(); n.position.set(0, 0.32, 0.12); n.add(kit.mesh(SPH, M, 0, 0.1, 0.03, 0.045, 0.11, 0.05, true), kit.mesh(SPH, M, 0, 0.2, 0.05, 0.045, 0.05, 0.055), kit.mesh(SPH, mat(0xd02020), 0, 0.255, 0.05, 0.012, 0.035, 0.04), kit.mesh(SPH, mat(0xe8a020), 0, 0.19, 0.115, 0.012, 0.012, 0.03)); h.add(n); for (const s of [-0.05, 0.05]) h.add(kit.mesh(BOX, mat(0xe0a030), s, 0.08, 0, 0.015, 0.17, 0.015)); h.userData = { n, x: -30 + i * 0.5, z: 12 + i * 0.7, a: i * 2, w: i, go: 0 }; g.add(h); return h; });
    // Kawanan burung
    const BN = 14, wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.16, 0, 0, -0.14, 0.5, 0, -0.08], 3)); wing.computeVertexNormals(); const birds = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ color: 0x23262c, side: THREE.DoubleSide }), BN * 2); birds.frustumCulled = false; g.add(birds);

    const D = new THREE.Object3D(), v = new THREE.Vector3(), w0 = new THREE.Vector3(), w1 = new THREE.Vector3();
    return function (t, dt, sim, menu) {
      const G = BM.guru(sim.t || 0, 0); guruHit = Math.max(0, guruHit - dt);
      cross.forEach((e, i) => { const on = !!G && G.n === i && !(menu && G.z > 15); e.root.visible = on; if (on) { Object.assign(e.p, { x: G.x, z: G.z, vx: G.vx, vz: G.vz }); if (G.k !== lastK) { lastK = G.k; e.p.dir = G.dir; } e.p.dir += BM.angDiff(G.dir, e.p.dir) * (1 - Math.exp(-5 * dt)); } });
      for (const e of A) {
        if (!e.root.visible) continue; const p = e.p;
        if (e.path) { const q = e.path[e.i], dx = q[0] - p.x, dz = q[1] - p.z, d = Math.hypot(dx, dz); if (e.w > 0) { e.w -= dt; p.vx = p.vz = 0; if (!e.fix) p.dir += BM.angDiff(0, p.dir) * (1 - Math.exp(-3 * dt)); } else if (d < 0.15) { e.i = (e.i + 1) % e.path.length; e.w = e.fix ? e.wait : e.wait * (0.5 + Math.random()); } else { p.vx = dx / d * e.sp; p.vz = dz / d * e.sp; p.x += p.vx * dt; p.z += p.vz * dt; p.dir += BM.angDiff(Math.atan2(dx, dz), p.dir) * (1 - Math.exp(-6 * dt)); } }
        if (e.run !== undefined) { const u = t * 0.24 - e.run, x = -5 + Math.sin(u) * 20, z = -22.9 + Math.cos(u) * 0.75 + Math.sin(u * 7) * 0.12; p.vx = Math.cos(u) * 4.8; p.vz = -Math.sin(u) * 0.3; p.x = x; p.z = z; p.dir = Math.atan2(p.vx, p.vz || 0.01); }
        pose(e, p, dt, t, false); e.root.position.y = e.y; const [[aL, eL], [aR, eR]] = e.arms;
        if (e.cross) { eR.rotation.x = -1.35; aR.rotation.set(0.1, 0, 0.1); if (guruHit > 0) { aL.rotation.set(-2.2, 0, 0.3); aR.rotation.set(-2.2, 0, -0.3); eL.rotation.x = eR.rotation.x = -1.3; e.up.rotation.x = 0.35; e.head.rotation.x = 0.3; } else if (Math.hypot(sim.b.x - p.x, sim.b.z - p.z) < 7) e.head.rotation.y = BM.clamp(BM.angDiff(Math.atan2(sim.b.x - p.x, sim.b.z - p.z), p.dir), -1, 1); }
        else if (e.back) { aL.rotation.set(0.55, 0, 0.12); aR.rotation.set(0.55, 0, -0.12); eL.rotation.set(-0.25, 0, 0.85); eR.rotation.set(-0.25, 0, -0.85); }
        else if (e.read) { aR.rotation.set(-0.35, 0, -0.1); eR.rotation.x = -1.6; if (e.w > 0) e.head.rotation.x = 0.35; }
        else if (e.sweep) { const s = Math.sin(t * 3.2); aR.rotation.set(-0.5 + s * 0.15, 0, s * 0.3); aL.rotation.set(-0.7, 0, 0.35 + s * 0.2); eR.rotation.x = eL.rotation.x = -0.7; e.up.rotation.set(0.28, s * 0.25, 0); }
        else if (e.turn) { aR.rotation.set(-0.9 + Math.cos(t * 5) * 0.25, 0, Math.sin(t * 5) * 0.25); eR.rotation.x = -0.7; }
        else if (e.jump) { e.root.position.y = Math.max(0, Math.cos(t * 5 + Math.PI)) * 0.42; eL.rotation.x = eR.rotation.x = -1.3; }
        else if (e.serve) { aL.rotation.x = aR.rotation.x = -0.5 - Math.sin(t * 2.4) * 0.15; eL.rotation.x = eR.rotation.x = -1.1 - Math.sin(t * 3.1) * 0.2; }
      }
      const ra = t * 5, pr = ropeG.attributes.position; for (let i = 0; i < 25; i++) { const f = i / 24, s = Math.sin(f * Math.PI); pr.setXYZ(i, -4.5 + f * 4, 0.8 + Math.cos(ra) * s * 0.78 + (Math.cos(ra) > 0 ? s * 0.35 : 0), -20.2 + Math.sin(ra) * s * 0.75); } pr.needsUpdate = true;
      for (let i = 0; i < FN; i++) { D.position.set(...fp[i]); D.rotation.set(Math.sin(t * 3.1 + i * 0.7) * 0.5 + 0.15, Math.sin(t * 2 + i) * 0.3, 0); D.scale.setScalar(1); D.updateMatrix(); flags.setMatrixAt(i, D.matrix); } flags.instanceMatrix.needsUpdate = true;
      for (const h of hens) { const u = h.userData; u.w -= dt; if (u.w < 0) { u.go = u.go ? 0 : 1; u.w = u.go ? 0.6 + Math.random() : 1.5 + Math.random() * 3; if (u.go) u.a = Math.hypot(u.x + 30, u.z - 13) > 2.2 ? Math.atan2(-30 - u.x, 13 - u.z) : Math.random() * 6.28; } if (u.go) { u.x += Math.sin(u.a) * dt * 0.7; u.z += Math.cos(u.a) * dt * 0.7; } h.position.set(u.x, 0, u.z); h.rotation.y += BM.angDiff(u.a, h.rotation.y) * Math.min(1, dt * 6); u.n.rotation.x = u.go ? Math.sin(t * 14) * 0.12 : Math.max(0, Math.sin(t * 5 + u.a)) * 1.5; }
      for (let i = 0; i < BN; i++) { const u = t * 0.11 + (i * 0.37 % 1) * 0.35, R = 34 + (i * 7 % 9), x = Math.cos(u) * R * 1.5, z = -45 + Math.sin(u) * R * 0.5, y = 19 + Math.sin(u * 3 + i) * 2 + i % 4, f = Math.sin(t * 9 + i * 1.7) * (Math.sin(t * 0.7 + i) > -0.2 ? 0.7 : 0.12); for (const s of [0, 1]) { D.position.set(x, y, z); D.rotation.set(0, Math.atan2(-Math.sin(u) * 1.5, Math.cos(u) * 0.5), s ? f : -f, 'YXZ'); D.scale.set(s ? 1 : -1, 1, 1); D.updateMatrix(); birds.setMatrixAt(i * 2 + s, D.matrix); D.rotation.order = 'XYZ'; } } birds.instanceMatrix.needsUpdate = true;
    };
  }
  return { build, GURU, hit() { guruHit = 0.9; } };
};
