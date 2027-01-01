// Grafis: tekstur foto, cahaya sekitar, dedaunan, partikel, sorot lampu, dan olah akhir (AO, bloom, vinyet).
window.BMGfx = function (THREE, R) {
  const V3 = THREE.Vector3, lite = matchMedia('(pointer: coarse)').matches, time = { value: 0 }, night = { value: 0 }, cache = {};
  const grey = document.createElement('canvas'); grey.width = grey.height = 1; { const c = grey.getContext('2d'); c.fillStyle = '#808080'; c.fillRect(0, 0, 1, 1); } // pengganti sampai foto termuat
  const load = (n, srgb) => cache[n + srgb] || (cache[n + srgb] = (() => { const t = new THREE.Texture(grey), i = new Image(); t.needsUpdate = true; i.onload = () => { t.dispose(); t.image = i; t.needsUpdate = true; }; i.src = 'tex/' + n + '.jpg'; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; })());

  // Menempelkan tekstur foto menurut posisi dunia, jadi balok berukuran apa pun tidak melar. Warna asal bahan tetap dipakai.
  function surf(m, name, size = 3, o = {}) {
    const U = { uN: night, dMap: { value: load(name) }, nMap: { value: load(name + '_n') }, dP: { value: new THREE.Vector4(size, o.n ?? 1, o.k ?? 1, o.grime ?? 0.3) } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        varying vec3 vWP, vWN; vec3 nrmBy(mat3 m, vec3 n) { return m * (n / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]))); }`)
        .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 gw = vec4(transformed, 1.); vec3 gn = objectNormal;
        #ifdef USE_INSTANCING
          gw = instanceMatrix * gw; gn = nrmBy(mat3(instanceMatrix), gn);
        #endif
        vWP = (modelMatrix * gw).xyz; vWN = nrmBy(mat3(modelMatrix), gn);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWP, vWN; uniform sampler2D dMap, nMap; uniform vec4 dP; uniform float uN; vec3 gN, gT, gB, gNR;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        gN = normalize(vWN); bool fl = abs(gN.y) > .985; gT = fl ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), gN)); gB = fl ? vec3(0., 0., -sign(gN.y)) : cross(gN, gT);
        vec2 duv = vec2(dot(vWP, gT), dot(vWP, gB)) / dP.x; gNR = texture2D(nMap, duv).rgb;
        float mac = texture2D(dMap, duv * .137 + .37).g; vec3 det = pow(texture2D(dMap, duv).rgb * 2., vec3(1.7)) * mix(1., pow(mac * 2., 1.6), .55);
        diffuseColor.rgb *= mix(vec3(1.), det, dP.z);
        diffuseColor.rgb *= mix(1., .13, uN * smoothstep(22., 46., length(vWP.xz * vec2(.62, 1.)))); // di luar jangkauan lampu sorot
        if (abs(gN.y) < .5) diffuseColor.rgb *= 1. - dP.w * (1. - smoothstep(0., 1.5, vWP.y + (mac - .5) * 3.));`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor * mix(1., gNR.b * 2., .7), .05, 1.);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 tn = (gNR.xy * 2. - 1.) * dP.y; normal = normalize((viewMatrix * vec4(normalize(gN + gT * tn.x + gB * tn.y), 0.)).xyz);
        #ifdef DOUBLE_SIDED
          normal *= gl_FrontFacing ? 1. : -1.;
        #endif`);
    };
    return m;
  }

  // ---- cahaya sekitar dari foto HDR ----
  const envs = {}; let pm;
  function env(name) {
    if (envs[name]) return envs[name]; const b = atob(BMEnv[name]), d = new Uint16Array(128 * 64 * 4), h = THREE.DataUtils.toHalfFloat;
    for (let i = 0; i < 128 * 64; i++) { const y = 63 - (i >> 7), k = (y * 128 + (i & 127)) * 4, e = Math.pow(2, b.charCodeAt(i * 4 + 3) - 128) / 255; for (let c = 0; c < 3; c++) d[k + c] = h(b.charCodeAt(i * 4 + c) * e); d[k + 3] = h(1); }
    const t = new THREE.DataTexture(d, 128, 64, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    pm = pm || new THREE.PMREMGenerator(R); return envs[name] = pm.fromEquirectangular(t).texture;
  }
  function dome(name, tint, ry) { const o = new THREE.Mesh(new THREE.SphereGeometry(370, 48, 20, 0, Math.PI * 2, 0, Math.PI * 0.53), new THREE.MeshBasicMaterial({ map: load(name, true), color: tint, side: THREE.BackSide, fog: false, depthWrite: false })); o.rotation.y = ry; o.renderOrder = -10; o.frustumCulled = false; return o; }

  // ---- dedaunan: lembar daun beralpha, bergoyang ditiup angin ----
  const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const leafTex = canvas(256, 256, c => { for (let i = 0; i < 190; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 104, l = 10 + Math.random() * 11; c.save(); c.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); c.rotate(a + (Math.random() - 0.5) * 2); const g = 130 + Math.random() * 125 | 0; c.fillStyle = `rgb(${g},${g},${g * 0.9 | 0})`; c.beginPath(); c.moveTo(-l, 0); c.quadraticCurveTo(0, -l * 0.55, l, 0); c.quadraticCurveTo(0, l * 0.55, -l, 0); c.fill(); c.strokeStyle = '#0003'; c.beginPath(); c.moveTo(-l, 0); c.lineTo(l, 0); c.stroke(); c.restore(); } });
  const bananaTex = canvas(128, 512, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#4f8a2c'); g.addColorStop(0.5, '#86b84a'); g.addColorStop(1, '#3f7a26'); c.fillStyle = g; c.beginPath(); c.moveTo(w / 2, h); c.bezierCurveTo(-30, h * 0.8, -6, h * 0.1, w / 2, 0); c.bezierCurveTo(w + 6, h * 0.1, w + 30, h * 0.8, w / 2, h); c.fill(); c.strokeStyle = '#2c5a1c55'; for (let y = 10; y < h; y += 7) { c.beginPath(); c.moveTo(w / 2, y + 16); c.lineTo(0, y); c.moveTo(w / 2, y + 16); c.lineTo(w, y); c.stroke(); } c.strokeStyle = '#d3dc8c'; c.lineWidth = 5; c.beginPath(); c.moveTo(w / 2, h); c.lineTo(w / 2, 8); c.stroke(); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 13; i++) { const s = i % 2 ? 1 : -1, y = 40 + Math.random() * 430; c.beginPath(); c.moveTo(w / 2 + s * 8, y + 14); c.lineTo(w / 2 + s * 70, y - 6); c.lineTo(w / 2 + s * 70, y + 6 + Math.random() * 10); c.fill(); } });
  function sway(m, amp, soft) {
    m.onBeforeCompile = s => {
      s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT; attribute vec3 aN;').replace('#include <begin_vertex>', `#include <begin_vertex>
        float sw = uT * 1.6 + instanceMatrix[3].x * .7 + instanceMatrix[3].z * .5; transformed.xy += vec2(sin(sw), cos(sw * 1.3)) * ${amp.toFixed(3)} * (uv.y + .3);`);
      if (soft) { s.vertexShader = s.vertexShader.replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalMatrix * aN;'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); }
    }; m.customProgramCacheKey = () => 'sway' + amp + soft; return m;
  }
  const leafM = sway(new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7, envMapIntensity: 0.8 }), 0.05, true);
  const banM = sway(new THREE.MeshStandardMaterial({ map: bananaTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5 }), 0.06, false);
  const barkM = c => new THREE.MeshStandardMaterial({ map: load('kulit', true), normalMap: load('kulit_n'), color: c, roughness: 0.95 });
  const card = new THREE.PlaneGeometry(1, 1), frond = (() => { const g = new THREE.PlaneGeometry(0.62, 1, 2, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.5; p.setXYZ(i, p.getX(i), y * 0.92 - y * y * 0.35, y * y * 0.62 - Math.abs(p.getX(i)) * 0.25); } g.computeVertexNormals(); return g; })();
  const trunkG = new THREE.CylinderGeometry(0.55, 1, 1, 10, 4); let leaves = [], fronds = [];
  function tree(g, x, z, h, color, rnd) {
    const tr = new THREE.Mesh(trunkG, barkM(0xb9a48c)); tr.position.set(x, h * 0.3, z); tr.scale.set(h * 0.036, h * 0.6, h * 0.036); tr.castShadow = tr.receiveShadow = true; g.add(tr);
    for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(trunkG, tr.material), a = i * 1.7 + rnd(); b.position.set(x + Math.cos(a) * h * 0.09, h * 0.62, z + Math.sin(a) * h * 0.09); b.scale.set(h * 0.015, h * 0.3, h * 0.015); b.rotation.set(Math.sin(a) * 0.65, 0, -Math.cos(a) * 0.65); b.castShadow = true; g.add(b); }
    const puff = []; for (let i = 0; i < 8; i++) { const a = i * 2.4 + rnd(), r = i ? h * (0.16 + rnd() * 0.13) : 0; puff.push([x + Math.cos(a) * r, h * (0.68 + rnd() * 0.24), z + Math.sin(a) * r, h * (0.15 + rnd() * 0.05)]); }
    const n = lite ? 110 : 200, c = new V3(x, h * 0.74, z);
    for (let i = 0; i < n; i++) { const q = puff[i % 8], u = rnd() * 2 - 1, a = rnd() * 6.283, s = Math.sqrt(1 - u * u), d = new V3(s * Math.cos(a), u * 0.8, s * Math.sin(a)), p = new V3(q[0], q[1], q[2]).addScaledVector(d, q[3] * (0.75 + rnd() * 0.3)), nn = p.clone().sub(c).normalize().add(d).normalize(), k = 0.5 + 0.5 * BM.clamp((p.y / h - 0.5) * 2 + d.y * 0.3, 0, 1); leaves.push([p, nn, h * (0.15 + rnd() * 0.07), new THREE.Color(color).multiplyScalar(k * 2.5).offsetHSL((rnd() - 0.5) * 0.04, 0, 0), rnd() * 6.28]); }
  }
  function banana(g, x, z, h, rnd) {
    const tr = new THREE.Mesh(trunkG, barkM(0xa9b56a)); tr.position.set(x, h * 0.3, z); tr.scale.set(0.17, h * 0.6, 0.17); tr.castShadow = true; g.add(tr);
    for (let i = 0; i < 9; i++) fronds.push([new V3(x, h * 0.58, z), i * 2.4 + rnd(), h * (0.55 + rnd() * 0.25), 0.1 + rnd() * 0.5]);
  }
  function flush(g) { // satu gambar untuk semua daun di satu lapangan
    const D = new THREE.Object3D(), t = new V3();
    if (leaves.length) { const geo = card.clone(), nn = new Float32Array(leaves.length * 3), o = new THREE.InstancedMesh(geo, leafM, leaves.length); leaves.forEach(([p, n, s, c, r], i) => { D.position.copy(p); D.lookAt(t.copy(p).add(n)); D.rotateX((r % 1 - 0.5) * 1.2); D.rotateZ(r); D.scale.setScalar(s); D.updateMatrix(); o.setMatrixAt(i, D.matrix); o.setColorAt(i, c); n.toArray(nn, i * 3); }); geo.setAttribute('aN', new THREE.InstancedBufferAttribute(nn, 3)); o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; g.add(o); }
    if (fronds.length) { const geo = frond.clone(), o = new THREE.InstancedMesh(geo, banM, fronds.length); geo.setAttribute('aN', new THREE.InstancedBufferAttribute(new Float32Array(fronds.length * 3), 3)); fronds.forEach(([p, a, s, tl], i) => { D.position.copy(p); D.rotation.set(tl, a, 0, 'YXZ'); D.scale.setScalar(s); D.updateMatrix(); o.setMatrixAt(i, D.matrix); }); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; g.add(o); }
    leaves = []; fronds = [];
  }

  // ---- partikel ----
  const pv = (extra, size) => `attribute vec4 aC; attribute float aS; uniform float uH, uT; varying vec4 vC; ${extra} void main() { vec3 p = position; vC = aC; float s = aS; ${size} vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(s * uH / -m.z, 1., 200.); }`;
  const pf = 'varying vec4 vC; void main() { float d = length(gl_PointCoord - .5) * 2.; float a = vC.a * smoothstep(1., .35, d); if (a < .01) discard; gl_FragColor = vec4(vC.rgb, a); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
  const uH = { value: 800 }, N = lite ? 260 : 700, P = Array.from({ length: N }, () => ({ l: 0 })), pg = new THREE.BufferGeometry(), pp = new Float32Array(N * 3), pc = new Float32Array(N * 4), ps = new Float32Array(N); let pi = 0;
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('aC', new THREE.BufferAttribute(pc, 4)); pg.setAttribute('aS', new THREE.BufferAttribute(ps, 1));
  const pts = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: { uH, uT: time }, vertexShader: pv('', ''), fragmentShader: pf, transparent: true, depthWrite: false })); pts.frustumCulled = false; pts.renderOrder = 5;
  const col = new THREE.Color();
  // o: c warna, v sebaran kecepatan, up dorongan ke atas, s ukuran, grow, l umur, g gravitasi, a alpha, gain
  function burst(x, y, z, n, o) { col.set(o.c).multiplyScalar(o.gain || 1); for (let i = 0; i < n; i++) { const p = P[pi = (pi + 1) % N], r = Math.random, a = r() * 6.283, v = o.v * (0.3 + r() * 0.7), sh = 0.8 + r() * 0.4; Object.assign(p, { x: x + (r() - 0.5) * (o.w || 0.2), y: y + r() * 0.08, z: z + (r() - 0.5) * (o.w || 0.2), vx: Math.cos(a) * v + (o.vx || 0), vy: (o.up || 0) * (0.4 + r() * 0.8), vz: Math.sin(a) * v + (o.vz || 0), l: o.l * (0.6 + r() * 0.5), s: o.s * (0.7 + r() * 0.6), w: o.grow || 0, g: o.g ?? 9, a: o.a ?? 1, d: o.d || 0, r: col.r * sh, gg: col.g * sh, b: col.b * sh }); p.m = p.l; } }
  function step(dt) {
    for (let i = 0; i < N; i++) { const p = P[i]; if (p.l <= 0) { ps[i] = 0; pc[i * 4 + 3] = 0; continue; } p.l -= dt; p.vy -= p.g * dt; const k = Math.exp(-p.d * dt); p.vx *= k; p.vy *= k; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.03) { p.y = 0.03; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; } p.s += p.w * dt; const f = Math.max(0, p.l / p.m); pp[i * 3] = p.x; pp[i * 3 + 1] = p.y; pp[i * 3 + 2] = p.z; pc[i * 4] = p.r; pc[i * 4 + 1] = p.gg; pc[i * 4 + 2] = p.b; pc[i * 4 + 3] = p.a * Math.min(1, f * 1.6); ps[i] = p.s; }
    for (const k of ['position', 'aC', 'aS']) pg.attributes[k].needsUpdate = true;
  }
  // Debu melayang atau serangga lampu, dihitung di GPU. box: [x, y, z, lebar, tinggi, dalam]
  function motes(g, n, [x, y, z, w, h, d], c, size, alpha, fast) {
    if (lite) n = n / 2 | 0; const q = new THREE.BufferGeometry(), a = new Float32Array(n * 3), b = new Float32Array(n * 4), s = new Float32Array(n); col.set(c).multiplyScalar(1.5);
    for (let i = 0; i < n; i++) { a.set([Math.random() * w, Math.random() * h, Math.random() * d], i * 3); b.set([col.r, col.g, col.b, alpha * (0.3 + Math.random() * 0.7)], i * 4); s[i] = size * (0.5 + Math.random()); }
    q.setAttribute('position', new THREE.BufferAttribute(a, 3)); q.setAttribute('aC', new THREE.BufferAttribute(b, 4)); q.setAttribute('aS', new THREE.BufferAttribute(s, 1));
    const move = fast ? 'p += vec3(sin(uT * 3. + p.y * 9.), cos(uT * 4. + p.x * 7.), sin(uT * 2.5 + p.x * 5.)) * .7;' : 'p = mod(p + vec3(uT * .35 + sin(uT * .4 + p.y) * .6, -uT * .12, sin(uT * .3 + p.x) * .5), uB); vC.a *= .5 + .5 * sin(uT * 1.7 + p.x * 3.);';
    const o = new THREE.Points(q, new THREE.ShaderMaterial({ uniforms: { uH, uT: time, uB: { value: new V3(w, h, d) } }, vertexShader: pv('uniform vec3 uB;', move), fragmentShader: pf, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); o.position.set(x - w / 2, y, z - d / 2); o.frustumCulled = false; o.renderOrder = 4; g.add(o);
  }
  // Sorot cahaya lampu dalam udara berdebu
  function beam(g, from, to, r0, r1, c, a) {
    const A = new V3(...from), B = new V3(...to), l = A.distanceTo(B), geo = new THREE.CylinderGeometry(r0, r1, l, 28, 1, true); geo.translate(0, -l / 2, 0);
    const o = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(c) }, a: { value: a } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 n, e; varying float h; void main() { h = uv.y; n = normalMatrix * normal; vec4 m = modelViewMatrix * vec4(position, 1.); e = -m.xyz; gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec3 n, e; varying float h; uniform vec3 c; uniform float a; void main() { float f = pow(abs(dot(normalize(n), normalize(e))), 2.2); gl_FragColor = vec4(c, a * f * h * h); }' }));
    o.position.copy(A); o.quaternion.setFromUnitVectors(new V3(0, -1, 0), B.sub(A).normalize()); o.renderOrder = 3; g.add(o);
  }

  // ---- olah akhir ----
  const cam2 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; const qs = new THREE.Scene(); qs.add(quad);
  const fs = (u, f) => new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 v;\n' + f });
  const u = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, { value: x }]));
  const mAO = fs(u({ tD: null, P: new THREE.Matrix4(), Pi: new THREE.Matrix4() }), `uniform sampler2D tD; uniform mat4 P, Pi;
    vec3 at(vec2 p) { vec4 c = Pi * vec4(p * 2. - 1., texture2D(tD, p).x * 2. - 1., 1.); return c.xyz / c.w; }
    void main() { if (texture2D(tD, v).x > .9999) { gl_FragColor = vec4(1.); return; } vec3 p = at(v), n = normalize(cross(dFdx(p), dFdy(p))); float R = 1.1, o = 0., r0 = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) * 6.283; vec2 pr = vec2(P[0][0], P[1][1]) * .5 * R / -p.z;
      for (int i = 0; i < 12; i++) { float f = (float(i) + .5) / 12., a = r0 + float(i) * 2.4; vec3 d = at(v + vec2(cos(a), sin(a)) * pr * f) - p; float l = length(d) + 1e-4; o += max(0., dot(n, d) / l - .08) * max(0., 1. - l / R); }
      gl_FragColor = vec4(vec3(clamp(1. - o / 12. * 3.4, 0., 1.)), 1.); }`);
  const mBr = fs(u({ t: null, px: new THREE.Vector2() }), 'uniform sampler2D t; uniform vec2 px; void main() { vec3 c = vec3(0.); for (int i = 0; i < 4; i++) c += min(texture2D(t, v + px * (vec2(i & 1, i >> 1) * 2. - 1.)).rgb, vec3(12.)); c *= .25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1.1, 2.6, l), 1.); }');
  const mBl = fs(u({ t: null, d: new THREE.Vector2() }), 'uniform sampler2D t; uniform vec2 d; void main() { vec3 c = texture2D(t, v).rgb * .227; c += (texture2D(t, v + d * 1.385).rgb + texture2D(t, v - d * 1.385).rgb) * .316; c += (texture2D(t, v + d * 3.23).rgb + texture2D(t, v - d * 3.23).rgb) * .0703; gl_FragColor = vec4(c, 1.); }');
  const mOut = fs(u({ t: null, tA: null, b1: null, b2: null, ao: 1, pa: new THREE.Vector2(), tint: new THREE.Color(1, 1, 1) }), `uniform sampler2D t, tA, b1, b2; uniform float ao; uniform vec2 pa; uniform vec3 tint;
    void main() { vec3 c = texture2D(t, v).rgb; if (ao > 0.) { float a = 0.; for (int x = -1; x <= 2; x++) for (int y = -1; y <= 2; y++) a += texture2D(tA, v + (vec2(x, y) - .5) * pa).r; c *= mix(1., a / 16., ao); }
      c += texture2D(b1, v).rgb * .22 + texture2D(b2, v).rgb * .3; float l = dot(c, vec3(.2126, .7152, .0722)); c = max(vec3(0.), mix(vec3(l), c, .97)) * tint; vec2 q = v - .5; c *= 1. - dot(q, q) * .55; gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`);
  let rt, ta, q1, q2, e1, e2, level = lite ? 1 : 2; // 2 penuh, 1 tanpa AO, 0 tanpa olah akhir
  const size = new THREE.Vector2();
  function resize() {
    R.getDrawingBufferSize(size); const w = size.x, h = size.y, T = (k, type = THREE.HalfFloatType) => new THREE.WebGLRenderTarget(Math.max(1, w / k | 0), Math.max(1, h / k | 0), { type, depthBuffer: false });
    for (const x of [rt, ta, q1, q2, e1, e2]) if (x) { if (x.depthTexture) x.depthTexture.dispose(); x.dispose(); } rt = null; if (!level) return;
    rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }); if (level > 1) rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); ta = T(2, THREE.UnsignedByteType); q1 = T(4); q2 = T(4); e1 = T(10); e2 = T(10);
  }
  const pass = (m, to) => { quad.material = m; R.setRenderTarget(to); R.render(qs, cam2); };
  function render(scene, cam) {
    R.info.autoReset = false; R.info.reset(); uH.value = (size.y || 800) / 2 * cam.projectionMatrix.elements[5];
    if (!rt) { R.setRenderTarget(null); R.render(scene, cam); return; }
    const sh = R.shadowMap.autoUpdate; R.setRenderTarget(rt); R.render(scene, cam); R.shadowMap.autoUpdate = false;
    if (level > 1) { mAO.uniforms.tD.value = rt.depthTexture; mAO.uniforms.P.value.copy(cam.projectionMatrix); mAO.uniforms.Pi.value.copy(cam.projectionMatrixInverse); pass(mAO, ta); }
    mBr.uniforms.t.value = rt.texture; mBr.uniforms.px.value.set(1 / rt.width, 1 / rt.height); pass(mBr, q1);
    const bl = (a, b, x, y) => { mBl.uniforms.t.value = a.texture; mBl.uniforms.d.value.set(x, y); pass(mBl, b); };
    bl(q1, q2, 1 / q1.width, 0); bl(q2, q1, 0, 1 / q1.height); bl(q1, e1, 1 / q1.width, 0); bl(e1, e2, 0, 1 / e1.height); bl(e2, e1, 1.5 / e1.width, 0); bl(e1, e2, 0, 1.5 / e1.height);
    Object.assign(mOut.uniforms.t, { value: rt.texture }); mOut.uniforms.tA.value = ta.texture; mOut.uniforms.b1.value = q1.texture; mOut.uniforms.b2.value = e2.texture; mOut.uniforms.ao.value = level > 1 ? 1 : 0; mOut.uniforms.pa.value.set(1 / ta.width, 1 / ta.height); pass(mOut, null); R.shadowMap.autoUpdate = sh;
  }
  return { lite, time, night, surf, load, env, dome, tree, banana, flush, pts, burst, step, motes, beam, resize, render, tint: mOut.uniforms.tint.value, setLevel(v) { if (v !== level) { level = v; resize(); } }, drop() { if (!level) return false; level--; resize(); return true; } };
};
